import React from 'react';
import { BookOpen, Crown, Lock, Layers, RefreshCw, Target } from 'lucide-react';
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
      className={`mx-auto flex w-full max-w-[1160px] flex-col gap-5 px-4 pb-12 pt-4 sm:px-6 ${isFa ? 'font-fa' : ''}`}
    >
      <div className="rounded-3xl border p-6 backdrop-blur-md" style={cardStyle}>
        <div
          className="mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
          style={{ background: theme.accentSoft, color: theme.accent }}
        >
          <BookOpen className="h-3.5 w-3.5" />
          {isFa ? 'راهنمای رسمی بازی متراسن' : 'Official Metrason Specification'}
        </div>
        <h1 className={`text-2xl font-extrabold sm:text-3xl ${!isFa ? theme.displayFontClass : ''}`}>
          {isFa ? 'قواعد و راهبردهای بازی متراسن (Metrason)' : 'Rules & Strategic Visual Guide'}
        </h1>
        <p className="mt-2 max-w-3xl text-sm opacity-80">
          {isFa
            ? 'متراسن یک بازی رقابتی دونفره و نوبتی است که در آن دو بازیکن با چیدن آجرها به صورت بنایی (نیمه‌به‌نیمه) یک دیوار هرمی می‌سازند و برای تصاحب ۳ کلاه معلق در آسمان یا دستیابی به بالاترین ارتفاع رقابت می‌کنند.'
            : 'Metrason is a two-player deterministic zero-sum game where players build a half-bond masonry pyramid on a 15-brick ground line while contesting 3 floating sky caps.'}
        </p>
      </div>

      {/* Visual Diagram Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Rule 1: Masonry */}
        <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Layers className="h-4 w-4" style={{ color: theme.accent }} />
            {isFa ? '۱. قاعدهٔ آجرچینی (بنایی)' : '1. Half-Bond Masonry Support'}
          </h2>
          <p className="mt-1.5 text-xs opacity-80">
            {isFa
              ? 'هر آجر در ردیف بالاتر باید دقیقاً روی دو آجر مجاور در ردیف پایین‌تر تکیه کند.'
              : 'Bricks on row 0 sit on the ground. Every brick above row 0 requires BOTH supporting bricks directly beneath it.'}
          </p>
          <svg viewBox="0 0 280 96" className="mt-4 w-full rounded-xl p-2" style={{ background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.06)' }}>
            <rect x="30" y="60" width="68" height="22" rx="4" fill={theme.p0Color} />
            <rect x="102" y="60" width="68" height="22" rx="4" fill={theme.p1Color} />
            <rect x="66" y="34" width="68" height="22" rx="4" fill={theme.p0Color} stroke="#10b981" strokeWidth="2.5" />
            <text x="100" y="49" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">✓ LEGAL</text>
            <rect x="180" y="34" width="68" height="22" rx="4" fill="none" stroke="#ef4444" strokeDasharray="4 3" strokeWidth="2" />
            <text x="214" y="49" textAnchor="middle" fill="#ef4444" fontSize="9" fontWeight="700">NO SUPPORT</text>
            <line x1="16" y1="84" x2="264" y2="84" stroke={theme.accent} strokeWidth="2.5" />
          </svg>
        </div>

        {/* Rule 2: Cap Blocking */}
        <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Lock className="h-4 w-4 text-rose-400" />
            {isFa ? '۲. اثر کلاه مستقر بر دیوار' : '2. Wall Cap Blocking Effect'}
          </h2>
          <p className="mt-1.5 text-xs opacity-80">
            {isFa
              ? 'تا زمانی که کلاه روی یک آجر قرار دارد، قرار دادن آجر در خانه‌های مجاور چپ و راست آن ممنوع است.'
              : 'While a cap sits on a brick, placing new bricks in its left or right adjacent slots is forbidden — freezing the sub-pyramid above.'}
          </p>
          <svg viewBox="0 0 280 96" className="mt-4 w-full rounded-xl p-2" style={{ background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.06)' }}>
            <rect x="30" y="56" width="68" height="22" rx="4" fill="rgba(239,68,68,0.18)" stroke="#ef4444" strokeWidth="1.8" />
            <text x="64" y="71" textAnchor="middle" fill="#ef4444" fontSize="10" fontWeight="700">✕ LOCKED</text>
            <rect x="106" y="56" width="68" height="22" rx="4" fill={theme.p0Color} />
            <polygon points="116,54 140,26 164,54" fill="#fbbf24" stroke="#fff" strokeWidth="1.5" />
            <rect x="182" y="56" width="68" height="22" rx="4" fill="rgba(239,68,68,0.18)" stroke="#ef4444" strokeWidth="1.8" />
            <text x="216" y="71" textAnchor="middle" fill="#ef4444" fontSize="10" fontWeight="700">✕ LOCKED</text>
            <line x1="16" y1="80" x2="264" y2="80" stroke={theme.accent} strokeWidth="2.5" />
          </svg>
        </div>

        {/* Rule 3: Inside vs Margin Caps */}
        <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Target className="h-4 w-4 text-cyan-400" />
            {isFa ? '۳. تصاحب کلاه‌های داخل هرم و حاشیه' : '3. Inside vs. Margin Cap Capture'}
          </h2>
          <p className="mt-1.5 text-xs opacity-80">
            {isFa
              ? 'کلاه داخل هرم تنها با انطباق دقیق مختصات تصاحب می‌شود؛ کلاه حاشیه‌ای با رسیدن به همان ردیف تصاحب می‌شود. در حالت هم‌زمان، کلاه داخل هرم اولویت دارد.'
              : 'Inside caps require an exact (row, col) brick match. Margin caps (outside the pyramid triangle) are captured by placing ANY brick on the same row. Inside matches take strict priority.'}
          </p>
          <svg viewBox="0 0 280 96" className="mt-4 w-full rounded-xl p-2" style={{ background: theme.isDark ? 'rgba(0,0,0,0.28)' : 'rgba(15,23,42,0.06)' }}>
            <polygon points="75,80 140,12 205,80" fill="none" stroke={theme.accent} strokeDasharray="5 4" strokeWidth="1.5" />
            <line x1="25" y1="54" x2="220" y2="54" stroke="#06b6d4" strokeDasharray="4 3" strokeWidth="1.5" />
            <polygon points="18,56 32,34 46,56" fill="#06b6d4" />
            <text x="32" y="29" textAnchor="middle" fill="#06b6d4" fontSize="8" fontWeight="700">MARGIN</text>
            <polygon points="126,56 140,34 154,56" fill="#fbbf24" />
            <text x="140" y="29" textAnchor="middle" fill="#fbbf24" fontSize="8" fontWeight="700">EXACT</text>
            <text x="140" y="92" textAnchor="middle" fill={theme.isDark ? '#cbd5e1' : '#334155'} fontSize="9">
              Priority: Exact inside match &gt; Margin row match (max 1 cap/brick)
            </text>
          </svg>
        </div>

        {/* Rule 4: Pickup & Victory */}
        <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
          <h2 className="flex items-center gap-2 text-base font-bold">
            <RefreshCw className="h-4 w-4 text-emerald-400" />
            {isFa ? '۴. برداشتن کلاه، استقرار مجدد و پایان بازی' : '4. Reserve Caps & Victory Conditions'}
          </h2>
          <p className="mt-1.5 text-xs opacity-80">
            {isFa
              ? 'هر بازیکن می‌تواند به جای آجرچینی، کلاه خود را برداشته و به ذخیره منتقل کند یا کلاه ذخیره‌شده را همراه آجر جدید روی دیوار بگذارد.'
              : 'Spend a turn lifting an own wall cap into reserve (reopening adjacent slots!), then deploy it later on a new brick to lock critical upper rows.'}
          </p>
          <ul className="mt-3 space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <Crown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                <strong>{isFa ? 'برد فوری:' : 'Instant Win:'}</strong>{' '}
                {isFa ? 'تصاحب هر ۳ کلاه بازی.' : 'Own all 3 caps simultaneously (wall + reserve).'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Crown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
              <span>
                <strong>{isFa ? 'برد با ارتفاع:' : 'Peak Height Win:'}</strong>{' '}
                {isFa
                  ? 'اگر هیچ آجری نتوان چید، مالک آجرهای بلندترین ردیف برنده است (یا مساوی).'
                  : 'When no legal brick fits, sole owner of the highest occupied row wins (mixed colors = draw).'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong>{isFa ? 'ادامه یا پاس:' : 'Endgame Rescue / PASS:'}</strong>{' '}
                {isFa
                  ? 'اگر بازیکن نتواند آجر بگذارد و برنده هم نباشد، می‌تواند با برداشتن کلاه خود بازی را ادامه دهد یا پاس دهد.'
                  : 'If stuck and not currently winning, you may lift an own wall cap to reopen play or click PASS.'}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Parity Insight Banner */}
      <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
        <h3 className="text-sm font-bold" style={{ color: theme.accent }}>
          {isFa ? 'نکتهٔ ریاضی و راهبردی: پاریتی هرم' : 'Mathematical Strategy Insight: Pyramid Parity'}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed opacity-85">
          {isFa
            ? 'یک هرم کامل با قاعدهٔ N دقیقاً N(N+1)/2 آجر دارد. در N=15 (۱۲۰ آجر، زوج)، بدون حضور کلاه‌ها بازیکن دوم به رأس هرم می‌رسد؛ اما در N=13 (۹۱ آجر، فرد) بازیکن اول! استفادهٔ هوشمندانه از کلاه‌ها برای مسدودسازی و تغییر نوبت (Tempo) این پاریتی را برهم می‌زند.'
            : 'A complete pyramid of base N contains exactly N(N+1)/2 bricks. Without caps, for N = 15 (120 bricks, even) Player 2 reaches the apex; for N = 13 (91 bricks, odd) Player 1 reaches it! Lifting and redeploying caps acts as a tempo tool that flips turn parity and locks sub-pyramids.'}
        </p>
      </div>
    </div>
  );
};
