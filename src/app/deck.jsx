import { handsFree, portalTarget } from "./portal.js";
import { SwipeMode } from "./swipe-mode.jsx";
import { ApplyingStatus } from "./takeover.jsx";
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
import { Artwork } from "./artwork.jsx";
import { fit, monthName, searchLabel, plural, webLink } from "./domain.js";
import {
  appliesItself,
  passJob,
  restoreJob,
  startApplication,
  timeSince,
  roleExcerpt,
  postingAgeNote,
} from "./browse.js";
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
  criteria,
  count,
  close = 0,
  loading,
  refresh,
  filters,
  saveSearch,
  lastPass,
  checkedAt,
  matchingStarts,
}) {
  const active =
    criteria.role ||
    criteria.location ||
    criteria.mode ||
    criteria.type ||
    criteria.start ||
    criteria.graduation ||
    criteria.postedWithin ||
    criteria.company ||
    criteria.terms ||
    criteria.minPay ||
    criteria.inApp;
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
        <span class="deck-count hint" role="status">
          {loading ? (
            "Checking openings…"
          ) : (
            <>
              {count || !close ? plural(count, "opening") : "No exact matches"}
              <ApplyingStatus />
              {close > 0 && <span>{plural(close, "close match", "close matches")}</span>}
              {criteria.start && matchingStarts != null ? (
                <span>
                  {matchingStarts
                    ? matchingStarts + " starting " + monthName(criteria.start)
                    : monthName(criteria.start) + " start unconfirmed"}
                </span>
              ) : time ? (
                <span>Checked {time}</span>
              ) : null}
            </>
          )}
        </span>
        <SwipeMode />
        <UndoPass id={lastPass} />
        <IconButton
          icon={RefreshCw}
          label="Refresh openings"
          className={"reload-jobs" + (loading ? " rotating" : "")}
          disabled={loading}
          onClick={refresh}
        />
      </div>
    </>
  );
}

function Face({ job, art }) {
  const { feed } = useApp();
  const facts = [
    feed?.near?.[job.id]?.[0],
    job.mode,
    job.type,
    job.immediate ? "Immediate start" : monthName(job.startMonth),
    job.requiredYear && job.requiredYear + " grads only",
  ].filter(Boolean);
  return (
    <>
      <Artwork index={art} />
      <span class="card-copy">
        <span class="card-company">
          <strong>{job.company}</strong>
          <small>{timeSince(job) || job.source}</small>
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

function DeskDetails({ job, loading, issue, expired, open }) {
  const { data, q, guest } = useApp();
  const { yes, check } = fit(job, data.profile, q);
  const ageNote = postingAgeNote(job);
  if (ageNote && !issue) check.unshift(ageNote);
  const match = [...check.map((t) => [t, false]), ...yes.map((t) => [t, true])].slice(0, 3);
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
      ) : loading ? (
        <div class="excerpt-loading" role="status">
          <LoaderCircle class="spin" />
          Reading the listing…
        </div>
      ) : (
        <p class="role-excerpt">
          {roleExcerpt(job.description) ||
            "The employer hasn’t provided a description here. Open the posting for more information."}
        </p>
      )}
      {(job.salary || job.stipendText) && <p class="role-pay">{job.salary || job.stipendText}</p>}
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
        {!guest && (
          <a href="#profile/preferences" class="text-link">
            Edit preferences <ArrowUpRight />
          </a>
        )}
      </div>
      <div class="split desk-source">
        <span class="hint">
          {job.publishedBy ? "Via " + job.publishedBy + " · " : ""}
          {job.source}
        </span>
        {!expired && webLink(job.url) && (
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
            { board: job.board, id: job.listingId, hint: job.url },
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

export function Deck({ jobs, art, more, paging, loadMore, filters, restart, bulk }) {
  const { openJob, save, track, toast, guest, data, q, mutate } = useApp();
  const [flight, hold] = useState(null);
  // A decided card leaves at once. It returns only if the save didn't stick.
  const [decided, decide] = useState([]);
  const busy = useRef(false),
    mounted = useRef(true);
  const visible = flight || jobs.filter((j) => !decided.includes(j.id)).slice(0, 3);
  const job = visible[0];
  const background = !guest && appliesItself(data);
  const preview = useDetails(job);
  const full = preview.job || job;
  const needsPortal = background && !portalTarget(full);
  const details = () => openJob(full);
  const locked = !!flight;
  const { stack, handlers, reset, drag } = useSwipe(job?.id, locked, choose, details);
  useEffect(() => {
    mounted.current = true;
    return () => (mounted.current = false);
  }, []);
  useLayoutEffect(() => {
    if (!flight) reset();
  }, [flight]);
  async function choose(choice) {
    if (!job || busy.current) return;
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
        ? background
          ? mutate((user) =>
              api("applications", {
                query: q,
                job: full,
                version: user.version,
                compact: innerWidth < 780,
                mode: data.automation.mode,
                document: data.automation.document,
                confirm: true,
              }),
            )
          : save((d) => startApplication(d, full))
        : choice === "save"
          ? track(job)
          : save((d) => passJob(d, job));
    // Opening a draft needs the saved copy. Everything else saves behind the
    // next card, in order, so swiping never waits for the network.
    const opening = choice === "apply" && !background;
    let saved;
    const settled = update.then((ok) => {
      saved = true;
      if (mounted.current) decide((ids) => ids.filter((id) => id !== job.id));
      return ok;
    });
    await animation?.finished.catch(() => {});
    const ok = opening || guest ? await settled : true;
    if (!mounted.current) return;
    if (!saved) decide((ids) => [...ids, job.id]);
    animation?.cancel();
    hold(null);
    busy.current = false;
    if (ok && opening) {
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
    return (
      <>
        {more ? (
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
                {!guest && (
                  <Button kind="outline" href="#tracker">
                    Open tracker
                  </Button>
                )}
              </div>
            }
          >
            You’ve reviewed these openings. Saved jobs and applications are in your tracker.
          </Empty>
        )}
        {bulk}
      </>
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
              <Face job={!depth && full ? full : entry} art={art.get(entry.id)} />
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
            {needsPortal ? "Apply myself" : "Apply"}
          </Button>
        </div>
        <p class="gesture-hint hint">
          <span class="for-touch">
            {needsPortal
              ? "UpNext can’t apply here. Swipe right to be reminded."
              : background
                ? data.automation.mode === "fill"
                  ? "Swipe right to fill. Review from the bell."
                  : handsFree(full)
                    ? "Swipe right to auto apply. Tap for details."
                    : "Swipe right to auto apply. You may get a human check."
                : "Swipe left to pass, right to draft. Tap for details."}
          </span>
          <span class="for-desk">
            {guest
              ? "Sign in to prepare a draft, or open a card to apply directly."
              : needsPortal
                ? "UpNext can’t apply on this site. This adds a reminder to do it yourself."
                : background
                  ? data.automation.mode === "fill"
                    ? "Apply fills the form for review."
                    : handsFree(full)
                      ? "Apply can submit this form automatically."
                      : "Apply fills and sends this form. The employer may ask you for a human check."
                  : "Apply opens a draft for review."}
          </span>
        </p>
        {job.source === "Himalayas" && (
          <a class="source-byline" target="_blank" rel="noopener noreferrer" href={job.url}>
            Remote job via Himalayas <ArrowUpRight />
          </a>
        )}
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
      {bulk}
    </div>
  );
}
