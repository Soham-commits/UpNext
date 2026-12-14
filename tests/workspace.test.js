import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { openStore } from "../server/store.js";
import { createApi } from "../server/api.js";
import { assist, deliver } from "../server/providers.js";
import { blank } from "../src/app/domain.js";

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
  return {
    store,
    user: store.save(user.id, { ...user.data, letters: [letter] }, 1),
    options: {
      version: 2,
      letterId: "1",
      email: "sender@example.test",
      password: "sample-credential",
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
  assert.equal(JSON.stringify(current).includes(options.password), false);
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
  let saved = store.save(
    user.id,
    { ...user.data, letters: [{ ...user.data.letters[0], example: true }] },
    user.version,
  );
  await assert.rejects(
    () => deliver(store, user.id, { ...options, version: saved.version }, block),
    /practice/,
  );
  saved = store.save(user.id, user.data, saved.version);
  store.removeFile(user.id, user.documents[0].id);
  await assert.rejects(
    () => deliver(store, user.id, { ...options, version: saved.version }, block),
    /attachment/,
  );
});
test("the AI payload excludes profile contact fields and takes no external actions", async () => {
  const result = await assist(
    {
      key: "for-test-only",
      model: "sample",
      profile: { name: "A", phone: "private", email: "private", answers: ["private"] },
      job: { title: "Account manager", url: "private" },
      instruction: "draft",
    },
    async (url, request) => {
      assert.equal(url, "https://api.openai.com/v1/responses");
      assert.doesNotMatch(request.body, /private|for-test-only/);
      assert.equal(JSON.parse(request.body).store, false);
      return { output: [{ content: [{ type: "output_text", text: "Message to review" }] }] };
    },
  );
  assert.equal(result.text, "Message to review");
});

test("API sessions deny cross-site edits and other workspaces’ documents", async (t) => {
  const api = createApi({ directory: ":memory:", clock: false });
  t.after(api.close);
  async function request(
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
  }
  assert.equal((await request("session")).content, null);
  assert.equal((await request("start", {}, {}, { origin: "https://example.com" })).status, 403);
  const one = await request("start", { data: blank({ name: "1" }), document });
  const two = await request("start", { data: blank({ name: "2" }) });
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
