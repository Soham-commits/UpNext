import { spawn } from "node:child_process";
import { createSite } from "./site.js";

const { api, server } = createSite();
const port = Number(process.env.PORT || 4173),
  host = process.env.HOST || "localhost";
server.on("error", (err) => {
  if (err.code !== "EADDRINUSE") throw err;
  console.error(
    "Port " +
      port +
      " is busy. If UpNext is already open, use its existing terminal and browser tab. Otherwise choose a different PORT.",
  );
  api.close();
  process.exitCode = 1;
});
server.listen(port, host, () => {
  const origin = `http://${host}:${server.address().port}`;
  console.log("UpNext listening on " + origin);
  if (!process.argv.includes("--open") || !["localhost", "127.0.0.1"].includes(host)) return;
  const url = origin + "/app/#jobs";
  console.log("Open " + url + " and keep this window open. Press Ctrl+C to stop.");
  const command =
    process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer.exe" : "xdg-open";
  const child = spawn(command, [url], { stdio: "ignore", detached: true });
  child.on("error", () => console.log("Open the link above in your browser."));
  child.unref();
});
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(() => api.close()));
