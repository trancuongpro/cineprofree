import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Film,
  Grid3x3,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCw,
  SkipBack,
  SkipForward,
  StepBack,
  StepForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getAspectDimensions, getOrderedTrackIds } from '../data/presets';
import { audioEngine } from '../engine/audioEngine';
import { getOverlaySelectionBox, renderTimelineFrame } from '../engine/canvasRenderer';
import { TranslationDictionary } from '../i18n/translations';
import { AspectRatio, MediaAsset, PerformanceConfig, TimelineClip, TrackId, TrackState } from '../types/editor';

interface PreviewMonitorProps {
  t: TranslationDictionary;
  clips: TimelineClip[];
  assets: MediaAsset[];
  tracks: Record<TrackId, TrackState>;
  aspectRatio: AspectRatio;
  playheadTime: number;
  totalDuration: number;
  isPlaying: boolean;
  perf: PerformanceConfig;
  selectedClipId?: string | null;
  showLibrary?: boolean;
  showInspector?: boolean;
  onToggleLibrary?: () => void;
  onToggleInspector?: () => void;
  onSelectClip?: (id: string | null) => void;
  onUpdateClipTransform?: (clipId: string, x: number, y: number) => void;
  onResizeOverlayClip?: (clipId: string, patch: { fontSize?: number; scale?: number }) => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onChangePreviewFps: (fps: 24 | 30 | 60) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onImportFiles: (files: FileList) => void;
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export const PreviewMonitor: React.FC<PreviewMonitorProps> = ({
  t,
  clips,
  assets,
  tracks,
  aspectRatio,
  playheadTime,
  totalDuration,
  isPlaying,
  perf,
  selectedClipId,
  showLibrary,
  showInspector,
  onToggleLibrary,
  onToggleInspector,
  onSelectClip,
  onUpdateClipTransform,
  onResizeOverlayClip,
  onChangeAspectRatio,
  onChangePreviewFps,
  onTogglePlay,
  onSeek,
  onImportFiles,
}) => {
  const monitorRootRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioLevelRef = useRef<HTMLDivElement | null>(null);
  const volumeTrackRef = useRef<HTMLDivElement | null>(null);
  const emptyVideoInputRef = useRef<HTMLInputElement | null>(null);
  const emptyAudioInputRef = useRef<HTMLInputElement | null>(null);

  const [showSafeGrid, setShowSafeGrid] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [masterVolPct, setMasterVolPct] = useState(() => Math.round(audioEngine.getMasterVolume() * 100));
  const [isMasterMuted, setIsMasterMuted] = useState(() => audioEngine.isMasterMuted());
  const [canvasFitSize, setCanvasFitSize] = useState<{ width: number; height: number } | null>(null);
  const [dragModeCursor, setDragModeCursor] = useState<'move' | 'grabbing' | 'nwse-resize'>('move');

  const canvasDragRef = useRef<{
    mode: 'move' | 'resize' | 'none';
    clipId: string;
    clipKind?: TimelineClip['kind'];
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    centerX: number;
    centerY: number;
    startDist: number;
    origFontSize: number;
    origScale: number;
    moved: boolean;
    wasAutoHit: boolean;
  } | null>(null);

  const proxyBaseHeight =
    perf.previewResolution === '1080p'
      ? 1080
      : perf.previewResolution === '720p'
        ? 720
        : perf.previewResolution === '480p'
          ? 480
          : perf.ecoThermalMode
            ? 480
            : 720;

  const { width: canvasW, height: canvasH } = getAspectDimensions(aspectRatio, proxyBaseHeight);

  // When expanded on a portrait phone (iOS Safari or Android where OS rotation lock isn't active),
  // rotate the entire monitor UI 90deg clockwise so it fills the screen in true Landscape orientation.
  const cssRotatedLandscape = isExpanded && isPortraitViewport;

  // Track viewport portrait vs landscape state
  useEffect(() => {
    const updateViewport = () => {
      setIsPortraitViewport(window.innerHeight > window.innerWidth);
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  // Sync native fullscreen exit (e.g., Android Back button / Escape key)
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsExpanded(false);
        try {
          const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
          orientation?.unlock?.();
        } catch {
          // Ignore unlock errors
        }
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpanded) {
        setIsExpanded(false);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpanded]);

  // Measure stage container and fit canvas strictly preserving aspectRatio in both normal and fullscreen modes
  const recalcStageFit = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const pad = isExpanded ? 16 : 12;
    const availW = Math.max(80, stage.clientWidth - pad);
    const availH = Math.max(80, stage.clientHeight - pad);
    const scale = Math.min(availW / canvasW, availH / canvasH);
    setCanvasFitSize({
      width: Math.max(60, Math.floor(canvasW * scale)),
      height: Math.max(60, Math.floor(canvasH * scale)),
    });
  }, [canvasW, canvasH, isExpanded]);

