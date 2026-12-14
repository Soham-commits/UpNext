import { decode } from "he";
import { boards, filterJob, uniqueJobs, webLink, trim } from "../src/app/domain.js";

export class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const cache = new Map();
const strings = (s, len = 240) => trim(s).slice(0, len);
export function textOnly(html) {
  return decode(
    decode(String(html || ""))
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<(br|\/p|\/li|\/h\d|\/div|\/ul)\b[^>]*>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 22000);
}
export async function jsonAt(url, options = {}, max = 10_000_000) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    ...options,
    headers: { accept: "application/json", "user-agent": "UpNext job search", ...options.headers },
  });
  if (!response.ok)
    throw new Problem(
      response.status === 404
        ? "This listing or profile is no longer public."
        : "The provider couldn’t complete this request. Try again later.",
      response.status === 404 ? 404 : 502,
    );
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > max) throw new Problem("The provider returned too much data.", 502);
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
export function boardId(value) {
  const raw = trim(value).toLowerCase();
  const short = raw.replace(/^greenhouse:/, "");
  const key = Object.hasOwn(boards, short) ? short : raw;
  if (!Object.hasOwn(boards, key) && !/^(greenhouse|lever):[a-z0-9][a-z0-9_-]{0,46}$/.test(key))
    throw new Problem("Enter a board like greenhouse:stripe or lever:company.");
  return key;
}
export function queryOf(value = {}) {
  const { sources = Object.keys(boards) } = value;
  if (!Array.isArray(sources) || !sources.length || sources.length > 12)
    throw new Problem("Select between one and twelve job boards.");
  const q = { sources: [...new Set(sources.map(boardId))] };
  for (const key of ["role", "location", "mode", "type", "company", "terms", "minPay", "currency"])
    q[key] = strings(value[key]);
  return q;
}
function config(key) {
  const [vendor, slug] = key.includes(":") ? key.split(":") : ["greenhouse", key];
  const base =
    vendor === "lever"
      ? `https://api.lever.co/v0/postings/${slug}`
      : `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`;
  return {
    vendor,
    slug,
    base,
    company: boards[slug] || slug.replace(/(^|[-_])\w/g, (s) => s.toUpperCase()).replace(/[-_]/g, " "),
  };
}
export function parseListing(value) {
  if (!webLink(value)) return null;
  const url = new URL(value),
    path = url.pathname.split("/").filter(Boolean);
  let board, id;
  if (["job-boards.greenhouse.io", "boards.greenhouse.io"].includes(url.hostname)) {
    board = "greenhouse:" + path[0];
    id = path[1] === "jobs" ? path[2] : null;
  } else if (url.hostname === "jobs.lever.co") {
    board = "lever:" + path[0];
    id = path[1];
  } else {
    const host = url.hostname.replace(/^(www|careers)\./, "");
    const slug = Object.keys(boards).find((b) => host === b + ".com");
    if (slug) {
      board = slug;
      id = url.searchParams.get("gh_jid");
    }
  }
  if (!board || !id || !/^[\w-]{1,72}$/.test(id)) return null;
  return { board: boardId(board), id };
}
const validId = (value) => /^[a-z0-9_-]{1,72}$/i.test(String(value));
// A range in a job description could be hourly, monthly or annual.
// Only compare explicit yearly pay, and keep the employer's currency.
function payInformation(entry) {
  const ranges = (entry.pay_input_ranges || []).map((r) => ({
    min: r.min_cents / 100,
    max: r.max_cents / 100,
    currency: r.currency_type,
    annual: /\b(annual(?:ly)?|year(?:ly)?|annum)\b/i.test(r.title),
  }));
  const lever = entry.salaryRange;
  if (lever) ranges.push({ ...lever, annual: ["per-year", "year", "yearly"].includes(lever.interval) });
  const valid = ranges.filter(
    (r) =>
      Number.isFinite(r.min) && Number.isFinite(r.max) && r.max >= r.min && /^[A-Z]{3}$/.test(r.currency),
  );
  if (!valid.length) return {};
  const pay = valid.map((r) => ({ currency: r.currency, min: r.min, max: r.max, annual: r.annual }));
  const salary = pay
    .map(
      (r) =>
        r.currency +
        " " +
        r.min.toLocaleString("en-US") +
        " – " +
        r.max.toLocaleString("en-US") +
        (r.annual ? " / year" : ""),
    )
    .join(" · ");
  return { salary, pay };
}
export function asJob(entry, key) {
  const { vendor, slug, company } = config(key);
  const lever = vendor === "lever";
  const place = strings(lever ? entry.categories?.location : entry.location?.name);
  const location = /^(n\/?a|null|undefined|-+|hybrid|remote|on[- ]?site)$/i.test(place) ? "" : place;
  const url = webLink(lever ? entry.hostedUrl : entry.absolute_url);
  const title = strings(lever ? entry.text : entry.title);
  if (
    entry.id == null ||
    !validId(entry.id) ||
    !title ||
    !url ||
    Date.parse(entry.application_deadline) <= Date.now()
  )
    return null;
  const metadata = (pattern) =>
    (entry.metadata || [])
      .filter((field) => pattern.test(field.name))
      .map((field) => field.value)
      .join(" ");
  const work = [
      entry.workplaceType,
      title,
      place,
      metadata(/workplace|work (mode|arrangement)|remote/i),
    ].join(" "),
    type = [title, entry.categories?.commitment, metadata(/employment type|job type|commitment/i)].join(
      " ",
    );
  const mode = /\bhybrid\b/i.test(work)
    ? "Hybrid"
    : /\b(on-?site|in.office)\b/i.test(work)
      ? "On-site"
      : /\b(remote|home.based|work from home)\b/i.test(work)
        ? "Remote"
        : "";
  const jobType = /\bintern(ship)?\b/i.test(type)
    ? "Internship"
    : /\bcontract(or)?\b/i.test(type)
      ? "Contract"
      : /\bpart.time\b/i.test(type)
        ? "Part-time"
        : /\bfull.time\b/i.test(type)
          ? "Full-time"
          : /\btemporary\b/i.test(type)
            ? "Temporary"
            : /\bvolunteer\b/i.test(type)
              ? "Volunteer"
              : "";
  const desc = lever
    ? [
        entry.descriptionPlain,
        ...(entry.lists || []).map((l) => [l.text, textOnly(l.content)].join("\n")),
        entry.additionalPlain,
      ]
        .filter(Boolean)
        .join("\n\n")
        .slice(0, 22000)
    : textOnly(entry.content);
  const salary = payInformation(entry);
  return {
    id: `${vendor}-${slug}-${entry.id}`,
    source: lever ? "Lever" : "Greenhouse",
    board: key,
    listingId: String(entry.id),
    title,
    company: strings(entry.company_name) || company,
    url,
    location,
    mode,
    type: jobType,
    posted: entry.first_published || entry.createdAt || null,
    expires: entry.application_deadline || null,
    updated: entry.updated_at || entry.createdAt || null,
    ...salary,
    ...(desc ? { description: desc } : {}),
  };
}
async function boardJobs(key, read, content) {
  const { vendor, base } = config(key);
  const params =
    vendor === "lever" ? "?mode=json" : "?pay_transparency=true" + (content ? "&content=true" : "");
  const feed = await read(base + params, {}, content ? 24_000_000 : 10_000_000);
  const list = vendor === "lever" ? feed : feed.jobs;
  if (!Array.isArray(list)) throw new Problem("This board did not return any listings.");
  return list.map((e) => asJob(e, key)).filter(Boolean);
}
async function cachedBoard(key, read, content, refresh) {
  if (read !== jsonAt) return boardJobs(key, read, content);
  const name = key + (content && !key.startsWith("lever:") ? ":full" : "");
  const existing = cache.get(name);
  // A manual refresh can bypass the normal cache. Coalesce bursts and
  // simultaneous requests from different workspaces on the same host.
  const ttl = refresh ? 60_000 : 15 * 60_000;
  if (existing && Date.now() - existing.fetched < ttl) return existing.jobs;
  if (cache.size >= 30) cache.delete(cache.keys().next().value);
  const jobs = boardJobs(key, read, content).catch((e) => {
    cache.delete(name);
    throw e;
  });
  cache.set(name, { jobs, fetched: Date.now() });
  return jobs;
}
export async function findJobs(query, read = jsonAt) {
  const q = queryOf(query);
  const offset = Number.isSafeInteger(query.offset) && query.offset > 0 ? query.offset : 0;
  const results = await Promise.allSettled(
    q.sources.map((key) => cachedBoard(key, read, !!q.terms, query.refresh === true && offset === 0)),
  );
  const failed = q.sources.filter((_, i) => results[i].status === "rejected");
  if (failed.length === results.length)
    throw new Problem("No selected board could be reached. Check the board names and try again.", 502);
  const timestamp = (job) => new Date(job.posted || job.updated || 0).getTime() || 0;
  const jobs = uniqueJobs(
    results
      .flatMap((r) => r.value || [])
      .filter((job) => !(Date.parse(job.expires) <= Date.now()) && filterJob(job, q))
      .sort((a, b) => timestamp(b) - timestamp(a) || a.id.localeCompare(b.id)),
  );
  return {
    failed,
    checkedAt: new Date().toISOString(),
    total: jobs.length,
    jobs: jobs
      .slice(offset, offset + 60)
      .map((j) => ({ ...j, description: j.description?.slice(0, 1100) })),
  };
}
export async function details(key, id, read = jsonAt) {
  key = boardId(key);
  if (!validId(id)) throw new Problem("Choose a valid listing.");
  const { base, vendor } = config(key);
  const data = await read(base + "/" + id + (vendor === "lever" ? "?mode=json" : "?pay_transparency=true"));
  const job = asJob(data, key);
  if (!job || job.listingId !== String(id))
    throw new Problem("We couldn’t read this role. Check the link or enter it by hand.", 404);
  return job;
}
export async function github({ user }) {
  if (!/^[a-z\d-]{1,39}$/i.test(user)) throw new Problem("Use a GitHub username.");
  const info = await jsonAt("https://api.github.com/users/" + user, {}, 150000);
  return {
    name: strings(info.name),
    email: strings(info.email),
    city: strings(info.location),
    summary: strings(info.bio, 500),
    website: webLink(info.blog),
  };
}
