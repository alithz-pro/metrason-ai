/**
 * Reproducible Scientific Experiment Pipeline for Metrason AI.
 *
 * Generates real self-play datasets, trains Ridge & Logistic Regression
 * evaluation functions (with strict game-level train/val split), benchmarks
 * Minimax vs Alpha-Beta Pruning, measures branching-factor decay, verifies
 * pyramid parity theory, and runs a full round-robin AI tournament.
 *
 * Outputs:
 *   - src/data/mlModel.json
 *   - src/data/experimentResults.json
 */

import fs from 'node:fs';
import path from 'node:path';

import { alphaBetaSearch } from '../src/ai/core/alphaBeta';
import { minimaxSearch } from '../src/ai/core/minimax';
import { oppositePlayer, type PlayerId } from '../src/ai/core/game';
import {
  AGENT_CATALOG,
  chooseAgentAction,
  type AgentId,
} from '../src/ai/agents/agents';
import { FEATURE_META, NUM_FEATURES, extractFeatures } from '../src/ai/agents/features';
import { heuristicEvaluate, metrasonMoveOrder } from '../src/ai/agents/heuristics';
import type { LinearModelWeights, TrainedModelBundle } from '../src/ai/agents/mlModelTypes';
import {
  MetrasonGame,
  createRng,
  generateRandomCaps,
  getGameOutcome,
  totalPyramidSlots,
} from '../src/game/metrasonGame';

const DATA_DIR = path.resolve(process.cwd(), 'src/data');

interface Sample {
  gameId: number;
  x: number[];
  /** +1 win, 0 draw, -1 loss from perspective of sample player */
  yVal: number;
  /** 1 win, 0.5 draw, 0 loss */
  yWin: number;
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    const tmp = M[col];
    M[col] = M[pivot];
    M[pivot] = tmp;

