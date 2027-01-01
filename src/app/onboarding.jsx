import { hosted, signups } from "./environment.js";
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
} from "./parts.jsx";
import { Access } from "./access.jsx";
import { CommonFields, missingCommon, withCommon } from "./setup-apply.jsx";
import { commonFrom } from "./resume.js";
import { profileError, githubData, fillGaps, cleanProfile } from "./client.js";
import {
  initialPrefs,
  initialProfile,
  blank,
  searchFromUrl,
  searchLabel,
  trim,
  normalized,
  parts,
} from "./domain.js";
import { RolePoster, roles } from "./artwork.jsx";
import "./setup.css";

function Gallery({ index, change, choose, chosen }) {
  const start = useRef();
  const count = roles.length;
  const step = (n) => change((index + count + n) % count);
  return (
    <section class="art-board" aria-label="Role search shortcuts" aria-roledescription="carousel">
      <div class="art-heading">
        <span>Explore roles</span>
        <span>
          {String(index + 1).padStart(2, "0")} <span>/ {String(count).padStart(2, "0")}</span>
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
        {roles.map((role, n) => {
          const half = Math.floor(count / 2);
          const offset = ((n - index + count + half) % count) - half;
          return (
            <div class="art-cover" key={role} data-slot={offset} aria-hidden="true">
              <RolePoster index={n} />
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
          aria-pressed={chosen}
          aria-label={"Use " + roles[index]}
        >
          <span aria-live="polite">{roles[index]}</span>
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
export function Onboarding({ enter, destination, browse, setupPrefs, legacy }) {
  const [step, setStep] = useState(0),
    [profile, setProfile] = useState(initialProfile),
    [prefs, setPrefs] = useState(() => setupPrefs || searchFromUrl(initialPrefs, location.search));
  const [index, change] = useState(0),
    [upload, select] = useState(null),
    [busy, working] = useState(false),
    [reading, read] = useState(false);
  const [err, error] = useState(""),
    [info, setInfo] = useState(""),
    [access, setAccess] = useState(false);
  const beforeImport = useRef(initialProfile),
    title = useRef();
  // What the résumé answered, and what is left to ask. Fixed on arrival, so a
  // box never disappears while someone types in it.
  const [found, setFound] = useState([]),
    [missing, setMissing] = useState([]);
  const open = (account) =>
    enter(account, destination, access === "start" && signups ? { setup: true } : undefined);
  function check(p) {
    const known = commonFrom(p);
    const fresh = Object.fromEntries(
      Object.entries(known).filter(([id]) => !p.answers.some((a) => a.id === "common-" + id)),
    );
    const next = withCommon(p, fresh);
    setProfile(next);
    setFound(next.answers.map((a) => a.id.replace("common-", "")));
    setMissing(missingCommon(next));
  }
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
    const idx = roles.findIndex((j) => normalized(j).includes(normalized(q.role)));
    if (idx >= 0) change(idx);
  }
  async function next(e) {
    e.preventDefault();
    if (busy || reading) return;
    if (step === 0) return signups ? move(1) : browse(prefs);
    const issue = profileError(profile);
    if (issue) return error(issue);
    if (step === 2) return setAccess("start");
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
    check(p);
    move(2);
  }
  const poster = roles[index];
  const selections = parts(prefs.role);
  const chosen = selections.some((s) => normalized(s) === normalized(poster));
  return (
    <main class="setup">
      <header class="setup-header">
        <Logo />
        <div class="sign-actions">
          <button type="button" class="access-link" onClick={() => setAccess("login")} disabled={busy}>
            Sign in <ArrowUpRight />
          </button>
          <button type="button" class="skip" onClick={() => browse(prefs)} disabled={busy || reading}>
            Browse jobs <ArrowRight />
          </button>
        </div>
      </header>
      <div
        class={
          "setup-grid step-" + step + (prefs.type === "Internship" || prefs.start ? " with-timing" : "")
        }
      >
        <div class="setup-form">
          {signups && <Steps step={step} move={move} />}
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
                    "Any profession, any level. Separate roles with commas.",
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
                      {searchLabel({ ...prefs, role: "" }).replace(/^All roles(?: · )?/, "") ||
                        "All locations and job types"}
                    </small>
                  </span>
                  <PenLine />
                </button>
                {(upload || info) && <p class="hint">{info || upload.note}</p>}
                <Personal profile={profile} set={setProfile} extended={false} />
                {found.length > 0 && (
                  <section class="stack compact setup-common">
                    <h2>From your résumé</h2>
                    <CommonFields ids={found} profile={profile} set={setProfile} />
                  </section>
                )}
                {missing.length > 0 && (
                  <details class="disclosure setup-common" open={!!upload}>
                    <summary>
                      Questions most forms ask ({missing.length}) <ChevronRight />
                    </summary>
                    <div class="stack compact">
                      <p class="hint">Answer once and UpNext fills them in. Skip any you like.</p>
                      <CommonFields ids={missing} profile={profile} set={setProfile} />
                    </div>
                  </details>
                )}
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
                {step === 2 ? "Continue to sign-in" : step === 1 ? "Review profile" : signups ? "Continue" : "See jobs"}
              </Button>
            </div>
            {step === 0 ? (
              <p class="under-step">
                <LockKeyhole />
                Browse live jobs without signing up
              </p>
            ) : step === 1 ? (
              <button
                class="text-link centered"
                type="button"
                disabled={busy || reading}
                onClick={() => {
                  select(null);
                  check(initialProfile);
                  setInfo("");
                  move(2);
                }}
              >
                Add my profile later
              </button>
            ) : (
              <p class="under-step">
                <ShieldCheck />
                {hosted
                  ? "Encrypted on the server and available across devices"
                  : "Saved locally with your own sign-in"}
              </p>
            )}
          </form>
        </div>
        <Gallery
          index={index}
          change={change}
          chosen={chosen}
          choose={() => {
            const role = (
              chosen
                ? selections.filter((s) => normalized(s) !== normalized(poster))
                : [...selections, poster]
            ).join(", ");
            if (role.length > 160) return error("Keep your role choices under 160 characters.");
            setPrefs({ ...prefs, role });
            error("");
            if (step === 0) document.querySelector(".setup-form input")?.focus({ preventScroll: true });
          }}
        />
      </div>
      {access && (
        <Access
          legacy={legacy}
          initial={access}
          close={() => setAccess(false)}
          enter={open}
          data={blank(access === "start" ? cleanProfile(profile) : initialProfile, prefs)}
          file={access === "start" ? upload?.document : null}
        />
      )}
    </main>
  );
}
