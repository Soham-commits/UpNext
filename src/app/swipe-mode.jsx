import { useState } from "preact/hooks";
import { ArrowRight, Check, ChevronDown, FileCheck2, Hand, Zap } from "lucide-preact";
import { Button, CheckField, Field, Modal, useApp } from "./parts.jsx";
import { hosted } from "./environment.js";
import { commonQuestions } from "./domain.js";
import "./swipe-mode.css";

const modes = [
  ["review", Hand, "Review each job", "Open a draft and decide what to share."],
  ["fill", FileCheck2, "Fill and pause", "Fill supported forms in the background. You review and submit."],
  [
    "submit",
    Zap,
    "Auto apply",
    "Fill, write and submit from start to end. Ask only for a login or something it can’t know.",
  ],
];

export function SwipeMode() {
  const { user, data, documents, save, saving, guest, dialogError } = useApp();
  const active = data.automation?.mode || "review";
  const [shown, show] = useState(false),
    [choice, set] = useState(active),
    [doc, select] = useState(""),
    [allowed, consent] = useState(false),
    [terms, accept] = useState(false),
    [writes, write] = useState(true);
  if (guest) return null;
  const on = active !== "review";
  const begin = () => {
    set(active);
    consent(false);
    accept(!!data.automation?.terms);
    write(data.automation?.writes !== false);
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
        writes: choice !== "review" && writes,
      },
    }));
    if (ok) close();
  };
  const answered =
    commonQuestions.filter((q) => data.profile.answers.some((a) => a.id === "common-" + q.id)).length +
    (data.profile.city ? 1 : 0);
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
                      {answered} of {commonQuestions.length + 1} answered. Each one saves a stop.
                    </small>
                  </span>
                  <ArrowRight aria-hidden="true" />
                </a>
                <p class="muted swipe-disclosure">
                  Only for the cards you choose. Keep swiping while UpNext fills the forms. If one gets
                  stuck, it asks you, then carries on once you give control back.
                  {hosted ? " Keep this tab open while it works." : ""}
                </p>
                <CheckField checked={allowed} onChange={consent}>
                  When I swipe right or tap Apply on a card, UpNext may share my contact details, approved
                  answers{doc ? " and selected résumé" : ""} with that employer
                  {choice === "submit" ? " and submit a complete form without another review" : ""}.
                </CheckField>
                <CheckField checked={writes} onChange={write}>
                  Write open answers for me, like “Why do you want to join us?”, using my profile
                  {user.connections?.ai ? " and " + user.connections.ai : ""}. Facts it can’t find are still
                  asked.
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
