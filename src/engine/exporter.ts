import { registerAacEncoder } from '@mediabunny/aac-encoder';
import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
} from 'mediabunny';
import { getExportPixelSize } from '../data/presets';
import { AspectRatio, ExportConfig, MediaAsset, PerformanceConfig, TimelineClip, TrackId, TrackState } from '../types/editor';
import { audioEngine } from './audioEngine';
import { mediaCache, renderTimelineFrame } from './canvasRenderer';

// Register FFmpeg libavcodec WASM AAC-LC encoder so MP4 audio avoids OS/hardware (WMF/Android) popping bugs
let aacEncoderRegistered = false;
function ensureAacEncoderRegistered(): void {
  if (aacEncoderRegistered) return;
  try {
    registerAacEncoder();
    aacEncoderRegistered = true;
  } catch {
    // Fall back safely to browser native encoder if registration fails
  }
}

export interface ExportProgressInfo {
  progress: number; // 0 to 1
  currentFrame: number;
  totalFrames: number;
  elapsedSec: number;
  width: number;
  height: number;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: string;
  durationSec: number;
  width: number;
  height: number;
}

export function getBitrateForConfig(config: ExportConfig): number {
  switch (config.resolution) {
    case '4K':
      return 38_000_000;
    case '2K':
      return 24_000_000;
    case '1080p':
      return 16_000_000;
    case '720p':
      return 9_000_000;
    default:
      return 4_500_000;
  }
}

async function createIsolatedExportVideo(url: string): Promise<HTMLVideoElement> {
  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.muted = true;
  vid.playsInline = true;
  vid.preload = 'auto';
  vid.src = url;

  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      vid.removeEventListener('loadeddata', finish);
      vid.removeEventListener('error', finish);
      resolve();
    };
    if (vid.readyState >= 2) {
      finish();
      return;
    }
    vid.addEventListener('loadeddata', finish);
    vid.addEventListener('error', finish);
    window.setTimeout(finish, 2500);
  });

  try {
    vid.pause();
  } catch {
    // Ignore initial pause error
  }

  return vid;
}

async function seekExportVideoExact(vid: HTMLVideoElement, targetTime: number): Promise<void> {
  const maxDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : targetTime + 0.1;
  const clamped = Math.max(0, Math.min(targetTime, Math.max(0, maxDur - 0.01)));
  if (!vid.paused) {
    try {
      vid.pause();
    } catch {
      // Ignore pause error
    }
  }
  if (Math.abs(vid.currentTime - clamped) < 0.005 && vid.readyState >= 2) {
    return;
  }

  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      vid.removeEventListener('seeked', finish);
      vid.removeEventListener('error', finish);
      resolve();
    };
    vid.addEventListener('seeked', finish);
    vid.addEventListener('error', finish);
    try {
      vid.currentTime = clamped;
    } catch {
      finish();
    }
    window.setTimeout(finish, 600);
  });
}

function disposeExportVideos(exportVideos: Map<string, HTMLVideoElement>): void {
  for (const vid of exportVideos.values()) {
    try {
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
    } catch {
      // Ignore cleanup
    }
  }
  exportVideos.clear();
}

