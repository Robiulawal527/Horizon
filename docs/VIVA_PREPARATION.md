# DEADZONE 3D AI — viva preparation and code walkthrough

This guide describes the **actual implementation**, including what remains an extension. The project was developed with coding-assistant support. Do not claim that every generated line was independently written by a particular student. Before the viva, each member should trace, modify, test and commit their own assigned module, then record that genuine work. A defensible explanation is more valuable than memorizing a false authorship story.

## A two-minute introduction you can adapt honestly

“DEADZONE 3D AI is a browser-based first-person survival game and an AI algorithm laboratory. The graphics and input run in TypeScript with React Three Fiber and Three.js. A separate Web Worker loads Pyodide and runs our manual Python search implementations. The game and the native Python experiments share the same Python source. Zombies navigate a weighted two-dimensional grid, while the player moves continuously in a three-dimensional view. We compare BFS, UCS, Greedy and A* on identical graph problems and report actual measurements. DFS supports connectivity. Hill climbing, CSP, K-Means and the five supervised classifiers are separate native lab extensions; we do not claim live ML adaptation or fabricated training results.”

Only say “I implemented/improved/tested…” for work you actually completed and can demonstrate. Use Git diffs and real commits as evidence.

## Follow one player action through the files

1. `app/page.tsx` loads the client application. Browser-only rendering avoids using `window`, WebGL or local storage during server rendering.
2. `components/App.tsx` chooses menu, setup, arena, dashboard or gameplay based on Zustand state in `lib/store.ts`.
3. `components/World.tsx` creates the procedural Three.js scene. `components/game/GameController.tsx` handles input and the frame loop. Neither renderer implements Python pathfinding.
4. The `GameController` frame callback reads held movement keys. `lib/simulation.ts` applies movement, collision, stamina, combat, waves, pickup and win/loss rules. Tests call the same rules without rendering.
5. The camera yaw converts forward/right input into world-space movement. The collision helper in `lib/world.ts` samples the player's horizontal radius before allowing each axis movement.
6. The player's continuous position is converted to a navigation cell by `cell(x,z)`. A batch of enemy start/goal cells is sent through `lib/ai.ts`.
7. `public/ai-worker.js` correlates message IDs, loads Pyodide and executes `batch_json()` from `public/python/ai.py`. Heavy Python work stays off the UI thread.
8. Python returns paths and metrics in the same request order. The game assigns each route to its corresponding enemy and follows cell-centre waypoints.
9. When the player changes location, a later bounded/staggered request replans. The game does not execute every enemy search every render frame. Old asynchronous results must not modify a restarted session.
10. The HUD reads the same state and displays health, ammo, waves, supplies, AI status and objective progress. Displaying a path is separate from measuring its search time.

Draw this on paper:

```text
Player input → TypeScript game rules → grid start/goal batch
                                       ↓
HUD / Three.js ← paths + metrics ← Worker / Pyodide / Python search
```

## Explain `public/python/ai.py` in order

- Imports: `deque` is a queue/stack, `heapq` is a min-priority queue, `dataclass` defines a shared result, `perf_counter` measures elapsed time, and JSON carries worker messages. None imports a rendering engine.
- `SearchResult`: a record of path, moves, actual weighted cost, expansions, time, optional memory, success, visit order and terminal frontier.
- `validate_grid()`: verifies rectangular finite nonnegative terrain. Zero blocks a cell. NaN/infinity would make heap priorities and JSON invalid, so they are rejected.
- `valid()`: checks endpoint shape, integer coordinates, bounds and walkability. Invalid endpoints produce a failed search instead of an indexing crash.
- `neighbors()`: creates north/east/south/west candidates and filters invalid cells. This is the movement model used by all methods.
- `manhattan()`: `abs(row_difference)+abs(column_difference)`, suitable for cardinal movement.
- `reconstruct_path()`: follows `parent[child]` backwards, then reverses the list.
- `search()`: validates the requested method and input, initializes parent/g/frontier/history, repeatedly removes a frontier cell, checks the goal, examines legal neighbours, and records discoveries/improvements.
- `costs[nxt]`: best accumulated cost known under the method's policy. UCS/A* relax an entry only if a cheaper route is found.
- Heap entry `(priority, recorded_g, cell)`: stale entries are ignored when `recorded_g != costs[cell]`. Updating a dictionary does not remove an older heap tuple automatically.
- Goal test after removal: for UCS/A*, first discovery is not enough to prove optimality on weighted terrain.
- `batch_json()`: decodes requests, calls the selected real Python algorithm for each one, converts dataclasses into JSON-compatible dictionaries and preserves ordering.

