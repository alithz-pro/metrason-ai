export interface SearchBenchmarkRow {
  label: string;
  baseSize: number;
  depth: number;
  minimaxNodes: number;
  minimaxMs: number;
  abNodes: number;
  abPruned: number;
  abMs: number;
  abReductionPct: number;
  abOrderedNodes: number;
  abOrderedPruned: number;
  abOrderedMs: number;
  abOrderedReductionPct: number;
  abTTNodes: number;
  abTTPruned: number;
  abTTHits: number;
  abTTMs: number;
  abTTReductionPct: number;
  speedupX: number;
  exactMatches: string;
}

export interface ParityStudyRow {
  baseSize: number;
  totalBricks: number;
  parity: 'Odd' | 'Even';
  theoreticalNoCapWinner: 'P1' | 'P2';
  noCapP1Rate: number;
  noCapP2Rate: number;
  noCapDrawRate: number;
  withCapP1Rate: number;
  withCapP2Rate: number;
  withCapDrawRate: number;
  capWinSharePct: number;
}

export interface LeaderboardRow {
  id: string;
  name: string;
  shortName: string;
  color: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  scoreRate: number;
  capWins: number;
  heightWins: number;
  avgTurns: number;
  elo: number;
  vs: Record<string, { w: number; d: number; l: number }>;
}

export interface ExperimentResults {
  generatedAt: string;
  durationSec: number;
  datasetStats: {
    totalGames: number;
    capWins: number;
    heightWins: number;
    draws: number;
    totalSamples: number;
    trainSamples: number;
    valSamples: number;
    capWinPct: number;
    heightWinPct: number;
    drawPct: number;
  };
  searchBenchmarks: SearchBenchmarkRow[];
  branchingDecay: Array<{
    ply: number;
    avgActions: number;
    minActions: number;
    maxActions: number;
  }>;
  parityStudy: ParityStudyRow[];
  tournament: {
    baseSize: number;
    depth: number;
    gamesPerPair: number;
    totalGames: number;
    leaderboard: LeaderboardRow[];
  };
  winReasonsDistribution: Array<{
    name: string;
    value: number;
    pct: number;
  }>;
}
