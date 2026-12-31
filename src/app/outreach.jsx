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
import { DocumentSelect, Assist } from "./opportunity.jsx";
import { trim, uid, applicationText, contactEmail, plural } from "./domain.js";
import { api, localDateTime } from "./client.js";

export function Composer({ job, letter, draft }) {
  const getFile = useDownload();
  const { save, saving, mutate, user, documents, data, close } = useApp();
  const gmail = user.connections?.gmail;
  const [stage, go] = useState(
    letter?.status === "Sent" ? "sent" : letter?.auto && letter.to ? "review" : "write",
  );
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
  const target = { ...job, title: form.title, company: form.company };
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
  }[stage];
  return (
    <Modal title={heading} className="wide" close={close} locked={saving}>
      {stage === "write" && (
        <div class="stack">
          <Choices label="Purpose" options={["Inquiry", "Application", "Follow-up"]} {...bind("purpose")} />
          <div class="pair">
            <Field label="Company" placeholder="Company name" maxLength={130} {...bind("company")} />
            <Field
              label="Role or field"
              placeholder="Optional for inquiries"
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
            {trim(form.company) && (form.purpose === "Inquiry" || trim(form.title)) ? (
              <Assist
                job={target}
                task={form.purpose}
                receive={({ subject, body }) =>
                  update({
                    subject:
                      form.purpose === "Follow-up"
                        ? "Following up on the " + form.title + " role"
                        : subject,
                    body,
                  })
                }
              />
            ) : (
              <p class="hint">
                Add the company{form.purpose === "Inquiry" ? "" : " and role"}, and UpNext can write the
                email.
              </p>
            )}
          </div>
          <Field label="Subject" maxLength={240} {...bind("subject")} />
          <Field label="Message" as="textarea" rows={8} maxLength={16000} {...bind("body")} />
          <DocumentSelect {...bind("doc")} />
          <ErrorText>{err}</ErrorText>
          <div class="actions">
            {letter && <IconButton icon={Trash2} label="Delete draft" onClick={() => go("discard")} />}
            <Button kind="outline" disabled={saving} onClick={() => persist(false)}>
              Save draft
            </Button>
            <Button arrow busy={saving} onClick={() => persist(true)}>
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
          <Connections mailOnly />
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
            <p>Sent on {localDateTime(form.sentAt)}</p>
          ) : (
            <>
              <div class="actions">
                <Button kind="outline" icon={PenLine} onClick={back}>
                  Edit draft
                </Button>
                <Copy value={form.body} label="Copy message" />
              </div>
              {gmail ? (
                <Button icon={Send} busy={saving} onClick={send}>
                  Send with Gmail
                </Button>
              ) : (
                <Button arrow onClick={() => go("settings")}>
                  Connect Gmail
                </Button>
              )}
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
  const recent = (id) => data.tracks.find((t) => t.job.id === id)?.created >= since;
  const next = on && data.letters.find((l) => l.auto && ready(l) && (!l.jobId || recent(l.jobId)));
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

function AddPeople() {
  const { mutate, saving, data, user, toast } = useApp();
  const [form, set] = useState({ to: "", company: "", title: "" }),
    [err, error] = useState("");
  const bind = (key) => ({
    value: form[key],
    onValue: (v) => {
      error("");
      set({ ...form, [key]: v });
    },
  });
  const list = [...new Set(form.to.toLowerCase().match(/[^\s,;<>]+@[^\s,;<>]+/g) || [])];
  const guess = list.length === 1 ? companyOf(list[0]) : "";
  const sends = data.outreach?.auto && user.connections?.gmail;
  return (
    <form
      class="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const contacts = list.map((to) => ({
          to,
          title: trim(form.title),
          company: trim(form.company) || companyOf(to),
        }));
        const unknown = contacts.find((c) => !c.company);
        if (!contacts.length) return error("Enter an email address.");
        if (unknown) return error("Add the company for " + unknown.to + ".");
        const before = data.letters.length;
        let count = 0;
        const ok = await mutate(async (user) => {
          try {
            const next = await api("outreach", { contacts, version: user.version });
            count = next.data.letters.length - before;
            return next;
          } catch (e) {
            error(e.message);
            return null;
          }
        });
        if (!ok) return;
        if (!count) return error("You’ve already written to " + (list.length > 1 ? "them" : list[0]) + ".");
        set({ to: "", company: "", title: "" });
        toast(plural(count, "email") + (sends ? " on the way" : " ready to check"));
      }}
    >
      <h2>Write to someone</h2>
      <Field
        label="Email"
        info="Up to 10, separated by commas"
        placeholder="hiring@company.com"
        maxLength={1200}
        {...bind("to")}
      />
      <div class="pair">
        <Field label="Company" placeholder={guess || "Company name"} maxLength={130} {...bind("company")} />
        <Field
          label="Role or field"
          placeholder={data.prefs.role || "Optional"}
          maxLength={200}
          {...bind("title")}
        />
      </div>
      <ErrorText>{err}</ErrorText>
      <div class="actions">
        <Button type="submit" busy={saving} disabled={!list.length} icon={Sparkles}>
          {sends ? "Write and send" : "Write for me"}
        </Button>
      </div>
    </form>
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
            prints a contact address. One email per person, up to 20 a day, while UpNext is open.
          </p>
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
export function GmailDialog() {
  const { user, close, saving } = useApp();
  return (
    <Modal title="Connect Gmail" close={close} locked={saving}>
      <div class="stack">
        <Connections mailOnly />
        {user.connections?.gmail && <Button onClick={close}>Done</Button>}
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
      <Head title="Outreach" description="UpNext writes the email. You choose who gets it.">
        <Button icon={Plus} kind="outline" onClick={() => open({ kind: "compose" })}>
          Write my own
        </Button>
      </Head>
      <div class="columns">
        <div class="stack primary">
          <AddPeople />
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
                      {letter.company} · {letter.problem || letter.status} ·{" "}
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
