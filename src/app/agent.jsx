import { hosted } from "./environment.js";
import { useEffect, useRef, useState } from "preact/hooks";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleCheck,
  Expand,
  FileUp,
  Globe,
  Hand,
  LoaderCircle,
  MonitorUp,
  Pause,
  PenLine,
  Play,
  RefreshCw,
  X,
} from "lucide-preact";
import { Button, IconButton, Modal, Field, ErrorText, CheckField, useApp } from "./parts.jsx";
import { api } from "./client.js";
import { plural, uid } from "./domain.js";
import "./agent.css";

const pending = (view) => ["starting", "checking", "opening"].includes(view?.phase);

// A live session belongs only to this mounted role and this signed-in tab.
// No frame, transfer token, or copy of a portal answer goes into localStorage.
function usePortal(jobId, autoOpen, inDialog) {
  const [view, show] = useState(null);
  const [error, fail] = useState("");
  const [working, busy] = useState(false);
  const state = useRef({ closed: false, active: null, reading: null, writing: false, sequence: 0 });
  const s = state.current;
  const update = (data) => {
    if (s.closed) return;
    s.active = data;
    show(data);
  };
  const discard = (token) => {
    if (token) api("agent/stop", { token }, { keepalive: true }).catch(() => {});
  };
  function stop() {
    s.sequence++;
    discard(s.active?.token);
    s.active = null;
    if (!s.closed) {
      show(null);
      busy(false);
      fail("");
    }
  }
  async function start() {
    if (s.writing || pending(s.active)) return;
    stop();
    const seq = s.sequence;
    update({ phase: "starting" });
    try {
      const data = await api("agent/start", { jobId, compact: innerWidth < 780 });
      if (s.closed || seq !== s.sequence) return discard(data.token);
      update(data);
    } catch (e) {
      if (!s.closed && seq === s.sequence) update({ phase: "failed", message: e.message });
    }
  }
  function problem(e) {
    if (s.closed) return;
    if (e.status === 410) update({ phase: "failed", message: e.message });
    else if (e.name !== "AbortError") fail(e.message);
  }
  async function refresh() {
    if (!s.active?.token || s.closed || s.writing || s.reading) return;
    const seq = s.sequence;
    s.reading = api("agent/status", { token: s.active.token })
      .then((result) => {
        if (s.sequence === seq && !s.closed) update(result);
      })
      .catch((e) => {
        if (s.sequence === seq) problem(e);
      })
      .finally(() => {
        s.reading = null;
      });
    return s.reading;
  }
  async function action(action, body = {}) {
    if (s.closed || s.writing || !s.active?.token) return;
    const seq = s.sequence;
    s.writing = true;
    busy(true);
    fail("");
    try {
      if (s.reading) await s.reading;
      if (s.closed || seq !== s.sequence || !s.active?.token) return;
      const result = await api("agent/action", {
        token: s.active.token,
        revision: s.active.revision,
        ...body,
        action,
      });
      if (s.closed || seq !== s.sequence) return;
      update(result);
      return result;
    } catch (e) {
      if (seq === s.sequence) problem(e);
    } finally {
      s.writing = false;
      if (!s.closed) busy(false);
    }
  }
  // Hand the open page to UpNext. It stays open, so nothing here may close it.
  async function detach() {
    const token = s.active?.token;
    s.sequence++;
    if (s.reading) await s.reading;
    s.active = null;
    return token;
  }
  useEffect(() => {
    s.closed = false;
    if (autoOpen) start();
    // A paused application waits for its owner. Any other form ends here.
    const leave = () => {
      if (s.active?.background) s.active = null;
      stop();
    };
    addEventListener("pagehide", leave);
    return () => {
      s.closed = true;
      leave();
      removeEventListener("pagehide", leave);
    };
  }, []);
  useEffect(() => {
    if (!view?.token || ["native", "failed"].includes(view.phase)) return;
    const reload = () => {
      // An editor on top of the form pauses it. The dialog it lives in doesn't.
      const open = document.querySelectorAll("dialog[open]").length;
      if (!document.hidden && open <= (inDialog ? 1 : 0)) refresh();
    };
    const timer = setInterval(
      reload,
      pending(view) ? (hosted ? 1200 : 420) : view.phase === "submitted" ? 2500 : hosted ? 9500 : 2800,
    );
    document.addEventListener("visibilitychange", reload);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", reload);
    };
  }, [view?.token, view?.phase]);
  return {
    view,
    working,
    action,
    start,
    stop,
    detach,
    error,
    refresh: () => {
      fail("");
      return refresh();
    },
  };
}

