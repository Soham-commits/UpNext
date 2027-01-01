import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createSite } from "../server/site.js";
import { openPortal } from "../server/portal-browser.js";

// Exercise the production browser and session API, but intercept all traffic
// on the portal context. The only destination for a test click is this HTML.
const key = "ef1248be-f228-435f-bb88-1d057af6bca4";
const posting = {
  id: key,
  text: "Software Engineering Intern",
  categories: { location: "Bengaluru, India", commitment: "Internship" },
  hostedUrl: "https://jobs.lever.co/paytm/" + key,
  descriptionPlain: "Offline application form test",
};
const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8">
<style>
body{font:17px system-ui;margin:0;color:#223}form{max-width:640px;margin:32px auto;padding:0 24px}
input:not([type=checkbox]),textarea,select{font:inherit;display:block;width:100%;box-sizing:border-box;min-height:44px;border:1px solid #999;padding:10px;margin:7px 0 24px}
label{display:block;}button{background:black;color:white;font:inherit;padding:13px 22px;border:0;margin:30px 0;}
</style>
<form action="/test-never-transmitted">
<h1>Application form</h1>
<label>Full name *<input required name="name"></label>
<label>Email *<input required type=email name=email></label>
<label>Mobile number<input type=tel name=tel></label>
<label>Current company<input value="Existing value"></label>
<label>Résumé<input type=file name=resume></label>
<label>What interests you?<textarea></textarea></label>
<label>How did you hear about us?<select><option value="">Select</option><option value="careers">Careers page</option></select></label>
<label><input required type=checkbox name=terms>I agree to the terms after review</label>
<label style="display:none">Name<input name="hidden"></label>
<button type=submit>Submit application</button>
</form>
<script>
document.querySelector("form").addEventListener("submit",event=>{
 event.preventDefault();
 document.body.innerHTML="<h2>Response received by the offline test page</h2>";
 fetch("/test-click");
});
</script></html>`;
const headers = { "x-upnext": "workspace", "content-type": "application/json" };
const output = process.env.UPNEXT_QA_DIR;

for (const width of [1440, 390]) {
  test(
    "a real browser fills only confirmed inputs, preserves a takeover and blocks repeat submission at " +
      width +
      "px",
    { timeout: 65000 },
    async (t) => {
      const errors = [],
        requests = [],
        clicks = [];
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
                : { jobs: [], totalFound: 0, content: [] },
        openBrowser: (target, opts) =>
          openPortal(target, {
            ...opts,
            headless: true,
            route: async (route) => {
              const url = route.request().url();
              requests.push(url);
              if (url === posting.hostedUrl + "/apply")
                return route.fulfill({ contentType: "text/html", body: html });
              if (url.endsWith("/test-click")) {
                clicks.push(url);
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
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(15000);
      if (output) {
        page.on("response", async (res) => {
          if (!res.url().includes("/api/")) return;
          const data = await res.json().catch(() => null);
          if (res.status() >= 400 || res.url().includes("/agent/"))
            console.log(res.url().split("/api/")[1], res.status(), data?.phase || data?.error);
        });
        page.on("pageerror", (e) => console.log(e.message));
        await mkdir(output, { recursive: true });
        t.after(async () => {
          await page.screenshot({ path: join(output, "form-" + width + "-last.png") }).catch(() => {});
        });
      }
      const credentials = { username: "first", password: "Private offline test profile" };
      const registered = await page.request.post(origin + "/api/start", {
        headers,
        data: {
          ...credentials,
          data: {
            prefs: { role: "Software engineer", sources: ["lever:paytm"] },
            profile: {
              name: "Alex Rao",
              email: "alex@example.test",
              phone: "5550011",
              answers: [{ question: "What interests you?", answer: "Working with people." }],
            },
          },
          document: {
            name: "offline.txt",
            content: Buffer.from("Résumé for a local test").toString("base64"),
          },
        },
      });
      assert.equal(registered.status(), 200);
      const shot = async (name) => {
        assert.ok(
          await page.evaluate(() => document.body.scrollWidth <= innerWidth),
          "no horizontal scroll",
        );
        if (output) {
          await mkdir(output, { recursive: true });
          await page.screenshot({
            path: join(output, "form-" + width + "-" + name + ".png"),
            fullPage: false,
          });
        }
      };
      const button = (name) => page.getByRole("button", { name, exact: true });
      const form = page.locator(".agent-live");
      await page.goto(origin + "/app/#jobs");
      await button("Sign in").first().click();
      const modal = page.getByRole("dialog");
      await modal.getByLabel("Username", { exact: true }).fill(credentials.username);
      await modal.getByLabel("Passphrase", { exact: true }).fill(credentials.password);
      await modal.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.locator(".shell:not(.guest)").waitFor();
      await button("Apply").click();
      await form.waitFor();
      await page.locator(".portal-window img").waitFor();
      await page.evaluate(() => document.fonts.ready);
      await shot("before");
      assert.equal(await form.getByRole("checkbox").count(), 4);
      assert.equal(await form.getByText("Existing value", { exact: true }).count(), 1);
      const num = page.getByRole("checkbox", { name: "Share Mobile number", exact: true });
      await num.uncheck();
      await button("Fill 3 fields").click();
      assert.equal(await modal.getByText("5550011").count(), 0);
      await button("Fill selected answers").click();
      await button("Pause filling").click();
      await form.getByText("Paused.", { exact: false }).waitFor();
      assert.ok((await form.locator(".field-done").count()) >= 2);
      await form.getByRole("button", { name: /^Fill \d+ fields?$/ }).click();
      await button("Fill selected answers").click();
      await form.getByText(/Check the filled fields/).waitFor();
      assert.ok((await num.isVisible()) && !(await num.isChecked()));
      assert.equal(clicks.length, 0);
      await shot("after");
      await form.getByText("Choose a résumé").click();
      await button("Share this résumé").click();
      await modal.waitFor({ state: "hidden" });
      await form.getByText("offline.txt", { exact: true }).waitFor();
      await button("Take control").click();
      await form.getByText("You’re in control").waitFor();
      await form.getByText("How did you hear about us?").click();
      await modal.locator("select").selectOption("careers");
      await button("Update form").click();
      await modal.waitFor({ state: "hidden" });
      await form.getByText("Careers page", { exact: true }).waitFor();
      await button("Review submission").click();
      await form.getByText(/still needs “I agree to the terms after review”/).waitFor();
      await form.locator(".portal-row").getByText("I agree to the terms after review").click();
      await modal.getByRole("checkbox").check();
      await button("Update form").click();
      await modal.waitFor({ state: "hidden" });
      await button("Return control").click();
      await button("Take control").click();
      await button("Review submission").click();
      await modal.waitFor();
      await shot("confirm");
      assert.equal(clicks.length, 0);
      assert.equal(await modal.getByRole("heading", { name: "Submit to Paytm?" }).count(), 1);
      await button("Submit application").click();
      await form.getByText("Check the result").waitFor();
      assert.equal(clicks.length, 1);
      assert.ok(requests.every((u) => u.startsWith("https://jobs.lever.co/")));
      assert.equal(
        await page.getByLabel("Stage for Software Engineering Intern").first().inputValue(),
        "Preparing",
      );
      await page.reload();
      await button("Open live form").click();
      await page.getByText(/Submission was already attempted/).waitFor();
      assert.equal(clicks.length, 1);
      assert.deepEqual(errors, []);
    },
  );
}
