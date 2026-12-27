/**
 * AI Agent Registry for Metrason (Random, Greedy, Minimax, Alpha-Beta Variants).
 */

import { alphaBetaSearch } from '../core/alphaBeta';
import { minimaxSearch } from '../core/minimax';
import type { SearchResult } from '../core/game';
import { MetrasonGame, explainSlot } from '../../game/metrasonGame';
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
    id: 'greedy',
    name: 'Greedy Climber',
    shortName: 'Greedy',
    description: 'Rule-based baseline: immediately claims caps when possible, otherwise builds on the highest legal row.',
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
