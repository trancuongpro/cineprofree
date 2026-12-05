import React from 'react';
import { Cpu, Flame, Gauge, ShieldCheck } from 'lucide-react';
import { TranslationDictionary } from '../i18n/translations';
import { PerformanceConfig, PreviewResolutionMode, TimelineClip } from '../types/editor';

interface PerformancePanelProps {
  t: TranslationDictionary;
  perf: PerformanceConfig;
  clips: TimelineClip[];
  playheadTime: number;
  onChangePerf: (updater: (p: PerformanceConfig) => PerformanceConfig) => void;
}

export const PerformancePanel: React.FC<PerformancePanelProps> = ({
  t,
  perf,
  clips,
  playheadTime,
  onChangePerf,
}) => {
  const activeVisualLayers = clips.filter(
    (c) =>
      c.kind !== 'audio' &&
      playheadTime >= c.startTime &&
      playheadTime < c.startTime + c.duration
  );
  const hasChromaActive = activeVisualLayers.some((c) => c.chromaKey.enabled);

  // Real complexity score from actual canvas work
  const resWeight =
    perf.previewResolution === '1080p' ? 3 : perf.previewResolution === '720p' ? 2 : 1;
  const fpsWeight = perf.previewFps === 60 ? 2 : 1;
  const layerWeight = Math.max(1, activeVisualLayers.length) + (hasChromaActive ? 2 : 0);
  const score = resWeight * fpsWeight + layerWeight - (perf.ecoThermalMode ? 2 : 0);

  const loadState =
    score <= 4
      ? { label: t.performance.cpuLoadLow, color: 'text-emerald-400', bar: 'bg-emerald-400', pct: 32 }
      : score <= 7
        ? { label: t.performance.cpuLoadMedium, color: 'text-sky-400', bar: 'bg-sky-400', pct: 62 }
        : { label: t.performance.cpuLoadHigh, color: 'text-amber-400', bar: 'bg-amber-400', pct: 88 };

  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent));

  const applyPreset = (mode: 'eco' | 'balanced' | 'studio') => {
    if (mode === 'eco') {
      onChangePerf((p) => ({
        ...p,
        previewResolution: '480p',
        previewFps: 24,
        ecoThermalMode: true,
        showWaveforms: false,
      }));
    } else if (mode === 'balanced') {
      onChangePerf((p) => ({
        ...p,
        previewResolution: '720p',
        previewFps: 30,
        ecoThermalMode: false,
        showWaveforms: true,
      }));
    } else {
      onChangePerf((p) => ({
        ...p,
        previewResolution: '1080p',
        previewFps: 60,
        ecoThermalMode: false,
        showWaveforms: true,
      }));
    }
  };

  return (
    <section className="flex h-full flex-col rounded-xl border border-slate-800/90 bg-[#11151F] overflow-hidden">
      <div className="border-b border-slate-800/80 p-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-sky-400" />
          <h2 className="font-display text-base font-semibold text-slate-100">{t.performance.title}</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{t.performance.subtitle}</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Live CPU & Thermal Load Estimator */}
        <div className="rounded-lg border border-slate-800 bg-[#0B0D12] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-300">{t.performance.cpuEstimateLabel}</span>
            <span className={`font-semibold ${loadState.color}`}>{loadState.label}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-300 ${loadState.bar}`}
              style={{ width: `${loadState.pct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
            <span>
              {t.performance.activeLayersCount}:{' '}
              <strong className="font-mono-tabular text-slate-200">{activeVisualLayers.length}</strong>
            </span>
            <span>
              {t.performance.deviceClassLabel}:{' '}
              <strong className="font-mono-tabular text-slate-200">
                {isMobile ? 'Mobile (Touch)' : 'Desktop PC'} · {cores} CPU
              </strong>
            </span>
          </div>
        </div>

        {/* 1-Tap Device Profiles */}
        <div className="space-y-2">
          <h3 className="font-semibold text-slate-200">{t.performance.presetTitle}</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => applyPreset('eco')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                perf.ecoThermalMode && perf.previewResolution === '480p'
                  ? 'border-emerald-500/60 bg-emerald-500/10'
                  : 'border-slate-800 bg-[#151A25] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                <span>{t.performance.presetEco}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-400">{t.performance.presetEcoDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => applyPreset('balanced')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                !perf.ecoThermalMode && perf.previewResolution === '720p' && perf.previewFps === 30
                  ? 'border-sky-500/60 bg-sky-500/10'
                  : 'border-slate-800 bg-[#151A25] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-sky-300">
                <Gauge className="h-4 w-4" />
                <span>{t.performance.presetBalanced}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-400">{t.performance.presetBalancedDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => applyPreset('studio')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                perf.previewResolution === '1080p' && perf.previewFps === 60
                  ? 'border-amber-500/60 bg-amber-500/10'
                  : 'border-slate-800 bg-[#151A25] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Flame className="h-4 w-4" />
                <span>{t.performance.presetStudio}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-400">{t.performance.presetStudioDesc}</p>
            </button>
          </div>
        </div>

        {/* Granular Proxy & FPS Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block font-medium text-slate-300">{t.performance.previewResolution}</label>
            <select
              value={perf.previewResolution}
              onChange={(e) =>
                onChangePerf((p) => ({ ...p, previewResolution: e.target.value as PreviewResolutionMode }))
              }
              className="min-h-[40px] w-full rounded-lg border border-slate-700 bg-[#0B0D12] px-3 text-xs text-slate-100"
            >
              <option value="auto">{t.performance.resAuto}</option>
              <option value="480p">{t.performance.res480}</option>
              <option value="720p">{t.performance.res720}</option>
              <option value="1080p">{t.performance.res1080}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block font-medium text-slate-300">{t.performance.fpsCap}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {([24, 30, 60] as const).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => onChangePerf((p) => ({ ...p, previewFps: fps }))}
                  className={`min-h-[40px] rounded-lg border font-mono-tabular font-semibold transition-colors ${
                    perf.previewFps === fps
                      ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                      : 'border-slate-800 bg-[#0B0D12] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {fps} fps
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Thermal & Audio Switches */}
        <div className="space-y-2.5">
          <ToggleCard
            title={t.performance.ecoThermalToggle}
            desc={t.performance.ecoThermalDesc}
            checked={perf.ecoThermalMode}
            onChange={(checked) => onChangePerf((p) => ({ ...p, ecoThermalMode: checked }))}
          />
          <ToggleCard
            title={t.performance.hardwareAccelToggle}
            desc={t.performance.hardwareAccelDesc}
            checked={perf.hardwareAccel}
            onChange={(checked) => onChangePerf((p) => ({ ...p, hardwareAccel: checked }))}
          />
          <ToggleCard
            title={t.performance.audioDuckingToggle}
            desc={t.performance.audioDuckingDesc}
            checked={perf.audioDucking}
            onChange={(checked) => onChangePerf((p) => ({ ...p, audioDucking: checked }))}
          />
          <ToggleCard
            title={t.performance.waveformsToggle}
            desc={t.performance.waveformsDesc}
            checked={perf.showWaveforms}
            onChange={(checked) => onChangePerf((p) => ({ ...p, showWaveforms: checked }))}
          />
        </div>
      </div>
    </section>
  );
};

interface ToggleCardProps {
  title: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

const ToggleCard: React.FC<ToggleCardProps> = ({ title, desc, checked, onChange }) => (
  <label className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#151A25] p-3 cursor-pointer">
    <div className="space-y-0.5">
      <p className="font-medium text-slate-100">{title}</p>
      <p className="text-[11px] leading-relaxed text-slate-400">{desc}</p>
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 h-4 w-4 shrink-0 accent-sky-500"
    />
  </label>
);
