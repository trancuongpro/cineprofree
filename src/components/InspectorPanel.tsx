import React, { useEffect, useState } from 'react';
import {
  Diamond,
  Download,
  Film,
  Music2,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Type,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  createDefaultAudioFx,
  createDefaultColorGrade,
  createDefaultTransform,
  getPresetColorValues,
} from '../data/presets';
import { TranslationDictionary } from '../i18n/translations';
import {
  AudioFxPreset,
  BlendModeType,
  ColorPreset,
  InspectorTab,
  KenBurnsMode,
  TextAnimation,
  TextFontFamily,
  TextStylePreset,
  TimelineClip,
  TransitionType,
} from '../types/editor';

interface InspectorPanelProps {
  t: TranslationDictionary;
  clip: TimelineClip | null;
  playheadTime: number;
  onUpdateClip: (clipId: string, updater: (c: TimelineClip) => TimelineClip) => void;
  onExtractAudio?: (clipId: string) => void;
  onExportWav?: (clipId: string) => void;
}

const FONT_FAMILIES: Array<{ id: TextFontFamily; label: string; stack: string }> = [
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans · Hiện đại', stack: '"Plus Jakarta Sans", sans-serif' },
  { id: 'Be Vietnam Pro', label: 'Be Vietnam Pro · Chuẩn Việt', stack: '"Be Vietnam Pro", sans-serif' },
  { id: 'DM Sans', label: 'DM Sans · Tối giản', stack: '"DM Sans", sans-serif' },
  { id: 'Montserrat', label: 'Montserrat · Vlog Hiện đại', stack: '"Montserrat", sans-serif' },
  { id: 'Roboto', label: 'Roboto · Android / PC', stack: '"Roboto", sans-serif' },
  { id: 'Quicksand', label: 'Quicksand · Mềm mại', stack: '"Quicksand", sans-serif' },
  { id: 'Oswald', label: 'Oswald · Tiêu đề cao', stack: '"Oswald", Impact, sans-serif' },
  { id: 'Anton', label: 'Anton · Siêu đậm Thumbnail', stack: '"Anton", Impact, sans-serif' },
  { id: 'Archivo Black', label: 'Archivo Black · Khối đậm', stack: '"Archivo Black", "Arial Black", sans-serif' },
  { id: 'Chakra Petch', label: 'Chakra Petch · Gaming / Tech', stack: '"Chakra Petch", sans-serif' },
  { id: 'Bricolage Grotesque', label: 'Bricolage · Sáng tạo', stack: '"Bricolage Grotesque", sans-serif' },
  { id: 'Playfair Display', label: 'Playfair Display · Điện ảnh', stack: '"Playfair Display", Georgia, serif' },
  { id: 'Lora', label: 'Lora · Editorial Serif', stack: '"Lora", Georgia, serif' },
  { id: 'Merriweather', label: 'Merriweather · Cổ điển', stack: '"Merriweather", Georgia, serif' },
  { id: 'Dancing Script', label: 'Dancing Script · Viết tay', stack: '"Dancing Script", cursive, sans-serif' },
  { id: 'Pacifico', label: 'Pacifico · Cọ vẽ Retro', stack: '"Pacifico", cursive, sans-serif' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono · Kỹ thuật', stack: '"JetBrains Mono", monospace' },
  { id: 'System UI', label: 'System UI · Mặc định PC / iOS / Android', stack: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  t,
  clip,
  playheadTime,
  onUpdateClip,
  onExtractAudio,
  onExportWav,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('transform');

  useEffect(() => {
    if (!clip) return;
    if (clip.kind === 'audio') {
      setActiveTab('audio');
    } else if (clip.kind === 'text') {
      setActiveTab('text');
    } else if (activeTab === 'text' || activeTab === 'audio') {
      setActiveTab('transform');
    }
  }, [clip?.id, clip?.kind]);

  if (!clip) {
    return (
      <aside className="flex h-full flex-col items-center justify-center rounded-xl border border-slate-800/90 bg-[#11151F] p-6 text-center">
        <Sliders className="h-8 w-8 text-slate-600" />
        <h3 className="mt-3 font-display text-sm font-semibold text-slate-200">
          {t.inspector.noSelectionTitle}
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400">
          {t.inspector.noSelectionDesc}
        </p>
      </aside>
    );
  }

  const isVisual = clip.kind === 'video' || clip.kind === 'image' || clip.kind === 'sticker';
  const isText = clip.kind === 'text';
  const isAudio = clip.kind === 'audio' || clip.kind === 'video';
  const fx = clip.audioFx || createDefaultAudioFx();

  const tabs: Array<{ id: InspectorTab; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }> = [
    { id: 'transform', label: t.inspector.tabs.transform, icon: Sliders, visible: isVisual || isText },
    { id: 'color', label: t.inspector.tabs.color, icon: Palette, visible: clip.kind === 'video' || clip.kind === 'image' },
    { id: 'chroma', label: t.inspector.tabs.chroma, icon: Wand2, visible: clip.kind === 'video' || clip.kind === 'image' },
    { id: 'transition', label: t.inspector.tabs.transition, icon: Sparkles, visible: clip.kind === 'video' || clip.kind === 'image' },
    { id: 'text', label: t.inspector.tabs.text, icon: Type, visible: isText },
    { id: 'audio', label: t.inspector.tabs.audio, icon: Volume2, visible: isAudio },
  ];

  const visibleTabs = tabs.filter((tb) => tb.visible);
  const currentTab = visibleTabs.some((tb) => tb.id === activeTab) ? activeTab : visibleTabs[0]?.id || 'transform';

  const clipOffset = Math.max(0, Math.min(clip.duration, playheadTime - clip.startTime));

  const handleAddKeyframe = () => {
    onUpdateClip(clip.id, (c) => {
      const existing = c.keyframes.filter((k) => Math.abs(k.timeOffset - clipOffset) > 0.15);
      return {
        ...c,
        keyframes: [
          ...existing,
          {
            id: `kf-${Date.now()}`,
            timeOffset: Number(clipOffset.toFixed(2)),
            x: c.transform.x,
            y: c.transform.y,
            scale: c.transform.scale,
            rotation: c.transform.rotation,
            opacity: c.transform.opacity,
          },
        ].sort((a, b) => a.timeOffset - b.timeOffset),
      };
    });
  };

  return (
    <aside className="flex h-full flex-col rounded-xl border border-slate-800/90 bg-[#11151F] overflow-hidden">
      {/* Clip Header */}
      <div className="border-b border-slate-800/80 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-semibold text-slate-100">{clip.name}</p>
            <p className="font-mono-tabular text-[11px] text-slate-400">
              {clip.trackId} · {clip.duration.toFixed(2)}s{clip.reversed ? ' · ↺' : ''}
            </p>
          </div>
          <Film className="h-4 w-4 shrink-0 text-sky-400" />
        </div>

        {/* Inspector Tab Strip */}
        <div className="mt-2 flex flex-wrap gap-1">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'bg-[#0B0D12] text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inspector Controls Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {currentTab === 'transform' && (
          <>
            {/* Reverse Video / Clip Toggle available for any visual/text clip */}
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B0D12] p-2.5 cursor-pointer">
              <span className="font-medium text-slate-100">{t.inspector.transform.reverse}</span>
              <input
                type="checkbox"
                checked={clip.reversed}
                onChange={(e) => onUpdateClip(clip.id, (c) => ({ ...c, reversed: e.target.checked }))}
                className="h-4 w-4 accent-sky-500"
              />
            </label>

            <div className="space-y-3">
              <SliderRow
                label={t.inspector.transform.positionX}
                value={clip.transform.x}
                min={-100}
                max={100}
                step={1}
                suffix="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, transform: { ...c.transform, x: v } }))
                }
              />
              <SliderRow
                label={t.inspector.transform.positionY}
                value={clip.transform.y}
                min={-100}
                max={100}
                step={1}
                suffix="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, transform: { ...c.transform, y: v } }))
                }
              />
              <SliderRow
                label={t.inspector.transform.scale}
                value={Math.round(clip.transform.scale * 100)}
                min={10}
                max={250}
                step={2}
                suffix="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, transform: { ...c.transform, scale: v / 100 } }))
                }
              />
              <SliderRow
                label={t.inspector.transform.rotation}
                value={clip.transform.rotation}
                min={-180}
                max={180}
                step={1}
                suffix="°"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, transform: { ...c.transform, rotation: v } }))
                }
              />
              <SliderRow
                label={t.inspector.transform.opacity}
                value={Math.round(clip.transform.opacity * 100)}
                min={0}
                max={100}
                step={1}
                suffix="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, transform: { ...c.transform, opacity: v / 100 } }))
                }
              />
            </div>

            {isVisual && (
              <div className="space-y-2.5 border-t border-slate-800/80 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">{t.inspector.transform.blendMode}</span>
                  <select
                    value={clip.transform.blendMode}
                    onChange={(e) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        transform: { ...c.transform, blendMode: e.target.value as BlendModeType },
                      }))
                    }
                    className="rounded border border-slate-700 bg-[#0B0D12] px-2 py-1 text-xs text-slate-100"
                  >
                    {(Object.keys(t.inspector.transform.blendModes) as BlendModeType[]).map((bm) => (
                      <option key={bm} value={bm}>
                        {t.inspector.transform.blendModes[bm]}
                      </option>
                    ))}
                  </select>
                </div>

                {clip.kind === 'image' && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300">{t.inspector.transform.kenBurns}</span>
                    <select
                      value={clip.transform.kenBurns}
                      onChange={(e) =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          transform: { ...c.transform, kenBurns: e.target.value as KenBurnsMode },
                        }))
                      }
                      className="rounded border border-slate-700 bg-[#0B0D12] px-2 py-1 text-xs text-slate-100"
                    >
                      {(Object.keys(t.inspector.transform.kenBurnsModes) as KenBurnsMode[]).map((kb) => (
                        <option key={kb} value={kb}>
                          {t.inspector.transform.kenBurnsModes[kb]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        transform: { ...c.transform, flipH: !c.transform.flipH },
                      }))
                    }
                    className={`min-h-[36px] rounded-md border px-2 py-1 font-medium transition-colors ${
                      clip.transform.flipH
                        ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                        : 'border-slate-800 bg-[#0B0D12] text-slate-300'
                    }`}
                  >
                    {t.inspector.transform.flipH}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        transform: { ...c.transform, flipV: !c.transform.flipV },
                      }))
                    }
                    className={`min-h-[36px] rounded-md border px-2 py-1 font-medium transition-colors ${
                      clip.transform.flipV
                        ? 'border-sky-500/50 bg-sky-500/20 text-sky-300'
                        : 'border-slate-800 bg-[#0B0D12] text-slate-300'
                    }`}
                  >
                    {t.inspector.transform.flipV}
                  </button>
                </div>

                {clip.kind === 'video' && (
                  <div className="space-y-2 border-t border-slate-800/80 pt-3">
                    <SliderRow
                      label={t.inspector.transform.speed}
                      value={clip.speed}
                      min={0.25}
                      max={4}
                      step={0.25}
                      suffix="x"
                      onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, speed: v }))}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Keyframes */}
            <div className="space-y-2 border-t border-slate-800/80 pt-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-200">{t.inspector.transform.keyframes}</span>
                <span className="font-mono-tabular text-slate-400">{clip.keyframes.length}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleAddKeyframe}
                  className="flex-1 min-h-[36px] flex items-center justify-center gap-1.5 rounded-md bg-sky-500/20 px-2.5 py-1 font-medium text-sky-300 hover:bg-sky-500/30"
                >
                  <Diamond className="h-3.5 w-3.5" />
                  <span>{t.inspector.transform.addKeyframe}</span>
                </button>
                {clip.keyframes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, keyframes: [] }))}
                    className="min-h-[36px] rounded-md bg-slate-800 px-2.5 py-1 text-slate-300 hover:bg-slate-700"
                  >
                    {t.inspector.transform.clearKeyframes}
                  </button>
                )}
              </div>
              {clip.keyframes.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {clip.keyframes.map((kf) => (
                    <span
                      key={kf.id}
                      className="font-mono-tabular text-[11px] text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded px-1.5 py-0.5"
                    >
                      {kf.timeOffset.toFixed(1)}s
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  onUpdateClip(clip.id, (c) => ({ ...c, transform: createDefaultTransform(), keyframes: [] }))
                }
                className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-md border border-slate-800 bg-[#0B0D12] text-slate-300 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.inspector.transform.resetTransform}</span>
              </button>
            </div>
          </>
        )}

        {currentTab === 'color' && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 font-medium text-slate-200">{t.inspector.color.presets}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(t.inspector.color.presetNames) as ColorPreset[]).map((preset) => {
                  const active = clip.color.preset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          color: {
                            ...createDefaultColorGrade(),
                            preset,
                            ...getPresetColorValues(preset),
                          },
                        }))
                      }
                      className={`min-h-[36px] rounded-md border px-2.5 py-1.5 text-left font-medium transition-colors ${
                        active
                          ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {t.inspector.color.presetNames[preset]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-3">
              <SliderRow
                label={t.inspector.color.brightness}
                value={clip.color.brightness}
                min={-50}
                max={50}
                step={1}
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, color: { ...c.color, brightness: v } }))}
              />
              <SliderRow
                label={t.inspector.color.contrast}
                value={clip.color.contrast}
                min={-50}
                max={50}
                step={1}
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, color: { ...c.color, contrast: v } }))}
              />
              <SliderRow
                label={t.inspector.color.saturation}
                value={clip.color.saturation}
                min={-100}
                max={100}
                step={2}
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, color: { ...c.color, saturation: v } }))}
              />
              <SliderRow
                label={t.inspector.color.temperature}
                value={clip.color.temperature}
                min={-50}
                max={50}
                step={1}
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, color: { ...c.color, temperature: v } }))}
              />
              <SliderRow
                label={t.inspector.color.vignette}
                value={clip.color.vignette}
                min={0}
                max={100}
                step={2}
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, color: { ...c.color, vignette: v } }))}
              />
              <SliderRow
                label={t.inspector.color.blur}
                value={clip.color.blur}
                min={0}
                max={20}
                step={1}
                suffix="px"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, color: { ...c.color, blur: v } }))}
              />
            </div>

            <button
              type="button"
              onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, color: createDefaultColorGrade() }))}
              className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-md border border-slate-800 bg-[#0B0D12] text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.inspector.color.resetColor}</span>
            </button>
          </div>
        )}

        {currentTab === 'chroma' && (
          <div className="space-y-4">
            <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B0D12] p-3 cursor-pointer">
              <span className="font-semibold text-slate-100">{t.inspector.chroma.enable}</span>
              <input
                type="checkbox"
                checked={clip.chromaKey.enabled}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    chromaKey: { ...c.chromaKey, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
            <p className="leading-relaxed text-slate-400">{t.inspector.chroma.description}</p>

            <div className="space-y-2">
              <span className="text-slate-300">{t.inspector.chroma.keyColor}</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={clip.chromaKey.color}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, color: e.target.value },
                    }))
                  }
                  className="h-9 w-12 cursor-pointer rounded border border-slate-700 bg-transparent"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, color: '#00b140', enabled: true },
                    }))
                  }
                  className="min-h-[36px] flex-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 text-emerald-300"
                >
                  {t.inspector.chroma.presetGreen}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, color: '#0047bb', enabled: true },
                    }))
                  }
                  className="min-h-[36px] flex-1 rounded-md border border-blue-500/40 bg-blue-500/15 px-2 text-blue-300"
                >
                  {t.inspector.chroma.presetBlue}
                </button>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-3">
              <SliderRow
                label={t.inspector.chroma.tolerance}
                value={clip.chromaKey.tolerance}
                min={5}
                max={120}
                step={1}
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, chromaKey: { ...c.chromaKey, tolerance: v } }))
                }
              />
              <SliderRow
                label={t.inspector.chroma.feather}
                value={clip.chromaKey.feather}
                min={0}
                max={40}
                step={1}
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, chromaKey: { ...c.chromaKey, feather: v } }))
                }
              />
              <SliderRow
                label={t.inspector.chroma.spillReduction}
                value={clip.chromaKey.spillReduction}
                min={0}
                max={100}
                step={2}
                suffix="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, chromaKey: { ...c.chromaKey, spillReduction: v } }))
                }
              />
            </div>
          </div>
        )}

        {currentTab === 'transition' && (
          <div className="space-y-5">
            <p className="font-medium text-slate-200">{t.inspector.transition.title}</p>

            {/* Intro / Entry Transition */}
            <div className="space-y-2.5 rounded-lg border border-slate-800/80 bg-[#0B0D12]/60 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-sky-300">
                  {t.inspector.transition.introTitle}
                </span>
                {clip.transitionIn.type !== 'none' && (
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {clip.transitionIn.duration.toFixed(1)}s
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(t.inspector.transition.types) as TransitionType[]).map((trType) => {
                  const active = clip.transitionIn.type === trType;
                  return (
                    <button
                      key={`in-${trType}`}
                      type="button"
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          transitionIn: {
                            type: trType,
                            duration: trType === 'none' ? 0 : c.transitionIn.duration > 0 ? c.transitionIn.duration : 0.6,
                          },
                        }))
                      }
                      className={`min-h-[36px] rounded-md border px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {t.inspector.transition.types[trType]}
                    </button>
                  );
                })}
              </div>

              {clip.transitionIn.type !== 'none' && (
                <div className="border-t border-slate-800/80 pt-2.5">
                  <SliderRow
                    label={t.inspector.transition.duration}
                    value={clip.transitionIn.duration}
                    min={0.2}
                    max={2.5}
                    step={0.1}
                    suffix="s"
                    onChange={(v) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        transitionIn: { ...c.transitionIn, duration: v },
                      }))
                    }
                  />
                </div>
              )}
            </div>

            {/* Outro / Exit Transition */}
            {(() => {
              const transOut = clip.transitionOut || { type: 'none' as TransitionType, duration: 0.6 };
              return (
                <div className="space-y-2.5 rounded-lg border border-slate-800/80 bg-[#0B0D12]/60 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                      {t.inspector.transition.outroTitle}
                    </span>
                    {transOut.type !== 'none' && (
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {transOut.duration.toFixed(1)}s
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(t.inspector.transition.types) as TransitionType[]).map((trType) => {
                      const active = transOut.type === trType;
                      return (
                        <button
                          key={`out-${trType}`}
                          type="button"
                          onClick={() =>
                            onUpdateClip(clip.id, (c) => ({
                              ...c,
                              transitionOut: {
                                type: trType,
                                duration:
                                  trType === 'none'
                                    ? 0
                                    : (c.transitionOut?.duration ?? 0) > 0
                                      ? c.transitionOut!.duration
                                      : 0.6,
                              },
                            }))
                          }
                          className={`min-h-[36px] rounded-md border px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                              : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          {t.inspector.transition.types[trType]}
                        </button>
                      );
                    })}
                  </div>

                  {transOut.type !== 'none' && (
                    <div className="border-t border-slate-800/80 pt-2.5">
                      <SliderRow
                        label={t.inspector.transition.duration}
                        value={transOut.duration}
                        min={0.2}
                        max={2.5}
                        step={0.1}
                        suffix="s"
                        onChange={(v) =>
                          onUpdateClip(clip.id, (c) => ({
                            ...c,
                            transitionOut: {
                              type: c.transitionOut?.type ?? 'crossfade',
                              duration: v,
                            },
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {currentTab === 'text' && clip.text && (
          <div className="space-y-3.5">
            <div>
              <label className="mb-1 block text-slate-300">{t.inspector.text.content}</label>
              <input
                type="text"
                value={clip.text.text}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    name: e.target.value || c.name,
                    text: c.text ? { ...c.text, text: e.target.value } : undefined,
                  }))
                }
                className="w-full rounded-md border border-slate-700 bg-[#0B0D12] px-2.5 py-2 text-xs text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-slate-300">{t.inspector.text.subtitle}</label>
              <input
                type="text"
                value={clip.text.subtitle}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    text: c.text ? { ...c.text, subtitle: e.target.value } : undefined,
                  }))
                }
                className="w-full rounded-md border border-slate-700 bg-[#0B0D12] px-2.5 py-2 text-xs text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-slate-300">{t.inspector.text.font}</label>
              <select
                value={clip.text.fontFamily}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    text: c.text ? { ...c.text, fontFamily: e.target.value as TextFontFamily } : undefined,
                  }))
                }
                className="w-full min-h-[38px] rounded-md border border-slate-700 bg-[#0B0D12] px-2.5 py-2 text-xs text-slate-100"
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f.id} value={f.id} style={{ fontFamily: f.stack }}>
                    {f.label}
                  </option>
                ))}
              </select>
              <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                {FONT_FAMILIES.map((f) => {
                  const active = clip.text?.fontFamily === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          text: c.text ? { ...c.text, fontFamily: f.id } : undefined,
                        }))
                      }
                      style={{ fontFamily: f.stack }}
                      className={`min-h-[34px] truncate rounded-md border px-2 py-1 text-left text-xs transition-colors ${
                        active
                          ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                      }`}
                      title={f.label}
                    >
                      {f.id}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-slate-300">{t.inspector.text.style}</label>
                <select
                  value={clip.text.style}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, style: e.target.value as TextStylePreset } : undefined,
                    }))
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0B0D12] px-2 py-2 text-xs text-slate-100"
                >
                  {(Object.keys(t.inspector.text.styles) as TextStylePreset[]).map((st) => (
                    <option key={st} value={st}>
                      {t.inspector.text.styles[st]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-300">{t.inspector.text.animation}</label>
                <select
                  value={clip.text.animation}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, animation: e.target.value as TextAnimation } : undefined,
                    }))
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0B0D12] px-2 py-2 text-xs text-slate-100"
                >
                  {(Object.keys(t.inspector.text.animations) as TextAnimation[]).map((an) => (
                    <option key={an} value={an}>
                      {t.inspector.text.animations[an]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <SliderRow
              label={t.inspector.text.fontSize}
              value={clip.text.fontSize}
              min={16}
              max={140}
              step={1}
              suffix="px"
              onChange={(v) =>
                onUpdateClip(clip.id, (c) => ({
                  ...c,
                  text: c.text ? { ...c.text, fontSize: v } : undefined,
                }))
              }
            />

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">{t.inspector.text.textColor}</label>
                <input
                  type="color"
                  value={clip.text.color}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, color: e.target.value } : undefined,
                    }))
                  }
                  className="h-9 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">{t.inspector.text.bgColor}</label>
                <input
                  type="color"
                  value={clip.text.bgColor}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, bgColor: e.target.value } : undefined,
                    }))
                  }
                  className="h-9 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">{t.inspector.text.strokeColor}</label>
                <input
                  type="color"
                  value={clip.text.strokeColor}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      text: c.text ? { ...c.text, strokeColor: e.target.value } : undefined,
                    }))
                  }
                  className="h-9 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                />
              </div>
            </div>
          </div>
        )}

        {currentTab === 'audio' && (
          <div className="space-y-4">
            {/* Extract / Export Audio Actions */}
            {(onExtractAudio || onExportWav) && (
              <div className="grid grid-cols-1 gap-2">
                {clip.kind === 'video' && onExtractAudio && (
                  <button
                    type="button"
                    onClick={() => onExtractAudio(clip.id)}
                    className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                  >
                    <Music2 className="h-4 w-4 shrink-0" />
                    <span>{t.timeline.extractAudio}</span>
                  </button>
                )}
                {onExportWav && (
                  <button
                    type="button"
                    onClick={() => onExportWav(clip.id)}
                    className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition-colors"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>{t.timeline.exportWav}</span>
                  </button>
                )}
              </div>
            )}

            {/* Audio FX / EQ Presets */}
            <div className="space-y-2">
              <label className="block font-medium text-slate-200">{t.inspector.audio.fxPreset}</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(t.inspector.audio.fxPresets) as AudioFxPreset[]).map((preset) => {
                  const active = fx.fxPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          audioFx: { ...(c.audioFx || createDefaultAudioFx()), fxPreset: preset },
                        }))
                      }
                      className={`min-h-[34px] rounded-md border px-2 py-1 text-left text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {t.inspector.audio.fxPresets[preset]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gain (dB), Volume, Bass, Treble, Pan */}
            <div className="space-y-3 border-t border-slate-800/80 pt-3">
              <SliderRow
                label={t.inspector.audio.gainDb}
                value={fx.gainDb}
                min={-18}
                max={18}
                step={1}
                suffix=" dB"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    audioFx: { ...(c.audioFx || createDefaultAudioFx()), gainDb: v },
                  }))
                }
              />
              <SliderRow
                label={t.inspector.audio.volume}
                value={Math.round(clip.volume * 100)}
                min={0}
                max={200}
                step={5}
                suffix="%"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, volume: v / 100 }))}
              />
              <SliderRow
                label={t.inspector.audio.bassDb}
                value={fx.bassDb}
                min={-12}
                max={12}
                step={1}
                suffix=" dB"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    audioFx: { ...(c.audioFx || createDefaultAudioFx()), bassDb: v },
                  }))
                }
              />
              <SliderRow
                label={t.inspector.audio.trebleDb}
                value={fx.trebleDb}
                min={-12}
                max={12}
                step={1}
                suffix=" dB"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    audioFx: { ...(c.audioFx || createDefaultAudioFx()), trebleDb: v },
                  }))
                }
              />
              <SliderRow
                label={t.inspector.audio.pan}
                value={Math.round(fx.pan * 100)}
                min={-100}
                max={100}
                step={5}
                suffix="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    audioFx: { ...(c.audioFx || createDefaultAudioFx()), pan: v / 100 },
                  }))
                }
              />
            </div>

            <div className="space-y-3 border-t border-slate-800/80 pt-3">
              <SliderRow
                label={t.inspector.audio.fadeIn}
                value={clip.fadeIn}
                min={0}
                max={5}
                step={0.1}
                suffix="s"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, fadeIn: v }))}
              />
              <SliderRow
                label={t.inspector.audio.fadeOut}
                value={clip.fadeOut}
                min={0}
                max={5}
                step={0.1}
                suffix="s"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, fadeOut: v }))}
              />
            </div>

            <div className="space-y-2 border-t border-slate-800/80 pt-3">
              <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B0D12] p-2.5 cursor-pointer">
                <span className="text-slate-200">{t.inspector.transform.reverse}</span>
                <input
                  type="checkbox"
                  checked={clip.reversed}
                  onChange={(e) => onUpdateClip(clip.id, (c) => ({ ...c, reversed: e.target.checked }))}
                  className="h-4 w-4 accent-sky-500"
                />
              </label>

              <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B0D12] p-2.5 cursor-pointer">
                <span className="text-slate-200">{t.inspector.audio.muteClip}</span>
                <input
                  type="checkbox"
                  checked={clip.muted}
                  onChange={(e) => onUpdateClip(clip.id, (c) => ({ ...c, muted: e.target.checked }))}
                  className="h-4 w-4 accent-sky-500"
                />
              </label>
            </div>

            {clip.reversed && (
              <p className="text-[11px] text-sky-300">{t.inspector.audio.reverseAudioNote}</p>
            )}
            <p className="leading-relaxed text-slate-400">{t.inspector.audio.duckingNote}</p>
          </div>
        )}
      </div>
    </aside>
  );
};

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({ label, value, min, max, step, suffix = '', onChange }) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono-tabular text-sky-300">
          {Number.isInteger(step) ? value : value.toFixed(1)}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-slider w-full"
      />
    </div>
  );
};
