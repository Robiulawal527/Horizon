// Verify the actual static preview rather than assuming Next start supports static export.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const port = 43917;
const child = spawn(process.execPath, ["scripts/serve.mjs"], {
  env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
  stdio: ["ignore", "pipe", "pipe"],
});
const base = `http://127.0.0.1:${port}`;
try {
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try {
      const response = await fetch(base);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      /* Wait for the owned child to bind its port. */
    }
    if (child.exitCode !== null)
      throw new Error("Static server exited before it was ready");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, "Static export must serve successfully");
  const index = await fetch(base);
  assert.match(await index.text(), /DEADZONE/);
  const worker = await fetch(base + "/ai-worker.js");
  assert.equal(worker.status, 200);
  assert.match(worker.headers.get("content-type"), /javascript/);
  const python = await fetch(base + "/python/ai.py");
  assert.equal(python.status, 200);
  assert.match(await python.text(), /def search/);
  const head = await fetch(base, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal((await fetch(base, { method: "POST" })).status, 405);
  assert.equal((await fetch(base + "/%00")).status, 400);
  assert.notEqual(
    (await fetch(base + "/%2e%2e/README.md")).status,
    200,
    "Source files must not escape the out directory",
  );
  assert.equal((await fetch(base + "/missing-asset")).status, 404);
  console.log(
    "Static release: HTML, worker MIME, Python asset, HEAD, write rejection and path boundaries passed.",
  );
} finally {
  child.kill("SIGTERM");
}
