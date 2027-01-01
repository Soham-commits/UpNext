import { Problem } from "./sources.js";
import { controls, inspectForm, identify, agrees, sameChoice, typed } from "./form.js";
import { normalized } from "../src/app/domain.js";

// Requests made by a human check. None of them carries an application.
const checks = /hcaptcha\.com$|recaptcha|gstatic|google\.com$|cloudflare\.com$|recruiteecdn\.com$/;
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
  // Résumés go to these addresses, and Greenhouse checks emails on its own.
  "ashbyhq-infra-prd-main-app-uploaded-files-us-east-1.s3.us-east-1.amazonaws.com",
  "grnhse-prod-jben-us-west-2.s3.us-west-2.amazonaws.com",
  "email-address-validator.us.greenhouse.io",
]);
// Greenhouse shows a form on one address and receives it on another.
const receiver = "boards.greenhouse.io";
function received(target, url, finishing) {
  if (target.hostname !== "job-boards.greenhouse.io" || url.origin !== "https://" + receiver) return false;
  if (url.pathname === "/uncacheable_attributes/presigned_fields") return true;
  const { searchParams: q, pathname } = target;
  const path =
    pathname === "/embed/job_app"
      ? "/embed/" + q.get("for") + "/jobs/" + q.get("token")
      : pathname.replace(/\/$/, "");
  return finishing && url.pathname === path;
}
export const portalHosts = (target) => [
  ...new Set([
    target.hostname,
    ...assets,
    "hcaptcha.com",
    "*.hcaptcha.com",
    "*.challenges.cloudflare.com",
    ...(target.hostname === "job-boards.greenhouse.io" ? [receiver] : []),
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
    received(target, url, finishing) ||
    /(^|\.)hcaptcha\.com$|\.challenges\.cloudflare\.com$/.test(url.hostname) ||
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

const noScreen = () =>
  process.env.UPNEXT_HEADLESS === "1" ||
  (process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY);

// Starting a browser is slow, so forms without a window share one. Each form
// gets a private context with its own cookies, and closing one never touches
// another. A desktop window can be handed to its owner, who may quit that whole
// browser, so those stay separate and only get a head start.
export function browserPool({ launch = launchBrowser, idle = 20_000 } = {}) {
  let shared,
    early = [],
    users = 0,
    timer,
    closed = false;
  const quit = (starting) => void starting?.then(({ browser }) => browser.close()).catch(() => {});
  function begin() {
    const starting = launch(true);
    const forget = () => {
      if (shared === starting) shared = undefined;
    };
    starting.then(({ browser }) => browser.on("disconnected", forget), forget);
    return starting;
  }
  function rest() {
    clearTimeout(timer);
    const clear = () => {
      if (!users) {
        quit(shared);
        shared = undefined;
      }
      early.forEach(quit);
      early = [];
    };
    if (closed) return clear();
    timer = setTimeout(clear, idle);
    timer.unref?.();
  }
  return {
    // Get going while the posting is still being read.
    warm(headless = noScreen()) {
      if (closed) return;
      if (headless) shared ||= begin();
      else if (early.length < 3) early.push(launch(false));
      shared?.catch(() => {});
      early.forEach((starting) => starting.catch(() => {}));
      rest();
    },
    async open(headless) {
      if (!headless) {
        const ready = await early.shift()?.catch(() => null);
        const own = ready?.browser.isConnected() ? ready : await launch(false);
        return { ...own, end: () => own.browser.close() };
      }
      users++;
      let ended = false;
      const end = async (context) => {
        if (ended) return;
        ended = true;
        await context?.close().catch(() => {});
        users--;
        rest();
      };
      try {
        return { ...(await (shared ||= begin())), end };
      } catch (e) {
        await end();
        throw e;
      }
    },
    close() {
      closed = true;
      rest();
    },
  };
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
  const headless = options.headless ?? noScreen();
  const { browser, label, end } = options.pool
    ? await options.pool.open(headless)
    : { ...(await launchBrowser(headless)), end: undefined };
  let context;
  const close = async () => {
    await (end ? end(context) : browser.close()).catch(() => {});
  };
  try {
    context = await browser.newContext({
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
      pressed = false,
      held = null,
      sends = [],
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
    // What the page is still loading or sending, to tell when it has settled.
    const loading = new Map();
    let lastRequest = 0;
    const counts = (req) => ["xhr", "fetch"].includes(req.resourceType());
    const ended = (req) => {
      if (loading.delete(req)) lastRequest = Date.now();
    };
    page.on("request", (req) => counts(req) && loading.set(req, Date.now()));
    page.on("requestfinished", ended);
    page.on("requestfailed", ended);
    page.on("popup", (child) => child.close().catch(() => {}));
    page.on("download", (download) => download.cancel().catch(() => {}));
    // Injected by the isolated test harness only, never supplied via HTTP.
    const pass = (route) => (options.route ? options.route(route) : route.continue());
    await context.routeWebSocket("**/*", (socket) => socket.close());
    await context.route("**/*", async (route) => {
      const req = route.request();
      try {
        // Remote fonts can hang indefinitely on a minimized desktop. Use the
        // portal’s fallback font so the first visible frame is never held up.
        if (req.resourceType() === "font") return await route.abort();
        const url = new URL(req.url());
        const main = req.isNavigationRequest() && req.frame() === page.mainFrame();
        const sending =
          (main || !["GET", "HEAD", "OPTIONS"].includes(req.method())) &&
          !checks.test(url.hostname) &&
          allowedRequest(target, url, main, true);
        // The page is sending by itself, after the person passed a check or
        // long after the click. It waits until the one attempt is reserved.
        if (sending && pressed && !finishing && !native) {
          if (held) return await route.abort();
          held = route;
          return;
        }
        if (
          !allowedRequest(target, url, main, finishing || native) ||
          (main && req.method() !== "GET" && !finishing && !native)
        ) {
          if (main) rejected = true;
          return await route.abort();
        }
        if (sending) sends.push(req);
        return await pass(route);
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
      if (field.n < 0) return; // An uploaded file has no box to scroll to.
      await locate(field).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    }
    async function forget() {
      const route = held;
      pressed = false;
      held = null;
      await route?.abort().catch(() => {});
    }
    async function write(field, value, file) {
      await forget();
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
        } else if (field.code) {
          await handle.focus();
          await page.keyboard.type(value, { delay: 30 });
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
      for (let i = 0; !after || (after.uploading && i < 120); i++)
        try {
          if (after) await page.waitForTimeout(250);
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
      const opened = Date.now();
      let before,
        retyped = false;
      while (!label && Date.now() - opened < 4000) {
        await page.waitForTimeout(70);
        const texts = await menu.allInnerTexts();
        // Choose only from a list that has stopped changing under the cursor.
        const still = before === texts.join("\n");
        before = texts.join("\n");
        if (!still) continue;
        const options = texts.map((text) => ({ text, name: placeName(text) }));
        // Some menus listen for key presses, or hide "I have never…" from "No".
        if (!retyped && Date.now() - opened > 1400 && !options.length) {
          retyped = true;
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
    // What the page itself says is wrong, so a person knows what to fix.
    async function complaint() {
      const raw = await read();
      if (raw.blocked) return "Complete the employer’s verification to send this application.";
      const { n, text } = await page.evaluate((controls) => {
        const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        const all = [...document.querySelectorAll(controls)];
        const words = [...document.querySelectorAll('[role=alert],[class*="error" i]')]
          .filter(shown)
          .map((el) => el.innerText.replace(/\s+/g, " ").trim());
        return {
          n: all.findIndex((el) => el.matches(":invalid,[aria-invalid=true]")),
          text: words.find((t) => t.length > 3 && t.length < 160) || "",
        };
      }, controls);
      const field = raw.fields.find((f) => f.n === n);
      if (field) {
        await focus(field).catch(() => {});
        return "The employer still needs “" + (field.question || field.label).slice(0, 90) + "”.";
      }
      if (!text && page.frames().some((f) => /challenges\.cloudflare\.com/.test(f.url())))
        return "The employer’s security check didn’t finish, so nothing was sent. Try again, or apply on the employer’s site.";
      return text
        ? "The employer’s form says: “" + text + "”"
        : "The employer still needs some answers. Check the required fields.";
    }
    const thanks = page.getByText(
      /^.{0,60}(?:application (?:has been |was |is )?(?:successfully )?(?:submitted|received|sent)|(?:thank you|thanks) for (?:your application|applying)|we(?: have|[’']ve)? received your application)/i,
    );
    async function done() {
      if (
        !(await thanks
          .first()
          .isVisible()
          .catch(() => false))
      )
        return false;
      const { canReview, fields } = await read();
      return !canReview && !fields.some((f) => f.required);
    }
    // Watch what the page really does. True means the employer confirmed it.
    // "unsent" means nothing left this browser, or the employer refused it, so
    // a person can fix the form. Anything else may have arrived: never repeat it.
    async function outcome() {
      const started = Date.now();
      let statuses = [];
      for (;;) {
        await page.waitForTimeout(100);
        try {
          if (await done()) return true;
          if (!sends.length && (await read()).blocked) break;
        } catch {
          /* The page is moving to its next step. */
        }
        statuses = await Promise.all(
          sends.map((req) =>
            Promise.race([
              req.response().then((r) => r?.status() || 0),
              new Promise((resolve) => setTimeout(resolve, 50, null)),
            ]).catch(() => 0),
          ),
        );
        const waited = Date.now() - started;
        if (waited > 30000 || (waited > 12000 && !statuses.includes(null))) break;
      }
      let here = false;
      try {
        const { blocked, canReview, fields } = await read();
        here =
          samePosting(target, new URL(page.url())) &&
          (blocked === "verification" || canReview || fields.some((f) => f.required));
      } catch {
        /* A page that moved on, or lost its form, may have been sent. */
      }
      if (!here || !statuses.every((code) => code >= 400 && code < 500)) return false;
      finishing = false;
      pressed = true;
      return "unsent";
    }
    // The one button that sends this form, as the same reading of the page found it.
    const buttonIn = (state) => page.locator("button,input[type=submit]").nth(state.submitAt);
    async function review() {
      const state = await read();
      if (state.blocked || !state.canReview)
        throw new Problem("Finish this step in the employer’s application window.");
      const button = buttonIn(state);
      // Only a form the browser itself would refuse to send is stopped here.
      const ready = (el) =>
        !el.form ||
        el.form.noValidate ||
        el.formNoValidate ||
        el.type !== "submit" ||
        el.form.checkValidity();
      if (!(await button.evaluate(ready))) throw new Problem(await complaint());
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
      // How long the page has had nothing on its way in or out.
      idle: () => (loading.size ? 0 : Date.now() - lastRequest),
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
        // They may have sent it and landed on the employer's thank-you page.
        if (native && !show && !samePosting(target, new URL(page.url()))) finishing = true;
        if (!show) attached();
        // A small preview is no use as someone's own window.
        if (show) await page.setViewportSize({ width: 924, height: 684 });
        await showWindow(show);
        native = show;
      },
      complaint,
      done,
      // Leave the page ready to use: nothing focused, and the first open
      // question in view.
      async tidy(field) {
        await page.evaluate(() => document.activeElement?.blur?.());
        if (field) await focus(field);
      },
      // A click on the picture. It answers the employer's check, or finds the
      // field at that point so it can be edited.
      async tap(x, y) {
        const { width, height } = page.viewportSize();
        const at = [x * width, y * height];
        if ((await read()).blocked !== "verification")
          return {
            n: await page.evaluate(
              ([x, y, controls]) => {
                let el = document.elementFromPoint(x, y);
                let found = el?.closest(controls) || el?.closest("label")?.control;
                for (let i = 0; el && !found && i < 4; i++, el = el.parentElement) {
                  const inside = el.querySelectorAll(controls);
                  if (inside.length > 1) break;
                  found = inside[0];
                }
                return [...document.querySelectorAll(controls)].indexOf(found);
              },
              [...at, controls],
            ),
          };
        await page.mouse.click(...at);
        const started = Date.now();
        for (let open = true; !held && Date.now() - started < (open ? 1200 : 12000);) {
          await page.waitForTimeout(200);
          open = !!(await read()).blocked;
        }
        return { holding: !!held };
      },
      // Let the waiting request go, once its attempt is reserved.
      async send() {
        if (!held) return "unsent";
        const route = held;
        held = null;
        pressed = false;
        finishing = true;
        sends = [route.request()];
        await pass(route);
        return outcome();
      },
      async submit() {
        // One click after a server-side reservation and a matching review.
        // A failed or ambiguous response is never an instruction to retry.
        const state = await read();
        if (state.blocked || !state.canReview) return "unsent";
        const button = buttonIn(state);
        await forget();
        finishing = true;
        sends = [];
        // A click that failed part-way may still have landed, so look either way.
        await button.click({ timeout: 5000 }).catch(() => {});
        return outcome();
      },
    };
  } catch (e) {
    await close();
    throw e;
  }
}
