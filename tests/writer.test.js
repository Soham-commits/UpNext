import { test } from "node:test";
import assert from "node:assert/strict";
import { checkKey, sharedKey } from "../server/ai.js";
import {
  compose,
  grounded,
  kindOf,
  plain,
  soundsWritten,
  writeAnswers,
  writeEmail,
} from "../server/writer.js";
import { contactEmail } from "../src/app/domain.js";

const job = {
  id: "job-1",
  title: "Marketing Intern",
  company: "Fold Press",
  description:
    "Help launch new books, write newsletters and measure campaigns. Copywriting and analytics matter.",
};
const profile = {
  name: "Alex Rao",
  email: "private@example.test",
  phone: "5550011",
  summary: "I ran the newsletter for my college magazine for 2 years. I like editing.",
  skills: "Copywriting, Analytics, Cooking",
  experience: "Editor, Campus Weekly, 2024",
};
const ai = { provider: "gemini", key: "secret-key", model: "m" };
const q = (question, more) => ({
  key: question.toLowerCase(),
  question,
  type: "textarea",
  limit: 8000,
  ...more,
});
const replies = (...answers) => {
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body) });
    const next = answers[Math.min(calls.length, answers.length) - 1];
    if (next instanceof Error) throw next;
    return new Response(
      JSON.stringify({
        choices: [
          { message: { content: typeof next === "string" ? next : JSON.stringify({ answers: next }) } },
        ],
      }),
    );
  };
  return { request, calls };
};

test("opinions are written, while personal, legal and pay questions stay with the person", () => {
  for (const [text, kind] of [
    ["Why do you want to join Fold Press?", "why"],
    ["What interests you about this role?", "why"],
    ["Why are you a good fit for this position?", "fit"],
    ["Tell us a bit about yourself", "about"],
    ["Cover letter", "letter"],
    ["Is there anything else you'd like us to know?", "extra"],
    ["How did you hear about us?", "source"],
    ["Describe a campaign you have run", "fact"],
    ["Why are you leaving your current job?", "ask"],
    ["Why is there a gap in your career?", "ask"],
    ["What is your expected salary?", "ask"],
    ["Are you willing to relocate?", "ask"],
    ["Do you require visa sponsorship?", "ask"],
    ["When can you start?", "ask"],
    ["Why do you want this role? Please do not use AI to answer.", "ask"],
    ["Please provide two references", "ask"],
  ])
    assert.equal(kindOf(q(text), job), kind, text);
  assert.equal(kindOf(q("Why do you want to work at Travel Health?"), { company: "Travel Health" }), "why");
});

test("without a key, answers use the person's own words and skills, and differ between employers", async () => {
  const questions = [
    q("Why do you want to join us?"),
    q("What is your salary expectation?"),
    q("Describe a hard project"),
  ];
  const [answer, ...rest] = await writeAnswers({ questions, job, profile });
  assert.equal(rest.length, 0);
  assert.match(answer.answer, /Copywriting and Analytics/);
  assert.match(answer.answer, /I ran the newsletter/);
  assert.doesNotMatch(answer.answer, /Cooking|[—–]/);
  assert.equal(soundsWritten(answer.answer), false);
  const other = new Set(
    Array.from({ length: 12 }, (_, i) => compose("why", { ...job, id: "job-" + i }, profile, "k")),
  );
  assert.ok(other.size >= 4);
  assert.deepEqual(await writeAnswers({ questions, job, profile: { name: "A" } }), []);
  assert.deepEqual(
    await writeAnswers({
      questions,
      job: { ...job, description: "Copywriting. Please do not use AI in your answers." },
      profile,
    }),
    [],
  );
});

test("a required demographic question is declined, never guessed", async () => {
  const options = ["Female", "Male", "I don't wish to answer"];
  const ask = (o) =>
    writeAnswers({ questions: [q("Gender", { type: "choice", options: o })], job, profile });
  assert.equal((await ask(options))[0].answer, options[2]);
  assert.deepEqual(await ask(["Female", "Male"]), []);
});

