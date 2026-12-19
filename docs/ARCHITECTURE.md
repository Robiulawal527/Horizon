# Architecture and execution flow

```text
React menus / HUD ↔ Zustand store
                        ↓
Browser input → GameController → deterministic simulation → Three.js scene
                        ↓                              ↑
              batched start/goal cells          paths + measurements
                        ↓                              ↑
                 AI client → Web Worker → Pyodide → manual Python search
```

## Modules to explain in the viva
- `app/page.tsx`: loads the browser-only application without trying to render WebGL on the server.
- `components/App.tsx`: chooses screens and settings; records the actual mission score once. It does not label gameplay outcomes.
- `lib/store.ts`: holds settings, menu state and a mission created by `createMission`.
- `lib/world.ts`: one cardinal navigation grid shared by continuous collision and Python search. Coordinates are `[row,column] ↔ [column×3,height,row×3]`.
- `lib/simulation.ts`: independently testable movement, stamina, grounded jumping, collision, ray/AABB shooting, reload, supplies, waves and terminal rules. It accepts mutable mission state for an inexpensive loop; Controller publishes shallow snapshots to React at a lower frequency than rendering.
- `components/game/GameController.tsx`: owns browser input, camera updates, focus/pause handling, batching, session identity and genuine local collection. It rejects old run/agent/waypoint responses and freezes play until real Python AI is online.
- `lib/ai.ts` and `public/ai-worker.js`: correlate asynchronous requests by ID, validate replies and recover from bounded timeouts/crashes. The worker serializes Python global access and resets failed initialization. There is no silent JavaScript pathfinding fallback.
- `public/python/ai.py`: manually implements BFS, DFS, UCS, Greedy and A*, using a standardized result and no rendering imports. Native tests and benchmarks import this exact file.
- `components/World.tsx`: builds original procedural geometry, shared instanced window panels, lighting, enemies, rifle, paths and extraction decoration. Decorative aircraft hovering is not a flight-physics simulation.
- `components/PlayHUD.tsx`: briefing, objectives, mini-map, combat feedback, optional pointer capture and pause/end controls. Unsupported WebGL has a clear fallback.
- `components/ui/`: reusable algorithm labels/storage helpers, animated Arena and typed measured-results dashboard.
- `lib/persistence.ts`: bounded opt-in local snapshots and exact-session completion labels. Terminal frames are excluded from feature collection. Failed storage never interrupts gameplay.

## Timing and correctness boundaries
Rendering advances every animation frame. Simulation bounds each delta and runs only during active play with healthy Python AI. Zombie routes are requested in batches at roughly 0.85 simulation-second intervals with at most one outstanding batch per controller. A new path begins at the current segment's next cell centre to preserve cardinal turns. Late routes for a different segment/run are discarded.

The browser city has finite walls and weighted ground, but its navigation/occlusion model treats blocked cells as impassable horizontal columns. Jumping is visual/grounded motion, not a way to jump over grid walls. Enemy overlap is possible; collision-free multi-agent reservation is not claimed.

## Scientific and privacy boundaries
Native timing excludes rendering/worker transport. Animation delays never count as search execution time. Memory comes from separate tracemalloc passes. Dataset provenance and four-directional limitations are documented separately.

CSP, hill climbing, clustering and supervised models are native lab extensions, not all live-game dependencies. No genuine training data or fitted model is bundled. Only consenting active-session observations are collected; an outcome is attached after completion only to that UUID's existing observations. No logs are uploaded automatically.