function PortalView({ view, action, tap, locked, large = false, expand }) {
  return (
    <div class="portal-view">
      <div class="portal-toolbar">
        <span>
          <Globe /> {view.origin}
        </span>
        <IconButton
          label="Scroll form up"
          icon={ArrowUp}
          disabled={locked}
          onClick={() => action("scroll", { direction: -1 })}
        />
        <IconButton
          label="Scroll form down"
          icon={ArrowDown}
          disabled={locked}
          onClick={() => action("scroll", { direction: 1 })}
        />
        {!large && <IconButton label="Enlarge live form" icon={Expand} onClick={expand} />}
      </div>
      <div class="portal-window">
        <img
          src={view.image}
          alt={"Current employer form on " + view.origin}
          draggable={false}
          class={tap && !locked ? "tappable" : ""}
          onClick={(e) => {
            if (!tap || locked) return;
            const box = e.currentTarget.getBoundingClientRect();
            const part = (v) => Math.min(1, Math.max(0, v));
            tap(part((e.clientX - box.left) / box.width), part((e.clientY - box.top) / box.height));
          }}
        />
      </div>
    </div>
  );
}

function AnswerEditor({ field, documents, draft, working, save, close, error, remember }) {
  const file = field.type === "file";
  const [value, change] = useState(
    file ? draft?.doc || documents[0]?.id || "" : field.current || field.suggested?.value || "",
  );
  const choice = field.type === "radio" || field.type === "checkbox";
  // Answers written for one employer are rarely right for the next.
  const [keep, reuse] = useState(!!field.reusable && field.type !== "textarea");
  const letter = field.type === "textarea" && /cover letter|additional information/i.test(field.label);
  return (
    <Modal title={file ? "Attach résumé" : "Your answer"} close={close} locked={working}>
      <form
        class="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await save(file ? "attach" : "edit", {
            field: field.id,
            previous: field.current,
            confirm: true,
            ...(file ? { document: value } : { value: choice ? !!value : value }),
          });
          if (!ok) return;
          if (keep && field.reusable && value)
            await remember(
              field.reusable,
              choice ? field.option : field.options?.find((o) => o.value === value)?.label || value,
            );
          close();
        }}
      >
        {file ? (
          <Field
            label="Select a résumé"
            value={value}
            required
            options={[["", "Choose a document"], ...documents.map((d) => [d.id, d.name])]}
            onValue={change}
          />
        ) : choice ? (
          <CheckField checked={!!value} onChange={change}>
            {field.label}
          </CheckField>
        ) : (
          <Field
            label={field.label}
            data-focus
            value={value}
            onValue={change}
            maxLength={field.limit}
            as={field.type === "textarea" ? "textarea" : "input"}
            rows={field.type === "textarea" ? 6 : undefined}
            type={["email", "url", "number", "tel"].includes(field.type) ? field.type : "text"}
            options={
              field.options && [["", "Select an answer"], ...field.options.map((o) => [o.value, o.label])]
            }
          />
        )}
        {letter && draft?.body && (
          <button type="button" class="text-link" onClick={() => change(draft.body)}>
            Use saved cover letter
          </button>
        )}
        {field.reusable && (
          <CheckField checked={keep} onChange={reuse}>
            Use this answer when another employer asks the same question
          </CheckField>
        )}
        <p class="hint">The employer’s portal may save this {file ? "document" : "answer"} immediately.</p>
        <ErrorText>{error}</ErrorText>
        <Button
          type="submit"
          busy={working}
          disabled={
            file ? !value : choice ? !!value === !!field.current : value === field.current || !value
          }
        >
          {file ? "Share this résumé" : "Update form"}
        </Button>
      </form>
    </Modal>
  );
}

