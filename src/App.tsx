import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Cpu, FilePlus2, Film, FolderOpen, Save, Sliders, X } from 'lucide-react';
import { ExportModal } from './components/ExportModal';
import { GuidePanel } from './components/GuidePanel';
import { HeaderBar } from './components/HeaderBar';
import { InspectorPanel } from './components/InspectorPanel';
import { MediaLibraryPanel } from './components/MediaLibraryPanel';
import { PerformancePanel } from './components/PerformancePanel';
import { PreviewMonitor } from './components/PreviewMonitor';
import { TimelinePanel } from './components/TimelinePanel';
import {
  createDefaultAudioFx,
  createDefaultChromaKey,
  createDefaultColorGrade,
  createDefaultTransform,
  createEmptyProject,
  createNextTrack,
  detectDevicePlatform,
  detectOptimalPerformanceConfig,
  getBuiltinAudioAssets,
  getOrderedTrackIds,
  inferTrackKind,
  reorderTracks,
  StickerPresetItem,
  TextPresetTemplate,
} from './data/presets';
import { audioEngine } from './engine/audioEngine';
import { mediaCache } from './engine/canvasRenderer';
import {
  clearLocalMediaCache,
  deleteSavedProject,
  listSavedProjects,
  saveProjectLocal,
  StorageEvictionResult,
} from './engine/localStore';
import { translations } from './i18n/translations';
import {
  ActiveWorkspaceTab,
  AspectRatio,
  Language,
  MediaAsset,
  MobileBottomTool,
  PerformanceConfig,
  ProjectState,
  SavedProjectRecord,
  TimelineClip,
  TrackId,
  TrackKind,
  TrackState,
} from './types/editor';

function allocateVisualOrTextTrack(
  workingTracks: Record<TrackId, TrackState>,
  workingClips: TimelineClip[],
  kind: 'video' | 'image' | 'text'
): { trackId: TrackId; createdTrack?: TrackState } {
  const ordered = getOrderedTrackIds(workingTracks, workingClips);
  const matching = ordered.filter((id) => {
    const k = inferTrackKind(id, workingTracks[id]);
    if (kind === 'video') return k === 'video' || k === 'overlay';
    return k === kind;
  });

  const orderedCandidates =
    kind === 'video'
      ? [...matching].sort((a, b) => (a === 'V1' ? -1 : b === 'V1' ? 1 : 0))
      : matching;

  const emptyId = orderedCandidates.find((id) => !workingClips.some((c) => c.trackId === id));
  if (emptyId) {
    return { trackId: emptyId };
  }

  const createdTrack = createNextTrack(workingTracks, kind);
  return { trackId: createdTrack.id, createdTrack };
}

function allocateAudioTrackForRange(
  workingTracks: Record<TrackId, TrackState>,
  workingClips: TimelineClip[],
  startTime: number,
  duration: number
): { trackId: TrackId; createdTrack?: TrackState } {
  const endTime = startTime + duration;
  const ordered = getOrderedTrackIds(workingTracks, workingClips);
  const audioTracks = ordered.filter((id) => inferTrackKind(id, workingTracks[id]) === 'audio');

  const freeTrack = audioTracks.find(
    (tid) =>
      !workingClips.some(
        (c) => c.trackId === tid && !(c.startTime + c.duration <= startTime || c.startTime >= endTime)
      )
  );
  if (freeTrack) {
    return { trackId: freeTrack };
  }

  const createdTrack = createNextTrack(workingTracks, 'audio');
  return { trackId: createdTrack.id, createdTrack };
}

