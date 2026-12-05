import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  Magnet,
  Maximize2,
  Music2,
  Plus,
  Redo2,
  Rewind,
  Scissors,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getOrderedTrackIds, inferTrackKind } from '../data/presets';
import { TranslationDictionary } from '../i18n/translations';
import { MediaAsset, PerformanceConfig, TimelineClip, TrackId, TrackKind, TrackState } from '../types/editor';

interface TimelinePanelProps {
  t: TranslationDictionary;
  clips: TimelineClip[];
  assets: MediaAsset[];
  tracks: Record<TrackId, TrackState>;
  selectedClipId: string | null;
  playheadTime: number;
  totalDuration: number;
  canUndo: boolean;
  canRedo: boolean;
  perf: PerformanceConfig;
  heightPx?: number;
  focusClipNonce?: number;
  onSelectClip: (id: string | null) => void;
  onSeek: (time: number) => void;
  onMoveOrTrimClip: (clipId: string, startTime: number, duration: number, inPoint: number, newTrackId?: TrackId) => void;
  onSplitAtPlayhead: () => void;
  onExtractAudioSelected: () => void;
  onToggleReverseSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: (ripple: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onQuickAddText: () => void;
  onAddTrack: (kind: TrackKind) => void;
  onRemoveTrack?: (trackId: TrackId) => void;
  onMoveTrack?: (trackId: TrackId, target: 'up' | 'down' | number) => void;
  onToggleTrackProp: (trackId: TrackId, prop: 'locked' | 'muted' | 'hidden') => void;
}

const CORE_TRACK_IDS = new Set(['V1', 'V2', 'I1', 'T1', 'A1']);
const TRACK_ROW_HEIGHT = 56;
const RULER_HEIGHT = 32;

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  t,
  clips,
  assets,
  tracks,
  selectedClipId,
  playheadTime,
  totalDuration,
  canUndo,
  canRedo,
  perf,
  heightPx,
  focusClipNonce = 0,
  onSelectClip,
  onSeek,
  onMoveOrTrimClip,
  onSplitAtPlayhead,
  onExtractAudioSelected,
  onToggleReverseSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onUndo,
  onRedo,
  onQuickAddText,
  onAddTrack,
  onRemoveTrack,
  onMoveTrack,
  onToggleTrackProp,
}) => {
  const [pxPerSec, setPxPerSec] = useState(64);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [videoThumbs, setVideoThumbs] = useState<Record<string, string>>({});
  const [dragTrackId, setDragTrackId] = useState<TrackId | null>(null);
  const [dropTrackId, setDropTrackId] = useState<TrackId | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const headerColRef = useRef<HTMLDivElement | null>(null);
  const lanesRef = useRef<HTMLDivElement | null>(null);
  const needleRef = useRef<HTMLDivElement | null>(null);
  const orderedTrackIds = useMemo(() => getOrderedTrackIds(tracks, clips), [tracks, clips]);
  const lastFocusedNonceRef = useRef(0);
  const focusContextRef = useRef({ clips, selectedClipId, orderedTrackIds, pxPerSec });
  focusContextRef.current = { clips, selectedClipId, orderedTrackIds, pxPerSec };

  const dragStateRef = useRef<{
    mode: 'scrub' | 'move' | 'trimL' | 'trimR';
    clipId?: string;
    clipKind?: TimelineClip['kind'];
    speed: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
    origStart: number;
    origDur: number;
    origIn: number;
    sourceDur: number;
    trackId?: TrackId;
  } | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const autoScrollRafRef = useRef<number | null>(null);

  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const timelineDuration = Math.max(30, totalDuration + 30);
  const timelineWidth = Math.round(timelineDuration * pxPerSec);
  const selectedClip = clips.find((c) => c.id === selectedClipId);
  const canExtractAudio = Boolean(selectedClip && (selectedClip.kind === 'video' || selectedClip.kind === 'audio'));
  const showWaveforms = perf.showWaveforms && !perf.ecoThermalMode;

  // Update playhead needle directly via GPU transform so the scrollable track grid never re-renders during playback
  useEffect(() => {
    if (needleRef.current) {
      needleRef.current.style.transform = `translate3d(${playheadTime * pxPerSec}px, 0, 0)`;
    }
  }, [playheadTime, pxPerSec]);

  // Auto-scroll timeline horizontally & vertically ONLY once when a clip is newly added/imported
  useEffect(() => {
    if (focusClipNonce <= 0 || focusClipNonce === lastFocusedNonceRef.current) return;
    lastFocusedNonceRef.current = focusClipNonce;

    const { clips: curClips, selectedClipId: curSelectedId, orderedTrackIds: curTrackIds, pxPerSec: curPxPerSec } =
      focusContextRef.current;
    const clip = curClips.find((c) => c.id === curSelectedId);
    const container = scrollContainerRef.current;
    if (!clip || !container) return;

    const targetLeft = Math.max(0, clip.startTime * curPxPerSec - 64);
    const trackIdx = curTrackIds.indexOf(clip.trackId);
    const targetTop = trackIdx >= 0 ? Math.max(0, RULER_HEIGHT + trackIdx * TRACK_ROW_HEIGHT - 40) : container.scrollTop;

    container.scrollTo({
      left: targetLeft,
      top: targetTop,
      behavior: 'smooth',
    });
  }, [focusClipNonce]);

  // Lazily extract a single lightweight JPEG thumbnail per video asset for clear visual feedback on timeline clips
  useEffect(() => {
    let cancelled = false;
    const pendingVideoAssets = assets.filter(
      (a) =>
        a.kind === 'video' &&
        a.url &&
        !a.url.startsWith('synth://') &&
        !videoThumbs[a.id] &&
        clips.some((c) => c.assetId === a.id)
    );
    if (pendingVideoAssets.length === 0) return;

    for (const asset of pendingVideoAssets) {
      const v = document.createElement('video');
      v.crossOrigin = 'anonymous';
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = asset.url;

      const captureThumb = () => {
        if (cancelled) return;
        try {
          if (v.videoWidth > 0 && v.videoHeight > 0) {
            const c = document.createElement('canvas');
            c.width = 96;
            c.height = 54;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const dataUrl = c.toDataURL('image/jpeg', 0.65);
              setVideoThumbs((prev) => (prev[asset.id] ? prev : { ...prev, [asset.id]: dataUrl }));
            }
          }
        } catch {
          // Ignore tainted/unreadable frame cleanly
        }
        v.removeAttribute('src');
        v.load();
      };

      v.onloadeddata = () => {
        if (cancelled) return;
        const seekTarget = Math.min(0.35, Math.max(0.05, (v.duration || 1) * 0.1));
        if (v.duration && v.duration > 0.2) {
          v.onseeked = captureThumb;
          try {
            v.currentTime = seekTarget;
          } catch {
            captureThumb();
          }
        } else {
          captureThumb();
        }
      };
    }

    return () => {
      cancelled = true;
    };
  }, [assets, clips, videoThumbs]);

  const interactionRef = useRef({
    snapEnabled,
    pxPerSec,
    playheadTime,
    clips,
    tracks,
    orderedTrackIds,
    timelineDuration,
  });
  interactionRef.current = {
    snapEnabled,
    pxPerSec,
    playheadTime,
    clips,
    tracks,
    orderedTrackIds,
    timelineDuration,
  };

  const snapTime = useCallback((candidate: number, excludeClipId?: string): number => {
    const { snapEnabled: snap, pxPerSec: pps, playheadTime: ph, clips: curClips } = interactionRef.current;
    if (!snap) return Math.max(0, candidate);
    const threshold = 10 / pps;
    if (Math.abs(candidate - ph) < threshold) return ph;
    if (candidate < threshold) return 0;
    for (const c of curClips) {
      if (c.id === excludeClipId) continue;
      if (Math.abs(candidate - c.startTime) < threshold) return c.startTime;
      const end = c.startTime + c.duration;
      if (Math.abs(candidate - end) < threshold) return end;
    }
    return Math.max(0, candidate);
  }, []);

  const timeFromClientX = useCallback((clientX: number): number => {
    const lanes = lanesRef.current;
    if (!lanes) return 0;
    const { pxPerSec: pps, timelineDuration: dur } = interactionRef.current;
    const rect = lanes.getBoundingClientRect();
    const x = clientX - rect.left;
    return Math.max(0, Math.min(dur, x / pps));
  }, []);

  const resolveTargetTrackId = useCallback(
    (clientY: number, clipKind: TimelineClip['kind'] | undefined, fallbackTrackId?: TrackId): TrackId | undefined => {
      const lanes = lanesRef.current;
      const { orderedTrackIds: curOrderedIds, tracks: curTracks } = interactionRef.current;
      if (!lanes || curOrderedIds.length === 0) return fallbackTrackId;

      const lanesRect = lanes.getBoundingClientRect();
      const yInTracks = clientY - (lanesRect.top + RULER_HEIGHT);
      const rawIdx = Math.floor(yInTracks / TRACK_ROW_HEIGHT);
      const clampedIdx = Math.max(0, Math.min(curOrderedIds.length - 1, rawIdx));
      const isAudioClip = clipKind === 'audio';

      const isCompatible = (id: TrackId) => {
        const k = inferTrackKind(id, curTracks[id]);
        const sameDomain = isAudioClip ? k === 'audio' : k !== 'audio';
        return sameDomain && !curTracks[id]?.locked;
      };

      const directId = curOrderedIds[clampedIdx];
      if (directId && isCompatible(directId)) {
        return directId;
      }

      // Clamp smoothly to the closest compatible unlocked track (e.g. if pointer went into audio boundary)
      let bestId = fallbackTrackId;
      let bestDist = Infinity;
      curOrderedIds.forEach((id, idx) => {
        if (!isCompatible(id)) return;
        const dist = Math.abs(idx - clampedIdx);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = id;
        }
      });
      return bestId;
    },
    []
  );

  const applyDragAtPoint = useCallback(
    (clientX: number, clientY: number) => {
      const st = dragStateRef.current;
      if (!st) return;
      if (st.mode === 'scrub') {
        onSeek(timeFromClientX(clientX));
        return;
      }
      if (!st.clipId) return;

      const { pxPerSec: pps } = interactionRef.current;
      const container = scrollContainerRef.current;
      const scrollDx = container ? container.scrollLeft - st.startScrollLeft : 0;
      const deltaSec = (clientX - st.startX + scrollDx) / pps;
      const isElastic = st.clipKind === 'image' || st.clipKind === 'text' || st.clipKind === 'sticker';

      if (st.mode === 'move') {
        const snappedStart = snapTime(st.origStart + deltaSec, st.clipId);
        const targetTrackId = resolveTargetTrackId(clientY, st.clipKind, st.trackId);
        onMoveOrTrimClip(st.clipId, Number(snappedStart.toFixed(2)), st.origDur, st.origIn, targetTrackId);
      } else if (st.mode === 'trimL') {
        const maxShift = st.origDur - 0.3;
        const minShift = isElastic ? -st.origStart : -st.origIn / st.speed;
        const clampedDelta = Math.max(minShift, Math.min(maxShift, deltaSec));
        const newStart = snapTime(st.origStart + clampedDelta, st.clipId);
        const actualDelta = newStart - st.origStart;
        const newDur = Math.max(0.3, st.origDur - actualDelta);
        const newIn = isElastic ? 0 : Math.max(0, st.origIn + actualDelta * st.speed);
        onMoveOrTrimClip(st.clipId, Number(newStart.toFixed(2)), Number(newDur.toFixed(2)), Number(newIn.toFixed(2)));
      } else if (st.mode === 'trimR') {
        const rawEnd = st.origStart + st.origDur + deltaSec;
        const snappedEnd = snapTime(rawEnd, st.clipId);
        const maxDur = isElastic ? 36000 : Math.max(0.3, (st.sourceDur - st.origIn) / st.speed);
        const newDur = Math.max(0.3, Math.min(Math.max(st.origDur, maxDur), snappedEnd - st.origStart));
        onMoveOrTrimClip(st.clipId, st.origStart, Number(newDur.toFixed(2)), st.origIn);
      }
    },
    [onMoveOrTrimClip, onSeek, resolveTargetTrackId, snapTime, timeFromClientX]
  );

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  }, []);

  const startAutoScrollLoop = useCallback(() => {
    if (autoScrollRafRef.current !== null) return;
    const step = () => {
      const st = dragStateRef.current;
      const container = scrollContainerRef.current;
      if (!st || !container) {
        autoScrollRafRef.current = null;
        return;
      }

      const rect = container.getBoundingClientRect();
      const headerWidth = headerColRef.current?.offsetWidth ?? 204;
      const lanesVisibleLeft = rect.left + headerWidth;
      const { x, y } = lastPointerRef.current;
      const edgePx = 56;

      let vx = 0;
      if (x > rect.right - edgePx) {
        const ratio = Math.min(1.8, (x - (rect.right - edgePx)) / edgePx + 0.25);
        vx = Math.round(12 * ratio);
      } else if (x < lanesVisibleLeft + 36 && st.mode !== 'trimR') {
        const ratio = Math.min(1.6, (lanesVisibleLeft + 36 - x) / 48 + 0.2);
        vx = -Math.round(11 * ratio);
      } else if (x < lanesVisibleLeft + 24 && st.mode === 'trimR') {
        vx = -8;
      }

      let vy = 0;
      if (st.mode === 'move') {
        if (y > rect.bottom - 28) {
          vy = 6;
        } else if (y < rect.top + RULER_HEIGHT + 24) {
          vy = -6;
        }
      }

      if (vx !== 0 || vy !== 0) {
        const prevLeft = container.scrollLeft;
        const prevTop = container.scrollTop;
        if (vx !== 0) container.scrollLeft = Math.max(0, prevLeft + vx);
        if (vy !== 0) container.scrollTop = Math.max(0, prevTop + vy);
        if (container.scrollLeft !== prevLeft || container.scrollTop !== prevTop) {
          applyDragAtPoint(x, y);
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(step);
    };
    autoScrollRafRef.current = requestAnimationFrame(step);
  }, [applyDragAtPoint]);

  useEffect(() => {
    return () => {
      stopAutoScroll();
    };
  }, [stopAutoScroll]);

  const handleRulerPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const container = scrollContainerRef.current;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      dragStateRef.current = {
        mode: 'scrub',
        speed: 1,
        startX: e.clientX,
        startY: e.clientY,
        startScrollLeft: container?.scrollLeft ?? 0,
        startScrollTop: container?.scrollTop ?? 0,
        origStart: 0,
        origDur: 0,
        origIn: 0,
        sourceDur: 0,
      };
      onSeek(timeFromClientX(e.clientX));
      startAutoScrollLoop();
    },
    [onSeek, startAutoScrollLoop, timeFromClientX]
  );

  const handleRulerPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragStateRef.current || dragStateRef.current.mode !== 'scrub') return;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      onSeek(timeFromClientX(e.clientX));
    },
    [onSeek, timeFromClientX]
  );

  const handlePointerUp = useCallback(() => {
    dragStateRef.current = null;
    stopAutoScroll();
  }, [stopAutoScroll]);

  const handleClipPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, clip: TimelineClip, mode: 'move' | 'trimL' | 'trimR') => {
      e.stopPropagation();
      onSelectClip(clip.id);
      if (interactionRef.current.tracks[clip.trackId]?.locked) return;

      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const container = scrollContainerRef.current;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      dragStateRef.current = {
        mode,
        clipId: clip.id,
        clipKind: clip.kind,
        speed: Math.max(0.25, clip.speed || 1),
        startX: e.clientX,
        startY: e.clientY,
        startScrollLeft: container?.scrollLeft ?? 0,
        startScrollTop: container?.scrollTop ?? 0,
        origStart: clip.startTime,
        origDur: clip.duration,
        origIn: clip.inPoint,
        sourceDur: clip.sourceDuration,
        trackId: clip.trackId,
      };
      startAutoScrollLoop();
    },
    [onSelectClip, startAutoScrollLoop]
  );

  const handleClipPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const st = dragStateRef.current;
      if (!st || !st.clipId || st.mode === 'scrub') return;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      applyDragAtPoint(e.clientX, e.clientY);
    },
    [applyDragAtPoint]
  );

  const ticks = useMemo(() => {
    const tickStep = pxPerSec >= 75 ? 1 : pxPerSec >= 35 ? 2 : 5;
    const arr: number[] = [];
    for (let sec = 0; sec <= timelineDuration; sec += tickStep) {
      arr.push(sec);
    }
    return arr;
  }, [pxPerSec, timelineDuration]);

  return (
    <section
      style={heightPx ? { height: `${heightPx}px` } : undefined}
      className="flex shrink-0 flex-col rounded-xl border border-slate-800/90 bg-[#11151F] overflow-hidden"
    >
      {/* Spacious Timeline Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#151B28] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolBtn onClick={onUndo} disabled={!canUndo} icon={Undo2} label={t.timeline.undo} />
          <ToolBtn onClick={onRedo} disabled={!canRedo} icon={Redo2} label={t.timeline.redo} />
          <span className="mx-0.5 h-5 w-px bg-slate-700/80" aria-hidden="true" />
          <ToolBtn
            onClick={onSplitAtPlayhead}
            disabled={!selectedClipId}
            icon={Scissors}
            label={t.timeline.split}
            highlight
          />
          <ToolBtn
            onClick={onExtractAudioSelected}
            disabled={!canExtractAudio}
            icon={Music2}
            label={t.timeline.extractAudio}
            accentEmerald
          />
          <ToolBtn
            onClick={onToggleReverseSelected}
            disabled={!selectedClipId}
            icon={Rewind}
            label={t.timeline.reverseClip}
            highlight={Boolean(selectedClip?.reversed)}
          />
          <ToolBtn
            onClick={onDuplicateSelected}
            disabled={!selectedClipId}
            icon={Copy}
            label={t.timeline.duplicate}
          />
          <ToolBtn
            onClick={() => onDeleteSelected(false)}
            disabled={!selectedClipId}
            icon={Trash2}
            label={t.timeline.deleteClip}
          />
          <ToolBtn
            onClick={() => onDeleteSelected(true)}
            disabled={!selectedClipId}
            icon={Trash2}
            label={t.timeline.rippleDelete}
          />
          <span className="mx-0.5 h-5 w-px bg-slate-700/80 hidden sm:inline-block" aria-hidden="true" />
          <ToolBtn onClick={onQuickAddText} icon={Type} label={t.timeline.addText} />
          <span className="mx-0.5 h-5 w-px bg-slate-700/80 hidden md:inline-block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onAddTrack('video')}
            className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap shrink-0"
            title={t.timeline.addVideoTrack}
          >
            <Plus className="h-3 w-3" />
            <span>{t.timeline.addVideoTrack.replace(/^\+\s*/, '')}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('image')}
            className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[11px] font-medium text-violet-300 hover:bg-violet-500/20 whitespace-nowrap shrink-0"
            title={t.timeline.addImageTrack}
          >
            <Plus className="h-3 w-3" />
            <span>{t.timeline.addImageTrack.replace(/^\+\s*/, '')}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('text')}
            className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 whitespace-nowrap shrink-0"
            title={t.timeline.addTextTrack}
          >
            <Plus className="h-3 w-3" />
            <span>{t.timeline.addTextTrack.replace(/^\+\s*/, '')}</span>
          </button>
          <button
            type="button"
            onClick={() => onAddTrack('audio')}
            className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/20 whitespace-nowrap shrink-0"
            title={t.timeline.addAudioTrack}
          >
            <Plus className="h-3 w-3" />
            <span>{t.timeline.addAudioTrack.replace(/^\+\s*/, '')}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSnapEnabled((s) => !s)}
            className={`min-h-[36px] flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              snapEnabled
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-400 hover:bg-slate-800'
            }`}
          >
            <Magnet className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.timeline.snap}</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.max(24, z - 12))}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Zoom Out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={24}
              max={150}
              step={4}
              value={pxPerSec}
              onChange={(e) => setPxPerSec(Number(e.target.value))}
              aria-label={t.timeline.zoom}
              className="studio-slider w-16 sm:w-24"
            />
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.min(150, z + 12))}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Zoom In"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const containerW = scrollContainerRef.current?.clientWidth || 900;
                const fit = Math.max(24, Math.min(130, Math.floor((containerW - 48) / Math.max(6, totalDuration))));
                setPxPerSec(fit);
              }}
              title={t.timeline.fitAll}
              className="hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Spacious Unlimited Multi-Track Unified Scroll Grid */}
      <div
        ref={scrollContainerRef}
        onClick={() => onSelectClip(null)}
        style={{ overflowAnchor: 'none', overscrollBehavior: 'contain' }}
        className="relative flex-1 min-h-0 overflow-auto touch-pan-x touch-pan-y bg-[#0B0D12] select-none"
      >
        <TimelineGridBody
          t={t}
          orderedTrackIds={orderedTrackIds}
          tracks={tracks}
          clips={clips}
          assetMap={assetMap}
          videoThumbs={videoThumbs}
          selectedClipId={selectedClipId}
          pxPerSec={pxPerSec}
          timelineWidth={timelineWidth}
          ticks={ticks}
          showWaveforms={showWaveforms}
          dragTrackId={dragTrackId}
          dropTrackId={dropTrackId}
          setDragTrackId={setDragTrackId}
          setDropTrackId={setDropTrackId}
          headerColRef={headerColRef}
          lanesRef={lanesRef}
          needleRef={needleRef}
          onSelectClip={onSelectClip}
          onToggleTrackProp={onToggleTrackProp}
          onRemoveTrack={onRemoveTrack}
          onMoveTrack={onMoveTrack}
          onRulerPointerDown={handleRulerPointerDown}
          onRulerPointerMove={handleRulerPointerMove}
          onPointerUp={handlePointerUp}
          onClipPointerDown={handleClipPointerDown}
          onClipPointerMove={handleClipPointerMove}
        />
      </div>
    </section>
  );
};

