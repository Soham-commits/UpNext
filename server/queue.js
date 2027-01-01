import { randomUUID } from "node:crypto";
import { filterJob, nearMatch, sameJob, makeTrack, moveTrack } from "../src/app/domain.js";
import { portalTarget } from "../src/app/portal.js";
import { queryOf, details, Problem } from "./sources.js";
import { hash } from "./store.js";
import { atOnce, keptOpen } from "./agent.js";
import { aiFor } from "./ai.js";
import { writeAnswers } from "./writer.js";

const changed = () =>
  new Problem("Your profile or preferences changed. Review this job before applying.", 409);
const handoff = "Not applied. UpNext can’t send applications on this site. Open the posting to apply.";
const attempted = "Submission attempted. Check the employer’s confirmation before marking this applied.";
// A close match is shown with its reason, and only the card someone swipes is
// sent. A routine only applies to exact matches.
const validFor = (job, filter) =>
  filter.sources.includes(job.board) && (filterJob(job, filter) || !!nearMatch(job, filter));
// Agreement covers the contact details and settings at that moment. Saving one
// more answer for next time doesn't withdraw it. Neither does searching for
// something else: the card was checked when it was chosen, and its posting is checked again.
const signature = ({ profile, automation }) => {
  const { answers, ...contact } = profile;
  const { writes, ...sharing } = automation || {};
  return hash(JSON.stringify(["routine", contact, automation && sharing]));
};
// A routine that may apply is its own standing permission. It works with nobody
// signed in and ends when the routine is paused, changed or deleted.
const standing = "routine:";
const allowed = (db, owner, session) =>
  session.startsWith(standing)
    ? !!db
        .get(owner)
        ?.data.routines.some((r) => r.enabled && r.action === "apply" && standing + r.id === session)
    : db.signedIn(owner, session);
const pause = (n) => new Promise((resolve) => setTimeout(resolve, 60 + n * 90 + Math.random() * 120));
const waiting = "Waiting for its turn.";

// A right swipe authorizes work on exactly one signed posting. A background
// task owns no long-lived account credentials. Reopening an old task or just
// visiting a URL never starts another application.
export async function enqueue(context) {
  admit(context);
  await launch(context);
  return context.store.get(context.owner);
}

// The jobs someone confirmed in one list. Each goes through exactly the same
// checks as a swipe, and one that fails them is left out with its reason.
export const mostAtOnce = 30;
export async function enqueueAll(context) {
  const { store, owner, body } = context;
  const { jobs } = body;
  if (
    !Array.isArray(jobs) ||
    !jobs.length ||
    jobs.length > mostAtOnce ||
    jobs.some((job) => typeof job?.id !== "string") ||
    new Set(jobs.map((job) => job.id)).size !== jobs.length
  )
    throw new Problem("Choose between 1 and " + mostAtOnce + " jobs.");
  const { data, version } = store.get(owner);
  if (version !== body.version)
    throw new Problem("Your workspace changed on another device. Reload to see the latest version.", 409);
  if (body.mode !== "submit" || data.automation?.mode !== "submit")
    throw new Problem("Turn on Auto apply first.", 403);
  const batch = Date.now() + "-" + randomUUID().slice(0, 8);
  const skipped = [];
  for (const job of jobs)
    try {
      if (!portalTarget(job)) throw new Problem("UpNext can’t apply on this site.");
      admit({ ...context, body: { ...body, job, version: store.get(owner).version } }, batch);
    } catch (e) {
      // Without a yes, or with settings that changed, none of them may go.
      if (!(e instanceof Problem) || e.status === 403) throw e;
      skipped.push({ id: job.id, reason: e.message });
    }
  if (skipped.length < jobs.length) await launch(context);
  return { ...store.get(owner), skipped };
}

