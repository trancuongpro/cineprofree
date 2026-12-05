import React, { useRef, useState } from 'react';
import {
  Download,
  Film,
  FolderKanban,
  Mic,
  Music,
  Save,
  ShieldCheck,
  Square,
  Sticker,
  Trash2,
  Type,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  STICKER_PRESETS,
  StickerPresetItem,
  TEXT_PRESET_TEMPLATES,
  TextPresetTemplate,
} from '../data/presets';
import { audioEngine } from '../engine/audioEngine';
import { TranslationDictionary } from '../i18n/translations';
import { Language, MediaAsset, SavedProjectRecord, TrackId } from '../types/editor';

interface MediaLibraryPanelProps {
  t: TranslationDictionary;
  lang: Language;
  projectName: string;
  audioAssets: MediaAsset[];
  savedProjects: SavedProjectRecord[];
  onChangeProjectName: (name: string) => void;
  onImportFiles: (files: FileList) => void;
  onAddMediaToTimeline: (asset: MediaAsset, targetTrack?: TrackId) => void;
  onAddTextPreset: (tpl: TextPresetTemplate) => void;
  onAddStickerPreset: (sticker: StickerPresetItem) => void;
  onAddRecordedVoiceover: (blob: Blob, durationSec: number) => void;
  onSaveProjectNow: () => void;
  onLoadSavedProject: (record: SavedProjectRecord) => void;
  onDeleteSavedProject: (id: string) => void;
}

type LibrarySubTab = 'footage' | 'music' | 'text' | 'stickers' | 'projects';

