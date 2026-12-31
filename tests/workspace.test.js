import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openStore } from "../server/store.js";
import { createApi } from "../server/api.js";
import { connect, deliver, disconnect, draftEmails } from "../server/providers.js";
import { blank, makeTrack, initialPrefs } from "../src/app/domain.js";

const document = { name: "My CV.txt", content: Buffer.from("My experience").toString("base64") };
function fixture(t) {
  const store = openStore(":memory:");
  t.after(store.close);
  const { user } = store.start(blank({ name: "Anne" }), document);
  const letter = {
    id: "1",
    to: "recipient@example.test",
    subject: "Inquiry",
    status: "Draft",
    doc: user.documents[0].id,
    body: "Is this still open?",
  };
  store.connect(user.id, "gmail", { email: "sender@example.test", password: "sample-credential" });
  return {
    store,
    user: store.save(user.id, { ...user.data, letters: [letter] }, 1),
    options: {
      version: 2,
      letterId: "1",
      confirm: true,
    },
  };
}
test("workspace access, isolation, stale saves, code rotation and deletion", (t) => {
  const { store, user } = fixture(t);
  const other = store.start(blank());
  assert.equal(store.user(other.key), other.user.id);
  assert.equal(store.file(other.user.id, user.documents[0].id), undefined);
  assert.deepEqual(store.removeFile(other.user.id, user.documents[0].id), []);
  assert.equal(store.get(user.id).documents.length, 1);
  assert.throws(() => store.save(user.id, blank(), 1), /changed/);
  const firstCode = store.code(user.id);
  const login = store.resume(firstCode);
  assert.equal(login.user.data.profile.name, "Anne");
  const next = store.code(user.id);
  assert.throws(() => store.resume(firstCode), /doesn’t match/);
  store.signout(login.key);
  assert.equal(store.user(login.key), undefined);
  const second = store.resume(next);
  store.remove(user.id);
  assert.equal(store.get(user.id), null);
  assert.equal(store.user(second.key), undefined);
  assert.equal(store.file(user.id, user.documents[0].id), undefined);
  assert.throws(() => store.resume(next));
  assert.equal(store.get(other.user.id).data.profile.name, "");
});
test("no mail without explicit approval; successful send keeps history and blocks duplicates", async (t) => {
  const { store, user, options } = fixture(t);
  const sent = [];
  const transport = () => ({ sendMail: async (mail) => sent.push(mail), close() {} });
  await assert.rejects(() => deliver(store, user.id, { ...options, confirm: false }, transport), /confirm/);
  await assert.rejects(() => deliver(store, user.id, { ...options, version: 1 }, transport), /changed/);
  assert.equal(sent.length, 0);
  const res = await Promise.allSettled([
    deliver(store, user.id, options, transport),
    deliver(store, user.id, options, transport),
  ]);
  assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(sent[0].attachments[0].content.toString(), "My experience");
  const current = store.get(user.id);
  assert.equal(current.data.letters[0].status, "Sent");
  assert.equal(current.data.tracks.length, 0);
  assert.equal(JSON.stringify(current).includes("sample-credential"), false);
  const copy = store.save(user.id, user.data, current.version);
  await assert.rejects(
    () => deliver(store, user.id, { ...options, version: copy.version }, transport),
    /sent or/,
  );
  assert.equal(sent.length, 1);
});
test("uncertain delivery is held; a rejected credential allows a reviewed retry", async (t) => {
  const { store, user, options } = fixture(t);
  let count = 0;
  const failing = () => ({
    sendMail: async () => {
      count++;
      throw Object.assign(Error("provider failure"), { code: count === 1 ? "EAUTH" : "ETIMEDOUT" });
    },
    close() {},
  });
  await assert.rejects(() => deliver(store, user.id, options, failing), /did not accept/);
  await assert.rejects(() => deliver(store, user.id, options, failing), /could not be confirmed/);
  await assert.rejects(() => deliver(store, user.id, options, failing), /in transit/);
  assert.equal(count, 2);
  assert.equal(store.get(user.id).data.letters[0].status, "Draft");
});
test("example messages and missing documents are blocked before the provider is called", async (t) => {
  const { store, user, options } = fixture(t);
  const block = () => assert.fail("Should not open a connection");
  assert.throws(
    () =>
      store.save(
        user.id,
        { ...user.data, letters: [{ ...user.data.letters[0], example: true }] },
        user.version,
      ),
    /practice/,
  );
  const saved = store.get(user.id);
  store.removeFile(user.id, user.documents[0].id);
  await assert.rejects(
    () => deliver(store, user.id, { ...options, version: saved.version }, block),
    /attachment/,
  );
});
test("Gmail is checked before it is saved, and the password never comes back", async (t) => {
  const { store, user } = fixture(t);
  const body = { kind: "gmail", email: "Me@gmail.com", password: "abcd efgh ijkl mnop" };
  const refuse = () => ({
    verify: async () => {
      throw Object.assign(Error("no"), { code: "EAUTH" });
    },
    close() {},
  });
  store.connect(user.id, "gmail", null);
  await assert.rejects(() => connect(store, user.id, { ...body, password: "short" }), /16-letter/);
  await assert.rejects(() => connect(store, user.id, body, { make: refuse }), /didn’t accept/);
  assert.deepEqual(store.get(user.id).connections, {});
  let used;
  const make = (email, password) => ((used = [email, password]), { verify: async () => true, close() {} });
  const saved = await connect(store, user.id, body, { make });
  assert.deepEqual(used, ["me@gmail.com", "abcdefghijklmnop"]);
  assert.deepEqual(saved.connections, { gmail: "me@gmail.com" });
  assert.doesNotMatch(JSON.stringify(saved), /abcdefgh/);
  assert.deepEqual(disconnect(store, user.id, { kind: "gmail" }).connections, {});
  assert.equal(store.connection(user.id, "gmail"), null);
});

