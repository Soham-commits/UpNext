import { useState, useRef, useEffect } from "preact/hooks";
import {
  ArrowLeft,
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  FileText,
  PenLine,
  ShieldCheck,
  LockKeyhole,
  KeyRound,
} from "lucide-preact";
import {
  Button,
  IconButton,
  Logo,
  SearchFields,
  Personal,
  Links,
  Upload,
  Field,
  ErrorText,
  Modal,
} from "./parts.jsx";
import { api, profileError, githubData, fillGaps, cleanProfile } from "./client.js";
import { initialPrefs, initialProfile, blank, samples, trim, normalized } from "./domain.js";
import "./setup.css";

export function Access({ close, enter }) {
  const [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [err, error] = useState("");
  async function unlock(e) {
    e.preventDefault();
    setBusy(true);
    try {
      enter(await api("login", { code }));
    } catch (e) {
      error(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal title="Open your workspace" close={close} locked={busy}>
      <form class="stack" onSubmit={unlock}>
        <p>Use the access code from Profile → Access & data on your other device.</p>
        <Field
          label="Access code"
          icon={KeyRound}
          autoComplete="off"
          required
          maxLength={80}
          data-focus
          value={code}
          onValue={setCode}
        />
        <ErrorText>{err}</ErrorText>
        <Button arrow type="submit" busy={busy}>
          Open workspace
        </Button>
      </form>
    </Modal>
  );
}

function Gallery({ index, change, choose, chosen }) {
  const start = useRef();
  const count = samples.length;
  const step = (n) => change((index + count + n) % count);
  return (
    <section class="art-board" aria-label="Explore example roles" aria-roledescription="carousel">
      <div class="art-heading">
        <span>Explore roles</span>
        <span>
          {String(index + 1).padStart(2, "0")} <span>/ 09</span>
        </span>
      </div>
      <div
        class="poster-space"
        onPointerDown={(e) => {
          start.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (start.current == null) return;
          const distance = e.clientX - start.current;
          if (Math.abs(distance) > 34) step(distance > 0 ? -1 : 1);
          start.current = null;
        }}
        onPointerCancel={() => (start.current = null)}
      >
        {samples.map((job, n) => {
          const offset = ((n - index + 13) % 9) - 4;
          return (
            <div class="art-cover" key={job.id} data-slot={offset} aria-hidden="true">
              <img src={`/pictures/${job.cover}.webp`} alt="" draggable={false} />
            </div>
          );
        })}
      </div>
      <div class="art-controls">
        <IconButton label="Previous role" icon={ArrowLeft} onClick={() => step(-1)} />
        <button
          type="button"
          onClick={choose}
          class="art-select"
          aria-label={"Use " + samples[index].title}
        >
          <span aria-live="polite">{samples[index].title}</span>
          {chosen ? <Check /> : <ArrowDownLeft />}
        </button>
        <IconButton label="Next role" icon={ArrowRight} onClick={() => step(1)} />
      </div>
    </section>
  );
}

const steps = ["Search", "Profile", "Review"];
function Steps({ step, move }) {
  return (
    <nav class="steps" aria-label="Setup steps">
      {steps.map((name, i) => (
        <button
          type="button"
          key={name}
          disabled={i >= step}
          aria-current={i === step ? "step" : undefined}
          onClick={() => move(i)}
        >
          {i < step ? <Check /> : <span>{String(i + 1).padStart(2, "0")}</span>}
          {name}
        </button>
      ))}
    </nav>
  );
}
export function Onboarding({ enter, destination }) {
  const [step, setStep] = useState(0),
    [profile, setProfile] = useState(initialProfile),
    [prefs, setPrefs] = useState(initialPrefs);
  const [index, change] = useState(0),
    [upload, select] = useState(null),
    [busy, working] = useState(false),
    [reading, read] = useState(false);
  const [err, error] = useState(""),
    [info, setInfo] = useState(""),
    [access, setAccess] = useState(false);
  const beforeImport = useRef(initialProfile),
    title = useRef();
  const open = (access) => enter(access, destination);
  function move(n) {
    if (reading || busy) return;
    if (n === 1 && step === 0) {
      setPrefs({ ...prefs, role: trim(prefs.role), location: trim(prefs.location) });
    }
    setStep(n);
    error("");
  }
  useEffect(() => {
    document.title = steps[step] + " · Get started — UpNext";
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [step]);
  function sync(q) {
    setPrefs(q);
    if (!trim(q.role)) return;
    const idx = samples.findIndex((j) => normalized(j.title).includes(normalized(q.role)));
    if (idx >= 0) change(idx);
  }
  async function finish(skip = false) {
    if (busy || reading) return;
    error("");
    working(true);
    try {
      const p = skip ? initialProfile : cleanProfile(profile);
      const result = await api("start", {
        data: blank(p, skip ? initialPrefs : prefs),
        document: skip ? null : upload?.document,
      });
      open(result);
    } catch (e) {
      error(e.message);
      working(false);
    }
  }
  async function next(e) {
    e.preventDefault();
    if (busy || reading) return;
    if (step === 0) return move(1);
    const issue = profileError(profile);
    if (issue) return error(issue);
    if (step === 2) return finish();
    let p = cleanProfile(profile);
    if (p.github) {
      working(true);
      error("");
      try {
        p = fillGaps(p, await githubData(p.github));
      } catch {
        setInfo("We couldn’t read this public GitHub profile. We kept the link for you to check.");
      } finally {
        working(false);
      }
    }
    setProfile(p);
    move(2);
  }
  const poster = samples[index];
  return (
    <main class="setup">
      <header class="setup-header">
        <Logo />
        <div class="sign-actions">
          <button type="button" class="access-link" onClick={() => setAccess(true)} disabled={busy}>
            Open workspace <ArrowUpRight />
          </button>
          <button type="button" class="skip" onClick={() => finish(true)} disabled={busy || reading}>
            Skip setup <ArrowRight />
          </button>
        </div>
      </header>
      <div class={"setup-grid step-" + step}>
        <div class="setup-form">
          <Steps step={step} move={move} />
          <form class="step-inner" key={step} onSubmit={next}>
            <div class="step-title">
              <h1 ref={title} tabIndex="-1">
                {step === 0 ? (
                  <>
                    What’s your <br />
                    next role?
                  </>
                ) : step === 1 ? (
                  <>
                    Bring your <br />
                    profile.
                  </>
                ) : (
                  <>Look good?</>
                )}
              </h1>
              <p>
                {
                  [
                    "Tell us what you’re looking for. You can change it anytime.",
                    "Start with any of these. You’ll review the details next.",
                    "Check what we’ll use for your search. Every field is optional.",
                  ][step]
                }
              </p>
            </div>
            {step === 0 && <SearchFields short value={prefs} set={sync} />}
            {step === 1 && (
              <>
                <Upload
                  file={upload?.document}
                  onBusy={read}
                  onError={error}
                  onChange={(item) => {
                    if (item) {
                      beforeImport.current = profile;
                      setProfile(fillGaps(profile, item.fields));
                    } else
                      setProfile({
                        ...beforeImport.current,
                        github:
                          profile.github === upload?.fields.github
                            ? beforeImport.current.github
                            : profile.github,
                        linkedin:
                          profile.linkedin === upload?.fields.linkedin
                            ? beforeImport.current.linkedin
                            : profile.linkedin,
                      });
                    select(item);
                    setInfo("");
                    error("");
                  }}
                />
                <Links profile={profile} set={setProfile} />
                <p class="hint">
                  We can read your résumé and public GitHub details. To import LinkedIn experience, upload
                  its PDF.
                </p>
              </>
            )}
            {step === 2 && (
              <>
                <button class="review-search" type="button" onClick={() => move(0)}>
                  <span>
                    {prefs.role || "All roles"}
                    <small>
                      {[prefs.location || "All locations", prefs.mode || "Any workplace"].join(" · ")}
                    </small>
                  </span>
                  <PenLine />
                </button>
                {(upload || info) && <p class="hint">{info || upload.note}</p>}
                <Personal profile={profile} set={setProfile} extended={false} />
                <details class="disclosure" open={!!profileError(profile)}>
                  <summary>
                    Experience, education & links <ChevronRight />
                  </summary>
                  <div class="stack compact">
                    {upload && (
                      <p class="hint">
                        <FileText />
                        {upload.document.name}
                      </p>
                    )}
                    {[
                      ["summary", "About you"],
                      ["experience", "Experience"],
                      ["education", "Education"],
                    ].map(([key, label]) => (
                      <Field
                        label={label}
                        as="textarea"
                        rows={3}
                        value={profile[key]}
                        maxLength={4000}
                        onValue={(v) => setProfile({ ...profile, [key]: v })}
                      />
                    ))}
                    <div class="pair">
                      <Field
                        label="Location"
                        value={profile.city}
                        onValue={(city) => setProfile({ ...profile, city })}
                      />
                      <Field
                        label="Phone"
                        value={profile.phone}
                        onValue={(phone) => setProfile({ ...profile, phone })}
                      />
                    </div>
                    <Links profile={profile} set={setProfile} />
                  </div>
                </details>
              </>
            )}
            <ErrorText>{err}</ErrorText>
            <div class="continue">
              {step > 0 && (
                <Button
                  kind="outline"
                  disabled={busy || reading}
                  icon={ArrowLeft}
                  onClick={() => move(step - 1)}
                >
                  Back
                </Button>
              )}
              <Button type="submit" disabled={reading} busy={busy} arrow>
                {step === 2 ? "Open UpNext" : step === 1 ? "Review profile" : "Continue"}
              </Button>
            </div>
            {step === 0 ? (
              <p class="under-step">
                <LockKeyhole />
                No signup or AI key needed
              </p>
            ) : step === 1 ? (
              <button
                class="text-link centered"
                type="button"
                disabled={busy || reading}
                onClick={() => {
                  select(null);
                  setProfile(initialProfile);
                  setInfo("");
                  move(2);
                }}
              >
                Add my profile later
              </button>
            ) : (
              <p class="under-step">
                <ShieldCheck />
                Saved to your workspace on this server
              </p>
            )}
          </form>
        </div>
        <Gallery
          index={index}
          change={change}
          chosen={prefs.role === poster.title}
          choose={() => {
            setPrefs({ ...prefs, role: poster.title });
            if (step === 0) document.querySelector(".setup-form input")?.focus({ preventScroll: true });
          }}
        />
      </div>
      <button type="button" class="access-mobile" onClick={() => setAccess(true)}>
        Open an existing workspace <ArrowUpRight />
      </button>
      {access && <Access close={() => setAccess(false)} enter={open} />}
    </main>
  );
}
