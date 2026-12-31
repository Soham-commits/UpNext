import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { openStore } from "../server/store.js";
import { createAgent } from "../server/agent.js";
import { asJob } from "../server/sources.js";
import { allowedRequest } from "../server/portal-browser.js";
import { suggestion } from "../server/form.js";
import { portalTarget } from "../src/app/portal.js";
import { blank, makeTrack } from "../src/app/domain.js";

const posting = {
  title: "Finance Intern",
  location: { name: "Pune, India" },
  id: 1741,
  absolute_url: "https://job-boards.greenhouse.io/rubrik/jobs/1741",
};
const job = asJob(posting, "rubrik");
const draft = { jobId: job.id };
const file = { name: "Resume.txt", content: Buffer.from("Private résumé").toString("base64") };
function workspace(t, { listing = posting, disk = false } = {}) {
  const dir = disk ? mkdtempSync(join(tmpdir(), "upnext-form-")) : ":memory:";
  const store = openStore(dir);
  const user = store.start(
    { ...blank({ name: "Anne Example" }), tracks: [makeTrack(job, "Preparing")] },
    file,
  ).user;
  const second = store.start(blank({ name: "Another profile" }), file).user;
  const fields = ["Full name", "Résumé"].map((label, n) => ({
    label,
    n,
    identity: [label],
    type: n === 0 ? "text" : "file",
    current: "",
    limit: 120,
  }));
  const operations = [];
  const browser = {
    isClosed: () => false,
    desktop: "Chrome",
    close: async () => operations.push("close"),
    navigate: async () => operations.push("navigate"),
    read: async () => ({ fields, canReview: true }),
    screenshot: async () => "private view",
    write: async (field, value, document) => {
      operations.push(["write", field.label, value, document?.name]);
      field.current = document?.name ?? value;
    },
    handoff: async (open) => operations.push(["handoff", open]),
    review: async () => operations.push("review"),
    submit: async () => {
      operations.push("submit");
      throw Error("Lost response");
    },
  };
  const agent = createAgent(store, {
    readBoard: async () => listing,
    openBrowser: async (target) => {
      assert.equal(target, posting.absolute_url + "#app");
      return browser;
    },
  });
  const run = (route, body = {}) => agent.handle(user.id, "this tab", route, body);
  async function start() {
    const { token } = await run("start", draft);
    await nextTurn();
    return run("status", { token });
  }
  const action = (view, action, details = {}) =>
    run("action", { token: view.token, revision: view.revision, action, ...details });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    agent.close();
    store.close();
  };
  t.after(() => {
    close();
    if (disk) rmSync(dir, { recursive: true, force: true });
  });
  return { dir, store, user, second, fields, operations, agent, run, start, action, close };
}

test("a live form is private to the signed-in tab and refuses another profile’s résumé", async (t) => {
  const { user, second, agent, start, run, action, operations } = workspace(t);
  const view = await start();
  assert.equal(view.phase, "ready");
  assert.equal(view.image, "private view");
  assert.equal(view.fields[0].suggested.value, "Anne Example");
  assert.equal((await run("start", draft)).token, view.token);
  for (const [id, session] of [
    [second.id, "this tab"],
    [user.id, "different tab"],
  ]) {
    for (const route of ["status", "action", "stop"])
      await assert.rejects(
        () => agent.handle(id, session, route, { token: view.token }),
        (e) => e.status === 410,
      );
    agent.stop(id, session);
  }
  const field = view.fields[1].id;
  await assert.rejects(
    () => action(view, "attach", { field, confirm: true, document: second.documents[0].id }),
    (e) => e.status === 404,
  );
  assert.deepEqual(operations, ["navigate"]);
  const changed = await action(view, "attach", { field, confirm: true, document: user.documents[0].id });
  assert.equal(changed.fields[1].confirmed, true);
  await assert.rejects(
    () => action(view, "take"),
    (e) => e.status === 409,
  );
  agent.stop(user.id, "this tab");
  await assert.rejects(
    () => run("status", { token: view.token }),
    (e) => e.status === 410,
  );
  assert.equal(operations.at(-1), "close");
});

test("the employer listing is checked again before any browser opens", async (t) => {
  const { start, operations } = workspace(t, { listing: { ...posting, title: "A different position" } });
  const view = await start();
  assert.equal(view.phase, "failed");
  assert.match(view.message, /posting has changed/);
  assert.deepEqual(operations, []);
});

