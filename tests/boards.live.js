// Opt-in smoke test. Read public employer feeds, never submit or contact a hiring team.
// A new installation lives in memory for the duration of this process.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { chromium, webkit } from "playwright-core";
import { boards } from "../src/app/domain.js";
const output = process.env.UPNEXT_QA_DIR;
async function readResults(response) {
  const events = (await response.text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const { result } = events.pop();
  assert.ok(result?.jobs, "The board check must finish before showing matches.");
  assert.equal(events.length, result.boardCount + 1);
  for (const [index, event] of events.entries()) {
    assert.equal(event.progress.completed, index);
    assert.equal(event.progress.total, result.boardCount);
    assert.equal(event.jobs, undefined);
  }
  assert.equal(events.at(-1).progress.failed, result.failed.length);
  return result;
}
const server = spawn(process.execPath, ["server/start.js"], {
  env: {
    ...process.env,
    UPNEXT_DATA_DIR: ":memory:",
    UPNEXT_HEADLESS: "1",
    UPNEXT_HTTPS: "0",
    HOST: "127.0.0.1",
    PORT: "0",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
try {
  const [line] = await once(server.stdout, "data", { signal: AbortSignal.timeout(10000) });
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0] + "/app/";
  const webkitPath = process.env.WEBKIT_EXECUTABLE;
  browser = webkitPath
    ? await webkit.launch({ executablePath: webkitPath })
    : await chromium.launch({ channel: process.env.UPNEXT_CHROME_CHANNEL || "chrome" });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(30000);
  if (output) await mkdir(output, { recursive: true });
  const issues = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("request", (req) => {
    if (/\/(assist|deliver)$/.test(req.url()) || !req.url().startsWith(new URL(url).origin + "/"))
      issues.push("Unexpected external action or network request");
  });
  // Live runs can read a form. Block every answer, attachment, native
  // takeover and submission even if a future UI change tries one on load.
  await page.route("**/api/agent/action", (route) => {
    issues.push("Unexpected live portal action");
    return route.abort();
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const top = page.locator('.swipe-card[data-depth="0"]');
  const resize = (width, height) => page.setViewportSize({ width, height });
  const audit = async (name) => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const bounds = await page.evaluate(() => ({
      width: innerWidth,
      height: innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      broken: Array.from(document.images).filter((img) => img.complete && !img.naturalWidth).length,
      cutOff: [...document.querySelectorAll('.swipe-card[data-depth="0"]')]
        .filter((el) => el.scrollHeight > el.clientHeight + 1)
        .map((el) => el.scrollHeight - el.clientHeight),
      clipped: [
        ...document.querySelectorAll(
          ".guest-header,.guest-header .btn,.setup-header,.role-poster b,.role-facts,.top-bar,.deck-heading,.card-copy,.deck-bar,.filter-footer,.filter-fields,.sources,.agent-live,.portal-view,.agent-rail,.agent-foot,dialog[open]",
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className),
    }));
    if (output) await page.screenshot({ path: join(output, "product-" + name + ".png") });
    console.log(name, bounds.width, bounds.height, bounds.clipped);
    if (bounds.scrollWidth > bounds.width || bounds.cutOff.length || bounds.clipped.length || bounds.broken)
      issues.push({ name, bounds });
  };
  const start = process.env.UPNEXT_TEST_START || new Date().getFullYear() + 1 + "-01";
  const q = "?type=Internship&location=India&start=" + start;
  const jobs = page.waitForResponse((r) => r.url().endsWith("/api/jobs"));
  await page.goto(url + q + "#jobs");
  const result = await readResults(await jobs);
  assert.ok(result.jobs?.length, "No live openings returned.");
  assert.ok(
    result.jobs.every(
      (j) => j.url?.startsWith("https://") && !j.example && j.type === "Internship" && j.board,
    ),
  );
  console.log({
    boards: Object.keys(boards).length,
    failed: result.failed,
    internships: result.total,
    withStart: result.matchingStarts,
  });
  await top.waitFor();
  await page.locator(".desk-source").waitFor();
  await page.locator(".role-excerpt").waitFor();
  await audit("public");
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [780, 1024],
    [430, 932],
    [390, 844],
    [375, 667],
    [320, 568],
  ]) {
    await resize(width, height);
    await audit("guest-" + width);
  }
  await resize(390, 844);
  if (result.matchingStarts > 0 && result.jobs[0].startMonth === start) {
    await button("Pass").click();
    await page
      .locator(".deck-count")
      .getByText(
        result.matchingStarts === 1 ? "start unconfirmed" : result.matchingStarts - 1 + " starting",
        { exact: false },
      )
      .waitFor();
    await button("Undo pass").click();
    await page
      .locator(".deck-count")
      .getByText(result.matchingStarts + " starting", { exact: false })
      .waitFor();
  }
  await page.getByTitle("Search and filters").click();
  await page.getByRole("dialog").waitFor();
  await audit("filters");
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Companies, keywords & pay").click();
  await dialog.getByLabel("Minimum pay", { exact: true }).fill("5000");
  await dialog.getByLabel("Pay period", { exact: true }).selectOption("month");
  await dialog.getByLabel("Currency", { exact: true }).scrollIntoViewIfNeeded();
  await audit("filters-pay");
  await dialog.getByText(/^Sources \(/).click();
  await button("Deselect all").click();
  await button("Apply filters").click();
  await dialog.getByRole("alert").waitFor();
  await button("Select all").click();
  assert.equal(await dialog.getByRole("checkbox", { checked: true }).count(), Object.keys(boards).length);
  for (const [width, height] of [
    [320, 568],
    [1440, 900],
  ]) {
    await resize(width, height);
    await dialog.getByRole("checkbox").last().scrollIntoViewIfNeeded();
    const saveControl = await dialog
      .getByRole("button", { name: "Save search", exact: true })
      .boundingBox();
    assert.ok(
      saveControl && saveControl.y + saveControl.height <= height,
      "Save search stays visible on small screens",
    );
    const action = await button("Apply filters").boundingBox();
    assert.ok(
      action.y >= 0 && action.y + action.height <= height,
      "Apply filters stays in the visible area",
    );
    await audit("filters-boards-" + width);
  }
  await resize(390, 844);
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await button("List").click();
  await page.locator(".search-panel").waitFor();
  await audit("guest-list");
  await resize(320, 568);
  await audit("list-320");
  await resize(1440, 900);
  await audit("list-desktop");
  await button("Cards").click();
  await resize(390, 844);
  await top.click();
  await page.locator(".job-info").waitFor();
  const apply = page.getByRole("link", { name: "Apply on employer site" });
  await apply.waitFor();
  assert.equal(await apply.getAttribute("target"), "_blank");
  assert.ok((await apply.getAttribute("href")).startsWith("https://"));
  await page.locator(".job-info .actions").waitFor();
  await audit("mobile-detail");
  await page.getByText("Back to all jobs").click();
  await top.waitFor();
  await button("Get started").click();
  await page.locator(".setup").waitFor();
  await audit("January-setup");
  await page.goto(url);
  await page.locator(".setup").waitFor();
  await audit("mobile-setup");
  await resize(320, 568);
  await audit("setup-320");
  await resize(390, 844);
  await resize(1440, 900);
  await audit("desktop-setup");
  for (let i = 0; i < 10; i++) {
    await button("Next role").click();
    await audit("shortcut-" + i);
  }
  const recentResponse = page.waitForResponse((r) => r.url().endsWith("/api/jobs"));
  await page.goto(url + q + "&postedWithin=30#jobs");
  const recent = await readResults(await recentResponse);
  assert.ok(
    recent.jobs.every(
      (job) => job.posted && Date.now() - new Date(job.posted).getTime() < 30 * 86400000 + 10000,
    ),
  );
  console.log("Published in past 30 days", recent.total);
  await page.goto(url + q + "&mode=Remote#jobs");
  await top.waitFor();
  const firstName = await top.locator(".role-name").innerText();
  console.log("Remote India", firstName);
  await button("Apply").click();
  await button("Create a profile").click();
  await page.getByLabel("Username", { exact: true }).fill("student");
  await page.getByLabel("Passphrase", { exact: true }).fill(randomUUID());
  await button("Create profile").click();
  await page.locator(".page-apply").waitFor();
  await page.getByLabel("Cover letter", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Apply on employer site" }).waitFor();
  await audit("desktop-prepare");
  if (await page.locator(".agent-start,.agent-live").count()) {
    const terminal = page.locator(
      ".agent-live,.agent-start:has-text('Live form unavailable'),.agent-start:has-text('The portal needs you'),.agent-start:has-text('Open live form')",
    );
    await terminal.first().waitFor({ timeout: 50000 });
    if (await page.locator(".agent-live").count()) {
      await page.locator(".portal-window img").waitFor();
      console.log(
        "Public employer form",
        await page.locator(".agent-source").innerText(),
        await page.locator(".portal-row").count(),
        "fields",
      );
      for (const [width, height] of [
        [1440, 900],
        [1024, 768],
        [768, 1024],
        [390, 844],
        [320, 568],
      ]) {
        await resize(width, height);
        await page.locator(".agent-live").evaluate((el) => el.scrollIntoView({ block: "start" }));
        await audit("live-form-" + width);
      }
      await resize(1440, 900);
    } else console.log("Employer needs a handoff:", await terminal.first().innerText());
  }
  await button("Save draft").click();
  await button("Draft saved").waitFor();
  await page.reload();
  await button("Draft saved").waitFor();
  await resize(390, 844);
  await audit("mobile-prepare");
  await page.goto(url + "#tracker");
  await page.locator(".track-row").waitFor();
  assert.ok((await page.locator(".track-row").innerText()).includes(firstName));
  assert.equal(await page.locator(".track-row select").inputValue(), "Preparing");
  await page.goto(url + "#jobs");
  await top.waitFor();
  const saveNext = page.getByRole("button", { name: /^Save .+ for later$/ });
  await saveNext.click();
  await page.getByText("Saved to your tracker", { exact: true }).waitFor();
  await audit("saved");
  await page.locator(".toast").getByRole("button", { name: "Dismiss" }).click();
  await page.goto(url + "#tracker");
  await page.locator(".track-row").nth(1).waitFor();
  await audit("mobile-tracker");
  await page.goto(url + "#jobs");
  await top.waitFor();
  await audit("mobile-cards");
  await resize(1440, 900);
  await page.locator(".desk-source").waitFor();
  await page.locator(".role-excerpt").waitFor();
  await audit("desk-cards");
  await resize(390, 844);
  await top.waitFor();
  const box = await top.boundingBox();
  const beforeDrag = await top.locator(".role-name").innerText();
  await page.mouse.move(box.x + box.width * 0.38, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.66, box.y + box.height / 2, { steps: 8 });
  await audit("swipe-right");
  await page.keyboard.press("Escape");
  await page.locator(".deck-stack:not([data-drag])").waitFor();
  await page.mouse.up();
  assert.equal(await top.locator(".role-name").innerText(), beforeDrag);
  await page.goto(url + "#home");
  await page.locator(".page-home").waitFor();
  await audit("mobile-home");
  await resize(1440, 900);
  await audit("desktop-home");
  await page.goto(url + "#profile/access");
  await page.getByRole("button", { name: /^Change passphrase/ }).click();
  await dialog.getByLabel("Current passphrase", { exact: true }).waitFor();
  await audit("access-desktop");
  await resize(390, 844);
  await audit("access-phone");
  assert.deepEqual(issues, []);
  console.log(
    "Live public search, responsive layout, local sign-in and saved draft verified without sending personal data or submitting an application.",
  );
} finally {
  await browser?.close();
  server.kill();
}
