import { collectJobs, Problem, queryOf } from "./sources.js";
import { enqueueFound } from "./queue.js";
import { handsFree, portalTarget } from "../src/app/portal.js";
import {
  makeTrack,
  sameJob,
  canonical,
  openingKey,
  notice,
  applyNotice,
  plural,
  applicationText,
} from "../src/app/domain.js";
const formats = new Map();
function at(zone, date) {
  if (!formats.has(zone)) {
    if (formats.size > 128) formats.clear();
    formats.set(
      zone,
      new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    );
  }
  const { year, month, day, weekday, hour, minute } = Object.fromEntries(
    formats
      .get(zone)
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );
  return { day: year + "-" + month + "-" + day, weekday, time: hour + ":" + minute };
}
export function validateRoutine(r) {
  if (
    !r ||
    !/^[-a-z0-9]{8,60}$/i.test(r.id) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) ||
    !["Daily", "Weekdays", "Weekly"].includes(r.frequency) ||
    !["search", "save", "prepare", "apply"].includes(r.action) ||
    !r.zone ||
    typeof r.zone !== "string" ||
    !["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].includes(r.weekday) ||
    !Number.isFinite(Date.parse(r.since))
  )
    throw new Problem("Check the routine’s schedule.");
  try {
    at(r.zone, new Date());
  } catch {
    throw new Problem("Choose a valid time zone.");
  }
  if (
    (r.email !== undefined && typeof r.email !== "boolean") ||
    (r.max !== undefined && !(Number.isInteger(r.max) && r.max > 0 && r.max <= 50))
  )
    throw new Problem("Check the routine’s schedule.");
  queryOf(r.query);
}
// Just enough of each routine to know when it is due.
export const timetable = (routines) =>
  routines
    .filter((r) => r.enabled)
    .map(({ id, enabled, time, zone, frequency, weekday, since, lastDay }) => ({
      ...{ id, enabled, time, zone, frequency, weekday, since },
      ...(lastDay ? { lastDay } : {}),
    }));