function admit(context, batch) {
  const { store, owner, session, body } = context;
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
  const canFill = !!portalTarget(job);
  const next = {
    ...data,
    tracks: [track, ...data.tracks.filter((t) => t !== previous)],
    passed: (data.passed || []).filter((id) => id !== job.id),
  };
  store.save(owner, next, body.version, { fromClient: true });
  store.setTask(owner, {
    job: job.id,
    task: randomUUID(),
    session,
    status: canFill ? "queued" : "needs",
    message: canFill ? waiting : handoff,
    request: {
      ...{ query, policy, compact: body.compact === true, consent: signature(data), answers: [] },
      ...(batch ? { batch } : {}),
    },
  });
}

// Put the openings a routine just found in line. The search already matched
// them, and each is checked again on the live posting before anything is shared.
export function enqueueFound(store, owner, routine, session = standing + routine.id) {
  const { data, documents } = store.get(owner);
  const policy = data.automation;
  if (!["fill", "submit"].includes(policy?.mode)) return 0;
  if (policy.document && !documents.some((doc) => doc.id === policy.document)) return 0;
  const batch = Date.now() + "-" + randomUUID().slice(0, 8);
  let count = 0;
  for (const { id } of routine.results || []) {
    const job = data.tracks.find((t) => t.job.id === id && t.stage === "Preparing")?.job;
    if (!job || !portalTarget(job) || store.task(owner, id) || store.attempted(owner, id)) continue;
    store.setTask(owner, {
      job: id,
      task: randomUUID(),
      session,
      status: "queued",
      message: waiting,
      request: {
        ...{ query: queryOf(routine.query), policy, exact: true },
        ...{ compact: false, consent: signature(data), answers: [], batch },
      },
    });
    count++;
  }
  return count;
}

// Only the questions this form asked can be answered here, and only with a
// choice it offered. The person's own words are stored with this application.
function checkAnswers(questions, given) {
  if (!Array.isArray(given) || given.length > 30) throw new Problem("Check your answers.");
  return given.flatMap(({ key, value } = {}) => {
    const q = questions.find((item) => item.key === key);
    if (!q) throw new Problem("This form changed. Check your answers.", 409);
    const offered = (v) => typeof v === "string" && q.options?.includes(v);
    const ok =
      q.type === "check"
        ? value === true
        : q.type === "list"
          ? Array.isArray(value) && value.length > 0 && value.every(offered)
          : q.type === "choice"
            ? offered(value)
            : ["text", "textarea", "combobox"].includes(q.type) &&
              typeof value === "string" &&
              !!value.trim() &&
              value.length <= (q.limit || 8000);
    if (!ok) throw new Problem("Check your answer to “" + q.question.slice(0, 80) + "”.");
    return [{ key, answer: typeof value === "string" ? value.trim() : value }];
  });
}

// Give one form back after a pause. It goes to the front of the line, on the
// page that is still open or on a fresh one filled with the same answers.
export async function resume(context) {
  const { store, owner, session, body } = context;
  const account = store.get(owner);
  const { data } = account;
  const row = typeof body.jobId === "string" && store.task(owner, body.jobId);
  const shown = account.tasks.find((t) => t.job === body.jobId);
  const job = data.tracks.find((t) => t.job.id === body.jobId && t.stage === "Preparing")?.job;
  if (!row || !job || row.task !== body.task || !["needs", "stopped"].includes(shown?.status))
    throw new Problem("This application has already moved on. Check notifications.", 409);
  if (body.confirm !== true || !portalTarget(job))
    throw new Problem("Finish this application on the employer’s site.", 409);
  const past = row.request ? JSON.parse(row.request) : { query: queryOf(data.prefs), answers: [] };
  const active = ["fill", "submit"].includes(data.automation?.mode) ? data.automation : past.policy;
  if (!active) throw new Problem("Choose a swipe mode and confirm what UpNext may share first.", 403);
  const policy = { ...active, document: past.policy?.document || active.document };
  if (body.document) policy.document = body.document;
  if (body.terms === true) policy.terms = true;
  if (policy.document && !account.documents.some((doc) => doc.id === policy.document))
    throw new Problem("Choose an available résumé.");
  const fresh = checkAnswers(shown.questions || [], body.answers || []);
  const token =
    typeof body.token === "string" && body.token
      ? body.token.slice(0, 2000)
      : row.session === session
        ? row.token
        : "";
  store.setTask(owner, {
    job: job.id,
    task: randomUUID(),
    session,
    token,
    status: "queued",
    message: waiting,
    created: 0,
    request: {
      ...past,
      policy,
      compact: body.compact === true,
      consent: signature(data),
      reviewed: body.reviewed === true,
      answers: [...fresh, ...past.answers.filter((a) => !fresh.some((f) => f.key === a.key))],
    },
  });
  await launch(context);
  return store.get(owner);
}

