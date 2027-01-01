import { applyNotice, moveTrack, normalized, notice, plural } from "./domain.js";
import { portalTarget } from "./portal.js";

// A form UpNext can finish once its owner helps. Other employers only accept
// applications on their own site, so they wait quietly under the bell.
export function stuckTasks({ data, user }) {
  return (user.tasks || []).flatMap((task) => {
    if (task.status !== "needs") return [];
    const job = data.tracks.find((t) => t.job.id === task.job && t.stage === "Preparing")?.job;
    return job && portalTarget(job) ? [{ task, job }] : [];
  });
}

// Words about one employer, and anything agreed to, belong to one application.
const personal =
  /\b(?:why|interest\w*|excit\w*|motivat\w*|attract\w*|cover letter|join|us|our|this (?:role|company|team|job|position|opportunity))\b/;
// The same words can have another answer for a job somewhere else.
const local =
  /\b(?:countr\w*|locat\w*|city|office|onsite|hybrid|relocat\w*|authori\w*|legally|eligib\w*|sponsor\w*|visa|commut\w*)\b/;
function groupKey({ task, job }, q) {
  const text = normalized(q.question);
  const shared =
    q.type === "file" ||
    (q.reusable && !q.draft && !(["text", "textarea"].includes(q.type) && personal.test(text)));
  if (!shared) return task.task + "/" + q.key;
  return JSON.stringify([text, q.type, q.options || [], local.test(text) ? job.location || "" : ""]);
}
// Every open question once, with the applications waiting for its answer.
export function groupQuestions(stuck) {
  const groups = new Map();
  for (const item of stuck)
    for (const q of item.task.questions || []) {
      if (q.type === "site") continue;
      const key = groupKey(item, q);
      if (!groups.has(key)) groups.set(key, { key, q, jobs: [] });
      const { jobs } = groups.get(key);
      if (!jobs.includes(item.job)) jobs.push(item.job);
    }
  return [...groups.values()].sort((a, b) => b.jobs.length - a.jobs.length);
}
// The applications these answers complete, and what each one is told. One with
// a question left, or one only its owner can finish, keeps waiting.
export function completed(stuck, values) {
  return stuck.flatMap((item) => {
    const questions = item.task.questions || [];
    const answered = (q) => q.type !== "site" && values[groupKey(item, q)] !== undefined;
    if (!questions.length || !questions.every(answered)) return [];
    const value = (q) => values[groupKey(item, q)];
    const file = questions.find((q) => q.type === "file");
    const details = {
      answers: questions
        .filter((q) => !["file", "terms"].includes(q.type))
        .map((q) => ({ key: q.key, value: value(q) })),
      ...(file ? { document: value(file) } : {}),
      ...(questions.some((q) => q.type === "terms") ? { terms: true } : {}),
    };
    return [{ ...item, details }];
  });
}
export const keyOf = groupKey;

// How one list of applications stands. Only a confirmation the employer's page
// showed counts as applied.
export function batchCount(data, tasks = [], batch) {
  const applied = new Set(data.tracks.filter((t) => t.batch === batch && t.confirmed).map((t) => t.job.id));
  const count = { applied: 0, sending: 0, need: 0, check: 0, stopped: 0 };
  for (const t of tasks.filter((t) => t.batch === batch && !applied.has(t.job))) {
    if (t.status === "confirmed") applied.add(t.job);
    else if (["queued", "running"].includes(t.status)) count.sending++;
    else if (t.status === "needs") count.need++;
    else if (t.status === "attempted") count.check++;
    else count.stopped++;
  }
  count.applied = applied.size;
  return count;
}
const rest = ({ sending, need, check, stopped }) =>
  [
    sending && sending + " sending",
    need && need + (need === 1 ? " needs you" : " need you"),
    check && check + " to check",
    stopped && stopped + " stopped",
  ]
    .filter(Boolean)
    .join(" · ");
export const batchLine = (count) => [count.applied + " applied", rest(count)].filter(Boolean).join(" · ");
export const newestBatch = (data, tasks = []) =>
  [...data.tracks, ...tasks]
    .map((t) => t.batch)
    .filter(Boolean)
    .sort((a, b) => parseInt(b) - parseInt(a))[0];

// Move what employers confirmed to Applied, and sum up each finished list in
// one notification. Returns the same data when there is nothing to do.
export function settleApplications(data, tasks = [], now = new Date().toISOString()) {
  const done = new Map(tasks.filter((t) => t.status === "confirmed").map((t) => [t.job, t]));
  const moved = [];
  const tracks = data.tracks.map((t) => {
    const task = t.stage === "Preparing" && done.get(t.job.id);
    if (!task) return t;
    if (!task.batch) moved.push(t.job);
    const { written, batch } = task;
    return {
      ...moveTrack(t, "Applied", now),
      ...(written ? { written } : {}),
      ...(batch ? { batch } : {}),
      confirmed: now,
    };
  });
  let next = tracks.some((t, i) => t !== data.tracks[i]) ? { ...data, tracks } : data;
  if (moved.length)
    next = applyNotice(
      next,
      moved.length === 1
        ? notice("Applied to " + moved[0].company, moved[0].title, "job/" + moved[0].id, now)
        : notice("Applied to " + moved.length + " jobs", "The employers confirmed them.", "tracker", now),
    );
  for (const batch of new Set(tasks.map((t) => t.batch).filter(Boolean))) {
    const count = batchCount(next, tasks, batch);
    if (count.sending) continue;
    const all = count.applied + count.need + count.check + count.stopped;
    const id = "batch-" + batch;
    const title = `Applied to ${count.applied} of ${plural(all, "job")}`;
    const body = count.applied === all ? "Every employer confirmed it." : rest(count);
    const old = next.notices.find((n) => n.id === id);
    if (old?.title === title && old.body === body) continue;
    next = old
      ? { ...next, notices: next.notices.map((n) => (n === old ? { ...n, title, body } : n)) }
      : applyNotice(next, { ...notice(title, body, "tracker", now), id });
  }
  return next;
}
