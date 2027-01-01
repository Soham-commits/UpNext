import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Sandbox } from "@vercel/sandbox";
import { workedFor } from "../src/app/domain.js";
import { portalTarget } from "../src/app/portal.js";
import { portalHosts } from "./portal-browser.js";
import { details, Problem } from "./sources.js";

const lifetime = 15 * 60_000;
const files = [
  "server/agent.js",
  "server/portal-browser.js",
  "server/portal-runtime.mjs",
  "server/form.js",
  "server/sources.js",
  "server/feeds.js",
  "server/directories.js",
  "src/app/domain.js",
  "src/app/portal.js",
];
const host = "server/portal-runtime.mjs";
const expired = () => new Problem("This private browser closed. Open the application again.", 410);
const unavailable = () =>
  new Problem("The private browser is unavailable. You can continue on the employer’s site.", 503);
const finite = (ms) => ({ signal: AbortSignal.timeout(ms) });
const stopBox = async (box) => {
  try {
    await box?.stop(finite(12000));
  } catch {
    /* Hard expiry is independent of this request. */
  }
};

async function openBox(target, driver) {
  let box,
    step = "init";
  try {
    box = await driver.create({
      region: "bom1",
      timeout: lifetime,
      persistent: false,
      resources: { vcpus: 1 },
      networkPolicy: { allow: ["registry.npmjs.org"] },
      ...finite(25000),
    });
    step = "install";
    await box.writeFiles([
      { path: "package.json", content: Buffer.from('{"private":true,"type":"module"}') },
    ]);
    const setup = await box.runCommand({
      cmd: "npm",
      args: [
        "install",
        "--no-audit",
        "--no-fund",
        "--no-progress",
        "--ignore-scripts",
        "--loglevel=error",
        "playwright-core@1.66.0",
        "he@2.0.0",
        "@sparticuz/chromium@158.0.1",
      ],
      ...finite(60000),
    });
    if (setup.exitCode !== 0) throw Error();
    // No deployment credentials, public ports, restored images, or unmanaged
    // network destinations. Only this posting and approved assets may load.
    step = "network";
    await box.update({ networkPolicy: { allow: portalHosts(new URL(target)) }, ...finite(12000) });
    step = "runtime";
    await box.writeFiles(
      await Promise.all(files.map(async (path) => ({ path, content: await readFile(path) }))),
    );
    await box.runCommand({ cmd: "node", args: [host, "serve"], detached: true, ...finite(10000) });
    return box;
  } catch (e) {
    console.warn("Application browser", step, e.constructor?.name, e.status || e.code || "");
    await stopBox(box);
    throw unavailable();
  }
}
async function call(box, params) {
  const id = randomUUID();
  try {
    await box.writeFiles(
      [{ path: "request-" + id, content: Buffer.from(JSON.stringify(params)) }],
      finite(15000),
    );
    const action = await box.runCommand({ cmd: "node", args: [host, id], ...finite(75000) });
    if (action.exitCode !== 0) throw expired();
    const bytes = await box.readFileToBuffer({ path: "reply-" + id }, finite(15000));
    if (!bytes || bytes.length > 3_000_000) throw expired();
    const result = JSON.parse(bytes);
    if (result.error)
      throw Object.assign(new Problem(result.error, result.status), { unsent: result.unsent === true });
    return result.value;
  } catch (e) {
    if (e instanceof Problem) throw e;
    console.warn("Application browser", "control", e.constructor?.name, e.status || "");
    throw unavailable();
  }
}
function getTrack(store, owner, jobId) {
  const user = store.get(owner);
  const track = user?.data.tracks.find((t) => t.job.id === jobId);
  if (
    !track ||
    track.stage !== "Preparing" ||
    track.history.some((h) => h.stage === "Applied") ||
    !portalTarget(track.job)
  )
    throw new Problem("Open a supported role in Preparing.", 409);
  return track.job;
}
// Minimize data in the disposable machine. No other jobs, documents,
// access codes, provider keys, account names or user history go with it.
function formData(store, owner, jobId, document) {
  const source = store.get(owner).data.profile;
  const fields = ["name", "email", "phone", "city", "website", "github", "linkedin", "answers"];
  const profile = Object.fromEntries(fields.map((key) => [key, source[key]]));
  // Work history stays here, so settle what depends on it before leaving.
  const company = store.get(owner).data.tracks.find((t) => t.job.id === jobId)?.job.company;
  if (workedFor(source, company)) profile.answers = profile.answers.filter((a) => a.id !== "common-former");
  if (!document) return { profile };
  if (typeof document !== "string") throw new Problem("Choose your résumé.");
  const record = store.file(owner, document);
  if (!record) throw new Problem("Choose an available résumé.", 404);
  const { name, id, type, content } = record;
  return { profile, file: { name, id, type, bytes: Buffer.from(content).toString("base64") } };
}
export function cloudBrowser(store, { secret, driver = Sandbox, readBoard }) {
  const sign = (owner, session, data) =>
    createHmac("sha256", secret).update(["upnext-browser-v1", owner, session, data].join(".")).digest();
  function ticket(owner, session, ref) {
    const data = Buffer.from(JSON.stringify(ref)).toString("base64url");
    return data + "." + sign(owner, session, data).toString("base64url");
  }
  function unpack(owner, session, token) {
    try {
      if (typeof token !== "string" || token.length > 2000) throw expired();
      const parts = token.split(".");
      if (
        parts.length !== 2 ||
        !timingSafeEqual(sign(owner, session, parts[0]), Buffer.from(parts[1], "base64url"))
      )
        throw expired();
      const ref = JSON.parse(Buffer.from(parts[0], "base64url"));
      if (Date.now() >= ref.until) throw expired();
      return ref;
    } catch {
      throw expired();
    }
  }
  async function reconnect(ref) {
    try {
      return await driver.get({ name: ref.name, resume: false, ...finite(15000) });
    } catch {
      throw expired();
    }
  }
  async function launch(owner, session, { jobId, compact, verified, policy, answers }, authorize) {
    const job = getTrack(store, owner, jobId);
    if (store.attempted(owner, jobId))
      throw new Problem(
        "Submission was already attempted. Check your email or the employer’s portal.",
        409,
      );
    const current =
      verified ||
      (await details(job.board, job.listingId, readBoard, { fresh: true, catalog: store.catalog }));
    const target = portalTarget(job);
    if (
      current.id !== jobId ||
      portalTarget(current) !== target ||
      current.company !== job.company ||
      current.title !== job.title
    )
      throw new Problem("This posting changed. Check the employer’s current listing.", 409);
    const until = Date.now() + lifetime;
    const box = await openBox(target, driver);
    try {
      await authorize?.();
      const view = await call(box, {
        route: policy ? "prepare" : "start",
        body: { jobId, compact: compact === true, answers },
        job: current,
        ...formData(store, owner, jobId, policy?.document),
        policy,
      });
      const token = ticket(owner, session, { name: box.name, jobId, token: view.token, until });
      return { ...view, token, until };
    } catch (e) {
      await stopBox(box);
      throw e;
    }
  }
  // Give the same private browser back to UpNext. One that is about to expire
  // can't finish safely, so the caller opens a fresh form instead.
  async function resume(owner, session, { jobId, token, policy, answers, reviewed }, authorize) {
    const ref = unpack(owner, session, token);
    if (ref.jobId !== jobId || ref.until - Date.now() < 100_000) throw expired();
    getTrack(store, owner, jobId);
    if (store.attempted(owner, jobId))
      throw new Problem("This submission was already attempted. Check your email.", 409);
    const box = await reconnect(ref);
    await authorize?.();
    const view = await call(box, {
      route: "resume",
      body: { jobId, token: ref.token, answers, reviewed },
      ...formData(store, owner, jobId, policy.document),
      policy,
    });
    return { ...view, token, until: ref.until };
  }
  async function handle(owner, session, route, body) {
    if (route === "start") return launch(owner, session, { jobId: body.jobId, compact: body.compact });
    const ref = unpack(owner, session, body.token);
    const box = await reconnect(ref);
    if (route === "stop") {
      await stopBox(box);
      return null;
    }
    getTrack(store, owner, ref.jobId);
    if (!["action", "status"].includes(route)) throw new Problem("Unknown form request.", 404);
    const request = { route, body: { ...body, token: ref.token } };
    if (route === "action") {
      const { action } = body;
      if (!["scroll", "return"].includes(action) && store.attempted(owner, ref.jobId))
        throw new Problem("This submission was already attempted. Check your email.", 409);
      if (action === "attach") Object.assign(request, formData(store, owner, ref.jobId, body.document));
      if (action === "fill") Object.assign(request, formData(store, owner, ref.jobId));
      if (["submit", "send"].includes(action)) {
        const sending = action === "send";
        if (body.confirm !== true || body.jobId !== ref.jobId || (!sending && !body.review))
          throw new Problem("Review the application before submitting.", 409);
        const current = await call(box, { route: "status", body: { token: ref.token } });
        if (
          current.phase !== "manual" ||
          current.revision !== body.revision ||
          (sending
            ? !current.holding
            : current.review !== body.review || current.blocked || !current.canReview)
        )
          throw new Problem("Check this form again before submitting.", 409);
        // The durable reservation must win before the remote machine can click.
        if (!store.claimApplication(owner, ref.jobId))
          throw new Problem("Submission was already attempted.", 409);
        await store.persist();
        request.authorized = true;
      }
    }
    let view;
    try {
      view = await call(box, request);
    } catch (e) {
      // The page refused before pressing anything. Its owner can carry on.
      if (!request.authorized || !e.unsent) throw e;
      view = { ...(await call(box, { route: "status", body: { token: ref.token } })), message: e.message };
      view.unsent = true;
    }
    if (view.unsent && request.authorized) store.releaseApplication(owner, ref.jobId);
    return { ...view, token: body.token, until: ref.until };
  }
  async function reopen(owner, session, options) {
    const { token } = await launch(owner, session, options);
    const { background, ...view } = await handle(owner, session, "status", { token });
    return view;
  }
  return {
    handle,
    prepare: launch,
    reopen,
    resume,
    close() {},
    async stop(owner, session) {
      await Promise.all(
        store
          .applicationSessions(owner)
          .filter((row) => !session || session === row.session)
          .map((row) => handle(owner, row.session, "stop", { token: row.token }).catch(() => {})),
      );
    },
  };
}
