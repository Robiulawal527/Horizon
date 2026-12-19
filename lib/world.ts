import type { Cell } from "./ai"; // Navigation coordinates are [row, column] pairs.

export const SIZE = 20; // The playable city contains twenty rows and twenty columns.
export const UNIT = 3; // Each navigation cell occupies a three-metre square.

/** Create reproducible wide streets around four blocked city lots. */
export function makeGrid(size = SIZE, seed = 17): number[][] {
  if (!Number.isInteger(size) || size < 3 || size > 100)
    throw new RangeError("Map size must be an integer from 3 to 100"); // Bound memory use and reject malformed settings.
  if (!Number.isFinite(seed)) throw new RangeError("Map seed must be finite"); // A broken seed must not silently destroy reproducibility.
  let state = seed >>> 0; // Keep deterministic random-generator state as an unsigned integer.
  const random = () =>
    (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296; // Generate repeatable values without external libraries.
  const block = (value: number) =>
    (value >= 4 && value <= 7) || (value >= 11 && value <= 14); // Define the authored city-lot coordinate intervals.
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) => {
      // Store entry costs in a rectangular two-dimensional array.
      if (row === 0 || column === 0 || row === size - 1 || column === size - 1)
        return 0; // Surround the city with an impassable boundary.
      if (block(row) && block(column)) return 0; // Reserve four city lots for solid buildings.
      const sidewalk =
        [3, 8, 10, 15].includes(row) || [3, 8, 10, 15].includes(column); // Give pavement a documented higher traversal cost.
      return sidewalk ? 2 : random() < 0.035 ? 4 : 1; // Use cost two for sidewalks, four for occasional debris and one for roads.
    }),
  );
}

export const grid = makeGrid(); // Rendering, collision and Python requests share this exact map.
export const supplies: Cell[] = [
  [2, 10],
  [10, 17],
  [17, 10],
]; // Place the three required crates on reachable cells.
export const evacuation: Cell = [18, 18]; // The extraction pad is near the opposite corner of the city.
export const spawns: Cell[] = [
  [2, 7],
  [7, 2],
  [10, 10],
  [2, 17],
  [17, 2],
  [10, 18],
  [18, 10],
  [17, 17],
  [9, 2],
  [2, 9],
  [9, 17],
  [17, 9],
]; // Keep authored enemy spawn candidates separate from their runtime selection.
export const world = (position: Cell): [number, number, number] => [
  position[1] * UNIT,
  0,
  position[0] * UNIT,
]; // Convert [row, column] to [x, ground height, z].
export const cell = (x: number, z: number): Cell => [
  Math.round(z / UNIT),
  Math.round(x / UNIT),
]; // Cell squares extend halfway between their centre coordinates.

export function walkable(
  x: number,
  z: number,
  map = grid,
  radius = 0.32,
): boolean {
  if (![x, z, radius].every(Number.isFinite) || radius < 0) return false; // Invalid positions must never bypass collision.
  return [-radius, radius].every((dx) =>
    [-radius, radius].every((dz) => {
      // Probe all four corners of the player or zombie footprint.
      const [row, column] = cell(x + dx, z + dz); // Convert this footprint corner back to a navigation cell.
      const cost = map[row]?.[column]; // Optional access safely rejects cells outside the rectangular map.
      return typeof cost === "number" && Number.isFinite(cost) && cost > 0; // Only finite positive-cost terrain can be occupied.
    }),
  );
}
