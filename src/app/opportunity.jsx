import { useEffect, useState } from "preact/hooks";
import { listingReference, startApplication, timeSince, postingAgeNote } from "./browse.js";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleCheck,
  Download,
  ChevronDown,
  Mail,
  Sparkles,
  Trash2,
  Info,
  FileText,
} from "lucide-preact";
import {
  Button,
  IconButton,
  Modal,
  Field,
  ErrorText,
  Empty,
  Copy,
  SectionTitle,
  useDownload,
  useApp,
  useJobEdits,
  Upload,
} from "./parts.jsx";
import { api, localDateTime } from "./client.js";
import { Save, Cover } from "./jobs.jsx";
import { LiveApplication } from "./agent.jsx";
import { portalTarget } from "./portal.js";
import { targetKey } from "../../form-helper/fields.js";
import {
  applicationText,
  uid,
  trim,
  webLink,
  fit,
  stages,
  moveTrack,
  makeTrack,
  sameJob,
  applyNotice,
  notice,
  dateText,
} from "./domain.js";
export function Stage({ item }) {
  const { setStage, saving } = useApp();
  return (
    <label class="stage-control">
      <select
        disabled={saving}
        aria-label={"Stage for " + item.job.title}
        value={item.stage}
        onChange={(e) => {
          const stage = e.currentTarget.value;
          e.currentTarget.value = item.stage;
          setStage(item.job, stage);
        }}
      >
        {stages.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <ChevronDown />
    </label>
  );
}
function TrackNotes({ job, item }) {
  const { save, saving, open } = useApp();
  const [{ notes, reminder }, updateNotes, changed] = useJobEdits("notes", job, {
    notes: item?.notes || "",
    reminder: item?.reminder || "",
  });
  async function update(e) {
    e.preventDefault();
    const ok = await save((d) => {
      const existing = d.tracks.find((t) => sameJob(t.job, job));
      const record = {
        ...(existing || makeTrack(job)),
        notes: trim(notes),
        reminder,
        updated: new Date().toISOString(),
      };
      const next = {
        ...d,
        tracks: existing ? d.tracks.map((t) => (t === existing ? record : t)) : [record, ...d.tracks],
      };
      return reminder && reminder !== existing?.reminder
        ? applyNotice(
            next,
            notice(
              "Reminder set for " + dateText(reminder),
              job.title + " · " + job.company,
              "job/" + job.id,
            ),
          )
        : next;
    }, "Tracking details saved");
    if (ok) updateNotes(null);
  }
  return (
    <section class="panel stack">
      <h3>Application tracker</h3>
      {item && (
        <div class="split">
          <span class="muted">Stage</span>
          <Stage item={item} />
        </div>
      )}
      <form class="stack compact" onSubmit={update}>
        <Field
          as="textarea"
          rows={3}
          label="Notes"
          maxLength={6000}
          placeholder="People, deadlines, next steps…"
          value={notes}
          onValue={(notes) => updateNotes({ notes, reminder })}
          disabled={saving}
        />
        <Field
          type="date"
          label="Follow-up reminder"
          value={reminder}
          onValue={(reminder) => updateNotes({ notes, reminder })}
          disabled={saving}
        />
        <Button kind="outline" type="submit" disabled={!changed} busy={saving}>
          Save tracking details
        </Button>
        {changed && (
          <button
            type="button"
            class="text-link centered"
            disabled={saving}
            onClick={() => updateNotes(null)}
          >
            Discard unsaved changes
          </button>
        )}
      </form>
      {item && (
        <>
          <details class="disclosure">
            <summary>
              Stage history <ChevronDown />
            </summary>
            <div class="stack compact">
              {item.history.map((change, i) => (
                <div class="split" key={i}>
                  {change.stage}
                  <small>{localDateTime(change.at)}</small>
                </div>
              ))}
            </div>
          </details>
          <button class="text-link muted" onClick={() => open({ kind: "remove", job })}>
            <Trash2 />
            Remove from tracker
          </button>
        </>
      )}
    </section>
  );
}
export function Assist({ job, task, receive }) {
  const { credentials, data } = useApp();
  const [show, ask] = useState(false),
    [loading, busy] = useState(false),
    [err, error] = useState("");
  if (!credentials.key) return null;
  async function submit() {
    busy(true);
    error("");
    const { name, summary, experience, education, skills } = data.profile;
    try {
      const result = await api("assist", {
        model: credentials.model,
        key: credentials.key,
        profile: { name, summary, experience, education, skills },
        job: { title: job.title, company: job.company, description: job.description, skills: job.skills },
        instruction: task,
      });
      ask(false);
      receive(result.text);
    } catch (e) {
      error(e.message);
    } finally {
      busy(false);
    }
  }
  return (
    <>
      <button type="button" class="text-link" onClick={() => ask(true)}>
        <Sparkles />
        {task === "fit" ? "Explain with AI" : "Write with AI"}
      </button>
      {show && (
        <Modal title="Use your AI key?" close={() => ask(false)} locked={loading}>
          <div class="stack">
            <p>
              This sends your name, summary, experience, education, skills and job details to OpenAI using{" "}
              {credentials.model}. Your provider may charge you.
            </p>
            {task !== "fit" && (
              <p>The new text will replace the current draft. Review the details before sharing.</p>
            )}
            <ErrorText>{err}</ErrorText>
            <Button onClick={submit} busy={loading}>
              Use my key
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Match({ job }) {
  const { data, guest, q } = useApp();
  const { yes, check } = fit(job, data.profile, q);
  const [ai, show] = useState("");
  return (
    <section class="panel stack">
      <div class="split">
        <h2>How it fits</h2>
        {!guest && (
          <a class="text-link" href="#profile/preferences">
            Edit preferences <ArrowUpRight />
          </a>
        )}
      </div>
      {!yes.length && !check.length && (
        <p class="muted">Add your skills or search preferences to compare this job with your profile.</p>
      )}
      {yes.map((line) => (
        <p class="match" key={line}>
          <CircleCheck />
          {line}
        </p>
      ))}
      {check.map((line) => (
        <p class="match verify" key={line}>
          <Info />
          {line}
        </p>
      ))}
      <Assist task="fit" job={job} receive={show} />
      {ai && <p class="prose">{ai}</p>}
    </section>
  );
}
export function DocumentSelect({ value, onValue }) {
  const { documents, mutate, saving } = useApp();
  const getFile = useDownload();
  const [adding, show] = useState(false),
    [file, select] = useState(null),
    [err, error] = useState("");
  async function attach() {
    let id;
    const ok = await mutate(async (user) => {
      const documents = await api("documents", file.document);
      id = documents[0].id;
      return { ...user, documents };
    });
    if (ok) {
      onValue(id);
      show(false);
      select(null);
    }
  }
  return (
    <div class="stack compact">
      <div class="inline-form">
        <Field
          label="Résumé"
          options={[["", "No attachment"], ...documents.map((doc) => [doc.id, doc.name])]}
          value={value}
          onValue={onValue}
        />
        {value && documents.some((d) => d.id === value) && (
          <IconButton
            icon={Download}
            className="outline"
            label="Download résumé"
            onClick={() => getFile(value)}
          />
        )}
        <Button kind="outline" disabled={saving} onClick={() => show(!adding)}>
          {adding ? "Cancel" : "Add file"}
        </Button>
      </div>
      {value && !documents.some((d) => d.id === value) && (
        <ErrorText>This file was removed. Choose another résumé or no attachment.</ErrorText>
      )}
      {adding && (
        <>
          <Upload file={file?.document} onChange={select} onError={error} />
          <ErrorText>{err}</ErrorText>
          {file && (
            <Button kind="outline" busy={saving} onClick={attach}>
              Save and attach résumé
            </Button>
          )}
        </>
      )}
    </div>
  );
}
export function FormHelper() {
  const [busy, wait] = useState(false),
    [err, error] = useState("");
  async function get() {
    wait(true);
    error("");
    try {
      await (await import("./helper-package.js")).downloadHelper();
    } catch {
      error("Couldn’t prepare the download. Check the connection and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <details class="disclosure helper">
      <summary>
        Get the desktop form helper <ChevronDown />
      </summary>
      <div class="stack compact">
        <p>
          Optional for Chrome and Edge. Use it to transfer contact details to supported Greenhouse, Lever
          and Ashby forms.
        </p>
        <ol>
          <li>Download and unzip the helper. Keep the folder on your computer.</li>
          <li>
            In your browser’s Extensions page, enable Developer mode, choose Load unpacked and select the
            folder.
          </li>
          <li>
            Open the helper from a prepared role in UpNext. Choose what to share, then open the helper again
            on the employer’s form.
          </li>
        </ol>
        <p class="hint">
          Keep this draft open while you review the form. Leaving it or signing out cancels the transfer.
          The helper skips existing answers and never submits.
        </p>
        <Button kind="outline" onClick={get} busy={busy} icon={Download}>
          Download helper
        </Button>
        <ErrorText>{err}</ErrorText>
      </div>
    </details>
  );
}
function Application({ job, item }) {
  const { data, documents, open, save, saving } = useApp();
  // A transient reference to this mounted draft. Never expose account or session identifiers.
  const [formId] = useState(uid);
  const fallback = applicationText(job, data.profile);
  const initial = { ...fallback, doc: documents[0]?.id || "", ...item?.draft };
  const [draft, set, changed] = useJobEdits("draft", job, initial);
  const [err, error] = useState("");
  const link = webLink(job.applyUrl) || webLink(job.url);
  const bind = (k) => ({ value: draft[k], onValue: (v) => set({ ...draft, [k]: v }), disabled: saving });
  const { name, email, phone, linkedin, github, website, answers } = data.profile;
  const supported = targetKey(link);
  const fields = [
    ["Full name", name, "name"],
    ["Email", email, "email"],
    ["Phone", phone, "phone"],
    ["LinkedIn", linkedin, "linkedin"],
    ["GitHub", github, "github"],
    ["Website", website, "website"],
    ...answers.map((a) => [a.question, a.answer]),
  ].filter(([, v]) => v);
  async function persist(send = false) {
    if (!trim(draft.subject) || !trim(draft.body)) {
      error("Enter a subject and a message to save this draft.");
      return;
    }
    if (draft.doc && !documents.some((doc) => doc.id === draft.doc)) {
      error("That document was removed. Select another résumé or no attachment.");
      return;
    }
    error("");
    const ok = await save(
      (d) => {
        const old = d.tracks.find((t) => sameJob(t.job, job));
        const track = old || makeTrack(job, "Preparing");
        const next = {
          ...(["Found", "Saved"].includes(track.stage) ? moveTrack(track, "Preparing") : track),
          draft,
          job,
          updated: new Date().toISOString(),
        };
        return { ...d, tracks: old ? d.tracks.map((t) => (t === old ? next : t)) : [next, ...d.tracks] };
      },
      send ? "" : "Application draft saved",
    );
    if (ok) {
      set(null);
      if (send) open({ kind: "compose", job, draft });
    }
  }
  return (
    <>
      <section class="panel stack">
        <div class="split">
          <h2>Application draft</h2>
          <Assist task="draft" job={job} receive={(body) => set({ ...draft, body })} />
        </div>
        <p class="hint">
          Add a specific example from your experience. Save your draft to keep it across visits.
        </p>
        <Field label="Subject" maxLength={240} {...bind("subject")} />
        <Field label="Cover letter" rows={10} as="textarea" maxLength={16000} {...bind("body")} />
        <DocumentSelect {...bind("doc")} />
        <ErrorText>{err}</ErrorText>
        <div class="actions">
          <Button
            onClick={() => persist(false)}
            busy={saving}
            icon={item?.draft && !changed ? Check : FileText}
          >
            {item?.draft && !changed ? "Draft saved" : "Save draft"}
          </Button>
          <Copy value={draft.body} label="Copy letter" />
          <Button icon={Mail} kind="outline" onClick={() => persist(true)} disabled={saving}>
            Review email
          </Button>
          {changed && (
            <button type="button" class="text-link" disabled={saving} onClick={() => set(null)}>
              Discard changes
            </button>
          )}
        </div>
      </section>
      <section class="panel stack">
        <div
          data-upnext-application={supported ? link : undefined}
          data-upnext-form={supported ? formId : undefined}
          data-role={job.title}
          data-company={job.company}
        >
          <SectionTitle title="Form answers" to="#profile/answers" action="Edit answers" />
          <p class="muted">
            {supported
              ? "Use the UpNext form helper in your desktop browser or copy the answers below."
              : link
                ? "Open the employer’s form, then copy your details into the matching fields."
                : "Copy these answers when you fill in an application."}{" "}
            Only share what the form requires.
          </p>
          {supported && <FormHelper />}
          {!fields.length && (
            <a class="text-link" href="#profile">
              Add your details <ArrowRight />
            </a>
          )}
          {fields.map(([label, value, key], i) => (
            <div key={label + i} class="answer-row">
              <div>
                <small>{label}</small>
                <p class="prose" data-contact={key}>
                  {value}
                </p>
              </div>
              <Copy value={value} kind="soft sm" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
export function JobDetail() {
  const {
    guest,
    arg,
    page,
    data,
    go,
    openJob,
    jobById,
    tracked,
    back,
    setStage,
    open,
    save,
    saving,
    autoOpenForm,
    user,
  } = useApp();
  const base = jobById(arg);
  const reference =
    base?.board && base.listingId
      ? {
          board: base.board,
          id: base.listingId,
          ...(base.board === "himalayas:india" ? { hint: base.url } : {}),
        }
      : !base && listingReference(arg);
  const [full, put] = useState(null),
    [issue, fail] = useState(""),
    [expired, expire] = useState(false),
    [inspecting, read] = useState(!!reference);
  const applying = page === "apply" && !guest;
  useEffect(() => {
    let active = true;
    if (reference)
      api("details", reference)
        .then((j) => {
          if (active) put(j);
        })
        .catch((e) => {
          if (active) {
            fail(
              e.status === 404
                ? "This listing is no longer public. You can still keep your notes."
                : "The board didn’t respond. Check the original link before applying.",
            );
            expire(e.status === 404);
          }
        })
        .finally(() => {
          if (active) read(false);
        });
    return () => (active = false);
  }, [arg]);
  if (!base && !full && inspecting)
    return (
      <div role="status" class="loading">
        Reading the job description…
      </div>
    );
  if (!base && !full)
    return (
      <Empty
        title={issue ? "Listing unavailable" : "This role isn’t saved"}
        action={
          <Button href="#jobs" arrow>
            Find jobs
          </Button>
        }
      >
        Open the search again or look in your tracker.
      </Empty>
    );
  const job = full || base,
    item = tracked(job),
    url = webLink(job.url),
    ageNote = postingAgeNote(job);
  const eligible = item?.stage === "Preparing" && !item?.history.some((h) => h.stage === "Applied");
  const task = user.tasks?.find((t) => t.job === item?.job.id);
  const guarded = task && ["confirmed", "attempted", "running"].includes(task.status);
  const canOpen = eligible && !expired && !guarded && !!portalTarget(item.job);
  const sourceName =
    job.source === "Himalayas" ? (
      <a href={url} class="text-link" target="_blank" rel="noopener noreferrer">
        Himalayas <ArrowUpRight />
      </a>
    ) : (
      job.source
    );
  const letters = data.letters.filter((l) => l.jobId === job.id);
  const previous = back.split("/")[0] || "jobs";
  return (
    <>
      <button type="button" class="text-link back-link" onClick={() => go(back || "jobs")}>
        <ArrowLeft />
        Back to{" "}
        {{
          home: "home",
          tracker: "tracker",
          outreach: "outreach",
          routines: "routines",
          notifications: "notifications",
        }[previous] || "all jobs"}
      </button>
      {applying && (
        <>
          <header class="application-head">
            <div>
              <span class="muted">
                {job.company} · {sourceName}
              </span>
              <h1>{job.title}</h1>
            </div>
            <div class="actions">
              <button type="button" class="text-link" onClick={() => openJob(job)}>
                Job details <ArrowUpRight />
              </button>
              {item && <Stage item={item} />}
            </div>
          </header>
          {guarded ? (
            <section class="panel agent-start">
              <div role="status">
                <h2>{task.status === "running" ? "Working on your application" : "Check the result"}</h2>
                <p class="hint">{task.message}</p>
              </div>
              <Button kind="outline" href="#notifications">
                Notifications
              </Button>
            </section>
          ) : canOpen ? (
            <LiveApplication key={job.id} item={item} job={job} autoOpen={autoOpenForm} />
          ) : eligible && !expired && url ? (
            <section class="panel agent-start" aria-label="Employer application">
              <div role="status">
                <h2>Continue on the employer’s site</h2>
                <p class="hint">
                  This portal doesn’t support a live form here. Prepare your answers below and review them
                  on the original site.
                </p>
              </div>
              <div class="agent-actions">
                <Button external href={webLink(job.applyUrl) || url}>
                  Open posting
                </Button>
              </div>
            </section>
          ) : null}
          {issue && <p class="hint">{issue}</p>}
        </>
      )}
      <div class="columns detail-columns">
        <div class="primary stack">
          {!applying && (
            <section class="panel stack job-info">
              <div class="split">
                <div class="company-line">
                  <Cover job={job} small />
                  <span>
                    {job.company}
                    <small>
                      {job.publishedBy ? "Via " + job.publishedBy + " · " : ""}
                      {sourceName}
                    </small>
                  </span>
                </div>
                {item ? <Stage item={item} /> : !guest && <Save job={job} wide />}
              </div>
              <h1>{job.title}</h1>
              <p class="muted">
                {[
                  job.location,
                  job.mode && !job.location?.toLowerCase().includes(job.mode.toLowerCase()) ? job.mode : "",
                  job.type,
                  job.salary,
                  timeSince(job),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {(job.startText || job.eligibility || job.immediate || job.stipendText) && (
                <div class="listing-timing">
                  {job.startText && <p>{job.startText}</p>}
                  {job.eligibility && <p>{job.eligibility}</p>}
                  {job.immediate && <p>Immediate start required</p>}
                  {job.stipendText && <p>{job.stipendText}</p>}
                </div>
              )}
              {issue && <p class="hint">{issue}</p>}
              {!issue && ageNote && (
                <p class="match verify">
                  <Info />
                  {ageNote}
                </p>
              )}
              <div class="actions">
                {!expired && (
                  <Button
                    arrow
                    disabled={saving}
                    onClick={async () => {
                      if (
                        (!item || ["Found", "Saved"].includes(item.stage)) &&
                        !(await save((d) => startApplication(d, job)))
                      )
                        return;
                      openJob(job, true);
                    }}
                  >
                    {item?.draft
                      ? "Continue application"
                      : portalTarget(job)
                        ? "Apply with UpNext"
                        : "Prepare application"}
                  </Button>
                )}
                {url && !expired && (
                  <Button kind="outline" external href={webLink(job.applyUrl) || url}>
                    {guest ? "Apply on employer site" : "Open posting"}
                  </Button>
                )}
                {!guest && !expired && !applying && (
                  <Button kind="outline" icon={Mail} onClick={() => open({ kind: "compose", job })}>
                    Email company
                  </Button>
                )}
              </div>
            </section>
          )}
          {applying ? (
            <Application job={job} item={item} />
          ) : (
            <>
              <Match job={job} />
              <section class="panel stack">
                <h2>About the role</h2>
                <p class="prose">
                  {job.description ||
                    (inspecting
                      ? "Reading the job description…"
                      : "Check the original listing for responsibilities and requirements.")}
                </p>
                {job.skills && <p class="muted">{job.skills}</p>}
              </section>
            </>
          )}
          {letters.length > 0 && (
            <section class="panel">
              <h3>Email history</h3>
              {letters.map((letter) => (
                <button
                  key={letter.id}
                  class="option-row"
                  onClick={() => open({ kind: "compose", letter })}
                >
                  <Mail />
                  <span>
                    {letter.subject}
                    <small>
                      {letter.status} · {letter.to}
                    </small>
                  </span>
                  <ArrowUpRight />
                </button>
              ))}
            </section>
          )}
        </div>
        <aside class="rail">
          {applying && (
            <section class="panel stack">
              <h3>{expired ? "Posting closed" : "Finish applying"}</h3>
              <p class="hint">
                {expired
                  ? "You can still review your draft and update your tracker."
                  : canOpen
                    ? "Only record a submission after the employer confirms it. Opening a separate link starts a blank form."
                    : url
                      ? "Sign in on the employer’s site if asked. Review and submit there, then confirm here."
                      : "Check with the employer and submit your application before confirming here."}
              </p>
              {url && !expired && (
                <Button kind={canOpen ? "outline" : ""} external href={webLink(job.applyUrl) || url}>
                  Apply on employer site
                </Button>
              )}
              {item?.history.some((h) => h.stage === "Applied") ? (
                <p class="match">
                  <Check />
                  Application recorded
                </p>
              ) : (
                !expired && (
                  <Button kind="outline" onClick={() => setStage(job, "Applied")}>
                    I’ve submitted it
                  </Button>
                )
              )}
            </section>
          )}
          {guest ? (
            <section class="panel stack">
              <h3>Keep track of this role</h3>
              <p class="hint">
                Save the posting, prepare a tailored draft and follow up from your own profile.
              </p>
              <Save job={job} wide />
            </section>
          ) : (
            <TrackNotes item={item} job={job} />
          )}
        </aside>
      </div>
    </>
  );
}
