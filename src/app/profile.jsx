import { useState } from "preact/hooks";
import {
  UserRound,
  SlidersHorizontal,
  FileText,
  FileCheck2,
  ArrowUpRight,
  ArrowLeft,
  PenLine,
  Plus,
  Download,
  Trash2,
  KeyRound,
  Settings2,
  LogOut,
  Compass,
  CircleCheck,
  ChevronRight,
} from "lucide-preact";
import {
  Button,
  IconButton,
  Copy,
  Head,
  OptionRow,
  Modal,
  Field,
  SearchFields,
  Personal,
  Links,
  Upload,
  Sources,
  ErrorText,
  CheckField,
  useDownload,
  useApp,
} from "./parts.jsx";
import {
  commonQuestions,
  trim,
  uid,
  initials,
  searchLabel,
  boards,
  boardPattern,
  maxBoards,
} from "./domain.js";
import { hosted } from "./environment.js";
import { ChangePassphrase } from "./access.jsx";
import { FormHelper } from "./opportunity.jsx";
import { api, cleanProfile, profileError, download, documentBlob, githubData, fillGaps } from "./client.js";
const sections = [
  ["personal", "Personal details", UserRound],
  ["preferences", "Job preferences", SlidersHorizontal],
  ["documents", "Résumés & files", FileText],
  ["answers", "Saved answers", FileCheck2],
  ["settings", "Connections & AI", Settings2],
  ["access", "Access & data", KeyRound],
];
function Basic() {
  const { data, save, saving, documents } = useApp();
  const [form, set] = useState(data.profile),
    [edit, show] = useState(false),
    [err, error] = useState(""),
    [reading, busy] = useState(false),
    [note, info] = useState("");
  const p = data.profile;
  async function lookup() {
    if (profileError({ github: form.github })) return error(profileError({ github: form.github }));
    busy(true);
    error("");
    try {
      set(fillGaps(form, await githubData(form.github)));
      info("Public details added to empty fields. Review before saving.");
    } catch {
      error("Couldn’t read that GitHub profile. You can still keep the link.");
    } finally {
      busy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    const issue = profileError(form);
    if (issue) return error(issue);
    if (
      await save(
        (d) => ({ ...d, profile: { ...cleanProfile(form), answers: d.profile.answers } }),
        "Profile saved",
      )
    )
      show(false);
  }
  const rows = [
    ["Name", p.name],
    ["Email", p.email],
    ["Phone", p.phone],
    ["Location", p.city],
    ["Skills", p.skills],
    ["About you", p.summary],
    ["Work & projects", p.experience],
    ["Education & training", p.education],
    ["Portfolio", p.website],
    ["LinkedIn", p.linkedin],
    ["GitHub", p.github],
  ].filter(([, v]) => v);
  return (
    <>
      <section class="panel stack">
        <div class="split">
          <h2>Personal details</h2>
          <Button
            kind="soft sm"
            icon={rows.length ? PenLine : Plus}
            onClick={() => {
              set(p);
              error("");
              show(true);
            }}
          >
            {rows.length ? "Edit profile" : "Add details"}
          </Button>
        </div>
        {rows.length ? (
          <dl class="profile-list">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd class="prose">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p class="muted">
            Add only what you want to reuse. UpNext can start with a résumé, a public GitHub profile or
            details you enter here.
          </p>
        )}
      </section>
      <section class="panel">
        <OptionRow
          icon={FileText}
          title="Résumés & files"
          body={
            documents.length
              ? documents.map((doc) => doc.name).join(", ")
              : "Upload a résumé and review your details"
          }
          href="#profile/documents"
        />
        <OptionRow
          icon={SlidersHorizontal}
          title="Job preferences"
          body={searchLabel(data.prefs)}
          href="#profile/preferences"
        />
        <OptionRow
          icon={FileCheck2}
          title="Saved answers"
          body="Reuse responses you have reviewed"
          href="#profile/answers"
        />
      </section>
      {edit && (
        <Modal title="Edit profile" className="wide" close={() => show(false)} locked={reading || saving}>
          <form class="stack" onSubmit={submit}>
            <Links profile={form} set={set} />
            {form.github && (
              <Button kind="outline" busy={reading} onClick={lookup}>
                Read public GitHub details
              </Button>
            )}
            {note && <p class="hint">{note}</p>}
            <Personal profile={form} set={set} />
            <ErrorText>{err}</ErrorText>
            <Button type="submit" arrow busy={saving} disabled={reading}>
              Save profile
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Preferences() {
  const { data, save, saving, startSearch, setQ, setFeed } = useApp();
  const [prefs, update] = useState(data.prefs),
    [err, error] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (!prefs.sources.length || prefs.sources.length > maxBoards)
      return error("Choose between one and " + maxBoards + " sources.");
    if (prefs.sources.some((s) => !Object.hasOwn(boards, s) && !boardPattern.test(s)))
      return error("Use a company board name like greenhouse:company.");
    error("");
    const changed = await save(
      (d) => ({
        ...d,
        prefs,
        // Preserve the run history and tracked jobs. The previous shortlist
        // was created under other criteria and isn't a current recommendation.
        routines:
          JSON.stringify(prefs) === JSON.stringify(d.prefs)
            ? d.routines
            : d.routines.map((r) => ({ ...r, results: [] })),
      }),
      "Search preferences saved",
    );
    if (changed && e.submitter?.value === "search") startSearch(prefs);
    else if (changed) {
      setQ(prefs);
      setFeed(null);
    }
  }
  return (
    <form class="panel stack" onSubmit={submit}>
      <h2>Job preferences</h2>
      <p class="hint">
        Choose the roles you want to see. Separate alternatives with commas. Searches and routines only
        narrow these preferences.
      </p>
      <SearchFields value={prefs} set={update} advanced />
      <Sources value={prefs} set={update} />
      <ErrorText>{err}</ErrorText>
      <div class="actions">
        <Button type="submit" busy={saving}>
          Save preferences
        </Button>
        <Button kind="outline" type="submit" value="search" disabled={saving} arrow>
          Save & search
        </Button>
      </div>
    </form>
  );
}
function Documents() {
  const { data, documents, mutate, saving } = useApp();
  const [form, set] = useState(data.profile),
    [upload, select] = useState(null),
    [review, show] = useState(false),
    [reading, busy] = useState(false),
    [err, error] = useState(""),
    [remove, ask] = useState(null);
  const getFile = useDownload();
  async function attach(e) {
    e.preventDefault();
    if (review && profileError(form)) return error(profileError(form));
    const ok = await mutate(async (user) => {
      const docs = await api("documents", upload.document);
      if (!review) return { ...user, documents: docs };
      try {
        return await api(
          "state",
          {
            version: user.version,
            data: { ...user.data, profile: { ...cleanProfile(form), answers: user.data.profile.answers } },
          },
          { method: "PUT" },
        );
      } catch (e) {
        await api("remove-document", { id: docs[0].id });
        throw e;
      }
    }, "Document saved");
    if (ok) {
      select(null);
      show(false);
      error("");
    }
  }
  return (
    <>
      <form class="panel stack" onSubmit={attach}>
        <h2>Résumés & files</h2>
        <p class="hint">
          Choose which document goes with each application. Only attach files you want the recipient to see.
        </p>
        <Upload
          file={upload?.document}
          onBusy={busy}
          onChange={(item) => {
            select(item);
            set(fillGaps(data.profile, item?.fields || {}));
            show(!!item && Object.keys(item.fields).length > 0);
            error("");
          }}
          onError={error}
        />
        {upload && (
          <>
            <p class="hint">{upload.note}</p>
            <CheckField checked={review} onChange={show}>
              Review and update profile details too
            </CheckField>
            {review && (
              <>
                <Links profile={form} set={set} />
                <Personal profile={form} set={set} />
              </>
            )}
            <Button type="submit" busy={saving} disabled={reading}>
              Save document{review ? " & profile" : ""}
            </Button>
          </>
        )}
        <ErrorText>{err}</ErrorText>
        {documents.map((doc) => (
          <div class="file-line" key={doc.id}>
            <FileText />
            <span>
              {doc.name}
              <small>{Math.ceil(doc.size / 1024)} KB</small>
            </span>
            <IconButton icon={Download} label={"Download " + doc.name} onClick={() => getFile(doc.id)} />
            <IconButton icon={Trash2} label={"Delete " + doc.name} onClick={() => ask(doc)} />
          </div>
        ))}
      </form>
      {remove && (
        <Modal title="Delete this document?" close={() => ask(null)}>
          <div class="stack">
            <p>
              {remove.name} will be removed from this workspace. Messages already sent will keep their
              attachments.
            </p>
            <Button
              busy={saving}
              kind="danger"
              onClick={async () => {
                if (
                  await mutate(
                    async (user) => ({
                      ...user,
                      documents: await api("remove-document", { id: remove.id }),
                    }),
                    "Document deleted",
                  )
                )
                  ask(null);
              }}
            >
              Delete document
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Answers() {
  const { data, save, saving } = useApp();
  const [item, set] = useState(null),
    [remove, ask] = useState(null);
  const newAnswer = () => set({ id: uid(), question: "", answer: "" });
  const list = data.profile.answers.filter((a) => !a.id?.startsWith("common-"));
  const saved = Object.fromEntries(data.profile.answers.map((a) => [a.id, a.answer]));
  const [common, edit] = useState(null);
  const city = common?.city ?? data.profile.city ?? "";
  const shown = (id) => common?.[id] ?? saved["common-" + id] ?? "";
  async function saveCommon(e) {
    e.preventDefault();
    const items = commonQuestions
      .map(({ id, question }) => ({ id: "common-" + id, question, answer: trim(shown(id)) }))
      .filter((a) => a.answer);
    const ok = await save(
      (d) => ({
        ...d,
        profile: {
          ...d.profile,
          city: trim(city),
          answers: [...items, ...d.profile.answers.filter((a) => !a.id?.startsWith("common-"))],
        },
      }),
      "Answers saved",
    );
    if (ok) edit(null);
  }
  async function submit(e) {
    e.preventDefault();
    if (!trim(item.question) || !trim(item.answer)) return;
    if (
      await save(
        (d) => ({
          ...d,
          profile: { ...d.profile, answers: [item, ...d.profile.answers.filter((a) => a.id !== item.id)] },
        }),
        "Answer approved and saved",
      )
    )
      set(null);
  }
  return (
    <>
      <section class="panel stack">
        <h2>Common questions</h2>
        <p class="hint">
          Most employers ask these. Answer them once and UpNext can fill them in. Leave out anything you’d
          rather answer yourself.
        </p>
        <form class="stack" onSubmit={saveCommon}>
          <div class="pair">
            <Field
              label="City you live in"
              placeholder="Pune"
              maxLength={100}
              value={city}
              onValue={(value) => edit({ ...common, city: value })}
            />
            {commonQuestions.map((q) => (
              <Field
                key={q.id}
                label={q.question}
                placeholder={q.placeholder}
                maxLength={200}
                value={shown(q.id)}
                onValue={(value) => edit({ ...common, [q.id]: value })}
                options={
                  q.options && [
                    ["", "Ask me each time"],
                    ...q.options.map((o) => (Array.isArray(o) ? o : [o, o])),
                  ]
                }
              />
            ))}
          </div>
          <Button type="submit" busy={saving} disabled={!common}>
            Save answers
          </Button>
        </form>
      </section>
      <section class="panel stack">
        <div class="split">
          <h2>Saved answers</h2>
          <Button kind="soft sm" onClick={newAnswer} icon={Plus}>
            Add answer
          </Button>
        </div>
        <p class="hint">
          Keep answers you’ve reviewed, like when you’re available to start. They’ll appear beside your
          application drafts.
        </p>
        {list.map((a) => (
          <div class="answer-row" key={a.id}>
            <span>
              <strong>{a.question}</strong>
              <p class="prose muted">{a.answer}</p>
            </span>
            <IconButton label="Edit answer" icon={PenLine} onClick={() => set(a)} />
            <IconButton icon={Trash2} label="Delete answer" onClick={() => ask(a)} />
          </div>
        ))}
      </section>
      {item && (
        <Modal title="Review an answer" close={() => set(null)}>
          <form class="stack" onSubmit={submit}>
            <Field
              label="Question"
              placeholder="When can you start?"
              required
              maxLength={300}
              value={item.question}
              onValue={(question) => set({ ...item, question })}
            />
            <Field
              label="Your answer"
              required
              rows={5}
              as="textarea"
              maxLength={3000}
              value={item.answer}
              onValue={(answer) => set({ ...item, answer })}
            />
            <Button type="submit" busy={saving} disabled={!trim(item.question) || !trim(item.answer)}>
              Approve and save
            </Button>
          </form>
        </Modal>
      )}
      {remove && (
        <Modal title="Delete this answer?" close={() => ask(null)}>
          <div class="stack">
            <p>{remove.question}</p>
            <Button
              kind="danger"
              onClick={async () => {
                if (
                  await save(
                    (d) => ({
                      ...d,
                      profile: {
                        ...d.profile,
                        answers: d.profile.answers.filter((a) => a.id !== remove.id),
                      },
                    }),
                    "Answer removed",
                  )
                )
                  ask(null);
              }}
            >
              Delete answer
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Connect({ kind, title, connected, children, action, note, fields }) {
  const { mutate, saving } = useApp();
  const [form, set] = useState({}),
    [err, error] = useState("");
  const run = (path, body, message) =>
    mutate(async () => {
      try {
        return await api(path, { kind, ...body });
      } catch (e) {
        error(e.message);
        return null;
      }
    }, message);
  if (connected)
    return (
      <div class="stack compact">
        <p class="match">
          <CircleCheck />
          <span>
            {title} is connected{connected === true ? "" : " · " + connected}
          </span>
        </p>
        <p class="hint">{note}</p>
        <ErrorText>{err}</ErrorText>
        <div class="actions">
          <Button
            kind="outline sm"
            busy={saving}
            onClick={() => run("disconnect", {}, title + " disconnected")}
          >
            Disconnect
          </Button>
        </div>
      </div>
    );
  return (
    <form
      class="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        error("");
        if (await run("connect", form, title + " connected")) set({});
      }}
    >
      {children}
      {fields.map(({ name, ...field }) => (
        <Field
          key={name}
          autoComplete="off"
          required
          value={form[name] || ""}
          onValue={(value) => {
            error("");
            set({ ...form, [name]: value });
          }}
          {...field}
        />
      ))}
      <p class="hint">{note}</p>
      <ErrorText>{err}</ErrorText>
      <div class="actions">
        <Button type="submit" busy={saving} disabled={fields.some((f) => !trim(form[f.name]))}>
          {action}
        </Button>
      </div>
    </form>
  );
}
export function Connections({ only }) {
  const { user } = useApp();
  const { gmail, ai, shared } = user.connections || {};
  if (!window.isSecureContext)
    return (
      <div class="panel">
        <h2>Secure connection required</h2>
        <p>Use HTTPS or localhost to connect email or AI.</p>
      </div>
    );
  const kept = hosted
    ? "It’s saved encrypted with your profile, never shown again, and removed when you disconnect."
    : "It’s saved on this computer with your profile, never shown again, and removed when you disconnect.";
  const mail = (
    <Connect
      kind="gmail"
      title="Gmail"
      connected={gmail}
      action="Check and connect"
      note={gmail ? "UpNext only uses it to send your emails." : kept}
      fields={[
        { name: "email", label: "Gmail address", type: "email", placeholder: "you@gmail.com" },
        {
          name: "password",
          label: "Google app password",
          type: "password",
          placeholder: "16 letters",
          autoComplete: "new-password",
        },
      ]}
    >
      <p>
        Google gives UpNext its own 16-letter password, so you never share your normal one. It takes a
        minute.
      </p>
      <ol class="connect-steps">
        <li>
          Turn on{" "}
          <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noreferrer">
            2-Step Verification
          </a>{" "}
          if it’s off.
        </li>
        <li>
          Open{" "}
          <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
            App passwords
          </a>
          , type “UpNext” and choose Create.
        </li>
        <li>Paste the 16 letters here.</li>
      </ol>
    </Connect>
  );
  if (only === "gmail") return mail;
  if (only === "ai" && !shared) return <AiKey connected={ai} note={kept} />;
  return (
    <>
      <section class="panel stack">
        <h2>Gmail</h2>
        {mail}
      </section>
      <section class="panel stack">
        <h2>AI writing</h2>
        {shared ? (
          <>
            <p class="match">
              <CircleCheck />
              <span>AI writing is included</span>
            </p>
            <p class="hint">
              To write answers and emails, UpNext sends the question, the job posting and your name, city,
              summary, skills, experience and education to {ai}. For questions about your skills and
              projects it also sends your résumé’s text and profile links. It takes out your email and
              phone, and never sends saved answers.
            </p>
            <details class="disclosure">
              <summary>
                Use my own key instead <ChevronRight />
              </summary>
              <AiKey note={kept} />
            </details>
          </>
        ) : (
          <AiKey connected={ai} note={kept} />
        )}
      </section>
      <section class="panel stack">
        <h2>Application forms</h2>
        <FormHelper />
      </section>
    </>
  );
}
const AiKey = ({ connected, note }) => (
  <Connect
    kind="ai"
    title="AI writing"
    connected={connected}
    action="Test and connect"
    note={
      (connected ? "" : note + " ") +
      "Your name, city, summary, skills, experience and education go to the provider with each question, job posting and email you ask for. For questions about your skills and projects, so do your résumé’s text and profile links, without your email and phone. Saved answers are never sent."
    }
    fields={[{ name: "key", label: "API key", type: "password", placeholder: "Paste your key" }]}
  >
    <p>
      With a free Google Gemini key, UpNext writes your emails and form answers for each job, and changes
      them when you ask. Without one, it only fills in a plain draft from your profile.
    </p>
    <ol class="connect-steps">
      <li>
        Open{" "}
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
          Google AI Studio
        </a>{" "}
        and choose Create API key.
      </li>
      <li>Paste the key here. An OpenAI key works too, but OpenAI charges for use.</li>
    </ol>
    <p class="hint">Google may use what you send on its free plan to improve its products.</p>
  </Connect>
);
function AccessData() {
  const { data, documents, user, exit, saving, open, mutate } = useApp();
  const [code, set] = useState(""),
    [dialog, show] = useState(""),
    [loading, busy] = useState(false),
    [err, error] = useState(""),
    [confirm, type] = useState("");
  async function perform(action) {
    busy(true);
    error("");
    try {
      if (action === "code") {
        const ok = await mutate(async (account) => {
          const out = await api("code", {});
          set(out.code);
          return { ...account, hasCode: 1 };
        });
        if (ok) show("");
      }
      if (action === "export") {
        const files = await Promise.all(
          documents.map(async (d) => {
            const r = await documentBlob(d.id);
            return [d.name, new Uint8Array(await r.arrayBuffer())];
          }),
        );
        const { zipSync, strToU8 } = await import("fflate");
        const out = { "workspace.json": strToU8(JSON.stringify({ data, documents }, null, 2)) };
        const archive = await api("archive");
        if (archive) out["archived-entries.json"] = strToU8(JSON.stringify(archive, null, 2));
        files.forEach(
          ([name, bytes], i) =>
            (out["documents/" + (i + 1) + "-" + name.replace(/[^a-z0-9._ -]/gi, "_")] = bytes),
        );
        download(new Blob([zipSync(out, { level: 1 })], { type: "application/zip" }), "upnext-export.zip");
      }
      if (action === "delete") {
        await api("session", { confirm: true }, { method: "DELETE" });
        exit();
      }
    } catch (e) {
      error(e.message);
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <section class="panel stack">
        <h2>Access & data</h2>
        {user.username ? (
          <p>
            Signed in as <strong>{user.username}</strong> on this UpNext site. Sign out before handing this
            device to someone else.
          </p>
        ) : (
          <>
            <p>Add a username and passphrase to keep access to this workspace with your sign-in.</p>
            <Button onClick={() => open({ kind: "access", mode: "protect" })}>Protect this profile</Button>
          </>
        )}
        <p class="hint">
          Keep your recovery code private. Anyone with the code can open this profile on this installation.
        </p>
        {code && (
          <div class="access-code stack compact">
            <code>{code}</code>
            <Copy value={code} label="Copy access code" />
            <p class="hint">Save this somewhere safe. Choose Sign in → Use an access code to return.</p>
          </div>
        )}
        <Button kind="outline" disabled={loading || saving} icon={KeyRound} onClick={() => show("code")}>
          Create a new access code
        </Button>
        {user.username && (
          <OptionRow
            icon={KeyRound}
            title="Change passphrase"
            body="Use your current passphrase or access code"
            disabled={loading || saving}
            onClick={() => show("password")}
          />
        )}
        <OptionRow
          icon={Download}
          title="Export my data"
          body="ZIP with profile, jobs, activity and documents"
          disabled={loading || saving}
          onClick={() => perform("export")}
        />
        <OptionRow
          icon={LogOut}
          title="Sign out"
          body="Open a different workspace on this device"
          disabled={loading || saving}
          onClick={() => open({ kind: "signout" })}
        />
        <OptionRow
          icon={Trash2}
          title="Delete workspace"
          body="Permanently delete your data on this server"
          disabled={loading || saving}
          onClick={() => show("delete")}
        />
        {!dialog && <ErrorText>{err}</ErrorText>}
      </section>
      {dialog === "password" && (
        <ChangePassphrase
          close={() => show("")}
          onChanged={() => {
            set("");
            show("");
          }}
        />
      )}
      {(dialog === "code" || dialog === "delete") && (
        <Modal
          locked={loading}
          title={dialog === "delete" ? "Delete your workspace?" : "Create a private code?"}
          close={() => {
            show("");
            type("");
            error("");
          }}
        >
          <div class="stack">
            {dialog === "delete" ? (
              <>
                <p>
                  All saved documents, applications, drafts, routines and profile data will be permanently
                  deleted. Messages already delivered cannot be recalled.
                </p>
                <Field label="Type DELETE to confirm" value={confirm} onValue={type} />
              </>
            ) : (
              <p>
                This replaces your previous code and signs out other sessions. Copy the new code before you
                leave.
              </p>
            )}
            <ErrorText>{err}</ErrorText>
            <div class="actions">
              <Button
                kind="outline"
                onClick={() => {
                  show("");
                  type("");
                  error("");
                }}
              >
                Cancel
              </Button>
              <Button
                busy={loading}
                disabled={dialog === "delete" && confirm !== "DELETE"}
                kind={dialog === "delete" ? "danger" : ""}
                onClick={() => perform(dialog)}
              >
                {dialog === "code" ? "Create code" : "Delete permanently"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Profile() {
  const { data, arg, go, startTour, returnToJob } = useApp();
  const page = sections.some(([key]) => key === arg) ? arg : "personal";
  const Panel = {
    personal: Basic,
    preferences: Preferences,
    documents: Documents,
    answers: Answers,
    settings: Connections,
    access: AccessData,
  }[page];
  return (
    <>
      {returnToJob && (
        <a class="text-link back-link" href={"#" + returnToJob}>
          <ArrowLeft />
          {returnToJob.startsWith("apply/") ? "Back to application" : "Back to job"}
        </a>
      )}
      <Head title="Profile">
        <Button kind="outline" icon={Compass} onClick={startTour}>
          Take a tour
        </Button>
      </Head>
      <div class="columns profile-columns">
        <section class="panel profile-tabs">
          <div class="profile-summary" data-tip="profile-summary">
            <span class="avatar">{initials(data.profile.name) || <UserRound />}</span>
            <div>
              <h3>{data.profile.name || "Your profile"}</h3>
              <small>{data.profile.email || data.prefs.role || "UpNext"}</small>
            </div>
          </div>
          <nav aria-label="Profile sections">
            {sections.map(([key, name, Icon]) => (
              <a
                class="nav-item"
                aria-current={page === key ? "page" : undefined}
                href={"#profile/" + key}
                key={key}
              >
                <Icon />
                {name}
              </a>
            ))}
          </nav>
          <div class="profile-choice">
            <Field
              label="Profile section"
              options={sections}
              value={page}
              onValue={(v) => go("profile/" + v)}
            />
          </div>
        </section>
        <div class="primary stack">
          <Panel />
        </div>
      </div>
    </>
  );
}
