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
    await page
      .locator('input[type="file"]')
      .setInputFiles({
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
