"""Optional native laboratory algorithms; none imports the renderer."""

from collections import deque  # BFS connectivity does not need a ready-made pathfinder.
from random import Random  # Local seeded randomness keeps placement reproducible.
from time import perf_counter  # Report actual elapsed computation time.
from public.python.ai import manhattan, neighbors, valid, validate_grid  # Reuse the core movement rules.


def hill_climb(grid, start, target, occupied=(), max_iterations=50):
    """Accept strict local improvements; this does not promise a global optimum."""
    validate_grid(grid)  # Local search must obey the same terrain contract as pathfinding.
    if not valid(grid, start) or not valid(grid, target) or max_iterations < 0:  # Reject unsafe objective indexing.
        raise ValueError('Require valid start/target and a nonnegative iteration limit')  # Explain the precondition.

    def objective(position):
        distance = manhattan(position, target)  # Prefer being closer to the assigned target.
        crowding = sum(3 / (1 + manhattan(position, other)) for other in occupied)  # Nearby zombies add a penalty.
        terrain = .2 * grid[position[0]][position[1]]  # Expensive local terrain is less attractive.
        return distance + crowding + terrain  # Lower is better for this minimization problem.

    position = tuple(start)  # Store a hashable, consistent row/column position.
    history = [objective(position)]  # Include the initial score for convergence plots.
    decisions = []  # Record alternatives so a student can explain each local choice.
    for _ in range(max_iterations):  # The iteration cap prevents unlimited local search.
        choices = neighbors(grid, position)  # Obstacles are excluded by the core neighbour function.
        if not choices:  # An isolated cell has no legal improving move.
            break  # Stop without inventing a transition.
        candidate = min(choices, key=objective)  # Choose the best immediate neighbour.
        decisions.append({'from': position, 'candidates': [(p, objective(p)) for p in choices]})  # Save actual scores.
        score = objective(candidate)  # Evaluate the proposed move once more for comparison.
        if score >= history[-1]:  # Equal/worse moves could cycle or degrade the objective.
            break  # This is a local optimum, not proof of global optimality.
        position = candidate  # Accept the strictly improving cell.
        history.append(score)  # Accepted scores strictly decrease.
    return {'position': position, 'initial_score': history[0], 'final_score': history[-1], 'iterations': len(history) - 1, 'history': history, 'decisions': decisions}


def connected_cells(grid, start):
    """Return the component reachable by four-directional BFS."""
    reached = {tuple(start)}  # Mark the starting walkable cell immediately.
    frontier = deque([tuple(start)])  # FIFO explores one graph layer at a time.
    while frontier:  # Continue until the whole component is discovered.
        current = frontier.popleft()  # Take the oldest waiting cell.
        for candidate in neighbors(grid, current):  # Reuse the game's obstacle rules.
            if candidate not in reached:  # Each cell is added at most once.
                reached.add(candidate)  # Mark before insertion to avoid duplicate queue entries.
                frontier.append(candidate)  # Explore this cell's neighbours later.
    return reached  # Connectivity depends on obstacles, not weighted optimal paths.