test("AI answers need proof from the profile and can't bring in new facts", async () => {
  const questions = [
    q("Why do you want to join us?"),
    q("Have you edited a publication?", { type: "choice", options: ["Yes", "No"] }),
    q("Do you have 5 years of copywriting experience?", { type: "choice", options: ["Yes", "No"] }),
    q("Do you know SQL?", { type: "choice", options: ["Yes", "No"] }),
    q("What are your strengths?"),
    q("Describe a campaign you have run"),
    q("Expected salary"),
  ];
  const { request, calls } = replies([
    { id: 0, answer: "The newsletter work is what got me — I did that for 2 years in college." },
    { id: 1, answer: "Yes", evidence: "Editor, Campus Weekly" },
    { id: 2, answer: "Yes", evidence: "Copywriting" },
    { id: 3, answer: "Yes", evidence: "SQL" },
    { id: 4, answer: "I grew sales by 40% at my last job." },
    { id: 5, answer: "I ran the newsletter for my college magazine.", evidence: "I ran the newsletter" },
  ]);
  const done = await writeAnswers({ questions, job, profile, ai, options: { request } });
  const by = Object.fromEntries(done.map((d) => [d.question, d.answer]));
  assert.equal(
    by[questions[0].question],
    "The newsletter work is what got me, I did that for 2 years in college.",
  );
  assert.equal(by[questions[1].question], "Yes");
  assert.equal(by[questions[2].question], undefined);
  assert.equal(by[questions[3].question], undefined);
  assert.doesNotMatch(by[questions[4].question], /40/);
  assert.equal(by[questions[5].question], "I ran the newsletter for my college magazine.");
  assert.equal(by["Expected salary"], undefined);
  const sent = JSON.stringify(calls);
  assert.doesNotMatch(sent, /private@example|5550011|secret-key|Expected salary/);
});

test("a stock-phrase answer is asked for again, and an outage falls back quietly", async () => {
  const questions = [q("Why this company?")];
  const { request, calls } = replies(
    [{ id: 0, answer: "I am passionate about leveraging synergies." }],
    [{ id: 0, answer: "I like newsletters, and this job is mostly that." }],
  );
  const [first] = await writeAnswers({ questions, job, profile, ai, options: { request } });
  assert.equal(first.answer, "I like newsletters, and this job is mostly that.");
  assert.equal(calls.length, 2);
  const down = replies(new Error("offline"));
  const [second] = await writeAnswers({ questions, job, profile, ai, options: { request: down.request } });
  assert.match(second.answer, /I ran the newsletter/);
});

test("emails keep to known facts and drop placeholders", async () => {
  const good =
    "Hello Fold Press team,\n\nI edited Campus Weekly and I'd like to help with your newsletters.\n\nAlex Rao";
  const written = await writeEmail({ job, profile, ai, options: { request: replies(good).request } });
  assert.equal(written.body, good);
  for (const bad of [
    "Hello team,\n\nI worked at [Company] and would like to help you with newsletters.",
    good + " 9 awards",
  ])
    assert.doesNotMatch(
      (await writeEmail({ job, profile, ai, options: { request: replies(bad).request } })).body,
      /\[Company\]|9 awards/,
    );
  assert.equal(grounded("See https://made.up/x", "nothing"), false);
  assert.equal(plain("**Hi** there — again"), "Hi there, again");
});

test("a key is saved only after it has worked, with a reason when it hasn't", async () => {
  const key = "AIza" + "x".repeat(35);
  const seen = [];
  const request = async (url, options) => {
    seen.push(url);
    assert.equal(options.headers.Authorization, "Bearer " + key);
    return url.endsWith("/models")
      ? new Response(JSON.stringify({ data: [{ id: "models/gemini-flash-lite-latest" }] }))
      : new Response(JSON.stringify({ choices: [{ message: { content: "ready" } }] }));
  };
  assert.deepEqual(await checkKey(" " + key + " ", { request }), {
    provider: "gemini",
    name: "Google Gemini",
    model: "gemini-flash-lite-latest",
    key,
  });
  assert.equal(seen.length, 2);
  await assert.rejects(() => checkKey("hello", { request }), /doesn’t look like/);
  await assert.rejects(
    () => checkKey(key, { request: async () => new Response("", { status: 400 }) }),
    /didn’t accept/,
  );
  await assert.rejects(
    () => checkKey(key, { request: async () => new Response("", { status: 429 }) }),
    /no free requests/,
  );
  assert.equal(sharedKey({}), null);
  assert.equal(sharedKey({ UPNEXT_AI_KEY: key }).shared, true);
});

test("only an address printed for applicants is used", () => {
  const find = (description) => contactEmail({ description });
  assert.equal(find("Send your CV to jobs@fold.press."), "jobs@fold.press");
  assert.equal(find("Write to asha@fold.press with samples"), "asha@fold.press");
  assert.equal(find("For accommodations, email hr@fold.press"), "");
  assert.equal(find("Beware of fraud. We only write from careers@fold.press"), "");
  assert.equal(find("Apply now. noreply@fold.press"), "");
  assert.equal(find("No address here"), "");
});