## Search questions you should be able to answer

**Why is BFS not cheapest on weighted roads?** BFS orders by the number of edges. On `[[1,6,1],[1,1,1]]`, going straight takes two moves but costs seven; the lower detour takes four moves and costs four. BFS minimizes steps, while UCS/A* minimize the sum of entry costs.

**How do BFS and DFS differ in this code?** Both add discoveries at the right end of a deque. BFS removes the oldest using `popleft()`; DFS removes the newest using `pop()`. DFS is useful for exploring connectivity but does not guarantee a shortest route.

**What do `g`, `h` and `f` mean?** `g` is cost already paid, `h` estimates remaining cost, and `f` is the priority. UCS uses `g`, Greedy uses `h`, and A* uses `g+h`.

**Why can A* claim an optimal cost here?** The graph is finite, traversable costs are positive, the heuristic is Manhattan multiplied by the minimum positive grid cost, cheaper routes are relaxed, stale entries are discarded, and the goal is accepted after valid frontier removal. The heuristic is admissible and consistent under this cardinal entry-cost model.

**What if costs are below one?** Multiply Manhattan by the actual minimum positive cost. Unscaled Manhattan can overestimate when a move costs 0.1. A regression test covers this case.

**Why does Greedy sometimes expand fewer cells?** It pursues the goal estimate without considering the cost already paid. This can be quick but can produce expensive routes. No universal speed or optimality claim follows from one map.

**What is a frontier?** Discovered but not yet processed cells. Our result contains the final open set. The Arena animates expansion order and final path, not a full frontier snapshot for every step.

**What is path length versus path cost?** Length counts transitions; cost sums destination terrain values. A successful start=goal route has one listed cell but zero transitions/cost.

**How do you prove the implementation is correct?** Show legal adjacent path checks, independently recomputed weighted costs, UCS/A* agreement on fifty seeded maps, weighted/fractional examples, invalid/unreachable endpoints, and the dynamic obstacle regression. Tests provide evidence, not a proof of every possible program state.

**Complexities?** On a finite graph, BFS/DFS use `O(V+E)` graph work and `O(V)` state. Heap-based UCS/A* commonly use `O((V+E) log V)` with frontier duplicates for improvements. The actual grid input validation costs `O(V)`. Python implementation constants, heuristic quality and graph structure change measured runtime.

## Gameplay questions

**Why is movement in TypeScript rather than Python?** Continuous camera/animation/input updates are latency-sensitive. The worker computes discrete AI decisions asynchronously; the render loop follows those paths smoothly.

**Why not recalculate every frame?** The player often remains in the same cell and many enemies need similar information. Interval/batched requests avoid redundant work and UI blocking.

**How are walls respected?** Python excludes blocked neighbour cells, while the continuous movement/collision helper prevents the rendered player or enemies from entering invalid horizontal space. Both use the same grid.

**How are gun hits determined?** The gameplay module traces the aiming ray, tests enemy bounds and blocks the ray at intervening wall cells. Body/head damage, ammo, cooldown and reload rules are explicit. The equipped mesh and muzzle flash are visual feedback; they do not decide damage.

**What was a real bug you corrected?** The initial wave logic created a new enemy array and then overwrote it with an earlier frame snapshot. The revised pure game rules mutate/return one coherent wave state. The test clears a wave, advances time and asserts the next wave remains present. Another defect required pointer lock before shooting; drag/arrow aiming and normal click/F now work without browser capture permission.

**How do you test winning without rendering?** `tests/gameplay.test.mjs` drives the actual game rules and calls the production Python A* for both player and enemy routes. A successful deterministic acceptance run is a test, not a human gameplay study or supervised dataset. Report the actual current test output rather than memorizing an old duration.

**How are late worker results handled?** Match message/request IDs and the current run/session; an unmounted/restarted controller must ignore stale asynchronous results. The controller also rejects route results for outdated targets. Point to the current guards in `components/game/GameController.tsx` and the worker client. AI readiness freezes the simulation while the initial Python search is unavailable rather than granting a misleading live session.

**Why use instancing?** Many windows use the same geometry/material. Instanced drawing batches their transforms into fewer GPU draw calls. This improves rendering overhead; it does not reduce the number of Python search expansions. The rescue aircraft and window lighting are presentation features, not AI algorithms.

**How are genuine logs labelled?** `lib/persistence.ts` uses the exact session identifier. A terminal outcome must label only snapshots from that actual completed run; it must not relabel whichever unrelated record happened to be last in local storage. Sampling should happen only while the session is active, before an outcome is already known.

## Release 1.2: explain sound, control and rewards

