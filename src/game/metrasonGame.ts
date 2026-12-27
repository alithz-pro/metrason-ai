/**
 * Metrason (متراسن) Rules Engine — implements the abstract `Game<S, A>` interface.
 *
 * Strictly adheres to the official PDF specification (docs/RULES.md):
 *  - Base width N (default 15) masonry half-bond pyramid.
 *  - 3 floating free caps (inside potential pyramid vs. margin).
 *  - Exact match capture inside pyramid; row match capture in margin;
 *    inside match takes priority on simultaneous trigger.
 *  - Max 1 cap per brick.
 *  - Resting cap forbids placing new bricks in left/right adjacent slots.
 *  - Immediate win on owning all 3 caps.
 *  - End-game height tiebreaker with optional cap-pickup rescue or PASS.
 */

import { type Game, type PlayerId, oppositePlayer } from '../ai/core/game';
import type {
  CapState,
  GameOutcome,
  MetrasonAction,
  MetrasonConfig,
  MetrasonState,
  MoveExplanation,
} from './types';

/** Total number of pyramid slots for base width N: N(N+1)/2. */
export function totalPyramidSlots(baseSize: number): number {
  return (baseSize * (baseSize + 1)) / 2;
}

/** Number of slots in a given row (0 = bottom). */
export function rowWidth(baseSize: number, row: number): number {
  return baseSize - row;
}

/** Flat index into `state.bricks` for valid pyramid coordinate (row, col). */
export function slotIndex(baseSize: number, row: number, col: number): number {
  return row * baseSize - (row * (row - 1)) / 2 + col;
}

/** True iff (row, col) lies within the potential geometric pyramid. */
export function isInsidePyramid(baseSize: number, row: number, col: number): boolean {
  return row >= 0 && row < baseSize && col >= 0 && col < baseSize - row;
}

/** Deterministic seeded PRNG (Mulberry32) for reproducible benchmarks & games. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates 3 unique floating free caps across the sky (both inside the
 * potential pyramid and in the left/right margins), avoiding unrealistic
 * overlapping placements.
 */
export function generateRandomCaps(baseSize: number, seed?: number): CapState[] {
  const rng = seed !== undefined ? createRng(seed) : Math.random;
  const caps: CapState[] = [];
  const usedCoords = new Set<string>();
  const usedMarginRows = new Set<number>();

  // Guarantee an engaging spread across low/mid/upper sky & ~1 margin cap on average
  const maxRow = Math.max(1, baseSize - 2);
  const marginDepth = Math.max(2, Math.floor(baseSize * 0.25));

  let attempts = 0;
  while (caps.length < 3 && attempts < 200) {
    attempts += 1;
    // Slight preference for placing caps in reachable lower-to-upper bands
    const row = Math.min(maxRow, Math.floor(rng() * (maxRow + 1)));
    const isMargin = rng() < 0.35;

    let col: number;
    if (isMargin) {
      if (usedMarginRows.has(row)) continue;
      const side = rng() < 0.5 ? -1 : 1;
      const offset = 1 + Math.floor(rng() * marginDepth);
      col = side < 0 ? -offset : rowWidth(baseSize, row) - 1 + offset;
    } else {
      const w = rowWidth(baseSize, row);
      if (w <= 0) continue;
      col = Math.floor(rng() * w);
    }

    const key = `${row},${col}`;
    if (usedCoords.has(key)) continue;

    // Avoid two inside caps being horizontally adjacent on the exact same row (more tactical!)
    if (
      !isMargin &&
      caps.some((c) => c.zone === 'inside' && c.row === row && Math.abs(c.col - col) <= 1)
    ) {
      continue;
    }

    usedCoords.add(key);
    if (isMargin) usedMarginRows.add(row);

    caps.push({
      id: caps.length as 0 | 1 | 2,
      owner: -1,
      location: 'free',
      zone: isMargin ? 'margin' : 'inside',
      row,
      col,
    });
  }

  // Fallback if tight board size couldn't satisfy spacing constraints
  while (caps.length < 3) {
    const row = caps.length % baseSize;
    const col = Math.min(rowWidth(baseSize, row) - 1, caps.length);
    caps.push({
      id: caps.length as 0 | 1 | 2,
      owner: -1,
      location: 'free',
      zone: 'inside',
      row,
      col: Math.max(0, col),
    });
  }

  return caps;
}

