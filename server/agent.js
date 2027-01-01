import { randomUUID, createHash } from "node:crypto";
import { totalmem } from "node:os";
import { details, Problem } from "./sources.js";
import { browserPool, openPortal } from "./portal-browser.js";
import { agrees, askQuestions, fieldPlan, guesses, identify, openFields, openQuestions } from "./form.js";
import { matchesLocation } from "../src/app/domain.js";
import { portalTarget } from "../src/app/portal.js";

const lifetime = 15 * 60_000;
const stamp = (raw) =>
  createHash("sha256")
    .update(JSON.stringify([raw.fields, !!raw.unsupported, !!raw.needsConsent]))
    .digest("hex");
const manualOnly = "Take control to change this field.";
const expired = () => new Problem("This live form has closed. Open the application again.", 410);
const checkForm = (message = "The portal changed. Review the form before continuing.") =>
  new Problem(message, 409);

// Forms filled at once, and finished pages kept open for their owner. More than
// this and a paused page closes. Handing it back opens it again.
export const keptOpen = 4;
// A computer with memory to spare fills more at a time. The hosted site pays
// for each browser, so it stays at three unless UPNEXT_AT_ONCE says otherwise.
export function atOnce(hosted = false, env = process.env, memory = totalmem()) {
  const asked = Number(env.UPNEXT_AT_ONCE);
  if (Number.isInteger(asked) && asked > 0) return Math.min(asked, 8);
  return !hosted && memory > 12 * 2 ** 30 ? 5 : 3;
}

