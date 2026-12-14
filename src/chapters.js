import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { find, all, select, reduced } from "./ui.js";
import {
  agents,
  devices,
  formats,
  distortion,
  composition,
  customization,
  panelRect,
  panelLayout,
  shortcut,
  handset,
  formatMotion,
} from "./vendor/timeline.js";
import { distortionState } from "./vendor/effects.js";

gsap.registerPlugin(SplitText);
const clamp = gsap.utils.clamp(0, 1);
const ease = gsap.parseEase("power2.inOut");
const progress = (value, [a, b]) => clamp((value - a) / (b - a));
const ramp = (value, range) => ease(progress(value, range));

// The preloader mark lands at the responsive navigation logo. Keep the count
// below 100 until the first frame has a drawing surface and the font has loaded.
export function startIntro() {
  const cover = find(".intro");
  if (reduced) {
    cover.hidden = true;
    return async () => {};
  }
  const digits = all(".digits span");
  const mark = cover.querySelector("img");
  const progress = { value: 0 };
  const count = () => {
    const number = String(Math.floor(progress.value)).padStart(3, " ");
    digits.forEach((digit, i) => (digit.textContent = number[i].trim()));
  };
  const loading = gsap.to(progress, { value: 95, duration: 1.5, ease: "power1.out", onUpdate: count });
  return () =>
    new Promise((resolve) => {
      const finishTime = Math.max(0.12, 1.2 - loading.time());
      loading.kill();
      const flight = gsap.timeline();
      flight.to(progress, { value: 100, duration: finishTime, ease: "power1.out", onUpdate: count });
      flight.to(
        digits,
        {
          yPercent: -135,
          scaleY: 1.3,
          transformOrigin: "50% 100%",
          duration: 0.45,
          stagger: 0.025,
          ease: "power3.out",
        },
        "+=.2",
      );
      flight.call(
        () => {
          const start = mark.getBoundingClientRect();
          const target = find(".app-nav__logo img").getBoundingClientRect();
          const dx = target.left - start.left + (target.width - start.width) / 2;
          const dy = target.top - start.top + (target.height - start.height) / 2;
          cover.classList.add("flying");
          gsap.to(mark, {
            x: dx,
            y: dy,
            scale: target.width / start.width,
            duration: 0.9,
            ease: "power3.inOut",
            onComplete: () => (cover.hidden = true),
          });
          introduce();
          resolve();
        },
        [],
        "<.15",
      );
    });
}

function introduce() {
  const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
  // Keep the marquee intact as one letter in the running reveal.
  const splits = all(".hero__title > span").map((group) =>
    SplitText.create(group, {
      type: "words,chars",
      wordsClass: "word",
      charsClass: "letter",
      aria: "none",
      ignore: ".hero__marquee",
    }),
  );
  const letters = all(".hero__title .letter, .hero__title .hero__marquee");
  timeline.from(
    letters,
    {
      transformOrigin: "50% 0%",
      scaleY: 1.4,
      yPercent: 50,
      stagger: 0.025,
      ease: "elastic.out(1,.78)",
      duration: 1.4,
    },
    0.6,
  );
  timeline.from(letters, { opacity: 0, duration: 0.38, stagger: 0.025 }, 0.64);
  const linesAt = 0.6 + (0.8 + (letters.length - 1) * 0.025) * 0.5;
  all(".hero__texts p").forEach((paragraph, i) => {
    const split = SplitText.create(paragraph, { type: "lines", mask: "lines", aria: "auto" });
    splits.push(split);
    timeline.from(
      split.lines,
      { opacity: 0, yPercent: 120, stagger: 0.04, duration: 0.8 },
      linesAt + i * 0.16,
    );
  });
  timeline.from(".app-nav__bar", { opacity: 0, duration: 0.36 }, 0.8);
  timeline.from(
    ".app-nav__logo span",
    { opacity: 0, x: -12, duration: 0.7, ease: "back.out(1.7)" },
    0.8,
  );
  timeline.from(
    ".app-nav__links .app-nav__link, .app-nav__bar .app-nav__sign-in",
    {
      opacity: 0,
      yPercent: 120,
      scaleY: 1.3,
      stagger: 0.05,
      duration: 0.7,
      ease: "back.out(1.7)",
      clearProps: "transform,opacity",
    },
    0.88,
  );
  timeline.from(
    ".app-nav__bar .pill, .app-nav__menu-button",
    { opacity: 0, stagger: 0.06, duration: 0.7 },
    1.1,
  );
  timeline.eventCallback("onComplete", () => splits.forEach((split) => split.revert()));
}

