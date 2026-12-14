// Premotio landing page motion, adapted with permission. Visual engine only.
var wt = (e, t) =>
    Math.max((e.to - e.from) * (e.by ?? 1), e.back === void 0 ? e.px / t : (2 * e.px) / t + e.back),
  Tt = (e, t, n, r) =>
    e.back === void 0 ? (t / n) * e.px : Math.max(0, Math.min(e.px, t * r, (n - t) * r));
function Et(e, t, n) {
  let r = t.map(() => 0),
    i = 0;
  for (let [a, o] of t.entries()) {
    let t = o.from + i;
    if (e <= t) break;
    let s = wt(o, n);
    if (e < t + s) {
      let i = (e - t) / s;
      return ((r[a] = Tt(o, e - t, s, n)), { heights: o.from + i * (o.to - o.from), pans: r });
    }
    ((r[a] = o.back === void 0 ? o.px : 0), (i += s - (o.to - o.from)));
  }
  return { heights: e - i, pans: r };
}
function Dt(e, t, n) {
  let r = 0;
  for (let i of t) {
    if (e <= i.from) break;
    let t = wt(i, n);
    if (e < i.to) return i.from + r + ((e - i.from) / (i.to - i.from)) * t;
    r += t - (i.to - i.from);
  }
  return e + r;
}
var Ot = (e, t) => e.reduce((e, n) => e + wt(n, t) - (n.to - n.from), 0);
var It = (e, t, n) => Math.min(n, Math.max(t, e)),
  G = (e, t, n) => e + (t - e) * n,
  Lt = (e, t, n) => {
    let r = It((n - e) / (t - e), 0, 1);
    return r * r * (3 - 2 * r);
  };
function Rt(e) {
  let t = e | 0;
  return () => {
    t = (t + 1831565813) | 0;
    let e = t;
    return (
      (e = Math.imul(e ^ (e >>> 15), e | 1)),
      (e ^= e + Math.imul(e ^ (e >>> 7), e | 61)),
      ((e ^ (e >>> 14)) >>> 0) / 4294967296
    );
  };
}
function zt(e) {
  let t = (e, t, n) => (t[0] - e[0]) * (n[1] - e[1]) - (t[1] - e[1]) * (n[0] - e[0]),
    n = (e) =>
      e.reduce((e, n) => {
        for (; e.length > 1 && t(e.at(-2), e.at(-1), n) <= 0;) e.pop();
        return (e.push(n), e);
      }, []),
    r = e.toSorted((e, t) => e[0] - t[0] || e[1] - t[1]);
  return [...n(r).slice(0, -1), ...n(r.toReversed()).slice(0, -1)];
}
var Bt = (e, t) => e[0] * t[0] + e[1] * t[1] + e[2] * t[2],
  Vt = (e, t) => [e[1] * t[2] - e[2] * t[1], e[2] * t[0] - e[0] * t[2], e[0] * t[1] - e[1] * t[0]],
  Ht = (e, t) => [e[0] * t, e[1] * t, e[2] * t],
  Ut = (e) => Ht(e, 1 / Math.max(1e-12, Math.sqrt(Bt(e, e)))),
  Wt = (e, t) => [
    e[3] * t[0] + e[0] * t[3] + e[1] * t[2] - e[2] * t[1],
    e[3] * t[1] - e[0] * t[2] + e[1] * t[3] + e[2] * t[0],
    e[3] * t[2] + e[0] * t[1] - e[1] * t[0] + e[2] * t[3],
    e[3] * t[3] - e[0] * t[0] - e[1] * t[1] - e[2] * t[2],
  ],
  Gt = (e) => {
    let t = Math.hypot(e[0], e[1], e[2], e[3]);
    return [e[0] / t, e[1] / t, e[2] / t, e[3] / t];
  };
function Kt(e, t) {
  let [n, r, i, a] = e,
    o = Ht(Vt([n, r, i], t), 2),
    s = Vt([n, r, i], o);
  return [t[0] + a * o[0] + s[0], t[1] + a * o[1] + s[1], t[2] + a * o[2] + s[2]];
}
function qt(e, t, n) {
  let [r, i, a] = [Math.cos(e / 2), Math.cos(t / 2), Math.cos(n / 2)],
    [o, s, c] = [Math.sin(e / 2), Math.sin(t / 2), Math.sin(n / 2)];
  return [o * i * a + r * s * c, r * s * a - o * i * c, r * i * c + o * s * a, r * i * a - o * s * c];
}
function Jt(e) {
  let t = Math.sqrt(Bt(e, e));
  if (t < 1e-9) return [0, 0, 0, 1];
  let n = Math.sin(t / 2) / t;
  return [e[0] * n, e[1] * n, e[2] * n, Math.cos(t / 2)];
}
function Yt(e, t, n) {
  let r = e[0] * t[0] + e[1] * t[1] + e[2] * t[2] + e[3] * t[3] < 0 ? -1 : 1;
  return Gt([0, 1, 2, 3].map((i) => e[i] * (1 - n) + t[i] * r * n));
}
var Xt = 1e3,
  Zt = Math.PI * (3 - Math.sqrt(5)),
  Qt = 0.6,
  $t = 0.35,
  en = 0.55,
  tn = [0.7, 1.2],
  nn = (50 * Math.PI) / 180,
  rn = 720 / 1019;
function an(e, t, n) {
  let r = Math.abs(e) - t;
  if (r <= 0) return [e, 0, 0];
  let i = Math.min(r / n, Math.PI / 2);
  return [Math.sign(e) * (t + n * Math.sin(i)), -n * (1 - Math.cos(i)), Math.sign(e) * i];
}
function on(e, t) {
  let [n, r, i] = an(e.middle, e.flat, e.radius),
    [a, o] = an(e.middle + t, e.flat, e.radius),
    [s, c] = [a - n, o - r],
    [l, u] = [Math.cos(i), Math.sin(i)];
  return [G(t, s * l - c * u, e.weight), G(0, s * u + c * l, e.weight)];
}
var sn = (e, t, n, r, i) => ({
  key: e,
  picture: t,
  at: n,
  q: r,
  size: i,
  bend: 0,
  axis: 0,
  flutter: 0,
  phase: 0,
  corner: 0,
  clip: 0,
  haze: 0,
  shape: null,
  tube: null,
});
function cn(e, t) {
  return {
    ...sn(e.n, e.picture, [e.x / e.m, -e.y / e.m, Xt - Xt / e.m], e.q, t),
    bend: e.bend,
    axis: e.axis,
    flutter: e.flutter,
    phase: e.phase,
    ...(e.shows === void 0 ? {} : { shows: e.shows }),
    tube:
      e.toward < 1
        ? {
            along: e.s,
            heading: e.angle,
            roll: e.roll,
            size: t,
            pushed: [e.pushed[0] / e.m, -e.pushed[1] / e.m],
            toward: e.toward,
          }
        : null,
  };
}
var ln = (e, t) => Math.atan2(Math.sin(t - e), Math.cos(t - e)),
  un = (e, t, n, r, i) => ({
    key: e.key,
    picture: e.picture,
    at: r,
    q: i,
    size: G(e.size, t.size, n),
    bend: G(e.bend, t.bend, n),
    axis: e.axis + (ln(2 * e.axis, 2 * t.axis) / 2) * n,
    flutter: G(e.flutter, t.flutter, n),
    phase: e.phase + ln(e.phase, t.phase) * n,
    corner: G(e.corner, t.corner, n),
    clip: G(e.clip, t.clip, n),
    haze: G(e.haze, t.haze, n),
    ...(e.shows === void 0 && t.shows === void 0 ? {} : { shows: G(e.shows ?? 1, t.shows ?? 1, n) }),
    shape: e.shape && t.shape ? [G(e.shape[0], t.shape[0], n), G(e.shape[1], t.shape[1], n)] : e.shape,
    tube: e.tube ? { ...e.tube, toward: G(e.tube.toward, 1, n) } : null,
    drum: t.drum
      ? {
          ...t.drum,
          middle: e.drum ? G(e.drum.middle, t.drum.middle, n) : t.drum.middle,
          weight: G(e.drum?.weight ?? 0, t.drum.weight, n),
        }
      : e.drum && { ...e.drum, weight: G(e.drum.weight, 0, n) },
  });
