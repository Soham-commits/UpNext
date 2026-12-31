import { cloudBrowser } from "./cloud-browser.js";
import { createApi, bodyOf } from "./api.js";
import { Problem } from "./sources.js";
import { accountVault } from "./vault.js";

// Requests that only change this account's file. When two arrive together the
// second reads the saved copy and runs again, so quick swipes never collide.
const repeatable = new Set([
  "state",
  "applications",
  "applications/cancel",
  "applications/next",
  "applications/resume",
  "connect",
  "disconnect",
]);
// Keep the public job cache and request limits warm. A request owns the only
// handle to its temporary private database. Never cache a logged-in response.
export function cloudApi({ secret, storage, readBoard, background, agentFactory } = {}) {
  const vault = accountVault(secret, storage);
  const limits = new Map();
  async function handle(req, res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    let store, api, payload;
    async function attempt(id, remote, body) {
      store = await vault.open(id);
      api = createApi({
        store,
        clock: false,
        readBoard,
        hosted: {
          vault,
          id,
          address: remote,
          limits,
          background: background || (() => {}),
          agent: agentFactory || ((db) => cloudBrowser(db, { secret, readBoard })),
        },
      });
      // Stream only anonymous progress counts. Buffer the final response
      // until a successful write guarantees a reload will see the edit.
      const sink = {
        get headersSent() {
          return res.headersSent;
        },
        get destroyed() {
          return res.destroyed;
        },
        setHeader: (name, value) => res.setHeader(name, value),
        set statusCode(code) {
          res.statusCode = code;
        },
        write: (chunk) => res.write(chunk),
        end: (value) => {
          payload = value;
        },
      };
      await api.handle(req, sink, undefined, body);
      await store.persist?.();
    }
    async function release() {
      const opened = [api, store];
      api = store = undefined;
      if (opened[0]) await opened[0].close();
      else if (opened[1]) await opened[1].close();
    }
    try {
      const host = req.headers.host;
      if (
        !host ||
        req.headers["x-upnext"] !== "workspace" ||
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin && req.headers.origin !== "https://" + host)
      )
        throw new Problem("Use the same UpNext site.", 403);
      const url = new URL(req.url, "https://upnext.invalid");
      const path =
        url.pathname.startsWith("/api/") && !["/api/", "/api/index"].includes(url.pathname)
          ? url.pathname.slice(5)
          : url.searchParams.get("route");
      if (!path || !/^[a-z][a-z0-9-]*(?:\/[a-z0-9-]+)?$/.test(path))
        throw new Problem("Unknown route.", 404);
      req.url = "/api/" + path;
      const body = await bodyOf(req);
      const id = vault.namespace(path, req.headers, body);
      const address = req.headers["x-vercel-forwarded-for"] || req.socket?.remoteAddress || "local";
      const remote = String(address).split(",")[0];
      if (req.method === "POST" && (path === "login" || path === "start")) {
        const key = "access/" + remote;
        const count = limits.get(key);
        if (!count || count.end < Date.now()) limits.set(key, { count: 1, end: Date.now() + 60_000 });
        else if (++count.count > 12) throw new Problem("Too many sign-in attempts. Wait a minute.", 429);
      }
      for (let tries = 1; ; tries++) {
        try {
          await attempt(id, remote, body);
          break;
        } catch (error) {
          if (!error.retry || !repeatable.has(path) || res.headersSent || tries === 6) throw error;
          await release();
          await new Promise((resolve) => setTimeout(resolve, tries * 60 + Math.random() * 120));
        }
      }
      res.end(payload);
    } catch (error) {
      const status = error instanceof Problem ? error.status : 503;
      if (!res.headersSent) {
        res.statusCode = status;
        res.removeHeader("Set-Cookie");
        res.removeHeader("Content-Disposition");
        res.setHeader("Content-Type", "application/json; charset=utf-8");
      }
      if (!(error instanceof Problem)) console.warn("UpNext service error", error.name, error.code || "");
      res.end(
        JSON.stringify({
          status,
          error:
            error instanceof Problem
              ? error.message
              : "The workspace is unavailable. Retry once your connection is back.",
        }),
      );
    } finally {
      await release();
    }
  }
  return { handle, close: vault.close };
}
