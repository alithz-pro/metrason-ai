export type ThemeId = 'base' | 'wizarding' | 'cyberpunk' | 'viking';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  nameFa: string;
  tagline: string;
  swatch: [string, string, string];
  isDark: boolean;
  displayFontClass: string;

  // Player visuals
  p0Name: string;
  p0Color: string;
  p0ColorDark: string;
  p0Glow: string;
  p0BadgeBg: string;
  p0Text: string;

  p1Name: string;
  p1Color: string;
  p1ColorDark: string;
  p1Glow: string;
  p1BadgeBg: string;
  p1Text: string;

  // Accent / chrome
  accent: string;
  accentSoft: string;
  surface: string;
  surfaceStrong: string;
  border: string;
  textPrimary: string;
  textMuted: string;
  appBg: string;
  chartGrid: string;

  // Canvas helpers
  pyramidGuideColor: string;
  legalSlotFill: string;
  legalSlotStroke: string;
  blockedColor: string;
  groundColor: string;
  groundAccent: string;
  particleColors: string[];
}

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  base: {
    id: 'base',
    name: 'Classic Base',
    nameFa: 'تم کلاسیک',
    tagline: 'Original Metrason prototype meadow & paper hats',
    swatch: ['#38bdf8', '#f97316', '#ec4899'],
    isDark: false,
    displayFontClass: '',
    p0Name: 'Orange',
    p0Color: '#f97316',
    p0ColorDark: '#c2410c',
    p0Glow: 'rgba(249, 115, 22, 0.45)',
    p0BadgeBg: 'rgba(254, 215, 170, 0.9)',
    p0Text: '#9a3412',
    p1Name: 'Rose',
    p1Color: '#ec4899',
    p1ColorDark: '#be185d',
    p1Glow: 'rgba(236, 72, 153, 0.45)',
    p1BadgeBg: 'rgba(251, 207, 232, 0.9)',
    p1Text: '#9d174d',
    accent: '#0284c7',
    accentSoft: 'rgba(2, 132, 199, 0.14)',
    surface: 'rgba(255, 255, 255, 0.78)',
    surfaceStrong: 'rgba(255, 255, 255, 0.92)',
    border: 'rgba(15, 23, 42, 0.12)',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    appBg: 'linear-gradient(180deg, #dff2ff 0%, #f0f9ff 60%, #e7f6d8 100%)',
    chartGrid: 'rgba(15, 23, 42, 0.08)',
    pyramidGuideColor: 'rgba(255, 255, 255, 0.55)',
    legalSlotFill: 'rgba(255, 255, 255, 0.30)',
    legalSlotStroke: 'rgba(255, 255, 255, 0.85)',
    blockedColor: 'rgba(220, 38, 38, 0.55)',
    groundColor: '#5c8d2f',
    groundAccent: '#86c242',
    particleColors: ['#fb923c', '#f472b6', '#fef08a', '#ffffff'],
  },

  wizarding: {
    id: 'wizarding',
    name: 'Wizarding World',
    nameFa: 'دنیای جادوگری',
    tagline: 'Candlelit castle sky, enchanted stone & wizard hats',
    swatch: ['#312e81', '#d97706', '#10b981'],
    isDark: true,
    displayFontClass: 'font-display-wizarding',
    p0Name: 'Scarlet House',
    p0Color: '#dc2626',
    p0ColorDark: '#7f1d1d',
    p0Glow: 'rgba(245, 158, 11, 0.55)',
    p0BadgeBg: 'rgba(127, 29, 29, 0.65)',
    p0Text: '#fcd34d',
    p1Name: 'Emerald House',
    p1Color: '#059669',
    p1ColorDark: '#064e3b',
    p1Glow: 'rgba(52, 211, 153, 0.5)',
    p1BadgeBg: 'rgba(6, 78, 59, 0.65)',
    p1Text: '#a7f3d0',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
    surface: 'rgba(17, 20, 42, 0.78)',
    surfaceStrong: 'rgba(15, 18, 38, 0.94)',
    border: 'rgba(245, 198, 92, 0.25)',
    textPrimary: '#fef3c7',
    textMuted: '#cbd5e1',
    appBg: 'radial-gradient(circle at top, #1e1b4b 0%, #0d1026 60%, #070917 100%)',
    chartGrid: 'rgba(253, 230, 138, 0.10)',
    pyramidGuideColor: 'rgba(251, 191, 36, 0.40)',
    legalSlotFill: 'rgba(251, 191, 36, 0.12)',
    legalSlotStroke: 'rgba(251, 191, 36, 0.70)',
    blockedColor: 'rgba(244, 63, 94, 0.65)',
    groundColor: '#1f2437',
    groundAccent: '#b45309',
    particleColors: ['#fbbf24', '#fde68a', '#c084fc', '#34d399'],
  },

  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk 2099',
    nameFa: 'سایبرپانک ۲۰۹۹',
    tagline: 'Neon skyline rain, holo-carbon bricks & drone caps',
    swatch: ['#0f0720', '#ff5e3a', '#00f5ff'],
    isDark: true,
    displayFontClass: 'font-display-cyberpunk',
    p0Name: 'Solar Corp',
    p0Color: '#ff5e3a',
    p0ColorDark: '#9a230b',
    p0Glow: 'rgba(255, 94, 58, 0.62)',
    p0BadgeBg: 'rgba(154, 35, 11, 0.55)',
    p0Text: '#ffb39b',
    p1Name: 'Neon Flux',
    p1Color: '#e838b8',
    p1ColorDark: '#701a75',
    p1Glow: 'rgba(0, 245, 255, 0.58)',
    p1BadgeBg: 'rgba(112, 26, 117, 0.55)',
    p1Text: '#7df9ff',
    accent: '#00f5ff',
    accentSoft: 'rgba(0, 245, 255, 0.14)',
    surface: 'rgba(13, 10, 29, 0.80)',
    surfaceStrong: 'rgba(10, 8, 24, 0.94)',
    border: 'rgba(0, 245, 255, 0.25)',
    textPrimary: '#e0f2fe',
    textMuted: '#94a3b8',
    appBg: 'linear-gradient(180deg, #0b061d 0%, #12082d 55%, #070513 100%)',
    chartGrid: 'rgba(0, 245, 255, 0.10)',
    pyramidGuideColor: 'rgba(0, 245, 255, 0.38)',
    legalSlotFill: 'rgba(0, 245, 255, 0.10)',
    legalSlotStroke: 'rgba(0, 245, 255, 0.72)',
    blockedColor: 'rgba(255, 0, 102, 0.72)',
    groundColor: '#120a2e',
    groundAccent: '#00f5ff',
    particleColors: ['#00f5ff', '#ff5e3a', '#e838b8', '#facc15'],
  },

  viking: {
    id: 'viking',
    name: 'Viking Fjord',
    nameFa: 'وایکینگ',
    tagline: 'Aurora night sky, carved runestone & winged helms',
    swatch: ['#0f293a', '#ea580c', '#38bdf8'],
    isDark: true,
    displayFontClass: 'font-display-viking',
    p0Name: 'Ember Clan',
    p0Color: '#d97706',
    p0ColorDark: '#78350f',
    p0Glow: 'rgba(234, 88, 12, 0.5)',
    p0BadgeBg: 'rgba(120, 53, 15, 0.65)',
    p0Text: '#fed7aa',
    p1Name: 'Frost Clan',
    p1Color: '#0ea5e9',
    p1ColorDark: '#0c4a6e',
    p1Glow: 'rgba(56, 189, 248, 0.5)',
    p1BadgeBg: 'rgba(12, 74, 110, 0.65)',
    p1Text: '#bae6fd',
    accent: '#2dd4bf',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    surface: 'rgba(12, 27, 40, 0.80)',
    surfaceStrong: 'rgba(10, 22, 33, 0.94)',
    border: 'rgba(94, 234, 212, 0.22)',
    textPrimary: '#e2f1f8',
    textMuted: '#94a3b8',
    appBg: 'linear-gradient(180deg, #061826 0%, #0d2a3a 55%, #07131e 100%)',
    chartGrid: 'rgba(94, 234, 212, 0.10)',
    pyramidGuideColor: 'rgba(94, 234, 212, 0.36)',
    legalSlotFill: 'rgba(94, 234, 212, 0.11)',
    legalSlotStroke: 'rgba(94, 234, 212, 0.65)',
    blockedColor: 'rgba(239, 68, 68, 0.65)',
    groundColor: '#1e2f3d',
    groundAccent: '#cbd5e1',
    particleColors: ['#2dd4bf', '#bae6fd', '#fb923c', '#ffffff'],
  },
};

export const THEME_LIST: ThemeDefinition[] = [
  THEMES.base,
  THEMES.wizarding,
  THEMES.cyberpunk,
  THEMES.viking,
];
