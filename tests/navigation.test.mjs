import assert from "node:assert/strict";
import {
  walkable,
  cell,
  world,
  grid,
  supplies,
  spawns,
  makeGrid,
} from "../lib/world.ts";
assert.deepEqual(cell(6, 6), [2, 2]);
assert.deepEqual(world([2, 3]), [9, 0, 6]);
assert.equal(walkable(0, 0), false);
assert.equal(walkable(6, 6), true);
assert.equal(walkable(10.4, 16.5), false);
for (const [r, c] of [...supplies, ...spawns]) assert.ok(grid[r][c]);
assert.equal(walkable(NaN, 6), false); // Invalid world coordinates cannot bypass collision.
assert.equal(walkable(6, Infinity), false); // Reject an infinite position explicitly.
assert.equal(walkable(6, 6, grid, -1), false); // A negative footprint is not a valid collision body.
assert.equal(walkable(0, 0, [[Infinity]], 0), false); // Nonfinite terrain is not traversable.
assert.deepEqual(makeGrid(20, 17), makeGrid(20, 17)); // The same seed must recreate identical terrain costs.
for (const size of [0, 2, 20.5, 101, NaN])
  assert.throws(() => makeGrid(size), RangeError); // Bound malformed map settings.
console.log(
  "Navigation, authored spawns, deterministic maps and radius collision checks passed",
);
