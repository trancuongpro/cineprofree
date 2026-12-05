import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, Film, X } from 'lucide-react';
import { getExportPixelSize } from '../data/presets';
import { audioEngine } from '../engine/audioEngine';
import { exportProjectVideo, ExportProgressInfo, ExportResult, getBitrateForConfig } from '../engine/exporter';
import { TranslationDictionary } from '../i18n/translations';
import {
  AspectRatio,
  ExportConfig,
  ExportResolution,
  MediaAsset,
  PerformanceConfig,
  TimelineClip,
  TrackId,
  TrackState,
} from '../types/editor';

interface ExportModalProps {
  t: TranslationDictionary;
  isOpen: boolean;
  clips: TimelineClip[];
  assets: MediaAsset[];
  tracks: Record<TrackId, TrackState>;
  aspectRatio: AspectRatio;
  totalDuration: number;
  perfConfig: PerformanceConfig;
  onClose: () => void;
}

const EXPORT_RES_OPTIONS: Array<{ id: ExportResolution; label: string }> = [
  { id: '480p', label: '480p SD' },
  { id: '720p', label: '720p HD' },
  { id: '1080p', label: 'Full HD' },
  { id: '2K', label: '2K 1440p' },
  { id: '4K', label: '4K 2160p' },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  t,
  isOpen,
  clips,
  assets,
  tracks,
  aspectRatio,
  totalDuration,
  perfConfig,
  onClose,
}) => {
  const [config, setConfig] = useState<ExportConfig>({
    resolution: '1080p',
    fps: 30,
    quality: 'ultra',
    format: 'mp4',
    thermalPacing: false,
  });
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState<ExportProgressInfo | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  if (!isOpen) return null;

  const { width, height } = getExportPixelSize(aspectRatio, config.resolution);
  const bitrateBps = getBitrateForConfig(config);
  const estMegabytes = Math.max(1, ((bitrateBps * Math.max(1, totalDuration)) / 8 / 1024 / 1024)).toFixed(1);

  const handleStart = async () => {
    if (clips.length === 0 || totalDuration <= 0.1) {
      setErrorMsg(t.exportModal.noClipsError);
      setStatus('error');
      return;
    }

    if (result?.url) {
      URL.revokeObjectURL(result.url);
    }

    audioEngine.unlockContext();

    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('rendering');
    setErrorMsg(null);
    setProgress({
      progress: 0,
      currentFrame: 0,
      totalFrames: Math.max(1, Math.ceil(totalDuration * config.fps)),
      elapsedSec: 0,
      width,
      height,
    });

    try {
      const res = await exportProjectVideo({
        clips,
        assets,
        tracks,
        aspectRatio,
        totalDuration,
        exportConfig: config,
        perfConfig,
        signal: controller.signal,
        onProgress: setProgress,
      });
      setResult(res);
      setStatus('done');
      audioEngine.playCompletionChime();
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setStatus('idle');
      } else {
        setErrorMsg((err as Error)?.message || 'Export error');
        setStatus('error');
      }
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setStatus('idle');
  };

  const handleClose = () => {
    if (status === 'rendering') {
      abortRef.current?.abort();
    }
    if (result?.url) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    setStatus('idle');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#11151F] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-100">{t.exportModal.title}</h2>
            <p className="mt-1 text-xs text-slate-400">{t.exportModal.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label={t.exportModal.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {status === 'idle' || status === 'error' ? (
            <>
              {/* Resolution Selector: 480p, 720p, Full HD 1080p, 2K 1440p, 4K 2160p */}
              <div className="space-y-1.5">
                <label className="block font-medium text-slate-300">{t.exportModal.resolution}</label>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {EXPORT_RES_OPTIONS.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, resolution: res.id }))}
                      className={`min-h-[42px] rounded-lg border px-1.5 font-mono-tabular text-[11px] font-semibold transition-colors ${
                        config.resolution === res.id
                          ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                          : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {res.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* FPS (24, 30, 60) & Social Format (MP4 / WebM) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block font-medium text-slate-300">{t.exportModal.fps}</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([24, 30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, fps }))}
                        className={`min-h-[38px] rounded-lg border font-mono-tabular font-semibold transition-colors ${
                          config.fps === fps
                            ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                            : 'border-slate-800 bg-[#0B0D12] text-slate-300'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-medium text-slate-300">{t.exportModal.format}</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, format: 'mp4' }))}
                      className={`min-h-[38px] rounded-lg border font-mono-tabular font-semibold transition-colors ${
                        config.format === 'mp4'
                          ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                          : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      MP4
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, format: 'webm' }))}
                      className={`min-h-[38px] rounded-lg border font-mono-tabular font-semibold transition-colors ${
                        config.format === 'webm'
                          ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                          : 'border-slate-800 bg-[#0B0D12] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      WebM
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-slate-400">
                <span className="font-mono-tabular">
                  {width}×{height} · {config.fps}fps · {totalDuration.toFixed(1)}s
                </span>
                <span className="font-mono-tabular text-slate-200">
                  {t.exportModal.estimatedSize}: ~{estMegabytes} MB
                </span>
              </div>

              {status === 'error' && errorMsg && (
                <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-300">
                  {errorMsg}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[42px] rounded-lg border border-slate-700 px-4 text-slate-300 hover:bg-slate-800"
                >
                  {t.exportModal.close}
                </button>
                <button
                  type="button"
                  onClick={handleStart}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Film className="h-4 w-4" />
                  <span>{t.exportModal.startExport}</span>
                </button>
              </div>
            </>
          ) : status === 'rendering' && progress ? (
            <div className="space-y-4 py-3">
              <div className="flex items-center justify-between">
                <p className="font-display text-sm font-semibold text-slate-100">{t.exportModal.renderingTitle}</p>
                <span className="font-mono-tabular text-sm font-semibold text-sky-400">
                  {Math.round(progress.progress * 100)}%
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-sky-400 transition-[width] duration-150"
                  style={{ width: `${Math.round(progress.progress * 100)}%` }}
                />
              </div>

              <div className="flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
                <span>
                  {progress.currentFrame} / {progress.totalFrames} frames · {progress.width}×{progress.height}
                </span>
                <span>{progress.elapsedSec.toFixed(1)}s</span>
              </div>

              <p className="text-[11px] text-slate-400">{t.exportModal.renderingHint}</p>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="min-h-[40px] rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  {t.exportModal.cancelExport}
                </button>
              </div>
            </div>
          ) : status === 'done' && result ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
                <p className="font-display text-sm font-semibold">{t.exportModal.completedTitle}</p>
              </div>

              <video
                src={result.url}
                controls
                playsInline
                className="max-h-[240px] w-full rounded-lg border border-slate-800 bg-black"
              />

              <div className="flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
                <span>
                  {result.width}×{result.height} · {result.extension.toUpperCase()}
                </span>
                <span>{(result.blob.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatus('idle')}
                  className="min-h-[42px] rounded-lg border border-slate-700 px-4 text-slate-300 hover:bg-slate-800"
                >
                  {t.exportModal.renderAnother}
                </button>
                <a
                  href={result.url}
                  download={`cinepro-${config.resolution.toLowerCase()}-${Date.now()}.${result.extension}`}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Download className="h-4 w-4" />
                  <span>{t.exportModal.downloadVideo}</span>
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
