import { createTransport } from "nodemailer";
import { randomUUID } from "node:crypto";
import { Problem } from "./sources.js";
import { aiFor, checkKey } from "./ai.js";
import { explainFit, writeEmail } from "./writer.js";
import { hash } from "./store.js";
import {
  trim,
  applyNotice,
  contactEmail,
  emailKinds,
  normalized,
  notice,
  plural,
} from "../src/app/domain.js";

const address = (s) => typeof s === "string" && s.length <= 254 && /^[\w.+-]+@[\w.-]+\.[\w-]+$/.test(s);

function transport(email, password) {
  return createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: email, pass: password },
    connectionTimeout: 12000,
    socketTimeout: 30000,
    greetingTimeout: 12000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
// The password never enters the workspace data, an export or a reply.
export async function deliver(store, id, { letterId, confirm, version, auto }, make = transport) {
  const { data, version: latest } = store.get(id);
  if (version !== latest) throw new Problem("This draft changed. Review the latest copy.", 409);
  const letter = data.letters.find((item) => item.id === letterId);
  if (!letter || confirm !== true || letter.status === "Sent")
    throw new Problem("Review a saved draft and confirm delivery first.");
  const { email, password } = store.connection(id, "gmail") || {};
  if (!email) throw new Problem("Connect Gmail first.", 422);
  if (auto) allowAuto(data, letter);
  if (letter.example || data.tracks.some((t) => t.job.id === letter.jobId && t.job.example))
    throw new Problem("Example jobs are for practice only.");
  if (
    !address(email) ||
    !address(letter.to) ||
    !trim(password) ||
    !trim(letter.subject) ||
    /[\r\n]/.test(letter.subject) ||
    !trim(letter.body) ||
    typeof letter.body !== "string" ||
    typeof letter.subject !== "string"
  )
    throw new Problem("Check the sender, recipient and message.");
  const doc = letter.doc ? store.file(id, letter.doc) : null;
  if (letter.doc && !doc) throw new Problem("Choose an available attachment first.");
  const signature = hash(
    JSON.stringify([
      email.toLowerCase(),
      letter.to.toLowerCase(),
      letter.subject.trim(),
      letter.body.trim(),
      doc ? hash(doc.content) : "",
    ]),
  );
  // One automatic email per person, even if two devices try at once.
  const claim = auto && hash("auto " + letter.to.toLowerCase() + " " + lastSentAt(data, letter.to));
  if (claim && !store.reserve(id, claim)) throw new Problem("You’ve already written to this address.", 409);
  if (!store.reserve(id, signature))
    throw new Problem(
      "This message was sent or may still be in transit. Check your Sent folder before taking any further action.",
      409,
    );
  await store.persist?.();
  const mail = make(email, trim(password).replaceAll(" ", ""));
  const before = letter.purpose === "Follow-up" && lastSent(data, letter.to)?.messageId;
  let receipt;
  try {
    receipt = await mail.sendMail({
      from: email,
      to: letter.to,
      subject: letter.subject,
      text: letter.body,
      ...(before ? { inReplyTo: before, references: before } : {}),
      attachments: doc
        ? [{ filename: doc.name, content: Buffer.from(doc.content), contentType: doc.type }]
        : [],
    });
  } catch (e) {
    if (["EAUTH", "EENVELOPE", "EDNS"].includes(e.code) || e.responseCode >= 400) {
      store.release(id, signature);
      if (claim) store.release(id, claim);
      throw new Problem(
        "Gmail did not accept the message. Check the recipient, or connect Gmail again.",
        422,
      );
    }
    throw new Problem(
      "Delivery could not be confirmed. Check your Gmail Sent folder. Automatic retries are blocked.",
      502,
    );
  } finally {
    mail.close();
  }
  store.delivered(id, signature);
  const user = store.get(id);
  if (!user) throw new Problem("Your session ended. Check Sent before trying again.", 409);
  const sent = {
    ...letter,
    status: "Sent",
    from: email,
    sentAt: new Date().toISOString(),
    ...(receipt?.messageId ? { messageId: receipt.messageId } : {}),
  };
  const letters = [
    sent,
    ...user.data.letters
      .filter(
        (l) =>
          l.id !== letter.id ||
          l.body !== letter.body ||
          l.subject !== letter.subject ||
          l.to !== letter.to ||
          l.doc !== letter.doc,
      )
      .map((l) => (l.id === letter.id ? { ...l, id: crypto.randomUUID() } : l)),
  ];
  return store.save(
    id,
    applyNotice({ ...user.data, letters }, notice("Email sent", letter.subject, "outreach")),
    user.version,
  );
}

