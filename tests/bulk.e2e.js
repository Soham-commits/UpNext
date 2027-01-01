import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createSite } from "../server/site.js";
import { openPortal } from "../server/portal-browser.js";

// A new person signs up, turns on Auto apply and applies to a whole list. The
// employer is this file. Nothing leaves this computer.
const id = (n) => `ef1248be-f228-435f-bb88-1d057af6bd0${n}`;
const titles = ["Analyst", "Designer", "Recruiter", "Accountant", "Buyer"];
const postings = titles.map((title, n) => ({
  id: id(n),
  text: title,
  categories: { location: "Bengaluru, India", commitment: "Full-time" },
  hostedUrl: "https://jobs.lever.co/paytm/" + id(n),
  descriptionPlain: "Offline application form test for the " + title + " role.",
  createdAt: Date.now() - n * 60000,
}));
const weeks = `<label>Favourite book *<input name="book" required></label>`;
const html = (n) => `<!DOCTYPE html><meta charset="utf-8"><form><h1>${titles[n]}</h1>
<label>Full name *<input required name="name"></label>
<label>Email *<input required type=email name=email></label>
<label>Résumé *<input required type=file name=resume></label>
<label>Notice period *<input required name=notice></label>
${[1, 2].includes(n) ? weeks : ""}
<button type=submit>Submit application</button></form>
<script>document.querySelector("form").addEventListener("submit",(e)=>{
 e.preventDefault();
 const sent=Object.fromEntries([...document.querySelectorAll("input")].map((i)=>[i.name,i.type==="file"?i.files[0]?.name:i.value]));
 fetch("/sent",{method:"POST",body:JSON.stringify({n:${n},...sent})});
 document.body.innerHTML="<h1>Thank you for applying!</h1>";
});</script>`;
const output = process.env.UPNEXT_QA_DIR;

