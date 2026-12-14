import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { initUI, all, find, reduced } from "./ui.js";
import { startIntro, setupChapters, updateCaption } from "./chapters.js";
import { initialSpring, stepSpring } from "./vendor/effects.js";
import {
  chapters,
  duration,
  pacing,
  posterState,
  sampleScroll,
  scrollAt,
  backdrops,
  formats,
  formatProgress,
  formatExit,
} from "./vendor/timeline.js";

gsap.registerPlugin(ScrollTrigger);
history.scrollRestoration = "manual";
const screen = find(".story__stage");
const room = find(".story__room");
const canvas = find(".story-scene");
const root = document.documentElement;
const touch = matchMedia("(pointer:coarse)").matches;
const sections = all(".story__stage > section");
const anchors = all("[data-story]");
const posters = Array.from({ length: 9 }, (_, i) => "/pictures/" + (i + 1) + ".webp");
const scroll = reduced
  ? null
  : new Lenis({ autoRaf: false, duration: 0.5, easing: (t) => 1 - (1 - t) ** 3 });
const unit = () => innerHeight * 1.4;
let intervals = [],
  frames = [],
  current,
  geometry,
  engine,
  spring,
  lastY;
let ready = false,
  needsLayout = true;
const cursor = { x: 0, y: 0, vx: 0, vy: 0, active: false };
const pointer = { x: 0, y: 0, active: false };

if (!reduced) {
  root.classList.add("is-loading");
  scroll.stop();
  scroll.on("scroll", ScrollTrigger.update);
  window.addEventListener(
    "pointermove",
    (event) => {
      pointer.active = event.pointerType === "mouse" || event.buttons > 0;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    },
    { passive: true },
  );
  for (const type of ["pointerleave", "pointercancel", "pointerup"]) {
    root.addEventListener(type, () => (pointer.active = false));
  }
}

initUI(scroll);
const updateChapters = setupChapters((height) => goTo(positionAt(height)));

function positionAt(height) {
  return Math.round(scrollAt(height, intervals, unit()) * unit());
}
function goTo(y, immediate = reduced) {
  if (!scroll) return window.scrollTo(0, y);
  scroll.scrollTo(y, {
    immediate,
    force: true,
    duration: Math.min(2.4, 0.8 + (0.05 * Math.abs(scrollY - y)) / innerHeight),
    easing: gsap.parseEase("power2.inOut"),
  });
}
function navigate(hash, immediate) {
  const destination = document.getElementById(hash.slice(1));
  if (!destination) return;
  const chapter = chapters[sections.indexOf(destination)];
  const top = chapter ? positionAt(chapter.at) : destination.getBoundingClientRect().top + scrollY;
  goTo(top, immediate);
}
document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState({}, "", link.hash);
  navigate(link.hash, reduced);
});
addEventListener("popstate", () => navigate(location.hash || "#home", true));

function measure() {
  screen.style.height = innerHeight + "px";
  const exportFrame = find(".export__frame");
  const lower = find(".export__lower");
  const title = find(".export__title");
  exportFrame.style.setProperty("--title-end", title.offsetTop + title.offsetHeight + "px");
  exportFrame.style.setProperty("--lower-start", lower.offsetTop + "px");
  exportFrame.style.setProperty("--lower-end", lower.offsetTop + lower.offsetHeight + "px");
  intervals = pacing.map((entry) => ({ ...entry, px: 0 }));
  for (const [index, section] of sections.entries()) {
    const content = section.querySelector("[data-tall]");
    if (!content) continue;
    const px = content.offsetHeight - section.clientHeight;
    content.style.transform = "";
    if (px <= 0) continue;
    const { at, till = at, back } = chapters[index];
    intervals.push({ from: at, to: till, back, px, content });
  }
  intervals.sort((a, b) => a.from - b.from);
  frames = intervals.map((entry) => entry.content);
  room.style.height = positionAt(duration) + "px";
  scroll?.resize();
  engine?.resize(screen.clientWidth, screen.clientHeight, Math.min(devicePixelRatio, touch ? 1.5 : 2));
  needsLayout = true;
}

// The pinned canvas uses viewport-relative coordinates until it exits above the footer.
function bounds() {
  const origin = screen.getBoundingClientRect();
  const rects = {};
  for (const element of anchors) {
    const { left, top, width, height } = element.getBoundingClientRect();
    rects[element.dataset.story] = { left: left - origin.left, top: top - origin.top, width, height };
  }
  return {
    wall: rects.wall,
    field: rects.categories,
    panel: rects.panel,
    later: rects["panel-later"],
    agents: {
      panel: rects["agents-panel"],
      frame: rects["agents-frame"],
      shot: rects["agents-shot"],
      picture: rects["agents-picture"],
    },
    phone: rects["devices-phone"],
    stage: rects["export-room"],
    start: rects.start,
  };
}

