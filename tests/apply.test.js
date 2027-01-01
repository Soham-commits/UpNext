import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createAgent } from "../server/agent.js";
import { allowedRequest, openPortal, portalHosts } from "../server/portal-browser.js";
import { questionKey, sameChoice, suggestion } from "../server/form.js";
import { asJob } from "../server/sources.js";
import { blank, commonAnswer, makeTrack } from "../src/app/domain.js";

const posting = {
  title: "Finance Intern",
  location: { name: "Pune, India" },
  id: 1741,
  absolute_url: "https://job-boards.greenhouse.io/rubrik/jobs/1741",
};
const job = asJob(posting, "rubrik");
const answers = [
  ["country", "India"],
  ["authorized", "Yes"],
  ["sponsorship", "No"],
  ["expected", "8 LPA"],
]
  .map(([id, answer]) => ({ id: "common-" + id, question: id, answer }))
  .concat({ id: "team", question: "Which team?", answer: "Finance" });
const person = { name: "Alex Rao", email: "alex@example.test", phone: "5550011", city: "Pune", answers };

// The same structure as a hosted Greenhouse form: styled menus with a hidden
// value, a dialling-code list that is always present, and required radios.
const menu = (id, label, options, required = true) => `
<div class="field"><label id="${id}-label" for="${id}">${label}${required ? "*" : ""}</label>
<div class="select__control"><div class="select__value"></div>
<input id="${id}" role="combobox" aria-autocomplete="list" aria-labelledby="${id}-label" aria-required="${required}"></div>
<div class="menu" data-for="${id}" hidden>${options.map((o) => `<div role="option">${o}</div>`).join("")}</div></div>`;
const page = (extra = "") => `<!doctype html><meta charset="utf-8"><form>
<div><span>Autofill from resume</span><input type="file"></div>
<div hidden><div role="option">Afghanistan+93</div></div>
<label>Full name *<input name="name" required></label>
<label>Email *<input type="email" name="email" required></label>
<label>Resume/CV *<input type="file" name="resume" required></label>
<label>Attach<input type="file" name="cover"></label>
${menu("country", "Country", ["British Indian Ocean Territory +246", "India +91", "Indonesia +62"])}
${menu("location", "Location (City)", ["Pune, Maharashtra, India", "Pune, Oregon, United States"])}
${menu("gender", "Gender", ["Female", "Male"], false)}
<fieldset><legend>Will you now or in the future require visa sponsorship? *</legend>
<label><input type="radio" name="visa" value="1" required>Yes</label><label><input type="radio" name="visa" value="2" required>No</label></fieldset>
<li><label><input type="radio" name="wa" value="1">Yes - I consent to receiving WhatsApp messages</label>
<label><input type="radio" name="wa" value="2">No - I do not consent to receiving WhatsApp messages</label></li>
<div class="custom-question"><div>Which team?<span>✱</span></div><div><select name="cards[1][0]" required><option value="">Select...</option><option value="fin">Finance</option></select></div></div>
${extra}
<button type="submit">Submit application</button></form>
<script>
for (const input of document.querySelectorAll("[role=combobox]")) {
  const list = document.querySelector('[data-for="' + input.id + '"]');
  const box = input.parentElement.firstElementChild;
  const show = () => { list.hidden = false; for (const o of list.children) o.hidden = !o.innerText.toLowerCase().includes(input.value.toLowerCase()) };
  input.addEventListener("input", () => setTimeout(show, 120));
  for (const o of list.children) o.addEventListener("click", () => {
    const code = /\\+\\d+$/.exec(o.innerText)?.[0];
    if (code) document.querySelector("form").insertAdjacentHTML("afterbegin", '<input aria-label="Added above">');
    box.innerHTML = '<div class="select__single-value">' + (code || o.innerText) + "</div>"; input.value = ""; input.style.opacity = 0; list.hidden = true;
  });
}
document.querySelector("form").addEventListener("submit", (e) => {
  e.preventDefault();
  window.sent = Object.fromEntries([...document.querySelectorAll("input,select")].filter((i) => i.type !== "radio" || i.checked).map((i) => [i.name || i.id, i.type === "file" ? i.files[0]?.name : i.type === "checkbox" ? i.checked : i.value]));
  fetch("/sent", { method: "POST", body: JSON.stringify({ ...window.sent, menus: [...document.querySelectorAll(".select__single-value")].map((v) => v.innerText) }) });
  document.body.innerHTML = "<h1>Thank you for applying to Rubrik!</h1>";
});
</script>`;

