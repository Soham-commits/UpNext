// A canvas projection of the same poster choreography for devices without WebGL.
// Share the sequence and the landing points with the 3D renderer so anchors
// continue to line up if the GPU context is lost in the middle of the story.
import { mv as passage, k_ as categoryField, bh as swirl, Gp as scale } from "./vendor/physics.js";
import {
  V as focalLength,
  ie as corners,
  kt as poseCard,
  de as stack,
  M as arrangePanel,
  it as panelCrop,
  F as ring,
  shortcut,
  customization,
  panelRect,
  distortion,
  agents,
  devices,
  formats,
  handset,
  formatMotion,
} from "./vendor/timeline.js";

const clamp = (n) => Math.max(0, Math.min(1, n));

function clip(ctx, { left, top, width, height }, radius = 0) {
  ctx.beginPath();
  if (radius && ctx.roundRect) ctx.roundRect(left, top, width, height, radius);
  else ctx.rect(left, top, width, height);
  ctx.clip();
}

function paintCard(ctx, frame, layout, card, image) {
  if (!image?.naturalWidth || card.shows <= 0) return;
  const aspect = image.naturalWidth / image.naturalHeight;
  const shape = card.shape ?? (aspect >= 1 ? [1, 1 / aspect] : [aspect, 1]);
  const { zoom, shift } = card.lens ?? layout.lens;
  const [bottom, , right, origin] = corners(card, ...shape).map(([x, y, z]) => {
    const k = (zoom * focalLength) / Math.max(1, focalLength - z);
    return [frame.width / 2 + shift[0] + x * k, frame.height / 2 + shift[1] - y * k];
  });
  ctx.save();
  if (card.clip > 1) clip(ctx, layout.field);
  else if (card.clip > 0) clip(ctx, layout.cut, layout.round);
  ctx.globalAlpha = card.shows ?? 1;
  ctx.transform(
    right[0] - origin[0],
    right[1] - origin[1],
    bottom[0] - origin[0],
    bottom[1] - origin[1],
    ...origin,
  );
  if (card.corner) clip(ctx, { left: 0, top: 0, width: 1, height: 1 }, card.corner);
  const crop = shape[0] / shape[1] / aspect;
  const width = image.naturalWidth * Math.min(1, crop);
  const height = image.naturalHeight * Math.min(1, 1 / crop);
  ctx.drawImage(
    image,
    (image.naturalWidth - width) / 2,
    (image.naturalHeight - height) / 2,
    width,
    height,
    0,
    0,
    1,
    1,
  );
  ctx.restore();
}

function paintPhone(ctx, phone, progress, exit, images) {
  const { left, top, width, height } = phone;
  const scale = 1 + 3 * (1 - clamp((progress - handset.warp.cut) / 0.3)) ** 2;
  const image = images[Number(progress > 0.72)];
  ctx.save();
  ctx.globalAlpha = clamp(1 - exit / formatMotion.leave[1]);
  ctx.translate(left + width / 2, top + height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-width / 2, -height / 2);
  clip(ctx, { left: 0, top: 0, width, height }, width * 0.145);
  ctx.fillStyle = "#1d1d1f";
  ctx.fillRect(0, 0, width, height);
  const inset = width * 0.021;
  clip(
    ctx,
    { left: inset, top: inset, width: width - 2 * inset, height: height - 2 * inset },
    width * 0.13,
  );
  if (image.naturalWidth) ctx.drawImage(image, inset, inset, width - 2 * inset, height - 2 * inset);
  ctx.restore();
}

export async function installFallback(canvas, { pictures, backs, count, still }) {
  const surface = document.createElement("canvas");
  surface.className = "story-scene is-drawn";
  surface.setAttribute("aria-hidden", "true");
  const ctx = surface.getContext("2d");
  const images = [
    ...pictures,
    ...backs,
    "/devices/screen-library.webp",
    "/devices/screen-editor.webp",
  ].map((path) => {
    const image = new Image();
    image.src = path;
    return image;
  });
  await Promise.allSettled(images.map((image) => image.decode()));
  const aspects = images
    .slice(0, pictures.length)
    .map((image) => image.naturalWidth / image.naturalHeight || 1);
  const options = { aspects, count, still, fed: false };
  const world = passage(options);
  const field = categoryField(options);
  const screens = images.slice(-2);
  let frame, full, ending;
  canvas.replaceWith(surface);
  return {
    resize(width, height, ratio) {
      ratio = Math.min(ratio, 1.5);
      frame = { width, height };
      full = { ...frame, left: 0, top: 0 };
      surface.width = width * ratio;
      surface.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      world.resize(frame);
      field.resize(frame);
      ending = null;
    },
    frame(delta, cursor, state) {
      const { heights, start } = state;
      const phone = devices(heights);
      const format = formats(heights);
      const paint = (layout) => {
        for (const card of layout.cards) paintCard(ctx, frame, layout, card, images[card.picture]);
      };
      ctx.clearRect(0, 0, frame.width, frame.height);
      if (start.top < frame.height) {
        if (!ending) {
          ending = swirl({ frame, aspects, count, backward: true });
          ending.warm(14);
        }
        if (!still) ending.step(delta, cursor);
        const dy = start.top + (start.height - frame.height) / 2;
        paint({
          cards: ending.poses().map((pose) => poseCard(pose, 325 * scale(frame))),
          lens: { zoom: 1, shift: [0, dy] },
        });
        return;
      }
      if (format >= formatMotion.enter[0]) {
        const layout = ring(format, state.stage, frame, state.jelly);
        if (layout) paint({ ...layout, field: layout.cut });
        return;
      }
      if (phone >= handset.warp.cut) {
        paintPhone(ctx, state.phone, phone, format, screens);
        return;
      }
      const cards = world.step(delta, cursor, state);
      const lens = world.lensAt(world.progress);
      const cut = world.cut ?? full;
      const box = world.box ?? full;
      const layout = field.step(delta, state, {
        cards,
        lens,
        cut,
        box,
        ahead: world.ahead,
        casts: world.casts,
        made: world.made,
      }) ?? { cards, lens, cut, field: box };
      const pile = shortcut(heights);
      if (pile > 0) {
        layout.cards = stack(layout.cards, layout.lens, frame, pile);
        layout.cut = layout.field = full;
      }
      const { comes, step } = customization(heights);
      if (comes > 0) {
        const panel = panelRect(state.panel, state.later, step, state.agents);
        layout.cards = arrangePanel(layout.cards, frame, panel, comes, step, state.agents);
        Object.assign(layout, panelCrop(frame, panel, comes, step, state.agents));
      }
      paint(layout);
      const dim = clamp(distortion(heights) / 0.3) * (1 - clamp(agents(heights) / 0.05));
      if (dim) {
        ctx.fillStyle = "rgba(0,0,0," + dim * 0.25 + ")";
        ctx.fillRect(0, 0, frame.width, frame.height);
      }
    },
  };
}
