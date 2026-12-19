"""Manual search algorithms shared by the browser worker and native Python tests.

A cell stores the cost of ENTERING it. Zero means blocked. Search uses four
cardinal neighbours, so scaled Manhattan distance is admissible for A*.
"""

import json  # Convert worker messages to/from ordinary Python values.
import math  # Reject NaN and infinity, which would break heap comparisons.
from collections import deque  # FIFO queue used by Breadth-First Search.
from dataclasses import asdict, dataclass  # A common result format for every algorithm.
from heapq import heappop, heappush  # Priority queue for UCS, Greedy and A*.
from time import perf_counter  # Measure search time without rendering delays.

Cell = tuple[int, int]  # A grid position is (row, column), not (x, y).


@dataclass
class SearchResult:
    """Plain data only: the renderer must never be imported by this module."""

    path: list  # Ordered cells including both start and goal.
    path_length: int  # Number of moves, equal to len(path) - 1 on success.
    path_cost: float  # Sum of destination-cell costs; the start is free.
    nodes_expanded: int  # Number of valid queue removals processed.
    execution_time: float  # Elapsed seconds measured inside Python.
    peak_memory: int | None  # None unless a separate memory experiment supplies it.
    success: bool  # Distinguishes failure from a valid zero-cost start=goal path.
    expansion_order: list  # Visit history used by the educational Arena.
    frontier: list  # Final open cells, not the whole animated frontier history.


def validate_grid(grid):
    """Reject malformed terrain while accepting an empty map as an unsolved task."""
    if not isinstance(grid, (list, tuple)):  # JSON maps arrive as nested lists.
        raise ValueError('Expected a rectangular grid')  # Report an explainable input error.
    if not grid:  # Empty maps have no valid starting cell.
        return  # Search returns success=False for this case.
    if not all(isinstance(row, (list, tuple)) for row in grid):  # Every row must be a sequence.
        raise ValueError('Expected a rectangular grid')  # Prevent indexing a scalar row.
    width = len(grid[0])  # The first row defines the required width.
    for row in grid:  # Validate each row exactly once.
        if len(row) != width:  # Ragged rows are not a rectangular navigation grid.
            raise ValueError('Expected rectangular nonnegative finite costs')  # Reject the map.
        for value in row:  # A wall is zero; all traversable values are positive costs.
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
                raise ValueError('Expected rectangular nonnegative finite costs')  # Reject invalid weights.


def valid(grid, position):
    """Return False for malformed, outside or blocked positions instead of crashing."""
    if not isinstance(position, (list, tuple)) or len(position) != 2:  # A cell needs exactly two coordinates.
        return False  # Invalid positions are ordinary failed searches.
    row, column = position  # Name the coordinates to avoid row/column confusion.
    if any(isinstance(v, bool) or not isinstance(v, int) for v in position):  # Floats cannot index cells.
        return False  # Do not silently round an invalid request.
    return bool(grid) and 0 <= row < len(grid) and 0 <= column < len(grid[row]) and grid[row][column] > 0


def neighbors(grid, position):
    row, column = position  # Expand from the current row and column.
    candidates = [(row - 1, column), (row, column + 1), (row + 1, column), (row, column - 1)]  # N/E/S/W order is deterministic.
    return [candidate for candidate in candidates if valid(grid, candidate)]  # Walls/outside cells are excluded.


def manhattan(a, b):
    return abs(a[0] - b[0]) + abs(a[1] - b[1])  # Cardinal moves change one coordinate by one.


def reconstruct_path(parent, goal):
    path = []  # Collect the route backwards from the goal.
    current = goal  # Begin at the reached goal cell.
    while current is not None:  # The start's parent is the stopping marker None.
        path.append(current)  # Save the current route cell.
        current = parent[current]  # Follow the predecessor toward the start.
    path.reverse()  # The game needs start-to-goal order.
    return path  # Reconstruction does not change the search metrics.


