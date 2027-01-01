import test from "node:test";
import assert from "node:assert/strict";
import { matchingRole, nearMatch, taskNotice, widerSearches } from "../src/app/domain.js";
import { asFeed } from "../src/app/browse.js";
import { collectJobs, findJobs } from "../server/sources.js";
import { api } from "../src/app/client.js";

const board = (rows) => async () => ({
  jobs: rows.map(([title, location, workplaceType, extra], i) => ({
    id: 500 + i,
    title,
    location: { name: location },
    workplaceType,
    content: "Work with the team.",
    absolute_url: "https://job-boards.greenhouse.io/rubrik/jobs/" + (500 + i),
    ...extra,
  })),
});
const sources = ["rubrik"];

test("everyday names for the same job match in a title", () => {
  for (const [title, role] of [
    ["Web Development Internship", "Web developer"],
    ["Frontend Engineer", "Frontend developer"],
    ["Front End Developer", "frontend engineer"],
    ["Full Stack Development Intern", "Full stack developer"],
    ["Data Analytics Internship", "Data analyst"],
    ["Data Science Intern", "Data scientist"],
    ["Product Management Intern", "Product manager"],
  ])
    assert.ok(matchingRole({ title }, role), title);
  for (const [title, role] of [
    ["Business Development Internship", "Web developer"],
    ["Business Development Intern", "Business engineer"],
    ["Civil Engineer", "Developer"],
    ["Mechanical Engineer", "Software developer"],
    ["Data Entry Operator", "Data analyst"],
  ])
    assert.equal(matchingRole({ title }, role), false, title);
});

test("a narrow search adds related roles without crossing stated limits", async () => {
  const read = board([
    ["Web Developer Intern", "Pune, India", "On-site"],
    ["React Intern", "Bengaluru, India", "On-site"],
    ["Software Engineer Intern", "Mumbai, India", ""],
    ["Software Engineer Intern", "London", "On-site"],
    ["Software Engineer Intern", "Chennai, India", "Remote"],
    ["Senior Software Engineer", "Pune, India", "On-site"],
    ["Marketing Intern", "Pune, India", "On-site"],
  ]);
  const query = { sources, role: "Web developer", location: "India", type: "Internship", mode: "On-site" };
  const result = await findJobs(query, read);
  assert.deepEqual(
    result.jobs.map((j) => j.title),
    ["Web Developer Intern"],
  );
  assert.equal(result.total, 1);
  assert.deepEqual(result.nearby.map((n) => n.job.location).sort(), ["Bengaluru, India", "Mumbai, India"]);
  assert.ok(result.nearby.every((n) => n.why.length));
  assert.ok(result.nearby.find((n) => n.job.location.startsWith("Mumbai")).why.includes("Workplace not listed"));
  // Routines only ever see exact matches.
  assert.equal((await collectJobs(query, read)).nearby, undefined);
});

test("a role typed now is offered even when the profile names another one", async () => {
  const read = board([
    ["Marketing Intern", "Pune, India"],
    ["Marketing Intern", "Paris"],
    ["Software Engineer Intern", "Pune, India"],
  ]);
  const prefs = { sources, role: "Software engineer", location: "India" };
  const result = await findJobs({ role: "Marketing" }, read, { prefs });
  assert.equal(result.total, 0);
  assert.deepEqual(
    result.nearby.map((n) => [n.job.title, n.job.location, n.why]),
    [["Marketing Intern", "Pune, India", ["Outside your profile preferences"]]],
  );
});

test("a search that runs out goes wider in steps, closest work first, and only when asked", async () => {
  const prefs = { sources, role: "AI Intern", type: "Internship", location: "Pune", mode: "Remote", start: "2027-01" };
  const [country, any, ...rest] = widerSearches(prefs);
  assert.deepEqual([country.role, country.location, country.mode, country.start], ["AI Intern", "India", "", ""]);
  assert.deepEqual([any.role, any.type, any.location], ["", "Internship", "India"]);
  assert.equal(rest.length, 0);
  assert.deepEqual(widerSearches({ role: "", type: "Internship", location: "India", mode: "", start: "", confirmedStart: false }), []);
  // Somebody looking for a job is never shown a different profession.
  assert.deepEqual(
    widerSearches({ role: "Accountant", type: "", location: "Pune", mode: "" }).map((q) => [q.role, q.location]),
    [["Accountant", "India"]],
  );
  const read = board([
    ["HR Intern", "Mumbai, India"],
    ["Machine Learning Intern", "Bengaluru, India"],
    ["Machine Learning Intern", "London"],
    ["Data Engineer", "Mumbai, India"],
  ]);
  const found = await findJobs({ ...any, beyond: true, sources }, read, { prefs });
  assert.deepEqual(
    found.jobs.map((j) => j.title),
    ["Machine Learning Intern", "HR Intern"],
  );
  assert.equal((await findJobs({ ...any, sources }, read, { prefs })).total, 0);
  await assert.rejects(() => findJobs({ ...any, beyond: true, sources: ["stripe"] }, read, { prefs }));
});

