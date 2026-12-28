/**
 * AI Agent Registry for Metrason (Random, Greedy, Minimax, Alpha-Beta Variants).
 */

import { alphaBetaSearch } from '../core/alphaBeta';
import { minimaxSearch } from '../core/minimax';
import type { SearchResult } from '../core/game';
import {
  MetrasonGame,
  computeHeights,
  countOwnedCaps,
  explainSlot,
  getGameOutcome,
  getLegalBrickSlots,
  hasWallCapAt,
} from '../../game/metrasonGame';
import type { MetrasonAction, MetrasonState } from '../../game/types';
import {
  heuristicEvaluate,
  makeLogisticEvaluator,
  makeRidgeEvaluator,
  metrasonMoveOrder,
} from './heuristics';
import type { TrainedModelBundle } from './mlModelTypes';

export type AgentId =
  | 'random'
  | 'greedy'
  | 'smart-greedy'
  | 'heuristic-ab'
  | 'ml-ridge-ab'
  | 'ml-logistic-ab'
  | 'minimax';

export interface AgentMeta {
  id: AgentId;
  name: string;
  shortName: string;
  description: string;
  color: string;
  usesSearch: boolean;
  defaultDepth: number;
}

export const AGENT_CATALOG: AgentMeta[] = [
  {
    id: 'ml-logistic-ab',
    name: 'Alpha-Beta + ML Logistic',
    shortName: 'AB·LogReg',
    description: 'Depth-limited Alpha-Beta scored by a self-play trained Logistic Regression win-probability model.',
    color: '#06b6d4',
    usesSearch: true,
    defaultDepth: 2,
  },
  {
    id: 'ml-ridge-ab',
    name: 'Alpha-Beta + ML Ridge',
    shortName: 'AB·Ridge',
    description: 'Depth-limited Alpha-Beta scored by a regularized Ridge Regression value model trained on self-play data.',
    color: '#8b5cf6',
    usesSearch: true,
    defaultDepth: 2,
  },
  {
    id: 'heuristic-ab',
    name: 'Alpha-Beta + Heuristic',
    shortName: 'AB·Heur',
    description: 'Textbook Alpha-Beta Pruning with move ordering, transposition table, and hand-crafted domain heuristic.',
    color: '#f59e0b',
    usesSearch: true,
    defaultDepth: 2,
  },
  {
    id: 'minimax',
    name: 'Textbook Minimax',
    shortName: 'Minimax',
    description: 'Unpruned AIMA Minimax search — exact comparison baseline demonstrating Alpha-Beta speedup.',
    color: '#ef4444',
    usesSearch: true,
    defaultDepth: 2,
  },
  {
    id: 'smart-greedy',
    name: 'Smart Greedy (Rule-Based)',
    shortName: 'SmartG',
    description: 'Zero-search tactical rule agent: claims/denies caps, avoids feeding platforms, saves reserve caps for high roofs, and manages endgame tempo.',
    color: '#14b8a6',
    usesSearch: false,
    defaultDepth: 0,
  },
  {
    id: 'greedy',
    name: 'Greedy Climber (Naive)',
    shortName: 'Greedy',
    description: 'Simple rule-based baseline: immediately claims caps when possible, otherwise builds on the highest legal row.',
    color: '#10b981',
    usesSearch: false,
    defaultDepth: 0,
  },
  {
    id: 'random',
    name: 'Random Baseline',
    shortName: 'Random',
    description: 'Selects uniformly at random among all legal moves (used for self-play dataset diversity).',
    color: '#64748b',
    usesSearch: false,
    defaultDepth: 0,
  },
];

export interface AgentDecision {
  action: MetrasonAction | null;
  search: SearchResult<MetrasonAction> | null;
}

export function chooseRandomAction(
  game: MetrasonGame,
  state: MetrasonState,
  rng: () => number = Math.random
): AgentDecision {
  const actions = game.getLegalActions(state);
  if (actions.length === 0) return { action: null, search: null };
  const idx = Math.floor(rng() * actions.length);
  return { action: actions[idx], search: null };
}

/**
 * Rule-based Greedy Agent (from project briefing):
 *  - Always picks a free-cap capture move if available (preferring higher rows).
 *  - Otherwise places a brick on the highest legal row (tie-breaking toward center).
 *  - At endgame stuck state, lifts a cap if losing or passes if winning/drawn.
 */
