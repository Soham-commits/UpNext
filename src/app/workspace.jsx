import { hosted } from "./environment.js";
import { ApplicationSignal, PendingQuestions, Takeover } from "./takeover.jsx";
import { FinishSetup } from "./setup-apply.jsx";
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "preact/hooks";
import { Check, X } from "lucide-preact";
import { api, documentBlob, isActive } from "./client.js";
import { plainText } from "./resume.js";
import { Access } from "./access.jsx";
import { Workspace, Logo, Button, IconButton, Modal } from "./parts.jsx";
import {
  initialPrefs,
  searchFromUrl,
  notice,
  applyNotice,
  makeTrack,
  moveTrack,
  sameJob,
} from "./domain.js";
import { Navigation, Command, Tour } from "./navigation.jsx";
import { Home, Notifications, Tracker, Routines } from "./activity.jsx";
import { Jobs, AddJob } from "./jobs.jsx";
import { JobDetail } from "./opportunity.jsx";
import { appliesItself } from "./browse.js";
import { Profile } from "./profile.jsx";
import { AutoEmail, Outreach, Composer, ConnectDialog } from "./outreach.jsx";
import "./workspace.css";
import "./deck.css";

const routes = {
  home: "Home",
  jobs: "All jobs",
  tracker: "Application tracker",
  profile: "Profile",
  notifications: "Notifications",
  routines: "Routines",
  outreach: "Outreach",
  job: "Job details",
  apply: "Prepare application",
};
function route() {
  const parts = location.hash.slice(1).split("/");
  if (!Object.hasOwn(routes, parts[0])) return ["home", ""];
  try {
    return [parts[0], decodeURIComponent(parts[1] || "")];
  } catch {
    return ["home", ""];
  }
}

