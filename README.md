# DEADZONE 3D AI
### Intelligent Zombie Survival
United International University · CSE 3812 · Fall 2026 · Section M  
Instructor: Md. Tamim Iqbal · Type A — Algorithm-Based Project

A browser-first low-poly zombie survival game and classical AI laboratory. The web architecture supersedes the original desktop/Ursina brief. No Python installation is needed to play. Python is downloaded into a dedicated Pyodide worker on first search (network required).

**Start here:** [simple local setup and code guide](SETUP.md). The [public project page](https://deadzone-project-media.magicalferry64.chatgpt.site/) contains the report, viva guide, presentation, video and source download.

## Run the website
Requires Node 22.18+ (Node 24 LTS recommended) and pnpm 10+. Verified dependency resolutions are in `pnpm-lock.yaml`.

```sh
pnpm install --frozen-lockfile
pnpm dev
# open http://localhost:3000
pnpm check
pnpm build
pnpm test:server
pnpm start
# static site is generated in out/
python3 -m http.server 8000 --directory out
```

Use desktop Chrome/Edge/Firefox with WebGL2, keyboard and mouse. Safari support needs manual validation. Menus and arena adapt to small screens; touch gameplay is not implemented. macOS Apple Silicon is the development platform; Windows uses the same commands (activate the Python venv with `.venv\Scripts\activate`).

## Play
Choose **Quick play**, or use **Mission setup** to change difficulty, enemy count and search algorithm. In the briefing, wait for Python AI to be ready, then press **Start mission**. The briefing freezes gameplay so you can read the controls and Python can initialize.

- **WASD**: move; **Shift**: sprint; **Space**: jump.
- **Drag on the game canvas** or **arrow keys**: aim. Optional **Enable free mouse look** captures the cursor in supported browsers. Capture is never required.
- **Left-click** or **hold F**: shoot the equipped rifle. Two body hits or one headshot kill a zombie. Walls block bullets. Hit markers, tracers and enemy health bars confirm shots.
- **R**: reload the 18-round magazine (1.25 seconds; unlimited spare magazines).
- **E** or the on-screen prompt: collect a nearby crate or board extraction.
- **Escape / P / Pause**: pause; switching tabs pauses automatically.

Movement eases into and out of walking/sprinting, and diagonal movement is normalized. Aim sensitivity is adjustable in setup and briefing/pause. The camera and firing ray use the same aim, so the crosshair remains authoritative. If sprint is exhausted while Shift stays held, walking restores a quarter stamina bar before sprint resumes.

Collect three marked supply crates (+25 health each), defeat three waves, and reach the cyan extraction pad in the far corner. Press E there to win. Clearing a wave immediately refills the magazine and restores 15 health, once per wave. Elimination restores 4 health. Default Normal starts with 3 enemies and progresses to 4 then 5. The mini-map marks you in white, hostiles in red, uncollected crates in green, and extraction in cyan. Logging remains optional and local. Mobile movement controls are not implemented; use a desktop keyboard/mouse.

## Sound and earned rewards — release 1.2

Original procedural Web Audio supplies rifle/impact, reload, footsteps, nearby-enemy, low-health, supply, streak and wave cues, plus scene music and a victory fanfare. **Master volume** controls the complete mix; **Music & atmosphere** can be set to zero while combat cues remain audible. Both sliders and master mute are available in setup and the briefing/pause **Audio mix** controls. Start/Resume and sound controls unlock browser audio through a real user gesture. Audio denial or unsupported Web Audio never blocks gameplay; no sound downloads or microphone access are required.

Eliminations earn 100 points, or 150 for a headshot. Chain eliminations within six seconds for a streak capped at ×5, adding 25/50/75/100 points on successive kills; taking damage or letting the timer expire resets the current streak. Supplies earn 150 points each. Wave clears earn 300/400/500 points, and extraction earns 1,000 plus an actual accuracy/remaining-health/time bonus capped at 900. Each award is applied once by the game rules.

The HUD shows earned points and streak time, announces wave clears, and directs you to extraction. The final debrief presents the actual score breakdown, accuracy, headshot eliminations, best streak and earned medals. Victory ranks reward clean play: S requires no damage and at least 70% accuracy; A requires at least 50% accuracy and at most 60 damage; other victories receive B. Failed runs receive C and a practical replay challenge. Animations respect reduced-motion preferences.

Run `pnpm test:rewards` for reward, rank, movement-easing and sprint-recovery rules, and `pnpm test:audio` for audio lifecycle/mix tests. Audio tests use a fake browser audio context; they do not establish speaker audibility or subjective listening quality. See [release 1.2 evidence and remaining checks](docs/RELEASE_1_2.md) and [sound architecture](docs/SOUND_AND_GAME_FEEL.md).

Run `pnpm test:gameplay` for combat, reload, occlusion, waves and the complete default mission driver. It uses the actual Python A* source for player and zombie paths and requires native Python for this test only. `pnpm test:navigation` checks coordinate conversion, authored spawn cells and radius collision.

## Native Python lab
Python 3.13 is recommended; development uses 3.13.3. The exact native lockset requires Python 3.12 or newer. This environment is separate from pinned browser Pyodide 0.27.7. Scientific libraries are never downloaded during ordinary browser gameplay.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m pytest -q
python -m benchmarks.benchmark_runner
MPLCONFIGDIR=/tmp/deadzone-matplotlib python -m benchmarks.generate_charts
python -m benchmarks.dynamic_pursuit
MPLCONFIGDIR=/tmp/deadzone-matplotlib python -m benchmarks.advanced_analysis
python -m pip install -r requirements-notebook.txt
python -m jupyter notebook notebooks/
# After collecting genuine completed sessions:
python -m python.ml path/to/exported-gameplay.json
```

Exact tested native versions are recorded in `requirements-lock.txt` when installation completes. `public/python/ai.py` is the single source used by native tests and the browser worker. No ready-made pathfinding algorithms are used. Navigation uses four cardinal neighbours; cell values are entry costs (0 blocked; 1 road; 2 grass; 4 debris; 6 hazard). A* scales Manhattan by minimum positive grid cost and discards stale queue entries. BFS minimizes steps; UCS and A* minimize cost; DFS/Greedy have no optimality guarantee. SearchResult carries path, edge count, actual cost, expansions, time, optional memory, success, expansion order and terminal frontier.

## Deploy to Vercel
No environment variables or paid services are required. Import this repository into Vercel, choose Next.js, use `pnpm install --frozen-lockfile` and `pnpm build`. Static output is `out`. Alternatively run the official Vercel CLI in an authenticated account and deploy with `vercel --prod`. No credentials are included here. Pyodide loads from `https://cdn.jsdelivr.net/pyodide/v0.27.7/full/`; restrictive CSP must allow that origin, worker execution and WebAssembly. Serve over HTTPS (localhost is allowed). Optional Supabase/online leaderboard is not implemented.

## Research ethics and status
Gameplay logging is opt-in and browser-local. Snapshots are collected every five seconds and labeled only when the session completes. Export/delete through Analytics. Unfinished sessions must be excluded from supervised training. Data are not sent to a server. No fabricated gameplay data, training results or individual commit histories are supplied.

Core source: `components/World.tsx`, `components/App.tsx`, `lib/`, `public/ai-worker.js`, `public/python/ai.py`.
Native extensions: `python/advanced.py` (hill climbing, CSP placement, both K-Means implementations and coordination), `python/ml.py` (five pipelines and grouped splitting), `benchmarks/` (search, pursuit, parsing, charts).

Advanced native modules are separate from gameplay: runtime clustering, CSP obstacle generation, dynamic barricade controls, ML model import/prediction and multi-map setup remain future integration. See `docs/IMPLEMENTATION_SUMMARY.md` for verification and limitations. The project does not claim every original stretch requirement is complete.

## Team
- Robiul Awal — 0112320108
- Sumaiya Akter — 0112230065
- Radowana Islam — 0112330205
- Sadman Sakib — 0112330403

Suggested module responsibilities and honest authorship requirements: `docs/TEAM_CONTRIBUTIONS.md`.
Final report, viva questions, presentation and explanation video: [public project resources](https://deadzone-project-media.magicalferry64.chatgpt.site/).

## Release quality and viva study
Use Node 22.18+ (Node 24 LTS recommended). `pnpm check` runs strict TypeScript, navigation, full real-Python mission, worker recovery, consent-storage, reward and audio checks. `pnpm build` creates the static release; `pnpm test:server` validates its HTTP assets and boundaries; `pnpm start` serves it without needing Python. This static export does not use `next start`.

`pnpm typecheck` generates Next route types before checking TypeScript, so a fresh source extraction does not need pre-existing `.next` files. The mission test selects `python` on Windows or `python3` elsewhere; set `PYTHON` to an interpreter path when needed. See `SETUP.md` for commands that do not require virtual-environment activation.

Read [the viva guide](docs/VIVA_PREPARATION.md), [architecture](docs/ARCHITECTURE.md), [every-line study copies](docs/code-walkthrough/README.md), [release 1.2 evidence](docs/RELEASE_1_2.md) and [historical release 1.1 launch readiness](docs/LAUNCH_READINESS.md). The annotated copies are study artifacts, not replacement runnable files. `pnpm study` regenerates them from exact source. Core logic also contains direct comments. Explain genuine assistant-assisted work honestly, then demonstrate your own understanding and modifications.

Scientific runtime versions are pinned in `requirements-lock.txt`; optional notebook tools are in `requirements-notebook.txt`. Browser gameplay never imports native scientific libraries. Current measured results and provenance are in `results/`, not invented example tables.