async function exportWithMediabunny(params: {
  format: ExportConfig['format'];
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  durationSec: number;
  totalFrames: number;
  offscreen: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  clips: TimelineClip[];
  assets: MediaAsset[];
  tracks: Record<TrackId, TrackState>;
  aspectRatio: AspectRatio;
  perfConfig: PerformanceConfig;
  masterAudioBuffer: AudioBuffer | null;
  exportVideos: Map<string, HTMLVideoElement>;
  signal: AbortSignal;
  onProgress: (info: ExportProgressInfo) => void;
}): Promise<ExportResult | null> {
  const {
    format,
    width,
    height,
    fps,
    bitrate,
    durationSec,
    totalFrames,
    offscreen,
    ctx,
    clips,
    assets,
    tracks,
    aspectRatio,
    perfConfig,
    masterAudioBuffer,
    exportVideos,
    signal,
    onProgress,
  } = params;

  ensureAacEncoderRegistered();

  const videoQuality = new Quality({ bitrate });
  const audioQuality = new Quality({ bitrate: 320_000 });

  const videoCodec = await getFirstEncodableVideoCodec(
    format === 'webm' ? ['vp9', 'vp8', 'av1'] : ['avc', 'vp9', 'av1'],
    { width, height, quality: videoQuality, frameRate: fps }
  );

  if (!videoCodec) {
    return null;
  }

  const audioCodec = await getFirstEncodableAudioCodec(
    format === 'webm' ? ['opus', 'vorbis'] : ['aac', 'opus'],
    { numberOfChannels: 2, sampleRate: 48000, quality: audioQuality }
  );

  const target = new BufferTarget();
  const outputFormat =
    format === 'webm'
      ? new WebMOutputFormat()
      : new Mp4OutputFormat({
          fastStart: 'in-memory',
        });

  const output = new Output({
    format: outputFormat,
    target,
  });

  const videoSource = new CanvasSource(offscreen, {
    codec: videoCodec,
    quality: videoQuality,
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource, { frameRate: fps });

  let audioSource: AudioBufferSource | null = null;
  if (masterAudioBuffer && audioCodec) {
    audioSource = new AudioBufferSource({
      codec: audioCodec,
      quality: audioQuality,
    });
    output.addAudioTrack(audioSource);
  }

  const assetMap = new Map(assets.map((a) => [a.id, a]));
  const startWallTime = performance.now();

  await output.start();

  try {
    // 1. Encode complete 48,000 Hz stereo master AudioBuffer cleanly with exact sample continuity & AAC edit-list sync
    if (audioSource && masterAudioBuffer) {
      if (signal.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      await audioSource.add(masterAudioBuffer);
      audioSource.close();
    }

    // 2. Render & encode every video frame offline with deterministic timestamps
    const frameDurationSec = 1 / fps;

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }

      const simTime = frameIdx / fps;
      const activeUrlsThisFrame = new Set<string>();

      for (const vc of clips) {
        if (vc.kind !== 'video' || !vc.assetId || tracks[vc.trackId]?.hidden) continue;
        const asset = assetMap.get(vc.assetId);
        if (!asset) continue;
        const vid = exportVideos.get(asset.url);
        if (!vid) continue;

        const isActive = simTime >= vc.startTime && simTime < vc.startTime + vc.duration;
        if (isActive) {
          activeUrlsThisFrame.add(asset.url);
          const elapsed = Math.max(0, simTime - vc.startTime);
          const speed = Math.max(0.25, Math.min(4, vc.speed || 1));
          const maxT = Math.max(
            0.05,
            (Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : asset.duration) - 0.02
          );
          const targetTime = Math.max(
            0,
            Math.min(
              maxT,
              vc.reversed
                ? Math.max(0, vc.inPoint + vc.duration * speed - elapsed * speed)
                : vc.inPoint + elapsed * speed
            )
          );
          await seekExportVideoExact(vid, targetTime);
        }
      }

      // Pre-seek upcoming clips needed for outro transition blending when their URL isn't active
      for (const vc of clips) {
        if (vc.kind !== 'video' || !vc.assetId || tracks[vc.trackId]?.hidden) continue;
        const asset = assetMap.get(vc.assetId);
        if (!asset || activeUrlsThisFrame.has(asset.url)) continue;
        const vid = exportVideos.get(asset.url);
        if (!vid) continue;

        if (simTime < vc.startTime && vc.startTime - simTime <= 2.1) {
          const speed = Math.max(0.25, Math.min(4, vc.speed || 1));
          const targetTime = vc.reversed
            ? Math.max(0, vc.inPoint + vc.duration * speed - 0.02 * speed)
            : vc.inPoint + 0.02 * speed;
          await seekExportVideoExact(vid, targetTime);
        }
      }

      renderTimelineFrame({
        ctx,
        width,
        height,
        playheadTime: simTime,
        clips,
        assets,
        tracks,
        aspectRatio,
        perf: { ...perfConfig, ecoThermalMode: false },
        isExport: true,
        isPlaying: false,
        showSafeGrid: false,
        exportVideos,
      });

      await videoSource.add(simTime, frameDurationSec);

      onProgress({
        progress: (frameIdx + 1) / totalFrames,
        currentFrame: frameIdx + 1,
        totalFrames,
        elapsedSec: (performance.now() - startWallTime) / 1000,
        width,
        height,
      });

      if (frameIdx % 2 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    videoSource.close();
    await output.finalize();

    const buffer = target.buffer;
    if (!buffer) {
      throw new Error('Failed to finalize output media buffer');
    }

    const isWebm = format === 'webm';
    const mimeType = (await output.getMimeType().catch(() => '')) || (isWebm ? 'video/webm' : 'video/mp4');
    const blob = new Blob([buffer], { type: mimeType });
    const url = URL.createObjectURL(blob);

    return {
      blob,
      url,
      mimeType,
      extension: isWebm ? 'webm' : 'mp4',
      durationSec,
      width,
      height,
    };
  } catch (err) {
    if (output.state === 'started') {
      await output.cancel().catch(() => {});
    }
    throw err;
  }
}

function selectSupportedMediaRecorderMime(preferred: ExportConfig['format']): { mimeType: string; extension: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
  ];

  const ordered = preferred === 'webm' ? [...webmCandidates, ...mp4Candidates] : [...mp4Candidates, ...webmCandidates];

  for (const mime of ordered) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return {
        mimeType: mime,
        extension: mime.includes('mp4') ? 'mp4' : 'webm',
      };
    }
  }

  return { mimeType: '', extension: 'webm' };
}

