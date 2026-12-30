// Translate the two public careers feeds into the same employer-provided
// fields used by the other board adapters. No default pay, dates or location.
export function workableEntry(item, slug, name) {
  const code = item.shortcode;
  if (!/^[A-Za-z0-9]{5,32}$/.test(code || "") || item.published === false || item.archived) return null;
  const link = new URL(item.url || item.shortlink || "/", "https://invalid.invalid");
  if (
    link.origin !== "https://apply.workable.com" ||
    !["/j/" + code, "/" + slug + "/j/" + code].includes(link.pathname.replace(/\/$/, ""))
  )
    return null;
  // The public widget emits /j/:code redirects. Include the account so
  // a copied posting resolves without trusting a redirect or the caller.
  const url = "https://apply.workable.com/" + slug + "/j/" + code;
  const locations = (item.locations || [])
    .filter((l) => !l.hidden)
    .map((l) => [l.city, l.region, l.country].filter(Boolean).join(", "));
  return {
    id: code,
    title: item.title,
    company_name: name,
    location: {
      name:
        [...new Set(locations)].join(" · ") ||
        [item.city, item.state, item.country].filter(Boolean).join(", "),
    },
    first_published: item.published_on,
    employmentType: item.experience === "Internship" ? "Internship" : item.employment_type,
    workplaceType: item.telecommuting === true ? "Remote" : item.workplace_type,
    absolute_url: url,
    applyUrl: item.application_url && url + "/apply",
    content: [item.description, item.requirements, item.benefits].filter(Boolean).join("<br>"),
    application_deadline: item.application_deadline,
  };
}

export function smartEntry(item, slug) {
  const company = item.company?.identifier;
  if (
    !/^\d{1,24}$/.test(String(item.id)) ||
    typeof company !== "string" ||
    company.toLowerCase() !== slug ||
    item.active === false ||
    item.visibility !== "PUBLIC"
  )
    return null;
  const sections = item.jobAd?.sections || {};
  const location = item.location || {};
  const url = "https://jobs.smartrecruiters.com/" + company + "/" + item.id;
  return {
    id: item.id,
    title: item.name,
    company_name: item.company.name,
    location: {
      name:
        location.fullLocation?.replace(/,\s*,/g, ",") ||
        [location.city, location.region, location.country].filter(Boolean).join(", "),
    },
    first_published: item.releasedDate,
    employmentType: item.experienceLevel?.id === "internship" ? "Internship" : item.typeOfEmployment?.label,
    workplaceType: location.hybrid ? "Hybrid" : location.remote ? "Remote" : "",
    absolute_url: url,
    applyUrl: item.applyUrl,
    content: ["jobDescription", "qualifications", "additionalInformation", "companyDescription"]
      .map((key) => sections[key]?.text)
      .filter(Boolean)
      .join("<br>"),
  };
}

// SmartRecruiters returns a short index. Follow offsets on the same
// trusted API host only. Don't silently return an incomplete board.
export async function smartPages(base, request, inIndia = false) {
  const items = [];
  const seen = new Set();
  for (let page = 0; page < 15; page++) {
    const feed = await request(base + "?limit=100&offset=" + items.length + (inIndia ? "&country=in" : ""));
    if (
      !Array.isArray(feed.content) ||
      !Number.isSafeInteger(feed.totalFound) ||
      feed.totalFound < 0 ||
      feed.totalFound > 1500
    )
      break;
    items.push(...feed.content);
    if (items.length >= feed.totalFound) return items;
    if (!feed.content.length || seen.has(feed.content[0]?.id)) break;
    seen.add(feed.content[0]?.id);
  }
  throw Error("Incomplete SmartRecruiters feed");
}

// The careers feed uses human-readable slugs for links and numeric IDs for
// records. Trust only the URL belonging to the account that served the offer.
export function recruiteeEntry(item, slug) {
  if (
    item.status !== "published" ||
    !/^\d{1,18}$/.test(String(item.id)) ||
    !/^[a-z0-9_-]{1,220}$/i.test(item.slug)
  )
    return null;
  const url = "https://" + slug + ".recruitee.com/o/" + item.slug;
  if (item.careers_url !== url) return null;
  const locations = (item.locations || [])
    .map((l) => [l.city, l.state, l.country].filter(Boolean).join(", ") || l.name)
    .filter(Boolean);
  const date = (value) => {
    if (!value) return null;
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  };
  const employment = item.employment_type_code?.replaceAll("_", " ");
  const ranges = item.salary;
  return {
    id: item.id,
    title: item.title,
    company_name: item.company_name,
    location: { name: [...new Set(locations)].join(" · ") || item.location },
    employmentType: employment,
    workplaceType: item.hybrid ? "Hybrid" : item.remote ? "Remote" : item.on_site ? "On-site" : "",
    absolute_url: url,
    applyUrl: item.careers_apply_url === url + "/c/new" ? item.careers_apply_url : undefined,
    content: [item.description, item.requirements].filter(Boolean).join("<br>"),
    salaryRange: ranges && {
      min: ranges.min,
      max: ranges.max,
      currency: ranges.currency,
      interval: ranges.period,
    },
    first_published: date(item.published_at),
    updated_at: date(item.updated_at),
    application_deadline: date(item.close_at),
  };
}