async function apply(t, { extra, policy = {}, profile = person, html = page(extra), reply = () => ({ body: "ok" }) } = {}) {
  const sent = [];
  let claimed = false;
  const store = {
    get: () => ({ data: { ...blank(profile), tracks: [makeTrack(job, "Preparing")] } }),
    file: (_, id) => (id === "cv" ? { name: "cv.pdf", type: "application/pdf", content: Buffer.from("cv") } : null),
    attempted: () => claimed,
    claimApplication: () => !claimed && (claimed = true),
    releaseApplication: () => (claimed = false),
  };
  let browser;
  const agent = createAgent(store, {
    verified: job,
    openBrowser: async (target, options) =>
      (browser = await openPortal(target, {
        ...options,
        headless: true,
        route: async (route) => {
          if (route.request().url().endsWith("/sent")) {
            sent.push(route.request().postDataJSON());
            return route.fulfill(reply(sent.length));
          }
          return route.request().isNavigationRequest()
            ? route.fulfill({ contentType: "text/html", body: html })
            : route.abort();
        },
      })),
  });
  t.after(() => agent.close());
  const view = await agent.prepare("me", "tab", {
    jobId: job.id,
    policy: { mode: "submit", document: "cv", terms: true, ...policy },
  });
  const submit = () =>
    agent.handle("me", "tab", "action", {
      action: "submit",
      token: view.token,
      revision: view.revision,
      review: view.review,
      jobId: job.id,
      confirm: true,
    });
  return { view, submit, sent, agent, browser, claimed: () => claimed };
}

let ready = true;
try {
  await (await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" })).close();
} catch {
  ready = false;
}
const browser = { skip: !ready && "Chrome is not installed", timeout: 60000, concurrency: true };
const consent = `<label><input type="checkbox" name="privacy" required>I have read and accept the privacy policy</label>
<label><input type="checkbox" name="news">I agree to receive marketing and privacy updates</label><p>By submitting you agree to our terms.</p>`;

test("auto apply completes a form with menus, choices and terms, and sends it once", browser, async (t) => {
  const { view, submit, sent } = await apply(t, { extra: consent });
  assert.ok(view.review, view.message);
  const result = await submit();
  assert.equal(result.confirmed, true);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].menus, ["+91", "Pune, Maharashtra, India"]);
  assert.equal(sent[0]["cards[1][0]"], "fin");
  assert.equal(sent[0].visa, "2");
  assert.equal(sent[0].wa, undefined);
  assert.equal(sent[0].privacy, true);
  assert.equal(sent[0].news, false);
  assert.equal(sent[0].resume, "cv.pdf");
  assert.equal(sent[0].cover, undefined);
});

test("auto apply stops and names what is missing instead of guessing", browser, async (t) => {
  const cases = [
    [{ policy: { document: "" } }, /needs a résumé/],
    [{ extra: "<label>Why this team? *<textarea required></textarea></label>" }, /Why this team\?/],
    [{ extra: consent, policy: { terms: false } }, /privacy policy/],
    [{ extra: "<p>By submitting you agree to our terms.</p>", policy: { terms: false } }, /standard terms/],
    [{ profile: { ...person, answers: [] } }, /Country” and \d more/],
  ];
  await Promise.all(
    cases.map(async ([options, message]) => {
      const { view, sent } = await apply(t, options);
      assert.equal(view.review, undefined);
      assert.match(view.message, message);
      assert.equal(sent.length, 0);
    }),
  );
});