interface TimelineGridBodyProps {
  t: TranslationDictionary;
  orderedTrackIds: TrackId[];
  tracks: Record<TrackId, TrackState>;
  clips: TimelineClip[];
  assetMap: Map<string, MediaAsset>;
  videoThumbs: Record<string, string>;
  selectedClipId: string | null;
  pxPerSec: number;
  timelineWidth: number;
  ticks: number[];
  showWaveforms: boolean;
  dragTrackId: TrackId | null;
  dropTrackId: TrackId | null;
  setDragTrackId: (id: TrackId | null) => void;
  setDropTrackId: (id: TrackId | null) => void;
  headerColRef: React.RefObject<HTMLDivElement | null>;
  lanesRef: React.RefObject<HTMLDivElement | null>;
  needleRef: React.RefObject<HTMLDivElement | null>;
  onSelectClip: (id: string | null) => void;
  onToggleTrackProp: (trackId: TrackId, prop: 'locked' | 'muted' | 'hidden') => void;
  onRemoveTrack?: (trackId: TrackId) => void;
  onMoveTrack?: (trackId: TrackId, target: 'up' | 'down' | number) => void;
  onRulerPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onRulerPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: () => void;
  onClipPointerDown: (e: React.PointerEvent<HTMLDivElement>, clip: TimelineClip, mode: 'move' | 'trimL' | 'trimR') => void;
  onClipPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
}

