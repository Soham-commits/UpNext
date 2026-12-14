import gsap from "gsap";

export const find = (selector) => document.querySelector(selector);
export const all = (selector) => Array.from(document.querySelectorAll(selector));
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function select(group, index) {
  for (const [position, choice] of Array.from(group.children).entries()) {
    const selected = String(position === index);
    if (choice.getAttribute("aria-pressed") !== selected) {
      choice.setAttribute("aria-pressed", selected);
    }
  }
}

function setupDialogs(scroll) {
  const preview = find("#preview");
  const tour = find(".tour");
  const image = preview.querySelector("img");
  const phone = preview.querySelector("source");
  const slides = [
    ["library", "matches", "Job matches in software engineering, marketing, finance and nursing"],
    ["editor", "job", "A remote software engineer role at Orbit Studio"],
    ["draft", "draft", "A draft application for Orbit Studio’s software engineer role with a résumé attached"],
    ["tracker", "tracker", "Applications at different stages, from a saved role to an offer"],
  ];
  function slide(i) {
    select(tour, i);
    const [device, desktop, description] = slides[i];
    phone.srcset = "/devices/screen-" + device + ".webp";
    image.src = "/preview/" + desktop + ".webp";
    image.alt = description;
  }
  Array.from(tour.children).forEach((button, i) => (button.onclick = () => slide(i)));
  function show(dialog) {
    scroll?.stop();
    dialog.showModal();
    if (!reduced)
      gsap.fromTo(
        dialog,
        { opacity: 0, y: 16, scale: 0.98 },
        { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "power3.out" },
      );
  }
  preview.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const current = Array.from(tour.children).findIndex(
      (button) => button.getAttribute("aria-pressed") === "true",
    );
    const next = (current + (event.key === "ArrowRight" ? 1 : -1) + slides.length) % slides.length;
    slide(next);
    tour.children[next].focus();
  });
  const showPreview = () => {
    slide(0);
    show(preview);
  };
  for (const button of all("[data-preview]")) button.onclick = showPreview;
  preview.querySelector(".close").onclick = () => preview.close();
  preview.onclose = () => scroll?.start();
  preview.onclick = (event) => {
    if (event.target !== preview) return;
    const { left, right, top, bottom } = preview.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
      preview.close();
  };
}

function rollLink(link) {
  const label = link.textContent;
  link.setAttribute("aria-label", label);
  link.replaceChildren(
    ...Array.from(label, (char) => {
      const span = document.createElement("span");
      span.className = "roll";
      span.textContent = char;
      return span;
    }),
  );
  const motion = gsap.to(link.children, {
    yPercent: -100,
    stagger: 0.017,
    duration: 0.4,
    ease: "power3.inOut",
    paused: true,
  });
  link.onmouseenter = () => motion.play();
  link.onmouseleave = () => motion.reverse();
}

function setupNav(scroll) {
  const bar = find(".app-nav");
  const menu = find("#navigation");
  const shade = find(".menu-shade");
  const links = find(".menu-links");
  const toggle = find(".app-nav__menu-button");
  links.replaceChildren(...all(".app-nav__bar .app-nav__link").map((link) => link.cloneNode(true)));
  const background = all("main, footer");
  let animation;
  function openMenu(open) {
    if (open === !menu.hidden) return;
    animation?.kill();
    toggle.setAttribute("aria-expanded", String(open));
    menu.hidden = shade.hidden = !open;
    for (const element of background) element.inert = open;
    if (!open) {
      if (!find("dialog[open]")) scroll?.start();
      return;
    }
    menu.scrollTop = 0;
    scroll?.stop();
    if (reduced) return;
    animation = gsap.timeline();
    animation
      .fromTo(shade, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" }, 0)
      .fromTo(
        menu,
        { opacity: 0, scaleX: 0.72, scaleY: 0.2, y: -12 },
        {
          opacity: 1,
          scaleX: 1,
          scaleY: 1,
          y: 0,
          duration: 0.42,
          ease: "power3.out",
          clearProps: "transform",
        },
        0,
      )
      .fromTo(
        links.children,
        { opacity: 0, yPercent: 100, scaleY: 1.3 },
        { opacity: 1, yPercent: 0, scaleY: 1, stagger: 0.05, duration: 0.7, ease: "back.out(1.7)" },
        0.14,
      )
      .fromTo(
        menu.querySelector("hr"),
        { scaleX: 0 },
        { scaleX: 1, duration: 0.6, ease: "power3.out" },
        0.3,
      )
      .fromTo(
        menu.querySelector("button"),
        { opacity: 0, y: 15 },
        { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", clearProps: "transform" },
        0.34,
      );
  }
  toggle.onclick = () => openMenu(menu.hidden);
  document.addEventListener("click", (e) => {
    if (toggle.contains(e.target)) return;
    if (!menu.contains(e.target) || e.target.closest("a,button")) openMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      openMenu(false);
      toggle.focus();
    }
  });
  matchMedia("(width > 1024px)").onchange = () => openMenu(false);
  if (!reduced) all(".app-nav__bar .app-nav__link, .app-nav__bar .app-nav__sign-in").forEach(rollLink);
  let previous = scrollY;
  window.addEventListener(
    "scroll",
    () => {
      const y = Math.max(scrollY, 0);
      if (Math.abs(y - previous) < 4 && y > 10) return;
      bar.classList.toggle("app-nav--active", y < 10 || y < previous || !menu.hidden);
      previous = y;
    },
    { passive: true },
  );
}

function setupRuler(scroll) {
  if (!matchMedia("(pointer: fine)").matches) return;
  document.documentElement.classList.add("has-ruler");
  const ruler = find(".scroll-ruler");
  const canvas = ruler.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    ruler.hidden = true;
    document.documentElement.classList.remove("has-ruler");
    return;
  }
  let ratio;
  function render() {
    const { width, height } = canvas;
    const total = document.documentElement.scrollHeight;
    const h = Math.max(40 * ratio, (height * innerHeight) / total);
    const top = ((height - h) * scrollY) / (total - innerHeight);
    ctx.clearRect(0, 0, width, height);
    for (let y = 0; y <= height; y += 11 * ratio) {
      const distance = Math.max(top - y, y - top - h, 0);
      const intensity = Math.max(0, 1 - distance / (56 * ratio));
      ctx.fillStyle = "rgba(116,116,121," + (0.22 + 0.65 * intensity) + ")";
      ctx.fillRect(width * (1 - intensity) * 0.55, y, width, ratio);
    }
  }
  function resize() {
    ratio = Math.min(devicePixelRatio, 2);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    render();
  }
  function drag(e) {
    if (!ruler.hasPointerCapture(e.pointerId)) return;
    const top = ((document.documentElement.scrollHeight - innerHeight) * e.clientY) / innerHeight;
    if (scroll) scroll.scrollTo(top, { immediate: true });
    else window.scrollTo(0, top);
  }
  ruler.onpointerdown = (e) => {
    ruler.setPointerCapture(e.pointerId);
    drag(e);
  };
  ruler.onpointermove = drag;
  addEventListener("scroll", render, { passive: true });
  new ResizeObserver(resize).observe(document.body);
  resize();
}

export function initUI(scroll) {
  setupNav(scroll);
  setupDialogs(scroll);
  setupRuler(scroll);
}
