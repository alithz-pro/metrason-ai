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
  p0NameFa: string;
  p0Color: string;
  p0ColorDark: string;
  p0Glow: string;
  p0BadgeBg: string;
  p0Text: string;

  p1Name: string;
  p1NameFa: string;
  p1Color: string;
  p1ColorDark: string;
  p1Glow: string;
  p1BadgeBg: string;
  p1Text: string;

  // Accent / chrome
  accent: string;
  accentText: string;
  accentSoft: string;
  surface: string;
  surfaceStrong: string;
  inputBg: string;
  codeBg: string;
  codeText: string;
  overlayBg: string;
  border: string;
  textPrimary: string;
  textMuted: string;
  appBg: string;

  // Semantic status colors (high-contrast per theme!)
  positive: string;
  warning: string;
  danger: string;
  info: string;
  secondaryAccent: string;

  // Chart palette
  chartGrid: string;
  chartPrimary: string;
  chartSecondary: string;
  chartTertiary: string;
  chartWarning: string;
  chartDanger: string;
  chartPositive: string;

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
    p0NameFa: 'نارنجی',
    p0Color: '#f97316',
    p0ColorDark: '#c2410c',
    p0Glow: 'rgba(249, 115, 22, 0.35)',
    p0BadgeBg: 'rgba(255, 237, 213, 0.96)',
    p0Text: '#9a3412',
    p1Name: 'Rose',
    p1NameFa: 'صورتی',
    p1Color: '#ec4899',
    p1ColorDark: '#be185d',
    p1Glow: 'rgba(236, 72, 153, 0.35)',
    p1BadgeBg: 'rgba(252, 231, 243, 0.96)',
    p1Text: '#9d174d',
    accent: '#0284c7',
    accentText: '#ffffff',
    accentSoft: 'rgba(2, 132, 199, 0.13)',
    surface: 'rgba(255, 255, 255, 0.84)',
    surfaceStrong: 'rgba(255, 255, 255, 0.96)',
    inputBg: '#ffffff',
    codeBg: '#f1f5f9',
    codeText: '#0f172a',
    overlayBg: 'rgba(15, 23, 42, 0.35)',
    border: 'rgba(15, 23, 42, 0.13)',
    textPrimary: '#0f172a',
    textMuted: '#475569',
    appBg: 'linear-gradient(180deg, #dff2ff 0%, #f0f9ff 62%, #e4f4d4 100%)',
    positive: '#15803d',
    warning: '#b45309',
    danger: '#be123c',
    info: '#0369a1',
    secondaryAccent: '#7c3aed',
    chartGrid: 'rgba(15, 23, 42, 0.09)',
    chartPrimary: '#0284c7',
    chartSecondary: '#7c3aed',
    chartTertiary: '#ec4899',
    chartWarning: '#ea580c',
    chartDanger: '#dc2626',
    chartPositive: '#16a34a',
    pyramidGuideColor: 'rgba(255, 255, 255, 0.65)',
    legalSlotFill: 'rgba(255, 255, 255, 0.32)',
    legalSlotStroke: 'rgba(255, 255, 255, 0.90)',
    blockedColor: 'rgba(220, 38, 38, 0.65)',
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
    p0NameFa: 'خاندان سرخ',
    p0Color: '#dc2626',
    p0ColorDark: '#7f1d1d',
    p0Glow: 'rgba(245, 158, 11, 0.50)',
    p0BadgeBg: 'rgba(127, 29, 29, 0.72)',
    p0Text: '#fcd34d',
    p1Name: 'Emerald House',
    p1NameFa: 'خاندان زمرد',
    p1Color: '#059669',
    p1ColorDark: '#064e3b',
    p1Glow: 'rgba(52, 211, 153, 0.45)',
    p1BadgeBg: 'rgba(6, 78, 59, 0.72)',
    p1Text: '#a7f3d0',
    accent: '#f59e0b',
    accentText: '#1e1b4b',
    accentSoft: 'rgba(245, 158, 11, 0.16)',
    surface: 'rgba(17, 20, 42, 0.82)',
    surfaceStrong: 'rgba(15, 18, 38, 0.96)',
    inputBg: '#12152e',
    codeBg: '#0b0e21',
    codeText: '#fde68a',
    overlayBg: 'rgba(7, 9, 23, 0.55)',
    border: 'rgba(245, 198, 92, 0.28)',
    textPrimary: '#fef3c7',
    textMuted: '#cbd5e1',
    appBg: 'radial-gradient(circle at top, #1e1b4b 0%, #0d1026 60%, #070917 100%)',
    positive: '#34d399',
    warning: '#fbbf24',
    danger: '#fb7185',
    info: '#fde047',
    secondaryAccent: '#a78bfa',
    chartGrid: 'rgba(253, 230, 138, 0.11)',
    chartPrimary: '#f59e0b',
    chartSecondary: '#a78bfa',
    chartTertiary: '#fb7185',
    chartWarning: '#f97316',
    chartDanger: '#f43f5e',
    chartPositive: '#34d399',
    pyramidGuideColor: 'rgba(251, 191, 36, 0.42)',
    legalSlotFill: 'rgba(251, 191, 36, 0.12)',
    legalSlotStroke: 'rgba(251, 191, 36, 0.72)',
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
    p0NameFa: 'سولار کورپ',
    p0Color: '#ff5e3a',
    p0ColorDark: '#9a230b',
    p0Glow: 'rgba(255, 94, 58, 0.58)',
    p0BadgeBg: 'rgba(154, 35, 11, 0.60)',
    p0Text: '#ffb39b',
    p1Name: 'Neon Flux',
    p1NameFa: 'نئون فلاکس',
    p1Color: '#e838b8',
    p1ColorDark: '#701a75',
    p1Glow: 'rgba(0, 245, 255, 0.54)',
    p1BadgeBg: 'rgba(112, 26, 117, 0.60)',
    p1Text: '#7df9ff',
    accent: '#00f5ff',
    accentText: '#090517',
    accentSoft: 'rgba(0, 245, 255, 0.14)',
    surface: 'rgba(13, 10, 29, 0.82)',
    surfaceStrong: 'rgba(10, 8, 24, 0.96)',
    inputBg: '#0c0820',
    codeBg: '#070514',
    codeText: '#e0f2fe',
    overlayBg: 'rgba(5, 3, 15, 0.60)',
    border: 'rgba(0, 245, 255, 0.28)',
    textPrimary: '#e0f2fe',
    textMuted: '#94a3b8',
    appBg: 'linear-gradient(180deg, #0b061d 0%, #12082d 55%, #070513 100%)',
    positive: '#34d399',
    warning: '#facc15',
    danger: '#fb7185',
    info: '#00f5ff',
    secondaryAccent: '#c084fc',
    chartGrid: 'rgba(0, 245, 255, 0.11)',
    chartPrimary: '#00f5ff',
    chartSecondary: '#c084fc',
    chartTertiary: '#e838b8',
    chartWarning: '#ff9f1c',
    chartDanger: '#ff4d6d',
    chartPositive: '#22d3ee',
    pyramidGuideColor: 'rgba(0, 245, 255, 0.40)',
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
    p0NameFa: 'قبیله آتش',
    p0Color: '#d97706',
    p0ColorDark: '#78350f',
    p0Glow: 'rgba(234, 88, 12, 0.48)',
    p0BadgeBg: 'rgba(120, 53, 15, 0.70)',
    p0Text: '#fed7aa',
    p1Name: 'Frost Clan',
    p1NameFa: 'قبیله یخ',
    p1Color: '#0ea5e9',
    p1ColorDark: '#0c4a6e',
    p1Glow: 'rgba(56, 189, 248, 0.48)',
    p1BadgeBg: 'rgba(12, 74, 110, 0.70)',
    p1Text: '#bae6fd',
    accent: '#2dd4bf',
    accentText: '#042f2e',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    surface: 'rgba(12, 27, 40, 0.82)',
    surfaceStrong: 'rgba(10, 22, 33, 0.96)',
    inputBg: '#091a28',
    codeBg: '#06121c',
    codeText: '#ccfbf1',
    overlayBg: 'rgba(4, 14, 23, 0.55)',
    border: 'rgba(94, 234, 212, 0.25)',
    textPrimary: '#e2f1f8',
    textMuted: '#94a3b8',
    appBg: 'linear-gradient(180deg, #061826 0%, #0d2a3a 55%, #07131e 100%)',
    positive: '#34d399',
    warning: '#fbbf24',
    danger: '#f87171',
    info: '#38bdf8',
    secondaryAccent: '#818cf8',
    chartGrid: 'rgba(94, 234, 212, 0.11)',
    chartPrimary: '#2dd4bf',
    chartSecondary: '#38bdf8',
    chartTertiary: '#818cf8',
    chartWarning: '#f59e0b',
    chartDanger: '#f87171',
    chartPositive: '#34d399',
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
