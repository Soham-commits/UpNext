import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "preact/hooks";
import { Check, X } from "lucide-preact";
import { api } from "./client.js";
import { Workspace, Button, IconButton, Modal } from "./parts.jsx";
import { samples, notice, applyNotice, makeTrack, moveTrack, sameJob, jobTypes } from "./domain.js";
import { Navigation, Command, Tour } from "./navigation.jsx";
import { Home, Notifications, Tracker, Routines } from "./activity.jsx";
import { Jobs, AddJob } from "./jobs.jsx";
import { JobDetail } from "./opportunity.jsx";
import { Profile } from "./profile.jsx";
import { Outreach, Composer } from "./outreach.jsx";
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
function useAccount(initial, toast, edits) {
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
        const next = await operation(current.current);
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
    let active = true;
    const sync = async () => {
      if (document.hidden || pending.current) return;
      const prev = current.current;
      try {
        const fresh = await api("session");
        if (!active || pending.current || prev !== current.current) return;
        if (fresh?.id !== prev.id) {
          location.reload();
          return;
        }
        if (
          fresh.version !== prev.version ||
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
    const timer = setInterval(sync, 45000);
    addEventListener("focus", sync);
    addEventListener("pageshow", sync);
    addEventListener("beforeunload", leave);
    return () => {
      active = false;
      clearInterval(timer);
      removeEventListener("focus", sync);
      removeEventListener("pageshow", sync);
      removeEventListener("beforeunload", leave);
    };
  }, []);
  return { user, save, mutate, saving, stale, setStale };
}

export function WorkspaceApp({ initial, exit }) {
  const [[page, arg], setPage] = useState(route);
  const [dialog, open] = useState(null),
    [tour, setTour] = useState(null);
  const [msg, setMsg] = useState(),
    timer = useRef();
  const [q, setQ] = useState(() => {
    const type = new URLSearchParams(location.search).get("type");
    return page === "jobs" && !arg && (type === "" || jobTypes.includes(type))
      ? { ...initial.data.prefs, type }
      : initial.data.prefs;
  }),
    [feed, setFeed] = useState(null);
  const [credentials, connect] = useState({ email: "", password: "", key: "", model: "gpt-4.1-mini" });
  const [recent, remember] = useState(null);
  const main = useRef(),
    back = useRef("jobs"),
    returnToJob = useRef(""),
    edits = useRef(new Map()).current;
  const toast = useCallback((text, error = false) => {
    clearTimeout(timer.current);
    setMsg({ text, error, inDialog: error && !!document.querySelector("dialog[open]") });
    timer.current = setTimeout(() => setMsg(null), error ? 7200 : 3100);
  }, []);
  const { user, save, mutate, saving, stale, setStale } = useAccount(initial, toast, edits);
  const { data, documents } = user;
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
      close();
      setPage(route());
    };
    const keys = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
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
      const moved = moveTrack(old || makeTrack(job, "Found"), stage);
      const tracks = old ? d.tracks.map((t) => (t === old ? moved : t)) : [moved, ...d.tracks];
      return applyNotice(
        { ...d, tracks },
        notice(`Moved to ${stage}`, job.title + " · " + job.company, "job/" + job.id),
      );
    }, `Moved to ${stage}`);
  }
  function startSearch(query = data.prefs) {
    setQ({ ...query });
    setFeed(null);
    go("jobs");
  }
  function jobById(id) {
    return [
      recent,
      ...samples,
      ...(feed?.jobs || []),
      ...data.tracks.map((t) => t.job),
      ...data.routines.flatMap((r) => r.results || []),
    ].find((job) => job?.id === id);
  }
  function openJob(job, apply = false) {
    const existing = tracked(job)?.job;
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
    user,
    save,
    saving,
    mutate,
    toast,
    page,
    arg,
    go,
    close,
    open,
    dialog,
    exit,
    track,
    tracked,
    editTrack,
    setStage,
    jobById,
    openJob,
    edits,
    returnToJob: returnToJob.current,
    dialogError: msg?.inDialog ? msg.text : "",
    q,
    setQ,
    feed,
    setFeed,
    startSearch,
    startTour,
    back: back.current,
    credentials,
    connect,
  };
  const View = {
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
      <div class="shell">
        <Navigation />
        <main id="content" ref={main} tabIndex="-1" class={"workspace-content page-" + page}>
          <div key={page + "-" + arg} class="content-bound">
            <View />
          </div>
        </main>
      </div>
      {dialog?.kind === "command" && <Command />}
      {dialog?.kind === "add" && <AddJob />}
      {dialog?.kind === "compose" && <Composer {...dialog} />}
      {dialog?.kind === "applied" && (
        <Modal
          close={close}
          title={dialog.job.example ? "Record a practice application?" : "Did you apply?"}
        >
          <div class="stack">
            <p>
              {dialog.job.title} · {dialog.job.company}
            </p>
            <p class="muted">
              {dialog.job.example
                ? "This only updates the example in your tracker. Nothing will be sent."
                : "Confirm that you submitted this application and saw a confirmation. This only updates your tracker."}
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
      {msg && !msg.inDialog && (
        <div class={"toast" + (msg.error ? " bad" : "")} role={msg.error ? "alert" : "status"}>
          {!msg.error && <Check />}
          {msg.text}
          <IconButton label="Dismiss" icon={X} onClick={() => setMsg(null)} />
        </div>
      )}
    </Workspace.Provider>
  );
}
