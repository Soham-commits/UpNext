import { canonical, openingKey, makeTrack, sameJob, moveTrack, notice, applyNotice } from "./domain.js";

// Exact matches come first, followed by labelled close matches. The server
// only sends close matches when every exact result fits on the first page.
// With automatic applying on, a swipe should end in an application. Search only
// forms UpNext can send unless the person asks for the other sites as well.
export const appliesItself = (data) => ["fill", "submit"].includes(data.automation?.mode);
export function asFeed(result, query, inApp = query.inApp === true, step = 0) {
  const nearby = result.nearby || [];
  const jobs = [...result.jobs, ...nearby.map((n) => n.job)];
  return {
    ...result,
    nearby: undefined,
    jobs,
    near: Object.fromEntries(nearby.map((n) => [n.job.id, n.why])),
    total: result.total + nearby.length,
    query,
    inApp,
    step,
    offset: jobs.length,
  };
}
// Keep only board identifiers for passes. No duplicate copies of descriptions
// or private tracking notes are needed to undo a decision.
export function passJob(state, job) {
  if (state.passed?.includes(job.id)) return state;
  return { ...state, passed: [job.id, ...(state.passed || [])].slice(0, 5000) };
}
export function restoreJob(state, id) {
  return { ...state, passed: (state.passed || []).filter((value) => value !== id) };
}
export function browseJobs(jobs, state) {
  const passed = new Set(state.passed);
  const saved = new Set(),
    keys = new Set(),
    links = new Set();
  for (const { job, stage } of state.tracks) {
    if (stage === "Found") continue;
    saved.add(job.id);
    if (openingKey(job)) keys.add(openingKey(job));
    if (job.url) links.add(canonical(job.url));
  }
  const available = jobs.filter((job) => !passed.has(job.id));
  const cards = available.filter(
    (job) =>
      !saved.has(job.id) && !keys.has(openingKey(job)) && !(job.url && links.has(canonical(job.url))),
  );
  const matchingPasses = new Set(jobs.filter((job) => passed.has(job.id)).map((job) => job.id));
  const lastPass = state.passed?.find((id) => matchingPasses.has(id));
  return { available, cards, lastPass };
}
export function startApplication(state, job) {
  const old = state.tracks.find((t) => sameJob(t.job, job));
  if (old && !["Saved", "Found"].includes(old.stage)) return state;
  const next = old ? moveTrack(old, "Preparing") : makeTrack(job, "Preparing");
  const tracks = old ? state.tracks.map((t) => (t === old ? next : t)) : [next, ...state.tracks];
  return applyNotice(
    { ...restoreJob(state, job.id), tracks },
    notice("Preparing application", job.title + " · " + job.company, "apply/" + next.job.id),
  );
}

