import assert from "node:assert/strict"; // Verify real promise and recovery behaviour, not a JavaScript pathfinding substitute.
import { paths, resetAI } from "../lib/ai.ts"; // Exercise the actual browser-to-worker client in isolation.

const instances = []; // Keep fake transport instances observable to these tests.
class FakeWorker {
  constructor(url, options) {
    this.url = url;
    this.options = options;
    this.messages = [];
    this.terminated = false;
    instances.push(this);
  } // Emulate only Worker transport, never Python algorithms.
  postMessage(message) {
    this.messages.push(message);
  } // Let each test inspect the real serialized batch.
  terminate() {
    this.terminated = true;
  } // Record whether recovery discards a failed transport.
  reply(result, id = this.messages.at(-1).id) {
    this.onmessage({ data: { id, result } });
  } // Deliver a deterministic protocol response.
}
globalThis.Worker = FakeWorker; // Node has no browser Worker, so provide a controlled message transport.
const map = [[1, 1]]; // This fixture verifies protocol shape rather than pathfinding quality.
const requests = [{ start: [0, 0], goal: [0, 1] }]; // Preserve the same endpoint shape used by real gameplay.
const result = {
  path: [
    [0, 0],
    [0, 1],
  ],
  path_length: 1,
  path_cost: 1,
  nodes_expanded: 2,
  execution_time: 0.001,
  peak_memory: null,
  success: true,
  expansion_order: [
    [0, 0],
    [0, 1],
  ],
  frontier: [],
}; // Use an explicit result envelope without claiming measured benchmark data.

resetAI(); // Start each case with a clean transport state.
const first = paths(map, requests, "astar"); // Send one batch through the production client.
const firstWorker = instances.at(-1); // Inspect the worker created lazily for that batch.
assert.equal(firstWorker.url, "/ai-worker.js"); // Python must run in the dedicated worker URL.
assert.equal(firstWorker.options.type, "module"); // Pyodide's module loader needs module workers.
assert.deepEqual(firstWorker.messages[0].payload, {
  grid: map,
  requests,
  algorithm: "astar",
}); // Never silently change the user's algorithm or endpoints.
firstWorker.reply([result]); // Resolve the batch using the message envelope.
assert.deepEqual(await first, [result]); // Preserve every standardized metric on delivery.
assert.deepEqual(await paths(map, [], "astar"), []); // Empty waves need no worker message.

const malformed = paths(map, requests, "bfs"); // A malformed reply must not reach zombie motion.
const malformedRejected = assert.rejects(malformed, /invalid search response/); // Attach the rejection handler before replying.
firstWorker.reply([]); // The reply has fewer results than requested.
await malformedRejected; // Confirm the promise settles with a readable error.

const searchFailure = paths(map, requests, "ucs"); // Python may report a controlled exception.
const searchRejected = assert.rejects(searchFailure, /Invalid map/); // Preserve that explanation for the HUD.
firstWorker.onmessage({
  data: { id: firstWorker.messages.at(-1).id, error: "Invalid map" },
}); // Emulate a Python exception, not a transport crash.
await searchRejected; // A rejected search must still clear its timeout.

const waitingA = paths(map, requests, "astar"); // Multiple requests can wait on the same interpreter.
const waitingB = paths(map, requests, "greedy"); // A worker crash affects the entire queue.
const crashedA = assert.rejects(waitingA, /could not start/); // Attach both handlers before the crash.
const crashedB = assert.rejects(waitingB, /could not start/); // Every queued promise must settle.
firstWorker.onerror({ preventDefault() {} }); // Emulate a browser worker loading or runtime failure.
await Promise.all([crashedA, crashedB]); // No caller should remain permanently busy.
assert.ok(firstWorker.terminated); // Failed workers must not be reused.

resetAI(); // A deliberate Retry clears automatic backoff.
const recovered = paths(map, requests, "astar"); // A fresh request should be possible after failure.
const replacement = instances.at(-1); // Recovery creates a new transport instance.
assert.notEqual(replacement, firstWorker); // Do not keep a permanently failed runtime.
firstWorker.reply([result]); // A late message from the old worker must be ignored.
replacement.reply([result]); // Only the replacement worker may complete this request.
assert.deepEqual(await recovered, [result]); // Confirm successful recovery.

const timedOut = paths(map, requests, "astar", { timeoutMs: 10 }); // Use a short test-only deadline instead of waiting ninety seconds.
await assert.rejects(timedOut, /timed out/); // Lost responses must never hang forever.
assert.ok(replacement.terminated); // A hung queue is discarded before retry.
resetAI(); // Release timers and fake workers before the Node process exits.
await assert.rejects(
  paths(map, requests, "astar", { timeoutMs: NaN }),
  /positive finite/,
); // Reject invalid configuration instead of creating a broken timer.
console.log(
  "AI protocol, malformed response, Python error, crash, late message, timeout and retry checks passed",
); // Report only the checks actually executed.
