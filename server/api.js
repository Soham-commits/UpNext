import { advance, enqueue, enqueueAll, reopening, resume } from "./queue.js";
import { createAgent } from "./agent.js";
import { createIdentity, authenticate, changePassword } from "./accounts.js";
import { hash, openStore } from "./store.js";
import { scheduler } from "./schedule.js";
import { details, findJobs, github, parseListing, Problem } from "./sources.js";
import {
  assist,
  autoMail,
  connect,
  deliver,
  disconnect,
  draftEmails,
  emailResults,
  write,
} from "./providers.js";
import { blank } from "../src/app/domain.js";

export async function bodyOf(req) {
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
export function createApi({
  directory,
  clock = true,
  readBoard,
  openBrowser,
  askModel,
  makeMail,
  hosted,
  store = openStore(directory),
} = {}) {
  const worker = scheduler(store, undefined, readBoard);
  // When each person was last here. Their open page sends its own emails.
  const seen = new Map();
  const agent = hosted?.agent?.(store) || createAgent(store, { readBoard, openBrowser });
  const requests = hosted?.limits || new Map();
  let busy = false,
    closing = false,
    active = 0;
  function closeIfIdle() {
    if (closing && !active && !busy) return store.close();
  }
  async function refresh() {
    if (busy || closing) return;
    busy = true;
    try {
      for (const [id, routine] of await worker.tick())
        await emailResults(store, id, routine, makeMail).catch(() => {});
      for (const { id } of store.owners()) {
        if (closing) break;
        const context = { store, agent, readBoard, askModel, background, owner: id };
        if (store.waiting(id)) await advance(context).catch(() => {});
        if (Date.now() - (seen.get(id) || 0) > 120_000)
          await autoMail(store, id, { make: makeMail, models: { request: askModel } }).catch(() => {});
      }
    } finally {
      busy = false;
      closeIfIdle();
    }
  }
  function background(work) {
    if (hosted) {
      hosted.background(work);
      return;
    }
    active++;
    work.finally(() => {
      active--;
      closeIfIdle();
    });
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
      if (closing) return;
      closing = true;
      clearInterval(timer);
      agent.close();
      return closeIfIdle();
    },
    handle: async (req, res, next, supplied) => {
      if (!req.url.startsWith("/api/")) return next();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, no-store");
      const send = (data) => res.end(JSON.stringify(data));
      active++;
      try {
        const host = req.headers.host;
        if (
          req.headers["sec-fetch-site"] === "cross-site" ||
          (req.headers.origin && ![`https://${host}`, `http://${host}`].includes(req.headers.origin))
        )
          throw new Problem("Use the same UpNext site.", 403);
        const secure = !!hosted || req.socket.encrypted || process.env.UPNEXT_HTTPS === "1";
        const route = req.method + " " + req.url.split("?")[0].slice(5);
        const remote = hosted?.address || req.socket.remoteAddress;
        limit(remote, 300);
        if (req.headers["x-upnext"] !== "workspace") throw new Problem("Open this in UpNext.", 403);
        const body = supplied ?? (await bodyOf(req));
        // A tab selects exactly one HttpOnly cookie. No session token enters
        // JavaScript, a link, a document URL or the workspace JSON.
        const selector = req.headers["x-upnext-session"] || "";
        if (selector && !/^[a-f0-9]{24}$/.test(selector)) throw new Problem("Invalid session.", 401);
        const cookieName = (s) => (s ? "upnext_" + s : "upnext");
        const key = req.headers.cookie
          ?.split(/;\s*/)
          .find((pair) => pair.startsWith(cookieName(selector) + "="))
          ?.split("=")[1];
        const id = store.user(key);
        const cookie = (name, value) =>
          cookieName(name) +
          "=" +
          value +
          "; HttpOnly; SameSite=Strict; Path=/" +
          (value ? "" : "; Max-Age=0") +
          (secure ? "; Secure" : "");
        const signIn = ({ key, user }, replace = false) => {
          const name = hash(key).slice(0, 24);
          const headers = [cookie(name, key)];
          if (replace) headers.push(cookie(selector, ""));
          res.setHeader("Set-Cookie", headers.length === 1 ? headers[0] : headers);
          return send({ ...user, session: name });
        };
        if (route === "POST jobs" || route === "POST details" || route === "POST inspect") {
          limit(remote + route, route === "POST details" ? 100 : 40);
          if (selector && (!id || hash(key).slice(0, 24) !== selector || req.headers["x-upnext-id"] !== id))
            throw new Problem("Your session ended. Sign in again.", 401);
          const { catalog } = store;
          if (route === "POST jobs") {
            const prefs = selector ? store.get(id).data.prefs : body.startingFilters;
            // Long searches report completed boards, never provisional matches.
            // Regular API clients still receive a single JSON response.
            const stream = req.headers.accept === "application/x-ndjson";
            const report = stream
              ? (progress) => {
                  if (res.destroyed) return;
                  if (!res.headersSent)
                    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
                  res.write(JSON.stringify({ progress }) + "\n");
                }
              : undefined;
            const result = await findJobs(body, readBoard, {
              prefs,
              catalog,
              report,
              patience: 15_000,
              background: hosted?.background,
            });
            if (selector && store.user(key) !== id) throw new Problem("Your session ended.", 401);
            const final = {
              ...result,
              jobs: result.jobs.map(catalog.seal),
              nearby: result.nearby.map((n) => ({ ...n, job: catalog.seal(n.job) })),
            };
            return send(stream ? { result: final } : final);
          }
          const listing = route === "POST inspect" ? parseListing(body.url) : body;
          if (!listing) return send(null);
          const job = await details(listing.board, listing.id, readBoard, {
            catalog,
            fresh: route === "POST inspect",
            slug: route === "POST inspect" ? listing.slug : undefined,
            hint: route === "POST inspect" ? listing.path : listing.hint,
          });
          return send(catalog.seal(job));
        }
        if (route === "POST github") {
          limit(route + remote, 12);
          return send(await github(body));
        }
        if (route === "POST start" || route === "POST login") {
          limit(remote + ":auth", 15);
          if (id && selector) throw new Problem("Sign out of this tab first.", 409);
          if (route === "POST start") {
            const identity = await createIdentity(body);
            return signIn(
              store.start(blank(body.data?.profile, body.data?.prefs), body.document, identity),
            );
          }
          return signIn(body.code ? store.resume(body.code) : await authenticate(store, body));
        }
        // A cookie from an older, browser-wide workspace must never
        // automatically reveal a profile to someone opening a new tab.
        if (!selector) {
          const prior = id && store.get(id);
          const canUpgrade = prior && !prior.username && !prior.hasCode;
          if (route === "GET session") return send(canUpgrade ? { legacy: true } : null);
          if (!canUpgrade || route !== "POST protect" || body.upgrade !== true)
            throw new Problem("Sign in to continue.", 401);
        } else {
          if (!id && route === "GET session") return send(null);
          if (!id || hash(key).slice(0, 24) !== selector)
            throw new Problem("Your session ended. Sign in to continue.", 401);
          if (req.headers["x-upnext-id"] !== id) {
            res.setHeader("X-UpNext-Locked", "1");
            throw new Problem("The active workspace changed. Sign in again.", 409);
          }
          seen.set(id, Date.now());
          if (route === "GET session") return send({ ...store.get(id), session: selector });
        }
        if (route === "POST board") {
          limit(id + route, 12);
          const { total } = await findJobs({ sources: [body.key] }, readBoard, { catalog: store.catalog });
          return send({ total });
        }
        const canBrowse = hosted
          ? !!hosted.agent
          : /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) &&
            ["::1", "127.0.0.1", "::ffff:127.0.0.1"].includes(remote);
        if (route === "GET applications") return send(store.tasks(id));
        if (route === "POST applications/cancel") {
          const task = typeof body.jobId === "string" && store.task(id, body.jobId);
          if (
            !task ||
            task.task !== body.task ||
            !["running", "queued"].includes(task.status) ||
            store.attempted(id, body.jobId)
          )
            throw new Problem("This application has already moved on. Check notifications.", 409);
          if (task.status === "queued" && task.token)
            await agent.handle(id, task.session, "stop", { token: task.token }).catch(() => {});
          store.setTask(id, {
            job: task.job,
            task: task.task,
            session: task.session,
            updated: Date.now(),
            status: "stopped",
            message: "Stopped. Check your draft before continuing.",
          });
          return send(store.get(id));
        }
        // Swipe a card, give a form back, or start the next one in line.
        const step = {
          "POST applications": enqueue,
          "POST applications/batch": enqueueAll,
          "POST applications/resume": resume,
        }[route];
        if (step || route === "POST applications/next") {
          if (!canBrowse) throw new Problem("Open UpNext locally to use the live browser.", 403);
          limit(id + route, 90);
          const result = await (step || advance)({
            store,
            agent,
            hosted,
            readBoard,
            askModel,
            background,
            owner: id,
            session: selector,
            key,
            body,
          });
          return send(result);
        }
        if (route.startsWith("POST agent/")) {
          if (!canBrowse) throw new Problem("Open UpNext locally to use the live browser.", 403);
          const action = route.slice("POST agent/".length);
          limit(id + route, action === "start" ? 12 : 150);
          if (!["start", "status", "stop", "action"].includes(action))
            throw new Problem("Unknown form request.", 404);
          if (action === "start" && typeof body.jobId === "string") {
            const task = store.task(id, body.jobId);
            if (
              task?.status === "queued" ||
              (task?.status === "running" && Date.now() - task.updated < 180000)
            )
              throw new Problem("UpNext is still working on this form. Check Notifications.", 409);
            if (
              task?.session === selector &&
              task.status === "needs" &&
              task.token &&
              !store.attempted(id, body.jobId)
            ) {
              try {
                const view = await agent.handle(id, selector, "status", { token: task.token });
                if (store.user(key) !== id) throw new Problem("Your session ended.", 401);
                return send(view);
              } catch (e) {
                if (e.status !== 410) throw e;
              }
            }
          }
          // A paused form comes back filled in, never as an empty page.
          const past =
            action === "start" && typeof body.jobId === "string" && reopening(store, id, body.jobId);
          const result = past
            ? await agent.reopen(id, selector, { jobId: body.jobId, compact: body.compact, ...past })
            : await agent.handle(id, selector, action, body);
          if (store.user(key) !== id) throw new Problem("Your session ended.", 401);
          return send(result);
        }
        if (route === "POST protect") {
          limit(remote + ":auth", 15);
          const identity = await createIdentity(body);
          if (store.user(key) !== id) throw new Problem("Your session ended.", 401);
          store.protect(id, identity, key);
          store.signout(key);
          return signIn(store.signin(id), true);
        }
        if (route === "GET archive") return send(store.archive(id));
        if (route === "POST password") {
          limit(remote + ":auth", 15);
          await changePassword(store, id, key, body);
          await agent.stop(id);
          return send({ changed: true });
        }
        if (route === "PUT state")
          return send(store.save(id, body.data, body.version, { fromClient: true }));
        if (route === "POST code") {
          await agent.stop(id);
          return send({ code: store.code(id, key) });
        }
        if (route === "POST logout" || route === "DELETE session") {
          if (route === "DELETE session") {
            if (body.confirm !== true) throw new Problem("Confirm workspace deletion first.");
            await agent.stop(id);
            store.remove(id);
          } else {
            await agent.stop(id, selector);
            store.signout(key);
          }
          res.setHeader("Set-Cookie", cookie(selector, ""));
          return send(null);
        }
        if (route === "POST documents") return send(store.upload(id, body));
        if (route === "POST document-text") return send(store.readFile(id, body.id, body.text));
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
        limit(id + route, route === "POST deliver" ? 12 : 30);
        const models = { request: askModel };
        if (route === "POST run") {
          await worker.run(id, body.id, false, new Date(), selector);
          if (canBrowse && store.waiting(id))
            await advance({ store, agent, hosted, readBoard, askModel, background, owner: id });
          return send(store.get(id));
        }
        if (route === "POST deliver") return send(await deliver(store, id, body, makeMail));
        if (route === "POST assist") return send(await assist(store, id, body, models));
        if (route === "POST write") return send(await write(store, id, body, models));
        if (route === "POST outreach") return send(await draftEmails(store, id, body, models));
        if (route === "POST connect") {
          limit(id + route + ":try", 6);
          return send(await connect(store, id, body, { ...models, make: makeMail }));
        }
        if (route === "POST disconnect") return send(disconnect(store, id, body));
        throw new Problem("Unknown request.", 404);
      } catch (e) {
        if (e.retry && hosted) throw e;
        const status = e.status || 500;
        if (!res.headersSent) res.statusCode = status;
        send({
          ...(res.headersSent ? { status } : {}),
          error:
            e instanceof Problem ? e.message : "UpNext couldn’t complete this request. Please try again.",
        });
      } finally {
        active--;
        closeIfIdle();
      }
    },
  };
}