async function exportWithMediaRecorderFallback(params: {
  format: ExportConfig['format'];
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  durationSec: number;
  totalFrames: number;
  offscreen: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  clips: TimelineClip[];
  assets: MediaAsset[];
  tracks: Record<TrackId, TrackState>;
  aspectRatio: AspectRatio;
  perfConfig: PerformanceConfig;
  masterAudioBuffer: AudioBuffer | null;
  exportVideos: Map<string, HTMLVideoElement>;
  signal: AbortSignal;
  onProgress: (info: ExportProgressInfo) => void;
}): Promise<ExportResult> {
  const {
    format,
    width,
    height,
    fps,
    bitrate,
    durationSec,
    totalFrames,
    offscreen,
    ctx,
    clips,
    assets,
    tracks,
    aspectRatio,
    perfConfig,
    masterAudioBuffer,
    exportVideos,
    signal,
    onProgress,
  } = params;

  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const exportAudioCtx = AudioCtx ? new AudioCtx({ sampleRate: 48000 }) : null;
  let audioSource: AudioBufferSourceNode | null = null;
  let silentGain: GainNode | null = null;
  let audioStream: MediaStream | null = null;

  if (exportAudioCtx && masterAudioBuffer) {
    if (exportAudioCtx.state === 'suspended') {
      await exportAudioCtx.resume();
    }
    const dest = exportAudioCtx.createMediaStreamDestination();
    audioSource = exportAudioCtx.createBufferSource();
    audioSource.buffer = masterAudioBuffer;
    audioSource.connect(dest);

    silentGain = exportAudioCtx.createGain();
    silentGain.gain.value = 0;
    audioSource.connect(silentGain);
    silentGain.connect(exportAudioCtx.destination);
    audioStream = dest.stream;
  }

  const { mimeType, extension } = selectSupportedMediaRecorderMime(format);
  const rawVideoStream = offscreen.captureStream(fps);
  const videoTrack = rawVideoStream.getVideoTracks()[0] as
    | (MediaStreamTrack & { requestFrame?: () => void })
    | undefined;

  const combinedTracks: MediaStreamTrack[] = [...rawVideoStream.getVideoTracks()];
  if (audioStream) {
    for (const aTrack of audioStream.getAudioTracks()) {
      combinedTracks.push(aTrack);
    }
  }
  const combinedStream = new MediaStream(combinedTracks);

  const recorderOpts: MediaRecorderOptions = {
    videoBitsPerSecond: bitrate,
    audioBitsPerSecond: 192_000,
  };
  if (mimeType) recorderOpts.mimeType = mimeType;

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combinedStream, recorderOpts);
  } catch {
    const fallbackOpts: MediaRecorderOptions = { videoBitsPerSecond: bitrate };
    if (mimeType) fallbackOpts.mimeType = mimeType;
    recorder = new MediaRecorder(combinedStream, fallbackOpts);
  }

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stoppedPromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  const assetMap = new Map(assets.map((a) => [a.id, a]));
  for (const clip of clips) {
    if (clip.kind === 'video' && clip.startTime <= 0.1 && clip.assetId) {
      const asset = assetMap.get(clip.assetId);
      const vid = asset ? exportVideos.get(asset.url) : undefined;
      if (vid) {
        const initTarget = clip.reversed
          ? Math.max(0, clip.inPoint + clip.duration * (clip.speed || 1))
          : clip.inPoint;
        await mediaCache.waitVideoReady(vid, initTarget);
      }
    }
  }

  const startWallTime = performance.now();
  const audioStartCtxTime = exportAudioCtx ? exportAudioCtx.currentTime + 0.04 : 0;

  recorder.start();
  if (audioSource && exportAudioCtx) {
    audioSource.start(audioStartCtxTime, 0, durationSec);
  }

  try {
    const frameIntervalMs = 1000 / fps;

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }

      const simTime = frameIdx / fps;
      const activeVideoUrls = new Set<string>();

      for (const vc of clips) {
        if (vc.kind !== 'video' || !vc.assetId || tracks[vc.trackId]?.hidden) continue;
        const asset = assetMap.get(vc.assetId);
        if (!asset) continue;
        const vid = exportVideos.get(asset.url);
        if (!vid) continue;

        const isActive = simTime >= vc.startTime && simTime < vc.startTime + vc.duration;
        const isPreRoll = !isActive && simTime >= vc.startTime - 0.15 && simTime < vc.startTime;

        if (isActive) {
          activeVideoUrls.add(asset.url);
          const elapsed = Math.max(0, simTime - vc.startTime);
          const speed = Math.max(0.25, Math.min(4, vc.speed || 1));
          const maxT = Math.max(
            0.05,
            (Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : asset.duration) - 0.02
          );
          const target = Math.max(
            0,
            Math.min(
              maxT,
              vc.reversed
                ? Math.max(0, vc.inPoint + vc.duration * speed - elapsed * speed)
                : vc.inPoint + elapsed * speed
            )
          );

          if (vc.reversed) {
            if (!vid.paused) vid.pause();
            await mediaCache.waitVideoReady(vid, target);
          } else {
            if (Math.abs(vid.playbackRate - speed) > 0.02) {
              vid.playbackRate = speed;
            }
            if (Math.abs(vid.currentTime - target) > 0.18) {
              await mediaCache.waitVideoReady(vid, target);
            }
            if (vid.paused && vid.readyState >= 1) {
              void vid.play().catch(() => {});
            }
          }
        } else if (isPreRoll && !vc.reversed) {
          if (!vid.paused) vid.pause();
          if (Math.abs(vid.currentTime - vc.inPoint) > 0.08 && !vid.seeking) {
            try {
              vid.currentTime = Math.max(0, vc.inPoint);
            } catch {
              // Ignore seek pre-roll error
            }
          }
        }
      }

      for (const [url, vid] of exportVideos.entries()) {
        if (!activeVideoUrls.has(url) && !vid.paused) {
          try {
            vid.pause();
          } catch {
            // Ignore pause error
          }
        }
      }

      renderTimelineFrame({
        ctx,
        width,
        height,
        playheadTime: simTime,
        clips,
        assets,
        tracks,
        aspectRatio,
        perf: { ...perfConfig, ecoThermalMode: false },
        isExport: true,
        isPlaying: false,
        showSafeGrid: false,
        exportVideos,
      });

      if (videoTrack?.requestFrame) {
        try {
          videoTrack.requestFrame();
        } catch {
          // Ignore manual frame request error
        }
      }

      onProgress({
        progress: (frameIdx + 1) / totalFrames,
        currentFrame: frameIdx + 1,
        totalFrames,
        elapsedSec: (performance.now() - startWallTime) / 1000,
        width,
        height,
      });

      let waitMs: number;
      if (exportAudioCtx) {
        const currentAudioElapsed = exportAudioCtx.currentTime - audioStartCtxTime;
        const targetSimNext = (frameIdx + 1) / fps;
        waitMs = Math.max(2, (targetSimNext - currentAudioElapsed) * 1000);
      } else {
        const targetWallMs = startWallTime + (frameIdx + 1) * frameIntervalMs;
        waitMs = Math.max(2, targetWallMs - performance.now());
      }
      await new Promise((r) => setTimeout(r, waitMs));
    }
  } finally {
    if (audioSource) {
      try {
        audioSource.stop();
        audioSource.disconnect();
      } catch {
        // Ignore cleanup
      }
    }
    if (silentGain) {
      try {
        silentGain.disconnect();
      } catch {
        // Ignore cleanup
      }
    }
    if (exportAudioCtx) {
      void exportAudioCtx.close().catch(() => {});
    }

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    await stoppedPromise;
  }

  const finalMime = recorder.mimeType || mimeType || 'video/webm';
  const blob = new Blob(chunks, { type: finalMime });
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    mimeType: finalMime,
    extension: finalMime.includes('mp4') ? 'mp4' : extension,
    durationSec,
    width,
    height,
  };
}

