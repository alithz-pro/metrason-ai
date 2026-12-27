import React, { useState } from 'react';
import { BookOpen, FlaskConical, Gamepad2, Globe } from 'lucide-react';
import experimentResultsRaw from './data/experimentResults.json';
import mlModelRaw from './data/mlModel.json';
import type { TrainedModelBundle } from './ai/agents/mlModelTypes';
import type { ExperimentResults } from './data/types';
import { GameArena } from './components/GameArena';
import { RulesGuide } from './components/RulesGuide';
import { ScientificLab } from './components/ScientificLab';
import { THEMES, type ThemeId } from './themes/themes';

type PageId = 'play' | 'lab' | 'rules';

const results = experimentResultsRaw as unknown as ExperimentResults;
const models = mlModelRaw as unknown as TrainedModelBundle;

export const App: React.FC = () => {
  const [page, setPage] = useState<PageId>('play');
  // Classic Metrason base theme as default!
  const [themeId, setThemeId] = useState<ThemeId>('base');
  const [lang, setLang] = useState<'en' | 'fa'>('en');

  const theme = THEMES[themeId];
  const isFa = lang === 'fa';

  const navItems: Array<{
    id: PageId;
    label: string;
    labelShort: string;
    labelFa: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'play', label: 'Arena', labelShort: 'Play', labelFa: 'بازی', icon: Gamepad2 },
    { id: 'lab', label: 'Scientific Lab', labelShort: 'Lab', labelFa: 'تحلیل علمی', icon: FlaskConical },
    { id: 'rules', label: 'Rules', labelShort: 'Rules', labelFa: 'قوانین', icon: BookOpen },
  ];

  return (
    <div
      className="flex h-dvh w-full flex-col overflow-hidden transition-colors duration-300"
      style={{
        background: theme.appBg,
        color: theme.textPrimary,
        colorScheme: theme.isDark ? 'dark' : 'light',
      }}
    >
      {/* Ultra-compact Single-Row Header (48px) */}
      <header
        className="z-30 shrink-0 border-b backdrop-blur-xl"
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        <div className="mx-auto flex h-12 w-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-5">
          {/* Brand */}
          <button
            onClick={() => setPage('play')}
            className="flex shrink-0 items-center gap-2 text-left transition hover:opacity-90"
          >
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black shadow-md"
              style={{
                background: `linear-gradient(135deg, ${theme.p0Color}, ${theme.p1Color})`,
                color: '#ffffff',
              }}
            >
              M
            </div>
            <div className="leading-none">
              <div className={`flex items-center gap-1.5 text-xs font-extrabold sm:text-sm ${theme.displayFontClass}`}>
                <span>METRASON</span>
                <span className="font-fa hidden text-[11px] font-semibold opacity-75 sm:inline">متراسن</span>
              </div>
            </div>
          </button>

          {/* Center Nav Pills */}
          <nav
            className="flex items-center gap-0.5 rounded-xl border p-0.5"
            style={{
              borderColor: theme.border,
              background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.65)',
            }}
          >
            {navItems.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition sm:px-3 sm:text-xs"
                  style={{
                    background: active ? theme.accent : 'transparent',
                    color: active ? theme.accentText : theme.textPrimary,
                  }}
                >
                  <item.icon className="h-3.5 w-3.5 shrink-0" />
                  <span className={isFa ? 'font-fa' : ''}>
                    <span className="hidden sm:inline">{isFa ? item.labelFa : item.label}</span>
                    <span className="sm:hidden">{isFa ? item.labelFa : item.labelShort}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Language Toggle */}
          <button
            onClick={() => setLang((l) => (l === 'en' ? 'fa' : 'en'))}
            className="flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition hover:brightness-105 sm:px-2.5 sm:text-xs"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Switch UI Language (English / Persian)"
          >
            <Globe className="h-3.5 w-3.5" style={{ color: theme.accent }} />
            <span className={isFa ? 'font-fa' : ''}>{isFa ? 'EN' : 'فا'}</span>
          </button>
        </div>
      </header>

      {/* Active Page Viewport */}
      <main
        className={`min-h-0 flex-1 ${
          page === 'play'
            ? 'overflow-hidden'
            : 'overflow-y-auto lg:overflow-hidden'
        }`}
      >
        {page === 'play' && (
          <GameArena
            themeId={themeId}
            onChangeTheme={setThemeId}
            models={models}
            lang={lang}
          />
        )}
        {page === 'lab' && (
          <ScientificLab
            themeId={themeId}
            results={results}
            models={models}
            lang={lang}
          />
        )}
        {page === 'rules' && <RulesGuide themeId={themeId} lang={lang} />}
      </main>
    </div>
  );
};

export default App;
