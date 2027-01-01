import { portalTarget } from "./portal.js";
import { RunningApplications } from "./takeover.jsx";
import { hosted } from "./environment.js";
import { SwipeSettings } from "./swipe-mode.jsx";
import { BatchProgress } from "./bulk.jsx";
import { SetupPrompt } from "./setup-apply.jsx";
import { useState, useEffect } from "preact/hooks";
import { asFeed, browseJobs } from "./browse.js";
import { RolePoster } from "./artwork.jsx";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  CheckCheck,
  ChevronRight,
  CalendarClock,
  CalendarPlus,
  Clock,
  Mail,
  Plus,
  FileText,
  Search,
  Bell,
  PenLine,
  Play,
  Pause,
  SlidersHorizontal,
  Trash2,
  X,
  UserRound,
  ListFilter,
} from "lucide-preact";
import {
  useApp,
  Button,
  IconButton,
  Head,
  SectionTitle,
  OptionRow,
  Field,
  Empty,
  SearchFields,
  BoardProgress,
  Modal,
  Sources,
  CheckField,
  ErrorText,
} from "./parts.jsx";
import { api, localDateTime, timeLabel } from "./client.js";
import {
  webLink,
  followUps,
  stages,
  dateKey,
  dateText,
  searchLabel,
  plural,
  trim,
  uid,
  inbox,
  reminders,
} from "./domain.js";
import { JobList, Cover } from "./jobs.jsx";
import { Stage } from "./opportunity.jsx";

