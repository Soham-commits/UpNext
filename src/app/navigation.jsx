import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import {
  House,
  LogOut,
  BriefcaseBusiness,
  Columns3,
  Bell,
  UserRound,
  CalendarClock,
  Mail,
  Search,
  Plus,
  ArrowLeft,
  ArrowUpRight,
  Menu,
  Compass,
  SlidersHorizontal,
  FileText,
  Settings2,
  X,
  Link2,
} from "lucide-preact";
import { Logo, IconButton, Button, Modal, useApp, OptionRow } from "./parts.jsx";
import { inbox, initials, matchingRole, normalized, webLink, uniqueJobs } from "./domain.js";
const mainItems = [
  ["home", "Home", House],
  ["jobs", "All jobs", BriefcaseBusiness],
  ["tracker", "Application tracker", Columns3, "Tracker"],
  ["notifications", "Notifications", Bell, "Alerts"],
  ["profile", "Profile", UserRound],
];
const tools = [
  ["routines", "Routines", CalendarClock],
  ["outreach", "Outreach", Mail],
];
const actions = [
  ...mainItems,
  ...tools,
  ["profile/preferences", "Job preferences", SlidersHorizontal],
  ["profile/documents", "Résumés & files", FileText],
  ["profile/settings", "Connections & AI", Settings2],
  ["profile/access", "Access & data", UserRound],
];
function Links({ items, mobile = false, done }) {
  const { page, data, user } = useApp();
  const unread = inbox(data, user.tasks).filter((n) => !n.read).length;
  return items.map(([key, title, Icon, short]) => (
    <a
      href={"#" + key}
      class="nav-item"
      aria-current={
        page === key || (["job", "apply"].includes(page) && key === "jobs") ? "page" : undefined
      }
      onClick={done}
      data-running={key === "notifications" && !!user.tasks?.some((t) => t.status === "running")}
      data-tip={key}
      key={key}
    >
      <Icon />
      <span>{(mobile && short) || title}</span>
      {key === "notifications" && !!unread && <span class="count">{unread}</span>}
    </a>
  ));
}
function Side({ done }) {
  const { data, user, startTour, startSearch, open, saving } = useApp();
  const list = [
    ...data.searches.slice(0, 4),
    (!data.prefs.type || data.prefs.type === "Internship") && {
      name: "Internships",
      query: { ...data.prefs, type: "Internship" },
    },
    (!data.prefs.mode || data.prefs.mode === "Remote") && {
      name: "Remote roles",
      query: { ...data.prefs, mode: "Remote" },
    },
  ].filter(Boolean);
  return (
    <>
      <div class="nav-group">
        <h3>Workspace</h3>
        <Links items={mainItems} done={done} />
      </div>
      <div class="nav-group">
        <h3>Tools</h3>
        <Links items={tools} done={done} />
      </div>
      {list.length > 0 && (
        <div class="nav-group">
          <h3>Searches</h3>
          {list.map((s) => (
            <button
              key={s.id || s.name}
              class="nav-item"
              onClick={() => {
                done?.();
                startSearch(s.query);
              }}
            >
              <Search />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
      )}
      <div class="nav-group utility">
        <button
          class="nav-item"
          onClick={() => {
            done?.();
            startTour();
          }}
        >
          <Compass />
          Take a tour
        </button>
        <a class="nav-item" onClick={done} href="#profile/settings">
          <Settings2 />
          Connections & AI
        </a>
        <button
          class="nav-item"
          disabled={saving}
          onClick={() => {
            done?.();
            open({ kind: "signout" });
          }}
        >
          <LogOut />
          <span>Sign out{user.username ? " · " + user.username : ""}</span>
        </button>
        <a class="nav-item" href="/#home">
          <ArrowUpRight />
          UpNext website
        </a>
      </div>
    </>
  );
}
export function Navigation() {
  const { open, page, data, user } = useApp();
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const [menu, show] = useState(false);
  useEffect(() => show(false), [page]);
  const unread = inbox(data, user.tasks).filter((n) => !n.read).length;
  return (
    <>
      <a
        class="skip-main"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content").focus();
        }}
      >
        Skip to content
      </a>
      <header class="top-bar">
        <div class="nav-brand">
          <Logo home />
        </div>
        <button
          type="button"
          class="command-key"
          aria-keyshortcuts="Meta+k Control+k"
          onClick={() => open({ kind: "command" })}
          data-tip="command"
        >
          <Search />
          <span>Search jobs and pages</span>
          <kbd>{mac ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <div class="top-actions">
          <IconButton
            icon={Bell}
            className="bell"
            label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            href="#notifications"
            data-unread={!!unread}
            data-running={!!user.tasks?.some((t) => t.status === "running")}
          />
          <Button
            icon={Plus}
            className="quick-add"
            aria-label="Add job"
            data-tip="add"
            onClick={() => open({ kind: "add" })}
          >
            <span>Add job</span>
          </Button>
          <button class="more" aria-label="Menu" aria-expanded={menu} onClick={() => show(true)}>
            <Menu />
          </button>
          <a class="avatar" href="#profile" aria-label="Open profile">
            {initials(data.profile.name) || <UserRound />}
          </a>
        </div>
      </header>
      <nav aria-label="Workspace" class="side-bar">
        <Side />
      </nav>
      <nav aria-label="Primary" class="bottom-bar">
        <Links items={mainItems} mobile />
      </nav>
      {menu && (
        <Modal title="Menu" className="menu-modal" close={() => show(false)}>
          <nav class="menu-content">
            <Side done={() => show(false)} />
          </nav>
        </Modal>
      )}
    </>
  );
}
export function Command() {
  const { go, open, close, data, feed, startSearch, openJob, startTour } = useApp();
  const [value, type] = useState("");
  const term = normalized(value);
  const matches = (title) => !term || normalized(title).includes(term);
  const jobs = uniqueJobs([...data.tracks.map((t) => t.job), ...(feed?.jobs || [])])
    .filter((j) => term && (matchingRole(j, value) || matches(j.company)))
    .slice(0, 4);
  const choices = [
    ...(term && webLink(value)
      ? [[Link2, "Add this job link", () => open({ kind: "add", url: value })]]
      : []),
    ...(term && !["apply", "find jobs", "search jobs"].includes(term) && !webLink(value)
      ? [[Search, `Search live jobs for “${value}”`, () => startSearch({ ...data.prefs, role: value })]]
      : []),
    ...(term === "apply" ? [[FileText, "Prepare a saved application", () => go("tracker")]] : []),
    ...jobs.map((j) => [BriefcaseBusiness, j.title + " · " + j.company, () => openJob(j)]),
    [Search, term === "search jobs" ? "Search jobs" : "Find jobs", () => startSearch()],
    [Plus, "Add job by link", () => open({ kind: "add" })],
    [Compass, "Take a tour", startTour],
    ...actions.map(([href, label, icon]) => [icon, label, () => go(href)]),
  ].filter(
    ([, title]) =>
      matches(title) ||
      (term === "apply" && title.startsWith("Prepare")) ||
      jobs.some((j) => title.startsWith(j.title + " · ")) ||
      title === "Add this job link",
  );
  return (
    <Modal title="Search UpNext" close={close} className="command-modal">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          choices[0]?.[2]();
        }}
      >
        <label class="control has-symbol">
          <Search class="lead" />
          <input
            data-focus
            value={value}
            onInput={(e) => type(e.currentTarget.value)}
            maxLength={300}
            aria-label="Search UpNext"
            placeholder="Job, company, action or page"
          />
        </label>
        <div class="commands">
          {choices.map(([Icon, title, click], i) => (
            <OptionRow key={i} title={title} icon={Icon} onClick={click} />
          ))}
        </div>
      </form>
    </Modal>
  );
}

