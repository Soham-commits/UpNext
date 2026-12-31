import { createTransport } from "nodemailer";
import { randomUUID } from "node:crypto";
import { Problem } from "./sources.js";
import { aiFor, checkKey } from "./ai.js";
import { explainFit, writeEmail } from "./writer.js";
import { hash } from "./store.js";
import { trim, applyNotice, notice } from "../src/app/domain.js";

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
  if (!store.reserve(id, signature))
    throw new Problem(
      "This message was sent or may still be in transit. Check your Sent folder before taking any further action.",
      409,
    );
  await store.persist?.();
  const mail = make(email, trim(password).replaceAll(" ", ""));
  try {
    await mail.sendMail({
      from: email,
      to: letter.to,
      subject: letter.subject,
      text: letter.body,
      attachments: doc
        ? [{ filename: doc.name, content: Buffer.from(doc.content), contentType: doc.type }]
        : [],
    });
  } catch (e) {
    if (["EAUTH", "EENVELOPE", "EDNS"].includes(e.code) || e.responseCode >= 400) {
      store.release(id, signature);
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
  const sent = { ...letter, status: "Sent", from: email, sentAt: new Date().toISOString() };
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
export async function draftEmails(store, id, { contacts = [], version }, options) {
  const { data, version: latest } = store.get(id);
  if (version !== latest) throw new Problem("Your workspace changed. Try again.", 409);
  if (!Array.isArray(contacts) || !contacts.length || contacts.length > 10)
    throw new Problem("Add up to 10 people at a time.");
  const wrote = new Set(data.letters.map((l) => trim(l.to).toLowerCase()).filter(Boolean));
  const doc = data.outreach?.document;
  const file = store.get(id).documents.find((d) => d.id === doc);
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
    fresh.map(async ({ to, job }) => {
      const { subject, body } = await writeEmail({
        job: { ...job, hasResume: !!file },
        profile: data.profile,
        purpose: "Inquiry",
        ai,
        options,
      });
      return {
        id: randomUUID(),
        auto: true,
        status: "Draft",
        purpose: "Inquiry",
        to,
        company: job.company,
        title: job.title,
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
  if (data.outreach?.auto !== true || letter.auto !== true)
    throw new Problem("Turn on automatic email first.", 403);
  const sent = data.letters.filter((l) => l.status === "Sent");
  if (sent.some((l) => l.to.toLowerCase() === letter.to.toLowerCase() && recently(l, 60)))
    throw new Problem("You’ve already written to this address.", 409);
  if (sent.filter((l) => l.auto && recently(l, 1)).length >= dailyAuto)
    throw new Problem("That’s " + dailyAuto + " emails today. UpNext continues tomorrow.", 429);
}

export async function write(store, id, { job, purpose, doc }, options) {
  const { data } = store.get(id);
  const hasResume = !!doc && !!store.file(id, doc);
  if (!["Application", "Inquiry", "Follow-up"].includes(purpose) || !trim(job?.company))
    throw new Problem("Enter the company first.");
  return writeEmail({
    job: { ...job, hasResume },
    profile: data.profile,
    purpose,
    ai: aiFor(store, id),
    options,
  });
}
export async function assist(store, id, { job }, options) {
  const ai = aiFor(store, id);
  if (!ai) throw new Problem("Connect an AI key first.", 422);
  return { text: await explainFit({ job: job || {}, profile: store.get(id).data.profile, ai, options }) };
}
