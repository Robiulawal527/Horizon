"""Native reproducible search benchmark: timing and tracemalloc runs are separate."""

import csv  # Export actual measurements in an inspectable format.
import hashlib  # Fingerprint inputs so result provenance is auditable.
import json  # Save environment metadata beside the CSV.
import platform  # Hardware/runtime context matters for timing comparisons.
import random  # Seeded graph generation is not supervised ML data generation.
import tracemalloc  # Trace Python allocation peaks in a separate instrumented pass.
from datetime import datetime, timezone  # Record when this actual experiment was run.
from pathlib import Path  # Keep output location explicit and testable.
from public.python.ai import search  # Benchmark the same source used in the browser worker.


def problems(seed=17):
    rng = random.Random(seed)  # Local RNG avoids accidental global-state dependence.
    cases = []  # Exactly thirty fixed problems form one experiment.
    for index in range(30):  # Thirty cases × four algorithms × three repeats = 360 timing rows.
        size = (20, 40, 60, 100)[index % 4]  # Include the requested headless scalability sizes.
        density = (.1, .2, .3)[index % 3]  # This is the pre-carving obstacle probability, not final measured density.
        grid = [[0 if rng.random() < density else rng.choice([1, 1, 1, 2, 4, 6]) for _ in range(size)] for _ in range(size)]  # Generate unlabeled weighted graph problems.
        start, goal = (size // 4, size // 4), (3 * size // 4, 3 * size // 4)  # Interior endpoints avoid a trivial boundary-only route.
        for column in range(start[1], goal[1] + 1):  # Carve one feasible weighted horizontal corridor.
            grid[start[0]][column] = rng.choice([1, 2, 4])  # Preserve alternative path-cost trade-offs.
        for row in range(start[0], goal[0] + 1):  # Connect the corridor vertically to the goal.
            grid[row][goal[1]] = rng.choice([1, 2, 4])  # The guaranteed route need not be cheapest or fewest-step.
        grid[start[0]][start[1]] = grid[goal[0]][goal[1]] = 1  # Endpoints themselves are valid.
        cases.append((grid, start, goal, density))  # All algorithms receive the exact same case object values.
    return cases  # The seed reproduces these graph instances, not timing noise.


def run(output_dir='results'):
    cases = problems()  # Generate one shared set before running any algorithm.
    rows = []  # A row is appended only after an actual timed search executes.
    if tracemalloc.is_tracing():  # Do not accidentally reset another caller's allocation experiment.
        raise RuntimeError('Run this benchmark outside an existing tracemalloc session')  # Keep memory provenance unambiguous.
    for index, (grid, start, goal, density) in enumerate(cases):  # Iterate fixed problem order.
        for algorithm in ('bfs', 'ucs', 'greedy', 'astar'):  # Identical characteristics; only priority policy changes.
            tracemalloc.start()  # Begin the separate expensive memory pass.
            try:
                search(grid, start, goal, algorithm)  # This pass is NOT used for execution_time.
                _, peak = tracemalloc.get_traced_memory()  # Python traced peak bytes, not whole-process RSS.
            finally:
                tracemalloc.stop()  # Ensure instrumentation is disabled even if a search fails.
            for repetition in range(3):  # Three uninstrumented timing repetitions per case/method.
                result = search(grid, start, goal, algorithm)  # Rendering and worker transfer are absent.
                rows.append(dict(problem=index, algorithm=algorithm, rep=repetition, size=len(grid), density=density, execution_time=result.execution_time, nodes_expanded=result.nodes_expanded, path_length=result.path_length, path_cost=result.path_cost, peak_memory=peak, success=int(result.success)))  # Actual result fields only.
    destination = Path(output_dir)  # The caller can keep a new experiment separate from earlier evidence.
    destination.mkdir(parents=True, exist_ok=True)  # Create the selected export directory.
    with (destination / 'search.csv').open('w', newline='', encoding='utf-8') as stream:  # Newline handling keeps CSV portable.
        writer = csv.DictWriter(stream, fieldnames=rows[0])  # Stable field order is shared with the browser reader.
        writer.writeheader()  # Explain each CSV column.
        writer.writerows(rows)  # Never synthesize missing measurements.
    fingerprint = hashlib.sha256(json.dumps(cases, separators=(',', ':')).encode()).hexdigest()  # Tie evidence to exact map/cost/endpoint inputs.
    environment = {'measured_at_utc': datetime.now(timezone.utc).isoformat(), 'python': platform.python_version(), 'platform': platform.platform(), 'seed': 17, 'runs': len(rows), 'problem_sha256': fingerprint, 'memory': 'Separate instrumented run per problem/algorithm; bytes; repeated across its three timing rows'}  # State measurement limitations explicitly.
    (destination / 'environment.json').write_text(json.dumps(environment, indent=2), encoding='utf-8')  # Save genuine run provenance.
    return rows  # Tests/analysis can inspect actual measurements without parsing stdout.


if __name__ == '__main__':
    print(f'Exported {len(run())} measured runs')  # Report the actual completed row count.
