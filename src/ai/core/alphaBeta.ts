/**
 * Textbook-Faithful Abstract Alpha-Beta Pruning Search.
 *
 * Directly corresponds to AIMA (Russell & Norvig), Figure 5.7:
 *   ALPHA-BETA-SEARCH(state):
 *     v ← MAX-VALUE(state, -∞, +∞)
 *     return action with value v
 *   MAX-VALUE(s, α, β):
 *     if TERMINAL-TEST(s) return UTILITY(s)
 *     v ← -∞
 *     for each a in ACTIONS(s):
 *       v ← MAX(v, MIN-VALUE(RESULT(s, a), α, β))
 *       if v ≥ β return v    // β-cutoff (prune remaining siblings)
 *       α ← MAX(α, v)
 *     return v
 *   MIN-VALUE(s, α, β):
 *     if TERMINAL-TEST(s) return UTILITY(s)
 *     v ← +∞
 *     for each a in ACTIONS(s):
 *       v ← MIN(v, MAX-VALUE(RESULT(s, a), α, β))
 *       if v ≤ α return v    // α-cutoff (prune remaining siblings)
 *       β ← MIN(β, v)
 *     return v
 *
 * Optional extensions (disabled by default for textbook baseline):
 *   - `maxDepth` + `evaluate` for depth-limited cutoff search
 *   - `orderScore` for heuristic move ordering
 *   - `useTranspositionTable` for Zobrist/key memoization
 *
 * Strictly game-agnostic: zero domain rules inside this module.
 */

import type { Game, PlayerId, RankedAction, SearchOptions, SearchResult } from './game';

type TTFlag = 'EXACT' | 'LOWER' | 'UPPER';

interface TTEntry {
  depth: number;
  value: number;
  flag: TTFlag;
  pv: string[];
}