function updateProgress(force) {
  const { heights, pans } = sampleScroll(Math.max(0, scrollY) / unit(), intervals, unit());
  frames.forEach((frame, i) => {
    if (frame) frame.style.transform = pans[i] ? "translateY(" + -pans[i] + "px)" : "";
  });
  current = { ...posterState(heights), heights };
  current.pick = Math.min(current.pick, 7);
  updateChapters(current, force);
  geometry = bounds();
  updateCaption(current, geometry);
}

function updateCursor(delta) {
  const velocity = cursor.active && delta > 0 ? 1 / delta : 0;
  cursor.vx += ((pointer.x - cursor.x) * velocity - cursor.vx) * 0.35;
  cursor.vy += ((pointer.y - cursor.y) * velocity - cursor.vy) * 0.35;
  Object.assign(cursor, pointer);
}

function draw(time, elapsed) {
  scroll?.raf(time * 1000);
  if (document.hidden) return;
  const moved = lastY !== scrollY || needsLayout;
  if (moved) {
    updateProgress(needsLayout);
    lastY = scrollY;
    needsLayout = false;
  }
  if (!engine || (ready && reduced && !moved) || document.querySelector("dialog[open]")) return;
  if (geometry.start.top + geometry.start.height <= 0) return;
  if (!moved && current.heights > duration && geometry.start.top >= innerHeight) return;
  const delta = ready && !reduced ? Math.min(0.1, elapsed / 1000) : 0;
  updateCursor(delta);
  const format = formats(current.heights);
  const target = { f: formatProgress(format), out: formatExit(format) };
  spring = !spring || reduced ? initialSpring(target.f, target.out) : stepSpring(spring, target, delta);
  engine.frame(delta, cursor, { ...geometry, ...current, jelly: { f: spring.f.x, out: spring.out.x } });
  canvas.classList.add("is-drawn");
}

function onResize() {
  const position = lastY / room.offsetHeight;
  const wasPinned = position >= 0 && position < 1;
  measure();
  if (wasPinned) goTo(position * room.offsetHeight, true);
  ScrollTrigger.refresh();
}

function setupBelowFold() {
  if (reduced) return;
  gsap.from(".start__title, .start__text, .start__actions", {
    scrollTrigger: { trigger: ".start", start: "top 72%", toggleActions: "play none none reverse" },
    opacity: 0,
    y: 48,
    duration: 0.8,
    stagger: 0.1,
    ease: "power3.out",
  });
  gsap.from(".app-footer__lockup", {
    scrollTrigger: { trigger: ".app-footer", start: "top bottom", end: "top 20%", scrub: true },
    yPercent: 25,
    opacity: 0.35,
  });
}

const sceneOptions = {
  pictures: posters,
  backs: backdrops.map((name) => "/customization/" + name + ".webp"),
  count: innerWidth < 700 ? 12 : 20,
  still: reduced,
  hover: matchMedia("(hover:hover) and (pointer:fine)").matches,
  finger: touch,
  ground: "#f5f5f7",
  scrim: "rgba(0,0,0,0.2)",
  most: touch
    ? Math.ceil(1.25 * Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 1.5))
    : undefined,
};

async function useFallback() {
  canvas.removeEventListener("webglcontextlost", useFallback);
  const oldScene = engine;
  engine = null;
  oldScene?.dispose();
  const { installFallback } = await import("./fallback.js");
  engine = await installFallback(canvas, sceneOptions);
  measure();
}

async function boot() {
  const finishIntro = startIntro();
  const fontReady = document.fonts.load('500 1em "Inter Tight"').catch(() => {});
  try {
    const context = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true,
    });
    if (!context) throw new Error("WebGL is unavailable");
    const { createScene } = await import("./vendor/renderer.js");
    engine = await createScene({ canvas, context, ...sceneOptions });
    await fontReady;
    measure();
    draw(0, 0);
    engine
      .prepare()
      .then(() => (needsLayout = true))
      .catch((error) => console.warn("Preview textures unavailable", error));
    canvas.addEventListener("webglcontextlost", useFallback, { once: true });
  } catch (error) {
    console.info("Using the 2D poster layout.", error.message);
    await useFallback();
  }
  setupBelowFold();
  await finishIntro();
  ready = true;
  root.classList.remove("is-loading");
  scroll?.start();
  addEventListener("resize", onResize);
  gsap.ticker.add(draw);
  if (location.hash) navigate(location.hash, true);
  ScrollTrigger.refresh();
}
boot();
