// Premotio landing page motion, adapted with permission. Visual engine only.
import { Y, vt } from "./timeline.js";
import { Up } from "./physics.js";

var hv = {
    looks: {
      bend: { reach: 45, smear: 18, split: 12 },
      prism: { reach: 55, smear: 30, split: 40 },
      flare: { reach: 42, smear: 44, split: 32 },
      tunnel: { reach: 45, smear: 10, split: 6 },
    },
    modes: [
      {
        mode: `bend`,
        keys: [
          [0, 0],
          [0.3, 190],
          [0.45, 137],
        ],
      },
      {
        mode: `prism`,
        keys: [
          [0.45, 163],
          [0.54, 219],
          [0.62, 159],
        ],
      },
      {
        mode: `flare`,
        keys: [
          [0.62, 203],
          [0.71, 260],
          [0.8, 187],
        ],
      },
      {
        mode: `tunnel`,
        keys: [
          [0.8, 88],
          [0.9, 120],
          [1, 87],
        ],
      },
    ],
    blends: 0.08,
    calms: [0, 0.07],
    dark: [0.08, 0.3],
    lightens: [0, 0.05],
  },
  gv = [`off`, `flare`, `prism`, `bend`],
  _v = 1.2,
  vv = (e) => {
    let t = Y(e, 0, 1);
    return t * t * t * (t * (6 * t - 15) + 10);
  },
  yv = (e, t) => {
    if (t <= e[0][0]) return e[0][1];
    for (let n = 1; n < e.length; n++) {
      let [r, i] = [e[n - 1], e[n]];
      if (t <= i[0]) return vt(r[1], i[1], vv((t - r[0]) / (i[0] - r[0])));
    }
    return e.at(-1)[1];
  };
function bv(e) {
  let t = hv,
    n = Object.fromEntries(Object.keys(t.looks).map((e) => [e, [0, 0, 0]])),
    r = t.modes.map((n, r) => {
      let i = r === 0 ? -1 / 0 : n.keys[0][0],
        a = t.modes[r + 1],
        o = a ? a.keys[0][0] : 1 / 0;
      return (
        (r === 0 ? 1 : vv((e - i + t.blends / 2) / t.blends)) *
        (1 - (a ? vv((e - o + t.blends / 2) / t.blends) : 0))
      );
    }),
    i = 0,
    a = 0;
  for (let [o, s] of t.modes.entries()) {
    let c = r[o],
      l = yv(s.keys, e),
      { reach: u, smear: d, split: f } = t.looks[s.mode],
      p = s.mode === `bend` || s.mode === `tunnel` ? (l / 100) * _v : l / 100,
      m = ((d + f) / 1080) * (s.mode === `prism` ? l / 100 : Math.min(1, l / 100));
    ((n[s.mode] = [p * c, u / 100, m * c]),
      (i += c * gv.indexOf(s.mode === `tunnel` ? `bend` : s.mode)),
      (a += c * l));
  }
  return { look: n, mode: i, amount: e <= 0 ? 0 : a };
}

var $y = { omega: (2 * Math.PI) / 0.6, zeta: 0.3 },
  eb = 1 / 240,
  tb = (e, t) => ({ f: { x: e, v: 0 }, out: { x: t, v: 0 } });
function nb(e, t, n) {
  let r = $y.omega * $y.omega,
    { f: i, out: a } = e;
  for (let e = n; e > 1e-9; e -= eb) {
    let n = Math.min(eb, e);
    ((i = Up(i, r * t.f, n, $y.omega, $y.zeta)), (a = Up(a, r * t.out, n, $y.omega, $y.zeta)));
  }
  return { f: i, out: a };
}

export {
  hv as distortionConfig,
  vv as smooth,
  bv as distortionState,
  tb as initialSpring,
  nb as stepSpring,
};