test("work permission is only answered for the person's own country, and consent stays narrow", () => {
  const ask = (question, profile = {}) =>
    suggestion({ type: "text", label: question }, { ...person, local: true, ...profile })?.value;
  assert.equal(ask("Are you legally authorized to work in India?"), "Yes");
  assert.equal(ask("Are you authorised to work in the country where this job is based?"), "Yes");
  assert.equal(ask("Are you legally authorized to work in the United States?"), undefined);
  assert.equal(ask("Are you legally authorized to work in the US?"), undefined);
  assert.equal(ask("Are you legally authorized to work in this country?", { local: false }), undefined);
  assert.equal(ask("Are you authorized to work without sponsorship?"), "Yes");
  assert.equal(ask("Will you now or in the future require visa sponsorship?"), "No");
  assert.equal(ask("Expected CTC"), "8 LPA");
  assert.equal(ask("Current and expected CTC"), undefined);
  assert.equal(ask("What's your expected CTC?"), "8 LPA");
  assert.equal(ask("What is your expected CTC (Expected Cost to Company)?"), "8 LPA");
  assert.equal(ask("Which countries have you visited?"), undefined);
  const common = (id, answer, question) => ask(question, { answers: [{ id: "common-" + id, answer }] });
  assert.equal(common("start", "Immediately", "What is your earliest start date?"), "Immediately");
  assert.equal(common("start", "Immediately", "When can you start?"), "Immediately");
  assert.equal(common("start", "Immediately", "Graduation start date"), undefined);
  assert.equal(common("pin", "411001", "What is your home Zip Code?"), "411001");
  const before = (question, profile) =>
    ask(question, { employer: "MongoDB", answers: [{ id: "common-former", answer: "No" }], ...profile });
  assert.equal(before("Have you ever worked at MongoDB before?"), "No");
  assert.equal(before("Are you a current employee at MongoDB?"), "No");
  assert.equal(before("Have you ever worked at MongoDB before?", { experience: "MongoDB, 2024" }), undefined);
  assert.equal(before("Are you a current or former employee of KPMG?"), undefined);
  assert.equal(before("Have you worked with MongoDB before?"), undefined);
  const box = (label, terms = true, required = true) =>
    suggestion({ type: "checkbox", label, required }, { ...person, terms })?.value;
  assert.equal(box("I agree to the processing of my personal data"), true);
  assert.equal(box("I agree to the processing of my personal data", false), undefined);
  assert.equal(box("I agree to the privacy policy", true, false), undefined);
  for (const label of [
    "I agree to the terms of the NDA",
    "I consent to WhatsApp messages under the privacy policy",
    "I accept the privacy policy and joining the talent community",
    "I agree to a background check and its terms",
    "I agree to share my personal data with third parties",
  ])
    assert.equal(box(label), undefined, label);
});

// Employer sites read the résumé a moment after it arrives and write their own
// guesses over whatever is already in the form.
const parser = `
<label>Phone *<input type="tel" name="phone" required></label>
<label>Current company *<input name="org" required></label>
<label>Address<input name="address" value="Mumbai, India"></label>
<label>GitHub URL<input name="github"></label>
<label>Current location *<input class="location-input" name="place" required></label><div id="places"></div>
<script>
const put = (name, value) => (document.querySelector('[name="' + name + '"]').value = value);
document.querySelector("[name=resume]").addEventListener("change", () => setTimeout(() => {
  put("name", "Alex R"); put("email", ""); put("phone", "+915550000011"); put("org", "Old Internship Ltd"); put("github", "github.com/some-project"); put("place", "");
}, 900));
document.querySelector("[name=place]").addEventListener("keyup", (e) => {
  const places = document.querySelector("#places");
  places.innerHTML = e.target.value ? '<div class="dropdown-location">Pune, Maharashtra, IND</div><div class="dropdown-location">Pune, Oregon, USA</div>' : "";
  places.firstChild?.addEventListener("click", (c) => { put("place", c.target.innerText); places.innerHTML = ""; });
});
</script>`;
const working = {
  ...person,
  phone: "+91 55500 00011",
  answers: [...answers, { id: "common-company", question: "Current company", answer: "Pune College" }],
};