export function getBrick(state: MetrasonState, row: number, col: number): number {
  if (!isInsidePyramid(state.baseSize, row, col)) return -1;
  return state.bricks[slotIndex(state.baseSize, row, col)];
}

/** True iff a wall cap currently sits directly on brick (row, col). */
export function hasWallCapAt(state: MetrasonState, row: number, col: number): boolean {
  for (let i = 0; i < state.caps.length; i++) {
    const cap = state.caps[i];
    if (cap.location === 'wall' && cap.row === row && cap.col === col) {
      return true;
    }
  }
  return false;
}

/** True iff placing a brick at (row, col) is blocked by a cap on an adjacent slot. */
export function isBlockedByWallCap(state: MetrasonState, row: number, col: number): boolean {
  for (let i = 0; i < state.caps.length; i++) {
    const cap = state.caps[i];
    if (cap.location === 'wall' && cap.row === row && Math.abs(cap.col - col) === 1) {
      return true;
    }
  }
  return false;
}

/** Checks if a brick can legally be placed at (row, col) and returns why or what cap it captures. */
export function explainSlot(state: MetrasonState, row: number, col: number): MoveExplanation {
  if (!isInsidePyramid(state.baseSize, row, col)) {
    return {
      row,
      col,
      legal: false,
      reason: 'NO_SUPPORT',
      wouldCaptureInsideCapId: null,
      wouldCaptureMarginCapId: null,
    };
  }
  if (getBrick(state, row, col) !== -1) {
    return {
      row,
      col,
      legal: false,
      reason: 'OCCUPIED',
      wouldCaptureInsideCapId: null,
      wouldCaptureMarginCapId: null,
    };
  }
  if (row > 0) {
    const leftSupport = getBrick(state, row - 1, col);
    const rightSupport = getBrick(state, row - 1, col + 1);
    if (leftSupport === -1 || rightSupport === -1) {
      return {
        row,
        col,
        legal: false,
        reason: 'NO_SUPPORT',
        wouldCaptureInsideCapId: null,
        wouldCaptureMarginCapId: null,
      };
    }
    if (hasWallCapAt(state, row - 1, col) || hasWallCapAt(state, row - 1, col + 1)) {
      return {
        row,
        col,
        legal: false,
        reason: 'BLOCKED_BY_CAP',
        wouldCaptureInsideCapId: null,
        wouldCaptureMarginCapId: null,
      };
    }
  }
  if (isBlockedByWallCap(state, row, col)) {
    return {
      row,
      col,
      legal: false,
      reason: 'BLOCKED_BY_CAP',
      wouldCaptureInsideCapId: null,
      wouldCaptureMarginCapId: null,
    };
  }

  const insideCap = findFreeInsideCap(state, row, col);
  const marginCap = findFreeMarginCap(state, row, col);

  return {
    row,
    col,
    legal: true,
    wouldCaptureInsideCapId: insideCap ? insideCap.id : null,
    wouldCaptureMarginCapId: marginCap ? marginCap.id : null,
  };
}

function findFreeInsideCap(state: MetrasonState, row: number, col: number): CapState | null {
  for (let i = 0; i < state.caps.length; i++) {
    const c = state.caps[i];
    if (c.location === 'free' && c.zone === 'inside' && c.row === row && c.col === col) {
      return c;
    }
  }
  return null;
}

function findFreeMarginCap(state: MetrasonState, row: number, col: number): CapState | null {
  let best: CapState | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < state.caps.length; i++) {
    const c = state.caps[i];
    if (c.location === 'free' && c.zone === 'margin' && c.row === row) {
      const dist = Math.abs(c.col - col);
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
  }
  return best;
}

/** Returns all legal brick-placement coordinates for the current board state. */
export function getLegalBrickSlots(state: MetrasonState): Array<{ row: number; col: number }> {
  const slots: Array<{ row: number; col: number }> = [];
  const N = state.baseSize;
  for (let r = 0; r < N; r++) {
    const w = N - r;
    for (let c = 0; c < w; c++) {
      if (state.bricks[slotIndex(N, r, c)] !== -1) continue;
      if (r > 0) {
        if (state.bricks[slotIndex(N, r - 1, c)] === -1) continue;
        if (state.bricks[slotIndex(N, r - 1, c + 1)] === -1) continue;
        if (hasWallCapAt(state, r - 1, c) || hasWallCapAt(state, r - 1, c + 1)) continue;
      }
      if (isBlockedByWallCap(state, r, c)) continue;
      slots.push({ row: r, col: c });
    }
  }
  return slots;
}