export function chooseGreedyAction(
  game: MetrasonGame,
  state: MetrasonState,
  rng: () => number = Math.random
): AgentDecision {
  const actions = game.getLegalActions(state);
  if (actions.length === 0) return { action: null, search: null };

  let bestScore = -Infinity;
  let bestList: MetrasonAction[] = [];

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    let score = 0;
    if (a.type === 'PASS') {
      score = -100;
    } else if (a.type === 'PICKUP_CAP') {
      score = -20 + a.row * 0.5;
    } else {
      const exp = explainSlot(state, a.row, a.col);
      const center = (state.baseSize - a.row - 1) / 2;
      const centerPref = -Math.abs(a.col - center) * 0.3;
      score = a.row * 10 + centerPref;
      if (a.type === 'PLACE_BRICK') {
        if (exp.wouldCaptureInsideCapId !== null) score += 200;
        else if (exp.wouldCaptureMarginCapId !== null) score += 180;
      } else {
        score += 12 + a.row * 2;
      }
    }
    if (score > bestScore + 1e-9) {
      bestScore = score;
      bestList = [a];
    } else if (Math.abs(score - bestScore) <= 1e-9) {
      bestList.push(a);
    }
  }

  return {
    action: bestList[Math.floor(rng() * bestList.length)],
    search: null,
  };
}

/** Helper: count immediate free-cap capture opportunities & max legal brick row in a state. */
function inspectImmediateOpportunities(state: MetrasonState): {
  canCaptureInside: boolean;
  canCaptureMargin: boolean;
  capOpportunities: Set<string>;
  maxLegalRow: number;
  legalCount: number;
} {
  const slots = getLegalBrickSlots(state);
  let canCaptureInside = false;
  let canCaptureMargin = false;
  let maxLegalRow = -1;
  const capOpportunities = new Set<string>();

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s.row > maxLegalRow) maxLegalRow = s.row;
    const exp = explainSlot(state, s.row, s.col);
    if (exp.wouldCaptureInsideCapId !== null) {
      canCaptureInside = true;
      capOpportunities.add(`I:${s.row},${s.col}`);
    } else if (exp.wouldCaptureMarginCapId !== null) {
      canCaptureMargin = true;
      capOpportunities.add(`M:${s.row}`);
    }
  }
  return {
    canCaptureInside,
    canCaptureMargin,
    capOpportunities,
    maxLegalRow,
    legalCount: slots.length,
  };
}

/**
 * Smart Rule-Based Greedy Agent (NO Minimax, NO Alpha-Beta, NO recursive search!).
 *
 * Uses clean, domain-specific tactical rules evaluated strictly on the immediate
 * move and the opponent's direct one-step legal responses:
 *  1. Always take an immediate winning move (3 caps, dual-cap, or sealed height win).
 *  2. Claim free caps (prioritizing higher rows & blocking opponent's 2-cap threat).
 *  3. Avoid unlocking free caps or higher climbing rows for the opponent.
 *  4. Protect exclusive ownership of the highest occupied row.
 *  5. Save reserved caps for meaningful high-row locks / roof denial while leading.
 *  6. Rescue dead low own wall caps when trailing and reopening creates value.
 *  7. Prefer center control, non-feeding scaffolding, and favorable endgame parity.
 */
