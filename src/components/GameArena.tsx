import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AGENT_CATALOG, chooseAgentAction, type AgentId } from '../ai/agents/agents';
import type { SearchResult } from '../ai/core/game';
import type { TrainedModelBundle } from '../ai/agents/mlModelTypes';
import {
  MetrasonGame,
  computeHeights,
  countOwnedCaps,
  formatMetrasonAction,
  getGameOutcome,
  getLegalBrickSlots,
} from '../game/metrasonGame';
import type { MetrasonAction, MetrasonState, PlayerId } from '../game/types';
import { soundEngine } from '../audio/soundEngine';
import { THEMES, THEME_LIST, type ThemeId } from '../themes/themes';
import { MetrasonCanvas } from './MetrasonCanvas';

type GameMode = 'human-ai' | 'human-human' | 'ai-ai';
type FirstPlayerSetting = '0' | '1' | 'random';

interface GameArenaProps {
  themeId: ThemeId;
  onChangeTheme: (id: ThemeId) => void;
  models: TrainedModelBundle;
  lang: 'en' | 'fa';
}

export const GameArena: React.FC<GameArenaProps> = ({
  themeId,
  onChangeTheme,
  models,
  lang,
}) => {
  const theme = THEMES[themeId];

  // Match Configuration
  const [mode, setMode] = useState<GameMode>('human-ai');
  const [baseSize, setBaseSize] = useState<number>(15);
  const [firstPlayerSetting, setFirstPlayerSetting] = useState<FirstPlayerSetting>('0');
  const [humanSide, setHumanSide] = useState<PlayerId>(0);
  const [aiAgentP0, setAiAgentP0] = useState<AgentId>('heuristic-ab');
  const [aiAgentP1, setAiAgentP1] = useState<AgentId>('ml-logistic-ab');
  const [searchDepth, setSearchDepth] = useState<number>(2);
  const [dualCapWin, setDualCapWin] = useState<boolean>(false);
  const [showPyramidGuide, setShowPyramidGuide] = useState<boolean>(true);
  const [showHintsOverlay, setShowHintsOverlay] = useState<boolean>(true);
  const [soundOn, setSoundOn] = useState<boolean>(true);

  const createMatch = useCallback(
    (sizeVal = baseSize, fpSetting = firstPlayerSetting, dCap = dualCapWin) => {
      const fp: PlayerId =
        fpSetting === 'random' ? (Math.random() < 0.5 ? 0 : 1) : (Number(fpSetting) as PlayerId);
      const g = new MetrasonGame({
        baseSize: sizeVal,
        firstPlayer: fp,
        dualCapWin: dCap,
      });
      return { game: g, state: g.getInitialState() };
    },
    [baseSize, firstPlayerSetting, dualCapWin]
  );

  const [match, setMatch] = useState(() => createMatch(15, '0', false));
  const [history, setHistory] = useState<MetrasonState[]>([]);
  const [selectedReserveCapId, setSelectedReserveCapId] = useState<(0 | 1 | 2) | null>(null);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);
  const [lastSearch, setLastSearch] = useState<SearchResult<MetrasonAction> | null>(null);
  const [hintAction, setHintAction] = useState<MetrasonAction | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [aiAutoPaused, setAiAutoPaused] = useState(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);

  const aiTimerRef = useRef<number | null>(null);

  const { game, state } = match;
  const isTerminal = useMemo(() => game.isTerminal(state), [game, state]);
  const outcome = useMemo(() => getGameOutcome(state), [state]);
  const heights = useMemo(() => computeHeights(state), [state]);
  const [p0Caps, p1Caps] = useMemo(() => countOwnedCaps(state), [state]);
  const legalBrickCount = useMemo(() => getLegalBrickSlots(state).length, [state]);

  const isCurrentPlayerAI =
    !isTerminal &&
    ((mode === 'human-ai' && state.currentPlayer !== humanSide) ||
      (mode === 'ai-ai' && !aiAutoPaused));

  const currentReserveCaps = useMemo(
    () => state.caps.filter((c) => c.location === 'reserve' && c.owner === state.currentPlayer),
    [state]
  );

  const p0ReserveCount = useMemo(
    () => state.caps.filter((c) => c.location === 'reserve' && c.owner === 0).length,
    [state]
  );
  const p1ReserveCount = useMemo(
    () => state.caps.filter((c) => c.location === 'reserve' && c.owner === 1).length,
    [state]
  );

  useEffect(() => {
    soundEngine.setEnabled(soundOn);
  }, [soundOn]);

  const applyMove = useCallback(
    (action: MetrasonAction, searchMeta: SearchResult<MetrasonAction> | null = null) => {
      setHistory((prev) => [...prev, state]);
      setHintAction(null);
      setSelectedReserveCapId(null);
      if (searchMeta) setLastSearch(searchMeta);

      const next = game.applyAction(state, action);
      setMatch({ game, state: next });

      if (game.isTerminal(next)) {
        soundEngine.playWin(themeId);
      } else if (action.type === 'PICKUP_CAP') {
        soundEngine.playPickup(themeId);
      } else if (next.lastCapturedCapId !== null || action.type === 'PLACE_BRICK_WITH_CAP') {
        soundEngine.playCapCapture(themeId);
      } else {
        soundEngine.playPlace(themeId);
      }
    },
    [game, state, themeId]
  );

  // Run AI turn asynchronously so canvas renders smoothly
  useEffect(() => {
    if (!isCurrentPlayerAI) {
      setAiThinking(false);
      return;
    }
    setAiThinking(true);
    const delayMs = mode === 'ai-ai' ? 320 : 280;
    aiTimerRef.current = window.setTimeout(() => {
      const agentId = state.currentPlayer === 0 ? aiAgentP0 : aiAgentP1;
      const dec = chooseAgentAction(agentId, game, state, {
        depth: searchDepth,
        models,
        maxNodes: 20000,
      });
      setAiThinking(false);
      if (dec.action) {
        applyMove(dec.action, dec.search);
      }
    }, delayMs);

    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [isCurrentPlayerAI, mode, state, game, aiAgentP0, aiAgentP1, searchDepth, models, applyMove]);

  const handleReset = (
    nextSize = baseSize,
    nextFp = firstPlayerSetting,
    nextDual = dualCapWin
  ) => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    const fresh = createMatch(nextSize, nextFp, nextDual);
    setMatch(fresh);
    setHistory([]);
    setSelectedReserveCapId(null);
    setLastSearch(null);
    setHintAction(null);
    setAiThinking(false);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    const stepsBack = mode === 'human-ai' && history.length >= 2 && !isTerminal ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    setMatch({ game, state: history[targetIdx] });
    setHistory((prev) => prev.slice(0, targetIdx));
    setSelectedReserveCapId(null);
    setHintAction(null);
    setAiThinking(false);
  };

  const handleHint = () => {
    if (isTerminal || isCurrentPlayerAI) return;
    const dec = chooseAgentAction('ml-logistic-ab', game, state, {
      depth: Math.min(2, searchDepth),
      models,
      maxNodes: 15000,
    });
    if (dec.action) {
      setHintAction(dec.action);
      if (dec.search) setLastSearch(dec.search);
    }
  };

  const stuckWithOptionToPass =
    !isTerminal &&
    legalBrickCount === 0 &&
    !isCurrentPlayerAI &&
    state.caps.some((c) => c.location === 'wall' && c.owner === state.currentPlayer);

  const pruningPct =
    lastSearch && lastSearch.nodesExpanded + lastSearch.nodesPruned > 0
      ? Math.round(
          (lastSearch.nodesPruned / (lastSearch.nodesExpanded + lastSearch.nodesPruned)) * 100
        )
      : 0;

  return (
    <div className="mx-auto flex h-full w-full max-w-[1460px] flex-col gap-3 px-3 pb-4 pt-2 sm:px-5">
      {/* Compact Score & Match Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 backdrop-blur-md"
        style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
      >
        {/* Player 0 Status */}
        <div
          className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 transition-all ${
            !isTerminal && state.currentPlayer === 0 ? 'ring-2' : 'opacity-85'
          }`}
          style={{
            background: theme.p0BadgeBg,
            color: theme.p0Text,
            borderColor: theme.p0Color,
            boxShadow: !isTerminal && state.currentPlayer === 0 ? `0 0 18px ${theme.p0Glow}` : 'none',
          }}
        >
          <div className="h-3.5 w-3.5 rounded-sm" style={{ background: theme.p0Color }} />
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold leading-none">
              <span>{theme.p0Name}</span>
              {(mode === 'ai-ai' || (mode === 'human-ai' && humanSide === 1)) && (
                <Bot className="h-3 w-3 opacity-80" />
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] font-medium opacity-90">
              <span>H: {heights.orangeHeight}</span>
              <span>•</span>
              <span>Caps: {p0Caps}/3</span>
              {p0ReserveCount > 0 && <span className="font-bold">({p0ReserveCount} res)</span>}
            </div>
          </div>
        </div>

        {/* Center Theme Switcher + Quick Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* 4 Theme Pills */}
          <div
            className="flex items-center gap-1 rounded-xl border p-1"
            style={{ borderColor: theme.border, background: theme.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.55)' }}
          >
            {THEME_LIST.map((th) => {
              const active = th.id === themeId;
              return (
                <button
                  key={th.id}
                  onClick={() => onChangeTheme(th.id)}
                  title={th.tagline}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    active ? 'shadow-sm' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    background: active ? theme.surfaceStrong : 'transparent',
                    color: theme.textPrimary,
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/40"
                    style={{ background: `linear-gradient(135deg, ${th.swatch[0]}, ${th.swatch[1]})` }}
                  />
                  <span className="hidden md:inline">{th.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={handleHint}
            disabled={isTerminal || isCurrentPlayerAI}
            className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:brightness-110 disabled:opacity-40"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Ask Alpha-Beta AI for best move"
          >
            <Lightbulb className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{lang === 'fa' ? 'راهنما' : 'Hint'}</span>
          </button>

          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:brightness-110 disabled:opacity-40"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={() => handleReset()}
            className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="New Game"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === 'fa' ? 'شروع مجدد' : 'New'}</span>
          </button>

          <button
            onClick={() => setShowPyramidGuide((v) => !v)}
            className="rounded-xl border px-2 py-1.5 text-xs transition hover:brightness-110"
            style={{
              borderColor: theme.border,
              background: showPyramidGuide ? theme.accentSoft : theme.surfaceStrong,
              color: theme.textPrimary,
            }}
            title="Toggle Potential Pyramid Guide"
          >
            {showPyramidGuide ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={() => setSoundOn((v) => !v)}
            className="rounded-xl border px-2 py-1.5 text-xs transition hover:brightness-110"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Toggle Sound"
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={() => setShowSettingsDrawer((v) => !v)}
            className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{
              borderColor: theme.accent,
              background: showSettingsDrawer ? theme.accent : theme.accentSoft,
              color: showSettingsDrawer ? '#0f172a' : theme.textPrimary,
            }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{lang === 'fa' ? 'تنظیمات' : 'Match'}</span>
          </button>
        </div>

        {/* Player 1 Status */}
        <div
          className={`flex items-center gap-2.5 rounded-xl px-3 py-1.5 transition-all ${
            !isTerminal && state.currentPlayer === 1 ? 'ring-2' : 'opacity-85'
          }`}
          style={{
            background: theme.p1BadgeBg,
            color: theme.p1Text,
            borderColor: theme.p1Color,
            boxShadow: !isTerminal && state.currentPlayer === 1 ? `0 0 18px ${theme.p1Glow}` : 'none',
          }}
        >
          <div className="text-right">
            <div className="flex items-center justify-end gap-1.5 text-xs font-bold leading-none">
              {(mode === 'ai-ai' || (mode === 'human-ai' && humanSide === 0)) && (
                <Bot className="h-3 w-3 opacity-80" />
              )}
              <span>{theme.p1Name}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] font-medium opacity-90">
              {p1ReserveCount > 0 && <span className="font-bold">({p1ReserveCount} res)</span>}
              <span>Caps: {p1Caps}/3</span>
              <span>•</span>
              <span>H: {heights.roseHeight}</span>
            </div>
          </div>
          <div className="h-3.5 w-3.5 rounded-sm" style={{ background: theme.p1Color }} />
        </div>
      </div>

      {/* Expandable Match Settings Strip */}
      {showSettingsDrawer && (
        <div
          className="grid grid-cols-1 gap-3 rounded-2xl border p-3.5 text-xs backdrop-blur-md md:grid-cols-5"
          style={{ background: theme.surfaceStrong, borderColor: theme.border, color: theme.textPrimary }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-semibold opacity-75">Game Mode</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as GameMode)}
              className="rounded-lg border px-2.5 py-1.5 font-medium outline-none"
              style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
            >
              <option value="human-ai">Human vs AI</option>
              <option value="human-human">Human vs Human</option>
              <option value="ai-ai">AI vs AI (Spectate)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold opacity-75">Opponent AI (Player 2)</span>
            <select
              value={aiAgentP1}
              onChange={(e) => setAiAgentP1(e.target.value as AgentId)}
              className="rounded-lg border px-2.5 py-1.5 font-medium outline-none"
              style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
            >
              {AGENT_CATALOG.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold opacity-75">Pyramid Base: {baseSize} ({(baseSize * (baseSize + 1)) / 2} bricks)</span>
            <select
              value={baseSize}
              onChange={(e) => {
                const n = Number(e.target.value);
                setBaseSize(n);
                handleReset(n, firstPlayerSetting, dualCapWin);
              }}
              className="rounded-lg border px-2.5 py-1.5 font-medium outline-none"
              style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
            >
              {[5, 7, 9, 11, 13, 15, 17, 19].map((n) => (
                <option key={n} value={n}>
                  {n} bricks {n === 15 ? '(Official PDF)' : n === 13 ? '(Prototype)' : n <= 7 ? '(Exact Tree)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-semibold opacity-75">Search Depth: {searchDepth} ply</span>
            <input
              type="range"
              min={1}
              max={baseSize <= 7 ? 4 : 3}
              value={Math.min(searchDepth, baseSize <= 7 ? 4 : 3)}
              onChange={(e) => setSearchDepth(Number(e.target.value))}
              className="mt-1.5 accent-cyan-400"
            />
          </label>

          <div className="flex flex-col justify-between gap-1.5">
            <div className="flex items-center gap-2">
              <select
                value={firstPlayerSetting}
                onChange={(e) => {
                  const val = e.target.value as FirstPlayerSetting;
                  setFirstPlayerSetting(val);
                  handleReset(baseSize, val, dualCapWin);
                }}
                className="flex-1 rounded-lg border px-2 py-1 text-[11px] font-medium outline-none"
                style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff', color: theme.textPrimary }}
              >
                <option value="0">P1 First</option>
                <option value="1">P2 First</option>
                <option value="random">Random First</option>
              </select>
              {mode === 'human-ai' && (
                <button
                  onClick={() => setHumanSide((s) => (s === 0 ? 1 : 0))}
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={{ borderColor: theme.border, background: theme.accentSoft }}
                >
                  You: {humanSide === 0 ? 'P1' : 'P2'}
                </button>
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] opacity-85">
              <input
                type="checkbox"
                checked={dualCapWin}
                onChange={(e) => {
                  setDualCapWin(e.target.checked);
                  handleReset(baseSize, firstPlayerSetting, e.target.checked);
                }}
              />
              <span>Dual-cap win variant</span>
            </label>
            {mode === 'ai-ai' && (
              <div className="flex items-center gap-1">
                <select
                  value={aiAgentP0}
                  onChange={(e) => setAiAgentP0(e.target.value as AgentId)}
                  className="flex-1 rounded border px-1 py-0.5 text-[10px]"
                  style={{ borderColor: theme.border, background: theme.isDark ? '#0f172a' : '#fff' }}
                >
                  {AGENT_CATALOG.map((a) => (
                    <option key={a.id} value={a.id}>
                      P1: {a.shortName}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setAiAutoPaused((p) => !p)}
                  className="rounded border px-2 py-0.5 text-[10px] font-semibold"
                  style={{ borderColor: theme.accent }}
                >
                  {aiAutoPaused ? 'Resume' : 'Pause'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Full-Viewport Canvas Arena */}
      <div className="relative min-h-[420px] flex-1 overflow-hidden rounded-2xl border shadow-2xl" style={{ borderColor: theme.border }}>
        <MetrasonCanvas
          state={state}
          themeId={themeId}
          interactive={!isTerminal && !isCurrentPlayerAI}
          selectedReserveCapId={selectedReserveCapId}
          showPyramidGuide={showPyramidGuide}
          showHintsOverlay={showHintsOverlay}
          hintAction={hintAction}
          onSelectAction={(a) => applyMove(a)}
          onHoverSlotChange={setHoverInfo}
        />

        {/* Top-left subtle match status pill */}
        <div
          className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md"
          style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
        >
          <span>Turn {state.turnCount + 1}</span>
          <span className="opacity-40">|</span>
          {aiThinking ? (
            <span className="flex items-center gap-1 text-cyan-400">
              <Zap className="h-3 w-3 animate-pulse" /> AI thinking…
            </span>
          ) : isTerminal ? (
            <span className="flex items-center gap-1 text-amber-400">
              <Crown className="h-3 w-3" /> Game Over
            </span>
          ) : (
            <span>
              {state.currentPlayer === 0 ? theme.p0Name : theme.p1Name} to move
            </span>
          )}
        </div>

        {/* Active Player Reserve Cap Toggle (when holding reserved caps) */}
        {!isTerminal && !isCurrentPlayerAI && currentReserveCaps.length > 0 && (
          <div
            className="absolute right-3 top-3 flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold backdrop-blur-md"
            style={{ background: theme.surfaceStrong, borderColor: theme.accent, color: theme.textPrimary }}
          >
            <span className="opacity-80">Deploy Reserve Cap:</span>
            {currentReserveCaps.map((c) => {
              const selected = selectedReserveCapId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedReserveCapId(selected ? null : c.id)}
                  className="rounded-lg border px-2 py-0.5 text-[11px] font-bold transition"
                  style={{
                    borderColor: selected ? theme.accent : theme.border,
                    background: selected ? theme.accent : 'transparent',
                    color: selected ? '#0f172a' : theme.textPrimary,
                  }}
                >
                  Cap #{c.id + 1}
                </button>
              );
            })}
          </div>
        )}

        {/* End-game Stuck Rescue / PASS Prompt (PDF §8.2) */}
        {stuckWithOptionToPass && (
          <div
            className="absolute bottom-14 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-2xl border px-4 py-2.5 text-xs shadow-xl backdrop-blur-lg"
            style={{ background: theme.surfaceStrong, borderColor: theme.accent, color: theme.textPrimary }}
          >
            <HelpCircle className="h-4 w-4 text-amber-400" />
            <span>
              No legal brick slots left! Click one of your <strong>wall caps</strong> to reopen play, or:
            </span>
            <button
              onClick={() => applyMove({ type: 'PASS' })}
              className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1 font-bold text-slate-950 transition hover:bg-amber-400"
            >
              <Flag className="h-3.5 w-3.5" /> PASS &amp; End
            </button>
          </div>
        )}

        {/* Hover Explanation Pill */}
        {hoverInfo && !isTerminal && (
          <div
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border px-3.5 py-1 text-[11px] font-medium backdrop-blur-md"
            style={{ background: theme.surfaceStrong, borderColor: theme.border, color: theme.textPrimary }}
          >
            {hoverInfo}
          </div>
        )}

        {/* Toggle legal slot hints */}
        <button
          onClick={() => setShowHintsOverlay((v) => !v)}
          className="absolute bottom-3 right-3 rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md transition hover:brightness-110"
          style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
        >
          {showHintsOverlay ? 'Slot Guides: ON' : 'Slot Guides: OFF'}
        </button>

        {/* Winner Celebration Overlay */}
        {isTerminal && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
            <div
              className="w-full max-w-md rounded-3xl border p-6 text-center shadow-2xl"
              style={{ background: theme.surfaceStrong, borderColor: theme.accent, color: theme.textPrimary }}
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                <Crown className="h-8 w-8" />
              </div>
              <h2 className={`text-2xl font-extrabold ${theme.displayFontClass}`}>
                {outcome.winner === 'draw'
                  ? lang === 'fa'
                    ? 'بازی مساوی شد!'
                    : 'Draw Match!'
                  : `${outcome.winner === 0 ? theme.p0Name : theme.p1Name} Wins!`}
              </h2>
              <p className="mt-1.5 text-sm opacity-80">
                {outcome.reason === 'THREE_CAPS'
                  ? 'Victory by capturing all 3 caps!'
                  : outcome.reason === 'DUAL_CAP_VARIANT'
                  ? 'Victory by simultaneous Dual-Cap capture!'
                  : outcome.reason === 'DRAW_HEIGHT'
                  ? `Both players share the highest row (${outcome.highestRow}).`
                  : `Victory by peak pyramid height (Row ${outcome.highestRow}).`}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border p-2.5" style={{ borderColor: theme.border }}>
                  <div className="font-bold" style={{ color: theme.p0Color }}>
                    {theme.p0Name}
                  </div>
                  <div className="mt-1 opacity-85">
                    Height {outcome.orangeHeight} • Caps {outcome.orangeCaps}/3
                  </div>
                </div>
                <div className="rounded-xl border p-2.5" style={{ borderColor: theme.border }}>
                  <div className="font-bold" style={{ color: theme.p1Color }}>
                    {theme.p1Name}
                  </div>
                  <div className="mt-1 opacity-85">
                    Height {outcome.roseHeight} • Caps {outcome.roseCaps}/3
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleReset()}
                className="mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:brightness-110"
                style={{ background: theme.accent }}
              >
                <RotateCcw className="h-4 w-4" /> Play Again
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live AI Telemetry Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2 text-xs backdrop-blur-md"
        style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5 font-bold" style={{ color: theme.accent }}>
            <Bot className="h-3.5 w-3.5" />
            {lastSearch ? `Last Search: ${lastSearch.algorithm.toUpperCase()} (d=${lastSearch.depthLimit})` : 'Live Search Inspector'}
          </span>
          {lastSearch ? (
            <>
              <span className="font-mono-code text-[11px]">
                Eval: <strong>{lastSearch.value > 0 ? `+${lastSearch.value.toFixed(1)}` : lastSearch.value.toFixed(1)}</strong>
              </span>
              <span className="font-mono-code text-[11px]">
                Expanded: <strong>{lastSearch.nodesExpanded.toLocaleString()}</strong>
              </span>
              <span className="font-mono-code text-[11px]">
                Pruned: <strong>{lastSearch.nodesPruned.toLocaleString()}</strong> ({pruningPct}%)
              </span>
              <span className="font-mono-code text-[11px]">
                Time: <strong>{lastSearch.elapsedMs.toFixed(1)}ms</strong>
              </span>
              {lastSearch.principalVariation.length > 0 && (
                <span className="hidden items-center gap-1 font-mono-code text-[11px] opacity-80 lg:flex">
                  PV: {lastSearch.principalVariation.slice(0, 3).map((m, i) => (
                    <span key={i} className="flex items-center">
                      {i > 0 && <ChevronRight className="h-3 w-3 opacity-50" />}
                      {m}
                    </span>
                  ))}
                </span>
              )}
            </>
          ) : (
            <span className="opacity-70">
              {mode === 'human-human'
                ? 'Press Hint to inspect Alpha-Beta principal variation & pruning telemetry.'
                : 'Make a move or press Hint to inspect Alpha-Beta search stats.'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] opacity-75">
          {mode === 'human-human' ? (
            <span className="flex items-center gap-1"><Users className="h-3 w-3" /> Local 2P</span>
          ) : (
            <span>
              Base {baseSize} • Legal moves: <strong>{legalBrickCount}</strong>
              {state.lastAction && ` • Last: ${formatMetrasonAction(state.lastAction)}`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
