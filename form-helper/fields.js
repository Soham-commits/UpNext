// This key binds a handoff to the original employer and posting, even on /apply.
export function targetKey(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return "";
    const green = ["boards.greenhouse.io", "job-boards.greenhouse.io"].includes(u.hostname);
    if (green && /^\/[a-z0-9_-]+\/jobs\/\d+\/?$/i.test(u.pathname))
      return "greenhouse" + u.pathname.replace(/\/$/, "");
    if (
      u.hostname === "jobs.ashbyhq.com" &&
      /^\/[a-z0-9_-]+\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}(?:\/application)?\/?$/i.test(u.pathname)
    )
      return "ashby" + u.pathname.replace(/(?:\/application)?\/?$/, "").toLowerCase();
    if (
      u.hostname === "jobs.lever.co" &&
      /^\/[a-z0-9_-]+\/[0-9a-f-]{20,50}(?:\/apply)?\/?$/i.test(u.pathname)
    )
      return "lever" + u.pathname.replace(/(?:\/apply)?\/?$/, "");
  } catch {}
  return "";
}

// These two functions execute only after an active-tab action. They are self-contained.
export function readAnswers({ expectedForm, allowed } = {}) {
  const root = document.querySelector("[data-upnext-application]");
  const formId = root?.dataset.upnextForm;
  if (!formId || !location.hash.startsWith("#apply/") || (expectedForm && formId !== expectedForm))
    return null;
  const fields = {};
  for (const node of root.querySelectorAll("[data-contact]")) {
    const key = node.dataset.contact;
    if (allowed && !allowed.includes(key)) continue;
    if (["name", "email", "phone", "github", "linkedin", "website"].includes(key))
      fields[key] = node.textContent.trim().slice(0, 300);
  }
  return {
    formId,
    role: root.dataset.role,
    company: root.dataset.company,
    url: root.dataset.upnextApplication,
    fields,
  };
}
export function contactForm({ expected, values }) {
  if (location.origin + location.pathname !== expected)
    return { error: "The page changed. Open the helper again." };
  const labels = {
    "full name": "name",
    name: "name",
    "first name": "first",
    "last name": "last",
    "given name": "first",
    "family name": "last",
    email: "email",
    "email address": "email",
    phone: "phone",
    "phone number": "phone",
    mobile: "phone",
    "mobile phone": "phone",
    linkedin: "linkedin",
    "linkedin url": "linkedin",
    "linkedin profile": "linkedin",
    "linkedin profile url": "linkedin",
    github: "github",
    "github url": "github",
    "github profile": "github",
    "github profile url": "github",
    website: "website",
    portfolio: "website",
    "personal website": "website",
    "portfolio url": "website",
  };
  const normalize = (label) =>
    label?.toLowerCase().replace(/[*:]/g, "").replace(/[_-]/g, " ").replace(/\s+/g, " ").trim();
  const available = [];
  for (const el of document.querySelectorAll("input")) {
    if (
      !["text", "tel", "email", "url"].includes(el.type) ||
      el.value.trim() ||
      el.disabled ||
      el.readOnly ||
      el.matches(":disabled") ||
      el.closest("[hidden],[inert],[aria-hidden=true]")
    )
      continue;
    if (
      !el.getClientRects().length ||
      !el.offsetWidth ||
      !el.offsetHeight ||
      getComputedStyle(el).visibility !== "visible" ||
      !Number(getComputedStyle(el).opacity)
    )
      continue;
    const label = el.labels?.[0]?.innerText || el.getAttribute("aria-label");
    const normalized = normalize(label || el.name || el.id);
    if (!Object.hasOwn(labels, normalized)) continue;
    const key = labels[normalized];
    if (available.includes(key)) continue;
    if (
      (el.type === "email" && key !== "email") ||
      (el.type === "tel" && key !== "phone") ||
      (el.type === "url" && !["website", "linkedin", "github"].includes(key))
    )
      continue;
    if (values) {
      const value = values[key];
      if (!value || typeof value !== "string" || (el.maxLength >= 0 && value.length > el.maxLength))
        continue;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      if (el.value !== value) continue;
    }
    available.push(key);
  }
  return { available };
}
