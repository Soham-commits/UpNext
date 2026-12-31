import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { openCatalog } from "../server/catalog.js";
import {
  filterJob,
  matchingRole,
  matchesLocation,
  searchFromUrl,
  initialPrefs,
  fit,
  boards,
} from "../src/app/domain.js";
import { asJob, details, findJobs, parseListing, queryOf, timing } from "../server/sources.js";
import { listingReference } from "../src/app/browse.js";
import { targetKey } from "../form-helper/fields.js";

test("an internship preference stays optional and location matching respects country boundaries", () => {
  for (const city of [
    "Gurgaon",
    "Bangalore, Onsite",
    "Remote - India",
    "Pune",
    "Chennai",
    "Maharashtra",
    "Hyderabad",
  ]) {
    assert.equal(matchesLocation(city, "India"), true, city);
  }
  for (const location of [
    "IndiaNapOLIS, IN",
    "Indiana",
    "Hyderabad, Pakistan",
    "Remote",
    "Worldwide",
    "",
  ]) {
    assert.equal(matchesLocation(location, "India"), false, location);
  }
  assert.ok(matchesLocation("Bengaluru, Karnataka", "Bangalore"));
  assert.ok(matchesLocation("Gurugram", "Gurgaon"));
  assert.equal(matchingRole({ title: "International payroll lead" }, "intern"), false);
  assert.equal(matchingRole({ title: "Maintainability Engineer" }, "AI"), false);
  assert.equal(matchingRole({ title: "Sales Intern", company: "Weekday AI" }, "AI"), false);
  assert.equal(filterJob({ title: "Paid internship" }, { terms: "AI" }), false);
  assert.ok(filterJob({ title: "Paid internship", description: "Build AI models." }, { terms: "AI" }));
  assert.ok(filterJob({ title: "Sales Intern", company: "Weekday AI" }, { company: "Weekday AI" }));
  assert.equal(searchFromUrl(initialPrefs, "?graduation=2029").graduation, "2029");
  assert.equal(matchingRole({ title: "AI Engineering Internship" }, "AI intern"), true);
  const mine = searchFromUrl(initialPrefs, "?type=Internship&location=India&start=2027-01&mode=Remote");
  assert.equal(mine.type, "Internship");
  assert.equal(mine.start, "2027-01");
  assert.equal(mine.mode, "Remote");
  assert.equal(initialPrefs.start, "");
  assert.equal(initialPrefs.type, "");
  assert.equal(searchFromUrl(initialPrefs, "?type=invalid&start=2027-13").start, "");
  assert.equal(queryOf({}).sources.length, Object.keys(boards).length);
});

test("Ashby includes only public jobs and resolves canonical detail and application links", async () => {
  const id = "71720e35-bcc2-4a03-9d01-718b83dd6dec";
  const url = "https://jobs.ashbyhq.com/Team/" + id;
  const entry = {
    id,
    jobUrl: url,
    applyUrl: url + "/application",
    isListed: true,
    location: "Pune",
    secondaryLocations: [{ location: "Bengaluru" }],
    title: "Engineering",
    employmentType: "Intern",
    workplaceType: "Remote",
    descriptionPlain: "Target start: January 2027",
    publishedAt: "2026-12-01",
  };
  const read = async (url) => {
    assert.equal(url, "https://api.ashbyhq.com/posting-api/job-board/team?includeCompensation=true");
    return { jobs: [entry, { ...entry, id: "hidden", jobUrl: entry.jobUrl + "-hidden", isListed: false }] };
  };
  const { jobs, total } = await findJobs({ type: "Internship", sources: ["ashby:team"] }, read);
  assert.equal(total, 1);
  const [job] = jobs;
  assert.equal(job.source, "Ashby");
  assert.equal(job.mode, "Remote");
  assert.equal(job.applyUrl, entry.applyUrl);
  assert.equal(job.startMonth, "2027-01");
  assert.equal(filterJob(job, { location: "Bangalore" }), true);
  assert.deepEqual(listingReference(job.id), { board: "ashby:team", id });
  assert.deepEqual(parseListing(url + "/application"), { board: "ashby:team", id });
  assert.equal((await details("ashby:team", id, read)).id, job.id);
  await assert.rejects(
    () => details("ashby:team", "hidden", read),
    (e) => e.status === 404,
  );
  assert.equal(parseListing("https://jobs.ashbyhq.com.example.org/company/" + id), null);
  assert.equal(asJob({ ...entry, applyUrl: "https://other.test" }, "ashby:team").applyUrl, undefined);
  assert.equal(targetKey(url), targetKey(entry.applyUrl));
  assert.ok(targetKey(url));
  assert.equal(targetKey("https://jobs.ashbyhq.com.example.org/company/" + id), "");
});

