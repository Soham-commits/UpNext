import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { cloudApi } from "../server/cloud.js";
import { collectJobs, Problem } from "../server/sources.js";

// The hosted service keeps each account in one file that every request opens
// afresh. Storage here refuses stale writes exactly as the real one does.
function memory() {
  const files = new Map();
  let edition = 0;
  const slow = () => new Promise((resolve) => setTimeout(resolve, 4 + Math.random() * 12));
  return {
    refused: 0,
    async read(path) {
      await slow();
      return files.get(path) || null;
    },
    async write(path, data, etag) {
      await slow();
      if (files.get(path)?.etag !== etag) {
        this.refused++;
        throw Error("PreconditionFailed");
      }
      files.set(path, { etag: "v" + ++edition, data });
      return "v" + edition;
    },
    async remove(path) {
      files.delete(path);
    },
    async list(prefix) {
      this.listed = (this.listed || 0) + 1;
      return [...files.keys()].filter((path) => path.startsWith(prefix));
    },
  };
}
const id = (n) => `ef1248be-f228-435f-bb88-1d057af6bc0${n}`;
const postings = Array.from({ length: 7 }, (_, n) => ({
  id: id(n),
  text: "Analyst " + n,
  categories: { location: "Pune, India", commitment: "Full-time" },
  hostedUrl: "https://jobs.lever.co/paytm/" + id(n),
  descriptionPlain: "Offline role " + n,
}));
const readBoard = async (url) => postings.find((p) => url.includes(p.id)) || postings;

for (const together of [false, true])
  test(
    (together ? "one list" : "quick swipes") +
      " on the hosted app all queue, a stuck form resumes, and nothing is sent twice",
    { timeout: 60000 },
    async (t) => {
      const storage = memory(),
        clicks = [],
        tasks = new Set();
      let open = 0,
        most = 0;
      const work = () => new Promise((resolve) => setTimeout(resolve, 40 + Math.random() * 60));
      const review = (jobId) => ({ token: "t-" + jobId, review: "r", revision: 1 });
      // Stands in for the private browser. The claim rules are the real ones.
      const agentFactory = (store) => ({
        async prepare(owner, session, { jobId, answers }, authorize) {
          most = Math.max(most, ++open);
          await authorize();
          await work();
          open--;
          if (jobId.endsWith(id(2)) && !answers.length)
            return {
              token: "t-" + jobId,
              message: "Answer “Why us?” to finish.",
              questions: [{ key: "why us", question: "Why us?", type: "text", reusable: true }],
            };
          return review(jobId);
        },
        async resume(owner, session, { jobId, answers }, authorize) {
          assert.deepEqual(answers, [{ key: "why us", answer: "The product" }]);
          await authorize();
          return review(jobId);
        },
        async handle(owner, session, route, body) {
          if (route !== "action") return null;
          if (!store.claimApplication(owner, body.jobId)) throw new Problem("Already attempted.", 409);
          await store.persist();
          clicks.push(body.jobId);
          await work();
          return { confirmed: true };
        },
        stop: async () => {},
        close() {},
      });
      const service = cloudApi({
        secret: "ab".repeat(32),
        storage,
        readBoard,
        agentFactory,
        background: (p) => tasks.add(p.finally(() => tasks.delete(p))),
      });
      const server = createServer((req, res) => service.handle(req, res)).listen(0, "127.0.0.1");
      await once(server, "listening");
      t.after(() => {
        server.close();
        service.close();
      });
      let headers = { "x-upnext": "workspace", "content-type": "application/json" };
      const call = async (path, body, method = body ? "POST" : "GET") => {
        const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
          method,
          headers,
          body: body && JSON.stringify(body),
        });
        const text = await res.text();
        assert.equal(res.status, 200, path + " " + text.slice(0, 300));
        const cookie = res.headers.get("set-cookie");
        if (cookie) headers = { ...headers, cookie: cookie.split(";")[0] };
        return JSON.parse(text);
      };
      let user = await call("start", {
        username: "hosted",
        password: "Private offline test profile",
        data: {
          prefs: { role: "", sources: ["lever:paytm"] },
          profile: { name: "A Rao", email: "a@example.test", answers: [] },
        },
      });
      headers = { ...headers, "x-upnext-id": user.id, "x-upnext-session": user.session };
      const automation = { mode: "submit", document: "", terms: true };
      user = await call("state", { data: { ...user.data, automation }, version: user.version }, "PUT");
      const { jobs } = await call("jobs", {});
      assert.equal(jobs.length, 7);
      let polling = true;
      const poll = (async () => {
        while (polling) {
          await call("applications/next", {});
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
      })();
      const yes = { mode: "submit", document: "", confirm: true };
      if (together) user = await call("applications/batch", { jobs, version: user.version, ...yes });
      else
        for (const job of jobs) user = await call("applications", { job, version: user.version, ...yes });
      let list;
      const settle = async (done) => {
        for (let i = 0; i < 200; i++) {
          list = await call("applications");
          if (done()) return;
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        assert.fail(JSON.stringify(list.map((t) => [t.job.slice(-1), t.status, t.message])));
      };
      await settle(
        () => list.filter((t) => t.status === "confirmed").length === 6 && list.some((t) => t.questions),
      );
      polling = false;
      await poll;
      const stuck = list.find((t) => t.status === "needs");
      assert.equal(stuck.request, undefined);
      user = await call("applications/resume", {
        jobId: stuck.job,
        task: stuck.task,
        confirm: true,
        answers: [{ key: "why us", value: "The product" }],
      });
      await settle(() => list.every((t) => t.status === "confirmed"));
      await Promise.all(tasks);
      assert.equal(clicks.length, 7);
      assert.equal(new Set(clicks).size, 7);
      assert.ok(most <= 3, "never more than three at once, saw " + most);
      assert.equal(user.data.tracks.length, 7);
      t.diagnostic(storage.refused + " stale writes were refused and safely repeated");
    },
  );