**What makes movement smoother?** `tick()` in `lib/simulation.ts` moves horizontal velocity toward a target using a delta-time-dependent exponential response. Walking and sprinting have bounded speeds, diagonal input is normalized, and releasing a key produces only a short deceleration. Collision cancels blocked velocity. The controller renders the resulting position in the same frame; the camera and bullet ray both use the current yaw/pitch. Sensitivity changes the aim multiplier rather than changing hit detection. An exhausted held sprint waits for a quarter stamina bar before rearming, avoiding rapid speed flicker. These are game-control rules, not Python search algorithms.

**How does sound work without downloaded recordings?** `lib/audio.ts` creates short oscillator tones and filtered generated noise. Each voice has a gain envelope, finite lifetime and cleanup. Effects and music have separate gain buses, followed by a master mix and compressor. The implementation limits active voices to 24. The generated noise buffer is a sound texture, never gameplay evidence or training data. Music changes with the menu/briefing/active/ending scene; victory and defeat stingers are transition events rather than sounds replayed every render.

**Why does Start unlock audio?** Browsers can require a real user gesture before creating/resuming an `AudioContext`. Start/Resume and sound controls call `unlockAudio()` directly from that gesture. Its failure is caught, and gameplay continues. `configureAudio()` clamps preferences and changes the mix without automatically resuming a context. Master mute silences everything; zero music volume keeps combat/reward cues. Do not promise autoplay or identical sound on every browser or speaker.

**Which file decides when to play a cue?** `components/game/AudioDirector.tsx` reads actual state transitions: damage, supplies, combo increases, wave clears and completed reloads. It derives footsteps from distance really travelled, so pressing W against a wall does not generate endless steps. Nearby-enemy cues use bounded distance attenuation and stereo pan. The controller supplies rifle/result feedback. Pausing or hiding the page cancels music scheduling, and cleanup releases the audio graph. This presentation layer does not change enemy paths, damage or score. Trace the calls in [the sound architecture guide](SOUND_AND_GAME_FEEL.md).

**How is a streak scored?** Each elimination is 100 base points, or 150 for a headshot elimination. A kill within six seconds continues the streak; the multiplier stops at ×5. The bonus is `25 * (combo - 1)`, so successive kills add 0, 25, 50, 75 and at most 100 extra points. Damage or timeout ends the current streak; the genuinely earned best streak remains. The HUD reads this state and cannot grant extra points by rerendering.

**What prevents reward farming?** `awardWaveClear()` remembers the last rewarded wave. Clearing waves 1/2/3 grants 300/400/500 points, 15 health and a full magazine immediately, once. Spawning the next wave does not repeat the reward. Each crate can be collected once for 150 points and 25 health. Extraction requires all three supplies, the final wave cleared and the player at the pad; victory ends active interaction, so pressing E repeatedly cannot add another award. Eliminations restore 4 health, with health capped at 100.

**How does the completion bonus work?** Successful extraction adds 1,000 points. Performance adds at most 900: rounded hit ratio times 400, rounded remaining health times 2, plus a time bonus `max(0, min(300, floor((180 - elapsed) * 2)))`. Accuracy uses actual fired shots and actual hits; empty triggers and reload-blocked attempts are excluded. With no fired shots, accuracy contributes zero. These components are stored separately in `scoreBreakdown`, whose six categories sum to the mission score.

**How are ranks and medals justified?** `missionSummary()` derives a copy of the breakdown, accuracy and awards from the actual mission. Only victory can receive S/A/B: S needs zero damage and at least 70% accuracy; A needs at least 50% accuracy and no more than 60 damage; other victories receive B. Failed/incomplete runs receive C. Healing cannot fake an undamaged run because cumulative damage is retained. The medals are:

| Medal | Actual condition |
|---|---|
| EXTRACTION COMPLETE | Victory |
| UNTOUCHABLE | Victory and zero cumulative damage |
| SHARPSHOOTER | At least three headshot eliminations |
| STREAK HUNTER | Best streak at least three |
| SUPPLY SPECIALIST | All three supplies collected |
| LAST STAND | Victory with health at most 25 |

The debrief animates the already-earned total, lists the categories and offers a replay challenge. Presentation does not modify the score. Reduced-motion styles limit decorative animation. These choices aim to make progress clear and completion satisfying; they are not a measured claim that every player will find the game entertaining.

