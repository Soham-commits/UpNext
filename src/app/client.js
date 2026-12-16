import { parts, trim } from "./domain.js";

const storageKey = "upnext.tab";
function restore() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}
let current = restore();
const headers = () => ({
  "X-UpNext": "workspace",
  "X-UpNext-Id": current.id || "",
  "X-UpNext-Session": current.session || "",
});
export function scope(user) {
  current = user ? { id: user.id, session: user.session } : {};
  try {
    if (user) sessionStorage.setItem(storageKey, JSON.stringify(current));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Browsers that block tab storage can still browse and sign in until reload.
  }
}
export const isActive = (user) => current.id === user.id && current.session === user.session;
function checkSession(request, response) {
  if (request !== current) throw new DOMException("Workspace closed", "AbortError");
  if (request.id && (response.status === 401 || response.headers.get("X-UpNext-Locked"))) {
    window.dispatchEvent(new Event("upnext:locked"));
    throw new Error("Your session ended. Sign in again.");
  }
}
// Jobs stream counts only. A disconnected stream never becomes a partial
// recommendation list and a stale tab cannot paint another session's results.
async function readSearch(response, report, request) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      checkSession(request, response);
      buffer += decoder.decode(value, { stream: !done });
      if (done) break;
      let nl;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        const event = JSON.parse(line);
        if (event.progress) report(event.progress);
        else if (event.result || event.error) return event;
      }
    }
    if (buffer.trim()) return JSON.parse(buffer);
  } catch (e) {
    if (e.name === "AbortError") throw e;
  } finally {
    reader.releaseLock();
  }
  throw new Error("The board check was interrupted. Try the search again.");
}
export async function api(path, body, options = {}) {
  const { onProgress, ...settings } = options;
  let response;
  const request = current;
  try {
    response = await fetch("/api/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers(),
        ...(onProgress ? { Accept: "application/x-ndjson" } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      ...settings,
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new Error("Couldn’t reach the UpNext server. Check your connection and try again.");
  }
  const type = response.headers.get("content-type") || "";
  if (onProgress && type.includes("application/x-ndjson")) {
    const event = await readSearch(response, onProgress, request);
    if (event.status === 401) window.dispatchEvent(new Event("upnext:locked"));
    if (!event.result)
      throw Object.assign(new Error(event.error || "Search incomplete. Please try again."), {
        status: event.status || 502,
      });
    return event.result;
  }
  if (!type.includes("application/json"))
    throw new Error("The UpNext server is unavailable. Open the app with its server running.");
  const data = await response.json();
  checkSession(request, response);
  if (!response.ok)
    throw Object.assign(new Error(data.error || "Couldn’t save your changes."), {
      status: response.status,
    });
  if (
    request.id &&
    ["logout", "protect", "code", "password", "session"].includes(path) &&
    body !== undefined &&
    typeof BroadcastChannel === "function"
  ) {
    const channel = new BroadcastChannel("upnext.session." + request.id);
    channel.postMessage("check");
    channel.close();
  }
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
export async function documentBlob(id) {
  const request = current;
  const r = await fetch("/api/documents/" + encodeURIComponent(id), {
    headers: headers(),
    cache: "no-store",
  });
  checkSession(request, r);
  if (!r.ok) throw new Error("Couldn’t read this file. Check your documents and try again.");
  const blob = await r.blob();
  checkSession(request, r);
  return blob;
}
export const localDateTime = (value) =>
  new Date(value).toLocaleString("en-GB", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export const timeLabel = (value) =>
  new Date("2026-01-01T" + value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
