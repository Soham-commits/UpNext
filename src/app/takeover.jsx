import { useEffect, useRef, useState } from "preact/hooks";
import {
  ArrowRight,
  Bell,
  CirclePause,
  Clock3,
  Expand,
  Hand,
  LoaderCircle,
  RotateCcw,
  X,
} from "lucide-preact";
import { Button, CheckField, ErrorText, Field, IconButton, Modal, useApp } from "./parts.jsx";
import { LiveApplication } from "./agent.jsx";
import { api } from "./client.js";
import { hosted } from "./environment.js";
import { plural, taskNotice, uid } from "./domain.js";
import { completed, groupQuestions, keyOf, settleApplications, stuckTasks } from "./pending.js";
import "./takeover.css";

const seenAs = (task) => "application-" + task.task + "-" + task.status;
function useHandBack(job, task) {
  const { mutate, toast } = useApp();
  return async (details = {}) => {
    const ok = await mutate(() =>
      api("applications/resume", {
        jobId: job.id,
        task: task.task,
        compact: innerWidth < 780,
        confirm: true,
        ...details,
      }),
    );
    if (ok) toast("UpNext is finishing " + job.company + ". Keep swiping.");
    return ok;
  };
}

function Question({ q, value, change, keep, reuse, documents }) {
  if (q.type === "site")
    return (
      <p class="takeover-site">
        <strong>{q.question}</strong>
        <small>UpNext doesn’t handle this one. Answer it on the employer’s site.</small>
      </p>
    );
  if (q.type === "check" || q.type === "terms")
    return (
      <CheckField checked={value === true} onChange={(on) => change(on || undefined)}>
        {q.question}
      </CheckField>
    );
  if (q.type === "list")
    return (
      <fieldset class="takeover-list">
        <legend>{q.question}</legend>
        {q.options.map((option) => (
          <CheckField
            key={option}
            checked={!!value?.includes(option)}
            onChange={(on) => {
              const next = (value || []).filter((v) => v !== option).concat(on ? option : []);
              change(next.length ? next : undefined);
            }}
          >
            {option}
          </CheckField>
        ))}
      </fieldset>
    );
  const options =
    q.type === "file"
      ? documents.map((d) => [d.id, d.name])
      : q.options?.length
        ? q.options.map((o) => [o, o])
        : null;
  return (
    <div class="takeover-question">
      <Field
        label={q.question}
        value={value || ""}
        onValue={(v) => change(v || undefined)}
        options={options && [["", q.type === "file" ? "Choose a résumé" : "Select an answer"], ...options]}
        as={q.type === "textarea" ? "textarea" : "input"}
        rows={q.type === "textarea" ? 4 : undefined}
        type={options || q.type === "textarea" ? undefined : q.input || "text"}
        maxLength={options ? undefined : q.limit}
      />
      {q.type === "combobox" && !options && (
        <small class="hint">Type it the way it appears in the employer’s list.</small>
      )}
      {q.draft && <small class="hint">UpNext wrote this from your profile. Change anything.</small>}
      {q.reusable && !q.draft && (
        <CheckField checked={keep} onChange={reuse}>
          Use this next time too
        </CheckField>
      )}
    </div>
  );
}

// Words written for one employer shouldn't be reused for the next.
const keptFor = (q, choice) => q.reusable && (choice ?? (q.type !== "textarea" && !q.draft));
const withAnswers = (profile, reusable) => {
  const words = new Set(reusable.map((a) => a.question));
  return { ...profile, answers: [...reusable, ...profile.answers.filter((a) => !words.has(a.question))] };
};
const resumeWith = (mutate, { task, job }, details) =>
  mutate(() =>
    api("applications/resume", {
      ...{ jobId: job.id, task: task.task, compact: innerWidth < 780, confirm: true },
      ...details,
    }),
  );

