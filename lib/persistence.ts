/** Optional browser storage must never crash the game or invent session labels. */
export type GameplaySnapshot = {
  session: string;
  elapsed: number;
  health: number;
  stamina: number;
  distance: number;
  supplies: number;
  nearby: number;
  damage: number;
  collisions: number;
  kills: number;
  difficulty: string;
  algorithm: string;
  survived?: 0 | 1;
};
const LOG_KEY = "deadzone-gameplay"; // One documented key stores only consenting snapshots.
const MAX_RECORDS = 5000; // Bound local data size instead of growing storage forever.
export function readGameplay(
  storage?: Pick<Storage, "getItem">,
): GameplaySnapshot[] {
  try {
    // Private browsing, damaged JSON and unavailable storage are recoverable conditions.
    const target =
      storage ??
      (typeof window === "undefined" ? undefined : window.localStorage); // Access a browser storage getter only inside the protected block.
    if (!target) return []; // Node and unavailable browser storage have no records.
    const value: unknown = JSON.parse(target.getItem(LOG_KEY) || "[]"); // Parse the existing local records.
    return Array.isArray(value)
      ? value.filter((row) => row && typeof row.session === "string")
      : []; // Reject unrelated shapes.
  } catch {
    return [];
  } // An unavailable log is treated as empty, never as a gameplay failure.
}
export function appendGameplay(
  row: GameplaySnapshot,
  storage?: Pick<Storage, "getItem" | "setItem">,
): boolean {
  try {
    // Treat consented collection as optional rather than a required dependency.
    const target =
      storage ??
      (typeof window === "undefined" ? undefined : window.localStorage); // Resolve optional storage safely.
    if (!target) return false; // No browser storage means no collection.
    const rows = readGameplay(target); // Read previously recorded genuine observations.
    rows.push(row); // Add one snapshot containing only information known now.
    target.setItem(LOG_KEY, JSON.stringify(rows.slice(-MAX_RECORDS))); // Retain a bounded recent history.
    return true; // Report whether the write actually succeeded.
  } catch {
    return false;
  } // Storage quotas must not stop the render loop.
}
export function completeGameplay(
  session: string,
  survived: 0 | 1,
  storage?: Pick<Storage, "getItem" | "setItem">,
): boolean {
  try {
    // Label only the session that this controller owns.
    const target =
      storage ??
      (typeof window === "undefined" ? undefined : window.localStorage); // Resolve storage without an unhandled SecurityError.
    if (!target) return false; // There are no local records to label.
    const rows = readGameplay(target); // Keep records from other runs unchanged.
    let matched = false; // Avoid creating a fabricated row for an unrecorded session.
    for (const row of rows) {
      // Check every recorded snapshot's session identifier.
      if (row.session === session) {
        row.survived = survived;
        matched = true;
      } // Attach the terminal target, never a model input.
    }
    if (matched) target.setItem(LOG_KEY, JSON.stringify(rows)); // Persist only when genuine snapshots exist.
    return matched; // Let the caller know whether any records were labeled.
  } catch {
    return false;
  } // Logging failure must not prevent victory or defeat.
}