/** Counts owned caps (on-wall + in-reserve) per player. */
export function countOwnedCaps(state: MetrasonState): [number, number] {
  let p0 = 0;
  let p1 = 0;
  for (let i = 0; i < state.caps.length; i++) {
    if (state.caps[i].owner === 0) p0 += 1;
    else if (state.caps[i].owner === 1) p1 += 1;
  }
  return [p0, p1];
}

/** Computes max occupied height (1-indexed) and provisional highest-row winner. */
export function computeHeights(state: MetrasonState): {
  highestRow: number;
  orangeHeight: number;
  roseHeight: number;
  highestRowWinner: PlayerId | 'draw';
} {
  const N = state.baseSize;
  let orangeHeight = 0;
  let roseHeight = 0;
  let highestRow = 0;
  let highestRowWinner: PlayerId | 'draw' = 'draw';

  for (let r = N - 1; r >= 0; r--) {
    let hasOrange = false;
    let hasRose = false;
    const w = N - r;
    for (let c = 0; c < w; c++) {
      const b = state.bricks[slotIndex(N, r, c)];
      if (b === 0) hasOrange = true;
      else if (b === 1) hasRose = true;
    }
    if (hasOrange && orangeHeight === 0) orangeHeight = r + 1;
    if (hasRose && roseHeight === 0) roseHeight = r + 1;
    if (highestRow === 0 && (hasOrange || hasRose)) {
      highestRow = r + 1;
      if (hasOrange && !hasRose) highestRowWinner = 0;
      else if (hasRose && !hasOrange) highestRowWinner = 1;
      else highestRowWinner = 'draw';
    }
  }

  return { highestRow, orangeHeight, roseHeight, highestRowWinner };
}

/** Returns detailed outcome (valid for both terminal & provisional inspection). */
export function getGameOutcome(state: MetrasonState): GameOutcome {
  const [orangeCaps, roseCaps] = countOwnedCaps(state);
  const { highestRow, orangeHeight, roseHeight, highestRowWinner } = computeHeights(state);

  if (state.dualCapWinner !== null) {
    return {
      winner: state.dualCapWinner,
      reason: 'DUAL_CAP_VARIANT',
      highestRow,
      orangeHeight,
      roseHeight,
      orangeCaps,
      roseCaps,
    };
  }
  if (orangeCaps === 3) {
    return {
      winner: 0,
      reason: 'THREE_CAPS',
      highestRow,
      orangeHeight,
      roseHeight,
      orangeCaps,
      roseCaps,
    };
  }
  if (roseCaps === 3) {
    return {
      winner: 1,
      reason: 'THREE_CAPS',
      highestRow,
      orangeHeight,
      roseHeight,
      orangeCaps,
      roseCaps,
    };
  }
  if (state.consecutiveCapMoves >= state.maxConsecutiveCapMoves) {
    return {
      winner: highestRowWinner,
      reason: 'MOVE_LIMIT',
      highestRow,
      orangeHeight,
      roseHeight,
      orangeCaps,
      roseCaps,
    };
  }

  return {
    winner: highestRowWinner,
    reason: highestRowWinner === 'draw' ? 'DRAW_HEIGHT' : 'HEIGHT',
    highestRow,
    orangeHeight,
    roseHeight,
    orangeCaps,
    roseCaps,
  };
}

/** Format a MetrasonAction for UI logs, hints, and principal variations. */
export function formatMetrasonAction(action: MetrasonAction): string {
  switch (action.type) {
    case 'PLACE_BRICK':
      return `B(${action.row + 1},${action.col + 1})`;
    case 'PLACE_BRICK_WITH_CAP':
      return `B+C${action.capId}(${action.row + 1},${action.col + 1})`;
    case 'PICKUP_CAP':
      return `↑C${action.capId}(${action.row + 1},${action.col + 1})`;
    case 'PASS':
      return 'PASS';
  }
}

export class MetrasonGame implements Game<MetrasonState, MetrasonAction> {
  readonly name = 'Metrason';
  readonly config: Required<Omit<MetrasonConfig, 'seed' | 'initialCaps'>> & {
    seed?: number;
    initialCaps?: CapState[];
  };

  constructor(config: Partial<MetrasonConfig> = {}) {
    this.config = {
      baseSize: config.baseSize ?? 15,
      firstPlayer: config.firstPlayer ?? 0,
      seed: config.seed,
      initialCaps: config.initialCaps,
      dualCapWin: config.dualCapWin ?? false,
      maxConsecutiveCapMoves: config.maxConsecutiveCapMoves ?? 14,
    };
  }

