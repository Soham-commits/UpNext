// Greenhouse forms can usually be sent from start to end. The others often ask
// a person to prove they're human first.
export const handsFree = (job) => portalTarget(job).startsWith("https://job-boards.greenhouse.io/");
// Only an HTTPS form for this exact posting can receive reviewed answers.
// An employer's own career site may use a different process, even if the
// posting was discovered on one of these boards.
export function portalTarget(job) {
  if (!job?.url || !job.board || !job.listingId) return "";
  try {
    const [vendor, slug] = job.board.includes(":") ? job.board.split(":") : ["greenhouse", job.board];
    const id = String(job.listingId);
    if (!/^[a-z0-9][a-z0-9_-]{0,46}$/.test(slug) || job.id !== vendor + "-" + slug + "-" + id) return "";
    const u = new URL(job.url);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return "";
    const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id);
    const base = ("/" + slug + "/" + id).toLowerCase();
    const path = u.pathname.replace(/\/$/, "").toLowerCase();
    const plain = u.origin + u.pathname.replace(/\/$/, "");
    if (
      vendor === "recruitee" &&
      u.hostname === slug + ".recruitee.com" &&
      /^\d{1,18}$/.test(id) &&
      /^\/o\/[a-z0-9_-]{1,220}$/.test(path) &&
      job.applyUrl === plain + "/c/new"
    )
      return job.applyUrl;
    if (vendor === "ashby" && u.hostname === "jobs.ashbyhq.com" && uuid && path === base)
      return plain + "/application";
    if (vendor === "lever" && u.hostname === "jobs.lever.co" && uuid && path === base)
      return plain + "/apply";
    if (
      vendor === "greenhouse" &&
      ["job-boards.greenhouse.io", "boards.greenhouse.io"].includes(u.hostname) &&
      /^\d+$/.test(id) &&
      path === "/" + slug + "/jobs/" + id
    )
      return "https://job-boards.greenhouse.io" + u.pathname.replace(/\/$/, "") + "#app";
    // Some official Greenhouse jobs link to a custom careers page. Use
    // the hosted form only when that link names this exact public job ID.
    if (
      vendor === "greenhouse" &&
      /^\d+$/.test(id) &&
      u.searchParams.get("gh_jid") === id &&
      !u.hostname.endsWith(".greenhouse.io")
    ) {
      const target = new URL("https://job-boards.greenhouse.io/embed/job_app");
      target.searchParams.set("for", slug);
      target.searchParams.set("token", id);
      return target.href;
    }
    if (
      vendor === "workable" &&
      u.hostname === "apply.workable.com" &&
      /^[a-z0-9]{5,32}$/i.test(id) &&
      path === "/" + slug + "/j/" + id.toLowerCase()
    )
      return plain + "/apply";
  } catch {
    /* Invalid or unsupported links cannot start a browser. */
  }
  return "";
}
