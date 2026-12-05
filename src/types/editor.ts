export type Language = 'vi' | 'en';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '21:9';

export type TrackId = string;

export type TrackKind = 'video' | 'overlay' | 'image' | 'text' | 'audio';

export type MediaKind = 'video' | 'image' | 'audio';

export type DevicePlatform = 'pc' | 'ios' | 'android';

export type TransitionType =
  | 'none'
  | 'crossfade'
  | 'fadeBlack'
  | 'slideLeft'
  | 'slideRight'
  | 'slideUp'
  | 'slideDown'
  | 'wipeLeft'
  | 'wipeRight'
  | 'wipeUp'
  | 'wipeDown'
  | 'splitHorizontal'
  | 'splitVertical'
  | 'curtainOpen'
  | 'diamondWipe'
  | 'iris'
  | 'zoomIn'
  | 'zoomOut'
  | 'whipBlur'
  | 'spinRotate'
  | 'radialSpin'
  | 'pixelate'
  | 'flashWhite'
  | 'glitch'
  | 'rgbSplit'
  | 'filmBurn';

export type ColorPreset =
  | 'original'
  | 'tealOrange'
  | 'vintage'
  | 'noir'
  | 'vivid'
  | 'pastel'
  | 'cyberCool';

export type KenBurnsMode = 'none' | 'zoomIn' | 'zoomOut' | 'panLeft' | 'panRight';

export type BlendModeType = 'source-over' | 'screen' | 'multiply' | 'overlay' | 'lighten';

export type TextStylePreset = 'clean' | 'lowerThird' | 'cinematic' | 'neon' | 'subtitleBox';

export type TextAnimation = 'none' | 'fade' | 'pop' | 'slideUp' | 'typewriter';

export type TextFontFamily =
  | 'Plus Jakarta Sans'
  | 'Be Vietnam Pro'
  | 'DM Sans'
  | 'Montserrat'
  | 'Roboto'
  | 'Quicksand'
  | 'Oswald'
  | 'Anton'
  | 'Archivo Black'
  | 'Chakra Petch'
  | 'Bricolage Grotesque'
  | 'Playfair Display'
  | 'Lora'
  | 'Merriweather'
  | 'Dancing Script'
  | 'Pacifico'
  | 'JetBrains Mono'
  | 'System UI';

export type AudioFxPreset = 'none' | 'classic' | 'rap' | 'sport' | 'cinema' | 'podcast' | 'radio';

export type StickerKind = 'subscribe' | 'like' | 'rec' | 'star' | 'arrow' | 'frame' | 'fire';

export type SynthAudioPreset =
  | 'lofiChill'
  | 'upbeatVlog'
  | 'epicCinema'
  | 'acousticWarm'
  | 'sfxWhoosh'
  | 'sfxPop'
  | 'sfxBoom'
  | 'sfxChime';

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  url: string;
  duration: number;
  width?: number;
  height?: number;
  synthPreset?: SynthAudioPreset;
  isSample?: boolean;
  isVoiceover?: boolean;
  waveform?: number[];
}

export interface ColorGrade {
  preset: ColorPreset;
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  saturation: number; // -100 to 100
  temperature: number; // -50 to 50
  vignette: number; // 0 to 100
  blur: number; // 0 to 20
}

export interface ChromaKeyConfig {
  enabled: boolean;
  color: string;
  tolerance: number; // 5 to 120
  feather: number; // 0 to 40
  spillReduction: number; // 0 to 100
}

export interface TransformConfig {
  x: number; // -100 to 100 (% offset)
  y: number; // -100 to 100 (% offset)
  scale: number; // 0.1 to 3
  rotation: number; // -180 to 180 deg
  opacity: number; // 0 to 1
  blendMode: BlendModeType;
  flipH: boolean;
  flipV: boolean;
  kenBurns: KenBurnsMode;
}

export interface KeyframePoint {
  id: string;
  timeOffset: number; // seconds from clip start
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export interface TextOverlayConfig {
  text: string;
  subtitle: string;
  fontFamily: TextFontFamily;
  fontSize: number; // 18 to 120
  color: string;
  bgColor: string;
  strokeColor: string;
  style: TextStylePreset;
  animation: TextAnimation;
}

export interface StickerConfig {
  kind: StickerKind;
  color: string;
  label: string;
}

export interface ClipTransition {
  type: TransitionType;
  duration: number; // 0.2 to 2.5s
}

export interface AudioEffectsConfig {
  fxPreset: AudioFxPreset;
  gainDb: number; // -18 to +18 dB
  bassDb: number; // -12 to +12 dB
  trebleDb: number; // -12 to +12 dB
  pan: number; // -1 to +1
}

export interface TimelineClip {
  id: string;
  trackId: TrackId;
  assetId?: string;
  name: string;
  kind: 'video' | 'image' | 'audio' | 'text' | 'sticker';
  startTime: number;
  duration: number;
  inPoint: number;
  sourceDuration: number;
  speed: number; // 0.25 to 4
  reversed: boolean;
  volume: number; // 0 to 2
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  muted: boolean;
  audioFx: AudioEffectsConfig;
  color: ColorGrade;
  chromaKey: ChromaKeyConfig;
  transform: TransformConfig;
  keyframes: KeyframePoint[];
  transitionIn: ClipTransition;
  transitionOut?: ClipTransition;
  text?: TextOverlayConfig;
  sticker?: StickerConfig;
}

export interface TrackState {
  id: TrackId;
  kind?: TrackKind;
  label?: string;
  order?: number;
  locked: boolean;
  muted: boolean;
  hidden: boolean;
}

export type PreviewResolutionMode = 'auto' | '480p' | '720p' | '1080p';

export interface PerformanceConfig {
  previewResolution: PreviewResolutionMode;
  previewFps: 24 | 30 | 60;
  ecoThermalMode: boolean;
  hardwareAccel: boolean;
  audioDucking: boolean;
  showWaveforms: boolean;
}

export type ExportResolution = '480p' | '720p' | '1080p' | '2K' | '4K';

export interface ExportConfig {
  resolution: ExportResolution;
  fps: 24 | 30 | 60;
  quality: 'standard' | 'high' | 'ultra';
  format: 'auto' | 'mp4' | 'webm';
  thermalPacing: boolean;
}

export interface ProjectState {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  clips: TimelineClip[];
  tracks: Record<TrackId, TrackState>;
}

export interface SavedProjectRecord {
  id: string;
  name: string;
  updatedAt: number;
  isAutoBackup: boolean;
  duration: number;
  clipCount: number;
  sizeBytes?: number;
  project: ProjectState;
}

export type ActiveWorkspaceTab = 'editor' | 'library' | 'performance' | 'guide';
export type InspectorTab = 'transform' | 'color' | 'chroma' | 'transition' | 'text' | 'audio';
export type MobileBottomTool = 'library' | 'timeline' | 'inspector' | 'performance' | 'guide';
