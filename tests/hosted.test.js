import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { cloudApi } from "../server/cloud.js";
import { Problem } from "../server/sources.js";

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

test(
  "quick swipes on the hosted app all queue, a stuck form resumes, and nothing is sent twice",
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
    for (const job of jobs)
      user = await call("applications", {
        job,
        version: user.version,
        mode: "submit",
        document: "",
        confirm: true,
      });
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
