import { useState, useEffect, useRef, useMemo } from "preact/hooks";
import { Deck, DeckHeader, ViewSwitch, UndoPass, Artwork } from "./deck.jsx";
import { browseJobs, assignArt } from "./browse.js";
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
  ChevronDown,
  X,
} from "lucide-preact";
import {
  Button,
  IconButton,
  Modal,
  Field,
  SearchFields,
  AdvancedFilters,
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
export function JobCard({ job, art }) {
  const { openJob } = useApp();
  return (
    <article class={"job-card" + (job.cover ? " illustrated" : "")}>
      <button type="button" class="open-job" onClick={() => openJob(job)}>
        {job.cover ? <Cover job={job} /> : <Artwork index={art} thumbnail />}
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
  if (illustrated) {
    const art = assignArt(jobs);
    return (
      <div class="job-grid">
        {jobs.map((j) => (
          <JobCard key={j.id} job={j} art={art.get(j.id)} />
        ))}
      </div>
    );
  }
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
function FilterPanel({ filters, set, apply, clear, examples, saveSearch }) {
  const { data } = useApp();
  const [error, fail] = useState("");
  return (
    <form
      class="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!examples && (!filters.sources.length || filters.sources.length > 12))
          return fail("Select between one and twelve boards.");
        apply(filters);
      }}
    >
      <SearchFields value={filters} set={set} />
      <details class="disclosure">
        <summary>
          Companies, keywords & pay <ChevronDown />
        </summary>
        <div class="stack">
          <AdvancedFilters value={filters} set={set} />
        </div>
      </details>
      {!examples && (
        <details class="disclosure">
          <summary>
            Sources ({filters.sources.length}) <ChevronDown />
          </summary>
          <Sources value={filters} set={set} />
        </details>
      )}
      <ErrorText>{error}</ErrorText>
      <div class="actions">
        <Button kind="outline" onClick={clear}>
          Clear all
        </Button>
        <Button type="submit" arrow>
          Apply filters
        </Button>
      </div>
      {!examples && (
        <>
          <div class="split">
            <button type="button" class="text-link" onClick={() => apply(data.prefs)}>
              Use my preferences
            </button>
            <button type="button" class="text-link" onClick={saveSearch}>
              <BookmarkPlus />
              Save search
            </button>
          </div>
          {data.searches.map((s) => (
            <button type="button" key={s.id} class="text-link" onClick={() => apply(s.query)}>
              {s.name}
              <ArrowRight />
            </button>
          ))}
          <details class="disclosure">
            <summary>
              Search other sites <ChevronDown />
            </summary>
            <External query={filters} />
          </details>
        </>
      )}
    </form>
  );
}
export function Jobs() {
  const { open, data, save, q, setQ, feed, setFeed, arg, startSearch, saving } = useApp();
  const examples = arg === "examples";
  const cards = data.jobView !== "list";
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
  async function run(params, refresh = false) {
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
    if (!refresh) setFeed(null);
    try {
      const result = await api("jobs", { ...params, refresh }, { signal: c.signal });
      if (!c.signal.aborted) setFeed({ ...result, query: params, offset: result.jobs.length });
    } catch (e) {
      if (e.name !== "AbortError") fail(e.message);
    } finally {
      if (!c.signal.aborted) busy(false);
    }
  }
  async function showMore() {
    if (!cards && limit < visible.length) {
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
    if (!examples && !hasResults && q !== previousQuery.current) run(q, true);
  }, [q, examples]);
  useEffect(() => {
    if (examples || !hasResults || !feed.checkedAt || loading || error) return;
    function check() {
      if (document.hidden || document.querySelector("dialog[open],.deck-stack[data-drag]") || saving)
        return;
      if (Date.now() - Date.parse(feed.checkedAt) >= 15 * 60000) run(q, true);
    }
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [feed?.checkedAt, examples]);
  useEffect(() => () => controller.current?.abort(), []);
  function submit(e) {
    e.preventDefault();
    if (webLink(filters.role)) open({ kind: "add", url: filters.role });
    else run(filters, true);
  }
  const list = useMemo(
    () => (examples ? samples.filter((j) => filterJob(j, criteria)) : hasResults ? feed.jobs : []),
    [examples, criteria, hasResults, feed],
  );
  const {
    available: visible,
    cards: deck,
    lastPass,
  } = useMemo(() => browseJobs(list, data), [list, data.passed, data.tracks]);
  const art = useMemo(() => assignArt(list), [list]);
  const count = examples ? list.length : feed?.total || 0;
  const remaining = Math.max(0, count - list.length);
  const hasNext = !examples && feed?.offset < count;
  useEffect(() => {
    if (
      (cards ? deck.length <= 3 : !visible.length) &&
      hasNext &&
      !loading &&
      !paging &&
      !pageError &&
      !error
    )
      showMore();
  }, [cards, deck.length, visible.length, hasNext, paging, loading, feed?.offset]);
  const extra = ["mode", "type", "company", "terms", "minPay"].filter((k) => filters[k]).length;
  async function saveSearch(e) {
    e.preventDefault();
    if (!trim(name)) return;
    const record = { id: uid(), query: filters, name: trim(name) };
    if (await save((d) => ({ ...d, searches: [record, ...d.searches] }), "Search saved")) modal("");
  }
  function saveDialog() {
    edit(searchLabel(filters));
    modal("save");
  }
  function filterDialog() {
    set(criteria);
    modal("filter");
  }
  function restart() {
    const relevant = new Set(list.map((j) => j.id));
    save((d) => ({ ...d, passed: d.passed.filter((id) => !relevant.has(id)) }));
  }
  const problems = !examples && !!feed?.failed?.length && (
    <p class="hint">Some boards didn’t respond. Missing results from {feed.failed.join(", ")}.</p>
  );
  const placeholder =
    loading || (!examples && !hasResults && !error) ? (
      <div class="loading" role="status">
        <LoaderCircle class="spin" />
        Checking company boards…
      </div>
    ) : error ? (
      <Empty
        title="Search unavailable"
        action={
          <div class="actions">
            <Button onClick={() => run(filters, true)}>Retry search</Button>
            <Button kind="outline" href="#jobs/examples">
              See examples
            </Button>
          </div>
        }
      >
        {error}
      </Empty>
    ) : !list.length ? (
      <Empty
        title="No matching roles"
        action={
          <div class="actions">
            <Button kind="outline" onClick={() => run({ ...initialPrefs })}>
              Clear filters
            </Button>
            <Button onClick={filterDialog}>Edit search</Button>
          </div>
        }
      >
        Try a broader title or location. Jobs without a listed workplace, type or salary are hidden when you
        filter by it.
      </Empty>
    ) : null;
  return (
    <>
      {cards ? (
        <div class="job-browser">
          <DeckHeader
            examples={examples}
            criteria={criteria}
            count={deck.length + remaining}
            loading={loading}
            refresh={() => run(criteria, true)}
            filters={filterDialog}
            saveSearch={saveDialog}
            lastPass={lastPass}
            checkedAt={feed?.checkedAt}
          />
          {problems}
          {placeholder || (
            <Deck
              jobs={deck}
              art={art}
              more={hasNext}
              paging={paging}
              loadMore={showMore}
              filters={filterDialog}
              examples={examples}
              restart={lastPass ? restart : null}
            />
          )}
          <ErrorText>{pageError}</ErrorText>
        </div>
      ) : (
        <>
          <Head title="All jobs">
            <Button kind="outline" icon={BookmarkPlus} onClick={saveDialog} className="save-filter">
              Save search
            </Button>
            <ViewSwitch cards={false} />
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
                {lastPass ? (
                  <UndoPass id={lastPass} />
                ) : (
                  !loading &&
                  !error && (
                    <span class="hint" role="status">
                      {remaining + visible.length > limit
                        ? Math.min(limit, visible.length) + " of " + (remaining + visible.length)
                        : plural(visible.length, "result")}
                    </span>
                  )
                )}
              </div>
              {examples && (
                <p class="hint">
                  Practice with these fictional roles. No applications or emails will be sent.
                </p>
              )}
              {problems}
              {placeholder ||
                (visible.length || hasNext ? (
                  <>
                    {visible.length > 0 && (
                      <JobList jobs={visible.slice(0, limit)} illustrated={examples} />
                    )}
                    <ErrorText>{pageError}</ErrorText>
                    {(limit < visible.length || hasNext) && (
                      <Button className="centered" kind="outline" busy={paging} onClick={showMore}>
                        Show more jobs
                      </Button>
                    )}
                  </>
                ) : (
                  <Empty
                    title="You’ve passed on these jobs"
                    action={
                      <Button kind="outline" onClick={restart}>
                        Show passed jobs
                      </Button>
                    }
                  >
                    Change your filters for more openings.
                  </Empty>
                ))}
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
        </>
      )}
      {show === "filter" && (
        <Modal title="Search filters" close={() => modal("")}>
          <FilterPanel
            filters={filters}
            set={set}
            apply={(filters) => run(filters, true)}
            saveSearch={saveDialog}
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
