import { samples } from "./fixtures.js";
import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "../server/store.js";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { checkHelper, formUrl } from "./helper-check.js";

// Use the real compiled UI and API without touching a development workspace.
let server, browser, origin, seal, directory;
before(async () => {
  directory = await mkdtemp(join(tmpdir(), "upnext-browser-test-"));
  const testStore = openStore(directory);
  seal = testStore.catalog.seal;
  testStore.close();
  server = spawn(process.execPath, ["server/start.js"], {
    env: { ...process.env, PORT: "0", HOST: "127.0.0.1", UPNEXT_DATA_DIR: directory, UPNEXT_HTTPS: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const ready = once(server.stdout, "data", { signal: AbortSignal.timeout(10000) });
  const [line] = await ready;
  origin = line
    .toString()
    .trim()
    .match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(origin);
  // The landing page has a 2D fallback. Keep this navigation suite usable on machines without a GPU.
  browser = await chromium.launch({
    args: ["--disable-webgl"],
    channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome",
  });
});
after(async () => {
  await browser?.close();
  server?.kill();
  if (directory) await rm(directory, { recursive: true, force: true });
});

const signInFields = async (page, username) => {
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Username", { exact: true }).fill(username);
  await modal.getByLabel("Passphrase", { exact: true }).fill("Only for the local test suite");
};
async function register(page, username) {
  await page.getByRole("button", { name: "Sign in", exact: true }).first().click();
  await page.getByRole("button", { name: "Create a profile", exact: true }).click();
  await signInFields(page, username);
  await page.getByRole("button", { name: "Create profile", exact: true }).click();
  await page.locator(".shell:not(.guest)").waitFor();
}
async function mockJobs(page, jobs = samples) {
  await page.route("**/api/jobs", (route) =>
    route.fulfill({
      json: { jobs: jobs.map(seal), total: jobs.length, failed: [], checkedAt: new Date().toISOString() },
    }),
  );
}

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
    page.setDefaultTimeout(25000);
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    // No contact with outside providers in a UI check.
    await mockJobs(page, [samples[1]]);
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
    await button("Use Marketing").click();
    await button("Continue").click();
    await page.locator('input[type="file"]').setInputFiles({
      name: "resume.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Alex Roy\nalex@example.test\nSkills\nWriting, research"),
    });
    await page.getByText("resume.txt", { exact: false }).waitFor();
    await button("Review profile").click();
    assert.equal(await field("Name").inputValue(), "Alex Roy");
    await button("Continue to sign-in").click();
    await signInFields(page, "local" + viewport.width);
    await button("Create profile").click();
    // Nothing is ticked for anyone, and skipping keeps every job for review.
    const setup = page.getByRole("dialog");
    await setup.getByRole("heading", { name: "Turn on Auto apply" }).waitFor();
    assert.equal(await setup.getByRole("checkbox", { checked: true }).count(), 0);
    assert.equal(await setup.getByRole("button", { name: "Turn on Auto apply" }).isDisabled(), true);
    await setup.getByRole("button", { name: "Not now", exact: true }).click();
    await setup.waitFor({ state: "detached" });
    await visible(".welcome");
    assert.equal(await page.locator(".setup-prompt").count(), 0);
    await fits();
    await page.locator(".welcome .btn").click();
    for (let step = 1; step <= 6; step++) {
      await page.getByText("Step " + step + " of 6", { exact: true }).waitFor();
      await visible(".spot");
      await button(step === 6 ? "Finish tour" : "Next").click();
    }
    await visible(".page-home");
    await page.locator(".job-card .open-job").first().click();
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
    await button("I’ve submitted it").click();
    await button("Not yet").click();
    assert.equal(await field("Stage for Marketing Intern").first().inputValue(), "Preparing");
    await button("I’ve submitted it").click();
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
  page.setDefaultTimeout(25000);
  const session = await page.context().newCDPSession(page);
  const unexpected = [];
  page.on("pageerror", (e) => unexpected.push(e.message));
  for (const path of ["assist", "deliver"])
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
  await mockJobs(page);
  await page.goto(origin + "/app/#jobs");
  await register(page, "touch");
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
  await page.locator(".job-row").first().waitFor();
  await button("Cards").tap();
  await active("Financial Analyst");
  // A user can deliberately send a role back to discovery for another look.
  await page.goto(origin + "/app/#tracker");
  const stage = page.getByLabel("Stage for Marketing Intern");
  await stage.selectOption("Found");
  await page.getByText("Moved to Found", { exact: true }).first().waitFor();
  await page.goto(origin + "/app/#jobs");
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
  page.setDefaultTimeout(25000);
  const requests = [];
  const jobs = [
    { id: "test-1", title: "Finance Analyst", company: "First Co", location: "Mumbai" },
    { id: "test-2", title: "Tutor", company: "Academy", location: "Pune" },
  ];
  await page.route("**/api/jobs", (route) => {
    const query = route.request().postDataJSON();
    requests.push(query);
    const hits = jobs.filter((job) => !query.role || job.title.includes(query.role));
    return route.fulfill({ json: { jobs: hits.map(seal), total: hits.length, failed: [] } });
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const top = (title) => page.locator('.swipe-card[data-depth="0"]').filter({ hasText: title }).waitFor();
  await page.goto(origin + "/app/#jobs");
  await register(page, "keyboard");
  await top("Finance Analyst");
  const card = await page.locator('.swipe-card[data-depth="0"]').boundingBox();
  const centerY = card.y + card.height / 2;
  await page.mouse.move(card.x + 30, centerY);
  await page.mouse.down();
  await page.mouse.move(card.x + 205, centerY, { steps: 5 });
  await page.locator(".deck-stack[data-drag]").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".deck-stack:not([data-drag])").waitFor();
  await page.mouse.up();
  await top("Finance Analyst");
  const beforeRefresh = requests.length;
  await page.keyboard.press("ArrowLeft");
  await top("Tutor");
  await page.keyboard.press("ArrowLeft");
  await button("Show passed jobs").waitFor();
  await button("Show passed jobs").click();
  await top("Finance Analyst");
  await button("Refresh openings").click();
  await top("Finance Analyst");
  assert.equal(requests.length, beforeRefresh + 1);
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

test("an old public posting stays reviewable, while a confirmed closure retires its apply links", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(10000);
  const job = {
    id: "greenhouse-test-123",
    title: "Support intern",
    company: "Test",
    posted: "2020-01-01",
    board: "greenhouse:test",
    listingId: "123",
    url: "https://company.test/123",
  };
  await mockJobs(page, [job]);
  let closed = false;
  await page.route("**/api/details", (route) =>
    closed ? route.fulfill({ status: 404, json: { error: "Closed" } }) : route.fulfill({ json: seal(job) }),
  );
  await page.goto(origin + "/app/#jobs");
  await page
    .locator(".desk-details")
    .getByText(/over 90 days/)
    .waitFor();
  await page.getByRole("link", { name: "Open posting" }).waitFor();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('.swipe-card[data-depth="0"]').click();
  await page
    .locator(".job-info")
    .getByText(/over 90 days/)
    .waitFor();
  await page.getByRole("link", { name: "Apply on employer site" }).waitFor();
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  await page.getByText("Back to all jobs").click();
  closed = true;
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByText(/no longer available/).waitFor();
  assert.ok(await page.getByRole("button", { name: "Apply", exact: true }).isDisabled());
  assert.equal(await page.getByRole("link", { name: "Open posting" }).count(), 0);
  await page.locator('.swipe-card[data-depth="0"]').click();
  await page.getByText(/no longer public/).waitFor();
  assert.equal(await page.getByRole("link", { name: "Apply on employer site" }).count(), 0);
});

test("the downloaded form helper skips existing answers and cancels on sign-out", async (t) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
    acceptDownloads: true,
  });
  t.after(() => context.close());
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  await mockJobs(page, [{ ...samples[0], url: formUrl }]);
  await page.goto(origin + "/app/#jobs");
  await register(page, "helper-check");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(origin + "/app/#profile/personal");
  await button("Add details").click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Name", { exact: true }).fill("Alex Roy");
  await modal.getByLabel("Email", { exact: true }).fill("alex@example.test");
  await modal.getByLabel("Phone", { exact: true }).fill("5550011");
  await button("Save profile").click();
  await modal.waitFor({ state: "hidden" });
  await page.goto(origin + "/app/#jobs");
  await button("Apply").click();
  await page.getByText("Get the desktop form helper").click();
  const [download] = await Promise.all([page.waitForEvent("download"), button("Download helper").click()]);
  await checkHelper(page, await download.path(), async () => {
    await button("Sign out · helper-check").click();
    await modal.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.locator(".setup").waitFor();
  });
});

