import {
  AspectRatio,
  AudioEffectsConfig,
  ChromaKeyConfig,
  ColorGrade,
  ColorPreset,
  DevicePlatform,
  ExportResolution,
  Language,
  MediaAsset,
  PerformanceConfig,
  ProjectState,
  StickerKind,
  SynthAudioPreset,
  TextAnimation,
  TextStylePreset,
  TimelineClip,
  TrackId,
  TrackKind,
  TrackState,
  TransformConfig,
} from '../types/editor';

export function detectDevicePlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'pc';
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'pc';
}

export function createDefaultColorGrade(): ColorGrade {
  return {
    preset: 'original',
    brightness: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    vignette: 0,
    blur: 0,
  };
}

export function createDefaultChromaKey(enabled = false): ChromaKeyConfig {
  return {
    enabled,
    color: '#00b140',
    tolerance: 48,
    feather: 14,
    spillReduction: 35,
  };
}

export function createDefaultTransform(): TransformConfig {
  return {
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    opacity: 1,
    blendMode: 'source-over',
    flipH: false,
    flipV: false,
    kenBurns: 'none',
  };
}

export function createDefaultAudioFx(): AudioEffectsConfig {
  return {
    fxPreset: 'none',
    gainDb: 0,
    bassDb: 0,
    trebleDb: 0,
    pan: 0,
  };
}

export function getPresetColorValues(preset: ColorPreset): Partial<ColorGrade> {
  switch (preset) {
    case 'tealOrange':
      return { brightness: 2, contrast: 18, saturation: 16, temperature: 12, vignette: 24, blur: 0 };
    case 'vintage':
      return { brightness: -4, contrast: 10, saturation: -25, temperature: 22, vignette: 35, blur: 0 };
    case 'noir':
      return { brightness: 0, contrast: 32, saturation: -100, temperature: 0, vignette: 40, blur: 0 };
    case 'vivid':
      return { brightness: 6, contrast: 14, saturation: 38, temperature: 4, vignette: 10, blur: 0 };
    case 'pastel':
      return { brightness: 12, contrast: -10, saturation: -12, temperature: 8, vignette: 8, blur: 0 };
    case 'cyberCool':
      return { brightness: -2, contrast: 22, saturation: 24, temperature: -24, vignette: 28, blur: 0 };
    case 'original':
    default:
      return { brightness: 0, contrast: 0, saturation: 0, temperature: 0, vignette: 0, blur: 0 };
  }
}

export function generateSynthWaveform(preset: SynthAudioPreset, bars = 48): number[] {
  const out: number[] = [];
  let seed = preset.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  for (let i = 0; i < bars; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    const base = seed / 233280;
    if (preset.startsWith('sfx')) {
      const env = Math.max(0.08, 1 - i / bars);
      out.push(Math.min(1, (0.35 + base * 0.65) * env));
    } else {
      const beat = i % 4 === 0 ? 0.95 : i % 2 === 0 ? 0.72 : 0.45;
      out.push(Math.min(1, 0.2 + base * 0.45 + beat * 0.35));
    }
  }
  return out;
}

export function getBuiltinAudioAssets(lang: Language): MediaAsset[] {
  const isVi = lang === 'vi';
  const list: Array<{ id: string; name: string; preset: SynthAudioPreset; duration: number }> = [
    { id: 'bgm-lofi', name: isVi ? 'Nhạc Lo-Fi Thư Giãn' : 'Lo-Fi Chill Beat', preset: 'lofiChill', duration: 18 },
    { id: 'bgm-upbeat', name: isVi ? 'Nhạc Vlog Năng Động' : 'Upbeat Vlog Groove', preset: 'upbeatVlog', duration: 16 },
    { id: 'bgm-epic', name: isVi ? 'Nhạc Điện Ảnh Hùng Tráng' : 'Epic Cinematic Pulse', preset: 'epicCinema', duration: 18 },
    { id: 'bgm-acoustic', name: isVi ? 'Guitar Ấm Áp' : 'Warm Acoustic', preset: 'acousticWarm', duration: 16 },
    { id: 'sfx-whoosh', name: isVi ? 'Tiếng Gió Lướt (Whoosh)' : 'Transition Whoosh', preset: 'sfxWhoosh', duration: 1.4 },
    { id: 'sfx-pop', name: isVi ? 'Tiếng Bật Nảy (Pop)' : 'UI Pop', preset: 'sfxPop', duration: 0.8 },
    { id: 'sfx-boom', name: isVi ? 'Tiếng Trống Trầm (Boom)' : 'Cinema Bass Boom', preset: 'sfxBoom', duration: 1.8 },
    { id: 'sfx-chime', name: isVi ? 'Chuông Sáng (Chime)' : 'Bright Chime', preset: 'sfxChime', duration: 1.6 },
  ];

  return list.map((item) => ({
    id: item.id,
    name: item.name,
    kind: 'audio',
    url: `synth://${item.preset}`,
    duration: item.duration,
    synthPreset: item.preset,
    isSample: true,
    waveform: generateSynthWaveform(item.preset),
  }));
}

