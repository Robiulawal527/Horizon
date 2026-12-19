import type { Algorithm } from "@/lib/ai"; // Reuse the worker's algorithm names.

export const ALGORITHMS: Algorithm[] = ["astar", "bfs", "ucs", "greedy", "dfs"]; // DFS is available as an exploration demonstration.
export const COMPARISON_ALGORITHMS = ALGORITHMS.slice(0, 4); // Compare the four primary course algorithms fairly.
export const ALGORITHM_NAMES: Record<Algorithm, string> = {
  astar: "A* Search",
  bfs: "Breadth-First Search",
  ucs: "Uniform Cost Search",
  greedy: "Greedy Best-First",
  dfs: "Depth-First Search",
};

/** Download browser-local results without uploading them to a server. */
export function downloadFile(
  data: string,
  name: string,
  type = "text/csv",
): void {
  const url = URL.createObjectURL(new Blob([data], { type })); // Convert the text into a downloadable file.
  const link = document.createElement("a"); // A temporary anchor starts the normal browser download.
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000); // Release the temporary URL after the browser has used it.
}

/** Storage can be unavailable in private browsing, full disks, or restricted frames. */
export function readLocalJSON<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; // Use the fallback when no value exists.
  } catch {
    return fallback; // Malformed or inaccessible data must never crash the game.
  }
}

export function writeLocalJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value)); // Save only to this browser and device.
    return true;
  } catch {
    return false; // The caller can show a clear non-blocking message.
  }
}
