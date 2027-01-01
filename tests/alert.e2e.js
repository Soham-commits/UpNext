import { samples } from "./fixtures.js";
import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { createSite } from "../server/site.js";

let site, browser, origin;
before(async () => {
  site = createSite({ directory: ":memory:", clock: false, readBoard: async () => ({ jobs: [] }) });
  site.server.listen(0, "127.0.0.1");
  await once(site.server, "listening");
  origin = "http://127.0.0.1:" + site.server.address().port;
  browser = await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" });
});
after(async () => {
  await browser?.close();
  site?.api.close();
  site?.server.close();
});

test("the application alert stays clear of the controls, its jobs settle in one tap, and an old tab updates", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(15000);
  await page.route("**/api/jobs", (route) =>
    route.fulfill({
      json: { jobs: samples, total: samples.length, failed: [], checkedAt: new Date().toISOString() },
    }),
  );
  // Saving answers with the same account, so the made-up applications stay in it.
  let account;
  await page.route("**/api/state", (route) => {
    const { data } = route.request().postDataJSON();
    account = { ...account, data, version: account.version + 1 };
    return route.fulfill({ json: account });
  });
  await page.route("**/api/start", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    const jobs = [0, 1, 2].map((n) => ({
      ...samples[n],
      id: "himalayas-india-" + n,
      url: "https://himalayas.app/companies/test/jobs/" + n,
    }));
    const updated = new Date().toISOString();
    json.data.automation = { mode: "submit", document: "", terms: false, writes: true };
    json.data.tracks = jobs.map((job) => ({ job, stage: "Preparing", history: [], updated }));
    json.tasks = jobs.map(({ id }, n) => ({
      ...{ job: id, task: id, message: "Test message.", updated: Date.now() },
      status: n ? "attempted" : "needs",
    }));
    account = json;
    await route.fulfill({ response, json });
  });
  await page.goto(origin + "/app/#jobs");
  await page.getByRole("button", { name: "Sign in", exact: true }).first().click();
  await page.getByRole("button", { name: "Create a profile", exact: true }).click();
  await page.getByLabel("Username", { exact: true }).fill("alertplace");
  await page.getByLabel("Passphrase", { exact: true }).fill("Private offline test profile");
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await page.locator('.swipe-card[data-depth="0"]').waitFor();
  // The job UpNext can't apply to is a reminder, so it isn't counted here.
  await page.locator(".app-signal").getByText("2 applications to check").waitFor();
  for (const [width, height] of [
    [1440, 900],
    [1440, 760],
    [1280, 720],
    [1180, 760],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    if (process.env.UPNEXT_QA_DIR)
      await page.screenshot({
        path: process.env.UPNEXT_QA_DIR + "/signal-" + width + "-" + height + ".png",
      });
    const { covered, off } = await page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const a = box(document.querySelector(".app-signal"));
      const main = box(document.querySelector("main"));
      const hits = (b) =>
        b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const all = [...document.querySelectorAll(".top-bar button, main button:not([inert]), main h1")];
      return {
        covered: all.filter((el) => hits(box(el))).map((el) => el.className || el.innerText),
        off: Math.abs(a.left + a.right - main.left - main.right) / 2,
      };
    });
    assert.ok(off <= 12, "off centre by " + off);
    if (width >= 1180) assert.deepEqual(covered, [], "at " + width);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // Dismissing it is remembered, and each one can be settled in one tap.
  await page.getByRole("button", { name: "Dismiss application alert" }).click();
  await page.locator(".app-signal").waitFor({ state: "detached" });
  await page.waitForFunction(() => !document.querySelector("[aria-busy=true]"));
  assert.equal(account.data.seenApplications.length, 2);
  await page.evaluate(() => (location.hash = "#notifications"));
  await page.getByRole("button", { name: "I applied at Orbit Studio" }).waitFor();
  assert.match(
    await page.getByRole("link", { name: "Open posting at Orbit Studio" }).getAttribute("href"),
    /^https:\/\/himalayas\.app\//,
  );
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.UPNEXT_QA_DIR)
      await page.screenshot({ path: process.env.UPNEXT_QA_DIR + "/yours-" + width + ".png" });
  }
  await page.getByRole("button", { name: "I applied at Orbit Studio" }).click();
  await page.getByRole("button", { name: "I applied at Orbit Studio" }).waitFor({ state: "detached" });
  await page.getByRole("button", { name: "It went through at Fold Press" }).click();
  await page.getByRole("button", { name: "It went through at Fold Press" }).waitFor({ state: "detached" });
  assert.deepEqual(
    account.data.tracks.map((t) => t.stage),
    ["Applied", "Applied", "Preparing"],
  );
  await page.getByRole("button", { name: "Remove Financial Analyst at Common Forms" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove", exact: true }).click();
  await page
    .getByRole("button", { name: "It went through at Common Forms" })
    .waitFor({ state: "detached" });
  await page.evaluate(() => (location.hash = "#jobs"));
  // A newer build is noticed when someone comes back to the tab.
  await page.evaluate(() => {
    window.old = true;
    const now = Date.now.bind(Date);
    Date.now = () => now() + 120_000;
  });
  await page.evaluate(() => dispatchEvent(new Event("focus")));
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.old), true);
  await page.route("**/app/", async (route) => {
    if (route.request().isNavigationRequest()) return route.fallback();
    return route.fulfill({ contentType: "text/html", body: '<script src="/assets/newer.js"></script>' });
  });
  await page.evaluate(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 120_000;
    dispatchEvent(new Event("focus"));
  });
  await page.waitForFunction(() => !window.old);
  await page.locator(".shell:not(.guest)").waitFor();
});