function FormRows({ fields, manual, locked, active, skipped, toggle, edit, focus, haveFiles }) {
  const list = useRef(null);
  useEffect(() => {
    if (!active) return;
    const node = list.current?.querySelector(".filling");
    if (node)
      list.current.scrollTop += node.getBoundingClientRect().top - list.current.getBoundingClientRect().top;
  }, [active]);
  return (
    <div class="portal-fields" ref={list} role="group" aria-label="Fields on the employer form">
      {fields.map((f) => {
        const file = f.type === "file";
        const ready = !!f.suggested && !manual;
        const current = ["checkbox", "radio"].includes(f.type)
          ? f.filled
            ? "Selected"
            : "Not selected"
          : f.options?.find((o) => o.value === f.current)?.label || f.current;
        const label = f.label + (f.required ? " *" : "");
        const subtitle =
          (ready && f.suggested.text) ||
          current ||
          (ready && (f.suggested.text || f.suggested.value)) ||
          (file ? (haveFiles ? "Choose a résumé" : "Add a résumé below") : "Your answer");
        const content = (
          <span class="portal-answer">
            <strong title={label}>{label}</strong>
            <small title={subtitle}>{subtitle}</small>
            {ready && f.suggested.source === "Approved answer" && <small>Approved answer</small>}
          </span>
        );
        const checked = !skipped.includes(f.id);
        return (
          <div class={"portal-row" + (active === f.id ? " filling" : "")} key={f.id}>
            {ready ? (
              <label>
                <input
                  type="checkbox"
                  disabled={locked}
                  checked={checked}
                  aria-label={"Share " + f.label}
                  onChange={() => toggle(f.id)}
                />
                {content}
              </label>
            ) : (
              <button
                type="button"
                class="portal-choice"
                disabled={locked || (file && (f.filled || !haveFiles))}
                onClick={() => edit(f)}
              >
                {f.filled ? <CircleCheck class="field-done" /> : file ? <FileUp /> : <PenLine />}
                {content}
                {(!file || !f.filled) && <ChevronRight />}
              </button>
            )}
            {ready && (
              <IconButton
                label={"Locate " + f.label}
                icon={ChevronRight}
                disabled={locked}
                onClick={() => focus(f)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function LiveApplication({ job, item, autoOpen, handBack }) {
  const { documents, save, setStage, toast } = useApp();
  const remember = (question, answer) =>
    save((d) => ({
      ...d,
      profile: {
        ...d.profile,
        answers: [
          { id: uid(), question, answer },
          ...d.profile.answers.filter((a) => a.question !== question),
        ],
      },
    }));
  const { view, working, error, refresh, action, start, stop, detach } = usePortal(
    job.id,
    autoOpen,
    !!handBack,
  );
  const [dialog, modal] = useState("");
  const [skipped, omit] = useState([]);
  const [filling, progress] = useState(null);
  const [note, report] = useState("");
  const [giving, returning] = useState(false);
  const pause = useRef(false),
    panel = useRef(null);
  const fields = view?.fields || [];
  const manual = view?.phase === "manual";
  const submitted = view?.phase === "submitted";
  const preparing = pending(view);
  const approved = fields.filter((f) => f.suggested && !skipped.includes(f.id));
  const locked = working || !!filling || giving;
  const filled = fields.filter((f) => f.confirmed).length;
  const canEdit = fields.length > 0;
  const interactive = !!view?.image && !submitted && canEdit;
  const close = () => modal("");
  useEffect(
    () => () => {
      pause.current = true;
    },
    [],
  );
  useEffect(() => {
    const el = panel.current;
    if (!el || !view?.image || document.activeElement?.closest(".detail-columns")) return;
    // Start where the person is needed, not on a button that just went away.
    if (handBack) el.querySelector("h2")?.focus({ preventScroll: true });
    const box = el.getBoundingClientRect();
    if (box.top > 0 && (box.bottom > innerHeight - 24 || matchMedia("(max-width:779px)").matches))
      el.scrollIntoView({ block: "start" });
  }, [!!view?.image]);
  async function fill() {
    pause.current = false;
    report("");
    let done = 0;
    for (const f of approved) {
      if (document.hidden) pause.current = true;
      if (pause.current) break;
      progress({ id: f.id, name: f.label, step: done + 1, total: approved.length });
      const latest = await action("fill", { field: f.id, value: f.suggested.value, confirm: true });
      if (!latest?.fields?.some((v) => v.id === f.id && v.confirmed)) break;
      done++;
      // Leave each verified frame on screen long enough to read or pause.
      if (done < approved.length) await new Promise((resolve) => setTimeout(resolve, 700));
    }
    progress(null);
    report(
      pause.current
        ? "Paused. Review the remaining answers."
        : done === approved.length
          ? "Check the filled fields and finish any questions."
          : "Filling stopped. Check the last answer.",
    );
  }
  async function edit(f) {
    if (!manual && f.type !== "file" && !(await action("take"))) return;
    const latest = await action("focus", { field: f.id });
    const current = latest?.fields?.find((item) => item.id === f.id);
    if (current) modal(current);
  }
  // Click the picture to edit that field, or to answer the employer's check.
  async function tap(x, y) {
    const seen = await action("tap", { x, y });
    if (seen?.holding) await action("send", { jobId: job.id, confirm: true });
    const field = seen?.pointed && seen.fields?.find((f) => f.id === seen.pointed);
    if (field && !(field.type === "file" && (field.filled || !documents.length))) await edit(field);
  }
  useEffect(() => {
    if (!view?.confirmed) return;
    setStage(job, "Applied", true).then(
      (ok) => ok && toast("Applied to " + job.company + ". The employer confirmed it."),
    );
  }, [view?.confirmed]);
  async function review() {
    const result = await action("review");
    if (result?.review) modal("submit");
  }
  // Give the page back to auto apply, which checks it and carries on.
  const giveBack = async () => {
    returning(true);
    const token = await detach();
    if (!(await handBack(token))) {
      returning(false);
      start();
    }
  };
  const retry = () => {
    omit([]);
    report("");
    start();
  };
  const handoff = view?.desktop && view?.phase !== "native" && !preparing && (
    <button class="text-link" type="button" disabled={locked} onClick={() => action("handoff")}>
      <MonitorUp /> {view.image && !view.canReview ? "Finish in " : "Open this form in "}
      {view.desktop}
    </button>
  );
  if (!view || preparing || !view.image) {
    const native = view?.phase === "native";
    const title = !view
      ? "Apply with UpNext"
      : preparing
        ? handBack
          ? "Getting your form ready"
          : view.phase === "opening"
            ? "Opening the employer’s form"
            : "Rechecking this opening"
        : native
          ? "You’re in control"
          : view.blocked
            ? "The portal needs you"
            : "Live form unavailable";
    return (
      <section class="panel agent-start" aria-label="Live application">
        <span class="agent-symbol">
          {preparing ? <LoaderCircle class="spin" /> : native ? <Hand /> : <Globe />}
        </span>
        <div role="status">
          <h2>{title}</h2>
          <p class="hint">
            {!view
              ? "Review answers from your profile before sharing them with the employer."
              : preparing
                ? handBack
                  ? "UpNext is filling the form in again for you. This can take a minute. Keep this page open."
                  : hosted
                    ? "Starting a private browser. This can take about 30 seconds. Keep this page open."
                    : "Your details stay private until you approve what to fill."
                : native
                  ? "Keep this page open and return control within 15 minutes to keep the form active."
                  : view.blocked
                    ? "Complete " + view.blocked + " directly on the portal. The live view is paused."
                    : view.message}
          </p>
          <ErrorText>{error}</ErrorText>
        </div>
        <div class="agent-actions">
          {!view ? (
            <Button arrow onClick={retry}>
              Open live form
            </Button>
          ) : native ? (
            <Button onClick={handBack ? giveBack : () => action("return")} busy={working || giving}>
              {handBack ? "Give control back" : "Return control"}
            </Button>
          ) : preparing ? null : view.blocked ? (
            handoff || (
              <Button external href={job.applyUrl || job.url}>
                Continue on portal
              </Button>
            )
          ) : (
            <Button kind="outline" onClick={retry}>
              Try again
            </Button>
          )}
          {view && <IconButton label="Close live form" icon={X} onClick={stop} disabled={working} />}
        </div>
      </section>
    );
  }
  const title = submitted
    ? "Check the result"
    : view.blocked
      ? "Quick check from the employer"
      : !canEdit
        ? "Check the portal"
        : manual
          ? "You’re in control"
          : filling
            ? "Filling " + filling.step + " of " + filling.total
            : approved.length
              ? "Check your answers"
              : filled
                ? "Review the form"
                : "Your answers are needed";
  const hint = submitted
    ? "Check the employer’s response before confirming in your tracker. UpNext won’t retry."
    : view.blocked
      ? "Click the picture to show you’re human. UpNext sends the application once it passes."
      : view.unsent
        ? view.message
        : !canEdit
          ? "No supported fields are visible. Check the page or continue on the employer’s site."
          : manual
            ? !view.canReview
              ? hosted
                ? "This step needs the employer’s site. Your private form won’t transfer to a different browser."
                : "Choose a field to edit it here. Finish in the employer’s browser window."
              : view.unsupported
                ? hosted
                  ? "Some controls need the employer’s site. Check all fields before submitting."
                  : "Some controls need the employer’s browser window. Check them before submitting."
                : handBack
                  ? "Answer what’s missing, then give control back. UpNext will finish."
                  : "Choose a field to edit it here. Review the employer’s form before submitting."
            : filling
              ? filling.name
              : note ||
                (approved.length
                  ? "Choose what to share. The portal can save each answer as it’s filled."
                  : "Select a field to answer here, or add your details in Profile.");
  return (
    <section ref={panel} class="agent-live" aria-label="Live application">
      <PortalView
        view={view}
        action={action}
        tap={submitted ? null : tap}
        locked={locked}
        expand={() => modal("expand")}
      />
      <div class="agent-rail">
        <div class="agent-heading">
          <div class="split">
            <span class="agent-source">
              <span /> Live form · {job.company}
            </span>
            <div class="agent-actions">
              <IconButton icon={RefreshCw} label="Check live form" disabled={locked} onClick={refresh} />
              {!handBack && (
                <IconButton
                  icon={X}
                  label="Close live form"
                  disabled={locked}
                  onClick={() => (filled || manual ? modal("close") : stop())}
                />
              )}
            </div>
          </div>
          <div role="status">
            <h2 tabIndex={-1}>{title}</h2>
            <p class="hint">{hint}</p>
          </div>
        </div>
        {!submitted && fields.length > 0 && (
          <FormRows
            fields={fields}
            manual={manual}
            locked={locked}
            active={filling?.id}
            skipped={skipped}
            haveFiles={!!documents.length}
            edit={edit}
            focus={(f) => action("focus", { field: f.id })}
            toggle={(id) =>
              omit((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
            }
          />
        )}
        <div class="agent-foot">
          <ErrorText>{error}</ErrorText>
          {filling ? (
            <Button
              icon={Pause}
              kind="outline"
              onClick={() => {
                pause.current = true;
              }}
            >
              Pause filling
            </Button>
          ) : (
            interactive && (
              <>
                {handBack && (
                  <Button onClick={giveBack} arrow busy={giving} disabled={locked}>
                    Give control back
                  </Button>
                )}
                {manual && view.canReview && (
                  <Button
                    onClick={review}
                    arrow={!handBack}
                    kind={handBack ? "outline" : ""}
                    disabled={locked}
                  >
                    Review submission
                  </Button>
                )}
                {!manual && approved.length > 0 && (
                  <Button icon={Play} disabled={locked} onClick={() => modal("answers")}>
                    Fill {plural(approved.length, "field")}
                  </Button>
                )}
                {!(handBack && manual) && (
                  <Button
                    icon={manual ? Check : Hand}
                    kind={handBack || manual || approved.length ? "outline" : ""}
                    onClick={async () => {
                      report("");
                      await action(manual ? "release" : "take");
                    }}
                    disabled={locked}
                  >
                    {manual ? "Return control" : "Take control"}
                  </Button>
                )}
              </>
            )
          )}
          {handoff}
        </div>
      </div>
      {dialog === "answers" && (
        <Modal title={"Share with " + job.company + "?"} close={close}>
          <div class="stack">
            <p>
              These values will go into the form at {view.origin}. The employer can save them before
              submission.
            </p>
            <div class="answer-review">
              {approved.map((f) => (
                <div class="answer-row" key={f.id}>
                  <div>
                    <small>
                      {f.label} · {f.suggested.source}
                    </small>
                    <p class="prose">{f.suggested.text || f.suggested.value}</p>
                  </div>
                </div>
              ))}
            </div>
            <div class="actions">
              <Button kind="outline" onClick={close}>
                Edit selection
              </Button>
              <Button
                disabled={!approved.length || locked}
                onClick={() => {
                  close();
                  fill();
                }}
              >
                Fill selected answers
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {dialog === "expand" && (
        <Modal title="Employer’s form" className="portal-large" close={close}>
          <PortalView large view={view} action={action} tap={view.blocked ? tap : null} locked={locked} />
        </Modal>
      )}
      {typeof dialog === "object" && (
        <AnswerEditor
          field={dialog}
          documents={documents}
          draft={item?.draft}
          working={working}
          save={action}
          remember={remember}
          close={close}
          error={error}
        />
      )}
      {dialog === "close" && (
        <Modal title="Close this form?" close={close}>
          <div class="stack">
            <p>
              The live browser will close. Unsaved portal edits may be lost. Your UpNext draft stays here.
            </p>
            <div class="actions">
              <Button kind="outline" onClick={close}>
                Keep working
              </Button>
              <Button
                onClick={() => {
                  close();
                  stop();
                }}
              >
                Close form
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {dialog === "submit" && (
        <Modal
          title={"Submit to " + job.company + "?"}
          close={close}
          locked={working}
          className="submit-form"
        >
          <div class="stack">
            <p>
              <strong>{job.title}</strong>
            </p>
            <img class="review-frame" src={view.image} alt="Final step of the employer’s form" />
            <p>
              This clicks Submit application on {view.origin} once. Check your answers, files and any terms
              on the form first.
            </p>
            <div class="actions">
              <Button kind="outline" onClick={close} disabled={working}>
                Back to form
              </Button>
              <Button
                busy={working}
                onClick={async () => {
                  await action("submit", { review: view.review, jobId: job.id, confirm: true });
                  close();
                  refresh();
                }}
              >
                Submit application
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
