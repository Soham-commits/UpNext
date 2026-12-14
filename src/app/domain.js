// This module is shared by the browser and the scheduled search worker.
export const stages = [
  "Found",
  "Saved",
  "Preparing",
  "Applied",
  "Interviewing",
  "Offer",
  "Rejected",
  "Follow-up needed",
];
export const arrangements = ["Remote", "Hybrid", "On-site"];
export const jobTypes = ["Full-time", "Part-time", "Internship", "Contract", "Temporary", "Volunteer"];
export const boards = {
  groww: "Groww",
  edmentum: "Edmentum",
  stripe: "Stripe",
  missionhealthcare: "Mission Healthcare",
  wpp: "WPP",
  inmobi: "InMobi",
  airbnb: "Airbnb",
  cloudflare: "Cloudflare",
  canonical: "Canonical",
};
export const initialPrefs = {
  role: "",
  location: "",
  mode: "",
  type: "",
  company: "",
  terms: "",
  minPay: "",
  currency: "INR",
  sources: Object.keys(boards),
};
export const initialProfile = {
  name: "",
  email: "",
  phone: "",
  city: "",
  github: "",
  linkedin: "",
  website: "",
  summary: "",
  skills: "",
  experience: "",
  education: "",
  answers: [],
};
const examples = [
  [
    "Software Engineer",
    "Orbit Studio",
    "Remote",
    "Worldwide",
    "Full-time",
    "Build scheduling tools with React and SQL so teams can swap shifts without double bookings.",
    "React, SQL, Testing",
  ],
  [
    "Marketing Intern",
    "Fold Press",
    "Hybrid",
    "Mumbai, India",
    "Internship",
    "Help launch new books, write newsletters and measure which campaigns bring readers back.",
    "Copywriting, Social media, Analytics",
  ],
  [
    "Financial Analyst",
    "Common Forms",
    "Hybrid",
    "Pune, India",
    "Full-time",
    "Prepare monthly forecasts, reconcile expenses and explain changes in the budget to the operations team.",
    "Excel, Forecasting, Accounting",
  ],
  [
    "Staff Nurse",
    "Union",
    "On-site",
    "Chennai, India",
    "Full-time",
    "Coordinate patient care in a general ward, keep charts current and support families through discharge. Nursing registration is required.",
    "Patient care, Nursing, Communication",
  ],
  [
    "Sales Manager",
    "Signal",
    "Remote",
    "India",
    "Full-time",
    "Lead a regional account team, coach sales representatives and work with customers on renewals.",
    "Sales, CRM, Leadership",
  ],
  [
    "Civil Engineer",
    "Atelier",
    "On-site",
    "Bengaluru, India",
    "Contract",
    "Review construction drawings and work with site teams to deliver a public transit project.",
    "AutoCAD, Site supervision, Civil engineering",
  ],
  [
    "English Teacher",
    "Format",
    "On-site",
    "Delhi, India",
    "Part-time",
    "Plan reading groups and writing workshops for middle school students. A teaching qualification is required.",
    "Teaching, English, Lesson planning",
  ],
  [
    "HR Recruiter",
    "Object",
    "Hybrid",
    "Hyderabad, India",
    "Full-time",
    "Help hiring managers write job briefs, coordinate interviews and keep candidates informed.",
    "Recruitment, Interviewing, Scheduling",
  ],
  [
    "Design Intern",
    "North",
    "Remote",
    "Worldwide",
    "Internship",
    "Prototype a new mobile onboarding flow and help test it with first-time customers.",
    "Figma, Prototyping, Research",
  ],
];
export const samples = examples.map(([title, company, mode, location, type, description, skills], n) => ({
  id: `example-${n + 1}`,
  source: "Example",
  example: true,
  cover: n + 1,
  title,
  company,
  mode,
  location,
  type,
  description,
  skills,
}));
export const blank = (profile = {}, prefs = {}) => ({
  profile: { ...initialProfile, ...profile },
  prefs: { ...initialPrefs, ...prefs },
  tracks: [],
  passed: [],
  jobView: "cards",
  searches: [],
  routines: [],
  notices: [],
  letters: [],
  tourDismissed: false,
});
export const trim = (value) => String(value ?? "").trim();
export const parts = (value) =>
  trim(value)
    .split(/[,;\n]/)
    .map(trim)
    .filter(Boolean);