function TutorialBanner() {
  const { save, startTour } = useApp();
  return (
    <div class="welcome">
      <div>
        <h2>Get to know UpNext</h2>
        <p>Go from finding a job to your first follow-up.</p>
        <Button kind="light sm" arrow onClick={startTour}>
          Take a tour
        </Button>
      </div>
      <div class="welcome-art" aria-hidden="true">
        {[3, 0, 1].map((n) => (
          <RolePoster key={n} index={n} />
        ))}
      </div>
      <IconButton
        icon={X}
        label="Dismiss tour invitation"
        onClick={() => save((d) => ({ ...d, tourDismissed: true }))}
      />
    </div>
  );
}
function Pipeline() {
  const { data } = useApp();
  return (
    <div class="pipeline" data-tip="pipeline">
      {["Saved", "Preparing", "Applied", "Interviewing"].map((stage) => {
        const count = data.tracks.filter((t) => t.stage === stage).length;
        return (
          <a key={stage} href={"#tracker/" + stage}>
            <span>{stage}</span>
            <strong>{count}</strong>
            <ArrowUpRight />
          </a>
        );
      })}
    </div>
  );
}
function UpNext() {
  const { data, documents, openJob, open } = useApp();
  const next = reminders(data.tracks).slice(0, 3);
  const writing = data.tracks.find((t) => t.stage === "Preparing");
  const unfinished = data.letters.find((l) => l.status !== "Sent");
  const quiet = followUps(data.letters)[0];
  return (
    <section class="panel next-up">
      <SectionTitle title="Up next" to="#notifications" action="Alerts" />
      {next.map(({ job, reminder }) => (
        <OptionRow
          key={job.id}
          icon={CalendarClock}
          title={"Follow up with " + job.company}
          body={dateText(reminder)}
          onClick={() => openJob(job)}
        />
      ))}
      {writing && (
        <OptionRow
          icon={FileText}
          title="Finish application"
          body={writing.job.title + " · " + writing.job.company}
          onClick={() => openJob(writing.job, true)}
        />
      )}
      {quiet && (
        <OptionRow
          icon={Mail}
          title={"No reply from " + quiet.company + " yet"}
          body="Send a short follow-up"
          href="#outreach"
        />
      )}
      {unfinished && (
        <OptionRow
          icon={Mail}
          title="Review email"
          body={unfinished.subject}
          onClick={() => open({ kind: "compose", letter: unfinished })}
        />
      )}
      {(!data.profile.name || !documents.length) && (
        <OptionRow
          icon={UserRound}
          title={data.profile.name ? "Add a résumé" : "Set up your profile"}
          body="Reuse your details in applications"
          href={data.profile.name ? "#profile/documents" : "#profile"}
        />
      )}
      {!data.routines.length && (
        <OptionRow
          icon={CalendarPlus}
          title="Schedule a search"
          body="Choose a time and frequency"
          href="#routines"
        />
      )}
      {!next.length && !writing && !unfinished && !quiet && data.routines.length > 0 && (
        <OptionRow
          icon={Bookmark}
          title="Review your shortlist"
          body="Pick a role and set a reminder"
          href="#tracker"
        />
      )}
    </section>
  );
}
export function Home() {
  const { data, startSearch, feed, setFeed, onlyFillable } = useApp();
  const q = data.prefs;
  const key = JSON.stringify(q);
  const inApp = q.inApp || onlyFillable;
  const scoped = feed && feed.inApp === inApp && JSON.stringify(feed.query) === key;
  const [looking, waiting] = useState(!scoped);
  const [progress, report] = useState(null);
  const [unavailable, failed] = useState(false);
  useEffect(() => {
    if (scoped && Date.now() - Date.parse(feed.checkedAt) < 15 * 60_000) return;
    const c = new AbortController();
    waiting(true);
    failed(false);
    report(null);
    api(
      "jobs",
      { ...q, inApp },
      {
        signal: c.signal,
        onProgress: (p) => {
          if (!c.signal.aborted) report(p);
        },
      },
    )
      .then((result) => {
        if (!c.signal.aborted) setFeed(asFeed(result, q, inApp));
      })
      .catch(() => {
        if (!c.signal.aborted) failed(true);
      })
      .finally(() => {
        if (!c.signal.aborted) waiting(false);
      });
    return () => c.abort();
  }, [key, inApp]);
  const first = trim(data.profile.name).split(/\s+/)[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const matches = browseJobs(scoped ? feed.jobs : [], data).cards;
  const recent = [...data.tracks].sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 3);
  const day = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <>
      <Head title={first ? `${greeting}, ${first}` : "Your job search"} description={day}>
        <Button arrow onClick={() => startSearch()}>
          Find jobs
        </Button>
      </Head>
      <div class="columns">
        <div class="primary stack spacious">
          <SetupPrompt />
          {!data.tourDismissed && <TutorialBanner />}
          <section>
            <SectionTitle title="Application overview" to="#tracker" action="Open tracker" />
            <Pipeline />
          </section>
          {recent.length > 0 && (
            <section>
              <SectionTitle title="Recently updated" to="#tracker" />
              <TrackList items={recent} />
            </section>
          )}
          <section>
            <SectionTitle title="Latest openings">
              <button type="button" class="text-link" onClick={() => startSearch()}>
                View all <ArrowRight />
              </button>
            </SectionTitle>
            {looking || (!scoped && !unavailable) ? (
              <BoardProgress progress={progress} small />
            ) : unavailable || !matches.length ? (
              <div class="panel stack compact">
                <p class="muted">
                  {unavailable
                    ? "We couldn’t reach the company boards."
                    : "No new openings match this search right now."}
                </p>
                <button class="text-link" onClick={() => startSearch(q)}>
                  {unavailable ? "Retry search" : "Adjust your search"} <ArrowRight />
                </button>
              </div>
            ) : (
              <>
                {!!feed.failed?.length && (
                  <p class="hint">Some boards didn’t respond. Open All jobs for details.</p>
                )}
                <JobList illustrated jobs={matches.slice(0, 3)} />
              </>
            )}
          </section>
        </div>
        <aside class="rail">
          <section class="panel preference-summary">
            <div class="split">
              <h3>Your search</h3>
              <IconButton icon={SlidersHorizontal} label="Edit preferences" href="#profile/preferences" />
            </div>
            <h2>{data.prefs.role || "All roles"}</h2>
            <p class="hint">
              {[
                data.prefs.location || "All locations",
                data.prefs.mode || "Any workplace",
                data.prefs.type || "All job types",
              ].join(" · ")}
            </p>
            <button class="text-link" onClick={() => startSearch()}>
              Search live jobs <ArrowRight />
            </button>
          </section>
          <UpNext />
          {!!data.routines.length && (
            <section class="panel">
              <SectionTitle title="Routines" to="#routines" action="Manage" />
              {data.routines.slice(0, 3).map((r) => (
                <OptionRow
                  icon={Clock}
                  key={r.id}
                  href="#routines"
                  title={r.name}
                  body={r.enabled ? scheduleLabel(r) : "Paused"}
                />
              ))}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
function TrackList({ items }) {
  const { openJob } = useApp();
  return (
    <div class="panel list-panel">
      {items.map((t) => (
        <div class="track-row" key={t.job.id}>
          <button class="open-listing" onClick={() => openJob(t.job)}>
            <Cover job={t.job} small />
            <span class="job-name">
              <strong>{t.job.title}</strong>
              <small>{t.job.company}</small>
            </span>
          </button>
          <button type="button" class="track-date" onClick={() => openJob(t.job)}>
            {t.reminder ? (
              <>
                <CalendarClock /> {dateText(t.reminder)}
              </>
            ) : t.notes ? (
              trim(t.notes).slice(0, 60)
            ) : (
              <>
                <Plus />
                Add reminder
              </>
            )}
          </button>
          <Stage item={t} />
        </div>
      ))}
    </div>
  );
}
export function Tracker() {
  const { arg, data, open, go } = useApp();
  const [query, set] = useState(""),
    [sort, order] = useState("Recent");
  const current = stages.includes(arg) ? arg : "";
  const list = data.tracks
    .filter(
      (t) =>
        (!current || t.stage === current) &&
        [t.job.title, t.job.company, t.notes].join(" ").toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Recent"
        ? b.updated.localeCompare(a.updated)
        : (a.reminder || "9999").localeCompare(b.reminder || "9999"),
    );
  return (
    <>
      <div data-tip="tracker-heading">
        <Head
          title="Application tracker"
          description={plural(data.tracks.length, "role") + " in your tracker"}
        >
          <Button href="#jobs" arrow>
            Find jobs
          </Button>
        </Head>
      </div>
      <div class="stack spacious">
        <div class="tracker-filters">
          <label class="control has-symbol">
            <Search class="lead" />
            <input
              type="search"
              value={query}
              aria-label="Search tracker"
              onInput={(e) => set(e.currentTarget.value)}
              placeholder="Search jobs, companies or notes"
            />
          </label>
          <label class="control">
            <select
              aria-label="Filter by stage"
              value={current}
              onChange={(e) =>
                go(
                  e.currentTarget.value
                    ? "tracker/" + encodeURIComponent(e.currentTarget.value)
                    : "tracker",
                )
              }
            >
              <option value="">All stages</option>
              {stages.map((s) => (
                <option key={s} value={s}>
                  {s} ({data.tracks.filter((t) => t.stage === s).length})
                </option>
              ))}
            </select>
            <ListFilter class="down" />
          </label>
          <label class="control">
            <select aria-label="Sort jobs" value={sort} onChange={(e) => order(e.currentTarget.value)}>
              <option value="Recent">Recently updated</option>
              <option value="Due">Next reminder</option>
            </select>
            <SlidersHorizontal class="down" />
          </label>
        </div>
        {list.length ? (
          <TrackList items={list} />
        ) : !data.tracks.length ? (
          <Empty
            icon={Bookmark}
            title="Keep your applications together"
            action={
              <div class="actions">
                <Button icon={Plus} onClick={() => open({ kind: "add" })}>
                  Add a job
                </Button>
                <Button kind="outline" href="#jobs">
                  Browse jobs
                </Button>
              </div>
            }
          >
            Save a role or add a job you’ve already applied for. Add notes and set a follow-up date as you
            go.
          </Empty>
        ) : (
          <Empty
            title="No jobs in this view"
            action={
              <Button
                kind="outline"
                onClick={() => {
                  set("");
                  go("tracker");
                }}
              >
                Show all
              </Button>
            }
          >
            Try a different search or application stage.
          </Empty>
        )}
      </div>
    </>
  );
}
function YourTurn({ job, sent, busy, setStage, open }) {
  const url = webLink(job.applyUrl) || webLink(job.url);
  return (
    <div class="actions">
      {url && (
        <Button external kind="outline" href={url} aria-label={"Open posting at " + job.company}>
          {sent ? "Open posting" : "Apply there"}
        </Button>
      )}
      <Button
        kind="outline"
        disabled={busy}
        onClick={() => setStage(job, "Applied", true)}
        aria-label={(sent ? "It went through at " : "I applied at ") + job.company}
      >
        {sent ? "It went through" : "I applied"}
      </Button>
      <IconButton
        icon={Trash2}
        label={"Remove " + job.title + " at " + job.company}
        disabled={busy}
        onClick={() => open({ kind: "remove", job })}
      />
    </div>
  );
}
export function Notifications() {
  const { data, save, go, saving, user, openJob, open, setStage } = useApp();
  const [filter, set] = useState("All");
  const list = inbox(data, user.tasks);
  const visit = (id, to) => {
    const n = list.find((n) => n.id === id);
    const job = n?.job && data.tracks.find((t) => t.job.id === n.job)?.job;
    const paused = job && n.manual && user.tasks?.some((t) => t.job === n.job && t.status === "needs");
    if (paused && portalTarget(job)) open({ kind: "takeover", job: job.id });
    else if (paused) openJob(job, true);
    else go(to);
  };
  // What only the person can settle: a site UpNext can't apply to, or a form it
  // sent that never showed a confirmation.
  const yours = (n) => {
    const job = n.manual && data.tracks.find((t) => t.job.id === n.job)?.job;
    const sent = user.tasks?.some((t) => t.job === n.job && t.status === "attempted");
    return job && (sent || !portalTarget(job)) ? { job, sent } : null;
  };
  const future = reminders(data.tracks).filter((t) => t.reminder > dateKey());
  const read = (id, to) =>
    save((d) => ({
      ...d,
      tracks: d.tracks.map((t) =>
        t.reminder && t.reminder <= dateKey() && (!id || id === "reminder-" + t.job.id + "-" + t.reminder)
          ? { ...t, seenReminder: t.reminder }
          : t,
      ),
      seenApplications: list
        .filter((n) => n.job && (!id || n.id === id || n.read))
        .map((n) => n.id)
        .slice(0, 300),
      notices: d.notices.map((n) => (!id || n.id === id ? { ...n, read: true } : n)),
    })).then((ok) => {
      if (ok && to) visit(id, to);
    });
  const shown = filter === "Unread" ? list.filter((n) => !n.read) : list;
  return (
    <>
      <Head title="Notifications">
        {list.some((n) => !n.read) && (
          <Button icon={CheckCheck} busy={saving} kind="outline" onClick={() => read()}>
            Mark all as read
          </Button>
        )}
      </Head>
      <div class="columns">
        <section class="primary stack">
          <div class="segment">
            {["All", "Unread"].map((s) => (
              <button key={s} aria-pressed={filter === s} onClick={() => set(s)}>
                {s}
              </button>
            ))}
          </div>
          <BatchProgress />
          <RunningApplications />
          {shown.length ? (
            <div class="panel list-panel">
              {shown.map((n) => (
                <div class={"note-row" + (yours(n) ? " yours" : "")} key={n.id}>
                  <button
                    type="button"
                    class={"option-row" + (n.read ? "" : " unread")}
                    onClick={() => (n.read ? visit(n.id, n.to) : read(n.id, n.to))}
                  >
                    {n.id.startsWith("reminder-") ? <CalendarClock /> : <Bell />}
                    <span>
                      {n.title}
                      <small>{n.body}</small>
                      <small>{n.at.length === 10 ? dateText(n.at) : localDateTime(n.at)}</small>
                    </span>
                    <ChevronRight />
                  </button>
                  {yours(n) && <YourTurn {...yours(n)} busy={saving} setStage={setStage} open={open} />}
                  {!n.read && !yours(n) && (
                    <IconButton icon={Check} label={"Mark read: " + n.title} onClick={() => read(n.id)} />
                  )}
                </div>
              ))}
            </div>
          ) : user.tasks?.some((t) => ["running", "queued"].includes(t.status)) ? null : (
            <Empty
              title={filter === "Unread" ? "You’re all caught up" : "No notifications yet"}
              icon={Bell}
              action={
                <Button kind="outline" href="#routines">
                  View routines
                </Button>
              }
            >
              Job updates, searches and follow-up reminders will appear here.
            </Empty>
          )}
        </section>
        <aside class="rail">
          <section class="panel">
            <SectionTitle title="Upcoming" to="#tracker" action="Tracker" />
            {future.length ? (
              future.map((t) => (
                <OptionRow
                  key={t.job.id}
                  title={t.job.company}
                  body={dateText(t.reminder)}
                  href={"#job/" + t.job.id}
                />
              ))
            ) : (
              <p class="hint">Set a follow-up date in a tracked job to get a reminder here.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

function scheduleLabel(r) {
  return (
    (r.frequency === "Weekly" ? "Every " + r.weekday : r.frequency) +
    " · " +
    timeLabel(r.time) +
    " · " +
    r.zone.replaceAll("_", " ")
  );
}
const taskLabels = {
  search: "Find jobs",
  save: "Find and save matches",
  prepare: "Find matches and prepare drafts",
  apply: "Find matches and apply for me",
};
function RoutineForm({ item, close }) {
  const { data, save, saving, user } = useApp();
  const gmail = user.connections?.gmail;
  const mode = data.automation?.mode;
  const ready = ["fill", "submit"].includes(mode);
  const [setup, showSetup] = useState(false),
    [allowed, allow] = useState(item?.action === "apply");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const limitBoards = (query) => ({
    ...query,
    sources: query.sources.filter((s) => data.prefs.sources.includes(s)),
  });
  const [form, set] = useState(
    item
      ? { ...item, query: limitBoards(item.query) }
      : {
          id: uid(),
          name: "",
          query: data.prefs,
          frequency: "Daily",
          weekday: "Mon",
          time: "09:00",
          zone,
          action: "search",
          enabled: true,
        },
  );
  const [err, error] = useState("");
  const bind = (key) => ({ value: form[key], onValue: (value) => set({ ...form, [key]: value }) });
  async function submit(e) {
    e.preventDefault();
    if (!form.query.sources.length) return error("Select at least one company board.");
    if (form.action === "apply" && !ready) return error("Turn on Auto apply first.");
    if (form.action === "apply" && !allowed) return error("Confirm that this routine may apply for you.");
    const updated = {
      ...form,
      name: trim(form.name) || searchLabel(form.query),
      since: new Date().toISOString(),
      lastDay: "",
      results: [],
    };
    if (
      await save(
        (d) => ({
          ...d,
          routines: item
            ? d.routines.map((r) => (r.id === item.id ? updated : r))
            : [updated, ...d.routines],
        }),
        "Routine saved",
      )
    )
      close();
  }
  const most = form.max || 10;
  if (setup) return <SwipeSettings start="submit" close={() => showSetup(false)} />;
  return (
    <Modal title={item ? "Edit routine" : "Create a routine"} className="wide" close={close}>
      <form class="stack" onSubmit={submit}>
        <Field label="Routine name" placeholder="Morning search" maxLength={100} {...bind("name")} />
        <div class="pair tight">
          <Field label="Repeat" options={["Daily", "Weekdays", "Weekly"]} {...bind("frequency")} />
          <Field type="time" required label="Start time" {...bind("time")} />
        </div>
        {form.frequency === "Weekly" && (
          <Field
            label="Day of the week"
            options={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
            {...bind("weekday")}
          />
        )}
        <Field
          label="Time zone"
          options={[...new Set([zone, form.zone, "UTC", ...Intl.supportedValuesOf("timeZone")])]}
          {...bind("zone")}
        />
        <Field label="Action" options={Object.entries(taskLabels)} {...bind("action")} />
        <Field
          label={form.action === "apply" ? "Applications each run" : "Jobs each run"}
          value={String(most)}
          onValue={(v) => set({ ...form, max: Number(v) })}
          options={["5", "10", "25", "50"].map((n) => [n, "Up to " + n])}
        />
        {form.action === "apply" &&
          (ready ? (
            <CheckField
              checked={allowed}
              onChange={(value) => {
                allow(value);
                error("");
              }}
            >
              UpNext may apply to up to {most} new matches each run without showing me first. It shares my
              contact details, approved answers and the résumé chosen in Auto apply
              {mode === "submit" ? ", and submits complete forms" : ". It fills each form and I submit it"}.
            </CheckField>
          ) : (
            <div class="split setup-step">
              <p>
                <strong>Auto apply is off</strong>
                <small>Choose the résumé and what UpNext may share.</small>
              </p>
              <Button kind="outline sm" onClick={() => showSetup(true)}>
                Turn on Auto apply
              </Button>
            </div>
          ))}
        {data.searches.length > 0 && (
          <Field
            label="Use a saved search"
            options={[[0, "Current settings"], ...data.searches.map((s) => [s.id, s.name])]}
            onValue={(v) => {
              set({
                ...form,
                query: v === "0" ? data.prefs : limitBoards(data.searches.find((s) => s.id === v).query),
              });
            }}
          />
        )}
        <details class="disclosure">
          <summary>
            Search filters · {form.query.role || "All roles"} <ChevronRight />
          </summary>
          <div class="stack compact">
            <p class="hint">These filters narrow your preferences · {searchLabel(data.prefs)}</p>
            <SearchFields
              advanced
              within={data.prefs}
              value={form.query}
              set={(query) => set({ ...form, query })}
            />
            <Sources
              allowed={data.prefs.sources}
              value={form.query}
              set={(query) => set({ ...form, query })}
            />
          </div>
        </details>
        <p class="hint">
          {form.action === "search"
            ? "Nothing is sent to employers."
            : form.action === "apply"
              ? "Skips tracked jobs, passes and any stated graduation year that rules you out. Jobs on sites UpNext can’t fill are saved. If a form needs a login, a CAPTCHA or an answer it doesn’t have, you get a notification."
              : "Skips tracked jobs, passes and any stated graduation year that rules you out. Nothing is sent to employers."}
        </p>
        <CheckField checked={form.enabled} onChange={(enabled) => set({ ...form, enabled })}>
          Run automatically
        </CheckField>
        <CheckField
          checked={!!form.email && !!gmail}
          disabled={!gmail}
          onChange={(email) => set({ ...form, email })}
        >
          Email me the jobs it finds{gmail ? " at " + gmail : " (connect Gmail in your profile first)"}
        </CheckField>
        <ErrorText>{err}</ErrorText>
        <Button type="submit" busy={saving} arrow>
          Save routine
        </Button>
      </form>
    </Modal>
  );
}
export function Routines() {
  const { data, save, mutate, saving } = useApp();
  const [form, edit] = useState(false),
    [running, setRun] = useState(""),
    [remove, ask] = useState(null),
    [show, expand] = useState("");
  async function run(id) {
    setRun(id);
    const done = await mutate(() => api("run", { id }));
    setRun("");
    if (done) expand(id);
  }
  return (
    <>
      <Head title="Routines" description="Run a search now or set a schedule.">
        <Button icon={Plus} data-tip="new-routine" onClick={() => edit(true)}>
          New routine
        </Button>
      </Head>
      <div class="columns">
        <div class="primary stack">
          {data.routines.length ? (
            data.routines.map((r) => (
              <section class="panel stack" key={r.id}>
                <div class="split">
                  <h2>{r.name}</h2>
                  <span class="status">{r.enabled ? "Scheduled" : "Paused"}</span>
                </div>
                <div>
                  <p>{scheduleLabel(r)}</p>
                  <p class="hint">
                    {taskLabels[r.action]} · {searchLabel(r.query)}
                  </p>
                </div>
                {r.lastRun && (
                  <div class="run-note">
                    <small>Last run · {localDateTime(r.lastRun)}</small>
                    <p>{r.note}</p>
                    {!!r.results?.length && (
                      <button class="text-link" onClick={() => expand(show === r.id ? "" : r.id)}>
                        {show === r.id ? "Hide results" : "View results"}
                        <ArrowRight />
                      </button>
                    )}
                  </div>
                )}
                <div class="actions">
                  <Button
                    icon={Play}
                    kind="sm"
                    disabled={saving}
                    busy={running === r.id}
                    onClick={() => run(r.id)}
                  >
                    Run now
                  </Button>
                  <Button
                    kind="outline sm"
                    icon={r.enabled ? Pause : Play}
                    onClick={() =>
                      save(
                        (d) => ({
                          ...d,
                          routines: d.routines.map((v) =>
                            v.id === r.id
                              ? { ...v, enabled: !v.enabled, since: new Date().toISOString() }
                              : v,
                          ),
                        }),
                        r.enabled ? "Routine paused" : "Routine resumed",
                      )
                    }
                  >
                    {r.enabled ? "Pause" : "Resume"}
                  </Button>
                  <IconButton icon={PenLine} label="Edit routine" onClick={() => edit(r)} />
                  <IconButton icon={Trash2} label="Delete routine" onClick={() => ask(r)} />
                </div>
                {show === r.id && !!r.results?.length && <JobList jobs={r.results} />}
              </section>
            ))
          ) : (
            <Empty
              title="Wake up to a shortlist"
              icon={CalendarClock}
              action={
                <Button kind="outline" arrow onClick={() => edit(true)}>
                  Schedule my search
                </Button>
              }
            >
              Choose your job filters, a time and what to do with the matches: save, draft or apply. Change
              or pause a routine whenever you like.
            </Empty>
          )}
        </div>
        <aside class="rail">
          <section class="panel stack">
            <h3>Where searches run</h3>
            <p>Routines run on the UpNext server. You can close this tab.</p>
            <p class="hint">
              {hosted
                ? "Your computer and phone can be off. A search starts within about 30 minutes of the time you choose."
                : ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
                  ? "This server is on your computer. It must stay awake and running. Use an always-on host for searches while your device is off."
                  : "Searches can continue while your device is off if the host stays online."}
            </p>
            {hosted && (
              <a
                class="text-link"
                href="https://github.com/Soham-commits/UpNext#start-in-two-steps"
                target="_blank"
                rel="noreferrer"
              >
                Run UpNext on my own computer <ArrowUpRight />
              </a>
            )}
            <a class="text-link" href="#notifications">
              See notifications <ArrowRight />
            </a>
          </section>
        </aside>
      </div>
      {form && <RoutineForm item={form === true ? null : form} close={() => edit(false)} />}
      {remove && (
        <Modal title="Delete this routine?" close={() => ask(null)}>
          <div class="stack">
            <p>{remove.name} will stop. Jobs already saved to the tracker will stay there.</p>
            <Button
              kind="danger"
              onClick={async () => {
                if (
                  await save(
                    (d) => ({ ...d, routines: d.routines.filter((r) => r.id !== remove.id) }),
                    "Routine removed",
                  )
                )
                  ask(null);
              }}
            >
              Delete routine
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
