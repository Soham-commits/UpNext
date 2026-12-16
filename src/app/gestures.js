import { useEffect, useRef } from "preact/hooks";
import { gestureIntent } from "./browse.js";

export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Only the composited card and the two layers behind it move during a drag.
// The data model changes once, on release, never once per animation frame.
export function useSwipe(id, locked, choose, details) {
  const stack = useRef(null),
    drag = useRef(null),
    suppressClick = useRef(false);
  function reset() {
    drag.current = null;
    const el = stack.current;
    if (!el) return;
    for (const name of ["--x", "--y", "--angle", "--lift", "--tilt", "--progress"])
      el.style.removeProperty(name);
    delete el.dataset.drag;
    delete el.dataset.lean;
  }
  useEffect(() => {
    reset();
    const cancel = () => {
      if (!drag.current) return;
      suppressClick.current = true;
      reset();
    };
    const escape = (e) => {
      if (e.key === "Escape" && drag.current) {
        e.preventDefault();
        cancel();
      }
    };
    window.addEventListener("blur", cancel);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", escape);
    };
  }, [id]);
  function start(e) {
    if (locked || !e.isPrimary || e.button !== 0) return;
    suppressClick.current = false;
    const el = e.currentTarget;
    drag.current = {
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width: el.offsetWidth,
      prev: e.clientX,
      at: e.timeStamp,
      velocity: 0,
      horizontal: false,
    };
    el.setPointerCapture(e.pointerId);
  }
  function motion(e) {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    if (locked) {
      reset();
      return;
    }
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.horizontal) {
      if (Math.hypot(dx, dy) < 7) return;
      suppressClick.current = true;
      if (Math.abs(dx) < Math.abs(dy) * 1.12) {
        reset();
        return;
      }
      g.horizontal = true;
    }
    const elapsed = e.timeStamp - g.at;
    if (elapsed >= 6) {
      g.velocity = (e.clientX - g.prev) / elapsed;
      g.prev = e.clientX;
      g.at = e.timeStamp;
    }
    const el = stack.current;
    const progress = Math.min(1, Math.abs(dx) / (g.width * 0.28));
    el.dataset.drag = "true";
    el.dataset.lean = dx < 0 ? "pass" : "apply";
    el.style.setProperty("--progress", progress);
    el.style.setProperty("--x", dx + "px");
    if (reduced()) return;
    el.style.setProperty("--y", Math.min(36, Math.max(-36, dy * 0.22)) + "px");
    el.style.setProperty("--angle", Math.max(-16, Math.min(16, (dx / g.width) * 18)) + "deg");
    el.style.setProperty("--lift", progress * 0.045);
    el.style.setProperty("--tilt", progress * 2.4 + "deg");
  }
  function end(e) {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    drag.current = null;
    if (!g.horizontal) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    const velocity = e.timeStamp - g.at < 90 ? g.velocity : 0;
    const intent = gestureIntent({ dx, dy, width: g.width, velocity });
    if (!intent || locked) return reset();
    choose(intent);
  }
  const cancel = () => {
    if (drag.current) reset();
  };
  const handlers = {
    onPointerDown: start,
    onPointerMove: motion,
    onPointerUp: end,
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
    onClick: (e) => {
      if (e.detail && suppressClick.current) {
        e.preventDefault();
        suppressClick.current = false;
        return;
      }
      if (!locked) details();
    },
  };
  return { stack, handlers, reset, drag };
}

export function flyOut(stack, choice) {
  const card = stack.querySelector("[data-depth='0']");
  if (!card || reduced()) return null;
  const { left, right, width } = card.getBoundingClientRect();
  const dir = choice === "pass" ? -1 : 1;
  const distance = dir < 0 ? right + width * 0.18 : innerWidth - left + width * 0.18;
  const finish =
    choice === "save"
      ? "translate3d(0,-54px,0) scale(.78)"
      : `translate3d(${dir * Math.min(distance, width * 1.65)}px,-38px,0) rotate(${dir * 18}deg)`;
  const begin = getComputedStyle(card).transform;
  stack.dataset.lean = choice;
  stack.style.setProperty("--progress", 1);
  delete stack.dataset.drag;
  stack.style.setProperty("--lift", 0.045);
  stack.style.setProperty("--tilt", "2.4deg");
  return card.animate(
    [
      { transform: begin, opacity: 1 },
      { opacity: choice === "save" ? 0.6 : 1, offset: 0.54 },
      { transform: finish, opacity: 0 },
    ],
    { duration: choice === "save" ? 225 : 295, easing: "cubic-bezier(.21,.75,.31,1)", fill: "forwards" },
  );
}
