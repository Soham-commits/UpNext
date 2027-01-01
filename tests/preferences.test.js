import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openStore } from "../server/store.js";
import { asJob, collectJobs, details, findJobs, parseListing } from "../server/sources.js";
import { portalTarget } from "../src/app/portal.js";
import {
  blank,
  boardFromInput,
  filterJob,
  initialPrefs,
  makeTrack,
  matchingRole,
} from "../src/app/domain.js";
import { listingReference } from "../src/app/browse.js";

const jobs = [
  ["Software Engineering Intern", "Pune, India", "Remote"],
  ["Finance Intern", "Pune, India", "Remote"],
  ["Software Engineer", "Mumbai, India", "Hybrid"],
  ["Software Developer Intern", "Paris, France", "Remote"],
  ["Marketing Intern", "Pune, India", "Remote"],
  ["Business Development Intern", "Bengaluru, India", "Hybrid"],
  ["SDE Intern", "Bengaluru, India", "Hybrid"],
].map(([title, location, mode], i) => ({
  title,
  location: { name: location },
  id: 120 + i,
  absolute_url: "https://job-boards.greenhouse.io/rubrik/jobs/" + (120 + i),
  content: "Build software and marketing campaigns. " + (i === 0 ? "Start date January 2027" : ""),
  workplaceType: mode,
}));

test("explicit workplace details are recognized without treating a remote interview as a remote job", async () => {
  const item = { ...jobs[0], workplaceType: undefined };
  const infer = (content) => asJob({ ...item, content }, "rubrik").mode;
  assert.equal(
    infer("Available from January 2027 for the onsite internship (No remote options)"),
    "On-site",
  );
  assert.equal(infer("Work arrangement: Hybrid"), "Hybrid");
  assert.equal(infer("This position is fully remote."), "Remote");
  assert.equal(infer("A remote interview with the remote team is required."), "");
  assert.equal(infer("This is not a remote position."), "");
  assert.equal(infer("A hybrid position or a remote role."), "");
  const result = await findJobs({ sources: ["rubrik"], mode: "On-site" }, async (url) => {
    assert.equal(new URL(url).searchParams.get("content"), "true");
    return { jobs: [{ ...item, content: "An on-site internship." }] };
  });
  assert.equal(result.total, 1);
});
test("profile titles are alternatives, never a skill, company match or substring", () => {
  for (const [title, role] of [
    ["Software Development Engineer Intern", "software engineer"],
    ["SDE II", "Software engineer"],
    ["Financial Analyst", "finance"],
    ["AI Engineer", "artificial intelligence"],
    ["ML Intern", "machine learning"],
    ["Registered Nurse", "nursing"],
    ["Recruitment Associate", "Recruiter"],
    ["Teacher", "Teacher, Account Manager"],
    ["Frontend Engineer", "front end"],
    ["UI Designer", "design"],
  ])
    assert.ok(matchingRole({ title }, role), title);
  for (const [title, role] of [
    ["Overpaid sales", "ai"],
    ["International", "intern"],
    ["Marketing", "Software engineer"],
    ["C++ Developer", "C"],
    ["React Native", "java"],
    ["Designer", "design engineer"],
  ])
    assert.equal(matchingRole({ title, skills: role, company: role, description: role }, role), false);
});