test("filling needs the reviewed value, and browser takeover pauses sharing", async (t) => {
  const { start, run, action, operations } = workspace(t);
  const view = await start();
  const field = view.fields[0].id;
  await assert.rejects(() => action(view, "fill", { field, value: "Anne Example" }), /Approve/);
  await assert.rejects(
    () => action(view, "fill", { field, value: "Other", confirm: true }),
    (e) => e.status === 409,
  );
  const away = await action(view, "handoff");
  assert.equal(away.image, undefined);
  assert.equal((await run("status", { token: view.token })).fields, undefined);
  await assert.rejects(() => action(away, "take"), /Return control/);
  const back = await action(away, "return");
  const filled = await action(back, "fill", { field, value: "Anne Example", confirm: true });
  assert.equal(filled.fields[0].confirmed, true);
  await assert.rejects(
    () => action(filled, "fill", { field, value: "Anne Example", confirm: true }),
    (e) => e.status === 409,
  );
  assert.equal(operations.filter((entry) => entry[0] === "write").length, 1);
});

test("an edited form invalidates review and an uncertain click is never retried, even after restart", async (t) => {
  const { user, start, action, run, fields, operations, store, close, dir } = workspace(t, { disk: true });
  const manual = await action(await start(), "take");
  const review = await action(manual, "review");
  const submit = (view) => action(view, "submit", { ...draft, confirm: true, review: view.review });
  fields[0].current = "Updated after review";
  await assert.rejects(
    () => submit(review),
    (e) => e.status === 409,
  );
  assert.equal(store.attempted(user.id, job.id), undefined);
  const again = await action(review, "review");
  await assert.rejects(
    () => submit(again),
    (e) => e.status === 409,
  );
  const after = await run("status", { token: review.token });
  assert.equal(after.phase, "submitted");
  await assert.rejects(() => submit(after), /already attempted/);
  assert.equal(operations.filter((op) => op === "submit").length, 1);
  assert.equal(store.get(user.id).data.tracks[0].stage, "Preparing");
  close();
  const reopened = openStore(dir);
  const agent = createAgent(reopened, { openBrowser: () => assert.fail("Cannot retry") });
  try {
    await assert.rejects(() => agent.handle(user.id, "tab", "start", draft), /already attempted/);
    assert.equal(reopened.get(user.id).data.tracks[0].stage, "Preparing");
  } finally {
    agent.close();
    reopened.close();
  }
});

test("a hosted Greenhouse embed stays bound to the employer and requisition, including across navigation", () => {
  const alternate = { ...job, url: "https://www.rubrik.com/company/careers/path?gh_jid=1741" };
  const target = new URL(portalTarget(alternate));
  assert.equal(target.href, "https://job-boards.greenhouse.io/embed/job_app?for=rubrik&token=1741");
  assert.equal(allowedRequest(target, target, true), true);
  for (const query of [
    "?for=rubrik&token=1742",
    "?for=other&token=1741",
    "?for=rubrik&token=1741&token=4",
    "",
  ]) {
    const changed = new URL(target);
    changed.search = query;
    assert.equal(allowedRequest(target, changed, true), false);
  }
  assert.equal(portalTarget({ ...alternate, url: alternate.url + "1" }), "");
});
test("only the original secure application can be opened, never a supplied destination", () => {
  const target = new URL(portalTarget(job));
  for (const url of [
    "https://job-boards.greenhouse.io/rubrik/jobs/1742",
    "https://job-boards.greenhouse.io.other.test/rubrik/jobs/1741",
    "https://job-boards.greenhouse.io:7777/rubrik/jobs/1741",
    "http://job-boards.greenhouse.io/rubrik/jobs/1741",
    "https://different@job-boards.greenhouse.io/rubrik/jobs/1741",
    "https://localhost/rubrik/jobs/1741",
  ]) {
    assert.equal(portalTarget({ ...job, url }), "");
    assert.equal(allowedRequest(target, new URL(url), true), false);
  }
  assert.equal(allowedRequest(target, target, true), true);
  assert.equal(portalTarget({ ...job, applyUrl: "https://bad.test" }), target.href);
});

test("approved answers are exact matches and cannot silently settle sensitive questions", () => {
  const check = (label, question = label) =>
    suggestion({ type: "textarea", label }, { answers: [{ question, answer: "Yes" }] });
  for (const question of [
    "Please review the NDA and indicate your agreement by typing your full name below",
    "I acknowledge the terms",
    "Salary expectations",
    "Are you legally able to work?",
    "Do you require sponsorship?",
    "Do you have the right to work?",
    "Do you consent?",
    "Work authorisation",
    "What is your ethnicity?",
    "Verification code",
    "Date of birth",
    "Do you have a work permit?",
  ])
    assert.equal(check(question), undefined, question);
  assert.equal(check("Where do you work?", "Where do you study?"), undefined);
  assert.deepEqual(check("Can you use Excel?"), { source: "Approved answer", value: "Yes" });
  const named = (label) => suggestion({ type: "text", label }, { name: "Three Part Name" })?.value;
  assert.equal(named("First name"), "Three");
  assert.equal(named("Last name"), "Part Name");
  assert.equal(suggestion({ type: "text", label: "Last name" }, { name: "One" }), undefined);
});
