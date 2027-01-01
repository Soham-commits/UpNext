import { Problem } from "./sources.js";
import { controls, inspectForm, identify, agrees, sameChoice, typed } from "./form.js";
import { normalized } from "../src/app/domain.js";

// Public ATS forms and the assets those portals use. No access to another
// browser profile, arbitrary URLs, local services, pop-ups or downloads.
const assets = new Set([
  "app.ashbyhq.com",
  "cdn.ashbyprd.com",
  "cdn.lever.co",
  "lever-client-logos.s3.amazonaws.com",
  "job-boards.cdn.greenhouse.io",
  "s4-recruiting.cdn.greenhouse.io",
  "api-geocode-earth-proxy.greenhouse.io",
  "fonts.gstatic.com",
  "fonts.googleapis.com",
  "dcvxs6ggqztsa.cloudfront.net",
  "workablehr.s3.amazonaws.com",
  "workable-application-form.s3.amazonaws.com",
  "workable-application-form.s3.us-east-1.amazonaws.com",
  "www.gstatic.com",
  "www.recaptcha.net",
  "www.google.com",
  "challenges.cloudflare.com",
]);
export const portalHosts = (target) => [
  ...new Set([
    target.hostname,
    ...assets,
    "hcaptcha.com",
    "*.hcaptcha.com",
    "*.cdn.greenhouse.io",
    "*.recruiteecdn.com",
  ]),
];
function samePosting(target, url) {
  if (
    target.pathname === "/embed/job_app" &&
    ["for", "token"].some(
      (key) =>
        url.searchParams.getAll(key).length !== 1 ||
        url.searchParams.get(key) !== target.searchParams.get(key),
    )
  )
    return false;
  return (
    url.origin === target.origin &&
    url.pathname.replace(/\/$/, "") === target.pathname.replace(/\/$/, "") &&
    !url.username &&
    !url.password
  );
}
export function allowedRequest(target, url, main = false, finishing = false) {
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  if (main) return samePosting(target, url) || (finishing && url.origin === target.origin);
  return (
    url.origin === target.origin ||
    assets.has(url.hostname) ||
    /(^|\.)hcaptcha\.com$/.test(url.hostname) ||
    /\.cdn\.greenhouse\.io$|\.recruiteecdn\.com$/.test(url.hostname)
  );
}

async function launchBrowser(headless) {
  let chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    throw new Problem("The browser component is missing. Reinstall UpNext to use the live form.", 503);
  }
  if (headless && process.env.UPNEXT_CHROMIUM) {
    const browser = await chromium.launch({
      executablePath: process.env.UPNEXT_CHROMIUM,
      headless: true,
      chromiumSandbox: true,
      timeout: 12000,
    });
    return { browser, label: "Chromium" };
  }
  for (const channel of ["chrome", "msedge", undefined]) {
    try {
      const browser = await chromium.launch({
        channel,
        headless,
        chromiumSandbox: true,
        timeout: 12000,
        args: headless ? [] : ["--start-minimized"],
      });
      return { browser, label: channel === "msedge" ? "Edge" : channel ? "Chrome" : "Chromium" };
    } catch {
      /* Try the next local browser. Never install a browser silently. */
    }
  }
  throw new Problem("Install Chrome or Edge to see the live form here, or use the employer link.", 503);
}

// Lever lists places as plain blocks, ending in a three-letter country.
const menuItems = "[role=option]:visible, .dropdown-location:visible";
const countries = {
  ind: "india",
  usa: "united states",
  gbr: "united kingdom",
  sgp: "singapore",
  can: "canada",
};
const placeName = (text) =>
  normalized(withoutCode(text)).replace(/ (ind|usa|gbr|sgp|can)$/, (_, code) => " " + countries[code]);
