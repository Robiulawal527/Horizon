# DEADZONE 3D AI: simple setup

This is the complete game source for release 1.2.0, with setup documentation and two local-check improvements. The browser runs the 3D game; a Web Worker runs the shared Python AI through Pyodide. The native laboratory modules are separate from playable gameplay.

## 1. Install the tools

- Install Node.js 24 LTS from https://nodejs.org/en/download. The project requires Node 22.18 or newer; `.nvmrc` records the Node version used for source verification.
- Use Terminal on macOS/Linux or Command Prompt on Windows. Install this project's pnpm version:

```sh
npm install --global pnpm@10.33.0
node --version
pnpm --version
```

Python is not needed to play the browser game. An internet connection is needed for dependency installation and the first Python AI startup, which loads pinned Pyodide 0.27.7 from jsDelivr. This package does not contain an offline copy of that runtime. No API key, paid service, database or environment file is required.

## 2. Extract and run the game

Extract the source ZIP first. Open a terminal in the extracted `DEADZONE-3D-AI` folder, where `package.json` is located.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. Choose Quick play, wait for Python AI to be ready in the briefing, then click Start mission. Keep the terminal open. Press Ctrl+C there to stop the server.

Use a desktop browser with WebGL2, keyboard and mouse. Chrome is the locally checked browser. Mobile touch gameplay is not implemented. Open the HTTP address rather than double-clicking an HTML file.

## 3. Build and run the production version

Stop the development server with Ctrl+C, then run:

```sh
pnpm typecheck
pnpm build
pnpm test:server
pnpm start
```

Open http://localhost:3000 again. `pnpm build` creates `out/`; `pnpm start` serves that folder with the included Node server. `next start` is not the correct command for this static export. Type checking generates its route types automatically.

## 4. Play and complete the mission

- WASD moves. Drag on the game or use arrow keys to aim.
- Click or hold F to fire. Two body hits or one headshot eliminate a zombie.
- R reloads. Shift sprints. Space jumps. Escape or P pauses.
- E collects a nearby supply or boards extraction.
- Collect three supplies, defeat three waves, then press E at the cyan extraction pad.
- Start/Resume and sound controls unlock audio. Master volume controls the mix; Music & atmosphere controls the music independently.

## 5. Optional Python laboratory and full checks

Install Python 3.13 separately if you want native tests, benchmarks or laboratory extensions. The exact scientific lockset requires Python 3.12 or newer and was recorded with Python 3.13.3. You can call the virtual environment's Python directly, without activating it.

macOS/Linux:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-lock.txt
.venv/bin/python -m pytest -q
PYTHON="$PWD/.venv/bin/python" pnpm check
```

Windows Command Prompt, with Python 3.13 installed:

```bat
py -3.13 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
.venv\Scripts\python.exe -m pytest -q
set "PYTHON=%CD%\.venv\Scripts\python.exe"
pnpm check
```

`pnpm check` includes TypeScript, navigation, an actual Python A* mission, worker, storage, rewards and audio checks. Python is needed for that mission test even though ordinary browser play needs no native Python installation. The `PYTHON` setting chooses an interpreter explicitly; otherwise the test uses `python` on Windows and `python3` elsewhere.

To run a recorded-style native search experiment:

```sh
# macOS/Linux; on Windows use .venv\Scripts\python.exe instead
.venv/bin/python -m benchmarks.benchmark_runner
```

For notebooks, install `requirements-notebook.txt` into the same environment, then run Jupyter. Native clustering, CSP, hill climbing and supervised pipelines are laboratory extensions. There is no fitted live difficulty model, invented gameplay dataset or claimed supervised accuracy.

## 6. Where to read the code

| File or folder | Explanation |
|---|---|
| `components/game/GameController.tsx` | Input, camera and AI coordination |
| `lib/simulation.ts` | Movement, combat, waves, extraction and rewards |
| `lib/world.ts` | Shared grid, terrain and collision |
| `public/python/ai.py` | Manual BFS, DFS, UCS, Greedy and A* used by worker and native tests |
| `public/ai-worker.js` and `lib/ai.ts` | Browser Python initialization, requests and results |
| `lib/audio.ts` and `components/game/AudioDirector.tsx` | Procedural sound, mix and event feedback |
| `tests/` | Executable verification |
| `python/`, `benchmarks/`, `notebooks/` | Native laboratory extensions and analysis |
| `docs/code-walkthrough/` | Commented study copies; the runnable source stays in the folders above |
| `SOURCE_MANIFEST.json` | Source file list, hashes and release provenance |

## 7. Common setup problems

- If pnpm is not found, reopen the terminal after installing it and check `pnpm --version`.
- If port 3000 is busy, stop the other server, or run `pnpm dev --port 3001` and open http://localhost:3001.
- If Python AI cannot start, check access to https://cdn.jsdelivr.net/pyodide/v0.27.7/full/ and retry from the briefing. Keep JavaScript, WebAssembly and Web Workers enabled.
- If a WebGL message appears, enable browser hardware acceleration or use a supported desktop browser.
- If an install or build reports no space left, free disk space and repeat that command.
- On another operating system, recreate `.venv` using that machine's Python. Virtual environments and `node_modules` are installed locally, rather than copied between systems.

## Project links and provenance

- All public resources: https://deadzone-project-media.magicalferry64.chatgpt.site/
- Play online: https://deadzone-3d-ai-uiu.magicalferry64.chatgpt.site/
- Official pnpm installation guidance: https://pnpm.io/installation
- Official Python virtual environment guidance: https://docs.python.org/3.13/library/venv.html

The source ZIP includes code, dependency locks, tests, measured result files and study documentation. The recorded results are native benchmark evidence, not player training records. `SOURCE_MANIFEST.json` records the distribution's file hashes. Coding-assistant support is acknowledged; explain genuine individual contributions during the viva. Source verification was performed on macOS; do not treat that as a completed Windows or Linux test.