def search(grid, start, goal, algorithm='astar', max_expansions=None):
    """BFS/DFS discover once; UCS/A* relax costs and skip stale heap entries.

    ``max_expansions`` is an optional safety bound: a cut-off search reports
    failure honestly instead of inventing a route. The default None keeps every
    existing caller's behavior unchanged.
    """
    if algorithm not in ('bfs', 'dfs', 'ucs', 'greedy', 'astar'):  # Only implemented algorithms may be selected.
        raise ValueError('Unknown algorithm')  # Never silently substitute another search.
    if max_expansions is not None and (
        isinstance(max_expansions, bool)
        or not isinstance(max_expansions, int)
        or max_expansions < 0
    ):
        raise ValueError('max_expansions must be a nonnegative integer or None')  # Reject ambiguous browser payloads.
    begin = perf_counter()  # Start timing before input validation and frontier setup.
    validate_grid(grid)  # Check terrain once, outside the neighbour loop.
    if not valid(grid, start) or not valid(grid, goal):  # Reject blocked/outside/malformed endpoints safely.
        return SearchResult([], 0, 0, 0, perf_counter() - begin, None, False, [], [])  # No nodes were expanded.
    start, goal = tuple(start), tuple(goal)  # Tuples can be dictionary/set keys.
    minimum = min(value for row in grid for value in row if value > 0)  # Scale h even when costs are fractional.
    parent = {start: None}  # Predecessor links later reconstruct the path.
    costs = {start: 0}  # g(start)=0 because the starting terrain is not entered.
    expanded = []  # Store actual processed cells for Arena animation.
    opened = {start}  # Track the final frontier separately from obsolete heap entries.
    queue = deque([start])  # BFS uses popleft; DFS uses pop on the same deque.
    heap = [(0, 0, start)]  # Each priority entry stores (f, g_at_insertion, cell).
    found = False  # Success becomes true only when the goal is removed from the frontier.
    uses_queue = algorithm in ('bfs', 'dfs')  # Uninformed queue/stack searches do not need a heap.
    while queue if uses_queue else heap:  # Stop when no candidate remains.
        if max_expansions is not None and len(expanded) >= max_expansions:
            break  # A bounded search stops honestly with success=False, never a partial path.
        if uses_queue:  # BFS and DFS differ only in which end is removed.
            current = queue.pop() if algorithm == 'dfs' else queue.popleft()  # LIFO versus FIFO.
        else:  # UCS, Greedy and A* take the minimum-priority entry.
            _, recorded_cost, current = heappop(heap)  # The heap also remembers the old g value.
            if recorded_cost != costs[current]:  # A better route may have replaced this entry.
                continue  # Obsolete entries must not be expanded or counted.
        opened.discard(current)  # This cell is being processed rather than waiting.
        expanded.append(current)  # Count this valid expansion, including the goal.
        if current == goal:  # Goal testing after removal preserves UCS/A* optimality.
            found = True  # Goal reached; only UCS/A* guarantee minimum cost under the documented conditions.
            break  # Do not explore unnecessary remaining frontier nodes.
        for nxt in neighbors(grid, current):  # Consider only valid cardinal moves.
            candidate_cost = costs[current] + grid[nxt[0]][nxt[1]]  # g(next)=g(current)+entry cost.
            can_relax = algorithm in ('ucs', 'astar')  # Only these methods optimize accumulated cost.
            if nxt in costs and not (can_relax and candidate_cost < costs[nxt]):  # Skip unchanged/worse routes.
                continue  # BFS/DFS/Greedy deliberately keep their first discovery.
            costs[nxt] = candidate_cost  # Store the best known route cost for this method.
            parent[nxt] = current  # Remember which route produced that cost.
            opened.add(nxt)  # The cell is waiting to be processed.
            if uses_queue:  # BFS/DFS ignore terrain when choosing expansion order.
                queue.append(nxt)  # Add at the right end; removal policy chooses BFS or DFS.
            else:  # Informed/weighted searches use different evaluation functions.
                heuristic = manhattan(nxt, goal) * minimum  # A lower bound on remaining weighted cost.
                if algorithm == 'ucs':  # Uniform Cost Search has no heuristic term.
                    priority = candidate_cost  # f(n)=g(n).
                elif algorithm == 'greedy':  # Greedy follows the heuristic alone.
                    priority = heuristic  # f(n)=h(n); optimality is not guaranteed.
                else:  # A* combines progress so far and estimated work remaining.
                    priority = candidate_cost + heuristic  # f(n)=g(n)+h(n).
                heappush(heap, (priority, candidate_cost, nxt))  # Tuple ties remain deterministic.
    path = reconstruct_path(parent, goal) if found else []  # Failed searches have no invented route.
    return SearchResult(path, max(0, len(path) - 1), costs[goal] if found else 0, len(expanded), perf_counter() - begin, None, found, expanded, sorted(opened))


def batch_json(payload):
    data = json.loads(payload)  # Decode one TypeScript-to-Python worker message.
    if not isinstance(data, dict) or not isinstance(data.get('requests'), list):
        raise ValueError('Expected a payload with a requests list')  # Malformed batches surface as Python errors.
    results = []  # Preserve request order so each zombie receives its own result.
    for request in data['requests']:  # A batch reduces worker messaging overhead.
        limit = request.get('max_expansions', data.get('max_expansions')) if isinstance(request, dict) else data.get('max_expansions')  # Per-request overrides the batch default.
        result = search(data['grid'], request['start'], request['goal'], data.get('algorithm', 'astar'), limit)  # Execute actual Python search.
        results.append(asdict(result))  # Dataclass fields become JSON-serializable plain data.
    return json.dumps(results, allow_nan=False)  # Reject nonstandard JSON numerical values.