export interface TextPresetTemplate {
  id: string;
  labelVi: string;
  labelEn: string;
  textVi: string;
  textEn: string;
  subtitleVi: string;
  subtitleEn: string;
  style: TextStylePreset;
  animation: TextAnimation;
  color: string;
  bgColor: string;
  strokeColor: string;
  fontSize: number;
}

export const TEXT_PRESET_TEMPLATES: TextPresetTemplate[] = [
  {
    id: 'tpl-plain',
    labelVi: 'Chữ mặc định (Không hiệu ứng)',
    labelEn: 'Plain Text (No Effects)',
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
  },
  {
    id: 'tpl-cinematic',
    labelVi: 'Tiêu đề Điện ảnh',
    labelEn: 'Cinematic Title',
    textVi: 'HÀNH TRÌNH RỰC RỠ',
    textEn: 'THE GOLDEN JOURNEY',
    subtitleVi: '',
    subtitleEn: '',
    style: 'cinematic',
    animation: 'none',
    color: '#F8FAFC',
    bgColor: '#0F172A',
    strokeColor: '#020617',
    fontSize: 54,
  },
  {
    id: 'tpl-lower-third',
    labelVi: 'Bảng tên góc dưới',
    labelEn: 'Lower Third Nameplate',
    textVi: 'Trần Cường · Đạo diễn hình ảnh',
    textEn: 'Alex Rivera · Film Director',
    subtitleVi: '',
    subtitleEn: '',
    style: 'lowerThird',
    animation: 'none',
    color: '#FFFFFF',
    bgColor: '#0284C7',
    strokeColor: '#0F172A',
    fontSize: 34,
  },
  {
    id: 'tpl-subtitle',
    labelVi: 'Phụ đề hộp tối',
    labelEn: 'Subtitle Box',
    textVi: 'Ánh sáng bình minh phủ khắp thung lũng.',
    textEn: 'Morning mist settles across the valley.',
    subtitleVi: '',
    subtitleEn: '',
    style: 'subtitleBox',
    animation: 'none',
    color: '#F8FAFC',
    bgColor: '#090D16',
    strokeColor: '#000000',
    fontSize: 30,
  },
  {
    id: 'tpl-neon',
    labelVi: 'Chữ nổi bật Vlog',
    labelEn: 'Bold Vlog Highlight',
    textVi: 'ĐỪNG BỎ LỠ!',
    textEn: 'WATCH THIS!',
    subtitleVi: '',
    subtitleEn: '',
    style: 'neon',
    animation: 'none',
    color: '#38BDF8',
    bgColor: '#0F172A',
    strokeColor: '#0C4A6E',
    fontSize: 58,
  },
];

export interface StickerPresetItem {
  kind: StickerKind;
  labelVi: string;
  labelEn: string;
  defaultLabel: string;
  color: string;
}