export function chooseSmartGreedyAction(
  game: MetrasonGame,
  state: MetrasonState,
  rng: () => number = Math.random
): AgentDecision {
  const actions = game.getLegalActions(state);
  if (actions.length === 0) return { action: null, search: null };
  if (actions.length === 1) return { action: actions[0], search: null };

  const me = state.currentPlayer;
  const opp = me === 0 ? 1 : 0;
  const N = state.baseSize;
  const [myCapsNow, oppCapsNow] = me === 0 ? countOwnedCaps(state) : [countOwnedCaps(state)[1], countOwnedCaps(state)[0]];
  const curHeights = computeHeights(state);
  const myHeightNow = me === 0 ? curHeights.orangeHeight : curHeights.roseHeight;
  const oppHeightNow = me === 0 ? curHeights.roseHeight : curHeights.orangeHeight;
  const curOpp = inspectImmediateOpportunities(state);
  const freeCaps = state.caps.filter((c) => c.location === 'free');
  const reserveDeployThreshold = Math.max(2, Math.floor(N * 0.35));

  let bestScore = -Infinity;
  let bestList: MetrasonAction[] = [];

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    const next = game.applyAction(state, a);

    // Rule 1: Instant terminal check (take immediate wins, avoid immediate losses)
    if (game.isTerminal(next)) {
      const outcome = getGameOutcome(next);
      const termScore =
        outcome.winner === me ? 100000 : outcome.winner === 'draw' ? -500 : -100000;
      if (termScore > bestScore + 1e-9) {
        bestScore = termScore;
        bestList = [a];
      } else if (Math.abs(termScore - bestScore) <= 1e-9) {
        bestList.push(a);
      }
      continue;
    }

    let score = 0;
    const nextHeights = computeHeights(next);
    const nextOpp = inspectImmediateOpportunities(next);
    const nextMyCaps = countOwnedCaps(next)[me];

    // Rule 2: Cap capture value (especially denying opponent's 2-cap threat)
    if (a.type === 'PLACE_BRICK') {
      const exp = explainSlot(state, a.row, a.col);
      if (exp.wouldCaptureInsideCapId !== null) {
        score += 460 + a.row * 14;
        if (oppCapsNow >= 2) score += 260;
        if (myCapsNow === 1) score += 90;
      } else if (exp.wouldCaptureMarginCapId !== null) {
        score += 400 + a.row * 14;
        if (oppCapsNow >= 2) score += 260;
        if (myCapsNow === 1) score += 90;
      }
    }

    // Rule 3: Never feed the opponent an immediate cap capture or instant 3-cap win!
    let newlyUnlockedCaps = 0;
    for (const key of nextOpp.capOpportunities) {
      if (!curOpp.capOpportunities.has(key)) {
        newlyUnlockedCaps += 1;
      }
    }
    if (newlyUnlockedCaps > 0) {
      if (oppCapsNow >= 2) {
        // Feeds opponent their winning 3rd cap!
        score -= 4000;
      } else {
        score -= 360 * newlyUnlockedCaps;
      }
    } else if (oppCapsNow >= 2 && nextOpp.capOpportunities.size > 0 && nextMyCaps === myCapsNow) {
      // Opponent already threatens a 3rd cap right now and we didn't block/take it
      score -= 1200;
    }

    // Rule 4: Height, highest-row control & denying opponent climbs
    if (a.type === 'PLACE_BRICK' || a.type === 'PLACE_BRICK_WITH_CAP') {
      const newRowHeight = a.row + 1;
      const center = (N - a.row - 1) / 2;
      const centerScore = -Math.abs(a.col - center) * 2.2;

      score += a.row * 24 + centerScore;

      // Establishing a brand-new peak row!
      if (newRowHeight > curHeights.highestRow) {
        score += 110;
      }
      // Sole owner of highest occupied row
      if (nextHeights.highestRowWinner === me) {
        score += 95;
      } else if (nextHeights.highestRowWinner === 'draw') {
        score += 20;
      } else if (nextHeights.highestRowWinner === opp) {
        score -= 45;
      }

      // Penalize handing opponent access to a higher legal row than before
      if (nextOpp.maxLegalRow > curOpp.maxLegalRow) {
        const jump = nextOpp.maxLegalRow - Math.max(curOpp.maxLegalRow, -1);
        score -= 78 * jump;
      }

      // Bonus for gently building safe progress toward a reachable free cap
      if (freeCaps.length > 0 && nextMyCaps === myCapsNow && newlyUnlockedCaps === 0) {
        let minCapDist = Infinity;
        for (const fc of freeCaps) {
          if (fc.row >= a.row) {
            const d = fc.zone === 'margin' ? (fc.row - a.row) * 2 : (fc.row - a.row) * 2 + Math.abs(fc.col - a.col);
            if (d < minCapDist) minCapDist = d;
          }
        }
        if (minCapDist < Infinity && minCapDist <= 4) {
          score += (5 - minCapDist) * 10;
        }
      }

      // Endgame parity heuristic when no free caps remain and few slots are left
      if (freeCaps.length === 0 && nextOpp.legalCount <= 8) {
        // Odd legal moves left after our move favors the opponent getting the last brick
        if (nextOpp.legalCount % 2 === 1) score -= 55;
        else if (nextOpp.legalCount === 0 && nextHeights.highestRowWinner === me) score += 400;
        else score += 35;
      }

      // Rule 5: Tactical reserved cap deployment (save caps for high/locking roofs!)
      if (a.type === 'PLACE_BRICK_WITH_CAP') {
        const slotsRemoved = Math.max(0, curOpp.legalCount - nextOpp.legalCount);
        const leading = myHeightNow >= oppHeightNow && nextHeights.highestRowWinner !== opp;
        const blocksHighRoof = a.row >= reserveDeployThreshold || nextOpp.maxLegalRow < curOpp.maxLegalRow;
        const sealsOpponent = nextOpp.legalCount === 0 && nextHeights.highestRowWinner === me;

        if (sealsOpponent) {
          score += 900;
        } else if (blocksHighRoof) {
          score += 55 + slotsRemoved * 22 + (leading ? 45 : 0);
          // Extra denial if capping right underneath a free cap so opponent cannot climb onto it
          for (const fc of freeCaps) {
            if (fc.row === a.row + 1 && (fc.zone === 'inside' && (fc.col === a.col || fc.col === a.col - 1))) {
              score += 110;
            }
          }
        } else {
          // Don't waste a valuable mobile reserve cap on a low, irrelevant slot!
          score -= 95;
        }
      }

      // Subtle caution: don't build right next to an existing wall cap if it creates a dead 1-slot gap
      if (a.row < N - 1) {
        const leftHasCap = hasWallCapAt(state, a.row, a.col - 1);
        const rightHasCap = hasWallCapAt(state, a.row, a.col + 1);
        if (leftHasCap || rightHasCap) score -= 6;
      }
    } else if (a.type === 'PICKUP_CAP') {
      // Rule 6: Smart cap pickup (stuck rescue, or lifting a dead low cap when trailing)
      const isStuck = curOpp.legalCount === 0;
      const freedSlots = Math.max(0, nextOpp.legalCount - curOpp.legalCount);
      if (isStuck) {
        score += nextHeights.highestRowWinner === opp ? 240 + freedSlots * 20 : -200;
      } else {
        const trailing = myHeightNow < oppHeightNow || curHeights.highestRowWinner === opp;
        const isLowDeadCap = a.row <= Math.max(1, Math.floor(N / 4));
        if (trailing && isLowDeadCap && freedSlots > 0 && newlyUnlockedCaps === 0) {
          score += 48 + freedSlots * 14 + (curHeights.highestRow - a.row) * 3;
        } else {
          // Usually lifting costs a tempo — avoid unless useful
          score -= 110;
        }
      }
    } else if (a.type === 'PASS') {
      score += nextHeights.highestRowWinner === me ? 500 : -500;
    }

    if (score > bestScore + 1e-9) {
      bestScore = score;
      bestList = [a];
    } else if (Math.abs(score - bestScore) <= 1e-9) {
      bestList.push(a);
    }
  }

  return {
    action: bestList[Math.floor(rng() * bestList.length)],
    search: null,
  };
}