test("timing only comes from employer start language, with restrictions visible", async () => {
  const report = timing(
    "2027 graduates of Circuital branches only\nAvailable from January 2027 to May 2027 in Bangalore.",
  );
  assert.equal(report.requiredYear, "2027");
  assert.equal(report.startMonth, "2027-01");
  for (const text of [
    "Apply by January 2027",
    "Graduating January 2027",
    "Posted 1 January 2027",
    "Class of January 2027",
    "January 2027",
    "Start in January",
  ])
    assert.equal(timing(text).startMonth, undefined);
  assert.equal(timing("Expected start date: 10 Jan 2027").startMonth, "2027-01");
  assert.equal(timing("Immediate joiners only").immediate, true);
  assert.equal(timing("2027 and 2028 graduates only").requiredYear, undefined);
  const q = { type: "Internship", sources: ["rubrik"], start: "2027-01" };
  const read = async () => ({
    jobs: [
      "Application deadline: January 2027",
      "Start: January 2027\n2027 graduates only",
      "Start date April 2027",
      "Immediate joiners only",
    ].map((content, i) => ({
      id: i + 1,
      title: "Engineering Intern",
      content,
      absolute_url: "https://job-boards.greenhouse.io/rubrik/jobs/" + (i + 1),
    })),
  });
  const result = await findJobs(q, read);
  assert.equal(result.total, 4);
  assert.equal(result.matchingStarts, 1);
  assert.equal(result.jobs[0].listingId, "2");
  assert.equal(result.jobs[1].listingId, "1");
  const different = await findJobs({ ...q, graduation: "2028" }, read);
  assert.equal(different.total, 3);
  assert.ok(different.jobs.every((job) => job.listingId !== "2"));
  assert.match(fit(result.jobs[0], {}, { ...q, graduation: "2028" }).check.join(" "), /2028.*2027/);
});

test("offline, empty and partially available feeds never silently manufacture listings", async () => {
  const none = await findJobs({ sources: ["rubrik"] }, async () => ({ jobs: [] }));
  assert.deepEqual(none.jobs, []);
  assert.equal(none.total, 0);
  await assert.rejects(
    () =>
      findJobs({ sources: ["ashby:g2"] }, async () => {
        throw Error("offline");
      }),
    (e) => e.status === 502,
  );
  const partial = await findJobs({ sources: ["rubrik", "lever:paytm"] }, async (url) => {
    if (url.includes("greenhouse")) throw Error("offline");
    return [
      {
        id: "one",
        hostedUrl: "https://jobs.lever.co/paytm/one",
        text: "Software Intern",
        categories: { location: "Bangalore" },
      },
    ];
  });
  assert.equal(partial.total, 1);
  assert.deepEqual(partial.failed, ["rubrik"]);
  assert.equal(partial.jobs[0].company, "Paytm");
});