export const STICKER_PRESETS: StickerPresetItem[] = [
  { kind: 'subscribe', labelVi: 'Nút Đăng Ký', labelEn: 'Subscribe Badge', defaultLabel: 'ĐĂNG KÝ', color: '#EF4444' },
  { kind: 'like', labelVi: 'Thả Tim / Like', labelEn: 'Like Heart', defaultLabel: 'THÍCH', color: '#F43F5E' },
  { kind: 'rec', labelVi: 'Khung Quay REC', labelEn: 'REC Viewfinder', defaultLabel: 'REC 4K', color: '#EF4444' },
  { kind: 'star', labelVi: 'Ngôi Sao Nổi Bật', labelEn: 'Highlight Star', defaultLabel: 'TOP 4K', color: '#F59E0B' },
  { kind: 'arrow', labelVi: 'Mũi Tên Chỉ Dẫn', labelEn: 'Pointer Arrow', defaultLabel: '', color: '#38BDF8' },
  { kind: 'frame', labelVi: 'Khung Điện Ảnh', labelEn: 'Cinema Frame', defaultLabel: '21:9', color: '#E2E8F0' },
  { kind: 'fire', labelVi: 'Biểu Tượng Hot', labelEn: 'Trending Flame', defaultLabel: 'HOT', color: '#F97316' },
];

export function detectOptimalPerformanceConfig(): PerformanceConfig {
  const isTouch =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;

  if (isTouch || cores <= 4) {
    return {
      previewResolution: '480p',
      previewFps: 30,
      ecoThermalMode: true,
      hardwareAccel: true,
      audioDucking: false,
      showWaveforms: false,
    };
  }

  return {
    previewResolution: '720p',
    previewFps: 30,
    ecoThermalMode: false,
    hardwareAccel: true,
    audioDucking: false,
    showWaveforms: true,
  };
}

export function getAspectDimensions(ratio: AspectRatio, baseHeight: number): { width: number; height: number } {
  switch (ratio) {
    case '9:16':
      return { width: Math.round((baseHeight * 9) / 16 / 2) * 2, height: baseHeight };
    case '1:1':
      return { width: baseHeight, height: baseHeight };
    case '4:5':
      return { width: Math.round((baseHeight * 4) / 5 / 2) * 2, height: baseHeight };
    case '21:9':
      return { width: Math.round((baseHeight * 21) / 9 / 2) * 2, height: baseHeight };
    case '16:9':
    default:
      return { width: Math.round((baseHeight * 16) / 9 / 2) * 2, height: baseHeight };
  }
}

export function getExportPixelSize(ratio: AspectRatio, res: ExportResolution): { width: number; height: number } {
  const shortSide =
    res === '4K' ? 2160 : res === '2K' ? 1440 : res === '1080p' ? 1080 : res === '720p' ? 720 : 480;
  if (ratio === '9:16') {
    return { width: shortSide, height: Math.round((shortSide * 16) / 9 / 2) * 2 };
  }
  if (ratio === '4:5') {
    return { width: shortSide, height: Math.round((shortSide * 5) / 4 / 2) * 2 };
  }
  if (ratio === '1:1') {
    return { width: shortSide, height: shortSide };
  }
  if (ratio === '21:9') {
    return { width: Math.round((shortSide * 21) / 9 / 2) * 2, height: shortSide };
  }
  return { width: Math.round((shortSide * 16) / 9 / 2) * 2, height: shortSide };
}

export function inferTrackKind(trackId: string, track?: TrackState): TrackKind {
  if (track?.kind) return track.kind;
  if (trackId.startsWith('T')) return 'text';
  if (trackId.startsWith('A')) return 'audio';
  if (trackId.startsWith('I')) return 'image';
  if (trackId === 'V1') return 'video';
  return 'overlay';
}

export function getOrderedTrackIds(
  tracks: Record<TrackId, TrackState>,
  clips: TimelineClip[] = []
): TrackId[] {
  const idSet = new Set<string>(Object.keys(tracks));
  for (const c of clips) {
    if (c.trackId) idSet.add(c.trackId);
  }

  const parseNum = (id: string) => {
    const m = id.match(/\d+/);
    return m ? parseInt(m[0], 10) : 1;
  };

  const isAudioTrack = (id: string): boolean => inferTrackKind(id, tracks[id]) === 'audio';

  const rankGroup = (id: string): number => {
    const k = inferTrackKind(id, tracks[id]);
    if (k === 'text') return 0;
    if (k === 'image') return 1;
    if (k === 'overlay' || k === 'video') return 2;
    return 3;
  };

  return Array.from(idSet).sort((a, b) => {
    // Audio tracks ALWAYS stay below all Video, Image, and Text tracks
    const audioA = isAudioTrack(a) ? 1 : 0;
    const audioB = isAudioTrack(b) ? 1 : 0;
    if (audioA !== audioB) return audioA - audioB;

    const oa = tracks[a]?.order;
    const ob = tracks[b]?.order;
    if (typeof oa === 'number' && typeof ob === 'number' && oa !== ob) {
      return oa - ob;
    }
    const ga = rankGroup(a);
    const gb = rankGroup(b);
    if (ga !== gb) return ga - gb;
    const na = parseNum(a);
    const nb = parseNum(b);
    if (audioA === 1) return na - nb;
    return nb - na;
  });
}

