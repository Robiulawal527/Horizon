"""Search correctness tests run without starting React, Three.js or Pyodide."""

import json  # Exercise the exact JSON contract used by the browser worker.
import random  # Reproducible randomized graph cases broaden optimality checks.
import pytest  # Parameterization reuses the same correctness contract for each algorithm.
from public.python.ai import batch_json, neighbors, reconstruct_path, search  # Import the actual production Python source.

ALGORITHMS = ['bfs', 'dfs', 'ucs', 'greedy', 'astar']  # DFS shares the result format too.


@pytest.mark.parametrize('algorithm', ALGORITHMS)
def test_valid_path_and_metrics(algorithm):
    grid = [[1, 1, 1], [1, 0, 4], [1, 1, 1]]  # A wall forces a real detour.
    result = search(grid, [0, 0], [2, 2], algorithm)  # Run the chosen production algorithm.
    assert result.success and result.path[0] == (0, 0) and result.path[-1] == (2, 2)  # Endpoints must be preserved.
    assert all(b in neighbors(grid, a) for a, b in zip(result.path, result.path[1:]))  # Every transition is legal and cardinal.
    assert result.path_cost == sum(grid[r][c] for r, c in result.path[1:])  # All algorithms report actual entry costs.
    assert result.path_length == len(result.path) - 1 and result.execution_time >= 0  # Length counts moves, timing is measured.


@pytest.mark.parametrize('algorithm', ALGORITHMS)
def test_edge_cases(algorithm):
    assert search([[1]], [0, 0], [0, 0], algorithm).path == [(0, 0)]  # No movement is a successful route.
    cases = [([], [0, 0], [0, 0]), ([[0]], [0, 0], [0, 0]), ([[1, 0, 1]], [0, 0], [0, 2]), ([[1]], [-1, 0], [0, 0]), ([[1]], [0, 0], [3, 3])]  # Empty, blocked, unreachable and outside cases.
    for grid, start, goal in cases:  # The same failure contract applies to all search strategies.
        result = search(grid, start, goal, algorithm)  # This must not crash or invent a path.
        assert not result.success and result.path == [] and result.frontier == []  # Invalid/unreachable tasks expose no fabricated route.


def test_weighted_optimality():
    grid = [[1, 6, 1], [1, 1, 1]]  # Two steps directly cost seven; a four-step detour costs four.
    assert search(grid, [0, 0], [0, 2], 'bfs').path_length == 2  # BFS is shortest in steps.
    assert search(grid, [0, 0], [0, 2], 'ucs').path_cost == 4  # UCS minimizes the weighted objective.
    assert search(grid, [0, 0], [0, 2], 'astar').path_cost == 4  # Admissible A* agrees with UCS.


def test_random_astar_matches_ucs():
    rng = random.Random(27)  # A local seed makes failures reproducible.
    for _ in range(50):  # Check many wall/weight arrangements, not just one convenient map.
        grid = [[rng.choice([0, 1, 1, 2, 4, 6]) for _ in range(12)] for _ in range(12)]  # Unlabeled graph test fixtures, never ML training records.
        grid[0][0] = grid[-1][-1] = 1  # Endpoints themselves must be walkable.
        astar = search(grid, [0, 0], [11, 11], 'astar')  # Run informed weighted search.
        ucs = search(grid, [0, 0], [11, 11], 'ucs')  # Independent zero-heuristic reference strategy.
        assert astar.success == ucs.success and astar.path_cost == ucs.path_cost  # They must agree on reachability and optimal cost.


def test_fractional_cost_heuristic_is_scaled():
    grid = [[1, 5, .1], [.1, .1, .1]]  # Minimum traversal cost is below one.
    assert search(grid, [0, 0], [0, 2], 'astar').path_cost == pytest.approx(.4)  # Raw unscaled Manhattan would not be admissible here.