  getInitialState(overrideCaps?: CapState[], overrideFirstPlayer?: PlayerId): MetrasonState {
    const N = this.config.baseSize;
    const capsSource =
      overrideCaps ?? this.config.initialCaps ?? generateRandomCaps(N, this.config.seed);
    return {
      baseSize: N,
      bricks: new Array(totalPyramidSlots(N)).fill(-1),
      caps: capsSource.map((c) => ({ ...c })),
      currentPlayer: overrideFirstPlayer ?? this.config.firstPlayer,
      turnCount: 0,
      consecutiveCapMoves: 0,
      passed: false,
      dualCapWinner: null,
      lastAction: null,
      lastCapturedCapId: null,
      dualCapWin: this.config.dualCapWin,
      maxConsecutiveCapMoves: this.config.maxConsecutiveCapMoves,
    };
  }

  getCurrentPlayer(state: MetrasonState): PlayerId {
    return state.currentPlayer;
  }

  isTerminal(state: MetrasonState): boolean {
    if (state.passed) return true;
    if (state.dualCapWinner !== null) return true;

    const [c0, c1] = countOwnedCaps(state);
    if (c0 === 3 || c1 === 3) return true;

    if (state.consecutiveCapMoves >= state.maxConsecutiveCapMoves) return true;

    // If any brick can legally be placed, game continues
    if (getLegalBrickSlots(state).length > 0) return false;

    // No legal brick placement: check provisional height winner (PDF §8.2)
    const { highestRowWinner } = computeHeights(state);
    if (highestRowWinner === state.currentPlayer) {
      return true;
    }

    // Otherwise, active player may only continue if they own a cap on the wall
    const hasOwnWallCap = state.caps.some(
      (c) => c.location === 'wall' && c.owner === state.currentPlayer
    );
    return !hasOwnWallCap;
  }

  getLegalActions(state: MetrasonState): MetrasonAction[] {
    if (this.isTerminal(state)) return [];

    const player = state.currentPlayer;
    const brickSlots = getLegalBrickSlots(state);
    const ownWallCaps = state.caps.filter((c) => c.location === 'wall' && c.owner === player);
    const firstReservedCap = state.caps.find((c) => c.location === 'reserve' && c.owner === player);

    const actions: MetrasonAction[] = [];

    if (brickSlots.length === 0) {
      // End-game rescue scenario (PDF §8.2): lift own cap OR pass
      for (const cap of ownWallCaps) {
        actions.push({ type: 'PICKUP_CAP', capId: cap.id, row: cap.row, col: cap.col });
      }
      actions.push({ type: 'PASS' });
      return actions;
    }

    // 1. Plain brick placements
    for (let i = 0; i < brickSlots.length; i++) {
      const { row, col } = brickSlots[i];
      actions.push({ type: 'PLACE_BRICK', row, col });
    }

    // 2. Brick placement + deploying one reserved cap (only if slot does not capture a free cap)
    if (firstReservedCap) {
      for (let i = 0; i < brickSlots.length; i++) {
        const { row, col } = brickSlots[i];
        const capturesInside = findFreeInsideCap(state, row, col);
        const capturesMargin = findFreeMarginCap(state, row, col);
        if (!capturesInside && !capturesMargin) {
          actions.push({
            type: 'PLACE_BRICK_WITH_CAP',
            row,
            col,
            capId: firstReservedCap.id,
          });
        }
      }
    }

    // 3. Pick up an own wall cap to reserve
    for (const cap of ownWallCaps) {
      actions.push({ type: 'PICKUP_CAP', capId: cap.id, row: cap.row, col: cap.col });
    }

    return actions;
  }

