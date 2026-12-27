import type { PlayerId } from '../ai/core/game';

export type { PlayerId };

export type CapLocation = 'free' | 'wall' | 'reserve';
export type CapZone = 'inside' | 'margin';

export interface CapState {
  id: 0 | 1 | 2;
  owner: PlayerId | -1;
  location: CapLocation;
  zone: CapZone;
  /** Row index (0 = ground, baseSize - 1 = apex). */
  row: number;
  /** Column index. Inside pyramid: 0..baseSize-row-1; margin: <0 or >=baseSize-row. */
  col: number;
}

export type MetrasonAction =
  | { type: 'PLACE_BRICK'; row: number; col: number }
  | { type: 'PICKUP_CAP'; capId: 0 | 1 | 2; row: number; col: number }
  | { type: 'PLACE_BRICK_WITH_CAP'; row: number; col: number; capId: 0 | 1 | 2 }
  | { type: 'PASS' };

export type WinReason = 'THREE_CAPS' | 'HEIGHT' | 'DRAW_HEIGHT' | 'DUAL_CAP_VARIANT' | 'MOVE_LIMIT';

export interface GameOutcome {
  winner: PlayerId | 'draw';
  reason: WinReason;
  highestRow: number; // 1-indexed human height (0 if empty)
  orangeHeight: number; // 1-indexed max height of orange brick
  roseHeight: number; // 1-indexed max height of rose brick
  orangeCaps: number;
  roseCaps: number;
}

export interface MetrasonConfig {
  /** Number of brick slots on the ground row (default: 15 per official PDF). */
  baseSize: number;
  /** Which player moves first (default: 0 = Orange). */
  firstPlayer: PlayerId;
  /** Optional random seed for reproducible initial cap placement. */
  seed?: number;
  /** Optional fixed initial caps (for unit tests or reproducible benchmarks). */
  initialCaps?: CapState[];
  /** Optional rule variant from briefing: dual free-cap simultaneous capture wins. */
  dualCapWin?: boolean;
  /** Safety cap on consecutive cap-only moves to prevent infinite cycles in simulations. */
  maxConsecutiveCapMoves?: number;
}

export interface MetrasonState {
  baseSize: number;
  /** Flat array of length N(N+1)/2: -1 empty, 0 Orange, 1 Rose. */
  bricks: number[];
  caps: CapState[];
  currentPlayer: PlayerId;
  turnCount: number;
  consecutiveCapMoves: number;
  passed: boolean;
  dualCapWinner: PlayerId | null;
  lastAction: MetrasonAction | null;
  /** Brick coords that captured a cap on the last move (for visual juice). */
  lastCapturedCapId: number | null;
  /** Whether dual-cap win variant is enabled on this match. */
  dualCapWin: boolean;
  maxConsecutiveCapMoves: number;
}

export interface MoveExplanation {
  row: number;
  col: number;
  legal: boolean;
  reason?: 'OCCUPIED' | 'NO_SUPPORT' | 'BLOCKED_BY_CAP';
  wouldCaptureInsideCapId: number | null;
  wouldCaptureMarginCapId: number | null;
}

export const PLAYER_NAMES: Record<PlayerId, string> = {
  0: 'Orange',
  1: 'Rose',
};

export const PLAYER_NAMES_FA: Record<PlayerId, string> = {
  0: 'نارنجی',
  1: 'صورتی',
};
