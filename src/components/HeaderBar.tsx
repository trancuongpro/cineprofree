import React from 'react';
import { FilePlus2, Save } from 'lucide-react';
import { TranslationDictionary } from '../i18n/translations';
import { ActiveWorkspaceTab, Language } from '../types/editor';

interface HeaderBarProps {
  t: TranslationDictionary;
  lang: Language;
  activeTab: ActiveWorkspaceTab;
  lastSavedAt?: number | null;
  onSelectTab: (tab: ActiveWorkspaceTab) => void;
  onNewProject: () => void;
  onSaveProjectNow: () => void;
  onToggleLanguage: () => void;
  onOpenExport: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  t,
  lang,
  activeTab,
  lastSavedAt,
  onSelectTab,
  onNewProject,
  onSaveProjectNow,
  onToggleLanguage,
  onOpenExport,
}) => {
  const navItems: Array<{ id: ActiveWorkspaceTab; label: string }> = [
    { id: 'editor', label: t.nav.editor },
    { id: 'performance', label: t.nav.performance },
    { id: 'guide', label: t.nav.guide },
  ];

  const savedTimeStr = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <header className="sticky top-0 z-30 flex min-h-[52px] shrink-0 items-center justify-between gap-2 sm:gap-4 border-b border-slate-800/90 bg-[#0B0D12]/95 px-2.5 sm:px-4 py-1 backdrop-blur-md lg:gap-6 lg:px-5">
      {/* Zone 1: Brand Wordmark + "Trần Cường DEV" tucked slightly below right with matching multi-color Neon glow */}
      <button
        type="button"
        onClick={() => onSelectTab('editor')}
        className="flex flex-col items-start text-left whitespace-nowrap shrink-0 transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-sky-400"
      >
        <span className="cinepro-neon-text font-display text-sm sm:text-base font-extrabold tracking-wide leading-none">
          {t.brandName}
        </span>
        <span className="cinepro-neon-text pl-4 sm:pl-6 mt-0.5 font-display text-[10px] sm:text-[11px] font-bold tracking-wider leading-none">
          {t.devBadge}
        </span>
      </button>

      {/* Zone 2: Clean single-line navigation links + language switcher */}
      <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                isActive ? 'text-sky-400' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-sky-400" aria-hidden="true" />
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onToggleLanguage}
          aria-label="Switch Language"
          className="py-1 text-slate-300 hover:text-sky-300 underline-offset-4 hover:underline whitespace-nowrap shrink-0 transition-colors"
        >
          {lang === 'vi' ? 'Tiếng Việt / EN' : 'English / VI'}
        </button>
      </nav>

      {/* Zone 3: Save + New Project + Language (mobile) + Primary Export CTA */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {savedTimeStr && (
          <span className="hidden xl:inline font-mono-tabular text-[11px] text-emerald-400 mr-1">
            {savedTimeStr}
          </span>
        )}

        <button
          type="button"
          onClick={onSaveProjectNow}
          title={t.nav.saveProject}
          className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#151A25] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/60 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <Save className="h-3.5 w-3.5 text-emerald-400" />
          <span className="hidden md:inline">{t.nav.saveProject}</span>
        </button>

        <button
          type="button"
          onClick={onNewProject}
          title={t.nav.newProject}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-700/90 bg-[#151A25] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-100 hover:border-sky-500/60 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <FilePlus2 className="h-3.5 w-3.5 text-sky-400" />
          <span>{t.nav.newProject}</span>
        </button>

        <button
          type="button"
          onClick={onToggleLanguage}
          className="lg:hidden min-h-[36px] px-1.5 text-xs font-semibold text-slate-300 hover:text-white whitespace-nowrap shrink-0"
        >
          {lang === 'vi' ? 'VI/EN' : 'EN/VI'}
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="min-h-[36px] rounded-lg bg-sky-500 px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-300"
        >
          {t.nav.exportVideo}
        </button>
      </div>
    </header>
  );
};
