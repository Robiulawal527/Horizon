# CSE 3812 course alignment

The web architecture supersedes the original Ursina prototype request. The core browser experience uses TypeScript/Three.js for rendering and Python/Pyodide for manually implemented search. Native optional modules remain separately identifiable.

| Topic | Actual source and completion status |
|---|---|
| Python fundamentals | Functions, loops, dictionaries, sets, deques, heaps, dataclasses, validation and JSON in `public/python/ai.py` |
| NumPy | Native K-Means distance/centroid operations in `python/advanced.py`; not required for basic browser pursuit |
| BFS / DFS | Manual FIFO/LIFO implementations and reachability tests; DFS has no shortest-route guarantee |
| UCS / Greedy / A* | Manual heap policies, scaled Manhattan heuristic, relaxation, stale-entry checks and common result schema |
| Informed/uninformed search | Arena, shared maps/start/goal, weighted trade-offs and native measured experiments |
| Hill climbing | Native strict local improvement with crowding/terrain objective, decision history and local-optimum limitation |
| CSP | Native entity-placement backtracking, all-different/distance/connectivity constraints, bounded forward checking |
| K-Means | Native scikit-learn and manual Lloyd versions; inertia, valid silhouette and separate reachable-target coordination |
| Missing data | Numeric/category imputers inside pipelines; unfinished sessions excluded before optional imports |
| Encoding / scaling | One-hot encoding and standard scaling inside cloned train/CV pipelines |
| Training / validation | Genuine-data-only infrastructure; holdout and CV group by session; repeated-player grouping unavailable |
| KNN / Naive Bayes / Logistic Regression / Random Forest / ANN | Five implemented training/evaluation pipelines; no fitted model or accuracy claim without sufficient genuine data |
| Accuracy / precision / recall / F1 / confusion matrix | Computed only after actual supervised fitting on genuine sessions; matrix label order `[0,1]` |
| Traditional AI / ML / deep learning / generative AI / LLM | Conceptual explanation below and detailed viva questions; no paid LLM dependency |

Traditional AI here follows explicit search/constraint rules. Machine learning estimates patterns from observations: K-Means is unsupervised, while session survival prediction is supervised. A multi-layer neural classifier is a small deep-learning-related extension, not a large generative model. Generative AI produces learned-distribution content. LLMs generate language tokens and could support future NPC dialogue with privacy, reliability, cost and latency controls. LLM dialogue should not replace deterministic collision, damage or optimal-path rules.

The actual coursework contribution is an inspectable educational integration and fair comparison of established methods, not invention of A*, K-Means or a new global optimum guarantee. Generated graph fixtures and explicit unlabelled spatial experiments are allowed algorithm-test inputs; they are not presented as genuine gameplay or supervised training records. Team authorship must be backed by actual student work and commits.