// Each caller is a separate browser with its own cookies.
async function site(t, options) {
  const service = cloudApi({ secret: "ab".repeat(32), readBoard, ...options });
  const server = createServer((req, res) => service.handle(req, res)).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    service.close();
  });
  const person = async (username, prefs) => {
    let headers = { "x-upnext": "workspace", "content-type": "application/json" };
    const call = async (path, body, method = body ? "POST" : "GET") => {
      const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
        method,
        headers,
        body: body && JSON.stringify(body),
      });
      const text = await res.text();
      assert.equal(res.status, 200, path + " " + text.slice(0, 300));
      const cookie = res.headers.get("set-cookie");
      if (cookie) headers = { ...headers, cookie: cookie.split(";")[0] };
      return JSON.parse(text);
    };
    const data = { prefs, profile: { name: username, answers: [] } };
    const user = await call("start", { username, password: "Private offline test profile", data });
    headers = { ...headers, "x-upnext-id": user.id, "x-upnext-session": user.session };
    return { user, call };
  };
  return { service, person };
}
const routine = (name, query, more) => ({
  id: "routine-" + name,
  name,
  query,
  frequency: "Daily",
  weekday: "Mon",
  time: "09:00",
  zone: "Asia/Kolkata",
  action: "save",
  enabled: true,
  since: "2026-12-14T00:00:00Z",
  results: [],
  ...more,
});

test("hosted routines run for every account with nobody signed in, once a day", async (t) => {
  const storage = memory(),
    mails = [];
  const makeMail = () => ({
    verify: async () => {},
    sendMail: async (mail) => mails.push(mail),
    close() {},
  });
  const { service, person } = await site(t, { storage, makeMail });
  const search = async (query) => {
    const jobs = postings.map((p) => ({
      ...{ id: "lever:paytm:" + p.id, title: query.role, company: "Paytm", location: "Pune" },
      ...{ url: p.hostedUrl, source: "Lever", description: "", requiredYear: "" },
    }));
    return { jobs, total: jobs.length, failed: [] };
  };
  const names = ["asha", "ravi"];
  const people = [];
  for (const name of names) {
    const one = await person(name, { role: "Analyst " + name, sources: ["lever:paytm"] });
    if (name === "asha") {
      // Connections are checked with Gmail first. This stand-in accepts any.
      one.user = {
        ...one.user,
        ...(await one.call("connect", {
          ...{ kind: "gmail", email: "asha@gmail.com", password: "abcdefghijklmnop" },
        })),
      };
    }
    const { data, version } = one.user;
    const routines = [routine(name + "-morning", data.prefs, { email: name === "asha" })];
    one.user = await one.call("state", { data: { ...data, routines }, version }, "PUT");
    people.push(one);
  }
  const morning = new Date("2026-12-15T03:40:00Z");
  assert.equal(await service.tick(new Date("2026-12-15T03:00:00Z"), { search }), 0);
  assert.equal(storage.listed, 1);
  assert.equal(await service.tick(morning, { search }), 2);
  assert.equal(await service.tick(new Date(+morning + 1_800_000), { search }), 0);
  assert.equal(storage.listed, 1, "a check reads the index, not every account");
  for (const [i, { call }] of people.entries()) {
    const { data } = await call("session");
    assert.equal(data.routines[0].lastDay, "2026-12-15");
    assert.ok(data.tracks.length > 0);
    assert.ok(data.tracks.every((track) => track.job.title === "Analyst " + names[i]));
  }
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "asha@gmail.com");
  assert.match(mails[0].text, /jobs\.lever\.co/);

  // A pause, or a deleted profile, takes effect at once.
  const tomorrow = new Date("2026-12-16T03:40:00Z");
  const { data, version } = await people[0].call("session");
  const paused = data.routines.map((r) => ({ ...r, enabled: false }));
  await people[0].call("state", { data: { ...data, routines: paused }, version }, "PUT");
  await people[1].call("session", { confirm: true }, "DELETE");
  assert.equal(await service.tick(tomorrow, { search }), 0);
});