test("keywords, companies, confirmed starts and stated pay are never relaxed", () => {
  const job = { title: "Web Developer", location: "Pune", pay: [{ currency: "INR", max: 100, period: "year" }] };
  assert.equal(nearMatch(job, { role: "Web developer", minPay: "500", currency: "INR" }), null);
  assert.deepEqual(nearMatch({ ...job, pay: [] }, { role: "Web developer", minPay: "500", currency: "INR" }).why, [
    "Pay not listed",
  ]);
  assert.equal(nearMatch(job, { role: "Web developer", terms: "Rust" }), null);
  assert.equal(nearMatch(job, { role: "Web developer", company: "Acme" }), null);
  assert.equal(nearMatch(job, { start: "2027-01", confirmedStart: true }), null);
  assert.equal(nearMatch({ title: "Highway Design Manager" }, { role: "Graphic designer" }), null);
  assert.equal(nearMatch({ title: "Cloud Sales Executive" }, { role: "Cloud engineer" }), null);
});

test("a city search offers remote roles open to India, never remote roles elsewhere", () => {
  const q = { role: "Web developer", location: "Pune" };
  const job = { title: "Web Developer", location: "India", mode: "Remote" };
  assert.deepEqual(nearMatch(job, q).why, ["Remote in India"]);
  assert.equal(nearMatch({ ...job, mode: "On-site", location: "Delhi, India" }, q), null);
  assert.equal(nearMatch({ ...job, mode: "" }, q), null);
  assert.equal(nearMatch({ ...job, location: "United States" }, q), null);
  assert.equal(nearMatch(job, { ...q, location: "London" }), null);
  assert.equal(nearMatch(job, { ...q, mode: "On-site" }), null);
});
test("leadership titles match however an employer writes them", () => {
  for (const [title, role] of [
    ["VP Finance", "Vice president"],
    ["Vice President, Sales", "VP Sales"],
    ["Chief Financial Officer", "CFO"],
    ["CFO", "Chief financial officer"],
    ["GM - Legal Contracts", "General manager"],
    ["Operations Director", "Director of operations"],
    ["Head - Offline Sales", "Head of sales"],
    ["Business Development Manager", "BDM"],
    ["Tele Sales Executive", "Telecaller"],
    ["Administrative Assistant", "Admin assistant"],
  ])
    assert.ok(matchingRole({ title }, role), title);
  for (const [title, role] of [
    ["Executive Assistant to the CEO", "CEO"],
    ["Executive Assistant - CTO", "CTO"],
    ["Founder’s Office Internship", "Founder"],
    ["Secretary to Group President", "President"],
  ])
    assert.equal(matchingRole({ title }, role), false, title);
  assert.ok(matchingRole({ title: "Founder’s Office Associate" }, "Founder's office"));
});

test("managers and directors are offered roles near their level", () => {
  const near = (title, role, q) => nearMatch({ title }, { role, ...q });
  for (const [title, role] of [
    ["Head of Sales, India", "Sales director"],
    ["VP Finance", "Finance director"],
    ["HR Head", "HR director"],
    ["Head of Engineering", "CTO"],
    ["Senior Director, Operations", "COO"],
  ])
    assert.deepEqual(near(title, role)?.why, ["Related role"], title);
  for (const role of ["Managing director", "Country head", "CEO", "Board member"])
    assert.deepEqual(near("Business Head", role)?.why, ["Similar level"], role);
  assert.ok(near("Head of Sales", "Sales director").score > near("Area Sales Manager", "Sales director").score);
  assert.ok(near("Regional Sales Lead", "Sales manager").score > near("Sales Associate", "Sales manager").score);
  for (const [title, role] of [
    ["Sales Intern", "Sales manager"],
    ["Sales Associate", "Sales director"],
    ["Software Engineer", "Managing director"],
    ["Executive Assistant to the CEO", "CEO"],
    ["Head Chef", "Managing director"],
    ["Marketing Director", "Finance director"],
  ])
    assert.equal(near(title, role), null, title);
  assert.ok(nearMatch({ title: "Sales Intern", type: "Internship" }, { role: "Sales manager", type: "Internship" }));
});