test("automatic email needs permission, and writes once per address", async (t) => {
  const { store, user } = fixture(t);
  let state = store.save(user.id, { ...user.data, letters: [] }, user.version);
  const contacts = [
    { to: "Asha@north.test", company: "North" },
    { to: "jobs@fold.press", company: "Fold Press", title: "Editor" },
  ];
  state = await draftEmails(store, user.id, { contacts, version: state.version });
  assert.deepEqual(state.data.letters.map((l) => l.to).sort(), ["asha@north.test", "jobs@fold.press"]);
  state = await draftEmails(store, user.id, { contacts, version: state.version });
  assert.equal(state.data.letters.length, 2);
  await assert.rejects(
    () => draftEmails(store, user.id, { contacts: [{ to: "bad", company: "A" }], version: state.version }),
    /Check the address/,
  );
  const sent = [];
  const transport = () => ({ sendMail: async (mail) => sent.push(mail.to), close() {} });
  const send = (letter) =>
    deliver(
      store,
      user.id,
      { letterId: letter.id, confirm: true, auto: true, version: store.get(user.id).version },
      transport,
    );
  await assert.rejects(() => send(state.data.letters[0]), /Turn on/);
  const on = { auto: true, document: "", since: new Date().toISOString() };
  const earlier = new Date(Date.now() - 1000).toISOString();
  const old = state.data.letters.map((l) => ({ ...l, updated: earlier }));
  state = store.save(user.id, { ...state.data, letters: old, outreach: on }, state.version);
  // A draft left unsent before the switch was on stays a draft.
  await assert.rejects(() => send(state.data.letters[0]), /Turn on/);
  const fresh = old.map((l) => ({ ...l, updated: on.since }));
  state = store.save(user.id, { ...state.data, letters: fresh }, state.version);
  state = await send(state.data.letters[0]);
  const again = {
    ...state.data.letters.find((l) => l.status === "Sent"),
    id: "copy",
    status: "Draft",
    body: "Hi",
  };
  store.save(user.id, { ...state.data, letters: [again, ...state.data.letters] }, state.version);
  await assert.rejects(() => send(again), /already written/);
  assert.equal(sent.length, 1);
});

test("a local copy sends automatic email with no page open", async () => {
  const store = openStore(":memory:");
  const { user } = store.start(blank({ name: "Anne" }));
  store.connect(user.id, "gmail", { email: "alex@gmail.com", password: "abcdefghijklmnop" });
  const contacts = [{ to: "jobs@fold.press", company: "Fold Press" }];
  let state = store.save(user.id, { ...user.data, letters: [] }, user.version);
  state = await draftEmails(store, user.id, { contacts, version: state.version });
  const on = { auto: true, document: "", since: "2026-01-01T00:00:00Z", daily: 10 };
  store.save(user.id, { ...state.data, outreach: on }, state.version);
  const sent = [];
  const makeMail = () => ({ sendMail: async (mail) => sent.push(mail.to), close() {} });
  const api = createApi({ store, makeMail });
  for (let i = 0; !store.get(user.id).data.letters.some((l) => l.sentAt) && i < 50; i++)
    await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(sent, ["jobs@fold.press"]);
  await api.close();
});

