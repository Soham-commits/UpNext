// Public discovery endpoints only. Never fetch a URL supplied by a listing,
// pass along a user's search text, or turn a board shortcut into a job.
import { createHash } from "node:crypto";

const unstop = "https://unstop.com/api/public/";
const remote = "https://himalayas.app/jobs/api";
const amazon = "https://www.amazon.jobs/en/search.json?";
const slug = /^[a-z0-9][a-z0-9-]{0,190}$/i;
const iso = (value) => (Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null);
const epoch = (value) =>
  Number.isSafeInteger(value) && value > 0 && value < 40_000_000_000
    ? new Date(value * 1000).toISOString()
    : null;
const digest = (path) => createHash("sha256").update(path).digest("hex").slice(0, 32);
export const directory = (vendor) => ["unstop", "himalayas", "amazon"].includes(vendor);

export function directoryLink(url) {
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const path = url.pathname.replace(/\/$/, "");
  if (url.hostname === "unstop.com") {
    const m = /^\/(internships|jobs)\/[a-z0-9_-]+-(\d{2,14})$/i.exec(path);
    if (m) return { board: "unstop:" + m[1], id: m[2] };
  }
  if (url.hostname === "himalayas.app") {
    const m = /^\/companies\/([^/]+)\/jobs\/([^/]+)$/.exec(path);
    if (m && slug.test(m[1]) && slug.test(m[2]))
      return { board: "himalayas:india", id: digest(path), path };
  }
  if (url.hostname === "www.amazon.jobs" || url.hostname === "amazon.jobs") {
    const m = /^\/en\/jobs\/(\d{5,14})\/[a-z0-9-]+$/i.exec(path);
    if (m) return { board: "amazon:india", id: m[1] };
  }
  return null;
}

// Bounded pages. A failed later page does not silently discard the first
// page or present a capped response as the complete feed. Only a failure is
// worth another try soon, so it is reported apart from a cap.
async function pages(fetchPage, limit, workers = 2) {
  const first = await fetchPage(1);
  const jobs = [...first.rows];
  const count = Math.min(first.pages, limit);
  const partial = first.pages > limit;
  let broken = false;
  let index = 2;
  async function run() {
    while (index <= count) {
      const n = index++;
      try {
        const page = await fetchPage(n);
        if (page.empty) broken = true;
        jobs.push(...page.rows);
      } catch {
        broken = true;
      }
    }
  }
  await Promise.all(Array.from({ length: workers }, run));
  return { jobs, partial: partial || broken, broken };
}
// Internships are few and easily buried, so they get their own pages beside
// the newest openings of every kind. One of the two is enough for a result.
async function together(feeds) {
  const done = await Promise.allSettled(feeds);
  const ok = done.filter((d) => d.status === "fulfilled").map((d) => d.value);
  if (!ok.length) throw done[0].reason;
  const broken = ok.length < feeds.length || ok.some((f) => f.broken);
  return {
    jobs: [...new Map(ok.flatMap((f) => f.jobs).map((job) => [job.id, job])).values()],
    partial: broken || ok.some((f) => f.partial),
    broken,
  };
}
function unstopEntry(item, section) {
  const registration = item.regnRequirements;
  const job = item.jobDetail || item.job_detail;
  const company = item.organisation;
  const expires = iso(registration?.end_regn_dt || item.end_date);
  const id = String(item.id);
  if (
    !job ||
    !company?.name?.trim() ||
    !item.title?.trim() ||
    !item.details ||
    item.status !== "LIVE" ||
    item.visibility !== "public" ||
    item.type !== "jobs" ||
    item.subtype !== section ||
    item.regn_open !== 1 ||
    item.paid ||
    item.isPaid ||
    item.payment_services?.length ||
    job.deleted_at ||
    company.id !== item.organization_id ||
    String(job.entity_id) !== id ||
    registration?.reg_status !== "STARTED" ||
    Date.parse(registration.start_regn_dt) > Date.now() ||
    !expires ||
    Date.parse(expires) <= Date.now()
  )
    return null;
  const url = new URL("https://unstop.com/" + item.public_url);
  const ref = directoryLink(url);
  if (!ref || ref.board !== "unstop:" + section || ref.id !== id || url.search || url.hash) return null;
  const locations = (item.locations || [])
    .map((p) => [p.city, p.state, p.country].filter(Boolean).join(", "))
    .filter(Boolean);
  const currency = { "fa-rupee": "INR", "fa-dollar": "USD", INR: "INR", USD: "USD" }[job.currency];
  const min = job.min_salary,
    max = job.max_salary;
  const payable =
    currency &&
    job.paid_unpaid !== "unpaid" &&
    !job.not_disclosed &&
    job.show_salary === 1 &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    max > 0;
  return {
    id,
    title: item.title,
    company_name: company.name,
    absolute_url: url.href,
    location: { name: [...new Set(locations.length ? locations : job.locations || [])].join(" · ") },
    first_published: iso(item.approved_date),
    updated_at: iso(item.updated_at),
    application_deadline: expires,
    employmentType: section === "internships" ? "Internship" : job.timing?.replaceAll("_", " "),
    workplaceType: { in_office: "On-site", on_field: "On-site", hybrid: "Hybrid", wfh: "Remote" }[job.type],
    content: item.details,
    ...(job.paid_unpaid === "unpaid" ? { stipend: "Unpaid internship" } : {}),
    ...(payable ? { salaryRange: { min, max, currency, interval: job.pay_in } } : {}),
  };
}

