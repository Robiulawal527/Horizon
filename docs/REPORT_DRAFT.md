# DEADZONE 3D AI — report draft
United International University · CSE 3812 · Fall 2026 · Section M  
Instructor: Md. Tamim Iqbal. Team: Robiul Awal (0112320108), Sumaiya Akter (0112230065), Radowana Islam (0112330205), Sadman Sakib (0112330403).

## Abstract
We implement a browser first-person zombie survival environment and expose classical grid-search algorithms through a Python WebAssembly worker. A native evaluation environment separates algorithm measurements from browser rendering. This draft documents implementation and experimental method; results are linked to actual exported files rather than invented values. Supervised models have not been trained because genuine gameplay data are absent.

## Problem and objectives
The task is to navigate autonomous pursuers around city obstacles while preserving playable responsiveness and explainable algorithm decisions. The player must collect three supplies, clear three waves and reach evacuation. The academic objective is fair comparison of search behavior on shared inputs and costs. Graphics support rather than replace algorithm explanation.

## Related work
A* follows Hart, Nilsson and Raphael (1968); benchmark methodology is motivated by Sturtevant (2012); clustering uses the K-Means objective introduced by MacQueen (1967). The contribution is a shared educational integration rather than a new optimality theorem. Bibliographic details and source links are in LITERATURE_REVIEW.md.

## Methodology and mathematics
Grid states are cardinal walkable cells. Edge cost c(u,v) is the destination terrain value. Path cost is the sum of entry costs; path length is the number of transitions. UCS evaluates g, Greedy h, A* g+h, with scaled Manhattan heuristic. BFS explores by depth and DFS by stack order. ALGORITHMS.md details correctness conditions, tie-breaking and local-search/CSP/clustering formulations.

## Implementation
TypeScript controls rendering, continuous movement, collision and ray-like combat. The dedicated module worker loads Pyodide 0.27.7 and the same Python source used in native tests. Requests carry IDs, map and batches of start/goal pairs. Responses contain path, cost, expansion order and measured metrics. The renderer does not execute Python every frame. Menus, setup, pause/end screens, mini-map and analytics form the interface. Native optional modules implement hill climbing, bounded entity-placement CSP, K-Means and five supervised pipelines; these are not all integrated into live gameplay.

## Experiments and actual results
Search plan: 30 fixed seeded weighted problems over 20/40/60/100-cell sides, four algorithms and three repeats, for 360 measured timing runs. Memory comes from independent instrumented passes. Raw data: results/search.csv; hardware/runtime: results/environment.json; charts: results/charts/. A generated results summary is added after execution. No Moving AI experiments are claimed until external maps are imported. Dynamic pursuit uses a deterministic trace and separate coordinate/target logic, with results/pursuit.csv when executed.

## ML extension
Optional browser-local consenting snapshots provide prediction-time features. Outcome labels are attached only at completed sessions. Session-group holdout and pipelines prevent transformation leakage. KNN, GaussianNB, Logistic Regression, Random Forest and MLP evaluation infrastructure exists. Insufficient gameplay data; no fitted models, accuracy claims or live learned adaptation. Repeated-player identity is not available.

## Limitations and future work
Browser MVP has one map and simple behavior states. Full perception FSM, dynamic barricade UI, configurable map sizes, runtime clustering/hill climbing, instancing/pooling, online leaderboard, advanced charts and model import remain extensions. No fabricated individual authorship. Larger multi-map benchmarks, more traces, real user studies and grouped confidence intervals are required for scientific conclusions. CDN loading needs network access. Safari and Windows need local verification. Complete gameplay/victory balance needs extended human playtesting.

## Deliverables
Source, tests, actual CSV/PNG measurements and documentation accompany this report. Final PDF: pending. Demonstration video link: pending. Team contributions must be recorded from genuine student commits.
