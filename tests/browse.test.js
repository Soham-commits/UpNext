import { samples } from "./fixtures.js";
import test from "node:test";
import assert from "node:assert/strict";
import { blank, makeTrack } from "../src/app/domain.js";
import {
  browseJobs,
  startApplication,
  passJob,
  restoreJob,
  gestureIntent,
  listingReference,
  assignArt,
  timeSince,
  postingAgeNote,
  roleExcerpt,
} from "../src/app/browse.js";
import { findJobs } from "../server/sources.js";
import { applyRun } from "../server/schedule.js";
import { openStore } from "../server/store.js";

test("card gestures distinguish vertical scroll, indecision, deliberate flicks and long drags", () => {
  const gesture = (dx, dy = 0, velocity = 0) => gestureIntent({ dx, dy, width: 350, velocity });
  assert.equal(gesture(2, 3, 1), null);
  assert.equal(gesture(130, 150), null);
  assert.equal(gesture(-59, 3, 0.84), null);
  assert.equal(gesture(-59, 3, -0.84), "pass");
  assert.equal(gesture(50, 3, 0.85), "apply");
  assert.equal(gesture(104), "apply");
  assert.equal(gesture(-111), "pass");
});
test("passes follow one workspace, skip routines, and support undo", (t) => {
  const store = openStore(":memory:");
  t.after(store.close);
  const state = passJob(passJob(blank(), samples[0]), samples[1]);
  const { user } = store.start(state);
  const account = store.get(user.id).data;
  assert.equal(browseJobs(samples, account).cards[0].id, samples[2].id);
  assert.equal(browseJobs(samples, blank()).cards.length, 9);
  assert.equal(browseJobs(samples, account).lastPass, samples[1].id);
  const restored = restoreJob(account, samples[1].id);
  assert.equal(browseJobs(samples, restored).cards[0].id, samples[1].id);
  const updated = applyRun(
    { ...account, routines: [{ id: "run", zone: "UTC", action: "prepare" }] },
    "run",
    { jobs: samples, total: 9, failed: [] },
  );
  assert.equal(updated.tracks.length, 7);
  assert.equal(updated.routines[0].results.length, 7);
  assert.ok(!updated.tracks.some((t) => account.passed.includes(t.job.id)));
  assert.equal(updated.letters.length, 0);
});
test("applying prepares a single draft without submitting or replacing prior work", () => {
  const started = startApplication(blank(), samples[0]);
  assert.equal(started.tracks[0].stage, "Preparing");
  assert.equal(started.letters.length, 0);
  assert.equal(startApplication(started, samples[0]), started);
  assert.equal(browseJobs(samples, started).cards.length, 8);
  assert.equal(browseJobs(samples, started).available.length, 9);
  const saved = { ...makeTrack(samples[0]), notes: "ask about hours", draft: { body: "Reviewed letter" } };
  const next = startApplication({ ...blank(), tracks: [saved] }, samples[0]);
  assert.equal(next.tracks[0].draft.body, "Reviewed letter");
  assert.equal(next.tracks[0].notes, saved.notes);
  const done = { ...blank(), tracks: [makeTrack(samples[0], "Applied")] };
  assert.equal(startApplication(done, samples[0]), done);
  const similar = { ...samples[0], id: "custom", url: "https://example.org/role" };
  assert.equal(
    browseJobs([{ ...similar, id: "another", url: similar.url + "?utm_source=board" }], {
      ...blank(),
      tracks: [makeTrack(similar)],
    }).cards.length,
    0,
  );
});
test("posting age warnings use the published date and never guess from edits", () => {
  const now = Date.parse("2026-12-16T00:00:00Z");
  const ninety = 90 * 86400000;
  assert.equal(postingAgeNote({ posted: now - ninety }, now), "");
  assert.match(postingAgeNote({ posted: now - ninety - 1 }, now), /90 days/);
  assert.match(postingAgeNote({ posted: "2025-12-01", updated: now }, now), /90 days/);
  assert.equal(postingAgeNote({ updated: "2025-12-01" }, now), "");
  assert.equal(postingAgeNote({ posted: "unknown" }, now), "");
});
test("publication beats edits when sorting and the source date is labelled accurately", async () => {
  const read = async () => ({
    jobs: [
      {
        id: 1,
        title: "A",
        absolute_url: "https://job-boards.greenhouse.io/airbnb/jobs/1",
        first_published: "2025-01-01",
        updated_at: "2026-08-10",
      },
      {
        id: 2,
        title: "B",
        absolute_url: "https://job-boards.greenhouse.io/airbnb/jobs/2",
        first_published: "2026-07-10",
        updated_at: "2026-07-10",
      },
      {
        id: 3,
        title: "C",
        absolute_url: "https://job-boards.greenhouse.io/airbnb/jobs/3",
        updated_at: "2026-02-03",
      },
    ],
  });
  const { jobs } = await findJobs({ sources: ["airbnb"] }, read);
  assert.deepEqual(
    jobs.map((j) => j.title),
    ["B", "C", "A"],
  );
  assert.equal(timeSince(jobs[0], Date.parse("2026-07-10T01:00:00Z")), "Posted 1h ago");
  assert.equal(timeSince(jobs[1], Date.parse("2026-02-05T01:00:00Z")), "Updated 2d ago");
  assert.equal(timeSince({}), "");
});
test("a public listing can be reopened without a tracker entry", () => {
  assert.deepEqual(listingReference("greenhouse-team-us-981"), { board: "greenhouse:team-us", id: "981" });
  const id = "aabbccdd-1234-1234-1234-123456789012";
  assert.deepEqual(listingReference("lever-myorg-" + id), { board: "lever:myorg", id });
  assert.equal(listingReference("greenhouse-../example-2"), null);
  assert.equal(listingReference("example-2"), null);
});
test("a run of similar listings has a stable, varied set of pictures", () => {
  const jobs = Array.from({ length: 40 }, (_, i) => ({ id: "role-" + i, title: "Engineer" }));
  const images = [...assignArt(jobs).values()];
  assert.ok(images.every((v, i) => v !== images[i - 1]));
  assert.equal(images.includes(2), false);
  assert.deepEqual([...assignArt(jobs.slice(0, 8)).values()], images.slice(0, 8));
});

test("card excerpts lead with the work and preserve the full employer description", () => {
  assert.equal(
    roleExcerpt("Company intro\nRole Overview\nImprove payments.\nShip features."),
    "Improve payments. Ship features.",
  );
  assert.equal(roleExcerpt("Our history\nWhat you’ll do:\n• Write tests"), "• Write tests");
  assert.equal(roleExcerpt("Title\nRole: Writer\nWrite articles."), "Role: Writer Write articles.");
  assert.equal(roleExcerpt("Work with a small team"), "Work with a small team");
  assert.equal(roleExcerpt(undefined), "");
});