function dn(e, t, n) {
  return n <= 0
    ? e
    : n >= 1
      ? t
      : un(
          e,
          t,
          n,
          [0, 1, 2].map((r) => G(e.at[r], t.at[r], n)),
          Yt(e.q, t.q, n),
        );
}
var fn = (e, t, n, r, i) => {
  let a = (i * n * e.size) / 2,
    [o, s] = e.drum ? on(e.drum, a) : [a, 0],
    c = Kt(e.q, [(r * t * e.size) / 2, o, s]);
  return [e.at[0] + c[0], e.at[1] + c[1], e.at[2] + c[2]];
};
function pn(e, t, n) {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([r, i]) => fn(e, t, n, r, i));
}
function mn(e, t, n, r) {
  let i = Array.from({ length: r + 1 }, (e, t) => -1 + (2 * t) / r);
  return [...i.map((r) => fn(e, t, n, 1, r)), ...i.toReversed().map((r) => fn(e, t, n, -1, r))];
}
var hn = {
    card: [250, 250 / rn],
    step: [18, -4],
    turn: 2.5,
    sets: [0, 0.34],
    takes: 0.22,
    dip: 0.18,
    jelly: {
      size: 0.06,
      turn: 3,
      bend: 0.25,
      swings: 40,
      dies: 12,
      settles: 0.25,
    },
    still: 0.81,
  },
  gn = { zoom: 1, shift: [0, 0] },
  _n = ({ width: e, height: t }) =>
    e > 1024 ? hn.card[0] * Math.max(0.75, e / 1440) : e > 640 || e > t ? 225 : 150;
function vn(e) {
  let t = _n(e),
    n = t / hn.card[0],
    r = (t * hn.card[1]) / hn.card[0];
  return Array.from({ length: 9 }, (i, a) => ({
    x: e.width / 2 + (a - 4) * hn.step[0] * n,
    y: e.height / 2 + (a - 4) * hn.step[1] * n,
    width: t,
    height: r,
    turn: -10 + hn.turn * a,
  }));
}
var yn = (e) => {
  let t = It(e, 0, 1);
  return t * t * t * (t * (6 * t - 15) + 10);
};
function bn(e, t, n, r) {
  let i = hn,
    a = vn(n),
    o = [i.card[0] / i.card[1], 1],
    s = 9 - Math.min(9, e.length);
  return e.slice(-9).map((e, c) => {
    let l = s + c,
      u = a[l],
      d = e.lens ?? t,
      f = Math.max(1, Xt - e.at[2]),
      p = (d.zoom * Xt) / f,
      [m, h] = [n.width / 2 + d.shift[0] + p * e.at[0], n.height / 2 + d.shift[1] - p * e.at[1]],
      g = (-2 * Math.atan2(e.q[2], e.q[3]) * 180) / Math.PI,
      _ = G(i.sets[0], i.sets[1], l / 8),
      v = yn((r - _) / i.takes),
      y = r - _ - i.takes,
      b = i.jelly,
      x = y <= 0 ? 0 : Math.exp(-b.dies * y) * Math.sin(b.swings * y) * (1 - Lt(0, b.settles, y)),
      S = G(m, u.x, v),
      C = G(h, u.y, v) + i.dip * n.height * Math.sin(Math.PI * v),
      w = G(e.size * p, u.height, v) * (1 + b.size * x),
      T = G(g, u.turn, v) + Math.sign(u.turn - g || 1) * b.turn * x,
      [E, D] = e.shape ?? o;
    return {
      ...e,
      at: [S - n.width / 2, n.height / 2 - C, 0],
      q: Jt([0, 0, (-T * Math.PI) / 180]),
      size: w,
      shape: [G(E, o[0], v), G(D, o[1], v)],
      bend: G(e.bend, 0, v) + b.bend * x,
      flutter: G(e.flutter, 0, v),
      shows: G(e.shows ?? 1, 1, v),
      haze: G(e.haze, 0, v),
      clip: 0,
      lens: gn,
    };
  });
}
var xn = {
    scroll: 3,
    freeze: [0, 0.04],
    lens: [0, 0.2],
    carousel: [0.04, 0.34],
    land: [0.42, 0.94],
    fly: 0.16,
    mask: [0.7, 0.97],
  },
  Sn = { hero: [0.03, 0.17], library: [xn.mask[0] + 0.1, xn.mask[1]] },
  Cn = { knee: 0.08, most: 0.16 },
  K = {
    stays: 1.32,
    over: 2,
    each: 0.5,
    back: 0.1,
    shortcut: 1.95,
    custom: 1,
    step: 0.5,
    wall: 1.5,
    distort: 3,
    agents: 5.5,
    devices: 2.99,
    export: 2.2,
    last: 0.44,
    handover: 0.1 + Cn.most,
  },
  wn = 1.4,
  Tn = (e) => wn * e,
  En = xn.scroll + K.stays + K.over + 7 * K.each,
  Dn = En + K.shortcut,
  On = Dn + K.custom + 4 * K.step + K.wall,
  kn = On + K.distort,
  An = kn + K.agents,
  jn = An + K.devices,
  Mn = jn + K.export + K.last + K.handover,
  Nn = { categories: [0, 0.25], title: [0.15, 0.45] },
  Pn = (e) => It((e - En) / K.shortcut, 0, 1),
  Fn = (e) => ({
    comes: It((e - Dn) / K.custom, 0, 1),
    step: (e - Dn - K.custom) / K.step,
  }),
  In = (e) => It((e - On) / K.distort, 0, 1),
  Ln = (e) => It((e - kn) / K.agents, 0, 1),
  Rn = (e) => It((e - An) / K.devices, 0, 1),
  zn = (e) => Math.max(0, (e - jn) / K.export),
  Bn = [0.65, 1],
  Vn = { library: [-0.1125, 0.1375], words: [0.75, 1] },
  Hn = 0.025,
  Un = (e) => 1 + (e * K.each) / K.over,
  Wn = { pace: 1, steps: 200, fade: 0.15 },
  Gn = [xn.land[1] * xn.scroll, xn.scroll + K.stays + 0.05 * K.over],
  Kn = 0.15,
  qn = xn.scroll * (1 - xn.land[1]) + 0.4 + 0.05 * K.over,
  Jn = 0.15;