// A scheduled search can mail its results to the person's own address.
export async function emailResults(store, id, routineId, make = transport) {
  const { data } = store.get(id) || {};
  const routine = data?.routines.find((r) => r.id === routineId);
  const { email, password } = store.connection(id, "gmail") || {};
  if (!routine?.email || !routine.results?.length || !address(email)) return false;
  const jobs = routine.results;
  const mail = make(email, password);
  try {
    await mail.sendMail({
      from: email,
      to: email,
      subject: `${plural(jobs.length, "job")} from “${trim(routine.name).replace(/\s+/g, " ")}”`,
      text: [
        ...jobs.map((j) =>
          [j.title, [j.company, j.location].filter(Boolean).join(" · "), j.url].join("\n"),
        ),
        "Open UpNext to apply. To stop these emails, edit the routine.",
      ].join("\n\n"),
    });
    return true;
  } finally {
    mail.close();
  }
}

const lastSent = (data, to) =>
  data.letters
    .filter((l) => l.status === "Sent" && trim(l.to).toLowerCase() === trim(to).toLowerCase())
    .sort((a, b) => b.sentAt.localeCompare(a.sentAt))[0];
const lastSentAt = (data, to) => lastSent(data, to)?.sentAt || "";
const kinds = emailKinds.map(([kind]) => kind);
const replies = new Set(["Follow-up", "Thank you"]);
const dailyAuto = 20;
const recently = (letter, days) => Date.now() - Date.parse(letter.sentAt) < days * 86_400_000;

// Check the sign-in with Gmail before saving anything.
export async function connectGmail(store, id, { email, password }, make = transport) {
  const user = trim(email).toLowerCase();
  const secret = trim(password).replace(/\s+/g, "");
  if (!address(user)) throw new Problem("Enter your full Gmail address.");
  if (!/^[a-z]{16}$/i.test(secret))
    throw new Problem("Enter the 16-letter app password from Google, not your normal password.");
  const mail = make(user, secret);
  try {
    await mail.verify();
  } catch (e) {
    throw e.code === "EAUTH" || e.responseCode >= 400
      ? new Problem("Gmail didn’t accept this address and app password. Check both and try again.", 422)
      : new Problem("Couldn’t reach Gmail. Try again in a minute.", 502);
  } finally {
    mail.close();
  }
  store.connect(id, "gmail", { email: user, password: secret });
}
export async function connect(store, id, body, options = {}) {
  if (body.kind === "gmail") await connectGmail(store, id, body, options.make);
  else if (body.kind === "ai") store.connect(id, "ai", await checkKey(body.key, options));
  else throw new Problem("Choose what to connect.");
  return store.get(id);
}
export function disconnect(store, id, { kind }) {
  if (!["gmail", "ai"].includes(kind)) throw new Problem("Choose what to disconnect.");
  store.connect(id, kind, null);
  return store.get(id);
}

