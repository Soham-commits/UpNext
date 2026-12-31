import { useEffect, useRef, useState } from "preact/hooks";
import {
  Mail,
  Send,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  PenLine,
  Download,
  Trash2,
  Paperclip,
  ChevronRight,
  Sparkles,
  CircleCheck,
  Circle,
  LoaderCircle,
  Reply,
  Undo2,
} from "lucide-preact";
import {
  Button,
  IconButton,
  Head,
  Empty,
  Modal,
  ErrorText,
  Field,
  Copy,
  Choices,
  CheckField,
  useDownload,
  useApp,
} from "./parts.jsx";
import { Connections } from "./profile.jsx";
import { DocumentSelect } from "./opportunity.jsx";
import {
  trim,
  uid,
  applicationText,
  contactEmail,
  dateText,
  emailKinds,
  followUps,
  plural,
} from "./domain.js";
import { api, localDateTime } from "./client.js";
import { hosted } from "./environment.js";

const tweaks = ["Shorter", "Friendlier", "More formal", "New subject"];
// The person says what to change. UpNext's AI changes it.
function Rewrite({ run, busy, undo }) {
  const [note, set] = useState("");
  async function submit(text) {
    if (busy || !trim(text)) return;
    if (await run(trim(text))) set("");
  }
  return (
    <section class="rewrite stack compact">
      <Field
        as="textarea"
        rows={2}
        maxLength={600}
        label="Ask for a change"
        placeholder="Mention my final-year project, and ask for a short call"
        value={note}
        onValue={set}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit(note);
          }
        }}
      />
      <div class="rewrite-actions">
        <div class="tweaks">
          {tweaks.map((text) => (
            <button key={text} type="button" disabled={busy} onClick={() => submit(text)}>
              {text}
            </button>
          ))}
        </div>
        {undo && (
          <button type="button" class="text-link" disabled={busy} onClick={undo}>
            <Undo2 />
            Undo
          </button>
        )}
        <Button kind="sm" icon={Sparkles} busy={busy} disabled={!trim(note)} onClick={() => submit(note)}>
          Change it
        </Button>
      </div>
    </section>
  );
}