function requestFor(api) {
  return async function request(
    path,
    body,
    session = {},
    headers = {},
    method = body === undefined ? "GET" : "POST",
  ) {
    const req = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), {
      method,
      url: "/api/" + path,
      socket: { remoteAddress: "local" },
      headers: {
        host: "localhost",
        cookie: session.cookie,
        "x-upnext": "workspace",
        "x-upnext-id": session.id,
        "x-upnext-session": session.content?.session,
        "content-type": "application/json",
        ...headers,
      },
    });
    const h = {};
    let payload;
    const res = {
      statusCode: 200,
      setHeader: (name, v) => (h[name] = v),
      end: (value) => (payload = value),
    };
    await api.handle(req, res, () => assert.fail("unexpected route"));
    const content = typeof payload === "string" ? JSON.parse(payload) : payload;
    return { status: res.statusCode, cookie: h["Set-Cookie"], id: content?.id, content };
  };
}

test("API sessions deny cross-site edits and other workspaces’ documents", async (t) => {
  const api = createApi({ directory: ":memory:", clock: false });
  t.after(api.close);
  const request = requestFor(api);
  assert.equal((await request("session")).content, null);
  assert.equal((await request("start", {}, {}, { origin: "https://example.com" })).status, 403);
  const password = "test-only-local-sign-in";
  assert.equal((await request("start", { username: "ab", password })).status, 400);
  assert.equal((await request("start", { username: "new", password: "short" })).status, 400);
  const one = await request("start", { username: "First", password, data: blank({ name: "1" }), document });
  const two = await request("start", { username: "second", password, data: blank({ name: "2" }) });
  assert.equal(one.status, 200);
  assert.equal(one.content.username, "first");
  assert.equal(JSON.stringify(one.content).includes(password), false);
  assert.equal((await request("start", { username: "FIRST", password })).status, 409);
  assert.equal((await request("login", { username: "First", password: "incorrect password" })).status, 401);
  const signed = await request("login", { username: "first", password });
  assert.equal(signed.id, one.id);
  assert.notEqual(signed.content.session, one.content.session);
  const commonCookies = [one, two].map((r) => r.cookie.split(";")[0]).join("; ");
  assert.equal((await request("session", undefined, { cookie: commonCookies })).content, null);
  assert.equal(
    (await request("session", undefined, { ...one, cookie: commonCookies })).content.data.profile.name,
    "1",
  );
  assert.equal(
    (await request("session", undefined, { ...two, cookie: commonCookies })).content.data.profile.name,
    "2",
  );
  assert.equal((await request("session", undefined, one, { "x-upnext-id": two.id })).status, 409);
  assert.equal(
    (
      await request(
        "state",
        { data: blank({ name: "wrong tab" }), version: 1 },
        one,
        { "x-upnext-id": two.id },
        "PUT",
      )
    ).status,
    409,
  );
  assert.equal((await request("session", undefined, one, { "x-upnext": "" })).status, 403);
  assert.equal((await request("state", { data: blank(), version: 1 }, {}, {}, "PUT")).status, 401);
  const recovery = await request("code", {}, one);
  assert.equal((await request("session", undefined, signed)).content, null);
  const restored = await request("login", { code: recovery.content.code });
  assert.equal(restored.id, one.id);
  assert.equal((await request("logout", {}, restored)).status, 200);
  assert.equal((await request("session", undefined, restored)).content, null);
  assert.match(one.cookie, /HttpOnly/);
  assert.notEqual(one.id, two.id);
  const route = "documents/" + one.content.documents[0].id;
  assert.equal((await request(route, undefined, two)).status, 404);
  assert.equal(Buffer.from((await request(route, undefined, one)).content).toString(), "My experience");
  assert.equal((await request("code", {}, two, { "x-upnext-id": one.id })).status, 409);
  assert.equal((await request("session", { confirm: false }, one, {}, "DELETE")).status, 400);
  assert.equal((await request("session", { confirm: true }, one, {}, "DELETE")).status, 200);
  assert.equal((await request("session", undefined, one)).content, null);
  assert.equal((await request("session", undefined, two)).content.data.profile.name, "2");
});

