import { useState } from "preact/hooks";
import { ChevronRight, X, Zap } from "lucide-preact";
import { Button, CheckField, Field, IconButton, Modal, useApp } from "./parts.jsx";
import { Consent } from "./swipe-mode.jsx";
import { commonQuestions, searchLabel, trim, uid } from "./domain.js";
import "./swipe-mode.css";

// What nearly every form asks. The rest are in Profile, and one a form needs
// is asked when it comes up.
const core = "country title company years notice expected authorized sponsorship relocate office".split(
  " ",
);
const answerTo = (profile, id) => profile.answers.find((a) => a.id === "common-" + id)?.answer || "";
export function withCommon(profile, given) {
  const ids = new Set(Object.keys(given).map((id) => "common-" + id));
  const items = commonQuestions
    .filter((q) => trim(given[q.id]))
    .map((q) => ({ id: "common-" + q.id, question: q.question, answer: trim(given[q.id]) }));
  return { ...profile, answers: [...items, ...profile.answers.filter((a) => !ids.has(a.id))] };
}
export const missingCommon = (profile) => [
  ...["phone", "city"].filter((key) => !trim(profile[key])),
  ...core.filter((id) => !trim(answerTo(profile, id))),
];
export function CommonFields({ ids, profile, set }) {
  return (
    <div class="pair">
      {ids.map((id) => {
        if (id === "phone" || id === "city")
          return (
            <Field
              key={id}
              label={id === "phone" ? "Phone number" : "City you live in"}
              type={id === "phone" ? "tel" : "text"}
              maxLength={id === "phone" ? 30 : 100}
              value={profile[id]}
              onValue={(value) => set({ ...profile, [id]: value })}
            />
          );
        const q = commonQuestions.find((q) => q.id === id);
        return (
          <Field
            key={id}
            label={q.question}
            placeholder={q.placeholder}
            maxLength={200}
            value={answerTo(profile, id)}
            onValue={(value) => set(withCommon(profile, { [id]: value }))}
            options={
              q.options && [
                ["", "Ask me each time"],
                ...q.options.map((o) => (Array.isArray(o) ? o : [o, o])),
              ]
            }
          />
        );
      })}
    </div>
  );
}

// One screen to turn on Auto apply. Nothing is ticked for anyone, and leaving
// keeps "Review each job".
export function FinishSetup({ welcome }) {
  const { data, documents, close, save, saving, go, dialogError } = useApp();
  const [doc, select] = useState(documents[0]?.id || "");
  const [allowed, consent] = useState(false),
    [writes, write] = useState(false),
    [terms, accept] = useState(false),
    [daily, repeat] = useState(false),
    [max, limit] = useState("5");
  const [profile, setProfile] = useState(data.profile);
  const [missing] = useState(() => missingCommon(data.profile));
  const canRepeat =
    data.routines.length < 12 && !data.routines.some((r) => r.enabled && r.action === "apply");
  const skip = async () => {
    await save((d) => ({
      ...d,
      automation: d.automation || { mode: "review", document: "", terms: false, writes: false },
    }));
    close();
  };
  async function finish(e) {
    e.preventDefault();
    if (!allowed) return;
    const now = new Date();
    const ok = await save(
      (d) => ({
        ...d,
        profile: { ...d.profile, phone: profile.phone, city: trim(profile.city), answers: profile.answers },
        automation: { mode: "submit", document: doc, terms, writes },
        routines:
          daily && canRepeat
            ? [
                {
                  ...{
                    id: uid(),
                    name: "Daily auto apply",
                    query: d.prefs,
                    action: "apply",
                    enabled: true,
                  },
                  ...{ frequency: "Daily", weekday: "Mon", time: "09:00", max: Number(max) },
                  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  ...{ since: now.toISOString(), lastDay: "", results: [] },
                },
                ...d.routines,
              ]
            : d.routines,
      }),
      "Auto apply is on",
    );
    if (ok) go("jobs");
  }
  return (
    <Modal
      title="Turn on Auto apply"
      kicker={welcome ? "Last step" : "Finish setup"}
      close={skip}
      locked={saving}
      className="swipe-mode-modal setup-apply"
    >
      <form class="stack" onSubmit={finish}>
        <p class="muted">
          Swipe right and UpNext fills, writes and submits the application. It asks you only for a login or
          something it can’t know.
        </p>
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
          <p class="hint">Most employers require a résumé. Without one, UpNext has to stop and ask you.</p>
        )}
        {missing.length > 0 && (
          <details class="disclosure" open={!welcome}>
            <summary>
              Questions most forms ask ({missing.length} left) <ChevronRight />
            </summary>
            <CommonFields ids={missing} profile={profile} set={setProfile} />
          </details>
        )}
        <Consent submits {...{ doc, allowed, consent, writes, write, terms, accept }} />
        {canRepeat && (
          <div class="setup-daily">
            <CheckField checked={daily} onChange={repeat}>
              Also apply every day to new exact matches for {searchLabel(data.prefs)}, without showing me
              first.
            </CheckField>
            {daily && (
              <>
                <Field
                  label="Daily maximum"
                  value={max}
                  onValue={limit}
                  options={["5", "10", "25"].map((n) => [n, "Up to " + n + " applications a day"])}
                />
                <p class="hint">Runs at 9:00 in the morning. Pause or change it in Routines.</p>
              </>
            )}
          </div>
        )}
        {dialogError && (
          <p role="alert" class="error-text">
            {dialogError}
          </p>
        )}
        <div class="takeover-actions">
          <Button type="submit" arrow busy={saving} disabled={!allowed}>
            Turn on Auto apply
          </Button>
          <Button kind="outline" onClick={skip} disabled={saving}>
            Not now
          </Button>
        </div>
        <p class="hint">Not now keeps “Review each job”. You can turn this on from All jobs.</p>
      </form>
    </Modal>
  );
}

// For profiles made before Auto apply was part of getting started. Turning it
// on, choosing "Not now" or closing this answers it for good.
export function SetupPrompt() {
  const { data, open, save } = useApp();
  if (data.automation) return null;
  return (
    <section class="panel setup-prompt" aria-label="Finish setup">
      <Zap aria-hidden="true" />
      <span>
        <strong>Finish setup for one-swipe apply</strong>
        <small>Choose your résumé and what UpNext may share. About a minute.</small>
      </span>
      <Button kind="soft sm" onClick={() => open({ kind: "setup" })}>
        Finish setup
      </Button>
      <IconButton
        icon={X}
        label="Dismiss setup"
        onClick={() =>
          save((d) => ({
            ...d,
            automation: { mode: "review", document: "", terms: false, writes: false },
          }))
        }
      />
    </section>
  );
}