export function normalizeTrackOrders(
  tracks: Record<TrackId, TrackState>,
  orderedIds: TrackId[]
): Record<TrackId, TrackState> {
  const next: Record<TrackId, TrackState> = { ...tracks };
  orderedIds.forEach((id, idx) => {
    const existing = next[id];
    next[id] = existing
      ? { ...existing, order: idx }
      : {
          id,
          kind: inferTrackKind(id),
          order: idx,
          locked: false,
          muted: false,
          hidden: false,
        };
  });
  return next;
}

export function reorderTracks(
  tracks: Record<TrackId, TrackState>,
  clips: TimelineClip[],
  trackId: TrackId,
  target: 'up' | 'down' | number
): Record<TrackId, TrackState> {
  const ordered = getOrderedTrackIds(tracks, clips);
  const visualIds = ordered.filter((id) => inferTrackKind(id, tracks[id]) !== 'audio');
  const audioIds = ordered.filter((id) => inferTrackKind(id, tracks[id]) === 'audio');

  const isAudio = inferTrackKind(trackId, tracks[trackId]) === 'audio';
  const group = isAudio ? audioIds : visualIds;
  const currentGroupIdx = group.indexOf(trackId);
  if (currentGroupIdx === -1) return tracks;

  let rawTargetGroupIdx: number;
  if (target === 'up') {
    rawTargetGroupIdx = currentGroupIdx - 1;
  } else if (target === 'down') {
    rawTargetGroupIdx = currentGroupIdx + 1;
  } else {
    rawTargetGroupIdx = isAudio ? target - visualIds.length : target;
  }

  const targetGroupIdx = Math.max(0, Math.min(group.length - 1, rawTargetGroupIdx));
  if (targetGroupIdx === currentGroupIdx) return tracks;

  const [moved] = group.splice(currentGroupIdx, 1);
  group.splice(targetGroupIdx, 0, moved);
  return normalizeTrackOrders(tracks, [...visualIds, ...audioIds]);
}

export function createNextTrack(tracks: Record<TrackId, TrackState>, kind: TrackKind): TrackState {
  const prefix = kind === 'text' ? 'T' : kind === 'image' ? 'I' : kind === 'audio' ? 'A' : 'V';
  let num = 1;
  while (tracks[`${prefix}${num}`]) {
    num++;
  }
  const id = `${prefix}${num}`;
  const orders = Object.values(tracks)
    .map((tr) => tr.order)
    .filter((o): o is number => typeof o === 'number');
  const minOrder = orders.length > 0 ? Math.min(...orders) : 0;
  const maxOrder = orders.length > 0 ? Math.max(...orders) : 4;

  return {
    id,
    kind,
    order: kind === 'audio' ? maxOrder + 1 : minOrder - 1,
    locked: false,
    muted: false,
    hidden: false,
  };
}

export function createInitialTracks(): Record<TrackId, TrackState> {
  return {
    T1: { id: 'T1', kind: 'text', order: 0, locked: false, muted: false, hidden: false },
    I1: { id: 'I1', kind: 'image', order: 1, locked: false, muted: false, hidden: false },
    V2: { id: 'V2', kind: 'video', order: 2, locked: false, muted: false, hidden: false },
    V1: { id: 'V1', kind: 'video', order: 3, locked: false, muted: false, hidden: false },
    A1: { id: 'A1', kind: 'audio', order: 4, locked: false, muted: false, hidden: false },
  };
}

export function createEmptyProject(lang: Language, customName?: string): ProjectState {
  const isVi = lang === 'vi';
  return {
    id: `proj-${Date.now()}`,
    name: customName?.trim() || (isVi ? 'Dự án mới' : 'New Project'),
    aspectRatio: '16:9',
    clips: [],
    tracks: createInitialTracks(),
  };
}