    const div = Math.abs(M[col][col]) < 1e-12 ? 1e-12 : M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

function computeStats(samples: Sample[]): { means: number[]; stds: number[] } {
  const means = new Array(NUM_FEATURES).fill(0);
  const stds = new Array(NUM_FEATURES).fill(0);
  const n = samples.length || 1;
  for (const s of samples) {
    for (let i = 0; i < NUM_FEATURES; i++) means[i] += s.x[i];
  }
  for (let i = 0; i < NUM_FEATURES; i++) means[i] /= n;
  for (const s of samples) {
    for (let i = 0; i < NUM_FEATURES; i++) {
      const d = s.x[i] - means[i];
      stds[i] += d * d;
    }
  }
  for (let i = 0; i < NUM_FEATURES; i++) {
    stds[i] = Math.sqrt(stds[i] / n);
    if (stds[i] < 1e-8) stds[i] = 1;
  }
  return { means, stds };
}

function standardize(x: number[], means: number[], stds: number[]): number[] {
  return x.map((v, i) => (v - means[i]) / stds[i]);
}

function trainRidge(train: Sample[], lambda = 12): LinearModelWeights {
  const { means, stds } = computeStats(train);
  const d = NUM_FEATURES;
  const XtX = Array.from({ length: d }, () => new Array(d).fill(0));
  const Xty = new Array(d).fill(0);
  let yMean = 0;
  for (const s of train) yMean += s.yVal;
  yMean /= Math.max(1, train.length);

  for (const s of train) {
    const z = standardize(s.x, means, stds);
    const y = s.yVal - yMean;
    for (let i = 0; i < d; i++) {
      Xty[i] += z[i] * y;
      for (let j = i; j < d; j++) XtX[i][j] += z[i] * z[j];
    }
  }
  for (let i = 0; i < d; i++) {
    XtX[i][i] += lambda;
    for (let j = 0; j < i; j++) XtX[i][j] = XtX[j][i];
  }

  const weights = solveLinearSystem(XtX, Xty);

  return {
    name: 'Ridge Regression (λ=12)',
    task: 'ridge-value',
    featureKeys: FEATURE_META.map((f) => f.key),
    means,
    stds,
    weights,
    bias: yMean,
    metrics: { trainSize: train.length, valSize: 0 },
  };
}

function evalRidge(model: LinearModelWeights, samples: Sample[]) {
  let yMean = 0;
  for (const s of samples) yMean += s.yVal;
  yMean /= Math.max(1, samples.length);

  let sse = 0;
  let sst = 0;
  let sae = 0;
  for (const s of samples) {
    let pred = model.bias;
    for (let i = 0; i < NUM_FEATURES; i++) {
      pred += model.weights[i] * ((s.x[i] - model.means[i]) / model.stds[i]);
    }
    const err = pred - s.yVal;
    sse += err * err;
    sae += Math.abs(err);
    sst += (s.yVal - yMean) * (s.yVal - yMean);
  }
  const n = Math.max(1, samples.length);
  return {
    mse: sse / n,
    mae: sae / n,
    r2: sst > 1e-12 ? 1 - sse / sst : 0,
  };
}

function sigmoid(z: number): number {
  if (z > 30) return 1;
  if (z < -30) return 0;
  return 1 / (1 + Math.exp(-z));
}

function trainLogistic(train: Sample[], epochs = 45, lr0 = 0.08, l2 = 0.002): LinearModelWeights {
  const { means, stds } = computeStats(train);
  const d = NUM_FEATURES;
  const weights = new Array(d).fill(0);
  let bias = 0;

  // Pre-standardize for fast epochs
  const Z = train.map((s) => ({
    z: standardize(s.x, means, stds),
    y: s.yWin,
  }));

  const rng = createRng(4242);
  const batchSize = 256;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const lr = lr0 * (0.5 * (1 + Math.cos((Math.PI * epoch) / epochs)));
    // Shuffle indices
    for (let i = Z.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = Z[i];
      Z[i] = Z[j];
      Z[j] = tmp;
    }

    for (let start = 0; start < Z.length; start += batchSize) {
      const end = Math.min(Z.length, start + batchSize);
      const count = end - start;
      const gradW = new Array(d).fill(0);
      let gradB = 0;
      for (let k = start; k < end; k++) {
        const { z, y } = Z[k];
        let dot = bias;
        for (let i = 0; i < d; i++) dot += weights[i] * z[i];
        const err = sigmoid(dot) - y;
        gradB += err;
        for (let i = 0; i < d; i++) gradW[i] += err * z[i];
      }
      bias -= (lr * gradB) / count;
      for (let i = 0; i < d; i++) {
        weights[i] -= lr * (gradW[i] / count + l2 * weights[i]);
      }
    }
  }

  return {
    name: 'Logistic Regression (L2)',
    task: 'logistic-winprob',
    featureKeys: FEATURE_META.map((f) => f.key),
    means,
    stds,
    weights,
    bias,
    metrics: { trainSize: train.length, valSize: 0 },
  };
}

function evalLogistic(model: LinearModelWeights, samples: Sample[]) {
  let correct = 0;
  let totalBinary = 0;
  let logLoss = 0;
  let brier = 0;
  const bins = Array.from({ length: 10 }, () => ({ sumP: 0, sumY: 0, count: 0 }));

  for (const s of samples) {
    let dot = model.bias;
    for (let i = 0; i < NUM_FEATURES; i++) {
      dot += model.weights[i] * ((s.x[i] - model.means[i]) / model.stds[i]);
    }
    const p = Math.min(1 - 1e-6, Math.max(1e-6, sigmoid(dot)));
    logLoss += -(s.yWin * Math.log(p) + (1 - s.yWin) * Math.log(1 - p));
    brier += (p - s.yWin) * (p - s.yWin);
    if (s.yWin !== 0.5) {
      totalBinary += 1;
      if ((p >= 0.5 ? 1 : 0) === s.yWin) correct += 1;
    }
    const bi = Math.min(9, Math.floor(p * 10));
    bins[bi].sumP += p;
    bins[bi].sumY += s.yWin;
    bins[bi].count += 1;
  }

  const n = Math.max(1, samples.length);
  return {
    accuracy: totalBinary > 0 ? correct / totalBinary : 0,
    logLoss: logLoss / n,
    brierScore: brier / n,
    calibration: bins
      .map((b, i) => ({
        bin: `${i * 10}-${(i + 1) * 10}%`,
        predicted: b.count > 0 ? Number((b.sumP / b.count).toFixed(3)) : (i + 0.5) / 10,
        actual: b.count > 0 ? Number((b.sumY / b.count).toFixed(3)) : 0,
        count: b.count,
      }))
      .filter((b) => b.count > 0),
  };
}

