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

  const peakReduction = useMemo(
    () => Math.max(...results.searchBenchmarks.map((r) => r.abTTReductionPct), 0),
    [results.searchBenchmarks]
  );
  const topAgent = results.tournament.leaderboard[0];

  const cardStyle: React.CSSProperties = {
    background: theme.surface,
    borderColor: theme.border,
    color: theme.textPrimary,
  };

  const tooltipStyle = {
    backgroundColor: theme.isDark ? '#0f172a' : '#ffffff',
    border: `1px solid ${theme.border}`,
    borderRadius: 10,
    fontSize: 11,
    color: theme.textPrimary,
  };

  const tickColor = theme.isDark ? '#cbd5e1' : '#334155';

  const kpis = [
    { icon: Layers, label: 'Games', value: results.datasetStats.totalGames.toLocaleString(), sub: `${Math.round(results.datasetStats.totalSamples / 1000)}k vectors` },
    { icon: Zap, label: 'Peak Prune', value: `${peakReduction}%`, sub: 'vs. Minimax' },
    { icon: Award, label: 'Top Agent', value: topAgent?.shortName ?? 'AB', sub: `Elo ${topAgent?.elo ?? 1500}` },
    { icon: Brain, label: 'LogReg Acc', value: `${((models.logistic.metrics.accuracy ?? 0) * 100).toFixed(1)}%`, sub: `Brier ${models.logistic.metrics.brierScore}` },
    { icon: Activity, label: 'Ridge R²', value: String(models.ridge.metrics.r2 ?? 0), sub: `MSE ${models.ridge.metrics.mse}` },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2.5 px-3 py-2.5 sm:px-5 lg:h-full lg:min-h-0 lg:overflow-hidden">
      {/* Compact Header + Inline KPI Strip */}
      <div
        className="flex shrink-0 flex-col gap-2 rounded-2xl border px-3.5 py-2.5 backdrop-blur-md xl:flex-row xl:items-center xl:justify-between"
        style={cardStyle}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ background: theme.accentSoft, color: theme.accent }}
            >
              <FlaskConical className="h-3 w-3" /> Research Lab
            </span>
            <h1 className={`truncate text-base font-extrabold sm:text-lg ${theme.displayFontClass}`}>
              Algorithms, Benchmarks &amp; ML Evaluation
            </h1>
          </div>
          <p className="mt-0.5 text-[11px] opacity-70">
            Real metrics from <code className="font-mono-code">scripts/run-experiments.ts</code> • 80/20 game-level split • {results.durationSec}s pipeline
          </p>
        </div>

        {/* 5 Compact KPI Pills */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 xl:shrink-0">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border px-2.5 py-1.5"
              style={{
                borderColor: theme.border,
                background: theme.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.65)',
              }}
            >
              <div className="flex items-center gap-1 text-[10px] font-semibold opacity-70">
                <kpi.icon className="h-3 w-3 shrink-0" style={{ color: theme.accent }} />
                <span className="truncate">{kpi.label}</span>
              </div>
              <div className="text-sm font-extrabold leading-tight">{kpi.value}</div>
              <div className="truncate text-[9px] opacity-60">{kpi.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Single-Row Sub-Navigation Tabs */}
      <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
        {(
          [
            { id: 'overview', label: 'Architecture', icon: Code2 },
            { id: 'search', label: 'Search Benchmarks', icon: BarChart3 },
            { id: 'tournament', label: 'Tournament & Parity', icon: Award },
            { id: 'ml', label: 'ML Models', icon: Brain },
          ] as Array<{ id: LabTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition hover:brightness-110"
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

      {/* Viewport-Filling Tab Workspace */}
      <div className="flex flex-1 flex-col lg:min-h-0 lg:overflow-hidden">
        {/* TAB 1: ARCHITECTURE & ALGORITHMS */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 gap-3 lg:h-full lg:min-h-0 lg:grid-cols-2">
            {/* Abstract Architecture Card */}
            <div className="flex flex-col justify-between gap-2.5 rounded-2xl border p-4 backdrop-blur-md lg:min-h-0 lg:overflow-hidden" style={cardStyle}>
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-bold">
                  <Cpu className="h-4 w-4" style={{ color: theme.accent }} />
                  Abstract Search Architecture
                </h2>
                <p className="mt-1 text-[11px] opacity-75">
                  Zero Metrason rules live inside <code>src/ai/core/</code>. Minimax and Alpha-Beta follow AIMA pseudocode verbatim through the generic <code>Game&lt;S, A&gt;</code> interface.
                </p>
              </div>

              <div className="grid flex-1 grid-cols-1 gap-2 py-1 lg:min-h-0">
                {[
                  { title: 'Game<S, A> Interface', path: 'src/ai/core/game.ts', desc: 'getInitialState • getCurrentPlayer • getLegalActions • applyAction • isTerminal • getUtility' },
                  { title: 'Textbook Minimax & Alpha-Beta', path: 'src/ai/core/{minimax,alphaBeta}.ts', desc: 'MAX-VALUE / MIN-VALUE recursion, α-β cutoffs, optional move ordering & TT' },
                  { title: 'MetrasonGame Domain Engine', path: 'src/game/metrasonGame.ts', desc: 'Half-bond masonry • Inside/margin cap priority • Blocking • Endgame rescue / PASS' },
                  { title: 'Evaluators & ML Models', path: 'src/ai/agents/*.ts + mlModel.json', desc: '12 anti-symmetric features → Heuristic, Ridge value & Logistic win-prob models' },
                ].map((box, idx) => (
                  <div
                    key={box.title}
                    className="flex flex-col justify-center rounded-xl border px-3 py-2"
                    style={{
                      borderColor: theme.border,
                      background: theme.isDark ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.68)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-bold">
                        <span
                          className="mr-1.5 inline-block h-4 w-4 rounded-full text-center text-[10px] font-extrabold leading-4 text-slate-950"
                          style={{ background: theme.accent }}
                        >
                          {idx + 1}
                        </span>
                        {box.title}
                      </span>
                      <span className="font-mono-code text-[10px] opacity-60">{box.path}</span>
                    </div>
                    <p className="mt-0.5 pl-5 text-[11px] opacity-80">{box.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Verifier + Pseudocode Card */}
            <div className="flex flex-col gap-2.5 rounded-2xl border p-4 backdrop-blur-md lg:min-h-0 lg:overflow-hidden" style={cardStyle}>
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-bold">
                  <Play className="h-4 w-4" style={{ color: theme.accent }} />
                  Live In-Browser Alpha-Beta Verifier
                </h2>
                <p className="mt-0.5 text-[11px] opacity-75">
                  Run textbook Minimax vs. Alpha-Beta right now on a randomized board.
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-2 text-xs">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-semibold opacity-70">Base</span>
                  <select
                    value={liveBase}
                    onChange={(e) => setLiveBase(Number(e.target.value))}
                    className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                    style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
                  >
                    {[5, 7, 9, 11, 13].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-semibold opacity-70">Depth</span>
                  <select
                    value={liveDepth}
                    onChange={(e) => setLiveDepth(Number(e.target.value))}
                    className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                    style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
                  >
                    <option value={1}>1 ply</option>
                    <option value={2}>2 ply</option>
                    <option value={3}>3 ply</option>
                  </select>
                </label>

                <button
                  onClick={runLiveBenchmark}
                  className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:brightness-110"
                  style={{ background: theme.accent }}
                >
                  <Zap className="h-3.5 w-3.5" /> Run Live Comparison
                </button>
              </div>

              {liveResult ? (
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border p-2.5" style={{ borderColor: theme.border }}>
                    <div className="text-[10px] font-semibold text-rose-400">Minimax</div>
                    <div className="font-mono-code text-base font-bold">{liveResult.mmNodes.toLocaleString()}</div>
                    <div className="text-[10px] opacity-65">{liveResult.mmMs} ms</div>
                  </div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: theme.border }}>
                    <div className="text-[10px] font-semibold text-amber-400">AB (Raw)</div>
                    <div className="font-mono-code text-base font-bold">{liveResult.abNodes.toLocaleString()}</div>
                    <div className="text-[10px] opacity-65">
                      -{((1 - liveResult.abNodes / Math.max(1, liveResult.mmNodes)) * 100).toFixed(1)}% • {liveResult.abMs}ms
                    </div>
                  </div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: theme.accent }}>
                    <div className="text-[10px] font-semibold text-emerald-400">AB+Ord+TT</div>
                    <div className="font-mono-code text-base font-bold">{liveResult.abTTNodes.toLocaleString()}</div>
                    <div className="text-[10px] opacity-65">
                      -{((1 - liveResult.abTTNodes / Math.max(1, liveResult.mmNodes)) * 100).toFixed(1)}% • {liveResult.abTTMs}ms
                    </div>
                  </div>
                  <div
                    className="col-span-3 rounded-lg px-2.5 py-1 text-[10px] font-semibold"
                    style={{ background: theme.accentSoft, color: theme.accent }}
                  >
                    Exact Value: {liveResult.valMatch ? 'IDENTICAL ✓' : 'DIFF'} (Eval={liveResult.value.toFixed(1)}, TT Hits={liveResult.abTTHits})
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-xl border border-dashed px-3 py-3 text-center text-[11px] opacity-65"
                  style={{ borderColor: theme.border }}
                >
                  Click <strong>Run Live Comparison</strong> to verify exact pruning ratios live.
                </div>
              )}

              <pre
                className="font-mono-code flex-1 overflow-auto rounded-xl border p-3 text-[10px] leading-relaxed lg:min-h-0 sm:text-[11px]"
                style={{
                  borderColor: theme.border,
                  background: theme.isDark ? '#090d19' : '#f1f5f9',
                  color: theme.isDark ? '#e2e8f0' : '#0f172a',
                }}
              >{`function ALPHA-BETA(game, state, α, β, depth):
  if game.isTerminal(state): return game.getUtility(state, MAX)
  if depth == depthLimit:    return EVALUATE(state, MAX)
  for action in ORDERED(game.getLegalActions(state)):
    next ← game.applyAction(state, action)
    v ← OPT(v, ALPHA-BETA(game, next, α, β, depth + 1))
    if (isMax and v ≥ β) or (isMin and v ≤ α):
      nodesPruned += remainingSiblings
      break   // α-β cutoff!
    update α (or β)
  return v`}</pre>
            </div>
          </div>
        )}

        {/* TAB 2: SEARCH BENCHMARKS */}
        {tab === 'search' && (
          <div className="flex flex-col gap-2.5 lg:h-full lg:min-h-0">
            <div className="grid grid-cols-1 gap-2.5 lg:min-h-0 lg:flex-[1.35] lg:grid-cols-2">
              <div className="flex min-h-[240px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:min-h-0" style={cardStyle}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold">Nodes Expanded: Minimax vs. Alpha-Beta (Log Scale)</h3>
                  <span className="text-[10px] opacity-65">Lower is faster</span>
                </div>
                <div className="min-h-[190px] flex-1 lg:min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={results.searchBenchmarks} margin={{ top: 4, right: 6, left: -10, bottom: 0 }}>
                      <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                      <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 10 }} />
                      <YAxis scale="log" domain={[10, 'auto']} tick={{ fill: tickColor, fontSize: 10 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="minimaxNodes" name="Minimax" fill="#ef4444" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="abNodes" name="Alpha-Beta" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="abOrderedNodes" name="AB+Order" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="abTTNodes" name="AB+Ord+TT" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="flex min-h-[240px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:min-h-0" style={cardStyle}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1 text-xs font-bold">
                    <TrendingDown className="h-3.5 w-3.5 text-emerald-400" />
                    Branching Factor Decay (Base 15)
                  </h3>
                  <span className="text-[10px] opacity-65">Shrinks with height</span>
                </div>
                <div className="min-h-[190px] flex-1 lg:min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={results.branchingDecay} margin={{ top: 4, right: 8, left: -14, bottom: 0 }}>
                      <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                      <XAxis dataKey="ply" tick={{ fill: tickColor, fontSize: 10 }} />
                      <YAxis tick={{ fill: tickColor, fontSize: 10 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Line type="monotone" dataKey="maxActions" name="Max" stroke="#f59e0b" strokeDasharray="4 4" dot={false} />
                      <Line type="monotone" dataKey="avgActions" name="Avg Legal" stroke="#06b6d4" strokeWidth={2.2} dot={{ r: 2.5 }} />
                      <Line type="monotone" dataKey="minActions" name="Min" stroke="#10b981" strokeDasharray="3 3" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="shrink-0 overflow-x-auto rounded-2xl border px-3.5 py-2 backdrop-blur-md" style={cardStyle}>
              <table className="w-full min-w-[660px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="border-b opacity-70" style={{ borderColor: theme.border }}>
                    <th className="py-1.5 pr-3">Configuration</th>
                    <th className="py-1.5 pr-3 text-right">Minimax</th>
                    <th className="py-1.5 pr-3 text-right">AB Raw</th>
                    <th className="py-1.5 pr-3 text-right">AB+Order</th>
                    <th className="py-1.5 pr-3 text-right">AB+Ord+TT</th>
                    <th className="py-1.5 pr-3 text-right">Reduction</th>
                    <th className="py-1.5 pr-3 text-right">Speedup</th>
                    <th className="py-1.5 text-right">Exact Match</th>
                  </tr>
                </thead>
                <tbody className="font-mono-code">
                  {results.searchBenchmarks.map((r) => (
                    <tr key={r.label} className="border-b last:border-0" style={{ borderColor: theme.border }}>
                      <td className="py-1.5 pr-3 font-sans font-semibold">{r.label}</td>
                      <td className="py-1.5 pr-3 text-right">{r.minimaxNodes.toLocaleString()}</td>
                      <td className="py-1.5 pr-3 text-right">{r.abNodes.toLocaleString()}</td>
                      <td className="py-1.5 pr-3 text-right">{r.abOrderedNodes.toLocaleString()}</td>
                      <td className="py-1.5 pr-3 text-right font-bold text-cyan-400">{r.abTTNodes.toLocaleString()}</td>
                      <td className="py-1.5 pr-3 text-right font-bold text-emerald-400">-{r.abTTReductionPct}%</td>
                      <td className="py-1.5 pr-3 text-right">{r.speedupX}×</td>
                      <td className="py-1.5 text-right">{r.exactMatches}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: TOURNAMENT & PARITY */}
        {tab === 'tournament' && (
          <div className="flex flex-col gap-2.5 lg:h-full lg:min-h-0">
            <div className="grid grid-cols-1 gap-2.5 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
              <div className="flex min-h-[220px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:col-span-4 lg:min-h-0" style={cardStyle}>
                <h3 className="mb-1 text-xs font-bold">
                  Elo Leaderboard ({results.tournament.totalGames} games, Base {results.tournament.baseSize})
                </h3>
                <div className="min-h-[175px] flex-1 lg:min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={results.tournament.leaderboard} layout="vertical" margin={{ left: 8, right: 10 }}>
                      <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                      <XAxis type="number" domain={[1050, 'auto']} tick={{ fill: tickColor, fontSize: 10 }} />
                      <YAxis type="category" dataKey="shortName" tick={{ fill: tickColor, fontSize: 10 }} width={70} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="elo" name="Elo" radius={[0, 5, 5, 0]}>
                        {results.tournament.leaderboard.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="flex min-h-[220px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:col-span-5 lg:min-h-0" style={cardStyle}>
                <h3 className="mb-1 text-xs font-bold">Pyramid Parity: P1 Win % (No Caps vs. 3 Caps)</h3>
                <div className="min-h-[175px] flex-1 lg:min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={results.parityStudy} margin={{ top: 4, right: 6, left: -14, bottom: 0 }}>
                      <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                      <XAxis dataKey="baseSize" tick={{ fill: tickColor, fontSize: 10 }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fill: tickColor, fontSize: 10 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="noCapP1Rate" name="No Caps P1%" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                      <Line type="monotone" dataKey="withCapP1Rate" name="3 Caps P1%" stroke="#06b6d4" strokeWidth={2.2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="capWinSharePct" name="3-Cap Win%" stroke="#ec4899" strokeDasharray="3 3" strokeWidth={1.8} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="flex min-h-[220px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:col-span-3 lg:min-h-0" style={cardStyle}>
                <h3 className="mb-1 text-xs font-bold">Win Conditions</h3>
                <div className="min-h-[175px] flex-1 lg:min-h-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={results.winReasonsDistribution}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius="42%"
                        outerRadius="72%"
                        paddingAngle={3}
                      >
                        {results.winReasonsDistribution.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="shrink-0 overflow-x-auto rounded-2xl border px-3.5 py-2 backdrop-blur-md" style={cardStyle}>
              <table className="w-full min-w-[620px] border-collapse text-left text-[11px]">
                <thead>
                  <tr className="border-b opacity-70" style={{ borderColor: theme.border }}>
                    <th className="py-1 pr-3">Rank</th>
                    <th className="py-1 pr-3">Agent</th>
                    <th className="py-1 pr-3 text-right">Elo</th>
                    <th className="py-1 pr-3 text-right">W-D-L</th>
                    <th className="py-1 pr-3 text-right">Win %</th>
                    <th className="py-1 pr-3 text-right">Cap Wins</th>
                    <th className="py-1 pr-3 text-right">Height Wins</th>
                    <th className="py-1 text-right">Avg Plies</th>
                  </tr>
                </thead>
                <tbody className="font-mono-code">
                  {results.tournament.leaderboard.map((row, idx) => (
                    <tr key={row.id} className="border-b last:border-0" style={{ borderColor: theme.border }}>
                      <td className="py-1.5 pr-3 font-bold">#{idx + 1}</td>
                      <td className="py-1.5 pr-3 font-sans font-semibold">
                        <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: row.color }} />
                        {row.name}
                      </td>
                      <td className="py-1.5 pr-3 text-right font-bold">{row.elo}</td>
                      <td className="py-1.5 pr-3 text-right">{row.wins}-{row.draws}-{row.losses}</td>
                      <td className="py-1.5 pr-3 text-right font-bold text-emerald-400">{row.winRate}%</td>
                      <td className="py-1.5 pr-3 text-right">{row.capWins}</td>
                      <td className="py-1.5 pr-3 text-right">{row.heightWins}</td>
                      <td className="py-1.5 text-right">{row.avgTurns}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: ML EVALUATION LAB */}
        {tab === 'ml' && (
          <div className="grid grid-cols-1 gap-2.5 lg:h-full lg:min-h-0 lg:grid-cols-12 lg:grid-rows-2">
            <div className="flex min-h-[230px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:col-span-6 lg:min-h-0" style={cardStyle}>
              <h3 className="mb-1 text-xs font-bold">Standardized Feature Weights (Ridge vs. Logistic)</h3>
              <div className="min-h-[185px] flex-1 lg:min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={models.featureImportance} layout="vertical" margin={{ left: 10, right: 8 }}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fill: tickColor, fontSize: 9 }} />
                    <YAxis type="category" dataKey="label" width={108} tick={{ fill: tickColor, fontSize: 9 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="logisticWeight" name="Logistic" fill="#06b6d4" radius={[0, 3, 3, 0]} />
                    <Bar dataKey="ridgeWeight" name="Ridge" fill="#8b5cf6" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex min-h-[230px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:col-span-6 lg:min-h-0" style={cardStyle}>
              <h3 className="mb-1 text-xs font-bold">Learning Curve (Game-Level 80/20 Split)</h3>
              <div className="min-h-[185px] flex-1 lg:min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={models.learningCurve} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis dataKey="samples" tick={{ fill: tickColor, fontSize: 9 }} />
                    <YAxis domain={[0, 1]} tick={{ fill: tickColor, fontSize: 9 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Line type="monotone" dataKey="logisticValAcc" name="LogReg Val Acc" stroke="#06b6d4" strokeWidth={2.2} />
                    <Line type="monotone" dataKey="ridgeTrainR2" name="Ridge Train R²" stroke="#8b5cf6" strokeDasharray="4 4" />
                    <Line type="monotone" dataKey="ridgeValR2" name="Ridge Val R²" stroke="#f59e0b" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex min-h-[220px] flex-col rounded-2xl border p-3 backdrop-blur-md lg:col-span-8 lg:min-h-0" style={cardStyle}>
              <h3 className="mb-1 text-xs font-bold">Win-Probability Calibration (Reliability Curve)</h3>
              <div className="min-h-[175px] flex-1 lg:min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={models.calibration} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={theme.chartGrid} strokeDasharray="3 3" />
                    <XAxis dataKey="bin" tick={{ fill: tickColor, fontSize: 9 }} />
                    <YAxis domain={[0, 1]} tick={{ fill: tickColor, fontSize: 9 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <Bar dataKey="actual" name="Actual Win Rate" fill="#10b981" radius={[3, 3, 0, 0]} />
                    <Line type="monotone" dataKey="predicted" name="Predicted P(win)" stroke="#06b6d4" strokeWidth={2.2} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-2xl border p-3 backdrop-blur-md lg:col-span-4 lg:min-h-0" style={cardStyle}>
              <h3 className="text-xs font-bold">Validation Summary</h3>
              <div className="grid flex-1 grid-cols-2 gap-2 text-[11px] lg:grid-cols-1">
                <div className="flex flex-col justify-center rounded-xl border p-2.5" style={{ borderColor: theme.border }}>
                  <div className="font-bold text-purple-400">{models.ridge.name}</div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono-code">
                    <span>R²: <strong>{models.ridge.metrics.r2}</strong></span>
                    <span>MSE: <strong>{models.ridge.metrics.mse}</strong></span>
                    <span>MAE: <strong>{models.ridge.metrics.mae}</strong></span>
                  </div>
                </div>
                <div className="flex flex-col justify-center rounded-xl border p-2.5" style={{ borderColor: theme.border }}>
                  <div className="font-bold text-cyan-400">{models.logistic.name}</div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono-code">
                    <span>Acc: <strong>{((models.logistic.metrics.accuracy ?? 0) * 100).toFixed(1)}%</strong></span>
                    <span>Loss: <strong>{models.logistic.metrics.logLoss}</strong></span>
                    <span>Brier: <strong>{models.logistic.metrics.brierScore}</strong></span>
                  </div>
                </div>
              </div>
              <div className="rounded-lg px-2.5 py-1.5 text-[10px] opacity-80" style={{ background: theme.accentSoft }}>
                Train: {models.ridge.metrics.trainSize.toLocaleString()} • Val: {models.ridge.metrics.valSize.toLocaleString()} vectors (zero-sum symmetric).
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
