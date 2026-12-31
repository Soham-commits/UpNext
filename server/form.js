import { createHash } from "node:crypto";
import { commonAnswer, normalized, trim } from "../src/app/domain.js";

const contacts = new Map([
  ["name", "name"],
  ["full name", "name"],
  ["first and last name", "name"],
  ["your name", "name"],
  ["first name", "first"],
  ["preferred first name", "first"],
  ["preferred name", "first"],
  ["given name", "first"],
  ["last name", "last"],
  ["family name", "last"],
  ["surname", "last"],
  ["email", "email"],
  ["email address", "email"],
  ["your email", "email"],
  ["phone", "phone"],
  ["phone number", "phone"],
  ["mobile number", "phone"],
  ["mobile phone", "phone"],
  ["mobile", "phone"],
  ["contact number", "phone"],
  ["city", "city"],
  ["current city", "city"],
  ["location", "city"],
  ["location city", "city"],
  ["current location", "city"],
  ["current city district", "city"],
  ["linkedin", "linkedin"],
  ["linkedin url", "linkedin"],
  ["linkedin profile", "linkedin"],
  ["linkedin profile link", "linkedin"],
  ["linkedin profile url", "linkedin"],
  ["github", "github"],
  ["github url", "github"],
  ["github profile", "github"],
  ["github profile url", "github"],
  ["website", "website"],
  ["portfolio", "website"],
  ["portfolio url", "website"],
  ["personal website", "website"],
]);
const resume =
  /^(?:your )?(?:attach |upload )?(?:resume(?: (?:or )?cv)?|cv(?: (?:or )?resume)?|curriculum vitae)$/;
const reserved =
  /\b(?:password|passphrase|passcode|security code|verification code|private key|api key|one time|otp|captcha|social security|bank|passport|ssn|credit card|aadhaar|pan card)\b/i;
const choice =
  /\b(?:consent|agree|agreement|nda|non disclosure|acknowledg(?:e|ement|ment)|sign|affirm|initials|terms|permission|privacy|authorize|certify|declare|attest|signature|gender|ethnicity|race|veteran|disability|orientation|religion|citizenship|nationality|visa|sponsor(?:ship)?|authori[zs](?:ed|ation)|eligible|eligibility|legally|right to work|work permit|salary|compensation|remuneration|ctc|stipend|birth)\b/i;

// Terms an applicant has to accept to apply at all. Messages, talent pools,
// contracts and background checks are separate choices and never included.
const terms =
  /^(?=.*\b(?:privacy|personal data|personal information|data protection|terms|accurate|true and (?:correct|complete))\b)(?=.*\b(?:agree|consent|acknowledge|certify|confirm|accept|read)\b)(?!.*\b(?:whatsapp|sms|text messages?|marketing|newsletters?|alerts?|talent|community|future|nda|non disclosure|arbitration|background|sign|signature|initials|demographic|record(?:ed|ing)?|share|third part(?:y|ies)|not)\b)/;
const picks = ["radio", "select-one", "combobox"];
function pick(field, answer) {
  const wanted = normalized(answer);
  if (field.type === "combobox") return { value: trim(answer), text: trim(answer) };
  if (field.type === "radio")
    return normalized(field.option) === wanted ? { value: true, text: trim(field.option) } : undefined;
  const found = field.options?.filter((o) => normalized(o.label) === wanted);
  return found?.length === 1 ? { value: found[0].value, text: found[0].label } : undefined;
}
export const reusable = (field) => {
  const label = normalized(field.question || field.label);
  return (
    !!label &&
    !["file", "checkbox"].includes(field.type) &&
    (field.type !== "radio" || !!field.question) &&
    !contacts.has(label) &&
    !reserved.test(label) &&
    !choice.test(label)
  );
};

