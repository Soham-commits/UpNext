import { useEffect, useRef, useState } from "preact/hooks";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  CirclePause,
  FileCheck2,
  Hand,
  LoaderCircle,
  X,
  Zap,
} from "lucide-preact";
import { Button, CheckField, Field, IconButton, Modal, useApp } from "./parts.jsx";
import { api } from "./client.js";
import { hosted } from "./environment.js";
import { commonQuestions, plural, taskNotice } from "./domain.js";
import "./swipe-mode.css";

const modes = [
  ["review", Hand, "Review each job", "Open a draft and decide what to share."],
  ["fill", FileCheck2, "Fill and pause", "Fill supported forms in the background. You review and submit."],
  [
    "submit",
    Zap,
    "Auto apply",
    "Fill and submit the form once. Pause if a login or an answer you haven’t saved is needed.",
  ],
];

export function SwipeMode() {
  const { data, documents, save, saving, guest, dialogError } = useApp();
  const active = data.automation?.mode || "review";
  const [shown, show] = useState(false),
    [choice, set] = useState(active),
    [doc, select] = useState(""),
    [allowed, consent] = useState(false),
    [terms, accept] = useState(false);
  if (guest) return null;
  const on = active !== "review";
  const begin = () => {
    set(active);
    consent(false);
    accept(!!data.automation?.terms);
    select((documents.find((d) => d.id === data.automation?.document) || documents[0])?.id || "");
    show(true);
  };
  const close = () => show(false);
  const change = async () => {
    if (choice !== "review" && !allowed) return;
    const ok = await save((d) => ({
      ...d,
      automation: {
        mode: choice,
        document: choice === "review" ? "" : doc,
        terms: choice === "submit" && terms,
      },
    }));
    if (ok) close();
  };
  const answered = commonQuestions.filter((q) =>
    data.profile.answers.some((a) => a.id === "common-" + q.id),
  ).length;
  const label = active === "submit" ? "Auto apply on" : active === "fill" ? "Auto fill on" : "Auto apply";
  return (
    <>
      <button
        class={"swipe-mode" + (on ? " on" : "")}
        type="button"
        aria-label={"Swipe settings · " + label}
        aria-haspopup="dialog"
        onClick={begin}
        disabled={saving}
      >
        <Zap aria-hidden="true" />
        <span>{active === "fill" ? "Auto fill" : "Auto apply"}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      {shown && (
        <Modal title="When I swipe right" close={close} locked={saving} className="swipe-mode-modal">
          <div class="stack">
            <div class="swipe-picks" role="group" aria-label="Application mode">
              {modes.map(([value, Icon, title, body]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={choice === value}
                  onClick={() => {
                    set(value);
                    consent(false);
                  }}
                >
                  <Icon />
                  <span>
                    <strong>{title}</strong>
                    <small>{body}</small>
                  </span>
                  <i>{choice === value && <Check />}</i>
                </button>
              ))}
            </div>
            {choice !== "review" && (
              <>
                <Field
                  label="Résumé to share"
                  value={doc}
                  onValue={(value) => {
                    select(value);
                    consent(false);
                  }}
                  options={[["", "Don’t attach a file"], ...documents.map((d) => [d.id, d.name])]}
                />
                {!doc && (
                  <p class="hint">
                    Most employers require a résumé. Without one, UpNext has to stop and ask you.
                  </p>
                )}
                <a class="swipe-answers" href="#profile/answers" onClick={close}>
                  <span>
                    <strong>Common questions</strong>
                    <small>
                      {answered} of {commonQuestions.length} answered. Each one saves a stop.
                    </small>
                  </span>
                  <ArrowRight aria-hidden="true" />
                </a>
                <p class="muted swipe-disclosure">
                  Only for the cards you choose. Your preferences and filters still apply. The bell will
                  tell you when an employer needs you.
                  {hosted ? " Private browsers close after eight minutes." : ""}
                </p>
                <CheckField checked={allowed} onChange={consent}>
                  When I swipe right or tap Apply on a card, UpNext may share my contact details, approved
                  answers{doc ? " and selected résumé" : ""} with that employer
                  {choice === "submit" ? " and submit a complete form without another review" : ""}.
                </CheckField>
                {choice === "submit" && (
                  <CheckField checked={terms} onChange={accept}>
                    Accept the application and privacy terms an employer requires. UpNext never agrees to
                    marketing, WhatsApp messages or contracts for me.
                  </CheckField>
                )}
              </>
            )}
            {dialogError && (
              <p role="alert" class="error-text">
                {dialogError}
              </p>
            )}
            <Button busy={saving} onClick={change} disabled={choice !== "review" && !allowed}>
              {choice === "submit"
                ? "Enable auto apply"
                : choice === "fill"
                  ? "Enable automatic filling"
                  : "Review each job"}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function ApplicationSignal({ suppressed }) {
  const { user, data, openJob, go, dialog, page, arg, save } = useApp();
  const [current, show] = useState(null);
  const seen = useRef(new Set());
  const tasks = user.tasks || [];
  const notices = tasks.map((t) => taskNotice(data, t)).filter((n) => n && !n.read && n.manual);
  const key = notices.map((n) => n.id).join();
  useEffect(() => {
    if (
      suppressed ||
      dialog ||
      document.querySelector("dialog[open]") ||
      page === "notifications" ||
      page === "apply"
    )
      return;
    const next = notices.find((n) => !seen.current.has(n.id));
    if (!next) return;
    seen.current.add(next.id);
    show(next.id);
  }, [key, dialog, page, arg, suppressed]);
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => show(null), 8500);
    return () => clearTimeout(t);
  }, [current]);
  const selected = notices.find((n) => n.id === current);
  const target = selected && data.tracks.find((t) => t.job.id === selected.job)?.job;
  if (suppressed || !target || page === "notifications" || page === "apply" || dialog) return null;
  return (
    <div class="app-signal" role="status" aria-live="polite" key={current}>
      <button
        type="button"
        onClick={() => {
          show(null);
          if (notices.length > 1) go("notifications");
          else {
            save((d) => ({
              ...d,
              seenApplications: [current, ...(d.seenApplications || [])].slice(0, 300),
            }));
            openJob(target, selected.id.endsWith("-needs"));
          }
        }}
      >
        <Bell />
        <span>
          <strong>
            {notices.length > 1 ? plural(notices.length, "application") + " need you" : selected.title}
          </strong>
          <small>{notices.length > 1 ? "See all in Notifications" : target.title}</small>
        </span>
        <ArrowRight />
      </button>
      <IconButton icon={X} label="Dismiss application alert" onClick={() => show(null)} />
    </div>
  );
}

export function RunningApplications() {
  const { user, data, mutate, saving } = useApp();
  const rows = (user.tasks || []).filter((t) => t.status === "running");
  if (!rows.length) return null;
  return (
    <section class="panel list-panel active-applications" aria-label="In progress">
      {rows.map((row) => {
        const job = data.tracks.find((t) => t.job.id === row.job)?.job;
        if (!job) return null;
        return (
          <div class="note-row" key={row.task}>
            <div class="option-row">
              <LoaderCircle class="spin" />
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
    </section>
  );
}