test("everyday professions find their neighbours and not software roles", () => {
  for (const [role, title] of [
    ["Store manager", "Retail Supervisor"],
    ["Cook", "Sous Chef"],
    ["Waiter", "GSA - F&B Service"],
    ["Receptionist", "GSA Front Office"],
    ["Office administrator", "Back Office Executive"],
    ["Data entry", "Administrative Assistant"],
    ["Banker", "Branch Sales Executive"],
    ["Insurance agent", "Insurance Service Executive"],
    ["Electrician", "General Maintenance Technician"],
    ["Warehouse", "Inventory Executive"],
    ["Security guard", "Facility Executive"],
    ["Travel agent", "Tour Coordinator"],
    ["Teacher", "School Counsellor"],
    ["Lab technician", "Laboratory Assistant"],
    ["Call center", "Customer Support Associate"],
    ["Site engineer", "Civil Engineer"],
    ["Photographer", "Video Editor"],
    ["Social worker", "NGO Coordinator"],
  ])
    assert.ok(nearMatch({ title }, { role }), role);
  const front = { role: "Receptionist" };
  assert.ok(nearMatch({ title: "Front Office Executive" }, front).score > nearMatch({ title: "Butler" }, front).score);
  for (const [role, title] of [
    ["Nurse", "Spa Therapist"],
    ["Driver", "Software Engineer - Kernel/Driver"],
    ["Store manager", "App Store Engineer"],
    ["Office administrator", "Lead Database Administrator"],
    ["Security guard", "Information Security Engineer"],
    ["Interior designer", "UX Designer"],
  ])
    assert.equal(nearMatch({ title }, { role }), null, role);
});

test("a full page of exact results needs no close matches and paging still works", async () => {
  const rows = Array.from({ length: 61 }, (_, i) => ["Web Developer", "City " + i]);
  const result = await findJobs({ sources, role: "Web developer" }, board([...rows, ["React Developer", "Pune"]]));
  assert.equal(result.total, 61);
  assert.deepEqual(result.nearby, []);
  const feed = asFeed({ total: 1, jobs: [{ id: "a" }], nearby: [{ job: { id: "b" }, why: ["Related role"] }] }, {});
  assert.deepEqual([feed.total, feed.offset, feed.jobs.length, feed.near.b[0]], [2, 2, 2, "Related role"]);
});

const json = (data) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
test("dropped reads retry, writes never repeat, and private links explain themselves", async (t) => {
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let calls = 0;
  const failing = (times) => {
    calls = 0;
    globalThis.fetch = async () => {
      if (++calls <= times) throw new TypeError("Failed to fetch");
      return json({ ok: true });
    };
  };
  failing(2);
  assert.deepEqual(await api("jobs", {}), { ok: true });
  assert.equal(calls, 3);
  failing(9);
  await assert.rejects(() => api("session"), /reach UpNext/);
  assert.equal(calls, 3);
  failing(1);
  await assert.rejects(() => api("applications", {}), /reach UpNext/);
  assert.equal(calls, 1);
  globalThis.fetch = async () => ({ type: "opaqueredirect", headers: new Headers() });
  await assert.rejects(() => api("session"), /private/);
});

test("an interrupted board check runs once more", async (t) => {
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let calls = 0;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ progress: { completed: 0, total: 1 } }) +
        "\n" +
        (++calls === 1 ? "" : JSON.stringify({ result: { total: 4 } })),
      { headers: { "content-type": "application/x-ndjson" } },
    );
  assert.equal((await api("jobs", {}, { onProgress() {} })).total, 4);
  assert.equal(calls, 2);
});

test("automatic applying puts forms it can send alone first and is honest about the rest", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const read = async (url) =>
    url.includes("lever")
      ? [
          {
            id,
            text: "Designer",
            categories: { location: "Pune, India" },
            hostedUrl: "https://jobs.lever.co/paytm/" + id,
            descriptionPlain: "Work.",
            createdAt: Date.now(),
          },
        ]
      : board([["Writer", "Pune, India", "", { first_published: "2026-01-01T00:00:00Z" }]])();
  const order = async (inApp) =>
    (await collectJobs({ sources: ["lever:paytm", "rubrik"], inApp }, read)).jobs.map((j) => j.title);
  assert.deepEqual(await order(false), ["Designer", "Writer"]);
  assert.deepEqual(await order(true), ["Writer", "Designer"]);
  const job = { id: "himalayas-india-1", title: "Intern", company: "Acme", url: "https://himalayas.app/x" };
  const row = taskNotice(
    { tracks: [{ job, stage: "Preparing" }] },
    { job: job.id, task: "t", status: "needs", message: "m", updated: 1 },
  );
  assert.equal(row.title, "Not applied at Acme");
});