function runSingleGame(
  baseSize: number,
  agent0: AgentId,
  agent1: AgentId,
  seed: number,
  firstPlayer: PlayerId,
  options: {
    depth?: number;
    models?: TrainedModelBundle;
    recordSamples?: Sample[];
    gameId?: number;
    sampleRate?: number;
    branchingLog?: number[][];
    useCaps?: boolean;
  } = {}
) {
  const rng = createRng(seed);
  const game = new MetrasonGame({
    baseSize,
    firstPlayer,
    seed,
    initialCaps: options.useCaps === false ? [] : generateRandomCaps(baseSize, seed),
    maxConsecutiveCapMoves: 10,
  });

  let state = game.getInitialState();
  const capturedStates: Array<{ x0: number[]; x1: number[] }> = [];
  const sampleRate = options.sampleRate ?? 0.35;
  const maxTurns = totalPyramidSlots(baseSize) + 28;

  while (!game.isTerminal(state) && state.turnCount < maxTurns) {
    if (options.branchingLog) {
      const legalCount = game.getLegalActions(state).length;
      if (!options.branchingLog[state.turnCount]) options.branchingLog[state.turnCount] = [];
      options.branchingLog[state.turnCount].push(legalCount);
    }

    if (options.recordSamples && state.turnCount >= 2 && rng() < sampleRate) {
      capturedStates.push({
        x0: extractFeatures(state, 0),
        x1: extractFeatures(state, 1),
      });
    }

    const activeAgent = state.currentPlayer === 0 ? agent0 : agent1;
    const dec = chooseAgentAction(activeAgent, game, state, {
      depth: options.depth ?? 2,
      models: options.models,
      rng,
      maxNodes: 9000,
    });
    if (!dec.action) break;
    state = game.applyAction(state, dec.action);
  }

  const outcome = getGameOutcome(state);

  if (options.recordSamples && options.gameId !== undefined) {
    const y0 = outcome.winner === 'draw' ? 0 : outcome.winner === 0 ? 1 : -1;
    const w0 = outcome.winner === 'draw' ? 0.5 : outcome.winner === 0 ? 1 : 0;
    for (const cs of capturedStates) {
      // Symmetrically add both player perspectives (zero-sum augmentation!)
      options.recordSamples.push({ gameId: options.gameId, x: cs.x0, yVal: y0, yWin: w0 });
      options.recordSamples.push({ gameId: options.gameId, x: cs.x1, yVal: -y0, yWin: 1 - w0 });
    }
  }

  return { outcome, turns: state.turnCount };
}

