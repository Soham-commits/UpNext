import { test } from "node:test";
import assert from "node:assert/strict";
import { atOnce } from "../server/agent.js";
import { browserPool } from "../server/portal-browser.js";
import { enqueue, enqueueAll, resume } from "../server/queue.js";
import { asJob } from "../server/sources.js";
import { hash, openStore } from "../server/store.js";
import { blank, inbox, makeTrack } from "../src/app/domain.js";
import {
  batchCount,
  batchLine,
  completed,
  groupQuestions,
  settleApplications,
} from "../src/app/pending.js";
import { commonFrom } from "../src/app/resume.js";

const id = (n) => "ef1248be-f228-435f-bb88-1d057af6b" + String(n).padStart(3, "0");
const postings = Array.from({ length: 31 }, (_, n) => ({
  id: id(n),
  text: "Analyst " + n,
  categories: { location: "Bengaluru, India", commitment: "Full-time" },
  hostedUrl: "https://jobs.lever.co/paytm/" + id(n),
  descriptionPlain: "Offline test.",
  createdAt: Date.now(),
}));
const readBoard = async (url) => postings.find((p) => url.includes(p.id)) || postings;
function setup(
  t,
  { automation = { mode: "submit", document: "", terms: false, writes: false }, outcome } = {},
) {
  const store = openStore(":memory:");
  t.after(() => store.close());
  const { key, user } = store.start(
    blank({ name: "Alex Rao", email: "alex@example.test" }, { role: "", sources: ["lever:paytm"] }),
  );
  store.save(user.id, { ...store.get(user.id).data, automation }, user.version);
  const clicks = [];
  const agent = {
    prepare: async (_, __, { jobId }) => ({ token: jobId, review: "r", revision: 1 }),
    async handle(owner, _, route, body) {
      if (route !== "action") return null;
      if (!store.claimApplication(owner, body.jobId)) throw Error("claimed twice");
      clicks.push(body.jobId);
      return outcome?.(body.jobId) || { confirmed: true };
    },
  };
  const pending = new Set();
  const context = {
    ...{ store, agent, readBoard, owner: user.id, session: hash(key).slice(0, 24) },
    background: (work) => {
      const task = work.finally(() => pending.delete(task));
      pending.add(task);
    },
  };
  const jobs = postings.map((p) => store.catalog.seal(asJob(p, "lever:paytm")));
  const body = (given) => ({
    ...{ jobs: given, mode: "submit", document: "", confirm: true },
    version: store.get(user.id).version,
  });
  const idle = async () => {
    while (pending.size) await Promise.all(pending);
  };
  const state = () => store.get(user.id);
  return { store, context, jobs, body, clicks, idle, state, owner: user.id };
}

test("a confirmed list applies to each job once, whatever is sent again", async (t) => {
  const { store, context, jobs, body, clicks, idle, state, owner } = setup(t);
  const list = jobs.slice(0, 7);
  const first = body(list);
  const started = await enqueueAll({ ...context, body: first });
  assert.deepEqual(started.skipped, []);
  assert.equal(new Set(started.tasks.map((t) => t.batch)).size, 1);
  // The same request again, a fresh list with the same jobs, and a swipe.
  await assert.rejects(enqueueAll({ ...context, body: first }), { status: 409 });
  const again = await enqueueAll({ ...context, body: body(list) });
  assert.equal(again.skipped.length, 7);
  await assert.rejects(enqueue({ ...context, body: { ...body(), job: list[0] } }), { status: 409 });
  await idle();
  assert.deepEqual([...clicks].sort(), list.map((j) => j.id).sort());
  // Once more after every form was sent, and after the tracker moved on.
  assert.equal((await enqueueAll({ ...context, body: body(list) })).skipped.length, 7);
  const { data, tasks, version } = state();
  store.save(owner, settleApplications(data, tasks), version);
  assert.equal((await enqueueAll({ ...context, body: body(list) })).skipped.length, 7);
  await idle();
  assert.equal(clicks.length, 7);
  assert.ok(state().data.tracks.every((t) => t.stage === "Applied" && t.confirmed));
});

