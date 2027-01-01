import { useState, useEffect, useRef, useMemo } from "preact/hooks";
import { Deck, DeckHeader, ViewSwitch, UndoPass } from "./deck.jsx";
import { Artwork } from "./artwork.jsx";
import { appliesItself, asFeed, browseJobs, assignArt, timeSince } from "./browse.js";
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
  ChevronDown,
  X,
} from "lucide-preact";
import {
  Button,
  IconButton,
  Modal,
  Field,
  SearchFields,
  BoardProgress,
  AdvancedFilters,
  Sources,
  Empty,
  ErrorText,
  Head,
  useApp,
} from "./parts.jsx";
import { api } from "./client.js";
import {
  matchesLocation,
  maxBoards,
  boardPattern,
  monthName,
  postingWindows,
  boards,
  makeTrack,
  applyNotice,
  notice,
  uid,
  initials,
  trim,
  webLink,
  sameJob,
  portals,
  searchLabel,
  plural,
  uniqueJobs,
  widerSearches,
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
function Credit({ jobs }) {
  return jobs.some((j) => j.source === "Himalayas") ? (
    <a class="source-byline" href="https://himalayas.app/" target="_blank" rel="noopener noreferrer">
      Remote listings via Himalayas <ArrowUpRight />
    </a>
  ) : null;
}
export function JobList({ jobs, illustrated = false }) {
  const { openJob, feed } = useApp();
  if (illustrated) {
    const art = assignArt(jobs);
    return (
      <>
        <div class="job-grid">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} art={art.get(j.id)} />
          ))}
        </div>
        <Credit jobs={jobs} />
      </>
    );
  }
  return (
    <>
      <div class="panel list-panel">
        {jobs.map((j) => (
          <div class="job-row" key={j.id}>
            <button class="open-listing" onClick={() => openJob(j)}>
              <Cover job={j} small />
              <div class="job-name">
                <strong>{j.title}</strong>
                <small>
                  {[
                    j.company,
                    j.location,
                    j.mode && !j.location?.includes(j.mode) ? j.mode : "",
                    timeSince(j),
                    ...(feed?.near?.[j.id] || []),
                    j.requiredYear && j.requiredYear + " grads only",
                    j.immediate && "Immediate start",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              {j.source && <span class="source-name">{monthName(j.startMonth) || j.source}</span>}
            </button>
            <Save job={j} />
          </div>
        ))}
      </div>
      <Credit jobs={jobs} />
    </>
  );
}
export function External({ query }) {
  return (
    <section class="panel portals">
      <h3>Search other sites</h3>
      <p class="hint">These links open external searches. Only supported employer links can be imported.</p>
      {portals(query).map(([site, url]) => (
        <a key={site} href={url} target="_blank" rel="noopener noreferrer">
          {site}
          <ArrowUpRight />
        </a>
      ))}
    </section>
  );
}
function FilterPanel({ filters, set, apply, clear, saveSearch }) {
  const { data, guest, exit, go } = useApp();
  const [error, fail] = useState("");
  const valid = () => {
    if (!filters.sources.length || filters.sources.length > maxBoards) {
      fail("Select between one and " + maxBoards + " boards.");
      return false;
    }
    if (filters.sources.some((key) => !Object.hasOwn(boards, key) && !boardPattern.test(key))) {
      fail("Check additional boards. Use a name like lever:paytm.");
      return false;
    }
    return true;
  };
  const edit = (next) => {
    fail("");
    set(next);
  };
  return (
    <form
      class="filter-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid()) apply(filters);
      }}
    >
      <div class="filter-fields stack">
        <div class="filter-scope">
          <span>
            <small>{guest ? "Starting search" : "Your preferences"}</small>
            <strong>{searchLabel(data.prefs)}</strong>
          </span>
          <button
            type="button"
            class="text-link"
            onClick={() => (guest ? exit(data.prefs) : go("profile/preferences"))}
          >
            Edit <ArrowUpRight />
          </button>
        </div>
        <p class="hint">
          Exact matches come first. When there are only a few, we add close matches and label them.
        </p>
        <SearchFields value={filters} set={edit} within={data.prefs} />
        <details class="disclosure">
          <summary>
            Companies, keywords & pay <ChevronDown />
          </summary>
          <div class="stack">
            <AdvancedFilters value={filters} set={edit} />
          </div>
        </details>
        <details class="disclosure">
          <summary>
            Sources ({filters.sources.length}) <ChevronDown />
          </summary>
          <Sources value={filters} set={edit} allowed={data.prefs.sources} />
        </details>
        <button type="button" class="text-link" onClick={() => apply(data.prefs)}>
          {guest ? "Reset to starting filters" : "Use my preferences"}
        </button>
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
      </div>
      <ErrorText>{error}</ErrorText>
      <div class="filter-footer">
        <button
          type="button"
          class="text-link"
          onClick={() => {
            fail("");
            clear();
          }}
        >
          Reset
        </button>
        <IconButton
          icon={BookmarkPlus}
          label="Save search"
          className="save-filter"
          onClick={(event) => {
            if (event.currentTarget.form.reportValidity() && valid()) saveSearch();
          }}
        />
        <Button type="submit" arrow>
          Apply filters
        </Button>
      </div>
    </form>
  );
}
// A narrow search runs out quickly. Offer the next wider one in a single tap.
// Saved preferences start a new search by themselves.
function Wider({ prefs, save, saving }) {
  const inIndia = prefs.location && matchesLocation(prefs.location, "India");
  const open = { ...prefs, start: "", confirmedStart: false, mode: "", location: inIndia ? "India" : "" };
  const place = inIndia ? "across India" : "anywhere";
  const kind = prefs.type === "Internship" ? "internships" : "jobs";
  const choices = [
    [prefs.role ? prefs.role + " " + place : "All " + kind + " " + place, open],
    prefs.role && ["All " + kind + " " + place, { ...open, role: "" }],
  ].filter((c) => c && JSON.stringify(c[1]) !== JSON.stringify(prefs));
  if (!choices.length) return null;
  return (
    <section class="wider" aria-label="Widen your search">
      <p class="hint">Few jobs match “{searchLabel(prefs)}”. Try a wider search:</p>
      <div class="actions">
        {choices.map(([name, next]) => (
          <Button
            key={name}
            kind="outline"
            disabled={saving}
            onClick={() => save((d) => ({ ...d, prefs: next }))}
          >
            {name}
          </Button>
        ))}
      </div>
    </section>
  );
}
export function Jobs() {
  const { guest, open, data, save, q, setQ, feed, setFeed, startSearch, saving, toast, onlyFillable, ranOut, showOtherSites, step, goWider } =
    useApp();
  const cards = data.jobView !== "list";
  const [filters, set] = useState(q),
    [criteria, used] = useState(q);
  const [show, modal] = useState(""),
    [name, edit] = useState(""),
    [error, fail] = useState(""),
    [loading, busy] = useState(false);
  const [limit, more] = useState(12);
  const [progress, report] = useState(null);
  const [paging, pageBusy] = useState(false),
    [pageError, setPageError] = useState("");
  const controller = useRef(null);
  const within = (params) => params.inApp || onlyFillable;
  // The steps past the chosen search, each still only jobs UpNext can send.
  const wider = useMemo(() => (onlyFillable && !q.inApp ? widerSearches(q) : []), [q, onlyFillable]);
  const level = onlyFillable ? Math.min(step, wider.length) : 0;
  const asked = (params) =>
    level ? { ...wider[level - 1], inApp: true, beyond: true } : { ...params, inApp: within(params) };
  const hasResults = feed?.inApp === within(q) && (feed.step || 0) === level && JSON.stringify(q) === JSON.stringify(feed.query);
  const previousQuery = useRef(null),
    previousReach = useRef(null),
    previousStep = useRef(0);
  async function run(params, refresh = false, manual = false) {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    set(params);
    used(params);
    fail("");
    setPageError("");
    pageBusy(false);
    report(null);
    busy(true);
    more(12);
    modal("");
    previousQuery.current = params;
    previousReach.current = within(params);
    previousStep.current = level;
    if (!guest && location.search && JSON.stringify(params) !== JSON.stringify(q))
      history.replaceState(null, "", location.pathname + location.hash);
    // Setting it again could undo a newer search that is about to arrive.
    if (params !== q) setQ(params);
    if (!refresh || !hasResults) setFeed(null);
    try {
      const result = await api(
        "jobs",
        { ...asked(params), refresh, startingFilters: guest ? data.prefs : undefined },
        {
          signal: c.signal,
          onProgress: (p) => {
            if (!c.signal.aborted) report(p);
          },
        },
      );
      if (!c.signal.aborted) {
        setFeed(asFeed(result, params, within(params), level));
        if (manual && hasResults && feed) {
          const seen = new Set(feed.jobs.map((j) => j.id));
          const fresh = result.jobs.filter((j) => !seen.has(j.id)).length;
          const unavailable = (result.failed?.length || 0) + (result.partial?.length || 0);
          toast(
            fresh
              ? plural(fresh, "opening") + " new to these results"
              : unavailable
                ? "No new results from responding sources"
                : "Checked again. No new matches.",
          );
        }
      }
    } catch (e) {
      if (!c.signal.aborted && e.name !== "AbortError") {
        setFeed(null);
        fail(e.message);
      }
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
      const result = await api(
        "jobs",
        { ...asked(criteria), offset: feed.offset, startingFilters: guest ? data.prefs : undefined },
        // Streaming keeps slow connections open while boards respond.
        { signal: c.signal, onProgress() {} },
      );
      if (c.signal.aborted) return;
      const jobs = uniqueJobs([...list, ...result.jobs]);
      setFeed({ ...feed, ...result, nearby: undefined, jobs, query: criteria, offset: feed.offset + result.jobs.length });
      more(limit + 12);
    } catch (e) {
      if (e.name !== "AbortError") setPageError(e.message);
    } finally {
      if (!c.signal.aborted) pageBusy(false);
    }
  }
  useEffect(() => {
    if (!hasResults && (q !== previousQuery.current || within(q) !== previousReach.current || level !== previousStep.current)) run(q);
  }, [q, onlyFillable, level]);
  useEffect(() => {
    if (!import.meta.hot || !guest) return;
    const refresh = () => {
      if (!document.querySelector("dialog[open],.deck-stack[data-drag]")) run(q, true);
    };
    import.meta.hot.on("upnext:boards-updated", refresh);
    return () => import.meta.hot.off("upnext:boards-updated", refresh);
  }, [guest, q]);
  useEffect(() => {
    if (!hasResults || !feed.checkedAt || loading || error) return;
    function check() {
      if (document.hidden || document.querySelector("dialog[open],.deck-stack[data-drag]") || saving)
        return;
      if (Date.now() - Date.parse(feed.checkedAt) >= 15 * 60000) run(q, true);
    }
    check();
    const timer = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [feed?.checkedAt, saving, loading, error, q]);
  useEffect(() => () => controller.current?.abort(), []);
  function submit(e) {
    e.preventDefault();
    if (webLink(filters.role)) open({ kind: "add", url: filters.role });
    else run(filters, true);
  }
  const list = hasResults ? feed.jobs : [];
  const {
    available: visible,
    cards: deck,
    lastPass,
  } = useMemo(() => browseJobs(list, data), [list, data.passed, data.tracks]);
  const art = useMemo(() => assignArt(list), [list]);
  const count = hasResults ? feed.total : 0;
  const close = deck.filter((job) => feed?.near?.[job.id]).length;
  const remaining = Math.max(0, count - list.length);
  const dated = (jobs) => jobs.filter((job) => job.startMonth === criteria.start).length;
  const matchingStarts =
    criteria.start && hasResults && feed.matchingStarts != null
      ? Math.max(0, feed.matchingStarts - dated(list) + dated(deck))
      : null;
  const hasNext = hasResults && feed.offset < count && feed.offset > 0;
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
  // Never end on an empty screen. Go wider for jobs UpNext can apply to first,
  // then show what the same search has on other sites.
  useEffect(() => {
    if (onlyFillable && !q.inApp && hasResults && !hasNext && !loading && !paging && !error)
      if (!(cards ? deck : visible).length) {
        if (level < wider.length) goWider(level + 1);
        else showOtherSites(true, true);
      }
  }, [cards, deck.length, visible.length, hasNext, hasResults, onlyFillable, loading, paging, level]);
  const extra = [
    "mode",
    "type",
    "company",
    "terms",
    "minPay",
    "start",
    "graduation",
    "postedWithin",
    "inApp",
  ].filter((k) => filters[k]).length;
  async function saveSearch(e) {
    e.preventDefault();
    if (!trim(name)) return;
    const record = { id: uid(), query: filters, name: trim(name) };
    if (guest) {
      setQ(filters);
      modal("");
    }
    if (await save((d) => ({ ...d, searches: [record, ...d.searches] }), "Search saved")) modal("");
  }
  function saveDialog() {
    edit(searchLabel(filters).slice(0, 160));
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
  const names = (sources) => sources.map((key) => boards[key] || key).join(", ");
  const unavailable = (feed?.failed?.length || 0) + (feed?.partial?.length || 0);
  const late = feed?.late?.length || 0;
  const problems = hasResults && unavailable + late > 0 && (
    <details class="source-issues">
      <summary>
        {late
          ? plural(late, "source") + " still loading. Search again for the rest."
          : plural(unavailable, "source") + " returned incomplete results"}{" "}
        <ChevronDown />
      </summary>
      {late > 0 && <p class="hint">Still waiting for {names(feed.late)}.</p>}
      {!!feed.failed?.length && <p class="hint">No response from {names(feed.failed)}.</p>}
      {!!feed.partial?.length && (
        <p class="hint">Some postings or details were unavailable from {names(feed.partial)}.</p>
      )}
    </details>
  );
  const reach = !guest && appliesItself(data) && !q.inApp && !data.prefs.inApp && !loading && (
    <p class="hint deck-reach">
      {onlyFillable
        ? level
          ? "Your exact search ran out, so these are more jobs UpNext can apply to: " +
            searchLabel({ ...wider[level - 1], inApp: false }) +
            ". "
          : "Showing jobs UpNext can apply to for you. "
        : ranOut
          ? "No more jobs here that UpNext can apply to. You apply to these yourself."
          : "Including jobs you have to apply to yourself. "}
      {(onlyFillable || !ranOut) && (
        <button type="button" class="text-link" onClick={() => showOtherSites(onlyFillable)}>
          {onlyFillable ? "Show other sites too" : "Only jobs UpNext can apply to"}
        </button>
      )}
    </p>
  );
  const widen = !guest && !onlyFillable && !loading && hasResults && !hasNext && deck.length <= 3 && (
    <Wider prefs={data.prefs} save={save} saving={saving} />
  );
  const placeholder =
    loading || (!hasResults && !error) ? (
      <BoardProgress progress={progress} />
    ) : error ? (
      <Empty
        title="Search unavailable"
        action={
          <div class="actions">
            <Button onClick={() => run(filters, true)}>Retry search</Button>
            <Button kind="outline" onClick={filterDialog}>
              Edit search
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
            <Button kind="outline" onClick={() => run(data.prefs)}>
              Clear filters
            </Button>
            <Button onClick={filterDialog}>Edit search</Button>
          </div>
        }
      >
        {data.prefs.role ? "Searching within " + data.prefs.role + ". " : ""}
        Try removing a filter or editing your {guest ? "starting search" : "preferences"}.
      </Empty>
    ) : null;
  return (
    <>
      {cards ? (
        <div class="job-browser">
          <DeckHeader
            criteria={criteria}
            count={deck.length + remaining - close}
            close={close}
            loading={loading}
            refresh={() => run(criteria, true, true)}
            filters={filterDialog}
            saveSearch={saveDialog}
            lastPass={lastPass}
            checkedAt={feed?.checkedAt}
            matchingStarts={matchingStarts}
          />
          {problems}
          {placeholder || (
            <Deck
              jobs={deck}
              art={art}
              more={hasNext}
              paging={paging}
              loadMore={showMore}
              query={level ? wider[level - 1] : q}
              filters={filterDialog}

              restart={lastPass ? restart : null}
            />
          )}
          {reach}
          {widen}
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
                <button
                  type="button"
                  class="text-link"
                  onClick={() => run(criteria, true, true)}
                  disabled={loading}
                >
                  {loading ? "Checking openings…" : "Refresh openings"}
                </button>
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
              {reach}
              {problems}
              {placeholder ||
                (visible.length || hasNext ? (
                  <>
                    {visible.length > 0 && <JobList jobs={visible.slice(0, limit)} />}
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
                    ...(criteria.postedWithin ? [["Posted", postingWindows[criteria.postedWithin]]] : []),
                    ...(criteria.start ? [["Preferred start", monthName(criteria.start)]] : []),
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <details class="disclosure">
                  <summary>
                    {feed?.boardCount || criteria.sources.length} selected sources <ChevronDown />
                  </summary>
                  <p class="hint">{names(criteria.sources)}</p>
                </details>
                <button
                  class="text-link"
                  onClick={() => {
                    run(data.prefs);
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
        <Modal className="search-dialog" title="Search filters" close={() => modal("")}>
          <FilterPanel
            filters={filters}
            set={set}
            apply={(filters) => run(filters, true)}
            saveSearch={saveDialog}
            clear={() => set({ ...data.prefs })}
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
  const [url, edit] = useState(dialog?.url || "");
  const [job, show] = useState(null);
  const [loading, busy] = useState(false),
    [err, error] = useState("");
  const duplicate = job && data.tracks.find((t) => sameJob(t.job, job));
  async function submit(e) {
    e.preventDefault();
    if (loading || saving) return;
    error("");
    if (!job) {
      if (!webLink(url).startsWith("https://")) return error("Enter a job link starting with https://.");
      busy(true);
      try {
        const result = await api("inspect", { url });
        if (result) show(result);
        else error("We can’t verify this link. Paste a supported employer posting.");
      } catch (e) {
        error(e.message);
      } finally {
        busy(false);
      }
      return;
    }
    if (
      !duplicate &&
      !(await save(
        (d) =>
          applyNotice(
            { ...d, tracks: [makeTrack(job), ...d.tracks] },
            notice("Job added", job.title + " · " + job.company, "job/" + job.id),
          ),
        "Saved to your tracker",
      ))
    )
      return;
    openJob(duplicate?.job || job);
  }
  return (
    <Modal title="Add a job" close={close} locked={loading || saving}>
      <form class="stack" onSubmit={submit}>
        <Field
          label="Job link"
          icon={Link2}
          placeholder="https://"
          maxLength={1600}
          data-focus
          required
          disabled={loading || saving}
          value={url}
          onValue={(value) => {
            edit(value);
            show(null);
            error("");
          }}
        />
        {job ? (
          <section class="stack compact" aria-live="polite">
            <small>
              {job.source} · {job.company}
            </small>
            <h3>{job.title}</h3>
            <p class="hint">{[job.location, job.type, timeSince(job)].filter(Boolean).join(" · ")}</p>
            <a class="text-link" target="_blank" rel="noreferrer" href={job.url}>
              Check original posting <ArrowUpRight />
            </a>
          </section>
        ) : (
          <p class="hint">
            Use a public Greenhouse, Lever, Ashby, Workable, SmartRecruiters or Recruitee link. We’ll check
            the posting with the employer.
          </p>
        )}
        <ErrorText>{err}</ErrorText>
        <Button type="submit" disabled={!trim(url)} busy={loading || saving} arrow>
          {duplicate ? "Open in tracker" : job ? "Save to tracker" : "Read link"}
        </Button>
      </form>
    </Modal>
  );
}