export function chooseAgentAction(
  agentId: AgentId,
  game: MetrasonGame,
  state: MetrasonState,
  options: {
    depth?: number;
    models?: TrainedModelBundle;
    rng?: () => number;
    maxNodes?: number;
    useOrdering?: boolean;
    useTT?: boolean;
  } = {}
): AgentDecision {
  const rng = options.rng ?? Math.random;
  if (agentId === 'random') return chooseRandomAction(game, state, rng);
  if (agentId === 'greedy') return chooseGreedyAction(game, state, rng);
  if (agentId === 'smart-greedy') return chooseSmartGreedyAction(game, state, rng);

  const depth = options.depth ?? 2;
  const maxNodes = options.maxNodes ?? 25000;

  if (agentId === 'minimax') {
    const res = minimaxSearch(game, state, {
      maxDepth: depth,
      evaluate: heuristicEvaluate,
      maxNodes,
    });
    return { action: res.bestAction, search: res };
  }

  let evaluate = heuristicEvaluate;
  if (agentId === 'ml-ridge-ab' && options.models) {
    evaluate = makeRidgeEvaluator(options.models.ridge);
  } else if (agentId === 'ml-logistic-ab' && options.models) {
    evaluate = makeLogisticEvaluator(options.models.logistic);
  }

  const res = alphaBetaSearch(game, state, {
    maxDepth: depth,
    evaluate,
    orderScore: options.useOrdering === false ? undefined : metrasonMoveOrder,
    useTranspositionTable: options.useTT ?? true,
    maxNodes,
  });

  return { action: res.bestAction, search: res };
}