test("two students in one browser have independent sessions, files, job decisions and drafts", async (t) => {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 820 },
    reducedMotion: "reduce",
    acceptDownloads: true,
  });
  t.after(() => context.close());
  context.setDefaultTimeout(25000);
  const errors = [];
  const pageFor = async () => {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await mockJobs(page);
    await page.goto(origin + "/app/#jobs");
    await page.locator(".guest-header").waitFor();
    return page;
  };
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const first = await pageFor();
  await register(first, "student-a");
  await button(first, "Apply").click();
  await first.locator(".page-apply").waitFor();
  await first.getByLabel("Cover letter", { exact: true }).fill("First student's private cover letter");
  await button(first, "Add file").click();
  await first.locator('input[type="file"]').setInputFiles({
    name: "only-a.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Private personal info A"),
  });
  await button(first, "Save and attach résumé").click();
  await button(first, "Download résumé").waitFor();
  await button(first, "Save draft").click();
  await button(first, "Draft saved").waitFor();
  const second = await pageFor();
  await register(second, "student-b");
  await second.locator('.swipe-card[data-depth="0"]').filter({ hasText: "Software Engineer" }).waitFor();
  await button(second, "Pass").click();
  await button(second, "Save Marketing Intern for later").click();
  await second.locator('.swipe-card[data-depth="0"]').filter({ hasText: "Financial Analyst" }).waitFor();
  await second.goto(origin + "/app/#tracker");
  await second.locator(".track-row").waitFor();
  assert.equal(await second.locator(".track-row").count(), 1);
  assert.match(await second.locator(".track-row").innerText(), /Marketing Intern/);
  await second.goto(origin + "/app/#profile/documents");
  await second.locator(".page-profile").waitFor();
  assert.equal(await second.locator(".file-line").count(), 0);
  await first.reload();
  assert.equal(
    await first.getByLabel("Cover letter", { exact: true }).inputValue(),
    "First student's private cover letter",
  );
  const download = first.waitForEvent("download");
  await button(first, "Download résumé").click();
  assert.equal((await download).suggestedFilename(), "only-a.txt");
  const signOut = async (page, name) => {
    await page.getByRole("button", { name: "Sign out · " + name, exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign out", exact: true }).click();
    await page.locator(".setup").waitFor();
  };
  await signOut(first, "student-a");
  // A fresh tab and browser history cannot silently switch to the other student.
  await first.goto(origin + "/app/#tracker");
  await first.reload();
  await first.locator(".setup").waitFor();
  assert.doesNotMatch(await first.locator("body").innerText(), /student-b|Marketing Intern|only-a.txt/);
  await second.reload();
  await second.locator(".page-profile").waitFor();
  await second.goto(origin + "/app/#tracker");
  assert.match(await second.locator(".track-row").innerText(), /Marketing Intern/);
  await second.goto(origin + "/app/#profile/access");
  await second.getByRole("heading", { name: "Access & data", exact: true }).first().waitFor();
  const [exportReady] = await Promise.all([
    second.waitForEvent("download"),
    second.getByRole("button", { name: /^Export my data/ }).click(),
  ]);
  const { unzipSync } = await import("fflate");
  const { readFile } = await import("node:fs/promises");
  const archive = unzipSync(await readFile(await exportReady.path()));
  assert.deepEqual(Object.keys(archive), ["workspace.json"]);
  const encoded = Buffer.from(archive["workspace.json"]).toString();
  assert.match(encoded, /Marketing Intern/);
  assert.doesNotMatch(encoded, /only-a|private cover letter|Only for the local test suite/);
  await signOut(second, "student-b");
  await button(first, "Sign in").first().click();
  await signInFields(first, "student-a");
  await first.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
  await first.locator(".shell:not(.guest)").waitFor();
  await first.goto(origin + "/app/#tracker");
  await first.locator(".track-row").waitFor();
  assert.equal(await first.locator(".track-row").count(), 1);
  assert.match(await first.locator(".track-row").innerText(), /Software Engineer/);
  assert.deepEqual(errors, []);
});