test("only a transient board read retries, once, without duplicating jobs", async () => {
  const sources = ["lever:paytm", "lever:drivetrain", "lever:meesho", "lever:hevodata"];
  const calls = {};
  const result = await findJobs({ sources }, async (url, { signal }) => {
    const slug = new URL(url).pathname.split("/").pop();
    calls[slug] = (calls[slug] || 0) + 1;
    assert.ok(!signal.aborted);
    if (slug === "meesho") throw Object.assign(new Error("Rate limited"), { status: 429 });
    if (slug === "hevodata") throw new Error("connection closed", { cause: { code: "ECONNRESET" } });
    if (slug === "drivetrain" && calls[slug] === 1) throw new DOMException("Timed out", "TimeoutError");
    return [{ id: "one", hostedUrl: "https://jobs.lever.co/" + slug + "/one", text: "Intern" }];
  });
  assert.deepEqual(calls, { paytm: 1, drivetrain: 2, meesho: 1, hevodata: 2 });
  assert.deepEqual(result.failed, ["lever:meesho", "lever:hevodata"]);
  assert.equal(result.total, 2);
  assert.equal(new Set(result.jobs.map((j) => j.url)).size, 2);
});

test("date filters use publication time, never a later edit or a missing date", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");
  const q = queryOf({ postedWithin: "7" });
  assert.equal(q.postedWithin, "7");
  assert.equal(filterJob({ posted: "2026-12-08T12:00:00Z" }, q, now), true);
  assert.equal(filterJob({ posted: "2026-10-01", updated: "2026-12-14" }, q, now), false);
  assert.equal(filterJob({ updated: "2026-12-14" }, q, now), false);
  assert.equal(filterJob({ posted: "2026-12-16" }, q, now), false);
  assert.equal(filterJob({ posted: now - 2000 }, q, now), true);
  assert.equal(searchFromUrl(initialPrefs, "?postedWithin=30").postedWithin, "30");
  assert.equal(queryOf({ postedWithin: "bad" }).postedWithin, "");
});

test("Lever reads rich text when the plain field is empty, keeps client attribution and avoids unrelated stipends", () => {
  const item = {
    id: "one",
    text: "Engineering Intern",
    hostedUrl: "https://jobs.lever.co/weekdayworks/one",
    descriptionPlain: "",
    description: "<h3>Role overview</h3><p>Stipend: ₹15,000 per month</p><p>Build apps.</p>",
  };
  const listing = asJob(item, "lever:weekdayworks");
  assert.equal(listing.stipendText, "Stipend: ₹15,000 per month");
  assert.match(listing.description, /Build apps/);
  assert.doesNotMatch(listing.description, /<p>/);
  const client = asJob(
    {
      ...item,
      descriptionPlain:
        "This role is for one of our clients\nCompany Name: Test team\nYearly training stipend: 50,000",
    },
    "lever:weekdayworks",
  );
  assert.equal(client.company, "Test team");
  assert.equal(client.publishedBy, "Weekday AI");
  assert.equal(client.stipendText, undefined);
});

test("pay filters keep monthly stipends separate from annual salaries, unknown intervals and bonuses", async () => {
  const raw = { id: "one", text: "Analytics Intern", hostedUrl: "https://jobs.lever.co/team/one" };
  const salaryRange = { currency: "INR", min: 4000, max: 5000, interval: "per-month-salary" };
  const monthly = asJob({ ...raw, salaryRange }, "lever:team");
  const params = { minPay: "5000", currency: "INR", payPeriod: "month" };
  assert.equal(monthly.salary, "INR 4,000 – 5,000 / month");
  assert.equal(filterJob(monthly, params), true);
  assert.equal(filterJob(monthly, { ...params, payPeriod: "year" }), false);
  assert.equal(filterJob(monthly, { ...params, currency: "USD" }), false);
  assert.equal(filterJob(monthly, { ...params, minPay: "5001" }), false);
  assert.match(fit(monthly, {}, { ...params, minPay: "6000" }).check.join(" "), /6000 per month/);
  const annual = asJob(
    { ...raw, salaryRange: { ...salaryRange, interval: "per-year-salary" } },
    "lever:team",
  );
  assert.match(annual.salary, /year/);
  assert.equal(filterJob(annual, { minPay: "5000", currency: "INR" }), true);
  assert.equal(filterJob(annual, params), false);
  const ashby = {
    id: "two",
    title: "Support",
    isListed: true,
    jobUrl: "https://jobs.ashbyhq.com/team/two",
    shouldDisplayCompensationOnJobPostings: true,
    compensation: {
      summaryComponents: [
        { minValue: 20, maxValue: 20, currencyCode: "USD", interval: "1 HOUR", compensationType: "Salary" },
        {
          minValue: 1000,
          maxValue: 2000,
          currencyCode: "USD",
          interval: "1 MONTH",
          compensationType: "Bonus",
        },
      ],
    },
  };
  assert.equal(asJob(ashby, "ashby:team").salary, "USD 20 / hour");
  assert.equal(
    asJob({ ...ashby, shouldDisplayCompensationOnJobPostings: false }, "ashby:team").salary,
    undefined,
  );
  const result = await findJobs({ ...params, sources: ["lever:team"] }, async () => [
    { ...raw, salaryRange },
  ]);
  assert.equal(result.total, 1);
});

