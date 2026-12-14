import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright-core";

// Use the real compiled UI and API without touching a development workspace.
let server, browser, origin;
before(async () => {
  server = spawn(process.execPath, ["server/start.js"], {
    env: { ...process.env, PORT: "0", HOST: "127.0.0.1", UPNEXT_DATA_DIR: ":memory:", UPNEXT_HTTPS: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const ready = once(server.stdout, "data", { signal: AbortSignal.timeout(10000) });
  const [line] = await ready;
  origin = line
    .toString()
    .trim()
    .match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(origin);
  browser = await chromium.launch({ channel: "chrome" });
});
after(async () => {
  await browser?.close();
  server?.kill();
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test("Onboarding, tutorial and application review at " + viewport.width + "px", async (t) => {
    const page = await browser.newPage({
      viewport,
      reducedMotion: "reduce",
      hasTouch: viewport.width < 500,
    });
    t.after(() => page.context().close());
    page.setDefaultTimeout(7000);
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    // No contact with outside providers in a UI check.
    await page.route("**/api/jobs", (route) => route.fulfill({ json: { jobs: [], failed: [], total: 0 } }));
    for (const path of ["assist", "deliver"]) {
      await page.route("**/api/" + path, (route) => {
        failures.push("Unexpected " + path);
        return route.abort();
      });
    }
    const button = (name) => page.getByRole("button", { name, exact: true });
    const link = (name) => page.getByRole("link", { name, exact: true });
    const field = (name) => page.getByLabel(name, { exact: true });
    const visible = (selector) => page.locator(selector).first().waitFor();
    const fits = async () => assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.goto(origin + "/app/");
    await visible(".setup");
    await fits();
    await button("Next role").click();
    await button("Use Marketing Intern").click();
    await button("Continue").click();
    await page.locator('input[type="file"]').setInputFiles({
      name: "resume.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Alex Roy\nalex@example.test\nSkills\nWriting, research"),
    });
    await page.getByText("resume.txt", { exact: false }).waitFor();
    await button("Review profile").click();
    assert.equal(await field("Name").inputValue(), "Alex Roy");
    await button("Open UpNext").click();
    await visible(".welcome");
    await fits();
    await page.locator(".welcome .btn").click();
    for (let step = 1; step <= 6; step++) {
      await page.getByText("Step " + step + " of 6", { exact: true }).waitFor();
      await visible(".spot");
      await button(step === 6 ? "Finish tour" : "Next").click();
    }
    await visible(".page-home");
    await page.goto(origin + "/app/#job/example-2");
    await button("Prepare application").click();
    await field("Cover letter").fill("A job-specific example I want to save.");
    await field("Notes").fill("Discuss hours at interview");
    await link("Edit answers").click();
    await link("Back to application").click();
    assert.equal(await field("Cover letter").inputValue(), "A job-specific example I want to save.");
    assert.equal(await field("Notes").inputValue(), "Discuss hours at interview");
    await button("Save tracking details").click();
    await page.getByText("Tracking details saved", { exact: true }).waitFor();
    await button("Save draft").click();
    await button("Draft saved").waitFor();
    await page.reload();
    await button("Draft saved").waitFor();
    await button("Practice marking applied").click();
    await button("Not yet").click();
    assert.equal(await field("Stage for Marketing Intern").first().inputValue(), "Preparing");
    await button("Practice marking applied").click();
    await button("Confirm applied").click();
    await page.getByText("Application recorded", { exact: true }).waitFor();
    await page.goto(origin + "/app/#tracker");
    await visible(".track-row");
    assert.equal(await field("Stage for Marketing Intern").inputValue(), "Applied");
    await fits();
    assert.deepEqual(failures, []);
  });
}

test("real touch input can pass, undo, open and prepare a role without submitting", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  t.after(() => page.context().close());
  page.setDefaultTimeout(6500);
  const session = await page.context().newCDPSession(page);
  const unexpected = [];
  page.on("pageerror", (e) => unexpected.push(e.message));
  for (const path of ["assist", "deliver", "jobs"])
    await page.route("**/api/" + path, (route) => {
      unexpected.push(path);
      return route.abort();
    });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const top = (title) => page.locator('.swipe-card[data-depth="0"]').filter({ hasText: title });
  const active = async (title) => {
    await top(title).waitFor();
    await page.locator('.deck-stack[aria-busy="false"]').waitFor();
  };
  const swipe = async (dx, dy = 0, cancel = false) => {
    const touch = async (type, x, y) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints: x == null ? [] : [{ x, y, id: 1 }] });
    await touch("touchStart", 195, 390);
    for (let step = 1; step <= 10; step++)
      await touch("touchMove", 195 + (dx * step) / 10, 390 + (dy * step) / 10);
    await touch(cancel ? "touchCancel" : "touchEnd");
  };
  await page.goto(origin + "/app/#jobs/examples");
  await button("Skip setup").tap();
  await active("Software Engineer");
  const actionBounds = await button("Apply").boundingBox();
  const navBounds = await page.locator(".bottom-bar").boundingBox();
  assert.ok(actionBounds.y + actionBounds.height < navBounds.y);
  await swipe(-132, 0, true);
  await swipe(5, 122);
  await active("Software Engineer");
  await swipe(-150, 1);
  await active("Marketing Intern");
  await page.reload();
  await active("Marketing Intern");
  await button("Undo pass").tap();
  await active("Software Engineer");
  await top("Software Engineer").tap();
  await page.locator(".page-job").waitFor();
  await page.getByText("Back to all jobs").tap();
  await active("Software Engineer");
  await swipe(150, 0);
  await page.locator(".page-apply").waitFor();
  assert.equal(await page.getByLabel("Stage for Software Engineer").first().inputValue(), "Preparing");
  await page.getByText("Back to all jobs").tap();
  await active("Marketing Intern");
  await button("Save Marketing Intern for later").tap();
  await active("Financial Analyst");
  await page.reload();
  await active("Financial Analyst");
  await button("List").tap();
  await page.locator(".job-grid").waitFor();
  await button("Cards").tap();
  await active("Financial Analyst");
  // A user can deliberately send a role back to discovery for another look.
  await page.goto(origin + "/app/#tracker");
  const stage = page.getByLabel("Stage for Marketing Intern");
  await stage.selectOption("Found");
  await page.getByText("Moved to Found", { exact: true }).first().waitFor();
  await page.goto(origin + "/app/#jobs/examples");
  await active("Marketing Intern");
  await button("Save Marketing Intern for later").tap();
  await active("Financial Analyst");
  await page.goto(origin + "/app/#tracker");
  assert.equal(await stage.inputValue(), "Saved");
  assert.equal(await page.locator(".track-row").count(), 2);
  assert.deepEqual(unexpected, []);
});