test("visitors get real search parameters and a retry instead of practice content when offline", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(25000);
  const queries = [];
  await page.route("**/api/jobs", async (route) => {
    queries.push(route.request().postDataJSON());
    if (queries.length === 1) return route.fulfill({ status: 502, json: { error: "Connection failed." } });
    return route.fulfill({ json: { jobs: [], failed: [], total: 0, matchingStarts: 0 } });
  });
  await page.goto(origin + "/app/?type=Internship&location=India&start=2027-01#jobs");
  await page.getByText("Search unavailable", { exact: true }).waitFor();
  assert.equal(queries[0].type, "Internship");
  assert.equal(queries[0].location, "India");
  assert.equal(queries[0].start, "2027-01");
  await page.getByRole("button", { name: "Retry search" }).click();
  await page.getByText("No matching roles", { exact: true }).waitFor();
  assert.equal(await page.locator(".swipe-card").count(), 0);
  assert.doesNotMatch(await page.locator("body").innerText(), /practice|examples|Orbit Studio/i);
  await page.getByRole("button", { name: "Get started" }).click();
  await page.locator(".setup").waitFor();
  assert.equal(await page.getByLabel("Location", { exact: true }).inputValue(), "India");
  assert.equal(await page.getByLabel("Preferred start", { exact: true }).inputValue(), "2027-01");
});

