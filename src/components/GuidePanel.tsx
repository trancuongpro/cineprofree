import React, { useState } from 'react';
import { BookOpen, Cpu, Keyboard } from 'lucide-react';
import { TranslationDictionary } from '../i18n/translations';

interface GuidePanelProps {
  t: TranslationDictionary;
}

type GuideTab = 'workflow' | 'mobileCpu' | 'shortcuts';

export const GuidePanel: React.FC<GuidePanelProps> = ({ t }) => {
  const [tab, setTab] = useState<GuideTab>('workflow');

  return (
    <section className="flex h-full flex-col rounded-xl border border-slate-800/90 bg-[#11151F] overflow-hidden">
      <div className="border-b border-slate-800/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-sky-400" />
              <h2 className="font-display text-base font-semibold text-slate-100">{t.guide.title}</h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">{t.guide.subtitle}</p>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'workflow', label: t.guide.tabs.workflow, icon: BookOpen },
              { id: 'mobileCpu', label: t.guide.tabs.mobileCpu, icon: Cpu },
              { id: 'shortcuts', label: t.guide.tabs.shortcuts, icon: Keyboard },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[36px] flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'bg-[#0B0D12] text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 text-xs">
        {tab === 'workflow' && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {t.guide.steps.map((s) => (
              <article
                key={s.step}
                className="rounded-lg border border-slate-800 bg-[#151A25] p-3.5 space-y-2"
              >
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono-tabular font-semibold text-sky-400">{s.step}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <h3 className="font-display font-semibold text-slate-100">{s.title}</h3>
                </div>
                <p className="leading-relaxed text-slate-300">{s.desc}</p>
                <p className="rounded bg-[#0B0D12] px-2.5 py-2 text-[11px] leading-relaxed text-sky-300/90">
                  {s.tip}
                </p>
              </article>
            ))}
          </div>
        )}

        {tab === 'mobileCpu' && (
          <div className="space-y-3">
            {t.guide.cpuTips.map((tip, idx) => (
              <article
                key={idx}
                className="rounded-lg border border-slate-800 bg-[#151A25] p-3.5 space-y-1.5"
              >
                <h3 className="font-display font-semibold text-slate-100">
                  0{idx + 1}. {tip.title}
                </h3>
                <p className="leading-relaxed text-slate-300">{tip.desc}</p>
              </article>
            ))}
          </div>
        )}

        {tab === 'shortcuts' && (
          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#151A25]">
            <table className="w-full text-left text-xs">
              <tbody>
                {t.guide.shortcutsList.map((row) => (
                  <tr key={row.key} className="border-b border-slate-800/70 last:border-b-0">
                    <td className="px-3.5 py-2.5 font-mono-tabular font-semibold text-sky-300 whitespace-nowrap">
                      {row.key}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-300">{row.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
