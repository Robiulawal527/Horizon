"""Deterministic grid-step pursuit; a step is NOT a rendering-frame or wall-clock second."""

import csv  # Save actual headless simulation outcomes.
from collections import Counter  # Measure overlapping zombie cells as congestion.
from pathlib import Path  # Ensure result directories exist on a fresh checkout.
from public.python.ai import manhattan, search  # Use the production manually implemented searches.
from python.advanced import approach_targets, cluster_zombies  # Clustering and coordination are separate operations.


def simulate(algorithm='astar', population=8, clustering=False, steps=120):
    if any(isinstance(value, bool) or not isinstance(value, int) or value < 1 for value in (population, steps)):
        raise ValueError('Population and steps must be positive integers')  # Avoid empty averages and division by zero.
    grid = [[1] * 20 for _ in range(20)]  # Shared deterministic map for every comparison condition.
    for row in range(3, 17):  # Add the same central obstacle to all runs.
        if row not in (5, 10, 15):  # Three gaps require actual route decisions.
            grid[row][10] = 0  # Zero is an impassable wall.
    starts = [(18, column) for column in range(1, 19)]  # Preserve the initial experiment's unique far-side spawn row.
    starts += [(row, column) for row in range(17, 9, -1) for column in range(1, 19) if grid[row][column] > 0]  # Additional unique cells permit larger valid populations.
    if population > len(starts):  # Do not silently reuse occupied initial cells.
        raise ValueError('Population exceeds the available distinct spawn cells')  # A changed map/setup needs explicit design.
    positions = starts[:population]  # Each run begins with identical agent characteristics and locations.
    captured = 0  # A run succeeds only when an actual player/zombie cell coincidence occurs.
    capture_time = None  # Failed runs have no invented capture duration.
    replans = 0  # Count actual search invocations.
    congestion = []  # Record excess same-cell occupancy per simulated step.
    distances = []  # Record remaining distance to the assigned coordination target.
    for step in range(steps):  # The player trace is fixed rather than controlled by an algorithm-specific policy.
        player = (2, 2 + (step // 4) % 16)  # Same prerecorded/scripted movement sequence for all conditions.
        targets = [player] * population  # Direct pursuit is the no-clustering baseline.
        if clustering and population >= 3:  # K=3 requires at least three observations.
            clusters = cluster_zombies(positions, 3)  # K-Means labels positions; it does not plan paths.
            regions = approach_targets(grid, player, 3)  # Separate logic chooses reachable nearby approach cells.
            targets = [regions[label % len(regions)] if regions else player for label in clusters['labels']]  # Small reachable regions cannot crash label lookup.
        for index, position in enumerate(positions):  # All enemies move at the same one-cell-per-step speed.
            target = player if manhattan(position, player) <= 4 else targets[index]  # Close-range direct pursuit permits capture.
            result = search(grid, position, target, algorithm)  # Actual pathfinding remains the selected Python search.
            replans += 1  # Record every requested plan, including failures.
            if len(result.path) > 1:  # A failed/zero-length route supplies no movement.
                positions[index] = result.path[1]  # Follow exactly one legal cardinal transition.
            distances.append(manhattan(positions[index], target))  # Measure target progress consistently.
        congestion.append(sum(count - 1 for count in Counter(positions).values() if count > 1))  # Overlaps remain permitted and are reported honestly.
        if player in positions:  # Reaching the player's cell is the defined capture event.
            captured = 1  # Boolean success is stored numerically for CSV aggregation.
            capture_time = step + 1  # Report one-based simulation steps, never seconds.
            break  # No later future trace is needed after capture.
    return dict(algorithm=algorithm, population=population, clustering=int(clustering), success=captured, capture_time=capture_time, replans=replans, congestion=sum(congestion) / len(congestion), target_distance=sum(distances) / len(distances))  # Metrics come only from this run.


if __name__ == '__main__':
    rows = [simulate(algorithm, population, enabled) for algorithm in ('bfs', 'ucs', 'greedy', 'astar') for population in (4, 8, 16) for enabled in (False, True)]  # Twenty-four comparable conditions.
    Path('results').mkdir(exist_ok=True)  # A fresh checkout may have no generated output directory.
    with open('results/pursuit.csv', 'w', newline='', encoding='utf-8') as stream:  # Write portable actual-results CSV.
        writer = csv.DictWriter(stream, fieldnames=rows[0])  # Preserve a consistent column order.
        writer.writeheader()  # Include metric names.
        writer.writerows(rows)  # Never fabricate missing capture times or successes.
    print(f'Exported {len(rows)} measured pursuit runs')  # State the actual run count.