function buildCategoryList(jump) {
  const rows = all(".categories__items li");
  const drum = find(".categories__rows");
  const arrow = find(".categories__arrow");
  const viewport = find(".categories__list");

  rows.forEach((row, i) => {
    row.querySelector("button").onclick = () => jump(6.32 + i * 0.5 + 0.08);
  });
  return (state) => {
    const active = Math.max(0, Math.min(rows.length - 1, Math.floor(state.pick)));
    const offset = rows[active].offsetTop;
    const half = (viewport.clientHeight - rows[active].offsetHeight) / 2;
    const mobile = getComputedStyle(find(".categories")).getPropertyValue("--drum") === "1";
    const duration = reduced ? 0 : 0.52;
    const move = (target, props) =>
      gsap.to(target, { ...props, ease: "power3.out", duration, overwrite: true });
    move(drum, { y: mobile ? half - offset : 0 });
    move(arrow, { y: offset });
    rows.forEach((row, i) => {
      row.querySelector("button").setAttribute("aria-pressed", String(i === active));
      move(row, {
        x: i === active ? arrow.offsetWidth : 0,
        opacity: i === active ? 1 : Math.max(0.06, 0.63 - Math.abs(i - active) * 0.094),
      });
    });
  };
}

function buildSteps(jump) {
  const list = find(".customization__list");
  const steps = all(".customization__step");
  const swatches = document.createElement("span");
  swatches.className = "swatches";
  swatches.setAttribute("aria-hidden", "true");
  swatches.innerHTML = ["#000", "#ede7de", "#8246c4", "#dc2927"]
    .map((shade) => `<i style="--shade:${shade}"></i>`)
    .join("");
  steps[2].querySelector("button").append(swatches);

  steps.forEach(
    (step, i) => (step.querySelector("button").onclick = () => jump(12.77 + i * 0.5 + 0.06)),
  );
  return (value) => {
    const selected = Math.max(0, Math.min(steps.length - 1, Math.floor(value)));
    const viewport = list.parentElement;
    const current = steps[selected];
    const offset = gsap.utils.clamp(
      0,
      Math.max(0, list.offsetHeight - viewport.clientHeight),
      current.offsetTop + (current.offsetHeight - viewport.clientHeight) / 2,
    );
    list.style.transform = "translateY(" + -offset + "px)";
    for (const [index, step] of steps.entries()) {
      step.setAttribute("aria-current", String(index === selected));
      step.querySelector("button").setAttribute("aria-pressed", String(index === selected));
    }
    const color = [2.17, 2.5, 2.8].filter((at) => value >= at).length;
    Array.from(swatches.children).forEach((swatch, i) => swatch.classList.toggle("active", i === color));
  };
}

function buildChat() {
  const turns = [
    ["Open the jobs I’ve saved.", "Here are the roles on your shortlist."],
    ["Why does Orbit fit?", "You used React and SQL in your scheduling app. Orbit needs both."],
    ["Draft a short introduction.", "Draft ready. I included your scheduling app project."],
    ["Remind me to follow up.", "Added a reminder for next Friday."],
  ];
  const messages = find(".messages");
  const prompt = find(".prompt span");
  const chat = find(".agents__chat");
  const frame = find(".agents");
  const words = find(".agents__words");
  const lines = turns
    .flatMap(([question, answer]) => [question, answer])
    .map((line, i) => {
      const element = document.createElement("p");
      element.className = i % 2 ? "answer" : "question";
      element.textContent = line;
      messages.append(element);
      return element;
    });
  const motion = composition.agents;
  return (value) => {
    frame.style.setProperty("--open", ramp(value, motion.grow));
    frame.style.setProperty("--late", ramp(value, motion.opens));
    const entrance = ramp(value, [0.17, 0.24]);
    chat.style.setProperty("--come", entrance);
    chat.style.opacity = entrance;
    words.style.opacity = ramp(value, [0.15, 0.24]) * (1 - ramp(value, [0.38, 0.45]));
    let typed = "";
    for (const [i, turn] of motion.turns.entries()) {
      const [question] = turns[i];
      if (value >= turn.types[0] && value < turn.sends[0])
        typed = question.slice(0, Math.round(question.length * progress(value, turn.types)));
      for (const [j, range] of [turn.sends, turn.replies].entries()) {
        const line = lines[2 * i + j];
        const reveal = ramp(value, range);
        line.hidden = reveal === 0;
        line.style.opacity = reveal;
        line.style.transform = "translateY(" + (1 - reveal) * 16 + "px)";
      }
    }
    prompt.textContent = typed || "Ask UpNext…";
  };
}

function reveal(section, amount) {
  const visible = amount > 0;
  section.style.visibility = visible ? "visible" : "hidden";
  section.style.opacity = amount;
}

