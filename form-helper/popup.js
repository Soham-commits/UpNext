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
  if (handoff?.until <= Date.now()) {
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
  const run = async (func, ...args) =>
    (await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args }))[0].result;
  if (
    (u.protocol === "https:" || ["localhost", "127.0.0.1"].includes(u.hostname)) &&
    u.pathname === "/app/" &&
    u.hash.startsWith("#apply/")
  ) {
    const packet = await run(readAnswers);
    const key = targetKey(packet?.url);
    if (!key) return say("Use a supported posting", "Open a Greenhouse or Lever application in UpNext.");
    const url = new URL(packet.url);
    say(
      packet.role,
      `${packet.company} · ${url.hostname}. Choose details to bring over. They expire in 10 minutes. You’ll review them again on the form.`,
    );
    return choose(packet.fields, "Open employer’s site →", async (fields) => {
      const target = await chrome.tabs.create({ url: url.href, active: false });
      const until = Date.now() + 600000;
      await chrome.storage.session.set({
        handoff: { fields, key, tabId: target.id, until, role: packet.role, company: packet.company },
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
  const { available, error } = await run(contactForm, path, null);
  if (error) return say("Check the tab", error);
  const values = { ...handoff.fields };
  const parts = values.name?.split(/\s+/);
  if (parts?.length >= 2) {
    values.first = parts[0];
    values.last = parts.slice(1).join(" ");
  }
  say(
    handoff.role,
    `Review contact details for ${handoff.company}. Only selected, empty fields will be filled. You submit the form yourself.`,
  );
  return choose(
    Object.fromEntries(available.map((key) => [key, values[key]])),
    "Fill selected fields",
    async (selected) => {
      const fresh = (await chrome.storage.session.get("handoff")).handoff;
      if (!fresh || fresh.tabId !== tab.id || fresh.until !== handoff.until || fresh.until <= Date.now())
        return say("Details expired", "Start again in UpNext.");
      const result = await run(contactForm, path, selected);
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
  say("Open an application", "Start on a prepared Greenhouse or Lever application in UpNext."),
);
