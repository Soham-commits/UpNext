import { useState, useRef, useEffect, useLayoutEffect } from "preact/hooks";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  MapPin,
  Bookmark,
  Check,
  Layers,
  List,
  RotateCcw,
  RefreshCw,
  SlidersHorizontal,
  Search,
  BookmarkPlus,
  Info,
  LoaderCircle,
  CircleCheck,
  CheckCheck,
} from "lucide-preact";
import { Button, IconButton, Empty, useApp } from "./parts.jsx";
import { api } from "./client.js";
import { fit, searchLabel, plural, webLink } from "./domain.js";
import { passJob, restoreJob, startApplication, timeSince } from "./browse.js";
import { useSwipe, flyOut } from "./gestures.js";

export function ViewSwitch({ cards }) {
  const { save, saving } = useApp();
  return (
    <div class="segment view-switch" role="group" aria-label="Job view">
      {[
        [true, Layers, "Cards"],
        [false, List, "List"],
      ].map(([state, Icon, name]) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          title={name}
          aria-pressed={cards === state}
          disabled={saving}
          onClick={() => {
            if (cards !== state) save((d) => ({ ...d, jobView: state ? "cards" : "list" }));
          }}
        >
          <Icon />
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}
export function UndoPass({ id }) {
  const { save, saving } = useApp();
  return (
    <button
      type="button"
      class="undo-pass"
      disabled={saving || !id}
      aria-label="Undo pass"
      title="Undo pass"
      onClick={() => save((d) => restoreJob(d, id))}
    >
      <RotateCcw />
      Undo
    </button>
  );
}
export function DeckHeader({
  examples,
  criteria,
  count,
  loading,
  refresh,
  filters,
  saveSearch,
  lastPass,
  checkedAt,
}) {
  const active =
    criteria.role ||
    criteria.location ||
    criteria.mode ||
    criteria.type ||
    criteria.company ||
    criteria.terms ||
    criteria.minPay;
  const time =
    checkedAt && new Date(checkedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return (
    <>
      <div class="deck-heading">
        <h1>All jobs</h1>
        <div class="deck-tools">
          <button
            type="button"
            class="filter-jobs"
            data-tip="job-search"
            onClick={filters}
            title="Search and filters"
          >
            <Search class="search-glass" />
            <span>{active ? searchLabel(criteria) : "Search roles and locations"}</span>
            <SlidersHorizontal />
            <b>Filters{active && <i aria-hidden="true"> •</i>}</b>
          </button>
          <IconButton
            icon={BookmarkPlus}
            label="Save search"
            className="save-filter"
            onClick={saveSearch}
          />
          <ViewSwitch cards />
        </div>
      </div>
      <div class="deck-bar">
        <nav class="segment" aria-label="Search view">
          <a href="#jobs" aria-current={!examples ? "page" : undefined}>
            Live jobs
          </a>
          <a href="#jobs/examples" aria-current={examples ? "page" : undefined}>
            Examples
          </a>
        </nav>
        <span class="deck-count hint">
          {loading
            ? "Checking openings…"
            : examples
              ? plural(count, "practice role")
              : plural(count, "match", "matches") + (time ? " · Checked " + time : "")}
        </span>
        <UndoPass id={lastPass} />
        {!examples && (
          <IconButton
            icon={RefreshCw}
            label="Refresh openings"
            className={"reload-jobs" + (loading ? " rotating" : "")}
            disabled={loading}
            onClick={refresh}
          />
        )}
      </div>
    </>
  );
}

export function Artwork({ index, thumbnail }) {
  const tile = index - 10;
  const center = (n) => (-(n + 0.5) * 100) / 3 + "%";
  const style =
    tile >= 0
      ? {
          "--focus-x": center(tile % 3),
          "--focus": center(Math.floor(tile / 3)),
          "--crop": "458cqh",
          "--width": "305%",
        }
      : undefined;
  return (
    <span class={"card-photo photo-" + index} aria-hidden="true" style={style}>
      <img draggable={false} src={"/pictures/" + (tile >= 0 ? "work" : index) + ".webp"} alt="" />
      {!thumbnail && (
        <span class="inspect-arrow">
          <ArrowUpRight />
        </span>
      )}
    </span>
  );
}
function Face({ job, art }) {
  const facts = [job.mode, job.type].filter(Boolean);
  return (
    <>
      <Artwork index={art} />
      <span class="card-copy">
        <span class="card-company">
          <strong>{job.company}</strong>
          <small>{job.example ? "Example role" : timeSince(job) || job.source}</small>
        </span>
        <span class={"role-name" + (job.title.length > 42 ? " long" : "")}>{job.title}</span>
        {job.location && (
          <span class="role-location">
            <MapPin />
            <span>{job.location}</span>
          </span>
        )}
        {!!facts.length && (
          <span class="role-facts">
            {facts.map((text) => (
              <span key={text}>{text}</span>
            ))}
          </span>
        )}
      </span>
      <span class="choice-label passing" aria-hidden="true">
        <ArrowLeft />
        Pass
      </span>
      <span class="choice-label applying" aria-hidden="true">
        Apply
        <ArrowRight />
      </span>
      <span class="choice-label keeping" aria-hidden="true">
        <Check />
        Saved
      </span>
    </>
  );
}

function DeskDetails({ job, loading, issue, open }) {
  const { data } = useApp();
  const { yes, check } = fit(job, data.profile, data.prefs);
  const match = [...yes.map((t) => [t, true]), ...check.map((t) => [t, false])].slice(0, 3);
  return (
    <aside class="panel desk-details" aria-label="Current job summary">
      <div class="section-title">
        <h2>About the role</h2>
        <button class="text-link" type="button" onClick={open}>
          Full details <ArrowUpRight />
        </button>
      </div>
      {issue ? (
        <p class="muted">{issue}</p>
      ) : loading && !job.description ? (
        <div class="excerpt-loading" role="status">
          <LoaderCircle class="spin" />
          Reading the listing…
        </div>
      ) : (
        <p class="role-excerpt">
          {job.description ||
            "The employer hasn’t provided a description here. Open the posting for more information."}
        </p>
      )}
      {job.salary && <p class="role-pay">{job.salary}</p>}
      {job.skills && <p class="hint">{job.skills}</p>}
      <div class="deck-match">
        <h3>How it fits</h3>
        {match.length ? (
          match.map(([line, ok]) => (
            <p class="match" key={line}>
              {ok ? <CircleCheck /> : <Info />}
              {line}
            </p>
          ))
        ) : (
          <p class="muted">Add skills or search preferences to compare this role with your profile.</p>
        )}
        <a href="#profile/preferences" class="text-link">
          Edit preferences <ArrowUpRight />
        </a>
      </div>
      <div class="split desk-source">
        <span class="hint">{job.example ? "Practice only. Nothing will be sent." : job.source}</span>
        {!job.example && webLink(job.url) && (
          <a class="text-link" href={job.url} target="_blank" rel="noopener noreferrer">
            Open posting <ArrowUpRight />
          </a>
        )}
      </div>
    </aside>
  );
}

function useDetails(job) {
  const [preview, show] = useState({});
  useEffect(() => {
    if (!job?.board || !job.listingId) return;
    const controller = new AbortController();
    const media = matchMedia("(min-width: 780px)");
    let timer;
    function load() {
      clearTimeout(timer);
      if (!media.matches) return;
      timer = setTimeout(async () => {
        try {
          const full = await api(
            "details",
            { board: job.board, id: job.listingId },
            { signal: controller.signal },
          );
          if (!controller.signal.aborted) show({ id: job.id, job: full });
        } catch (e) {
          if (!controller.signal.aborted)
            show({
              id: job.id,
              expired: e.status === 404,
              issue:
                e.status === 404
                  ? "This listing is no longer available. Pass to see the next role."
                  : "The company board didn’t respond. Check the original posting before applying.",
            });
        }
      }, 350);
    }
    load();
    media.addEventListener("change", load);
    return () => {
      clearTimeout(timer);
      controller.abort();
      media.removeEventListener("change", load);
    };
  }, [job?.id]);
  return preview.id === job?.id ? preview : { loading: !!job?.board };
}

export function Deck({ jobs, art, more, paging, loadMore, filters, examples, restart }) {
  const { openJob, save, saving, track, toast } = useApp();
  const [flight, hold] = useState(null);
  const busy = useRef(false),
    mounted = useRef(true);
  const visible = flight || jobs.slice(0, 3);
  const job = visible[0];
  const preview = useDetails(job);
  const full = preview.job || job;
  const details = () => openJob(full);
  const locked = !!flight || saving;
  const { stack, handlers, reset, drag } = useSwipe(job?.id, locked, choose, details);
  useEffect(() => {
    mounted.current = true;
    return () => (mounted.current = false);
  }, []);
  useLayoutEffect(() => {
    if (!flight) reset();
  }, [flight]);
  async function choose(choice) {
    if (!job || busy.current || saving) return;
    if (choice === "apply" && preview.expired) {
      reset();
      toast("This posting closed. Pass to see the next role.", true);
      return;
    }
    busy.current = true;
    const focused = stack.current.contains(document.activeElement);
    const animation = flyOut(stack.current, choice);
    hold(visible);
    const update =
      choice === "apply"
        ? save((d) => startApplication(d, full))
        : choice === "save"
          ? track(job)
          : save((d) => passJob(d, job));
    const [ok] = await Promise.all([update, animation?.finished.catch(() => {})]);
    if (!mounted.current) return;
    animation?.cancel();
    hold(null);
    busy.current = false;
    if (ok && choice === "apply") {
      openJob(full, true);
      return;
    }
    if (focused)
      requestAnimationFrame(() => stack.current?.querySelector("button")?.focus({ preventScroll: true }));
  }
  useLayoutEffect(() => {
    const key = (e) => {
      if (
        !job ||
        locked ||
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.defaultPrevented ||
        drag.current ||
        document.querySelector("dialog[open]") ||
        e.target.closest("input,textarea,select,[contenteditable=true],a") ||
        (e.target.closest("button") && !e.target.closest(".swipe-column,.undo-pass"))
      )
        return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      if (e.key === "ArrowUp") details();
      else choose(e.key === "ArrowLeft" ? "pass" : "apply");
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  if (!job)
    return more ? (
      <div class="loading" role="status">
        {paging ? (
          <>
            <LoaderCircle class="spin" />
            Looking for more openings…
          </>
        ) : (
          <Button onClick={loadMore}>Load more jobs</Button>
        )}
      </div>
    ) : (
      <Empty
        title="You’re caught up"
        icon={CheckCheck}
        action={
          <div class="actions">
            {restart && (
              <Button kind="outline" onClick={restart}>
                Show passed jobs
              </Button>
            )}
            <Button onClick={filters}>Change filters</Button>
            <Button kind="outline" href="#tracker">
              Open tracker
            </Button>
          </div>
        }
      >
        You’ve reviewed these {examples ? "examples" : "openings"}. Saved jobs and applications are in your
        tracker.
      </Empty>
    );
  return (
    <div class="deck-layout">
      <section class="swipe-column" aria-label="Browse job cards">
        <div class="deck-stack" ref={stack} data-count={visible.length} aria-busy={!!flight}>
          {visible.map((entry, depth) => (
            <button
              type="button"
              key={entry.id}
              data-depth={depth}
              class="swipe-card"
              {...(depth ? { inert: true, tabIndex: -1, "aria-hidden": "true" } : handlers)}
              aria-keyshortcuts={depth ? undefined : "ArrowUp"}
            >
              <Face job={entry} art={art.get(entry.id)} />
              <span class="only-reader">View details</span>
            </button>
          ))}
        </div>
        <div class="swipe-actions" aria-label="Job decisions">
          <Button
            className="pass-role"
            kind="outline"
            icon={ArrowLeft}
            disabled={locked}
            onClick={() => choose("pass")}
            aria-keyshortcuts="ArrowLeft"
          >
            Pass
          </Button>
          <IconButton
            icon={Bookmark}
            label={"Save " + job.title + " for later"}
            disabled={locked}
            onClick={() => choose("save")}
          />
          <Button
            className="apply-role"
            arrow
            disabled={locked || preview.expired}
            onClick={() => choose("apply")}
            aria-keyshortcuts="ArrowRight"
          >
            Apply
          </Button>
        </div>
        <p class="gesture-hint hint">
          <span class="for-touch">Swipe left to pass, right to draft. Tap for details.</span>
          <span class="for-desk">Apply opens a draft for review.</span>
        </p>
        <div class="only-reader" role="status">
          {job.title + " at " + job.company + ". " + (job.location || "")}
        </div>
      </section>
      <div class="deck-reading">
        <DeskDetails key={job.id} job={full} {...preview} open={details} />
        <div class="key-hints">
          <span>
            <kbd>
              <ArrowLeft />
            </kbd>
            Pass
          </span>
          <span>
            <kbd>
              <ArrowUp />
            </kbd>
            Details
          </span>
          <span>
            <kbd>
              <ArrowRight />
            </kbd>
            Apply
          </span>
        </div>
      </div>
    </div>
  );
}
