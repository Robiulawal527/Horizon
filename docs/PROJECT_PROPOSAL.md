# Project proposal
**DEADZONE 3D AI — Intelligent Zombie Survival**  
United International University; CSE 3812; Fall 2026; Section M; instructor Md. Tamim Iqbal; Type A.

1. **Idea:** Build a first-person browser zombie game as an explainable laboratory for cardinal grid pathfinding and spatial coordination.
2. **Literature and novelty:** A* combines accumulated cost with admissible estimates (Hart et al., 1968). Sturtevant (2012) motivates repeatable benchmark instances. MacQueen (1967) establishes K-Means. Our educational contribution is a shared Python implementation across a playable browser and native evaluation, exposing search quality rather than claiming a novel search algorithm.
3. **Features:** Procedural city, collision, combat, health/stamina, supply extraction, waves, algorithm setup, animated Arena, measured analytics, consent-based local collection. Native CSP, hill climbing, clustering and ML infrastructure extend the core.
4. **Comparison:** 30 fixed seeded problems × 4 algorithms × 3 repeats; identical cost functions and maps; separately instrumented memory. Scripted pursuit uses identical player traces and agent properties with/without clustering.
5. **Tools:** Next.js, TypeScript, React Three Fiber, Three.js, Drei, Zustand, Tailwind, Recharts, Pyodide, Python, NumPy, Pandas, sklearn, Matplotlib, pytest and Jupyter. No desktop Ursina dependency after web override.
6. **Datasets:** Reproducible generated *pathfinding instances*, authored city grid, future imported Moving AI maps; genuine consenting sessions only for supervised ML. Seeded search maps are not ML training records.
7. **Metrics:** Search time, expansions, steps, weighted cost, memory, success; pursuit capture time/replans/congestion; clustering inertia/silhouette; ML accuracy/precision/recall/F1/confusion matrices, training/prediction time after sufficient data.

See LITERATURE_REVIEW.md, DATASET.md and EVALUATION.md. Team roster and proposed responsibilities are separate from verified contributions.