export const questionKey = (field) => normalized(field.question || field.label);
export function suggestion(field, profile) {
  const asked = (field.question || field.label).replace(
    /\((?:strongly )?(?:preferred|required|optional)\)/gi,
    "",
  );
  const label = normalized(asked);
  if (!label || reserved.test(label)) return;
  // An answer given for this very form outranks the profile, and may settle
  // questions a saved answer never can.
  const key = questionKey(field);
  const told = profile.given?.filter((a) => a.key === key);
  if (told?.length === 1) {
    const { answer } = told[0];
    const source = "Your answer";
    if (field.type === "checkbox") {
      const on = Array.isArray(answer)
        ? answer.some((a) => normalized(a) === normalized(field.option))
        : answer === true;
      return on ? { source, value: true, text: field.option || "Accept" } : undefined;
    }
    if (typeof answer !== "string" || !trim(answer) || field.type === "file") return;
    const found = picks.includes(field.type) ? pick(field, answer) : { value: trim(answer) };
    return found && { source, ...found };
  }
  if (field.type === "checkbox")
    return profile.terms && field.required && terms.test(normalized(field.label))
      ? { source: "Accepted terms", value: true, text: "Accept" }
      : undefined;
  const common = commonAnswer(asked, profile);
  if (picks.includes(field.type) || (common && ["text", "textarea"].includes(field.type))) {
    const city = field.type === "combobox" && contacts.get(label) === "city" && trim(profile.city);
    const country = commonAnswer("Country", profile);
    const exact =
      !choice.test(label) &&
      profile.answers?.filter((a) => a && !a.id?.startsWith("common-") && normalized(a.question) === label);
    const answer = city
      ? city + (country && !city.includes(",") ? ", " + country : "")
      : (exact?.length === 1 && exact[0].answer) || common;
    if (!trim(answer) || answer.length > (field.limit || 8000)) return;
    const found = picks.includes(field.type)
      ? pick(field, answer)
      : { value: trim(answer), text: trim(answer) };
    return found && { source: city ? "Profile" : "Approved answer", ...found };
  }
  if (choice.test(label) || !["text", "tel", "email", "url", "textarea"].includes(field.type)) return;
  const contact = contacts.get(label);
  let value;
  if (contact) {
    if (
      (field.type === "email" && contact !== "email") ||
      (field.type === "tel" && contact !== "phone") ||
      (field.type === "url" && !["website", "github", "linkedin"].includes(contact))
    )
      return;
    const name = trim(profile.name).split(/\s+/);
    if (contact === "first" || contact === "last") {
      // Everything after the first word is the surname, so nothing is lost.
      if (name.length > 1) value = contact === "first" ? name[0] : name.slice(1).join(" ");
    } else value = profile[contact];
    if (contact === "github" && /^[a-z\d-]{1,39}$/i.test(value || ""))
      value = "https://github.com/" + value;
    if (["github", "linkedin", "website"].includes(contact) && value && !/^https?:\/\//i.test(value))
      value = "https://" + value;
  }
  if (!trim(value) && (field.type === "text" || field.type === "textarea")) {
    const approved = profile.answers?.filter((a) => a && normalized(a.question) === label);
    if (approved?.length === 1) value = approved[0].answer;
  }
  if (typeof value !== "string" || !trim(value) || value.length > (field.limit || 8000)) return;
  return { source: contact ? "Profile" : "Approved answer", value: trim(value) };
}

export const controls = "input, textarea, select";

// This function runs in the page. Return plain labels and control metadata.
// No arbitrary selectors, JavaScript or file paths come from the web client.
export function inspectForm() {
  const visible = (el) => {
    if (!el || el.closest("[hidden],[inert],[aria-hidden=true]")) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 3 || r.height < 3 || r.right <= 0 || r.left >= innerWidth) return false;
    return el.checkVisibility
      ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      : getComputedStyle(el).visibility === "visible";
  };
  const credential = Array.from(
    document.querySelectorAll(
      'input[type="password"], input[autocomplete="one-time-code"],input[autocomplete^="cc-"]',
    ),
  ).some(visible);
  const challenge = Array.from(document.querySelectorAll("iframe")).some((el) => {
    if (!visible(el) || !/challenge|captcha/i.test([el.title, el.src].join(" "))) return false;
    const box = el.getBoundingClientRect();
    return box.height > 180 && box.width > 180 && box.top < innerHeight && box.bottom > 0;
  });
  const body = (document.body?.innerText || "").slice(0, 3000);
  if (
    credential ||
    challenge ||
    /^(?:access denied|verify you are human|checking your browser|just a moment)/i.test(body.trim())
  )
    return { blocked: credential ? "sign-in" : "verification", fields: [] };
  const fields = [];
  const all = document.querySelectorAll("input, textarea, select");
  const seen = {};
  // Some portals print the question beside a control instead of labelling it.
  // Use the first line of the nearest block that holds this one control.
  const beside = (el) => {
    for (let box = el.parentElement, i = 0; box && box !== document.body && i < 6; i++) {
      if (box.querySelectorAll("input:not([type=hidden]), textarea, select").length > 1) return "";
      const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const node = walk.currentNode;
        if (node.parentElement.closest("select,script,style,button")) continue;
        if (/[\p{L}\p{N}]/u.test(node.data)) return node.parentElement.innerText || node.data;
      }
      box = box.parentElement;
    }
    return "";
  };
  let unsupported = 0;
  for (let n = 0; n < all.length && fields.length < 80; n++) {
    const el = all[n];
    const type = el.type;
    if (
      el.matches(":disabled") ||
      el.readOnly ||
      el.closest("[hidden],[inert]") ||
      ![
        "file",
        "text",
        "email",
        "tel",
        "url",
        "number",
        "textarea",
        "select-one",
        "radio",
        "checkbox",
      ].includes(type)
    )
      continue;
    const file = type === "file";
    const list = el.getAttribute("role") === "combobox" || el.getAttribute("aria-autocomplete") === "list";
    // A styled menu turns its search box transparent once an option is chosen.
    if (!file && !visible(el) && !(list && visible(el.closest('[class*="control"]')))) continue;
    const by = (el.getAttribute("aria-labelledby") || "")
      .split(" ")
      .map((id) => document.getElementById(id)?.innerText)
      .filter(Boolean)
      .join(" ");
    const choosing = type === "checkbox" || type === "radio";
    const named = el.getAttribute("aria-label") || by || el.labels?.[0]?.innerText || "";
    const block = el.closest(".application-question")?.innerText || "";
    const raw = named.trim() || choosing ? named : block || (file ? "" : beside(el));
    const fileKey = (el.id || el.name || "").replace(/^_systemfield_/, "");
    let label = raw
      .split("\n")
      .map((s) => s.trim())
      .find((s) => /[\p{L}\p{N}]/u.test(s));
    if (file) label = label?.replace(/(\S)\s+(?:choose|upload|attach|browse)(?: a)?(?: file)?$/i, "$1");
    // Workable redraws this box after an upload, but keeps its data-ui name.
    if (file && [fileKey, el.dataset.ui].some((key) => /^(resume|cv)(?:-upload-input)?$/i.test(key || "")))
      label = "Résumé";
    if (file && !visible(el) && !visible(el.labels?.[0]) && !visible(el.parentElement)) continue;
    if (
      !label &&
      /^(firstname|lastname|phone|email|linkedin|github|name|website|mobile|first_name|last_name)$/i.test(
        el.name,
      )
    )
      label = el.name.replace(/(first|last)name/i, "$1 name").replace(/_/g, " ");
    let question = "";
    if (type === "radio" || type === "checkbox") {
      const box = el.closest("fieldset,[role=radiogroup],[role=group],.application-question");
      const titled = (box?.getAttribute("aria-labelledby") || "")
        .split(" ")
        .map((id) => id && document.getElementById(id)?.innerText)
        .filter(Boolean)
        .join(" ");
      const lead = (box?.innerText || "").split("\n").find((s) => /[\p{L}\p{N}]/u.test(s)) || "";
      const options = [...(box?.querySelectorAll("input") || [])].map((o) =>
        o.labels?.[0]?.innerText.trim(),
      );
      question =
        box?.querySelector("legend")?.innerText || titled || (options.includes(lead.trim()) ? "" : lead);
      label = [question, raw].filter(Boolean).join(" · ");
    }
    label = (label || "").replace(/[*✱✳]/g, "").replace(/\s+/g, " ").trim().replace(/:$/, "");
    const required =
      el.required ||
      el.getAttribute("aria-required") === "true" ||
      /required/i.test(el.labels?.[0]?.className || "") ||
      /[✱*]/.test(raw + question);
    if (!label) {
      // Portals add optional helpers, like "Autofill from résumé", with no
      // question of their own. They can stay untouched.
      if (required || (choosing ? el.checked : el.value)) unsupported++;
      continue;
    }
    label = label.slice(0, 300);
    const hasChoice = type === "checkbox" || type === "radio";
    // Styled menus keep the chosen option beside an empty search box.
    const chosen = list ? el.closest('[class*="control"]')?.querySelector('[class*="single-value"]') : null;
    const current = hasChoice
      ? el.checked
      : file
        ? el.files?.[0]?.name || ""
        : (chosen?.innerText.replace(/\s+/g, " ").trim() ?? el.value) || "";
    // A stable name for the control, even when others appear above it.
    const identity = [el.id, el.name, el.autocomplete, hasChoice ? el.value : null, label, type];
    const key = JSON.stringify(identity);
    seen[key] = (seen[key] || 0) + 1;
    const options =
      type === "select-one"
        ? Array.from(el.options)
            .filter((o) => !o.disabled && o.value)
            .slice(0, 300)
            .map((o) => ({ value: o.value, label: o.label.slice(0, 160) }))
        : undefined;
    fields.push({
      n,
      type: list ? "combobox" : type,
      label,
      ...(hasChoice
        ? {
            question: question.replace(/[*✱✳]/g, "").replace(/\s+/g, " ").trim(),
            option: raw.replace(/[*✱✳]/g, "").replace(/\s+/g, " ").trim(),
            group: el.name,
            alone: el.required,
          }
        : {}),
      required,
      current,
      options,
      limit: el.maxLength > 0 ? Math.min(8000, el.maxLength) : 8000,
      identity: [...identity, seen[key]],
    });
  }
  const submit = [...document.querySelectorAll("button,input[type=submit]")].filter(
    (el) =>
      visible(el) &&
      !el.matches(":disabled,[aria-disabled=true]") &&
      /^submit (?:my |your )?application$/i.test((el.innerText || el.value || "").trim()),
  );
  const needsConsent =
    /\bby (?:clicking|selecting|submitting|applying)|\bi (?:agree|certify|acknowledge|consent|accept|authorize)\b|\b(?:terms of (?:service|use)|declaration of accuracy)\b/i.test(
      document.body?.innerText || "",
    );
  return { fields, unsupported, needsConsent, canReview: submit.length === 1 };
}