// Everything paused applications still need, on one screen. A question several
// employers ask is answered once.
export function PendingQuestions() {
  const app = useApp();
  const { documents, close, save, saving, mutate, toast, open, dialogError, data } = app;
  const stuck = stuckTasks(app);
  const groups = groupQuestions(stuck);
  const [values, answer] = useState(() =>
    Object.fromEntries(groups.filter((g) => g.q.draft).map((g) => [g.key, g.q.draft])),
  );
  const [keep, reuse] = useState({});
  const ready = completed(stuck, values);
  const asked = (task) => task.questions?.some((q) => q.type !== "site");
  const manual = stuck.filter(({ task }) => !asked(task) || task.questions.some((q) => q.type === "site"));
  useEffect(() => {
    if (!stuck.length) close();
  }, [stuck.length]);
  const later = async () => {
    close();
    const ids = stuck.map(({ task }) => seenAs(task)).filter((id) => !data.seenApplications?.includes(id));
    if (ids.length)
      await save((d) => ({
        ...d,
        seenApplications: [...ids, ...(d.seenApplications || [])].slice(0, 300),
      }));
  };
  async function go(e) {
    e.preventDefault();
    if (!ready.length) return;
    const reusable = groups
      .filter((g) => typeof values[g.key] === "string" && keptFor(g.q, keep[g.key]))
      .map((g) => ({ id: uid(), question: g.q.question, answer: values[g.key] }));
    if (reusable.length && !(await save((d) => ({ ...d, profile: withAnswers(d.profile, reusable) }))))
      return;
    let count = 0;
    for (const item of ready) count += await resumeWith(mutate, item, item.details);
    if (!count) return;
    toast("UpNext is finishing " + plural(count, "application") + ".");
    if (count === stuck.length) close();
  }
  return (
    <Modal
      title="Questions for you"
      kicker={plural(stuck.length, "application") + " waiting"}
      close={later}
      locked={saving}
      className="takeover pending"
    >
      <form class="stack" onSubmit={go}>
        {groups.length > 0 && (
          <p class="hint">Answer each once. UpNext finishes every form that was waiting for it.</p>
        )}
        {groups.map(({ key, q, jobs }) => (
          <div class="pending-question" key={key}>
            <Question
              q={q}
              documents={documents}
              value={values[key]}
              change={(value) => answer((prev) => ({ ...prev, [key]: value }))}
              keep={!!keptFor(q, keep[key])}
              reuse={(on) => reuse((prev) => ({ ...prev, [key]: on }))}
            />
            <small class="hint">
              {jobs.length > 1 ? "Asked by " + plural(jobs.length, "application") + ": " : "For "}
              {jobs
                .slice(0, 4)
                .map((job) => job.title + " at " + job.company)
                .join(", ")}
              {jobs.length > 4 ? " and " + (jobs.length - 4) + " more" : ""}
            </small>
          </div>
        ))}
        {manual.length > 0 && (
          <div class="pending-manual">
            {groups.length > 0 && <h3>Only you can finish these</h3>}
            {manual.map(({ task, job }) => (
              <div class="split" key={task.task}>
                <span>
                  <strong>{job.company}</strong>
                  <small>{task.message}</small>
                </span>
                <Button
                  kind="outline sm"
                  onClick={() => open({ kind: "takeover", job: job.id })}
                  aria-label={"Take over " + job.title + " at " + job.company}
                >
                  Take over
                </Button>
              </div>
            ))}
          </div>
        )}
        <ErrorText>{dialogError}</ErrorText>
        <div class="takeover-actions">
          {groups.length > 0 && (
            <Button type="submit" arrow busy={saving} disabled={!ready.length}>
              {ready.length ? "Continue " + plural(ready.length, "application") : "Continue"}
            </Button>
          )}
          <Button kind="outline" onClick={later} disabled={saving}>
            Later
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Take control of one paused application without leaving the deck.
export function Takeover({ jobId, live: startLive }) {
  const app = useApp();
  const { data, user, documents, close, save, saving, mutate, setStage, dialogError } = app;
  const task = user.tasks?.find((t) => t.job === jobId);
  const track = data.tracks.find((t) => t.job.id === jobId);
  const job = track?.job;
  const [answers, answer] = useState(() =>
    Object.fromEntries((task?.questions || []).filter((q) => q.draft).map((q) => [q.key, q.draft])),
  );
  const [always, agree] = useState(false);
  const [keep, reuse] = useState({});
  const [live, show] = useState(!!startLive);
  const waiting = task && ["needs", "stopped"].includes(task.status);
  const handBack = useHandBack(job || {}, task || {});
  useEffect(() => {
    if (!waiting || !job) close();
  }, [waiting, !!job]);
  if (!waiting || !job) return null;
  const questions = task.questions || [];
  const site = questions.some((q) => q.type === "site");
  const askable = questions.filter((q) => q.type !== "site");
  const complete = askable.length > 0 && !site && askable.every((q) => answers[q.key] !== undefined);
  const others = stuckTasks(app).filter((s) => s.job.id !== jobId).length;
  const drafted = askable.some((q) => q.draft);
  const kept = (q) => keptFor(q, keep[q.key]);
  const later = async () => {
    close();
    const id = seenAs(task);
    if (!data.seenApplications?.includes(id))
      await save((d) => ({ ...d, seenApplications: [id, ...(d.seenApplications || [])].slice(0, 300) }));
  };
  const give = async () => {
    const reusable = askable.filter((q) => kept(q) && typeof answers[q.key] === "string");
    if (reusable.length || always) {
      const ok = await save((d) => ({
        ...d,
        ...(always && d.automation ? { automation: { ...d.automation, writes: true } } : {}),
        profile: withAnswers(
          d.profile,
          reusable.map((q) => ({ id: uid(), question: q.question, answer: answers[q.key] })),
        ),
      }));
      if (!ok) return;
    }
    // Others that were only waiting for the same answers can carry on too.
    const shared = Object.fromEntries(reusable.map((q) => [keyOf({ task, job }, q), answers[q.key]]));
    const also = completed(
      stuckTasks(app).filter((s) => s.job.id !== jobId),
      shared,
    );
    const file = askable.find((q) => q.type === "file");
    if (
      await handBack({
        answers: askable
          .filter((q) => !["file", "terms"].includes(q.type))
          .map((q) => ({ key: q.key, value: answers[q.key] })),
        ...(file ? { document: answers[file.key] } : {}),
        ...(answers.terms ? { terms: true } : {}),
      })
    ) {
      close();
      for (const item of also) await resumeWith(mutate, item, item.details);
    }
  };
  return (
    <Modal
      title={live ? job.company : "Take over at " + job.company}
      kicker={live ? job.title : "UpNext needs you"}
      close={later}
      locked={saving}
      className={"takeover" + (live ? " live" : "")}
    >
      {live ? (
        <LiveApplication
          item={track}
          job={job}
          autoOpen
          handBack={async (token) => {
            const ok = await handBack({ token, reviewed: true });
            if (ok) close();
            return ok;
          }}
        />
      ) : (
        <form
          class="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (complete) give();
          }}
        >
          <p class="takeover-role">
            <strong>{job.title}</strong>
            <small>
              {askable.length
                ? "Everything else is filled in. Answer " +
                  (askable.length === 1 ? "this" : "these " + askable.length) +
                  " and UpNext will finish the rest."
                : task.message}
            </small>
          </p>
          {questions.map((q) => (
            <Question
              key={q.key}
              q={q}
              documents={documents}
              value={answers[q.key]}
              change={(value) => answer((prev) => ({ ...prev, [q.key]: value }))}
              keep={!!kept(q)}
              reuse={(on) => reuse((prev) => ({ ...prev, [q.key]: on }))}
            />
          ))}
          {drafted && !data.automation?.writes && (
            <CheckField checked={always} onChange={agree}>
              Send answers like these without asking me next time
            </CheckField>
          )}
          {!user.connections?.ai && askable.some((q) => q.type === "textarea" && !q.draft) && (
            <p class="hint">
              <a href="#profile/settings" onClick={close}>
                Connect a free AI key
              </a>{" "}
              and UpNext answers questions like these from your résumé.
            </p>
          )}
          {questions.some((q) => q.type === "file") && !documents.length && (
            <p class="hint">
              <a href="#profile/documents" onClick={close}>
                Add a résumé
              </a>{" "}
              to your profile first.
            </p>
          )}
          <ErrorText>{dialogError}</ErrorText>
          <div class="takeover-actions">
            {complete || askable.length ? (
              <Button type="submit" arrow busy={saving} disabled={!complete}>
                Give control back
              </Button>
            ) : (
              <Button icon={Hand} onClick={() => show(true)}>
                Take control
              </Button>
            )}
            <Button kind="outline" onClick={later} disabled={saving}>
              Later
            </Button>
          </div>
          <div class="takeover-links">
            {askable.length > 0 ? (
              <button type="button" class="text-link" disabled={saving} onClick={() => show(true)}>
                <Expand /> See the whole form
              </button>
            ) : (
              <button
                type="button"
                class="text-link"
                disabled={saving}
                onClick={async () => (await handBack()) && close()}
              >
                Let UpNext try again
              </button>
            )}
            <a class="text-link" href={job.applyUrl || job.url} target="_blank" rel="noopener noreferrer">
              Employer’s site
            </a>
            <button
              type="button"
              class="text-link"
              disabled={saving}
              onClick={() => setStage(job, "Applied")}
            >
              I’ve applied
            </button>
          </div>
          {others > 0 && (
            <p class="hint" role="status">
              {plural(others, "more application")} waiting for you.
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}

// Interrupt only between swipes. A finger on a card, an open dialog or a
// half-typed answer always comes first.
function useQuiet(wanted, run) {
  const last = useRef(0),
    down = useRef(false);
  useEffect(() => {
    const press = () => {
      down.current = true;
      last.current = Date.now();
    };
    const lift = () => {
      down.current = false;
      last.current = Date.now();
    };
    const events = [
      ["pointerdown", press],
      ["pointerup", lift],
      ["pointercancel", lift],
      ["keydown", () => (last.current = Date.now())],
    ];
    for (const [name, fn] of events) addEventListener(name, fn, true);
    return () => {
      for (const [name, fn] of events) removeEventListener(name, fn, true);
    };
  }, []);
  useEffect(() => {
    if (!wanted) return;
    const timer = setInterval(() => {
      if (
        document.hidden ||
        down.current ||
        Date.now() - last.current < 700 ||
        document.querySelector("dialog[open]") ||
        document.activeElement?.closest("input,textarea,select,[contenteditable=true]")
      )
        return;
      clearInterval(timer);
      run();
    }, 250);
    return () => clearInterval(timer);
  }, [wanted]);
}

export function ApplicationSignal({ suppressed }) {
  const app = useApp();
  const { user, data, openJob, go, dialog, page, save, open, toast } = app;
  const [current, show] = useState(null);
  const seen = useRef(new Set());
  const quiet = page === "notifications" || page === "apply";
  const stuck = stuckTasks(app);
  const sending = new Set(
    (user.tasks || []).filter((t) => ["queued", "running"].includes(t.status)).map((t) => t.batch),
  );
  // Jobs sent together ask together, once the rest of that list is done.
  const next = stuck.find(
    ({ task }) =>
      !seen.current.has(seenAs(task)) &&
      !data.seenApplications?.includes(seenAs(task)) &&
      !(task.batch && sending.has(task.batch)),
  );
  useQuiet(!quiet && !dialog && next ? seenAs(next.task) : "", () => {
    if (!next.task.batch || stuck.length === 1) {
      seen.current.add(seenAs(next.task));
      return open({ kind: "takeover", job: next.job.id });
    }
    for (const { task } of stuck) seen.current.add(seenAs(task));
    open({ kind: "questions" });
  });
  // The employer confirmed it, so the tracker can say so. A list sent together
  // gets one summary when its last form is done.
  const settled = settleApplications(data, user.tasks);
  const news = settled === data ? "" : settled.notices[0];
  useEffect(() => {
    if (settled === data) return;
    const known = new Set(data.notices.map((n) => n.id));
    save((d) => settleApplications(d, user.tasks)).then((ok) => {
      if (ok && news && !known.has(news.id))
        toast(
          news.title + (news.id.startsWith("batch-") ? ". " + news.body : ". The employer confirmed it."),
        );
    });
  }, [settled === data ? "" : JSON.stringify((user.tasks || []).map((t) => [t.task, t.status]))]);
  const stuckIds = new Set(stuck.map((s) => s.job.id));
  // Only an application that may have been sent is worth a pop-up. A job on a
  // site UpNext can't apply to was added as a reminder, and waits under the bell.
  const notices = (user.tasks || [])
    .filter((t) => !stuckIds.has(t.job) && t.status === "attempted")
    .map((t) => taskNotice(data, t))
    .filter((n) => n && !n.read && n.manual);
  const key = notices.map((n) => n.id).join();
  useEffect(() => {
    if (suppressed || dialog || document.querySelector("dialog[open]") || quiet) return;
    const fresh = notices.find((n) => !seen.current.has(n.id));
    if (!fresh) return;
    seen.current.add(fresh.id);
    show(fresh.id);
  }, [key, dialog, quiet, suppressed]);
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => show(null), 8500);
    return () => clearTimeout(t);
  }, [current]);
  const selected = notices.find((n) => n.id === current);
  const target = selected && data.tracks.find((t) => t.job.id === selected.job)?.job;
  if (suppressed || !target || quiet || dialog) return null;
  const seenAll = (ids) =>
    save((d) => ({ ...d, seenApplications: [...ids, ...(d.seenApplications || [])].slice(0, 300) }));
  return (
    <div class="app-signal" role="status" aria-live="polite" key={current}>
      <button
        type="button"
        onClick={() => {
          show(null);
          if (notices.length > 1) go("notifications");
          else {
            seenAll([current]);
            openJob(target, selected.id.endsWith("-needs"));
          }
        }}
      >
        <Bell />
        <span>
          <strong>
            {notices.length > 1 ? plural(notices.length, "application") + " to check" : selected.title}
          </strong>
          <small>{notices.length > 1 ? "See all in Notifications" : target.title}</small>
        </span>
        <ArrowRight />
      </button>
      <IconButton
        icon={X}
        label="Dismiss application alert"
        onClick={() => {
          show(null);
          seenAll(notices.map((n) => n.id));
        }}
      />
    </div>
  );
}

// A short line above the cards. Nothing here ever blocks the next swipe.
export function ApplyingStatus() {
  const app = useApp();
  const tasks = app.user.tasks || [];
  const active = tasks.filter((t) => ["running", "queued"].includes(t.status)).length;
  const stuck = stuckTasks(app);
  if (!active && !stuck.length) return null;
  return (
    <>
      {active > 0 && <span class="applying-now">Applying to {active}</span>}
      {stuck.length > 0 && (
        <button
          type="button"
          class="needs-you"
          onClick={() =>
            app.open(stuck.length > 1 ? { kind: "questions" } : { kind: "takeover", job: stuck[0].job.id })
          }
        >
          {stuck.length} {stuck.length === 1 ? "needs" : "need"} you
        </button>
      )}
    </>
  );
}

export function RunningApplications() {
  const app = useApp();
  const { user, data, mutate, saving, open, toast } = app;
  const rows = (user.tasks || [])
    .filter((t) => ["running", "queued"].includes(t.status))
    .sort((a, b) => (a.status === b.status ? a.updated - b.updated : a.status === "running" ? -1 : 1));
  const stuck = stuckTasks(app);
  if (!rows.length && !stuck.length) return null;
  // One that may already have been sent is never in this list.
  const again = async () => {
    let count = 0;
    for (const { task, job } of stuck)
      count += await mutate(() =>
        api("applications/resume", {
          jobId: job.id,
          task: task.task,
          compact: innerWidth < 780,
          confirm: true,
        }),
      );
    if (count) toast("UpNext is trying " + plural(count, "application") + " again.");
  };
  return (
    <section class="panel list-panel active-applications" aria-label="In progress">
      {stuck.length > 1 && (
        <div class="note-row">
          <div class="option-row">
            <RotateCcw />
            <span>
              <strong>{stuck.length} paused applications</strong>
              <small>UpNext only asks again about what it still can’t finish.</small>
            </span>
          </div>
          <div class="actions">
            <Button kind="outline" onClick={again} disabled={saving}>
              Try all again
            </Button>
            {stuck.some(({ task }) => task.questions?.length) && (
              <Button onClick={() => open({ kind: "questions" })}>Answer all</Button>
            )}
          </div>
        </div>
      )}
      {stuck.map(({ task, job }) => (
        <div class="note-row" key={task.task}>
          <div class="option-row">
            <Hand />
            <span>
              <strong>{job.company}</strong>
              <small>{job.title}</small>
              <small>{task.message}</small>
            </span>
          </div>
          <Button
            kind="outline"
            onClick={() => open({ kind: "takeover", job: job.id })}
            aria-label={"Take over at " + job.company}
          >
            Take over
          </Button>
        </div>
      ))}
      {rows.map((row) => {
        const job = data.tracks.find((t) => t.job.id === row.job)?.job;
        if (!job) return null;
        return (
          <div class="note-row" key={row.task}>
            <div class="option-row">
              {row.status === "running" ? <LoaderCircle class="spin" /> : <Clock3 />}
              <span>
                <strong>{job.company}</strong>
                <small>{job.title}</small>
                <small>{row.message}</small>
              </span>
            </div>
            <IconButton
              icon={CirclePause}
              label={"Stop applying at " + job.company}
              disabled={saving}
              onClick={() => mutate(() => api("applications/cancel", { jobId: job.id, task: row.task }))}
            />
          </div>
        );
      })}
      {hosted && rows.some((r) => r.status === "queued") && (
        <p class="hint active-note">
          UpNext works through these one after another. If you close it, the rest continue within about 30
          minutes.
        </p>
      )}
    </section>
  );
}
