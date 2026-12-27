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
  SlidersHorizontal,
  Smartphone,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  X,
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
  const [dismissPortraitHint, setDismissPortraitHint] = useState<boolean>(false);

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

  // Run AI turn asynchronously so canvas stays smooth
  useEffect(() => {
    if (!isCurrentPlayerAI) {
      setAiThinking(false);
      return;
    }
    setAiThinking(true);
    const delayMs = mode === 'ai-ai' ? 300 : 240;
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
    <div className="relative mx-auto flex h-full min-h-0 w-full max-w-[1600px] flex-col gap-2 overflow-hidden px-2.5 py-2 sm:px-5">
      {/* Compact Score & Controls Toolbar — 1 row desktop, 2 tidy rows mobile portrait */}
      <div
        className="relative z-20 flex shrink-0 flex-col gap-1.5 rounded-2xl border px-2.5 py-2 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between lg:gap-2 lg:px-3 lg:py-1.5"
        style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
      >
        {/* Scores Row on Mobile, Flanking on Desktop */}
        <div className="flex items-center justify-between gap-2 lg:contents">
          {/* Player 0 Status */}
          <div
            className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-1 transition-all lg:order-1 lg:flex-initial ${
              !isTerminal && state.currentPlayer === 0 ? 'ring-2' : 'opacity-80'
            }`}
            style={{
              background: theme.p0BadgeBg,
              color: theme.p0Text,
              borderColor: theme.p0Color,
              boxShadow: !isTerminal && state.currentPlayer === 0 ? `0 0 14px ${theme.p0Glow}` : 'none',
            }}
          >
            <div className="h-3 w-3 shrink-0 rounded-sm" style={{ background: theme.p0Color }} />
            <div className="min-w-0 truncate">
              <div className="flex items-center gap-1 text-[11px] font-bold leading-none sm:text-xs">
                <span className={`truncate ${lang === 'fa' ? 'font-fa' : ''}`}>{lang === 'fa' ? theme.p0NameFa : theme.p0Name}</span>
                {(mode === 'ai-ai' || (mode === 'human-ai' && humanSide === 1)) && (
                  <Bot className="h-3 w-3 shrink-0 opacity-80" />
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium opacity-90 sm:text-[11px]">
                <span>H:{heights.orangeHeight}</span>
                <span>•</span>
                <span>C:{p0Caps}/3</span>
                {p0ReserveCount > 0 && <span className="font-bold">+{p0ReserveCount}</span>}
              </div>
            </div>
          </div>

          {/* Player 1 Status */}
          <div
            className={`flex min-w-0 flex-1 items-center justify-end gap-2 rounded-xl px-2.5 py-1 transition-all lg:order-3 lg:flex-initial ${
              !isTerminal && state.currentPlayer === 1 ? 'ring-2' : 'opacity-80'
            }`}
            style={{
              background: theme.p1BadgeBg,
              color: theme.p1Text,
              borderColor: theme.p1Color,
              boxShadow: !isTerminal && state.currentPlayer === 1 ? `0 0 14px ${theme.p1Glow}` : 'none',
            }}
          >
            <div className="min-w-0 truncate text-right">
              <div className="flex items-center justify-end gap-1 text-[11px] font-bold leading-none sm:text-xs">
                {(mode === 'ai-ai' || (mode === 'human-ai' && humanSide === 0)) && (
                  <Bot className="h-3 w-3 shrink-0 opacity-80" />
                )}
                <span className={`truncate ${lang === 'fa' ? 'font-fa' : ''}`}>{lang === 'fa' ? theme.p1NameFa : theme.p1Name}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[10px] font-medium opacity-90 sm:text-[11px]">
                {p1ReserveCount > 0 && <span className="font-bold">+{p1ReserveCount}</span>}
                <span>C:{p1Caps}/3</span>
                <span>•</span>
                <span>H:{heights.roseHeight}</span>
              </div>
            </div>
            <div className="h-3 w-3 shrink-0 rounded-sm" style={{ background: theme.p1Color }} />
          </div>
        </div>

        {/* Center Controls Strip — horizontally scrollable without wrap on narrow phones */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:order-2 lg:overflow-visible lg:pb-0">
          {/* 4 Theme Pills */}
          <div
            className="flex shrink-0 items-center gap-0.5 rounded-xl border p-0.5"
            style={{
              borderColor: theme.border,
              background: theme.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.55)',
            }}
          >
            {THEME_LIST.map((th) => {
              const active = th.id === themeId;
              return (
                <button
                  key={th.id}
                  onClick={() => onChangeTheme(th.id)}
                  title={th.name}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    active ? 'shadow-sm' : 'opacity-65 hover:opacity-100'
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
                  <span className="hidden xl:inline">{th.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={handleHint}
            disabled={isTerminal || isCurrentPlayerAI}
            className="flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition hover:brightness-105 disabled:opacity-40"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Ask Alpha-Beta AI for best move"
          >
            <Lightbulb className="h-3.5 w-3.5" style={{ color: theme.positive }} />
            <span>{lang === 'fa' ? 'راهنما' : 'Hint'}</span>
          </button>

          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className="shrink-0 rounded-xl border p-1.5 text-xs transition hover:brightness-110 disabled:opacity-40"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={() => handleReset()}
            className="flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition hover:brightness-110"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="New Game"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === 'fa' ? 'جدید' : 'New'}</span>
          </button>

          <button
            onClick={() => setShowPyramidGuide((v) => !v)}
            className="shrink-0 rounded-xl border p-1.5 text-xs transition hover:brightness-110"
            style={{
              borderColor: theme.border,
              background: showPyramidGuide ? theme.accentSoft : theme.surfaceStrong,
              color: theme.textPrimary,
            }}
            title="Toggle Pyramid Guide"
          >
            {showPyramidGuide ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={() => setSoundOn((v) => !v)}
            className="shrink-0 rounded-xl border p-1.5 text-xs transition hover:brightness-110"
            style={{ borderColor: theme.border, background: theme.surfaceStrong, color: theme.textPrimary }}
            title="Toggle Sound"
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={() => setShowSettingsDrawer((v) => !v)}
            className="flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition hover:brightness-105"
            style={{
              borderColor: theme.accent,
              background: showSettingsDrawer ? theme.accent : theme.accentSoft,
              color: showSettingsDrawer ? theme.accentText : theme.textPrimary,
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{lang === 'fa' ? 'تنظیمات' : 'Match'}</span>
          </button>
        </div>
      </div>

      {/* Main Full-Viewport Canvas Arena */}
      <div
        className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border shadow-2xl"
        style={{ borderColor: theme.border }}
      >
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

        {/* Floating Match Settings Overlay Popover */}
        {showSettingsDrawer && (
          <div
            className="fixed inset-0 z-40 flex items-start justify-center p-3 pt-28 backdrop-blur-[2px] sm:pt-20"
            style={{ background: theme.overlayBg }}
            onClick={() => setShowSettingsDrawer(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-2xl border p-4 text-xs shadow-2xl backdrop-blur-xl"
              style={{ background: theme.surfaceStrong, borderColor: theme.accent, color: theme.textPrimary }}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-extrabold">Match Configuration</h3>
                <button
                  onClick={() => setShowSettingsDrawer(false)}
                  className="rounded-lg p-1 opacity-75 transition hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="font-semibold opacity-75">Game Mode</span>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as GameMode)}
                    className="rounded-lg border px-2.5 py-1.5 font-medium outline-none"
                    style={{ borderColor: theme.border, background: theme.inputBg, color: theme.textPrimary }}
                  >
                    <option value="human-ai">Human vs AI</option>
                    <option value="human-human">Human vs Human</option>
                    <option value="ai-ai">AI vs AI (Spectate)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-semibold opacity-75">Opponent AI (P2)</span>
                  <select
                    value={aiAgentP1}
                    onChange={(e) => setAiAgentP1(e.target.value as AgentId)}
                    className="rounded-lg border px-2.5 py-1.5 font-medium outline-none"
                    style={{ borderColor: theme.border, background: theme.inputBg, color: theme.textPrimary }}
                  >
                    {AGENT_CATALOG.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-semibold opacity-75">
                    Base: {baseSize} ({(baseSize * (baseSize + 1)) / 2} bricks)
                  </span>
                  <select
                    value={baseSize}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      setBaseSize(n);
                      handleReset(n, firstPlayerSetting, dualCapWin);
                    }}
                    className="rounded-lg border px-2.5 py-1.5 font-medium outline-none"
                    style={{ borderColor: theme.border, background: theme.inputBg, color: theme.textPrimary }}
                  >
                    {[5, 7, 9, 11, 13, 15, 17, 19].map((n) => (
                      <option key={n} value={n}>
                        {n} bricks {n === 15 ? '(PDF)' : n === 13 ? '(Proto)' : n <= 7 ? '(Exact)' : ''}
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
                    className="mt-1.5"
                    style={{ accentColor: theme.accent }}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-semibold opacity-75">First Player</span>
                  <select
                    value={firstPlayerSetting}
                    onChange={(e) => {
                      const val = e.target.value as FirstPlayerSetting;
                      setFirstPlayerSetting(val);
                      handleReset(baseSize, val, dualCapWin);
                    }}
                    className="rounded-lg border px-2.5 py-1.5 font-medium outline-none"
                    style={{ borderColor: theme.border, background: theme.inputBg, color: theme.textPrimary }}
                  >
                    <option value="0">P1 First</option>
                    <option value="1">P2 First</option>
                    <option value="random">Random First</option>
                  </select>
                </label>

                <div className="flex flex-col justify-end gap-1.5">
                  {mode === 'human-ai' && (
                    <button
                      onClick={() => setHumanSide((s) => (s === 0 ? 1 : 0))}
                      className="rounded-lg border px-2.5 py-1.5 text-[11px] font-bold"
                      style={{ borderColor: theme.border, background: theme.accentSoft }}
                    >
                      Play as: {humanSide === 0 ? 'Player 1' : 'Player 2'}
                    </button>
                  )}
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] opacity-85">
                    <input
                      type="checkbox"
                      checked={dualCapWin}
                      onChange={(e) => {
                        setDualCapWin(e.target.checked);
                        handleReset(baseSize, firstPlayerSetting, e.target.checked);
                      }}
                    />
                    <span>Dual-cap instant win variant</span>
                  </label>
                </div>

                {mode === 'ai-ai' && (
                  <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
                    <select
                      value={aiAgentP0}
                      onChange={(e) => setAiAgentP0(e.target.value as AgentId)}
                      className="flex-1 rounded-lg border px-2 py-1 text-[11px]"
                      style={{ borderColor: theme.border, background: theme.inputBg, color: theme.textPrimary }}
                    >
                      {AGENT_CATALOG.map((a) => (
                        <option key={a.id} value={a.id}>
                          P1 Agent: {a.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setAiAutoPaused((p) => !p)}
                      className="rounded-lg border px-3 py-1 text-[11px] font-bold"
                      style={{ borderColor: theme.accent }}
                    >
                      {aiAutoPaused ? 'Resume Auto' : 'Pause Auto'}
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  onClick={() => {
                    handleReset();
                    setShowSettingsDrawer(false);
                  }}
                  className="rounded-xl px-4 py-1.5 text-xs font-bold transition hover:brightness-105"
                  style={{ background: theme.accent, color: theme.accentText }}
                >
                  {lang === 'fa' ? 'اعمال و بازی جدید' : 'Apply & New Game'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Top-left subtle match status pill */}
        <div
          className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md sm:left-3 sm:top-3 sm:gap-2 sm:px-3 sm:py-1 sm:text-[11px]"
          style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
        >
          <span>T{state.turnCount + 1}</span>
          <span className="opacity-40">|</span>
          {aiThinking ? (
            <span className="flex items-center gap-1" style={{ color: theme.info }}>
              <Zap className="h-3 w-3 animate-pulse" /> {lang === 'fa' ? 'هوش مصنوعی…' : 'AI…'}
            </span>
          ) : isTerminal ? (
            <span className="flex items-center gap-1" style={{ color: theme.warning }}>
              <Crown className="h-3 w-3" /> {lang === 'fa' ? 'پایان' : 'Done'}
            </span>
          ) : (
            <span className={`max-w-[115px] truncate sm:max-w-none ${lang === 'fa' ? 'font-fa' : ''}`}>
              {state.currentPlayer === 0
                ? lang === 'fa' ? theme.p0NameFa : theme.p0Name
                : lang === 'fa' ? theme.p1NameFa : theme.p1Name}
            </span>
          )}
        </div>

        {/* Mobile Portrait Subtle Tip (dismissible) */}
        {!dismissPortraitHint && baseSize >= 13 && (
          <div
            className="absolute right-2.5 top-2.5 flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium backdrop-blur-md sm:hidden"
            style={{ background: theme.surfaceStrong, borderColor: theme.border, color: theme.textPrimary }}
          >
            <Smartphone className="h-3 w-3 rotate-90 opacity-75" />
            <span>Rotate or try Base 9</span>
            <button onClick={() => setDismissPortraitHint(true)} className="opacity-70">
              <X className="h-2.5 w-2.5" />
            </button>
          </div>
        )}

        {/* Active Player Reserve Cap Toggle */}
        {!isTerminal && !isCurrentPlayerAI && currentReserveCaps.length > 0 && (
          <div
            className="absolute right-2.5 top-9 flex items-center gap-1 rounded-xl border px-2 py-1 text-[10px] font-semibold backdrop-blur-md sm:right-3 sm:top-3 sm:gap-1.5 sm:px-2.5 sm:text-xs"
            style={{ background: theme.surfaceStrong, borderColor: theme.accent, color: theme.textPrimary }}
          >
            <span className="hidden opacity-80 sm:inline">Deploy Cap:</span>
            {currentReserveCaps.map((c) => {
              const selected = selectedReserveCapId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedReserveCapId(selected ? null : c.id)}
                  className="rounded-lg border px-1.5 py-0.5 text-[10px] font-bold transition sm:px-2 sm:text-[11px]"
                  style={{
                    borderColor: selected ? theme.accent : theme.border,
                    background: selected ? theme.accent : 'transparent',
                    color: selected ? theme.accentText : theme.textPrimary,
                  }}
                >
                  #{c.id + 1}
                </button>
              );
            })}
          </div>
        )}

        {/* End-game Stuck Rescue / PASS Prompt */}
        {stuckWithOptionToPass && (
          <div
            className="absolute bottom-11 left-1/2 flex max-w-[94%] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-[11px] shadow-xl backdrop-blur-lg"
            style={{ background: theme.surfaceStrong, borderColor: theme.accent, color: theme.textPrimary }}
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0" style={{ color: theme.warning }} />
            <span>{lang === 'fa' ? 'کلاه خود را بردارید یا:' : 'Lift a wall cap or:'}</span>
            <button
              onClick={() => applyMove({ type: 'PASS' })}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition hover:brightness-105"
              style={{ background: theme.warning, color: theme.isDark ? '#0f172a' : '#ffffff' }}
            >
              <Flag className="h-3 w-3" /> {lang === 'fa' ? 'پاس' : 'PASS'}
            </button>
          </div>
        )}

        {/* Hover Explanation Pill */}
        {hoverInfo && !isTerminal && (
          <div
            className="pointer-events-none absolute bottom-2.5 left-1/2 hidden max-w-[68%] -translate-x-1/2 truncate rounded-full border px-3 py-0.5 text-[11px] font-medium backdrop-blur-md sm:block"
            style={{ background: theme.surfaceStrong, borderColor: theme.border, color: theme.textPrimary }}
          >
            {hoverInfo}
          </div>
        )}

        {/* Slot Guides toggle */}
        <button
          onClick={() => setShowHintsOverlay((v) => !v)}
          className="absolute bottom-2.5 right-2.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md transition hover:brightness-110"
          style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
        >
          {showHintsOverlay ? 'Guides: ON' : 'Guides: OFF'}
        </button>

        {/* Winner Celebration Overlay */}
        {isTerminal && (
          <div className="absolute inset-0 flex items-center justify-center p-4 backdrop-blur-sm" style={{ background: theme.overlayBg }}>
            <div
              className="w-full max-w-sm rounded-3xl border p-5 text-center shadow-2xl"
              style={{ background: theme.surfaceStrong, borderColor: theme.accent, color: theme.textPrimary }}
            >
              <div
                className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ background: theme.accentSoft, color: theme.warning }}
              >
                <Crown className="h-7 w-7" />
              </div>
              <h2 className={`text-xl font-extrabold sm:text-2xl ${theme.displayFontClass}`}>
                {outcome.winner === 'draw'
                  ? lang === 'fa'
                    ? 'بازی مساوی شد!'
                    : 'Draw Match!'
                  : `${outcome.winner === 0 ? theme.p0Name : theme.p1Name} Wins!`}
              </h2>
              <p className="mt-1 text-xs opacity-80 sm:text-sm">
                {outcome.reason === 'THREE_CAPS'
                  ? 'Victory by capturing all 3 caps!'
                  : outcome.reason === 'DUAL_CAP_VARIANT'
                  ? 'Victory by simultaneous Dual-Cap capture!'
                  : outcome.reason === 'DRAW_HEIGHT'
                  ? `Shared highest row (${outcome.highestRow}).`
                  : `Peak pyramid height (Row ${outcome.highestRow}).`}
              </p>

              <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border p-2" style={{ borderColor: theme.border }}>
                  <div className="font-bold" style={{ color: theme.p0Color }}>{theme.p0Name}</div>
                  <div className="mt-0.5 opacity-85">H:{outcome.orangeHeight} • C:{outcome.orangeCaps}/3</div>
                </div>
                <div className="rounded-xl border p-2" style={{ borderColor: theme.border }}>
                  <div className="font-bold" style={{ color: theme.p1Color }}>{theme.p1Name}</div>
                  <div className="mt-0.5 opacity-85">H:{outcome.roseHeight} • C:{outcome.roseCaps}/3</div>
                </div>
              </div>

              <button
                onClick={() => handleReset()}
                className="mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-bold transition hover:brightness-105"
                style={{ background: theme.accent, color: theme.accentText }}
              >
                <RotateCcw className="h-4 w-4" /> {lang === 'fa' ? 'بازی دوباره' : 'Play Again'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Ultra-slim Single-Line AI Telemetry Bar */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 overflow-hidden rounded-xl border px-3 py-1.5 text-[10px] backdrop-blur-md sm:text-[11px]"
        style={{ background: theme.surface, borderColor: theme.border, color: theme.textPrimary }}
      >
        <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto whitespace-nowrap">
          <span className="flex shrink-0 items-center gap-1 font-bold" style={{ color: theme.accent }}>
            <Bot className="h-3 w-3" />
            {lastSearch ? `${lastSearch.algorithm.toUpperCase()}(d=${lastSearch.depthLimit})` : 'Search'}
          </span>
          {lastSearch ? (
            <>
              <span className="font-mono-code">
                E:<strong>{lastSearch.value > 0 ? `+${lastSearch.value.toFixed(0)}` : lastSearch.value.toFixed(0)}</strong>
              </span>
              <span className="font-mono-code">
                N:<strong>{lastSearch.nodesExpanded.toLocaleString()}</strong>
              </span>
              <span className="font-mono-code font-semibold" style={{ color: theme.positive }}>
                P:<strong>{pruningPct}%</strong>
              </span>
              <span className="font-mono-code">
                {lastSearch.elapsedMs.toFixed(1)}ms
              </span>
              {lastSearch.principalVariation.length > 0 && (
                <span className="hidden items-center gap-0.5 font-mono-code opacity-80 lg:flex">
                  PV:{lastSearch.principalVariation.slice(0, 3).map((m, i) => (
                    <span key={i} className="flex items-center">
                      {i > 0 && <ChevronRight className="h-2.5 w-2.5 opacity-50" />}
                      {m}
                    </span>
                  ))}
                </span>
              )}
            </>
          ) : (
            <span className="opacity-70">Press Hint or play to inspect Alpha-Beta stats.</span>
          )}
        </div>

        <div className="hidden shrink-0 items-center gap-2 opacity-75 sm:flex">
          {mode === 'human-human' ? (
            <span className="flex items-center gap-1"><Users className="h-3 w-3" /> 2P</span>
          ) : (
            <span>
              Base {baseSize} • {legalBrickCount} legal
              {state.lastAction && ` • ${formatMetrasonAction(state.lastAction)}`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
