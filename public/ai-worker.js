// One dedicated worker owns Python; rendering and input stay on the main thread.
let runtime; // Cache a healthy initialization promise for later pathfinding batches.
let chain = Promise.resolve(); // Serialize requests because they share one Python interpreter.

async function initialize() {
  const { loadPyodide } = await import(
    "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs"
  ); // Pin a compatible WebAssembly Python runtime.
  const python = await loadPyodide(); // Load Python without downloading optional scientific libraries.
  const controller = new AbortController(); // A missing Python source file must have a bounded network wait.
  const timer = setTimeout(() => controller.abort(), 20_000); // Stop the source fetch if the host does not answer.
  try {
    const response = await fetch("/python/ai.py", {
      signal: controller.signal,
    }); // Reuse the exact manual algorithms tested by native Python.
    if (!response.ok) throw new Error("Python source unavailable"); // HTTP errors must not be evaluated as Python source.
    await python.runPythonAsync(await response.text()); // Define the renderer-independent algorithm functions once.
    return python; // Reuse this interpreter after successful initialization.
  } finally {
    clearTimeout(timer); // Release the fetch timeout after success or failure.
  }
}

self.onmessage = ({ data }) => {
  // Accept ID-tagged batches from lib/ai.ts.
  const run = async () => {
    // Defer work until the previous request has finished using Python globals.
    try {
      runtime ||= initialize(); // The first request starts Python; later requests reuse it.
      const python = await runtime; // Await a cold runtime without blocking browser rendering.
      python.globals.set("request_payload", JSON.stringify(data.payload)); // Transfer endpoints and costs as safe JSON rather than executable code.
      const result = JSON.parse(
        await python.runPythonAsync("batch_json(request_payload)"),
      ); // Run the manual Python batch function and decode its standardized results.
      self.postMessage({ id: data.id, result }); // Return one result list to the matching caller.
    } catch (error) {
      runtime = undefined; // A failed startup must be retryable instead of permanently caching a rejected promise.
      self.postMessage({
        id: data.id,
        error: error instanceof Error ? error.message : String(error),
      }); // Explain a real failure rather than returning a fake route.
    }
  };
  chain = chain.then(run, run); // Even an unexpected previous rejection must not permanently stop the queue.
};