export function createAgent(
  store,
  { readBoard, openBrowser = openPortal, verified, headStart = openBrowser === openPortal } = {},
) {
  const runs = new Map();
  const pool = browserPool();
  function drop(run) {
    if (runs.get(run.token) !== run) return;
    runs.delete(run.token);
    run.review = null;
    run.completed.clear();
    if (run.browser) void run.browser.close();
  }
  function stop(owner, session) {
    for (const run of runs.values())
      if ((!owner || run.owner === owner) && (!session || run.session === session)) drop(run);
  }
  const cleaner = setInterval(() => {
    for (const run of runs.values())
      if (Date.now() - run.touched > lifetime || run.browser?.isClosed()) drop(run);
  }, 15000);
  cleaner.unref();
  const active = (run) => runs.get(run.token) === run;
  function trackFor(owner, jobId) {
    const user = store.get(owner);
    const track = user?.data.tracks.find((item) => item.job.id === jobId);
    if (!track || track.stage !== "Preparing" || track.history.some((h) => h.stage === "Applied"))
      throw checkForm("Open a role in Preparing to start a new application.");
    return track;
  }
  // Facts for one form: the saved profile, whether the job is in the person's
  // own country, and whether they chose to accept standard terms.
  function applicant(run) {
    const { profile, tracks } = store.get(run.owner).data;
    const country = profile.answers?.find((a) => a?.id === "common-country")?.answer;
    const job = tracks.find((t) => t.job.id === run.jobId)?.job;
    return {
      ...profile,
      terms: !!run.terms,
      given: run.given,
      employer: job?.company,
      local: !!country && matchesLocation(job?.location, country),
      near: !!profile.city && matchesLocation(job?.location, profile.city),
    };
  }
  function assertActive(run) {
    if (!active(run)) throw expired();
    if (run.browser?.isClosed()) {
      drop(run);
      throw expired();
    }
  }
  async function boot(run, job, compact, checked) {
    try {
      const current =
        checked ||
        verified ||
        (await details(job.board, job.listingId, readBoard, {
          fresh: true,
          catalog: store.catalog,
        }));
      assertActive(run);
      const target = portalTarget(current);
      if (
        !target ||
        current.id !== job.id ||
        target !== portalTarget(job) ||
        current.title !== job.title ||
        current.company !== job.company
      )
        throw checkForm("This posting has changed. Review the current employer listing before applying.");
      run.phase = "opening";
      const browser = await openBrowser(target, { compact, pool });
      if (!active(run)) return await browser.close();
      run.browser = browser;
      await browser.navigate();
      assertActive(run);
      run.phase = "ready";
      run.revision++;
    } catch (error) {
      if (!active(run)) return;
      run.phase = "failed";
      run.message =
        error instanceof Problem ? error.message : "Couldn’t open a live form. Try the employer’s site.";
      const browser = run.browser;
      run.browser = null;
      await browser?.close();
    }
  }
  const state = (run) => ({
    token: run.token,
    phase: run.phase,
    origin: run.origin,
    revision: run.revision,
    desktop: run.browser?.desktop,
    message: run.message,
    ...(run.background ? { background: true } : {}),
    ...(run.confirmed ? { confirmed: true } : {}),
    ...(run.unsent ? { unsent: true, questions: run.questions } : {}),
    ...(run.holding ? { holding: true } : {}),
  });
  async function snapshot(run) {
    assertActive(run);
    if (["checking", "opening", "failed", "native"].includes(run.phase)) return state(run);
    const raw = await run.browser.read();
    assertActive(run);
    if (raw.blocked) {
      run.review = null;
      // A check can be answered on the picture. A sign-in page is never shown.
      const shown = raw.blocked === "verification" && run.phase === "manual";
      return {
        ...state(run),
        blocked: raw.blocked,
        ...(shown ? { image: await run.browser.screenshot() } : {}),
      };
    }
    const image = await run.browser.screenshot();
    assertActive(run);
    const fields = fieldPlan(raw, applicant(run), run.completed);
    return {
      ...state(run),
      image,
      fields,
      canReview: raw.canReview,
      unsupported: raw.unsupported,
      ...(run.review ? { review: run.review.id } : {}),
      ...(run.pointed ? { pointed: run.pointed } : {}),
    };
  }
  // Reserve before anything can be sent. Never retry across network failures,
  // browser closes or server restarts. Only a form that provably never left,
  // or that the employer refused, goes back to its owner.
  async function send(run, go) {
    trackFor(run.owner, run.jobId);
    if (!store.claimApplication(run.owner, run.jobId))
      throw checkForm("This application was already attempted.");
    await store.persist?.();
    run.attempted = true;
    run.phase = "submitted";
    const sent = await go();
    run.confirmed = sent === true;
    if (sent !== "unsent") return;
    store.releaseApplication(run.owner, run.jobId);
    run.attempted = false;
    run.phase = "manual";
    run.unsent = true;
    const raw = await run.browser.read();
    // Terms were settled before the form could be sent.
    run.questions = raw.blocked ? [] : (await askable(run, raw)).filter((q) => q.type !== "terms");
    run.message =
      (await run.browser.complaint?.().catch(() => "")) ||
      "The form wasn’t sent. Check it, then try again.";
  }
  // A caller that has just read the page passes that reading. Writing checks
  // the field again either way.
  async function answer(run, body, raw) {
    raw ||= await run.browser.read();
    assertActive(run);
    if (raw.blocked) throw checkForm();
    const field = raw.fields.find((f) => identify(f) === body.field);
    const item = fieldPlan(raw, applicant(run), run.completed).find((f) => f.id === body.field);
    if (!item || !field || run.phase === "submitted") throw checkForm();
    if (body.action === "focus") return run.browser.focus(field);
    if (body.confirm !== true)
      throw new Problem("Approve the details before sharing them with the portal.");
    let file,
      value = body.value;
    if (body.action === "fill") {
      if (item.filled || !item.suggested || value !== item.suggested.value) throw checkForm();
    } else if (body.action === "attach") {
      if (field.type !== "file" || item.filled || !body.document || typeof body.document !== "string")
        throw new Problem("Review the résumé field and select a file first.");
      file = store.file(run.owner, body.document);
      if (!file) throw new Problem("That résumé isn’t available to this profile.", 404);
    } else {
      if (run.phase !== "manual" || field.type === "file") throw new Problem(manualOnly);
      if (field.current !== body.previous) throw checkForm();
      if (["checkbox", "radio"].includes(field.type)) {
        if (typeof value !== "boolean" || (field.type === "radio" && !value))
          throw new Problem("Select an option.");
      } else if (
        typeof value !== "string" ||
        value.length > field.limit ||
        (field.type === "select-one" && !field.options.some((o) => o.value === value))
      )
        throw new Problem("Check this answer.");
    }
    const kept = await run.browser.write(field, value, file);
    assertActive(run);
    run.completed.set(body.field, file?.name ?? kept ?? value);
  }
  async function act(run, body) {
    if (body.revision !== run.revision) throw checkForm();
    if (!run.browser || !["ready", "manual", "native", "submitted"].includes(run.phase))
      throw checkForm("Wait for the employer’s application form.");
    const action = body.action;
    const review = run.review;
    run.review = null;
    run.pointed = undefined;
    if (!["scroll", "tap"].includes(action)) {
      run.unsent = false;
      run.message = undefined;
    }
    if (action === "return" && run.phase === "native") {
      await run.browser.handoff(false);
      run.phase = run.attempted ? "submitted" : "manual";
      run.touched = Date.now();
      return;
    }
    if (run.phase === "native") throw new Problem("Return control from the browser first.");
    if (action === "handoff") {
      await run.browser.handoff(true);
      run.phase = "native";
      return;
    }
    if (action === "scroll" && [-1, 1].includes(body.direction)) return run.browser.scroll(body.direction);
    if (run.attempted || store.attempted(run.owner, run.jobId))
      throw checkForm(
        "A submission was already attempted for this role. Check the portal before doing anything else.",
      );
    if (action === "tap") {
      const inside = (v) => typeof v === "number" && v >= 0 && v <= 1;
      if (!inside(body.x) || !inside(body.y)) throw new Problem("Choose a place on the form.");
      const { n, holding } = await run.browser.tap(body.x, body.y);
      run.holding = !!holding;
      const field = n >= 0 && (await run.browser.read()).fields.find((f) => f.n === n);
      if (field) run.pointed = identify(field);
      return;
    }
    if (action === "send" && run.phase === "manual" && run.holding) {
      if (body.confirm !== true || body.jobId !== run.jobId) throw checkForm();
      run.holding = false;
      return send(run, () => run.browser.send());
    }
    if (action === "take") run.phase = "manual";
    else if (action === "release") run.phase = "ready";
    else if (["focus", "fill", "attach", "edit"].includes(action)) await answer(run, body);
    else if (action === "review" && run.phase === "manual") {
      await run.browser.review();
      const raw = await run.browser.read();
      if (raw.blocked || !raw.canReview) throw checkForm();
      run.review = { id: randomUUID(), hash: stamp(raw), expires: Date.now() + 90000 };
    } else if (action === "submit" && run.phase === "manual") {
      if (
        !review ||
        review.id !== body.review ||
        body.confirm !== true ||
        body.jobId !== run.jobId ||
        Date.now() >= review.expires
      )
        throw checkForm("Review this application and confirm it yourself before submitting.");
      const raw = await run.browser.read();
      assertActive(run);
      if (raw.blocked || !raw.canReview || stamp(raw) !== review.hash) throw checkForm();
      await send(run, () => run.browser.submit());
    } else throw new Problem("Choose an available form action.");
  }
  // Only the server-side queue can run this step. Never expose automatic
  // review or a profile/document choice through the manual form routes.
  async function prepare(owner, session, options, authorize = async () => {}) {
    const { jobId, compact, policy } = options;
    const initial = await handle(owner, session, "start", { jobId, compact }, true, options.verified);
    const run = runs.get(initial.token);
    await run.boot;
    assertActive(run);
    if (run.phase === "failed") throw new Problem(run.message, 409);
    if (run.phase !== "ready" || run.busy) throw checkForm();
    return complete(run, options, authorize);
  }
  // Someone took control, answered what was missing and gave control back.
  // Carry on with the same page and keep everything already on it.
  async function resume(owner, session, options, authorize = async () => {}) {
    const run = runs.get(options.token);
    if (!run || run.owner !== owner || run.session !== session || run.jobId !== options.jobId)
      throw expired();
    // A last look at the page may still be on its way back.
    for (let i = 0; run.busy && i < 40; i++) await new Promise((resolve) => setTimeout(resolve, 100));
    assertActive(run);
    trackFor(owner, run.jobId);
    if (run.attempted || store.attempted(owner, run.jobId))
      throw checkForm("A submission was already attempted for this role. Check your email.");
    let reviewed = options.reviewed === true;
    if (run.phase === "native") {
      await run.browser.handoff(false);
      run.phase = "manual";
      reviewed = true;
    }
    if (!["ready", "manual"].includes(run.phase) || run.busy) throw checkForm();
    run.review = null;
    run.background = true;
    run.revision++;
    return complete(run, { ...options, reviewed }, authorize);
  }
  // Open a paused form again for its owner, with everything already filled in.
  async function reopen(owner, session, options) {
    const open = [...runs.values()].find(
      (run) =>
        run.owner === owner &&
        run.session === session &&
        run.jobId === options.jobId &&
        run.phase !== "failed" &&
        !run.browser?.isClosed(),
    );
    const { token } = open || (await prepare(owner, session, options));
    return handle(owner, session, "status", { token });
  }
  // Sites read a résumé for a few seconds after it arrives, then write over the
  // form. Wait until the page stops changing before trusting anything on it. A
  // page with nothing left to load settles sooner. Answers are compared once
  // more before anything is sent, so a late change is still caught.
  async function settled(run, longest = 9000, quiet = 1600, calm = 700) {
    const started = Date.now();
    let last,
      since = started;
    while (Date.now() - started < longest) {
      const raw = await run.browser.read();
      assertActive(run);
      const now = stamp(raw);
      if (now !== last) [last, since] = [now, Date.now()];
      else if (Date.now() - since >= quiet) return;
      else if (Date.now() - since >= calm && run.browser.idle?.() >= 700) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  async function complete(run, { policy, answers, reviewed }, authorize) {
    run.busy = true;
    run.paused = false;
    run.unsent = false;
    run.message = undefined;
    run.touched = Date.now();
    const needs = (message, questions) => {
      run.paused = true;
      return {
        ...state(run),
        message,
        filled: run.completed.size,
        ...(questions?.length ? { questions } : {}),
      };
    };
    try {
      await authorize();
      const tries = new Map();
      run.terms = policy.mode === "submit" && policy.terms === true;
      run.given = answers;
      if (reviewed) {
        // They may have sent it themselves while they had control.
        if (await run.browser.done?.()) {
          store.claimApplication(run.owner, run.jobId);
          run.attempted = true;
          run.phase = "submitted";
          run.confirmed = true;
          return state(run);
        }
        // The person saw the whole form before giving it back, so what is on
        // it now is their answer.
        const seen = await run.browser.read();
        for (const f of fieldPlan(seen, applicant(run), run.completed))
          if (f.filled || (run.completed.has(f.id) && !f.required)) run.completed.set(f.id, f.current);
          else run.completed.delete(f.id);
      }
      const profile = applicant(run);
      const put = async (field, value) => {
        await authorize();
        try {
          const kept = await run.browser.write(field, value);
          run.completed.set(identify(field), kept ?? value);
        } catch (e) {
          assertActive(run);
          if (!(e instanceof Problem)) throw e;
        }
        run.revision++;
        run.touched = Date.now();
      };
      // Put back an answer the site replaced, and correct what it guessed.
      const mended = new Set();
      const mend = async (raw) => {
        const ours = raw.fields.find((f) => {
          const id = identify(f);
          return (
            f.type !== "file" &&
            run.completed.has(id) &&
            run.completed.get(id) !== f.current &&
            !mended.has(id)
          );
        });
        if (ours) {
          const id = identify(ours);
          mended.add(id);
          const value = run.completed.get(id);
          // The same number with its spaces removed is still the same number.
          if (ours.current && agrees(ours, { value }, profile)) run.completed.set(id, ours.current);
          else await put(ours, value);
          return true;
        }
        for (const { id, field, right, value } of guesses(raw, profile, run.completed, run.original)) {
          if (right) run.completed.set(id, field.current);
          else if (!mended.has(id)) {
            mended.add(id);
            await put(field, value);
            return true;
          }
        }
        return false;
      };
      let quiet = false;
      for (let i = 0; i < 90; i++) {
        const raw = await run.browser.read();
        assertActive(run);
        if (raw.blocked) {
          run.phase = "manual";
          return needs(
            raw.blocked === "sign-in"
              ? "Sign in on the employer’s site."
              : "Complete the employer’s verification.",
          );
        }
        run.original ||= new Map(raw.fields.map((f) => [identify(f), f.current]));
        const fields = fieldPlan(raw, profile, run.completed);
        const wanted = fields.filter(
          (f) =>
            !f.filled &&
            // One more go at a field that was redrawn while being filled.
            (tries.get(f.id) || 0) < (quiet ? 2 : 1) &&
            !run.completed.has(f.id) &&
            (f.suggested ||
              (f.type === "file" && policy.document && /r[eé]sum[eé]|\bcv\b|curriculum/i.test(f.label))),
        );
        // The résumé goes first, so the site's own guesses never come last.
        const field = wanted.find((f) => f.type === "file") || wanted[0];
        if (!field) {
          if (await mend(raw)) {
            quiet = false;
            continue;
          }
          if (quiet) break;
          await settled(run, 4000, 700, 300);
          quiet = true;
          continue;
        }
        quiet = false;
        tries.set(field.id, (tries.get(field.id) || 0) + 1);
        await authorize();
        try {
          await answer(
            run,
            {
              field: field.id,
              action: field.type === "file" ? "attach" : "fill",
              value: field.suggested?.value,
              document: policy.document,
              confirm: true,
            },
            raw,
          );
        } catch (e) {
          // One stubborn answer shouldn't leave the rest of the form empty.
          // A required one is still reported below.
          assertActive(run);
          if (!(e instanceof Problem) || field.type === "file") throw e;
        }
        run.revision++;
        run.touched = Date.now();
        if (field.type === "file") await settled(run);
      }
      let raw = await run.browser.read();
      // The send button comes back once the résumé has finished uploading.
      for (let i = 0; i < 24 && policy.mode === "submit" && raw.fields.length && !raw.canReview; i++) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        assertActive(run);
        raw = await run.browser.read();
      }
      const fields = fieldPlan(raw, profile, run.completed);
      run.phase = "manual";
      run.revision++;
      if (raw.blocked) return needs("The employer needs you to verify your identity.");
      const questions = await askable(run, raw);
      await run.browser.tidy?.(openFields(raw)[0]);
      if (policy.mode !== "submit") return needs("Review your answers and submit when ready.", questions);
      // An optional question can stay blank. A required one, a choice someone
      // else made, or an unidentified control always needs a human.
      const open = openQuestions(raw);
      if (open.length)
        return needs(
          /r[eé]sum[eé]|\bcv\b/i.test(open[0]) && !policy.document
            ? "This employer needs a résumé. Choose one in Auto apply settings."
            : "Answer “" +
                open[0].slice(0, 90) +
                "”" +
                (open.length > 1 ? " and " + (open.length - 1) + " more" : "") +
                " to finish.",
          questions,
        );
      if (raw.needsConsent && !run.terms)
        return needs(
          "Accept this employer’s terms, or allow standard terms in Auto apply settings.",
          questions,
        );
      if (
        raw.fields.some(
          (f) => run.completed.has(identify(f)) && run.completed.get(identify(f)) !== f.current,
        )
      )
        return needs("The employer’s site keeps changing an answer. Check the form before it’s sent.");
      if (
        !raw.canReview ||
        raw.unsupported ||
        fields.some((f) => f.filled && !f.confirmed && ["checkbox", "radio"].includes(f.type)) ||
        !fields.some((f) => f.confirmed && profile.email && same(f.current, profile.email)) ||
        !fields.some(
          (f) =>
            f.confirmed &&
            profile.name &&
            (same(f.current, profile.name) || same(f.current, profile.name.split(" ")[0])),
        ) ||
        (policy.document && !fields.some((f) => f.type === "file" && f.confirmed))
      )
        return needs("This form needs your review before it can be sent.");
      await authorize();
      const before = stamp(raw);
      await act(run, { action: "review", revision: run.revision });
      run.revision++;
      if (!run.review || before !== run.review.hash) {
        run.review = null;
        return needs("The employer changed the form. Check your answers.");
      }
      return { ...state(run), filled: run.completed.size, review: run.review.id };
    } catch (e) {
      if (!active(run)) throw expired();
      run.review = null;
      return needs(e instanceof Problem ? e.message : "Check the form before continuing.");
    } finally {
      run.terms = false;
      run.given = undefined;
      run.busy = false;
    }
  }
  // Everything still open, asked at once so one visit is enough.
  async function askable(run, raw) {
    const questions = askQuestions(raw);
    for (const q of questions.filter((q) => q.type === "combobox").slice(0, 10)) {
      const field = raw.fields.find((f) => identify(f) === q.field);
      const options = field && (await run.browser.choices?.(field));
      if (options?.length) q.options = options;
    }
    if (raw.needsConsent && !run.terms)
      questions.push({
        key: "terms",
        type: "terms",
        question: "Accept this employer’s application and privacy terms",
      });
    return questions.map(({ field, ...q }) => q);
  }
  async function handle(owner, session, route, body, background = false, checked) {
    if (route === "start") {
      if (typeof body.jobId !== "string") throw new Problem("Choose an application.");
      const track = trackFor(owner, body.jobId);
      const target = portalTarget(track.job);
      if (!target) throw new Problem("This employer needs you to use its own website.");
      if (store.attempted(owner, body.jobId))
        throw checkForm(
          "Submission was already attempted. Check the employer portal or your email before recording the result.",
        );
      for (const run of runs.values()) {
        if (run.owner !== owner) continue;
        if (run.jobId !== body.jobId && (background || run.background)) continue;
        if (!background && run.session === session && run.jobId === body.jobId && run.phase !== "failed")
          return state(run);
        if (run.phase !== "failed" && !run.browser?.isClosed())
          throw checkForm("Close your other live form first.");
        drop(run);
      }
      // Forms waiting for someone don't hold up the ones still being filled.
      const working = [...runs.values()].filter((run) => !run.paused).length;
      if (working > atOnce() || runs.size > atOnce() + keptOpen + 1)
        throw new Problem("Close an unused application window first.", 429);
      const run = {
        token: randomUUID(),
        background,
        jobId: body.jobId,
        owner,
        session,
        origin: new URL(target).hostname,
        phase: "checking",
        touched: Date.now(),
        revision: 0,
        completed: new Map(),
      };
      runs.set(run.token, run);
      run.boot = boot(run, track.job, body.compact === true, checked);
      return state(run);
    }
    const run = runs.get(body.token);
    if (!run || run.owner !== owner || run.session !== session) throw expired();
    if (route === "stop") {
      drop(run);
      return null;
    }
    assertActive(run);
    try {
      trackFor(owner, run.jobId);
    } catch (e) {
      drop(run);
      throw e;
    }
    if (Date.now() - run.touched > lifetime) {
      drop(run);
      throw expired();
    }
    if (run.busy) throw checkForm("One form action is still in progress.");
    run.busy = true;
    try {
      if (route === "action") {
        run.touched = Date.now();
        await act(run, body);
        run.revision++;
      } else if (route !== "status") throw new Problem("Unknown form request.", 404);
      return await snapshot(run);
    } catch (e) {
      if (e instanceof Problem) throw e;
      throw new Problem(
        "The page changed while UpNext was reading it. Check the form before continuing.",
        409,
      );
    } finally {
      run.busy = false;
    }
  }
  return {
    handle,
    prepare,
    resume,
    reopen,
    stop,
    // Nothing is opened here: only the browser gets ready.
    warm() {
      if (headStart) pool.warm();
    },
    close() {
      clearInterval(cleaner);
      stop();
      pool.close();
    },
  };
}
