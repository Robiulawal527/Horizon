"""Native extension tests; geometric fixtures are not supervised training data."""

import pytest  # Assertions and invalid-input contracts use the standard test runner.
from python.advanced import approach_targets, cluster_zombies, csp_place, hill_climb, kmeans_scratch  # Test real implementations.
from python.ml import FEATURES, adapt, completed_records, train  # No fitted model or invented evaluation is produced.
from benchmarks.benchmark_runner import problems  # Reproducible graph instances are independent of gameplay labels.
from benchmarks.moving_ai_parser import parse_map, parse_scen  # Imported benchmark formats need explicit validation.
from public.python.ai import manhattan, search  # Reference connectivity uses the same movement rules.


def test_hill_climbing():
    result = hill_climb([[1] * 8 for _ in range(8)], (0, 0), (7, 7), [(3, 3)])  # A controlled unlabeled local-search problem.
    assert result['final_score'] <= result['initial_score']  # Accepted decisions cannot worsen the objective.
    assert all(b < a for a, b in zip(result['history'], result['history'][1:]))  # Strict improvement prevents cycles.
    assert len(result['history']) == result['iterations'] + 1  # History includes the initial position.
    with pytest.raises(ValueError):  # Invalid positions must fail before objective indexing.
        hill_climb([[0]], (0, 0), (0, 0))  # A wall cannot serve as a legal starting location.


def test_csp_constraints():
    grid = [[1] * 8 for _ in range(8)]  # An open connected domain has enough room for all variables.
    result = csp_place(grid)  # Execute actual backtracking and forward checking.
    assert result['success']  # The ordinary small configuration must be solvable.
    assignment = result['assignment']  # Inspect the produced CSP solution rather than just a success flag.
    assert len(assignment) == len(set(assignment.values()))  # All-different applies to every initial entity.
    for name, position in assignment.items():  # Validate every assigned variable independently.
        assert search(grid, assignment['player'], position, 'bfs').success  # Supplies/extraction/enemies share a reachable component.
        if name.startswith('zombie'):  # Only enemies have the initial separation constraint.
            assert manhattan(position, assignment['player']) >= 5  # Distance uses documented Manhattan movement.


def test_csp_bounded_failure():
    assert not csp_place([[0]], max_steps=10)['success']  # Empty walkable domain fails safely.
    assert not csp_place([[1]], max_steps=10)['success']  # More variables than cells violates all-different immediately.
    result = csp_place([[1] * 12 for _ in range(12)], minimum_distance=100, max_steps=25)  # An impossible distance forces real search.
    assert not result['success'] and result['steps'] <= 25 and result['assignment'] == {}  # Forward checking must consume the same strict budget.
    with pytest.raises(ValueError):  # Negative budgets/counts are programming errors, not valid experiments.
        csp_place([[1]], zombie_count=-1)  # Do not silently create an unintended CSP.


def test_kmeans():
    points = [[0, 0], [0, 1], [1, 0], [10, 10], [10, 11], [11, 10]]  # Explicit unlabelled spatial fixture, never a survival dataset.
    for result in [kmeans_scratch(points, 2), cluster_zombies(points, 2)]:  # Both requested implementations must form meaningful spatial groups.
        assert len(result['labels']) == 6 and result['inertia'] >= 0  # Every input receives a label and a valid objective.
        assert result['labels'][0] == result['labels'][1] and result['labels'][0] != result['labels'][-1]  # Well-separated groups must remain distinct.
    assert len(approach_targets([[1] * 10 for _ in range(10)], (5, 5), 4)) == 4  # Coordination produces four distinct nearby goals.
    with pytest.raises(ValueError):  # A zero iteration cap used to leave an uninitialized variable.
        kmeans_scratch(points, 2, max_iterations=0)  # Reject the invalid setting explicitly.
    with pytest.raises(ValueError):  # NaN distances cannot define useful clustering.
        kmeans_scratch([[float('nan'), 0], [1, 1]], 2)  # Finite coordinate validation is shared.


def test_approach_regions_are_reachable():
    grid = [[1, 0, 1], [1, 0, 1], [1, 0, 1]]  # Nearby cells on the right are disconnected by a wall.
    targets = approach_targets(grid, (0, 0), 3)  # Project goals only into the player's component.
    assert len(targets) == 3 and all(search(grid, (0, 0), p, 'bfs').success for p in targets)  # Euclidean proximity alone is insufficient.


def test_ml_no_fabricated_data():
    with pytest.raises(ValueError, match='Insufficient'):  # Empty logs fail before optional scientific imports.
        train([])  # This test does not train on invented sessions.
    assert 'survived' not in FEATURES and 'session' not in FEATURES  # Outcome/identity never enter X.
    assert .75 <= adapt(.75, 0) <= 1.25  # Difficulty stays within hard bounds.
    assert abs(adapt(1, 1) - 1) <= .021  # Each update is gradual.
    with pytest.raises(ValueError):  # Bad model outputs cannot drive adaptation.
        adapt(1, float('nan'))  # A nonfinite prediction must be rejected.


def test_ml_incomplete_and_conflicting_outcomes():
    with pytest.raises(ValueError, match='Insufficient'):  # An unfinished session is excluded, not assigned a synthetic target.
        completed_records([{'session': 'unfinished', 'health': 50}])  # Schema-validation fixture only; never fitted or exported as gameplay.
    with pytest.raises(ValueError, match='Inconsistent'):  # One session cannot contain conflicting final outcomes.
        completed_records([{'session': 'conflict', 'survived': 0}, {'session': 'conflict', 'survived': 1}])  # Invalid-record unit fixture, not training data.
    with pytest.raises(ValueError, match='survived'):  # Outcomes must be binary scalars.
        completed_records([{'session': 'invalid', 'survived': []}])  # Malformed target must raise ValueError rather than a set/hash crash.


def test_benchmark_reproducibility():
    assert problems(17) == problems(17)  # Equal seeds produce identical graph/cost/start/goal cases.
    assert problems(17) != problems(18)  # The seed genuinely controls generation.


def test_moving_ai():
    assert parse_map('type octile\nheight 2\nwidth 3\nmap\n.@.\nGSW') == [[1, 0, 1], [1, 2, 0]]  # Documented terrain conversion.
    scenario = parse_scen('version 1\n0 test.map 3 2 0 0 2 1 2.414')[0]  # Standard source x/y coordinates.
    assert scenario['start'] == (0, 0) and scenario['goal'] == (1, 2)  # Internal representation is row/column.
    assert scenario['octile_reference_unused'] == 2.414  # Keep provenance without comparing incompatible reference costs.
    for text in ['bad', 'type octile\nwidth 2\nheight 3\nmap\n..\n..\n..']:  # Header labels and formats must be checked.
        with pytest.raises(ValueError):  # Malformed dimensions cannot be silently swapped.
            parse_map(text)  # The import should fail clearly.
    for text in ['version 2', 'version 1\n0 map 3 2 0 0 3 1 2.4', 'version 1\n0 map 3 2 0 0 2 1 nan']:  # Unsupported version, outside endpoint and nonfinite reference.
        with pytest.raises(ValueError):  # Invalid scenarios must not reach the benchmark loop.
            parse_scen(text)  # Test the parser rather than a renderer fallback.
