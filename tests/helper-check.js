import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import { contactForm, readAnswers } from "../form-helper/fields.js";

export const formUrl = "https://jobs.ashbyhq.com/test/778a68a3-68ba-452b-981f-dfc686d3d754/application";

// Run the downloaded popup against the real local draft, using an offline form
// and a stand-in for Chrome's extension APIs. No extension is installed.
export async function checkHelper(app, path, signOut) {
  const files = unzipSync(await readFile(path));
  const manifest = JSON.parse(new TextDecoder().decode(files["manifest.json"]));
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting", "storage", "alarms"]);
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(Buffer.from(files["fields.js"]), await readFile("form-helper/fields.js"));
  const form = await app.context().newPage();
  await form.route("**/*", (route) =>
    route.request().url() === formUrl
      ? route.fulfill({
          contentType: "text/html",
          body: '<form><label>First name<input></label><label>Last name<input value="Keep"></label><label>Email<input type="email"></label><label>Phone<input type="tel"></label><button>Submit</button></form>',
        })
      : route.abort(),
  );
  await form.goto(formUrl);
  let handoff;
  const popup = await app.context().newPage();
  await popup.route("**/*", (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    const contentType = {
      html: "text/html",
      js: "text/javascript",
      css: "text/css",
      svg: "image/svg+xml",
      woff2: "font/woff2",
    }[name.split(".").pop()];
    return files[name] ? route.fulfill({ body: Buffer.from(files[name]), contentType }) : route.abort();
  });
  await popup.exposeFunction("getTransfer", () => ({ handoff }));
  await popup.exposeFunction("saveTransfer", (value) => {
    handoff = value?.handoff;
  });
  await popup.exposeFunction("runOnTab", async (id, name, config) => {
    if (id === 1 && name === "readAnswers") return app.evaluate(readAnswers, config || undefined);
    if (id === 2 && name === "contactForm") return form.evaluate(contactForm, config);
    throw Error("Unexpected script or tab");
  });
  await popup.addInitScript(
    ({ source, target }) => {
      const tab = location.hash === "#app" ? { id: 1, url: source } : { id: 2, url: target };
      const tabs = {
        query: async () => [tab],
        create: async ({ url }) => {
          if (url !== target) throw Error("Unexpected form");
          return { id: 2 };
        },
        update: async () => {
          document.body.dataset.ready = "yes";
        },
      };
      window.close = () => {};
      Object.assign(window.chrome, {
        tabs,
        storage: {
          session: {
            get: window.getTransfer,
            set: window.saveTransfer,
            remove: () => window.saveTransfer(null),
          },
        },
        alarms: { create: async () => {} },
        scripting: {
          executeScript: async ({ target, func, args }) => [
            { result: await window.runOnTab(target.tabId, func.name, args[0] ?? null) },
          ],
        },
      });
    },
    { source: app.url(), target: formUrl },
  );
  let step = 0;
  const open = async (where) => popup.goto("https://helper.test/popup.html?n=" + ++step + "#" + where);
  const transfer = async () => {
    await open("app");
    await popup.getByRole("checkbox", { name: /Phone/ }).uncheck();
    await popup.getByRole("button", { name: /Open employer/ }).click();
    await popup.locator("body[data-ready=yes]").waitFor();
    assert.deepEqual(handoff.names, ["name", "email"]);
    assert.doesNotMatch(JSON.stringify(handoff), /Alex|Roy|5550011|example\.test/);
    await open("form");
    await popup.getByText("Fill selected fields").waitFor();
    assert.equal(await popup.getByRole("checkbox").count(), 2);
  };
  await transfer();
  await popup.getByText("Fill selected fields").click();
  await popup.getByText("Filled 2 fields").waitFor();
  assert.equal(handoff, undefined);
  assert.equal(await form.getByLabel("First name").inputValue(), "Alex");
  assert.equal(await form.getByLabel("Last name").inputValue(), "Keep");
  assert.equal(await form.getByLabel("Phone").inputValue(), "");
  assert.equal(await form.getByLabel("Email").inputValue(), "alex@example.test");
  await form.reload();
  await transfer();
  // Even a new instance of the same application requires a fresh selection.
  await app.reload();
  await app.locator("[data-upnext-form]").waitFor();
  await popup.getByText("Fill selected fields").click();
  await popup.getByText("Transfer ended").waitFor();
  assert.equal(await form.getByLabel("Email").inputValue(), "");
  await transfer();
  handoff.until = Date.now() - 1;
  await open("form");
  await popup.getByText("Open a prepared role").waitFor();
  assert.equal(handoff, undefined);
  await transfer();
  await signOut();
  await popup.getByText("Fill selected fields").click();
  await popup.getByText("Transfer ended").waitFor();
  assert.equal(await form.getByLabel("First name").inputValue(), "");
  assert.equal(await form.getByLabel("Email").inputValue(), "");
  await open("form");
  await popup.getByText("Transfer ended").waitFor();
  assert.doesNotMatch(await popup.locator("body").innerText(), /Alex|example\.test/);
}
