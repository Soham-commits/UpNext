import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createSite } from "../server/site.js";
import { openPortal } from "../server/portal-browser.js";

// Swipe through real cards while real forms fill behind them. Every form is
// this HTML and every request it makes is answered here, never by an employer.
const id = (n) => `ef1248be-f228-435f-bb88-1d057af6bc0${n}`;
const extras = {
  1: `<label>Why this team? *<textarea name="why" required></textarea></label>
<label>Notice period in weeks *<select name="notice" required><option value="">Select</option><option>None</option><option>Four</option></select></label>`,
  2: `<label>What interests you about this role? *<textarea name="why" required></textarea></label>`,
  3: `<label>Favourite book *<input name="book" required></label>`,
};
const titles = ["Analyst", "Designer", "Recruiter", "Accountant", "Buyer", "Planner"];
const postings = titles.map((title, n) => ({
  id: id(n),
  text: title,
  categories: { location: "Bengaluru, India", commitment: "Full-time" },
  hostedUrl: "https://jobs.lever.co/paytm/" + id(n),
  descriptionPlain: "Offline application form test for the " + title + " role.",
  createdAt: Date.now() - n * 60000,
}));
// Workable redraws its upload box, and for a moment the box has no name.
const resume = (n) =>
  n === 0
    ? `<b id="a_label">Resume</b><div id=drop><span id=more>Choose file</span><input id=input_files_a data-ui=resume aria-labelledby="a_label more" aria-required=true type=file name=resume></div>
<script>document.querySelector("#input_files_a").addEventListener("change",(e)=>{
 e.target.setAttribute("aria-labelledby","gone_label more");document.querySelector("#more").innerText="Replace file";
});</script>`
    : `<label>Résumé *<input required type=file name=resume></label>`;
const html = (n) => `<!DOCTYPE html><html lang="en"><meta charset="utf-8">
<style>body{font:17px system-ui}input,textarea,select{display:block;font:inherit;margin:6px 0 20px}</style>
<form><h1>${titles[n]}</h1>
<label>Full name *<input required name="name"></label>
<label>Email *<input required type=email name=email></label>
${resume(n)}
${extras[n] || ""}
<button type=submit>Submit application</button></form>
<script>document.querySelector("form").addEventListener("submit",(e)=>{
 e.preventDefault();
 const sent=Object.fromEntries([...document.querySelectorAll("input,select,textarea")].map((i)=>[i.name,i.type==="file"?i.files[0]?.name:i.value]));
 fetch("/sent",{method:"POST",body:JSON.stringify({n:${n},...sent})});
 document.body.innerHTML="<h1>Thank you for applying!</h1>";
});</script></html>`;
const headers = { "x-upnext": "workspace", "content-type": "application/json" };
const output = process.env.UPNEXT_QA_DIR;