export async function exportProjectVideo(params: {
  clips: TimelineClip[];
  assets: MediaAsset[];
  tracks: Record<TrackId, TrackState>;
  aspectRatio: AspectRatio;
  totalDuration: number;
  exportConfig: ExportConfig;
  perfConfig: PerformanceConfig;
  signal: AbortSignal;
  onProgress: (info: ExportProgressInfo) => void;
}): Promise<ExportResult> {
  const { clips, assets, tracks, aspectRatio, totalDuration, exportConfig, perfConfig, signal, onProgress } = params;

  audioEngine.stopAll();

  const rawSize = getExportPixelSize(aspectRatio, exportConfig.resolution);
  const width = rawSize.width % 2 === 0 ? rawSize.width : rawSize.width - 1;
  const height = rawSize.height % 2 === 0 ? rawSize.height : rawSize.height - 1;
  const fps = exportConfig.fps;
  const bitrate = getBitrateForConfig(exportConfig);
  const durationSec = Math.max(0.5, totalDuration);
  const totalFrames = Math.max(1, Math.ceil(durationSec * fps));

  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not initialize 2D export canvas');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const masterAudioBuffer = await audioEngine.renderOfflineMasterBuffer(
    durationSec,
    clips,
    assets,
    tracks,
    perfConfig.audioDucking
  );

  const assetMap = new Map(assets.map((a) => [a.id, a]));
  const exportVideos = new Map<string, HTMLVideoElement>();
  const videoUrls = new Set<string>();
  for (const clip of clips) {
    if (clip.kind === 'video' && clip.assetId) {
      const asset = assetMap.get(clip.assetId);
      if (asset?.url && !asset.url.startsWith('synth://')) {
        videoUrls.add(asset.url);
      }
    }
  }

  await Promise.all(
    Array.from(videoUrls).map(async (url) => {
      if (signal.aborted) return;
      const vid = await createIsolatedExportVideo(url);
      exportVideos.set(url, vid);
    })
  );

  try {
    if (signal.aborted) {
      throw new DOMException('Export cancelled', 'AbortError');
    }

    try {
      const mediabunnyResult = await exportWithMediabunny({
        format: exportConfig.format,
        width,
        height,
        fps,
        bitrate,
        durationSec,
        totalFrames,
        offscreen,
        ctx,
        clips,
        assets,
        tracks,
        aspectRatio,
        perfConfig,
        masterAudioBuffer,
        exportVideos,
        signal,
        onProgress,
      });

      if (mediabunnyResult) {
        return mediabunnyResult;
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        throw err;
      }
      // Fall back cleanly if browser environment rejects WebCodecs / Worker initialization
    }

    return await exportWithMediaRecorderFallback({
      format: exportConfig.format,
      width,
      height,
      fps,
      bitrate,
      durationSec,
      totalFrames,
      offscreen,
      ctx,
      clips,
      assets,
      tracks,
      aspectRatio,
      perfConfig,
      masterAudioBuffer,
      exportVideos,
      signal,
      onProgress,
    });
  } finally {
    disposeExportVideos(exportVideos);
  }
}
