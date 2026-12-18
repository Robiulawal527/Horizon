# Algorithms implemented in this project

The executable source is `public/python/ai.py`. Both native tests and the browser's dedicated Pyodide worker load this same file. No ready-made pathfinding package and no JavaScript pathfinding substitute is used.

For a path `P = (v0, v1, …, vn)`, path length is `n` moves and weighted cost is `Σ cost(vi)` for `i=1…n`. The starting cell is not charged. Zero means blocked; every traversable cost must be positive and finite. Grid positions are `(row, column)`; the renderer converts them to `(column × 3, height, row × 3)`.

| Method | Frontier removal | Evaluation | What is guaranteed? |
|---|---|---|---|
| BFS | `deque.popleft()` | First discovered depth | Fewest moves on this unweighted graph, not minimum weighted terrain cost |
| DFS | `deque.pop()` | Last discovered first | Reachability on a finite grid; no shortest route guarantee |
| UCS | `heapq.heappop()` | `g(n)` | Minimum weighted path cost with positive entry costs |
| Greedy | `heapq.heappop()` | `h(n)` | A valid route when found; no optimality guarantee |
| A* | `heapq.heappop()` | `g(n)+h(n)` | Minimum weighted cost under the admissible/consistent heuristic below |

`h(n) = min_positive_grid_cost × Manhattan(n, goal)`. Cardinal movement requires at least the Manhattan number of moves; each costs at least that minimum. Therefore the estimate never exceeds the true remaining cost. The scaling also handles fractional costs below one. All traversable costs are positive, and the grid is finite. UCS/A* update a predecessor when a cheaper route is discovered and ignore heap entries whose recorded `g` no longer equals the best `g`. The goal test happens after a valid removal, not when first discovered. These conditions justify the optimality claim.

`parent[child] = current` stores predecessor links. `reconstruct_path()` walks backwards from the goal to `None`, then reverses the list. For `start == goal`, the path has one cell, zero moves and zero cost, with success true. For an invalid/outside/blocked endpoint or unreachable goal, the route is empty and success false. Malformed/nonfinite terrain raises `ValueError`; malformed endpoints return a failed search rather than a Python indexing crash.

Every method returns `SearchResult`: path, moves, actual weighted cost, expansions, elapsed Python seconds, optional peak traced bytes, success, expansion order and the terminal frontier. The frontier is the **final** open set; the Arena does not claim to replay a complete frontier history. Timing excludes display animation and the TypeScript message round trip. Native peak allocation measurements use separate `tracemalloc` passes and are not total process RSS.

## Hill climbing — native extension

`python/advanced.py: hill_climb()` minimizes:

`Manhattan(position,target) + Σ 3/(1+Manhattan(position,other_zombie)) + 0.2×terrain(position)`.

It evaluates only valid adjacent cells and accepts a strictly lower score. It records the initial/final score, accepted-iteration history and alternatives considered. It stops at a local minimum or an iteration bound. It can be trapped at a local optimum; it is not globally optimal pathfinding and is not integrated into live movement.

## CSP — native extension

Variables are player, evacuation, supplies and zombie spawn positions. Domains are walkable cells. Constraints are all-different, minimum initial Manhattan separation for zombies, and BFS connectivity to the chosen player. Backtracking tentatively assigns one variable and undoes failed choices. Forward checking requires at least one legal value for every remaining variable. All constraint checks, including lookahead, consume `max_steps`; the returned `steps` never exceeds this budget. A BFS component is cached per tentative player cell to avoid repeating an entire connectivity search for each candidate. The existing obstacle layout is input; this is entity-placement CSP, not a claim of CSP-generated obstacle geometry.

## K-Means and coordination — native extensions

K-Means minimizes within-cluster squared distances `Σ ||xi−μlabel(i)||²`. Spatial features are zombie row/column coordinates. The main implementation is scikit-learn `KMeans(n_init=10, random_state=seed)`; a small manual Lloyd implementation shows assignment and mean updates. Finite-input and positive-iteration checks prevent invalid numerical runs; empty manual clusters retain their previous centre. Silhouette is reported only when `1 < actual_cluster_count < N`.

Clustering itself neither routes enemies nor coordinates collision-free movement. `approach_targets()` separately projects offsets around the player into distinct **reachable** cells. Search then finds paths to those goals. The native pursuit simulator allows overlapping zombies and measures congestion. The live game currently uses direct Python search pursuit, without live clustering/hill-climbing/CSP integration.

## Supervised ML — infrastructure, not a trained feature

`python/ml.py` accepts genuine completed session exports only. It rejects missing data before importing optional scientific libraries; it excludes unfinished sessions and rejects inconsistent outcomes. `survived` is the binary target. `session` is the grouping key. Neither is in the `FEATURES` input whitelist. Median imputation/scaling and categorical imputation/one-hot encoding are inside independently cloned pipelines. Session grouping happens before fitting preprocessing and also inside eligible cross-validation folds. Five classifiers are available: KNN, Gaussian Naive Bayes, Logistic Regression, Random Forest and a small MLP. No trained model or evaluation score exists until enough genuine data are supplied and actual fitting runs.

Metrics are accuracy, precision, recall, F1, confusion matrix, training time and per-snapshot prediction time. Reports disclose that the evaluated unit is a snapshot while splitting is grouped by session. This avoids snapshot leakage across one session, but repeated players across different sessions are not identified and snapshot metrics can overweight long sessions. The minimum ten-session gate is not a statistical reliability guarantee. `adapt()` is a bounded native rule; it is not proof of a validated learned adaptation system.