// What a paused form needs to open again, already filled in, for its owner.
export function reopening(store, owner, jobId) {
  const row = store.task(owner, jobId);
  const { data } = store.get(owner);
  const past = row?.status === "needs" && row.request && JSON.parse(row.request);
  const active = ["fill", "submit"].includes(data.automation?.mode) ? data.automation : past?.policy;
  if (!past || !active || store.attempted(owner, jobId)) return;
  return {
    policy: { ...active, document: past.policy?.document || active.document },
    answers: past.answers,
  };
}

export async function advance(context) {
  await launch(context);
  return context.store.tasks(context.owner);
}

// Start what fits and leave the rest in line. The open workspace asks again
// whenever a place is free, and each finished form starts the next.
async function launch(context, since = context.since || Date.now()) {
  const { store, owner, background } = context;
  const rows = store.claimWaiting(owner, atOnce(!!context.hosted), (session) =>
    allowed(store, owner, session),
  );
  await store.persist?.();
  for (const row of rows)
    background(
      processOne(context, row)
        .catch(() => {
          /* A timed-out task surfaces in the inbox. */
        })
        .then(async () => {
          // A hosted function has a fixed time to live, so it only starts
          // another form while there is plenty left.
          if (!context.hosted) return launch(context);
          if (Date.now() - since > 110_000) return;
          const { vault, id } = context.hosted;
          const db = await vault.open(id);
          try {
            await launch({ ...context, store: db }, since);
          } finally {
            await db.close();
          }
        })
        .catch(() => {}),
    );
}