function Yn(e) {
  let [t, n] = [Gn[1] - Gn[0], It(e, 0, Gn[1] - Gn[0])];
  if (t <= qn) return 1 - n / t;
  if (n <= Jn) return 1 - n / qn;
  let r = (t - Jn) / (qn - Jn),
    i = (n - Jn) / (t - Jn);
  return i >= 1 ? 0 : 1 - (Jn + (qn - Jn) * (1 - (1 - i) ** r)) / qn;
}
function Xn(e) {
  let t = Kn,
    n = It(e, 0, 1),
    r = (e) => t * (e ** 3 - e ** 4 / 2),
    i =
      r(Math.min(n, t) / t) +
      Math.max(0, Math.min(n, 0.85) - t) +
      (n > 0.85 ? t / 2 - r((1 - n) / t) : 0);
  return n >= 1 ? 1 : i / 0.85;
}
function Zn(e) {
  let t = Math.max(0, e - xn.scroll);
  return {
    progress: It(e / xn.scroll, 0, 1),
    slide: Xn(Yn(Gn[1] - e)),
    over: It((t - K.stays) / K.over, 0, 1),
    pick: (t - K.stays - K.over) / K.each,
  };
}
function Qn(e, t) {
  let n = It(t, 0, 6);
  for (; n < 6 && e >= n + 1;) n++;
  for (; n > 0 && e < n - K.back;) n--;
  return n;
}
function $n(e, t) {
  let n = It(t, 0, 3);
  for (; n < 3 && e >= n + 1;) n++;
  for (; n > 0 && e < n - K.back;) n--;
  return n;
}
var er = (e, [t, n]) => It((e - t) / (n - t), 0, 1),
  tr = (e) => {
    let t = It(e, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  },
  nr = (e) => 1 - Lt(xn.freeze[0], xn.freeze[1], e),
  rr = (e, [t, n]) => tr((e - t) / (n - t)),
  ir = xn.land[1] - xn.fly,
  ar = 1.5 / K.step,
  or = {
    panel: 755 / 698,
    shot: [680.4 / 755, 2880 / 1536],
    corners: { panel: 20 / 755, shot: 12 / 680.4 },
    stage: [1037 / 2880, 152 / 1536, 726 / 2880, 1026 / 1536],
    track: [632 / 2880, 1400 / 1536, 1536 / 2880, 104 / 1536],
    rises: [0, 0.3],
    sets: [-2 + hn.sets[0] * ar, -2 + hn.sets[1] * ar],
    takes: hn.takes * ar,
    stack: { fit: 0.86 },
    zone: { lights: [0.5, 0.9], goes: 0.2 },
    lays: [0.1, 0.5],
    lane: { card: 0.62, gap: 0.06, hold: 0.25, moves: 6 },
    zooms: [1, 1.4],
    fill: 0.86,
    back: [3, 3.3],
    backs: [
      [2.05, 2.3],
      [2.37, 2.62],
      [2.69, 2.94],
    ],
    push: [3.35, 3.65],
    rosette: { card: 0.32, out: 0.18 },
    spins: [3.55, 4.4],
    spin: 60,
    rests: [4.1, 4.9],
    walls: [4.2, 5],
    wall: {
      card: 370.8 / 1080,
      gap: 27 / 1080,
      columns: 5,
      rows: 5,
      speed: 0.5,
      gathers: 0.6,
    },
    unfills: [4.2, 4.7],
    deep: [7, 8.8],
    agents: {
      moves: 0.01,
      undeep: [0.02, 0.2],
      grow: [0.29, 0.42],
      opens: [0.36, 0.48],
      fades: 0.02,
      turns: [
        {
          types: [0.3, 0.36],
          sends: [0.36, 0.4],
          replies: [0.48, 0.5],
          changes: [0.5, 0.55],
        },
        {
          types: [0.52, 0.58],
          sends: [0.59, 0.62],
          replies: [0.62, 0.64],
          changes: [0.64, 0.7],
        },
        {
          types: [0.68, 0.74],
          sends: [0.75, 0.78],
          replies: [0.78, 0.8],
          changes: [0.8, 0.86],
        },
        {
          types: [0.85, 0.9],
          sends: [0.91, 0.94],
          replies: [0.94, 0.96],
          changes: [0.96, 0.99],
        },
      ],
      ring: { count: 16, radius: 0.36, card: 0.17, tilt: [50, -28], pace: 3 },
      carousel: {
        count: 10,
        radius: 0.32,
        card: 0.22,
        tilt: 8,
        lift: 0.05,
        pace: 1.2,
      },
      whip: 1.8,
    },
  },
  sr = {
    aspect: 1440 / 900,
    stage: [458.125 / 1440, 76 / 900, 483.75 / 1440, 645 / 900],
    sound: [473.125 / 1440, 76 / 900, 453.75 / 1440, 605 / 900],
    corner: 8 / 868,
  },
  cr = (e) => 4 + (K.wall + K.distort + e * K.agents) / K.step,
  lr = [
    `panel-dark`,
    `shot`,
    `black`,
    `drop`,
    `drop-lit`,
    `cream`,
    `purple`,
    `red`,
    `editor-2`,
    `editor-3`,
    `editor-4`,
    `editor-5`,
    `editor-6`,
  ],
  ur = Object.fromEntries(lr.map((e, t) => [e, 9 + t])),
  dr = [`cream`, `purple`, `red`],
  fr = 9e7,
  pr = 8e7,
  mr = [rn, 1],
  hr = (or.stage[2] * or.shot[1]) / or.stage[3],
  gr = { zoom: 1, shift: [0, 0] },
  _r = (e) => {
    let t = hn.jelly;
    return e > 0 ? Math.exp(-t.dies * e) * Math.sin(t.swings * e) * (1 - Lt(0, t.settles, e)) : 0;
  },
  vr = (e) => {
    let t = It(e, 0, 1);
    return t * t * t * (t * (6 * t - 15) + 10);
  },
  yr = (e, [t, n]) => It((e - t) / (n - t), 0, 1),
  br = (e) => or.backs.reduce((t, n) => t + vr(yr(e, n)), 0),
  xr = (e, t) => e - t * Math.round(e / t),
  Sr = (e) => [e.left + e.width / 2, e.top + e.height / 2],
  Cr = ([e, t], n, r) => ({
    left: e - n / 2,
    top: t - r / 2,
    width: n,
    height: r,
  }),
  wr = (e, t = or.shot[1]) => {
    let n = or.shot[0] * e.width;
    return Cr(Sr(e), n, n / t);
  },
  Tr = (e, [t, n, r, i]) => ({
    left: e.left + t * e.width,
    top: e.top + n * e.height,
    width: r * e.width,
    height: i * e.height,
  }),
  Er = (e) => Tr(e, or.track),
  Dr = (e, t, n) => ({
    left: G(e.left, t.left, n),
    top: G(e.top, t.top, n),
    width: G(e.width, t.width, n),
    height: G(e.height, t.height, n),
  }),
  Or = (e, t) => yr(e, t.map(cr)),
  kr = (e, t) =>
    t && e >= cr(or.agents.moves)
      ? {
          aspect: sr.aspect,
          stage: sr.stage,
          key: 90000010,
          texture: `editor-2`,
          corner: sr.corner,
        }
      : {
          aspect: or.shot[1],
          stage: or.stage,
          key: 90000001,
          texture: `shot`,
          corner: or.corners.shot,
        };
function Ar(e, t, n) {
  let r = or.agents,
    i = vr(Or(e, r.opens)),
    { shot: a, frame: o } = n,
    s = Dr(a, t.picture, i),
    c = (e) => {
      let [t, n] = [a.left - o.left - e, a.top - o.top - e],
        [r, c] = [o.left + o.width - e - (a.left + a.width), o.top + o.height - e - (a.top + a.height)];
      return {
        left: s.left - t * (1 - i),
        top: s.top - n * (1 - i),
        width: s.width + (t + r) * (1 - i),
        height: s.height + (n + c) * (1 - i),
      };
    },
    l = [{ key: 90000010, texture: `editor-2`, shows: 1 }];
  for (let [t, n] of r.turns.entries()) {
    let i = n.changes[0];
    if (e < cr(i)) break;
    l.push({
      key: 90000011 + t,
      texture: `editor-${3 + t}`,
      shows: vr(Or(e, [i, i + r.fades])),
    });
  }
  let u = r.turns[3].changes,
    d = vr(Or(e, [u[0] + r.fades, u[1]]));
  return {
    picture: s,
    stage: Tr(
      s,
      sr.stage.map((e, t) => G(e, sr.sound[t], d)),
    ),
    panel: c(0),
    cut: c(0),
    rounded: G(or.corners.panel * o.width, sr.corner * s.width, i),
    covered: i >= 1,
    layers: l.slice(
      Math.max(
        0,
        l.findLastIndex((e) => e.shows >= 1),
      ),
    ),
    corner: sr.corner,
  };
}
function jr(e, t, n, r, i) {
  let a = or,
    o = (1 - vr(yr(n, a.rises))) * (e.height - t.top + 24),
    s = kr(r, i),
    c = wr(t, s.aspect),
    l = Tr(c, s.stage),
    u = (a.fill * t.height) / l.height,
    [d, f] = Sr(l),
    [p, m] = Sr(t),
    h = u > 1 ? Math.min(1, Math.max(0, (t.height / c.height - 1) / (u - 1))) : 0,
    g = vr(yr(r, a.back)) * (1 - vr(yr(r, a.rests))),
    _ = vr(yr(r, a.zooms)) * (1 - (1 - h) * vr(yr(r, a.back))) * (1 - vr(yr(r, a.rests))),
    v = m - (G(f, m, h) + (Sr(c)[1] - f) * G(1, u, h)),
    y = Math.max(e.width / l.width, e.height / l.height),
    b = a.agents.undeep.map(cr),
    x = y ** (vr(yr(r, a.deep)) * (1 - vr(yr(r, b)))),
    [S, C] = [
      y === 1 ? d : (e.width / 2 - d * y) / (1 - y),
      y === 1 ? f : (e.height / 2 - f * y) / (1 - y),
    ],
    w = ([e, t]) => [S + (e - S) * x, C + (t - C) * x],
    T = i ? vr(yr(r, a.agents.grow.map(cr))) : 0,
    [E, D] = Sr(c),
    [O, k] = i ? Sr(i.shot) : [E, D],
    A = G(1, i ? i.shot.width / c.width : 1, T),
    [j, M] = [G(E, O, T), G(D, k, T)],
    N = G(1, u, _) * x * A,
    [P, F] = w([G(d, p, _), G(f, m, _) + v * g + o]),
    [I, ee] = [j + (P - E) * A, M + (F - D) * A],
    te = ([e, t]) => [I + (e - d) * N, ee + (t - f) * N],
    L = ([e, t]) => [d + (e - I) / N, f + (t - ee) / N],
    ne = (e) => {
      let [t, n] = te(Sr(e));
      return Cr([t, n], e.width * N, e.height * N);
    },
    re =
      i && r >= cr(a.agents.opens[0])
        ? Ar(r, i, { shot: Dr(c, i.shot, T), frame: Dr(i.panel, i.frame, T) })
        : null;
  if (re) {
    let e = re.stage.height / l.height,
      [t, n] = Sr(re.stage),
      r = ([r, i]) => [t + (r - d) * e, n + (i - f) * e];
    return {
      down: o,
      near: _,
      scale: e,
      to: r,
      from: ([r, i]) => [d + (r - t) / e, f + (i - n) / e],
      map: (t) => Cr(r(Sr(t)), t.width * e, t.height * e),
      panelled: () => re.panel,
      late: re,
      pic: s,
      shot: c,
      stage: l,
    };
  }
  return {
    down: o,
    near: _,
    scale: N,
    to: te,
    from: L,
    map: ne,
    panelled: (e) => {
      let [t, n] = w(Sr(e)),
        r = Cr([t, n], e.width * x, e.height * x);
      if (!i || T <= 0) return r;
      let a = i.frame;
      return {
        left: G(r.left, a.left, T),
        top: G(r.top, a.top, T),
        width: G(r.width, a.width, T),
        height: G(r.height, a.height, T),
      };
    },
    late: null,
    pic: s,
    shot: c,
    stage: l,
  };
}
var Mr = (e, t, n, r) => {
  if (r && n >= cr(or.agents.moves)) return r.panel;
  let i = vr(yr(n, or.rests));
  return {
    left: G(e.left, t.left, i),
    top: G(e.top, t.top, i),
    width: G(e.width, t.width, i),
    height: G(e.height, t.height, i),
  };
};
function Nr(e, t, n, r, i) {
  let a = jr(e, t, n, r, i),
    o = a.shot,
    s = a.late;
  return {
    panel: a.panelled({ ...t, top: t.top + a.down }),
    shot: s ? s.picture : a.map(o),
    stage: s ? s.stage : a.map(a.stage),
    track: a.map(Er(o)),
    layers: s?.layers ?? [{ key: a.pic.key, texture: a.pic.texture, shows: 1 }],
    picture: s ? s.layers.at(-1).texture : a.pic.texture,
    corner: s ? s.corner : a.pic.corner,
    covered: s?.covered ?? !1,
    cut: s?.cut ?? null,
    rounded: s?.rounded ?? 0,
  };
}
var Pr = (e, t) => {
  let [n, r] = [Math.max(e.left, t.left), Math.max(e.top, t.top)],
    [i, a] = [
      Math.min(e.left + e.width, t.left + t.width),
      Math.min(e.top + e.height, t.top + t.height),
    ];
  return {
    left: n,
    top: r,
    width: Math.max(0, i - n),
    height: Math.max(0, a - r),
  };
};
function Fr(e, t, n, r, i) {
  let a = Nr(e, t, n, r, i),
    o = a.cut ?? a.panel;
  return {
    cut: o,
    field: Pr(a.stage, o),
    round: a.cut ? a.rounded : or.corners.panel * a.panel.width,
  };
}
var Ir = (e) => {
    let { moves: t, hold: n } = or.lane,
      r = yr(e, [or.lays[1], 3]) * t,
      i = Math.min(Math.floor(r), t - 1);
    return i + vr((r - i) / (1 - n));
  },
  Lr = (e, t) => {
    let n = [],
      r = [];
    for (let { x: i, y: a, turn: o, size: s } of e) {
      let [e, c] = [(s * t[0]) / 2, (s * t[1]) / 2],
        [l, u] = [Math.cos(o), Math.sin(o)];
      for (let [t, o] of [
        [-e, -c],
        [e, -c],
        [e, c],
        [-e, c],
      ])
        (n.push(i + t * l + o * u), r.push(a - t * u + o * l));
    }
    let [i, a] = [Math.min(...n), Math.min(...r)];
    return {
      left: i,
      top: a,
      width: Math.max(...n) - i,
      height: Math.max(...r) - a,
    };
  },
  Rr = (e, t, n) => {
    let [r, i] = [(t - 1) / 2, (n - 1) / 2],
      a = (e, t) => `${e} ${t}`,
      o = new Map(e),
      s = Array.from({ length: 9 }, (t, n) => [...e.values()].filter((e) => e === n).length),
      c = [],
      l = [];
    for (let e = -r; e <= r; e++) for (let t = -i; t <= i; t++) l.push([e, t]);
    l.sort(
      (e, t) =>
        Math.max(Math.abs(e[0]), Math.abs(e[1])) - Math.max(Math.abs(t[0]), Math.abs(t[1])) ||
        e[1] - t[1] ||
        e[0] - t[0],
    );
    for (let [e, t] of l) {
      if (o.has(a(e, t))) continue;
      let r = new Set();
      for (let s of [-1, 0, 1])
        for (let c of [-1, 0, 1]) {
          let l = ((t + c + i + n) % n) - i,
            u = o.get(a(e + s, l));
          u !== void 0 && r.add(u);
        }
      let l = -1;
      for (let e = 0; e < 9; e++) !r.has(e) && (l < 0 || s[e] < s[l]) && (l = e);
      (l < 0 && (l = (e + t + 36) % 9),
        o.set(a(e, t), l),
        s[l]++,
        c.push({ col: e, row: t, picture: l }));
    }
    return c;
  },
  zr = (e, t) => Math.atan2(Math.sin(t - e), Math.cos(t - e));
function Br(e, t, n, r, i, a) {
  let o = or,
    s = e.length,
    c = s - 1,
    l = jr(t, n, r, i, a),
    u = Nr(t, n, r, i, a),
    d = l.stage,
    [f, p] = Sr(d),
    m = ([e, n], r, i, a, o, s, c = mr, l = 0) => ({
      ...a,
      picture: o,
      at: [e - t.width / 2, t.height / 2 - n, 0],
      q: i,
      size: r,
      shape: c,
      corner: l,
      bend: 0,
      flutter: 0,
      tube: null,
      drum: void 0,
      felt: void 0,
      shows: 1,
      haze: 0,
      clip: s,
      lens: gr,
    }),
    h = [0, 0, 0, 1],
    g = e[0],
    _ = (e, t, n, r, i = 0) => ({
      ...m(Sr(t), t.height, h, g, n, r, [t.width / t.height, 1], i),
      key: fr + e,
    }),
    v = [
      _(0, u.panel, ur[`panel-dark`], 0, o.corners.panel),
      ...u.layers.map((e) => ({
        ..._(e.key - fr, u.shot, ur[e.texture], 1, u.corner),
        shows: e.shows,
      })),
      _(2, u.stage, ur.black, 2),
    ],
    y = (e) => G(o.sets[0], o.sets[1], e / c),
    b = y(0) + o.takes,
    x = vr(yr(yr(i, [y(0), b]), o.zone.lights)),
    S = vr(yr(i, [b, b + o.zone.goes]));
  S < 1 &&
    (v.push({ ..._(3, u.stage, ur.drop, 2), shows: 1 - S }),
    x > 0 && v.push({ ..._(7, u.stage, ur[`drop-lit`], 2), shows: x * (1 - S) }));
  let C = -1,
    w = (e, t, n) => {
      let r = vr(yr(i, t));
      (r >= 1 && (C = v.length),
        r > 0 && v.push(_(e, { ...u.stage, top: u.stage.top + (1 - r) * u.stage.height }, n, 2)));
    };
  for (let [e, t] of o.backs.entries()) w(4 + e, t, ur[dr[e]]);
  w(8, o.unfills, ur.black);
  let T = 0.5 * o.corners.panel * u.panel.width,
    E = (e, n) =>
      e.left + n <= 0.5 &&
      e.top + n <= 0.5 &&
      e.left + e.width - n >= t.width - 0.5 &&
      e.top + e.height - n >= t.height - 0.5,
    D = (e, t) =>
      (t < C && e.key >= 90000002 && e.key <= 90000008) ||
      ((e.key <= 90000001 || (e.key >= 90000010 && e.key <= 90000014)) &&
        E(u.stage, 0) &&
        E(u.panel, T) &&
        C >= 0) ||
      (e.key === fr && u.covered),
    O = v.filter((e, t) => !D(e, t));
  ((v.length = 0), v.push(...O));
  let [k, A] = [t.width / 2, t.height / 2],
    j = e.map((e) => ({
      x: k + e.at[0],
      y: A - e.at[1],
      turn: 2 * Math.atan2(e.q[2], e.q[3]),
      size: e.size,
    })),
    M = Lr(j, mr),
    N = o.stack.fit * Math.min(d.width / M.width, d.height / M.height),
    [P, F] = Sr(M),
    I = vr(yr(i, o.lays)),
    ee = o.lane.card * d.height,
    te = ee * mr[0],
    L = te + o.lane.gap * d.width,
    ne = c + Ir(i),
    re = d.width + L + te / 2,
    ie = vr(yr(i, o.push)),
    R = (e) => Math.abs(xr(e - c - Ir(3), s)) <= 1,
    ae = e.map((e, t) => t).filter((e) => !R(e)),
    oe = ((o.spin * Math.PI) / 180) * vr(yr(i, o.spins)),
    se = _r((i - o.push[1]) / ar),
    z = (e) => {
      if (i > o.push[0] && ae.includes(e)) {
        let t = ae.indexOf(e),
          n = (2 * Math.PI * t) / ae.length + oe,
          r = o.rosette.out * d.height,
          i = hn.jelly;
        return {
          at: [f + r * Math.sin(n) + (1 - ie) * re, p - r * Math.cos(n)],
          size: o.rosette.card * d.height * (1 + i.size * se),
          turn: -n + ((i.turn * Math.PI) / 180) * se,
          clip: 2,
          bend: i.bend * se,
        };
      }
      let n = j[e],
        r = [f + (n.x - P) * N, p + (n.y - F) * N],
        a = y(e),
        c = vr((i - a) / o.takes);
      if (c < 1) {
        let [e, i] = l.from([
          G(n.x, r[0], c),
          G(n.y, r[1], c) + hn.dip * t.height * Math.sin(Math.PI * c),
        ]);
        return {
          at: [e, i],
          size: G(n.size, n.size * N, c) / l.scale,
          turn: n.turn,
          clip: 0,
          bend: 0,
        };
      }
      let u = hn.jelly,
        m = _r((i - a - o.takes) / ar),
        h = [f + xr(e - ne, s) * L - ie * re, p];
      return {
        at: [G(r[0], h[0], I), G(r[1], h[1], I)],
        size: G(n.size * N * (1 + u.size * m), ee, I),
        turn: (n.turn + ((u.turn * Math.PI) / 180) * m) * (1 - I),
        clip: 2,
        bend: u.bend * m * (1 - I),
      };
    },
    B = o.wall,
    ce =
      (d.height * Math.max(t.width, hr * t.height)) / Math.max(t.width / (d.width / d.height), t.height),
    V = B.card * ce,
    le = V / mr[0],
    [ue, de] = [V + B.gap * ce, le + B.gap * ce],
    fe = (e) => {
      let t = e - o.walls[0];
      return t > 0 ? B.speed * t * vr(t / B.gathers) : 0;
    },
    pe = fe(i),
    me = (e, t, n = pe) => {
      let r = e & 1 ? 1 : -1;
      return [f + e * ue, p + xr((t + r * n) * de, B.rows * de)];
    },
    he = vr(yr(i, o.walls)),
    ge = null,
    _e = ((o.spin * Math.PI) / 180) * vr(yr(o.walls[0], o.spins));
  if (i > o.walls[0]) {
    let t = new Map(),
      n = (e) => xr(e - c - Ir(3), s);
    for (let r of e.map((e, t) => t).filter(R)) t.set(r, [-1, Math.round(n(r))]);
    let r = (B.card + B.gap) * hr,
      i = (B.card / mr[0] + B.gap) * hr,
      a = ae
        .flatMap((e, t) => {
          let n = (2 * Math.PI * t) / ae.length + _e,
            [a, s] = [o.rosette.out * Math.sin(n), -o.rosette.out * Math.cos(n)];
          return [0, 1].flatMap((t) =>
            [-1, 0, 1].map((n) => ({
              i: e,
              col: t,
              row: n,
              d: Math.round(Math.hypot(a - t * r, s - n * i) * 1e6),
            })),
          );
        })
        .sort((e, t) => e.d - t.d || e.i - t.i || e.col - t.col || e.row - t.row);
    for (let e of a)
      !t.has(e.i) &&
        ![...t.values()].some(([t, n]) => t === e.col && n === e.row) &&
        t.set(e.i, [e.col, e.row]);
    ge = {
      deck: t,
      more: Rr(new Map([...t].map(([t, [n, r]]) => [`${n} ${r}`, e[t].picture])), B.columns, B.rows),
    };
  }
  if (ge && a && i >= cr(o.agents.turns[0].changes[0])) return [...v, ...ve(ge)];
  let H = [];
  for (let [t, n] of e.entries()) {
    let e = z(t);
    if (!ge) {
      H.push({
        ...m(l.to(e.at), e.size * l.scale, Jt([0, 0, e.turn]), n, n.picture, e.clip),
        bend: e.bend,
      });
      continue;
    }
    let [r, a] = ge.deck.get(t),
      s = me(r, a),
      c = l.to([G(e.at[0], s[0], he), G(e.at[1], s[1], he)]),
      u = ae.indexOf(t),
      d = i > o.push[0] && u >= 0 ? -((2 * Math.PI * u) / ae.length + _e) : 0,
      f = G(e.turn, d + zr(d, 0), he);
    H.push(m(c, G(e.size, le, he) * l.scale, Jt([0, 0, f]), n, n.picture, 2));
  }
  function ve(t) {
    let n = o.agents,
      r = d.height,
      a = (i - cr(0)) / (cr(1) - cr(0)),
      [s, c, u] = [0, 1, 2].map((e) => vr(Or(i, n.turns[e].changes))),
      _ = fe(cr(n.turns[0].changes[0])),
      v = (e) => ({ at: e, z: 0, size: le, q: h }),
      y = [
        ...e.map((e, n) => {
          let [r, i] = t.deck.get(n);
          return {
            card: e,
            picture: e.picture,
            key: e.key,
            from: v(me(r, i, _)),
          };
        }),
        ...t.more.map((e) => ({
          card: g,
          picture: e.picture,
          key: pr + (e.col + 50) * 100 + (e.row + 50),
          from: v(me(e.col, e.row, _)),
        })),
      ],
      b = (e) => Math.round((Math.hypot(e.from.at[0] - f, e.from.at[1] - p) / r) * 1e6),
      x = (e) => Math.atan2(e.from.at[0] - f, p - e.from.at[1]),
      S = [...y]
        .sort((e, t) => b(e) - b(t) || e.key - t.key)
        .slice(0, n.ring.count)
        .sort((e, t) => x(e) - x(t) || e.key - t.key),
      C = S.slice(0, n.carousel.count),
      w = { card: g, picture: 4, key: 80009999, from: v([f, p]) },
      T = [...y.filter((e) => !C.includes(e)), w],
      E = Math.PI / 180,
      D = (e, t, n) =>
        Wt(Wt(Jt([0, 0, e.tilt[1] * E * n]), Jt([e.tilt[0] * E * n, 0, 0])), Jt([0, t * n, 0])),
      O = (e, t, n, r = a) => (2 * Math.PI * e) / t + 2 * Math.PI * n.pace * r,
      k = (e, t, n, r) => O(e, t, n) - 2 * Math.PI * Math.round(O(e, t, n, r) / (2 * Math.PI)),
      A = (e, t, n) => {
        let i = O(e, t, n),
          a = Wt(Jt([0, 0, n.tilt[1] * E]), Jt([n.tilt[0] * E, 0, 0])),
          o = n.radius * r,
          s = Kt(a, [o * Math.sin(i), 0, o * Math.cos(i)]);
        return {
          at: [f + s[0], p - s[1]],
          z: s[2],
          size: n.card * r,
          q: Wt(a, Jt([0, i, 0])),
        };
      },
      j = (e, t, n) => {
        let i = (2 * Math.PI * e) / t + 2 * Math.PI * n.pace * a,
          [o, s] = [n.radius * r * Math.sin(i), n.radius * r * Math.cos(i)],
          c = -s * Math.sin(n.tilt * E) + (e % 2 ? 1 : -1) * n.lift * r;
        return { at: [f + o, p - c], z: s, size: n.card * r, q: h };
      },
      M = (e, t, n) => ({
        at: [G(e.at[0], t.at[0], n), G(e.at[1], t.at[1], n)],
        z: G(e.z, t.z, n),
        size: G(e.size, t.size, n),
        q: Yt(e.q, t.q, n),
      }),
      N = (e) => {
        let [t, n] = [e.at[0] - f, e.at[1] - p],
          i = Math.hypot(t, n) || 1;
        return {
          ...e,
          at: [e.at[0] + (t / i) * 1.1 * r, e.at[1] + (n / i) * 1.1 * r],
        };
      },
      P = (e, t) => ({ ...e, at: [e.at[0] + t, e.at[1]] }),
      F = n.whip * d.width,
      I = i >= cr(n.turns[2].changes[0]),
      [ee, te] = [n.turns[0].changes[0], n.turns[1].changes[0]],
      L = S.length;
    return [...y, ...(I ? [w] : [])]
      .map((e) => {
        let t = S.indexOf(e),
          r = C.indexOf(e),
          i =
            t >= 0
              ? {
                  ...M(e.from, A(t, L, n.ring), s),
                  q: D(n.ring, k(t, L, n.ring, ee), s),
                }
              : M(e.from, N(e.from), s);
        return (
          c > 0 &&
            (i =
              r >= 0
                ? {
                    ...M(i, j(r, C.length, n.carousel), c),
                    q: D(n.ring, k(t, L, n.ring, te), 1 - c),
                  }
                : t >= 0
                  ? M(i, N(A(t, L, n.ring)), c)
                  : i),
          I && (i = r >= 0 ? P(i, -F * u) : P(A(T.indexOf(e), T.length, n.ring), F * (1 - u))),
          { o: e, p: i }
        );
      })
      .map(({ o: e, p: t }, n) => ({ o: e, p: t, n }))
      .sort((e, t) => e.p.z - t.p.z || e.n - t.n)
      .map(({ o: e, p: t }) => {
        let n = m(l.to(t.at), t.size * l.scale, t.q, e.card, e.picture, 2);
        return { ...n, key: e.key, at: [n.at[0], n.at[1], t.z * l.scale] };
      });
  }
  if (ge)
    for (let { col: e, row: t, picture: n } of ge.more)
      H.push({
        ...m(l.to(me(e, t)), le * l.scale, h, g, n, 2),
        key: pr + (e + 50) * 100 + (t + 50),
      });
  return [...v, ...H];
}
var Vr = 3 / K.devices,
  Hr = {
    clear: [0, 0.08 * Vr],
    warp: {
      cut: 0.24 * Vr,
      lead: 0.16 * Vr,
      tail: 0.24 * Vr,
      k: 22,
      zoom: 1.3,
    },
    shot: [0.24 * Vr, 0.9333 * Vr],
    frames: 360,
    words: [0.47 * Vr, 0.57 * Vr],
    sheet: [0.6 * Vr, 0.78 * Vr],
    phone: 1.466,
    fov: 2 * Math.atan((18 / 70) * (9 / 16)),
    alive: {
      from: [0.52 * Vr, 0.6 * Vr],
      rise: 0.015,
      period: 5,
      sway: 0.8,
      turn: 8,
      tilt: 5,
      follow: 10,
    },
    aspect: 16 / 9,
    apart: 0.55,
  },
  Ur = (e, [t, n]) => It((e - t) / (n - t), 0, 1),
  Wr = Math.PI / 180,
  Gr = (e) => 1 - (1 - e) ** 4,
  Kr = (e) => Math.sin((e * Math.PI) / 2),
  qr = (e) => e ** 3,
  Jr = (e) => (e < 0.5 ? 4 * e ** 3 : 1 - (-2 * e + 2) ** 3 / 2),
  Yr = (e, t, n, r, i, a) => G(r, i, a(It((e - t) / (n - t), 0, 1)));
function Xr(e) {
  let t = Hr.warp;
  if (e < t.cut - t.lead || e >= t.cut + t.tail) return { k: 0, z: 1 };
  if (e < t.cut) {
    let n = (e - (t.cut - t.lead)) / t.lead;
    return { k: t.k * n ** 4, z: 1 + t.zoom * n ** 2.6 };
  }
  let n = (e - t.cut) / t.tail;
  return { k: t.k * (1 - n) ** 4.2, z: 1 + 0.1 * (1 - n) ** 3 };
}
function Zr(e, t, n) {
  let r = Hr.alive,
    i = Lt(r.from[0], r.from[1], e);
  if (i === 0) return { y: 0, turn: 0, tilt: 0 };
  let a = (2 * Math.PI * t) / r.period;
  return {
    y: i * r.rise * Math.sin(a),
    turn: i * r.turn * Wr * It(n.x, -1, 1),
    tilt: i * Wr * (r.sway * Math.sin(a - 0.6) - r.tilt * It(n.y, -1, 1)),
  };
}
var Qr = (e, t) => e / (2 * t * Math.tan(Hr.fov / 2));
function $r(e, t, n) {
  let r = Hr,
    i = 1 + (r.frames - 1) * Ur(e, r.shot),
    a = (r.phone * t.height) / (2 * Math.tan(r.fov / 2) * n.height),
    o = 1 / Qr(t.height, a),
    [s, c] = [(n.left + n.width / 2 - t.width / 2) * o, -(n.top + n.height / 2 - t.height / 2) * o],
    l = Jr(It((i - 76) / 94, 0, 1)),
    u = i < 76 ? Yr(i, 1, 76, 8.8, 8.2, (e) => e) : G(8.2, a, l),
    d = {
      x: s * l,
      y: c * l,
      z: 0,
      turn: Yr(i, 1, 158, -520 * Wr, 0, Gr),
      tilt: Yr(i, 1, 158, 10 * Wr, 0, Gr),
      lean: 0,
    },
    f = It(t.width / t.height / r.aspect, r.apart, 1),
    p = (e, t, n, r) => {
      let a = qr(It((i - 72) / 78, 0, 1));
      return {
        x: G(e * f, r, a),
        y: 0,
        z: -G(0.35, 1.2, a),
        turn: Yr(i, 1, 240, (n - 470) * Wr, n * Wr, Kr),
        tilt: Yr(i, 1, 240, 8 * Wr, 4 * Wr, Kr),
        lean: t * Wr,
      };
    };
  return {
    distance: u,
    phones: [d, p(-1.28, -5, 120, -4.6), p(1.28, 6, 300, 4.6)],
    sheet: Jr(Ur(e, r.sheet)),
  };
}
var ei = 1 + K.last / K.export,
  ti = {
    leave: [0, 0.1],
    enter: [0.1, 0.2],
    words: [0.125, 0.275],
    rows: [
      [0.165, 0.255],
      [0.19, 0.28],
    ],
    formats: { square: [0.355, 0.535], wide: [0.685, 0.865] },
    out: [ei, ei + 0.18],
    shrink: 0.2,
    unwords: [ei, ei + 0.15],
    unrows: [
      [ei, ei + 0.1],
      [ei + 0.025, ei + 0.125],
    ],
    shapes: [
      [305.94 / 544, 1],
      [439.79 / 544, 439.79 / 544],
      [535.4 / 544, 301.16 / 544],
    ],
    round: 20 / 544,
    ring: { count: 22, radius: 0.35, fill: 0.96, tip: 26, roll: -8, pace: 1 },
    shape: [rn, 1],
  },
  ni = 7e7,
  ri = 9 + lr.indexOf(`black`),
  ii = { zoom: 1, shift: [0, 0] },
  ai = Math.PI / 180,
  oi = (e, [t, n]) => It((e - t) / (n - t), 0, 1),
  si = (e) => (Math.PI / 2) * oi(e, ti.leave) ** 2,
  ci = (e) => -(Math.PI / 2) * (1 - oi(e, ti.enter)) ** 2,
  li = (e) => e * e * (3 - 2 * e),
  ui = (e) => li(oi(e, ti.formats.square)) + li(oi(e, ti.formats.wide)),
  di = (e) => li(oi(e, ti.out)),
  fi = (e) => {
    let t = Math.max(0, Math.min(1, Math.floor(e))),
      [n, r] = [ti.shapes[t], ti.shapes[t + 1]];
    return [n[0] + (r[0] - n[0]) * (e - t), n[1] + (r[1] - n[1]) * (e - t)];
  };
function pi(e, t) {
  let [n, r] = fi(e).map((e) => e * t.height);
  return {
    left: t.left + (t.width - n) / 2,
    top: t.top + (t.height - r) / 2,
    width: n,
    height: r,
  };
}
function mi(e, t, n, r, i) {
  let a = ti.ring,
    o = Jt([0, ci(t), 0]),
    s = Wt(Jt([0, 0, a.roll * ai]), Jt([a.tip * ai, 0, 0])),
    c = a.radius * r.height * n,
    l = (2 * Math.PI * e) / a.count + 2 * Math.PI * a.pace * t,
    u = Kt(o, Kt(s, [c * Math.sin(l), 0, c * Math.cos(l)]));
  return {
    p: u,
    at: [r.left + r.width / 2 - i.width / 2 + u[0], i.height / 2 - (r.top + r.height / 2) + u[1], u[2]],
    q: Wt(o, Wt(s, Jt([0, l, 0]))),
  };
}
function hi(e, t, n, r = { f: ui(e), out: di(e) }) {
  if (e < ti.enter[0]) return null;
  let i = ti.ring,
    a = pi(r.f, t),
    o = di(e),
    s = 1 - o,
    c = 1 - ti.shrink * r.out,
    l = t.height * c,
    u = ci(e),
    d = Jt([0, u, 0]),
    f = [a.left + a.width / 2 - n.width / 2, n.height / 2 - (a.top + a.height / 2), 0],
    p = (e, t, n, r, i) => ({ ...sn(e, t, n, r, i), lens: ii }),
    m = i.radius * l,
    h = (i.fill * 2 * Math.PI * m) / i.count,
    g = h / ti.shape[0],
    _ = Math.hypot(n.width, n.height),
    v = Array.from({ length: i.count }, (r, i) => {
      let { p: a, at: s, q: l } = mi(i, e, c, t, n),
        u = {
          ...p(70000001 + i, i % 9, s, l, g),
          shape: ti.shape,
          bend: -h / m,
        };
      if (o <= 0) return { ...u, clip: 2 };
      let d = Math.hypot(a[0], a[1]) || 1,
        f = [s[0] + (a[0] / d) * _, s[1] + (a[1] / d) * _, s[2]];
      return { ...u, at: [G(s[0], f[0], o), G(s[1], f[1], o), s[2]] };
    })
      .filter((e) => {
        let t = Xt / (Xt - e.at[2]);
        return (
          Math.abs(e.at[0] * t) < n.width / 2 + e.size * t &&
          Math.abs(e.at[1] * t) < n.height / 2 + e.size * t
        );
      })
      .sort((e, t) => e.at[2] - t.at[2] || e.key - t.key),
    [y, b] = [a.width * c, a.height * c],
    x = y * Math.abs(Math.cos(u)),
    [S, C] = [a.left + a.width / 2, a.top + a.height / 2],
    w = { left: S - x / 2, top: C - b / 2, width: x, height: b };
  return s < 0.002
    ? { cards: v, cut: { ...w, width: 0, height: 0 } }
    : {
        cards: [
          {
            ...p(ni, ri, f, d, b),
            shape: [y / b, 1],
            corner: (ti.round * l) / y,
            shows: s,
          },
          ...v,
        ],
        cut: w,
      };
}
var gi = [
    { name: `hero`, from: 0, at: 0 },
    {
      name: `library`,
      from: xn.scroll * Sn.library[0],
      at: xn.scroll,
      till: xn.scroll + K.stays,
      back: 0,
    },
    {
      name: `categories`,
      from: xn.scroll + K.stays + K.over * Vn.words[0],
      at: xn.scroll + K.stays + K.over,
    },
    {
      name: `shortcut`,
      from: En + K.shortcut * Nn.title[0],
      at: En + K.shortcut / 2,
    },
    { name: `customization`, from: Dn, at: Dn + K.custom },
    { name: `distortion`, from: On, at: On + K.distort * 0.32 },
    {
      name: `agents`,
      from: kn,
      at: kn + K.agents * 0.26,
      till: kn + K.agents * or.agents.grow[0],
    },
    {
      name: `devices`,
      from: An + K.devices * Hr.warp.cut,
      at: An + K.devices * Hr.words[1],
    },
    {
      name: `export`,
      from: jn + K.export * ti.leave[1],
      at: jn + K.export * ti.words[1],
      till: jn + K.export * ti.formats.wide[1],
    },
  ],
  _i = (e) => Dn + K.custom + e * K.step,
  vi = [0.24, 0.26],
  yi = [
    { from: xn.scroll + K.stays + K.over, to: En, by: 1.8 },
    { from: _i(0), to: _i(2), by: 1.4 },
    { from: _i(2), to: _i(4), by: 2.8 },
    { from: _i(4), to: On, by: 1.4 },
    { from: kn + K.agents * vi[0], to: kn + K.agents * vi[1], by: 4 },
  ],
  bi = (e) =>
    Math.max(
      0,
      gi.findLastIndex((t) => e >= t.from),
    );
export {
  Jt as N,
  hi as F,
  an as I,
  Fn as L,
  ir as R,
  zn as te,
  dn as z,
  nn as B,
  si as re,
  Xt as V,
  pn as ie,
  $r as ae,
  Yt as U,
  Hr as W,
  Qt as oe,
  mn as ce,
  er as G,
  bn as de,
  qt as fe,
  sn as me,
  nr as q,
  In as he,
  Zt as ge,
  en as ve,
  tn as be,
  Vt as Se,
  Xr as Ce,
  It as Y,
  Bt as Te,
  xn as De,
  Kt as ke,
  K as Ae,
  Ut as Me,
  On as Ne,
  zt as Ie,
  Wn as Be,
  Gn as Ue,
  Wt as qe,
  rr as Ye,
  Pn as Xe,
  Hn as tt,
  Rt as rt,
  Fr as it,
  Ht as ot,
  Zr as dt,
  $t as ft,
  Gt as pt,
  Mr as mt,
  Lt as gt,
  G as vt,
  Sn as wt,
  Rn as Tt,
  Zn as Et,
  Ln as Dt,
  ti as Ot,
  cn as kt,
  Br as M,
  Nr as panelLayout,
  Mr as panelRect,
  ui as formatProgress,
  di as formatExit,
  gi as chapters,
  bi as chapterAt,
  yi as pacing,
  Et as sampleScroll,
  Dt as scrollAt,
  Ot as extraLength,
  Mn as duration,
  Zn as posterState,
  lr as backdrops,
  Fn as customization,
  In as distortion,
  Ln as agents,
  Rn as devices,
  zn as formats,
  or as composition,
  Hr as handset,
  ti as formatMotion,
  Pn as shortcut,
  Qn as selectCategory,
  $n as selectStep,
};
