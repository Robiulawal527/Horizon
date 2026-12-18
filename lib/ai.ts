/** The only browser pathfinding entry point: every route is calculated by Python. */
export type Cell = [number, number]; // Store navigation positions as [row, column].
export type Algorithm = "astar" | "bfs" | "ucs" | "greedy" | "dfs"; // Match the manual implementations in ai.py.
export type PathRequest = { start: Cell; goal: Cell }; // One zombie or Arena experiment supplies its two endpoints.
export type SearchResult = {
  path: Cell[]; // Ordered navigation cells, including both endpoints on success.
  path_length: number; // Number of transitions, not the number of cells.
  path_cost: number; // Actual weighted entry cost for every search method.
  nodes_expanded: number; // Number of nodes removed from the search frontier.
  execution_time: number; // Python computation time in seconds, excluding message transport.
  peak_memory: number | null; // Null when expensive memory instrumentation was not requested.
  success: boolean; // Distinguish an unreachable goal from a zero-cost start-equals-goal result.
  expansion_order: Cell[]; // Node expansion history for educational visualization.
  frontier: Cell[]; // Remaining frontier at termination, not animated frontier history.
};

type PendingRequest = {
  resolve: (results: SearchResult[]) => void; // Complete the caller's asynchronous batch.
  reject: (error: Error) => void; // Report a recoverable worker, timeout or search failure.
  timer: ReturnType<typeof setTimeout>; // Every pending batch must eventually settle.
  count: number; // Validate that the response has one result per requested path.
};

let worker: Worker | null = null; // Lazily create one dedicated worker after a browser request.
let nextId = 0; // Monotonic IDs prevent old responses from matching a restarted request.
let retryAfter = 0; // Briefly back off after a transport failure instead of repeatedly downloading Python.
const pending = new Map<number, PendingRequest>(); // Correlate responses without blocking the rendering thread.
const DEFAULT_TIMEOUT_MS = 90_000; // Allow a cold Pyodide download while still bounding failures.

function stopWorker(message: string, backoff = true): void {
  const previous = worker; // Save the old worker before invalidating its response handlers.
  worker = null; // Late messages from that worker must be ignored.
  previous?.terminate(); // Stop a hung Python computation or abandoned runtime download.
  retryAfter = backoff ? Date.now() + 2_000 : 0; // Let a deliberate Retry button bypass automatic backoff.
  for (const request of pending.values()) {
    // A crashed worker affects every queued batch.
    clearTimeout(request.timer); // Prevent stale timers from terminating a later replacement worker.
    request.reject(new Error(message)); // Settle every promise so Controller.busy can be cleared.
  }
  pending.clear(); // Release all callback references after failure or explicit reset.
}

export function resetAI(): void {
  stopWorker("Python AI restarted. Please retry the request.", false); // A user-requested retry starts with a fresh runtime and no delay.
}

function validResult(value: unknown): value is SearchResult {
  if (!value || typeof value !== "object") return false; // Do not trust malformed or truncated worker messages.
  const result = value as Partial<SearchResult>; // Check only after confirming an object exists.
  const cells = (list: unknown) =>
    Array.isArray(list) &&
    list.every(
      (position) =>
        Array.isArray(position) &&
        position.length === 2 &&
        position.every((value) => Number.isInteger(value) && value >= 0),
    ); // Enforce row/column pairs before the renderer reads path coordinates.
  return (
    cells(result.path) &&
    cells(result.expansion_order) &&
    cells(result.frontier) && // Presentation code needs three valid cell arrays.
    typeof result.success === "boolean" && // Search failure must have an explicit boolean flag.
    Number.isFinite(result.execution_time) &&
    result.execution_time! >= 0 && // Timing must remain a real nonnegative measurement.
    Number.isFinite(result.nodes_expanded) &&
    result.nodes_expanded! >= 0 && // Reject broken live metrics before they reach the HUD.
    Number.isFinite(result.path_length) &&
    result.path_length! >= 0 && // Path length is a nonnegative number of steps.
    Number.isFinite(result.path_cost) &&
    result.path_cost! >= 0
  ); // Weighted path cost must also be a finite measurement.
}