// Drafts one personal email to each address the person adds.
export async function draftEmails(store, id, body, options) {
  const { contacts = [], version, purpose = "Inquiry", note } = body;
  if (!kinds.includes(purpose)) throw new Problem("Choose the kind of email.");
  const { data, version: latest } = store.get(id);
  if (version !== latest) throw new Problem("Your workspace changed. Try again.", 409);
  if (!Array.isArray(contacts) || !contacts.length || contacts.length > 10)
    throw new Problem("Add up to 10 people at a time.");
  // One first email per address. A follow-up only waits for its own draft.
  const again = replies.has(purpose);
  const wrote = new Set(
    data.letters
      .filter((l) => !again || (l.purpose === purpose && l.status !== "Sent"))
      .map((l) => trim(l.to).toLowerCase())
      .filter(Boolean),
  );
  const { documents } = store.get(id);
  const doc = data.outreach?.document ?? documents[0]?.id;
  const file = !again && documents.find((d) => d.id === doc);
  const list = contacts.map((c) => ({
    to: trim(c?.to).toLowerCase(),
    job: { company: trim(c?.company).slice(0, 130), title: trim(c?.title).slice(0, 200) },
  }));
  for (const c of list) {
    if (!address(c.to)) throw new Problem("Check the address “" + c.to.slice(0, 60) + "”.");
    if (!c.job.company) throw new Problem("Add the company for " + c.to + ".");
  }
  const fresh = list.filter((c) => !wrote.has(c.to) && wrote.add(c.to)).slice(0, 10);
  const ai = aiFor(store, id);
  const letters = await Promise.all(
    fresh.map(async ({ to, job: given }) => {
      const earlier = again ? lastSent(data, to) : undefined;
      // A tracked job at the same company fills in the role and the posting.
      const track = data.tracks.find(
        ({ job }) =>
          normalized(job.company) === normalized(given.company) &&
          (!given.title || normalized(job.title) === normalized(given.title)),
      )?.job;
      const known = purpose === "Inquiry" ? undefined : track;
      const title = given.title || earlier?.title || known?.title || "";
      const job = { ...given, title, description: known?.description, location: known?.location };
      const { subject, body, written, problem } = await writeEmail({
        job: { ...job, title: title || trim(data.prefs.role), hasResume: !!file },
        profile: data.profile,
        purpose,
        to,
        earlier,
        note: trim(note).slice(0, 600),
        ai,
        options,
      });
      return {
        id: randomUUID(),
        auto: true,
        status: "Draft",
        purpose,
        to,
        company: job.company,
        title,
        ...(known ? { jobId: known.id } : {}),
        ...(written ? { written } : {}),
        ...(problem ? { plain: problem } : {}),
        subject,
        body,
        doc: file?.id || "",
        docName: file?.name || "",
        updated: new Date().toISOString(),
      };
    }),
  );
  if (!letters.length) return store.get(id);
  return store.save(id, { ...data, letters: [...letters, ...data.letters] }, latest);
}

// The person switched automatic email on. Each address still gets one email,
// and a day has a limit, so nobody's inbox or Gmail account suffers.
function allowAuto(data, letter) {
  if (data.outreach?.auto !== true || letter.auto !== true || letter.updated < data.outreach.since)
    throw new Problem("Turn on automatic email first.", 403);
  const sent = data.letters.filter((l) => l.status === "Sent");
  const same = sent.filter((l) => l.to.toLowerCase() === letter.to.toLowerCase() && recently(l, 60));
  if (replies.has(letter.purpose) ? same.length > 2 : same.length)
    throw new Problem("You’ve already written to this address.", 409);
  const most = data.outreach.daily || dailyAuto;
  if (sent.filter((l) => l.auto && recently(l, 1)).length >= most)
    throw new Problem("That’s " + most + " emails today. UpNext continues tomorrow.", 429);
}

