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
  const [themeId, setThemeId] = useState<ThemeId>('cyberpunk');
  const [lang, setLang] = useState<'en' | 'fa'>('en');

  const theme = THEMES[themeId];

  const navItems: Array<{ id: PageId; label: string; labelFa: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'play', label: 'Arena', labelFa: 'بازی', icon: Gamepad2 },
    { id: 'lab', label: 'Scientific Lab', labelFa: 'تحلیل علمی', icon: FlaskConical },
    { id: 'rules', label: 'Rules', labelFa: 'قوانین', icon: BookOpen },
  ];

  return (
    <div
      className="flex min-h-screen flex-col transition-colors duration-300"
      style={{ background: theme.appBg, color: theme.textPrimary }}
    >
      {/* Top Global Navigation Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-xl"
        style={{ background: theme.surface, borderColor: theme.border }}
      >
        <div className="mx-auto flex w-full max-w-[1460px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand */}
          <button
            onClick={() => setPage('play')}
            className="flex items-center gap-2.5 text-left transition hover:opacity-90"
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black shadow-lg"
              style={{
                background: `linear-gradient(135deg, ${theme.p0Color}, ${theme.p1Color})`,
                color: '#ffffff',
              }}
            >
              M
            </div>
            <div>
              <div className={`flex items-center gap-2 text-sm font-extrabold leading-tight sm:text-base ${theme.displayFontClass}`}>
                <span>METRASON</span>
                <span className="font-fa text-xs font-semibold opacity-75">متراسن</span>
              </div>
              <div className="hidden text-[10px] font-medium opacity-65 sm:block">
                AI Adversarial Search &amp; ML Lab
              </div>
            </div>
          </button>

          {/* Center Nav Tabs */}
          <nav
            className="flex items-center gap-1 rounded-2xl border p-1"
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
                  className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition"
                  style={{
                    background: active ? theme.accent : 'transparent',
                    color: active ? '#0f172a' : theme.textPrimary,
                  }}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  <span className={lang === 'fa' ? 'font-fa' : ''}>
                    {lang === 'fa' ? item.labelFa : item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Language Toggle */}
          <button
            onClick={() => setLang((l) => (l === 'en' ? 'fa' : 'en'))}
            className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Switch UI Language (English / Persian)"
          >
            <Globe className="h-3.5 w-3.5" style={{ color: theme.accent }} />
            <span>{lang === 'en' ? 'فا' : 'EN'}</span>
          </button>
        </div>
      </header>

      {/* Active Route View */}
      <main className={`flex flex-1 flex-col ${page === 'play' ? 'h-[calc(100vh-61px)] min-h-[580px]' : ''}`}>
        {page === 'play' && (
          <GameArena
            themeId={themeId}
            onChangeTheme={setThemeId}
            models={models}
            lang={lang}
          />
        )}
        {page === 'lab' && (
          <ScientificLab themeId={themeId} results={results} models={models} />
        )}
        {page === 'rules' && <RulesGuide themeId={themeId} lang={lang} />}
      </main>
    </div>
  );
};

export default App;
