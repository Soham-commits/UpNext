import { parts, trim } from "./domain.js";

let activeId = "";
export function scope(id) {
  activeId = id || "";
}
export async function api(path, body, options = {}) {
  let response;
  try {
    response = await fetch("/api/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", "X-UpNext": "workspace", "X-UpNext-Id": activeId },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      ...options,
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new Error("Couldn’t reach the UpNext server. Check your connection and try again.");
  }
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error("The UpNext server is unavailable. Open the app with its server running.");
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(data.error || "Couldn’t save your changes."), {
      status: response.status,
    });
  return data;
}
export function download(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
export function urlFor(kind, value) {
  const v = trim(value);
  if (!v) return "";
  if (kind === "github" && /^[\w-]+$/.test(v)) return "https://github.com/" + v;
  return v.match(/^https?:\/\//i) ? v : "https://" + v;
}
export function profileError(p) {
  if (
    p.github &&
    !/^https?:\/\/(?:www\.)?github\.com\/[A-Za-z\d-]{1,39}\/?(?:\?[^#]*)?$/i.test(
      urlFor("github", p.github),
    )
  )
    return "Enter a GitHub username or a link like github.com/username.";
  if (
    p.linkedin &&
    !/^https?:\/\/(?:[\w-]+\.)?linkedin\.com\/in\/[^/?#\s]+\/?(?:\?.*)?$/i.test(
      urlFor("linkedin", p.linkedin),
    )
  )
    return "Use a LinkedIn profile link like linkedin.com/in/your-name.";
  if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trim(p.email))) return "Check your email address.";
  return "";
}
export function cleanProfile(p) {
  return {
    ...p,
    name: trim(p.name),
    email: trim(p.email),
    linkedin: urlFor("linkedin", p.linkedin),
    github: urlFor("github", p.github),
    skills: [...new Set(parts(p.skills))].join(", "),
  };
}
export function fillGaps(profile, details) {
  const out = { ...profile };
  for (const key of Object.keys(details)) if (!trim(out[key]) && details[key]) out[key] = details[key];
  return out;
}
export async function githubData(value) {
  const user = new URL(urlFor("github", value)).pathname.split("/")[1];
  return api("github", { user });
}
export const docLink = (id) => "/api/documents/" + encodeURIComponent(id);
export const localDateTime = (value) =>
  new Date(value).toLocaleString("en-GB", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export const timeLabel = (value) =>
  new Date("2026-01-01T" + value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