test("two profiles never share filters, passes, routines or connections", async (t) => {
  const { person } = await site(t, { storage: memory() });
  const a = await person("first", { role: "Editor", location: "Pune", sources: ["lever:paytm"] });
  const b = await person("second", { role: "Chef", sources: ["lever:cred"] });
  const change = {
    prefs: { ...a.user.data.prefs, mode: "Remote", type: "Internship" },
    ...{ passed: ["job-1"], jobView: "list", automation: { mode: "fill", document: "" } },
    routines: [routine("mine-only", a.user.data.prefs)],
  };
  await a.call("state", { data: { ...a.user.data, ...change }, version: a.user.version }, "PUT");
  const [first, second] = [await a.call("session"), await b.call("session")];
  assert.deepEqual(second.data, b.user.data);
  assert.equal(first.data.prefs.mode, "Remote");
  assert.deepEqual([second.data.prefs.role, second.data.prefs.sources], ["Chef", ["lever:cred"]]);
  assert.deepEqual([second.data.routines, second.data.passed], [[], []]);
});

test("a routine applies, and email goes out, with everyone signed out", { timeout: 60000 }, async (t) => {
  const storage = memory(),
    clicks = [],
    mails = [];
  const agentFactory = (store) => ({
    async prepare(owner, session, { jobId }, authorize) {
      await authorize();
      if (jobId.endsWith(id(2)))
        return {
          token: "t",
          message: "Answer one question.",
          questions: [{ key: "why us", question: "Notice period?", type: "text" }],
        };
      return { token: "t-" + jobId, review: "r", revision: 1 };
    },
    async handle(owner, session, route, body) {
      if (route !== "action") return null;
      if (!store.claimApplication(owner, body.jobId)) throw new Problem("Already attempted.", 409);
      await store.persist();
      clicks.push(body.jobId);
      return { confirmed: true };
    },
    stop: async () => {},
    close() {},
  });
  const makeMail = () => ({
    verify: async () => {},
    sendMail: async (mail) => mails.push(mail),
    close() {},
  });
  const board = async (url) => {
    const add = (p) =>
      p.id === id(0) ? { ...p, descriptionPlain: "Send your CV to jobs@paytm.com to apply." } : p;
    const found = await readBoard(url);
    return Array.isArray(found) ? found.map(add) : add(found);
  };
  const { service, person } = await site(t, { storage, makeMail, agentFactory, readBoard: board });
  const search = (query) => collectJobs(query, board);
  const setup = async (name, mode) => {
    const one = await person(name, { role: "Analyst", sources: ["lever:paytm"] });
    await one.call("connect", { kind: "gmail", email: name + "@gmail.com", password: "abcdefghijklmnop" });
    const { data, version } = await one.call("session");
    const next = {
      ...data,
      automation: { mode, document: "", terms: true },
      outreach: { auto: mode === "submit", document: "", since: "2026-01-01T00:00:00Z", daily: 50 },
      routines: [routine(name + "-apply", data.prefs, { action: "apply", max: 6 })],
    };
    await one.call("state", { data: next, version }, "PUT");
    return one;
  };
  const eager = await setup("eager", "submit"),
    careful = await setup("careful", "review");
  await eager.call("logout", {});
  const morning = new Date("2026-12-15T03:40:00Z");
  assert.equal(await service.tick(morning, { search }), 2);
  // Six applications, more than fit at once. One needs the person.
  assert.equal(clicks.length, 5);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "jobs@paytm.com");
  // Nothing is repeated at the next check, and nothing is left waiting.
  await service.tick(new Date(+morning + 1_800_000), { search });
  assert.equal(clicks.length, 5);
  assert.equal(mails.length, 1);
  // Without Auto apply on, the same routine only saves.
  const { data, tasks } = await careful.call("session");
  assert.equal(tasks.length, 0);
  assert.ok(data.tracks.length === 6 && data.tracks.every((track) => track.stage === "Saved"));
  assert.match(data.routines[0].note, /Turn on Auto apply/);
});

