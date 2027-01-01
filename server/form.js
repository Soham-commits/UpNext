import { createHash } from "node:crypto";
import { commonAnswer, days, normalized, trim } from "../src/app/domain.js";

const contacts = new Map([
  ["name", "name"],
  ["full name", "name"],
  ["legal name", "name"],
  ["legal full name", "name"],
  ["what is your full name", "name"],
  ["what s your preferred first name", "first"],
  ["what is your preferred first name", "first"],
  ["full legal name", "name"],
  ["candidate name", "name"],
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
// Other ways of asking where someone lives now.
const home =
  /^(?:please (?:mention|share|enter|specify) )?(?:what is )?(?:your )?(?:current )?(?:city|location|place) (?:city |district |and |or )?(?:state|city|district)$|^(?:what is |please (?:mention|share|enter) )(?:your )?(?:current )?(?:city|location)$|^(?:where|which city) (?:are|do) you (?:currently )?(?:based|located|live|living|reside|residing)(?: in| at| currently)?$/;
const contactFor = (label) => contacts.get(label) || (home.test(label) ? "city" : undefined);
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
// "No, I have never worked here" is the same answer as "No".
const affirms =
  /^(?:yes|i have (?!not\b|never\b)|i (?:agree|accept|acknowledge|consent|confirm)|agree|accept|acknowledge|confirm|i have read)\b/;
const denies = /^(?:no\b|i have never\b|never\b|i do(?: not|n t)\b|i don t\b|i have not\b)/;
export function sameChoice(options, answer) {
  const wanted = normalized(answer);
  const exact = options.filter((o) => normalized(o) === wanted);
  if (exact.length) return exact[0];
  const rule = { yes: affirms, no: denies }[wanted];
  // An option that adds a fact or a condition is a different answer.
  const more = /\b(?:but|if|already|based|live|living|located|only|with|without|except|after)\b/;
  const near = rule ? options.filter((o) => rule.test(normalized(o))) : [];
  if (near.some((o) => more.test(normalized(o)))) return;
  return near.length === 1 ? near[0] : undefined;
}
// "Immediate" belongs under "<15 Days", and 2 years under "1-3 Yrs".
function bracket(options, answer) {
  const size = { d: 1, w: 7, m: 30, y: 1 };
  const own = /^\d+(?:\.\d+)?$/.test(answer) ? Number(answer) : days(answer);
  if (!Number.isFinite(own)) return;
  const fits = options.filter((option) => {
    const text = trim(option).toLowerCase().replace(/[–—]/g, "-");
    if (own === 0 && /^immediate/.test(text)) return true;
    const found =
      /^(<|less than |under |more than |over |>)?\s*(\d+)\s*(?:(?:-|to)\s*(\d+))?\s*(\+)?\s*(?:(d|w|m|y)[a-z]*\.?)?\s*(\+|or more)?$/.exec(
        text,
      );
    if (!found) return false;
    const [, sign = "", low, high, plus, unit, more] = found;
    const [from, to] = [low, high ?? low].map((n) => n * (size[unit] || 1));
    if (/^(?:<|less|under)/.test(sign)) return own < from;
    if (/^(?:>|more|over)/.test(sign)) return own > from;
    return own >= from && (plus || more ? true : own <= to);
  });
  return fits.length === 1 ? fits[0] : undefined;
}
function pick(field, answer) {
  const wanted = normalized(answer);
  if (field.type === "combobox") return { value: trim(answer), text: trim(answer) };
  if (field.type === "radio") {
    const same = field.choices?.length
      ? (sameChoice(field.choices, answer) ?? bracket(field.choices, answer))
      : field.option;
    return same === field.option && (field.choices?.length || normalized(same) === wanted)
      ? { value: true, text: trim(field.option) }
      : undefined;
  }
  const labels = field.options?.map((o) => o.label) || [];
  const label = sameChoice(labels, answer) ?? bracket(labels, answer);
  const found = field.options?.filter((o) => o.label === label);
  return found?.length === 1 ? { value: found[0].value, text: found[0].label } : undefined;
}
export const reusable = (field) => {
  const label = normalized(field.question || field.label);
  return (
    !!label &&
    !["file", "checkbox"].includes(field.type) &&
    (field.type !== "radio" || !!field.question) &&
    !contactFor(label) &&
    !reserved.test(label) &&
    !choice.test(label)
  );
};

export const questionKey = (field) => normalized(field.question || field.label);
// Some forms use a pair of tick boxes for a plain Yes or No.
const yesOrNo = (field) =>
  field.type === "checkbox" &&
  !!field.question &&
  field.choices?.length === 2 &&
  /^yes\b/i.test(field.choices[0]) &&
  /^no\b/i.test(field.choices[1]);
export function suggestion(field, profile) {
  const asked = (field.question || field.label).replace(
    /\((?:strongly )?(?:preferred|required|optional)\)/gi,
    "",
  );
  const label = normalized(asked);
  if (!label || (reserved.test(label) && !field.code)) return;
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
  if (yesOrNo(field)) field = { ...field, type: "radio" };
  if (field.type === "checkbox")
    return profile.terms && field.required && terms.test(normalized(field.label))
      ? { source: "Accepted terms", value: true, text: "Accept" }
      : undefined;
  if (profile.terms && field.required && picks.includes(field.type) && terms.test(label)) {
    const found = pick(field, "Yes");
    if (found) return { source: "Accepted terms", ...found };
  }
  const common = commonAnswer(asked, profile, {
    number: field.type === "number" || field.numeric,
    required: field.required,
  });
  if (picks.includes(field.type) || (common && ["text", "textarea", "number"].includes(field.type))) {
    const city = field.type === "combobox" && contactFor(label) === "city" && trim(profile.city);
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
  // Some sites guess an address from where the browser runs.
  if (label === "address" && field.required && trim(profile.city)) {
    const country = commonAnswer("Country", profile);
    return { source: "Profile", value: [trim(profile.city), country].filter(Boolean).join(", ") };
  }
  const contact = contactFor(label);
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
  // The words above a group of choices, when nothing in the page links them.
  const above = (el) => {
    const group = [...document.getElementsByName(el.name)];
    if (group.length < 2) return "";
    for (let box = el.parentElement, i = 0; box && box !== document.body && i < 8; i++) {
      const inside = [...box.querySelectorAll("input:not([type=hidden]), textarea, select")];
      if (inside.some((other) => !group.includes(other))) return "";
      if (group.every((one) => inside.includes(one))) {
        const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const { data, parentElement: parent } = walk.currentNode;
          if (parent.closest("script,style,button")) continue;
          if (group.some((one) => [...(one.labels || [])].some((l) => l.contains(parent)))) continue;
          if (/[\p{L}\p{N}]/u.test(data)) return parent.innerText || data;
        }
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
    // A code sent by email is typed into a row of one-letter boxes.
    const row =
      type === "text" && el.maxLength === 1
        ? [...el.parentElement.querySelectorAll("input")].filter((o) => o.maxLength === 1)
        : [];
    const code = row.length > 3;
    if (code && row[0] !== el) continue;
    const file = type === "file";
    const list =
      el.getAttribute("role") === "combobox" ||
      el.getAttribute("aria-autocomplete") === "list" ||
      el.matches(".location-input");
    const choosing = type === "checkbox" || type === "radio";
    // A styled menu turns its search box transparent once an option is chosen.
    // A styled choice hides the control and shows only its label.
    const styled = choosing && visible(el.labels?.[0]);
    if (!file && !visible(el) && !styled && !(list && visible(el.closest('[class*="control"]')))) continue;
    const by = (el.getAttribute("aria-labelledby") || "")
      .split(" ")
      .map((id) => document.getElementById(id)?.innerText)
      .filter(Boolean)
      .join(" ");
    const named = el.getAttribute("aria-label") || by || el.labels?.[0]?.innerText || "";
    const block = el.closest(".application-question")?.innerText || "";
    const raw = named.trim() || choosing ? named : block || (file ? "" : beside(el));
    const fileKey = (el.id || el.name || "").replace(/^_systemfield_/, "");
    let label = raw
      .split("\n")
      .map((s) => s.trim())
      .find((s) => /[\p{L}\p{N}]/u.test(s));
    if (code) label = "Security code the employer emailed you";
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
      if (!question && el.name) question = above(el);
      label = [question, raw].filter(Boolean).join(" · ");
    }
    label = (label || "").replace(/[*✱✳]/g, "").replace(/\s+/g, " ").trim().replace(/:$/, "");
    const required =
      el.required ||
      el.getAttribute("aria-required") === "true" ||
      (file && !!el.closest('.file-upload[aria-required="true"]')) ||
      /required/i.test(el.labels?.[0]?.className || "") ||
      /[✱*]/.test(raw + question);
    if (!label) {
      // Portals add optional helpers, like "Autofill from résumé", with no
      // question of their own. They can stay untouched.
      if (required || (choosing ? el.checked : el.value)) unsupported++;
      continue;
    }
    label = label.slice(0, 1500);
    const hasChoice = type === "checkbox" || type === "radio";
    // Styled menus keep the chosen option beside an empty search box.
    const chosen = list ? el.closest('[class*="control"]')?.querySelector('[class*="single-value"]') : null;
    const current = code
      ? row.map((o) => o.value).join("")
      : hasChoice
        ? el.checked
        : file
          ? el.files?.[0]?.name || ""
          : type === "tel" && /^\+\d{1,4}$/.test(el.value.trim())
            ? "" // Only a dialling code, so the number is still missing.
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
      ...(code ? { code: true } : {}),
      ...(!["number", "tel"].includes(type) && /^(?:numeric|decimal|tel)$/.test(el.inputMode)
        ? { numeric: true }
        : {}),
      n,
      type: list ? "combobox" : type,
      label,
      ...(hasChoice
        ? {
            question: question.replace(/[*✱✳]/g, "").replace(/\s+/g, " ").trim(),
            option: raw.replace(/[*✱✳]/g, "").replace(/\s+/g, " ").trim(),
            group: el.name,
            ...(el.name && document.getElementsByName(el.name).length > 1
              ? {
                  choices: [...document.getElementsByName(el.name)].map((o) =>
                    (o.labels?.[0]?.innerText || "").replace(/[*✱✳]/g, "").replace(/\s+/g, " ").trim(),
                  ),
                }
              : {}),
            alone: el.required,
          }
        : {}),
      required,
      current,
      options,
      limit: code ? row.length : el.maxLength > 0 ? Math.min(8000, el.maxLength) : 8000,
      identity: [...identity, seen[key]],
    });
  }
  // Greenhouse swaps its upload box for a progress bar, then for the file's name.
  let uploading = false;
  for (const box of document.querySelectorAll(".file-upload")) {
    const id = (box.getAttribute("aria-labelledby") || "").replace(/^upload-label-/, "");
    if (!/^(?:resume|cv)$/i.test(id) || box.querySelector("input[type=file]")) continue;
    const current = box.querySelector(".file-upload__filename")?.innerText.trim() || "";
    if (!current) uploading = true;
    const next = fields.findIndex(
      (f) => box.compareDocumentPosition(all[f.n]) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    fields.splice(next < 0 ? fields.length : next, 0, {
      n: -1,
      type: "file",
      label: "Résumé",
      required: box.getAttribute("aria-required") === "true",
      current,
      uploading: !current,
      limit: 8000,
      identity: [id, "", "", null, "Résumé", "file", 1],
    });
  }
  // A plain "Send" only counts on the form that asks for an email address.
  const submit = [...document.querySelectorAll("button,input[type=submit]")].flatMap((el, at) => {
    const words = (el.innerText || el.value || "").trim();
    return visible(el) &&
      !el.matches(":disabled,[aria-disabled=true]") &&
      (/^(?:submit|send) (?:my |your )?application$/i.test(words) ||
        (/^(?:submit|send|apply)$/i.test(words) &&
          el.type === "submit" &&
          !!el.form?.querySelector('input[type="email"]')))
      ? [at]
      : [];
  });
  const needsConsent =
    /\bby (?:clicking|selecting|submitting|applying)|\bi (?:agree|certify|acknowledge|consent|accept|authorize)\b|\b(?:terms of (?:service|use)|declaration of accuracy)\b/i.test(
      document.body?.innerText || "",
    );
  return {
    fields,
    unsupported,
    needsConsent,
    canReview: submit.length === 1 && !uploading,
    submitAt: submit[0],
  };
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
export const openFields = (raw) =>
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
    const type =
      reserved.test(key) && !f.code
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
      question: (f.question || f.label).slice(0, 1500),
      type,
      ...(["email", "tel", "url", "number"].includes(f.type) ? { input: f.type } : {}),
      ...(choices ? { options: choices.slice(0, 300) } : {}),
      limit: f.limit,
      ...(reusable(f) && !f.code ? { reusable: true } : {}),
    });
  }
  return [...list.values()].slice(0, 30);
}
const digits = (s) => String(s).replace(/\D/g, "");
const address = (s) =>
  trim(s)
    .replace(/^https?:\/\/(?:www\.)?|\/$/gi, "")
    .toLowerCase();
