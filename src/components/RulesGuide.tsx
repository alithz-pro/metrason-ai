import React from 'react';
import { BookOpen, Crown, Layers, Lock, RefreshCw, Target } from 'lucide-react';
import { THEMES, type ThemeId } from '../themes/themes';

interface RulesGuideProps {
  themeId: ThemeId;
  lang: 'en' | 'fa';
}

export const RulesGuide: React.FC<RulesGuideProps> = ({ themeId, lang }) => {
  const theme = THEMES[themeId];
  const isFa = lang === 'fa';

  const cardStyle: React.CSSProperties = {
    background: theme.surface,
    borderColor: theme.border,
    color: theme.textPrimary,
  };

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      className={`mx-auto flex w-full max-w-[1520px] flex-col gap-2.5 px-3 py-2.5 sm:px-5 lg:h-full lg:min-h-0 lg:overflow-hidden ${isFa ? 'font-fa' : ''}`}
    >
      {/* Compact Header Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 backdrop-blur-md" style={cardStyle}>
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
            style={{ background: theme.accentSoft, color: theme.accent }}
          >
            <BookOpen className="h-3 w-3" />
            {isFa ? 'مشخصات رسمی' : 'Official Rules'}
          </span>
          <h1 className={`text-base font-extrabold sm:text-lg ${!isFa ? theme.displayFontClass : ''}`}>
            {isFa ? 'قواعد و راهبردهای بازی متراسن' : 'Metrason Rules & Visual Guide'}
          </h1>
        </div>
        <p className="text-[11px] opacity-75">
          {isFa
            ? 'دیوار هرمی ۱۵ تایی، ۳ کلاه معلق، برد با تصاحب هر ۳ کلاه یا بالاترین ردیف.'
            : '15-brick masonry pyramid • 3 floating caps • win by all 3 caps or peak row.'}
        </p>
      </div>

      {/* 2x2 Visual Diagram Grid filling viewport height cleanly on desktop */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-rows-2">
        {/* Rule 1: Masonry */}
        <div className="flex flex-col gap-1.5 rounded-2xl border p-3.5 backdrop-blur-md lg:min-h-0" style={cardStyle}>
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <Layers className="h-4 w-4 shrink-0" style={{ color: theme.accent }} />
            {isFa ? '۱. قاعدهٔ آجرچینی (بنایی)' : '1. Half-Bond Masonry Support'}
          </h2>
          <p className="text-[11px] opacity-80">
            {isFa
              ? 'هر آجر بالای زمین باید روی دو آجر مجاور در ردیف پایین‌تر تکیه کند.'
              : 'Row 0 sits on the ground. Every upper brick requires BOTH supports directly beneath it.'}
          </p>
          <div className="flex min-h-[115px] flex-1 items-center justify-center rounded-xl p-2 lg:min-h-0" style={{ background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.06)' }}>
            <svg viewBox="0 0 280 96" className="h-full max-h-[160px] w-full">
              <rect x="30" y="60" width="68" height="22" rx="4" fill={theme.p0Color} />
              <rect x="102" y="60" width="68" height="22" rx="4" fill={theme.p1Color} />
              <rect x="66" y="34" width="68" height="22" rx="4" fill={theme.p0Color} stroke="#10b981" strokeWidth="2.5" />
              <text x="100" y="49" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">✓ LEGAL</text>
              <rect x="180" y="34" width="68" height="22" rx="4" fill="none" stroke="#ef4444" strokeDasharray="4 3" strokeWidth="2" />
              <text x="214" y="49" textAnchor="middle" fill="#ef4444" fontSize="9" fontWeight="700">NO SUPPORT</text>
              <line x1="16" y1="84" x2="264" y2="84" stroke={theme.accent} strokeWidth="2.5" />
            </svg>
          </div>
        </div>

        {/* Rule 2: Cap Blocking */}
        <div className="flex flex-col gap-1.5 rounded-2xl border p-3.5 backdrop-blur-md lg:min-h-0" style={cardStyle}>
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <Lock className="h-4 w-4 shrink-0" style={{ color: theme.danger }} />
            {isFa ? '۲. اثر کلاه مستقر بر دیوار' : '2. Wall Cap Blocking Effect'}
          </h2>
          <p className="text-[11px] opacity-80">
            {isFa
              ? 'کلاه روی آجر، قرار دادن آجر در خانه‌های مجاور چپ و راست (و بالای آن) را ممنوع می‌کند.'
              : 'While resting on a brick, both adjacent left/right slots are locked — preventing upper support.'}
          </p>
          <div className="flex min-h-[115px] flex-1 items-center justify-center rounded-xl p-2 lg:min-h-0" style={{ background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.06)' }}>
            <svg viewBox="0 0 280 96" className="h-full max-h-[160px] w-full">
              <rect x="30" y="56" width="68" height="22" rx="4" fill="rgba(239,68,68,0.18)" stroke="#ef4444" strokeWidth="1.8" />
              <text x="64" y="71" textAnchor="middle" fill="#ef4444" fontSize="10" fontWeight="700">✕ LOCKED</text>
              <rect x="106" y="56" width="68" height="22" rx="4" fill={theme.p0Color} />
              <polygon points="116,54 140,26 164,54" fill="#fbbf24" stroke="#fff" strokeWidth="1.5" />
              <rect x="182" y="56" width="68" height="22" rx="4" fill="rgba(239,68,68,0.18)" stroke="#ef4444" strokeWidth="1.8" />
              <text x="216" y="71" textAnchor="middle" fill="#ef4444" fontSize="10" fontWeight="700">✕ LOCKED</text>
              <line x1="16" y1="80" x2="264" y2="80" stroke={theme.accent} strokeWidth="2.5" />
            </svg>
          </div>
        </div>

        {/* Rule 3: Inside vs Margin Caps */}
        <div className="flex flex-col gap-1.5 rounded-2xl border p-3.5 backdrop-blur-md lg:min-h-0" style={cardStyle}>
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <Target className="h-4 w-4 shrink-0" style={{ color: theme.chartPrimary }} />
            {isFa ? '۳. کلاه‌های داخل هرم و حاشیه' : '3. Inside vs. Margin Cap Capture'}
          </h2>
          <p className="text-[11px] opacity-80">
            {isFa
              ? 'کلاه داخل هرم نیاز به انطباق دقیق دارد؛ کلاه حاشیه‌ای با همان ردیف تصاحب می‌شود (اولویت با داخل هرم).'
              : 'Inside caps need exact (row, col); margin caps match by row only. Inside matches take strict priority.'}
          </p>
          <div className="flex min-h-[115px] flex-1 items-center justify-center rounded-xl p-2 lg:min-h-0" style={{ background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.06)' }}>
            <svg viewBox="0 0 280 96" className="h-full max-h-[160px] w-full">
              <polygon points="75,78 140,12 205,78" fill="none" stroke={theme.accent} strokeDasharray="5 4" strokeWidth="1.5" />
              <line x1="25" y1="52" x2="220" y2="52" stroke={theme.chartPrimary} strokeDasharray="4 3" strokeWidth="1.5" />
              <polygon points="18,54 32,32 46,54" fill={theme.chartPrimary} />
              <text x="32" y="27" textAnchor="middle" fill={theme.chartPrimary} fontSize="8" fontWeight="700">MARGIN</text>
              <polygon points="126,54 140,32 154,54" fill={theme.chartWarning} />
              <text x="140" y="27" textAnchor="middle" fill={theme.chartWarning} fontSize="8" fontWeight="700">EXACT</text>
              <text x="140" y="92" textAnchor="middle" fill={theme.isDark ? '#cbd5e1' : '#334155'} fontSize="9">
                Priority: Exact inside &gt; Margin row (max 1 cap/brick)
              </text>
            </svg>
          </div>
        </div>

        {/* Rule 4: Pickup & Victory */}
        <div className="flex flex-col gap-1.5 rounded-2xl border p-3.5 backdrop-blur-md lg:min-h-0" style={cardStyle}>
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <RefreshCw className="h-4 w-4 shrink-0" style={{ color: theme.positive }} />
            {isFa ? '۴. ذخیرهٔ کلاه و پایان بازی' : '4. Reserve Caps & Victory Rules'}
          </h2>
          <p className="text-[11px] opacity-80">
            {isFa
              ? 'کلاه خود را بردارید تا قفل دیوار باز شود، سپس همراه آجر جدید دوباره مستقر کنید.'
              : 'Lift own wall caps into reserve to reopen slots, or deploy them onto new bricks.'}
          </p>
          <ul className="mt-1 flex flex-1 flex-col justify-center gap-2 text-xs">
            <li className="flex items-start gap-2 rounded-xl border px-3 py-1.5" style={{ borderColor: theme.border }}>
              <Crown className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: theme.warning }} />
              <span>
                <strong>{isFa ? 'برد فوری:' : 'Instant Win:'}</strong>{' '}
                {isFa ? 'تصاحب هر ۳ کلاه بازی.' : 'Own all 3 caps (wall + reserve).'}
              </span>
            </li>
            <li className="flex items-start gap-2 rounded-xl border px-3 py-1.5" style={{ borderColor: theme.border }}>
              <Crown className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: theme.info }} />
              <span>
                <strong>{isFa ? 'برد با ارتفاع:' : 'Peak Height:'}</strong>{' '}
                {isFa ? 'مالک انحصاری بلندترین ردیف (ترکیبی = مساوی).' : 'Sole owner of highest occupied row (mixed = draw).'}
              </span>
            </li>
            <li className="flex items-start gap-2 rounded-xl border px-3 py-1.5" style={{ borderColor: theme.border }}>
              <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: theme.positive }} />
              <span>
                <strong>{isFa ? 'ادامه / پاس:' : 'Rescue / PASS:'}</strong>{' '}
                {isFa ? 'اگر گیر افتادید و برنده نیستید، کلاه بردارید یا پاس دهید.' : 'Stuck & not winning? Lift own wall cap or click PASS.'}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Slim Parity Insight Footer Strip */}
      <div className="shrink-0 rounded-2xl border px-4 py-2 text-[11px] backdrop-blur-md" style={cardStyle}>
        <strong style={{ color: theme.accent }}>
          {isFa ? 'نکتهٔ پاریتی: ' : 'Parity Insight: '}
        </strong>
        <span className="opacity-85">
          {isFa
            ? 'هرم با قاعدهٔ N دارای N(N+1)/2 آجر است. بدون کلاه، N=15 (۱۲۰، زوج) به نفع بازیکن دوم و N=13 (۹۱، فرد) به نفع بازیکن اول است؛ کلاه‌ها این پاریتی را برهم می‌زنند.'
            : 'A base-N pyramid holds N(N+1)/2 bricks. Without caps, N=15 (120, even) favors P2 and N=13 (91, odd) favors P1 — caps break parity via locking and tempo.'}
        </span>
      </div>
    </div>
  );
};