test("the profile wins over what an employer's résumé reader guesses", browser, async (t) => {
  const { view, submit, sent } = await apply(t, { extra: parser, profile: working });
  assert.ok(view.review, view.message);
  await submit();
  assert.equal(sent[0].name, "Alex Rao");
  assert.equal(sent[0].email, "alex@example.test");
  assert.equal(sent[0].phone, "+915550000011");
  assert.equal(sent[0].org, "Pune College");
  assert.equal(sent[0].github, "");
  assert.equal(sent[0].address, "");
  assert.equal(sent[0].place, "Pune, Maharashtra, IND");
});

test("a guess the profile can't confirm is asked about, never sent", browser, async (t) => {
  const { view, sent } = await apply(t, { extra: parser, profile: { ...working, answers } });
  assert.equal(view.review, undefined);
  assert.match(view.message, /Current company/);
  assert.equal(sent.length, 0);
});

test("what someone changed or cleared while in control stays that way", browser, async (t) => {
  const extra = `<label>GitHub URL<input name="github"></label><label>Why us? *<textarea name="why" required></textarea></label>`;
  const profile = { ...person, github: "https://github.com/alexrao" };
  const { view, agent, browser: portal } = await apply(t, { extra, profile });
  assert.match(view.message, /Why us/);
  const field = async (label) => (await portal.read()).fields.find((f) => f.label === label);
  await portal.write(await field("Full name"), "Alexander Rao");
  await portal.write(await field("GitHub URL"), "");
  await portal.write(await field("Why us?"), "I know the team.");
  await agent.resume("me", "tab", {
    jobId: job.id,
    token: view.token,
    reviewed: true,
    policy: { mode: "submit", document: "cv", terms: true },
  });
  assert.equal((await field("Full name")).current, "Alexander Rao");
  assert.equal((await field("GitHub URL")).current, "");
  assert.equal((await field("Why us?")).current, "I know the team.");
});

test("styled choices, a dialling code and a plain Send button are all handled", browser, async (t) => {
  const radio = (name, id, value) =>
    `<div><input type="radio" required name="${name}" id="${id}" value="${value}" style="position:absolute;opacity:0${id === "d" ? "" : ";width:0;height:0"}"><label for="${id}" style="position:relative;z-index:1;background:#fff"><span></span><span>${value}</span></label></div>`;
  const html = `<!doctype html><meta charset="utf-8"><button type="submit">Share job</button><form>
<label>Full name *<input name="name" required></label><label>Email address *<input type="email" name="email" required></label>
<label>Phone number *<input type="tel" name="phone" value="+91" required></label>
<label>CV or resume *<input type="file" name="resume" required></label>
<section><div><p>Would you be willing to relocate to Bengaluru?</p></div><div>${radio("q1", "a", "Yes")}${radio("q1", "b", "No")}</div></section>
<section><div><p>Have you ever worked at Rubrik?</p></div><div>${radio("q2", "c", "I have worked here")}${radio("q2", "d", "No, I have never worked here")}</div></section>
<button type="submit">Send</button></form><script>
document.querySelector("form").addEventListener("submit", (e) => { e.preventDefault();
  fetch("/sent", { method: "POST", body: JSON.stringify({ phone: document.querySelector("[name=phone]").value, chosen: [...document.querySelectorAll(":checked")].map((i) => i.id) }) });
  document.body.innerHTML = "<h1>Your application has been sent</h1>"; });
</script>`;
  const profile = {
    ...person,
    phone: "+91 55500 00011",
    answers: [...answers, { id: "common-relocate", answer: "Yes" }, { id: "common-former", answer: "No" }],
  };
  const { view, submit, sent } = await apply(t, { html, profile });
  assert.ok(view.review, view.message);
  assert.equal((await submit()).confirmed, true);
  assert.deepEqual(sent, [{ phone: "+91 55500 00011", chosen: ["a", "d"] }]);
});