def csp_place(grid, zombie_count=4, supply_count=3, minimum_distance=5, seed=17, max_steps=10000):
    """Backtracking entity placement with all-different, distance and connectivity.

    max_steps bounds ALL constraint checks, including forward checking. Previously
    only candidate assignments were counted, leaving expensive lookahead unbounded.
    """
    validate_grid(grid)  # Reject malformed costs before building variable domains.
    counts = (zombie_count, supply_count, max_steps)  # These values count discrete operations/entities.
    if any(isinstance(n, bool) or not isinstance(n, int) or n < 0 for n in counts) or minimum_distance < 0:
        raise ValueError('Counts, search budget and minimum distance must be nonnegative')  # Reject impossible settings.
    begin = perf_counter()  # Measure complete generation work.
    rng = Random(seed)  # Do not change the process-wide random state.
    cells = [(r, c) for r, row in enumerate(grid) for c, cost in enumerate(row) if cost > 0]  # Walkable domains only.
    variables = ['player', 'evacuation'] + [f'supply{i}' for i in range(supply_count)] + [f'zombie{i}' for i in range(zombie_count)]  # Named CSP variables.
    domains = {name: rng.sample(cells, len(cells)) for name in variables}  # Seeded domain order, not random placement alone.
    assigned = {}  # Partial assignment grows and shrinks during backtracking.
    component_cache = {}  # A player cell's connectivity is computed once, not once per constraint check.
    steps = 0  # Count every allowed() evaluation, including lookahead.
    backtracks = 0  # Count rejected tentative assignments.

    class BudgetExhausted(Exception):
        pass  # Internal control flow exits all recursion when the strict budget is spent.

    def allowed(name, position):
        nonlocal steps  # This counter belongs to the whole CSP attempt.
        if steps >= max_steps:  # Enforce the limit before performing another constraint check.
            raise BudgetExhausted  # Avoid an unbounded forward-checking scan.
        steps += 1  # Each constraint evaluation consumes budget.
        if position in assigned.values():  # All variables need different initial cells.
            return False  # All-different constraint failed.
        player = assigned.get('player')  # Later variables are constrained relative to the player.
        if player is not None:  # The first variable itself does not need this test.
            if name.startswith('zombie') and manhattan(position, player) < minimum_distance:
                return False  # Initial enemies must not be too close to the player.
            if player not in component_cache:  # A new tentative player cell needs its own component.
                component_cache[player] = connected_cells(grid, player)  # BFS proves reachability.
            if position not in component_cache[player]:  # Required entities must share that component.
                return False  # A supply/extraction on an isolated island would be invalid.
        return True  # Every applicable constraint is satisfied.

    def solve(index):
        nonlocal backtracks  # Failed recursive assignments update the common metric.
        if index == len(variables):  # Every variable has a legal value.
            return True  # A complete solution has been found.
        name = variables[index]  # Fixed variable ordering keeps the demonstration understandable.
        for position in domains[name]:  # Try values in reproducible randomized order.
            if not allowed(name, position):  # Check current constraints before assignment.
                continue  # Try the next domain value.
            assigned[name] = position  # Tentatively extend the assignment.
            remaining = variables[index + 1:]  # Only unassigned variables require forward checking.
            viable = all(any(allowed(other, p) for p in domains[other]) for other in remaining)  # Each needs at least one legal value.
            if viable and solve(index + 1):  # Recurse only if lookahead did not empty a domain.
                return True  # Keep the successful assignment intact.
            del assigned[name]  # Undo the failed tentative choice.
            backtracks += 1  # This is a genuine backtracking operation.
        return False  # No domain value produced a solution.

    success = False  # Empty/impossible/budget-limited inputs remain failures.
    if len(cells) >= len(variables) and max_steps > 0:  # A simple pigeonhole check avoids pointless recursion.
        try:
            success = solve(0)  # Execute the actual constraint search.
        except BudgetExhausted:
            success = False  # Budget exhaustion is reported as bounded generation failure.
    return {'success': success, 'assignment': assigned.copy() if success else {}, 'backtracks': backtracks, 'steps': steps, 'generation_time': perf_counter() - begin}


def _points_array(points, k, dimensions=None):
    import numpy as np  # Load scientific libraries only for the optional clustering feature.
    x = np.asarray(points, dtype=float)  # Coordinates become a numeric matrix.
    if isinstance(k, bool) or not isinstance(k, int) or k < 1 or x.ndim != 2 or len(x) < k or x.shape[1] == 0:
        raise ValueError('Require finite N×D points and 1 <= K <= N')  # Prevent invalid K or dimensions.
    if not np.isfinite(x).all() or (dimensions is not None and x.shape[1] != dimensions):  # Zombie features are exactly row/column.
        raise ValueError('Invalid point dimensions or nonfinite coordinates')  # NaN distances cannot form meaningful clusters.
    return x  # Both K-Means implementations use identical input validation.


