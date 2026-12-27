/**
 * Domain Heuristic Evaluation & Move Ordering for Metrason.
 *
 * Used by Heuristic Alpha-Beta Search and as a clean baseline against
 * the ML-trained Ridge & Logistic Regression evaluators.
 */

import type { EvalFunction, MoveOrderFunction, PlayerId } from '../core/game';
import { explainSlot } from '../../game/metrasonGame';
import type { MetrasonAction, MetrasonState } from '../../game/types';
import { extractFeatures } from './features';
import { predictLinear, predictSigmoid, type LinearModelWeights } from './mlModelTypes';

/** Transparent hand-crafted linear heuristic (zero ML training). */
export const heuristicEvaluate: EvalFunction<MetrasonState> = (
  state: MetrasonState,
  player: PlayerId
): number => {
  const f = extractFeatures(state, player);
  // Weighted sum emphasizing caps, top-row ownership, height lead, and mobility/blocking
  return (
    f[0] * 180 + // heightDiff
    f[1] * 210 + // topRowControl
    f[2] * 360 + // capDiff
    f[3] * 240 + // twoCapThreat
    f[4] * 110 + // reserveCapDiff
    f[5] * 65 +  // blockingDiff
    f[6] * 120 + // topRowBricksDiff
    f[7] * 85 +  // upperBricksDiff
    f[8] * 140 + // captureNowDiff
    f[9] * 70 +  // capProximityDiff
    f[10] * 40 + // paritySignal
    f[11] * 20   // turnIndicator
  );
};

/** Factory for ML Ridge Regression evaluation function. */
export function makeRidgeEvaluator(model: LinearModelWeights): EvalFunction<MetrasonState> {
  return (state: MetrasonState, player: PlayerId) => {
    const raw = predictLinear(model, extractFeatures(state, player));
    // Clamp non-terminal evals inside (-950, 950) so true ±1000 terminal wins always dominate
    return Math.max(-950, Math.min(950, raw * 900));
  };
}

/** Factory for ML Logistic Regression (win-probability) evaluation function. */
export function makeLogisticEvaluator(model: LinearModelWeights): EvalFunction<MetrasonState> {
  return (state: MetrasonState, player: PlayerId) => {
    const prob = predictSigmoid(model, extractFeatures(state, player));
    // Map P(win) in [0, 1] -> [-900, +900]
    return (prob - 0.5) * 1800;
  };
}

/**
 * Domain move-ordering key to maximize Alpha-Beta cutoffs:
 *   1. Capturing free caps first
 *   2. Higher rows (faster climb & endgame pressure)
 *   3. Center columns (more support potential)
 *   4. Reserved cap deployments on upper rows
 *   5. Cap pickups last (unless end-game)
 */
export const metrasonMoveOrder: MoveOrderFunction<MetrasonState, MetrasonAction> = (
  state: MetrasonState,
  action: MetrasonAction
): number => {
  if (action.type === 'PASS') return -500;
  if (action.type === 'PICKUP_CAP') return -50 + action.row;

  const exp = explainSlot(state, action.row, action.col);
  const center = (state.baseSize - action.row - 1) / 2;
  const centerBonus = -Math.abs(action.col - center) * 1.5;
  let score = action.row * 18 + centerBonus;

  if (action.type === 'PLACE_BRICK') {
    if (exp.wouldCaptureInsideCapId !== null) score += 200;
    else if (exp.wouldCaptureMarginCapId !== null) score += 170;
  } else if (action.type === 'PLACE_BRICK_WITH_CAP') {
    score += 35 + action.row * 8;
  }

  return score;
};