test("common answers fit the unit asked for, and are left open when they can't", () => {
  const ask = (answers, question, options, profile) =>
    commonAnswer(
      question,
      { ...profile, answers: Object.entries(answers).map(([id, answer]) => ({ id: "common-" + id, answer })) },
      options,
    );
  const pay = { expected: "8 LPA", ctc: "6,00,000" };
  assert.equal(ask(pay, "Expected CTC (in LPA)"), "8");
  assert.equal(ask(pay, "Current/Previous CTC (in LPA) - e.g. write 3.6"), "6");
  assert.equal(ask(pay, "What is your Expected compensation (INR)?"), "800000");
  assert.equal(ask(pay, 'Please mention your current/last drawn "monthly" CTC'), "50000");
  assert.equal(ask(pay, "What is your current CTC? Please mention fixed and variable separately."), "");
  assert.equal(ask(pay, "Expected salary in USD"), "");
  assert.equal(ask({ expected: "Negotiable" }, "Expected CTC (in LPA)"), "");
  assert.equal(ask(pay, "Are you comfortable with a target salary of 5 LPA?"), "");
  assert.equal(ask({ ctc: "0" }, "Current Compensation - mention breakup of Fixed + Variable"), "0");
  assert.equal(ask({ notice: "1 month" }, "How many days is your notice period?"), "30");
  assert.equal(ask({ notice: "Immediate" }, "Notice Period (In days)"), "0");
  assert.equal(ask({ notice: "Immediate" }, "What is your earliest joining date?"), "Immediately");
  const office = "Are you comfortable working from our Bangalore office 5 days a week?";
  assert.equal(ask({ office: "Yes" }, office), "");
  assert.equal(ask({ office: "Yes", relocate: "Yes" }, office), "Yes");
  assert.equal(ask({ office: "Yes" }, office, {}, { near: true }), "Yes");
  assert.equal(ask({ authorized: "Yes" }, "Are you able to work from our Bangalore office?"), "");
  assert.equal(ask({ relocate: "No" }, "Are you based in Pune or willing to relocate?"), "");
  assert.equal(ask({ gender: "Male" }, "Gender", { required: false }), "");
  assert.equal(ask({ gender: "Male" }, "Gender"), "Male");
  assert.equal(sameChoice(["I have never been employed by X", "I was previously employed by X"], "No"), "I have never been employed by X");
  assert.equal(sameChoice(["Yes, I already live there", "No"], "Yes"), undefined);
});

test("Workable can receive the résumé it asks for", () => {
  const form = new URL("https://apply.workable.com/acme/j/ABC123/apply");
  const allowed = (url) => allowedRequest(form, new URL(url));
  assert.equal(allowed("https://workable-application-form.s3.us-east-1.amazonaws.com/"), true);
  assert.equal(allowed("https://someone-else.s3.us-east-1.amazonaws.com/"), false);
});

test("a cookie banner is declined and an answer the page drops is typed again", browser, async (t) => {
  const extra = `<label>Graduation year *<input name="year" required></label>
<fieldset><legend>Are any of your family members employed by Rubrik? *</legend>
<label><input type="radio" name="family" value="1" required>I don't have any family member working here</label>
<label><input type="radio" name="family" value="2" required>I have a family member working here</label></fieldset>
<script>
let keys = 0;
const year = document.querySelector("[name=year]");
year.addEventListener("keydown", () => keys++);
year.addEventListener("input", () => { year.value = keys < 2 && year.value.length > 1 ? "" : year.value.length === 4 ? "2,027" : year.value; });
document.body.insertAdjacentHTML("beforeend", '<div id="banner" style="position:fixed;inset:0;background:#fff8">This site uses cookies <button id="all">Accept all</button><button id="few">Agree to necessary</button></div>');
document.querySelector("#all").onclick = () => (document.cookie = "all=1");
document.querySelector("#few").onclick = () => document.querySelector("#banner").remove();
</script>`;
  const profile = {
    ...person,
    answers: [...answers, { id: "common-graduation", answer: "2027" }, { id: "common-relatives", answer: "No" }],
  };
  const { view, submit, sent } = await apply(t, { extra, profile });
  assert.ok(view.review, view.message);
  await submit();
  assert.equal(sent[0].year, "2,027");
  assert.equal(sent[0].family, "1");
});