// Don't let vertical scrolling, a tap, or a small hand tremor make a decision.
export function gestureIntent({ dx, dy, width, velocity }) {
  const distance = Math.abs(dx);
  const fling = distance >= 36 && Math.abs(velocity) >= 0.68 && dx * velocity > 0;
  if (Math.abs(dy) > distance || (!fling && distance < Math.min(134, Math.max(68, width * 0.28))))
    return null;
  return dx > 0 ? "apply" : "pass";
}
// An evergreen posting can remain open for months. Flag its age without
// calling it closed or treating a recent edit as a new publication.
export function postingAgeNote(job, now = Date.now()) {
  return job.posted && now - new Date(job.posted).getTime() > 90 * 86400000
    ? "Posted over 90 days ago. Check that applications are still open."
    : "";
}
export function timeSince(job, now = Date.now()) {
  const value = job.posted || job.updated;
  if (!value) return "";
  const ms = now - new Date(value).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const min = Math.floor(ms / 60000),
    h = Math.floor(min / 60),
    day = Math.floor(h / 24);
  if (day >= 90)
    return (
      (job.posted ? "Posted " : "Updated ") +
      new Date(value).toLocaleDateString("en", { month: "short", year: "numeric" })
    );
  const ago = min < 1 ? "just now" : !h ? min + "m ago" : !day ? h + "h ago" : day + "d ago";
  return (job.posted ? "Posted " : "Updated ") + ago;
}
// Start the card preview at the employer's description of the work when
// there is a recognizable heading. The full posting stays intact in details.
export function roleExcerpt(description = "") {
  const lines = (description || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const section = lines.findIndex((line) =>
    /^(?:about (?:this|the|your) (?:job|position|role|opportunity)|(?:the |your )?role(?: overview| summary| description)?|job (?:description|overview|summary)|(?:key |your |core )?responsibilities|what (?:you['’]ll|you will|will you) (?:be doing|do|work on|build))\s*[:?–-]?$/i.test(
      line,
    ),
  );
  const label = lines.findIndex((line) => /^role\s*:\s*\S/i.test(line));
  const start = section >= 0 && section + 1 < lines.length ? section + 1 : Math.max(0, label);
  return lines.slice(start, start + 8).join(" ");
}
// Public job links must survive opening a detail page in a new tab. Only
// reconstruct board references that the supported source adapters issue.
export function listingReference(id) {
  const hub = /^(unstop-(?:internships|jobs)|amazon-india|himalayas-india)-([0-9a-f]{2,32})$/.exec(id);
  if (hub) return { board: hub[1].replace("-", ":"), id: hub[2] };
  const match = /^greenhouse-([a-z0-9_-]{1,47})-(\d+)$/.exec(id);
  if (match) return { board: "greenhouse:" + match[1], id: match[2] };
  const listing = /^(workable|smartrecruiters|recruitee)-([a-z0-9_-]{1,47})-([a-z0-9]{1,40})$/i.exec(id);
  if (listing) return { board: listing[1] + ":" + listing[2], id: listing[3] };
  const external =
    /^(lever|ashby)-([a-z0-9_-]{1,47})-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(
      id,
    );
  return external ? { board: external[1] + ":" + external[2], id: external[3] } : null;
}

// These images are editorial illustrations, independent of the employer.
// 1–9 are the original poster photos and 10–18 are text-free photographs
// in the three-by-three work.webp sheet. Never show example employers on live jobs.
export function artwork(job, last) {
  if (job.cover) return job.cover;
  const title = job.title.toLowerCase();
  const seed = Array.from(job.id).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
  for (const [art, pattern] of [
    [[4, 17], /health|nurs|clinical|therap|medical|doctor|pharma|patient|physician|caregiver/],
    [[15, 6], /warehouse|logistics|shipping|packag|supply chain|driver|fulfill/],
    [
      [6, 16],
      /civil|field (engineer|technician)|mechanic|construction|industrial|safety|facilities|electri|manufactur|maintenance/,
    ],
    [[7, 16], /school|teach|tutor|instructor|professor|education|curriculum|learning|faculty/],
    [
      [3, 12, 18],
      /financ|analyst|accountant|accounting|econom|invest|treasur|audit|credit|billing|banking|payroll|revenue|tax /,
    ],
    [[8, 16, 13], /recruit|talent|human resource|\bhr\b|people |partnership|legal|counsel/],
    [
      [5, 8, 18],
      /sales|support|service|customer|account (manager|executive)|success|representative|help desk/,
    ],
    [
      [9, 11, 16],
      /brand|design|creative|marketing|art |communication|media|copy|writer|advertis|campaign|content/,
    ],
    [[14, 10, 1, 13], /infrastructure|cloud|network|systems|security|server|platform/],
    [[1, 10, 13, 18], /engineer|developer|software|data|technical|architect|product|comput|research/],
    [[1, 8, 13, 16, 18, 5, 3], /.*/],
  ])
    if (pattern.test(title)) {
      let index = seed % art.length;
      if (art[index] === last) index = (index + 1) % art.length;
      return art[index];
    }
}
export function assignArt(jobs) {
  let prior;
  return new Map(
    jobs.map((job) => {
      prior = artwork(job, prior);
      return [job.id, prior];
    }),
  );
}