// Whether what is on the page already says what we would have written.
export function agrees(field, want, profile) {
  const now = field.current;
  if (["select-one", "radio", "checkbox"].includes(field.type)) return now === want.value;
  if (field.type === "email" || want.value.includes("@"))
    return trim(now).toLowerCase() === trim(want.value).toLowerCase();
  const [a, b] = [normalized(now), normalized(want.value)];
  if ((a && a === b) || address(now) === address(want.value)) return true;
  if (field.type === "tel")
    return digits(now).length >= 8 && digits(want.value).endsWith(digits(now).slice(-10));
  if (field.type !== "combobox") return false;
  // "Pune, Maharashtra, India" for Pune, or "+91" beside a phone number.
  const place = normalized(trim(want.value).split(",")[0]);
  if (/^\+\d/.test(now)) return !!profile?.phone && digits(profile.phone).startsWith(digits(now));
  return !!place && (a + " ").startsWith(place + " ");
}
export const typed = ["text", "email", "tel", "url", "textarea", "number"];
// Employer sites fill in guesses from the résumé or the browser's location.
// Nobody checked those: keep the ones that match the profile, correct the rest,
// and empty what the profile says nothing about. A required field that came with
// the page already filled is the employer's own default, so it stays.
export function guesses(raw, profile, completed, original = new Map()) {
  return raw.fields.flatMap((field) => {
    const id = identify(field);
    if (!field.current || completed.has(id) || ![...typed, "combobox", "select-one"].includes(field.type))
      return [];
    const want = suggestion(field, profile);
    if (want)
      return [{ id, field, ...(agrees(field, want, profile) ? { right: true } : { value: want.value }) }];
    const guessed = !field.required || original.get(id) !== field.current;
    return guessed && typed.includes(field.type) ? [{ id, field, value: "" }] : [];
  });
}
export function fieldPlan(raw, profile, completed = new Map()) {
  const fields = [];
  const suggested = new Set();
  for (const field of raw.fields) {
    const label = normalized(field.label);
    const file = field.type === "file";
    if ((reserved.test(label) && !field.code) || (file && !resume.test(label))) continue;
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