async function processOne({ store, agent, hosted, readBoard, askModel, owner }, row) {
  const { job: jobId, task, session } = row;
  const {
    query,
    policy,
    compact,
    consent,
    answers,
    reviewed,
    exact,
    written = [],
  } = JSON.parse(row.request);
  let given = answers,
    mine = written;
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
      !allowed(db, owner, session) ||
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
  let request;
  async function finish(message, token = "", status = "needs", questions, unsent = false) {
    // Retry only the private bookkeeping update. Never replay a portal action.
    for (let i = 0; i < 6; i++) {
      try {
        return await withAccount((db) => {
          const row = db.task(owner, jobId);
          if (row?.task !== task || row.status !== "running") return false;
          if (unsent) db.releaseApplication(owner, jobId);
          if (status === "confirmed") db.claimApplication(owner, jobId);
          if (db.attempted(owner, jobId) && status !== "confirmed") {
            status = "attempted";
            message = attempted;
          }
          // Nobody is there to take over a page a routine opened. Its questions
          // are kept, and answering them opens the form again.
          if (session.startsWith(standing)) token = "";
          if (!allowed(db, owner, session) || signature(db.get(owner).data) !== consent) {
            token = "";
            questions = undefined;
            if (status === "needs") message = changed().message;
          }
          if (token && db.paused(owner, jobId, Date.now() - 15 * 60_000) >= keptOpen) token = "";
          db.setTask(owner, { job: jobId, task, session, status, token, message, questions, request });
          // The outcome only: no employer, person or answer.
          if (hosted)
            console.info(
              "Application",
              jobId.split("-")[0],
              unsent ? "unsent" : status,
              (questions?.length || 0) + " questions",
            );
          return !!token;
        });
      } catch (error) {
        if (error.status !== 409 || i === 5) throw error;
        await pause(i);
      }
    }
  }
  let token = row.token,
    keep = false;
  try {
    const { data } = store.get(owner) || {};
    // Read before anything waits: a hosted request closes this copy early.
    const ai = data && aiFor(store, owner);
    const resume = data && store.resumeText(owner, data.automation?.document);
    const job = data?.tracks.find((t) => t.job.id === jobId)?.job;
    if (!job) throw changed();
    const fits = exact ? (j, q) => q.sources.includes(j.board) && filterJob(j, q) : validFor;
    if (!token) agent.warm?.();
    const current = await details(job.board, job.listingId, readBoard, { fresh: true, hint: job.url });
    if (
      !fits(current, query) ||
      portalTarget(current) !== portalTarget(job) ||
      current.id !== jobId ||
      current.company !== job.company ||
      current.title !== job.title ||
      current.location !== job.location ||
      Date.parse(current.expires) <= Date.now()
    )
      throw new Problem("The employer changed this opening. Check the latest details.", 409);
    const fill = (seen) =>
      withAccount(async (db, forms) => {
        check(db);
        const options = { jobId, compact, policy, verified: current, answers: given, reviewed: seen };
        if (token)
          try {
            return await forms.resume(owner, session, { ...options, token }, authorize);
          } catch (e) {
            // Nothing was sent. A closed browser opens again with the answers.
            if (![410, 503].includes(e.status)) throw e;
            await forms.handle(owner, session, "stop", { token }).catch(() => {});
            token = "";
            await authorize();
          }
        return forms.prepare(owner, session, options, authorize);
      });
    let prepared = await fill(reviewed);
    token = prepared.token;
    // Write what can honestly be written, then carry on with the same page. An
    // answer can reveal one more question, so look twice.
    for (let round = 0; round < 2 && prepared.questions?.length; round++) {
      const words = await writeAnswers({
        questions: prepared.questions.filter((q) => !given.some((a) => a.key === q.key)),
        job: current,
        profile: { ...data.profile, resume },
        ai,
        options: { request: askModel },
      });
      if (!words.length) break;
      if (policy.writes !== true || Date.now() - row.updated > 100_000) {
        // Not agreed yet, or no time left: offer the words as a draft to check.
        const drafts = new Map(words.map((w) => [w.key, w.answer]));
        prepared.questions = prepared.questions.map((q) =>
          drafts.has(q.key) ? { ...q, draft: drafts.get(q.key) } : q,
        );
        break;
      }
      given = [...given, ...words.map(({ key, answer }) => ({ key, answer }))];
      mine = [...mine, ...words.map(({ question, answer }) => ({ question, answer }))];
      request = { ...JSON.parse(row.request), answers: given, written: mine };
      prepared = await fill(false);
      token = prepared.token;
    }
    const confirmed = () => finish("The employer confirmed this application.", "", "confirmed");
    // They sent it themselves before giving the page back.
    if (prepared.confirmed) return void (await confirmed());
    if (policy.mode !== "submit" || !prepared.review) {
      await authorize();
      keep = await finish(
        prepared.message || "Check the employer’s form.",
        token,
        "needs",
        prepared.questions,
      );
      return;
    }
    // Reload the session and policy immediately before the one-shot claim.
    // The live agent checks the exact reviewed controls again before clicking.
    const submit = () =>
      withAccount(async (db, forms) => {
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
    let result;
    for (let i = 0; ; i++) {
      try {
        result = await submit();
        break;
      } catch (e) {
        // Another swipe saved first, so the claim was never made and the
        // button was never pressed. Anything later is not repeated.
        if (!e.retry || i === 5) throw e;
        await pause(i);
      }
    }
    if (result?.confirmed) await confirmed();
    // Nothing reached the employer. Keep the page for its owner to finish.
    else if (result?.unsent) keep = await finish(result.message, token, "needs", result.questions, true);
    else await finish(attempted, "", "attempted");
  } catch (e) {
    await finish(
      e instanceof Problem ? e.message : "Couldn’t finish this form. Review the employer’s site.",
    );
  } finally {
    if (token && !keep) await agent.handle(owner, session, "stop", { token }).catch(() => {});
  }
}