// Serialize edits so a slow save cannot overwrite a subsequent action.
function useAccount(initial, toast, edits, exit) {
  const [user, setUser] = useState(initial),
    [saving, setSaving] = useState(false),
    [stale, setStale] = useState(false);
  const current = useRef(initial),
    queue = useRef(Promise.resolve()),
    pending = useRef(0);
  function replace(next) {
    current.current = next;
    setUser(next);
  }
  const mutate = useCallback((operation, message) => {
    pending.current++;
    setSaving(true);
    const work = queue.current.then(async () => {
      try {
        if (!isActive(initial)) return false;
        const next = await operation(current.current);
        if (!isActive(initial)) return false;
        if (next) replace(next);
        if (message && next) toast(message);
        return !!next;
      } catch (e) {
        if (e.status === 401 || (e.status === 409 && /workspace|reload/i.test(e.message))) setStale(true);
        else toast(e.message, true);
        return false;
      } finally {
        pending.current--;
        if (!pending.current) setSaving(false);
      }
    });
    queue.current = work;
    return work;
  }, []);
  const save = useCallback(
    (change, message) =>
      mutate(async (user) => {
        const data = change(user.data);
        if (data === user.data) return null;
        return api("state", { data, version: user.version }, { method: "PUT" });
      }, message),
    [],
  );
  useEffect(() => {
    if (initial.guest) return;
    let active = true;
    const sync = async (checkAccess = false) => {
      if ((document.hidden && checkAccess !== true) || pending.current || !isActive(initial)) return;
      const prev = current.current;
      try {
        const fresh = await api("session");
        if (!active || pending.current || prev !== current.current) return;
        if (fresh?.id !== prev.id) {
          exit();
          return;
        }
        if (
          fresh.version !== prev.version ||
          fresh.hasCode !== prev.hasCode ||
          JSON.stringify(fresh.tasks) !== JSON.stringify(prev.tasks) ||
          JSON.stringify(fresh.connections) !== JSON.stringify(prev.connections) ||
          JSON.stringify(fresh.documents) !== JSON.stringify(prev.documents)
        )
          replace(fresh);
      } catch {
        /* Leave the last saved version visible while offline. */
      }
    };
    const leave = (e) => {
      if (pending.current || edits.size) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const channel =
      typeof BroadcastChannel === "function" ? new BroadcastChannel("upnext.session." + initial.id) : null;
    if (channel)
      channel.onmessage = ({ data }) => {
        // A closed session also invalidates a draft behind an employer form.
        if (data === "check") sync(true);
      };
    const timer = setInterval(sync, hosted ? 240000 : 45000);
    addEventListener("focus", sync);
    addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    addEventListener("beforeunload", leave);
    return () => {
      active = false;
      channel?.close();
      clearInterval(timer);
      removeEventListener("focus", sync);
      removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
      removeEventListener("beforeunload", leave);
    };
  }, []);
  // Only poll while a job is active. Keep a later swipe or edit in place
  // if a slower poll was started on the previous account version.
  const running = user.tasks?.some((t) => ["running", "queued"].includes(t.status));
  useEffect(() => {
    if (!running || initial.guest) return;
    let done = false,
      reading = false;
    const check = async () => {
      if (document.hidden || reading || pending.current || !isActive(initial)) return;
      const started = current.current;
      reading = true;
      try {
        // Start the next one in line as soon as there is room for it.
        const count = (status) => started.tasks.filter((t) => t.status === status).length;
        const ready = count("queued") > 0 && count("running") < 3;
        const tasks = await (ready ? api("applications/next", {}) : api("applications"));
        if (
          !done &&
          current.current === started &&
          !pending.current &&
          JSON.stringify(tasks) !== JSON.stringify(started.tasks)
        )
          replace({ ...started, tasks });
      } catch {
        /* Reconnect at the next interval or focus. */
      } finally {
        reading = false;
      }
    };
    // The hosted site pays for every check out of a small monthly allowance.
    const timer = setInterval(check, hosted ? 9000 : 3300);
    document.addEventListener("visibilitychange", check);
    return () => {
      done = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [running]);
  return { user, save, mutate, saving, stale, setStale, replace };
}

// A tab can stay open for days. When someone returns to it and a newer version
// has been published, load that, unless it would interrupt what they're doing.
function useFreshVersion(idle) {
  const ready = useRef(idle);
  ready.current = idle;
  useEffect(() => {
    const file = document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute("src");
    if (!file) return;
    let checked = Date.now();
    async function check() {
      if (document.hidden || Date.now() - checked < 60_000) return;
      checked = Date.now();
      try {
        const page = await fetch(location.pathname, { cache: "no-store" });
        const html = page.ok ? await page.text() : "";
        if (html.includes("/assets/") && !html.includes(file) && ready.current()) location.reload();
      } catch {
        /* Offline. Look again next time. */
      }
    }
    document.addEventListener("visibilitychange", check);
    addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      removeEventListener("focus", check);
    };
  }, []);
}
export function WorkspaceApp({ initial, exit, enter, legacy }) {
  const guest = initial.guest;
  const [[page, arg], setPage] = useState(route);
  const [dialog, open] = useState(null),
    [tour, setTour] = useState(null);
  const [msg, setMsg] = useState(),
    timer = useRef();
  const [q, setQ] = useState(() => {
      return (
        initial.query ||
        (!guest && page === "jobs"
          ? searchFromUrl(initial.data.prefs, location.search)
          : initial.data.prefs)
      );
    }),
    [feed, setFeed] = useState(null);
  // The search that also shows sites UpNext can't apply on, and whether that is
  // because everything it can apply to has been decided.
  const [otherSites, showOtherSites] = useState(null);
  const [recent, remember] = useState(null);
  const formRequest = useRef(initial.pending?.change && page === "apply" ? arg : "");
  const main = useRef(),
    back = useRef("jobs"),
    returnToJob = useRef(""),
    edits = useRef(new Map()).current;
  const toast = useCallback((text, error = false) => {
    clearTimeout(timer.current);
    setMsg({ text, error, inDialog: error && !!document.querySelector("dialog[open]") });
    timer.current = setTimeout(() => setMsg(null), error ? 7200 : 3100);
  }, []);
  const {
    user,
    save: persist,
    mutate,
    saving,
    stale,
    setStale,
    replace,
  } = useAccount(initial, toast, edits, exit);
  // A visitor can search, change views and pass in memory. Persistent actions
  // require an explicit sign-in and run against that profile's current data.
  const save = guest
    ? async (change, message) => {
        const next = change(user.data);
        if (
          next.tracks === user.data.tracks &&
          next.searches === user.data.searches &&
          next.notices === user.data.notices
        ) {
          replace({ ...user, data: next });
          return true;
        }
        const preparing = next.tracks.find((t) => t.stage === "Preparing");
        const reason = preparing
          ? "Sign in to prepare your application for " + preparing.job.title + "."
          : next.searches !== user.data.searches
            ? "Sign in to save this search."
            : "Sign in to save this job to your tracker.";
        open({
          kind: "access",
          mode: "login",
          reason,
          pending: { change, message },
          destination: preparing ? "apply/" + preparing.job.id : location.hash.slice(1),
        });
        return false;
      }
    : persist;
  useEffect(() => {
    if (initial.pending?.change) persist(initial.pending.change, initial.pending.message);
    else if (initial.pending?.setup && !initial.data.automation) open({ kind: "setup", welcome: true });
  }, []);
  const { data, documents } = user;
  // Files saved before UpNext kept their words are read once, in this browser.
  const unread = guest
    ? ""
    : documents
        .filter((d) => !d.read)
        .map((d) => d.id)
        .join();
  const readFiles = useRef(new Set()).current;
  useEffect(() => {
    (async () => {
      for (const { id, name } of documents.filter((d) => unread.includes(d.id) && !readFiles.has(d.id))) {
        readFiles.add(id);
        try {
          const blob = await documentBlob(id);
          const text = await plainText(new File([blob], name));
          await api("document-text", { id, text: text.slice(0, 20000) });
        } catch {
          /* The profile still answers. Try again next time the app opens. */
        }
      }
    })();
  }, [unread]);
  useFreshVersion(
    () => !saving && !edits.size && !document.querySelector("dialog[open]") && page !== "apply",
  );
  const prefsKey = JSON.stringify(data.prefs);
  const lastPrefs = useRef(prefsKey);
  useLayoutEffect(() => {
    if (prefsKey === lastPrefs.current) return;
    lastPrefs.current = prefsKey;
    setFeed(null);
    setQ(data.prefs);
  }, [prefsKey]);
  const close = () => open(null);
  function go(path, replace = false) {
    close();
    if (replace) {
      history.replaceState(null, "", "#" + path);
      setPage(route());
    } else if (location.hash !== "#" + path) location.hash = path;
    else window.scrollTo(0, 0);
  }
  useEffect(() => {
    const onHash = () => {
      if (guest && !["jobs", "job", "apply"].includes(route()[0])) return exit();
      close();
      setPage(route());
    };
    const keys = (e) => {
      if (!guest && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) open({ kind: "command" });
      }
    };
    const leave = () => clearTimeout(timer.current);
    addEventListener("hashchange", onHash);
    addEventListener("keydown", keys);
    return () => {
      removeEventListener("hashchange", onHash);
      removeEventListener("keydown", keys);
      leave();
    };
  }, []);
  useLayoutEffect(() => {
    if (page !== "apply") formRequest.current = "";
    if (["job", "apply"].includes(page)) returnToJob.current = page + "/" + arg;
    else if (page !== "profile" || !returnToJob.current) {
      returnToJob.current = "";
      back.current = page + (arg ? "/" + encodeURIComponent(arg) : "");
    }
    document.title = routes[page] + " — UpNext";
    if (!tour) {
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
  }, [page, arg]);
  const tracked = (job) => data.tracks.find((t) => sameJob(t.job, job));
  function track(job, stage = "Saved") {
    return save(
      (d) => {
        const existing = d.tracks.find((t) => sameJob(t.job, job));
        if (existing && existing.stage !== "Found") return d;
        const item = existing ? moveTrack(existing, stage) : makeTrack(job, stage);
        return applyNotice(
          { ...d, tracks: [item, ...d.tracks.filter((t) => t !== existing)] },
          notice(
            stage === "Saved" ? "Job saved" : "Added to your tracker",
            job.title + " · " + job.company,
            "job/" + item.job.id,
          ),
        );
      },
      stage === "Saved" ? "Saved to your tracker" : "Added to your tracker",
    );
  }
  function editTrack(job, change, message) {
    return save(
      (d) => ({ ...d, tracks: d.tracks.map((t) => (sameJob(t.job, job) ? change(t) : t)) }),
      message,
    );
  }
  function setStage(job, stage, confirmed = false) {
    if (stage === "Applied" && !confirmed) {
      open({ kind: "applied", job });
      return;
    }
    return save((d) => {
      const old = d.tracks.find((t) => sameJob(t.job, job));
      if (old?.stage === stage) return d;
      // Keep what UpNext wrote with the job after its application is closed.
      const written = user.tasks?.find((t) => t.job === old?.job.id)?.written;
      const moved = {
        ...moveTrack(old || makeTrack(job, "Found"), stage),
        ...(written ? { written } : {}),
      };
      const tracks = old ? d.tracks.map((t) => (t === old ? moved : t)) : [moved, ...d.tracks];
      return applyNotice(
        { ...d, tracks },
        notice(`Moved to ${stage}`, job.title + " · " + job.company, "job/" + job.id),
      );
    }, `Moved to ${stage}`);
  }
  function startSearch(query = data.prefs) {
    if (location.search) history.replaceState(null, "", location.pathname + location.hash);
    setQ({ ...query });
    setFeed(null);
    go("jobs");
  }
  function jobById(id) {
    return [
      recent,
      ...(feed?.jobs || []),
      ...data.tracks.map((t) => t.job),
      ...data.routines.flatMap((r) => r.results || []),
    ].find((job) => job?.id === id);
  }
  function openJob(job, apply = false) {
    const existing = tracked(job)?.job;
    formRequest.current = apply ? existing?.id || job.id : "";
    remember(existing || job);
    go((apply ? "apply/" : "job/") + (existing?.id || job.id));
  }
  function startTour() {
    close();
    setTour({ index: 0, from: location.hash.slice(1) || "home" });
  }
  function endTour() {
    go(tour.from, true);
    setTour(null);
    if (!data.tourDismissed) save((d) => ({ ...d, tourDismissed: true }));
  }
  const ctx = {
    data,
    documents,
    guest,
    user,
    save,
    saving,
    mutate,
    toast,
    page,
    arg,
    go,
    close,
    open: guest
      ? (payload) =>
          open(
            payload.kind === "access"
              ? payload
              : { kind: "access", mode: "login", reason: "Sign in to manage jobs and outreach." },
          )
      : open,
    dialog,
    exit,
    track,
    tracked,
    editTrack,
    setStage,
    jobById,
    openJob,
    autoOpenForm: formRequest.current === arg,
    edits,
    returnToJob: returnToJob.current,
    dialogError: msg?.inDialog ? msg.text : "",
    q,
    setQ,
    feed,
    setFeed,
    onlyFillable: !guest && appliesItself(data) && otherSites?.search !== JSON.stringify(q),
    ranOut: !!otherSites?.ranOut,
    showOtherSites: (on, ranOut = false) =>
      showOtherSites(on ? { search: JSON.stringify(q), ranOut } : null),
    startSearch,
    startTour,
    back: back.current,
  };
  const View = guest
    ? page === "job" || page === "apply"
      ? JobDetail
      : Jobs
    : {
        home: Home,
        jobs: Jobs,
        tracker: Tracker,
        notifications: Notifications,
        profile: Profile,
        job: JobDetail,
        apply: JobDetail,
        routines: Routines,
        outreach: Outreach,
      }[page];
  return (
    <Workspace.Provider value={ctx}>
      <div class={guest ? "shell guest" : "shell"}>
        {guest ? (
          <header class="top-bar guest-header">
            <Logo />
            <div class="top-actions">
              <button
                type="button"
                class="text-link"
                onClick={() => open({ kind: "access", mode: "login" })}
              >
                Sign in
              </button>
              <Button onClick={() => exit(q)}>Get started</Button>
            </div>
          </header>
        ) : (
          <Navigation />
        )}
        <main id="content" ref={main} tabIndex="-1" class={"workspace-content page-" + page}>
          <div key={page + "-" + arg} class="content-bound">
            <View />
          </div>
        </main>
        {!guest && <ApplicationSignal suppressed={!!msg} />}
        {!guest && <AutoEmail />}
        {msg && !msg.inDialog && (
          <div class={"toast" + (msg.error ? " bad" : "")} role={msg.error ? "alert" : "status"}>
            {!msg.error && <Check />}
            {msg.text}
            <IconButton label="Dismiss" icon={X} onClick={() => setMsg(null)} />
          </div>
        )}
      </div>
      {dialog?.kind === "signout" && (
        <Modal title="Sign out?" close={close} locked={saving}>
          <div class="stack">
            {!user.username && !user.hasCode ? (
              <>
                <p>Add a username and passphrase so you can return to your profile.</p>
                <Button onClick={() => open({ kind: "access", mode: "protect" })}>Protect profile</Button>
              </>
            ) : (
              <>
                <p>
                  {user.username
                    ? "Sign back in as " + user.username + " to pick up where you left off."
                    : "Use your private access code to sign back in."}{" "}
                  Your saved jobs and drafts stay in your profile.
                </p>
                {edits.size > 0 && <p class="error-text">Unsaved notes and drafts will be lost.</p>}
                <div class="actions">
                  <Button kind="outline" onClick={close}>
                    Cancel
                  </Button>
                  <Button
                    busy={saving}
                    onClick={() =>
                      mutate(async () => {
                        await api("logout", {});
                        edits.clear();
                        exit();
                      })
                    }
                  >
                    Sign out
                  </Button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
      {dialog?.kind === "access" && (
        <Access
          legacy={legacy}
          initial={dialog.mode}
          close={close}
          data={{ prefs: data.prefs }}
          reason={dialog.reason}
          enter={(account) =>
            enter(
              guest &&
                JSON.stringify(account.data.prefs) === JSON.stringify(data.prefs) &&
                (location.search || JSON.stringify(q) !== JSON.stringify(initialPrefs))
                ? { ...account, query: q }
                : account,
              dialog.destination || (guest ? "jobs" : "profile/access"),
              dialog.pending,
            )
          }
        />
      )}
      {dialog?.kind === "takeover" && <Takeover key={dialog.job} jobId={dialog.job} live={dialog.live} />}
      {dialog?.kind === "questions" && <PendingQuestions />}
      {dialog?.kind === "setup" && <FinishSetup welcome={dialog.welcome} />}
      {dialog?.kind === "command" && <Command />}
      {dialog?.kind === "add" && <AddJob />}
      {["gmail", "ai"].includes(dialog?.kind) && <ConnectDialog kind={dialog.kind} />}
      {dialog?.kind === "compose" && <Composer {...dialog} />}
      {dialog?.kind === "applied" && (
        <Modal close={close} title="Did you apply?">
          <div class="stack">
            <p>
              {dialog.job.title} · {dialog.job.company}
            </p>
            <p class="muted">
              Confirm only after the employer acknowledges your submission. This updates your tracker.
            </p>
            <div class="actions">
              <Button kind="outline" onClick={close}>
                Not yet
              </Button>
              <Button
                busy={saving}
                onClick={async () => {
                  if (await setStage(dialog.job, "Applied", true)) close();
                }}
              >
                Confirm applied
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {dialog?.kind === "remove" && (
        <Modal title="Remove from tracker?" close={close}>
          <div class="stack">
            <p>
              Remove {dialog.job.title} at {dialog.job.company}, including its notes, reminders and saved
              application draft? Email history stays in Outreach.
            </p>
            <div class="actions">
              <Button kind="outline" onClick={close}>
                Cancel
              </Button>
              <Button
                kind="danger"
                busy={saving}
                onClick={async () => {
                  if (
                    await save(
                      (d) => ({
                        ...d,
                        tracks: d.tracks.filter((t) => !sameJob(t.job, dialog.job)),
                        notices: d.notices.filter(
                          (n) => n.to !== "job/" + dialog.job.id && n.to !== "apply/" + dialog.job.id,
                        ),
                      }),
                      "Removed from tracker",
                    )
                  ) {
                    edits.delete("notes:" + dialog.job.id);
                    edits.delete("draft:" + dialog.job.id);
                    close();
                    if (["job", "apply"].includes(page)) go("tracker");
                  }
                }}
              >
                Remove
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {tour && <Tour tour={tour} move={(index) => setTour({ ...tour, index })} finish={endTour} />}
      {stale && (
        <Modal title="Your workspace changed" close={() => setStale(false)}>
          <div class="stack">
            <p>Reload to see the latest changes. Close this notice to copy any unsaved text first.</p>
            <Button onClick={() => location.reload()}>Reload workspace</Button>
          </div>
        </Modal>
      )}
    </Workspace.Provider>
  );
}
