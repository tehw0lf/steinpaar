/**
 * Liefert `dist/` selbst aus, damit ein Test eine neue Version veröffentlichen
 * kann: Den Abruf des Service Workers fängt Playwright nicht ab.
 */
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".txt": "text/plain",
  ".webmanifest": "application/manifest+json",
};

export async function serveBuild() {
  let release = "";
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url!, "http://localhost");
    const path = pathname === "/" ? "/index.html" : pathname;
    try {
      let body = await readFile(`dist${path}`);
      if (path === "/sw.js") body = Buffer.concat([body, Buffer.from(release)]);
      response.writeHead(200, {
        "content-type": TYPES[extname(path)] ?? "application/octet-stream",
        "cache-control": "no-cache",
      });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    publish() {
      release = "\n// neue Version";
    },
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}
