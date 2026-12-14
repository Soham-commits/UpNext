// Precompute the two densest stages off the main thread. A newer cast supersedes
// any unfinished frames after a resize or a change of the starting poses.
import { mv as createPassage, k_ as createField } from "./physics.js";

function* generateFrames({ cast, frame, aspects, count, still, poses, slid, field, wall }) {
  const passage = createPassage({ aspects, count, still, budget: 0 });
  passage.resize(frame);
  passage.castFrom(poses, wall, slid);
  let start = 0;
  while (passage.makeOne()) {
    if (passage.stepsMade - start < 24) continue;
    yield { cast, kind: "passage", steps: passage.packed(start), done: false };
    start = passage.stepsMade;
  }
  yield { cast, kind: "passage", steps: passage.packed(start), done: true };

  const layouts = createField({ aspects, still, budget: 0 });
  layouts.resize(frame);
  layouts.step(
    0,
    { over: 0, field, wall },
    {
      cards: [],
      lens: passage.lensAt(1),
      cut: wall,
      box: wall,
      ahead: passage.ahead,
      casts: cast,
      made: true,
    },
  );
  while (layouts.makeOne()) {
    const pieces = layouts.pieces();
    if (pieces.length) yield { cast, kind: "categories", pieces, done: false };
  }
  yield { cast, kind: "categories", pieces: layouts.pieces(), done: true };
}

function buffersIn(value, buffers = []) {
  if (value instanceof Float64Array) buffers.push(value.buffer);
  else if (value && typeof value === "object") {
    for (const item of Object.values(value)) buffersIn(item, buffers);
  }
  return buffers;
}

let currentCast;
self.onmessage = async ({ data }) => {
  currentCast = data.cast;
  for (const batch of generateFrames(data)) {
    if (currentCast !== data.cast) return;
    self.postMessage(batch, { transfer: buffersIn(batch) });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
