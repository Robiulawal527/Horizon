// Serve Next's static export using Node; players do not need a Python installation.
import { createServer } from "node:http"; // Use the standard HTTP server instead of another dependency.
import { readFile, stat } from "node:fs/promises"; // Resolve requested files asynchronously.
import { resolve, extname, sep } from "node:path"; // Keep requests inside the generated output directory.
const root = resolve("out"); // The production build writes all public assets here.
const port = Number(process.env.PORT || 3000); // Allow a local preview to choose another port.
const host = process.env.HOST || "127.0.0.1"; // Local previews listen only on loopback by default.
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".py": "text/plain; charset=utf-8",
  ".csv": "text/csv",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
}; // Browsers require correct script and WebAssembly MIME types.
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT must be an integer between 1 and 65535"); // Reject an invalid configuration early.
const server = createServer(async (request, response) => {
  if (!["GET", "HEAD"].includes(request.method || "")) {
    response.writeHead(405);
    response.end();
    return;
  } // Static hosting never accepts data writes.
  try {
    const pathname = decodeURIComponent(
      new URL(request.url || "/", "http://localhost").pathname,
    ); // Ignore query strings while decoding the requested path.
    if (pathname.includes("\0") || pathname.includes("\\")) {
      response.writeHead(400);
      response.end("Invalid path");
      return;
    } // Reject ambiguous filesystem input.
    let filename = resolve(root, "." + pathname); // Convert a URL into an absolute candidate file.
    if (!filename.startsWith(root + sep) && filename !== root) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    } // Never read source files or credentials outside out.
    const info = await stat(filename); // Check whether this request refers to a file or directory.
    if (info.isDirectory()) filename = resolve(filename, "index.html"); // Serve the exported route entry inside a directory.
    const body = await readFile(filename); // Read only the selected generated asset.
    response.writeHead(200, {
      "Content-Type": types[extname(filename)] || "application/octet-stream",
      "Cache-Control": pathname.startsWith("/_next/static/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
      "X-Content-Type-Options": "nosniff",
    }); // Fingerprinted bundles can be cached; HTML should refresh after a deployment.
    response.end(request.method === "HEAD" ? undefined : body); // HEAD returns the same headers without the asset bytes.
  } catch (error) {
    const status = error instanceof URIError ? 400 : 404; // Invalid URL escaping differs from a missing file.
    response.writeHead(status, { "Content-Type": "text/plain" }); // Avoid leaking a local absolute path or stack trace.
    response.end(status === 400 ? "Invalid URL" : "Not found"); // Return a small actionable response.
  }
});
server.listen(port, host, () =>
  console.log(`DEADZONE preview: http://${host}:${port}`),
); // Print the actual local URL for verification.
