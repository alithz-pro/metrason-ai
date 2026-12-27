/**
 * Textbook-Faithful Abstract Minimax Search (with optional depth cutoff).
 *
 * Directly corresponds to AIMA (Russell & Norvig) MINIMAX-DECISION:
 *   MAX-VALUE(s): v = -∞; for a in ACTIONS(s): v = max(v, MIN-VALUE(RESULT(s, a)))
 *   MIN-VALUE(s): v = +∞; for a in ACTIONS(s): v = min(v, MAX-VALUE(RESULT(s, a)))
 *
 * Contains ZERO game-specific rules. Interacts solely through `Game<S, A>`.
 */

import type { Game, PlayerId, RankedAction, SearchOptions, SearchResult } from './game';

export function minimaxSearch<TState, TAction>(
  game: Game<TState, TAction>,
  state: TState,
  options: SearchOptions<TState, TAction> = {}
): SearchResult<TAction> {
  const start = performance.now();
  const maximizingPlayer: PlayerId = game.getCurrentPlayer(state);
  const depthLimit = options.maxDepth ?? null;
  const evaluate = options.evaluate ?? ((s: TState, p: PlayerId) => game.getUtility(s, p));
  const maxNodes = options.maxNodes ?? Infinity;

  let nodesExpanded = 0;
  let cutoffHits = 0;
  let terminalHits = 0;
  let maxDepthReached = 0;
  let aborted = false;

  const format = (a: TAction): string => (game.formatAction ? game.formatAction(a) : String(a));

  function maxValue(s: TState, depth: number): { value: number; pv: string[] } {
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

    const actions = game.getLegalActions(s);
    if (actions.length === 0) {
      terminalHits += 1;
      return { value: game.getUtility(s, maximizingPlayer), pv: [] };
    }

    let bestValue = -Infinity;
    let bestPv: string[] = [];

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      const next = game.applyAction(s, action);
      const child =
        game.getCurrentPlayer(next) === maximizingPlayer
          ? maxValue(next, depth + 1)
          : minValue(next, depth + 1);
      if (child.value > bestValue) {
        bestValue = child.value;
        bestPv = [format(action), ...child.pv];
      }
      if (aborted) break;
    }

    return { value: bestValue, pv: bestPv };
  }

  function minValue(s: TState, depth: number): { value: number; pv: string[] } {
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

    const actions = game.getLegalActions(s);
    if (actions.length === 0) {
      terminalHits += 1;
      return { value: game.getUtility(s, maximizingPlayer), pv: [] };
    }

    let bestValue = Infinity;
    let bestPv: string[] = [];

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      const next = game.applyAction(s, action);
      const child =
        game.getCurrentPlayer(next) === maximizingPlayer
          ? maxValue(next, depth + 1)
          : minValue(next, depth + 1);
      if (child.value < bestValue) {
        bestValue = child.value;
        bestPv = [format(action), ...child.pv];
      }
      if (aborted) break;
    }

    return { value: bestValue, pv: bestPv };
  }

  // Root expansion
  nodesExpanded += 1;
  if (game.isTerminal(state)) {
    terminalHits += 1;
    return {
      algorithm: 'minimax',
      bestAction: null,
      value: game.getUtility(state, maximizingPlayer),
      nodesExpanded,
      nodesPruned: 0,
      cutoffHits,
      terminalHits,
      transpositionHits: 0,
      maxDepthReached: 0,
      depthLimit,
      elapsedMs: performance.now() - start,
      principalVariation: [],
      rootScores: [],
    };
  }

  const rootActions = game.getLegalActions(state);
  let bestAction: TAction | null = null;
  let bestValue = -Infinity;
  let bestPv: string[] = [];
  const rootScores: RankedAction<TAction>[] = [];

  for (let i = 0; i < rootActions.length; i++) {
    const action = rootActions[i];
    const next = game.applyAction(state, action);
    const child =
      game.getCurrentPlayer(next) === maximizingPlayer
        ? maxValue(next, 1)
        : minValue(next, 1);

    if (options.recordRootScores !== false) {
      rootScores.push({ action, score: child.value, label: format(action) });
    }
    if (child.value > bestValue) {
      bestValue = child.value;
      bestAction = action;
      bestPv = [format(action), ...child.pv];
    }
    if (aborted) break;
  }

  rootScores.sort((a, b) => b.score - a.score);

  return {
    algorithm: 'minimax',
    bestAction,
    value: bestValue,
    nodesExpanded,
    nodesPruned: 0,
    cutoffHits,
    terminalHits,
    transpositionHits: 0,
    maxDepthReached,
    depthLimit,
    elapsedMs: performance.now() - start,
    principalVariation: bestPv,
    rootScores,
  };
}