  useEffect(() => {
    recalcStageFit();
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => recalcStageFit());
    obs.observe(stage);
    return () => obs.disconnect();
  }, [recalcStageFit, cssRotatedLandscape]);

  useEffect(() => {
    if (isExpanded) {
      const id = window.setTimeout(recalcStageFit, 60);
      return () => window.clearTimeout(id);
    }
  }, [isExpanded, cssRotatedLandscape, recalcStageFit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== canvasW || canvas.height !== canvasH) {
      canvas.width = canvasW;
      canvas.height = canvasH;
    }
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    renderTimelineFrame({
      ctx,
      width: canvasW,
      height: canvasH,
      playheadTime,
      clips,
      assets,
      tracks,
      aspectRatio,
      perf,
      selectedClipId,
      isExport: false,
      isPlaying,
      showSafeGrid,
    });

    if (audioLevelRef.current) {
      const lvl = isPlaying && !isMasterMuted ? audioEngine.getMasterLevel() * (masterVolPct / 100) : 0;
      audioLevelRef.current.style.width = `${Math.round(Math.min(1, lvl) * 100)}%`;
    }
  }, [
    playheadTime,
    clips,
    assets,
    tracks,
    aspectRatio,
    perf,
    selectedClipId,
    showSafeGrid,
    canvasW,
    canvasH,
    isPlaying,
    isMasterMuted,
    masterVolPct,
  ]);

  const idleStateRef = useRef({
    clips,
    assets,
    tracks,
    aspectRatio,
    perf,
    selectedClipId,
    showSafeGrid,
    playheadTime,
    canvasW,
    canvasH,
  });
  idleStateRef.current = {
    clips,
    assets,
    tracks,
    aspectRatio,
    perf,
    selectedClipId,
    showSafeGrid,
    playheadTime,
    canvasW,
    canvasH,
  };

  useEffect(() => {
    if (isPlaying) return;
    const timer = setInterval(() => {
      const s = idleStateRef.current;
      if (s.clips.length === 0) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;
      renderTimelineFrame({
        ctx,
        width: s.canvasW,
        height: s.canvasH,
        playheadTime: s.playheadTime,
        clips: s.clips,
        assets: s.assets,
        tracks: s.tracks,
        aspectRatio: s.aspectRatio,
        perf: s.perf,
        selectedClipId: s.selectedClipId,
        isExport: false,
        isPlaying: false,
        showSafeGrid: s.showSafeGrid,
      });
    }, 350);
    return () => clearInterval(timer);
  }, [isPlaying]);

  // Convert screen pointer coordinates into local upright canvas coordinates (supports 90deg CSS landscape rotation on iOS/Android)
  const getCanvasPointerCoords = (clientX: number, clientY: number, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    let relX: number;
    let relY: number;
    let localDisplayW: number;
    let localDisplayH: number;

    if (cssRotatedLandscape) {
      // Rotated +90deg clockwise: top->bottom on screen is left->right in canvas; right->left on screen is top->bottom in canvas
      relX = (clientY - rect.top) / rect.height;
      relY = (rect.right - clientX) / rect.width;
      localDisplayW = rect.height;
      localDisplayH = rect.width;
    } else {
      relX = (clientX - rect.left) / rect.width;
      relY = (clientY - rect.top) / rect.height;
      localDisplayW = rect.width;
      localDisplayH = rect.height;
    }

    const scaleX = canvas.width / localDisplayW;
    const scaleY = canvas.height / localDisplayH;
    return {
      canvasX: relX * canvas.width,
      canvasY: relY * canvas.height,
      normX: relX * 200 - 100,
      normY: relY * 200 - 100,
      localDisplayW,
      localDisplayH,
      scaleX,
      scaleY,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !onUpdateClipTransform) return;
    const coords = getCanvasPointerCoords(e.clientX, e.clientY, canvas);
    if (!coords) return;

    // Priority 0: Bottom-right diagonal zoom handle on currently selected Text / Sticker overlay (when paused)
    if (!isPlaying && selectedClipId && onResizeOverlayClip) {
      const selOverlay = clips.find(
        (c) =>
          c.id === selectedClipId &&
          (c.kind === 'text' || c.kind === 'sticker') &&
          !tracks[c.trackId]?.hidden &&
          !tracks[c.trackId]?.locked &&
          playheadTime >= c.startTime &&
          playheadTime < c.startTime + c.duration
      );
      if (selOverlay) {
        const box = getOverlaySelectionBox(selOverlay, canvas.width, canvas.height, playheadTime, canvas.getContext('2d'));
        const hitThreshold = Math.max(box.handleRadius * 2.1, 28 * coords.scaleX);
        if (Math.hypot(coords.canvasX - box.handleX, coords.canvasY - box.handleY) <= hitThreshold) {
          canvas.setPointerCapture(e.pointerId);
          setDragModeCursor('nwse-resize');
          canvasDragRef.current = {
            mode: 'resize',
            clipId: selOverlay.id,
            clipKind: selOverlay.kind,
            startClientX: e.clientX,
            startClientY: e.clientY,
            origX: selOverlay.transform.x,
            origY: selOverlay.transform.y,
            centerX: box.cx,
            centerY: box.cy,
            startDist: Math.max(12, Math.hypot(coords.canvasX - box.cx, coords.canvasY - box.cy)),
            origFontSize: selOverlay.text?.fontSize ?? 42,
            origScale: selOverlay.transform.scale,
            moved: false,
            wasAutoHit: true,
          };
          return;
        }
      }
    }

    const orderedTracks = getOrderedTrackIds(tracks, clips);
    const activeClips = clips.filter(
      (c) =>
        !tracks[c.trackId]?.hidden &&
        c.kind !== 'audio' &&
        playheadTime >= c.startTime &&
        playheadTime < c.startTime + c.duration
    );

    const activeByTopOrder = [...activeClips].sort((a, b) => {
      const ia = orderedTracks.indexOf(a.trackId);
      const ib = orderedTracks.indexOf(b.trackId);
      return ia - ib;
    });

    // Priority 1: Direct hit on any Text or Sticker overlay under pointer
    let targetClip = activeByTopOrder.find((c) => {
      if (c.kind !== 'text' && c.kind !== 'sticker') return false;
      const sc = Math.max(0.4, c.transform.scale);
      const halfW = (c.kind === 'text' ? 52 : 34) * sc;
      const halfH = (c.kind === 'text' ? 28 : 24) * sc;
      return Math.abs(coords.normX - c.transform.x) <= halfW && Math.abs(coords.normY - c.transform.y) <= halfH;
    });
    const wasAutoHit = Boolean(targetClip);

    // Priority 2: Selected text/sticker/visual clip currently active on screen
    if (!targetClip && selectedClipId) {
      const sel = activeClips.find((c) => c.id === selectedClipId);
      if (sel && !tracks[sel.trackId]?.locked) {
        targetClip = sel;
      }
    }

    if (!targetClip || tracks[targetClip.trackId]?.locked) {
      canvasDragRef.current = {
        mode: 'none',
        clipId: '',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: 0,
        origY: 0,
        centerX: 0,
        centerY: 0,
        startDist: 1,
        origFontSize: 42,
        origScale: 1,
        moved: false,
        wasAutoHit: false,
      };
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    canvasDragRef.current = {
      mode: 'move',
      clipId: targetClip.id,
      clipKind: targetClip.kind,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: targetClip.transform.x,
      origY: targetClip.transform.y,
      centerX: 0,
      centerY: 0,
      startDist: 1,
      origFontSize: targetClip.text?.fontSize ?? 42,
      origScale: targetClip.transform.scale,
      moved: false,
      wasAutoHit,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = canvasDragRef.current;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const coords = getCanvasPointerCoords(e.clientX, e.clientY, canvas);
    if (!coords) return;

    // Hover feedback when over bottom-right zoom handle
    if (!st) {
      if (!isPlaying && selectedClipId) {
        const selOverlay = clips.find(
          (c) =>
            c.id === selectedClipId &&
            (c.kind === 'text' || c.kind === 'sticker') &&
            !tracks[c.trackId]?.hidden &&
            !tracks[c.trackId]?.locked &&
            playheadTime >= c.startTime &&
            playheadTime < c.startTime + c.duration
        );
        if (selOverlay) {
          const box = getOverlaySelectionBox(selOverlay, canvas.width, canvas.height, playheadTime, canvas.getContext('2d'));
          const hitThreshold = Math.max(box.handleRadius * 1.9, 24 * coords.scaleX);
          setDragModeCursor(Math.hypot(coords.canvasX - box.handleX, coords.canvasY - box.handleY) <= hitThreshold ? 'nwse-resize' : 'move');
          return;
        }
      }
      setDragModeCursor('move');
      return;
    }

    if (st.mode === 'none' || !st.clipId) return;

    const rawDx = e.clientX - st.startClientX;
    const rawDy = e.clientY - st.startClientY;
    const dxPx = cssRotatedLandscape ? rawDy : rawDx;
    const dyPx = cssRotatedLandscape ? -rawDx : rawDy;
    if (!st.moved && Math.hypot(dxPx, dyPx) < 3) return;

    if (!st.moved) {
      st.moved = true;
      setDragModeCursor(st.mode === 'resize' ? 'nwse-resize' : 'grabbing');
      if (onSelectClip && st.clipId !== selectedClipId) {
        onSelectClip(st.clipId);
      }
    }

    if (st.mode === 'resize' && onResizeOverlayClip) {
      const curDist = Math.hypot(coords.canvasX - st.centerX, coords.canvasY - st.centerY);
      const ratio = Math.max(0.25, Math.min(4, curDist / st.startDist));

      if (st.clipKind === 'text') {
        const nextFontSize = Math.max(16, Math.min(140, Math.round(st.origFontSize * ratio)));
        onResizeOverlayClip(st.clipId, { fontSize: nextFontSize });
      } else {
        const nextScale = Math.max(0.25, Math.min(3.5, Number((st.origScale * ratio).toFixed(2))));
        onResizeOverlayClip(st.clipId, { scale: nextScale });
      }
      return;
    }

    if (st.mode === 'move' && onUpdateClipTransform) {
      const deltaX = (dxPx / (coords.localDisplayW / 2)) * 100;
      const deltaY = (dyPx / (coords.localDisplayH / 2)) * 100;
      const nextX = Math.max(-100, Math.min(100, Math.round(st.origX + deltaX)));
      const nextY = Math.max(-100, Math.min(100, Math.round(st.origY + deltaY)));
      onUpdateClipTransform(st.clipId, nextX, nextY);
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = canvasDragRef.current;
    canvasDragRef.current = null;
    setDragModeCursor('move');
    try {
      if (canvasRef.current?.hasPointerCapture(e.pointerId)) {
        canvasRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (!st || !st.moved) {
      if (st?.mode === 'resize') return;
      if (st?.wasAutoHit && st.clipId && st.clipId !== selectedClipId && onSelectClip) {
        onSelectClip(st.clipId);
      } else {
        onTogglePlay();
      }
    }
  };

  // Landscape orientation lock helper for Android / iOS
  const handleLandscapeLock = async () => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: 'landscape') => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // iOS Safari handles physical rotation via CSS
    }
  };

  // Toggle Fullscreen Landscape Monitor (Android native fullscreen+landscape / iOS CSS rotated landscape / PC fullscreen)
  const handleToggleExpandMonitor = async () => {
    if (!isExpanded) {
      setIsExpanded(true);
      setIsPortraitViewport(window.innerHeight > window.innerWidth);
      const root = monitorRootRef.current;
      if (root?.requestFullscreen) {
        try {
          await root.requestFullscreen();
        } catch {
          // Fallback to fixed overlay / CSS landscape if blocked by iframe or iOS Safari
        }
      }
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (o: 'landscape') => Promise<void>;
        };
        if (orientation?.lock) {
          await orientation.lock('landscape');
        }
      } catch {
        // CSS rotated landscape handles iOS & unsupported devices seamlessly
      }
    } else {
      setIsExpanded(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore exit errors
        }
      }
      try {
        const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
        orientation?.unlock?.();
      } catch {
        // Ignore unlock errors
      }
    }
  };

  // Interactive Volume Slider handlers (supports normal orientation AND 90deg CSS-rotated landscape on iOS/Android)
  const updateVolumeFromPointer = (clientX: number, clientY: number) => {
    const track = volumeTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const ratio = cssRotatedLandscape
      ? (clientY - rect.top) / rect.height
      : (clientX - rect.left) / rect.width;
    const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));

    audioEngine.unlockContext();
    setMasterVolPct(pct);
    audioEngine.setMasterVolume(pct / 100);
    if (pct > 0 && isMasterMuted) {
      setIsMasterMuted(false);
      audioEngine.setMasterMuted(false);
    } else if (pct === 0 && !isMasterMuted) {
      setIsMasterMuted(true);
      audioEngine.setMasterMuted(true);
    }
  };

  const handleToggleMasterMute = () => {
    audioEngine.unlockContext();
    if (isMasterMuted) {
      const restorePct = masterVolPct > 0 ? masterVolPct : 100;
      setMasterVolPct(restorePct);
      setIsMasterMuted(false);
      audioEngine.setMasterVolume(restorePct / 100);
      audioEngine.setMasterMuted(false);
    } else {
      setIsMasterMuted(true);
      audioEngine.setMasterMuted(true);
    }
  };

  const effectiveVolPct = isMasterMuted ? 0 : masterVolPct;
  const ratios: AspectRatio[] = ['16:9', '9:16', '1:1', '4:5', '21:9'];
  const thermalLabel = perf.ecoThermalMode
    ? t.monitor.thermalBadgeEco
    : perf.previewResolution === '1080p' && perf.previewFps === 60
      ? t.monitor.thermalBadgeMax
      : t.monitor.thermalBadgeBalanced;

  const expandedWrapperClass = isExpanded
    ? cssRotatedLandscape
      ? 'fixed top-1/2 left-1/2 z-[70] flex flex-col bg-[#06080C] overflow-hidden w-[100dvh] h-[100dvw] -translate-x-1/2 -translate-y-1/2 rotate-90 shadow-2xl'
      : 'fixed inset-0 z-[70] flex flex-col bg-[#06080C] overflow-hidden'
    : 'flex flex-1 flex-col rounded-xl border border-slate-800/90 bg-[#11151F] overflow-hidden min-h-0';

  return (
    <section ref={monitorRootRef} className={expandedWrapperClass}>
      {/* Monitor Top Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#11151F] px-3 py-1.5 text-xs text-slate-400 shrink-0">
        <div className="flex items-center gap-2">
          {!isExpanded && onToggleLibrary && (
            <button
              type="button"
              onClick={onToggleLibrary}
              className={`hidden lg:inline-flex min-h-[30px] items-center rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                showLibrary ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {t.timeline.toggleLibrary}
            </button>
          )}
          <select
            id="aspect-select"
            aria-label={t.monitor.aspectRatio}
            value={aspectRatio}
            onChange={(e) => onChangeAspectRatio(e.target.value as AspectRatio)}
            className="rounded-md border border-slate-700 bg-[#0B0D12] px-2 py-1 text-xs font-medium text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            {ratios.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Preview FPS"
            value={perf.previewFps}
            onChange={(e) => onChangePreviewFps(Number(e.target.value) as 24 | 30 | 60)}
            className="rounded-md border border-slate-700 bg-[#0B0D12] px-2 py-1 font-mono-tabular text-xs font-medium text-sky-300 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <option value={24}>24 FPS</option>
            <option value={30}>30 FPS</option>
            <option value={60}>60 FPS</option>
          </select>

          <span className="hidden sm:inline font-mono-tabular text-slate-500">
            {canvasW}×{canvasH}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden xl:inline text-slate-400 mr-1">{thermalLabel}</span>
          {!isExpanded && (
            <button
              type="button"
              onClick={handleLandscapeLock}
              title={t.monitor.rotateLandscape}
              className="lg:hidden min-h-[32px] rounded-md px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>{t.monitor.rotateLandscape}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSafeGrid((v) => !v)}
            title={t.monitor.safeGrid}
            className={`min-h-[30px] rounded-md px-2 py-1 text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
              showSafeGrid
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
          >
            <Grid3x3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.monitor.safeGrid}</span>
          </button>
          {!isExpanded && onToggleInspector && (
            <button
              type="button"
              onClick={onToggleInspector}
              className={`hidden lg:inline-flex min-h-[30px] items-center rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                showInspector ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {t.timeline.toggleInspector}
            </button>
          )}
        </div>
      </div>

      {/* Preview Canvas Stage */}
      <div
        ref={stageRef}
        className={`relative flex flex-1 min-h-0 items-center justify-center bg-[#06080C] overflow-hidden ${
          isExpanded ? 'p-2' : 'h-[250px] sm:h-[330px] lg:h-[410px] xl:h-[480px] p-1.5 lg:p-2.5'
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className={`max-h-full max-w-full touch-none rounded border border-slate-800/70 bg-black shadow-2xl ${
            dragModeCursor === 'nwse-resize'
              ? 'cursor-nwse-resize'
              : dragModeCursor === 'grabbing'
                ? 'cursor-grabbing'
                : 'cursor-move'
          }`}
          style={{
            width: canvasFitSize ? `${canvasFitSize.width}px` : undefined,
            height: canvasFitSize ? `${canvasFitSize.height}px` : undefined,
            aspectRatio: aspectRatio.replace(':', '/'),
          }}
        />

        {clips.some(
          (c) =>
            (c.kind === 'text' || c.kind === 'sticker') &&
            !tracks[c.trackId]?.hidden &&
            playheadTime >= c.startTime &&
            playheadTime < c.startTime + c.duration
        ) && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md border border-sky-500/30 bg-[#0B0D12]/80 px-2.5 py-1 text-[10px] font-medium text-sky-200 backdrop-blur-sm whitespace-nowrap">
            {t.monitor.dragHint}
          </div>
        )}

        {clips.length === 0 && (
          <div className="absolute inset-3 flex flex-col items-center justify-center rounded-lg bg-[#0B0D12]/88 p-5 text-center backdrop-blur-sm">
            <input
              ref={emptyVideoInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <input
              ref={emptyAudioInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <h3 className="font-display text-base font-semibold text-slate-100 sm:text-lg">
              {t.monitor.emptyPreviewTitle}
            </h3>
            <p className="mt-1.5 max-w-md text-xs text-slate-400 sm:text-sm">
              {t.monitor.emptyPreviewDesc}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => emptyVideoInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors sm:text-sm"
              >
                <Film className="h-4 w-4" />
                {t.monitor.pickVideoBtn}
              </button>
              <button
                type="button"
                onClick={() => emptyAudioInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors sm:text-sm"
              >
                <Music className="h-4 w-4" />
                {t.monitor.pickAudioBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Transport Controls Bar (Timecode + Play/Pause/Seek + Master Volume Slider + Fullscreen Expand/Collapse) */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t border-slate-800/80 bg-[#121722] px-2.5 sm:px-3 py-1.5 shrink-0">
        <div className="font-mono-tabular text-[11px] sm:text-sm text-slate-200 whitespace-nowrap">
          <span className="font-semibold text-sky-400">{formatTimecode(playheadTime, perf.previewFps)}</span>
          <span className="mx-1 text-slate-600">/</span>
          <span className="text-slate-400">{formatTimecode(totalDuration, perf.previewFps)}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSeek(0)}
            title={t.monitor.jumpStart}
            className="min-h-[36px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, playheadTime - 1 / perf.previewFps))}
            title={t.monitor.prevFrame}
            className="min-h-[36px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <StepBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.unlockContext();
              onTogglePlay();
            }}
            aria-label={isPlaying ? t.monitor.pause : t.monitor.play}
            className="min-h-[36px] min-w-[44px] sm:min-h-[38px] sm:min-w-[46px] flex items-center justify-center rounded-lg bg-sky-500 px-3 text-slate-950 hover:bg-sky-400 active:scale-95 transition-all"
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(totalDuration, playheadTime + 1 / perf.previewFps))}
            title={t.monitor.nextFrame}
            className="min-h-[36px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <StepForward className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(totalDuration)}
            title={t.monitor.jumpEnd}
            className="min-h-[36px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Master Volume Slider + Expand/Collapse Landscape Button */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleToggleMasterMute}
            title={t.monitor.muteMonitor}
            aria-label={t.monitor.muteMonitor}
            className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg transition-colors ${
              isMasterMuted || effectiveVolPct === 0
                ? 'text-rose-400 bg-rose-500/10 hover:bg-rose-500/20'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {isMasterMuted || effectiveVolPct === 0 ? (
              <VolumeX className="h-4 w-4 shrink-0" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" />
            )}
          </button>

          <div
            ref={volumeTrackRef}
            role="slider"
            tabIndex={0}
            aria-label={t.monitor.masterVolume}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={effectiveVolPct}
            title={`${t.monitor.masterVolume}: ${effectiveVolPct}%`}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                const next = Math.max(0, effectiveVolPct - 5);
                setMasterVolPct(next);
                setIsMasterMuted(next === 0);
                audioEngine.setMasterVolume(next / 100);
                audioEngine.setMasterMuted(next === 0);
              } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                const next = Math.min(100, effectiveVolPct + 5);
                setMasterVolPct(next);
                setIsMasterMuted(false);
                audioEngine.setMasterVolume(next / 100);
                audioEngine.setMasterMuted(false);
              }
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              updateVolumeFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 0 && e.pointerType === 'mouse') return;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                updateVolumeFromPointer(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            className="relative flex h-8 w-20 sm:w-24 cursor-pointer touch-none items-center select-none"
          >
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800">
              {/* Subtle live master audio output meter */}
              <div
                ref={audioLevelRef}
                className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-400/25 transition-[width] duration-75"
                style={{ width: '0%' }}
              />
              {/* Volume level fill */}
              <div
                className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-sky-400"
                style={{ width: `${effectiveVolPct}%` }}
              />
            </div>
            <div
              className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0B0D12] bg-sky-300 shadow"
              style={{ left: `${effectiveVolPct}%` }}
            />
          </div>

          <span className="hidden sm:inline font-mono-tabular text-[11px] text-slate-400 w-8 text-right">
            {effectiveVolPct}%
          </span>

          <button
            type="button"
            onClick={() => void handleToggleExpandMonitor()}
            title={isExpanded ? t.monitor.collapseFullscreen : t.monitor.expandFullscreen}
            aria-label={isExpanded ? t.monitor.collapseFullscreen : t.monitor.expandFullscreen}
            className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border transition-colors ${
              isExpanded
                ? 'border-sky-500/60 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                : 'border-slate-700/80 bg-[#151A25] text-slate-200 hover:border-sky-500/50 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </section>
  );
};