export function identify(field) {
  return createHash("sha256")
    .update(JSON.stringify([field.identity, field.label, field.type]))
    .digest("base64url")
    .slice(0, 22);
}
const sameGroup = (a, b) => a.type === "radio" && !!b.group && a.group === b.group;
// "Choose all that apply" needs one tick, unless each box is itself required.
const sameList = (a, b) =>
  a.type === "checkbox" && b.type === "checkbox" && !!b.question && a.question === b.question;
const openFields = (raw) =>
  raw.fields.filter(
    (f) =>
      f.required &&
      (f.current === "" || f.current === false) &&
      !(f.type === "radio" && raw.fields.some((o) => sameGroup(o, f) && o.current)) &&
      !(!f.alone && raw.fields.some((o) => sameList(o, f) && o.current)),
  );
// Name every required question that is still open. An optional one can wait.
export function openQuestions(raw) {
  return [...new Set(openFields(raw).map((f) => f.question || f.label))];
}
// Describe those questions so a person can answer them without the live form.
// Identity numbers, passwords and extra files belong on the employer's site.
export function askQuestions(raw) {
  const list = new Map();
  for (const f of openFields(raw)) {
    const key = questionKey(f);
    if (list.has(key)) continue;
    const family = raw.fields.filter((o) => sameGroup(o, f) || sameList(o, f));
    const choices =
      f.type === "radio" || (f.type === "checkbox" && family.length > 1)
        ? family.map((o) => o.option)
        : f.options?.map((o) => o.label);
    const type = reserved.test(key)
      ? "site"
      : f.type === "file"
        ? resume.test(normalized(f.label))
          ? "file"
          : "site"
        : f.type === "checkbox"
          ? family.length > 1
            ? "list"
            : "check"
          : ["radio", "select-one"].includes(f.type)
            ? "choice"
            : ["combobox", "textarea"].includes(f.type)
              ? f.type
              : "text";
    list.set(key, {
      key,
      field: identify(f),
      question: (f.question || f.label).slice(0, 300),
      type,
      ...(["email", "tel", "url", "number"].includes(f.type) ? { input: f.type } : {}),
      ...(choices ? { options: choices.slice(0, 300) } : {}),
      limit: f.limit,
      ...(reusable(f) ? { reusable: true } : {}),
    });
  }
  return [...list.values()].slice(0, 30);
}
export function fieldPlan(raw, profile, completed = new Map()) {
  const fields = [];
  const suggested = new Set();
  for (const field of raw.fields) {
    const label = normalized(field.label);
    const file = field.type === "file";
    if (reserved.test(label) || (file && !resume.test(label))) continue;
    const id = identify(field);
    const filled = field.current !== "" && field.current !== false;
    const settled = field.type === "radio" && raw.fields.some((f) => sameGroup(f, field) && f.current);
    const ready = !filled && !settled && !suggested.has(label) ? suggestion(field, profile) : null;
    if (ready) suggested.add(label);
    fields.push({
      id,
      label: field.label,
      type: field.type,
      required: field.required,
      options: field.options,
      limit: field.limit,
      ...(reusable(field) ? { reusable: field.question || field.label, option: field.option } : {}),
      filled,
      current: field.current,
      suggested: ready || undefined,
      confirmed: completed.has(id) && completed.get(id) === field.current,
    });
  }
  return fields;
}