// Dialling codes sit beside a country's name.
const withoutCode = (text) => text.replace(/\s*\(?\+\d[\d\s-]*\)?\s*$/, "");
export async function openPortal(targetUrl, options = {}) {
  const target = new URL(targetUrl);
  const headless =
    options.headless ??
    (process.env.UPNEXT_HEADLESS === "1" ||
      (process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY));
  const { browser, label } = await launchBrowser(headless);
  const close = async () => {
    await browser.close().catch(() => {});
  };
  try {
    const context = await browser.newContext({
      viewport: options.compact ? { width: 460, height: 320 } : { width: 924, height: 684 },
      serviceWorkers: "block",
      acceptDownloads: false,
      permissions: [],
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    let finishing = false,
      native = false,
      rejected = false;
    const windowSession = headless ? null : await context.newCDPSession(page);
    const windowId = windowSession && (await windowSession.send("Browser.getWindowForTarget")).windowId;
    async function showWindow(show) {
      if (!windowSession) throw new Problem("This installation runs without a desktop window.");
      await windowSession.send("Browser.setWindowBounds", {
        windowId,
        bounds: { windowState: show ? "normal" : "minimized" },
      });
      if (show) await page.bringToFront();
    }
    if (!headless) await showWindow(false);
    page.on("popup", (child) => child.close().catch(() => {}));
    page.on("download", (download) => download.cancel().catch(() => {}));
    await context.routeWebSocket("**/*", (socket) => socket.close());
    await context.route("**/*", async (route) => {
      const req = route.request();
      try {
        // Remote fonts can hang indefinitely on a minimized desktop. Use the
        // portal’s fallback font so the first visible frame is never held up.
        if (req.resourceType() === "font") return await route.abort();
        const url = new URL(req.url());
        const main = req.isNavigationRequest() && req.frame() === page.mainFrame();
        if (
          !allowedRequest(target, url, main, finishing || native) ||
          (main && req.method() !== "GET" && !finishing && !native)
        ) {
          if (main) rejected = true;
          return await route.abort();
        }
        // Injected by the isolated test harness only, never supplied via HTTP.
        if (options.route) return await options.route(route);
        return await route.continue();
      } catch {
        await route.abort().catch(() => {});
      }
    });
    function attached() {
      if (page.isClosed() || !browser.isConnected())
        throw new Problem("The application window closed.", 410);
      const url = new URL(page.url());
      if (rejected || (!finishing && !samePosting(target, url)) || url.origin !== target.origin)
        throw new Problem(
          "The site redirected away from this application. Open the original posting to continue.",
          409,
        );
    }
    async function read() {
      attached();
      const form = await page.evaluate(inspectForm);
      attached();
      return form;
    }
    async function screenshot() {
      attached();
      const image = await page.screenshot({
        type: "jpeg",
        quality: 79,
        timeout: 4500,
        mask: [
          page.locator(
            'input[type=password],input[autocomplete="one-time-code"],input[autocomplete^="cc-"]',
          ),
        ],
      });
      attached();
      return "data:image/jpeg;base64," + image.toString("base64");
    }
    async function navigate() {
      let response;
      try {
        // The application can be ready before slower third-party scripts.
        response = await page.goto(target.href, { waitUntil: "commit", timeout: 20000 });
      } catch {
        throw new Problem(
          "The portal didn’t open in this browser. Use the employer link to continue.",
          502,
        );
      }
      if (!response?.ok()) throw new Problem("The portal needs you to open the posting directly.", 502);
      attached();
      await page
        .locator('input:not([type="hidden"]):not([type="file"]):visible,textarea:visible')
        .first()
        .waitFor({ timeout: 12000 })
        .catch(() => {});
      // Form controls may exist before the employer's stylesheet and
      // description settle. Align the first field after initial layout.
      await page.waitForLoadState("load", { timeout: 2200 }).catch(() => {});
      await uncover();
      const raw = await read();
      if (raw.blocked) return;
      const first = raw.fields.find((f) => ["text", "email", "tel"].includes(f.type));
      if (first)
        await locate(first).evaluate(async (el) => {
          const deadline = performance.now() + 1300;
          let lastTop,
            stable = 0;
          while (el.isConnected && performance.now() < deadline) {
            const rect = el.getBoundingClientRect();
            if (Math.abs(rect.top - lastTop) < 2 && rect.top >= 0 && rect.bottom <= innerHeight) {
              if (++stable >= 3) break;
            } else {
              stable = 0;
              el.scrollIntoView({ block: "center", behavior: "instant" });
              window.scrollBy({ top: Math.round(innerHeight * 0.19), behavior: "instant" });
            }
            lastTop = el.getBoundingClientRect().top;
            await new Promise((resolve) => setTimeout(resolve, 90));
          }
        });
    }
    // Cookie notices sit on top of forms and swallow clicks. Say no to them.
    async function uncover() {
      await page
        .evaluate(() => {
          const no =
            /^(?:(?:decline|reject|refuse|deny)(?: all| optional| non[- ]essential)?(?: cookies)?|(?:agree to|accept|allow|use)(?: only)? (?:strictly )?(?:necessary|essential|required)(?: only)?(?: cookies)?|(?:only )?(?:necessary|essential) (?:cookies )?only|continue without accepting)$/i;
          for (const button of document.querySelectorAll("button,[role=button]")) {
            if (button.closest("form") || !no.test(button.innerText.trim()) || !button.checkVisibility())
              continue;
            let box = button;
            for (let i = 0; i < 6 && box.parentElement && box.parentElement !== document.body; i++)
              box = box.parentElement;
            if (!/cookie/i.test(box.innerText)) continue;
            button.click();
            return;
          }
        })
        .catch(() => {});
    }
    const locate = (field) => page.locator(controls).nth(field.n);
    async function inspect(id) {
      const raw = await read();
      const input = raw.fields.find((f) => identify(f) === id);
      if (raw.blocked || !input)
        throw new Problem("The form changed. Check it again before continuing.", 409);
      return input;
    }
    async function focus(field) {
      attached();
      await locate(field).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    }
    async function write(field, value, file) {
      await focus(field);
      const handle = await locate(field).elementHandle();
      try {
        const current = await inspect(identify(field));
        if (
          current.current !== field.current ||
          !(await handle.evaluate(
            (el, n) => el.isConnected && document.querySelectorAll("input, textarea, select")[n] === el,
            field.n,
          ))
        )
          throw new Problem("This field changed. Review it before editing.", 409);
        attached();
        if (field.type === "file") {
          await handle.setInputFiles({
            name: file.name,
            mimeType: file.type,
            buffer: Buffer.from(file.content),
          });
        } else if (field.type === "combobox") {
          value = await choose(handle, value);
        } else if (field.type === "select-one") {
          await handle.selectOption({ value });
        } else if (field.type === "checkbox" || field.type === "radio") {
          // A styled choice is clicked through its label, like a person would.
          await handle.setChecked(value, { timeout: 1200 }).catch(async () => {
            const label = await handle.evaluateHandle((el) => el.labels?.[0] || el);
            const checked = () => handle.evaluate((el) => el.checked);
            if ((await checked()) !== value) await label.click({ timeout: 1500 }).catch(() => {});
            if ((await checked()) !== value) await label.evaluate((el) => el.click());
          });
        } else {
          // Some pages keep an answer only once the cursor leaves the field,
          // and some number boxes only accept real key presses.
          for (let i = 0; i < 4; i++) {
            if (i < 2) await handle.fill(value);
            else {
              await handle.focus();
              await handle.type(value, { delay: 10, timeout: 15000 });
            }
            if (i) await page.keyboard.press("Tab");
            await page.waitForTimeout(i ? 120 : 50);
            const now = await handle.evaluate((el) => (el.isConnected ? el.value : null));
            if (now !== "" || !value) break;
          }
        }
      } catch (e) {
        if (e.name !== "TimeoutError") throw e;
        throw new Problem("This field couldn’t be filled. Check it in the form.", 409);
      } finally {
        await handle.dispose();
      }
      // Count only observable values. Never infer a successful upload.
      // A portal may redraw its upload box, so give a file a moment to settle.
      let after;
      for (let i = 0; !after; i++)
        try {
          after = await inspect(identify(field));
        } catch (e) {
          if (field.type !== "file" || e.status !== 409 || i === 12) throw e;
          await page.waitForTimeout(250);
        }
      const kept =
        after.current === (file?.name ?? value) ||
        (field.type === "tel" && !!value && agrees(after, { value })) ||
        // "800000" shown as "8,00,000" is the same number.
        (/^\d+$/.test(value) && String(after.current).replaceAll(",", "") === value);
      if (!kept && typed.includes(field.type) && after.current && value) {
        // Never leave half an answer behind, such as "2027" in a date box.
        const input = locate(after);
        await input.fill("").catch(() => {});
        if (await input.inputValue()) {
          await input.focus();
          await page.keyboard.press("ControlOrMeta+a");
          await page.keyboard.press("Backspace");
        }
        await page.keyboard.press("Tab");
      }
      if (!kept)
        throw new Problem("The portal didn’t retain that value. Check the form before retrying.", 409);
      return after.current;
    }
    // Type into a searchable menu and take the one option that says the same
    // thing. "Pune, India" can settle on "Pune, Maharashtra, India".
    async function choose(handle, answer) {
      const words = answer.split(",").map(normalized).filter(Boolean);
      const menu = page.locator(menuItems);
      if (!words.length) {
        await handle.fill("");
        await page.keyboard.press("Escape").catch(() => {});
        return "";
      }
      let label;
      await handle.click();
      await handle.fill(answer.split(",")[0].trim());
      const yesNo = /^(?:yes|no)$/i.test(answer.trim());
      for (let i = 0; i < 16 && !label; i++) {
        await page.waitForTimeout(250);
        const options = (await menu.allInnerTexts()).map((text) => ({ text, name: placeName(text) }));
        // Some menus listen for key presses, or hide "I have never…" from "No".
        if (i === 5 && !options.length) {
          await handle.fill("");
          if (!yesNo) await handle.type(answer.split(",")[0].trim(), { delay: 30 });
        }
        const exact = options.filter((o) => o.name === normalized(answer));
        const near = options.filter(
          (o) =>
            words.length > 1 &&
            o.name.startsWith(words[0] + " ") &&
            words.every((word) => (" " + o.name + " ").includes(" " + word + " ")),
        );
        const same =
          yesNo &&
          sameChoice(
            options.map((o) => o.text),
            answer,
          );
        const found = exact[0] || near[0] || (same && options.find((o) => o.text === same));
        if (found) {
          label = found.text;
          await menu.nth(options.indexOf(found)).click();
        }
      }
      if (!label) {
        await handle.fill("").catch(() => {});
        await page.keyboard.press("Escape").catch(() => {});
        throw new Problem("Choose this answer from the employer’s menu.", 409);
      }
      await page.waitForTimeout(150);
      const shown = await handle.evaluate((el) =>
        (el.closest('[class*="control"]')?.querySelector('[class*="single-value"]')?.innerText || el.value)
          .replace(/\s+/g, " ")
          .trim(),
      );
      const chosen = normalized(shown);
      if (!chosen || !(normalized(label).includes(chosen) || chosen.startsWith(normalized(label))))
        throw new Problem("The portal didn’t retain that value. Check the form before retrying.", 409);
      return shown;
    }
    // Read a menu's choices so they can be offered outside the live form. A
    // search-as-you-type menu shows none until someone types.
    async function choices(field) {
      await focus(field);
      const input = locate(field);
      const menu = page.locator(menuItems);
      try {
        await input.click();
        for (let i = 0; i < 6; i++) {
          await page.waitForTimeout(150);
          const found = (await menu.allInnerTexts())
            .map((s) => withoutCode(s).replace(/\s+/g, " ").trim())
            .filter(Boolean);
          if (found.length) return found.length > 300 ? [] : [...new Set(found)];
        }
        return [];
      } catch {
        return [];
      } finally {
        await page.keyboard.press("Escape").catch(() => {});
      }
    }
    // The one button that sends this form, as the same reading of the page found it.
    const buttonIn = (state) => page.locator("button,input[type=submit]").nth(state.submitAt);
    async function review() {
      const state = await read();
      if (state.blocked || !state.canReview)
        throw new Problem("Finish this step in the employer’s application window.");
      const button = buttonIn(state);
      if (!(await button.evaluate((el) => !el.form || el.form.checkValidity()))) {
        const invalid = page
          .locator("input:invalid:visible,select:invalid:visible,textarea:invalid:visible")
          .first();
        if (await invalid.count()) await invalid.scrollIntoViewIfNeeded();
        throw new Problem("The employer still needs some answers. Check the required fields.");
      }
      await uncover();
      await button.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      // Make sure the click will land before the one attempt is used.
      await button.click({ trial: true, timeout: 3000 }).catch(() => {
        throw new Problem(
          "Something on the page is covering the send button. Close it, then continue.",
          409,
        );
      });
    }
    return {
      close,
      navigate,
      read,
      screenshot,
      focus,
      write,
      choices,
      review,
      isClosed: () => !browser.isConnected() || page.isClosed(),
      desktop: headless ? "" : label,
      async scroll(direction) {
        attached();
        await page.evaluate(
          (dir) => scrollBy({ top: dir * innerHeight * 0.69, behavior: "instant" }),
          direction,
        );
      },
      async handoff(show) {
        if (!show) attached();
        await showWindow(show);
        native = show;
      },
      async submit() {
        // One click after a server-side reservation and a matching review.
        // A failed or ambiguous response is never an instruction to retry.
        const state = await read();
        if (state.blocked || !state.canReview) return false;
        const button = await buttonIn(state).elementHandle();
        finishing = true;
        await button.click({ timeout: 5000 });
        try {
          await page
            .getByText(
              /^.{0,60}(?:application (?:has been |was |is )?(?:successfully )?(?:submitted|received|sent)|(?:thank you|thanks) for (?:your application|applying)|we(?: have|[’']ve)? received your application)/i,
            )
            .first()
            .waitFor({ state: "visible", timeout: 12000 });
          attached();
          return !(await button.isVisible().catch(() => false));
        } catch {
          return false;
        }
      },
    };
  } catch (e) {
    await close();
    throw e;
  }
}