test("filters and saved searches intersect the original role, mode, country, job type, source and confirmed start", async () => {
  const prefs = {
    role: "Software engineer, Finance",
    location: "India",
    type: "Internship",
    sources: ["rubrik"],
  };
  const read = async (url) => {
    assert.match(url, /boards\/rubrik\//);
    return { jobs };
  };
  const find = async (query) => (await findJobs(query, read, { prefs })).jobs.map((j) => j.title).sort();
  assert.deepEqual(await find({}), ["Finance Intern", "SDE Intern", "Software Engineering Intern"]);
  assert.deepEqual(
    await find({ role: "", location: "", type: "", sources: ["rubrik", "airbnb"] }),
    await find({}),
  );
  assert.deepEqual(await find({ role: "Marketing" }), []);
  assert.deepEqual(await find({ role: "Finance", mode: "Remote" }), ["Finance Intern"]);
  assert.deepEqual(await find({ role: "Software Engineer", mode: "Hybrid" }), ["SDE Intern"]);
  assert.deepEqual(await find({ location: "Paris" }), []);
  assert.deepEqual(await find({ type: "Full-time" }), []);
  assert.deepEqual(await find({ start: "2027-01", confirmedStart: true }), ["Software Engineering Intern"]);
  assert.deepEqual(await find({ start: "2027-02", confirmedStart: true }), []);
  await assert.rejects(() => find({ sources: ["airbnb"] }), /profile preferences/);
  assert.equal(filterJob({ requiredYear: "2027" }, { graduation: "2029" }), false);
});

test("the on-disk catalogue survives restarts without reusing another profile’s search or serving stale jobs", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "upnext-catalog-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let store = openStore(dir);
  const seq = [];
  const read = async (url) => {
    seq.push(url);
    return { jobs };
  };
  const query = { sources: ["rubrik"] };
  const first = await findJobs(query, read, {
    catalog: store.catalog,
    prefs: { ...query, role: "Finance" },
  });
  assert.equal(first.total, 1);
  const original = store.catalog.seal(first.jobs[0]);
  const id = store.start(blank({ name: "Owner" }, { ...query, role: "Finance" })).user.id;
  store.close();
  store = openStore(dir);
  t.after(store.close);
  const second = await findJobs(query, read, {
    catalog: store.catalog,
    prefs: { ...query, role: "Marketing" },
  });
  assert.equal(seq.length, 1);
  assert.equal(second.total, 1);
  assert.equal(second.jobs[0].title, "Marketing Intern");
  const prior = store.get(id);
  assert.throws(
    () =>
      store.save(id, { ...prior.data, tracks: [makeTrack({ ...original, title: "Invented role" })] }, 1, {
        fromClient: true,
      }),
    /employer listing/,
  );
  assert.throws(
    () =>
      store.save(id, { ...prior.data, tracks: [makeTrack({ ...original, url: "https://bad.test/" })] }, 1, {
        fromClient: true,
      }),
    /employer listing/,
  );
  const saved = store.save(id, { ...prior.data, tracks: [makeTrack(original)] }, 1, { fromClient: true });
  assert.equal(saved.data.tracks[0].job.title, "Finance Intern");
  store.catalog.write("airbnb", first.jobs, Date.now() - 20 * 60_000);
  await assert.rejects(
    () =>
      findJobs(
        { sources: ["airbnb"] },
        async () => {
          throw Error("offline");
        },
        { catalog: store.catalog },
      ),
    /No selected board/,
  );
  assert.equal(store.catalog.read("airbnb", 0, Date.now()), undefined);
  store.catalog.write("lever:custom", first.jobs, Date.now());
  assert.equal(store.catalog.read("lever:custom", 0, Date.now()), undefined);
});

test("published Workable postings use the account link and the employer’s locations, excluding withdrawal and reposts", async () => {
  const posting = {
    shortcode: "77DD1DA01E",
    title: "AI Intern",
    url: "https://apply.workable.com/j/77DD1DA01E",
    application_url: "https://apply.workable.com/j/77DD1DA01E/apply",
    published_on: "2026-11-17",
    telecommuting: true,
    description: "<p>Engineering role. </p>".repeat(40),
    locations: [
      { city: "Pune", country: "India" },
      { city: "Hidden", country: "India", hidden: true },
    ],
  };
  const repost = {
    ...posting,
    published_on: "2026-12-15",
    shortcode: "776D5DA01E",
    url: "https://apply.workable.com/j/776D5DA01E",
  };
  const read = async (url) => {
    assert.equal(url, "https://apply.workable.com/api/v1/widget/accounts/seekho?details=true");
    return {
      name: "Seekho",
      jobs: [posting, repost, { ...posting, archived: true }, { ...posting, url: "https://fake.test/" }],
    };
  };
  const result = await collectJobs(
    { sources: ["workable:seekho"], type: "Internship", mode: "Remote" },
    read,
  );
  assert.equal(result.total, 1);
  assert.equal(result.jobs[0].listingId, repost.shortcode);
  assert.equal(result.jobs[0].location, "Pune, India");
  const reference = { board: "workable:seekho", id: repost.shortcode };
  assert.deepEqual(listingReference(result.jobs[0].id), reference);
  assert.deepEqual(parseListing(result.jobs[0].applyUrl), reference);
  assert.equal(parseListing("https://apply.workable.com.test/seekho/j/776D5DA01E"), null);
  await assert.rejects(
    () => details(reference.board, reference.id, async () => ({ jobs: [] })),
    (e) => e.status === 404,
  );
});