test("desktop and phone landing navigation lead directly to live discovery", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(25000);
  await mockJobs(page, [samples[1]]);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(origin + "/");
    await page.locator(".app-nav__bar").waitFor();
    assert.equal(await page.locator("dialog#preview").count(), 0);
    if (width === 390) await page.getByRole("button", { name: "Menu", exact: true }).click();
    const live = page
      .locator(width === 390 ? "#navigation" : ".app-nav__bar")
      .getByRole("link", { name: "Live jobs", exact: true });
    await live.click();
    await page.locator(".swipe-card").first().waitFor();
    assert.equal(new URL(page.url()).hash, "#jobs");
    assert.equal(await page.locator(".shell.guest").count(), 1);
  }
  assert.deepEqual(errors, []);
});

test("saving a guest search survives registration and reuses the requested dates", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(25000);
  const searches = [];
  await page.route("**/api/jobs", (route) => {
    searches.push(route.request().postDataJSON());
    return route.fulfill({
      json: { jobs: [samples[1]], total: 1, failed: [], checkedAt: new Date().toISOString() },
    });
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(origin + "/app/?type=Internship&location=India&start=2027-01#jobs");
  await page.getByTitle("Search and filters").click();
  await page.getByLabel("Date posted", { exact: true }).selectOption("30");
  await page.getByText("Companies, keywords & pay").click();
  await page.getByLabel("Minimum pay", { exact: true }).fill("5000");
  await page.getByLabel("Pay period", { exact: true }).selectOption("month");
  await page.getByLabel("Currency", { exact: true }).selectOption("INR");
  await page.getByRole("dialog").getByRole("button", { name: "Save search", exact: true }).click();
  await page.getByLabel("Search name", { exact: true }).fill("Next semester");
  await page.getByRole("dialog").getByRole("button", { name: "Save search", exact: true }).click();
  await button("Create a profile").click();
  await signInFields(page, "saved-search-owner");
  const commit = page.waitForResponse((r) => r.url().endsWith("/api/state"));
  await button("Create profile").click();
  const owner = await (await commit).json();
  assert.equal(owner.data.searches.length, 1);
  assert.equal(owner.data.searches[0].name, "Next semester");
  assert.equal(owner.data.searches[0].query.postedWithin, "30");
  assert.equal(owner.data.searches[0].query.start, "2027-01");
  await page.reload();
  await page.getByTitle("Search and filters").click();
  await page.getByRole("button", { name: "Next semester", exact: true }).click();
  await page.locator(".swipe-card").first().waitFor();
  assert.equal(searches.at(-1).postedWithin, "30");
  assert.equal(searches.at(-1).location, "India");
  assert.equal(searches.at(-1).payPeriod, "month");
  assert.equal(searches.at(-1).minPay, "5000");
});

test("résumé review reads PDF and DOCX locally before a profile is created", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(25000);
  const fields = [
    "Morgan Lee",
    "morgan@example.test",
    "Education",
    "2023 - 2027",
    "Academic Projects",
    "Cleaned survey data",
    "Skills",
    "Python, SQL",
  ];
  await page.setContent(fields.map((value) => "<p>" + value + "</p>").join(""));
  const pdf = await page.pdf({ format: "A4" });
  const { zipSync, strToU8 } = await import("fflate");
  const xml =
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    fields.map((value) => "<w:p><w:r><w:t>" + value + "</w:t></w:r></w:p>").join("") +
    "</w:body></w:document>";
  const docx = zipSync({ "word/document.xml": strToU8(xml) });
  const posts = [];
  page.on("request", (req) => {
    if (req.method() !== "GET") posts.push(req.url());
  });
  const field = (name) => page.getByLabel(name, { exact: true });
  for (const [ext, mimeType, buffer] of [
    ["pdf", "application/pdf", pdf],
    ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", Buffer.from(docx)],
  ]) {
    await page.goto(origin + "/app/");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    const name = "resume." + ext;
    await page.locator("input[type=file]").setInputFiles({ name, mimeType, buffer });
    await page.getByText(name, { exact: false }).waitFor();
    await page.getByRole("button", { name: "Review profile", exact: true }).click();
    assert.equal(await field("Name").inputValue(), "Morgan Lee", ext);
    assert.equal(await field("Email").inputValue(), "morgan@example.test", ext);
    assert.equal(await field("Skills").inputValue(), "Python, SQL", ext);
    await page.getByText("Experience, education & links").click();
    assert.equal(await field("Phone").inputValue(), "", ext);
    assert.match(await field("Education").inputValue(), /2023 - 2027/, ext);
    assert.match(await field("Experience").inputValue(), /Cleaned survey data/, ext);
  }
  assert.deepEqual(posts, []);
});

