import { openStore } from "./store.js";
import { scheduler } from "./schedule.js";
import { details, findJobs, github, parseListing, Problem } from "./sources.js";
import { assist, deliver } from "./providers.js";
import { blank } from "../src/app/domain.js";

async function bodyOf(req) {
  if (req.method === "GET") return {};
  if (
    req.headers["x-upnext"] !== "workspace" ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    throw new Problem("Use the UpNext app for this action.", 403);
  const data = [];
  let length = 0;
  for await (const part of req) {
    length += part.length;
    if (length > 8_000_000) throw new Problem("Reduce the file size and try again.", 413);
    data.push(part);
  }
  try {
    return JSON.parse(Buffer.concat(data).toString() || "{}") || {};
  } catch {
    throw new Problem("Invalid data.");
  }
}
export function createApi({ directory, clock = true } = {}) {
  const store = openStore(directory);
  const worker = scheduler(store);
  const requests = new Map();
  let busy = false;
  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      await worker.tick();
    } finally {
      busy = false;
    }
  }
  const timer = clock && setInterval(refresh, 30000);
  if (timer) {
    timer.unref();
    refresh();
  }
  function limit(key, max) {
    const now = Date.now();
    if (requests.size > 5000) for (const [id, v] of requests) if (v.end <= now) requests.delete(id);
    if (!requests.has(key) || requests.get(key).end <= now)
      requests.set(key, { count: 0, end: now + 60000 });
    if (++requests.get(key).count > max)
      throw new Problem("Too many requests. Try again in a minute.", 429);
  }
  return {
    close: () => {
      clearInterval(timer);
      store.close();
    },
    handle: async (req, res, next) => {
      if (!req.url.startsWith("/api/")) return next();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");
      const send = (data) => res.end(JSON.stringify(data));
      try {
        const host = req.headers.host;
        if (
          req.headers["sec-fetch-site"] === "cross-site" ||
          (req.headers.origin && ![`https://${host}`, `http://${host}`].includes(req.headers.origin))
        )
          throw new Problem("Use the same UpNext site.", 403);
        const secure = req.socket.encrypted || process.env.UPNEXT_HTTPS === "1";
        const key = req.headers.cookie?.match(/(?:^|;\s*)upnext=([a-zA-Z0-9_-]+)/)?.[1];
        const id = store.user(key);
        const cookie = (key) =>
          res.setHeader(
            "Set-Cookie",
            `upnext=${key}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${key ? 15552000 : 0}${secure ? "; Secure" : ""}`,
          );
        const route = req.method + " " + req.url.split("?")[0].slice(5);
        const remote = req.socket.remoteAddress;
        limit(remote, 240);
        if (route === "GET session") return send(id ? store.get(id) : null);
        const body = await bodyOf(req);
        if (route === "POST start" || route === "POST login") {
          limit(route + remote, 18);
          if (id) throw new Problem("This browser already has an open workspace. Reload to continue.", 409);
          const { key, user } =
            route === "POST start"
              ? store.start(blank(body.data?.profile, body.data?.prefs), body.document)
              : store.resume(body.code);
          cookie(key);
          return send(user);
        }
        if (route === "POST github") {
          limit(route + remote, 12);
          return send(await github(body));
        }
        if (!id)
          throw new Problem(
            "Your session has ended. Reload and open your workspace with your access code.",
            401,
          );
        if (req.method !== "GET" && req.headers["x-upnext-id"] !== id)
          throw new Problem("The active workspace changed. Reload to continue.", 409);
        if (route === "PUT state") return send(store.save(id, body.data, body.version));
        if (route === "POST code") return send({ code: store.code(id) });
        if (route === "POST logout" || route === "DELETE session") {
          if (route === "DELETE session") {
            if (body.confirm !== true) throw new Problem("Confirm workspace deletion first.");
            store.remove(id);
          } else store.signout(key);
          cookie("");
          return send(null);
        }
        if (route === "POST documents") return send(store.upload(id, body));
        if (route === "POST remove-document") return send(store.removeFile(id, body.id));
        if (route.startsWith("GET documents/")) {
          const file = store.file(id, route.slice(14));
          if (!file) throw new Problem("Document not found.", 404);
          res.setHeader(
            "Content-Disposition",
            "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
          );
          res.setHeader("Content-Type", "application/octet-stream");
          return res.end(file.content);
        }
        limit(id + route, route === "POST deliver" ? 4 : 30);
        if (route === "POST jobs") return send(await findJobs(body));
        if (route === "POST inspect") {
          const listing = parseListing(body.url);
          return send(listing ? await details(listing.board, listing.id) : null);
        }
        if (route === "POST details") return send(await details(body.board, body.id));
        if (route === "POST run") return send(await worker.run(id, body.id));
        if (route === "POST deliver") return send(await deliver(store, id, body));
        if (route === "POST assist") return send(await assist(body));
        throw new Problem("Unknown request.", 404);
      } catch (e) {
        res.statusCode = e.status || 500;
        send({
          error:
            e instanceof Problem ? e.message : "UpNext couldn’t complete this request. Please try again.",
        });
      }
    },
  };
}