test("a list keeps every check, and one bad job never stops the others", async (t) => {
  const { store, context, jobs, body, clicks, idle } = setup(t);
  await assert.rejects(enqueueAll({ ...context, body: body(jobs) }), /between 1 and 30/);
  await assert.rejects(enqueueAll({ ...context, body: body([]) }), /between 1 and 30/);
  await assert.rejects(enqueueAll({ ...context, body: body([jobs[0], jobs[0]]) }), /between 1 and 30/);
  await assert.rejects(enqueueAll({ ...context, body: { ...body(jobs.slice(0, 2)), confirm: false } }), {
    status: 403,
  });
  await assert.rejects(enqueueAll({ ...context, body: { ...body(jobs.slice(0, 2)), mode: "fill" } }), {
    status: 403,
  });
  const elsewhere = store.catalog.seal(asJob(postings[3], "lever:other"));
  const forged = { ...jobs[1], title: "Chief Analyst" };
  const unsigned = { ...jobs[2], receipt: undefined };
  const { skipped } = await enqueueAll({ ...context, body: body([forged, unsigned, elsewhere, jobs[4]]) });
  assert.deepEqual(
    skipped.map((s) => s.id),
    [forged.id, unsigned.id, elsewhere.id],
  );
  await idle();
  assert.deepEqual(clicks, [jobs[4].id]);
});

test("a list needs Auto apply, and an unclear result is never sent again", async (t) => {
  const off = setup(t, { automation: { mode: "fill", document: "" } });
  await assert.rejects(enqueueAll({ ...off.context, body: off.body([off.jobs[0]]) }), {
    status: 403,
  });
  const { context, jobs, body, clicks, idle, state } = setup(t, { outcome: () => ({ confirmed: false }) });
  await enqueueAll({ ...context, body: body(jobs.slice(0, 2)) });
  await idle();
  const { data, tasks } = state();
  const count = batchCount(data, tasks, tasks[0].batch);
  assert.equal(batchLine(count), "0 applied · 2 to check");
  for (const task of tasks)
    await assert.rejects(
      resume({ ...context, body: { jobId: task.job, task: task.task, confirm: true, answers: [] } }),
      { status: 409 },
    );
  await idle();
  assert.equal(clicks.length, 2);
});

const job = (n, location = "Pune, India") => ({
  ...asJob({ ...postings[n], categories: { location } }, "lever:paytm"),
  company: "Company " + n,
});
const ask = (question, more = {}) => ({ key: question, question, type: "text", reusable: true, ...more });
const stuck = (n, questions, location) => ({
  task: { task: "t" + n, job: id(n), questions },
  job: job(n, location),
});

test("a repeated question is asked once and answers every form that was waiting", () => {
  const list = [
    stuck(1, [ask("Notice period in weeks"), ask("Why us?", { type: "textarea" })]),
    stuck(2, [ask("Notice period in weeks")]),
    stuck(3, [ask("Notice period in weeks *"), { key: "x", type: "site", question: "Record a video" }]),
    stuck(4, [ask("Why us?", { type: "textarea" })]),
    stuck(5, []),
  ];
  const groups = groupQuestions(list);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].jobs.length, 3);
  // Nothing is filled in for anyone, and a form with a question left waits.
  assert.deepEqual(completed(list, {}), []);
  const done = completed(list, { [groups[0].key]: "4" });
  assert.deepEqual(
    done.map((d) => d.task.task),
    ["t2"],
  );
  assert.deepEqual(done[0].details.answers, [{ key: "Notice period in weeks", value: "4" }]);
  // The same words can mean something else elsewhere, and a yes is never shared.
  const visa = ask("Are you authorized to work in this country?");
  assert.equal(groupQuestions([stuck(1, [visa]), stuck(2, [visa], "Austin, United States")]).length, 2);
  const agree = ask("I accept the contract", { type: "check", reusable: undefined });
  assert.equal(groupQuestions([stuck(1, [agree]), stuck(2, [agree])]).length, 2);
});