test("a student can recover access on a phone and replace their passphrase without sharing their profile", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  await mockJobs(page);
  await page.goto(origin + "/app/#jobs");
  await register(page, "access-recovery");
  await page.goto(origin + "/app/#profile/access");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  const dialog = page.getByRole("dialog");
  await button("Create a new access code").click();
  await button("Create code").click();
  const passcode = await page.locator(".access-code code").innerText();
  await button(/^Change passphrase/).click();
  await button("Use access code instead").click();
  await field("Access code").fill(passcode);
  const fresh = "A newer local testing passphrase";
  await field("New passphrase").fill(fresh);
  await field("Confirm new passphrase").fill("Another new local passphrase");
  await button("Save passphrase").click();
  await dialog.getByText("Enter the same new passphrase twice.").waitFor();
  await field("Confirm new passphrase").fill(fresh);
  await button("Save passphrase").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await page.locator(".access-code").count(), 0);
  await page.locator(".option-row").filter({ hasText: "Sign out" }).click();
  await dialog.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.locator(".setup").waitFor();
  await button("Sign in").first().click();
  await field("Username").fill("access-recovery");
  await field("Passphrase").fill(fresh);
  await dialog.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".shell:not(.guest)").waitFor();
  await page.goto(origin + "/app/#profile/access");
  assert.match(await page.locator("main").innerText(), /access-recovery/);
});