**What was actually verified for 1.2?** The integration `pnpm check` passed TypeScript, navigation, gameplay, worker recovery, persistence, rewards and audio checks. The default Normal automated mission completed with 12 eliminations, three waves and three supplies at 96.9 simulated seconds using real Python A* routes. Native pytest passed 40 tests in the recorded 2.47-second run. The reward fixtures test real production functions, but they are not genuine player/ML data. Audio tests inspect a fake `AudioContext`, proving scheduled calls and lifecycle behavior rather than actual speaker output. Read [the current release record](RELEASE_1_2.md) for build, browser and listening status; do not carry forward a historical check as if it were rerun.

## Advanced AI questions — be clear about status

**Hill climbing:** minimize target distance plus crowding and terrain penalties; check legal neighbours, accept only a strict improvement, record convergence and stop at a local optimum/bound. It can get stuck; it is not a substitute for guaranteed global search.

**CSP:** identify variables (spawn/extraction/supplies/enemies), finite domains (walkable cells) and constraints (all-different, distance, BFS reachability). Show tentative assignment, forward checking and backtracking. The bound counts lookahead checks too. Randomly ordering domains alone is not CSP; actual constraints and backtracking make it one. Obstacle geometry is input, not claimed CSP-generated output.

**K-Means:** features are spatial coordinates. Assign each point to the nearest mean, recompute means, repeat until stable/bounded. Inertia is squared within-cluster distance; silhouette is only valid for more than one cluster and fewer clusters than observations. K-Means does not find paths or guarantee collision-free coordination. A separate module projects reachable approach regions, then search computes routes. These remain native extensions unless explicitly integrated into the live game.

## ML and data-leakage questions

The binary target is whether the actual session ends in survival/completion. Genuine opt-in snapshots are stored locally. Unfinished sessions are excluded; conflicting labels are rejected. Empty data trigger “Insufficient gameplay data”; there is no fake training generator.

The input whitelist includes only information known at prediction time: elapsed time, current health/stamina, travelled distance, collected supplies, nearby enemies, damage so far, kills so far, difficulty and algorithm. The final target and session ID are not model features. A future event or final score must not be introduced as an input.

Split entire sessions before fitting preprocessing. Otherwise near-identical snapshots from one playthrough could enter both train and test. Numeric median imputation/scaling and category imputation/one-hot encoding live inside each model pipeline and are refitted within grouped CV folds. This prevents preprocessing leakage. Repeated-player identity across sessions is not collected, so that further leakage risk remains a documented limitation.

KNN compares scaled feature distances; GaussianNB assumes conditional feature independence; Logistic Regression fits a linear log-odds boundary; Random Forest combines trees; the MLP is a small neural network. Explain each as an optional classifier rather than pretending a trained system already controls difficulty.

- Accuracy: `(TP+TN)/(TP+TN+FP+FN)`.
- Precision: `TP/(TP+FP)` — of predicted survivors, how many survive?
- Recall: `TP/(TP+FN)` — of actual survivors, how many are detected?
- F1: harmonic mean of precision and recall.
- Confusion matrix uses label order `[0,1]`; identify TN/FP/FN/TP from the matrix.
- A minimum sample gate is not evidence of a reliable model. No accuracy claim exists without genuine fitting and a valid evaluation set.

## Experiments and honest limitations

Native search design is thirty fixed weighted graph problems, four methods, three timing repeats: 360 actual timed rows. Traced memory is measured in a separate pass and repeated across that method/problem's three timing rows. Native timing excludes browser/render/worker overhead; browser timing must be analyzed separately. Timing noise is not reproducible just because inputs are seeded. Problem-level resampling is more appropriate than treating three repetitions as independent maps.

Moving AI scenarios may include octile reference distances. We use four-neighbour movement, so those reference distances are retained as provenance but not used as a cardinal optimality reference. Our parser maps source `(x,y)` to `(row,column)` and rejects malformed dimensions/coordinates. Do not claim an external benchmark map was evaluated unless its data/provenance and actual results exist.

Known limitations include a fixed live city, simplified perception/state behavior, optional native advanced modules, no genuine trained classifier, no claim of touch movement/online leaderboard unless newly implemented, and no universal “best algorithm” conclusion. Generative AI and LLM NPC dialogue are conceptual future scope, not mandatory gameplay dependencies.

## Before presenting

1. Run the current README commands for TypeScript, production build, Python tests and gameplay acceptance tests. Save genuine output/date/runtime.
2. Demonstrate the weighted two-row example in the Arena or native Python console.
3. Explain one loop and one dictionary update in your assigned method without reading comments.
4. Change a map cost or heuristic multiplier deliberately, predict the result, run tests, and revert incorrect changes.
5. Trace a worker request and explain why rendering can continue while Python computes.
6. Complete an actual human playthrough and describe the strategy separately from the automated mission driver.
7. Record each student's genuine improvements and commits. Do not fabricate historical authorship or benchmark values.