for (const width of [1440, 390])
  test(
    "swiping never waits, and a stuck form asks, resumes and submits once at " + width + "px",
    {
      timeout: 120000,
    },
    async (t) => {
      const sent = [],
        errors = [];
      const { server, api } = createSite({
        directory: ":memory:",
        clock: false,
        readBoard: async (url) => {
          const one = postings.find((p) => url.includes("/postings/paytm/" + p.id));
          return (
            one ||
            (url.includes("/postings/paytm?")
              ? postings
              : url.includes("lever.co")
                ? []
                : { jobs: [], content: [] })
          );
        },
        openBrowser: (target, opts) =>
          openPortal(target, {
            ...opts,
            headless: true,
            route: async (route) => {
              const url = route.request().url();
              const n = postings.findIndex((p) => url === p.hostedUrl + "/apply");
              if (n >= 0) return route.fulfill({ contentType: "text/html", body: html(n) });
              if (url.endsWith("/sent")) {
                sent.push(route.request().postDataJSON());
                return route.fulfill({ body: "ok" });
              }
              return route.abort();
            },
          }),
      });
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      t.after(() => {
        api.close();
        server.close();
      });
      const origin = "http://127.0.0.1:" + server.address().port;
      const browser = await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" });
      t.after(() => browser.close());
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(25000);
      page.on("pageerror", (e) => errors.push(e.message));
      const shot = async (name) => {
        assert.ok(
          await page.evaluate(() => document.body.scrollWidth <= innerWidth),
          "no horizontal scroll",
        );
        if (!output) return;
        await mkdir(output, { recursive: true });
        await page.screenshot({ path: join(output, `takeover-${width}-${name}.png`) });
      };
      t.after(() =>
        output
          ? page.screenshot({ path: join(output, `takeover-${width}-last.png`) }).catch(() => {})
          : null,
      );
      const credentials = { username: "swiper", password: "Private offline test profile" };
      const registered = await page.request.post(origin + "/api/start", {
        headers,
        data: {
          ...credentials,
          data: {
            prefs: { role: "", sources: ["lever:paytm"] },
            profile: {
              name: "Alex Rao",
              email: "alex@example.test",
              phone: "5550011",
              answers: [],
              summary: "I spent three years running events. I like clear plans.",
              skills: "Planning",
            },
          },
          document: { name: "offline.txt", content: Buffer.from("Résumé").toString("base64") },
        },
      });
      assert.equal(registered.status(), 200);
      const button = (name) => page.getByRole("button", { name, exact: true });
      const modal = page.getByRole("dialog");
      await page.goto(origin + "/app/#jobs");
      await button("Sign in").first().click();
      await modal.getByLabel("Username", { exact: true }).fill(credentials.username);
      await modal.getByLabel("Passphrase", { exact: true }).fill(credentials.password);
      await modal.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.locator(".shell:not(.guest)").waitFor();
      await page.getByRole("button", { name: /^Swipe settings/ }).click();
      await page
        .getByRole("button", { name: /^Auto apply/ })
        .last()
        .click();
      await modal.getByRole("checkbox", { name: /may share my contact details/ }).check();
      await modal.getByRole("button", { name: "Enable auto apply", exact: true }).click();
      await page.getByRole("button", { name: /Auto apply on/ }).waitFor();

      // Six quick swipes: none is refused and none waits for a form.
      const front = page.locator('.swipe-card[data-depth="0"] .role-name');
      const seen = [];
      for (let i = 0; i < 6; i++) {
        const title = await front.innerText();
        seen.push(title);
        await page.keyboard.press("ArrowRight");
        if (i < 5)
          await page.waitForFunction(
            (t) => document.querySelector('.swipe-card[data-depth="0"] .role-name')?.innerText !== t,
            title,
          );
      }
      assert.deepEqual([...seen].sort(), [...titles].sort());

      // The first stuck form asks for exactly what it is missing.
      await modal.getByText("Take over at Paytm").waitFor();
      const answerOne = async (first) => {
        const title = await modal.locator(".takeover-role strong").innerText();
        if (title === "Designer") {
          // UpNext wrote the open answer itself and only asks for the fact.
          assert.equal(await modal.getByLabel("Why this team?").count(), 0);
          await modal.getByLabel("Notice period in weeks").selectOption("Four");
        } else {
          assert.equal(title, "Accountant");
          if (first) await shot("text");
          await modal.getByLabel("Favourite book").fill("Middlemarch");
        }
        await shot(title.toLowerCase());
        await modal.getByRole("button", { name: "Give control back", exact: true }).click();
        await page.waitForFunction(
          (t) => document.querySelector("dialog[open] .takeover-role strong")?.innerText !== t,
          title,
        );
        return title;
      };
      if (width === 1440) {
        // Everything paused can be tried again at once, without resending.
        const stuck = page.getByText(/^2 paused applications$/);
        await page.getByRole("button", { name: "Close", exact: true }).click();
        await modal.getByText("Take over at Paytm").waitFor();
        await page.getByRole("button", { name: "Close", exact: true }).click();
        await page.goto(origin + "/app/#notifications");
        await stuck.waitFor();
        await shot("paused");
        await button("Try all again").click();
        await page.getByText("UpNext is trying 2 applications again.").waitFor();
        await page.goto(origin + "/app/#jobs");
        await modal.getByText("Take over at Paytm").waitFor();
      }
      // The popup sits in the middle of the working area, beside the sidebar.
      const place = await page.evaluate(() => {
        const box = document.querySelector("dialog[open]").getBoundingClientRect();
        const main = document.querySelector("main").getBoundingClientRect();
        return Math.abs(box.left + box.right - main.left - main.right) / 2;
      });
      assert.ok(place <= 12, "off centre by " + place);
      const one = await answerOne(true);
      await modal.getByText("Take over at Paytm").waitFor();
      const two = await answerOne(false);
      assert.notEqual(one, two);
      for (let i = 0; sent.length < 6 && i < 200; i++) await page.waitForTimeout(150);
      assert.deepEqual(sent.map((s) => s.n).sort(), [0, 1, 2, 3, 4, 5]);
      assert.equal(sent.find((s) => s.n === 1).why.includes("I spent three years running events."), true);
      assert.match(sent.find((s) => s.n === 2).why, /three years running events/);
      assert.equal(sent.find((s) => s.n === 1).notice, "Four");
      assert.equal(sent.find((s) => s.n === 3).book, "Middlemarch");
      assert.ok(sent.every((s) => s.resume === "offline.txt" && s.email === "alex@example.test"));

      // Confirmed applications reach the tracker without another tap.
      await page.goto(origin + "/app/#tracker");
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll("main select")].filter((s) => s.value === "Applied").length >= 6,
      );
      await page.waitForTimeout(3500);
      await shot("tracker");
      assert.equal(sent.length, 6);
      assert.deepEqual(errors, []);
    },
  );

