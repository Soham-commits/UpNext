import { readAnswers, contactForm, targetKey } from "./fields.js";
const title = document.querySelector("h1"),
  message = document.getElementById("message"),
  action = document.getElementById("action"),
  choices = document.getElementById("choices"),
  clear = document.getElementById("clear");
const labels = {
  name: "Full name",
  email: "Email",
  phone: "Phone",
  linkedin: "LinkedIn",
  github: "GitHub",
  website: "Website",
  first: "First name",
  last: "Last name",
};
const forget = () => chrome.storage.session.remove("handoff");
const runIn = async (tabId, func, ...args) =>
  (await chrome.scripting.executeScript({ target: { tabId }, func, args }))[0].result;
// The extension stores no contact values. Only the original, still open
// application can supply the chosen fields, including at the final click.
async function selectedPacket(handoff) {
  const current = (await chrome.storage.session.get("handoff")).handoff;
  if (!handoff.id || current?.id !== handoff.id || handoff.until <= Date.now()) return null;
  try {
    const packet = await runIn(handoff.sourceId, readAnswers, {
      expectedForm: handoff.formId,
      allowed: handoff.names,
    });
    if (!packet || targetKey(packet.url) !== handoff.key) return null;
    const parts = packet.fields.name?.split(/\s+/);
    if (parts?.length >= 2) {
      packet.fields.first = parts[0];
      packet.fields.last = parts.slice(1).join(" ");
    }
    return packet;
  } catch {
    // The source tab may have closed, navigated away or lost activeTab access.
    return null;
  }
}
function say(heading, text) {
  title.textContent = heading;
  message.textContent = text;
  choices.replaceChildren();
  action.hidden = true;
}
function choose(fields, label, next) {
  const items = Object.entries(fields).filter(([k, v]) => labels[k] && v);
  if (!items.length)
    return say(
      "No matching fields",
      "Check that the application form is open and your details are saved in UpNext. Fill any remaining fields yourself.",
    );
  for (const [key, value] of items) {
    const box = document.createElement("input"),
      row = document.createElement("label"),
      text = document.createElement("span"),
      caption = document.createElement("small");
    box.type = "checkbox";
    box.value = key;
    box.checked = true;
    box.onchange = () => (action.disabled = !choices.querySelector("input:checked"));
    caption.textContent = labels[key];
    text.append(caption, document.createTextNode(value));
    row.append(box, text);
    choices.append(row);
  }
  action.textContent = label;
  action.hidden = false;
  action.onclick = async () => {
    action.disabled = true;
    const selected = Object.fromEntries(
      [...choices.querySelectorAll("input:checked")].map((box) => [box.value, fields[box.value]]),
    );
    try {
      await next(selected);
    } catch {
      say("Try again", "Reopen the helper on your application tab.");
    }
  };
}
async function start() {
  let { handoff } = await chrome.storage.session.get("handoff");
  if (handoff && (!handoff.formId || handoff.until <= Date.now())) {
    await forget();
    handoff = null;
  }
  clear.hidden = !handoff;
  clear.onclick = async () => {
    await forget();
    clear.hidden = true;
    say("Details cleared", "Return to a prepared application in UpNext to start again.");
  };
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const u = new URL(tab.url);
  const run = (func, ...args) => runIn(tab.id, func, ...args);
  if (
    (u.protocol === "https:" || ["localhost", "127.0.0.1"].includes(u.hostname)) &&
    u.pathname === "/app/" &&
    u.hash.startsWith("#apply/")
  ) {
    const packet = await run(readAnswers);
    const key = targetKey(packet?.url);
    if (!key)
      return say("Use a supported posting", "Open a Greenhouse, Lever or Ashby application in UpNext.");
    const url = new URL(packet.url);
    say(
      packet.role,
      `${packet.company} · ${url.hostname}. Choose details and keep the UpNext draft open. Review them on the form within 10 minutes.`,
    );
    return choose(packet.fields, "Open employer’s site →", async (fields) => {
      const target = await chrome.tabs.create({ url: url.href, active: false });
      const until = Date.now() + 600000;
      await chrome.storage.session.set({
        handoff: {
          id: crypto.randomUUID(),
          sourceId: tab.id,
          formId: packet.formId,
          names: Object.keys(fields),
          key,
          tabId: target.id,
          until,
        },
      });
      await chrome.alarms.create("expire", { when: until });
      await chrome.tabs.update(target.id, { active: true });
      window.close();
    });
  }
  if (!handoff || handoff.tabId !== tab.id || handoff.key !== targetKey(tab.url)) {
    return say(
      "Open a prepared role",
      "In UpNext, choose Prepare application for a supported job. Open this helper there, then again on the same employer form.",
    );
  }
  const path = u.origin + u.pathname;
  const { available, error } = await run(contactForm, { expected: path });
  if (error) return say("Check the tab", error);
  const ended = () => say("Transfer ended", "Reopen the draft in UpNext and choose the details to share.");
  const packet = await selectedPacket(handoff);
  if (!packet) return ended();
  say(
    packet.role,
    `Review contact details for ${packet.company}. Only selected, empty fields will be filled. You submit the form yourself.`,
  );
  return choose(
    Object.fromEntries(available.map((key) => [key, packet.fields[key]])),
    "Fill selected fields",
    async (selected) => {
      const fresh = await selectedPacket(handoff);
      if (!fresh || Object.entries(selected).some(([key, value]) => fresh.fields[key] !== value))
        return ended();
      const result = await run(contactForm, { expected: path, values: selected });
      await forget();
      clear.hidden = true;
      if (result.error) return say("Check the tab", result.error);
      say(
        `Filled ${result.available.length} fields`,
        "Check each answer and complete the remaining fields. Nothing has been submitted.",
      );
    },
  );
}
start().catch(() =>
  say("Open an application", "Start on a prepared Greenhouse, Lever or Ashby application in UpNext."),
);