test("a profile can add a verified careers URL and narrow filters to selected companies on a phone", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.close());
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  await mockJobs(page, []);
  let key;
  await page.route("**/api/board", (route) => {
    key = route.request().postDataJSON().key;
    return route.fulfill({ json: { total: 4 } });
  });
  await page.goto(origin + "/app/#jobs");
  await register(page, "company-picker");
  await page.goto(origin + "/app/#profile/preferences");
  await button("Deselect all").click();
  await page.getByLabel("Find a company or platform").fill("Paytm");
  await button("Select matches").click();
  assert.equal(await page.getByRole("checkbox", { checked: true }).count(), 2);
  await button("Add another board").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Board link or ID").fill("https://jobs.lever.co.invalid/team");
  await button("Check and add").click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(key, undefined);
  await dialog.getByLabel("Board link or ID").fill("https://jobs.lever.co/newteam?ref=private");
  await button("Check and add").click();
  await page.getByText(/4 public openings/).waitFor();
  assert.equal(key, "lever:newteam");
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/state") && r.ok());
  await button("Save preferences").click();
  const { data } = await (await saved).json();
  assert.deepEqual(data.prefs.sources, ["lever:paytm", "lever:paytmpayments", "lever:newteam"]);
  await page.goto(origin + "/app/#jobs");
  await page.getByTitle("Search and filters").click();
  await dialog.getByText(/^Sources \(/).click();
  assert.equal(await dialog.locator("fieldset.sources").getByRole("checkbox").count(), 3);
  assert.equal(await button("Add another board").count(), 0);
  assert.deepEqual(errors, []);
});

test("a narrow search shows labelled close matches and auto-applies only to the card chosen", async (t) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(15000);
  const [exact, near] = [samples[1], samples[0]];
  const reach = [];
  await page.route("**/api/jobs", (route) => {
    reach.push(route.request().postDataJSON().inApp === true);
    return route.fulfill({
      json: {
        jobs: [seal(exact)],
        nearby: [{ job: seal(near), why: ["Related role"] }],
        total: 1,
        failed: [],
        checkedAt: new Date().toISOString(),
      },
    });
  });
  const applied = [];
  await page.route("**/api/applications", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    applied.push(route.request().postDataJSON());
    return route.fulfill({ status: 409, json: { error: "Stopped by the test." } });
  });
  await page.goto(origin + "/app/");
  await register(page, "closematches");
  await page.keyboard.press("Escape");
  await page.goto(origin + "/app/#jobs");
  const front = page.locator('.swipe-card[data-depth="0"]');
  await front.waitFor();
  await page.getByText("1 close match", { exact: true }).waitFor();
  assert.equal(await front.getByText("Related role", { exact: true }).count(), 0);
  await page.getByRole("button", { name: /^Swipe settings/ }).click();
  await page
    .getByRole("button", { name: /^Auto apply/ })
    .last()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("checkbox", { name: /may share my contact details/ })
    .check();
  await page
    .getByRole("dialog")
    .getByRole("checkbox", { name: /privacy terms/ })
    .check();
  if (process.env.UPNEXT_QA_DIR)
    await page.screenshot({ path: process.env.UPNEXT_QA_DIR + "/auto-apply.png" });
  await page.getByRole("dialog").getByRole("button", { name: "Enable auto apply", exact: true }).click();
  await page.getByRole("button", { name: /Auto apply on/ }).waitFor();
  // Auto apply only offers what UpNext can send. Other sites are one tap away.
  const until = async (value) => {
    for (let i = 0; reach.at(-1) !== value && i < 50; i++) await page.waitForTimeout(100);
    assert.equal(reach.at(-1), value);
    await front.waitFor();
  };
  await until(true);
  if (process.env.UPNEXT_QA_DIR)
    await page.screenshot({ path: process.env.UPNEXT_QA_DIR + "/reach.png" });
  await page.getByRole("button", { name: "Show other sites too" }).click();
  await until(false);
  await page.getByRole("button", { name: "Only jobs UpNext can apply to" }).click();
  await until(true);
  await page.locator(".pass-role").click();
  await front.getByText("Related role", { exact: true }).waitFor();
  await page.locator(".apply-role").click();
  await page.getByText("Stopped by the test.").first().waitFor();
  assert.deepEqual(
    applied.map((body) => [body.job.id, body.mode, body.confirm]),
    [[near.id, "submit", true]],
  );
  // Common answers are saved once and shown as a count in the settings.
  await page.goto(origin + "/app/#profile/answers");
  await page.getByLabel("Country you live in", { exact: true }).fill("India");
  await page.getByLabel(/^Do you need visa sponsorship/).selectOption("No");
  await page.getByRole("button", { name: "Save answers", exact: true }).click();
  await page.getByText("Answers saved").first().waitFor();
  if (process.env.UPNEXT_QA_DIR)
    await page.screenshot({ path: process.env.UPNEXT_QA_DIR + "/answers.png", fullPage: true });
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
});