def test_dynamic_barricade():
    grid = [[1, 1, 1], [1, 1, 1]]  # The top row initially provides the direct route.
    assert search(grid, [0, 0], [0, 2]).path_length == 2  # Establish the pre-change route.
    grid[0][1] = 0  # The environment changes between requests.
    assert search(grid, [0, 0], [0, 2]).path_length == 4  # A fresh search must honor the new obstacle.


def test_dfs_connectivity():
    assert search([[1, 0, 1], [1, 1, 1]], [0, 0], [0, 2], 'dfs').success  # DFS is useful for reachability without shortest-path promises.


def test_reconstruction():
    parent = {(0, 0): None, (0, 1): (0, 0), (1, 1): (0, 1)}  # A known predecessor chain.
    assert reconstruct_path(parent, (1, 1)) == [(0, 0), (0, 1), (1, 1)]  # Reconstruction must reverse the chain exactly.


def test_worker_protocol_preserves_request_order():
    payload = {'grid': [[1, 1]], 'requests': [{'start': [0, 0], 'goal': [0, 1]}, {'start': [0, 1], 'goal': [0, 0]}], 'algorithm': 'astar'}  # Two different zombies share one message.
    results = json.loads(batch_json(json.dumps(payload)))  # Exercise JSON decode, search, dataclass conversion and encode.
    assert results[0]['path'] == [[0, 0], [0, 1]] and results[1]['path'] == [[0, 1], [0, 0]]  # Correlation depends on stable request order.


@pytest.mark.parametrize('position', [None, [], [0], [0, 0, 0], [.5, 0], [True, 0], '00'])
def test_malformed_endpoints_are_failed_searches(position):
    result = search([[1]], position, [0, 0])  # Browser/network input is not assumed valid.
    assert not result.success and result.nodes_expanded == 0  # Invalid input does not enter the expansion loop.


@pytest.mark.parametrize('grid', [[[1], [1, 1]], [[float('nan')]], [[float('inf')]], [[-1]], [[True]], [[None]]])
def test_invalid_terrain_is_rejected(grid):
    with pytest.raises(ValueError):  # Terrain errors are distinct from an ordinary unreachable goal.
        search(grid, [0, 0], [0, 0])  # Do not allow broken numeric comparisons in the heap.


def test_unknown_algorithm_is_not_silently_replaced():
    with pytest.raises(ValueError):  # The selected method is part of the academic experiment.
        search([[1]], [0, 0], [0, 0], 'unknown')  # A fallback would invalidate fair comparisons.


def test_max_expansions_bound_returns_failure_without_inventing_a_path():
    grid = [[1] * 8 for _ in range(8)]  # A solvable grid, so a cut-off is a real bound.
    result = search(grid, [0, 0], [7, 7], 'astar', max_expansions=3)
    assert not result.success and result.path == []  # Never report a partial route as a solution.
    assert result.nodes_expanded == 3 and result.path_cost == 0  # Only real expansions are counted.


def test_max_expansions_is_validated():
    with pytest.raises(ValueError):  # A negative bound cannot be honored.
        search([[1, 1]], [0, 0], [0, 1], 'astar', max_expansions=-1)
    with pytest.raises(ValueError):  # Booleans are integers in Python but not a meaningful limit.
        search([[1, 1]], [0, 0], [0, 1], 'astar', max_expansions=True)


def test_worker_batch_can_carry_a_max_expansions_bound():
    payload = {'grid': [[1] * 8 for _ in range(8)],
               'requests': [{'start': [0, 0], 'goal': [7, 7]}],
               'max_expansions': 2}  # The worker forwards the whole JSON payload unchanged.
    result = json.loads(batch_json(json.dumps(payload)))[0]
    assert result['success'] is False and result['path'] == []
    assert result['nodes_expanded'] == 2  # The optional bound reaches the same Python search.


def test_malformed_batch_payload_is_rejected():
    with pytest.raises(ValueError):  # A missing requests list is an explainable error.
        batch_json(json.dumps({'grid': [[1]]}))
