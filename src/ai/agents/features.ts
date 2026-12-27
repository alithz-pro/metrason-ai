/**
 * Domain Feature Extractor for Metrason ML Evaluation Functions.
 *
 * Extracts a 12-dimensional numeric feature vector φ(s, p) from the perspective
 * of `player` p. Designed to be anti-symmetric (zero-sum friendly) so linear /
 * ridge / logistic regression models naturally respect player symmetry.
 */

import { oppositePlayer, type PlayerId } from '../core/game';
import {
  computeHeights,
  countOwnedCaps,
  getLegalBrickSlots,
  slotIndex,
} from '../../game/metrasonGame';
import type { MetrasonState } from '../../game/types';

export interface FeatureMeta {
  key: string;
  label: string;
  description: string;
}

export const FEATURE_META: FeatureMeta[] = [
  { key: 'heightDiff', label: 'Height Diff', description: 'Normalized max brick height lead: (h_me - h_opp) / N' },
  { key: 'topRowControl', label: 'Top Row Control', description: '+1 if sole owner of highest row, -1 if trailing, 0 if tied' },
  { key: 'capDiff', label: 'Cap Ownership Diff', description: 'Total owned caps lead (wall + reserve) divided by 3' },
  { key: 'twoCapThreat', label: 'Two-Cap Threat', description: '+1 if holding 2 caps (one away from instant win), -1 if opp does' },
  { key: 'reserveCapDiff', label: 'Reserve Cap Diff', description: 'Mobile caps in reserve ready to block future slots' },
  { key: 'blockingDiff', label: 'Wall Blocking Diff', description: 'Adjacent slots actively locked by own vs opponent wall caps' },
  { key: 'topRowBricksDiff', label: 'Highest Row Share', description: 'Brick count lead on the current highest occupied row' },
  { key: 'upperBricksDiff', label: 'Upper Zone Lead', description: 'Normalized brick lead in the upper half of the pyramid' },
  { key: 'captureNowDiff', label: 'Immediate Cap Reach', description: 'Free caps capturable on the very next legal placement' },
  { key: 'capProximityDiff', label: 'Cap Height Proximity', description: 'Closeness of highest brick to remaining free cap rows' },
  { key: 'paritySignal', label: 'Endgame Parity', description: 'Interaction between turn and parity of remaining open slots' },
  { key: 'turnIndicator', label: 'Tempo (To Move)', description: '+1 if maximizing player is to move, -1 otherwise' },
];

export const NUM_FEATURES = FEATURE_META.length;

export function extractFeatures(state: MetrasonState, player: PlayerId): number[] {
  const opp = oppositePlayer(player);
  const N = state.baseSize;
  const { highestRow, orangeHeight, roseHeight, highestRowWinner } = computeHeights(state);
  const myHeight = player === 0 ? orangeHeight : roseHeight;
  const oppHeight = player === 0 ? roseHeight : orangeHeight;

  const heightDiff = (myHeight - oppHeight) / Math.max(1, N);

  const topRowControl =
    highestRowWinner === 'draw' ? 0 : highestRowWinner === player ? 1 : -1;

  const [c0, c1] = countOwnedCaps(state);
  const myCaps = player === 0 ? c0 : c1;
  const oppCaps = player === 0 ? c1 : c0;
  const capDiff = (myCaps - oppCaps) / 3;

  const twoCapThreat = (myCaps >= 2 ? 1 : 0) - (oppCaps >= 2 ? 1 : 0);

  let myReserve = 0;
  let oppReserve = 0;
  let myBlock = 0;
  let oppBlock = 0;
  const freeCaps = [];

  for (let i = 0; i < state.caps.length; i++) {
    const cap = state.caps[i];
    if (cap.location === 'free') {
      freeCaps.push(cap);
    } else if (cap.location === 'reserve') {
      if (cap.owner === player) myReserve += 1;
      else if (cap.owner === opp) oppReserve += 1;
    } else if (cap.location === 'wall') {
      let locked = 0;
      const w = N - cap.row;
      if (cap.col - 1 >= 0 && state.bricks[slotIndex(N, cap.row, cap.col - 1)] === -1) locked += 1;
      if (cap.col + 1 < w && state.bricks[slotIndex(N, cap.row, cap.col + 1)] === -1) locked += 1;
      if (cap.owner === player) myBlock += locked;
      else if (cap.owner === opp) oppBlock += locked;
    }
  }

  const reserveCapDiff = (myReserve - oppReserve) / 3;
  const blockingDiff = (myBlock - oppBlock) / 6;

  // Bricks counts & upper zone control
  const upperStart = Math.floor(N / 3);
  let myUpper = 0;
  let oppUpper = 0;
  let emptyCount = 0;

  for (let r = 0; r < N; r++) {
    const w = N - r;
    for (let c = 0; c < w; c++) {
      const b = state.bricks[slotIndex(N, r, c)];
      if (b === -1) {
        emptyCount += 1;
      } else if (r >= upperStart) {
        if (b === player) myUpper += 1;
        else oppUpper += 1;
      }
    }
  }

  let myTopCount = 0;
  let oppTopCount = 0;
  if (highestRow > 0) {
    const r = highestRow - 1;
    const w = N - r;
    for (let c = 0; c < w; c++) {
      const b = state.bricks[slotIndex(N, r, c)];
      if (b === player) myTopCount += 1;
      else if (b === opp) oppTopCount += 1;
    }
  }
  const topRowBricksDiff = (myTopCount - oppTopCount) / Math.max(1, N);
  const upperBricksDiff = (myUpper - oppUpper) / Math.max(1, (N * N) / 4);

  // Immediate cap capture reach & height proximity
  let captureNow = 0;
  let proxDiff = 0;
  if (freeCaps.length > 0) {
    const legalSlots = getLegalBrickSlots(state);
    for (let i = 0; i < legalSlots.length; i++) {
      const s = legalSlots[i];
      for (let j = 0; j < freeCaps.length; j++) {
        const fc = freeCaps[j];
        if (
          (fc.zone === 'inside' && fc.row === s.row && fc.col === s.col) ||
          (fc.zone === 'margin' && fc.row === s.row)
        ) {
          captureNow += 1;
          break;
        }
      }
    }
    for (let j = 0; j < freeCaps.length; j++) {
      const fc = freeCaps[j];
      const myDist = Math.abs(fc.row + 1 - myHeight);
      const oppDist = Math.abs(fc.row + 1 - oppHeight);
      proxDiff += (oppDist - myDist) / Math.max(1, N);
    }
    proxDiff /= freeCaps.length;
  }

  const isMyTurn = state.currentPlayer === player ? 1 : -1;
  const captureNowDiff = Math.min(2, captureNow) * (isMyTurn * 0.5);
  const capProximityDiff = proxDiff;

  // Parity signal: if odd remaining slots, current player gets last brick
  const paritySignal = (emptyCount % 2 === 1 ? 1 : -1) * isMyTurn;
  const turnIndicator = isMyTurn;

  return [
    heightDiff,
    topRowControl,
    capDiff,
    twoCapThreat,
    reserveCapDiff,
    blockingDiff,
    topRowBricksDiff,
    upperBricksDiff,
    captureNowDiff,
    capProximityDiff,
    paritySignal,
    turnIndicator,
  ];
}
