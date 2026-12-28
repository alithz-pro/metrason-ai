# Metrason AI (متراسن)

<div align="center">

**A multi-theme competitive brick-laying arena & empirical AI adversarial search laboratory.**

Built for **AI Course — Project 3** (University Final Project), deployed live on **GitHub Pages**.

[![CI & GitHub Pages](https://github.com/alithz-pro/metrason-ai/actions/workflows/deploy.yml/badge.svg)](https://github.com/alithz-pro/metrason-ai/actions/workflows/deploy.yml)
[![Play Live](https://img.shields.io/badge/Play%20Live-GitHub%20Pages-06b6d4?logo=githubpages)](https://alithz-pro.github.io/metrason-ai/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61dafb?logo=react)](https://react.dev/)

</div>

---

## Highlights

- **Official Metrason Rules Engine (`src/game/metrasonGame.ts`):** Faithfully implements the complete PDF specification and briefing session rules — half-bond masonry support, **3 floating sky caps** (inside vs. margin zone capture & simultaneous priority), **max 1 cap per brick** (fixing the Construct 3 prototype bug), wall cap adjacency blocking, cap pickup & reserve redeployment, 3-cap instant victory, peak-height tiebreaker, and endgame **rescue / PASS** mechanic.
- **Strictly Abstract Search Algorithms (`src/ai/core/`):** Verbatim AIMA textbook **Minimax** and **Alpha-Beta Pruning** parameterized over a generic `Game<TState, TAction>` interface with zero game-specific logic, optional heuristic move ordering, transposition tables, and rich telemetry (`nodesExpanded`, `nodesPruned`, `principalVariation`, `elapsedMs`).
- **4 Handcrafted Live Themes:**
  1. **Classic Base** — Authentic Construct 3 prototype graphics & sound effects extracted from `Metrason_pr.c3p`.
  2. **Wizarding World** — Candlelit castle twilight, floating candles, crimson/emerald stone & pointed wizard hats.
  3. **Cyberpunk 2099** — Neon skyline rain, synthwave grid, glowing holo-carbon bricks & drone caps.
  4. **Viking Fjord** — Animated Aurora Borealis, snow-capped mountains, carved runestone & winged helms.
- **Self-Play ML Evaluation Pipeline (`scripts/run-experiments.ts`):** Generates real self-play games, extracts 12 anti-symmetric domain features, trains both **Ridge Regression** (value) and **Logistic Regression** (calibrated win probability) with strict game-level train/validation splits, benchmarks pruning efficiency, studies **pyramid parity** ($N(N+1)/2$), and runs a round-robin Elo tournament.
- **Interactive Scientific Analysis Lab:** Full Recharts visualizations (log-scale node expansion, branching factor decay, Elo leaderboard, parity theory vs. reality, feature weights, learning curve, reliability calibration curve) plus a **live in-browser Alpha-Beta vs. Minimax verifier**.
- **Bilingual Support:** Full English & Persian (`فارسی`) rules documentation (`docs/RULES.md`, `docs/RULES_FA.md`) and UI toggle.

---

## Architecture

```text
metrason-ai/
├── .github/workflows/deploy.yml   # Vitest + TypeScript + Vite build -> GitHub Pages
├── docs/                          # Official rules (EN/FA) & Git strategy
├── public/assets/base/            # Original Classic Metrason assets & WebM SFX
├── scripts/run-experiments.ts     # Reproducible self-play, ML training & benchmarks
├── src/
│   ├── ai/
│   │   ├── core/                  # Game-agnostic Game<S,A>, Minimax, Alpha-Beta
│   │   └── agents/                # Random, Greedy, Heuristic AB, ML Ridge/Logistic AB
│   ├── game/                      # Metrason rules engine, types & Vitest unit tests
│   ├── data/                      # Real generated mlModel.json & experimentResults.json
│   ├── themes/                    # Base, Wizarding, Cyberpunk & Viking theme definitions
│   ├── audio/                     # Original Base SFX + Web Audio procedural synthesizer
│   └── components/                # Canvas Arena, Scientific Lab & Visual Rules Guide
└── vite.config.ts
```

---

## Local Development

```bash
# Install dependencies
npm install

# Run unit tests (rules engine + Minimax/Alpha-Beta equivalence)
npm test

# Start interactive dev server
npm run dev

# Re-run the full self-play ML training & benchmark pipeline
npx esbuild scripts/run-experiments.ts --bundle --platform=node --format=esm --outfile=/tmp/exp.mjs && node /tmp/exp.mjs

# Production build
npm run build
```

---

## Empirical Highlights (Verified Real Data)

From running `scripts/run-experiments.ts` (**2,440 self-play games → 58,950 state vectors**):

| Metric | Value | Notes |
| --- | --- | --- |
| **Alpha-Beta + Move Ordering (Base 15 · d=3)** | **-87.5% nodes** (`1,863 → 233`) | **7.3× faster**, `5/5` exact minimax value match |
| **Champion Agent (480-game Round-Robin)** | **AB·LogReg (Elo 1737)** | Outperformed AB·Ridge (`1694`), AB·Heur (`1681`), Smart Greedy (`1574`, 0-search!), Naive Greedy (`1219`), Random (`1093`) |
| **ML Validation Metrics (Game-Level 80/20 Split)** | **LogReg Acc 61.5%** (`Brier 0.1935`) | Ridge Val `R² = 0.0911` (`MSE = 0.7727`) — noisy single-state outcomes still yield strong move ordering & search rankings |

---

## Course Deliverables Checklist

- [x] Written formal rules specification ([EN](docs/RULES.md) · [FA](docs/RULES_FA.md))
- [x] Clean abstract `Game<S, A>` environment class
- [x] Textbook-faithful, game-agnostic Minimax & Alpha-Beta Search
- [x] Configurable board base width (`5`–`19`, default `15`) & starting player (`P1` / `P2` / `Random`)
- [x] Complete Human vs. AI, Human vs. Human, and AI vs. AI modes with Endgame `PASS` / Rescue
- [x] Bonus: Self-play dataset generation + **Ridge & Logistic Regression** ML evaluation functions
- [x] Bonus: Interactive scientific analysis page with real charts, tables & live verifier
- [x] Clean Conventional Commits history & automated GitHub Pages deployment
