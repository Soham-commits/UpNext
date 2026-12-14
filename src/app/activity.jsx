import { useState, useEffect } from "preact/hooks";
import { browseJobs } from "./browse.js";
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
  Modal,
  Sources,
  CheckField,
  ErrorText,
} from "./parts.jsx";
import { api, localDateTime, timeLabel } from "./client.js";
import {
  stages,
  dateKey,
  dateText,
  searchLabel,
  plural,
  trim,
  uid,
  inbox,
  reminders,
  samples,
  matchingRole,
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
        {[7, 6, 2].map((n) => (
          <img src={`/pictures/${n}.webp`} alt="" key={n} />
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
      {!next.length && !writing && !unfinished && data.routines.length > 0 && (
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
  const { data, startSearch, feed, setFeed, q } = useApp();
  const [looking, waiting] = useState(!feed);
  const [unavailable, failed] = useState(false);
  useEffect(() => {
    if (feed && Date.now() - Date.parse(feed.checkedAt) < 15 * 60_000) return;
    const c = new AbortController();
    waiting(true);
    failed(false);
    api("jobs", { ...q, refresh: true }, { signal: c.signal })
      .then((result) => {
        if (!c.signal.aborted) setFeed({ ...result, query: q, offset: result.jobs.length });
      })
      .catch(() => {
        if (!c.signal.aborted) failed(true);
      })
      .finally(() => {
        if (!c.signal.aborted) waiting(false);
      });
    return () => c.abort();
  }, [q]);
  const first = trim(data.profile.name).split(/\s+/)[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const preview = browseJobs(samples, data).cards.sort(
    (a, b) => Number(matchingRole(b, data.prefs.role)) - Number(matchingRole(a, data.prefs.role)),
  );
  const results = feed?.jobs.length ? feed.jobs : data.routines.find((r) => r.results?.length)?.results;
  const matches = browseJobs(results || [], data).cards;
  const real = matches.length ? matches : null;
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
          {(looking || real || preview.length > 0) && (
            <section>
              <SectionTitle
                title={looking || real ? "Latest openings" : "Explore example jobs"}
                to={looking || real ? "#jobs" : "#jobs/examples"}
                action="View all"
              />
              {looking && !real ? (
                <p class="hint" role="status">
                  Checking your job boards…
                </p>
              ) : (
                <>
                  {!real && (
                    <p class="hint example-fallback">
                      {unavailable
                        ? "The live boards didn’t respond."
                        : "No new openings match this search right now."}{" "}
                      Try these practice roles.
                    </p>
                  )}
                  <JobList illustrated jobs={(real || preview).slice(0, 3)} />
                </>
              )}
            </section>
          )}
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
              <small>
                {t.job.company}
                {t.job.example ? " · Example" : ""}
              </small>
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
                <Button kind="outline" href="#jobs/examples">
                  Try an example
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
export function Notifications() {
  const { data, save, go, saving } = useApp();
  const [filter, set] = useState("All");
  const list = inbox(data);
  const future = reminders(data.tracks).filter((t) => t.reminder > dateKey());
  const read = (id, to) =>
    save((d) => ({
      ...d,
      tracks: d.tracks.map((t) =>
        t.reminder && t.reminder <= dateKey() && (!id || id === "reminder-" + t.job.id + "-" + t.reminder)
          ? { ...t, seenReminder: t.reminder }
          : t,
      ),
      notices: d.notices.map((n) => (!id || n.id === id ? { ...n, read: true } : n)),
    })).then((ok) => {
      if (ok && to) go(to);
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
          {shown.length ? (
            <div class="panel list-panel">
              {shown.map((n) => (
                <div class="note-row" key={n.id}>
                  <button
                    type="button"
                    class={"option-row" + (n.read ? "" : " unread")}
                    onClick={() => (n.read ? go(n.to) : read(n.id, n.to))}
                  >
                    {n.id.startsWith("reminder-") ? <CalendarClock /> : <Bell />}
                    <span>
                      {n.title}
                      <small>{n.body}</small>
                      <small>{n.at.length === 10 ? dateText(n.at) : localDateTime(n.at)}</small>
                    </span>
                    <ChevronRight />
                  </button>
                  {!n.read && (
                    <IconButton icon={Check} label={"Mark read: " + n.title} onClick={() => read(n.id)} />
                  )}
                </div>
              ))}
            </div>
          ) : (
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
};
function RoutineForm({ item, close }) {
  const { data, save, saving } = useApp();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [form, set] = useState(
    item || {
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
    const updated = {
      ...form,
      name: trim(form.name) || searchLabel(form.query),
      since: new Date().toISOString(),
      lastDay: "",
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
        {data.searches.length > 0 && (
          <Field
            label="Use a saved search"
            options={[[0, "Current settings"], ...data.searches.map((s) => [s.id, s.name])]}
            onValue={(v) => {
              if (v !== "0") set({ ...form, query: data.searches.find((s) => s.id === v).query });
            }}
          />
        )}
        <details class="disclosure">
          <summary>
            Search filters · {form.query.role || "All roles"} <ChevronRight />
          </summary>
          <div class="stack compact">
            <SearchFields advanced value={form.query} set={(query) => set({ ...form, query })} />
            <Sources value={form.query} set={(query) => set({ ...form, query })} />
          </div>
        </details>
        <p class="hint">
          Each run keeps the first 10 results. Drafts use your reviewed details. No emails or applications
          are sent.
        </p>
        <CheckField checked={form.enabled} onChange={(enabled) => set({ ...form, enabled })}>
          Run automatically on this server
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
              Choose your job filters, a time and what to prepare. Change or pause a routine whenever you
              like.
            </Empty>
          )}
        </div>
        <aside class="rail">
          <section class="panel stack">
            <h3>Where searches run</h3>
            <p>Routines run on the UpNext server. You can close this tab.</p>
            <p class="hint">
              {["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
                ? "This server is on your computer. It must stay awake and running. Use an always-on host for searches while your device is off."
                : "Searches can continue while your device is off if the host stays online."}
            </p>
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
