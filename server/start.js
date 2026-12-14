import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApi } from "./api.js";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
if (!existsSync(root + "app/index.html")) throw Error("Run npm run build before starting UpNext.");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".glb": "model/gltf-binary",
  ".txt": "text/plain; charset=utf-8",
};
const contentPolicy = (allowWasm = false) => {
  const wasm = allowWasm ? " 'wasm-unsafe-eval'" : "";
  return `default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; script-src 'self'${wasm}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob:`;
};
const api = createApi();
const server = createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", contentPolicy());
  api.handle(req, res, () => {
    try {
      const url = new URL(req.url, "http://localhost");
      const path = decodeURIComponent(url.pathname);
      if (!["GET", "HEAD"].includes(req.method) || path.includes("\0") || path.includes("\\"))
        throw Error();
      if (path === "/app") {
        res.writeHead(308, { Location: "/app/" + url.search });
        res.end();
        return;
      }
      const filename = path === "/app/" ? "app/index.html" : path === "/" ? "index.html" : path.slice(1);
      const file = resolve(root, filename);
      if (!file.startsWith(root) || !types[extname(file)]) throw Error();
      const stat = statSync(file);
      if (!stat.isFile()) throw Error();
      // The landing page's 3D phone decoder uses WebAssembly.
      if (file === resolve(root, "index.html")) {
        res.setHeader("Content-Security-Policy", contentPolicy(true));
      }
      res.setHeader("Content-Type", types[extname(file)]);
      res.setHeader("Content-Length", stat.size);
      res.setHeader(
        "Cache-Control",
        filename.startsWith("assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      );
      if (req.method === "HEAD") return res.end();
      createReadStream(file)
        .on("error", () => res.destroy())
        .pipe(res);
    } catch {
      res.writeHead(404);
      res.end("Page not found");
    }
  });
});
const port = Number(process.env.PORT || 4173),
  host = process.env.HOST || "localhost";
server.listen(port, host, () => console.log(`UpNext listening on http://${host}:${server.address().port}`));
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(() => api.close()));