function himalayasEntry(item) {
  const expires = epoch(item?.expiryDate);
  if (
    !item?.companyName ||
    !item.description ||
    !expires ||
    Date.parse(expires) <= Date.now() ||
    !Array.isArray(item.locationRestrictions) ||
    !item.locationRestrictions.includes("India")
  )
    return null;
  const url = new URL(item.guid),
    ref = directoryLink(url);
  const apply = new URL(item.applicationLink);
  if (
    ref?.board !== "himalayas:india" ||
    apply.origin !== url.origin ||
    apply.pathname !== url.pathname ||
    apply.username ||
    apply.password ||
    item.companySlug !== ref.path.split("/")[2]
  )
    return null;
  const locations = ["India", ...item.locationRestrictions.filter((l) => l !== "India")];
  return {
    id: ref.id,
    title: item.title,
    company_name: item.companyName,
    location: { name: locations.join(" · ") },
    workplaceType: "Remote",
    employmentType: item.employmentType,
    absolute_url: url.href,
    applyUrl: item.applicationLink,
    first_published: epoch(item.pubDate),
    application_deadline: expires,
    content: item.description,
    salaryRange: {
      min: item.minSalary,
      max: item.maxSalary,
      currency: item.currency,
      interval: item.salaryPeriod,
    },
  };
}

function amazonEntry(item) {
  const id = String(item.id_icims);
  const url = new URL("https://www.amazon.jobs" + item.job_path);
  if (item.country_code !== "IND" || directoryLink(url)?.id !== id || !item.description) return null;
  return {
    id,
    title: item.title,
    company_name: "Amazon",
    location: { name: [item.city, item.state, "India"].filter(Boolean).join(", ") },
    absolute_url: url.href,
    first_published: iso(item.posted_date),
    employmentType: /\bintern(ship)?s?\b/i.test(item.title) ? "Internship" : item.job_schedule_type,
    content: [item.description, item.basic_qualifications, item.preferred_qualifications]
      .filter(Boolean)
      .join("<br>"),
  };
}

function parseRows(items, parse) {
  return items.flatMap((item) => {
    try {
      const record = parse(item);
      return record ? [record] : [];
    } catch {
      return [];
    }
  });
}
export async function readDirectory(key, request) {
  const [vendor, section] = key.split(":");
  if (vendor === "unstop") {
    return pages(async (n) => {
      const data = (
        await request(
          unstop +
            "opportunity/search-result?opportunity=" +
            section +
            "&oppstatus=open&per_page=100&page=" +
            n,
        )
      )?.data;
      if (!Array.isArray(data?.data) || data.current_page !== n || !Number.isInteger(data.last_page))
        throw Error("Unstop page missing");
      return {
        rows: parseRows(data.data, (x) => unstopEntry(x, section)),
        pages: data.last_page,
        empty: !data.data.length,
      };
    }, 14);
  }
  if (vendor === "himalayas") {
    const feed = (type) => async (n) => {
      const data = await request(
        remote + "/search?country=IN" + type + "&sort=recent&exclude_worldwide=true&page=" + n,
      );
      if (!Array.isArray(data?.jobs) || !Number.isSafeInteger(data.totalCount) || !(data.limit > 0))
        throw Error("Himalayas page missing");
      return {
        rows: parseRows(data.jobs, himalayasEntry),
        pages: Math.ceil(data.totalCount / data.limit),
        empty: !data.jobs.length,
      };
    };
    return together([pages(feed("&employment_type=Intern"), 12), pages(feed(""), 40, 4)]);
  }
  if (key === "amazon:india") {
    const feed = (words) => async (n) => {
      const data = await request(
        amazon +
          "base_query=" +
          words +
          "&normalized_country_code%5B%5D=IND&sort=recent&result_limit=100&offset=" +
          (n - 1) * 100,
      );
      if (!Array.isArray(data?.jobs) || data.error) throw Error("Amazon page missing");
      return {
        rows: parseRows(data.jobs, amazonEntry),
        pages: Math.ceil((data.hits || data.jobs.length) / 100),
        empty: !data.jobs.length,
      };
    };
    return together([pages(feed("intern"), 1), pages(feed(""), 10, 4)]);
  }
  throw Error("Unknown provider");
}

export async function directoryDetail(key, id, read, hint) {
  if (key === "himalayas:india") {
    let path = hint;
    if (!path) path = (await readDirectory(key, read)).jobs.find((j) => j.id === id)?.absolute_url;
    if (!path) return null;
    const ref = directoryLink(new URL(path, "https://himalayas.app"));
    if (ref?.id !== id || ref.board !== key) return null;
    const result = await read(remote + ref.path);
    return result.job ? himalayasEntry(result.job) : null;
  }
  if (!/^\d{2,14}$/.test(id)) return null;
  if (key === "amazon:india") {
    const result = await read(amazon + "base_query=" + id + "&result_limit=10");
    return parseRows(result.jobs || [], amazonEntry).find((j) => j.id === id);
  }
  if (key === "unstop:internships" || key === "unstop:jobs") {
    const result = await read(unstop + "competition/" + id);
    const item = result?.data?.competition;
    return result?.data?.status === true && item ? unstopEntry(item, key.split(":")[1]) : null;
  }
  return null;
}