export default function App() {
  const [lang, setLang] = useState<Language>('vi');
  const t = translations[lang];

  const [project, setProject] = useState<ProjectState>(() => createEmptyProject('vi'));
  const [past, setPast] = useState<TimelineClip[][]>([]);
  const [future, setFuture] = useState<TimelineClip[][]>([]);

  const [userAssets, setUserAssets] = useState<MediaAsset[]>([]);
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>([]);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [playheadTime, setPlayheadTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const devicePlatform = useMemo(() => detectDevicePlatform(), []);
  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab>('editor');
  const [mobileTool, setMobileTool] = useState<MobileBottomTool>('timeline');
  const [mobileDeckTool, setMobileDeckTool] = useState<'inspector' | 'library' | 'performance' | 'guide'>('inspector');
  const [showLibrary, setShowLibrary] = useState<boolean>(true);
  const [showInspector, setShowInspector] = useState<boolean>(true);
  const [timelineHeight, setTimelineHeight] = useState<number>(() => (devicePlatform === 'pc' ? 336 : 312));
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mobilePreviewRef = useRef<HTMLDivElement | null>(null);
  const mobileTimelineRef = useRef<HTMLDivElement | null>(null);
  const mobileDeckRef = useRef<HTMLDivElement | null>(null);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isNewProjectOpen, setIsNewProjectOpen] = useState<boolean>(false);
  const [newProjectName, setNewProjectName] = useState<string>('');
  const [focusClipNonce, setFocusClipNonce] = useState<number>(0);
  const [perf, setPerf] = useState<PerformanceConfig>(() => detectOptimalPerformanceConfig());

  const handleMobileNavSelect = useCallback((tool: MobileBottomTool) => {
    setMobileTool(tool);
    if (tool === 'timeline') {
      mobileTimelineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      setMobileDeckTool(tool);
      window.setTimeout(() => {
        mobileDeckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const audioAssets = useMemo(() => getBuiltinAudioAssets(lang), [lang]);
  const allAssets = useMemo(() => [...audioAssets, ...userAssets], [audioAssets, userAssets]);

  const totalDuration = useMemo(() => {
    if (project.clips.length === 0) return 0;
    return project.clips.reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);
  }, [project.clips]);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  // Keep only lightweight project metadata in local storage; purge any heavy leftover media blob cache on startup
  useEffect(() => {
    void (async () => {
      await clearLocalMediaCache();
      const projects = await listSavedProjects();
      setSavedProjects(projects);
    })();
  }, []);

  // Attempt landscape orientation lock on mobile touch devices where supported (Android Chrome / PWA)
  useEffect(() => {
    try {
      const isTouch = window.matchMedia('(pointer: coarse)').matches;
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: 'landscape') => Promise<void>;
      };
      if (isTouch && orientation?.lock) {
        void orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // iOS Safari handles physical rotation via CSS landscape media queries
    }
  }, []);

  // Auto-backup project locally every 5 minutes (300,000 ms) to guard against power loss
  const projectRef = useRef(project);
  projectRef.current = project;

  const handleStorageEviction = useCallback(
    async (eviction: StorageEvictionResult) => {
      if (eviction.evictedCount <= 0) return;
      showToast(t.timeline.storageRotatedToast);
      setSavedProjects(await listSavedProjects());
    },
    [showToast, t.timeline.storageRotatedToast]
  );

  useEffect(() => {
    const interval = setInterval(() => {
      if (projectRef.current.clips.length === 0) return;
      void saveProjectLocal(projectRef.current, true).then(async ({ eviction }) => {
        setLastSavedAt(Date.now());
        setSavedProjects(await listSavedProjects());
        if (eviction.evictedCount > 0) {
          await handleStorageEviction(eviction);
        }
      });
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [handleStorageEviction]);

  const handleSaveProjectNow = useCallback(async () => {
    const { eviction } = await saveProjectLocal(projectRef.current, false);
    setLastSavedAt(Date.now());
    setSavedProjects(await listSavedProjects());
    if (eviction.evictedCount > 0) {
      await handleStorageEviction(eviction);
    } else {
      showToast(t.nav.savedToast);
    }
  }, [handleStorageEviction, showToast, t.nav.savedToast]);

  const handleOpenNewProject = useCallback(() => {
    setIsPlaying(false);
    setNewProjectName(t.newProjectModal.defaultName);
    setIsNewProjectOpen(true);
  }, [t.newProjectModal.defaultName]);

  const handleConfirmNewProject = useCallback(
    async (saveOldProject: boolean) => {
      if (saveOldProject) {
        const { eviction } = await saveProjectLocal(projectRef.current, false);
        setLastSavedAt(Date.now());
        setSavedProjects(await listSavedProjects());
        if (eviction.evictedCount > 0) {
          await handleStorageEviction(eviction);
        }
      }

      // Auto-clean all media URLs, decoded audio buffers, video frame caches & IndexedDB blob cache when starting a new project
      setUserAssets((prevAssets) => {
        for (const a of prevAssets) {
          if (a.url && a.url.startsWith('blob:')) {
            try {
              URL.revokeObjectURL(a.url);
            } catch {
              // Ignore revoke errors
            }
          }
        }
        return [];
      });
      audioEngine.clearDecodedCache();
      mediaCache.clearCache();
      await clearLocalMediaCache();

      const fresh = createEmptyProject(lang, newProjectName);
      setProject(fresh);
      setPast([]);
      setFuture([]);
      setSelectedClipId(null);
      setPlayheadTime(0);
      setIsPlaying(false);
      setActiveTab('editor');
      setMobileTool('timeline');
      setIsNewProjectOpen(false);
      if (saveOldProject) {
        showToast(t.nav.savedToast);
      }
    },
    [lang, newProjectName, handleStorageEviction, showToast, t.nav.savedToast]
  );

  const handleLoadSavedProject = useCallback((record: SavedProjectRecord) => {
    setProject(record.project);
    setPast([]);
    setFuture([]);
    setSelectedClipId(record.project.clips[0]?.id || null);
    setPlayheadTime(0);
    setIsPlaying(false);
    setActiveTab('editor');
    setMobileTool('timeline');
  }, []);

  const handleDeleteSavedProject = useCallback(async (id: string) => {
    await deleteSavedProject(id);
    setSavedProjects(await listSavedProjects());
  }, []);

  const commitClips = useCallback((updater: (prev: TimelineClip[]) => TimelineClip[]) => {
    setProject((prev) => {
      const nextClips = updater(prev.clips);
      setPast((p) => [...p.slice(-24), prev.clips]);
      setFuture([]);
      return { ...prev, clips: nextClips };
    });
  }, []);

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [project.clips, ...f]);
    setProject((prev) => ({ ...prev, clips: previous }));
  }, [past, project.clips]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, project.clips]);
    setProject((prev) => ({ ...prev, clips: next }));
  }, [future, project.clips]);

  // Drift-free wall-clock playback loop throttled cleanly to preview FPS (24/30/60 FPS)
  const playheadRef = useRef(playheadTime);
  playheadRef.current = playheadTime;
  const playbackAnchorRef = useRef<{ playhead: number; perfMs: number }>({ playhead: 0, perfMs: 0 });
  const seekAudioTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      if (seekAudioTimerRef.current) {
        window.clearTimeout(seekAudioTimerRef.current);
        seekAudioTimerRef.current = null;
      }
      audioEngine.stopAll();
      return;
    }

    if (totalDuration <= 0.05) {
      setIsPlaying(false);
      return;
    }

    let rafId = 0;
    const startPerf = performance.now();
    playbackAnchorRef.current = { playhead: playheadRef.current, perfMs: startPerf };
    let lastRender = startPerf;
    const minFrameMs = 1000 / perf.previewFps;

    void audioEngine.startPlayback(
      playheadRef.current,
      project.clips,
      allAssets,
      project.tracks,
      perf.audioDucking
    );

    const step = (now: number) => {
      if (now - lastRender >= minFrameMs - 1) {
        lastRender = now;
        const anchor = playbackAnchorRef.current;
        const nextTime = anchor.playhead + Math.max(0, (now - anchor.perfMs) / 1000);
        if (nextTime >= totalDuration) {
          setPlayheadTime(0);
          setIsPlaying(false);
          audioEngine.stopAll();
          return;
        }
        setPlayheadTime(nextTime);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      if (seekAudioTimerRef.current) {
        window.clearTimeout(seekAudioTimerRef.current);
        seekAudioTimerRef.current = null;
      }
      audioEngine.stopAll();
    };
  }, [isPlaying, perf.previewFps, perf.audioDucking, totalDuration]);

  // Keep live audio volumes, mutes & EQ synced immediately while playback is active
  useEffect(() => {
    if (isPlaying) {
      audioEngine.updateLiveClipParams(project.clips, project.tracks);
    }
  }, [isPlaying, project.clips, project.tracks]);

  const handleTogglePlay = useCallback(() => {
    audioEngine.unlockContext();
    if (!isPlaying && playheadRef.current >= totalDuration - 0.05 && totalDuration > 0) {
      setPlayheadTime(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, totalDuration]);

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(Math.max(totalDuration, 30), time));
      playheadRef.current = clamped;
      playbackAnchorRef.current = { playhead: clamped, perfMs: performance.now() };
      setPlayheadTime(clamped);
      if (isPlaying) {
        if (seekAudioTimerRef.current) {
          window.clearTimeout(seekAudioTimerRef.current);
        }
        seekAudioTimerRef.current = window.setTimeout(() => {
          seekAudioTimerRef.current = null;
          void audioEngine.startPlayback(
            playheadRef.current,
            projectRef.current.clips,
            allAssets,
            projectRef.current.tracks,
            perf.audioDucking
          );
        }, 40);
      }
    },
    [isPlaying, totalDuration, allAssets, perf.audioDucking]
  );

  // Import local video, image, and audio files, immediately add onto timeline & persist in IndexedDB (3GB cap / 1GB rolling cleanup)
  const handleImportFiles = useCallback(
    async (files: FileList) => {
      const inferFileKind = (file: File): 'image' | 'video' | 'audio' | null => {
        if (file.type.startsWith('image/')) return 'image';
        if (file.type.startsWith('video/')) return 'video';
        if (file.type.startsWith('audio/')) return 'audio';
        const lower = file.name.toLowerCase();
        if (/\.(mp4|mov|webm|mkv|avi|m4v|3gp|3gpp|mts|ts|mpeg|mpg|flv|wmv)$/.test(lower)) return 'video';
        if (/\.(jpg|jpeg|png|webp|gif|bmp|heic|heif|avif|svg|tif|tiff)$/.test(lower)) return 'image';
        if (/\.(mp3|wav|aac|m4a|ogg|oga|flac|opus|wma|amr|aiff|alac|weba)$/.test(lower)) return 'audio';
        return null;
      };

      const imported: MediaAsset[] = [];

      for (const file of Array.from(files)) {
        const kind = inferFileKind(file);
        if (!kind) continue;

        const url = URL.createObjectURL(file);
        const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        if (kind === 'image') {
          const asset: MediaAsset = { id, name: file.name, kind: 'image', url, duration: 5 };
          imported.push(asset);
        } else if (kind === 'video') {
          const duration = await new Promise<number>((resolve) => {
            const v = document.createElement('video');
            v.preload = 'metadata';
            v.src = url;
            v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 8);
            v.onerror = () => resolve(8);
            window.setTimeout(() => resolve(Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 8), 2500);
          });
          const asset: MediaAsset = { id, name: file.name, kind: 'video', url, duration };
          imported.push(asset);
        } else {
          const assetStub: MediaAsset = { id, name: file.name, kind: 'audio', url, duration: 15 };
          const buf = await audioEngine.preloadAssetAudio(assetStub);
          if (buf) {
            assetStub.duration = buf.duration;
            assetStub.waveform = audioEngine.extractWaveformFromBuffer(buf);
          }
          imported.push(assetStub);
        }
      }

      if (imported.length === 0) {
        if (files.length > 0) {
          showToast(t.timeline.unsupportedFileToast);
        }
        return;
      }

      setUserAssets((prev) => [...imported, ...prev]);

      const workingTracks: Record<TrackId, TrackState> = { ...projectRef.current.tracks };
      const workingClips: TimelineClip[] = [...projectRef.current.clips];
      let a1Cursor = workingClips
        .filter((c) => c.trackId === 'A1')
        .reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);

      const baseStart = Number(playheadRef.current.toFixed(2));
      const createdClips: TimelineClip[] = [];

      for (const asset of imported) {
        const isAudio = asset.kind === 'audio';
        const duration = asset.kind === 'image' ? 4.5 : Math.min(120, Math.max(1, asset.duration));

        let trackId: TrackId;
        let startTime: number;

        if (isAudio) {
          trackId = workingTracks.A1 ? 'A1' : getOrderedTrackIds(workingTracks, workingClips).find((id) => inferTrackKind(id, workingTracks[id]) === 'audio') || 'A1';
          if (!workingTracks[trackId]) {
            const audioTrack = createNextTrack(workingTracks, 'audio');
            workingTracks[audioTrack.id] = audioTrack;
            trackId = audioTrack.id;
          }
          startTime = Number(a1Cursor.toFixed(2));
          a1Cursor = startTime + duration;
        } else {
          const alloc = allocateVisualOrTextTrack(
            workingTracks,
            workingClips,
            asset.kind === 'image' ? 'image' : 'video'
          );
          if (alloc.createdTrack) {
            workingTracks[alloc.createdTrack.id] = alloc.createdTrack;
          }
          trackId = alloc.trackId;
          startTime = baseStart;
        }

        const newClip: TimelineClip = {
          id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          trackId,
          assetId: asset.id,
          name: asset.name,
          kind: asset.kind,
          startTime,
          duration,
          inPoint: 0,
          sourceDuration: asset.duration,
          speed: 1,
          reversed: false,
          volume: 1,
          fadeIn: 0,
          fadeOut: 0,
          muted: false,
          audioFx: createDefaultAudioFx(),
          color: createDefaultColorGrade(),
          chromaKey: createDefaultChromaKey(false),
          transform: createDefaultTransform(),
          keyframes: [],
          transitionIn: {
            type: 'none',
            duration: 0,
          },
          transitionOut: {
            type: 'none',
            duration: 0,
          },
        };

        workingClips.push(newClip);
        createdClips.push(newClip);
      }

      setProject((prev) => {
        setPast((p) => [...p.slice(-24), prev.clips]);
        setFuture([]);
        return {
          ...prev,
          tracks: workingTracks,
          clips: [...prev.clips, ...createdClips],
        };
      });

      if (createdClips.length > 0) {
        const firstClip = createdClips[0];
        setSelectedClipId(firstClip.id);
        if (!isPlaying) {
          setPlayheadTime(firstClip.startTime);
        }
        setFocusClipNonce((n) => n + 1);
      }

      showToast(t.timeline.autoAddedToast);
    },
    [isPlaying, showToast, t.timeline.autoAddedToast, t.timeline.unsupportedFileToast]
  );

  const handleAddMediaToTimeline = useCallback(
    (asset: MediaAsset, targetTrack?: TrackId) => {
      const currentTracks = { ...projectRef.current.tracks };
      const currentClips = projectRef.current.clips;
      const defaultDur = asset.kind === 'image' ? 4.5 : Math.min(120, Math.max(0.5, asset.duration));

      let trackId: TrackId;
      let startTime: number;

      if (targetTrack) {
        trackId = targetTrack;
        const trackEnd = currentClips
          .filter((c) => c.trackId === trackId)
          .reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);
        startTime =
          trackId === 'A1' ? Number(trackEnd.toFixed(2)) : Number(playheadRef.current.toFixed(2));
      } else if (asset.kind === 'audio') {
        if (asset.synthPreset?.startsWith('sfx')) {
          startTime = Number(playheadRef.current.toFixed(2));
          const alloc = allocateAudioTrackForRange(currentTracks, currentClips, startTime, defaultDur);
          if (alloc.createdTrack) {
            currentTracks[alloc.createdTrack.id] = alloc.createdTrack;
          }
          trackId = alloc.trackId;
        } else {
          trackId = 'A1';
          const trackEnd = currentClips
            .filter((c) => c.trackId === trackId)
            .reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);
          startTime = Number(trackEnd.toFixed(2));
        }
      } else {
        const alloc = allocateVisualOrTextTrack(
          currentTracks,
          currentClips,
          asset.kind === 'image' ? 'image' : 'video'
        );
        if (alloc.createdTrack) {
          currentTracks[alloc.createdTrack.id] = alloc.createdTrack;
        }
        trackId = alloc.trackId;
        startTime = Number(playheadRef.current.toFixed(2));
      }

      const newClip: TimelineClip = {
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        trackId,
        assetId: asset.id,
        name: asset.name,
        kind: asset.kind,
        startTime,
        duration: defaultDur,
        inPoint: 0,
        sourceDuration: asset.duration,
        speed: 1,
        reversed: false,
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
        muted: false,
        audioFx: createDefaultAudioFx(),
        color: createDefaultColorGrade(),
        chromaKey: createDefaultChromaKey(false),
        transform: createDefaultTransform(),
        keyframes: [],
        transitionIn: {
          type: 'none',
          duration: 0,
        },
        transitionOut: {
          type: 'none',
          duration: 0,
        },
      };

      setProject((prev) => {
        setPast((p) => [...p.slice(-24), prev.clips]);
        setFuture([]);
        return {
          ...prev,
          tracks: currentTracks,
          clips: [...prev.clips, newClip],
        };
      });
      setSelectedClipId(newClip.id);
      if (!isPlaying) {
        setPlayheadTime(newClip.startTime);
      }
      setFocusClipNonce((n) => n + 1);
    },
    [isPlaying]
  );

  const handleAddTextPreset = useCallback(
    (tpl: TextPresetTemplate) => {
      const isVi = lang === 'vi';
      setProject((prev) => {
        const workingTracks = { ...prev.tracks };
        const alloc = allocateVisualOrTextTrack(workingTracks, prev.clips, 'text');
        if (alloc.createdTrack) {
          workingTracks[alloc.createdTrack.id] = alloc.createdTrack;
        }

        const newClip: TimelineClip = {
          id: `txt-${Date.now()}`,
          trackId: alloc.trackId,
          name: isVi ? tpl.textVi : tpl.textEn,
          kind: 'text',
          startTime: Number(playheadRef.current.toFixed(2)),
          duration: 3.5,
          inPoint: 0,
          sourceDuration: 30,
          speed: 1,
          reversed: false,
          volume: 1,
          fadeIn: 0,
          fadeOut: 0,
          muted: false,
          audioFx: createDefaultAudioFx(),
          color: createDefaultColorGrade(),
          chromaKey: createDefaultChromaKey(false),
          transform: { ...createDefaultTransform(), y: tpl.style === 'lowerThird' || tpl.style === 'subtitleBox' ? 28 : 0 },
          keyframes: [],
          transitionIn: { type: 'none', duration: 0 },
          transitionOut: { type: 'none', duration: 0 },
          text: {
            text: isVi ? tpl.textVi : tpl.textEn,
            subtitle: isVi ? tpl.subtitleVi : tpl.subtitleEn,
            fontFamily: 'Plus Jakarta Sans',
            fontSize: tpl.fontSize,
            color: tpl.color,
            bgColor: tpl.bgColor,
            strokeColor: tpl.strokeColor,
            style: tpl.style,
            animation: tpl.animation,
          },
        };
        setPast((p) => [...p.slice(-24), prev.clips]);
        setFuture([]);
        setSelectedClipId(newClip.id);
        setFocusClipNonce((n) => n + 1);
        return {
          ...prev,
          tracks: workingTracks,
          clips: [...prev.clips, newClip],
        };
      });
    },
    [lang]
  );

  const handleAddStickerPreset = useCallback(
    (st: StickerPresetItem) => {
      const isVi = lang === 'vi';
      setProject((prev) => {
        const workingTracks = { ...prev.tracks };
        const alloc = allocateVisualOrTextTrack(workingTracks, prev.clips, 'image');
        if (alloc.createdTrack) {
          workingTracks[alloc.createdTrack.id] = alloc.createdTrack;
        }

        const newClip: TimelineClip = {
          id: `stk-${Date.now()}`,
          trackId: alloc.trackId,
          name: isVi ? st.labelVi : st.labelEn,
          kind: 'sticker',
          startTime: Number(playheadRef.current.toFixed(2)),
          duration: 3.0,
          inPoint: 0,
          sourceDuration: 30,
          speed: 1,
          reversed: false,
          volume: 1,
          fadeIn: 0,
          fadeOut: 0,
          muted: false,
          audioFx: createDefaultAudioFx(),
          color: createDefaultColorGrade(),
          chromaKey: createDefaultChromaKey(false),
          transform: { ...createDefaultTransform(), x: 25, y: -22, scale: 0.9 },
          keyframes: [],
          transitionIn: { type: 'none', duration: 0 },
          transitionOut: { type: 'none', duration: 0 },
          sticker: {
            kind: st.kind,
            color: st.color,
            label: st.defaultLabel,
          },
        };
        setPast((p) => [...p.slice(-24), prev.clips]);
        setFuture([]);
        setSelectedClipId(newClip.id);
        setFocusClipNonce((n) => n + 1);
        return {
          ...prev,
          tracks: workingTracks,
          clips: [...prev.clips, newClip],
        };
      });
    },
    [lang]
  );

  const handleAddRecordedVoiceover = useCallback(
    async (blob: Blob, durationSec: number) => {
      const url = URL.createObjectURL(blob);
      const id = `vo-${Date.now()}`;
      const asset: MediaAsset = {
        id,
        name: lang === 'vi' ? `Thu âm ${new Date().toLocaleTimeString()}` : `Voiceover ${new Date().toLocaleTimeString()}`,
        kind: 'audio',
        url,
        duration: durationSec,
        isVoiceover: true,
      };
      const buf = await audioEngine.preloadAssetAudio(asset);
      if (buf) {
        asset.duration = buf.duration;
        asset.waveform = audioEngine.extractWaveformFromBuffer(buf);
      }
      setUserAssets((prev) => [asset, ...prev]);

      const startAt = Number(playheadRef.current.toFixed(2));
      const workingTracks = { ...projectRef.current.tracks };
      const alloc = allocateAudioTrackForRange(workingTracks, projectRef.current.clips, startAt, asset.duration);
      if (alloc.createdTrack) {
        setProject((prev) => ({
          ...prev,
          tracks: {
            ...prev.tracks,
            [alloc.createdTrack!.id]: alloc.createdTrack!,
          },
        }));
        projectRef.current.tracks = {
          ...projectRef.current.tracks,
          [alloc.createdTrack.id]: alloc.createdTrack,
        };
      }
      handleAddMediaToTimeline(asset, alloc.trackId);
    },
    [lang, handleAddMediaToTimeline]
  );

  const handleSplitAtPlayhead = useCallback(() => {
    if (!selectedClipId) return;
    const clip = project.clips.find((c) => c.id === selectedClipId);
    if (!clip) return;
    if (project.tracks[clip.trackId]?.locked) return;

    const cutOffset = playheadRef.current - clip.startTime;
    if (cutOffset <= 0.25 || cutOffset >= clip.duration - 0.25) return;

    commitClips((prev) => {
      const left: TimelineClip = {
        ...clip,
        duration: Number(cutOffset.toFixed(2)),
        transitionOut: { type: 'none', duration: 0 },
      };
      const right: TimelineClip = {
        ...clip,
        id: `clip-${Date.now()}-r`,
        startTime: Number((clip.startTime + cutOffset).toFixed(2)),
        duration: Number((clip.duration - cutOffset).toFixed(2)),
        inPoint: Number((clip.inPoint + cutOffset).toFixed(2)),
        transitionIn: { type: 'none', duration: 0 },
        transitionOut: clip.transitionOut || { type: 'none', duration: 0 },
      };
      setSelectedClipId(right.id);
      return prev.flatMap((c) => (c.id === clip.id ? [left, right] : [c]));
    });
  }, [selectedClipId, project.clips, project.tracks, commitClips]);

  const handleToggleReverseSelected = useCallback(() => {
    if (!selectedClipId) return;
    const clip = project.clips.find((c) => c.id === selectedClipId);
    if (!clip || project.tracks[clip.trackId]?.locked) return;
    commitClips((prev) => prev.map((c) => (c.id === selectedClipId ? { ...c, reversed: !c.reversed } : c)));
  }, [selectedClipId, project.clips, project.tracks, commitClips]);

  const handleExtractAudio = useCallback(
    async (targetId?: string) => {
      const clipId = targetId || selectedClipId;
      if (!clipId) return;
      const clip = project.clips.find((c) => c.id === clipId);
      if (!clip || (clip.kind !== 'video' && clip.kind !== 'audio') || !clip.assetId) {
        showToast(t.timeline.noAudioStream);
        return;
      }

      const asset = allAssets.find((a) => a.id === clip.assetId);
      if (!asset) {
        showToast(t.timeline.noAudioStream);
        return;
      }

      const buf = await audioEngine.preloadAssetAudio(asset);
      if (!buf) {
        showToast(t.timeline.noAudioStream);
        return;
      }

      const wavBlob = await audioEngine.extractWavBlob(asset, 0, buf.duration, false);
      const audioUrl = wavBlob ? URL.createObjectURL(wavBlob) : asset.url;
      const extractedId = `ext-aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const extractedAsset: MediaAsset = {
        id: extractedId,
        name: `${clip.name} (Audio)`,
        kind: 'audio',
        url: audioUrl,
        duration: buf.duration,
        waveform: audioEngine.extractWaveformFromBuffer(buf),
        synthPreset: wavBlob ? undefined : asset.synthPreset,
      };

      setUserAssets((prev) => [extractedAsset, ...prev]);

      const clipEnd = clip.startTime + clip.duration;
      const orderedTracks = getOrderedTrackIds(project.tracks, project.clips);
      const audioTrackIds = orderedTracks.filter((id) => inferTrackKind(id, project.tracks[id]) === 'audio');
      let targetTrack: TrackId | undefined = audioTrackIds.find(
        (tid) =>
          !project.clips.some(
            (c) => c.trackId === tid && !(c.startTime + c.duration <= clip.startTime || c.startTime >= clipEnd)
          )
      );

      let extraTrackToAdd: ReturnType<typeof createNextTrack> | null = null;
      if (!targetTrack) {
        extraTrackToAdd = createNextTrack(project.tracks, 'audio');
        targetTrack = extraTrackToAdd.id;
      }

      if (extraTrackToAdd) {
        const newTrack = extraTrackToAdd;
        setProject((prev) => ({
          ...prev,
          tracks: {
            ...prev.tracks,
            [newTrack.id]: newTrack,
          },
        }));
      }

      commitClips((prev) => {
        const detachedClip: TimelineClip = {
          id: `clip-aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          trackId: targetTrack as TrackId,
          assetId: extractedAsset.id,
          name: extractedAsset.name,
          kind: 'audio',
          startTime: clip.startTime,
          duration: clip.duration,
          inPoint: clip.inPoint,
          sourceDuration: buf.duration,
          speed: clip.speed,
          reversed: clip.reversed,
          volume: clip.volume,
          fadeIn: clip.fadeIn,
          fadeOut: clip.fadeOut,
          muted: false,
          audioFx: clip.audioFx ? { ...clip.audioFx } : createDefaultAudioFx(),
          color: createDefaultColorGrade(),
          chromaKey: createDefaultChromaKey(false),
          transform: createDefaultTransform(),
          keyframes: [],
          transitionIn: { type: 'none', duration: 0 },
          transitionOut: { type: 'none', duration: 0 },
        };

        setSelectedClipId(detachedClip.id);
        return [
          ...prev.map((c) => (c.id === clip.id && c.kind === 'video' ? { ...c, muted: true } : c)),
          detachedClip,
        ];
      });

      showToast(t.timeline.audioExtractedToast);
    },
    [selectedClipId, project.clips, project.tracks, allAssets, commitClips, showToast, t.timeline.noAudioStream, t.timeline.audioExtractedToast]
  );

  const handleExportWav = useCallback(
    async (targetId?: string) => {
      const clipId = targetId || selectedClipId;
      if (!clipId) return;
      const clip = project.clips.find((c) => c.id === clipId);
      if (!clip || (clip.kind !== 'video' && clip.kind !== 'audio') || !clip.assetId) {
        showToast(t.timeline.noAudioStream);
        return;
      }
      const asset = allAssets.find((a) => a.id === clip.assetId);
      if (!asset) {
        showToast(t.timeline.noAudioStream);
        return;
      }

      const wavBlob = await audioEngine.extractWavBlob(asset, clip.inPoint, clip.duration, clip.reversed);
      if (!wavBlob) {
        showToast(t.timeline.noAudioStream);
        return;
      }

      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = clip.name.replace(/[^\w\s-]/g, '').trim() || 'cinepro-audio';
      a.download = `${safeName}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    },
    [selectedClipId, project.clips, allAssets, showToast, t.timeline.noAudioStream]
  );

  const handleSplitterPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startY = e.clientY;
      const startHeight = timelineHeight;

      const onMove = (ev: PointerEvent) => {
        const delta = startY - ev.clientY;
        const clamped = Math.max(210, Math.min(480, Math.round(startHeight + delta)));
        setTimelineHeight(clamped);
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [timelineHeight]
  );

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedClipId) return;
    const clip = project.clips.find((c) => c.id === selectedClipId);
    if (!clip) return;
    commitClips((prev) => {
      const clone: TimelineClip = {
        ...clip,
        id: `clip-${Date.now()}-dup`,
        startTime: Number((clip.startTime + clip.duration).toFixed(2)),
      };
      setSelectedClipId(clone.id);
      return [...prev, clone];
    });
  }, [selectedClipId, project.clips, commitClips]);

  const handleDeleteSelected = useCallback(
    (ripple: boolean) => {
      if (!selectedClipId) return;
      const target = project.clips.find((c) => c.id === selectedClipId);
      if (!target || project.tracks[target.trackId]?.locked) return;

      commitClips((prev) => {
        const filtered = prev.filter((c) => c.id !== selectedClipId);
        if (!ripple) return filtered;
        return filtered.map((c) => {
          if (c.trackId === target.trackId && c.startTime > target.startTime) {
            return { ...c, startTime: Math.max(0, Number((c.startTime - target.duration).toFixed(2))) };
          }
          return c;
        });
      });
      setSelectedClipId(null);
    },
    [selectedClipId, project.clips, project.tracks, commitClips]
  );

  const handleMoveOrTrimClip = useCallback(
    (clipId: string, startTime: number, duration: number, inPoint: number, newTrackId?: TrackId) => {
      setProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === clipId
            ? {
                ...c,
                startTime,
                duration,
                inPoint,
                trackId: newTrackId ?? c.trackId,
              }
            : c
        ),
      }));
    },
    []
  );

  const handleUpdateClipTransform = useCallback((clipId: string, x: number, y: number) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.id === clipId
          ? {
              ...c,
              transform: {
                ...c.transform,
                x,
                y,
              },
            }
          : c
      ),
    }));
  }, []);

  const handleResizeOverlayClip = useCallback((clipId: string, patch: { fontSize?: number; scale?: number }) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => {
        if (c.id !== clipId) return c;
        return {
          ...c,
          text: c.text && typeof patch.fontSize === 'number' ? { ...c.text, fontSize: patch.fontSize } : c.text,
          transform:
            typeof patch.scale === 'number'
              ? { ...c.transform, scale: patch.scale }
              : c.transform,
        };
      }),
    }));
  }, []);

  const handleUpdateClip = useCallback((clipId: string, updater: (c: TimelineClip) => TimelineClip) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === clipId ? updater(c) : c)),
    }));
  }, []);

  const handleToggleTrackProp = useCallback((trackId: TrackId, prop: 'locked' | 'muted' | 'hidden') => {
    setProject((prev) => ({
      ...prev,
      tracks: {
        ...prev.tracks,
        [trackId]: {
          ...prev.tracks[trackId],
          [prop]: !prev.tracks[trackId]?.[prop],
        },
      },
    }));
  }, []);

  const handleAddTrack = useCallback((kind: TrackKind) => {
    setProject((prev) => {
      const nextTrack = createNextTrack(prev.tracks, kind);
      return {
        ...prev,
        tracks: {
          ...prev.tracks,
          [nextTrack.id]: nextTrack,
        },
      };
    });
  }, []);

  const handleRemoveTrack = useCallback((trackId: TrackId) => {
    const CORE_IDS = new Set(['V1', 'V2', 'I1', 'T1', 'A1']);
    if (CORE_IDS.has(trackId)) return;
    setProject((prev) => {
      if (prev.clips.some((c) => c.trackId === trackId)) return prev;
      const nextTracks = { ...prev.tracks };
      delete nextTracks[trackId];
      return { ...prev, tracks: nextTracks };
    });
  }, []);

  const handleMoveTrack = useCallback((trackId: TrackId, target: 'up' | 'down' | number) => {
    setProject((prev) => ({
      ...prev,
      tracks: reorderTracks(prev.tracks, prev.clips, trackId, target),
    }));
  }, []);

  // PC Keyboard Shortcuts (Space, S, R, Delete, Ctrl+Z, Ctrl+Y, ArrowLeft/Right)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.key === 's' || e.key === 'S') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleToggleReverseSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(playheadRef.current - 1 / perf.previewFps);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(playheadRef.current + 1 / perf.previewFps);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleTogglePlay,
    handleSplitAtPlayhead,
    handleToggleReverseSelected,
    handleDeleteSelected,
    handleUndo,
    handleRedo,
    handleSeek,
    perf.previewFps,
  ]);

  const handleExtractAudioSelected = useCallback(() => {
    void handleExtractAudio();
  }, [handleExtractAudio]);

  const quickAddDefaultText = useCallback(() => {
    handleAddTextPreset({
      id: 'quick-txt',
      labelVi: 'Chữ mặc định',
      labelEn: 'Plain Text',
      textVi: 'NHẬP NỘI DUNG CHỮ',
      textEn: 'ENTER YOUR TEXT',
      subtitleVi: '',
      subtitleEn: '',
      style: 'clean',
      animation: 'none',
      color: '#FFFFFF',
      bgColor: '#0F172A',
      strokeColor: '#000000',
      fontSize: 48,
    });
  }, [handleAddTextPreset]);

  return (
    <div
      data-platform={devicePlatform}
      className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[#0B0D12] text-slate-100 pb-20 lg:pb-0"
    >
      <HeaderBar
        t={t}
        lang={lang}
        activeTab={activeTab}
        lastSavedAt={lastSavedAt}
        onSelectTab={setActiveTab}
        onNewProject={handleOpenNewProject}
        onSaveProjectNow={handleSaveProjectNow}
        onToggleLanguage={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
        onOpenExport={() => {
          setIsPlaying(false);
          audioEngine.stopAll();
          setIsExportOpen(true);
        }}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed top-14 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-sky-500/40 bg-[#11151F]/95 px-4 py-2 text-xs font-medium text-sky-200 shadow-xl backdrop-blur-md"
        >
          {toastMsg}
        </div>
      )}

      {/* Desktop Wide Scrollable Horizontal Studio (lg+) */}
      <main className="hidden lg:flex flex-1 flex-col">
        {activeTab === 'guide' ? (
          <div className="min-h-[620px] p-3">
            <GuidePanel t={t} />
          </div>
        ) : activeTab === 'performance' ? (
          <div className="grid min-h-[600px] grid-cols-12 gap-3 p-3">
            <div className="col-span-6 min-h-[560px]">
              <PerformancePanel
                t={t}
                perf={perf}
                clips={project.clips}
                playheadTime={playheadTime}
                onChangePerf={setPerf}
              />
            </div>
            <div className="col-span-6 flex flex-col min-h-[560px]">
              <PreviewMonitor
                t={t}
                clips={project.clips}
                assets={allAssets}
                tracks={project.tracks}
                aspectRatio={project.aspectRatio}
                playheadTime={playheadTime}
                totalDuration={totalDuration}
                isPlaying={isPlaying}
                perf={perf}
                selectedClipId={selectedClipId}
                onSelectClip={setSelectedClipId}
                onUpdateClipTransform={handleUpdateClipTransform}
                onResizeOverlayClip={handleResizeOverlayClip}
                onChangeAspectRatio={(r: AspectRatio) => setProject((p) => ({ ...p, aspectRatio: r }))}
                onChangePreviewFps={(fps) => setPerf((p) => ({ ...p, previewFps: fps }))}
                onTogglePlay={handleTogglePlay}
                onSeek={handleSeek}
                onImportFiles={handleImportFiles}
              />
            </div>
          </div>
        ) : (
          <>
            {/* Spacious Upper Horizontal Workspace */}
            <div className="flex min-h-[490px] xl:min-h-[560px] gap-2.5 px-2.5 pt-2.5">
              {(activeTab === 'library' || showLibrary) && (
                <div
                  className={
                    activeTab === 'library'
                      ? 'h-[500px] xl:h-[560px] w-[340px] xl:w-[420px] shrink-0'
                      : 'h-[500px] xl:h-[560px] w-[230px] xl:w-[275px] 2xl:w-[305px] shrink-0'
                  }
                >
                  <MediaLibraryPanel
                    t={t}
                    lang={lang}
                    projectName={project.name}
                    audioAssets={audioAssets}
                    savedProjects={savedProjects}
                    onChangeProjectName={(name) => setProject((p) => ({ ...p, name }))}
                    onImportFiles={handleImportFiles}
                    onAddMediaToTimeline={handleAddMediaToTimeline}
                    onAddTextPreset={handleAddTextPreset}
                    onAddStickerPreset={handleAddStickerPreset}
                    onAddRecordedVoiceover={handleAddRecordedVoiceover}
                    onSaveProjectNow={handleSaveProjectNow}
                    onLoadSavedProject={handleLoadSavedProject}
                    onDeleteSavedProject={handleDeleteSavedProject}
                  />
                </div>
              )}

              <div className="flex-1 min-w-0 flex flex-col">
                <PreviewMonitor
                  t={t}
                  clips={project.clips}
                  assets={allAssets}
                  tracks={project.tracks}
                  aspectRatio={project.aspectRatio}
                  playheadTime={playheadTime}
                  totalDuration={totalDuration}
                  isPlaying={isPlaying}
                  perf={perf}
                  selectedClipId={selectedClipId}
                  onSelectClip={setSelectedClipId}
                  onUpdateClipTransform={handleUpdateClipTransform}
                  onResizeOverlayClip={handleResizeOverlayClip}
                  showLibrary={showLibrary}
                  showInspector={showInspector}
                  onToggleLibrary={() => setShowLibrary((v) => !v)}
                  onToggleInspector={() => setShowInspector((v) => !v)}
                  onChangeAspectRatio={(r: AspectRatio) => setProject((p) => ({ ...p, aspectRatio: r }))}
                  onChangePreviewFps={(fps) => setPerf((p) => ({ ...p, previewFps: fps }))}
                  onTogglePlay={handleTogglePlay}
                  onSeek={handleSeek}
                  onImportFiles={handleImportFiles}
                />
              </div>

              {activeTab === 'editor' && showInspector && (
                <div className="h-[500px] xl:h-[560px] w-[250px] xl:w-[295px] 2xl:w-[325px] shrink-0">
                  <InspectorPanel
                    t={t}
                    clip={selectedClip}
                    playheadTime={playheadTime}
                    onUpdateClip={handleUpdateClip}
                    onExtractAudio={handleExtractAudio}
                    onExportWav={handleExportWav}
                  />
                </div>
              )}
            </div>

            {/* Draggable Horizontal Splitter Bar */}
            <div
              role="separator"
              aria-orientation="horizontal"
              onPointerDown={handleSplitterPointerDown}
              className="group flex h-3 shrink-0 cursor-row-resize select-none items-center justify-center px-2.5"
            >
              <div className="h-1 w-24 rounded-full bg-slate-700/80 transition-colors group-hover:bg-sky-400" />
            </div>

            {/* Full-Width Bottom Multi-Track Timeline */}
            <div className="px-2.5 pb-3 shrink-0">
              <TimelinePanel
                t={t}
                clips={project.clips}
                assets={allAssets}
                tracks={project.tracks}
                selectedClipId={selectedClipId}
                playheadTime={playheadTime}
                totalDuration={totalDuration}
                canUndo={past.length > 0}
                canRedo={future.length > 0}
                perf={perf}
                heightPx={timelineHeight}
                focusClipNonce={focusClipNonce}
                onSelectClip={setSelectedClipId}
                onSeek={handleSeek}
                onMoveOrTrimClip={handleMoveOrTrimClip}
                onSplitAtPlayhead={handleSplitAtPlayhead}
                onExtractAudioSelected={handleExtractAudioSelected}
                onToggleReverseSelected={handleToggleReverseSelected}
                onDuplicateSelected={handleDuplicateSelected}
                onDeleteSelected={handleDeleteSelected}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onQuickAddText={quickAddDefaultText}
                onToggleTrackProp={handleToggleTrackProp}
                onAddTrack={handleAddTrack}
                onRemoveTrack={handleRemoveTrack}
                onMoveTrack={handleMoveTrack}
              />
            </div>
          </>
        )}
      </main>

      {/* Mobile & Tablet Wide Scrollable Studio (iOS & Android Portrait / Landscape) */}
      <main className="flex flex-col gap-2.5 p-2 lg:hidden">
        {/* 1. Full-Width Large Preview Monitor */}
        <section ref={mobilePreviewRef} className="w-full flex flex-col">
          <PreviewMonitor
            t={t}
            clips={project.clips}
            assets={allAssets}
            tracks={project.tracks}
            aspectRatio={project.aspectRatio}
            playheadTime={playheadTime}
            totalDuration={totalDuration}
            isPlaying={isPlaying}
            perf={perf}
            selectedClipId={selectedClipId}
            onSelectClip={setSelectedClipId}
            onUpdateClipTransform={handleUpdateClipTransform}
            onResizeOverlayClip={handleResizeOverlayClip}
            onChangeAspectRatio={(r: AspectRatio) => setProject((p) => ({ ...p, aspectRatio: r }))}
            onChangePreviewFps={(fps) => setPerf((p) => ({ ...p, previewFps: fps }))}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onImportFiles={handleImportFiles}
          />
        </section>

        {/* 2. Full-Width Multi-Track Timeline */}
        <section ref={mobileTimelineRef} className="w-full scroll-mt-14">
          <TimelinePanel
            t={t}
            clips={project.clips}
            assets={allAssets}
            tracks={project.tracks}
            selectedClipId={selectedClipId}
            playheadTime={playheadTime}
            totalDuration={totalDuration}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            perf={perf}
            heightPx={310}
            focusClipNonce={focusClipNonce}
            onSelectClip={setSelectedClipId}
            onSeek={handleSeek}
            onMoveOrTrimClip={handleMoveOrTrimClip}
            onSplitAtPlayhead={handleSplitAtPlayhead}
            onExtractAudioSelected={handleExtractAudioSelected}
            onToggleReverseSelected={handleToggleReverseSelected}
            onDuplicateSelected={handleDuplicateSelected}
            onDeleteSelected={handleDeleteSelected}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onQuickAddText={quickAddDefaultText}
            onToggleTrackProp={handleToggleTrackProp}
            onAddTrack={handleAddTrack}
            onRemoveTrack={handleRemoveTrack}
            onMoveTrack={handleMoveTrack}
          />
        </section>

        {/* 3. Scrollable Tool Deck Below Timeline (Inspector, Media Library, CPU, Guide) */}
        <section ref={mobileDeckRef} className="w-full scroll-mt-14 flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-800/90 bg-[#11151F] p-1.5">
            {(
              [
                { id: 'inspector', label: t.mobileTabs.edit, icon: Sliders },
                { id: 'library', label: t.mobileTabs.media, icon: FolderOpen },
                { id: 'performance', label: t.mobileTabs.cpu, icon: Cpu },
                { id: 'guide', label: t.mobileTabs.guide, icon: BookOpen },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = mobileDeckTool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMobileDeckTool(item.id);
                    setMobileTool(item.id);
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors ${
                    active ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="min-h-[480px] w-full">
            {mobileDeckTool === 'inspector' && (
              <InspectorPanel
                t={t}
                clip={selectedClip}
                playheadTime={playheadTime}
                onUpdateClip={handleUpdateClip}
                onExtractAudio={handleExtractAudio}
                onExportWav={handleExportWav}
              />
            )}

            {mobileDeckTool === 'library' && (
              <MediaLibraryPanel
                t={t}
                lang={lang}
                projectName={project.name}
                audioAssets={audioAssets}
                savedProjects={savedProjects}
                onChangeProjectName={(name) => setProject((p) => ({ ...p, name }))}
                onImportFiles={handleImportFiles}
                onAddMediaToTimeline={(asset, tr) => {
                  handleAddMediaToTimeline(asset, tr);
                  mobileTimelineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                onAddTextPreset={(tpl) => {
                  handleAddTextPreset(tpl);
                  setMobileDeckTool('inspector');
                }}
                onAddStickerPreset={(st) => {
                  handleAddStickerPreset(st);
                  setMobileDeckTool('inspector');
                }}
                onAddRecordedVoiceover={handleAddRecordedVoiceover}
                onSaveProjectNow={handleSaveProjectNow}
                onLoadSavedProject={handleLoadSavedProject}
                onDeleteSavedProject={handleDeleteSavedProject}
              />
            )}

            {mobileDeckTool === 'performance' && (
              <PerformancePanel
                t={t}
                perf={perf}
                clips={project.clips}
                playheadTime={playheadTime}
                onChangePerf={setPerf}
              />
            )}

            {mobileDeckTool === 'guide' && <GuidePanel t={t} />}
          </div>
        </section>
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile Studio Navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-14 grid-cols-5 items-center border-t border-slate-800 bg-[#0B0D12]/95 backdrop-blur-md pb-safe lg:hidden"
      >
        {(
          [
            { id: 'library', label: t.mobileTabs.media, icon: FolderOpen },
            { id: 'timeline', label: t.mobileTabs.timeline, icon: Film },
            { id: 'inspector', label: t.mobileTabs.edit, icon: Sliders },
            { id: 'performance', label: t.mobileTabs.cpu, icon: Cpu },
            { id: 'guide', label: t.mobileTabs.guide, icon: BookOpen },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = mobileTool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleMobileNavSelect(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Export Studio Modal (Full HD, 2K, 4K · 30/60 FPS) */}
      <ExportModal
        t={t}
        isOpen={isExportOpen}
        clips={project.clips}
        assets={allAssets}
        tracks={project.tracks}
        aspectRatio={project.aspectRatio}
        totalDuration={totalDuration}
        perfConfig={perf}
        onClose={() => setIsExportOpen(false)}
      />

      {/* New Project Save Confirmation Dialog */}
      {isNewProjectOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#121722] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                  <FilePlus2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-100">{t.newProjectModal.title}</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewProjectOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                aria-label={t.newProjectModal.cancel}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-300">{t.newProjectModal.desc}</p>

            <div className="mt-4">
              <label className="mb-1.5 block text-[11px] font-semibold text-slate-400">
                {t.newProjectModal.nameLabel}
              </label>
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder={t.newProjectModal.defaultName}
                className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-slate-100 outline-none focus:border-sky-500"
              />
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleConfirmNewProject(true)}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400"
              >
                <Save className="h-4 w-4" />
                <span>{t.newProjectModal.saveAndNew}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirmNewProject(false)}
                  className="min-h-[38px] rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
                >
                  {t.newProjectModal.discardAndNew}
                </button>
                <button
                  type="button"
                  onClick={() => setIsNewProjectOpen(false)}
                  className="min-h-[38px] rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700"
                >
                  {t.newProjectModal.cancel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