export const MediaLibraryPanel: React.FC<MediaLibraryPanelProps> = ({
  t,
  lang,
  projectName,
  audioAssets,
  savedProjects,
  onChangeProjectName,
  onImportFiles,
  onAddMediaToTimeline,
  onAddTextPreset,
  onAddStickerPreset,
  onAddRecordedVoiceover,
  onSaveProjectNow,
  onLoadSavedProject,
  onDeleteSavedProject,
}) => {
  const [subTab, setSubTab] = useState<LibrarySubTab>('footage');
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recStartRef = useRef<number>(0);

  const handleToggleRecord = async () => {
    setMicError(null);
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const duration = Math.max(0.8, (Date.now() - recStartRef.current) / 1000);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        onAddRecordedVoiceover(blob, duration);
      };
      recStartRef.current = Date.now();
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setMicError(t.library.micDenied);
      setIsRecording(false);
    }
  };

  const handleDownloadJsonBackup = (record: SavedProjectRecord) => {
    const blob = new Blob([JSON.stringify(record.project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${record.name.replace(/[^a-zA-Z0-9_-]/g, '_') || 'project'}.cinepro.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <aside className="flex h-full flex-col rounded-xl border border-slate-800/90 bg-[#11151F] overflow-hidden">
      {/* Header & Direct Timeline Import Buttons */}
      <div className="border-b border-slate-800/80 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-100 truncate">{t.library.title}</h2>
        </div>

        <input
          ref={fileInputRef}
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
          ref={audioInputRef}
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

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-sky-500/20 border border-sky-500/45 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 transition-colors"
        >
          <Upload className="h-4 w-4 shrink-0" />
          <span>{t.library.importMedia}</span>
        </button>

        <button
          type="button"
          onClick={() => audioInputRef.current?.click()}
          className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-indigo-500/15 border border-indigo-500/35 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors"
        >
          <Music className="h-4 w-4 shrink-0" />
          <span>{t.library.importAudio}</span>
        </button>
        <p className="text-[11px] leading-snug text-slate-400">{t.library.importHint}</p>

        {/* Sub-navigation Tabs */}
        <div className="grid grid-cols-5 gap-1 rounded-lg bg-[#0B0D12] p-1">
          {(
            [
              { id: 'footage', label: t.library.tabFootage, icon: Film },
              { id: 'music', label: t.library.tabMusic, icon: Music },
              { id: 'text', label: t.library.tabText, icon: Type },
              { id: 'stickers', label: t.library.tabStickers, icon: Sticker },
              { id: 'projects', label: t.library.tabProjects, icon: FolderKanban },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[38px] flex flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[10px] font-medium transition-colors ${
                  active ? 'bg-slate-800 text-sky-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Library Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {subTab === 'footage' && (
          <div className="space-y-3">
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-100">
              {t.library.directAddNote}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] items-center justify-between rounded-lg border border-slate-700 bg-[#151A25] px-3 py-2.5 text-left text-xs font-semibold text-slate-100 hover:border-sky-500/50 hover:bg-slate-800/80 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-sky-400" />
                  {t.library.importMedia}
                </span>
                <span className="text-[11px] text-sky-400">+ Timeline</span>
              </button>

              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="flex min-h-[44px] items-center justify-between rounded-lg border border-slate-700 bg-[#151A25] px-3 py-2.5 text-left text-xs font-semibold text-slate-100 hover:border-indigo-500/50 hover:bg-slate-800/80 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Music className="h-4 w-4 text-indigo-400" />
                  {t.library.importAudio}
                </span>
                <span className="text-[11px] text-indigo-400">+ Timeline</span>
              </button>

              <button
                type="button"
                onClick={() => setSubTab('projects')}
                className="flex min-h-[42px] items-center justify-between rounded-lg border border-slate-800 bg-[#151A25]/80 px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:bg-slate-800/80 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-emerald-400" />
                  {t.library.tabProjects} ({savedProjects.length})
                </span>
                <span className="text-[11px] text-emerald-400">{t.library.openProjectBtn} →</span>
              </button>
            </div>
          </div>
        )}

        {subTab === 'music' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-800 bg-[#151A25] p-3 space-y-2">
              <button
                type="button"
                onClick={handleToggleRecord}
                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  isRecording
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                }`}
              >
                {isRecording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-4 w-4 text-rose-400" />}
                <span>{isRecording ? t.library.stopVoice : t.library.recordVoice}</span>
              </button>
              {isRecording && <p className="text-center text-xs text-rose-400">{t.library.recording}</p>}
              {micError && <p className="text-xs text-amber-400">{micError}</p>}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-300">{t.library.bgmSection}</h3>
              {audioAssets
                .filter((a) => !a.synthPreset?.startsWith('sfx'))
                .map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#151A25] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-200">{asset.name}</p>
                      <p className="font-mono-tabular text-[11px] text-slate-400">{asset.duration.toFixed(0)}s · BGM</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => audioEngine.previewSingleClip(asset)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-slate-300 hover:bg-slate-800"
                      title="Preview"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddMediaToTimeline(asset, 'A1')}
                      className="min-h-[34px] rounded-md bg-sky-500/20 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/30"
                    >
                      + A1
                    </button>
                  </div>
                ))}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-300">{t.library.sfxSection}</h3>
              {audioAssets
                .filter((a) => a.synthPreset?.startsWith('sfx'))
                .map((asset) => (
                  <div
                    key={asset.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#151A25] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-200">{asset.name}</p>
                      <p className="font-mono-tabular text-[11px] text-slate-400">{asset.duration.toFixed(1)}s · SFX</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => audioEngine.previewSingleClip(asset)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-slate-300 hover:bg-slate-800"
                      title="Preview"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddMediaToTimeline(asset)}
                      className="min-h-[34px] rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
                    >
                      + SFX
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}

        {subTab === 'text' && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-300">{t.library.textPresets}</h3>
            {TEXT_PRESET_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onAddTextPreset(tpl)}
                className="w-full rounded-lg border border-slate-800 bg-[#151A25] p-3 text-left hover:border-sky-500/50 hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">
                    {lang === 'vi' ? tpl.labelVi : tpl.labelEn}
                  </span>
                  <span className="text-xs font-medium text-sky-400">+ T1</span>
                </div>
                <p className="mt-1 truncate text-xs text-slate-400">
                  {lang === 'vi' ? tpl.textVi : tpl.textEn}
                </p>
              </button>
            ))}
          </div>
        )}

        {subTab === 'stickers' && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-300">{t.library.stickerPresets}</h3>
            <div className="grid grid-cols-2 gap-2">
              {STICKER_PRESETS.map((st) => (
                <button
                  key={st.kind}
                  type="button"
                  onClick={() => onAddStickerPreset(st)}
                  className="flex min-h-[56px] flex-col items-start justify-between rounded-lg border border-slate-800 bg-[#151A25] p-2.5 text-left hover:border-sky-500/50 hover:bg-slate-800/70 transition-colors"
                >
                  <span className="text-xs font-semibold text-slate-100">
                    {lang === 'vi' ? st.labelVi : st.labelEn}
                  </span>
                  <span className="text-[11px] font-medium text-sky-400">+ V2</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {subTab === 'projects' && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11px] leading-relaxed text-emerald-200 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>{t.library.localPrivacyNote}</span>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#151A25] p-3">
              <input
                type="text"
                value={projectName}
                onChange={(e) => onChangeProjectName(e.target.value)}
                placeholder={t.library.projectNamePlaceholder}
                className="w-full rounded-md border border-slate-700 bg-[#0B0D12] px-2.5 py-2 text-xs text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-400"
              />
              <button
                type="button"
                onClick={onSaveProjectNow}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                <Save className="h-4 w-4" />
                <span>{t.library.saveNowBtn}</span>
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-slate-300">{t.library.savedProjectsTitle}</h3>
              {savedProjects.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-800 bg-[#0B0D12]/60 p-3 text-slate-500">
                  {t.library.emptyProjects}
                </p>
              ) : (
                savedProjects.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-slate-800 bg-[#151A25] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-100">
                          {rec.isAutoBackup ? `${t.library.autoBackupBadge}: ${rec.name}` : rec.name}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-slate-400">
                          {new Date(rec.updatedAt).toLocaleString()} · {rec.clipCount} clips · {rec.duration.toFixed(1)}s
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onLoadSavedProject(rec)}
                        className="min-h-[32px] flex-1 rounded bg-sky-500/20 px-2.5 py-1 font-medium text-sky-300 hover:bg-sky-500/30"
                      >
                        {t.library.openProjectBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadJsonBackup(rec)}
                        title={t.library.exportJsonBtn}
                        className="min-h-[32px] rounded bg-slate-800 px-2.5 py-1 text-slate-300 hover:bg-slate-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedProject(rec.id)}
                        title={t.library.deleteProjectBtn}
                        className="min-h-[32px] rounded bg-rose-500/15 px-2.5 py-1 text-rose-300 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