test("someone can take over the live page, finish it and hand it back", { timeout: 90000 }, async (t) => {
  const sent = [],
    errors = [];
  const { server, api } = createSite({
    directory: ":memory:",
    clock: false,
    readBoard: async (url) =>
      url.includes(postings[3].id) ? postings[3] : url.includes("paytm?") ? [postings[3]] : [],
    openBrowser: (target, opts) =>
      openPortal(target, {
        ...opts,
        headless: true,
        route: async (route) => {
          if (route.request().url().endsWith("/sent")) {
            sent.push(route.request().postDataJSON());
            return route.fulfill({ body: "ok" });
          }
          return route.request().isNavigationRequest()
            ? route.fulfill({ contentType: "text/html", body: html(3) })
            : route.abort();
        },
      }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    api.close();
    server.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(() => (output ? page.screenshot({ path: join(output, "live-last.png") }).catch(() => {}) : null));
  const credentials = { username: "driver", password: "Private offline test profile" };
  await page.request.post(origin + "/api/start", {
    headers,
    data: {
      ...credentials,
      data: {
        prefs: { role: "", sources: ["lever:paytm"] },
        profile: { name: "Alex Rao", email: "alex@example.test", answers: [] },
      },
      document: { name: "offline.txt", content: Buffer.from("Résumé").toString("base64") },
    },
  });
  const modal = page.getByRole("dialog");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(origin + "/app/#jobs");
  await button("Sign in").first().click();
  await modal.getByLabel("Username", { exact: true }).fill(credentials.username);
  await modal.getByLabel("Passphrase", { exact: true }).fill(credentials.password);
  await modal.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".shell:not(.guest)").waitFor();
  await page.getByRole("button", { name: /^Swipe settings/ }).click();
  await page
    .getByRole("button", { name: /^Auto apply/ })
    .last()
    .click();
  await modal.getByRole("checkbox", { name: /may share my contact details/ }).check();
  await modal.getByRole("button", { name: "Enable auto apply", exact: true }).click();
  await page.getByRole("button", { name: /Auto apply on/ }).waitFor();
  await page.locator(".apply-role").click();
  await modal.getByText("Take over at Paytm").waitFor();

  // Later keeps it one tap away and doesn't ask again.
  await button("Later").click();
  await modal.waitFor({ state: "hidden" });
  await page.waitForTimeout(1500);
  assert.equal(await modal.count(), 0);
  await button("1 needs you").click();
  await button("See the whole form").click();
  await page.locator(".portal-window img").waitFor();
  await page.getByText("You’re in control").waitFor();
  await page.locator(".agent-live").getByText("Favourite book").click();
  await page.getByRole("dialog").last().getByRole("textbox").fill("Persuasion");
  await button("Update form").click();
  await page.locator(".agent-live").getByText("Persuasion", { exact: true }).waitFor();
  if (output) await page.screenshot({ path: join(output, "live-control.png") });
  await button("Give control back").click();
  await page.locator("dialog[open]").waitFor({ state: "hidden" });
  for (let i = 0; !sent.length && i < 100; i++) await page.waitForTimeout(150);
  await page.waitForTimeout(1500);
  assert.deepEqual(
    sent.map((s) => s.book),
    ["Persuasion"],
  );
  assert.deepEqual(errors, []);
});

for (const width of [1440, 390])
  test("a routine finds a job and applies by itself at " + width + "px", { timeout: 90000 }, async (t) => {
    const sent = [],
      errors = [];
    const { server, api } = createSite({
      directory: ":memory:",
      clock: false,
      readBoard: async (url) =>
        url.includes(postings[0].id) ? postings[0] : url.includes("paytm?") ? [postings[0]] : [],
      openBrowser: (target, opts) =>
        openPortal(target, {
          ...opts,
          headless: true,
          route: async (route) => {
            if (route.request().url().endsWith("/sent")) {
              sent.push(route.request().postDataJSON());
              return route.fulfill({ body: "ok" });
            }
            return route.request().isNavigationRequest()
              ? route.fulfill({ contentType: "text/html", body: html(0) })
              : route.abort();
          },
        }),
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => {
      api.close();
      server.close();
    });
    const origin = "http://127.0.0.1:" + server.address().port;
    const browser = await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(20000);
    page.on("pageerror", (e) => errors.push(e.message));
    t.after(() =>
      output
        ? page.screenshot({ path: join(output, "routine-last-" + width + ".png") }).catch(() => {})
        : null,
    );
    const credentials = { username: "sleeper", password: "Private offline test profile" };
    await page.request.post(origin + "/api/start", {
      headers,
      data: {
        ...credentials,
        data: {
          prefs: { role: "", sources: ["lever:paytm"] },
          profile: { name: "Alex Rao", email: "alex@example.test", answers: [] },
        },
        document: { name: "offline.txt", content: Buffer.from("Résumé").toString("base64") },
      },
    });
    const modal = page.getByRole("dialog");
    const button = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(origin + "/app/#jobs");
    await button("Sign in").first().click();
    await modal.getByLabel("Username", { exact: true }).fill(credentials.username);
    await modal.getByLabel("Passphrase", { exact: true }).fill(credentials.password);
    await modal.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.locator(".shell:not(.guest)").waitFor();
    await page.goto(origin + "/app/#routines");
    await button("New routine").click();
    await modal.getByLabel("Routine name", { exact: true }).fill("Apply every morning");
    await modal.getByLabel("Action", { exact: true }).selectOption("apply");
    await button("Save routine").click();
    await modal.getByText("Turn on Auto apply first.").waitFor();
    if (output) await page.screenshot({ path: join(output, `routine-off-${width}.png`) });
    await button("Turn on Auto apply").click();
    await modal.getByRole("checkbox", { name: /may share my contact details/ }).check();
    await modal.getByRole("button", { name: "Enable auto apply", exact: true }).click();
    // The routine keeps what was typed, and asks for its own permission.
    assert.equal(
      await modal.getByLabel("Routine name", { exact: true }).inputValue(),
      "Apply every morning",
    );
    await button("Save routine").click();
    await modal.getByText("Confirm that this routine may apply for you.").waitFor();
    await modal.getByLabel("Applications each run", { exact: true }).selectOption("5");
    await modal.getByRole("checkbox", { name: /apply to up to 5 new matches/ }).check();
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (output) await page.screenshot({ path: join(output, `routine-on-${width}.png`) });
    await button("Save routine").click();
    await modal.waitFor({ state: "hidden" });
    await button("Run now").click();
    await page.getByText("1 application started", { exact: false }).first().waitFor();
    for (let i = 0; !sent.length && i < 200; i++) await page.waitForTimeout(150);
    await page.waitForTimeout(1500);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].email, "alex@example.test");
    assert.equal(sent[0].resume, "offline.txt");
    assert.deepEqual(errors, []);
  });

test(
  "a routine's paused form reopens filled in, can be clicked, and is sent",
  { timeout: 90000 },
  async (t) => {
    const sent = [],
      errors = [];
    const { server, api } = createSite({
      directory: ":memory:",
      clock: false,
      readBoard: async (url) =>
        url.includes(postings[3].id) ? postings[3] : url.includes("paytm?") ? [postings[3]] : [],
      openBrowser: (target, opts) =>
        openPortal(target, {
          ...opts,
          headless: true,
          route: async (route) => {
            if (route.request().url().endsWith("/sent")) {
              sent.push(route.request().postDataJSON());
              return route.fulfill({ body: "ok" });
            }
            return route.request().isNavigationRequest()
              ? route.fulfill({ contentType: "text/html", body: html(3) })
              : route.abort();
          },
        }),
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => {
      api.close();
      server.close();
    });
    const origin = "http://127.0.0.1:" + server.address().port;
    const browser = await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(25000);
    page.on("pageerror", (e) => errors.push(e.message));
    t.after(() =>
      output ? page.screenshot({ path: join(output, "reopen-last.png") }).catch(() => {}) : null,
    );
    const credentials = { username: "returner", password: "Private offline test profile" };
    const prefs = { role: "", sources: ["lever:paytm"] };
    const started = await page.request.post(origin + "/api/start", {
      headers,
      data: {
        ...credentials,
        data: { prefs, profile: { name: "Alex Rao", email: "alex@example.test", answers: [] } },
        document: { name: "offline.txt", content: Buffer.from("Résumé").toString("base64") },
      },
    });
    assert.equal(started.status(), 200);
    const modal = page.getByRole("dialog");
    const button = (name) => page.getByRole("button", { name, exact: true });
    await page.goto(origin + "/app/#jobs");
    await button("Sign in").first().click();
    await modal.getByLabel("Username", { exact: true }).fill(credentials.username);
    await modal.getByLabel("Passphrase", { exact: true }).fill(credentials.password);
    await modal.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.locator(".shell:not(.guest)").waitFor();
    await page.goto(origin + "/app/#routines");
    await button("New routine").click();
    await modal.getByLabel("Routine name", { exact: true }).fill("Mornings");
    await modal.getByLabel("Action", { exact: true }).selectOption("apply");
    await button("Save routine").click();
    await button("Turn on Auto apply").click();
    await modal.getByRole("checkbox", { name: /may share my contact details/ }).check();
    await modal.getByRole("button", { name: "Enable auto apply", exact: true }).click();
    await modal.getByRole("checkbox", { name: /apply to up to/ }).check();
    await button("Save routine").click();
    await modal.waitFor({ state: "hidden" });
    await button("Run now").click();
    await modal.getByText("Take over at Paytm").waitFor();
    await button("See the whole form").click();

    // It comes back filled, in control, with the keyboard on the heading.
    const live = page.locator(".agent-live");
    await live.getByText("You’re in control").waitFor();
    await live.getByText("alex@example.test", { exact: true }).waitFor();
    await live.getByText("offline.txt", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.innerText), "You’re in control");
    if (output) await page.screenshot({ path: join(output, "reopen-control.png") });

    // Clicking a field on the picture opens its answer.
    const picture = live.locator(".portal-window img");
    const box = await picture.boundingBox();
    const editor = page.getByRole("dialog").last().getByRole("textbox");
    for (let y = 0.1; y < 1 && !(await editor.count()); y += 0.1) {
      await picture.click({ position: { x: box.width * 0.08, y: box.height * y } });
      await page.waitForTimeout(600);
      const title = page.getByLabel("Favourite book", { exact: true });
      if ((await editor.count()) && !(await title.count())) await page.keyboard.press("Escape");
    }
    await page.getByLabel("Favourite book", { exact: true }).fill("Emma");
    await button("Update form").click();
    await live.getByText("Emma", { exact: true }).waitFor();
    await button("Give control back").click();
    await page.locator("dialog[open]").waitFor({ state: "hidden" });
    for (let i = 0; !sent.length && i < 100; i++) await page.waitForTimeout(150);
    await page.waitForTimeout(1500);
    assert.deepEqual(
      sent.map((s) => [s.book, s.email]),
      [["Emma", "alex@example.test"]],
    );
    assert.deepEqual(errors, []);
  },
);
