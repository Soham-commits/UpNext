import { cloudBrowser } from "./cloud-browser.js";
import { createApi, bodyOf } from "./api.js";
import { Problem } from "./sources.js";
import { accountVault } from "./vault.js";
import { due, scheduler } from "./schedule.js";
import { autoMail, emailResults } from "./providers.js";
import { advance } from "./queue.js";

// Requests that only change this account's file. When two arrive together the
// second reads the saved copy and runs again, so quick swipes never collide.
const repeatable = new Set([
  "state",
  "applications",
  "applications/batch",
  "applications/cancel",
  "applications/next",
  "applications/resume",
  "connect",
  "disconnect",
]);
// Keep the public job cache and request limits warm. A request owns the only
// handle to its temporary private database. Never cache a logged-in response.
export function cloudApi({
  secret,
  storage,
  readBoard,
  background,
  agentFactory,
  makeMail,
  askModel,
  signups = process.env.VITE_UPNEXT_PRIVATE !== "1",
} = {}) {
  const vault = accountVault(secret, storage);
  const limits = new Map();
  const browserFor = agentFactory || ((db) => cloudBrowser(db, { secret, readBoard }));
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
        makeMail,
        askModel,
        hosted: {
          vault,
          id,
          address: remote,
          limits,
          background: background || (() => {}),
          agent: browserFor,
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
      if (path === "start" && !signups)
        throw new Problem("This site is private. Sign in, or run your own copy of UpNext.", 403);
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
  // Runs every routine that is due, for every account, then carries on with
  // waiting applications and automatic email. Nobody needs the app open. An
  // account that changed meanwhile is tried again, then left for the next check.
  async function tick(now = new Date(), { search, budget = 100_000 } = {}) {
    const since = Date.now();
    const stop = since + budget;
    const forms = new Set();
    const background = (work) => {
      const task = work.catch(() => {}).finally(() => forms.delete(task));
      forms.add(task);
    };
    const accounts = await vault.index();
    const waiting = Object.entries(accounts).filter(([, plan]) =>
      plan.some((r) => ("wait" in r ? r.wait <= +now : due(r, now))),
    );
    const checked = [];
    let count = 0;
    async function check([id, plan]) {
      for (let tries = 0; tries < 2; tries++) {
        const store = await vault.open(id);
        store.scheduling = true;
        try {
          const ran = await scheduler(store, search).tick(now);
          await store.persist();
          count += ran.length;
          checked.push([id, JSON.stringify(plan), store.plan()]);
          for (const [owner, routine] of ran)
            await emailResults(store, owner, routine, makeMail).catch(() => {});
          store.scheduling = false;
          for (const { id: owner } of store.owners()) {
            const context = { store, owner, readBoard, askModel, background, since };
            const hosted = { vault, id, agent: browserFor };
            // Email first: each form saves its own copy of the account.
            const until = Math.min(stop, Date.now() + 30_000);
            await autoMail(store, owner, { make: makeMail, models: { request: askModel }, until });
            await store.persist();
            // Private browsers are limited, so a busy check leaves the rest.
            if (store.waiting(owner) && forms.size < 6)
              await advance({ ...context, agent: browserFor(store), hosted });
          }
          return;
        } catch (error) {
          if (!error.retry) throw error;
        } finally {
          await store.close();
        }
      }
    }
    const line = async () => {
      while (waiting.length && Date.now() < stop)
        await check(waiting.shift()).catch((e) => console.warn("Routine error", e.name));
    };
    await Promise.all([line(), line(), line()]);
    // Each finished form may start the next one in line.
    while (forms.size) await Promise.all(forms);
    if (checked.length)
      await vault.editIndex((latest) => {
        for (const [id, before, plan] of checked) {
          // Someone who just edited a routine already saved a newer entry.
          if (JSON.stringify(latest[id]) !== before) continue;
          if (plan.length) latest[id] = plan;
          else delete latest[id];
        }
      });
    return count;
  }
  return { handle, tick, close: vault.close };
}
