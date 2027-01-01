import { decode } from "he";
import http2 from "node:http2";
import { get as httpsGet } from "node:https";
import { directory, directoryDetail, directoryLink, readDirectory } from "./directories.js";
import { smartEntry, smartPages, workableEntry, recruiteeEntry } from "./feeds.js";
import {
  boards,
  providers,
  boardPattern,
  maxBoards,
  payPeriods,
  filterJob,
  nearMatch,
  affinity,
  uniqueJobs,
  validWindow,
  validMonth,
  webLink,
  trim,
  contactEmail,
} from "../src/app/domain.js";
import { handsFree } from "../src/app/portal.js";

export class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const caches = new WeakMap();
const indexes = new WeakMap();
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
  // The public Unstop endpoint negotiates HTTP/2. Amazon's job search
  // endpoint needs an uncompressed HTTP/1.1 response. Only fixed provider
  // origins use these transports and redirects are never followed.
  if (
    url.startsWith("https://unstop.com/api/public/") ||
    url.startsWith("https://www.amazon.jobs/en/search.json?")
  ) {
    const u = new URL(url);
    const signal = options.signal || AbortSignal.timeout(12_000);
    const headers = {
      accept: "application/json",
      "user-agent": "UpNext/0.3 (+https://github.com/Soham-commits/UpNext)",
      "accept-encoding": "identity",
    };
    let connection, stream;
    try {
      const status = await new Promise((resolve, reject) => {
        if (u.hostname === "unstop.com") {
          connection = http2.connect(u.origin);
          connection.on("error", reject);
          stream = connection.request(
            { ":method": "GET", ":path": u.pathname + u.search, ...headers },
            { signal },
          );
          stream.on("error", reject).once("response", (h) => resolve(h[":status"]));
          stream.end();
        } else {
          httpsGet(u, { headers, signal }, (r) => {
            stream = r;
            resolve(r.statusCode);
          }).on("error", reject);
        }
      });
      if (status !== 200)
        throw new Problem(
          "This provider could not return a current posting.",
          [404, 410].includes(status) ? 404 : 502,
        );
      let size = 0;
      const chunks = [];
      for await (const chunk of stream) {
        if ((size += chunk.length) > max) throw new Problem("The provider returned too much data.", 502);
        chunks.push(chunk);
      }
      return JSON.parse(Buffer.concat(chunks).toString());
    } finally {
      stream?.destroy();
      connection?.destroy();
    }
  }
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    ...options,
    headers: {
      accept: "application/json",
      "user-agent": "UpNext/0.3 (+https://github.com/Soham-commits/UpNext)",
      ...options.headers,
    },
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw Object.assign(
      new Problem(
        [404, 410].includes(response.status)
          ? "This listing or profile is no longer public."
          : "The provider couldn’t complete this request. Try again later.",
        [404, 410].includes(response.status) ? 404 : 502,
      ),
      { busy: response.status === 429 },
    );
  }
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
  if (!Object.hasOwn(boards, key) && !boardPattern.test(key))
    throw new Problem(
      "Use a board like greenhouse:stripe, lever:paytm, ashby:composio, workable:seekho, smartrecruiters:qadinc or recruitee:framestore.",
    );
  return key;
}
export function queryOf(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Problem("Check your search filters.");
  const { sources = Object.keys(boards) } = value;
  if (!Array.isArray(sources) || !sources.length || sources.length > maxBoards)
    throw new Problem("Select between one and " + maxBoards + " job boards.");
  const q = { sources: [...new Set(sources.map(boardId))] };
  for (const key of ["role", "location", "mode", "type", "company", "terms", "minPay", "currency"])
    q[key] = strings(value[key]);
  q.payPeriod =
    typeof value.payPeriod === "string" && Object.hasOwn(payPeriods, value.payPeriod)
      ? value.payPeriod
      : "year";
  q.start = validMonth(value.start) ? String(value.start) : "";
  q.inApp = value.inApp === true;
  q.confirmedStart = !!q.start && value.confirmedStart === true;
  q.postedWithin = validWindow(value.postedWithin) ? value.postedWithin : "";
  q.graduation = /^20\d{2}$/.test(value.graduation) ? String(value.graduation) : "";
  return q;
}
function config(key) {
  const [vendor, slug] = key.includes(":") ? key.split(":") : ["greenhouse", key];
  const base = {
    ashby: "https://api.ashbyhq.com/posting-api/job-board/" + slug,
    lever: "https://api.lever.co/v0/postings/" + (slug === "wayground" ? "Wayground" : slug),
    recruitee: "https://" + slug + ".recruitee.com/api/offers/",
    greenhouse: "https://boards-api.greenhouse.io/v1/boards/" + slug + "/jobs",
    workable: "https://apply.workable.com/api/v1/widget/accounts/" + slug,
    smartrecruiters: "https://api.smartrecruiters.com/v1/companies/" + slug + "/postings",
  }[vendor];
  return {
    vendor,
    slug,
    base,
    company:
      boards[key] ||
      (vendor === "greenhouse" && boards[slug]) ||
      slug.replace(/(^|[-_])\w/g, (s) => s.toUpperCase()).replace(/[-_]/g, " "),
  };
}
export function parseListing(value) {
  if (!webLink(value)) return null;
  const url = new URL(value),
    path = url.pathname.split("/").filter(Boolean);
  if (url.protocol !== "https:" || url.port) return null;
  const external = directoryLink(url);
  if (external) return external;
  let board, id;
  if (["job-boards.greenhouse.io", "boards.greenhouse.io"].includes(url.hostname)) {
    board = "greenhouse:" + path[0];
    id = path[1] === "jobs" ? path[2] : null;
  } else if (["jobs.lever.co", "jobs.ashbyhq.com"].includes(url.hostname)) {
    board = (url.hostname === "jobs.lever.co" ? "lever:" : "ashby:") + path[0];
    id = path[1];
  } else if (url.hostname === "apply.workable.com" && path[1] === "j") {
    board = "workable:" + path[0];
    id = path[2];
  } else if (/^[a-z0-9][a-z0-9-]{0,46}\.recruitee\.com$/.test(url.hostname) && path[0] === "o") {
    if (!/^[a-z0-9_-]{1,220}$/i.test(path[1] || "")) return null;
    return { board: "recruitee:" + url.hostname.split(".")[0], slug: path[1] };
  } else if (url.hostname === "jobs.smartrecruiters.com") {
    board = "smartrecruiters:" + path[0];
    id = path[1]?.match(/^\d+(?=-|$)/)?.[0];
  } else {
    const host = url.hostname.replace(/^(www|careers)\./, "");
    const slug = Object.keys(boards).find((b) => !b.includes(":") && host === b + ".com");
    if (slug) {
      board = slug;
      id = url.searchParams.get("gh_jid");
    }
  }
  if (!board || !id || !/^[\w-]{1,72}$/.test(id)) return null;
  return { board: boardId(board), id };
}
const validId = (value) => /^[a-z0-9_-]{1,72}$/i.test(String(value));
// A graduation year, posting date or application deadline isn't a start date.
// Keep the employer's words alongside the match so readers can verify it.
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const startPattern =
  /\b(?:start(?:ing|s)?(?:\s+(?:date|month))?|join(?:ing)?(?:\s+date)?|available\s+from|commenc(?:ing|es))\s*[:–-]?\s*(?:(?:in|on|from|by|of|early|mid|late)\s+)?(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(?:\d{1,2}(?:st|nd|rd|th)?,?\s+)?(20\d{2})\b/i;
export function timing(text = "") {
  const facts = {};
  const match = text.match(startPattern);
  if (match) {
    const month = months.indexOf(match[1].slice(0, 3).toLowerCase()) + 1;
    facts.startMonth = match[2] + "-" + String(month).padStart(2, "0");
    facts.startText = match[0];
  } else if (
    /\b(?:immediate joiners? only|must (?:join|start) immediately|immediate start required)\b/i.test(text)
  ) {
    facts.immediate = true;
  }
  const condition = text
    .split(/[\n•]|(?<=[.?!])\s+/)
    .find((line) =>
      /\b(?:20\d\d\s+(?:graduates?|grads?|batch)|(?:graduat(?:ion|ing|e)|class of|batch of).{0,48}?\b20\d\d\b)/i.test(
        line,
      ),
    );
  if (condition) {
    facts.eligibility = strings(condition, 220);
    const required = condition.match(/\b(20\d\d)\s+(?:graduates?|grads?|batch)\b[^.]{0,48}\bonly\b/i);
    if (required && !/(?:20\d\d|[/-]\d\d).*(?:20\d\d|[/-]\d\d)/.test(condition))
      facts.requiredYear = required[1];
  }
  return facts;
}
function priority(job, q) {
  if (!q.start) return 0;
  if (job.startMonth === q.start) return 1;
  return job.startMonth || job.immediate ? -1 : 0;
}
// Compare like for like. A missing pay period never means "per year".
function periodFor(value) {
  const label = trim(value);
  if (/\b(?:annual(?:ly)?|year(?:ly)?|annum)\b/i.test(label)) return "year";
  if (/\bmonth(?:ly)?\b/i.test(label)) return "month";
  if (/\bweek(?:ly)?\b/i.test(label)) return "week";
  if (/\b(?:day|daily)\b/i.test(label)) return "day";
  if (/\bhour(?:ly)?\b/i.test(label)) return "hour";
  return "";
}
function payInformation(entry) {
  const ranges = (entry.pay_input_ranges || [])
    .filter((r) => Number.isFinite(r.min_cents) && Number.isFinite(r.max_cents))
    .map((r) => ({
      min: r.min_cents / 100,
      max: r.max_cents / 100,
      currency: r.currency_type,
      period: periodFor(r.title),
    }));
  const lever = entry.salaryRange;
  if (lever) ranges.push({ ...lever, period: periodFor(lever.interval) });
  if (entry.shouldDisplayCompensationOnJobPostings) {
    for (const component of entry.compensation?.summaryComponents || []) {
      if (component.compensationType !== "Salary") continue;
      ranges.push({
        min: component.minValue,
        max: component.maxValue,
        currency: component.currencyCode,
        period: /^1 (YEAR|MONTH|WEEK|DAY|HOUR)$/i.test(component.interval)
          ? periodFor(component.interval)
          : "",
      });
    }
  }
  const pay = ranges
    .filter(
      (r) =>
        Number.isFinite(r.min) &&
        Number.isFinite(r.max) &&
        r.max >= r.min &&
        r.min >= 0 &&
        /^[A-Z]{3}$/.test(r.currency),
    )
    .map(({ currency, min, max, period }) => ({ currency, min, max, period }));
  if (!pay.length) return {};
  const salary = pay
    .map(
      ({ currency, min, max, period }) =>
        currency +
        " " +
        min.toLocaleString("en-US") +
        (max === min ? "" : " – " + max.toLocaleString("en-US")) +
        (period ? " / " + period : ""),
    )
    .join(" · ");
  return { salary, pay };
}
// Use explicit workplace language only. A posting can discuss remote
// customers, interviews or teammates without offering a remote job.
function describedWorkplace(text) {
  const modes = new Set();
  const pattern =
    /\b(?:(?:workplace|work (?:model|mode|arrangement)|location|this (?:role|position|internship) is)\s*[:–-]?\s*(?:an? )?(?:fully |100% )?(on[- ]?site|in[- ]office|remote|hybrid)\b|(on[- ]?site|in[- ]office|remote|hybrid)\s+(?:internship|role|position|job)\b)/gi;
  for (const match of text.matchAll(pattern)) {
    if (
      /\b(?:not|no|excluding|without|isn.t|is not)\s+(?:an? |fully |100% )?$/i.test(
        text.slice(Math.max(0, match.index - 25), match.index),
      )
    )
      continue;
    const value = (match[1] || match[2]).toLowerCase();
    modes.add(value === "hybrid" ? "Hybrid" : value === "remote" ? "Remote" : "On-site");
  }
  return modes.size === 1 ? [...modes][0] : "";
}
export function asJob(entry, key, name) {
  const { vendor, slug, company } = config(key);
  if (vendor === "workable") entry = workableEntry(entry, slug, name);
  if (vendor === "recruitee") entry = recruiteeEntry(entry, slug);
  if (vendor === "smartrecruiters") entry = smartEntry(entry, slug);
  if (!entry || entry.active === false || entry.published === false || entry.isListed === false)
    return null;
  const lever = vendor === "lever";
  const ashby = vendor === "ashby";
  if (ashby && entry.isListed !== true) return null;
  const place = strings(
    ashby
      ? [entry.location, ...(entry.secondaryLocations || []).map((l) => l.location)]
          .filter(Boolean)
          .join(" · ")
      : lever
        ? entry.categories?.allLocations?.join(" · ") || entry.categories?.location
        : entry.location?.name,
  );
  const location = /^(n\/?a|null|undefined|-+|hybrid|remote|on[- ]?site|in[- ]?office)$/i.test(place)
    ? ""
    : place;
  const url = webLink(ashby ? entry.jobUrl : lever ? entry.hostedUrl : entry.absolute_url);
  const applyUrl = webLink(entry.applyUrl);
  const title = strings(lever ? entry.text : entry.title);
  if (
    entry.id == null ||
    !validId(entry.id) ||
    !title ||
    !url.startsWith("https://") ||
    /^(?:(?:join (?:our|the) )?talent (?:pool|community|network)|(?:open|spontaneous|general|speculative) applications?)[.! ]*$/i.test(
      title,
    ) ||
    /^(?:test|testing|sample|demo|dummy|placeholder|do not apply)(?: job| role| position| listing| opening| posting)?[ !.\d-]*$/i.test(
      title,
    ) ||
    /\b(?:do not apply|test posting|test requisition|this is a test|applications? closed)\b/i.test(title) ||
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
      ashby && entry.isRemote ? "remote" : "",
      title,
      place,
      metadata(/workplace|work (mode|arrangement)|remote/i),
    ].join(" "),
    type = [
      title,
      entry.employmentType,
      entry.categories?.commitment,
      metadata(/employment type|job type|commitment/i),
    ].join(" ");
  const mode = /\bhybrid\b/i.test(work)
    ? "Hybrid"
    : /\b(on-?site|in.office)\b/i.test(work)
      ? "On-site"
      : /\b(remote|home.based|work from home)\b/i.test(work)
        ? "Remote"
        : "";
  // Some index records label permanent managers as "Intern". Respect
  // an explicit intern title. Discard contradictory metadata in all others.
  const internship = /\bintern(ship)?s?\b/i;
  const conflicting =
    /\b(?:sr|senior|lead|manager|director|principal|head|vp|associate|executive|apprentice|staff|chief|architect)\b/i;
  const jobType =
    /\bvolunteers?\b/i.test(title) && !internship.test(title)
      ? "Volunteer"
      : internship.test(title) || (internship.test(type) && !conflicting.test(title))
        ? "Internship"
        : /\bcontract(or)?\b/i.test(type)
          ? "Contract"
          : /\bpart[- ]?time\b/i.test(type)
            ? "Part-time"
            : /\bfull[- ]?time\b/i.test(type)
              ? "Full-time"
              : /\btemporary\b/i.test(type)
                ? "Temporary"
                : /\bvolunteer\b/i.test(type)
                  ? "Volunteer"
                  : "";
  const desc = ashby
    ? strings(entry.descriptionPlain, 22000) || textOnly(entry.descriptionHtml)
    : lever
      ? [
          trim(entry.descriptionPlain) ||
            textOnly(entry.description) ||
            trim(entry.descriptionBodyPlain) ||
            textOnly(entry.descriptionBody),
          ...(entry.lists || []).map((l) => [l.text, textOnly(l.content)].join("\n")),
          trim(entry.additionalPlain) || textOnly(entry.additional),
        ]
          .filter(Boolean)
          .join("\n\n")
          .slice(0, 22000)
      : textOnly(entry.content);
  const salary = payInformation(entry);
  const publishedBy = directory(vendor)
    ? strings(entry.company_name)
    : boards[key] || strings(entry.company_name) || company;
  if (!publishedBy || suspicious(jobType, title, desc)) return null;
  // Some recruitment firms publish a job on a client's behalf. Do not infer
  // the client from a title, contact email, or unrelated company mentions.
  const client =
    key === "lever:weekdayworks" &&
    /for one of our clients/i.test(desc) &&
    desc.match(/^\s*Company Name:\s*([^\r\n]{2,100})$/im)?.[1]?.trim();
  const stipend =
    jobType === "Internship" &&
    (entry.stipend ||
      desc
        .split(/[\n•]|(?<=[.!?])\s+/)
        .find(
          (line) =>
            /\b(?:unpaid internship|paid internship|internship (?:is )?unpaid|(?:monthly|internship|competitive) stipend|stipend\s*(?:of\b|:|₹|rs\.?|inr\b))/i.test(
              line,
            ) &&
            !/training|learning|equipment|transport|travel|relocation|lunch|meals?|internet|wellness|fitness/i.test(
              line,
            ),
        ));

  return {
    id: `${vendor}-${slug}-${entry.id}`,
    source: providers[vendor],
    board: key,
    listingId: String(entry.id),
    title,
    company: client || publishedBy,
    ...(client ? { publishedBy } : {}),
    ...(stipend ? { stipendText: strings(stipend, 230) } : {}),
    url,
    ...(applyUrl && new URL(applyUrl).origin === new URL(url).origin ? { applyUrl } : {}),
    location,
    mode: mode || describedWorkplace(desc),
    type: jobType,
    posted: entry.first_published || entry.publishedAt || entry.createdAt || null,
    expires: entry.application_deadline || null,
    updated: entry.updated_at || entry.createdAt || null,
    ...salary,
    ...(ashby &&
    !salary.salary &&
    entry.shouldDisplayCompensationOnJobPostings &&
    entry.compensation?.compensationTierSummary
      ? { salary: strings(entry.compensation.compensationTierSummary) }
      : {}),
    ...timing(desc),
    ...(desc ? { description: desc } : {}),
  };
}
// Reject obvious pay-to-apply and training advertisements. A warning about
// scams in an employer's legitimate ad is not a request for money.
export function suspicious(type, title, desc) {
  if (
    /\b(?:test vacancy|dummy (?:vacancy|job)|no vacancy|application[s]? (?:are )?closed|not hiring|join our talent (?:community|network|pool)|future opportunities|expression of interest)\b/i.test(
      title,
    )
  )
    return true;
  if (
    type === "Internship" &&
    /\b(?:training (?:program|course)|paid certification|internship training (?:course|program)|internship (?:workshop|bootcamp)|campus ambassador)\b/i.test(
      title,
    )
  )
    return true;
  if (
    type === "Internship" &&
    /\b(?:training\s*[-–:]?\s*paid|paid (?:career |job )?training course|resume review|talent pool|internship contest|internship challenge|placement assistance|campus drive registration)\b/i.test(
      title,
    )
  )
    return true;
  return desc
    .split(/[\n•]|(?<=[.!?])\s+/)
    .some(
      (line) =>
        !/\b(?:not|no|never|without|fraud|scam|beware|free of charge|do not|doesn.t|don.t)\b/i.test(line) &&
        /\b(?:pay (?:an? |the )?(?:registration|training|application|refundable|security|onboarding|enrol(?:l)?ment|processing) (?:fee|deposit)|(?:application|registration|training|joining|onboarding|certificate) fees?\s*(?::|of|is|applicable|required|mandatory)\s*(?:rs\.?|₹|\$|inr|applicable|required|mandatory|\d+)|(?:must|required to) (?:pay|deposit|purchase) (?:rs\.?|inr|₹|\$|a course)|refundable security deposit|send (?:money|payment) (?:via|to)|(?:mandatory|non[- ]?refundable|refundable|one[- ]time) (?:training |registration |application |joining )?(?:fee|deposit)|pay\s+(?:₹|rs\.?|inr|\$)\s*\d+\s+(?:to (?:apply|register|secure)|for (?:training|registration)))(?:\b|(?<=[₹$.]))/i.test(
          line,
        ),
    );
}
// These multinational career boards can exceed the public API's paging
// limit. Ask for their India offices explicitly and label their scope.
const regionalBoards = new Set([
  "ixigo",
  "averydennison",
  "experian",
  "nielseniq",
  "syngentagroup",
  "ubisoft2",
  "ramboll3",
  "turnertownsend",
  "assystem",
  "hmgroup",
  "accorcorpo",
  "boschgroup",
  "eurofins",
  "accorhotel",
  "aecom2",
  "egisgroup",
  "smithsgroup2",
  "soprasteria1",
  "renesaselectronics",
  "sikaag",
  "thenielsencompany",
  "msxinternational",
  "veolia",
  "necsws",
  "abbvie",
  "wabtec",
  "antonpaar1",
  "version1",
  "linkedin3",
  "wise",
  "sia",
  "continental",
  "seniorplc1",
  "sgs",
  "redbull",
  "blend360",
  "eversana1",
  "beumergroup1",
  "collabera2",
  "nexthink",
  "stemxpert1",
  "keenfinity",
  "m3usa",
  "mirantis",
]);
// A provider that asks for fewer requests gets none for a minute.
const resting = new Map();
async function boardJobs(key, read, content) {
  const { vendor, base, slug } = config(key);
  const params = {
    ashby: "?includeCompensation=true",
    lever: "?mode=json",
    workable: "?details=true",
    recruitee: "",
    greenhouse: "?pay_transparency=true" + (content ? "&content=true" : ""),
  };
  // Only the public read retries. Do not multiply provider errors or rate limits.
  async function request(url) {
    if (resting.get(vendor) > Date.now())
      throw new Problem("This provider asked UpNext to slow down. Try again in a minute.", 502);
    const attempt = (ms) => read(url, { signal: AbortSignal.timeout(ms) }, 24_000_000);
    try {
      // A request that hangs usually answers at once the second time.
      return await attempt(large.has(key) || directory(vendor) ? 12000 : 5000);
    } catch (error) {
      if (error.busy) resting.set(vendor, Date.now() + 60_000);
      const transient =
        error.name === "TimeoutError" ||
        ["ETIMEDOUT", "ECONNRESET", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT"].includes(
          error.cause?.code,
        );
      if (!transient) throw error;
      return attempt(7000);
    }
  }
  const feed = directory(vendor)
    ? await readDirectory(key, request)
    : vendor === "smartrecruiters"
      ? { jobs: await smartPages(base, request, regionalBoards.has(slug)) }
      : await request(base + params[vendor]);
  const list = vendor === "lever" ? feed : vendor === "recruitee" ? feed.offers : feed.jobs;
  if (!Array.isArray(list)) throw new Problem("This board did not return any listings.");
  const jobs = [];
  for (const entry of list) {
    try {
      const job = asJob(entry, key, feed.name);
      if (job && publicListing(job)) jobs.push(job);
    } catch {
      /* One incomplete posting must not hide other published jobs. */
    }
  }
  if (feed.partial) jobs.partial = true;
  if (feed.broken) jobs.broken = true;
  return jobs;
}

function publicListing(job) {
  const url = new URL(job.url);
  if (
    url.port ||
    !url.hostname.includes(".") ||
    /(?:^|\.)(?:example\.(?:com|org|net)|test|invalid|local|localhost|example)$/.test(url.hostname) ||
    /^[\d.]+$/.test(url.hostname)
  )
    return false;
  if (
    ["job-boards.greenhouse.io", "boards.greenhouse.io"].includes(url.hostname) ||
    (job.board.includes(":") && !job.board.startsWith("greenhouse:"))
  ) {
    const ref = parseListing(job.url);
    return (
      ref?.board === job.board && (ref.slug ? job.board.startsWith("recruitee:") : ref.id === job.listingId)
    );
  }
  return true;
}

async function cachedBoard(key, read, content, refresh, catalog) {
  if (read !== jsonAt && !catalog)
    return { jobs: await boardJobs(key, read, content), fetched: Date.now() };
  const scope = catalog || read;
  if (!caches.has(scope)) caches.set(scope, new Map());
  const cache = caches.get(scope);
  const name = key + (content && config(key).vendor === "greenhouse" ? ":full" : "");
  const now = Date.now();
  // An explicit refresh always starts a new upstream read. Two simultaneous
  // refreshes can share a request still in flight, never a completed response.
  const pending = cache.get(name);
  if (pending?.pending)
    return pending.jobs.then(
      (jobs) => ({ jobs, fetched: pending.fetched }),
      (e) => {
        if (!e.spare) throw e;
        return { ...e.spare, stale: true };
      },
    );
  const ttl = refresh ? 0 : 15 * 60_000;
  if (!content && config(key).vendor === "greenhouse") {
    const full = key + ":full";
    const newer = cache.get(full) || (!refresh && catalog?.read(full, now - ttl, now));
    if (newer && newer.fetched <= now && now - newer.fetched < ttl) {
      cache.set(full, newer);
      return { jobs: await newer.jobs, fetched: newer.fetched };
    }
  }
  const existing = cache.get(name);
  // Results from the past few hours are better than none while a board is
  // down. They keep the time they were read, and opening a job checks it live.
  const usable = (entry) =>
    entry && !entry.pending && entry.fetched <= now && now - entry.fetched < 6 * 3600_000;
  const spare = usable(existing) ? existing : null;
  if (existing && existing.fetched <= now && now - existing.fetched < ttl)
    return { jobs: await existing.jobs, fetched: existing.fetched };
  if (cache.size >= maxBoards * 2) cache.delete(cache.keys().next().value);
  const stored = !refresh && catalog?.read(name, now - ttl, now);
  if (stored) {
    cache.set(name, stored);
    return stored;
  }
  const jobs = boardJobs(key, read, content)
    .then((rows) => {
      // A newer Greenhouse index must supersede a previous full feed (and vice versa).
      if (config(key).vendor === "greenhouse") {
        const other = name === key ? key + ":full" : key;
        if (!cache.has(other) || cache.get(other).fetched < now) {
          cache.delete(other);
          catalog?.forget(other);
        }
      }
      // Retry a feed with missing pages next time. A capped one can be reused,
      // but only here, where it is still known to be capped.
      if (rows.broken) cache.delete(name);
      if (rows.partial) catalog?.forget(name);
      else catalog?.write(name, rows, now);
      if (!rows.broken) {
        cache.set(name, { jobs: rows, fetched: now });
      }
      return rows;
    })
    .catch((e) => {
      if (spare && e.status !== 404) {
        cache.set(name, spare);
        throw Object.assign(e, { spare });
      }
      cache.delete(name);
      catalog?.forget(name);
      throw e;
    });
  cache.set(name, { jobs, fetched: now, pending: true });
  try {
    return { jobs: await jobs, fetched: now };
  } catch (e) {
    if (!e.spare) throw e;
    return { jobs: await e.spare.jobs, fetched: e.spare.fetched, stale: true };
  }
}

const large = new Set([
  "lever:paytmpayments",
  "lever:thinkahead",
  "lever:ttecdigital",
  "lever:veeva",
  "lever:gohighlevel",
  "ashby:openai",
  "ashby:airwallex",
  "workable:volga-partners",
  "workable:weekday-1",
  "recruitee:transperfect",
]);
// Keep requests bounded even for a profile with many boards selected. Each
// provider has its own lane, so one slow service never holds up the others and
// none of them sees more than a few requests at once.
async function settleLimited(items, limit, work, report, laneOf = () => "", patience, background) {
  const all = [];
  let completed = 0,
    failed = 0,
    answered = false,
    overdue = false,
    enough;
  const lanes = new Map();
  // Start the largest boards first so the last one to finish isn't a long one.
  const order = items.map((item, i) => [item, i]).sort(([a], [b]) => large.has(b) - large.has(a));
  order.forEach(([item, i]) => {
    const lane = laneOf(item);
    if (!lanes.has(lane)) lanes.set(lane, []);
    lanes.get(lane).push(i);
  });
  report?.({ completed, failed, total: items.length });
  async function run(lane) {
    while (lane.length) {
      const i = lane.shift();
      try {
        all[i] = { value: await work(items[i]) };
      } catch {
        failed++;
        all[i] = { failed: true };
      }
      completed++;
      if (!answered) report?.({ completed, failed, total: items.length });
      settleForMost();
    }
  }
  // A few slow boards don't keep everyone else's openings waiting. They finish
  // in the background, so the next search has them.
  function settleForMost() {
    if (overdue && completed >= items.length * 0.85) enough?.();
  }
  const everything = Promise.all(
    [...lanes.values()].flatMap((lane) =>
      Array.from({ length: Math.min(limit, lane.length) }, () => run(lane)),
    ),
  );
  if (!patience) await everything;
  else {
    let timer;
    await Promise.race([
      everything,
      new Promise((resolve) => {
        enough = resolve;
        timer = setTimeout(() => {
          overdue = true;
          settleForMost();
        }, patience);
      }),
    ]);
    clearTimeout(timer);
  }
  answered = true;
  if (completed < items.length) background?.(everything);
  return Array.from(items, (_, i) => all[i] || { late: true });
}

// Cache a posting only across requests for the same public index revision.
function readIndexed(result, item, read, catalog) {
  if (!indexes.has(result.jobs)) indexes.set(result.jobs, new Map());
  const saved = indexes.get(result.jobs);
  if (!saved.has(item.id)) {
    const current = details(item.board, item.listingId, read, { catalog }).catch((error) => {
      if (error.status === 404) return null;
      saved.delete(item.id);
      throw error;
    });
    saved.set(item.id, current);
  }
  return saved.get(item.id);
}

// When a board republishes identical copy under multiple requisition IDs,
// keep the newest. Never collapse two different cities or departments
// based only on the title.
function withoutReposts(jobs) {
  const seen = new Set();
  return jobs.filter((job) => {
    if (!job.description || job.description.length < 250) return true;
    const fingerprint = JSON.stringify([
      job.board,
      job.company,
      job.title,
      job.location,
      job.type,
      job.mode,
      job.salary,
      job.description,
    ]);
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

// The saved profile and the current query are separate predicates. Clearing
// a search field, loading an old search or editing a URL can't widen the profile.
export async function collectJobs(
  query,
  read = jsonAt,
  { prefs, catalog, report, patience, background, nearby: suggest = false } = {},
) {
  if (!query || typeof query !== "object" || Array.isArray(query))
    throw new Problem("Check your search filters.");
  // Going wider on purpose, once the preferences have run out, keeps only the
  // person's choice of boards.
  const beyond = query.beyond === true;
  const base = prefs && queryOf(beyond ? { sources: prefs.sources } : prefs);
  const q = queryOf({ ...query, sources: query?.sources ?? base?.sources });
  const criteria = [base, q].filter(Boolean);
  const sources = q.sources.filter((s) => !base || base.sources.includes(s));
  if (!sources.length) throw new Problem("Choose a board included in your profile preferences.");
  const refresh = query.refresh === true && !query.offset;
  const timingQuery = { start: q.start || base?.start };
  const needDates = criteria.some((c) => c.start || c.graduation);
  const needText = criteria.some((c) => c.terms || c.mode);
  const shallow = criteria.map((c) => ({ ...c, terms: "", confirmedStart: false }));
  const filter = (job) =>
    !catalog?.hidden(job.id) &&
    !(Date.parse(job.expires) <= Date.now()) &&
    shallow.every((c) => filterJob(job, c.mode && !job.mode ? { ...c, mode: "" } : c));
  const results = await settleLimited(
    sources,
    16,
    async (key) => {
      const vendor = config(key).vendor;
      if (criteria.some((c) => c.inApp) && (vendor === "smartrecruiters" || directory(vendor)))
        return { jobs: [], skipped: true, fetched: Date.now() };
      if (
        (key === "unstop:internships" && criteria.some((c) => c.type && c.type !== "Internship")) ||
        (key === "unstop:jobs" && criteria.some((c) => c.type === "Internship"))
      )
        return { jobs: [], skipped: true, fetched: Date.now() };
      if (
        (needDates || needText) &&
        vendor === "greenhouse" &&
        read === jsonAt &&
        criteria.some((c) => c.type || c.location || c.role || c.company)
      ) {
        const index = await cachedBoard(key, read, false, refresh, catalog);
        // These can still be close matches, never exact ones.
        if (!index.jobs.some(filter)) return index;
      }
      const result = await cachedBoard(key, read, needText || needDates, refresh, catalog);
      if (vendor !== "smartrecruiters" || !(needDates || needText)) return result;
      const candidates = result.jobs.filter(filter);
      // Public indexes contain no description. Read the individual postings
      // for targeted searches, never forward private keywords to the portal.
      const full = await settleLimited(candidates.slice(0, 12), 3, (j) =>
        readIndexed(result, j, read, catalog),
      );
      return {
        fetched: result.fetched,
        partial: candidates.length > full.length || full.some((r) => r.failed),
        jobs: candidates
          .map((j, i) => (full[i]?.value === null ? null : full[i]?.value || j))
          .filter(Boolean)
          .concat(suggest ? result.jobs.filter((j) => !filter(j)) : []),
      };
    },
    report,
    (key) => config(key).vendor,
    patience,
    background,
  );
  const failed = sources.filter((_, i) => results[i].failed);
  const late = sources.filter((_, i) => results[i].late);
  const partial = sources.filter((_, i) => results[i].value?.partial || results[i].value?.jobs?.partial);
  const skipped = sources.filter((_, i) => results[i].value?.skipped);
  if (failed.length && failed.length + skipped.length === results.length)
    throw new Problem("No selected board could be reached. Check the board names and try again.", 502);
  const timestamp = (job) => new Date(job.posted || job.updated || 0).getTime() || 0;
  const fillable = criteria.some((c) => c.inApp);
  const field = beyond && !q.role && prefs?.role;
  const closeness = new Map();
  const near = (job) => {
    if (!closeness.has(job.id)) closeness.set(job.id, affinity(job, field));
    return closeness.get(job.id);
  };
  const ordering = (a, b) =>
    (field ? near(b) - near(a) : 0) ||
    priority(b, timingQuery) - priority(a, timingQuery) ||
    (fillable ? handsFree(b) - handsFree(a) : 0) ||
    timestamp(b) - timestamp(a) ||
    a.id.localeCompare(b.id);
  const syndicated = (j) => ["Unstop", "Himalayas"].includes(j.source);
  const current = results
    .flatMap((r) => r.value?.jobs || [])
    .filter((job) => !catalog?.hidden(job.id) && !(Date.parse(job.expires) <= Date.now()));
  const matches = current.filter((job) => criteria.every((c) => filterJob(job, c)));
  // Prefer the original employer when a directory republishes an opening.
  // Preserve the employer's real publication date after selecting a copy.
  matches.sort((a, b) => Number(syndicated(a)) - Number(syndicated(b)) || ordering(a, b));
  const jobs = withoutReposts(uniqueJobs(matches)).sort(ordering);
  return {
    failed,
    late,
    partial,
    skipped,
    boardCount: sources.length,
    checkedAt: new Date(
      Math.min(...results.filter((r) => r.value).map((r) => r.value.fetched)),
    ).toISOString(),
    total: jobs.length,
    ...(timingQuery.start
      ? { matchingStarts: jobs.filter((j) => j.startMonth === timingQuery.start).length }
      : {}),
    jobs,
    ...(suggest ? { nearby: jobs.length < pageSize ? closest(current, jobs) : [] } : {}),
  };

  // Only a short list needs help. What the person typed now takes the place of
  // the same profile preference. Everything they left blank still applies.
  function closest(pool, exact) {
    const typed = Object.fromEntries(Object.entries(q).filter(([, value]) => value));
    const wanted = { ...base, ...typed };
    const taken = new Set(exact.map((j) => j.id));
    const rows = [];
    for (const job of pool) {
      if (taken.has(job.id)) continue;
      const near = nearMatch(job, wanted);
      if (!near) continue;
      rows.push({ job, ...near, why: near.why.length ? near.why : ["Outside your profile preferences"] });
    }
    rows.sort(
      (a, b) =>
        b.score - a.score ||
        Number(syndicated(a.job)) - Number(syndicated(b.job)) ||
        ordering(a.job, b.job),
    );
    const reasons = new Map(rows.map((r) => [r.job.id, r.why]));
    return withoutReposts(uniqueJobs([...exact, ...rows.map((r) => r.job)]))
      .filter((job) => !taken.has(job.id))
      .slice(0, pageSize)
      .map((job) => ({ job, why: reasons.get(job.id) }));
  }
}
const pageSize = 60;
const preview = (job) => {
  // An address for applicants usually comes last, past the part that is kept.
  const contact = contactEmail(job);
  return {
    ...job,
    description: job.description?.slice(0, 1100),
    ...(contact ? { contact } : {}),
  };
};
export async function findJobs(query, read = jsonAt, options) {
  const { jobs, nearby, ...summary } = await collectJobs(query, read, {
    ...options,
    nearby: !query?.offset,
  });
  const offset = Number.isSafeInteger(query.offset) && query.offset > 0 ? query.offset : 0;
  return {
    ...summary,
    jobs: jobs.slice(offset, offset + pageSize).map(preview),
    nearby: (nearby || []).map(({ job, why }) => ({ job: preview(job), why })),
  };
}
export async function details(
  key,
  id,
  read = jsonAt,
  { fresh = false, catalog, slug: pastedSlug, hint } = {},
) {
  key = boardId(key);
  const { vendor, slug } = config(key);
  if (vendor === "recruitee" && typeof pastedSlug === "string" && /^[a-z0-9_-]{1,220}$/i.test(pastedSlug)) {
    const rows = await boardJobs(key, read, true);
    const found = rows.find((job) => parseListing(job.url)?.slug === pastedSlug);
    if (!found) throw new Problem("This job is no longer publicly listed.", 404);
    return found;
  }
  if ((typeof id !== "string" && typeof id !== "number") || !validId(id))
    throw new Problem("Choose a valid listing.");
  try {
    if (directory(vendor)) {
      const item = await directoryDetail(
        key,
        String(id),
        read,
        typeof hint === "string" ? hint : undefined,
      );
      const job = item && asJob(item, key);
      if (!job || job.listingId !== String(id) || !publicListing(job))
        throw new Problem("This posting is no longer open on its public board.", 404);
      return job;
    }
    return await readListing(key, id, read, { fresh, catalog });
  } catch (error) {
    if (error.status === 404) catalog?.withdraw(key, vendor + "-" + slug + "-" + id);
    throw error;
  }
}
async function readListing(key, id, read, { fresh, catalog }) {
  const { base, vendor } = config(key);
  let job;
  if (vendor === "ashby" || vendor === "workable" || vendor === "recruitee") {
    const jobs = fresh
      ? await boardJobs(key, read, true)
      : (await cachedBoard(key, read, true, true, catalog)).jobs;
    job = jobs.find((j) => j.listingId === String(id));
  } else {
    const params =
      vendor === "lever" ? "?mode=json" : vendor === "greenhouse" ? "?pay_transparency=true" : "";
    job = asJob(await read(base + "/" + id + params), key);
  }
  if (!job || job.listingId !== String(id) || Date.parse(job.expires) <= Date.now() || !publicListing(job))
    throw new Problem("This job is no longer publicly listed.", 404);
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