test("auto apply never ends on an empty screen, and a narrow search widens in one tap", async (t) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  t.after(() => page.context().close());
  page.setDefaultTimeout(15000);
  const asked = [];
  await page.route("**/api/jobs", (route) => {
    const body = route.request().postDataJSON();
    asked.push(body);
    const jobs = body.inApp ? [] : [seal(samples[0])];
    return route.fulfill({
      json: { jobs, total: jobs.length, failed: [], checkedAt: new Date().toISOString() },
    });
  });
  await page.goto(origin + "/app/");
  await register(page, "narrowsearch");
  await page.keyboard.press("Escape");
  await page.evaluate(async () => {
    const { id, session } = Object.values(sessionStorage)
      .map((v) => JSON.parse(v))
      .find((v) => v?.session);
    const headers = {
      ...{ "x-upnext": "workspace", "content-type": "application/json" },
      ...{ "x-upnext-id": id, "x-upnext-session": session },
    };
    const { data, version } = await (await fetch("/api/session", { headers })).json();
    Object.assign(data.prefs, { role: "Artificial Intelligence Intern", type: "Internship" });
    Object.assign(data.prefs, { location: "Pune", mode: "Remote", start: "2027-01" });
    data.automation = { mode: "submit", document: "", terms: false, writes: true };
    const r = await fetch("/api/state", {
      ...{ method: "PUT", headers },
      body: JSON.stringify({ data, version }),
    });
    if (!r.ok) throw Error(await r.text());
  });
  await page.goto(origin + "/app/#jobs");
  await page.reload();
  await page.locator('.swipe-card[data-depth="0"]').waitFor();
  assert.ok(asked.some((q) => q.inApp));
  // Running out never changes what the person asked for.
  for (const q of asked.slice(asked.findIndex((q) => q.inApp)))
    assert.deepEqual([q.role, q.location, q.mode], ["Artificial Intelligence Intern", "Pune", "Remote"]);
  await page.getByText(/No more jobs here that UpNext can apply to/).waitFor();
  if (process.env.UPNEXT_QA_DIR)
    await page.screenshot({ path: process.env.UPNEXT_QA_DIR + "/wider.png", fullPage: true });
  await page.getByRole("button", { name: "All internships, remote across India", exact: true }).click();
  for (let i = 0; asked.at(-1).role && i < 50; i++) await page.waitForTimeout(100);
  const { role, type, location, mode, start } = asked.at(-1);
  assert.deepEqual([role, type, location, mode, start], ["", "Internship", "India", "Remote", ""]);
});
