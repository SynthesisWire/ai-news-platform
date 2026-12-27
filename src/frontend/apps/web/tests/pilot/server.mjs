// Test-only loopback file server. Never deployed with the pilot.
import { createServer } from "node:http";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join, sep } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const root = resolve("../../../..");
const output = mkdtempSync(join(tmpdir(), "sw-pilot-browser-"));
execFileSync(process.execPath, ["scripts/build-public-pilot.mjs", output], {
  cwd: root,
});
const server = createServer((req, res) => {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405);
    res.end();
    return;
  }
  try {
    const path = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (!path.startsWith("/ai-news-platform/")) throw new Error();
    let relative = path.slice("/ai-news-platform/".length);
    if (relative.endsWith("/") || !relative) relative += "index.html";
    const file = resolve(output, relative);
    if (!file.startsWith(output + sep)) throw new Error();
    const body = readFileSync(file);
    res.writeHead(200, {
      "Content-Security-Policy":
        "default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'",
      "Content-Type": file.endsWith(".css")
        ? "text/css"
        : file.endsWith(".json")
          ? "application/json"
          : "text/html; charset=utf-8",
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});
server.listen(3125, "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    server.close();
    rmSync(output, { recursive: true, force: true });
    process.exit();
  });
