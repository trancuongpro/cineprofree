import { AudioFxPreset, MediaAsset, SynthAudioPreset, TimelineClip, TrackId, TrackState } from '../types/editor';

function getPresetEqParams(preset: AudioFxPreset): {
  bass: number;
  midFreq: number;
  midGain: number;
  midQ: number;
  treble: number;
  highpass: number;
  lowpass: number;
} {
  switch (preset) {
    case 'classic':
      return { bass: 3, midFreq: 1000, midGain: 1.5, midQ: 0.9, treble: -2, highpass: 35, lowpass: 14000 };
    case 'rap':
      return { bass: 8.5, midFreq: 2600, midGain: 3.5, midQ: 1.1, treble: 4, highpass: 30, lowpass: 18000 };
    case 'sport':
      return { bass: 5, midFreq: 1800, midGain: 4, midQ: 0.8, treble: 5.5, highpass: 60, lowpass: 18000 };
    case 'cinema':
      return { bass: 7, midFreq: 650, midGain: -2.5, midQ: 0.8, treble: 5, highpass: 25, lowpass: 18500 };
    case 'podcast':
      return { bass: -3, midFreq: 2800, midGain: 5.5, midQ: 1.0, treble: 2.5, highpass: 110, lowpass: 15000 };
    case 'radio':
      return { bass: -12, midFreq: 1600, midGain: 7, midQ: 1.4, treble: -10, highpass: 420, lowpass: 3400 };
    case 'none':
    default:
      return { bass: 0, midFreq: 1000, midGain: 0, midQ: 1, treble: 0, highpass: 20, lowpass: 20000 };
  }
}

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private exportDest: MediaStreamAudioDestinationNode | null = null;
  private decodedBuffers: Map<string, AudioBuffer> = new Map();
  private reversedBuffers: WeakMap<AudioBuffer, AudioBuffer> = new WeakMap();
  private activeSources: Map<
    string,
    {
      source: AudioBufferSourceNode;
      gainNode: GainNode;
      bassFilter: BiquadFilterNode;
      trebleFilter: BiquadFilterNode;
      panner: StereoPannerNode;
      lastBaseVol: number;
      lastBass: number;
      lastTreble: number;
      lastPan: number;
      startCtxTime: number;
      nodes: AudioNode[];
    }
  > = new Map();
  private synthBufferCache: Map<SynthAudioPreset, AudioBuffer> = new Map();
  private meterData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(32));
  private masterVolume = 1;
  private masterMuted = false;
  private playbackSeq = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx({ sampleRate: 48000 });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = (this.masterMuted ? 0 : this.masterVolume) * 0.9;
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -2.0;
      this.limiter.knee.value = 12;
      this.limiter.ratio.value = 8;
      this.limiter.attack.value = 0.005;
      this.limiter.release.value = 0.12;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.meterData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1.5, vol));
    if (this.ctx && this.masterGain) {
      const target = (this.masterMuted ? 0 : this.masterVolume) * 0.9;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = muted;
    if (this.ctx && this.masterGain) {
      const target = (this.masterMuted ? 0 : this.masterVolume) * 0.9;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    }
  }

  public isMasterMuted(): boolean {
    return this.masterMuted;
  }

  public updateLiveClipParams(clips: TimelineClip[], tracks: Record<TrackId, TrackState>): void {
    if (!this.ctx || this.activeSources.size === 0) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    const clipMap = new Map(clips.map((c) => [c.id, c]));

    for (const [clipId, entry] of this.activeSources.entries()) {
      const clip = clipMap.get(clipId);
      if (!clip) continue;
      const fx = clip.audioFx || { fxPreset: 'none', gainDb: 0, bassDb: 0, trebleDb: 0, pan: 0 };
      const presetEq = getPresetEqParams(fx.fxPreset);
      const isMuted = Boolean(clip.muted || tracks[clip.trackId]?.muted);
      const gainMult = Math.pow(10, (fx.gainDb || 0) / 20);
      const baseVol = isMuted ? 0 : Math.max(0, Math.min(3.2, clip.volume * gainMult));
      const nextBass = Math.max(-18, Math.min(18, presetEq.bass + fx.bassDb));
      const nextTreble = Math.max(-18, Math.min(18, presetEq.treble + fx.trebleDb));
      const nextPan = Math.max(-1, Math.min(1, fx.pan || 0));

      try {
        if (Math.abs(baseVol - entry.lastBaseVol) > 0.001) {
          entry.lastBaseVol = baseVol;
          const applyAt = Math.max(now, entry.startCtxTime);
          entry.gainNode.gain.cancelScheduledValues(applyAt);
          entry.gainNode.gain.setTargetAtTime(baseVol, applyAt, 0.02);
        }
        if (Math.abs(nextBass - entry.lastBass) > 0.01) {
          entry.lastBass = nextBass;
          entry.bassFilter.gain.setTargetAtTime(nextBass, now, 0.02);
        }
        if (Math.abs(nextTreble - entry.lastTreble) > 0.01) {
          entry.lastTreble = nextTreble;
          entry.trebleFilter.gain.setTargetAtTime(nextTreble, now, 0.02);
        }
        if (Math.abs(nextPan - entry.lastPan) > 0.005) {
          entry.lastPan = nextPan;
          entry.panner.pan.setTargetAtTime(nextPan, now, 0.02);
        }
      } catch {
        // Ignore stopped node updates
      }
    }
  }

  public unlockContext(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  public playCompletionChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const scheduleBell = () => {
      const now = ctx.currentTime + 0.02;
      // Pleasant two-step studio bell chime (C6 -> E6/G6 harmonic shimmer)
      const notes = [
        { freq: 1046.5, start: 0, dur: 0.55, peak: 0.24 },
        { freq: 1318.51, start: 0.13, dur: 0.75, peak: 0.22 },
        { freq: 1567.98, start: 0.13, dur: 0.85, peak: 0.14 },
        { freq: 2093.0, start: 0.13, dur: 0.45, peak: 0.07 },
      ];

      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        gain.gain.setValueAtTime(0.0001, now + n.start);
        gain.gain.linearRampToValueAtTime(n.peak, now + n.start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.03);
      }
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(scheduleBell).catch(() => {});
    } else {
      scheduleBell();
    }
  }

  public clearDecodedCache(): void {
    this.stopAll();
    this.decodedBuffers.clear();
    this.reversedBuffers = new WeakMap();
  }

  public getExportStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.limiter) return null;
    if (!this.exportDest) {
      this.exportDest = ctx.createMediaStreamDestination();
      this.limiter.connect(this.exportDest);
    }
    return this.exportDest.stream;
  }

  public async preloadAssetAudio(asset: MediaAsset): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;

    if (asset.synthPreset) {
      return this.getOrCreateSynthBuffer(asset.synthPreset, asset.duration);
    }

    if (this.decodedBuffers.has(asset.id)) {
      return this.decodedBuffers.get(asset.id)!;
    }

    try {
      const response = await fetch(asset.url);
      const arrayBuf = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf);
      this.decodedBuffers.set(asset.id, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  private getReversedAudioBuffer(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
    const cached = this.reversedBuffers.get(buffer);
    if (cached) return cached;

    const reversed = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch);
      const dst = reversed.getChannelData(ch);
      for (let i = 0, j = src.length - 1; i < src.length; i++, j--) {
        dst[i] = src[j];
      }
    }
    this.reversedBuffers.set(buffer, reversed);
    return reversed;
  }

  public extractWaveformFromBuffer(buffer: AudioBuffer, bars = 56): number[] {
    const channel = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let maxVal = 0;
      const start = i * step;
      const end = Math.min(channel.length, start + step);
      for (let j = start; j < end; j += Math.max(1, Math.floor(step / 16))) {
        const v = Math.abs(channel[j]);
        if (v > maxVal) maxVal = v;
      }
      peaks.push(Math.max(0.08, Math.min(1, maxVal)));
    }
    return peaks;
  }

  private getOrCreateSynthBuffer(preset: SynthAudioPreset, durationSec: number): AudioBuffer | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (this.synthBufferCache.has(preset)) {
      return this.synthBufferCache.get(preset)!;
    }

    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.max(1, Math.floor(durationSec * sampleRate));
    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    if (preset === 'sfxWhoosh') {
      let lastOut = 0;
      for (let i = 0; i < totalSamples; i++) {
        const t = i / totalSamples;
        const env = Math.sin(t * Math.PI);
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.08 * white) / 1.08;
        const sample = lastOut * env * 1.4;
        left[i] = sample;
        right[i] = sample * 0.95;
      }
    } else if (preset === 'sfxPop') {
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const freq = 220 + 680 * Math.exp(-t * 28);
        const env = Math.exp(-t * 14);
        const s = Math.sin(2 * Math.PI * freq * t) * env * 0.6;
        left[i] = s;
        right[i] = s;
      }
    } else if (preset === 'sfxBoom') {
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const freq = 110 * Math.exp(-t * 2.5) + 38;
        const env = Math.exp(-t * 2.2);
        const s = Math.tanh(Math.sin(2 * Math.PI * freq * t) * 1.8) * env * 0.7;
        left[i] = s;
        right[i] = s;
      }
    } else if (preset === 'sfxChime') {
      const freqs = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const env = Math.exp(-t * 2.8);
        let s = 0;
        for (let k = 0; k < freqs.length; k++) {
          const delay = k * 0.08;
          if (t >= delay) {
            s += Math.sin(2 * Math.PI * freqs[k] * (t - delay)) * 0.22 * Math.exp(-(t - delay) * 3.2);
          }
        }
        left[i] = s * env;
        right[i] = s * env;
      }
    } else {
      const chords =
        preset === 'lofiChill'
          ? [
              [261.63, 329.63, 392.0, 493.88],
              [220.0, 261.63, 329.63, 392.0],
              [174.61, 220.0, 261.63, 349.23],
              [196.0, 246.94, 293.66, 392.0],
            ]
          : preset === 'upbeatVlog'
            ? [
                [293.66, 369.99, 440.0],
                [220.0, 277.18, 329.63],
                [246.94, 293.66, 369.99],
                [196.0, 246.94, 293.66],
              ]
            : preset === 'epicCinema'
              ? [
                  [130.81, 196.0, 261.63, 311.13],
                  [116.54, 174.61, 233.08, 293.66],
                  [103.83, 155.56, 207.65, 261.63],
                  [98.0, 146.83, 196.0, 246.94],
                ]
              : [
                  [196.0, 246.94, 293.66, 392.0],
                  [164.81, 196.0, 246.94, 329.63],
                  [130.81, 164.81, 196.0, 261.63],
                  [146.83, 185.0, 220.0, 293.66],
                ];

      const bpm = preset === 'upbeatVlog' ? 116 : preset === 'lofiChill' ? 78 : preset === 'epicCinema' ? 92 : 96;
      const beatSec = 60 / bpm;

      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const beatIndex = Math.floor(t / beatSec);
        const beatPos = (t % beatSec) / beatSec;
        const chord = chords[Math.floor(beatIndex / 4) % chords.length];

        let pad = 0;
        for (let n = 0; n < chord.length; n++) {
          const wave =
            preset === 'epicCinema'
              ? Math.sin(2 * Math.PI * chord[n] * t) + 0.3 * Math.sin(2 * Math.PI * chord[n] * 0.5 * t)
              : Math.sin(2 * Math.PI * chord[n] * t);
          pad += wave / chord.length;
        }

        const kickEnv = beatIndex % 2 === 0 ? Math.exp(-beatPos * 14) : 0;
        const kick = Math.sin(2 * Math.PI * (90 * Math.exp(-beatPos * 8) + 42) * beatPos) * kickEnv * 0.32;

        const arpNote = chord[beatIndex % chord.length] * 2;
        const arpEnv = Math.exp(-beatPos * 5.5);
        const arp = Math.sin(2 * Math.PI * arpNote * t) * arpEnv * (preset === 'upbeatVlog' ? 0.18 : 0.1);

        const mix = pad * 0.22 + kick + arp;
        left[i] = Math.max(-0.85, Math.min(0.85, mix));
        right[i] = Math.max(-0.85, Math.min(0.85, mix * 0.96 + arp * 0.08));
      }
    }

    this.synthBufferCache.set(preset, buffer);
    return buffer;
  }

  public stopAll(): void {
    this.playbackSeq++;
    for (const [, entry] of this.activeSources) {
      try {
        entry.source.stop();
      } catch {
        // Ignore already stopped
      }
      for (const n of entry.nodes) {
        try {
          n.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    }
    this.activeSources.clear();
  }

  private scheduleClipsIntoContext(
    ctx: BaseAudioContext,
    destination: AudioNode,
    playheadTime: number,
    baseCtxTime: number,
    clips: TimelineClip[],
    assets: MediaAsset[],
    tracks: Record<TrackId, TrackState>,
    audioDucking: boolean,
    preloadedBuffers: Map<string, AudioBuffer>,
    trackNodes: boolean
  ): void {
    const assetMap = new Map(assets.map((a) => [a.id, a]));
    const a2Clips = clips.filter(
      (c) =>
        c.kind === 'audio' &&
        c.trackId !== 'A1' &&
        !c.muted &&
        !tracks[c.trackId]?.muted &&
        c.startTime + c.duration > playheadTime
    );

    const audioCandidates = clips.filter((c) => {
      if (c.kind !== 'audio' && c.kind !== 'video') return false;
      if (c.muted || tracks[c.trackId]?.muted) return false;
      return c.startTime + c.duration > playheadTime;
    });

    for (const clip of audioCandidates) {
      const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
      if (!asset) continue;

      const rawBuffer = preloadedBuffers.get(asset.id);
      if (!rawBuffer) continue;

      const buffer = clip.reversed ? this.getReversedAudioBuffer(ctx, rawBuffer) : rawBuffer;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const speed = Math.max(0.25, Math.min(4, clip.speed || 1));
      source.playbackRate.value = speed;

      // EQ / FX chain: Highpass -> LowShelf (Bass) -> Peaking (Mid) -> HighShelf (Treble) -> Lowpass -> Pan -> Gain
      const fx = clip.audioFx || { fxPreset: 'none', gainDb: 0, bassDb: 0, trebleDb: 0, pan: 0 };
      const presetEq = getPresetEqParams(fx.fxPreset);

      const hpFilter = ctx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.value = presetEq.highpass;

      const bassFilter = ctx.createBiquadFilter();
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 120;
      bassFilter.gain.value = Math.max(-18, Math.min(18, presetEq.bass + fx.bassDb));

      const midFilter = ctx.createBiquadFilter();
      midFilter.type = 'peaking';
      midFilter.frequency.value = presetEq.midFreq;
      midFilter.Q.value = presetEq.midQ;
      midFilter.gain.value = presetEq.midGain;

      const trebleFilter = ctx.createBiquadFilter();
      trebleFilter.type = 'highshelf';
      trebleFilter.frequency.value = 6000;
      trebleFilter.gain.value = Math.max(-18, Math.min(18, presetEq.treble + fx.trebleDb));

      const lpFilter = ctx.createBiquadFilter();
      lpFilter.type = 'lowpass';
      lpFilter.frequency.value = presetEq.lowpass;

      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, fx.pan || 0));

      const gainNode = ctx.createGain();
      const gainMult = Math.pow(10, (fx.gainDb || 0) / 20);
      const baseVol = Math.max(0, Math.min(3.2, clip.volume * gainMult));

      const startsInFuture = clip.startTime > playheadTime;
      const when = startsInFuture ? baseCtxTime + (clip.startTime - playheadTime) : baseCtxTime;
      const offsetInClip = startsInFuture ? 0 : playheadTime - clip.startTime;

      const effectiveIn = clip.reversed
        ? Math.max(0, buffer.duration - (clip.inPoint + clip.duration * speed))
        : clip.inPoint;
      const offsetInBuffer = Math.max(0, Math.min(buffer.duration - 0.02, effectiveIn + offsetInClip * speed));
      const remainingDuration = Math.max(0.04, clip.duration - offsetInClip);
      const sourceReadDuration = Math.max(0.04, Math.min(buffer.duration - offsetInBuffer, remainingDuration * speed));

      // Apply tiny 3ms zero-crossing micro-declick at hard cut edges + any user fadeIn/fadeOut strictly in chronological order
      const fadeInSpan =
        offsetInClip < (clip.fadeIn || 0)
          ? Math.min(remainingDuration * 0.4, (clip.fadeIn || 0) - offsetInClip)
          : Math.min(0.003, remainingDuration * 0.2);
      const startGainRatio =
        (clip.fadeIn || 0) > 0 && offsetInClip < (clip.fadeIn || 0)
          ? Math.max(0.0001, offsetInClip / Math.max(0.001, clip.fadeIn))
          : 0.0001;

      const fadeOutSpan =
        remainingDuration > 0.02
          ? Math.min(remainingDuration * 0.45, Math.max(0.003, clip.fadeOut || 0))
          : 0;
      const fadeInEndTime = when + fadeInSpan;
      const fadeOutStartTime = when + Math.max(fadeInSpan, remainingDuration - fadeOutSpan);

      gainNode.gain.setValueAtTime(Math.max(0.0001, baseVol * startGainRatio), when);
      gainNode.gain.linearRampToValueAtTime(baseVol, fadeInEndTime);

      if (audioDucking && clip.trackId === 'A1' && a2Clips.length > 0) {
        const duckWindows = a2Clips
          .map((voiceClip) => {
            const vStart = Math.max(playheadTime, voiceClip.startTime);
            const vEnd = Math.min(clip.startTime + clip.duration, voiceClip.startTime + voiceClip.duration);
            return {
              start: baseCtxTime + (vStart - playheadTime),
              end: baseCtxTime + (vEnd - playheadTime),
            };
          })
          .filter((w) => w.end > w.start && w.end > fadeInEndTime && w.start < fadeOutStartTime)
          .sort((a, b) => a.start - b.start);

        let cursor = fadeInEndTime;
        for (const w of duckWindows) {
          const s = Math.max(cursor, w.start);
          const rampDownEnd = Math.min(fadeOutStartTime, s + 0.15);
          const holdEnd = Math.max(rampDownEnd, Math.min(fadeOutStartTime, w.end - 0.1));
          const restoreEnd = Math.min(fadeOutStartTime, w.end + 0.25);
          if (rampDownEnd > cursor) {
            gainNode.gain.setValueAtTime(baseVol, s);
            gainNode.gain.linearRampToValueAtTime(baseVol * 0.3, rampDownEnd);
            gainNode.gain.setValueAtTime(baseVol * 0.3, holdEnd);
            gainNode.gain.linearRampToValueAtTime(baseVol, restoreEnd);
            cursor = restoreEnd;
          }
        }
      }

      if (fadeOutSpan > 0 && remainingDuration > 0.02) {
        gainNode.gain.setValueAtTime(baseVol, fadeOutStartTime);
        gainNode.gain.linearRampToValueAtTime(0.0001, when + remainingDuration);
      }

      source.connect(hpFilter);
      hpFilter.connect(bassFilter);
      bassFilter.connect(midFilter);
      midFilter.connect(trebleFilter);
      trebleFilter.connect(lpFilter);
      lpFilter.connect(panner);
      panner.connect(gainNode);
      gainNode.connect(destination);

      try {
        source.start(when, offsetInBuffer, sourceReadDuration);
        if (trackNodes) {
          this.activeSources.set(clip.id, {
            source,
            gainNode,
            bassFilter,
            trebleFilter,
            panner,
            lastBaseVol: baseVol,
            lastBass: bassFilter.gain.value,
            lastTreble: trebleFilter.gain.value,
            lastPan: panner.pan.value,
            startCtxTime: when,
            nodes: [source, hpFilter, bassFilter, midFilter, trebleFilter, lpFilter, panner, gainNode],
          });
        }
      } catch {
        // Skip invalid offsets safely
      }
    }
  }

  public async renderOfflineMasterBuffer(
    durationSec: number,
    clips: TimelineClip[],
    assets: MediaAsset[],
    tracks: Record<TrackId, TrackState>,
    audioDucking: boolean
  ): Promise<AudioBuffer | null> {
    if (typeof OfflineAudioContext === 'undefined') return null;

    const sampleRate = 48000;
    const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
    const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

    const preloaded = new Map<string, AudioBuffer>();
    const assetMap = new Map(assets.map((a) => [a.id, a]));
    for (const clip of clips) {
      if ((clip.kind !== 'audio' && clip.kind !== 'video') || clip.muted || tracks[clip.trackId]?.muted) continue;
      const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
      if (!asset || preloaded.has(asset.id)) continue;
      const buf = await this.preloadAssetAudio(asset);
      if (buf) preloaded.set(asset.id, buf);
    }

    if (preloaded.size === 0) {
      return offlineCtx.createBuffer(2, totalSamples, sampleRate);
    }

    const masterGain = offlineCtx.createGain();
    masterGain.gain.value = 0.9;
    const limiter = offlineCtx.createDynamicsCompressor();
    limiter.threshold.value = -2.0;
    limiter.knee.value = 12;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.12;

    masterGain.connect(limiter);
    limiter.connect(offlineCtx.destination);

    this.scheduleClipsIntoContext(
      offlineCtx,
      masterGain,
      0,
      0,
      clips,
      assets,
      tracks,
      audioDucking,
      preloaded,
      false
    );

    return await offlineCtx.startRendering();
  }

  public async startPlayback(
    playheadTime: number,
    clips: TimelineClip[],
    assets: MediaAsset[],
    tracks: Record<TrackId, TrackState>,
    audioDucking: boolean
  ): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.stopAll();
    const seq = this.playbackSeq;
    const decodeStartPerf = performance.now();

    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        // Continue safely
      }
    }
    if (seq !== this.playbackSeq) return;

    const preloaded = new Map<string, AudioBuffer>();
    const assetMap = new Map(assets.map((a) => [a.id, a]));
    const uniqueAssets: MediaAsset[] = [];
    const seenAssetIds = new Set<string>();
    for (const clip of clips) {
      if ((clip.kind !== 'audio' && clip.kind !== 'video') || clip.muted || tracks[clip.trackId]?.muted) continue;
      if (clip.startTime + clip.duration <= playheadTime) continue;
      const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
      if (!asset || seenAssetIds.has(asset.id)) continue;
      seenAssetIds.add(asset.id);
      uniqueAssets.push(asset);
    }

    await Promise.all(
      uniqueAssets.map(async (asset) => {
        const buf = await this.preloadAssetAudio(asset);
        if (buf) preloaded.set(asset.id, buf);
      })
    );

    if (seq !== this.playbackSeq) return;

    const decodeWaitSec = Math.min(2, Math.max(0, (performance.now() - decodeStartPerf) / 1000));
    const effectivePlayhead = decodeWaitSec > 0.025 ? playheadTime + decodeWaitSec : playheadTime;

    this.scheduleClipsIntoContext(
      ctx,
      this.masterGain,
      effectivePlayhead,
      ctx.currentTime + 0.01,
      clips,
      assets,
      tracks,
      audioDucking,
      preloaded,
      true
    );
  }

  public previewSingleClip(asset: MediaAsset): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    void this.preloadAssetAudio(asset).then((buffer) => {
      if (!buffer || !this.ctx || !this.masterGain) return;
      this.stopAll();
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.7;
      const dummyBass = this.ctx.createBiquadFilter();
      const dummyTreble = this.ctx.createBiquadFilter();
      const dummyPan = this.ctx.createStereoPanner();
      source.connect(gain);
      gain.connect(this.masterGain);
      source.start(0, 0, Math.min(4, buffer.duration));
      this.activeSources.set(`preview-${asset.id}`, {
        source,
        gainNode: gain,
        bassFilter: dummyBass,
        trebleFilter: dummyTreble,
        panner: dummyPan,
        lastBaseVol: 0.7,
        lastBass: 0,
        lastTreble: 0,
        lastPan: 0,
        startCtxTime: this.ctx.currentTime,
        nodes: [source, gain],
      });
    });
  }

  public async extractWavBlob(
    asset: MediaAsset,
    inPointSec: number,
    durationSec: number,
    reversed: boolean
  ): Promise<Blob | null> {
    const rawBuffer = await this.preloadAssetAudio(asset);
    if (!rawBuffer) return null;

    const sampleRate = rawBuffer.sampleRate;
    const numChannels = Math.min(2, rawBuffer.numberOfChannels);
    const startSample = Math.max(0, Math.min(rawBuffer.length - 1, Math.floor(inPointSec * sampleRate)));
    const wantedSamples = Math.max(1, Math.floor(durationSec * sampleRate));
    const endSample = Math.min(rawBuffer.length, startSample + wantedSamples);
    const frameCount = Math.max(1, endSample - startSample);

    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = frameCount * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (offset: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels: Float32Array[] = [];
    for (let ch = 0; ch < numChannels; ch++) {
      channels.push(rawBuffer.getChannelData(ch));
    }

    let offset = 44;
    for (let i = 0; i < frameCount; i++) {
      const idx = reversed ? endSample - 1 - i : startSample + i;
      for (let ch = 0; ch < numChannels; ch++) {
        const sample = Math.max(-1, Math.min(1, channels[ch][idx] || 0));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  public getMasterLevel(): number {
    if (!this.analyser) return 0;
    this.analyser.getByteFrequencyData(this.meterData);
    let sum = 0;
    for (let i = 0; i < this.meterData.length; i++) {
      sum += this.meterData[i];
    }
    return Math.min(1, sum / (this.meterData.length * 140));
  }
}

export const audioEngine = new StudioAudioEngine();
