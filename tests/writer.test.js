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
import { contactEmail, emailKinds, emailText, firstName, followUps } from "../src/app/domain.js";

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
    ["Describe a campaign you have run", "experience"],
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

const maker = {
  ...profile,
  github: "https://github.com/alexrao-sample",
  website: "",
  skills: "Python, OpenCV, FastAPI",
  resume:
    "ALEX RAO\nprivate@example.test | +91 98765 43210\nML Intern, Corner Lane (Jun 2026 - Aug 2026)\nBuilt a receipt reader with OpenCV. Receipts were creased, so I added perspective correction.\nConnected a WhatsApp webhook to FastAPI and retried failed calls.",
};
test("screening questions are told apart from personal, pay and commitment ones", () => {
  for (const [text, kind, type = "textarea"] of [
    [
      "Describe the most challenging computer vision problem you've solved - what did you learn?",
      "experience",
    ],
    ["Given a large dataset of unlabelled images, how would you filter out blurred ones?", "knowledge"],
    ["How are language and vision transformers different from each other?", "knowledge"],
    ["How would you handle race conditions in a booking system?", "knowledge"],
    ["Have you built an LLM-powered application? Share a repository or demo if available.", "experience"],
    ["What is your proficiency in PyTorch and Python?", "level"],
    ["Describe your experience with React", "level"],
    ["Skills*", "skills"],
    ["Share a link to your portfolio or work samples", "link", "text"],
    ["How many years have you used Python?", "fact"],
    ["What is your CGPA?", "fact", "text"],
    ["What is 7 + 5?", "ask"],
    ["How would you describe your race?", "ask"],
    ["Explain any gaps in your résumé", "ask"],
    ["Can you commit 15-20 hours per week for three months?", "ask"],
    ["Are you comfortable with the unpaid internship terms?", "ask"],
    ["How would you sort a list? Do not use AI to answer.", "ask"],
  ])
    assert.equal(kindOf(q(text, { type }), job), kind, text);
});