test("a covered send button is noticed before the one attempt is used", browser, async (t) => {
  const extra = `<style>form { position: relative } #wait { position: absolute; inset: auto 0 0; height: 60px }</style>
<script>document.addEventListener("DOMContentLoaded", () => document.querySelector("form").insertAdjacentHTML("beforeend", '<div id="wait">Please wait</div>'));</script>`;
  const { view, sent } = await apply(t, { extra });
  assert.equal(view.review, undefined);
  assert.match(view.message, /covering/);
  assert.equal(sent.length, 0);
});

test("a box that reshapes an answer is emptied and asked about", browser, async (t) => {
  const extra = `<label>Graduation year *<input name="year" required></label><script>
const year = document.querySelector("[name=year]");
year.addEventListener("input", () => { const d = year.value.replace(/\\D/g, ""); year.value = d.length > 3 ? d.slice(0, 2) + "/" + d.slice(2, 4) + "/" : year.value; });
</script>`;
  const profile = { ...person, answers: [...answers, { id: "common-graduation", answer: "2027" }] };
  const { view, browser: portal } = await apply(t, { extra, profile });
  assert.match(view.message, /Graduation year/);
  assert.equal((await portal.read()).fields.find((f) => f.label === "Graduation year").current, "");
});

test("more ways employers ask the same things", () => {
  const profile = {
    ...person,
    answers: Object.entries({ notice: "Immediate", years: "2", relocate: "Yes", authorized: "Yes", sponsorship: "No", expected: "8 LPA", country: "India" })
      .map(([id, answer]) => ({ id: "common-" + id, answer })),
    local: true,
  };
  const ask = (label, more = {}, who = profile) => suggestion({ type: "text", label, required: true, ...more }, who)?.value;
  assert.equal(ask("Legal Full Name"), "Alex Rao");
  assert.equal(ask("What's your preferred first name?"), "Alex");
  assert.equal(ask("How soon you can join us if shortlisted?"), "Immediately");
  assert.equal(ask("Are you ready to relocate to Noida, if not residing in Delhi NCR?"), "Yes");
  assert.equal(ask("Are you not willing to relocate?"), undefined);
  assert.equal(ask("Are you legally authorized to work in India without sponsorship?"), "Yes");
  assert.equal(ask("Are you legally authorized to work in the US without sponsorship?"), undefined);
  const needs = { ...profile, answers: profile.answers.map((a) => (a.id === "common-sponsorship" ? { ...a, answer: "Yes" } : a)) };
  assert.equal(ask("Are you legally authorized to work in India without sponsorship?", {}, needs), undefined);
  assert.equal(ask("Expected CTC", { numeric: true }), "800000");
  const list = (label, options) =>
    suggestion({ type: "select-one", label, required: true, options: options.map((o) => ({ value: o, label: o })) }, profile)?.value;
  assert.equal(list("What is your notice period / Availability?", ["<15 Days", "30 Days", "60 days"]), "<15 Days");
  assert.equal(list("Notice period", ["Immediate Joiner", "30-45 days", "90+ days"]), "Immediate Joiner");
  assert.equal(list("Total years of experience", ["<1 Yrs", "1-3 Yrs", "3-6 Yrs", "6+ Yrs"]), "1-3 Yrs");
  assert.equal(list("Total years of experience", ["0-2", "2-4", "4+"]), undefined);
});

test("a field redrawn mid-answer gets a second try, and a Yes/No tick pair is answered", browser, async (t) => {
  const pair = (v) => `<label><input type="checkbox" name="live" value="${v}">${v}</label>`;
  const extra = `<div id="spot"><label>Phone *<input name="phone" required></label></div>
<fieldset><legend>Would you relocate to Bengaluru if willing? Are you willing to relocate? *</legend>${pair("Yes")}${pair("No")}</fieldset>
<script>
let times = 0;
document.querySelector("#spot").addEventListener("focusin", () => {
  if (times++) return;
  document.querySelector("#spot").innerHTML = '<label>Phone *<input name="phone" required></label>';
});
</script>`;
  const profile = { ...person, answers: [...answers, { id: "common-relocate", answer: "Yes" }] };
  const { view, submit, sent } = await apply(t, { extra, profile });
  assert.ok(view.review, view.message);
  await submit();
  assert.equal(sent[0].phone, "5550011");
});