// The next thing automatic email has to do: send a written email, or write one
// for a tracked job that prints a contact address.
function nextEmail(data) {
  const { auto, since } = data.outreach || {};
  if (!auto) return null;
  const letter = data.letters.find(
    (l) => l.auto && l.status !== "Sent" && l.updated >= since && l.to && trim(l.subject) && trim(l.body),
  );
  if (letter) return { letter };
  const wrote = new Set(data.letters.map((l) => trim(l.to).toLowerCase()));
  const told = new Set(data.letters.map((l) => l.jobId).filter(Boolean));
  for (const { job, stage, created } of data.tracks) {
    if (created < since || told.has(job.id) || !["Saved", "Preparing", "Applied"].includes(stage)) continue;
    const to = contactEmail(job);
    if (to && !wrote.has(to)) return { job, to };
  }
  return null;
}
// When automatic email can next do something, or null if nothing is waiting.
export function mailDue(store, id) {
  const { data } = store.get(id) || {};
  if (!data || !store.connection(id, "gmail") || !nextEmail(data)) return null;
  const most = data.outreach.daily || dailyAuto;
  const today = data.letters
    .filter((l) => l.status === "Sent" && l.auto && recently(l, 1))
    .map((l) => Date.parse(l.sentAt))
    .sort((a, b) => b - a);
  return today.length < most ? 0 : today[most - 1] + 86_400_000;
}
// Works through automatic email with the app closed.
export async function autoMail(store, id, { make, models, until = Date.now() + 60_000, gap = 5000 } = {}) {
  let sent = 0;
  while (Date.now() < until && mailDue(store, id) === 0) {
    const { data } = store.get(id);
    const { letter, job, to } = nextEmail(data);
    if (job) {
      const doc = store.get(id).documents.find((d) => d.id === data.outreach.document);
      const { subject, body, written } = await writeEmail({
        job: { ...job, hasResume: !!doc },
        ...{ profile: data.profile, purpose: "Application", to, ai: aiFor(store, id), options: models },
      });
      const now = store.get(id);
      const next = nextEmail(now.data);
      if (next?.job?.id !== job.id) continue;
      const draft = {
        ...{ id: randomUUID(), auto: true, status: "Draft", purpose: "Application", to },
        ...{ company: job.company, title: job.title, jobId: job.id, subject, body },
        ...(written ? { written } : {}),
        ...{ doc: doc?.id || "", docName: doc?.name || "", updated: new Date().toISOString() },
      };
      store.save(id, { ...now.data, letters: [draft, ...now.data.letters] }, now.version);
      continue;
    }
    if (sent) await new Promise((resolve) => setTimeout(resolve, gap));
    try {
      const { version } = store.get(id);
      await deliver(store, id, { letterId: letter.id, confirm: true, auto: true, version }, make);
      await store.persist?.();
      sent++;
    } catch (error) {
      // A save from another device wins. An email that can't go out turns back
      // into a draft with the reason on it.
      if (error.retry) throw error;
      const now = store.get(id);
      const problem = error instanceof Problem ? error.message : "Couldn’t send this email.";
      const letters = now.data.letters.map((l) =>
        l.id === letter.id && l.status !== "Sent" ? { ...l, auto: false, problem } : l,
      );
      store.save(id, { ...now.data, letters }, now.version);
    }
  }
  return sent;
}

export async function write(store, id, { job, purpose, doc, to, note, current }, options) {
  const { data } = store.get(id);
  const hasResume = !!doc && !!store.file(id, doc);
  if (!kinds.includes(purpose) || !trim(job?.company)) throw new Problem("Enter the company first.");
  const ai = aiFor(store, id);
  const text = (value, max) => trim(value).slice(0, max);
  const request = text(note, 600);
  if (current && !ai) throw new Problem("Add an AI key to change emails with a request.", 422);
  if (current && (!request || !trim(current.body))) throw new Problem("Say what to change.");
  const result = await writeEmail({
    job: { ...job, hasResume },
    profile: data.profile,
    purpose,
    to: address(to) ? to : "",
    earlier: replies.has(purpose) && address(to) ? lastSent(data, to) : undefined,
    note: request,
    current: current && { subject: text(current.subject, 240), body: text(current.body, 8000) },
    ai,
    options,
  });
  if (current && !result.written)
    throw new Problem((result.problem || "The AI didn’t answer.") + " Your email hasn’t changed.", 422);
  return result;
}
export async function assist(store, id, { job }, options) {
  const ai = aiFor(store, id);
  if (!ai) throw new Problem("Connect an AI key first.", 422);
  return { text: await explainFit({ job: job || {}, profile: store.get(id).data.profile, ai, options }) };
}
