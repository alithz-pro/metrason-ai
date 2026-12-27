import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Award,
  BarChart3,
  Brain,
  Code2,
  Cpu,
  FlaskConical,
  Layers,
  Play,
  TrendingDown,
  Zap,
} from 'lucide-react';
import type { TrainedModelBundle } from '../ai/agents/mlModelTypes';
import type { ExperimentResults } from '../data/types';
import { alphaBetaSearch } from '../ai/core/alphaBeta';
import { minimaxSearch } from '../ai/core/minimax';
import { heuristicEvaluate, metrasonMoveOrder } from '../ai/agents/heuristics';
import { MetrasonGame } from '../game/metrasonGame';
import { THEMES, type ThemeId } from '../themes/themes';

interface ScientificLabProps {
  themeId: ThemeId;
  results: ExperimentResults;
  models: TrainedModelBundle;
}

type LabTab = 'overview' | 'search' | 'tournament' | 'ml';

const PIE_COLORS = ['#f59e0b', '#06b6d4', '#8b5cf6'];

export const ScientificLab: React.FC<ScientificLabProps> = ({
  themeId,
  results,
  models,
}) => {
  const theme = THEMES[themeId];
  const [tab, setTab] = useState<LabTab>('overview');

  // Live in-browser benchmark runner state
  const [liveBase, setLiveBase] = useState(7);
  const [liveDepth, setLiveDepth] = useState(2);
  const [liveResult, setLiveResult] = useState<{
    mmNodes: number;
    mmMs: number;
    abNodes: number;
    abPruned: number;
    abMs: number;
    abTTNodes: number;
    abTTMs: number;
    abTTHits: number;
    valMatch: boolean;
    value: number;
  } | null>(null);

  const runLiveBenchmark = () => {
    const g = new MetrasonGame({ baseSize: liveBase, firstPlayer: 0, seed: Date.now() % 100000 });
    const s = g.getInitialState();
    const mm = minimaxSearch(g, s, { maxDepth: liveDepth, evaluate: heuristicEvaluate, recordRootScores: false });
    const ab = alphaBetaSearch(g, s, { maxDepth: liveDepth, evaluate: heuristicEvaluate, recordRootScores: false });
    const abtt = alphaBetaSearch(g, s, {
      maxDepth: liveDepth,
      evaluate: heuristicEvaluate,
      orderScore: metrasonMoveOrder,
      useTranspositionTable: true,
      recordRootScores: false,
    });
    setLiveResult({
      mmNodes: mm.nodesExpanded,
      mmMs: Number(mm.elapsedMs.toFixed(2)),
      abNodes: ab.nodesExpanded,
      abPruned: ab.nodesPruned,
      abMs: Number(ab.elapsedMs.toFixed(2)),
      abTTNodes: abtt.nodesExpanded,
      abTTMs: Number(abtt.elapsedMs.toFixed(2)),
      abTTHits: abtt.transpositionHits,
      valMatch: Math.abs(mm.value - abtt.value) < 1e-6,
      value: abtt.value,
    });
  };

  const peakReduction = useMemo(() => {
    return Math.max(...results.searchBenchmarks.map((r) => r.abTTReductionPct), 0);
  }, [results.searchBenchmarks]);

  const topAgent = results.tournament.leaderboard[0];

  const cardStyle: React.CSSProperties = {
    background: theme.surface,
    borderColor: theme.border,
    color: theme.textPrimary,
  };

  const tooltipStyle = {
    backgroundColor: theme.isDark ? '#0f172a' : '#ffffff',
    border: `1px solid ${theme.border}`,
    borderRadius: 12,
    fontSize: 12,
    color: theme.textPrimary,
  };

  const tickColor = theme.isDark ? '#cbd5e1' : '#334155';

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 pb-12 pt-4 sm:px-6">
      {/* Hero Banner */}
      <div
        className="overflow-hidden rounded-3xl border p-6 backdrop-blur-md"
        style={cardStyle}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div
              className="mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ background: theme.accentSoft, color: theme.accent }}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              AI Course Project 3 — Empirical Research Lab
            </div>
            <h1 className={`text-2xl font-extrabold sm:text-3xl ${theme.displayFontClass}`}>
              Algorithms, Benchmarks &amp; ML Evaluation Analysis
            </h1>
            <p className="mt-2 text-sm opacity-80">
              All metrics below are computed directly from our reproducible self-play pipeline (
              <code className="font-mono-code rounded px-1 py-0.5 text-xs" style={{ background: theme.accentSoft }}>
                scripts/run-experiments.ts
              </code>
              ) with strict game-level train/validation splits — zero synthetic or mock data.
            </p>
          </div>

          <div className="text-right text-xs opacity-70">
            <div>Pipeline runtime: <strong>{results.durationSec}s</strong></div>
            <div>Models loaded live in-browser</div>
          </div>
        </div>

        {/* KPI Infographic Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { icon: Layers, label: 'Self-Play Games', value: results.datasetStats.totalGames.toLocaleString(), sub: `${results.datasetStats.totalSamples.toLocaleString()} state vectors` },
            { icon: Zap, label: 'Peak AB Pruning', value: `${peakReduction}%`, sub: 'vs. unpruned Minimax' },
            { icon: Award, label: 'Champion Agent', value: topAgent?.shortName ?? 'AB', sub: `Elo ${topAgent?.elo ?? 1500} (${topAgent?.winRate ?? 0}% W)` },
            { icon: Brain, label: 'ML Logistic Acc', value: `${((models.logistic.metrics.accuracy ?? 0) * 100).toFixed(1)}%`, sub: `Brier ${models.logistic.metrics.brierScore}` },
            { icon: Activity, label: 'Ridge Val R²', value: String(models.ridge.metrics.r2 ?? 0), sub: `MSE ${models.ridge.metrics.mse}` },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border p-3.5"
              style={{
                borderColor: theme.border,
                background: theme.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.65)',
              }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold opacity-75">
                <kpi.icon className="h-3.5 w-3.5" style={{ color: theme.accent }} />
                {kpi.label}
              </div>
              <div className="mt-1 text-xl font-extrabold">{kpi.value}</div>
              <div className="text-[11px] opacity-65">{kpi.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'overview', label: 'Architecture & Algorithms', icon: Code2 },
            { id: 'search', label: 'Search Benchmarks', icon: BarChart3 },
            { id: 'tournament', label: 'Tournament & Parity', icon: Award },
            { id: 'ml', label: 'ML Evaluation Lab', icon: Brain },
          ] as Array<{ id: LabTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition hover:brightness-110"
              style={{
                borderColor: active ? theme.accent : theme.border,
                background: active ? theme.accent : theme.surface,
                color: active ? '#0f172a' : theme.textPrimary,
              }}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ARCHITECTURE & ALGORITHMS */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Abstract Architecture Infographic */}
          <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Cpu className="h-4 w-4" style={{ color: theme.accent }} />
              Clean Abstract Search Architecture
            </h2>
            <p className="mt-1.5 text-xs opacity-75">
              Zero domain logic lives inside <code>src/ai/core/</code>. Both Minimax and Alpha-Beta follow AIMA textbook pseudocode verbatim and communicate exclusively through the generic <code>Game&lt;TState, TAction&gt;</code> contract.
            </p>

            {/* Clean inline flow diagram */}
            <div className="mt-4 flex flex-col gap-2.5 text-xs">
              {[
                { title: 'Game<S, A> Interface', path: 'src/ai/core/game.ts', desc: 'getInitialState • getCurrentPlayer • getLegalActions • applyAction • isTerminal • getUtility' },
                { title: 'Textbook Minimax & Alpha-Beta', path: 'src/ai/core/{minimax,alphaBeta}.ts', desc: 'MAX-VALUE / MIN-VALUE recursion, α-β cutoffs, optional move ordering & transposition table' },
                { title: 'MetrasonGame Domain Engine', path: 'src/game/metrasonGame.ts', desc: 'Half-bond masonry • Inside/margin cap priority • Cap blocking • Endgame rescue / PASS' },
                { title: 'Evaluators & ML Models', path: 'src/ai/agents/*.ts + mlModel.json', desc: '12 anti-symmetric features → Hand-crafted heuristic, Ridge value model & Logistic win-prob model' },
              ].map((box, idx) => (
                <div
                  key={box.title}
                  className="relative rounded-2xl border p-3"
                  style={{
                    borderColor: theme.border,
                    background: theme.isDark ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.68)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">
                      <span className="mr-2 inline-block h-5 w-5 rounded-full text-center leading-5 text-[10px] font-extrabold text-slate-950" style={{ background: theme.accent }}>
                        {idx + 1}
                      </span>
                      {box.title}
                    </span>
                    <span className="font-mono-code text-[10px] opacity-65">{box.path}</span>
                  </div>
                  <p className="mt-1 pl-7 text-[11px] opacity-80">{box.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Live In-Browser Search Bench */}
          <div className="flex flex-col gap-4 rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Play className="h-4 w-4" style={{ color: theme.accent }} />
                Live In-Browser Alpha-Beta Verifier
              </h2>
              <p className="mt-1 text-xs opacity-75">
                Execute textbook Minimax, raw Alpha-Beta, and Alpha-Beta + Move Ordering + TT live in JavaScript right now on a freshly randomized board!
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-semibold opacity-75">Base Size</span>
                <select
                  value={liveBase}
                  onChange={(e) => setLiveBase(Number(e.target.value))}
                  className="rounded-xl border px-3 py-1.5 font-medium"
                  style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
                >
                  {[5, 7, 9, 11, 13].map((n) => (
                    <option key={n} value={n}>{n} bricks</option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-semibold opacity-75">Depth (ply)</span>
                <select
                  value={liveDepth}
                  onChange={(e) => setLiveDepth(Number(e.target.value))}
                  className="rounded-xl border px-3 py-1.5 font-medium"
                  style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
                >
                  <option value={1}>1 ply</option>
                  <option value={2}>2 ply</option>
                  <option value={3}>3 ply (wait ~0.5s)</option>
                </select>
              </label>

              <button
                onClick={runLiveBenchmark}
                className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110"
                style={{ background: theme.accent }}
              >
                <Zap className="h-3.5 w-3.5" /> Run Live Comparison
              </button>
            </div>

            {liveResult ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-2xl border p-3" style={{ borderColor: theme.border }}>
                  <div className="text-[11px] font-semibold text-rose-400">Textbook Minimax</div>
                  <div className="mt-1 font-mono-code text-lg font-bold">{liveResult.mmNodes.toLocaleString()}</div>
                  <div className="text-[11px] opacity-70">nodes • {liveResult.mmMs} ms</div>
                </div>
                <div className="rounded-2xl border p-3" style={{ borderColor: theme.border }}>
                  <div className="text-[11px] font-semibold text-amber-400">Alpha-Beta (Raw)</div>
                  <div className="mt-1 font-mono-code text-lg font-bold">{liveResult.abNodes.toLocaleString()}</div>
                  <div className="text-[11px] opacity-70">
                    -{((1 - liveResult.abNodes / Math.max(1, liveResult.mmNodes)) * 100).toFixed(1)}% • {liveResult.abMs} ms
                  </div>
                </div>
                <div className="rounded-2xl border p-3" style={{ borderColor: theme.accent }}>
                  <div className="text-[11px] font-semibold text-emerald-400">AB + Order + TT</div>
                  <div className="mt-1 font-mono-code text-lg font-bold">{liveResult.abTTNodes.toLocaleString()}</div>
                  <div className="text-[11px] opacity-70">
                    -{((1 - liveResult.abTTNodes / Math.max(1, liveResult.mmNodes)) * 100).toFixed(1)}% • {liveResult.abTTMs} ms
                  </div>
                </div>
                <div className="col-span-full rounded-xl px-3 py-2 text-[11px] font-semibold" style={{ background: theme.accentSoft, color: theme.accent }}>
                  Exact Value Check: {liveResult.valMatch ? 'IDENTICAL ✓' : 'MISMATCH'} (Eval = {liveResult.value.toFixed(2)}, TT Hits = {liveResult.abTTHits})
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed p-5 text-center text-xs opacity-65" style={{ borderColor: theme.border }}>
                Click <strong>Run Live Comparison</strong> to measure real pruning ratios in your browser right now.
              </div>
            )}

            {/* Textbook Pseudocode Card */}
            <pre
              className="font-mono-code overflow-x-auto rounded-2xl border p-3.5 text-[11px] leading-relaxed"
              style={{
                borderColor: theme.border,
                background: theme.isDark ? '#090d19' : '#f1f5f9',
                color: theme.isDark ? '#e2e8f0' : '#0f172a',
              }}
            >{`function ALPHA-BETA(game, state, α, β, depth):
  if game.isTerminal(state): return game.getUtility(state, MAX)
  if depth == depthLimit:    return EVALUATE(state, MAX)
  for action in ORDERED(game.getLegalActions(state)):
    v ← OPT(v, ALPHA-BETA(game, game.applyAction(state, action), α, β, d+1))
    if (isMax and v ≥ β) or (isMin and v ≤ α): break  // cutoff!
    update α (or β)
  return v`}</pre>
          </div>
        </div>
      )}

      {/* TAB 2: SEARCH BENCHMARKS */}
      {tab === 'search' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
              <h3 className="text-sm font-bold">Nodes Expanded: Minimax vs. Alpha-Beta Variants (Log Scale)</h3>
              <p className="mt-0.5 text-xs opacity-70">Lower is faster — every configuration yields identical root minimax values.</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={results.searchBenchmarks}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
                    <YAxis scale="log" domain={[10, 'auto']} tick={{ fill: tickColor, fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="minimaxNodes" name="Minimax" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="abNodes" name="Alpha-Beta" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="abOrderedNodes" name="AB + Ordering" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="abTTNodes" name="AB + Order + TT" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
              <h3 className="flex items-center gap-1.5 text-sm font-bold">
                <TrendingDown className="h-4 w-4 text-emerald-400" />
                Branching Factor Decay Over Game Plies (Base 15)
              </h3>
              <p className="mt-0.5 text-xs opacity-70">Empirically confirms that Metrason’s action space shrinks naturally as the pyramid rises.</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={results.branchingDecay}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis dataKey="ply" tick={{ fill: tickColor, fontSize: 11 }} label={{ value: 'Ply', position: 'insideBottomRight', offset: -4, fill: tickColor, fontSize: 11 }} />
                    <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="maxActions" name="Max Legal" stroke="#f59e0b" strokeDasharray="4 4" dot={false} />
                    <Line type="monotone" dataKey="avgActions" name="Avg Legal" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="minActions" name="Min Legal" stroke="#10b981" strokeDasharray="3 3" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Search Benchmark Data Table */}
          <div className="overflow-x-auto rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
            <h3 className="mb-3 text-sm font-bold">Benchmark Results Table (Averaged over 5 Seeded Mid-Openings)</h3>
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b opacity-75" style={{ borderColor: theme.border }}>
                  <th className="py-2 pr-3">Configuration</th>
                  <th className="py-2 pr-3 text-right">Minimax Nodes</th>
                  <th className="py-2 pr-3 text-right">AB Nodes</th>
                  <th className="py-2 pr-3 text-right">AB+Order</th>
                  <th className="py-2 pr-3 text-right">AB+Order+TT</th>
                  <th className="py-2 pr-3 text-right">Node Reduction</th>
                  <th className="py-2 pr-3 text-right">Speedup</th>
                  <th className="py-2 text-right">Exact Match</th>
                </tr>
              </thead>
              <tbody className="font-mono-code">
                {results.searchBenchmarks.map((r) => (
                  <tr key={r.label} className="border-b last:border-0" style={{ borderColor: theme.border }}>
                    <td className="py-2.5 pr-3 font-sans font-semibold">{r.label}</td>
                    <td className="py-2.5 pr-3 text-right">{r.minimaxNodes.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 text-right">{r.abNodes.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 text-right">{r.abOrderedNodes.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 text-right font-bold text-cyan-400">{r.abTTNodes.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 text-right font-bold text-emerald-400">-{r.abTTReductionPct}%</td>
                    <td className="py-2.5 pr-3 text-right">{r.speedupX}×</td>
                    <td className="py-2.5 text-right">{r.exactMatches}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TOURNAMENT & PARITY */}
      {tab === 'tournament' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-3xl border p-5 backdrop-blur-md lg:col-span-2" style={cardStyle}>
              <h3 className="text-sm font-bold">
                Round-Robin Arena Elo Ratings (Base {results.tournament.baseSize}, d={results.tournament.depth}, {results.tournament.totalGames} games)
              </h3>
              <p className="mt-0.5 text-xs opacity-70">Alternating first-player colors across seeded initial cap configurations.</p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={results.tournament.leaderboard} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis type="number" domain={[1300, 'auto']} tick={{ fill: tickColor, fontSize: 11 }} />
                    <YAxis type="category" dataKey="shortName" tick={{ fill: tickColor, fontSize: 11 }} width={86} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="elo" name="Elo Rating" radius={[0, 6, 6, 0]}>
                      {results.tournament.leaderboard.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
              <h3 className="text-sm font-bold">Win Condition Breakdown</h3>
              <p className="mt-0.5 text-xs opacity-70">{results.datasetStats.totalGames.toLocaleString()} self-play matches.</p>
              <div className="mt-2 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={results.winReasonsDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {results.winReasonsDistribution.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Parity Study Chart */}
          <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
            <h3 className="text-sm font-bold">
              Pyramid Parity Theory vs. Reality: First-Player Win Rate (N = 5 to 15)
            </h3>
            <p className="mt-0.5 text-xs opacity-70">
              Without caps, odd brick counts (<code className="font-mono-code">N(N+1)/2</code>) favor P1 and even counts favor P2. Adding 3 caps breaks strict parity through locking &amp; reserve tempo!
            </p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={results.parityStudy}>
                  <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                  <XAxis dataKey="baseSize" tick={{ fill: tickColor, fontSize: 11 }} label={{ value: 'Base Width N', position: 'insideBottomRight', offset: -4, fill: tickColor, fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: tickColor, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="noCapP1Rate" name="No Caps: P1 Win %" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="withCapP1Rate" name="With 3 Caps: P1 Win %" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="capWinSharePct" name="3-Cap Victory Share %" stroke="#ec4899" strokeDasharray="4 4" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Leaderboard Table */}
          <div className="overflow-x-auto rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
            <h3 className="mb-3 text-sm font-bold">Agent Tournament Leaderboard</h3>
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b opacity-75" style={{ borderColor: theme.border }}>
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 pr-3">Agent</th>
                  <th className="py-2 pr-3 text-right">Elo</th>
                  <th className="py-2 pr-3 text-right">W-D-L</th>
                  <th className="py-2 pr-3 text-right">Win %</th>
                  <th className="py-2 pr-3 text-right">Cap Wins</th>
                  <th className="py-2 pr-3 text-right">Height Wins</th>
                  <th className="py-2 text-right">Avg Plies</th>
                </tr>
              </thead>
              <tbody className="font-mono-code">
                {results.tournament.leaderboard.map((row, idx) => (
                  <tr key={row.id} className="border-b last:border-0" style={{ borderColor: theme.border }}>
                    <td className="py-2.5 pr-3 font-bold">#{idx + 1}</td>
                    <td className="py-2.5 pr-3 font-sans font-semibold">
                      <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: row.color }} />
                      {row.name}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-bold">{row.elo}</td>
                    <td className="py-2.5 pr-3 text-right">{row.wins}-{row.draws}-{row.losses}</td>
                    <td className="py-2.5 pr-3 text-right font-bold text-emerald-400">{row.winRate}%</td>
                    <td className="py-2.5 pr-3 text-right">{row.capWins}</td>
                    <td className="py-2.5 pr-3 text-right">{row.heightWins}</td>
                    <td className="py-2.5 text-right">{row.avgTurns}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: ML EVALUATION LAB */}
      {tab === 'ml' && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Feature Importance */}
            <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
              <h3 className="text-sm font-bold">Standardized Feature Weights (Ridge vs. Logistic)</h3>
              <p className="mt-0.5 text-xs opacity-70">Reveals exactly what the ML models discovered predicts winning Metrason positions.</p>
              <div className="mt-4 h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={models.featureImportance} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fill: tickColor, fontSize: 10 }} />
                    <YAxis type="category" dataKey="label" width={118} tick={{ fill: tickColor, fontSize: 10 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="logisticWeight" name="Logistic Weight" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="ridgeWeight" name="Ridge Weight" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Learning Curve */}
            <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
              <h3 className="text-sm font-bold">Model Learning Curve (Strict Game-Level Split)</h3>
              <p className="mt-0.5 text-xs opacity-70">Train vs. Validation R² and Logistic classification accuracy as self-play data grows.</p>
              <div className="mt-4 h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={models.learningCurve}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis dataKey="samples" tick={{ fill: tickColor, fontSize: 10 }} />
                    <YAxis domain={[0, 1]} tick={{ fill: tickColor, fontSize: 10 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="logisticValAcc" name="Logistic Val Acc" stroke="#06b6d4" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="ridgeTrainR2" name="Ridge Train R²" stroke="#8b5cf6" strokeDasharray="4 4" />
                    <Line type="monotone" dataKey="ridgeValR2" name="Ridge Val R²" stroke="#f59e0b" strokeWidth={2.2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Calibration Curve */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-3xl border p-5 backdrop-blur-md lg:col-span-2" style={cardStyle}>
              <h3 className="text-sm font-bold">Win-Probability Calibration (Reliability Curve)</h3>
              <p className="mt-0.5 text-xs opacity-70">Closer agreement between predicted probability and empirical win rate indicates well-calibrated probabilities.</p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={models.calibration}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis dataKey="bin" tick={{ fill: tickColor, fontSize: 10 }} />
                    <YAxis domain={[0, 1]} tick={{ fill: tickColor, fontSize: 10 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="actual" name="Actual Win Rate" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Line type="monotone" dataKey="predicted" name="Predicted Mean P(win)" stroke="#06b6d4" strokeWidth={2.5} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border p-5 backdrop-blur-md" style={cardStyle}>
              <h3 className="text-sm font-bold">Validation Summary</h3>
              <div className="mt-4 flex flex-col gap-3 text-xs">
                <div className="rounded-2xl border p-3" style={{ borderColor: theme.border }}>
                  <div className="font-bold text-purple-400">{models.ridge.name}</div>
                  <div className="mt-1.5 space-y-1 font-mono-code">
                    <div>R² Score: <strong>{models.ridge.metrics.r2}</strong></div>
                    <div>MSE: <strong>{models.ridge.metrics.mse}</strong></div>
                    <div>MAE: <strong>{models.ridge.metrics.mae}</strong></div>
                  </div>
                </div>
                <div className="rounded-2xl border p-3" style={{ borderColor: theme.border }}>
                  <div className="font-bold text-cyan-400">{models.logistic.name}</div>
                  <div className="mt-1.5 space-y-1 font-mono-code">
                    <div>Accuracy: <strong>{((models.logistic.metrics.accuracy ?? 0) * 100).toFixed(1)}%</strong></div>
                    <div>Log-Loss: <strong>{models.logistic.metrics.logLoss}</strong></div>
                    <div>Brier Score: <strong>{models.logistic.metrics.brierScore}</strong></div>
                  </div>
                </div>
                <div className="rounded-xl p-2.5 text-[11px] opacity-80" style={{ background: theme.accentSoft }}>
                  Train: {models.ridge.metrics.trainSize.toLocaleString()} vectors • Val: {models.ridge.metrics.valSize.toLocaleString()} vectors (zero-sum symmetric augmentation).
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