export const initials = (value) =>
  trim(value)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join("")
    .toUpperCase();
export const uid = () => crypto.randomUUID();
export function webLink(value) {
  try {
    const url = new URL(trim(value));
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}
export function canonical(value) {
  if (!webLink(value)) return "";
  const url = new URL(value);
  for (const key of [...url.searchParams.keys()])
    if (/^(?:utm_|ref$|tracking|gh_src|source$|trk$)/i.test(key)) url.searchParams.delete(key);
  url.hash = "";
  url.searchParams.sort();
  return url.href.replace(/\/$/, "");
}
export function sameJob(a, b) {
  return !!(
    (a.id && a.id === b.id) ||
    (a.url && b.url && canonical(a.url) && canonical(a.url) === canonical(b.url))
  );
}
export function uniqueJobs(items) {
  const ids = new Set(),
    urls = new Set();
  return items.filter((job) => {
    const url = canonical(job.url);
    if (ids.has(job.id) || (url && urls.has(url))) return false;
    ids.add(job.id);
    if (url) urls.add(url);
    return true;
  });
}
export const normalized = (s) =>
  trim(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim();
const contains = (text, word) => normalized(text).includes(normalized(word));
const hasWords = (text, query) =>
  normalized(query)
    .split(" ")
    .every((w) => contains(text, w));
export function matchingRole(job, role) {
  return (
    !trim(role) ||
    parts(role).some((option) =>
      hasWords([job.title, job.company, job.skills].filter(Boolean).join(" "), option),
    )
  );
}
export function filterJob(job, q) {
  if (!matchingRole(job, q.role)) return false;
  if (q.location && !parts(q.location).some((l) => contains(job.location, l))) return false;
  if (q.company && !parts(q.company).some((c) => contains(job.company, c))) return false;
  if (q.mode && q.mode !== job.mode) return false;
  if (q.type && q.type !== job.type) return false;
  if (q.minPay && !job.pay?.some((r) => r.annual && r.max >= Number(q.minPay) && r.currency === q.currency))
    return false;
  if (
    q.terms &&
    !parts(q.terms).every((t) => contains([job.title, job.description, job.skills].join(" "), t))
  )
    return false;
  return true;
}
export function fit(job, profile, q) {
  const yes = [],
    check = [];
  if (trim(q.role))
    (matchingRole(job, q.role) ? yes : check).push(
      matchingRole(job, q.role)
        ? "Matches a role or keyword in your search."
        : "This role is outside your usual search.",
    );
  if (q.location)
    (filterJob(job, { location: q.location }) ? yes : check).push(
      filterJob(job, { location: q.location })
        ? `Location matches ${job.location}.`
        : `Check whether ${job.location || "the job location"} works for you.`,
    );
  for (const [key, label] of [
    ["mode", "work arrangement"],
    ["type", "job type"],
  ])
    if (q[key]) {
      if (job[key] === q[key]) yes.push(`${q[key]} matches your preferred ${label}.`);
      else
        check.push(
          job[key]
            ? `Listed as ${job[key].toLowerCase()}. You chose ${q[key].toLowerCase()}.`
            : `Confirm the ${label} with the employer.`,
        );
    }
  const skills = parts(profile.skills).filter((s) =>
    (" " + normalized([job.skills, job.description, job.title].join(" ")) + " ").includes(
      " " + normalized(s) + " ",
    ),
  );
  if (skills.length) yes.push(`Listed skills you have added: ${skills.join(", ")}.`);
  const missing = parts(job.skills).filter(
    (s) => !parts(profile.skills).some((p) => normalized(p) === normalized(s)),
  );
  if (missing.length) check.push(`Not yet in your profile: ${missing.join(", ")}.`);
  if (q.minPay && !filterJob(job, { minPay: q.minPay, currency: q.currency }))
    check.push(`Verify your minimum of ${q.currency} ${q.minPay} a year.`);
  if (q.terms && !filterJob(job, { terms: q.terms }))
    check.push("Some of your required keywords are missing from the listing.");
  return { yes, check };
}
export function makeTrack(job, stage = "Saved", now = new Date().toISOString()) {
  return { job, stage, created: now, updated: now, notes: "", reminder: "", history: [{ stage, at: now }] };
}
export function moveTrack(track, stage, now = new Date().toISOString()) {
  if (!stages.includes(stage) || stage === track.stage) return track;
  return { ...track, stage, updated: now, history: [{ stage, at: now }, ...track.history] };
}
export const plural = (n, word, more = word + "s") => `${n} ${n === 1 ? word : more}`;
export function notice(title, body, to = "home", now = new Date().toISOString()) {
  return { id: uid(), title, body, to, at: now, read: false };
}
export function applyNotice(state, item) {
  return { ...state, notices: [item, ...state.notices].slice(0, 200) };
}
export function applicationText(job, profile, inquiry = false) {
  const name = profile.name || "",
    company = job.company || "",
    title = job.title || "";
  const who = company ? `${company} team` : "Hiring team";
  const subject = inquiry
    ? title
      ? `Opportunities in ${title}`
      : "Upcoming opportunities"
    : `Application for the ${title} role`;
  const intro = inquiry
    ? `I’m interested in ${title || "working with your team"}. Are you hiring for any related positions now or in the next few months?`
    : `I’d like to apply for the ${title} position${company ? " at " + company : ""}.`;
  const highlights = parts(profile.skills)
    .filter((s) => contains([job.skills, job.description, job.title].join(" "), s))
    .slice(0, 4);
  const skills = highlights.length ? `My experience includes ${highlights.join(", ")}.` : "";
  const end = inquiry
    ? "I’d appreciate any guidance on the best way to apply."
    : "I’d welcome the chance to discuss how I could contribute to the team.";
  return {
    subject,
    body: [
      `Hello ${who},`,
      intro,
      profile.summary || skills,
      end,
      `Thank you for your time,${name ? "\n" + name : ""}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}
export function dateKey(value = new Date()) {
  const d = new Date(value);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dateText(value, options = { month: "short", day: "numeric", year: "numeric" }) {
  if (!value) return "";
  const d = new Date(value.length === 10 ? value + "T12:00:00" : value);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString("en-GB", options) : "";
}
export function reminders(tracks) {
  return tracks.filter((t) => t.reminder).sort((a, b) => a.reminder.localeCompare(b.reminder));
}
export function inbox(data) {
  const due = reminders(data.tracks)
    .filter((t) => t.reminder <= dateKey())
    .map((t) => ({
      id: "reminder-" + t.job.id + "-" + t.reminder,
      title: `Follow up with ${t.job.company}`,
      body: t.job.title,
      to: "job/" + t.job.id,
      read: t.seenReminder === t.reminder,
      at: t.reminder,
    }));
  return [...due, ...data.notices];
}
export const searchLabel = (q) =>
  [q.role || "All roles", q.location, q.mode, q.type].filter(Boolean).join(" · ");
export function portals(q) {
  const role = encodeURIComponent(trim(q.role)),
    location = encodeURIComponent(trim(q.location));
  const slug = (v) => encodeURIComponent(trim(v).toLowerCase().replace(/\s+/g, "-"));
  const mode = { Remote: "2", Hybrid: "3", "On-site": "1" }[q.mode];
  return [
    [
      "LinkedIn",
      `https://www.linkedin.com/jobs/search/?keywords=${role}&location=${location}${mode ? "&f_WT=" + mode : ""}`,
    ],
    [
      "Naukri",
      `https://www.naukri.com/${q.role ? slug(q.role) + "-" : ""}jobs${q.location ? "-in-" + slug(q.location) : ""}`,
    ],
    ["Wellfound", `https://wellfound.com/jobs?query=${role}`],
  ];
}
