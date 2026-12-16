import { samples } from "./fixtures.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  fit,
  filterJob,
  matchingRole,
  makeTrack,
  moveTrack,
  webLink,
  uniqueJobs,
  applicationText,
  inbox,
  canonical,
  portals,
  reminders,
} from "../src/app/domain.js";
import { extract } from "../src/app/resume.js";
import { profileError, cleanProfile, fillGaps } from "../src/app/client.js";
import { asJob, parseListing, queryOf, textOnly, findJobs, details } from "../server/sources.js";

test("profile data is optional and imported values never replace reviewed answers", () => {
  const draft = extract(
    "Alex Roy\nalex@example.test\n+91 99999 99999\ngithub.com/alex\nSkills\nScheduling, Finance\nExperience\nTeam coordinator\nEducation\nLocal college",
  );
  assert.deepEqual(draft, {
    name: "Alex Roy",
    email: "alex@example.test",
    phone: "+91 99999 99999",
    github: "https://github.com/alex",
    skills: "Scheduling, Finance",
    experience: "Team coordinator",
    education: "Local college",
  });
  const filled = fillGaps({ name: "Alexandra" }, draft);
  assert.equal(filled.name, "Alexandra");
  assert.equal(cleanProfile({ github: "alex" }).github, "https://github.com/alex");
  assert.notEqual(profileError({ linkedin: "https://evil.example/linkedin.com/in/test" }), "");
  assert.equal(profileError({}), "");
  assert.equal(profileError({ linkedin: "www.linkedin.com/in/alex-ashok", github: "example-user" }), "");
  assert.equal(blank().profile.name, "");
});

test("eligibility comparisons explain gaps and do not make up fit scores", () => {
  const profile = { skills: "SQL, React" };
  const fitResult = fit(samples[0], profile, { role: "nurse", location: "London", mode: "Remote" });
  assert.ok(fitResult.check.some((t) => t.includes("outside")));
  assert.ok(fitResult.check.some((t) => t.includes("Testing")));
  assert.ok(fitResult.yes.some((t) => t.includes("SQL")));
  assert.equal(matchingRole(samples[3], "finance,nurse"), true);
  assert.equal(filterJob(samples[3], { mode: "Remote" }), false);
  assert.equal(
    filterJob(samples[2], { company: "Common", location: "Pune, Mumbai", terms: "forecasts, budget" }),
    true,
  );
  assert.equal(filterJob(samples[2], { minPay: "500", currency: "USD" }), false);
  const paid = {
    ...samples[2],
    pay: [
      { max: 600, currency: "USD", annual: true },
      { max: 900, currency: "INR", annual: false },
    ],
  };
  assert.equal(filterJob(paid, { minPay: "500", currency: "USD" }), true);
  assert.equal(filterJob(paid, { minPay: "500", currency: "INR" }), false);
  assert.equal(new Set(samples.map((j) => j.title)).size, 9);
});

