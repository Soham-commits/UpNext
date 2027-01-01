// Times each stage of an application on forms made here. Nothing is sent to an
// employer. Usage: node scripts/time-forms.js [applications] [at once]
import { execSync } from "node:child_process";
import { createAgent } from "../server/agent.js";
import { openPortal } from "../server/portal-browser.js";
import { enqueue } from "../server/queue.js";
import { hash, openStore } from "../server/store.js";

const count = Number(process.argv[2]) || 6;
if (process.argv[3]) process.env.UPNEXT_AT_ONCE = process.argv[3];
// How long a typical board takes to return one posting.
const boardDelay = 400;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const id = (n) => "ef1248be-f228-435f-bb88-1d057af6b" + String(n).padStart(3, "0");
const postings = Array.from({ length: count }, (_, n) => ({
  id: id(n),
  text: "Analyst " + (n + 1),
  categories: { location: "Bengaluru, India", commitment: "Full-time" },
  hostedUrl: "https://jobs.lever.co/paytm/" + id(n),
  descriptionPlain: "Offline form used to time each stage.",
  createdAt: Date.now() - n * 60000,
}));
const menu = (name, label, options) => `<div class=field><label id=${name}-l for=${name}>${label}*</label>
<div class=select__control><div class=value></div><input id=${name} role=combobox aria-autocomplete=list aria-labelledby=${name}-l aria-required=true></div>
<div class=menu data-for=${name} hidden>${options.map((o) => `<div role=option>${o}</div>`).join("")}</div></div>`;
// The upload is sent at once and read for a moment, then the site fills the
// phone number by itself, as real forms do.
const html = `<!doctype html><meta charset=utf-8><form>
<label>Full name *<input name=name required></label><label>Email *<input type=email name=email required></label>
<label>Phone *<input type=tel name=phone required></label><label>Résumé *<input type=file name=resume required></label>
<label>LinkedIn<input name=linkedin></label><label>Notice period *<input name=notice required></label>
<label>Expected CTC *<input name=ctc required></label><label>Current company *<input name=company required></label>
${menu("country", "Country", ["India +91", "Indonesia +62"])}${menu("city", "Location (City)", ["Pune, Maharashtra, India", "Pune, Oregon, United States"])}
<fieldset><legend>Will you now or in the future require visa sponsorship? *</legend><label><input type=radio name=visa value=1 required>Yes</label><label><input type=radio name=visa value=2 required>No</label></fieldset>
<button>Submit application</button></form><script>
for (const input of document.querySelectorAll("[role=combobox]")) {
  const list = document.querySelector('[data-for="' + input.id + '"]');
  const show = () => { list.hidden = false; for (const o of list.children) o.hidden = !o.innerText.toLowerCase().includes(input.value.toLowerCase()) };
  input.addEventListener("input", () => setTimeout(show, 80));
  for (const o of list.children) o.addEventListener("click", () => {
    input.parentElement.firstElementChild.innerHTML = '<div class="select__single-value">' + o.innerText + "</div>"; input.value = ""; list.hidden = true;
  });
}
document.querySelector("[type=file]").addEventListener("change", async () => {
  await fetch("/upload", { method: "POST", body: "x" });
  const phone = document.querySelector("[type=tel]"); if (!phone.value) phone.value = "5550011";
});
document.querySelector("form").addEventListener("submit", async (e) => {
  e.preventDefault(); await fetch("/sent", { method: "POST", body: "{}" });
  document.body.innerHTML = "<h1>Thank you for applying!</h1>";
});</script>`;

const spent = {};
const add = (name, ms) => (spent[name] ||= []).push(ms);
const timed = async (name, work) => {
  const from = performance.now();
  try {
    return await work();
  } finally {
    add(name, performance.now() - from);
  }
};
let sent = 0,
  most = 0;
const store = openStore(":memory:");
const agent = createAgent(store, {
  headStart: true,
  openBrowser: async (target, options) => {
    const browser = await timed("open browser", () =>
      openPortal(target, {
        ...options,
        headless: true,
        route: async (route) => {
          const url = route.request().url();
          if (route.request().isNavigationRequest())
            return route.fulfill({ contentType: "text/html", body: html });
          if (url.endsWith("/upload")) await wait(500);
          else if (url.endsWith("/sent")) {
            await wait(300);
            sent++;
          } else return route.abort();
          return route.fulfill({ body: "ok" });
        },
      }),
    );
    let filled, file;
    return {
      ...browser,
      navigate: () => timed("open form", () => browser.navigate()).then(() => (filled = performance.now())),
      async write(field, value, upload) {
        if (!upload) {
          if (file) add("upload résumé", performance.now() - file);
          file = 0;
          return browser.write(field, value);
        }
        file = performance.now();
        return browser.write(field, value, upload);
      },
      submit() {
        add("fill, with upload", performance.now() - filled);
        return timed("submit", () => browser.submit());
      },
    };
  },
});
const readBoard = async (url) => {
  const from = performance.now();
  await wait(boardDelay);
  add("fetch posting", performance.now() - from);
  return postings.find((p) => url.includes(p.id)) || postings;
};
const { blank } = await import("../src/app/domain.js");
const { asJob } = await import("../server/sources.js");
const answers = [
  ["country", "India"],
  ["sponsorship", "No"],
  ["notice", "30 days"],
  ["expected", "8 LPA"],
  ["company", "Orbit Studio"],
].map(([name, answer]) => ({ id: "common-" + name, question: name, answer }));
const person = { name: "Alex Rao", email: "alex@example.test", phone: "5550011", city: "Pune", answers };
const document = { name: "cv.txt", content: Buffer.from("Alex Rao").toString("base64") };
const { key, user } = store.start(blank(person, { role: "", sources: ["lever:paytm"] }), document);
const owner = user.id;
const session = hash(key).slice(0, 24);
const automation = { mode: "submit", document: user.documents[0].id, terms: false, writes: true };
store.save(owner, { ...user.data, automation }, user.version);
const pending = new Set();
const context = {
  ...{ store, agent, readBoard, owner, session },
  background: (work) => {
    const task = work.finally(() => pending.delete(task));
    pending.add(task);
  },
};
const meter = setInterval(() => {
  const kb = execSync("ps -eo rss,args | awk '/chrom/ {n+=$1} END {print n+0}'").toString();
  most = Math.max(most, Number(kb) / 1024);
}, 1000);
const from = performance.now();
for (const posting of postings) {
  const job = store.catalog.seal(asJob(posting, "lever:paytm"));
  const body = { job, mode: "submit", document: automation.document, confirm: true };
  await enqueue({ ...context, body: { ...body, version: store.get(owner).version } });
}
while (pending.size) await Promise.all(pending);
const total = (performance.now() - from) / 1000;
clearInterval(meter);
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
for (const [name, list] of Object.entries(spent))
  console.log(name.padEnd(20), (average(list) / 1000).toFixed(2) + " s");
console.log(
  `${sent} of ${count} sent in ${total.toFixed(1)} s, ${(total / count).toFixed(2)} s each, browsers used up to ${Math.round(most)} MB`,
);
for (const t of store.tasks(owner)) if (t.status !== "confirmed") console.log(t.status, t.message);
agent.close();
await store.close();
