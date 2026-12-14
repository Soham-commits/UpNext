import { useState } from "preact/hooks";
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
  FileText,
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
  useApp,
} from "./parts.jsx";
import { Connections } from "./profile.jsx";
import { DocumentSelect, Assist } from "./opportunity.jsx";
import { trim, uid, applicationText } from "./domain.js";
import { api, localDateTime, docLink } from "./client.js";

export function Composer({ job, letter, draft }) {
  const { save, saving, mutate, credentials, documents, data, close } = useApp();
  const [stage, go] = useState(letter?.status === "Sent" ? "sent" : "write");
  const [saved, setSaved] = useState(!!letter),
    [err, error] = useState(""),
    [accepted, accept] = useState(false);
  const [form, set] = useState(() => ({
    id: uid(),
    company: job?.company || "",
    title: job?.title || "",
    jobId: job?.id,
    example: !!job?.example,
    purpose: job ? "Application" : "Inquiry",
    to: "",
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
    accept(false);
  }
  const attachment = documents.find((d) => d.id === form.doc);
  const target = { ...job, title: form.title, company: form.company };
  function back() {
    go("write");
    error("");
    accept(false);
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
    if (review && form.example) return error("Example roles are for practice only.");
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
    if (!accepted || saving || !saved || stage !== "review") return;
    error("");
    const ok = await mutate(async (user) => {
      const current = user.data.letters.find((letter) => letter.id === form.id);
      if (!current || JSON.stringify(current) !== JSON.stringify(form)) {
        error("The draft changed on another device. Close this window and review the latest draft.");
        accept(false);
        return null;
      }
      try {
        return await api("deliver", {
          version: user.version,
          letterId: form.id,
          confirm: true,
          email: credentials.email,
          password: credentials.password,
        });
      } catch (e) {
        error(e.message);
        accept(false);
        return null;
      }
    }, "Message sent with Gmail");
    if (ok) close();
  }
  function makeTemplate() {
    if (!trim(form.company)) return error("Enter a company name first.");
    if (form.purpose === "Application" && !trim(form.title)) return error("Add a job title first.");
    if (form.purpose === "Follow-up") {
      if (!trim(form.title)) return error("Add the role first.");
      update({
        subject: "Following up on " + form.title,
        body: [
          "Hello " + form.company + " team,",
          "I’m following up about the " +
            form.title +
            " role. I’m still interested and would appreciate an update on the timeline or next steps.",
          "Thank you,\n" + data.profile.name,
        ].join("\n\n"),
      });
    } else update(applicationText(target, data.profile, form.purpose === "Inquiry"));
    go("write");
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
    settings: "Use Gmail",
    replace: "Replace the draft?",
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
            <Button
              kind="outline sm"
              icon={FileText}
              onClick={() => {
                if (form.purpose === "Follow-up") {
                  if (!trim(form.company) || !trim(form.title))
                    return error("Enter the company and role first.");
                  if (form.body || form.subject) return go("replace");
                }
                if (form.body || form.subject) go("replace");
                else makeTemplate();
              }}
            >
              Use a template
            </Button>
            {form.purpose !== "Follow-up" && (
              <Assist
                job={target}
                task={form.purpose === "Inquiry" ? "inquiry" : "draft"}
                receive={(body) => update({ body })}
              />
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
      {stage === "replace" && (
        <div class="stack">
          <p>The template will replace your current subject and message.</p>
          <ErrorText>{err}</ErrorText>
          <div class="actions">
            <Button kind="outline" onClick={back}>
              Cancel
            </Button>
            <Button onClick={makeTemplate}>Replace text</Button>
          </div>
        </div>
      )}
      {stage === "settings" && (
        <div class="stack">
          <Button kind="outline" icon={ArrowLeft} onClick={() => go("review")}>
            Back to review
          </Button>
          <Connections mailOnly done={() => go("review")} />
        </div>
      )}
      {(stage === "review" || stage === "sent") && (
        <div class="stack">
          <div class="panel stack compact">
            {(stage === "sent" || credentials.email) && (
              <p class="hint">From　{form.from || credentials.email}</p>
            )}
            <p>To　{form.to}</p>
            <h3>{form.subject}</h3>
            <p class="prose">{form.body}</p>
            <p class="hint">
              <Paperclip />
              {form.docName || "No attachment"}
            </p>
            {attachment && (
              <a class="text-link" href={docLink(attachment.id)}>
                <Download />
                Download attachment
              </a>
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
              {credentials.email && credentials.password ? (
                <>
                  <CheckField checked={accepted} onChange={accept}>
                    I’ve checked the recipient, message and attachment.
                  </CheckField>
                  <Button icon={Send} disabled={!accepted} busy={saving} onClick={send}>
                    Send with Gmail
                  </Button>
                </>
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
export function Outreach() {
  const { data, open } = useApp(),
    [filter, choose] = useState("All");
  const letters = data.letters.filter((l) => filter === "All" || filter === l.status);
  return (
    <>
      <Head title="Outreach" description="Ask about openings, apply by email or follow up.">
        <Button icon={Plus} onClick={() => open({ kind: "compose" })}>
          New email
        </Button>
      </Head>
      <div class="columns">
        <div class="stack primary">
          <div class="segment">
            {["All", "Draft", "Sent"].map((s) => (
              <button key={s} aria-pressed={filter === s} onClick={() => choose(s)}>
                {s === "Draft" ? "Drafts" : s}
              </button>
            ))}
          </div>
          {letters.length ? (
            <div class="panel list-panel">
              {letters.map((letter) => (
                <button
                  key={letter.id}
                  class="option-row"
                  onClick={() => open({ kind: "compose", letter })}
                >
                  {letter.status === "Sent" ? <Send /> : <Mail />}
                  <span>
                    {letter.subject}
                    <small>
                      {letter.company} · {letter.status} · {localDateTime(letter.sentAt || letter.updated)}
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
              action={
                <Button kind="outline" onClick={() => open({ kind: "compose" })}>
                  Write an inquiry
                </Button>
              }
            >
              Contact a company even if there isn’t a role posted. Review the address and message before
              sending.
            </Empty>
          )}
        </div>
        <aside class="rail">
          <section class="panel stack">
            <h3>Sending options</h3>
            <p class="hint">
              Draft a message without connecting anything. Use your email app or connect Gmail to send from
              UpNext.
            </p>
            <a class="text-link" href="#profile/settings">
              Email settings <ArrowRight />
            </a>
          </section>
        </aside>
      </div>
    </>
  );
}