test("confirmed jobs move to Applied with one summary for the list", () => {
  const data = { ...blank(), tracks: [0, 1, 2, 3].map((n) => makeTrack(job(n), "Preparing")) };
  const row = (n, status) => ({
    job: job(n).id,
    task: "t" + n,
    status,
    batch: "100-a",
    message: "",
    updated: 1,
  });
  const early = settleApplications(data, [row(0, "confirmed"), row(1, "running"), row(2, "needs")]);
  assert.equal(early.tracks[0].stage, "Applied");
  assert.equal(early.notices.length, 0);
  const rows = [row(1, "confirmed"), row(2, "needs"), row(3, "attempted")];
  const end = settleApplications(early, rows);
  assert.deepEqual(
    end.notices.map((n) => n.title + " / " + n.body),
    ["Applied to 2 of 4 jobs / 1 needs you · 1 to check"],
  );
  assert.equal(settleApplications(end, rows.slice(1)), end);
  assert.deepEqual(
    end.tracks.map((t) => t.stage),
    ["Applied", "Applied", "Preparing", "Preparing"],
  );
  // The bell counts the summary alone. The unclear one keeps its line.
  const bell = inbox(end, rows.slice(1));
  assert.equal(bell.filter((n) => !n.read).length, 1);
  assert.equal(bell.length, 2);
  // The last one is finished later: the same summary is brought up to date.
  const later = settleApplications(end, [row(2, "confirmed"), row(3, "attempted")]);
  assert.equal(later.notices.length, 1);
  assert.equal(later.notices[0].title, "Applied to 3 of 4 jobs");
});

test("how many forms run at once can be chosen and never climbs by itself on the hosted site", () => {
  const gb = 2 ** 30;
  assert.equal(atOnce(true, {}, 64 * gb), 3);
  assert.equal(atOnce(false, {}, 8 * gb), 3);
  assert.equal(atOnce(false, {}, 16 * gb), 5);
  assert.equal(atOnce(true, { UPNEXT_AT_ONCE: "4" }, gb), 4);
  assert.equal(atOnce(false, { UPNEXT_AT_ONCE: "99" }, gb), 8);
  for (const wrong of ["0", "-1", "2.5", "lots", ""])
    assert.equal(atOnce(false, { UPNEXT_AT_ONCE: wrong }, gb), 3);
});

test("forms share one browser, and it closes only after the last one", async () => {
  const made = [];
  const launch = async (headless) => {
    const on = { disconnected: () => {} };
    const browser = { open: true, isConnected: () => browser.open, on: (name, fn) => (on[name] = fn) };
    browser.close = async () => {
      browser.open = false;
      on.disconnected();
    };
    made.push({ headless, browser });
    return { browser, label: "Test" };
  };
  const pool = browserPool({ launch, idle: 20 });
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const [a, b] = await Promise.all([pool.open(true), pool.open(true)]);
  assert.equal(made.length, 1);
  await a.end();
  await a.end();
  await wait(50);
  assert.equal(made[0].browser.open, true);
  await b.end();
  await wait(50);
  assert.equal(made[0].browser.open, false);
  // A browser that quit is replaced, and a window is never shared.
  const c = await pool.open(true);
  assert.equal(made.length, 2);
  await c.browser.close();
  await c.end();
  const d = await pool.open(true);
  assert.equal(d.browser.open, true);
  pool.warm(false);
  const [e, f] = await Promise.all([pool.open(false), pool.open(false)]);
  assert.notEqual(e.browser, f.browser);
  assert.equal(made.length, 5);
  await Promise.all([e.end(), f.end()]);
  pool.close();
  assert.equal(d.browser.open, true);
  await d.end();
  await wait(0);
  assert.ok(made.every((m) => !m.browser.open));
});

test("a résumé answers only what it states once", () => {
  const now = {
    city: "Pune",
    education: "B.Tech Computer Engineering, Pune University\n2023 – 2027\nSt Mary High School, 2021",
    experience: "Sales Manager at Orbit Studio, Jan 2024 – Present\nIntern at Fold Press, 2022 – 2023",
  };
  assert.deepEqual(commonFrom(now), {
    country: "India",
    college: "Pune University",
    degree: "B.Tech Computer Engineering",
    graduation: "2027",
    title: "Sales Manager",
    company: "Orbit Studio",
  });
  assert.deepEqual(
    commonFrom({ city: "Austin", education: "", experience: "Built a receipt reader in 2024" }),
    {},
  );
  const two = "Designer at One, 2022 – Present\nEditor at Two, 2023 – Present";
  assert.deepEqual(
    commonFrom({ education: "MBA, Delhi University\nB.Com, Pune University", experience: two }),
    {},
  );
});