test("SmartRecruiters follows offsets, uses active public postings, and excludes a mislabeled manager from internships", async () => {
  const entry = {
    name: "Engineering Intern",
    id: "7012",
    company: { identifier: "QADInc", name: "QAD, Inc." },
    location: { fullLocation: "Pune, , India", hybrid: true },
    visibility: "PUBLIC",
    releasedDate: "2026-12-15",
    typeOfEmployment: { label: "Intern" },
  };
  const board = "smartrecruiters:qadinc";
  const urls = [];
  const read = async (url) => {
    urls.push(url);
    if (url.endsWith("/7012"))
      return {
        ...entry,
        active: true,
        jobAd: { sections: { jobDescription: { text: "<p>Start date January 2027</p>" } } },
      };
    if (url.endsWith("offset=0"))
      return { totalFound: 3, content: [{ ...entry, id: "7011", name: "Sr. Product Manager" }] };
    return { totalFound: 3, content: [entry, { ...entry, id: "7013", visibility: "INTERNAL" }] };
  };
  const result = await findJobs(
    { sources: [board], type: "Internship", start: "2027-01", confirmedStart: true },
    read,
  );
  assert.equal(result.total, 1);
  assert.equal(urls.length, 3);
  assert.match(urls[1], /offset=1$/);
  const [job] = result.jobs;
  assert.equal(job.mode, "Hybrid");
  assert.equal(job.location, "Pune, India");
  assert.deepEqual(listingReference(job.id), { board, id: entry.id });
  assert.deepEqual(parseListing(job.url + "-engineering-intern"), { board, id: entry.id });
  assert.equal(asJob({ ...entry, active: false }, board), null);
  assert.equal(asJob({ ...entry, company: { identifier: "other" } }, board), null);
  await assert.rejects(
    () => details(board, "7012", async () => ({ ...entry, active: false })),
    (e) => e.status === 404,
  );
});

test("upgrading the original board list leaves custom selections and deliberately limited new profiles alone", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "upnext-board-upgrade-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const database = openStore(dir);
  const old = blank({}, { sources: initialPrefs.sources.slice(0, 30) });
  delete old.prefs.boardVersion;
  const previous = database.start(old).user;
  const secondEdition = database.start(
    blank({}, { sources: initialPrefs.sources.slice(0, 60), boardVersion: 2 }),
  ).user;
  const fifthEdition = database.start(
    blank({}, { sources: initialPrefs.sources.slice(0, 161), boardVersion: 5 }),
  ).user;
  const sixth = [558, 588].map(
    (n) => database.start(blank({}, { sources: initialPrefs.sources.slice(0, n), boardVersion: 6 })).user,
  );
  const own = database.start(blank({}, { sources: ["rubrik"] })).user;
  const current = database.start(blank({}, { sources: initialPrefs.sources.slice(0, 30) })).user;
  database.close();
  const store = openStore(dir);
  t.after(store.close);
  assert.deepEqual(store.get(previous.id).data.prefs.sources, initialPrefs.sources);
  assert.deepEqual(store.get(own.id).data.prefs.sources, ["rubrik"]);
  assert.deepEqual(store.get(secondEdition.id).data.prefs.sources, initialPrefs.sources);
  assert.deepEqual(store.get(fifthEdition.id).data.prefs.sources, initialPrefs.sources);
  for (const { id } of sixth) assert.deepEqual(store.get(id).data.prefs.sources, initialPrefs.sources);
  assert.equal(store.get(current.id).data.prefs.sources.length, 30);
});

test("a withdrawn posting is hidden even before its public index updates, including after a restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "upnext-withdraw-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const query = { sources: ["rubrik"], role: "Finance" };
  let store = openStore(dir);
  const read = async (url) => (url.includes("/jobs/121") ? { ...jobs[1], active: false } : { jobs });
  const before = await findJobs(query, read, { catalog: store.catalog });
  assert.equal(before.total, 1);
  await assert.rejects(
    () => details("rubrik", "121", read, { catalog: store.catalog }),
    (e) => e.status === 404,
  );
  assert.equal((await findJobs(query, read, { catalog: store.catalog })).total, 0);
  store.close();
  store = openStore(dir);
  t.after(store.close);
  const result = await findJobs(query, async () => assert.fail("Should still have the public index"), {
    catalog: store.catalog,
  });
  assert.equal(result.total, 0);
});

