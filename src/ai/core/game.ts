/**
 * Abstract Game (Adversarial Search Problem) Interface.
 *
 * Strictly game-agnostic: follows Russell & Norvig,
 * "Artificial Intelligence: A Modern Approach" (AIMA), Chapter 5.
 *
 * Any two-player, turn-based, deterministic, zero-sum game can implement
 * this interface and immediately reuse `minimaxSearch` and `alphaBetaSearch`.
 */

export type PlayerId = 0 | 1;

export interface Game<TState, TAction> {
  /** Human-readable name of the game domain. */
  readonly name: string;

  /** Returns the initial state S_0. */
  getInitialState(): TState;

  /** PLAYER(s): returns which player has the move in state s. */
  getCurrentPlayer(state: TState): PlayerId;

  /** ACTIONS(s): returns the legal moves available in state s. */
  getLegalActions(state: TState): TAction[];

  /**
   * RESULT(s, a): transition model returning the successor state
   * resulting from applying action a in state s (must not mutate s).
   */
  applyAction(state: TState, action: TAction): TState;

  /** TERMINAL-TEST(s): returns true when the game has ended in state s. */
  isTerminal(state: TState): boolean;

  /**
   * UTILITY(s, p): final numeric value of terminal state s for player p.
   * Positive values favor `player`, negative values favor opponent, 0 is draw.
   */
  getUtility(state: TState, player: PlayerId): number;

  /** Optional canonical hash key for transposition tables & diagnostics. */
  getStateKey?(state: TState): string;

  /** Optional human-readable formatting for an action (for PV / logs). */
  formatAction?(action: TAction): string;
}

/** Evaluation function signature used for depth-limited cutoff search. */
export type EvalFunction<TState> = (state: TState, maximizingPlayer: PlayerId) => number;

/** Optional heuristic move-ordering key (higher score = searched first). */
export type MoveOrderFunction<TState, TAction> = (
  state: TState,
  action: TAction,
  maximizingPlayer: PlayerId
) => number;

/** Candidate action evaluation returned by root search. */
export interface RankedAction<TAction> {
  action: TAction;
  score: number;
  label: string;
}

/** Full telemetry captured from any adversarial search invocation. */
export interface SearchResult<TAction> {
  algorithm: 'minimax' | 'alpha-beta';
  bestAction: TAction | null;
  value: number;
  nodesExpanded: number;
  nodesPruned: number;
  cutoffHits: number;
  terminalHits: number;
  transpositionHits: number;
  maxDepthReached: number;
  depthLimit: number | null;
  elapsedMs: number;
  /** Principal variation (formatted action labels from root). */
  principalVariation: string[];
  /** Scores of all root actions sorted best-first (for UI inspector). */
  rootScores: RankedAction<TAction>[];
}

export interface SearchOptions<TState, TAction> {
  /** Maximum ply depth; `null` or `undefined` searches to terminal states. */
  maxDepth?: number | null;
  /** Evaluation function H(s, p) called at depth cutoffs. Required if maxDepth is finite. */
  evaluate?: EvalFunction<TState>;
  /** Optional move ordering function to maximize alpha-beta cutoffs. */
  orderScore?: MoveOrderFunction<TState, TAction>;
  /** Enable transposition table (only exact/lower/upper bounds for alpha-beta). */
  useTranspositionTable?: boolean;
  /** Optional node budget guard for interactive responsiveness. */
  maxNodes?: number;
  /** Record and return ranked root candidate scores. */
  recordRootScores?: boolean;
}

export function oppositePlayer(player: PlayerId): PlayerId {
  return player === 0 ? 1 : 0;
}