for (const width of [1440, 390])
  test(
    "a new person sets up once, applies to a list and answers a shared question once at " + width + "px",
    { timeout: 120000 },
    async (t) => {
      const sent = [],
        errors = [];
      const { server, api } = createSite({
        directory: ":memory:",
        clock: false,
        readBoard: async (url) =>
          postings.find((p) => url.includes("/postings/paytm/" + p.id)) ||
          (url.includes("/postings/paytm?")
            ? postings
            : url.includes("lever.co")
              ? []
              : { jobs: [], content: [] }),
        openBrowser: (target, opts) =>
          openPortal(target, {
            ...opts,
            headless: true,
            route: async (route) => {
              const url = route.request().url();
              const n = postings.findIndex((p) => url === p.hostedUrl + "/apply");
              if (n >= 0) return route.fulfill({ contentType: "text/html", body: html(n) });
              if (!url.endsWith("/sent")) return route.abort();
              sent.push(route.request().postDataJSON());
              return route.fulfill({ body: "ok" });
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
      page.setDefaultTimeout(20000);
      page.on("pageerror", (e) => errors.push(e.message));
      const shot = async (name, fullPage = false) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
        if (output) await page.screenshot({ path: join(output, `bulk-${width}-${name}.png`), fullPage });
      };
      t.after(
        () => output && page.screenshot({ path: join(output, `bulk-${width}-last.png`) }).catch(() => {}),
      );
      const button = (name) => page.getByRole("button", { name, exact: true });
      const field = (name) => page.getByLabel(name, { exact: true });
      const modal = page.getByRole("dialog");

      // Only this board, so the list is the five forms above.
      await page.route("**/api/start", async (route) => {
        const body = route.request().postDataJSON();
        body.data.prefs.sources = ["lever:paytm"];
        await route.continue({ postData: JSON.stringify(body) });
      });
      await page.goto(origin + "/app/");
      await button("Continue").click();
      await page.locator('input[type="file"]').setInputFiles({
        name: "resume.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(
          "Alex Rao\nalex@example.test\nExperience\nSales Manager at Orbit Studio, 2024 – Present\n" +
            "Education\nB.Tech Computer Engineering, Pune University\n2020 – 2024",
        ),
      });
      await page.getByText("resume.txt", { exact: false }).waitFor();
      await button("Review profile").click();
      // Filled from the résumé, and not asked again.
      await page.getByRole("heading", { name: "From your résumé" }).waitFor();
      assert.equal(await field("Current company").count(), 1);
      assert.equal(await field("Current company").inputValue(), "Orbit Studio");
      assert.equal(await field("Graduation year").inputValue(), "2024");
      assert.equal(await field("Expected CTC").inputValue(), "");
      await field("Notice period").fill("30 days");
      await shot("review", true);
      await button("Continue to sign-in").click();
      await modal.getByLabel("Username", { exact: true }).fill("bulk" + width);
      await modal.getByLabel("Passphrase", { exact: true }).fill("Private offline test profile");
      await modal.getByRole("button", { name: "Create profile", exact: true }).click();

      await modal.getByRole("heading", { name: "Turn on Auto apply" }).waitFor();
      assert.equal(await modal.getByRole("checkbox", { checked: true }).count(), 0);
      const on = modal.getByRole("button", { name: "Turn on Auto apply", exact: true });
      await modal.getByRole("checkbox", { name: /Also apply every day/ }).check();
      assert.equal(await on.isDisabled(), true);
      await modal.getByRole("checkbox", { name: /may share my contact details/ }).check();
      await modal.getByLabel("Daily maximum").selectOption("10");
      await shot("setup");
      await on.click();
      await page.locator('.swipe-card[data-depth="0"]').waitFor();
      const state = () =>
        page.evaluate(async () => {
          const { id, session } = Object.values(sessionStorage)
            .map((v) => JSON.parse(v))
            .find((v) => v?.session);
          const headers = { "x-upnext": "workspace", "x-upnext-id": id, "x-upnext-session": session };
          return (await fetch("/api/session", { headers })).json();
        });
      const { data } = await state();
      assert.equal(data.automation.mode, "submit");
      assert.deepEqual([data.automation.terms, data.automation.writes], [false, false]);
      const [routine] = data.routines;
      assert.deepEqual([routine.action, routine.frequency, routine.max], ["apply", "Daily", 10]);

      // The exact list, with one job taken out.
      await shot("deck", true);
      if (width > 800) {
        const [card, about] = await Promise.all(
          [".swipe-column", ".deck-reading"].map((part) => page.locator(part).boundingBox()),
        );
        assert.ok(about.x >= card.x + card.width && Math.abs(about.y - card.y) < 4);
      }
      await page.getByRole("button", { name: /Apply to all \(5\)/ }).click();
      await modal.getByRole("heading", { name: "Apply to 5 jobs" }).waitFor();
      assert.equal(await modal.getByRole("checkbox", { checked: true }).count(), 5);
      await modal.getByRole("checkbox", { name: /Buyer/ }).uncheck();
      await shot("confirm");
      await modal.getByRole("button", { name: "Apply to 4 jobs" }).click();
      await page
        .locator(".batch-progress")
        .getByText(/sending/)
        .waitFor();
      await shot("sending", true);

      // Nothing interrupts until the list is done. Then one question, once.
      await modal.getByRole("heading", { name: "Questions for you" }).waitFor();
      assert.equal(sent.length, 2);
      assert.equal(await modal.getByLabel("Favourite book").count(), 1);
      await modal.getByText(/Asked by 2 applications/).waitFor();
      await shot("questions");
      await modal.getByLabel("Favourite book").fill("Middlemarch");
      await modal.getByRole("button", { name: "Continue 2 applications" }).click();
      await modal.waitFor({ state: "detached" });
      for (let i = 0; sent.length < 4 && i < 150; i++) await page.waitForTimeout(150);
      await page.locator(".batch-progress").getByText("4 applied", { exact: true }).waitFor();
      await shot("done", true);
      assert.deepEqual(sent.map((s) => s.n).sort(), [0, 1, 2, 3]);
      assert.ok(sent.every((s) => s.resume === "resume.txt" && s.notice === "30 days"));
      assert.deepEqual(
        sent.filter((s) => s.book).map((s) => s.book),
        ["Middlemarch", "Middlemarch"],
      );

      // Every one is in the tracker, with one notification for all of them.
      await page.waitForFunction(() => !document.querySelector("[aria-busy=true]"));
      const end = (await state()).data;
      assert.deepEqual(
        end.tracks.map((t) => t.stage),
        ["Applied", "Applied", "Applied", "Applied"],
      );
      assert.deepEqual(
        end.notices.map((n) => n.title),
        ["Applied to 4 of 4 jobs"],
      );
      assert.ok(
        end.profile.answers.some((a) => a.question === "Favourite book" && a.answer === "Middlemarch"),
      );
      await page.goto(origin + "/app/#notifications");
      await page.getByText("Applied to 4 of 4 jobs").waitFor();
      await shot("bell", true);
      assert.equal(sent.length, 4);
      assert.deepEqual(errors, []);
    },
  );

test(
  "a profile from before gets one prompt, and closing it is remembered",
  { timeout: 60000 },
  async (t) => {
    const { server, api } = createSite({
      directory: ":memory:",
      clock: false,
      readBoard: async () => ({ jobs: [], content: [] }),
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const browser = await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" });
    t.after(async () => {
      await browser.close();
      api.close();
      server.close();
    });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(15000);
    await page.goto("http://127.0.0.1:" + server.address().port + "/app/#jobs");
    const modal = page.getByRole("dialog");
    const prompt = page.getByText("Finish setup for one-swipe apply", { exact: true });
    await page.getByRole("button", { name: "Sign in", exact: true }).first().click();
    await page.getByRole("button", { name: "Create a profile", exact: true }).click();
    await modal.getByLabel("Username", { exact: true }).fill("earlier");
    await modal.getByLabel("Passphrase", { exact: true }).fill("Private offline test profile");
    await page.getByRole("button", { name: "Create profile", exact: true }).click();
    await page.locator(".shell:not(.guest)").waitFor();
    await page.evaluate(() => (location.hash = "#home"));
    await prompt.waitFor();
    assert.equal(await prompt.count(), 1);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      if (output) await page.screenshot({ path: join(output, `prompt-${width}.png`) });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.getByRole("button", { name: "Finish setup", exact: true }).click();
    await modal.getByRole("heading", { name: "Turn on Auto apply" }).waitFor();
    assert.equal(await modal.getByRole("checkbox", { checked: true }).count(), 0);
    if (output) await page.screenshot({ path: join(output, "prompt-open.png") });
    await modal.getByRole("button", { name: "Not now", exact: true }).click();
    await prompt.waitFor({ state: "detached" });
    await page.waitForFunction(() => !document.querySelector("[aria-busy=true]"));
    await page.reload();
    await page.locator(".preference-summary").waitFor();
    assert.equal(await prompt.count(), 0);
  },
);