// Compare calendar fields in the user's zone. A repeated DST hour must run just once.
export function due(r, now = new Date()) {
  if (!r.enabled) return false;
  const local = at(r.zone, now);
  if (local.time < r.time || r.lastDay === local.day) return false;
  if (r.frequency === "Weekdays" && ["Sat", "Sun"].includes(local.weekday)) return false;
  if (r.frequency === "Weekly" && r.weekday !== local.weekday) return false;
  const created = at(r.zone, new Date(r.since));
  return local.day > created.day || (local.day === created.day && created.time <= r.time);
}
export async function runSearch(r, search = collectJobs, passed = [], tracks = []) {
  try {
    const { jobs, failed } = await search(r.query);
    const hidden = new Set(passed);
    const trackedLinks = new Set(),
      trackedKeys = new Set();
    const automate = r.action !== "search";
    if (automate) {
      for (const { job } of tracks) {
        hidden.add(job.id);
        if (openingKey(job)) trackedKeys.add(openingKey(job));
        const url = canonical(job.url);
        if (url) trackedLinks.add(url);
      }
    }
    const available = jobs.filter((job) => {
      if (
        hidden.has(job.id) ||
        trackedKeys.has(openingKey(job)) ||
        (trackedLinks.size && trackedLinks.has(canonical(job.url)))
      )
        return false;
      if (automate && r.query.graduation && job.requiredYear && job.requiredYear !== r.query.graduation)
        return false;
      return true;
    });
    // Fill the run with openings UpNext can apply to before any others, and
    // with the ones least likely to need a person first.
    const ease = (job) => !!portalTarget(job) + handsFree(job);
    if (r.action === "apply") available.sort((a, b) => ease(b) - ease(a));
    return {
      jobs: available
        .slice(0, r.max || 10)
        .map((job) => ({ ...job, description: job.description?.slice(0, 650) })),
      total: available.length,
      failed,
    };
  } catch {
    return {
      jobs: [],
      total: 0,
      failed: [],
      error: "No board responded. Check your sources and run again.",
    };
  }
}
export function applyRun(data, id, result, now = new Date(), scheduled = true) {
  const r = data.routines.find((r) => r.id === id);
  if (!r) return data;
  const stamp = now.toISOString();
  const { total, failed, error } = result;
  const hidden = new Set(data.passed);
  const jobs = result.jobs.filter((job) => !hidden.has(job.id));
  const added = [];
  const applies = r.action === "apply" && ["fill", "submit"].includes(data.automation?.mode);
  let started = 0;
  if (r.action !== "search")
    for (const job of jobs) {
      if (data.tracks.some((t) => sameJob(t.job, job))) continue;
      const starts = applies && !!portalTarget(job);
      if (starts) started++;
      const t = makeTrack(job, starts || r.action === "prepare" ? "Preparing" : "Saved", stamp);
      if (r.action === "prepare") t.draft = applicationText(job, data.profile);
      added.push(t);
    }
  const note =
    error ||
    [
      plural(total - (result.jobs.length - jobs.length), "match", "matches"),
      started ? plural(started, "application") + " started" : "",
      r.action !== "search" && (added.length > started || !started)
        ? plural(added.length - started, "new " + (r.action === "prepare" ? "draft" : "save"))
        : "",
      r.action === "apply" && !applies ? "Turn on Auto apply to start applications" : "",
      failed.length ? failed.join(", ") + " unavailable" : "",
    ]
      .filter(Boolean)
      .join(" · ");
  const lastDay = scheduled || due(r, now) ? at(r.zone, now).day : r.lastDay;
  const updated = { ...r, lastRun: stamp, lastDay, note, results: jobs };
  return applyNotice(
    {
      ...data,
      tracks: [...added, ...data.tracks],
      routines: data.routines.map((v) => (v.id === id ? updated : v)),
    },
    notice(error ? "Routine needs attention" : r.name, note, "routines", stamp),
  );
}
export function scheduler(store, search, readBoard) {
  const running = new Set();
  async function run(id, routineId, scheduled = false, now = new Date(), session) {
    const user = store.get(id),
      r = user?.data.routines.find((r) => r.id === routineId);
    if (!r) throw new Problem("Routine not found.", 404);
    const key = id + ":" + routineId;
    if (running.has(key)) throw new Problem("This routine is already running.", 409);
    if (scheduled && !due(r, now)) return;
    running.add(key);
    try {
      const scoped =
        search ||
        ((query) => collectJobs(query, readBoard, { prefs: user.data.prefs, catalog: store.catalog }));
      const result = await runSearch(r, scoped, user.data.passed, user.data.tracks);
      // Refetch to retain work done in a second tab while the search ran.
      const fresh = store.get(id);
      const current = fresh?.data.routines.find((v) => v.id === r.id);
      if (
        !current ||
        JSON.stringify(r) !== JSON.stringify(current) ||
        JSON.stringify(fresh.data.prefs) !== JSON.stringify(user.data.prefs)
      )
        throw new Problem("The routine changed. Run the updated search.", 409);
      const saved = store.save(id, applyRun(fresh.data, r.id, result, now, scheduled), fresh.version);
      if (r.action !== "apply") return saved;
      enqueueFound(
        store,
        id,
        saved.data.routines.find((v) => v.id === r.id),
        session,
      );
      return store.get(id);
    } finally {
      running.delete(key);
    }
  }
  // Returns the routines that ran, as [account, routine] pairs.
  async function tick(now = new Date()) {
    const ran = [];
    for (const { id } of store.scheduled()) {
      const user = store.get(id);
      for (const r of user?.data.routines || []) {
        if (due(r, now))
          try {
            if (await run(id, r.id, true, now)) ran.push([id, r.id]);
          } catch {
            /* A changed or deleted schedule will be checked on the next pass. */
          }
      }
    }
    return ran;
  }
  return { run, tick };
}