test("an older browser session never silently unlocks a profile, and notes on retired jobs export only to the owner", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "upnext-upgrade-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let store = openStore(dir);
  const original = store.start(blank({ name: "Personal data" }), document);
  const other = store.start(blank({ name: "Second user" }));
  store.close();

  const previous = initialPrefs.sources.slice(0, 9);
  const past = blank({ name: "Personal data" }, { sources: previous });
  delete past.prefs.start;
  delete past.prefs.graduation;
  const example = { id: "example-7", title: "Old example", example: true };
  const actual = { id: "saved-20", title: "Added from a portal", company: "Saved by user" };
  past.tracks = [{ ...makeTrack(example), notes: "Archived note" }, makeTrack(actual)];
  past.passed = [example.id, "saved-19"];
  past.letters = [
    { id: "1", jobId: example.id, body: "Archive me" },
    { id: "2", jobId: actual.id },
  ];
  past.notices = [{ to: "apply/" + example.id }, { to: "job/" + actual.id }];
  past.searches = [{ name: "Preserve this", id: "q1", query: { ...past.prefs } }];
  const db = new DatabaseSync(join(dir, "upnext.sqlite"));
  db.prepare("UPDATE workspaces SET data=? WHERE id=?").run(JSON.stringify(past), original.user.id);
  db.close();

  const api = createApi({ directory: dir, clock: false });
  const request = requestFor(api);
  const legacy = { cookie: "upnext=" + original.key };
  assert.deepEqual((await request("session", undefined, legacy)).content, { legacy: true });
  assert.equal((await request("archive", undefined, legacy)).status, 401);
  assert.equal(
    (await request("documents/" + original.user.documents[0].id, undefined, legacy)).status,
    401,
  );
  const registration = { username: "user-first", password: "long test password" };
  assert.equal((await request("protect", registration, legacy)).status, 401);
  const protectedUser = await request("protect", { ...registration, upgrade: true }, legacy);
  assert.equal(protectedUser.status, 200);
  assert.equal(protectedUser.id, original.user.id);
  const user = { ...protectedUser, cookie: protectedUser.cookie[0].split(";")[0] };
  assert.match(protectedUser.cookie[1], /^upnext=;.*Max-Age=0/);
  assert.equal((await request("session", undefined, legacy)).content, null);
  const saved = (await request("session", undefined, user)).content;
  assert.equal(saved.data.profile.name, "Personal data");
  assert.deepEqual(
    saved.data.tracks.map((t) => t.job.id),
    [actual.id],
  );
  assert.deepEqual(saved.data.passed, ["saved-19"]);
  assert.deepEqual(saved.data.prefs.sources, initialPrefs.sources);
  assert.deepEqual(saved.data.searches[0].query.sources, previous);
  assert.doesNotMatch(JSON.stringify(saved), /Old example|example-7|Archive me/);
  assert.equal((await request("archive", undefined, user)).content.tracks[0].notes, "Archived note");
  assert.equal(
    (await request("state", { data: past, version: saved.version }, user, {}, "PUT")).status,
    400,
  );
  api.close();
  store = openStore(dir);
  assert.equal(store.archive(other.user.id), null);
  const priorSelection = { ...saved.data, prefs: { ...saved.data.prefs, sources: previous } };
  store.save(user.id, priorSelection, saved.version);
  store.close();
  const reopened = openStore(dir);
  assert.deepEqual(reopened.get(user.id).data.prefs.sources, previous);
  assert.equal(reopened.archive(user.id).letters.length, 1);
  reopened.remove(user.id);
  assert.equal(reopened.archive(user.id), null);
  assert.equal(reopened.get(other.user.id).data.profile.name, "Second user");
  reopened.close();
});

test("invalid preferences or malformed routines cannot overwrite a usable workspace", (t) => {
  const store = openStore(":memory:");
  t.after(store.close);
  const { user } = store.start(blank());
  for (const invalid of [
    { prefs: { sources: "not-a-list" } },
    { prefs: { sources: ["stripe", "unknown"] } },
    { routines: [{ results: "invalid" }] },
    { tracks: [null] },
    { searches: [{ id: "id" }] },
  ]) {
    assert.throws(
      () => store.save(user.id, { ...user.data, ...invalid }, user.version),
      (err) => err.status === 400,
    );
  }
  assert.equal(store.get(user.id).version, user.version);
});