test("tracking retains notes and avoids duplicate history or opportunities", () => {
  const tracked = { ...makeTrack(samples[1]), notes: "Call at noon" };
  const next = moveTrack(tracked, "Preparing");
  assert.equal(moveTrack(next, "Preparing"), next);
  assert.equal(moveTrack(next, "unknown"), next);
  assert.equal(next.history.length, 2);
  assert.equal(next.notes, tracked.notes);
  const url = "https://careers.example/roles/4?job=2";
  assert.equal(
    uniqueJobs([
      { id: "1", url },
      { id: "2", url: url + "&utm_source=ref" },
      { id: "1", url: "https://example.test" },
    ]).length,
    1,
  );
  assert.equal(canonical(url + "&ref=A"), url);
  assert.notEqual(canonical(url), canonical(url + "0"));
  const data = blank();
  data.tracks = [
    { ...next, reminder: "2000-01-01" },
    { job: samples[1], reminder: "2099-01-01" },
  ];
  assert.equal(inbox(data).length, 1);
  data.tracks[0].seenReminder = "2000-01-01";
  assert.equal(inbox(data)[0].read, true);
  assert.equal(reminders(data.tracks)[0].reminder, "2000-01-01");
});
test("safe portal links and application drafts use the chosen details", () => {
  assert.equal(webLink("javascript:alert(1)"), "");
  assert.equal(webLink("https://user:password@website.org"), "");
  assert.equal(webLink("https://jobs.example.org/1"), "https://jobs.example.org/1");
  const search = new URL(portals({ role: "C++ & QA", mode: "Hybrid" })[0][1]);
  assert.equal(search.searchParams.get("keywords"), "C++ & QA");
  assert.equal(search.searchParams.get("f_WT"), "3");
  const inquiry = applicationText({ company: "Example", title: "nursing" }, { name: "Alex" }, true);
  assert.match(inquiry.body, /hiring/);
  assert.doesNotMatch(inquiry.body, /attached|I’d like to apply/);
  assert.match(applicationText(samples[0], { skills: "SQL, Sewing", name: "Other" }).body, /SQL/);
  assert.doesNotMatch(applicationText(samples[0], { skills: "SQL, Sewing", name: "Other" }).body, /Sewing/);
});
test("link inspection only builds requests for known company boards", () => {
  assert.deepEqual(parseListing("https://boards.greenhouse.io/team/jobs/142?gh_src=abc"), {
    board: "greenhouse:team",
    id: "142",
  });
  assert.deepEqual(parseListing("https://jobs.lever.co/org/job-key/apply"), {
    board: "lever:org",
    id: "job-key",
  });
  assert.deepEqual(parseListing("https://stripe.com/jobs/search?gh_jid=819"), {
    board: "stripe",
    id: "819",
  });
  assert.equal(parseListing("https://jobs.lever.co.example.com/foo/bar"), null);
  assert.equal(parseListing("http://localhost:1234/"), null);
  assert.throws(() => queryOf({ sources: ["lever:foo/bar"] }), /board/);
  assert.throws(() => queryOf({ sources: [] }), /board/);
  assert.deepEqual(queryOf({ sources: ["stripe", "greenhouse:stripe"] }).sources, ["stripe"]);
  assert.equal(textOnly("&lt;p&gt;Design &amp;amp; research&lt;/p&gt;"), "Design & research");
});
test("public board adapters handle incomplete, duplicate and unreadable listings", async () => {
  const job = {
    title: "Marketing Intern",
    id: 71,
    location: { name: "London (Hybrid)" },
    absolute_url: "https://job-boards.greenhouse.io/stripe/jobs/71",
    content: "<p>Testing a campaign.</p>",
  };
  const read = async (url) => {
    if (url.includes("airbnb")) throw Error();
    return { jobs: [job, job, { ...job, absolute_url: "javascript:bad()", id: 5 }] };
  };
  const result = await findJobs(
    { sources: ["stripe", "airbnb"], mode: "Hybrid", type: "Internship" },
    read,
  );
  assert.equal(result.jobs.length, 1);
  assert.deepEqual(result.failed, ["airbnb"]);
  assert.equal(result.jobs[0].company, "Stripe");
  await assert.rejects(() => findJobs({ sources: ["airbnb"] }, read), /No selected board/);
  const detail = await details("greenhouse:example", "71", async (url) => {
    assert.equal(url, "https://boards-api.greenhouse.io/v1/boards/example/jobs/71?pay_transparency=true");
    return { ...job, absolute_url: "https://job-boards.greenhouse.io/example/jobs/71" };
  });
  assert.equal(detail.description, "Testing a campaign.");
  await assert.rejects(() => details("stripe", "../../", read), /valid listing/);
  const lever = asJob(
    {
      text: "Finance",
      id: "abc",
      hostedUrl: "https://jobs.lever.co/example/abc",
      categories: { location: "London", commitment: "Full-time" },
      workplaceType: "remote",
    },
    "lever:example",
  );
  assert.equal(lever.mode, "Remote");
  assert.equal(lever.type, "Full-time");
});
test("advanced searches request descriptions and match explicit annual ranges, work modes and contracts", async () => {
  const job = {
    title: "Account manager",
    id: 1,
    location: { name: "France" },
    absolute_url: "https://job-boards.greenhouse.io/airbnb/jobs/1",
    content: "<p>Manage retail campaigns.</p>",
    metadata: [
      { name: "Workplace Type", value: "Hybrid" },
      { name: "Job Type", value: ["Full Time"] },
    ],
    pay_input_ranges: [
      { min_cents: 6100000, max_cents: 7200000, currency_type: "EUR", title: "France Annual Base Pay" },
    ],
  };
  const query = {
    sources: ["airbnb"],
    mode: "Hybrid",
    type: "Full-time",
    minPay: "70000",
    currency: "EUR",
    terms: "retail",
  };
  const read = async (url) => {
    assert.equal(new URL(url).searchParams.get("content"), "true");
    assert.equal(new URL(url).searchParams.get("pay_transparency"), "true");
    return {
      jobs: [
        job,
        {
          ...job,
          id: 2,
          absolute_url: "https://job-boards.greenhouse.io/airbnb/jobs/2",
          application_deadline: "2020-01-02T12:00:00Z",
        },
      ],
    };
  };
  const result = await findJobs(query, read);
  assert.equal(result.total, 1);
  assert.equal(result.jobs[0].salary, "EUR 61,000 – 72,000 / year");
  assert.equal((await findJobs({ ...query, minPay: "72001" }, read)).total, 0);
  assert.equal((await findJobs({ ...query, terms: "healthcare" }, read)).total, 0);
  const unconfirmed = asJob(
    { ...job, pay_input_ranges: [{ ...job.pay_input_ranges[0], title: "Pay range" }] },
    "airbnb",
  );
  assert.equal(filterJob(unconfirmed, query), false);
});
test("results past the first page are reachable without duplicates", async () => {
  const read = async () => ({
    jobs: Array.from({ length: 68 }, (_, i) => ({
      title: "Teacher",
      id: i,
      absolute_url: "https://job-boards.greenhouse.io/edmentum/jobs/" + i,
    })),
  });
  const first = await findJobs({ sources: ["edmentum"] }, read);
  const next = await findJobs({ sources: ["edmentum"], offset: first.jobs.length }, read);
  assert.equal(first.total, 68);
  assert.equal(next.jobs.length, 8);
  assert.equal(uniqueJobs([...first.jobs, ...next.jobs]).length, 68);
});

test("student projects and employment history are retained, and year ranges are not phone numbers", () => {
  const fields = extract(
    "Jordan Lee\nEducation\n2023 - 2027\nAcademic projects\nRead sensor data with Python\nExperience\nVolunteer coordinator",
  );
  assert.equal(fields.phone, undefined);
  assert.equal(fields.experience, "Read sensor data with Python\nVolunteer coordinator");
  assert.doesNotMatch(
    applicationText({ title: "Paid internship", company: "Operations" }, { skills: "AI" }).body,
    /My experience includes AI/,
  );
});