def kmeans_scratch(points, k=3, seed=17, max_iterations=100):
    import numpy as np  # The educational implementation still uses efficient array arithmetic.
    x = _points_array(points, k)  # Validate the same finite numeric input contract.
    if isinstance(max_iterations, bool) or not isinstance(max_iterations, int) or max_iterations < 1:
        raise ValueError('max_iterations must be a positive integer')  # Zero iterations previously left a variable undefined.
    rng = np.random.default_rng(seed)  # Seeded local initialization is reproducible.
    centers = x[rng.choice(len(x), k, replace=False)].copy()  # Select K starting observations without reusing an index.
    for iteration in range(max_iterations):  # Lloyd's algorithm stops on convergence or this bound.
        distances = ((x[:, None, :] - centers[None, :, :]) ** 2).sum(2)  # Pairwise squared Euclidean distances.
        labels = distances.argmin(1)  # Assign each point to its nearest centroid.
        new = np.array([x[labels == i].mean(0) if (labels == i).any() else centers[i] for i in range(k)])  # Preserve empty-cluster centres safely.
        if np.allclose(new, centers):  # Centroids no longer change meaningfully.
            centers = new  # Keep the final computed means, even within tolerance.
            break  # Further iterations would not change the educational result materially.
        centers = new  # Use updated means for the next assignment step.
    labels = ((x[:, None, :] - centers[None, :, :]) ** 2).sum(2).argmin(1)  # Final labels must match final centroids.
    inertia = float(((x - centers[labels]) ** 2).sum())  # Within-cluster sum of squared distances.
    return {'labels': labels, 'centroids': centers, 'inertia': inertia, 'iterations': iteration + 1}


def cluster_zombies(points, k=3, seed=17):
    from sklearn.cluster import KMeans  # Main native implementation uses the requested library.
    from sklearn.metrics import silhouette_score  # Silhouette needs more than one nontrivial cluster.
    x = _points_array(points, k, dimensions=2)  # Features are row and column coordinates only.
    begin = perf_counter()  # Measure model fitting and quality-metric computation.
    model = KMeans(n_clusters=k, random_state=seed, n_init=10).fit(x)  # Repeat initialization to reduce poor local starts.
    unique = len(set(model.labels_))  # Duplicate observations can yield fewer actual clusters than K.
    silhouette = silhouette_score(x, model.labels_) if 1 < unique < len(x) else None  # Do not compute an undefined metric.
    return {'labels': model.labels_.tolist(), 'centroids': model.cluster_centers_.tolist(), 'inertia': float(model.inertia_), 'silhouette': silhouette, 'execution_time': perf_counter() - begin}


def approach_targets(grid, player, k):
    """Coordination is separate from clustering; only reachable approach cells qualify."""
    validate_grid(grid)  # Check navigation before projecting approach offsets.
    if not valid(grid, player) or not isinstance(k, int) or not 1 <= k <= 5:  # Five documented approach offsets exist.
        raise ValueError('Require a valid player and 1 <= K <= 5')  # Do not silently return a truncated plan.
    reachable = connected_cells(grid, player)  # A nearby cell across a wall may still be unreachable.
    candidates = sorted(p for p in reachable if manhattan(p, player) <= 4)  # Deterministic valid approach region.
    offsets = [(-3, 0), (0, 3), (3, 0), (0, -3), (-2, -2)]  # Spread groups around the target.
    chosen = []  # Distinct regions reduce—but do not guarantee removal of—crowding.
    for dr, dc in offsets[:k]:  # One projected target per requested group.
        available = [p for p in candidates if p not in chosen]  # Avoid giving two groups the exact same cell.
        if not available:  # An isolated/small component cannot supply K different regions.
            break  # The caller must handle fewer regions rather than index blindly.
        chosen.append(min(available, key=lambda p: manhattan(p, (player[0] + dr, player[1] + dc))))  # Nearest legal projection.
    return chosen  # Search algorithms still compute actual paths to these targets.
