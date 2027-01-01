import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createSite } from "../server/site.js";
import { openPortal } from "../server/portal-browser.js";

// A form full of screening questions, sent with nobody helping. The employer
// and the AI are stand-ins. Nothing leaves this computer.
const id = "ef1248be-f228-435f-bb88-1d057af6bc07";
const posting = {
  id,
  text: "Vision Intern",
  categories: { location: "Bengaluru, India", commitment: "Full-time" },
  hostedUrl: "https://jobs.lever.co/paytm/" + id,
  descriptionPlain: "Offline form test. Work on computer vision in Python.",
  createdAt: Date.now(),
};
const long =
  "Describe the most technically challenging project you have built. What did you personally implement? " +
  "Which languages and frameworks can you independently build applications with? Have you integrated a " +
  "third-party API or webhook? Explain the use case and how you handled errors. Have you built an AI agent? " +
  "Share a repository or demo if available. PS: mention the last part too.";
const asked = {
  project: long,
  blur: "How would you filter blurred images out of a large dataset?",
  level: "What is your proficiency in PyTorch and Python?",
};
const html = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><form><h1>Vision Intern</h1>
<label>Full name *<input required name="name"></label>
<label>Email *<input required type=email name=email></label>
<label>Résumé *<input required type=file name=resume></label>
<label>Skills *<input required name="skills"></label>
${Object.entries(asked)
  .map(([name, text]) => `<label>${text} *<textarea required name="${name}"></textarea></label>`)
  .join("")}
<button type=submit>Submit application</button></form>
<script>document.querySelector("form").addEventListener("submit",(e)=>{
 e.preventDefault();
 const sent=Object.fromEntries([...document.querySelectorAll("input,textarea")].map((i)=>[i.name,i.type==="file"?i.files[0]?.name:i.value]));
 fetch("/sent",{method:"POST",body:JSON.stringify(sent)});
 document.body.innerHTML="<h1>Thank you for applying!</h1>";
});</script></html>`;
const written = {
  project: {
    answer: "A receipt reader. I straightened creased receipts before reading them.",
    evidence: "straightened creased receipts",
  },
  blur: {
    answer: "I'd score each image by the variance of its Laplacian and drop the lowest ones.",
    evidence: "",
  },
  level: {
    answer: "Python is my main language. PyTorch isn't on my résumé yet.",
    evidence: "receipt reader in Python",
  },
};
const json = (value) => new Response(JSON.stringify(value));

test(
  "screening questions are answered from the saved résumé and the form is sent",
  { timeout: 90000 },
  async (t) => {
    const sent = [],
      errors = [],
      asks = [];
    const { server, api } = createSite({
      directory: ":memory:",
      clock: false,
      readBoard: async (url) => (url.includes(id) ? posting : url.includes("paytm?") ? [posting] : []),
      askModel: async (url, options) => {
        if (url.endsWith("/models")) return json({ data: [{ id: "models/gemini-flash-lite-latest" }] });
        const { messages } = JSON.parse(options.body);
        if (!messages[1].content.startsWith("{"))
          return json({ choices: [{ message: { content: "ready" } }] });
        const input = JSON.parse(messages[1].content);
        asks.push(input);
        const answers = input.questions.map((q) => ({
          id: q.id,
          ...written[Object.keys(asked).find((k) => asked[k] === q.question)],
        }));
        return json({ choices: [{ message: { content: JSON.stringify({ answers }) } }] });
      },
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
              ? route.fulfill({ contentType: "text/html", body: html })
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
    const output = process.env.UPNEXT_QA_DIR;
    t.after(() => output && page.screenshot({ path: join(output, "screening-last.png") }).catch(() => {}));
    const login = { username: "screener", password: "Private offline test profile" };
    // Saved without its text, like every résumé uploaded before this existed.
    const words =
      "Alex Rao\nalex@example.test\nBuilt a receipt reader in Python and straightened creased receipts.";
    const started = await page.request.post(origin + "/api/start", {
      headers: { "x-upnext": "workspace", "content-type": "application/json" },
      data: {
        ...login,
        data: {
          prefs: { role: "", sources: ["lever:paytm"] },
          profile: { name: "Alex Rao", email: "alex@example.test", skills: "Python, OpenCV", answers: [] },
        },
        document: { name: "cv.txt", content: Buffer.from(words).toString("base64") },
      },
    });
    assert.equal(started.status(), 200);
    const modal = page.getByRole("dialog");
    const button = (name) => page.getByRole("button", { name, exact: true });
    const read = page.waitForResponse((r) => r.url().endsWith("/api/document-text"));
    await page.goto(origin + "/app/#jobs");
    await button("Sign in").first().click();
    await modal.getByLabel("Username", { exact: true }).fill(login.username);
    await modal.getByLabel("Passphrase", { exact: true }).fill(login.password);
    await modal.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.locator(".shell:not(.guest)").waitFor();
    assert.equal((await (await read).json())[0].read, 1);

    await page.goto(origin + "/app/#profile/settings");
    await page.getByLabel("API key", { exact: true }).fill("AIza" + "x".repeat(35));
    await button("Test and connect").click();
    await page.getByText("AI writing is connected", { exact: false }).waitFor();

    await page.goto(origin + "/app/#jobs");
    await page.locator(".apply-role").waitFor();
    await page
      .getByRole("button", { name: /Auto apply/ })
      .first()
      .click();
    await modal.getByRole("button", { name: /^Auto apply/ }).click();
    await modal.getByRole("checkbox", { name: /may share my contact details/ }).check();
    await modal.getByRole("button", { name: "Enable auto apply", exact: true }).click();
    await page.getByRole("button", { name: /Auto apply on/ }).waitFor();
    await page.locator(".apply-role").click();
    for (let i = 0; !sent.length && i < 200; i++) await page.waitForTimeout(150);
    await page.waitForTimeout(1000);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].skills, "Python, OpenCV");
    for (const [name, { answer }] of Object.entries(written)) assert.equal(sent[0][name], answer);
    // Long questions reach the AI whole, and the résumé goes without the email.
    assert.ok(asks[0].questions.some((q) => q.question === long));
    assert.match(asks[0].profile.resume, /straightened creased receipts/);
    assert.doesNotMatch(JSON.stringify(asks), /alex@example/);
    assert.equal(await modal.count(), 0);
    assert.deepEqual(errors, []);
  },
);