test("a withdrawn SmartRecruiters detail is never restored by falling back to the stale summary", async () => {
  const posting = {
    name: "Engineering Intern",
    id: "7012",
    company: { identifier: "QADInc", name: "QAD, Inc." },
    visibility: "PUBLIC",
  };
  const read = async (url) =>
    url.endsWith("7012") ? { ...posting, active: false } : { totalFound: 1, content: [posting] };
  const result = await findJobs({ sources: ["smartrecruiters:qadinc"], start: "2027-01" }, read);
  assert.deepEqual(result.jobs, []);
});

test("Greenhouse full details can serve the short index without a second download", async (t) => {
  const store = openStore(":memory:");
  t.after(store.close);
  let count = 0;
  const read = async () => {
    count++;
    return { jobs };
  };
  const query = { sources: ["rubrik"] };
  const detailed = await findJobs({ ...query, start: "2027-01" }, read, { catalog: store.catalog });
  const simple = await findJobs(query, read, { catalog: store.catalog });
  assert.equal(count, 1);
  assert.equal(simple.total, detailed.total);
});

test("pasted careers links become source keys without forwarding tracking strings", () => {
  for (const [text, key] of [
    ["https://jobs.lever.co/Wayground/abc?tracking=123", "lever:wayground"],
    ["https://job-boards.greenhouse.io/stripe/jobs/123", "stripe"],
    ["https://boards.greenhouse.io/other/", "greenhouse:other"],
    ["https://jobs.ashbyhq.com/COMPANY/name", "ashby:company"],
    ["https://careers.smartrecruiters.com/Intuitive/", "smartrecruiters:intuitive"],
    ["https://apply.workable.com/seekho/j/777AA1", "workable:seekho"],
    ["https://futureworks.recruitee.com/o/123", "recruitee:futureworks"],
    ["lever:paytm", "lever:paytm"],
    ["greenhouse:stripe", "stripe"],
  ])
    assert.equal(boardFromInput(text), key, text);
  for (const invalid of [
    "http://jobs.lever.co/company",
    "https://localhost/",
    "https://login@jobs.lever.co/company",
    "https://jobs.lever.co.bad.test/company",
    "https://foo.bar.recruitee.com/o/123",
    "https://apply.workable.com/j/CODE",
    "https://jobs.ashbyhq.com/",
    "https://jobs.lever.co:4431/fake",
    "workable:bad/path",
  ])
    assert.equal(boardFromInput(invalid), "");
});

test("public Recruitee records use permanent IDs, canonical application paths, and explicit close times", async () => {
  const board = "recruitee:futureworks";
  const url = "https://futureworks.recruitee.com/o/software-engineer";
  const posting = {
    id: 1456,
    status: "published",
    title: "Software Engineer",
    slug: "software-engineer",
    description: "<p>Test details.</p>",
    careers_url: url,
    careers_apply_url: url + "/c/new",
    locations: [{ city: "Pune", country: "India" }],
    employment_type_code: "fulltime_permanent",
    published_at: "2026-12-14 13:17:23 UTC",
    hybrid: true,
  };
  const read = async (endpoint) => {
    assert.equal(endpoint, "https://futureworks.recruitee.com/api/offers/");
    return {
      offers: [
        posting,
        { ...posting, id: 1457, status: "draft" },
        { ...posting, id: 1458, close_at: "2019-10-10 01:02:03 UTC" },
        { ...posting, id: 1459, careers_url: "https://bad.test/o/software-engineer" },
      ],
    };
  };
  const result = await findJobs(
    { sources: [board], type: "Full-time", location: "India", mode: "Hybrid" },
    read,
  );
  assert.equal(result.total, 1);
  const [job] = result.jobs;
  assert.equal(job.posted, "2026-12-14T13:17:23.000Z");
  assert.equal(job.description, "Test details.");
  assert.deepEqual(listingReference(job.id), { board, id: "1456" });
  const pasted = parseListing(job.applyUrl + "?ref=1");
  assert.deepEqual(pasted, { board, slug: posting.slug });
  assert.equal((await details(board, pasted.id, read, { slug: pasted.slug })).listingId, "1456");
  assert.equal((await details(board, "1456", read)).url, url);
  assert.equal(portalTarget(job), url + "/c/new");
  assert.equal(portalTarget({ ...job, applyUrl: "https://bad.test/o/software-engineer/c/new" }), "");
  assert.equal(parseListing("https://futureworks.recruitee.com.test/o/software-engineer"), null);
});