const guide = [
  [
    "home",
    "pipeline",
    "Your search at a glance",
    "These counts come from your tracker. Select any stage to see the roles that need attention.",
  ],
  [
    "jobs",
    "job-search",
    "Find your next role",
    "Tap a card for details. Swipe left to pass or right to prepare. Review answers in the live form and take control when you’re ready.",
  ],
  [
    "jobs",
    "add",
    "Bring a job with you",
    "Paste a supported job link. UpNext checks the employer’s board before you can save the role.",
  ],
  [
    "tracker",
    "tracker-heading",
    "Know where you stand",
    "Keep notes, reminders and drafts with each job. Confirm a submission yourself before marking it Applied.",
  ],
  [
    "profile",
    "profile-summary",
    "Make it yours",
    "Update your search, add résumés and keep answers you can reuse. You choose which details to share.",
  ],
  [
    "routines",
    "new-routine",
    "Let a search repeat",
    "Choose when to run and whether to save matches or prepare drafts. See results in Notifications. Nothing is sent automatically.",
  ],
];
export function Tour({ tour, move, finish }) {
  const { page, go } = useApp();
  const [destination, tip, title, body] = guide[tour.index];
  const dialog = useRef(null),
    [spot, locate] = useState(null);
  const last = tour.index === guide.length - 1;
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    if (page !== destination) {
      go(destination, true);
      return;
    }
    const node = [...document.querySelectorAll(`[data-tip="${tip}"]`)].find(
      (el) => el.getBoundingClientRect().width,
    );
    const place = () => {
      const card = dialog.current.getBoundingClientRect(),
        pad = 8;
      const box = node?.getBoundingClientRect();
      if (!box) return;
      const above = box.top - card.height - 25;
      const top =
        box.bottom + card.height + 32 < innerHeight
          ? box.bottom + 24
          : above >= 10
            ? above
            : innerHeight - card.height - 16;
      locate({
        top: Math.max(12, top) + "px",
        left: Math.max(12, Math.min(innerWidth - card.width - 12, box.left)) + "px",
        x: box.left - pad + "px",
        y: box.top - pad + "px",
        width: box.width + pad * 2 + "px",
        height: box.height + pad * 2 + "px",
      });
    };
    window.scrollTo(0, 0);
    if (node?.getBoundingClientRect().bottom > innerHeight - 70) node.scrollIntoView({ block: "center" });
    place();
    const frame = requestAnimationFrame(place);
    const resize = new ResizeObserver(place);
    if (node) resize.observe(node);
    resize.observe(dialog.current);
    addEventListener("resize", place);
    addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      removeEventListener("resize", place);
      removeEventListener("scroll", place, true);
    };
  }, [page, tour.index]);
  const next = () => (last ? finish() : move(tour.index + 1));
  return (
    <>
      {spot && (
        <div class="spot" style={{ left: spot.x, top: spot.y, width: spot.width, height: spot.height }} />
      )}
      <dialog
        class="guide"
        ref={dialog}
        aria-labelledby="guide-title"
        style={spot ? { top: spot.top, left: spot.left } : { visibility: "hidden" }}
        onCancel={(e) => {
          e.preventDefault();
          finish();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") next();
          else if (e.key === "ArrowLeft" && tour.index) move(tour.index - 1);
        }}
      >
        <div class="split">
          <span>
            Step {tour.index + 1} of {guide.length}
          </span>
          <button type="button" class="text-link" onClick={finish}>
            Skip tour <X />
          </button>
        </div>
        <div aria-live="polite">
          <h2 id="guide-title">{title}</h2>
          <p>{body}</p>
        </div>
        <div class="split">
          {tour.index ? (
            <Button icon={ArrowLeft} kind="outline" onClick={() => move(tour.index - 1)}>
              Back
            </Button>
          ) : (
            <span />
          )}
          <Button arrow={!last} onClick={next}>
            {last ? "Finish tour" : "Next"}
          </Button>
        </div>
      </dialog>
    </>
  );
}