test("a person's own answer to a Yes/No tick pair is used, and a saved one fills in otherwise", () => {
  const box = (option) => ({ type: "checkbox", question: "Are you willing to relocate?", label: option, option, choices: ["Yes", "No"], required: true });
  const key = questionKey(box("No"));
  const saved = { ...person, answers: [{ id: "common-relocate", answer: "Yes" }] };
  assert.equal(suggestion(box("Yes"), saved).value, true);
  assert.equal(suggestion(box("No"), saved), undefined);
  const told = { ...saved, given: [{ key, answer: ["No"] }] };
  assert.equal(suggestion(box("No"), told).value, true);
  assert.equal(suggestion(box("Yes"), told), undefined);
});

test("every address a form needs to send itself is open, and only for that job", () => {
  const embed = new URL("https://job-boards.greenhouse.io/embed/job_app?for=rubrik&token=1741");
  const own = new URL("https://job-boards.greenhouse.io/rubrik/jobs/1741#app");
  const may = (form, url, finishing) => allowedRequest(form, new URL(url), false, finishing);
  const post = "https://boards.greenhouse.io/";
  assert.equal(may(embed, post + "embed/rubrik/jobs/1741", true), true);
  assert.equal(may(own, post + "rubrik/jobs/1741", true), true);
  // Never before the one attempt is reserved, for another job, or from another board.
  assert.equal(may(own, post + "rubrik/jobs/1741"), false);
  assert.equal(may(own, post + "rubrik/jobs/1742", true), false);
  assert.equal(may(new URL("https://jobs.lever.co/a/b/apply"), post + "rubrik/jobs/1741", true), false);
  assert.equal(may(own, post + "uncacheable_attributes/presigned_fields?fields[]=resume"), true);
  for (const host of [
    "grnhse-prod-jben-us-west-2.s3.us-west-2.amazonaws.com",
    "ashbyhq-infra-prd-main-app-uploaded-files-us-east-1.s3.us-east-1.amazonaws.com",
  ]) {
    assert.equal(may(own, "https://" + host), true);
    assert.ok(portalHosts(own).includes(host));
  }
  assert.equal(may(own, "https://brunhild.challenges.cloudflare.com/x"), true);
  assert.ok(portalHosts(own).includes("boards.greenhouse.io"));
});

const again = (run, options) =>
  run.agent.resume("me", "tab", {
    jobId: job.id,
    token: run.view.token,
    policy: { mode: "submit", document: "cv", terms: true },
    ...options,
  });
const press = (run, view, action, extra) =>
  run.agent.handle("me", "tab", "action", { ...{ action, token: run.view.token, jobId: job.id, confirm: true }, ...{ revision: view.revision, review: view.review }, ...extra });

test("an upload box replaced by the file's name still counts as the résumé", browser, async (t) => {
  // Greenhouse shows a progress bar, then only the name of the uploaded file.
  const box = `<div role="group" class="file-upload" aria-labelledby="upload-label-resume" aria-required="true"><div id="upload-label-resume">Resume/CV*</div><div id="slot"><label for="resume">Attach</label><input id="resume" type="file"></div></div>
<input type="hidden" name="uploaded">`;
  const script = `<script>
document.querySelector("#resume").addEventListener("change", (e) => {
  const name = e.target.files[0].name, slot = document.querySelector("#slot");
  slot.innerHTML = '<div role="progressbar" class="file-upload__progressbar"></div>';
  setTimeout(() => { slot.innerHTML = '<div class="file-upload__filename"><p>' + name + '</p><button type="button" aria-label="Remove file"></button></div>'; document.querySelector("[name=uploaded]").value = name; }, 4500);
});
</script>`;
  const html = page().replace('<label>Resume/CV *<input type="file" name="resume" required></label>', box) + script;
  const { view, submit, sent } = await apply(t, { html });
  assert.ok(view.review, view.message);
  const result = await submit();
  assert.equal(result.confirmed, true);
  assert.equal(sent[0].uploaded, "cv.pdf");
});

