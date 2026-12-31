import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createAgent } from "../server/agent.js";
import { openPortal } from "../server/portal-browser.js";
import { suggestion } from "../server/form.js";
import { asJob } from "../server/sources.js";
import { blank, makeTrack } from "../src/app/domain.js";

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

async function apply(t, { extra, policy = {}, profile = person } = {}) {
  const sent = [];
  let claimed = false;
  const store = {
    get: () => ({ data: { ...blank(profile), tracks: [makeTrack(job, "Preparing")] } }),
    file: (_, id) => (id === "cv" ? { name: "cv.pdf", type: "application/pdf", content: Buffer.from("cv") } : null),
    attempted: () => claimed,
    claimApplication: () => !claimed && (claimed = true),
  };
  const agent = createAgent(store, {
    verified: job,
    openBrowser: (target, options) =>
      openPortal(target, {
        ...options,
        headless: true,
        route: async (route) => {
          if (route.request().url().endsWith("/sent")) {
            sent.push(route.request().postDataJSON());
            return route.fulfill({ body: "ok" });
          }
          return route.request().isNavigationRequest()
            ? route.fulfill({ contentType: "text/html", body: page(extra) })
            : route.abort();
        },
      }),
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
  return { view, submit, sent };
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
  assert.equal(ask("Are you authorized to work without sponsorship?"), undefined);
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
