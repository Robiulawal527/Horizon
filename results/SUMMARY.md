# Actual measured native results

Measured at `2026-11-30T14:26:38.490371+00:00`. Python `3.13.3`; `macOS-26.6.2-arm64-arm-64bit-Mach-O`. Seed 17, 30 fixed generated problems × four algorithms × three timing repetitions = 360 actual rows.

Input SHA-256: `9f7b04cff7fb20aa8840d0c64401f7ef43ee9952d6d2e99df310859d65d8a4f7`.

| Algorithm | Runs | Mean ms | Mean expansions | Mean moves | Mean weighted cost | Mean traced peak bytes | Success fraction |
|---|---:|---:|---:|---:|---:|---:|---:|
| astar | 90 | 7.0434 | 1095.33 | 56.60 | 84.00 | 147687 | 1.000 |
| bfs | 90 | 13.7303 | 2578.27 | 53.33 | 122.10 | 345273 | 1.000 |
| greedy | 90 | 1.3556 | 61.50 | 55.93 | 112.23 | 18607 | 1.000 |
| ucs | 90 | 14.0503 | 2388.50 | 56.13 | 84.00 | 308596 | 1.000 |

These are descriptive means, not significance or universal-superiority claims. Maps have a carved weighted feasible corridor, so the generated inputs have a known bias. The density column is the pre-carving obstacle probability. Memory is one separate tracemalloc run per problem/method repeated across its three uninstrumented timing rows; it is Python traced allocation, not total RSS. Browser/rendering/worker overhead is excluded. These generated pathfinding problems are not supervised ML training data or imported Moving AI measurements.

Raw measurements: `search.csv`; provenance: `environment.json`; regenerated plots: `charts/`. Native pursuit and explicit spatial experiments have their own CSV/JSON files and must not be represented as human playtesting. No genuine supervised dataset or ML accuracy results exist.