test("a human check after Submit goes to the person, and their answer sends it once", browser, async (t) => {
  const check = `<script>
let passed = false;
document.querySelector("form").addEventListener("submit", (e) => {
  if (passed) return;
  e.preventDefault(); e.stopImmediatePropagation();
  document.body.insertAdjacentHTML("beforeend", '<iframe title="hCaptcha challenge" style="position:fixed;left:200px;top:100px;width:400px;height:400px;background:#fff" srcdoc="<body style=height:90vh onclick=parent.pass()>Pick the cats</body>"></iframe>');
}, true);
window.pass = () => { passed = true; document.querySelector("iframe").remove(); document.querySelector("form").requestSubmit(); };
</script>`;
  const html = page().replace("<script>", check + "<script>");
  const run = await apply(t, { html });
  const asked = await run.submit();
  assert.equal(asked.unsent, true);
  assert.equal(asked.blocked, "verification");
  assert.match(asked.image, /^data:image/);
  assert.match(asked.message, /verification/);
  assert.equal(run.claimed(), false);
  // Nothing leaves before the attempt is reserved again.
  const passed = await press(run, asked, "tap", { x: 400 / 924, y: 300 / 684 });
  assert.equal(passed.holding, true);
  assert.equal(run.sent.length, 0);
  const sent = await press(run, passed, "send");
  assert.equal(sent.confirmed, true);
  assert.equal(run.sent.length, 1);
  assert.equal(run.claimed(), true);
});

// The employer's server answers, and the page stays as it was.
const strict = (after) =>
  page().replace(/fetch\("\/sent"[\s\S]*?<\/h1>";/, (send) => {
    const [request, thanks] = [send.slice(0, send.indexOf(";\n")), send.slice(send.indexOf(";\n") + 2)];
    return request + `.then((r) => { if (r.ok) { ${thanks} } else { ${after} } });`;
  });

test("a refused form asks for the emailed code and finishes on the same page", browser, async (t) => {
  const boxes = `if (!document.querySelector("#code")) document.querySelector("button[type=submit]").insertAdjacentHTML("beforebegin", '<div id="code">' + '<input type="text" maxlength="1" aria-required="true" oninput="this.nextElementSibling?.focus()">'.repeat(8) + "</div>");`;
  const run = await apply(t, {
    html: strict(boxes),
    reply: (n) => (n === 1 ? { status: 428, body: "{}" } : { body: "ok" }),
  });
  const refused = await run.submit();
  assert.equal(refused.unsent, true);
  assert.equal(run.claimed(), false);
  assert.deepEqual(refused.questions.map((q) => [q.question, q.type, q.limit, q.reusable]), [["Security code the employer emailed you", "text", 8, undefined]]);
  const ready = await again(run, { answers: [{ key: refused.questions[0].key, answer: "Ab3dE6gH" }] });
  assert.ok(ready.review, ready.message);
  assert.equal(await run.browser.read().then((r) => r.fields.find((f) => f.code).current), "Ab3dE6gH");
  assert.equal((await press(run, ready, "submit")).confirmed, true);
  assert.equal(run.sent.length, 2);
});

test("an answer that may have arrived is never sent again", browser, async (t) => {
  const run = await apply(t, { html: strict(""), reply: () => ({ status: 500, body: "{}" }) });
  const unsure = await run.submit();
  assert.equal(unsure.phase, "submitted");
  assert.equal(unsure.unsent, undefined);
  assert.equal(run.claimed(), true);
  assert.equal(run.sent.length, 1);
});

test("a click on the picture finds the field under it", browser, async (t) => {
  const run = await apply(t, { extra: `<label>Favourite book *<input name="book" required style="position:fixed;left:300px;top:200px;width:300px;height:60px"></label>` });
  const view = await run.agent.handle("me", "tab", "status", { token: run.view.token });
  const input = view.fields.find((f) => f.label === "Favourite book");
  const found = await press(run, view, "tap", { x: 450 / 924, y: 230 / 684 });
  assert.equal(found.pointed, input.id);
});