test("a board that stops answering keeps its last results, with the time they were read", async (t) => {
  const directory = new DatabaseSync(":memory:");
  const catalog = openCatalog(directory);
  t.after(() => directory.close());
  const posting = {
    id: "5b7a2f7e-8b2d-4c55-9d53-1d5d3a1f0c11",
    text: "Store manager",
    categories: { location: "Pune, India", commitment: "Full-time" },
    hostedUrl: "https://jobs.lever.co/paytm/5b7a2f7e-8b2d-4c55-9d53-1d5d3a1f0c11",
    descriptionPlain: "Run the store.",
  };
  let up = true;
  const read = async () => {
    if (!up) throw Object.assign(Error("Unavailable"), { status: 502 });
    return [posting];
  };
  const query = { sources: ["lever:paytm"] };
  const first = await findJobs(query, read, { catalog });
  assert.equal(first.total, 1);
  up = false;
  const [a, b] = await Promise.all(
    [1, 2].map(() => findJobs({ ...query, refresh: true }, read, { catalog })),
  );
  for (const later of [a, b]) {
    assert.equal(later.total, 1);
    assert.equal(later.checkedAt, first.checkedAt);
  }
  await assert.rejects(() => findJobs({ sources: ["lever:cred"] }, read, { catalog }));
});

test("a few slow boards don't hold up a search, and finish for the next one", async (t) => {
  const directory = new DatabaseSync(":memory:");
  const catalog = openCatalog(directory);
  t.after(() => directory.close());
  const slugs = [
    "paytm",
    "cred",
    "meesho",
    "zeta",
    "fampay",
    "nium",
    "dozee",
    "tala",
    "reply",
    "gohighlevel",
  ];
  let release;
  const slow = new Promise((resolve) => (release = resolve));
  const read = async (url) => {
    const slug = slugs.find((s) => url.includes(`/${s}?`));
    if (slug === "nium") await slow;
    const id = `5b7a2f7e-8b2d-4c55-9d53-1d5d3a1f0c${10 + slugs.indexOf(slug)}`;
    return [
      {
        id,
        text: "Store manager",
        categories: { location: "Pune, India", commitment: "Full-time" },
        hostedUrl: `https://jobs.lever.co/${slug}/${id}`,
        descriptionPlain: "Run the store.",
      },
    ];
  };
  const waiting = [];
  const steps = [];
  const options = {
    catalog,
    patience: 40,
    background: (work) => waiting.push(work),
    report: (step) => steps.push(step.completed),
  };
  const query = { sources: slugs.map((s) => "lever:" + s) };
  const first = await findJobs(query, read, options);
  assert.deepEqual([first.total, first.late, first.failed], [9, ["lever:nium"], []]);
  const reported = steps.length;
  release();
  await Promise.all(waiting);
  assert.equal(steps.length, reported, "progress stops once the answer is sent");
  const second = await findJobs(query, read, options);
  assert.deepEqual([second.total, second.late], [10, []]);
  assert.equal(waiting.length, 1);
});