function createWorker(): Worker {
  const active = new Worker("/ai-worker.js", { type: "module" }); // Execute Python and WebAssembly outside the rendering thread.
  worker = active; // Mark this exact instance as the one allowed to answer requests.
  active.onmessage = ({ data }) => {
    // Receive one ID-correlated batch without sharing Python globals with React.
    if (worker !== active || !data || typeof data.id !== "number") return; // Discard messages from an old worker or an invalid envelope.
    const request = pending.get(data.id); // Look up the caller waiting for this ID.
    if (!request) return; // Ignore late responses to timed-out or explicitly cancelled requests.
    clearTimeout(request.timer); // This response arrived within the bounded wait.
    pending.delete(data.id); // A batch must settle at most once.
    if (data.error) {
      request.reject(new Error(String(data.error)));
      return;
    } // Preserve readable Python errors without pretending a route exists.
    if (
      !Array.isArray(data.result) ||
      data.result.length !== request.count ||
      !data.result.every(validResult)
    ) {
      // Validate the standardized result interface.
      request.reject(
        new Error(
          "Python AI returned an invalid search response. Retry the mission.",
        ),
      ); // Keep malformed data out of zombie movement.
      return; // This request is finished even though validation failed.
    }
    request.resolve(data.result); // Deliver actual Python paths and measurements to the caller.
  };
  active.onerror = (event) => {
    // A module-download, syntax or runtime crash must not leave promises hanging.
    if (worker !== active) return; // An error from a discarded instance cannot stop its replacement.
    event.preventDefault?.(); // We provide readable status feedback instead of an unhandled browser error.
    stopWorker(
      "Python AI could not start. Check network/CDN access, then retry the mission.",
    ); // Reject pending work and permit a later fresh worker.
  };
  active.onmessageerror = () => {
    // Structured-clone failures need the same recovery as worker crashes.
    if (worker === active)
      stopWorker("Python AI response could not be decoded. Retry the mission."); // Avoid a permanently busy controller.
  };
  return active; // Reuse this worker for later asynchronous batches.
}

export function paths(
  grid: number[][],
  requests: PathRequest[],
  algorithm: Algorithm,
  options: { timeoutMs?: number } = {},
): Promise<SearchResult[]> {
  if (requests.length === 0) return Promise.resolve([]); // A cleared wave needs no worker message or Python startup.
  if (typeof Worker === "undefined")
    return Promise.reject(
      new Error("This browser does not support Web Workers."),
    ); // Explain an unsupported platform instead of crashing React.
  if (Date.now() < retryAfter)
    return Promise.reject(
      new Error("Python AI is reconnecting. Please retry in a moment."),
    ); // Bound rapid repeated startup attempts after a failure.
  const requestedTimeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS; // Tests may choose a short deadline without changing production defaults.
  if (!Number.isFinite(requestedTimeout) || requestedTimeout <= 0)
    return Promise.reject(
      new Error("AI timeout must be a positive finite number."),
    ); // Reject invalid timer configuration explicitly.
  return new Promise((resolve, reject) => {
    // Preserve responsive rendering while Python processes the batch.
    let active: Worker; // A worker constructor itself can fail under browser policy.
    try {
      active = worker ?? createWorker();
    } catch {
      // Initialize lazily or reuse the healthy runtime.
      reject(new Error("Python AI worker is blocked by this browser."));
      return;
    } // Keep browser-policy failures recoverable.
    const id = ++nextId; // Assign a unique ID before posting any data.
    const timer = setTimeout(() => {
      // A lost response must never freeze AI permanently.
      if (pending.has(id) && worker === active)
        stopWorker(
          "Python AI timed out. Check network access, then retry the mission.",
        ); // Terminate the hung queue and settle all its callers.
    }, requestedTimeout);
    pending.set(id, { resolve, reject, timer, count: requests.length }); // Register before posting so even an immediate response can be correlated.
    try {
      active.postMessage({ id, payload: { grid, requests, algorithm } });
    } catch {
      // Send plain serializable data rather than renderer objects.
      stopWorker("Python AI request could not be sent. Retry the mission.");
    } // Recover from structured-clone or terminated-worker failures.
  });
}