const TimelineGridBody = React.memo<TimelineGridBodyProps>(
  ({
    t,
    orderedTrackIds,
    tracks,
    clips,
    assetMap,
    videoThumbs,
    selectedClipId,
    pxPerSec,
    timelineWidth,
    ticks,
    showWaveforms,
    dragTrackId,
    dropTrackId,
    setDragTrackId,
    setDropTrackId,
    headerColRef,
    lanesRef,
    needleRef,
    onSelectClip,
    onToggleTrackProp,
    onRemoveTrack,
    onMoveTrack,
    onRulerPointerDown,
    onRulerPointerMove,
    onPointerUp,
    onClipPointerDown,
    onClipPointerMove,
  }) => {
    const getClipColors = (trackId: TrackId, isSelected: boolean): string => {
      if (isSelected) {
        return 'border-sky-300 bg-sky-500/35 text-white ring-1 ring-sky-400 shadow-sm';
      }
      const kind = inferTrackKind(trackId, tracks[trackId]);
      if (kind === 'video') return trackId === 'V1' ? 'border-sky-500/50 bg-sky-950/80 text-sky-100' : 'border-emerald-500/50 bg-emerald-950/75 text-emerald-100';
      if (kind === 'overlay') return 'border-emerald-500/50 bg-emerald-950/75 text-emerald-100';
      if (kind === 'image') return 'border-violet-500/50 bg-violet-950/75 text-violet-100';
      if (kind === 'text') return 'border-amber-500/50 bg-amber-950/75 text-amber-100';
      if (trackId === 'A1') return 'border-indigo-500/50 bg-indigo-950/75 text-indigo-100';
      return 'border-rose-500/50 bg-rose-950/75 text-rose-100';
    };

    const firstAudioIdx = orderedTrackIds.findIndex(
      (id) => inferTrackKind(id, tracks[id]) === 'audio'
    );
    const lastVisualIdx = firstAudioIdx === -1 ? orderedTrackIds.length - 1 : firstAudioIdx - 1;
    const dragIsAudio = dragTrackId ? inferTrackKind(dragTrackId, tracks[dragTrackId]) === 'audio' : null;

    return (
      <div className="relative flex min-h-full w-max min-w-full">
        {/* Left Sticky Track Headers (Spacious Touch Targets + Up/Down Reorderable) */}
        <div
          ref={headerColRef}
          className="sticky left-0 z-20 w-[212px] sm:w-[278px] shrink-0 border-r border-slate-800/90 bg-[#0E121B] flex flex-col"
        >
          <div className="sticky top-0 z-30 h-8 shrink-0 border-b border-slate-800/80 bg-[#0E121B] px-3 flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>
              {t.timeline.tracksLabel} ({orderedTrackIds.length})
            </span>
          </div>
          <div>
            {orderedTrackIds.map((trackId, trackIndex) => {
              const tr = tracks[trackId];
              const kind = inferTrackKind(trackId, tr);
              const isAudio = kind === 'audio';
              const presetTrackName = (t.timeline.trackNames as Record<string, string>)[trackId];
              const trackLabel =
                presetTrackName ||
                tr?.label ||
                (kind === 'text'
                  ? t.timeline.trackNames.T1
                  : kind === 'image'
                    ? t.timeline.trackNames.I1
                    : kind === 'audio'
                      ? t.timeline.trackNames.A1
                      : t.timeline.trackNames.V2);
              const canRemove =
                onRemoveTrack &&
                !CORE_TRACK_IDS.has(trackId) &&
                !clips.some((c) => c.trackId === trackId);
              const canDropHere = Boolean(
                dragTrackId && onMoveTrack && dragTrackId !== trackId && dragIsAudio === isAudio
              );
              const isDropTarget = dropTrackId === trackId && canDropHere;
              const canMoveUp = isAudio ? trackIndex > firstAudioIdx : trackIndex > 0;
              const canMoveDown = isAudio ? trackIndex < orderedTrackIds.length - 1 : trackIndex < lastVisualIdx;
              const isAudioBoundary = isAudio && trackIndex === firstAudioIdx;

              return (
                <div
                  key={trackId}
                  draggable={Boolean(onMoveTrack)}
                  onDragStart={(e) => {
                    setDragTrackId(trackId);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', trackId);
                  }}
                  onDragOver={(e) => {
                    if (!canDropHere) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dropTrackId !== trackId) setDropTrackId(trackId);
                  }}
                  onDragLeave={() => {
                    if (dropTrackId === trackId) setDropTrackId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (canDropHere && dragTrackId && onMoveTrack) {
                      onMoveTrack(dragTrackId, trackIndex);
                    }
                    setDragTrackId(null);
                    setDropTrackId(null);
                  }}
                  onDragEnd={() => {
                    setDragTrackId(null);
                    setDropTrackId(null);
                  }}
                  className={`flex h-14 items-center justify-between gap-1.5 border-b px-2 sm:px-2.5 transition-colors ${
                    isAudioBoundary ? 'border-t-2 border-t-indigo-500/45' : ''
                  } ${
                    isDropTarget
                      ? 'border-sky-400 bg-sky-500/15'
                      : dragTrackId === trackId
                        ? 'border-slate-800/60 bg-slate-800/40 opacity-60'
                        : 'border-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {onMoveTrack && (
                      <span
                        className="cursor-grab text-slate-600 hover:text-slate-300 shrink-0 hidden sm:inline-flex"
                        title={t.timeline.moveTrackUp}
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <span className="font-mono-tabular text-xs font-bold text-slate-200">{trackId}</span>
                      <p className="truncate text-[10px] text-slate-400 hidden sm:block max-w-[74px]">{trackLabel}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    {onMoveTrack && (
                      <>
                        <button
                          type="button"
                          disabled={!canMoveUp}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveTrack(trackId, 'up');
                          }}
                          title={t.timeline.moveTrackUp}
                          className="min-h-[32px] min-w-[30px] sm:min-w-[32px] flex items-center justify-center rounded-md border border-slate-700/60 bg-slate-900/80 p-1.5 text-slate-300 hover:border-sky-500/50 hover:bg-slate-800 hover:text-sky-300 active:bg-sky-500/20 disabled:opacity-25 disabled:pointer-events-none"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveDown}
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveTrack(trackId, 'down');
                          }}
                          title={t.timeline.moveTrackDown}
                          className="min-h-[32px] min-w-[30px] sm:min-w-[32px] flex items-center justify-center rounded-md border border-slate-700/60 bg-slate-900/80 p-1.5 text-slate-300 hover:border-sky-500/50 hover:bg-slate-800 hover:text-sky-300 active:bg-sky-500/20 disabled:opacity-25 disabled:pointer-events-none"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTrackProp(trackId, 'locked');
                      }}
                      title={t.timeline.lockTrack}
                      className={`min-h-[32px] min-w-[30px] sm:min-w-[32px] flex items-center justify-center rounded-md p-1.5 hover:bg-slate-800 ${tr?.locked ? 'bg-amber-500/15 text-amber-400' : 'text-slate-400 hover:text-slate-200'}`}
                    >
                      {tr?.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                    </button>
                    {isAudio || kind === 'video' || kind === 'overlay' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTrackProp(trackId, 'muted');
                        }}
                        title={t.timeline.muteTrack}
                        className={`min-h-[32px] min-w-[30px] sm:min-w-[32px] flex items-center justify-center rounded-md p-1.5 hover:bg-slate-800 ${tr?.muted ? 'bg-rose-500/15 text-rose-400' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        {tr?.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                      </button>
                    ) : null}
                    {!isAudio && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTrackProp(trackId, 'hidden');
                        }}
                        title={t.timeline.hideTrack}
                        className={`min-h-[32px] min-w-[30px] sm:min-w-[32px] flex items-center justify-center rounded-md p-1.5 hover:bg-slate-800 ${tr?.hidden ? 'bg-rose-500/15 text-rose-400' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        {tr?.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    )}
                    {canRemove && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveTrack(trackId);
                        }}
                        title={t.timeline.removeTrack}
                        className="min-h-[32px] min-w-[30px] sm:min-w-[32px] flex items-center justify-center rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Scrollable Time Lanes + Sticky Top Ruler */}
        <div ref={lanesRef} style={{ width: timelineWidth }} className="relative shrink-0 flex flex-col">
          {/* Time Ruler */}
          <div
            onPointerDown={onRulerPointerDown}
            onPointerMove={onRulerPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="sticky top-0 z-10 h-8 shrink-0 cursor-ew-resize touch-none border-b border-slate-800/80 bg-[#10141E]"
          >
            {ticks.map((sec) => (
              <div
                key={sec}
                style={{ left: sec * pxPerSec }}
                className="absolute top-0 bottom-0 border-l border-slate-700/80 pl-1.5 flex items-center"
              >
                <span className="font-mono-tabular text-[11px] text-slate-300">{sec}s</span>
              </div>
            ))}
          </div>

          {/* Track Lanes */}
          <div>
            {orderedTrackIds.map((trackId, trackIndex) => {
              const trackClips = clips.filter((c) => c.trackId === trackId);
              const isLocked = tracks[trackId]?.locked;
              const isAudioBoundary = trackIndex === firstAudioIdx;
              return (
                <div
                  key={trackId}
                  className={`relative h-14 border-b border-slate-800/60 ${
                    isAudioBoundary ? 'border-t-2 border-t-indigo-500/45' : ''
                  } ${isLocked ? 'bg-slate-900/50' : ''}`}
                >
                  {trackClips.map((clip) => {
                    const left = clip.startTime * pxPerSec;
                    const width = Math.max(30, clip.duration * pxPerSec);
                    const isSelected = clip.id === selectedClipId;
                    const asset = clip.assetId ? assetMap.get(clip.assetId) : undefined;
                    const waveform = asset?.waveform;
                    const thumbUrl =
                      clip.kind === 'video' && asset
                        ? videoThumbs[asset.id]
                        : clip.kind === 'image' && asset && !asset.url.startsWith('synth://')
                          ? asset.url
                          : undefined;
                    const hasOutro = Boolean(
                      clip.transitionOut &&
                        clip.transitionOut.type !== 'none' &&
                        (clip.kind === 'video' || clip.kind === 'image')
                    );

                    return (
                      <div
                        key={clip.id}
                        style={{ left, width }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClip(clip.id);
                        }}
                        onPointerDown={(e) => onClipPointerDown(e, clip, 'move')}
                        onPointerMove={onClipPointerMove}
                        onPointerUp={onPointerUp}
                        onPointerCancel={onPointerUp}
                        className={`group absolute top-1 bottom-1 flex items-center overflow-hidden rounded-lg border px-3 text-xs font-medium cursor-grab active:cursor-grabbing touch-none ${getClipColors(
                          trackId,
                          isSelected
                        )}`}
                      >
                        {thumbUrl && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 opacity-45"
                            style={{
                              backgroundImage: `url(${thumbUrl})`,
                              backgroundRepeat: 'repeat-x',
                              backgroundSize: 'auto 100%',
                              backgroundPosition: 'left center',
                            }}
                          />
                        )}
                        {thumbUrl && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/30"
                          />
                        )}

                        <div
                          onPointerDown={(e) => onClipPointerDown(e, clip, 'trimL')}
                          onPointerMove={onClipPointerMove}
                          onPointerUp={onPointerUp}
                          onPointerCancel={onPointerUp}
                          className="absolute top-0 bottom-0 left-0 z-20 w-4 cursor-ew-resize touch-none bg-white/0 hover:bg-sky-300/60 flex items-center justify-center"
                        >
                          <span className="h-5 w-0.5 rounded-full bg-white/30 group-hover:bg-sky-200" />
                        </div>

                        {showWaveforms && waveform && (
                          <div className="pointer-events-none absolute inset-x-1.5 bottom-0.5 flex h-5 items-end gap-px opacity-45">
                            {waveform.slice(0, Math.max(6, Math.floor(width / 5))).map((amp, i) => (
                              <span
                                key={i}
                                style={{ height: `${Math.round(amp * 100)}%` }}
                                className="w-1 flex-1 rounded-t bg-current"
                              />
                            ))}
                          </div>
                        )}

                        <span className="relative z-10 flex-1 truncate px-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                          {clip.reversed ? '↺ ' : ''}
                          {clip.transitionIn.type !== 'none' && (clip.kind === 'video' || clip.kind === 'image') ? '◈ ' : ''}
                          {clip.muted && clip.kind === 'video' ? '🔇 ' : ''}
                          {clip.name}
                          {hasOutro ? ' ◈' : ''}
                        </span>

                        <div
                          onPointerDown={(e) => onClipPointerDown(e, clip, 'trimR')}
                          onPointerMove={onClipPointerMove}
                          onPointerUp={onPointerUp}
                          onPointerCancel={onPointerUp}
                          className="absolute top-0 right-0 bottom-0 z-20 w-4 cursor-ew-resize touch-none bg-white/0 hover:bg-sky-300/60 flex items-center justify-center"
                        >
                          <span className="h-5 w-0.5 rounded-full bg-white/30 group-hover:bg-sky-200" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Isolated GPU Playhead Needle Layer (Clipped to lane bounds; updates without re-rendering grid) */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-[15]">
            <div
              ref={needleRef}
              className="absolute top-0 bottom-0 left-0 w-0.5 bg-sky-400 will-change-transform"
            >
              <div className="-ml-[6px] h-3.5 w-3.5 rotate-45 bg-sky-400" />
            </div>
          </div>
        </div>
      </div>
    );
  }
);

interface ToolBtnProps {
  onClick: () => void;
  disabled?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  highlight?: boolean;
  accentEmerald?: boolean;
}

const ToolBtn: React.FC<ToolBtnProps> = ({
  onClick,
  disabled,
  icon: Icon,
  label,
  highlight,
  accentEmerald,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    className={`min-h-[36px] flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-35 disabled:pointer-events-none ${
      accentEmerald
        ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30'
        : highlight
          ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 border border-sky-500/30'
          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
    }`}
  >
    <Icon className="h-3.5 w-3.5" />
    <span className="hidden sm:inline">{label}</span>
  </button>
);