export function Composer({ job, letter, draft }) {
  const getFile = useDownload();
  const { save, saving, mutate, user, documents, data, close } = useApp();
  const { gmail, ai } = user.connections || {};
  const [stage, go] = useState(
    letter?.status === "Sent" ? "sent" : letter?.auto && letter.to ? "review" : "write",
  );
  const [writing, setWriting] = useState(false),
    [previous, remember] = useState(null);
  const [saved, setSaved] = useState(!!letter),
    [err, error] = useState("");
  const [form, set] = useState(() => ({
    id: uid(),
    company: job?.company || "",
    title: job?.title || "",
    jobId: job?.id,
    purpose: job ? "Application" : "Inquiry",
    to: job ? contactEmail(job) : "",
    subject: "",
    body: "",
    status: "Draft",
    doc: job ? documents[0]?.id || "" : "",
    ...(job ? applicationText(job, data.profile) : {}),
    ...draft,
    ...letter,
  }));
  const bind = (key) => ({ value: form[key], onValue: (v) => update({ [key]: v }) });
  function update(change) {
    error("");
    set({ ...form, ...change });
    setSaved(false);
  }
  const attachment = documents.find((d) => d.id === form.doc);
  const latest = useRef(form);
  latest.current = form;
  // Store the change while the email is under review, so what is sent is
  // always what is on the screen.
  async function change(next) {
    if (stage !== "review") {
      update(next);
      return true;
    }
    const record = { ...form, ...next, updated: new Date().toISOString() };
    const ok = await save((d) => {
      if (d.letters.find((l) => l.id === form.id)?.status === "Sent")
        throw Error("This message was already sent.");
      return { ...d, letters: d.letters.map((l) => (l.id === form.id ? record : l)) };
    });
    if (ok) set(record);
    return ok;
  }
  async function compose(note = "") {
    if (writing) return false;
    const started = form;
    setWriting(true);
    error("");
    try {
      const { subject, body, written, problem } = await api("write", {
        job: {
          ...{ title: form.title, company: form.company },
          ...(job ? { location: job.location, description: job.description, skills: job.skills } : {}),
        },
        ...{ purpose: form.purpose, doc: form.doc, to: trim(form.to) },
        ...(note ? { note, current: { subject: form.subject, body: form.body } } : {}),
      });
      // Someone who started typing keeps what they typed.
      if (latest.current !== started) return false;
      const done = await change({ subject, body, written: !!written, plain: problem || "" });
      if (done && note) remember({ subject: started.subject, body: started.body });
      return done;
    } catch (e) {
      error(e.message);
      return false;
    } finally {
      setWriting(false);
    }
  }
  useEffect(() => {
    if (ai && job && !letter && !draft) compose();
  }, []);
  const rewrite = ai && (
    <Rewrite
      run={compose}
      busy={writing || saving}
      undo={previous && (() => change(previous).then((ok) => ok && remember(null)))}
    />
  );
  function back() {
    go("write");
    error("");
  }
  function validate() {
    if (!trim(form.company)) return "Enter the company name.";
    if (form.purpose === "Application" && !trim(form.title)) return "Add the role for this application.";
    if (!trim(form.subject) || !trim(form.body)) return "Enter a subject and a message.";
    if (form.doc && !attachment) return "Choose a different document. This file has been removed.";
    return "";
  }
  async function persist(review) {
    const issue = validate();
    if (issue) return error(issue);
    const record = {
      ...form,
      updated: new Date().toISOString(),
      to: trim(form.to),
      docName: attachment?.name || "",
    };
    if (review && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(record.to))
      return error("Enter one recipient email address before review.");
    const ok = await save(
      (d) => {
        const prev = d.letters.find((l) => l.id === form.id);
        if (prev?.status === "Sent") throw Error("This message was already sent.");
        return { ...d, letters: [record, ...d.letters.filter((l) => l.id !== form.id)] };
      },
      review ? "" : "Draft saved",
    );
    if (ok) {
      setSaved(true);
      set(record);
      error("");
      if (review) go("review");
      else close();
    }
  }
  async function send() {
    if (saving || !saved || stage !== "review") return;
    error("");
    const ok = await mutate(async (user) => {
      const current = user.data.letters.find((letter) => letter.id === form.id);
      const same = (key) => (current?.[key] || "") === (form[key] || "");
      if (!current || !["to", "subject", "body", "doc"].every(same)) {
        error("The draft changed on another device. Close this window and review the latest draft.");
        return null;
      }
      try {
        return await api("deliver", {
          version: user.version,
          letterId: form.id,
          confirm: true,
        });
      } catch (e) {
        error(e.message);
        return null;
      }
    }, "Message sent with Gmail");
    if (ok) close();
  }
  const mailto =
    "mailto:" +
    encodeURIComponent(form.to) +
    "?subject=" +
    encodeURIComponent(form.subject) +
    "&body=" +
    encodeURIComponent(form.body);
  const heading = {
    write: "Write an email",
    sent: "Sent email",
    review: "Review email",
    discard: "Delete draft?",
    settings: "Connect Gmail",
    ai: "Add an AI key",
  }[stage];
  return (
    <Modal title={heading} className="wide" close={close} locked={saving}>
      {stage === "write" && (
        <div class="stack">
          <Choices label="Kind of email" options={emailKinds} {...bind("purpose")} />
          <div class="pair">
            <Field label="Company" placeholder="Company name" maxLength={130} {...bind("company")} />
            <Field
              label="Role or field"
              placeholder={form.purpose === "Application" ? "Role name" : "Optional"}
              maxLength={200}
              {...bind("title")}
            />
          </div>
          <Field
            label="Recipient"
            info="Check the official contact"
            type="email"
            placeholder="name@company.com"
            maxLength={220}
            {...bind("to")}
          />
          <div class="actions">
            {trim(form.company) ? (
              <button type="button" class="text-link" disabled={writing} onClick={() => compose()}>
                {writing ? <LoaderCircle class="spin" /> : <Sparkles />}
                {writing ? "Writing…" : ai ? "Write it for me" : "Start from a draft"}
              </button>
            ) : (
              <p class="hint">Add the company, and UpNext can write the email.</p>
            )}
          </div>
          <Field label="Subject" maxLength={240} {...bind("subject")} />
          <Field label="Message" as="textarea" rows={8} maxLength={16000} {...bind("body")} />
          {form.body && rewrite}
          {!ai && (
            <p class="hint">
              With an AI key, UpNext writes the subject and message from the posting and your profile, and
              changes them when you ask.{" "}
              <button type="button" class="text-link" onClick={() => go("ai")}>
                Add a free key <ArrowRight />
              </button>
            </p>
          )}
          <DocumentSelect {...bind("doc")} />
          <ErrorText>{err}</ErrorText>
          <div class="actions">
            {letter && <IconButton icon={Trash2} label="Delete draft" onClick={() => go("discard")} />}
            <Button kind="outline" disabled={saving || writing} onClick={() => persist(false)}>
              Save draft
            </Button>
            <Button arrow busy={saving} disabled={writing} onClick={() => persist(true)}>
              Review email
            </Button>
          </div>
        </div>
      )}
      {stage === "discard" && (
        <div class="stack">
          <p>This removes the saved email draft for {form.company}.</p>
          <div class="actions">
            <Button kind="outline" onClick={back}>
              Keep draft
            </Button>
            <Button
              kind="danger"
              onClick={async () => {
                if (
                  await save(
                    (d) => ({
                      ...d,
                      letters: d.letters.filter((l) => l.id !== form.id || l.status === "Sent"),
                    }),
                    "Draft removed",
                  )
                )
                  close();
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      )}
      {stage === "settings" && (
        <div class="stack">
          <Button kind="outline" icon={ArrowLeft} onClick={() => go("review")}>
            Back to review
          </Button>
          <Connections only="gmail" />
        </div>
      )}
      {stage === "ai" && (
        <div class="stack">
          <Button kind="outline" icon={ArrowLeft} onClick={back}>
            Back to email
          </Button>
          <Connections only="ai" />
        </div>
      )}
      {(stage === "review" || stage === "sent") && (
        <div class="stack">
          <div class="panel stack compact">
            {(stage === "sent" || gmail) && <p class="hint">From　{form.from || gmail}</p>}
            <p>To　{form.to}</p>
            <h3>{form.subject}</h3>
            <p class="prose">{form.body}</p>
            <p class="hint">
              <Paperclip />
              {form.docName || "No attachment"}
            </p>
            {attachment && (
              <button type="button" class="text-link" onClick={() => getFile(attachment.id)}>
                <Download />
                Download attachment
              </button>
            )}
          </div>
          {stage === "sent" ? (
            <p>
              Sent on {localDateTime(form.sentAt)}
              {form.replied ? " · They replied" : ""}
            </p>
          ) : (
            <>
              {form.plain && (
                <p class="match verify">
                  <Circle />
                  <span>This is the plain version. {form.plain}</span>
                </p>
              )}
              {rewrite}
              <div class="actions">
                {letter && <IconButton icon={Trash2} label="Delete draft" onClick={() => go("discard")} />}
                <Button kind="outline" icon={PenLine} onClick={back}>
                  Edit draft
                </Button>
                <Copy value={form.body} label="Copy message" />
                {gmail ? (
                  <Button icon={Send} busy={saving} disabled={writing} onClick={send}>
                    Send with Gmail
                  </Button>
                ) : (
                  <Button arrow onClick={() => go("settings")}>
                    Connect Gmail
                  </Button>
                )}
              </div>
              <ErrorText>{err}</ErrorText>
              <a class="text-link" href={mailto}>
                Open in my email app <ArrowUpRight />
              </a>
              <p class="hint">
                Your email app opens a separate draft. Attach any files there yourself. UpNext keeps this as
                a draft until it can verify delivery through Gmail.
              </p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
const ready = (l) => l.status !== "Sent" && l.to && trim(l.subject) && trim(l.body);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freemail =
  /^(?:gmail|googlemail|yahoo|outlook|hotmail|live|icloud|proton(?:mail)?|rediffmail|zoho|aol)\./;
// "asha@fold-press.co.in" works at Fold press. A Gmail address says nothing.
function companyOf(email) {
  const domain = email.split("@")[1] || "";
  if (!domain || freemail.test(domain)) return "";
  const name = domain
    .replace(/^(?:mail|careers?|jobs?|hr)\./, "")
    .split(".")[0]
    .replace(/-/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

async function sendOne(app, letter, auto) {
  let problem = "";
  const ok = await app.mutate(async (user) => {
    try {
      return await api("deliver", { version: user.version, letterId: letter.id, confirm: true, auto });
    } catch (e) {
      problem = e.message || "Couldn’t send this email.";
      return null;
    }
  });
  return ok ? "" : problem || "Couldn’t send this email.";
}

// While automatic email is on, a job that prints a contact address gets one
// personal email. Anything that fails turns back into a draft to look at.
export function AutoEmail() {
  const app = useApp();
  const { data, user, documents, dialog, saving, save, toast } = app;
  const { auto, since } = data.outreach || {};
  const on = auto && !!user.connections?.gmail;
  const working = useRef(false),
    held = useRef(false);
  const wrote = new Set(data.letters.map((l) => l.to?.toLowerCase()));
  const told = new Set(data.letters.map((l) => l.jobId).filter(Boolean));
  // Drafts from before the switch was on stay drafts.
  const next = on && data.letters.find((l) => l.auto && ready(l) && l.updated >= since);
  const unwritten =
    on &&
    data.tracks.find((t) => {
      if (t.created < since || told.has(t.job.id) || !["Saved", "Preparing", "Applied"].includes(t.stage))
        return false;
      const to = contactEmail(t.job);
      return to && !wrote.has(to);
    })?.job;
  const task = next ? next.id : unwritten ? "write-" + unwritten.id : "";
  useEffect(() => {
    if (!task || dialog || saving || working.current || held.current) return;
    const timer = setTimeout(async () => {
      if (document.hidden || document.querySelector("dialog[open]")) return;
      working.current = true;
      try {
        if (!next) {
          // Write outside the save queue, so swiping never waits for it.
          const { title, company, location, description } = unwritten;
          const { subject, body } = await api("write", {
            job: { title, company, location, description },
            to: contactEmail(unwritten),
            purpose: "Application",
            doc: data.outreach.document,
          });
          const doc = documents.find((d) => d.id === data.outreach.document);
          const to = contactEmail(unwritten);
          await save((d) =>
            d.letters.some((l) => l.jobId === unwritten.id || l.to === to)
              ? d
              : {
                  ...d,
                  letters: [
                    {
                      ...{ id: uid(), auto: true, status: "Draft", purpose: "Application" },
                      ...{ to, company, title, jobId: unwritten.id, subject, body },
                      ...{ doc: doc?.id || "", docName: doc?.name || "" },
                      updated: new Date().toISOString(),
                    },
                    ...d.letters,
                  ],
                },
          );
          return;
        }
        const problem = await sendOne(app, next, true);
        if (!problem) toast("Emailed " + next.company);
        else if (/ emails today/.test(problem)) held.current = true;
        else
          await save((d) => ({
            ...d,
            letters: d.letters.map((l) => (l.id === next.id ? { ...l, auto: false, problem } : l)),
          }));
      } catch {
        held.current = true;
      } finally {
        working.current = false;
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [task, !!dialog, saving]);
  return null;
}

function NewEmail() {
  const { mutate, saving, data, user, toast, open } = useApp();
  const { gmail, ai } = user.connections || {};
  const empty = { to: "", company: "", title: "", note: "" };
  const [purpose, pick] = useState("Inquiry"),
    [form, set] = useState(empty),
    [err, error] = useState("");
  const bind = (key) => ({
    value: form[key],
    onValue: (v) => {
      error("");
      set({ ...form, [key]: v });
    },
  });
  const list = [...new Set(form.to.toLowerCase().match(/[^\s,;<>]+@[^\s,;<>]+/g) || [])];
  const known = (to) =>
    companyOf(to) || data.letters.find((l) => l.to?.toLowerCase() === to && l.company)?.company || "";
  const guess = list.length === 1 ? known(list[0]) : "";
  // A Gmail address doesn't say where someone works, so ask only then.
  const unclear = list.some((to) => /@[^.]+\.[a-z]{2}/.test(to) && !known(to));
  const sends = data.outreach?.auto && gmail;
  const company = (
    <Field label="Company" placeholder={guess || "Company name"} maxLength={130} {...bind("company")} />
  );
  const role = (
    <Field
      label="Role or field"
      placeholder={data.prefs.role || "Optional"}
      maxLength={200}
      {...bind("title")}
    />
  );
  async function submit(e) {
    e.preventDefault();
    const contacts = list.map((to) => ({
      to,
      title: trim(form.title),
      company: trim(form.company) || known(to),
    }));
    const unknown = contacts.find((c) => !c.company);
    if (!contacts.length) return error("Enter an email address.");
    if (unknown) return error("Add the company for " + unknown.to + ".");
    const before = new Set(data.letters.map((l) => l.id));
    let made = [];
    const ok = await mutate(async (user) => {
      try {
        const next = await api("outreach", {
          ...{ contacts, purpose, version: user.version },
          ...(trim(form.note) ? { note: trim(form.note) } : {}),
        });
        made = next.data.letters.filter((l) => !before.has(l.id));
        return next;
      } catch (e) {
        error(e.message);
        return null;
      }
    });
    if (!ok) return;
    if (!made.length)
      return error(
        `You’ve already written to ${list.length > 1 ? "them" : list[0]}. Choose “Follow up” to write again.`,
      );
    set(empty);
    if (made.length === 1 && !sends) open({ kind: "compose", letter: made[0] });
    else toast(plural(made.length, "email") + (sends ? " on the way" : " ready to check"));
  }
  return (
    <form class="panel stack" onSubmit={submit}>
      <Choices label="What kind of email?" options={emailKinds} value={purpose} onValue={pick} />
      <Field
        label="Their email address"
        info="Up to 10, separated by commas"
        inputMode="email"
        autoCapitalize="none"
        placeholder="hiring@company.com"
        maxLength={1200}
        {...bind("to")}
      />
      {ai ? (
        <>
          {unclear && company}
          <details class="disclosure">
            <summary>
              Add details, if you like <ChevronRight />
            </summary>
            <div class="stack compact">
              <div class="pair">
                {!unclear && company}
                {role}
              </div>
              <Field
                as="textarea"
                rows={2}
                label="Anything to mention?"
                placeholder="We met at the campus drive in March"
                maxLength={600}
                {...bind("note")}
              />
            </div>
          </details>
        </>
      ) : (
        <div class="pair">
          {company}
          {role}
        </div>
      )}
      <ErrorText>{err}</ErrorText>
      <div class="actions">
        <Button type="submit" busy={saving} disabled={!list.length} icon={ai ? Sparkles : PenLine}>
          {sends ? "Write and send" : ai ? "Write my email" : "Start a draft"}
        </Button>
      </div>
    </form>
  );
}

// What each connection takes off the person's hands, and what is missing.
function Autopilot() {
  const { user, open } = useApp();
  const { gmail, ai } = user.connections || {};
  if (gmail && ai) return null;
  const steps = [
    [ai, "ai", "AI key", "writes the subject and message, and changes them when you ask", "Add a free key"],
    [gmail, "gmail", "Gmail", "sends from your own address with your résumé attached", "Connect Gmail"],
  ];
  return (
    <section class="panel stack">
      <h2>{gmail || ai ? "One step left to automate this page" : "You’re writing emails by hand"}</h2>
      {steps.map(([done, kind, name, does, action]) => (
        <div class="split setup-step" key={kind}>
          <p class={"match" + (done ? "" : " verify")}>
            {done ? <CircleCheck /> : <Circle />}
            <span>
              <strong>{name}</strong> {does}.
            </span>
          </p>
          {!done && (
            <Button kind="outline sm" onClick={() => open({ kind })}>
              {action}
            </Button>
          )}
        </div>
      ))}
      <p class="hint">
        Until then, UpNext starts a plain draft from your profile. You finish it and send it yourself.
      </p>
    </section>
  );
}

function FollowUps() {
  const { data, save, saving, mutate, open, toast } = useApp();
  const [writing, setWriting] = useState("");
  const due = followUps(data.letters).slice(0, 5);
  if (!due.length) return null;
  async function follow(letter) {
    setWriting(letter.id);
    let made;
    await mutate(async (user) => {
      try {
        const { to, company, title } = letter;
        const next = await api("outreach", {
          contacts: [{ to, company, title }],
          ...{ purpose: "Follow-up", version: user.version },
        });
        made = next.data.letters.find((l) => l.purpose === "Follow-up" && l.to === to.toLowerCase());
        return next;
      } catch (e) {
        toast(e.message, true);
        return null;
      }
    });
    setWriting("");
    if (made && !(data.outreach?.auto && made.auto)) open({ kind: "compose", letter: made });
  }
  return (
    <section class="panel stack">
      <h2>No reply yet?</h2>
      {due.map((letter) => (
        <div class="split setup-step" key={letter.id}>
          <p>
            <strong>{letter.company}</strong>
            <small>
              {letter.to} · {dateText(letter.sentAt)}
            </small>
          </p>
          <div class="actions">
            <Button
              kind="outline sm"
              disabled={saving}
              onClick={() =>
                save(
                  (d) => ({
                    ...d,
                    letters: d.letters.map((l) => (l.id === letter.id ? { ...l, replied: true } : l)),
                  }),
                  "Marked as replied",
                )
              }
            >
              They replied
            </Button>
            <Button
              kind="sm"
              icon={Reply}
              disabled={saving}
              busy={writing === letter.id}
              onClick={() => follow(letter)}
            >
              Write follow-up
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}

function AutoEmailSettings() {
  const { data, documents, user, save, saving, open } = useApp();
  const gmail = user.connections?.gmail;
  const on = !!data.outreach?.auto && !!gmail;
  const doc = data.outreach?.document ?? documents[0]?.id ?? "";
  const change = (next, message) =>
    save(
      (d) => ({
        ...d,
        outreach: { document: doc, since: new Date().toISOString(), auto: false, ...d.outreach, ...next },
      }),
      message,
    );
  return (
    <section class="panel stack">
      <h3>Automatic email</h3>
      {gmail ? (
        <>
          <p class="match">
            <CircleCheck />
            <span>{gmail}</span>
          </p>
          <CheckField
            checked={on}
            disabled={saving}
            onChange={(auto) =>
              change(
                { auto, since: new Date().toISOString() },
                auto ? "Automatic email is on" : "Automatic email is off",
              )
            }
          >
            Write and send emails without asking me
          </CheckField>
          <p class="hint">
            Goes to people you add here, and to jobs you save or apply to from now on when the posting
            prints a contact address. One email per person.{" "}
            {hosted
              ? "It keeps going with the app closed."
              : "It keeps going while UpNext runs on this computer."}
          </p>
          <Field
            label="Emails a day"
            value={String(data.outreach?.daily || 20)}
            onValue={(n) => change({ daily: Number(n) })}
            options={["10", "20", "50", "100"].map((n) => [n, "Up to " + n])}
            info="Gmail can flag sudden large numbers"
          />
          <Field
            label="Résumé to attach"
            value={doc}
            onValue={(document) => change({ document })}
            options={[["", "No attachment"], ...documents.map((d) => [d.id, d.name])]}
          />
        </>
      ) : (
        <>
          <p class="hint">Connect Gmail once and UpNext can write and send these emails for you.</p>
          <Button onClick={() => open({ kind: "gmail" })} arrow>
            Connect Gmail
          </Button>
        </>
      )}
      <a class="text-link" href="#profile/settings">
        Connections <ArrowRight />
      </a>
    </section>
  );
}
export function ConnectDialog({ kind }) {
  const { user, close, saving } = useApp();
  return (
    <Modal title={kind === "ai" ? "Add an AI key" : "Connect Gmail"} close={close} locked={saving}>
      <div class="stack">
        <Connections only={kind} />
        {user.connections?.[kind] && <Button onClick={close}>Done</Button>}
      </div>
    </Modal>
  );
}

export function Outreach() {
  const app = useApp();
  const { data, user, open, toast } = app;
  const [filter, choose] = useState("All"),
    [progress, sending] = useState("");
  const letters = data.letters.filter((l) => filter === "All" || filter === l.status);
  const drafts = data.letters.filter(ready).slice(0, 10);
  async function sendAll() {
    let sent = 0;
    for (const letter of drafts) {
      sending(`Sending ${sent + 1} of ${drafts.length}`);
      const problem = await sendOne(app, letter, false);
      if (problem) {
        toast(letter.company + ": " + problem, true);
        break;
      }
      if (++sent < drafts.length) await wait(5500);
    }
    sending("");
    if (sent === drafts.length) toast(plural(sent, "email") + " sent");
  }
  return (
    <>
      <Head title="Outreach" description="Pick the kind of email and who gets it. UpNext writes the rest.">
        <Button icon={Plus} kind="outline" onClick={() => open({ kind: "compose" })}>
          Write my own
        </Button>
      </Head>
      <div class="columns">
        <div class="stack primary">
          <Autopilot />
          <NewEmail />
          <FollowUps />
          <div class="split">
            <div class="segment">
              {["All", "Draft", "Sent"].map((s) => (
                <button key={s} aria-pressed={filter === s} onClick={() => choose(s)}>
                  {s === "Draft" ? "Drafts" : s}
                </button>
              ))}
            </div>
            {user.connections?.gmail && (drafts.length > 1 || progress) && (
              <Button kind="outline sm" icon={Send} disabled={!!progress} onClick={sendAll}>
                {progress || `Send all ${drafts.length} drafts`}
              </Button>
            )}
          </div>
          {letters.length ? (
            <div class="panel list-panel">
              {letters.map((letter) => (
                <button
                  key={letter.id}
                  type="button"
                  class="option-row"
                  onClick={() => open({ kind: "compose", letter })}
                >
                  {letter.status === "Sent" ? <Send /> : <Mail />}
                  <span>
                    {letter.subject}
                    <small>
                      {letter.company} · {letter.problem || (letter.replied ? "Replied" : letter.status)} ·{" "}
                      {localDateTime(letter.sentAt || letter.updated)}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          ) : (
            <Empty
              icon={Mail}
              title={
                filter === "Sent"
                  ? "No sent messages"
                  : filter === "Draft"
                    ? "No drafts yet"
                    : "Have a company in mind?"
              }
            >
              Add an address above. UpNext writes a short, personal email from your profile, even if there
              isn’t a role posted.
            </Empty>
          )}
        </div>
        <aside class="rail">
          <AutoEmailSettings />
        </aside>
      </div>
    </>
  );
}