test("desktop keyboard, filters, live refresh and empty deck recovery", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(4900);
  const requests = [];
  const jobs = [
    { id: "test-1", title: "Finance Analyst", company: "First Co", location: "Mumbai" },
    { id: "test-2", title: "Tutor", company: "Academy", location: "Pune" },
  ];
  await page.route("**/api/jobs", (route) => {
    const query = route.request().postDataJSON();
    requests.push(query);
    const hits = jobs.filter((job) => !query.role || job.title.includes(query.role));
    return route.fulfill({ json: { jobs: hits, total: hits.length, failed: [] } });
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const top = (title) => page.locator('.swipe-card[data-depth="0"]').filter({ hasText: title }).waitFor();
  await page.goto(origin + "/app/#jobs");
  await button("Skip setup").click();
  await top("Finance Analyst");
  await page.keyboard.press("ArrowLeft");
  await top("Tutor");
  await page.keyboard.press("ArrowLeft");
  await button("Show passed jobs").waitFor();
  await button("Show passed jobs").click();
  await top("Finance Analyst");
  await button("Refresh openings").click();
  await top("Finance Analyst");
  assert.equal(requests.length, 2);
  assert.equal(requests.at(-1).refresh, true);
  await page.getByTitle("Search and filters").click();
  await page.getByLabel("Role or keyword", { exact: true }).fill("Tutor");
  await page.keyboard.press("ArrowLeft");
  await button("Apply filters").click();
  await top("Tutor");
  assert.equal(requests.at(-1).role, "Tutor");
  await page.locator("main").focus();
  await page.keyboard.press("ArrowUp");
  await page.locator(".page-job").waitFor();
  await page.getByText("Back to all jobs").click();
  await top("Tutor");
  await page.keyboard.press("ArrowRight");
  await page.locator(".page-apply").waitFor();
  assert.equal(await page.getByLabel("Stage for Tutor").first().inputValue(), "Preparing");
});