export function setupChapters(jump) {
  const sections = all(".story__stage > section");
  const [hero, library, categories, interlude, steps, filters, assistant, phone, schedule] = sections;
  const libraryText = find(".library__text");
  const ride = find(".shortcut__ride");
  const instructions = find(".customization__steps");
  const more = find(".customization__more");
  const fit = find(".distortion__value");
  const bar = find(".distortion__fill");
  const roleTypes = find(".filters");
  const frequency = find(".frequency");
  const time = find(".times");
  const tasks = find(".tasks");
  const scheduleCopy = find(".export__text");
  const actions = [
    scheduleCopy.textContent,
    "Draft an email for each saved role while your devices are off. Review it later.",
    "Find new matches and draft an email for each one, even while your devices are off.",
  ];
  const categoriesAt = buildCategoryList(jump);
  const stepsAt = buildSteps(jump);
  const chatAt = buildChat();
  let lastPick, lastStep, lastActive, lastSchedule;
  const jobs = [0.2, 0.71, 0.54, 0.3];
  Array.from(roleTypes.children).forEach(
    (choice, i) => (choice.onclick = () => jump(16.27 + 3 * jobs[i])),
  );
  Array.from(frequency.children).forEach(
    (choice, i) => (choice.onclick = () => jump(27.76 + 2.2 * [0.29, 0.6, 0.96][i])),
  );
  Array.from(time.children).forEach((choice, i) => (choice.onclick = () => select(time, i)));
  Array.from(tasks.children).forEach(
    (choice, i) =>
      (choice.onclick = () => {
        select(tasks, i);
        scheduleCopy.textContent = actions[i];
      }),
  );
  select(time, 1);
  select(tasks, 0);

  return function render(state, force = false) {
    const { heights: h, progress: opening, over, pick } = state;
    const cut = shortcut(h);
    const setup = customization(h);
    const effect = distortion(h);
    const ai = agents(h);
    const device = devices(h);
    const format = formats(h);

    reveal(hero, 1 - ramp(opening, [0.03, 0.17]));
    const libraryIn = ramp(opening, [0.8, 0.97]);
    const libraryOut = ramp(h, [4.32, 4.63]);
    reveal(library, libraryIn * (1 - libraryOut));
    libraryText.style.transform = "translateY(" + ((1 - libraryIn) * 50 - libraryOut * 55) + "px)";
    reveal(categories, ramp(over, [0.75, 1]) * (1 - ramp(cut, [0, 0.25])));
    if (force || lastPick !== Math.floor(pick)) categoriesAt(state);
    lastPick = Math.floor(pick);
    reveal(interlude, ramp(cut, [0.15, 0.39]) * (1 - ramp(cut, [0.64, 0.91])));
    if (cut > 0 && cut < 1) {
      const x = (0.5 - cut) * (ride.offsetWidth + innerWidth) * 1.12;
      ride.style.transform = "translateX(" + x + "px)";
    }
    const { comes, step } = setup;
    const explain = ramp(step, [4.5, 5.65]);
    const finish = ramp(step, [6.2, 6.95]);
    reveal(steps, ramp(comes, [0.68, 1]) * (1 - finish));
    instructions.style.opacity = 1 - ramp(step, [4, 4.5]);
    instructions.inert = step >= 4.5;
    more.style.opacity = explain;
    more.style.transform = "translateY(" + (1 - explain) * 44 + "px)";
    const stepKey = Math.floor(gsap.utils.clamp(0, 3, step) * 10);
    if (force || lastStep !== stepKey) stepsAt(step);
    lastStep = stepKey;

    reveal(filters, ramp(effect, [0.08, 0.2]) * (1 - ramp(effect, [0.87, 1])));
    if (effect > 0 && effect < 1) {
      const { amount, mode } = distortionState(effect);
      const value = Math.round(65 + (34 * amount) / 260);
      fit.textContent = value + "%";
      bar.style.setProperty("--full", value / 100);
      select(roleTypes, effect < 0.22 ? 0 : Math.round(mode));
    }
    reveal(assistant, ai > 0 ? 1 - ramp(device, handset.clear) : 0);
    if (ai > 0 && device < 0.1) chatAt(ai);
    reveal(phone, ramp(device, handset.words) * (1 - ramp(format, [0, 0.1])));
    reveal(schedule, ramp(format, formatMotion.words) * (1 - ramp(format, formatMotion.unwords)));
    const index = Number(format > 0.445) + Number(format > 0.775);
    if (index !== lastSchedule) select(frequency, index);
    lastSchedule = index;
    const active = sections.find((section) => Number(section.style.opacity) > 0.1);
    if (active !== lastActive || force) {
      for (const section of sections) {
        section.classList.toggle("is-on", section === active);
        section.inert = section !== active;
      }
      lastActive = active;
    }
  };
}

const caption = find(".customization__caption");
export function updateCaption(state, geometry) {
  const { step, comes } = customization(state.heights);
  const visible = step > 1.3 && step < 4.3;
  caption.hidden = !visible;
  if (!visible) return;
  const panel = panelRect(geometry.panel, geometry.later, step);
  const { stage } = panelLayout({ width: innerWidth, height: innerHeight }, panel, comes, step);
  const amount = ramp(step, [1.3, 1.75]) * (1 - ramp(step, [4, 4.3]));
  Object.assign(caption.style, {
    width: stage.width + "px",
    left: stage.left + "px",
    top: stage.top + stage.height * 0.92 + "px",
    transform: "translateY(-" + 100 * amount + "%)",
    opacity: amount,
    fontSize: stage.width * 0.13 + "px",
    color: step > 2.2 && step < 2.5 ? "#1d1d1f" : "white",
  });
}
