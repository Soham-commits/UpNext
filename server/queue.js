import { randomUUID } from "node:crypto";
import { filterJob, nearMatch, sameJob, makeTrack, moveTrack } from "../src/app/domain.js";
import { portalTarget } from "../src/app/portal.js";
import { queryOf, details, Problem } from "./sources.js";
import { hash } from "./store.js";

const changed = () =>
  new Problem("Your profile or preferences changed. Review this job before applying.", 409);
const handoff = "This employer uses its own portal. Open the posting to finish.";
const attempted = "Submission attempted. Check the employer’s confirmation before marking this applied.";
// A close match is shown with its reason, and only the card someone swipes is
// sent. Routines never reach this queue.
const validFor = (job, filter) =>
  filter.sources.includes(job.board) && (filterJob(job, filter) || !!nearMatch(job, filter));
const signature = ({ prefs, profile, automation }) => hash(JSON.stringify([prefs, profile, automation]));

// A right swipe authorizes work on exactly one signed posting. A background
// task owns no long-lived account credentials. Reopening an old task or just
// visiting a URL never starts another application.
export async function enqueue({ store, agent, hosted, readBoard, background, owner, session, key, body }) {
  const account = store.get(owner);
  const { data } = account;
  const policy = data.automation;
  if (
    !policy ||
    !["fill", "submit"].includes(policy.mode) ||
    body.confirm !== true ||
    policy.mode !== body.mode ||
    policy.document !== body.document
  )
    throw new Problem("Choose a swipe mode and confirm what UpNext may share first.", 403);
  const job = body.job;
  if (
    !job?.id ||
    !job.receipt ||
    store.catalog.seal(job).receipt !== job.receipt ||
    Date.parse(job.expires) <= Date.now() ||
    store.catalog.hidden(job.id)
  )
    throw new Problem("Open a current listing before applying.", 409);
  const prefs = queryOf(data.prefs);
  const query = queryOf(body.query || data.prefs);
  // A summary can omit searchable text. Recheck every criterion again on
  // the full posting before any applicant data can reach a live form.
  if (!validFor(job, { ...prefs, terms: "" }) || !validFor(job, { ...query, terms: "" })) throw changed();
  if (policy.document && !account.documents.some((doc) => doc.id === policy.document))
    throw new Problem("Choose an available résumé in swipe settings.");
  const previous = data.tracks.find((t) => sameJob(t.job, job));
  if (
    previous &&
    (!["Saved", "Found"].includes(previous.stage) ||
      previous.job.id !== job.id ||
      previous.history.some((h) => h.stage === "Applied"))
  )
    throw new Problem("This role is already in your tracker. Check it before continuing.", 409);
  if (store.attempted(owner, job.id) || store.task(owner, job.id))
    throw new Problem("Check your existing application first.", 409);
  const track = previous ? { ...moveTrack(previous, "Preparing"), job } : makeTrack(job, "Preparing");
  const task = randomUUID(),
    jobId = job.id,
    consent = signature(data);
  const canFill = !!portalTarget(job);
  const busy = account.tasks.filter((t) => t.status === "running").length >= 3;
  const running = canFill && !busy;
  const next = {
    ...data,
    tracks: [track, ...data.tracks.filter((t) => t !== previous)],
    passed: (data.passed || []).filter((id) => id !== jobId),
  };
  store.save(owner, next, body.version, { fromClient: true });
  store.setTask(owner, {
    job: jobId,
    task,
    session,
    status: running ? "running" : "needs",
    message: !canFill
      ? handoff
      : busy
        ? "Three forms are already running. Open this one to continue."
        : "Checking the opening and preparing your form.",
  });
  await store.persist?.();
  const reply = store.get(owner);
  if (!running) return reply;

  async function withAccount(work) {
    if (!hosted) return work(store, agent);
    const db = await hosted.vault.open(hosted.id);
    try {
      const result = await work(db, hosted.agent(db));
      await db.persist();
      return result;
    } finally {
      await db.close();
    }
  }
  function check(db) {
    const row = db.task(owner, jobId),
      current = db.get(owner)?.data;
    if (
      !current ||
      db.user(key) !== owner ||
      row?.task !== task ||
      row.status !== "running" ||
      row.session !== session ||
      Date.now() - row.updated > 170000 ||
      signature(current) !== consent ||
      !current.tracks.some(
        (t) =>
          t.job.id === jobId && t.stage === "Preparing" && !t.history.some((h) => h.stage === "Applied"),
      ) ||
      (policy.document && !db.file(owner, policy.document)) ||
      db.attempted(owner, jobId)
    )
      throw changed();
  }
  const authorize = () => withAccount((db) => check(db));
  async function finish(message, token = "", status = "needs") {
    // Retry only the private bookkeeping update. Never replay a portal action.
    for (let i = 0; i < 3; i++) {
      try {
        return await withAccount((db) => {
          const row = db.task(owner, jobId);
          if (row?.task !== task || row.status !== "running") return false;
          if (db.attempted(owner, jobId) && status !== "confirmed") {
            status = "attempted";
            message = attempted;
          }
          if (db.user(key) !== owner || signature(db.get(owner).data) !== consent) {
            token = "";
            if (status === "needs") message = changed().message;
          }
          db.setTask(owner, { job: jobId, task, session, status, token, message });
          return !!token;
        });
      } catch (error) {
        if (error.status !== 409 || i === 2) throw error;
      }
    }
  }
  async function processOne() {
    let token = "",
      keep = false;
    try {
      const current = await details(job.board, job.listingId, readBoard, { fresh: true, hint: job.url });
      if (
        !validFor(current, prefs) ||
        !validFor(current, query) ||
        portalTarget(current) !== portalTarget(job) ||
        current.id !== jobId ||
        current.company !== job.company ||
        current.title !== job.title ||
        current.location !== job.location ||
        Date.parse(current.expires) <= Date.now()
      )
        throw new Problem("The employer changed this opening. Check the latest details.", 409);
      const prepared = await withAccount(async (db, forms) => {
        check(db);
        return forms.prepare(
          owner,
          session,
          { jobId, compact: body.compact === true, policy, verified: current },
          authorize,
        );
      });
      token = prepared.token;
      if (policy.mode !== "submit" || !prepared.review) {
        await authorize();
        keep = await finish(prepared.message || "Check the employer’s form.", token);
        return;
      }
      // Reload the session and policy immediately before the one-shot claim.
      // The live agent checks the exact reviewed controls again before clicking.
      const result = await withAccount(async (db, forms) => {
        check(db);
        return forms.handle(owner, session, "action", {
          action: "submit",
          jobId,
          token,
          review: prepared.review,
          confirm: true,
          revision: prepared.revision,
        });
      });
      if (result?.confirmed)
        await finish(
          "The employer displayed a confirmation. Review the result and update your tracker.",
          "",
          "confirmed",
        );
      else await finish(attempted, "", "attempted");
    } catch (e) {
      await finish(
        e instanceof Problem ? e.message : "Couldn’t finish this form. Review the employer’s site.",
      );
    } finally {
      if (token && !keep) await agent.handle(owner, session, "stop", { token }).catch(() => {});
    }
  }
  background(
    processOne().catch(() => {
      /* A timed-out task surfaces in the inbox. */
    }),
  );
  return reply;
}