test("only the owner can replace a passphrase, revoking the prior code and all other sessions", async (t) => {
  const api = createApi({ directory: ":memory:", clock: false });
  t.after(api.close);
  const request = requestFor(api);
  const password = "Original profile secret";
  const replacement = "New local passphrase";
  const owner = await request("start", { username: "owner", password });
  const other = await request("start", { username: "other", password });
  const { code } = (await request("code", {}, owner)).content;
  const anotherTab = await request("login", { code });
  assert.equal((await request("password", { code, password: replacement }, other)).status, 400);
  assert.equal(
    (await request("password", { currentPassword: "wrong passphrase", password: replacement }, owner))
      .status,
    400,
  );
  assert.equal(
    (await request("password", { currentPassword: password, password: "short" }, owner)).status,
    400,
  );
  assert.equal((await request("session", undefined, owner)).content.hasCode, 1);
  assert.equal((await request("password", { code, password: replacement }, anotherTab)).status, 200);
  assert.equal((await request("session", undefined, owner)).content, null);
  assert.equal((await request("session", undefined, anotherTab)).content.hasCode, 0);
  assert.equal((await request("login", { code })).status, 401);
  assert.equal((await request("login", { username: "owner", password })).status, 401);
  const signed = await request("login", { username: "owner", password: replacement });
  assert.equal(signed.id, owner.id);
  assert.equal(
    (
      await request(
        "password",
        { currentPassword: replacement, password: "Newer local passphrase" },
        signed,
      )
    ).status,
    200,
  );
  assert.equal((await request("session", undefined, anotherTab)).content, null);
  assert.equal((await request("session", undefined, other)).content.username, "other");
});

test("the jobs API applies the signed-in profile even if a client clears or replaces starting choices", async (t) => {
  const listings = ["Finance Intern", "Finance Associate", "Marketing Intern"].map((title, i) => ({
    title,
    id: 9000 + i,
    absolute_url: "https://job-boards.greenhouse.io/rubrik/jobs/" + (9000 + i),
    location: { name: i === 1 ? "London" : "Pune, India" },
  }));
  const api = createApi({
    directory: ":memory:",
    clock: false,
    readBoard: async (url) => {
      assert.match(url, /\/boards\/rubrik\/jobs/);
      return { jobs: listings };
    },
  });
  t.after(api.close);
  const request = requestFor(api);
  const prefs = { role: "Finance", type: "Internship", location: "India", sources: ["rubrik"] };
  const password = "local-only-test-sign-in";
  const first = await request("start", { username: "profile-first", password, data: { prefs } });
  const second = await request("start", {
    username: "profile-second",
    password,
    data: { prefs: { ...prefs, role: "Marketing" } },
  });
  assert.equal(first.status, 200);
  const choices = {
    role: "",
    location: "",
    type: "",
    startingFilters: { role: "Marketing" },
    sources: ["rubrik", "stripe"],
  };
  const res = await request("jobs", choices, first);
  assert.equal(res.status, 200);
  assert.equal(res.content.boardCount, 1);
  assert.deepEqual(
    res.content.jobs.map((j) => j.title),
    ["Finance Intern"],
  );
  assert.deepEqual(
    (await request("jobs", choices, second)).content.jobs.map((j) => j.title),
    ["Marketing Intern"],
  );
  assert.equal((await request("jobs", { ...choices, role: "Marketing" }, first)).content.total, 0);
  assert.equal((await request("jobs", choices, first, { "x-upnext-id": second.id })).status, 401);
  assert.equal((await request("jobs", { ...choices, startingFilters: prefs })).content.total, 1);
  const job = res.content.jobs[0];
  const save = (job) =>
    request(
      "state",
      { data: { ...first.content.data, tracks: [makeTrack(job, "Preparing")] }, version: 1 },
      first,
      {},
      "PUT",
    );
  assert.equal((await save({ ...job, title: "Fictional" })).status, 409);
  assert.equal((await save({ ...job, url: "https://invented.test/" })).status, 409);
  assert.equal((await save(job)).status, 200);
  // This harness has no loopback remote address, simulating a hosted server.
  assert.equal((await request("agent/start", { jobId: job.id }, first)).status, 403);
  assert.equal((await request("session", undefined, second)).content.data.tracks.length, 0);
});