test("AI answers screening questions from the résumé and general knowledge, never from invented work", async () => {
  const questions = [
    q("Describe the most challenging project you have built"),
    q("How would you filter blurred images out of a dataset?"),
    q("What is your proficiency in PyTorch and Python?"),
    q("How would you resize an image?"),
    q("Have you deployed an application?"),
    q("How comfortable are you with PyTorch?"),
    q("How do you test a model?"),
    q("Skills"),
    q("GitHub or portfolio link", { type: "text", input: "url" }),
  ];
  const answers = [
    {
      id: 0,
      answer:
        "A receipt reader at Corner Lane.\nThe receipts were creased, so I added perspective correction.",
      evidence: "Built a receipt reader with OpenCV ... I added perspective correction",
    },
    {
      id: 1,
      answer:
        "I'd score each image by the variance of its Laplacian at 512 pixels and drop the lowest 10%.",
      evidence: "",
    },
    {
      id: 2,
      answer: "Python is what I use most. PyTorch isn't on my résumé yet.",
      evidence: ["Built a receipt reader with OpenCV"],
    },
    { id: 3, answer: "I built a resizer used by 400 people, so I'd reuse that.", evidence: "" },
    {
      id: 4,
      answer: "Yes, it's live at https://made-up.example.",
      evidence: "Connected a WhatsApp webhook",
    },
    { id: 5, answer: "I'm very comfortable with PyTorch and use it daily.", evidence: "Python" },
    { id: 6, answer: null, evidence: "" },
  ];
  // A real line break inside JSON text is a common slip.
  const { request, calls } = replies(JSON.stringify({ answers }).replace("Lane.\\n", "Lane.\n"), []);
  const done = await writeAnswers({ questions, job, profile: maker, ai, options: { request } });
  const by = Object.fromEntries(done.map((d) => [d.question, d.answer]));
  assert.match(by[questions[0].question], /perspective correction/);
  assert.match(by[questions[1].question], /Laplacian at 512 pixels/);
  assert.match(by[questions[2].question], /PyTorch isn't on my résumé yet/);
  for (const i of [3, 4, 5, 6]) assert.equal(by[questions[i].question], undefined, questions[i].question);
  assert.equal(by.Skills, maker.skills);
  assert.equal(by["GitHub or portfolio link"], maker.github);
  // What went too far is asked once more. An honest "not in the profile" isn't.
  assert.equal(calls.length, 2);
  const again = JSON.parse(calls[1].body.messages[1].content).questions.map((i) => i.question);
  assert.deepEqual(
    again,
    [3, 4, 5].map((i) => questions[i].question),
  );
  const sent = JSON.stringify(calls);
  assert.match(sent, /Jun 2026 - Aug 2026/);
  assert.doesNotMatch(sent, /private@example|98765|5550011/);
  // Without a key only what needs no writing is filled in.
  const plainly = await writeAnswers({ questions, job, profile: maker });
  assert.deepEqual(
    plainly.map((d) => d.question),
    ["Skills", "GitHub or portfolio link"],
  );
  // The whole résumé only goes along with questions that need it.
  const other = replies([]);
  await writeAnswers({ questions: [q("Why this company?")], job, profile: maker, ai, options: other });
  assert.doesNotMatch(JSON.stringify(other.calls), /perspective correction/);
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

test("AI writes the subject too, and changes an email only the way it was asked", async () => {
  const body = "Hello Asha,\n\nI edited Campus Weekly and would like to help with newsletters.\n\nAlex Rao";
  const reply = (value) => replies(JSON.stringify(value));
  const first = reply({ subject: "Newsletter editor from Campus Weekly", body });
  const to = "asha.rao@fold.press";
  const written = await writeEmail({
    ...{ job, profile, ai, to, purpose: "Referral" },
    options: { request: first.request },
  });
  assert.deepEqual(written, { subject: "Newsletter editor from Campus Weekly", body, written: true });
  assert.match(JSON.stringify(first.calls), /Hello Asha/);

  // Line breaks inside JSON, and a fact that only the request contains.
  const raw = replies(`{"subject":"A short call?","body":"${body} I won 3 awards."}`);
  const changed = await writeEmail({
    ...{ job, profile, ai, current: written, note: "Mention my 3 awards" },
    options: { request: raw.request },
  });
  assert.match(changed.body, /3 awards/);
  assert.equal(changed.subject, "A short call?");

  // An invented number is refused twice, and the email stays as it was.
  const bad = { subject: "Hi", body: body + " I grew it by 900%." };
  const kept = await writeEmail({
    ...{ job, profile, ai, current: written, note: "Shorter" },
    options: { request: replies(JSON.stringify(bad), JSON.stringify(bad)).request },
  });
  assert.equal(kept.written, undefined);
  assert.equal(kept.body, body);
  assert.match(kept.problem, /aren’t in your profile/);
});

test("every kind of email has a plain version, and quiet ones come back after five days", () => {
  for (const [kind] of emailKinds)
    for (const target of [job, { company: "Fold Press" }]) {
      const { subject, body } = emailText(target, profile, kind, { to: "careers@fold.press" });
      assert.ok(subject.length > 5 && body.length > 60, kind);
      assert.doesNotMatch(subject + body, /undefined|  | \.|the +role/, kind);
    }
  assert.equal(firstName("asha.rao@fold.press"), "Asha");
  assert.equal(firstName("careers.india@fold.press"), "");
  assert.equal(firstName("arao@fold.press"), "");
  const now = Date.parse("2026-12-20T00:00:00Z");
  const sent = {
    id: "1",
    status: "Sent",
    to: "a@b.co",
    purpose: "Inquiry",
    sentAt: "2026-12-10T00:00:00Z",
  };
  assert.deepEqual(followUps([sent], now), [sent]);
  assert.deepEqual(followUps([{ ...sent, replied: true }], now), []);
  assert.deepEqual(followUps([{ ...sent, sentAt: "2026-12-18T00:00:00Z" }], now), []);
  assert.deepEqual(followUps([sent, { id: "2", to: "A@b.co", status: "Draft" }], now), []);
});
