import { samples } from "./fixtures.js";
import test from "node:test";
import assert from "node:assert/strict";
import { blank, initialPrefs, makeTrack } from "../src/app/domain.js";
import { openStore } from "../server/store.js";
import { due, runSearch, scheduler, validateRoutine } from "../server/schedule.js";
import { collectJobs, findJobs } from "../server/sources.js";

const routine = {
  id: "test-12345",
  name: "My search",
  time: "09:00",
  zone: "Asia/Kolkata",
  weekday: "Tue",
  frequency: "Daily",
  action: "prepare",
  enabled: true,
  query: initialPrefs,
  since: "2026-12-02T01:00:00Z",
};
const today = new Date("2026-12-15T03:30:00Z");
test("schedule uses user time, weekdays, weekly days, pause and local run dates", () => {
  validateRoutine(routine);
  assert.equal(due(routine, new Date(today - 1)), false);
  assert.equal(due(routine, today), true);
  assert.equal(due({ ...routine, lastDay: "2026-12-15" }, today), false);
  assert.equal(due({ ...routine, since: "2026-12-15T05:00:00Z" }, today), false);
  assert.equal(due({ ...routine, enabled: false }, today), false);
  assert.equal(due({ ...routine, frequency: "Weekly", weekday: "Mon" }, today), false);
  assert.equal(due({ ...routine, frequency: "Weekly" }, today), true);
  assert.equal(due({ ...routine, frequency: "Weekdays" }, new Date("2026-12-19T05:00:00Z")), false);
  assert.throws(() => validateRoutine({ ...routine, zone: "Incorrect" }), /time zone/);
  assert.throws(() => validateRoutine({ ...routine, time: "25:15" }), /schedule/);
});
test("fall-back hour runs only once and missed spring time catches up", () => {
  const dst = { ...routine, zone: "America/New_York", time: "01:30", since: "2026-01-01T00:00:00Z" };
  assert.equal(due(dst, new Date("2026-11-01T05:30:00Z")), true);
  assert.equal(due({ ...dst, lastDay: "2026-11-01" }, new Date("2026-11-01T06:30:00Z")), false);
  assert.equal(due({ ...dst, time: "02:30" }, new Date("2026-03-08T07:00:00Z")), true);
});
test("scheduler works without a browser, merges concurrent edits, and never submits", async (t) => {
  const store = openStore(":memory:");
  t.after(store.close);
  const { user } = store.start({
    ...blank({ name: "Sam" }),
    tracks: [makeTrack(samples[0], "Applied")],
    routines: [routine],
  });
  let calls = 0;
  const worker = scheduler(store, async () => {
    calls++;
    const u = store.get(user.id);
    store.save(user.id, { ...u.data, profile: { ...u.data.profile, city: "Mumbai" } }, u.version);
    return { jobs: samples, total: samples.length, failed: [] };
  });
  await Promise.all([worker.tick(today), worker.tick(today)]);
  await worker.tick(today);
  const { data } = store.get(user.id);
  assert.equal(calls, 1);
  assert.equal(data.tracks.length, 9);
  assert.equal(data.profile.city, "Mumbai");
  assert.equal(data.tracks.filter((t) => t.stage === "Applied").length, 1);
  assert.equal(data.tracks.filter((t) => t.draft?.body.endsWith("Sam")).length, 8);
  assert.equal(data.letters.length, 0);
  assert.equal(data.notices.length, 1);
  await worker.tick(new Date("2026-12-16T03:30:00Z"));
  assert.equal(calls, 2);
  assert.equal(store.get(user.id).data.tracks.length, 9);
});
test("repeat runs skip tracked links, passes and ineligible years before taking the next ten", async () => {
  const feed = Array.from({ length: 78 }, (_, i) => ({
    id: 100 + i,
    title: "Engineering Intern",
    absolute_url: "https://job-boards.greenhouse.io/rubrik/jobs/" + (100 + i),
    first_published: new Date(today - i * 60000).toISOString(),
    content: i === 66 ? "2027 graduates only" : "",
  }));
  const read = async () => ({ jobs: feed });
  const query = { ...initialPrefs, sources: ["rubrik"], graduation: "2029" };
  const search = (q) => collectJobs(q, read);
  const page = await findJobs(query, read);
  assert.equal(page.jobs.length, 60);
  assert.equal(page.total, feed.length - 1); // Known graduation mismatch excluded at search time.
  const result = await search(query);
  const tracks = result.jobs.slice(0, 63).map((job) => makeTrack(job));
  tracks.push(makeTrack({ id: "manual", url: feed[63].absolute_url + "?utm_source=link" }));
  const passed = [result.jobs[64].id];
  const first = await runSearch({ ...routine, query }, search, passed, tracks);
  assert.equal(first.total, 12);
  assert.equal(first.jobs.length, 10);
  assert.equal(first.jobs[0].listingId, "165");
  assert.ok(first.jobs.every((job) => job.listingId !== "166"));
  tracks.push(...first.jobs.map((job) => makeTrack(job)));
  const next = await runSearch({ ...routine, query, action: "save" }, search, passed, tracks);
  assert.deepEqual(
    next.jobs.map((job) => job.listingId),
    ["176", "177"],
  );
  const review = await runSearch({ ...routine, query, action: "search" }, search, passed, tracks);
  assert.equal(review.total, 76);
});
test("failed and cancelled searches cannot add fake results", async (t) => {
  const store = openStore(":memory:");
  t.after(store.close);
  const { user } = store.start({ ...blank(), routines: [routine] });
  const worker = scheduler(store, async () => {
    throw Error("request failed");
  });
  await worker.tick(today);
  const { data } = store.get(user.id);
  assert.equal(data.tracks.length, 0);
  assert.match(data.notices[0].title, /attention/);
  const late = scheduler(store, async () => {
    store.remove(user.id);
    return { jobs: samples, total: 9, failed: [] };
  });
  await assert.rejects(() => late.run(user.id, routine.id), /changed/);
  assert.equal(store.get(user.id), null);
});
