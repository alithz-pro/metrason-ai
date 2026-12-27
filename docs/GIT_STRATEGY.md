# Git Strategy & Branching Convention

This repository follows a clean, linear, **Conventional Commits** history tailored for a solo academic project with automated **GitHub Pages** deployment.

## Commit Format
```
<type>(<scope>): <imperative summary>
```
Types used:
- `chore` — project scaffolding, configuration, and tooling
- `docs` — formal rules, architecture, strategy, and README
- `feat` — new features (`core`, `game`, `ai`, `research`, `assets`, `ui`, `analytics`)
- `test` — unit and invariant test suites
- `ci` — GitHub Actions workflows (test, build, GitHub Pages deploy)

## Repository Structure
```
metrason-ai/
├── .github/workflows/deploy.yml   # Automated CI + GitHub Pages deploy
├── docs/                          # Official rules (EN/FA), architecture & Git strategy
├── public/assets/base/            # Original Metrason Construct 3 prototype assets
├── scripts/run-experiments.ts     # Reproducible self-play, ML training & benchmarks
├── src/
│   ├── ai/
│   │   ├── core/                  # Game-agnostic abstract Game<S,A>, Minimax, Alpha-Beta
│   │   └── agents/                # Random, Greedy, Heuristic, ML-Ridge, ML-Logistic
│   ├── game/                      # Metrason rules engine, state types & Vitest suite
│   ├── data/                      # Real generated ML weights & experimental telemetry
│   ├── themes/                    # 4 visual themes (Base, Wizarding, Cyberpunk, Viking)
│   ├── audio/                     # Original Base SFX + Web Audio procedural synthesizer
│   ├── components/                # Canvas Game Arena, Scientific Lab, Rules Guide
│   └── App.tsx                    # Top-level navigation, theme context & layout
└── vite.config.ts
```

## Release & Deployment Flow
- `main` is always green, type-checked, tested, and deployable.
- Every push to `main` triggers `.github/workflows/deploy.yml`, which runs `vitest`, `tsc -b`, `vite build`, and publishes `./dist` directly to **GitHub Pages**.