  applyAction(state: MetrasonState, action: MetrasonAction): MetrasonState {
    const nextBricks = state.bricks.slice();
    const nextCaps = state.caps.map((c) => ({ ...c }));
    const player = state.currentPlayer;
    let consecutiveCapMoves = state.consecutiveCapMoves;
    let passed = false;
    let dualCapWinner: PlayerId | null = state.dualCapWinner;
    let lastCapturedCapId: number | null = null;

    if (action.type === 'PASS') {
      passed = true;
    } else if (action.type === 'PICKUP_CAP') {
      const cap = nextCaps[action.capId];
      if (!cap || cap.owner !== player || cap.location !== 'wall') {
        throw new Error(`Illegal PICKUP_CAP action: ${JSON.stringify(action)}`);
      }
      cap.location = 'reserve';
      cap.row = -1;
      cap.col = -1;
      consecutiveCapMoves += 1;
    } else if (action.type === 'PLACE_BRICK' || action.type === 'PLACE_BRICK_WITH_CAP') {
      const exp = explainSlot(state, action.row, action.col);
      if (!exp.legal) {
        throw new Error(`Illegal brick placement (${action.row},${action.col}): ${exp.reason}`);
      }
      nextBricks[slotIndex(state.baseSize, action.row, action.col)] = player;
      consecutiveCapMoves = 0;

      if (action.type === 'PLACE_BRICK_WITH_CAP') {
        if (exp.wouldCaptureInsideCapId !== null || exp.wouldCaptureMarginCapId !== null) {
          throw new Error('Cannot deploy reserved cap on a slot that captures a free cap.');
        }
        const cap = nextCaps[action.capId];
        if (!cap || cap.owner !== player || cap.location !== 'reserve') {
          throw new Error(`Illegal PLACE_BRICK_WITH_CAP capId=${action.capId}`);
        }
        cap.location = 'wall';
        cap.zone = 'inside';
        cap.row = action.row;
        cap.col = action.col;
      } else {
        // Check free cap capture rules (PDF §5)
        const insideCap =
          exp.wouldCaptureInsideCapId !== null ? nextCaps[exp.wouldCaptureInsideCapId] : null;
        const marginCap =
          exp.wouldCaptureMarginCapId !== null ? nextCaps[exp.wouldCaptureMarginCapId] : null;

        if (insideCap) {
          insideCap.owner = player;
          insideCap.location = 'wall';
          insideCap.zone = 'inside';
          insideCap.row = action.row;
          insideCap.col = action.col;
          lastCapturedCapId = insideCap.id;
          // Optional research variant: simultaneous inside + margin cap wins!
          if (state.dualCapWin && marginCap) {
            marginCap.owner = player;
            marginCap.location = 'reserve';
            marginCap.row = -1;
            marginCap.col = -1;
            dualCapWinner = player;
          }
        } else if (marginCap) {
          marginCap.owner = player;
          marginCap.location = 'wall';
          marginCap.zone = 'inside';
          marginCap.row = action.row;
          marginCap.col = action.col;
          lastCapturedCapId = marginCap.id;
        }
      }
    }

    return {
      baseSize: state.baseSize,
      bricks: nextBricks,
      caps: nextCaps,
      currentPlayer: oppositePlayer(player),
      turnCount: state.turnCount + 1,
      consecutiveCapMoves,
      passed,
      dualCapWinner,
      lastAction: action,
      lastCapturedCapId,
      dualCapWin: state.dualCapWin,
      maxConsecutiveCapMoves: state.maxConsecutiveCapMoves,
    };
  }

  getUtility(state: MetrasonState, player: PlayerId): number {
    const outcome = getGameOutcome(state);
    if (outcome.winner === 'draw') return 0;
    return outcome.winner === player ? 1000 : -1000;
  }

  getStateKey(state: MetrasonState): string {
    let bStr = '';
    for (let i = 0; i < state.bricks.length; i++) {
      bStr += state.bricks[i] === -1 ? '.' : state.bricks[i];
    }
    const cStr = state.caps
      .map((c) => `${c.owner}${c.location[0]}${c.row},${c.col}`)
      .join('|');
    return `${state.currentPlayer}:${bStr}:${cStr}`;
  }

  formatAction(action: MetrasonAction): string {
    return formatMetrasonAction(action);
  }
}

/** Convenience helper to verify whether a specific move matches a legal move. */
export function actionsEqual(a: MetrasonAction, b: MetrasonAction): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'PASS') return true;
  if (a.type === 'PLACE_BRICK' && b.type === 'PLACE_BRICK') {
    return a.row === b.row && a.col === b.col;
  }
  if (a.type === 'PICKUP_CAP' && b.type === 'PICKUP_CAP') {
    return a.capId === b.capId && a.row === b.row && a.col === b.col;
  }
  if (a.type === 'PLACE_BRICK_WITH_CAP' && b.type === 'PLACE_BRICK_WITH_CAP') {
    return a.row === b.row && a.col === b.col && a.capId === b.capId;
  }
  return false;
}