export function alphaBetaSearch<TState, TAction>(
  game: Game<TState, TAction>,
  state: TState,
  options: SearchOptions<TState, TAction> = {}
): SearchResult<TAction> {
  const start = performance.now();
  const maximizingPlayer: PlayerId = game.getCurrentPlayer(state);
  const depthLimit = options.maxDepth ?? null;
  const evaluate = options.evaluate ?? ((s: TState, p: PlayerId) => game.getUtility(s, p));
  const orderScore = options.orderScore;
  const useTT = Boolean(options.useTranspositionTable && game.getStateKey);
  const maxNodes = options.maxNodes ?? Infinity;

  const tt = useTT ? new Map<string, TTEntry>() : null;

  let nodesExpanded = 0;
  let nodesPruned = 0;
  let cutoffHits = 0;
  let terminalHits = 0;
  let transpositionHits = 0;
  let maxDepthReached = 0;
  let aborted = false;

  const format = (a: TAction): string => (game.formatAction ? game.formatAction(a) : String(a));

  function getOrderedActions(s: TState): TAction[] {
    const actions = game.getLegalActions(s);
    if (!orderScore || actions.length <= 1) return actions;
    return actions
      .map((action) => ({ action, score: orderScore(s, action, maximizingPlayer) }))
      .sort((a, b) => b.score - a.score)
      .map((item) => item.action);
  }

  function maxValue(
    s: TState,
    alpha: number,
    beta: number,
    depth: number
  ): { value: number; pv: string[] } {
    nodesExpanded += 1;
    if (depth > maxDepthReached) maxDepthReached = depth;

    if (game.isTerminal(s)) {
      terminalHits += 1;
      return { value: game.getUtility(s, maximizingPlayer), pv: [] };
    }
    if (depthLimit !== null && depth >= depthLimit) {
      cutoffHits += 1;
      return { value: evaluate(s, maximizingPlayer), pv: [] };
    }
    if (nodesExpanded >= maxNodes) {
      aborted = true;
      cutoffHits += 1;
      return { value: evaluate(s, maximizingPlayer), pv: [] };
    }

    const alphaOrig = alpha;
    const remainingDepth = depthLimit === null ? Infinity : depthLimit - depth;
    const stateKey = tt && game.getStateKey ? game.getStateKey(s) : null;

    if (tt && stateKey) {
      const entry = tt.get(stateKey);
      if (entry && entry.depth >= remainingDepth) {
        if (entry.flag === 'EXACT') {
          transpositionHits += 1;
          return { value: entry.value, pv: entry.pv };
        }
        if (entry.flag === 'LOWER') alpha = Math.max(alpha, entry.value);
        else if (entry.flag === 'UPPER') beta = Math.min(beta, entry.value);
        if (alpha >= beta) {
          transpositionHits += 1;
          return { value: entry.value, pv: entry.pv };
        }
      }
    }

    const actions = getOrderedActions(s);
    if (actions.length === 0) {
      terminalHits += 1;
      return { value: game.getUtility(s, maximizingPlayer), pv: [] };
    }

    let value = -Infinity;
    let bestPv: string[] = [];

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      const next = game.applyAction(s, action);
      const child =
        game.getCurrentPlayer(next) === maximizingPlayer
          ? maxValue(next, alpha, beta, depth + 1)
          : minValue(next, alpha, beta, depth + 1);

      if (child.value > value) {
        value = child.value;
        bestPv = [format(action), ...child.pv];
      }
      if (value >= beta) {
        // Beta cutoff: remaining siblings cannot affect maximizing choice
        nodesPruned += actions.length - 1 - i;
        break;
      }
      if (value > alpha) {
        alpha = value;
      }
      if (aborted) break;
    }

    if (tt && stateKey && !aborted) {
      const flag: TTFlag =
        value <= alphaOrig ? 'UPPER' : value >= beta ? 'LOWER' : 'EXACT';
      tt.set(stateKey, { depth: remainingDepth, value, flag, pv: bestPv });
    }

    return { value, pv: bestPv };
  }

  function minValue(
    s: TState,
    alpha: number,
    beta: number,
    depth: number
  ): { value: number; pv: string[] } {
    nodesExpanded += 1;
    if (depth > maxDepthReached) maxDepthReached = depth;

    if (game.isTerminal(s)) {
      terminalHits += 1;
      return { value: game.getUtility(s, maximizingPlayer), pv: [] };
    }
    if (depthLimit !== null && depth >= depthLimit) {
      cutoffHits += 1;
      return { value: evaluate(s, maximizingPlayer), pv: [] };
    }
    if (nodesExpanded >= maxNodes) {
      aborted = true;
      cutoffHits += 1;
      return { value: evaluate(s, maximizingPlayer), pv: [] };
    }

    const betaOrig = beta;
    const remainingDepth = depthLimit === null ? Infinity : depthLimit - depth;
    const stateKey = tt && game.getStateKey ? game.getStateKey(s) : null;

    if (tt && stateKey) {
      const entry = tt.get(stateKey);
      if (entry && entry.depth >= remainingDepth) {
        if (entry.flag === 'EXACT') {
          transpositionHits += 1;
          return { value: entry.value, pv: entry.pv };
        }
        if (entry.flag === 'LOWER') alpha = Math.max(alpha, entry.value);
        else if (entry.flag === 'UPPER') beta = Math.min(beta, entry.value);
        if (alpha >= beta) {
          transpositionHits += 1;
          return { value: entry.value, pv: entry.pv };
        }
      }
    }

    const actions = getOrderedActions(s);
    if (actions.length === 0) {
      terminalHits += 1;
      return { value: game.getUtility(s, maximizingPlayer), pv: [] };
    }

    let value = Infinity;
    let bestPv: string[] = [];

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      const next = game.applyAction(s, action);
      const child =
        game.getCurrentPlayer(next) === maximizingPlayer
          ? maxValue(next, alpha, beta, depth + 1)
          : minValue(next, alpha, beta, depth + 1);

      if (child.value < value) {
        value = child.value;
        bestPv = [format(action), ...child.pv];
      }
      if (value <= alpha) {
        // Alpha cutoff: remaining siblings cannot affect minimizing choice
        nodesPruned += actions.length - 1 - i;
        break;
      }
      if (value < beta) {
        beta = value;
      }
      if (aborted) break;
    }

    if (tt && stateKey && !aborted) {
      const flag: TTFlag =
        value <= alpha ? 'UPPER' : value >= betaOrig ? 'LOWER' : 'EXACT';
      tt.set(stateKey, { depth: remainingDepth, value, flag, pv: bestPv });
    }

    return { value, pv: bestPv };
  }

  // Root call
  nodesExpanded += 1;
  if (game.isTerminal(state)) {
    terminalHits += 1;
    return {
      algorithm: 'alpha-beta',
      bestAction: null,
      value: game.getUtility(state, maximizingPlayer),
      nodesExpanded,
      nodesPruned: 0,
      cutoffHits,
      terminalHits,
      transpositionHits,
      maxDepthReached: 0,
      depthLimit,
      elapsedMs: performance.now() - start,
      principalVariation: [],
      rootScores: [],
    };
  }

  const rootActions = getOrderedActions(state);
  let alpha = -Infinity;
  const beta = Infinity;
  let bestAction: TAction | null = null;
  let bestValue = -Infinity;
  let bestPv: string[] = [];
  const rootScores: RankedAction<TAction>[] = [];

  for (let i = 0; i < rootActions.length; i++) {
    const action = rootActions[i];
    const next = game.applyAction(state, action);
    const child =
      game.getCurrentPlayer(next) === maximizingPlayer
        ? maxValue(next, alpha, beta, 1)
        : minValue(next, alpha, beta, 1);

    if (options.recordRootScores !== false) {
      rootScores.push({ action, score: child.value, label: format(action) });
    }
    if (child.value > bestValue) {
      bestValue = child.value;
      bestAction = action;
      bestPv = [format(action), ...child.pv];
    }
    if (bestValue > alpha) {
      alpha = bestValue;
    }
    if (aborted) break;
  }

  rootScores.sort((a, b) => b.score - a.score);

  return {
    algorithm: 'alpha-beta',
    bestAction,
    value: bestValue,
    nodesExpanded,
    nodesPruned,
    cutoffHits,
    terminalHits,
    transpositionHits,
    maxDepthReached,
    depthLimit,
    elapsedMs: performance.now() - start,
    principalVariation: bestPv,
    rootScores,
  };
}