test(
  "a routine keeps its own filters, and a form that was never sent stays with its owner",
  { timeout: 60000 },
  async (t) => {
    const clicks = [],
      asked = [];
    let refuse = true;
    const agentFactory = (store) => ({
      async prepare(owner, session, { jobId, policy, answers }, authorize) {
        await authorize();
        return { token: "t-" + jobId, review: "r", revision: 1 };
      },
      async resume(owner, session, { jobId, token }, authorize) {
        await authorize();
        return { token, review: "r", revision: 1 };
      },
      async reopen(owner, session, { jobId, policy }) {
        asked.push([jobId, policy.mode]);
        return { token: "again", phase: "manual", image: "x", fields: [] };
      },
      async handle(owner, session, route, body) {
        if (route === "stop") asked.push("stop");
        if (route !== "action") return null;
        if (!store.claimApplication(owner, body.jobId)) throw new Problem("Already attempted.", 409);
        await store.persist();
        clicks.push(body.jobId);
        return refuse
          ? { unsent: true, message: "Complete the employer’s verification." }
          : { confirmed: true };
      },
      stop: async () => {},
      close() {},
    });
    const { service, person } = await site(t, { storage: memory(), agentFactory, readBoard });
    const one = await person("filters", { role: "Analyst", sources: ["lever:paytm"] });
    const { data, version } = await one.call("session");
    await one.call(
      "state",
      {
        version,
        data: {
          ...data,
          // The Jobs page now looks somewhere else entirely.
          prefs: { ...data.prefs, role: "Designer", location: "Delhi" },
          automation: { mode: "submit", document: "", terms: true },
          routines: [routine("filters-apply", data.prefs, { action: "apply", max: 1 })],
        },
      },
      "PUT",
    );
    const search = (query) => collectJobs(query, readBoard);
    assert.equal(await service.tick(new Date("2026-12-15T03:40:00Z"), { search }), 1);
    assert.equal(clicks.length, 1);
    const stuck = (await one.call("session")).tasks[0];
    assert.deepEqual([stuck.status, stuck.message], ["needs", "Complete the employer’s verification."]);
    // Taking control brings the form back filled in, not empty.
    const view = await one.call("agent/start", { jobId: stuck.job });
    assert.deepEqual([view.phase, asked.at(-1)], ["manual", [stuck.job, "submit"]]);
    // Handing it back can send it, because nothing was sent before.
    refuse = false;
    await one.call("applications/resume", { jobId: stuck.job, task: stuck.task, confirm: true });
    for (let i = 0; clicks.length < 2 && i < 60; i++) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 300));
    assert.equal((await one.call("session")).tasks[0].status, "confirmed");
    assert.equal(clicks.length, 2);
  },
);

test("a private site keeps its profiles and refuses new ones", async (t) => {
  const storage = memory();
  const open = await site(t, { storage });
  const { user } = await open.person("owner", { role: "Analyst" });
  const service = cloudApi({ secret: "ab".repeat(32), readBoard, storage, signups: false });
  const server = createServer((req, res) => service.handle(req, res)).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => (server.close(), service.close()));
  const send = (path, username) =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method: "POST",
      headers: { "x-upnext": "workspace", "content-type": "application/json" },
      body: JSON.stringify({ username, password: "Private offline test profile", data: {} }),
    });
  assert.equal((await send("start", "stranger")).status, 403);
  assert.equal((await send("login", "stranger")).status, 401);
  const back = await send("login", "owner");
  assert.equal(back.status, 200);
  assert.equal((await back.json()).id, user.id);
});
