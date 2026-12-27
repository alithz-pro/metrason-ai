import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  explainSlot,
  getLegalBrickSlots,
  rowWidth,
  slotIndex,
} from '../game/metrasonGame';
import type { CapState, MetrasonAction, MetrasonState } from '../game/types';
import { THEMES, type ThemeId } from '../themes/themes';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

interface BrickDropAnim {
  key: string;
  startTime: number;
  duration: number;
  fromYOffset: number;
}

interface MetrasonCanvasProps {
  state: MetrasonState;
  themeId: ThemeId;
  interactive: boolean;
  selectedReserveCapId: (0 | 1 | 2) | null;
  showPyramidGuide: boolean;
  showHintsOverlay: boolean;
  hintAction: MetrasonAction | null;
  onSelectAction: (action: MetrasonAction) => void;
  onHoverSlotChange?: (info: string | null) => void;
}

interface AmbientPoint {
  x: number;
  y: number;
  speed: number;
  size: number;
  phase: number;
}

function makeAmbient(count: number): AmbientPoint[] {
  const arr: AmbientPoint[] = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      x: Math.random(),
      y: Math.random(),
      speed: 0.15 + Math.random() * 0.55,
      size: 0.7 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return arr;
}

export const MetrasonCanvas: React.FC<MetrasonCanvasProps> = ({
  state,
  themeId,
  interactive,
  selectedReserveCapId,
  showPyramidGuide,
  showHintsOverlay,
  hintAction,
  onSelectAction,
  onHoverSlotChange,
}) => {
  const theme = THEMES[themeId];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 960, height: 560 });

  const hoverRef = useRef<{ row: number; col: number; capId: number | null } | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animsRef = useRef<Map<string, BrickDropAnim>>(new Map());
  const prevTurnRef = useRef<number>(state.turnCount);
  const prevCapsRef = useRef<CapState[]>(state.caps);
  const capSlideAnimsRef = useRef<Map<number, { startTime: number; duration: number; fromX: number; fromY: number }>>(new Map());
  const ambientRef = useRef<AmbientPoint[]>(makeAmbient(65));

  // Preload original Base theme images
  const baseImagesRef = useRef<Record<string, HTMLImageElement>>({});
  useEffect(() => {
    const names = [
      'horizonbackground',
      'groundbackground',
      'groundline',
      'brick_orange',
      'brick_rose',
      'paper_cap_1',
      'paper_cap_2',
    ];
    for (const name of names) {
      if (baseImagesRef.current[name]) continue;
      const img = new Image();
      img.src = name === 'horizonbackground' ? './assets/base/horizonbackground.jpg' : `./assets/base/${name}.png`;
      baseImagesRef.current[name] = img;
    }
  }, []);

  // Track container resize cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        setSize({ width: w, height: h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute responsive geometry mapping pyramid coords -> canvas pixels
  const layout = useMemo(() => {
    const N = state.baseSize;
    const isNarrow = size.width < 560;
    // Dynamically fit any margin caps present so nothing clips off narrow screens
    let maxLeftOut = isNarrow ? 1 : 2;
    let maxRightOut = isNarrow ? 1 : 2;
    for (const c of state.caps) {
      if (c.location === 'free' && c.zone === 'margin') {
        const rowLeftOffset = c.row * 0.5;
        if (c.col < 0) {
          maxLeftOut = Math.max(maxLeftOut, Math.abs(c.col) - rowLeftOffset + 0.5);
        } else {
          const rEdge = rowLeftOffset + (N - c.row);
          const cEdge = rowLeftOffset + c.col + 1;
          maxRightOut = Math.max(maxRightOut, cEdge - rEdge + 0.5);
        }
      }
    }
    const marginSpan = Math.max(maxLeftOut, maxRightOut);
    const totalCols = N + marginSpan * 2;
    const padX = isNarrow ? 10 : Math.max(20, size.width * 0.035);
    const padTop = isNarrow ? 42 : Math.max(46, size.height * 0.09);
    const groundHeight = isNarrow ? 42 : Math.max(44, size.height * 0.11);

    const availW = size.width - padX * 2;
    const availH = size.height - padTop - groundHeight;

    // Preserve classic 3:1 brick proportions cleanly while fitting pyramid vertically
    let brickW = availW / totalCols;
    let brickH = brickW / 3;
    if (brickH * N > availH) {
      brickH = availH / N;
      brickW = brickH * 3;
    }
    // Lower minimum on narrow mobile portrait so 15-brick pyramids never overflow horizontally
    const minBrickW = isNarrow ? 14 : 24;
    brickW = Math.max(minBrickW, Math.min(82, brickW));
    brickH = brickW / 3;

    const pyramidW = brickW * N;
    const originX = (size.width - pyramidW) / 2;
    const groundY = size.height - groundHeight;

    const slotToRect = (row: number, col: number) => ({
      x: originX + (col + row * 0.5) * brickW,
      y: groundY - (row + 1) * brickH,
      w: brickW,
      h: brickH,
    });

    const capToCenter = (cap: CapState) => {
      const r = slotToRect(cap.row, cap.col);
      return { cx: r.x + r.w / 2, bottomY: cap.location === 'free' ? r.y + r.h * 0.85 : r.y + r.h * 0.15 };
    };

    return { N, brickW, brickH, pyramidW, originX, groundY, groundHeight, slotToRect, capToCenter };
  }, [size.width, size.height, state.baseSize, state.caps]);

  // Spawn drop animation, cap flight animation & particles on state transitions
  useEffect(() => {
    if (state.turnCount > prevTurnRef.current) {
      // Animate any cap that moved from free/reserve -> wall
      for (const cap of state.caps) {
        const old = prevCapsRef.current.find((c) => c.id === cap.id);
        if (old && old.location === 'free' && cap.location === 'wall') {
          const fromPos = layout.capToCenter(old);
          capSlideAnimsRef.current.set(cap.id, {
            startTime: performance.now(),
            duration: 380,
            fromX: fromPos.cx,
            fromY: fromPos.bottomY,
          });
        }
      }
    }
    if (state.turnCount > prevTurnRef.current && state.lastAction) {
      const a = state.lastAction;
      if (a.type === 'PLACE_BRICK' || a.type === 'PLACE_BRICK_WITH_CAP') {
        const key = `${a.row},${a.col}`;
        animsRef.current.set(key, {
          key,
          startTime: performance.now(),
          duration: 280,
          fromYOffset: -layout.brickH * 2.2,
        });
        const rect = layout.slotToRect(a.row, a.col);
        const burstCount = state.lastCapturedCapId !== null || a.type === 'PLACE_BRICK_WITH_CAP' ? 28 : 12;
        const pColor = state.lastAction && state.currentPlayer === 1 ? theme.p0Color : theme.p1Color;
        for (let i = 0; i < burstCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * (burstCount > 20 ? 150 : 80);
          particlesRef.current.push({
            x: rect.x + rect.w / 2,
            y: rect.y + rect.h / 2,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            size: 2 + Math.random() * 4,
            alpha: 1,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.45,
            color: i % 2 === 0 ? pColor : theme.particleColors[i % theme.particleColors.length],
          });
        }
      }
    }
    prevTurnRef.current = state.turnCount;
    prevCapsRef.current = state.caps;
  }, [state.turnCount, state.lastAction, state.lastCapturedCapId, state.currentPlayer, state.caps, layout, theme]);

  // Legal brick slots memoized for hover/highlights
  const legalSlots = useMemo(() => getLegalBrickSlots(state), [state]);
  const legalKeySet = useMemo(() => {
    const s = new Set<string>();
    for (const l of legalSlots) s.add(`${l.row},${l.col}`);
    return s;
  }, [legalSlots]);

  // Main animation render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(size.width * dpr) || canvas.height !== Math.floor(size.height * dpr)) {
        canvas.width = Math.floor(size.width * dpr);
        canvas.height = Math.floor(size.height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Fully clear canvas and fill opaque sky/ground fallback
      ctx.clearRect(0, 0, size.width, size.height);
      ctx.fillStyle = themeId === 'base' ? '#6db6f7' : theme.groundColor;
      ctx.fillRect(0, 0, size.width, size.height);

      // 1. Background sky & scenery per theme
      drawThemeBackdrop(ctx, themeId, size.width, size.height, layout.groundY, t, ambientRef.current, baseImagesRef.current);

      // 2. Ground line
      drawGround(ctx, themeId, size.width, size.height, layout.originX, layout.pyramidW, layout.groundY, baseImagesRef.current, theme);

      // 3. Optional potential pyramid guide triangle
      if (showPyramidGuide) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(layout.originX, layout.groundY);
        ctx.lineTo(layout.originX + layout.pyramidW, layout.groundY);
        ctx.lineTo(layout.originX + layout.pyramidW / 2, layout.groundY - layout.N * layout.brickH);
        ctx.closePath();
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = theme.pyramidGuideColor;
        ctx.stroke();
        ctx.setLineDash([]);
        // Soft subtle zone fill
        ctx.fillStyle = theme.isDark ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.restore();
      }

      // 4. Margin cap horizontal capture lines (shows exact row rule, respecting §5.3 inside priority!)
      const hover = hoverRef.current;
      const hoverExp =
        hover && hover.capId === null && legalKeySet.has(`${hover.row},${hover.col}`)
          ? explainSlot(state, hover.row, hover.col)
          : null;
      for (const cap of state.caps) {
        if (cap.location === 'free' && cap.zone === 'margin') {
          const rect = layout.slotToRect(cap.row, 0);
          // Only glow margin line when THIS margin cap would actually be captured (not overridden by exact inside cap!)
          const isRowHovered =
            hoverExp !== null &&
            hoverExp.wouldCaptureInsideCapId === null &&
            hoverExp.wouldCaptureMarginCapId === cap.id;
          ctx.save();
          ctx.beginPath();
          const rowLeft = layout.originX + cap.row * 0.5 * layout.brickW;
          const rowRight = rowLeft + rowWidth(state.baseSize, cap.row) * layout.brickW;
          const capX = layout.capToCenter(cap).cx;
          const yMid = rect.y + rect.h * 0.5;
          ctx.moveTo(Math.min(rowLeft, capX), yMid);
          ctx.lineTo(Math.max(rowRight, capX), yMid);
          ctx.setLineDash(isRowHovered ? [4, 4] : [6, 8]);
          ctx.lineWidth = isRowHovered ? 2.4 : 1.1;
          ctx.strokeStyle = isRowHovered
            ? theme.accent
            : theme.isDark
            ? 'rgba(255,255,255,0.16)'
            : 'rgba(15,23,42,0.16)';
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5. Blocked-adjacent indicators around wall caps
      const blockedSet = new Set<string>();
      for (const cap of state.caps) {
        if (cap.location === 'wall') {
          const w = rowWidth(state.baseSize, cap.row);
          for (const dc of [-1, 1]) {
            const nc = cap.col + dc;
            if (nc >= 0 && nc < w && state.bricks[slotIndex(state.baseSize, cap.row, nc)] === -1) {
              const key = `${cap.row},${nc}`;
              blockedSet.add(key);
              const r = layout.slotToRect(cap.row, nc);
              ctx.save();
              ctx.fillStyle = themeId === 'cyberpunk' ? 'rgba(255,0,102,0.16)' : 'rgba(220,38,38,0.14)';
              ctx.strokeStyle = theme.blockedColor;
              ctx.lineWidth = 1.25;
              roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 3);
              ctx.fill();
              ctx.stroke();
              // Subtle X mark
              const pad = Math.min(r.w, r.h) * 0.3;
              ctx.beginPath();
              ctx.moveTo(r.x + r.w / 2 - pad, r.y + r.h / 2 - pad * 0.7);
              ctx.lineTo(r.x + r.w / 2 + pad, r.y + r.h / 2 + pad * 0.7);
              ctx.moveTo(r.x + r.w / 2 + pad, r.y + r.h / 2 - pad * 0.7);
              ctx.lineTo(r.x + r.w / 2 - pad, r.y + r.h / 2 + pad * 0.7);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }

      // 6. Legal brick slot highlights
      if (interactive && showHintsOverlay) {
        for (const s of legalSlots) {
          const r = layout.slotToRect(s.row, s.col);
          const isHov = hover && hover.row === s.row && hover.col === s.col && hover.capId === null;
          ctx.save();
          ctx.fillStyle = isHov ? theme.accentSoft : theme.legalSlotFill;
          ctx.strokeStyle = isHov ? theme.accent : theme.legalSlotStroke;
          ctx.lineWidth = isHov ? 2 : 1;
          roundRect(ctx, r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 3);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // 7. Placed bricks with spring-drop animations
      for (let r = 0; r < state.baseSize; r++) {
        const w = rowWidth(state.baseSize, r);
        for (let c = 0; c < w; c++) {
          const owner = state.bricks[slotIndex(state.baseSize, r, c)];
          if (owner === -1) continue;
          const rect = layout.slotToRect(r, c);
          let yOff = 0;
          const anim = animsRef.current.get(`${r},${c}`);
          if (anim) {
            const p = Math.min(1, (now - anim.startTime) / anim.duration);
            const eased = easeOutBack(p);
            yOff = anim.fromYOffset * (1 - eased);
            if (p >= 1) animsRef.current.delete(`${r},${c}`);
          }
          drawBrick(ctx, themeId, theme, owner as 0 | 1, rect.x, rect.y + yOff, rect.w, rect.h, baseImagesRef.current);

          // Highlight last placed brick
          if (
            state.lastAction &&
            (state.lastAction.type === 'PLACE_BRICK' || state.lastAction.type === 'PLACE_BRICK_WITH_CAP') &&
            state.lastAction.row === r &&
            state.lastAction.col === c
          ) {
            ctx.save();
            ctx.strokeStyle = theme.isDark ? '#fef08a' : '#0f172a';
            ctx.lineWidth = 2;
            roundRect(ctx, rect.x + 1, rect.y + yOff + 1, rect.w - 2, rect.h - 2, 3);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 8. Hover ghost brick (+ optional reserved cap preview)
      if (interactive && hover && hover.capId === null && legalKeySet.has(`${hover.row},${hover.col}`)) {
        const r = layout.slotToRect(hover.row, hover.col);
        ctx.save();
        ctx.globalAlpha = 0.58;
        drawBrick(ctx, themeId, theme, state.currentPlayer, r.x, r.y, r.w, r.h, baseImagesRef.current);
        if (selectedReserveCapId !== null) {
          const exp = explainSlot(state, hover.row, hover.col);
          if (exp.wouldCaptureInsideCapId === null && exp.wouldCaptureMarginCapId === null) {
            drawCap(
              ctx,
              themeId,
              theme,
              {
                id: selectedReserveCapId,
                owner: state.currentPlayer,
                location: 'wall',
                zone: 'inside',
                row: hover.row,
                col: hover.col,
              },
              r.x + r.w / 2,
              r.y + r.h * 0.14,
              layout.brickW,
              t,
              false,
              baseImagesRef.current
            );
          }
        }
        ctx.restore();
      }

      // 9. AI Hint spotlight
      if (hintAction && (hintAction.type === 'PLACE_BRICK' || hintAction.type === 'PLACE_BRICK_WITH_CAP')) {
        const r = layout.slotToRect(hintAction.row, hintAction.col);
        const pulse = 0.55 + 0.45 * Math.sin(t * 5);
        ctx.save();
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        ctx.strokeStyle = theme.positive;
        ctx.lineWidth = 3;
        roundRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 5);
        ctx.stroke();
        ctx.restore();
      }

      // 10. Caps (free floating + resting on wall, with smooth capture slide animation!)
      for (const cap of state.caps) {
        if (cap.location === 'reserve') continue;
        const target = layout.capToCenter(cap);
        let cx = target.cx;
        let bottomY = target.bottomY;
        const slide = capSlideAnimsRef.current.get(cap.id);
        if (slide) {
          const p = Math.min(1, (now - slide.startTime) / slide.duration);
          const eased = 1 - Math.pow(1 - p, 3);
          cx = slide.fromX + (target.cx - slide.fromX) * eased;
          bottomY = slide.fromY + (target.bottomY - slide.fromY) * eased - Math.sin(p * Math.PI) * 26;
          if (p >= 1) capSlideAnimsRef.current.delete(cap.id);
        }
        const bob = cap.location === 'free' ? Math.sin(t * 2.2 + cap.id * 1.9) * 5.5 : 0;
        const isPickable =
          interactive && cap.location === 'wall' && cap.owner === state.currentPlayer;
        const isHoveredCap = hover?.capId === cap.id;
        const isHintPickup = hintAction?.type === 'PICKUP_CAP' && hintAction.capId === cap.id;
        drawCap(
          ctx,
          themeId,
          theme,
          cap,
          cx,
          bottomY + bob,
          layout.brickW,
          t,
          isHoveredCap || isHintPickup,
          baseImagesRef.current,
          isPickable
        );
      }

      // 11. Particles
      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        alive.push(p);
      }
      particlesRef.current = alive;

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    size,
    state,
    themeId,
    theme,
    layout,
    interactive,
    legalSlots,
    legalKeySet,
    selectedReserveCapId,
    showPyramidGuide,
    showHintsOverlay,
    hintAction,
  ]);

  // Pointer hit-testing
  const hitTest = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    // 1. First check active player's wall caps for pickup
    for (const cap of state.caps) {
      if (cap.location === 'wall' && cap.owner === state.currentPlayer) {
        const { cx, bottomY } = layout.capToCenter(cap);
        const capW = layout.brickW * 0.92;
        const capH = capW * 0.65;
        if (x >= cx - capW / 2 && x <= cx + capW / 2 && y >= bottomY - capH && y <= bottomY + 4) {
          return { row: cap.row, col: cap.col, capId: cap.id };
        }
      }
    }

    // 2. Check pyramid grid row/col
    const row = Math.floor((layout.groundY - y) / layout.brickH);
    if (row >= 0 && row < state.baseSize) {
      const rowLeft = layout.originX + row * 0.5 * layout.brickW;
      const col = Math.floor((x - rowLeft) / layout.brickW);
      if (col >= 0 && col < rowWidth(state.baseSize, row)) {
        return { row, col, capId: null };
      }
    }
    return null;
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = hitTest(e.clientX, e.clientY);
    hoverRef.current = hit;
    if (!onHoverSlotChange) return;
    if (!hit) {
      onHoverSlotChange(null);
      return;
    }
    if (hit.capId !== null) {
      onHoverSlotChange(`Click to lift Cap #${hit.capId + 1} into reserve`);
      return;
    }
    const exp = explainSlot(state, hit.row, hit.col);
    if (exp.legal) {
      if (exp.wouldCaptureInsideCapId !== null && exp.wouldCaptureMarginCapId !== null) {
        onHoverSlotChange(`Row ${hit.row + 1}, Col ${hit.col + 1} — Captures INSIDE cap (priority over margin cap)`);
      } else if (exp.wouldCaptureInsideCapId !== null) {
        onHoverSlotChange(`Row ${hit.row + 1}, Col ${hit.col + 1} — Captures INSIDE cap!`);
      } else if (exp.wouldCaptureMarginCapId !== null) {
        onHoverSlotChange(`Row ${hit.row + 1}, Col ${hit.col + 1} — Captures MARGIN cap by row!`);
      } else if (selectedReserveCapId !== null) {
        onHoverSlotChange(`Row ${hit.row + 1}, Col ${hit.col + 1} — Place brick + deploy reserved cap`);
      } else {
        onHoverSlotChange(`Row ${hit.row + 1}, Col ${hit.col + 1} — Legal placement`);
      }
    } else if (exp.reason === 'BLOCKED_BY_CAP') {
      onHoverSlotChange(`Row ${hit.row + 1}, Col ${hit.col + 1} — Blocked by adjacent wall cap`);
    } else {
      onHoverSlotChange(null);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    const hit = hitTest(e.clientX, e.clientY);
    if (!hit) return;

    if (hit.capId !== null) {
      const cap = state.caps[hit.capId];
      if (cap && cap.location === 'wall' && cap.owner === state.currentPlayer) {
        onSelectAction({ type: 'PICKUP_CAP', capId: cap.id, row: cap.row, col: cap.col });
      }
      return;
    }

    const exp = explainSlot(state, hit.row, hit.col);
    if (!exp.legal) return;

    if (
      selectedReserveCapId !== null &&
      exp.wouldCaptureInsideCapId === null &&
      exp.wouldCaptureMarginCapId === null
    ) {
      onSelectAction({
        type: 'PLACE_BRICK_WITH_CAP',
        row: hit.row,
        col: hit.col,
        capId: selectedReserveCapId,
      });
    } else {
      onSelectAction({ type: 'PLACE_BRICK', row: hit.row, col: hit.col });
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none overflow-hidden rounded-2xl"
      style={{ background: themeId === 'base' ? '#6db6f7' : theme.groundColor }}
    >
      <canvas
        ref={canvasRef}
        onPointerMove={handleMove}
        onPointerLeave={() => {
          hoverRef.current = null;
          onHoverSlotChange?.(null);
        }}
        onClick={handleClick}
        className={`block h-full w-full ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Canvas Drawing Helpers (4 handcrafted themes)
// ---------------------------------------------------------------------------

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawThemeBackdrop(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  w: number,
  h: number,
  groundY: number,
  t: number,
  ambient: AmbientPoint[],
  baseImgs: Record<string, HTMLImageElement>
) {
  if (themeId === 'base') {
    const horizon = baseImgs.horizonbackground;
    if (horizon && horizon.complete && horizon.naturalWidth > 0) {
      // Full-bleed cover fit across the ENTIRE canvas (0..h), anchored to bottom
      // so the original sky + clouds + horizon + meadow render seamlessly with ZERO holes or seams!
      const scale = Math.max(w / horizon.naturalWidth, h / horizon.naturalHeight);
      const dw = horizon.naturalWidth * scale;
      const dh = horizon.naturalHeight * scale;
      ctx.drawImage(horizon, (w - dw) / 2, h - dh, dw, dh);
      // Gentle top tint for crisp sky contrast behind HUD pills
      const topFade = ctx.createLinearGradient(0, 0, 0, 80);
      topFade.addColorStop(0, 'rgba(29, 120, 224, 0.16)');
      topFade.addColorStop(1, 'rgba(29, 120, 224, 0)');
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, w, 80);
    } else {
      // Fallback matching the exact Classic Base sky-to-meadow palette while loading
      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, '#3a95f7');
      skyGrad.addColorStop(1, '#bce3ff');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, groundY);
      const meadowGrad = ctx.createLinearGradient(0, groundY, 0, h);
      meadowGrad.addColorStop(0, '#b5e358');
      meadowGrad.addColorStop(1, '#84b83b');
      ctx.fillStyle = meadowGrad;
      ctx.fillRect(0, groundY, w, h - groundY);
    }
    return;
  }

  if (themeId === 'wizarding') {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, '#0f0c29');
    grad.addColorStop(0.55, '#1e1b4b');
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Moon + halo
    const mx = w * 0.82;
    const my = h * 0.2;
    const mHalo = ctx.createRadialGradient(mx, my, 12, mx, my, 110);
    mHalo.addColorStop(0, 'rgba(254, 243, 199, 0.45)');
    mHalo.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = mHalo;
    ctx.beginPath();
    ctx.arc(mx, my, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17153b';
    ctx.beginPath();
    ctx.arc(mx + 10, my - 5, 22, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling stars
    for (let i = 0; i < 42; i++) {
      const p = ambient[i];
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * (1 + p.speed) + p.phase));
      ctx.fillStyle = `rgba(254, 249, 195, ${twinkle * 0.85})`;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * groundY * 0.78, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant castle silhouette
    ctx.fillStyle = '#12122e';
    const base = groundY;
    ctx.beginPath();
    ctx.moveTo(0, base);
    ctx.lineTo(w * 0.08, base - 45);
    ctx.lineTo(w * 0.14, base - 105);
    ctx.lineTo(w * 0.17, base - 145);
    ctx.lineTo(w * 0.2, base - 105);
    ctx.lineTo(w * 0.26, base - 65);
    ctx.lineTo(w * 0.72, base - 50);
    ctx.lineTo(w * 0.79, base - 115);
    ctx.lineTo(w * 0.82, base - 160);
    ctx.lineTo(w * 0.85, base - 115);
    ctx.lineTo(w * 0.91, base - 75);
    ctx.lineTo(w, base - 40);
    ctx.lineTo(w, base);
    ctx.closePath();
    ctx.fill();

    // Lit castle windows
    ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
    const wins = [
      [0.165, -90], [0.165, -66], [0.18, -80],
      [0.815, -100], [0.815, -75], [0.835, -85], [0.88, -50],
    ];
    for (const [wx, wy] of wins) {
      ctx.fillRect(w * wx, base + wy, 4, 8);
    }

    // Floating enchanted candles
    for (let i = 42; i < 60; i++) {
      const p = ambient[i];
      const cx = p.x * w + Math.sin(t * 0.7 + p.phase) * 14;
      const cy = ((p.y * groundY - t * (8 + p.speed * 10)) % (groundY * 0.85) + groundY * 0.85) % (groundY * 0.85);
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 14);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(cx - 1.5, cy + 2, 3, 7);
    }
    return;
  }

  if (themeId === 'cyberpunk') {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, '#070312');
    grad.addColorStop(0.55, '#190830');
    grad.addColorStop(1, '#300b47');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Neon synthwave sun
    const sx = w * 0.5;
    const sy = groundY * 0.52;
    const sunR = Math.min(w, h) * 0.16;
    const sGrad = ctx.createLinearGradient(sx, sy - sunR, sx, sy + sunR);
    sGrad.addColorStop(0, 'rgba(255, 200, 55, 0.45)');
    sGrad.addColorStop(0.6, 'rgba(232, 56, 184, 0.35)');
    sGrad.addColorStop(1, 'rgba(0, 245, 255, 0.15)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Megacity skyline
    const towers = [
      [0.02, 0.06, 115], [0.09, 0.05, 160], [0.15, 0.07, 90], [0.23, 0.04, 140],
      [0.72, 0.06, 130], [0.79, 0.05, 185], [0.85, 0.07, 105], [0.93, 0.06, 145],
    ];
    for (let i = 0; i < towers.length; i++) {
      const [bx, bw, bh] = towers[i];
      ctx.fillStyle = '#0c061d';
      ctx.fillRect(w * bx, groundY - bh, w * bw, bh);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(0,245,255,0.28)' : 'rgba(232,56,184,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(w * bx, groundY - bh, w * bw, bh);
    }

    // Diagonal neon rain
    ctx.lineWidth = 1;
    for (let i = 0; i < ambient.length; i++) {
      const p = ambient[i];
      const rx = ((p.x * w - t * 90 * p.speed) % w + w) % w;
      const ry = ((p.y * groundY + t * 280 * p.speed) % groundY + groundY) % groundY;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(0, 245, 255, 0.22)' : 'rgba(232, 56, 184, 0.16)';
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 14);
      ctx.stroke();
    }
    return;
  }

  // Viking Fjord — Northern lights & snow mountains
  const grad = ctx.createLinearGradient(0, 0, 0, groundY);
  grad.addColorStop(0, '#04121f');
  grad.addColorStop(0.55, '#0b2538');
  grad.addColorStop(1, '#163c52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Rippling Aurora Borealis ribbons
  for (let band = 0; band < 2; band++) {
    ctx.save();
    const yBase = groundY * (0.24 + band * 0.14);
    const aurGrad = ctx.createLinearGradient(0, yBase - 60, 0, yBase + 70);
    aurGrad.addColorStop(0, 'rgba(45, 212, 191, 0)');
    aurGrad.addColorStop(0.45, band === 0 ? 'rgba(45, 212, 191, 0.26)' : 'rgba(56, 189, 248, 0.20)');
    aurGrad.addColorStop(0.8, 'rgba(167, 139, 250, 0.14)');
    aurGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = aurGrad;
    ctx.beginPath();
    ctx.moveTo(0, yBase + 60);
    for (let x = 0; x <= w; x += 24) {
      const wave =
        Math.sin(x * 0.008 + t * (0.55 + band * 0.2) + band) * 26 +
        Math.cos(x * 0.014 - t * 0.35) * 14;
      ctx.lineTo(x, yBase + wave);
    }
    ctx.lineTo(w, yBase + 90);
    ctx.lineTo(0, yBase + 90);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Jagged snow-capped mountains
  ctx.fillStyle = '#0c1f2e';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(w * 0.12, groundY - 125);
  ctx.lineTo(w * 0.24, groundY - 58);
  ctx.lineTo(w * 0.38, groundY - 105);
  ctx.lineTo(w * 0.56, groundY - 40);
  ctx.lineTo(w * 0.72, groundY - 118);
  ctx.lineTo(w * 0.86, groundY - 150);
  ctx.lineTo(w, groundY - 72);
  ctx.lineTo(w, groundY);
  ctx.closePath();
  ctx.fill();

  // Falling snowflakes
  for (let i = 0; i < 45; i++) {
    const p = ambient[i];
    const sx = ((p.x * w + Math.sin(t + p.phase) * 18) % w + w) % w;
    const sy = ((p.y * groundY + t * (22 + p.speed * 28)) % groundY + groundY) % groundY;
    ctx.fillStyle = `rgba(226, 241, 248, ${0.35 + p.speed * 0.45})`;
    ctx.beginPath();
    ctx.arc(sx, sy, p.size * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  w: number,
  h: number,
  originX: number,
  pyramidW: number,
  groundY: number,
  baseImgs: Record<string, HTMLImageElement>,
  theme: (typeof THEMES)[ThemeId]
) {
  if (themeId === 'base') {
    // Overlay the original foreground grass tufts flush at the bottom of the canvas
    // right on top of the full-bleed horizonbackground meadow (NO solid box behind it!).
    const bg = baseImgs.groundbackground;
    if (bg && bg.complete && bg.naturalWidth > 0) {
      const scale = w / bg.naturalWidth;
      const dh = bg.naturalHeight * scale;
      ctx.drawImage(bg, 0, h - dh, w, dh);
    }
    // Crisp subtle ground line directly under Row 0
    ctx.save();
    ctx.fillStyle = 'rgba(77, 124, 15, 0.55)';
    roundRect(ctx, originX - 6, groundY, pyramidW + 12, 4, 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Dark themed ground surface
  ctx.fillStyle = theme.groundColor;
  ctx.fillRect(0, groundY, w, h - groundY);

  if (themeId === 'cyberpunk') {
    // Perspective neon grid
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.24)';
    ctx.lineWidth = 1;
    const gH = h - groundY;
    for (let i = 1; i <= 4; i++) {
      const y = groundY + (gH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 48, groundY);
      ctx.lineTo(w / 2 + i * 115, h);
      ctx.stroke();
    }
  }

  // Pyramid base beam
  ctx.save();
  ctx.fillStyle = theme.groundAccent;
  ctx.shadowColor = theme.groundAccent;
  ctx.shadowBlur = themeId === 'cyberpunk' ? 14 : 6;
  ctx.fillRect(originX - 8, groundY, pyramidW + 16, 4);
  ctx.restore();
}

function drawBrick(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  theme: (typeof THEMES)[ThemeId],
  owner: 0 | 1,
  x: number,
  y: number,
  w: number,
  h: number,
  baseImgs: Record<string, HTMLImageElement>
) {
  if (themeId === 'base') {
    const img = owner === 0 ? baseImgs.brick_orange : baseImgs.brick_rose;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, x, y, w, h);
      return;
    }
  }

  const cMain = owner === 0 ? theme.p0Color : theme.p1Color;
  const cDark = owner === 0 ? theme.p0ColorDark : theme.p1ColorDark;
  const pad = 0.8;

  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, cMain);
  grad.addColorStop(1, cDark);
  ctx.fillStyle = grad;
  roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, themeId === 'cyberpunk' ? 2 : 4);
  ctx.fill();

  // Top highlight bevel
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x + 3, y + 2, w - 6, Math.max(2, h * 0.16));

  // Theme-specific micro texture
  if (themeId === 'cyberpunk') {
    ctx.strokeStyle = owner === 0 ? '#ffd29d' : '#7df9ff';
    ctx.lineWidth = 1;
    roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 2);
    ctx.stroke();
  } else if (themeId === 'wizarding') {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 4);
    ctx.stroke();
  } else if (themeId === 'viking') {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCap(
  ctx: CanvasRenderingContext2D,
  themeId: ThemeId,
  theme: (typeof THEMES)[ThemeId],
  cap: CapState,
  cx: number,
  bottomY: number,
  brickW: number,
  t: number,
  highlighted: boolean,
  baseImgs: Record<string, HTMLImageElement>,
  pickable = false
) {
  const capW = brickW * 0.96;
  const capH = capW * 0.66;
  const ownerColor =
    cap.owner === -1 ? (theme.isDark ? '#cbd5e1' : '#f1f5f9') : cap.owner === 0 ? theme.p0Color : theme.p1Color;

  ctx.save();
  ctx.translate(cx, bottomY);

  // Subtle aura for free caps or pickable/highlighted caps
  if (cap.location === 'free' || highlighted || pickable) {
    const auraR = capW * (highlighted ? 0.68 : 0.56);
    const aura = ctx.createRadialGradient(0, -capH * 0.4, 4, 0, -capH * 0.4, auraR);
    const col = highlighted
      ? theme.positive
      : cap.location === 'free'
      ? theme.isDark
        ? 'rgba(250, 204, 21, 0.26)'
        : 'rgba(255, 255, 255, 0.52)'
      : cap.owner === 0
      ? theme.p0Glow
      : theme.p1Glow;
    aura.addColorStop(0, col);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    if (highlighted) ctx.globalAlpha = 0.52;
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -capH * 0.4, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (themeId === 'base') {
    const img = cap.id === 2 ? baseImgs.paper_cap_2 : baseImgs.paper_cap_1;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -capW / 2, -capH, capW, capH);
      // Tint badge stripe indicating owner on Classic paper hats
      if (cap.owner !== -1) {
        ctx.fillStyle = ownerColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, -capH * 0.24, Math.max(4, brickW * 0.085), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (themeId === 'wizarding') {
    // Pointed Enchanted Wizard Hat
    ctx.fillStyle = cap.owner === -1 ? '#334155' : cap.owner === 0 ? '#7f1d1d' : '#064e3b';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = highlighted ? 2.2 : 1.3;
    // Brim
    ctx.beginPath();
    ctx.ellipse(0, -capH * 0.14, capW * 0.56, capH * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cone
    ctx.beginPath();
    ctx.moveTo(-capW * 0.34, -capH * 0.16);
    ctx.quadraticCurveTo(-capW * 0.12, -capH * 0.72, capW * 0.14, -capH * 0.98);
    ctx.quadraticCurveTo(capW * 0.1, -capH * 0.55, capW * 0.34, -capH * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold ribbon band
    ctx.fillStyle = cap.owner === -1 ? '#94a3b8' : ownerColor;
    ctx.fillRect(-capW * 0.28, -capH * 0.28, capW * 0.56, capH * 0.11);
  } else if (themeId === 'cyberpunk') {
    // Holographic Origami Drone Cap
    ctx.strokeStyle = cap.owner === -1 ? '#00f5ff' : ownerColor;
    ctx.fillStyle =
      cap.owner === -1
        ? 'rgba(0, 245, 255, 0.22)'
        : cap.owner === 0
        ? 'rgba(255, 94, 58, 0.38)'
        : 'rgba(232, 56, 184, 0.38)';
    ctx.lineWidth = highlighted ? 2.5 : 1.7;
    ctx.beginPath();
    ctx.moveTo(-capW * 0.48, -capH * 0.1);
    ctx.lineTo(0, -capH * 0.88);
    ctx.lineTo(capW * 0.48, -capH * 0.1);
    ctx.lineTo(0, -capH * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing core eye
    ctx.fillStyle = cap.owner === -1 ? '#ffffff' : ownerColor;
    ctx.beginPath();
    ctx.arc(0, -capH * 0.42, Math.max(3, capW * 0.08), 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Viking Winged Iron Helmet
    ctx.fillStyle = cap.owner === -1 ? '#94a3b8' : ownerColor;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = highlighted ? 2.2 : 1.4;
    // Dome
    ctx.beginPath();
    ctx.arc(0, -capH * 0.12, capW * 0.34, Math.PI, 0);
    ctx.lineTo(capW * 0.38, -capH * 0.06);
    ctx.lineTo(-capW * 0.38, -capH * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Curved ivory horns/wings
    ctx.fillStyle = '#f1f5f9';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * capW * 0.31, -capH * 0.36);
      ctx.quadraticCurveTo(dir * capW * 0.58, -capH * 0.55, dir * capW * 0.44, -capH * 0.92);
      ctx.quadraticCurveTo(dir * capW * 0.4, -capH * 0.52, dir * capW * 0.25, -capH * 0.2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Upward subtle indicator when player can click to pick up own wall cap
  if (highlighted && pickable) {
    const lift = Math.sin(t * 6) * 2.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -capH - 12 + lift);
    ctx.lineTo(-6, -capH - 4 + lift);
    ctx.lineTo(6, -capH - 4 + lift);
    ctx.closePath();
    ctx.fill();
  }

  // Small "M" badge on margin free caps to distinguish them clearly!
  if (cap.location === 'free' && cap.zone === 'margin') {
    const compact = brickW < 28;
    const bw = compact ? 14 : 36;
    const bh = compact ? 11 : 13;
    ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
    roundRect(ctx, -bw / 2, -capH - bh - 3, bw, bh, 4);
    ctx.fill();
    if (!theme.isDark) {
      ctx.strokeStyle = 'rgba(15,23,42,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = theme.isDark ? '#fef08a' : '#0369a1';
    ctx.font = compact ? '700 7px Inter, sans-serif' : '700 8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(compact ? 'M' : 'MARGIN', 0, -capH - bh / 2 - 3);
  }

  ctx.restore();
}
