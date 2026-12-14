import { useState, useEffect, useRef } from "preact/hooks";
import {
  ArrowUpRight,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Search,
  MapPin,
  SlidersHorizontal,
  BriefcaseBusiness,
  Link2,
  BookmarkPlus,
  LoaderCircle,
  X,
} from "lucide-preact";
import {
  Button,
  IconButton,
  Modal,
  Field,
  SearchFields,
  Sources,
  Empty,
  ErrorText,
  Head,
  useApp,
} from "./parts.jsx";
import { api } from "./client.js";
import {
  samples,
  jobTypes,
  arrangements,
  initialPrefs,
  boards,
  makeTrack,
  applyNotice,
  notice,
  uid,
  initials,
  filterJob,
  trim,
  webLink,
  sameJob,
  portals,
  searchLabel,
  plural,
  uniqueJobs,
} from "./domain.js";

export function Cover({ job, small = false }) {
  return job.cover ? (
    <div class={`cover cover-${job.cover}${small ? " small" : ""}`}>
      <img src={`/pictures/${job.cover}.webp`} alt="" />
    </div>
  ) : (
    <span class="monogram" aria-hidden="true">
      {initials(job.company) || <BriefcaseBusiness />}
    </span>
  );
}
export function Save({ job, wide = false }) {
  const { track, tracked, open, saving } = useApp();
  const item = tracked(job);
  const onClick = () => (item ? open({ kind: "remove", job }) : track(job));
  const Icon = item ? BookmarkCheck : Bookmark;
  return wide ? (
    <Button kind="outline" icon={Icon} onClick={onClick} disabled={saving}>
      {item ? "Saved" : "Save job"}
    </Button>
  ) : (
    <button
      type="button"
      aria-pressed={!!item}
      aria-label={(item ? "Remove " : "Save ") + job.title + (item ? " from tracker" : "")}
      disabled={saving}
      class="save-job"
      onClick={onClick}
    >
      <Icon />
    </button>
  );
}
export function JobCard({ job }) {
  const { openJob } = useApp();
  return (
    <article class={"job-card" + (job.cover ? " illustrated" : "")}>
      <button type="button" class="open-job" onClick={() => openJob(job)}>
        <Cover job={job} />
        <span class="job-name">
          <strong>{job.title}</strong>
          <small>{[job.company, job.mode || job.location].filter(Boolean).join(" · ")}</small>
        </span>
      </button>
      <Save job={job} />
    </article>
  );
}
export function JobList({ jobs, illustrated = false }) {
  const { openJob } = useApp();
  if (illustrated)
    return (
      <div class="job-grid">
        {jobs.map((j) => (
          <JobCard key={j.id} job={j} />
        ))}
      </div>
    );
  return (
    <div class="panel list-panel">
      {jobs.map((j) => (
        <div class="job-row" key={j.id}>
          <button class="open-listing" onClick={() => openJob(j)}>
            <Cover job={j} small />
            <div class="job-name">
              <strong>{j.title}</strong>
              <small>
                {[j.company, j.location, j.mode && !j.location?.includes(j.mode) ? j.mode : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </div>
            {j.source && <span class="source-name">{j.source}</span>}
          </button>
          <Save job={j} />
        </div>
      ))}
    </div>
  );
}
export function External({ query }) {
  return (
    <section class="panel portals">
      <h3>Search other sites</h3>
      <p class="hint">Open a job board, then bring a link back with Add job.</p>
      {portals(query).map(([site, url]) => (
        <a key={site} href={url} target="_blank" rel="noopener noreferrer">
          {site}
          <ArrowUpRight />
        </a>
      ))}
    </section>
  );
}
function FilterPanel({ filters, set, apply, clear, examples }) {
  return (
    <form
      class="stack"
      onSubmit={(e) => {
        e.preventDefault();
        apply(filters);
      }}
    >
      <SearchFields value={filters} set={set} advanced />
      {!examples && <Sources value={filters} set={set} />}
      <div class="actions">
        <Button kind="outline" onClick={clear}>
          Clear all
        </Button>
        <Button type="submit" arrow>
          Apply filters
        </Button>
      </div>
    </form>
  );
}
export function Jobs() {
  const { open, data, save, q, setQ, feed, setFeed, arg, startSearch, saving } = useApp();
  const examples = arg === "examples";
  const [filters, set] = useState(examples ? initialPrefs : q),
    [criteria, used] = useState(examples ? initialPrefs : q);
  const [show, modal] = useState(""),
    [name, edit] = useState(""),
    [error, fail] = useState(""),
    [loading, busy] = useState(false);
  const [limit, more] = useState(12);
  const [paging, pageBusy] = useState(false),
    [pageError, setPageError] = useState("");
  const controller = useRef(null);
  const hasResults = JSON.stringify(q) === JSON.stringify(feed?.query);
  const previousQuery = useRef(null);
  async function run(params) {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    set(params);
    used(params);
    fail("");
    setPageError("");
    pageBusy(false);
    busy(!examples);
    more(12);
    modal("");
    if (examples) return;
    previousQuery.current = params;
    setQ(params);
    setFeed(null);
    try {
      const result = await api("jobs", params, { signal: c.signal });
      if (!c.signal.aborted) setFeed({ ...result, query: params, offset: result.jobs.length });
    } catch (e) {
      if (e.name !== "AbortError") fail(e.message);
    } finally {
      if (!c.signal.aborted) busy(false);
    }
  }
  async function showMore() {
    if (limit < list.length) {
      more(limit + 12);
      return;
    }
    const c = new AbortController();
    controller.current = c;
    pageBusy(true);
    setPageError("");
    try {
      const result = await api("jobs", { ...criteria, offset: feed.offset }, { signal: c.signal });
      if (c.signal.aborted) return;
      const jobs = uniqueJobs([...list, ...result.jobs]);
      setFeed({ ...result, jobs, query: criteria, offset: feed.offset + result.jobs.length });
      more(limit + 12);
    } catch (e) {
      if (e.name !== "AbortError") setPageError(e.message);
    } finally {
      if (!c.signal.aborted) pageBusy(false);
    }
  }
  useEffect(() => {
    if (!examples && !hasResults && q !== previousQuery.current) run(q);
  }, [q, examples]);
  useEffect(() => () => controller.current?.abort(), []);
  function submit(e) {
    e.preventDefault();
    if (webLink(filters.role)) open({ kind: "add", url: filters.role });
    else run(filters);
  }
  const list = examples ? samples.filter((j) => filterJob(j, criteria)) : hasResults ? feed.jobs : [];
  const count = examples ? list.length : feed?.total || 0;
  const extra = ["mode", "type", "company", "terms", "minPay"].filter((k) => filters[k]).length;
  async function saveSearch(e) {
    e.preventDefault();
    if (!trim(name)) return;
    const record = { id: uid(), query: filters, name: trim(name) };
    if (await save((d) => ({ ...d, searches: [record, ...d.searches] }), "Search saved")) modal("");
  }
  return (
    <>
      <Head title="All jobs">
        <Button
          kind="outline"
          icon={BookmarkPlus}
          onClick={() => {
            edit(searchLabel(filters));
            modal("save");
          }}
        >
          Save search
        </Button>
      </Head>
      <div class="columns jobs-columns">
        <div class="primary stack">
          <form class="search-panel" onSubmit={submit} data-tip="job-search">
            <label>
              <Search />
              <input
                aria-label="Role or keyword"
                placeholder="Role, keyword or job link"
                maxLength={350}
                value={filters.role}
                onInput={(e) => set({ ...filters, role: e.currentTarget.value })}
              />
            </label>
            <label>
              <MapPin />
              <input
                aria-label="Location"
                placeholder="All locations"
                maxLength={120}
                value={filters.location}
                onInput={(e) => set({ ...filters, location: e.currentTarget.value })}
              />
            </label>
            <Button icon={SlidersHorizontal} kind="soft" onClick={() => modal("filter")}>
              Filters{extra ? " (" + extra + ")" : ""}
            </Button>
            <Button type="submit" busy={loading}>
              Search
            </Button>
          </form>
          <div class="job-tabs split">
            <nav class="segment" aria-label="Search view">
              <a href="#jobs" aria-current={!examples ? "page" : undefined}>
                Live jobs
              </a>
              <a href="#jobs/examples" aria-current={examples ? "page" : undefined}>
                Examples
              </a>
            </nav>
            {!loading && !error && (
              <span class="hint" role="status">
                {count > limit ? Math.min(limit, list.length) + " of " + count : plural(count, "result")}
              </span>
            )}
          </div>
          {examples && (
            <p class="hint">Practice with these fictional roles. No applications or emails will be sent.</p>
          )}
          {!examples && !!feed?.failed?.length && (
            <p class="hint">Some boards didn’t respond. Missing results from {feed.failed.join(", ")}.</p>
          )}
          {loading ? (
            <div class="loading" role="status">
              <LoaderCircle class="spin" />
              Checking company boards…
            </div>
          ) : error ? (
            <Empty
              title="Search unavailable"
              action={
                <div class="actions">
                  <Button onClick={() => run(filters)}>Retry search</Button>
                  <Button kind="outline" href="#jobs/examples">
                    See examples
                  </Button>
                </div>
              }
            >
              {error}
            </Empty>
          ) : list.length ? (
            <>
              <JobList jobs={list.slice(0, limit)} illustrated={examples} />
              <ErrorText>{pageError}</ErrorText>
              {(limit < list.length || (!examples && feed?.offset < count)) && (
                <Button className="centered" kind="outline" busy={paging} onClick={showMore}>
                  Show more jobs
                </Button>
              )}
            </>
          ) : (
            <Empty
              title="No matching roles"
              action={
                <Button kind="outline" onClick={() => run({ ...initialPrefs })}>
                  Clear filters
                </Button>
              }
            >
              Try a broader title or location. Jobs without a listed workplace, type or salary are hidden
              when you filter by it.
            </Empty>
          )}
        </div>
        <aside class="rail">
          <section class="panel">
            <div class="section-title">
              <h3>Your search</h3>
              <IconButton
                label="Edit search filters"
                icon={SlidersHorizontal}
                onClick={() => modal("filter")}
              />
            </div>
            <dl class="fact-list">
              {[
                ["Role", criteria.role || "All roles"],
                ["Location", criteria.location || "Anywhere"],
                ["Workplace", criteria.mode || "Any"],
                ["Type", criteria.type || "All types"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {!examples && <p class="hint">{criteria.sources.map((s) => boards[s] || s).join(", ")}</p>}
            <button
              class="text-link"
              onClick={() => {
                if (examples) startSearch(data.prefs);
                else run(data.prefs);
              }}
            >
              Use my preferences <ArrowRight />
            </button>
          </section>
          {data.searches.length > 0 && (
            <section class="panel">
              <h3>Saved searches</h3>
              {data.searches.map((s) => (
                <div class="search-saved" key={s.id}>
                  <button onClick={() => startSearch(s.query)}>{s.name}</button>
                  <IconButton
                    label={"Delete " + s.name}
                    icon={X}
                    onClick={() =>
                      save(
                        (d) => ({ ...d, searches: d.searches.filter((v) => v.id !== s.id) }),
                        "Search removed",
                      )
                    }
                  />
                </div>
              ))}
            </section>
          )}
          <External query={filters} />
        </aside>
      </div>
      {show === "filter" && (
        <Modal title="Search filters" close={() => modal("")}>
          <FilterPanel
            filters={filters}
            set={set}
            apply={run}
            clear={() => set({ ...initialPrefs })}
            examples={examples}
          />
        </Modal>
      )}
      {show === "save" && (
        <Modal title="Save this search" close={() => modal("")}>
          <form class="stack" onSubmit={saveSearch}>
            <Field label="Search name" value={name} onValue={edit} required maxLength={160} data-focus />
            <p class="hint">
              Run these filters again from All jobs. Saving a search doesn’t start a routine.
            </p>
            <Button type="submit" busy={saving} disabled={!trim(name)}>
              Save search
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}

export function AddJob() {
  const { close, openJob, saving, save, data, dialog } = useApp();
  const [job, set] = useState({
    title: "",
    company: "",
    url: dialog?.url || "",
    location: "",
    type: "",
    mode: "",
    description: "",
  });
  const [loading, busy] = useState(false),
    [err, error] = useState(""),
    [message, info] = useState("");
  const bind = (key) => ({
    value: job[key],
    onValue: (v) => {
      set({ ...job, [key]: v });
      error("");
    },
  });
  async function inspect() {
    if (!webLink(job.url)) return error("Enter a full link starting with https:// or http://.");
    busy(true);
    error("");
    info("");
    try {
      const found = await api("inspect", { url: job.url });
      if (found) {
        set({ ...job, ...found });
        info("Review the imported role before saving.");
      } else info("This website needs a manual entry. Add the title and company below.");
    } catch (e) {
      info(e.message + " You can still add details by hand.");
    } finally {
      busy(false);
    }
  }
  async function add(e) {
    e.preventDefault();
    error("");
    const entry = {
      ...job,
      id: job.id || uid(),
      title: trim(job.title),
      company: trim(job.company),
      url: webLink(job.url),
      source: job.source || "Added by you",
    };
    if (!entry.title || !entry.company) return error("Add the job title and company first.");
    if (trim(job.url) && !entry.url) return error("Use a full website address or leave the link empty.");
    const duplicate = data.tracks.find(
      (t) =>
        sameJob(t.job, entry) ||
        (!entry.url &&
          !t.job.url &&
          !t.job.example &&
          t.job.title.toLowerCase() === entry.title.toLowerCase() &&
          t.job.company.toLowerCase() === entry.company.toLowerCase()),
    );
    if (duplicate) return openJob(duplicate.job);
    if (
      await save(
        (d) =>
          applyNotice(
            { ...d, tracks: [makeTrack(entry), ...d.tracks] },
            notice("Job added", entry.title + " · " + entry.company, "job/" + entry.id),
          ),
        "Saved to your tracker",
      )
    )
      openJob(entry);
  }
  return (
    <Modal title="Add a job" close={close} locked={loading || saving} className="wide">
      <form class="stack" onSubmit={add}>
        <div class="inline-form">
          <Field
            label="Job link"
            info="Optional"
            icon={Link2}
            placeholder="https://"
            maxLength={1600}
            data-focus
            value={job.url}
            onValue={(url) => {
              set({
                ...job,
                url,
                id: undefined,
                source: undefined,
                board: undefined,
                listingId: undefined,
              });
              info("");
              error("");
            }}
          />
          <Button kind="outline" onClick={inspect} disabled={!trim(job.url)} busy={loading}>
            Read link
          </Button>
        </div>
        <p class="hint">
          {message || "Import from a Greenhouse or Lever posting, or enter any role below."}
        </p>
        <div class="pair">
          <Field required label="Job title" maxLength={200} {...bind("title")} />
          <Field required label="Company" maxLength={160} {...bind("company")} />
        </div>
        <Field label="Location" maxLength={150} {...bind("location")} />
        <div class="pair">
          <Field label="Workplace" options={[["", "Unspecified"], ...arrangements]} {...bind("mode")} />
          <Field label="Job type" options={[["", "Unspecified"], ...jobTypes]} {...bind("type")} />
        </div>
        <Field
          label="Job description"
          as="textarea"
          rows={4}
          placeholder="Paste the requirements here"
          maxLength={22000}
          {...bind("description")}
        />
        <ErrorText>{err}</ErrorText>
        <Button type="submit" disabled={loading} busy={saving} arrow>
          Save to tracker
        </Button>
      </form>
    </Modal>
  );
}