function main() {
  const t0 = Date.now();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  console.log('=== Metrason AI Scientific Experiment Pipeline ===\n');

  // -------------------------------------------------------------------------
  // 1. Self-Play Dataset Generation & Branching Factor Logging
  // -------------------------------------------------------------------------
  console.log('1) Generating self-play dataset (2,440 games across N=11,13,15)...');
  const allSamples: Sample[] = [];
  const branchingLogN15: number[][] = [];
  let gameId = 0;

  const pairings: Array<[AgentId, AgentId, number, number, number]> = [
    ['random', 'random', 320, 11, 1],
    ['greedy', 'random', 320, 11, 1],
    ['greedy', 'greedy', 320, 11, 1],
    ['heuristic-ab', 'greedy', 200, 11, 1],
    ['heuristic-ab', 'heuristic-ab', 180, 11, 1],
    ['random', 'random', 200, 13, 1],
    ['greedy', 'greedy', 260, 13, 1],
    ['heuristic-ab', 'greedy', 140, 13, 1],
    ['random', 'random', 160, 15, 1],
    ['greedy', 'random', 160, 15, 1],
    ['greedy', 'greedy', 180, 15, 1],
  ];

  const datasetStats = { totalGames: 0, capWins: 0, heightWins: 0, draws: 0 };

  for (const [a0, a1, count, base, depth] of pairings) {
    for (let i = 0; i < count; i++) {
      const seed = 10000 + gameId * 37;
      const firstPlayer = (i % 2) as PlayerId;
      const res = runSingleGame(base, i % 2 === 0 ? a0 : a1, i % 2 === 0 ? a1 : a0, seed, firstPlayer, {
        depth,
        recordSamples: allSamples,
        gameId,
        sampleRate: base === 15 ? 0.16 : 0.24,
        branchingLog: base === 15 && a0 === 'greedy' && a1 === 'greedy' ? branchingLogN15 : undefined,
      });
      datasetStats.totalGames += 1;
      if (res.outcome.reason === 'THREE_CAPS') datasetStats.capWins += 1;
      else if (res.outcome.winner === 'draw') datasetStats.draws += 1;
      else datasetStats.heightWins += 1;
      gameId += 1;
    }
  }

  // Strict stratified game-level 80/20 train/validation split (shuffled IDs, zero leakage!)
  const splitRng = createRng(2026);
  const allGameIds = Array.from({ length: gameId }, (_, i) => i);
  for (let i = allGameIds.length - 1; i > 0; i--) {
    const j = Math.floor(splitRng() * (i + 1));
    const tmp = allGameIds[i];
    allGameIds[i] = allGameIds[j];
    allGameIds[j] = tmp;
  }
  const valGameSet = new Set(allGameIds.slice(0, Math.floor(gameId * 0.2)));
  const trainAll = allSamples.filter((s) => !valGameSet.has(s.gameId));
  const valAll = allSamples.filter((s) => valGameSet.has(s.gameId));
  console.log(
    `   Collected ${datasetStats.totalGames} games -> ${allSamples.length} state samples (Train: ${trainAll.length}, Val: ${valAll.length})`
  );

  // -------------------------------------------------------------------------
  // 2. Train Ridge & Logistic Regression + Learning Curve
  // -------------------------------------------------------------------------
  console.log('2) Training Ridge & Logistic Regression models + Learning Curve...');
  const ridgeModel = trainRidge(trainAll, 14);
  const ridgeVal = evalRidge(ridgeModel, valAll);
  ridgeModel.metrics = {
    trainSize: trainAll.length,
    valSize: valAll.length,
    r2: Number(ridgeVal.r2.toFixed(4)),
    mse: Number(ridgeVal.mse.toFixed(4)),
    mae: Number(ridgeVal.mae.toFixed(4)),
  };

  const logisticModel = trainLogistic(trainAll, 50, 0.09, 0.002);
  const logVal = evalLogistic(logisticModel, valAll);
  logisticModel.metrics = {
    trainSize: trainAll.length,
    valSize: valAll.length,
    accuracy: Number(logVal.accuracy.toFixed(4)),
    logLoss: Number(logVal.logLoss.toFixed(4)),
    brierScore: Number(logVal.brierScore.toFixed(4)),
  };

  const curveSizes = [500, 1500, 3500, 7000, 14000, trainAll.length].filter(
    (s, i, arr) => s <= trainAll.length && arr.indexOf(s) === i
  );
  const learningCurve = curveSizes.map((sz) => {
    const sub = trainAll.slice(0, sz);
    const rm = trainRidge(sub, 14);
    const rTr = evalRidge(rm, sub);
    const rVa = evalRidge(rm, valAll);
    const lm = trainLogistic(sub, 32, 0.09, 0.002);
    const lVa = evalLogistic(lm, valAll);
    return {
      samples: sz,
      ridgeTrainR2: Number(rTr.r2.toFixed(4)),
      ridgeValR2: Number(rVa.r2.toFixed(4)),
      ridgeValMse: Number(rVa.mse.toFixed(4)),
      logisticValAcc: Number(lVa.accuracy.toFixed(4)),
    };
  });

  const modelBundle: TrainedModelBundle = {
    generatedAt: new Date().toISOString(),
    totalGames: datasetStats.totalGames,
    totalStates: allSamples.length,
    ridge: ridgeModel,
    logistic: logisticModel,
    learningCurve,
    calibration: logVal.calibration,
    featureImportance: FEATURE_META.map((f, i) => ({
      key: f.key,
      label: f.label,
      ridgeWeight: Number(ridgeModel.weights[i].toFixed(4)),
      logisticWeight: Number(logisticModel.weights[i].toFixed(4)),
    })).sort((a, b) => Math.abs(b.logisticWeight) - Math.abs(a.logisticWeight)),
  };

  console.log(
    `   Ridge Val R²=${ridgeModel.metrics.r2}, MSE=${ridgeModel.metrics.mse} | Logistic Val Acc=${(
      (logisticModel.metrics.accuracy ?? 0) * 100
    ).toFixed(1)}%, Brier=${logisticModel.metrics.brierScore}`
  );

  // -------------------------------------------------------------------------
  // 3. Search Algorithm Benchmark (Minimax vs Alpha-Beta variants)
  // -------------------------------------------------------------------------
  console.log('3) Benchmarking Minimax vs Alpha-Beta Pruning...');
  const benchConfigs = [
    { label: 'Base 7 · d=2', baseSize: 7, depth: 2 },
    { label: 'Base 7 · d=3', baseSize: 7, depth: 3 },
    { label: 'Base 11 · d=2', baseSize: 11, depth: 2 },
    { label: 'Base 11 · d=3', baseSize: 11, depth: 3 },
    { label: 'Base 15 · d=2', baseSize: 15, depth: 2 },
    { label: 'Base 15 · d=3', baseSize: 15, depth: 3 },
  ];

  const searchBenchmarks = benchConfigs.map((cfg) => {
    const samples = 5;
    let mmNodes = 0, mmMs = 0;
    let abNodes = 0, abPruned = 0, abMs = 0;
    let aboNodes = 0, aboPruned = 0, aboMs = 0;
    let abttNodes = 0, abttPruned = 0, abttHits = 0, abttMs = 0;
    let exactValueMatches = 0;

    for (let i = 0; i < samples; i++) {
      const seed = 777 + i * 101 + cfg.baseSize * 13;
      const g = new MetrasonGame({ baseSize: cfg.baseSize, firstPlayer: 0, seed });
      let s = g.getInitialState();
      // Advance a few greedy plies so boards represent realistic mid-opening states
      const rng = createRng(seed);
      for (let p = 0; p < 4 && !g.isTerminal(s); p++) {
        const d = chooseAgentAction('greedy', g, s, { rng });
        if (d.action) s = g.applyAction(s, d.action);
      }

      const mm = minimaxSearch(g, s, { maxDepth: cfg.depth, evaluate: heuristicEvaluate, recordRootScores: false });
      const ab = alphaBetaSearch(g, s, { maxDepth: cfg.depth, evaluate: heuristicEvaluate, recordRootScores: false });
      const abo = alphaBetaSearch(g, s, {
        maxDepth: cfg.depth,
        evaluate: heuristicEvaluate,
        orderScore: metrasonMoveOrder,
        recordRootScores: false,
      });
      const abtt = alphaBetaSearch(g, s, {
        maxDepth: cfg.depth,
        evaluate: heuristicEvaluate,
        orderScore: metrasonMoveOrder,
        useTranspositionTable: true,
        recordRootScores: false,
      });

      mmNodes += mm.nodesExpanded;
      mmMs += mm.elapsedMs;
      abNodes += ab.nodesExpanded;
      abPruned += ab.nodesPruned;
      abMs += ab.elapsedMs;
      aboNodes += abo.nodesExpanded;
      aboPruned += abo.nodesPruned;
      aboMs += abo.elapsedMs;
      abttNodes += abtt.nodesExpanded;
      abttPruned += abtt.nodesPruned;
      abttHits += abtt.transpositionHits;
      abttMs += abtt.elapsedMs;
      if (Math.abs(mm.value - ab.value) < 1e-6 && Math.abs(mm.value - abo.value) < 1e-6) {
        exactValueMatches += 1;
      }
    }

    const avg = (x: number) => Math.round(x / samples);
    const avgMs = (x: number) => Number((x / samples).toFixed(2));
    const reductionPct = (nodes: number) =>
      Number(((1 - nodes / Math.max(1, mmNodes)) * 100).toFixed(1));

    return {
      label: cfg.label,
      baseSize: cfg.baseSize,
      depth: cfg.depth,
      minimaxNodes: avg(mmNodes),
      minimaxMs: avgMs(mmMs),
      abNodes: avg(abNodes),
      abPruned: avg(abPruned),
      abMs: avgMs(abMs),
      abReductionPct: reductionPct(abNodes),
      abOrderedNodes: avg(aboNodes),
      abOrderedPruned: avg(aboPruned),
      abOrderedMs: avgMs(aboMs),
      abOrderedReductionPct: reductionPct(aboNodes),
      abTTNodes: avg(abttNodes),
      abTTPruned: avg(abttPruned),
      abTTHits: avg(abttHits),
      abTTMs: avgMs(abttMs),
      abTTReductionPct: reductionPct(abttNodes),
      speedupX: Number((mmMs / Math.max(0.01, abttMs)).toFixed(1)),
      exactMatches: `${exactValueMatches}/${samples}`,
    };
  });

  // -------------------------------------------------------------------------
  // 4. Branching Factor Decay Curve (N = 15)
  // -------------------------------------------------------------------------
  const branchingDecay = [];
  for (let turn = 0; turn < branchingLogN15.length; turn += 5) {
    const arr = branchingLogN15[turn];
    if (!arr || arr.length === 0) continue;
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    const max = Math.max(...arr);
    const min = Math.min(...arr);
    branchingDecay.push({
      ply: turn,
      avgActions: Number(mean.toFixed(1)),
      minActions: min,
      maxActions: max,
    });
  }

  // -------------------------------------------------------------------------
  // 5. Pyramid Parity Study (Odd vs Even Base Sizes, No Caps vs With Caps)
  // -------------------------------------------------------------------------
  console.log('4) Running Pyramid Parity Study (N=5..15, No Caps vs With 3 Caps)...');
  const parityStudy = [];
  for (let N = 5; N <= 15; N++) {
    const totalBricks = totalPyramidSlots(N);
    const noCapGames = 80;
    let p1NoCap = 0, p2NoCap = 0, drawNoCap = 0;
    for (let i = 0; i < noCapGames; i++) {
      const r = runSingleGame(N, 'greedy', 'greedy', 5000 + N * 97 + i * 19, 0, { useCaps: false });
      if (r.outcome.winner === 0) p1NoCap += 1;
      else if (r.outcome.winner === 1) p2NoCap += 1;
      else drawNoCap += 1;
    }

    const withCapGames = 100;
    let p1Caps = 0, p2Caps = 0, drawCaps = 0, capWins = 0;
    for (let i = 0; i < withCapGames; i++) {
      const r = runSingleGame(N, 'greedy', 'greedy', 9000 + N * 131 + i * 29, 0, { useCaps: true });
      if (r.outcome.winner === 0) p1Caps += 1;
      else if (r.outcome.winner === 1) p2Caps += 1;
      else drawCaps += 1;
      if (r.outcome.reason === 'THREE_CAPS') capWins += 1;
    }

    parityStudy.push({
      baseSize: N,
      totalBricks,
      parity: totalBricks % 2 === 1 ? 'Odd' : 'Even',
      theoreticalNoCapWinner: totalBricks % 2 === 1 ? 'P1' : 'P2',
      noCapP1Rate: Number(((p1NoCap / noCapGames) * 100).toFixed(1)),
      noCapP2Rate: Number(((p2NoCap / noCapGames) * 100).toFixed(1)),
      noCapDrawRate: Number(((drawNoCap / noCapGames) * 100).toFixed(1)),
      withCapP1Rate: Number(((p1Caps / withCapGames) * 100).toFixed(1)),
      withCapP2Rate: Number(((p2Caps / withCapGames) * 100).toFixed(1)),
      withCapDrawRate: Number(((drawCaps / withCapGames) * 100).toFixed(1)),
      capWinSharePct: Number(((capWins / withCapGames) * 100).toFixed(1)),
    });
  }

  // -------------------------------------------------------------------------
  // 6. Round-Robin AI Agent Arena Tournament (N = 11 for fast rich AB play)
  // -------------------------------------------------------------------------
  console.log('5) Running Round-Robin AI Agent Tournament...');
  const arenaAgents: AgentId[] = ['random', 'greedy', 'smart-greedy', 'heuristic-ab', 'ml-ridge-ab', 'ml-logistic-ab'];
  const gamesPerPair = 32; // 16 as P1 + 16 as P2 = 480 total tournament games

  const stats: Record<
    string,
    {
      wins: number;
      losses: number;
      draws: number;
      games: number;
      capWins: number;
      heightWins: number;
      totalTurns: number;
      elo: number;
      vs: Record<string, { w: number; d: number; l: number }>;
    }
  > = {};

  for (const a of arenaAgents) {
    stats[a] = {
      wins: 0,
      losses: 0,
      draws: 0,
      games: 0,
      capWins: 0,
      heightWins: 0,
      totalTurns: 0,
      elo: 1500,
      vs: {},
    };
    for (const b of arenaAgents) {
      stats[a].vs[b] = { w: 0, d: 0, l: 0 };
    }
  }

  const K = 24;
  let tSeed = 33333;
  for (let i = 0; i < arenaAgents.length; i++) {
    for (let j = i + 1; j < arenaAgents.length; j++) {
      const A = arenaAgents[i];
      const B = arenaAgents[j];
      for (let g = 0; g < gamesPerPair; g++) {
        tSeed += 41;
        const p0 = g % 2 === 0 ? A : B;
        const p1 = g % 2 === 0 ? B : A;
        const res = runSingleGame(11, p0, p1, tSeed, 0, {
          depth: 2,
          models: modelBundle,
        });

        stats[p0].games += 1;
        stats[p1].games += 1;
        stats[p0].totalTurns += res.turns;
        stats[p1].totalTurns += res.turns;

        let score0 = 0.5;
        if (res.outcome.winner === 0) {
          score0 = 1;
          stats[p0].wins += 1;
          stats[p1].losses += 1;
          stats[p0].vs[p1].w += 1;
          stats[p1].vs[p0].l += 1;
          if (res.outcome.reason === 'THREE_CAPS') stats[p0].capWins += 1;
          else stats[p0].heightWins += 1;
        } else if (res.outcome.winner === 1) {
          score0 = 0;
          stats[p1].wins += 1;
          stats[p0].losses += 1;
          stats[p1].vs[p0].w += 1;
          stats[p0].vs[p1].l += 1;
          if (res.outcome.reason === 'THREE_CAPS') stats[p1].capWins += 1;
          else stats[p1].heightWins += 1;
        } else {
          stats[p0].draws += 1;
          stats[p1].draws += 1;
          stats[p0].vs[p1].d += 1;
          stats[p1].vs[p0].d += 1;
        }

        const expected0 = 1 / (1 + Math.pow(10, (stats[p1].elo - stats[p0].elo) / 400));
        stats[p0].elo += K * (score0 - expected0);
        stats[p1].elo += K * (1 - score0 - (1 - expected0));
      }
    }
  }

  const tournamentLeaderboard = arenaAgents
    .map((id) => {
      const s = stats[id];
      const meta = AGENT_CATALOG.find((a) => a.id === id)!;
      return {
        id,
        name: meta.name,
        shortName: meta.shortName,
        color: meta.color,
        games: s.games,
        wins: s.wins,
        draws: s.draws,
        losses: s.losses,
        winRate: Number(((s.wins / Math.max(1, s.games)) * 100).toFixed(1)),
        scoreRate: Number((((s.wins + 0.5 * s.draws) / Math.max(1, s.games)) * 100).toFixed(1)),
        capWins: s.capWins,
        heightWins: s.heightWins,
        avgTurns: Number((s.totalTurns / Math.max(1, s.games)).toFixed(1)),
        elo: Math.round(s.elo),
        vs: s.vs,
      };
    })
    .sort((a, b) => b.elo - a.elo);

  const experimentResults = {
    generatedAt: new Date().toISOString(),
    durationSec: Number(((Date.now() - t0) / 1000).toFixed(1)),
    datasetStats: {
      ...datasetStats,
      totalSamples: allSamples.length,
      trainSamples: trainAll.length,
      valSamples: valAll.length,
      capWinPct: Number(((datasetStats.capWins / datasetStats.totalGames) * 100).toFixed(1)),
      heightWinPct: Number(((datasetStats.heightWins / datasetStats.totalGames) * 100).toFixed(1)),
      drawPct: Number(((datasetStats.draws / datasetStats.totalGames) * 100).toFixed(1)),
    },
    searchBenchmarks,
    branchingDecay,
    parityStudy,
    tournament: {
      baseSize: 11,
      depth: 2,
      gamesPerPair,
      totalGames: (arenaAgents.length * (arenaAgents.length - 1) * gamesPerPair) / 2,
      leaderboard: tournamentLeaderboard,
    },
    winReasonsDistribution: [
      { name: 'Peak Height', value: datasetStats.heightWins, pct: Number(((datasetStats.heightWins / datasetStats.totalGames) * 100).toFixed(1)) },
      { name: '3-Cap Capture', value: datasetStats.capWins, pct: Number(((datasetStats.capWins / datasetStats.totalGames) * 100).toFixed(1)) },
      { name: 'Draw (Tie Row)', value: datasetStats.draws, pct: Number(((datasetStats.draws / datasetStats.totalGames) * 100).toFixed(1)) },
    ],
  };

  fs.writeFileSync(path.join(DATA_DIR, 'mlModel.json'), JSON.stringify(modelBundle, null, 2));
  fs.writeFileSync(
    path.join(DATA_DIR, 'experimentResults.json'),
    JSON.stringify(experimentResults, null, 2)
  );

  console.log('\n=== Tournament Leaderboard ===');
  for (const r of tournamentLeaderboard) {
    console.log(
      `  ${r.shortName.padEnd(11)} Elo ${String(r.elo).padStart(4)} | W:${String(r.wins).padStart(2)} D:${String(
        r.draws
      ).padStart(2)} L:${String(r.losses).padStart(2)} | Win% ${r.winRate}%`
    );
  }
  console.log(`\nDone in ${experimentResults.durationSec}s! Saved mlModel.json & experimentResults.json.`);
}

main();
