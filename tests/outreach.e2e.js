import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createSite } from "../server/site.js";

// Connect Gmail and AI, then let UpNext write and send. The mail server and
// the AI provider are stand-ins here. Nothing leaves this computer.
const headers = { "x-upnext": "workspace", "content-type": "application/json" };
const output = process.env.UPNEXT_QA_DIR;
const posting = {
  id: "ef1248be-f228-435f-bb88-1d057af6bc01",
  text: "Editor",
  categories: { location: "Pune, India", commitment: "Full-time" },
  hostedUrl: "https://jobs.lever.co/paytm/ef1248be-f228-435f-bb88-1d057af6bc01",
  descriptionPlain:
    "Edit our weekly newsletter. ".repeat(60) + "Questions? Send your CV to jobs@paytm.example.org.",
  createdAt: Date.now(),
};
const json = (value) => new Response(JSON.stringify(value));

for (const width of [1440, 390])
  test("Gmail and AI connect for real, and emails go out on their own at " + width + "px", async (t) => {
    const sent = [],
      errors = [];
    const { server, api } = createSite({
      directory: ":memory:",
      clock: false,
      readBoard: async (url) =>
        url.includes("/postings/paytm/")
          ? posting
          : url.includes("/postings/paytm?")
            ? [posting]
            : url.includes("lever.co")
              ? []
              : { jobs: [], content: [] },
      makeMail: (email, password) => ({
        verify: async () => {
          if (password !== "abcdefghijklmnop") throw Object.assign(Error("no"), { code: "EAUTH" });
        },
        sendMail: async (mail) => sent.push(mail),
        close() {},
      }),
      askModel: async (url, options) =>
        url.endsWith("/models")
          ? json({ data: [{ id: "models/gemini-flash-lite-latest" }] })
          : json({
              choices: [
                {
                  message: {
                    content: /job-search email/.test(options.body)
                      ? JSON.stringify({
                          subject: /\\"request\\"/.test(options.body)
                            ? "Can we talk this week?"
                            : "Editing help from a campus editor",
                          body: "Hello there,\n\nI edited a campus paper and would like to help with your newsletter.\n\nAlex Rao",
                        })
                      : "ready",
                  },
                },
              ],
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
    page.setDefaultTimeout(9000);
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = async (name) => {
      assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth), name + " fits");
      if (!output) return;
      await mkdir(output, { recursive: true });
      await page.screenshot({ path: join(output, `outreach-${width}-${name}.png`), fullPage: true });
    };
    const login = { username: "writer", password: "Private offline test profile" };
    await page.request.post(origin + "/api/start", {
      headers,
      data: {
        ...login,
        data: {
          prefs: { role: "", sources: ["lever:paytm"] },
          profile: {
            name: "Alex Rao",
            email: "alex@example.test",
            summary: "I edited a campus paper.",
            answers: [],
          },
        },
        document: { name: "offline.txt", content: Buffer.from("Résumé").toString("base64") },
      },
    });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const field = (name) => page.getByLabel(name, { exact: true });
    await page.goto(origin + "/app/#jobs");
    await button("Sign in").first().click();
    await field("Username").fill(login.username);
    await field("Passphrase").fill(login.password);
    await page.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
    await page.locator(".shell:not(.guest)").waitFor();

    // Without connections the manual way still works, and says what is missing.
    await page.goto(origin + "/app/#outreach");
    await page.getByText("You’re writing emails by hand").waitFor();
    await button("Ask for a referral").click();
    await field("Their email address").fill("meera.shah@gmail.com");
    await button("Start a draft").click();
    await page.getByText("Add the company for", { exact: false }).waitFor();
    await field("Company").fill("Mill House");
    await shot("manual");
    await button("Start a draft").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("Could you refer me at Mill House?").waitFor();
    await dialog.getByText("Hello Meera,", { exact: false }).waitFor();
    assert.equal(await field("Ask for a change").count(), 0);
    await button("Edit draft").click();
    await dialog.getByRole("button", { name: "Add a free key" }).click();
    await field("API key").waitFor();
    await button("Back to email").click();
    await button("Close").click();

    await page.goto(origin + "/app/#profile/settings");
    await field("Gmail address").fill("alex@gmail.com");
    await field("Google app password").fill("aaaa bbbb cccc dddd");
    await button("Check and connect").click();
    await page.getByText("Gmail didn’t accept", { exact: false }).waitFor();
    await shot("refused");
    await field("Google app password").fill("abcd efgh ijkl mnop");
    await button("Check and connect").click();
    await page.getByText("Gmail is connected · alex@gmail.com").waitFor();
    await field("API key").fill("nonsense");
    await button("Test and connect").click();
    await page.getByText("doesn’t look like", { exact: false }).waitFor();
    await field("API key").fill("AIza" + "x".repeat(35));
    await button("Test and connect").click();
    await page.getByText("AI writing is connected · Google Gemini").waitFor();
    await shot("connected");

    // Connections outlive a reload. Their secrets are never sent back.
    const reply = page.waitForResponse((r) => r.url().endsWith("/api/session"));
    await page.reload();
    assert.doesNotMatch(await (await reply).text(), /abcdefghijklmnop|AIza/);
    await page.getByText("Gmail is connected · alex@gmail.com").waitFor();

    // The kind and the address are enough. Nothing is sent without a tap
    // until automatic email is on.
    await page.goto(origin + "/app/#outreach");
    await button("Ask about openings").click();
    await field("Their email address").fill("asha@fold-press.co.in");
    assert.equal(await page.getByText("by hand").count(), 0);
    await shot("form");
    await button("Write my email").click();
    await dialog.getByRole("heading", { name: "Editing help from a campus editor" }).waitFor();
    assert.equal(sent.length, 0);
    await field("Ask for a change").fill("Ask for a call this week");
    await shot("draft");
    await button("Change it").click();
    await dialog.getByRole("heading", { name: "Can we talk this week?" }).waitFor();
    await button("Undo").click();
    await dialog.getByRole("heading", { name: "Editing help from a campus editor" }).waitFor();
    await button("Shorter").click();
    await dialog.getByRole("heading", { name: "Can we talk this week?" }).waitFor();
    await button("Send with Gmail").click();
    await page.getByText("Fold press · Sent", { exact: false }).waitFor();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, "asha@fold-press.co.in");
    assert.match(sent[0].text, /campus paper/);
    assert.equal(sent[0].subject, "Can we talk this week?");
    assert.equal(sent[0].attachments[0].filename, "offline.txt");

    await page.getByLabel("Write and send emails without asking me").click();
    await page.getByText("Automatic email is on").waitFor();
    await field("Their email address").fill("ravi@north.example.org");
    await button("Write and send").click();
    await page.getByText("North · Sent", { exact: false }).waitFor();

    // Saving a job that prints an address is enough.
    await page.goto(origin + "/app/#jobs");
    await page.locator('.swipe-card[data-depth="0"]').waitFor();
    await page.getByRole("button", { name: "Save Editor for later" }).click();
    for (let i = 0; sent.length < 3 && i < 100; i++) await page.waitForTimeout(150);
    assert.equal(sent[2]?.to, "jobs@paytm.example.org");
    assert.equal(sent[2].attachments[0].filename, "offline.txt");
    await page.waitForTimeout(3500);
    assert.equal(sent.length, 3);
    await page.goto(origin + "/app/#outreach");
    await shot("sent");
    assert.deepEqual(errors, []);
  });
