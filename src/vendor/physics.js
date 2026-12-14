// Premotio landing page motion, adapted with permission. Visual engine only.
import {
  N,
  I,
  R,
  z,
  B,
  V,
  ie,
  U,
  oe,
  ce,
  G,
  fe,
  me,
  q,
  ge,
  ve,
  be,
  Se,
  Y,
  Te,
  De,
  ke,
  Ae,
  Me,
  Ie,
  Be,
  Ue,
  qe,
  Ye,
  tt,
  rt,
  ot,
  ft,
  pt,
  gt,
  vt,
  wt,
  Et,
  kt,
} from "./timeline.js";
var xp = {
    lens: 0.2,
    spread: 0.42,
    nearSmear: 0.24,
    nearSplit: 0.22,
    edge: 0.2,
    farSmear: 0.028,
    farSplit: 0.03,
    wakeShift: 0.011,
    wakeRays: 0.03,
    wakeMost: 0.035,
    wakeGlint: 0.035,
    noseSplit: 0.25,
    noseApart: 20,
    noseRound: 0.08,
  },
  Sp = (e, t) => xp.lens * Math.exp(-((e / t) ** 2) / (2 * xp.spread ** 2));
var jp = { x: 0, y: 0, vx: 0, vy: 0, active: !1 },
  Mp = 1950,
  Np = 4.4,
  Pp = 4.8,
  Fp = 2e3;
function Ip(e, t, n) {
  if (!n.active) return { fx: 0, fy: 0, w: 0 };
  let r = e.x - n.x,
    i = e.y - n.y,
    a = Math.hypot(r, i);
  if (a >= t) return { fx: 0, fy: 0, w: 0 };
  let o = (1 - (a / t) ** 2) ** 2,
    s = Math.hypot(n.vx, n.vy),
    c = Math.min(s, Fp),
    l = a > 0.001 ? r / a : s > 0 ? n.vx / s : 0,
    u = a > 0.001 ? i / a : s > 0 ? n.vy / s : 0,
    d = s > 0 ? (c / s) * Pp : 0;
  return {
    fx: o * (l * (Mp + Np * c) + n.vx * d),
    fy: o * (u * (Mp + Np * c) + n.vy * d),
    w: o,
  };
}
var Lp = 0.08,
  Rp = 0.35,
  zp = 1.45,
  Bp = (e, t) => Lp + 0.92 * gt(Rp * t, zp * t, e),
  Vp = (2 * Math.PI) / 1.15,
  Hp = 0.56;
function Up(e, t, n, r = Vp, i = Hp) {
  let a = (e.v + (t - r * r * e.x) * n) / (1 + 2 * i * r * n);
  return { x: e.x + a * n, v: Y(a, -1e5, 1e5) };
}
function Wp(e, t, n) {
  let r = n * (Math.PI - B);
  if (e < 0) return { rho: t - n, z: e, along: 0, up: 1 };
  let i = Math.PI - Math.min(e, r) / n,
    a = Math.max(0, e - r),
    o = Math.sin(i),
    s = -Math.cos(i);
  return {
    rho: t + n * Math.cos(i) + a * o,
    z: n * Math.sin(i) + a * s,
    along: o,
    up: s,
  };
}
var Gp = (e) => Y(Math.min(e.width, e.height) / 900, 0.55, 1.15),
  Kp = (e) => {
    let t = Math.min(e.width, e.height);
    return { R: Y(0.312 * t, 110, 350), a: Y(0.11 * t, 39, 125) };
  },
  qp = (e, t) =>
    Math.min(
      t.width / 2 / Math.max(1e-9, Math.abs(Math.cos(e))),
      t.height / 2 / Math.max(1e-9, Math.abs(Math.sin(e))),
    ),
  Jp = (e, t) => 325 * Gp(t) * e * 0.8,
  Yp = (e) => Math.hypot(e.width, e.height) / 2 + Jp(be[1], e),
  Xp = (1 + ft) ** oe - ft ** oe,
  Zp = (e) => ((e + ft) ** oe - ft ** oe) / Xp,
  Qp = (e) => (e * Xp + ft ** oe) ** (1 / oe) - ft,
  $p = (e) => e - 2 * (1 - Math.exp(-e / 2)),
  em = (e) => {
    let t = 0,
      n = e + 2;
    for (let r = 0; r < 48; r++) {
      let r = (t + n) / 2;
      $p(r) < e ? (t = r) : (n = r);
    }
    return (t + n) / 2;
  },
  tm = (e) => V - V / ve - e,
  nm = (e) => V / (V - e);
function rm(e, t, n) {
  let r = rt(Math.imul(e + 1, 2654435761)),
    i = e * ge + (r() * 2 - 1) * 0.1,
    a = vt(be[0], be[1], r()),
    o = Math.cos(i),
    s = Math.sin(i),
    c = 325 * Gp(t),
    l = (n >= 1 ? c / n : c) / 2,
    u = Kp(t),
    d = u.R / ve,
    f = u.a / ve,
    p = -l - 0.1 * f,
    m = f * (Math.PI - B) + l,
    h = Wp(m, d, f),
    g = tm(f) + h.z,
    _ = Math.PI / 2 - i,
    v = qe(N([s * (Math.PI / 2 - B), o * (Math.PI / 2 - B), 0]), fe(0, 0, _)),
    y = qp(i, t) + Jp(a, t),
    b = Yp(t),
    x = ve * (m - p);
  return {
    n: e,
    angle: i,
    cos: o,
    sin: s,
    roll: _,
    half: l,
    near: a,
    R: d,
    a: f,
    from: p,
    off: m,
    leaves: v,
    rho: h.rho,
    z: g,
    exit: y,
    freeAt: em(10 * Qp(x / b)),
    life: em(10 * Qp((x + y - h.rho * nm(g)) / b)),
    reach: b,
  };
}
var im = (e, t, n, r, i) => {
    let a = i * i,
      o = a * i;
    return (2 * o - 3 * a + 1) * e + (o - 2 * a + i) * t + (3 * a - 2 * o) * n + (o - a) * r;
  },
  am = 0.4;
function om(e, t) {
  let n = e.reach * Zp($p(Y(t, 0, e.life)) / 10),
    r = ve * (e.off - e.from),
    i,
    a,
    o = e.from + n / ve,
    s = t < e.freeAt,
    c = s ? 0 : gt(e.freeAt, e.freeAt + am, t);
  if (s) {
    let t = Wp(o, e.R, e.a);
    ((i = t.rho), (a = tm(e.a) + t.z));
  } else {
    let t = e.exit - e.rho * nm(e.z),
      o = Y((n - r) / t, 0, 1),
      s = e.exit / e.near,
      c = V - V / e.near,
      l = Math.hypot(s - e.rho, c - e.z);
    ((i = im(e.rho, Math.sin(B) * l, s, s - e.rho, o)), (a = im(e.z, -Math.cos(B) * l, c, c - e.z, o)));
  }
  let l = nm(a),
    u = i * l;
  return {
    r: u,
    s: o,
    wrapped: s,
    toward: c,
    m: l,
    x: u * e.cos,
    y: u * e.sin,
  };
}
function sm(e, t, n) {
  return n <= 0 ? Math.min(e, t) : e <= t - n ? e : e >= t + n ? t : t - (t + n - e) ** 2 / (4 * n);
}
var cm = { full: 2400, bend: 1.1, flutter: 0.05, takes: 10, lets: 5, swing: 4 },
  lm = (e, t) => e[0] * t[0] + e[1] * t[1] + e[2] * t[2],
  um = (e, t, n, r) => {
    let i = Math.abs(n) > Math.abs(e) ? cm.takes : cm.lets,
      a = e - n,
      o = t + i * a,
      s = Math.exp(-i * r);
    return [n + (a + o * r) * s, (t - i * o * r) * s];
  };
function dm(e, t, n, r, i = 1) {
  if (!e)
    return {
      at: t,
      bend: 0,
      bends: 0,
      axis: 0,
      flutter: 0,
      flutters: 0,
      phase: 0,
    };
  if (r <= 0) return { ...e, at: t };
  let a = i / r,
    o = [(t[0] - e.at[0]) * a, (t[1] - e.at[1]) * a, (t[2] - e.at[2]) * a],
    s = Math.hypot(...o),
    c = lm(o, ke(n, [0, 0, 1])),
    l = lm(o, ke(n, [1, 0, 0])),
    u = lm(o, ke(n, [0, 1, 0])),
    d = Math.tanh(-c / cm.full) * cm.bend,
    f = Math.tanh(s / cm.full) * cm.flutter,
    p = Math.hypot(l, u) > 0.3 * Math.abs(c) && s > 1 ? Math.atan2(u, l) : 0,
    [m, h] = um(e.bend, e.bends, d, r),
    [g, _] = um(e.flutter, e.flutters, f, r);
  return {
    at: t,
    bend: m,
    bends: h,
    axis: e.axis + Math.atan(Math.tan(p - e.axis)) * (1 - Math.exp(-r * cm.swing)),
    flutter: g,
    flutters: _,
    phase: e.phase + r * (6 + 12 * Math.min(1, s / cm.full)),
  };
}
function fm(e, t, n) {
  let [r, i] = um(e.bend, e.bends, 0, n),
    [a, o] = um(e.flutter, e.flutters, 0, n);
  return {
    at: t,
    bend: r,
    bends: i,
    axis: e.axis,
    flutter: a,
    flutters: o,
    phase: e.phase,
  };
}
var pm = Math.PI / 8,
  mm = (e) => Math.atan2(Math.sin(2 * e), Math.cos(2 * e)) / 2,
  hm = (e) => Math.atan2(Math.sin(e), Math.cos(e));
function gm(e, t, n, r = !1) {
  let i = r ? t.bend * (1 - gt(0, 0.45, Math.abs(e.bend))) : t.bend,
    a = (n) => e.bend * Math.cos(n - e.axis) ** 2 + i * Math.cos(n - t.axis) ** 2,
    [o, s, c, l] = [e.axis, t.axis].flatMap((e) => [Math.cos(e), Math.sin(e)]),
    [u, d, f] = [e.bend * o * o + i * c * c, e.bend * s * s + i * l * l, e.bend * o * s + i * c * l],
    p = Math.atan2(2 * f, u - d) / 2,
    m =
      Math.abs(e.bend) + Math.abs(i) < 1e-9
        ? t.axis
        : Math.abs(a(p)) >= Math.abs(a(p + Math.PI / 2))
          ? p
          : p + Math.PI / 2,
    h = t.line ?? m,
    [g, _] = [m, m + Math.PI / 2].map((e) => Math.abs(a(e))),
    v = g > 1e-9 ? ((g - _) / g) ** 2 : 0,
    y = t.aim === void 0 ? 0 : mm(m - t.aim),
    b = h + (n > 0 && Math.abs(y) < pm ? y * v : 0),
    x = b + mm(m - b) * (1 - Math.exp(-n * cm.swing)),
    S = e.flutter * Math.cos(e.phase) + t.flutter * Math.cos(t.phase),
    C = e.flutter * Math.sin(e.phase) + t.flutter * Math.sin(t.phase);
  return [
    {
      ...e,
      bend: a(x),
      axis: x,
      flutter: Math.hypot(S, C),
      phase: S === 0 && C === 0 ? e.phase : Math.atan2(C, S),
    },
    { ...t, line: x, aim: m },
  ];
}
var Nm = 1e3,
  Pm = 0.22,
  Fm = 2.6,
  Im = 620;
function Lm(e) {
  let t = rt(e),
    n = Array.from({ length: 4 }, () => {
      let e = t() * 2 - 1,
        n = t() * Math.PI * 2,
        r = [Math.sqrt(1 - e * e) * Math.cos(n), Math.sqrt(1 - e * e) * Math.sin(n), e],
        i = Me(Se(r, Math.abs(r[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])),
        a = ((2 * Math.PI) / Im) * (0.7 + 0.6 * t()),
        o = ot(r, a),
        s = (Pm * Nm) / a;
      return {
        k: o,
        along: ot(Se(o, i), s),
        swirl: ot(i, Fm),
        phase: t() * Math.PI * 2,
        beat: (1 + Math.floor(t() * 3)) * (t() < 0.5 ? -1 : 1),
      };
    });
  return {
    flow: Nm,
    toWay: 1.6,
    gusts: 0.35,
    sway: [0, 0, 0, 0].map(() => t() * Math.PI * 2),
    modes: n,
  };
}
function Rm(e, t) {
  let n = 2 * Math.PI * t;
  return 1 + e.gusts * (0.6 * Math.sin(n + e.sway[0]) + 0.4 * Math.sin(2 * n + e.sway[1]));
}
function zm(e, t, n, r, i) {
  let a = 2 * Math.PI * r,
    o = e.flow * e.gusts * 0.25,
    s = -e.toWay * n[0] + o * Math.sin(a + e.sway[2]),
    c = -e.toWay * n[1] + o * 0.6 * Math.sin(2 * a + e.sway[3]),
    l = 0;
  for (let n of e.modes) {
    let e = Math.cos(Te(n.k, t) + n.phase + n.beat * a);
    ((s += e * n.along[0]), (c += e * n.along[1]), (l += e * n.along[2]));
  }
  return [s * i, c * i, l * i];
}
function Bm(e, t, n, r) {
  let i = 2 * Math.PI * n,
    a = [0, 0, 0];
  for (let n of e.modes) {
    let e = Math.sin(Te(n.k, t) + n.phase + n.beat * i) * r;
    ((a[0] += e * n.swirl[0]), (a[1] += e * n.swirl[1]), (a[2] += e * n.swirl[2]));
  }
  return a;
}
var Vm = 8,
  Hm = 480,
  Um = 4,
  Wm = 0.22,
  Gm = 1.3,
  Km = (e) => gt(0, 0.14, e) * (0.5 + 0.5 * (1 - gt(0.14, 0.7, e))),
  qm = 34;
function Jm(e) {
  let t = new Float32Array(968),
    { air: n } = e,
    r = rt(Math.imul(e.seed + 1, 2246822507)),
    i = (e = 1) => (r() * 2 - 1) * e,
    a = n.flow,
    o = 1 / Hm,
    s = Me([Wm * Math.cos(e.heading), -0.22 * Math.sin(e.heading), 1]),
    c = [i(4e3), i(4e3), i(4e3)],
    l = [0, 0, 0],
    u = [0, 0, 0],
    d = [...e.from],
    f = [0, 0, 0];
  for (let r = 0; r <= Hm; r++) {
    let i = r * o,
      p = Km(i),
      m = e.t0 + i * e.span,
      h = [c[0] + l[0], c[1] + l[1], c[2] + 0.35 * a * i],
      g = zm(n, h, l, m, p),
      _ = ke(d, [0, 0, 1]),
      v = [g[0] - u[0], g[1] - u[1], g[2] - u[2]],
      y = 0.35 * p * a * Rm(n, m),
      b = Me([s[0] * p, s[1] * p, s[2]]),
      x = [v[0] + y * b[0], v[1] + y * b[1], v[2] + y * b[2]];
    if (r % Um === 0) {
      let e = Y(Te(x, _) / (0.8 * a), -1, 1),
        n = Y(Math.sqrt(Te(x, x)) / (0.8 * a), 0, 1);
      t.set([l[0] * Gm, l[1] * Gm, ...d, e, n], (r / Um) * Vm);
    }
    if (r === Hm) break;
    let S = Te(v, _),
      C = [v[0] - S * _[0], v[1] - S * _[1], v[2] - S * _[2]],
      w = Math.sqrt(Te(C, C)),
      T = [0, 1, 2].map((e) => ((8 * S * Math.abs(S)) / a) * _[e] + ((0.8 * w) / a) * C[e]),
      E = Bm(n, h, m, p),
      D = Se(_, b),
      O = qm * (Te(b, _) < 0 ? -1 : 1),
      k = ke(d, [0, 1, 0]),
      A = Math.atan2(-k[0], k[1]) - e.roll,
      j = -68 * Math.sin(Math.atan2(Math.sin(A), Math.cos(A)) / 2),
      M = [0, 1, 2].map((e) => O * D[e] + (e === 2 ? j : 0) + 3 * (E[e] - f[e]) - f[e]);
    ((u = [u[0] + T[0] * o, u[1] + T[1] * o, u[2] + T[2] * o]),
      (l = [l[0] + u[0] * o, l[1] + u[1] * o, 0]),
      (f = [f[0] + M[0] * o, f[1] + M[1] * o, f[2] + M[2] * o]));
    let N = qe([f[0], f[1], f[2], 0], d);
    d = pt([d[0] + 0.5 * o * N[0], d[1] + 0.5 * o * N[1], d[2] + 0.5 * o * N[2], d[3] + 0.5 * o * N[3]]);
  }
  return t;
}
function Ym(e, t) {
  let n = Y(t, 0, 1) * 120,
    r = Math.min(120, Math.floor(n)),
    i = n - r,
    a = (t) => {
      let n = t * Vm;
      return {
        slip: [e[n], e[n + 1]],
        q: [e[n + 2], e[n + 3], e[n + 4], e[n + 5]],
        press: e[n + 6],
        rush: e[n + 7],
      };
    },
    o = a(r);
  if (i === 0) return o;
  let s = a(r + 1),
    c = (e, t) => e + (t - e) * i;
  return {
    slip: [c(o.slip[0], s.slip[0]), c(o.slip[1], s.slip[1])],
    q: U(o.q, s.q, i),
    press: c(o.press, s.press),
    rush: c(o.rush, s.rush),
  };
}
var Xm = 1 / 120,
  Zm = 0.1,
  Qm = 0.6,
  $m = { until: 2.6, times: 1.8 },
  eh = { times: 6, over: 2.5 },
  th = 0.8,
  nh = (e) => 1 + (eh.times - 1) * (1 - gt(0, eh.over, e)),
  rh = 0.42,
  ih = 190,
  ah = 0.003,
  oh = 8e-4,
  sh = 9e-6,
  ch = (2 * Math.PI) / 1.5,
  lh = 0.45,
  uh = 8,
  dh = 0.6,
  fh = (e) => dh * Math.tanh(e / dh),
  ph = 520,
  mh = 1.5,
  hh = 70,
  gh = 3,
  _h = 6,
  vh = 2.5,
  yh = 0.6;
function bh(e) {
  let t = Lm(e.seed ?? 5),
    n = e.frame,
    r = 0,
    i = 0,
    a = 0,
    o = Qm,
    s = [],
    c = () => {
      let t = 0;
      for (let r = 0; r < 64; r++) t += rm(r, n, e.aspects[r % e.aspects.length]).life;
      return t / 64;
    },
    l = c() / e.count,
    u = (r, i) => {
      let a = r % e.aspects.length,
        o = rm(r, n, e.aspects[a]),
        s = rt(Math.imul(r + 1, 3266489909));
      return {
        n: r,
        picture: a,
        born: i,
        rail: o,
        flight: Jm({
          air: t,
          seed: r,
          heading: o.angle,
          roll: o.roll,
          from: o.leaves,
          t0: i / 10,
          span: (o.life - o.freeAt) / 10,
        }),
        axis: Math.PI / 2,
        curl: Math.PI / 2,
        thrown: 0,
        phase: s() * Math.PI * 2,
        offset: { x: { x: 0, v: 0 }, y: { x: 0, v: 0 } },
        felt: [0, 0],
        turn: { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, z: { x: 0, v: 0 } },
      };
    },
    d = (t) => (e.backward ? t.rail.life - (r - t.born) : r - t.born),
    f = (t) => {
      let i = d(t),
        a = om(t.rail, i),
        o = {
          n: t.n,
          picture: t.picture,
          m: a.m,
          wrapped: a.wrapped,
          s: a.s,
          toward: a.toward,
          angle: t.rail.angle,
          roll: t.rail.roll,
          phase: t.phase + r * 9,
          axis: t.axis,
          pushed: [t.offset.x.x, t.offset.y.x],
          ...(e.backward ? { shows: gt(0, th, r - t.born) } : {}),
        };
      if (a.wrapped)
        return {
          ...o,
          x: a.x + t.offset.x.x,
          y: a.y + t.offset.y.x,
          q: t.rail.leaves,
          bend: 0,
          flutter: 0,
        };
      let s = Y((i - t.rail.freeAt) / (t.rail.life - t.rail.freeAt), 0, 1),
        c = Ym(t.flight, s),
        l = Gp(n),
        { thrown: u } = t;
      return {
        ...o,
        axis: t.curl,
        x: a.x + c.slip[0] * l * a.m + t.offset.x.x,
        y: a.y - c.slip[1] * l * a.m + t.offset.y.x,
        q: qe(N([t.turn.x.x, t.turn.y.x, t.turn.z.x]), c.q),
        bend: 1.5 * c.press * (1 - u) + mh * u,
        flutter: 0.045 * c.rush + 0.05 * u,
      };
    },
    p = (e, t, r) => {
      let i = Math.max(ih, rh * Math.min(n.width, n.height)),
        a = Kp(n),
        o = a.R + a.a;
      for (let a of s) {
        let s = f(a),
          c = { x: n.width / 2 + s.x, y: n.height / 2 + s.y },
          l = Ip(c, i, e),
          u = Bp(Math.hypot(s.x - a.offset.x.x, s.y - a.offset.y.x), o),
          p = 1 - Math.exp(-t * uh);
        ((a.felt[0] += (l.fx * u * r - a.felt[0]) * p), (a.felt[1] += (l.fy * u * r - a.felt[1]) * p));
        let [m, h] = a.felt;
        ((a.offset.x = Up(a.offset.x, m, t)), (a.offset.y = Up(a.offset.y, h, t)));
        let g = Math.hypot(a.offset.x.v, a.offset.y.v),
          _ = Math.hypot(g, 0.6 * Vp * Math.hypot(a.offset.x.x, a.offset.y.x)),
          v = gt(0, ph, _) * gt(0, yh, d(a) - a.rail.freeAt);
        a.thrown += (v - a.thrown) * (1 - Math.exp(-t * (v > a.thrown ? _h : vh)));
        let y = g > hh ? Math.atan2(-a.offset.y.v, a.offset.x.v) - a.rail.roll : a.axis;
        a.curl += Math.atan(Math.tan(y - a.curl)) * (1 - Math.exp(-t * gh));
        let b = gt(0, yh, d(a) - a.rail.freeAt),
          x = (c.x - e.x) * h - (c.y - e.y) * m,
          S = ch * ch,
          C = -(a.offset.y.v * ah + h * oh),
          w = -(a.offset.x.v * ah + m * oh);
        ((a.turn.x = Up(a.turn.x, S * b * fh(C), t, ch, lh)),
          (a.turn.y = Up(a.turn.y, S * b * fh(w), t, ch, lh)),
          (a.turn.z = Up(a.turn.z, S * b * fh(-x * sh), t, ch, lh)));
      }
    },
    m = (e, t, n, c) => {
      let d = e * n;
      for (r += d * nh(i + d / 2), i += d; r >= o;)
        (s.push(u(a++, o)), (o += o < $m.until ? l / $m.times : l));
      s = s.filter((e) => r - e.born < e.rail.life);
      for (let n = e; n > 1e-9; n -= Xm) p(t, Math.min(Xm, n), c);
    };
  return {
    get time() {
      return r;
    },
    get sheets() {
      return s;
    },
    get frame() {
      return n;
    },
    step(e, t, n = 1, r = 1) {
      m(Y(e, 0, Zm), t, n, r);
    },
    warm(e) {
      for (let t = 0; t < e; t += Zm) m(Zm, { x: 0, y: 0, vx: 0, vy: 0, active: !1 }, 1, 1);
    },
    resize(t) {
      ((n = t), (l = c() / e.count));
      for (let t of s) {
        let i = d(t),
          a = t.rail;
        t.rail = rm(t.n, n, e.aspects[t.picture]);
        let o =
          i < a.freeAt
            ? (i / a.freeAt) * t.rail.freeAt
            : t.rail.freeAt + ((i - a.freeAt) / (a.life - a.freeAt)) * (t.rail.life - t.rail.freeAt);
        t.born = e.backward ? r - (t.rail.life - o) : r - o;
      }
    },
    poses: () => s.map(f),
  };
}
var xh = (e) => {
    let t = 1 / 0,
      n = 1 / 0,
      r = -1 / 0,
      i = -1 / 0;
    for (let a = 0; a < e.length; a++) {
      let o = e[a];
      (o[0] < t && (t = o[0]), o[0] > r && (r = o[0]), o[1] < n && (n = o[1]), o[1] > i && (i = o[1]));
    }
    return [t, n, r, i];
  },
  Sh = (e, t) => e[2] <= t[0] || t[2] <= e[0] || e[3] <= t[1] || t[3] <= e[1];
function Ch(e, t, n) {
  for (let r = 0; r < e.length; r++) {
    let i = e[r],
      a = e[(r + 1) % e.length],
      o = i[1] - a[1],
      s = a[0] - i[0],
      c = 1 / 0,
      l = -1 / 0,
      u = 1 / 0,
      d = -1 / 0;
    for (let e = 0; e < t.length; e++) {
      let n = t[e][0] * o + t[e][1] * s;
      (n < c && (c = n), n > l && (l = n));
    }
    for (let e = 0; e < n.length; e++) {
      let t = n[e][0] * o + n[e][1] * s;
      (t < u && (u = t), t > d && (d = t));
    }
    if (l <= u || d <= c) return !1;
  }
  return !0;
}
var wh = (e, t) => Ch(e, e, t) && Ch(t, e, t);
function Th(e, t) {
  return !Sh(xh(e), xh(t)) && wh(e, t);
}
var Eh = (e, t) => [e[0] - t[0], e[1] - t[1], e[2] - t[2]],
  Dh = (e, t) => e[0] * t[0] + e[1] * t[1] + e[2] * t[2],
  Oh = (e, t) => [e[1] * t[2] - e[2] * t[1], e[2] * t[0] - e[0] * t[2], e[0] * t[1] - e[1] * t[0]];
function kh(e, t, n) {
  let [r, i, , a] = e.corners,
    o = Oh(Eh(i, r), Eh(a, r)),
    s = Math.hypot(...o) || 1,
    c = Math.sign(Dh(o, Eh(t, r)));
  return n.map((e) => {
    let t = Dh(o, Eh(e, r)) / s;
    return Math.abs(t) < 0.5 ? 0 : Math.sign(t) * c;
  });
}
function Ah(e, t, n) {
  let r = kh(t, n, e.corners),
    i = kh(e, n, t.corners),
    a = r.every((e) => e >= 0) || i.every((e) => e <= 0);
  return a === (i.every((e) => e >= 0) || r.every((e) => e <= 0)) ? 0 : a ? 1 : -1;
}
var jh = (e) => {
  let t = 0;
  for (let n = 0; n < e.length; n++) {
    let [r, i] = e[n],
      [a, o] = e[(n + 1) % e.length];
    t += r * o - a * i;
  }
  return t / 2;
};
function Mh(e, t) {
  let n = jh(t) > 0 ? 1 : -1,
    r = e;
  for (let e = 0; e < t.length && r.length; e++) {
    let [i, a] = t[e],
      [o, s] = t[(e + 1) % t.length],
      c = (e) => n * ((o - i) * (e[1] - a) - (s - a) * (e[0] - i)),
      l = [];
    for (let e = 0; e < r.length; e++) {
      let t = r[e],
        n = r[(e + 1) % r.length],
        i = c(t),
        a = c(n);
      if ((i >= 0 && l.push(t), i * a < 0)) {
        let e = i / (i - a);
        l.push([t[0] + (n[0] - t[0]) * e, t[1] + (n[1] - t[1]) * e]);
      }
    }
    r = l;
  }
  return r;
}
function Nh(e, t, [n, r]) {
  let [i, a, , o] = e.corners,
    s = Oh(Eh(a, i), Eh(o, i));
  return Dh(s, Eh(i, t)) / Dh(s, [n / t[2], -r / t[2], -1]);
}
function Ph(e, t, n) {
  let r = Mh(e.seen, t.seen);
  if (r.length < 3) return 0;
  let i = r.reduce((e, t) => e + t[0], 0) / r.length,
    a = r.reduce((e, t) => e + t[1], 0) / r.length,
    o = [[i, a], ...r.map(([e, t]) => [i + (e - i) * 0.8, a + (t - a) * 0.8])].map((r) => {
      let i = Nh(t, n, r) - Nh(e, n, r);
      return Math.abs(i) < 1e-6 * n[2] ? 0 : Math.sign(i);
    });
  return o.every((e) => e > 0) ? 1 : o.every((e) => e < 0) ? -1 : 0;
}
var Fh = (e, t, n) => {
    let [r, i, , a] = e.corners,
      o = Oh(Eh(i, r), Eh(a, r)),
      s = Math.sqrt(Dh(o, o));
    return t.corners.every((e) => Math.abs(Dh(o, Eh(e, r))) < 1e-6 * n[2] * s);
  },
  Ih = (e, t) => {
    let [n, r] = [e.goal, t.goal];
    if (!n || !r || n.layer === void 0 || r.layer === void 0) return 0;
    let i = (e) => [
        e.reduce((e, t) => e + t[0], 0) / e.length,
        e.reduce((e, t) => e + t[1], 0) / e.length,
      ],
      [a, o] = [i(n.seen), i(r.seen)];
    return Math.hypot(a[0] - o[0], a[1] - o[1]) < 0.001 ? Math.sign(n.layer - r.layer) : 0;
  },
  Lh = 0.02,
  Rh = { ranks: new Map(), shares: new Map() };
function zh(e, t) {
  if (!t.size) return e;
  let n = (e) => t.get(e) ?? e,
    r = (e) => {
      let [t, r] = e.split(`:`).map((e) => n(Number(e)));
      return t < r ? `${t}:${r}` : `${r}:${t}`;
    };
  return {
    ranks: new Map([...e.ranks].map(([e, t]) => [n(e), t])),
    shares: new Map([...e.shares].map(([e, t]) => [r(e), t])),
    met: e.met && new Map([...e.met].map(([e, t]) => [r(e), n(t)])),
  };
}
var Bh = (e, t) => (e.layer === void 0 || t.layer === void 0 ? 0 : Math.sign(e.layer - t.layer)),
  Vh = (e, t) => {
    if (!!e.rises != !!t.rises) {
      let [n, r] = e.rises ? [e, t] : [t, e],
        i = r.sinks ? Math.sign((r.haze ?? 0) - (n.haze ?? 0)) : -1;
      return e === n ? i : -i;
    }
    return Number(!!t.sinks) - Number(!!e.sinks);
  };
function Hh(e, t, n = e.map((e) => xh(e.seen))) {
  let r = e.length,
    i = e.map(() => []),
    a = Array(r).fill(0);
  for (let o = 0; o < r; o++)
    for (let s = o + 1; s < r; s++) {
      if (Sh(n[o], n[s]) || !wh(e[o].seen, e[s].seen)) continue;
      let r = Bh(e[o], e[s]) || Ph(e[o], e[s], t) || Ah(e[o], e[s], t);
      if (r === 0) continue;
      let [c, l] = r === 1 ? [s, o] : [o, s];
      (i[c].push(l), a[l]++);
    }
  let o = Array(r).fill(0),
    s = Array(r).fill(!1);
  for (let t = 0; t < r; t++) {
    let n = -1;
    for (let t = 0; t < r; t++) !s[t] && a[t] === 0 && (n === -1 || e[t].depth > e[n].depth) && (n = t);
    if (n === -1) for (let t = 0; t < r; t++) !s[t] && (n === -1 || e[t].depth > e[n].depth) && (n = t);
    ((s[n] = !0), (o[n] = t));
    for (let e of i[n]) a[e]--;
  }
  return o;
}
function Uh(e, t, n = Rh, r = !1, i) {
  let a = e.length,
    o = e.map((e) => n.ranks.get(e.key)),
    s = (e) => o[e],
    c = (t, n) => {
      let r = o[t],
        i = o[n];
      return r !== void 0 && i !== void 0 ? r < i : e[t].depth > e[n].depth;
    },
    l = e.map((e) => (e.goal ? { ...e, ...e.goal } : e)),
    u = l.map((e) => xh(e.seen)),
    d = null,
    f = () => (d ??= Hh(l, t, u)),
    p = e.map(() => []),
    m = new Int32Array(a),
    h = new Int32Array(a),
    g = 0,
    _ = (e, t) => {
      ((m[e] = ++g), (h[0] = e));
      let n = 1;
      for (; n;) {
        let e = h[--n];
        if (e === t) return !0;
        let r = p[e];
        for (let e = 0; e < r.length; e++) m[r[e]] !== g && ((m[r[e]] = g), (h[n++] = r[e]));
      }
      return !1;
    },
    v = new Map(e.map((e, t) => [e.key, t]));
  for (let [t, n] of e.entries()) {
    let r = n.under === void 0 ? void 0 : v.get(n.under);
    r !== void 0 && Th(n.seen, e[r].seen) && p[t].push(r);
  }
  let y = new Map(),
    b = e.map((e) => xh(e.seen)),
    x = e.map((e) => Math.abs(jh(e.seen))),
    S = [],
    C = [],
    w = [];
  for (let o = 0; o < a; o++)
    for (let c = o + 1; c < a; c++) {
      if (Sh(b[o], b[c]) || !wh(e[o].seen, e[c].seen)) continue;
      let [a, l] = e[o].key < e[c].key ? [o, c] : [c, o],
        u =
          Bh(e[a], e[l]) ||
          Bh({ layer: e[a].sets }, { layer: e[l].sets }) ||
          Vh(e[a], e[l]) ||
          Ih(e[a], e[l]),
        d = `${e[a].key}:${e[l].key}`;
      if (u) {
        (p[u === 1 ? l : a].push(u === 1 ? a : l), y.set(d, 1));
        continue;
      }
      let f = Math.min(x[o], x[c]),
        m = f > 0 ? Math.abs(jh(Mh(e[o].seen, e[c].seen))) / f : 0;
      y.set(d, m);
      let h = s(a),
        g = s(l),
        _ = !i || Th(Mh(e[o].seen, e[c].seen), i),
        v = !r && Fh(e[a], e[l], t);
      v && S.push([a, l]);
      let T = v ? 0 : Lh,
        E = _ && m > T && (n.shares.get(d) ?? 0) > T && h !== void 0 && g !== void 0,
        D = v && _ ? n.met?.get(d) : void 0;
      if (E) w.push({ first: h < g ? a : l, then: h < g ? l : a, share: m });
      else if (D !== void 0) {
        let t = D === e[a].key ? a : l;
        w.push({ first: t === a ? l : a, then: t, share: m });
      } else C.push([a, l]);
    }
  for (let { first: e, then: t } of w.sort((e, t) => t.share - e.share)) _(t, e) || p[e].push(t);
  for (let [n, i] of C) {
    let [a, o] = [l[n], l[i]],
      s = r && !Sh(u[n], u[i]) && wh(a.seen, o.seen) ? Bh(a, o) || Ph(a, o, t) || Ah(a, o, t) : 0,
      c = e[n].under !== void 0 && e[n].under === e[i].under ? 0 : Ph(e[n], e[i], t),
      d = c && (!s || s === c) ? c : 0,
      [m, h] = d === 1 ? [i, n] : d === -1 || f()[n] < f()[i] ? [n, i] : [i, n];
    _(h, m) || p[m].push(h);
  }
  let T = Array(a).fill(0);
  for (let e of p) for (let t of e) T[t]++;
  let E = [],
    D = Array(a).fill(!1);
  for (let e = 0; e < a; e++) {
    let e = -1;
    for (let t = 0; t < a; t++) !D[t] && T[t] === 0 && (e === -1 || c(t, e)) && (e = t);
    ((D[e] = !0), E.push(e));
    for (let t of p[e]) T[t]--;
  }
  let O = new Map(E.map((t, n) => [e[t].key, n])),
    k = new Map(n.met);
  for (let [t, n] of S) {
    let [r, i] = [e[t].key, e[n].key];
    k.set(`${r}:${i}`, O.get(r) > O.get(i) ? r : i);
  }
  return { order: E, last: { ranks: O, shares: y, met: k } };
}
var Wh = 3e7;
function Gh(e, t) {
  let n = Math.max(1, Math.min(e, t));
  return {
    base: { width: (1080 * e) / n, height: (1080 * t) / n },
    zoom: n / 1080,
  };
}
var Kh = ([e, t, n]) => [e, t, V + n],
  qh = (e) => (e >= 1 ? [1, 1 / e] : [e, 1]),
  Jh = (e, t) => {
    let n = Math.max(e, t);
    return { shape: [e / n, t / n], size: n };
  };
function Yh(e, t) {
  let n = Array.from({ length: Math.min(e, t) }, (e, t) => t);
  for (let r = t; r < e; r++) {
    let i = new Set([n[r - 1], r === e - 1 ? n[0] : -1]),
      a = -1,
      o = -1;
    for (let s = 0; s < t; s++) {
      if (i.has(s)) continue;
      let t = 1 / 0;
      for (let i = 0; i < n.length; i++) n[i] === s && (t = Math.min(t, r - i, e - (r - i)));
      t > o && ([a, o] = [s, t]);
    }
    n.push(a);
  }
  return n;
}
function Xh(e, t, n, r) {
  let i = [],
    a = Array.from({ length: n }, () => 0);
  for (let o = 0; o < e; o++) {
    let e = o % t,
      s = new Set();
    for (let [n, r] of [
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ]) {
      let [a, c] = [e + n, o + n + r * t];
      a >= 0 && a < t && c >= 0 && c < o && s.add(i[c]);
    }
    let c = Math.floor(r(o) * n),
      l = -1;
    for (let e = 0; e < n; e++) {
      let t = (c + e) % n;
      !s.has(t) && (l < 0 || a[t] < a[l]) && (l = t);
    }
    (i.push(l), a[l]++);
  }
  return i;
}
function Zh(e, t, [n, r], i = 1.05) {
  let [a, o, s] = e.at,
    c = Math.abs(a) >= Math.abs(o) ? 0 : 1,
    l = ((c ? t.height : t.width) / 2) * i,
    u = e.at[c];
  if (Math.abs(u) < 1e-6) return e;
  let d = 1;
  for (let [t, i] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    let a = ke(e.q, [(t * n * e.size) / 2, (i * r * e.size) / 2, 0]),
      o = V - s - a[2];
    d = Math.max(d, ((l * o) / V - Math.sign(u) * a[c]) / Math.abs(u));
  }
  return { ...e, at: [a * d, o * d, s] };
}
var Qh = {
    count: 12,
    fill: 0.7,
    wide: 0.94,
    high: 0.9,
    tip: (12 * Math.PI) / 180,
    roll: (8 * Math.PI) / 180,
    duration: 16,
  },
  $h = 1e3;
function eg(e, t, n, r) {
  let i = (i) => {
      for (let a = 0; a < 64; a++) {
        let o = (2 * Math.PI * a) / 64,
          s = qe(r, fe(0, o, 0)),
          c = ke(r, [$h * Math.sin(o), 0, $h * Math.cos(o)]);
        for (let [r, a] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          let o = ke(s, [(r * t) / 2, (a * n) / 2, 0]),
            l = i * $h - c[2] - o[2];
          if (l <= 0) return !1;
          let [u, d] = [c[0] + o[0], c[1] + o[1]].map((e) => (Math.abs(e) * V) / l);
          if (u > e[0] || d > e[1]) return !1;
        }
      }
      return !0;
    },
    [a, o] = [1.2, 12];
  for (let e = 0; e < 40; e++) {
    let e = (a + o) / 2;
    i(e) ? (o = e) : (a = e);
  }
  return o;
}
function tg(e) {
  let { count: t, fill: n, tip: r, roll: i, duration: a } = Qh,
    o = e.aspects.length,
    s = qe(fe(0, 0, i), fe(r, 0, 0)),
    c = (n * 2 * Math.PI * $h) / t,
    l = (t) => qh(e.aspects[t]),
    u = c / Math.min(1, ...e.aspects),
    d = eg([(Qh.wide * e.base.width) / 2, (Qh.high * e.base.height) / 2], c, u, s) * $h,
    f = (e, n) => {
      let r = (2 * Math.PI * (e + (n / a) * t)) / t,
        i = ke(s, [$h * Math.sin(r), 0, $h * Math.cos(r)]),
        u = e % o,
        [f] = l(u);
      return {
        key: Wh + e,
        picture: u,
        at: Kh([i[0], i[1], i[2] - d]),
        q: qe(s, fe(0, r, 0)),
        size: c / f,
        haze: 0,
        shape: null,
        bend: -c / $h,
        layer: i[2],
      };
    };
  return {
    framed: !1,
    round: a,
    lives: (e) => Array.from({ length: t }, (t, n) => f(n, e)),
    life: (e, n) => {
      let r = e - Wh;
      return r >= 0 && r < t ? f(r, n) : null;
    },
    comes: (t) => Zh(t, e.base, l(t.picture)),
    end: () => Kh([0, 0, -d - 1.4 * $h]),
  };
}
var ng = {
    route: [
      [5, 3],
      [4, 2],
      [3, 1],
      [2, 2],
      [1, 3],
      [2, 4],
      [3, 5],
      [4, 4],
    ],
    count: 500,
    box: [400, 600],
    far: 0.08,
    near: 0.63,
    reach: 0.41,
    mix: 0.5,
    pan: 1.45,
    atmosphere: 0.5,
    duration: 16,
    big: 0.3,
  },
  rg = Wh + 4e3,
  ig = { width: 1080, cx: 540, cy: 675, cell: 360 },
  ag = (e, t) => [ig.cx + (e - 3) * ig.cell, ig.cy + (t - 3) * ig.cell],
  og = (e) => {
    let t = Math.sin(e * 12.9898) * 43758.5453;
    return t - Math.floor(t);
  };
function sg(e) {
  let { route: t, count: n, pan: r } = ng,
    i = e.width / ig.width,
    a = t.map(([e, t]) => ag(e, t)),
    [o, s] = [a.map((e) => e[0]), a.map((e) => e[1])],
    c = e.height / 2 / i,
    l = ig.cx + (Math.min(...o) - ig.cx) * r - ig.width / 2 - 200,
    u = ig.cx + (Math.max(...o) - ig.cx) * r + ig.width / 2 + 200,
    d = ig.cy + (Math.min(...s) - ig.cy) * r - c - 200,
    f = ig.cy + (Math.max(...s) - ig.cy) * r + c + 200,
    p = Math.max(1, Math.round(Math.sqrt(n * ((u - l) / (f - d))))),
    m = Math.max(1, Math.ceil(n / p));
  return {
    unit: i,
    points: a,
    left: l,
    top: d,
    cols: p,
    rows: m,
    cw: (u - l) / p,
    ch: (f - d) / m,
  };
}
function cg(e) {
  let {
      count: t,
      box: n,
      far: r,
      near: i,
      reach: a,
      mix: o,
      pan: s,
      atmosphere: c,
      duration: l,
      big: u,
    } = ng,
    d = e.aspects.length,
    { unit: f, points: p, left: m, top: h, cols: g, cw: _, ch: v } = sg(e.base),
    y = Xh(t, g, d, (e) => og(e * 2.399 + 1.7)),
    b = Array.from({ length: t }, (e, t) => ({
      x: m + ((t % g) + 0.5 + (og(t * 2 + 1) - 0.5) * 0.85) * _,
      y: h + (Math.floor(t / g) + 0.5 + (og(t * 2 + 9) - 0.5) * 0.85) * v,
      picture: y[t],
      mix: og(t * 3.137 + 4.2) - 0.5,
    })),
    x = p.length,
    S = (e, t) => p[(((e + t) % x) + x) % x],
    C = (e, t) => {
      let n = (n) => {
        let [r, i, a, o] = [S(e, -1)[n], S(e, 0)[n], S(e, 1)[n], S(e, 2)[n]];
        return (
          0.5 *
          (2 * i +
            (-r + a) * t +
            (2 * r - 5 * i + 4 * a - o) * t * t +
            (-r + 3 * i - 3 * a + o) * t * t * t)
        );
      };
      return [n(0), n(1)];
    },
    w = Array.from({ length: x }, (e, t) => {
      let n = [0];
      for (let e = 1; e <= 64; e++) {
        let [r, i] = [C(t, (e - 1) / 64), C(t, e / 64)];
        n.push(n[e - 1] + Math.hypot(i[0] - r[0], i[1] - r[1]));
      }
      return n.map((e) => e / n[64]);
    }),
    T = (e) => {
      let t = ((((e / l) % 1) + 1) % 1) * x,
        n = Math.min(x - 1, Math.floor(t)),
        r = w[n],
        i = t - n,
        a = 1;
      for (; a < 64 && r[a] < i;) a++;
      let o = (a - 1 + (i - r[a - 1]) / Math.max(1e-12, r[a] - r[a - 1])) / 64,
        [c, u] = C(n, o);
      return [ig.cx + (c - ig.cx) * s, ig.cy + (u - ig.cy) * s];
    },
    E = fe(0, 0, 0),
    D = (t, [s, l]) => {
      let u = b[t],
        d = Y(Math.hypot(u.x - s, u.y - l) / (a * ig.width), 0, 1),
        p = (i + (r - i) * d) * (1 + u.mix * o),
        m = Y((d - 0.5) * 2, 0, 1),
        h = e.aspects[u.picture],
        [g, _] = [n[0] * p * f, n[1] * p * f];
      return (
        h > n[0] / n[1] ? (_ = g / h) : (g = _ * h),
        {
          key: rg + t,
          picture: u.picture,
          at: Kh([(u.x - s) * f, -(u.y - l) * f, -V]),
          q: E,
          size: Math.max(g, _),
          haze: c * m * m * (3 - 2 * m),
          shape: null,
          layer: p,
        }
      );
    };
  return {
    framed: !0,
    step: l / x,
    waits: !0,
    keeps: !0,
    lives: (t) => {
      let n = T(t),
        [r, i] = [e.base.width * 0.6, e.base.height * 0.6];
      return b
        .map((e, t) => D(t, n))
        .filter((t) => {
          let [n, a] = qh(e.aspects[t.picture]).map((e) => (e * t.size) / 2);
          return Math.abs(t.at[0]) - n < r && Math.abs(t.at[1]) - a < i;
        });
    },
    life: (e, n) => {
      let r = e - rg;
      return r >= 0 && r < t ? D(r, T(n)) : null;
    },
    comes: (t) => Zh(t, e.base, qh(e.aspects[t.picture])),
    rises: (e) => (e.layer ?? 0) < u,
    end: () => Kh([0, 0, -3 * V]),
  };
}
var lg = {
    route: [
      { c: 3, r: 3 },
      { c: 4, r: 1 },
      { c: 2, r: 2 },
      { c: 4, r: 4 },
      { c: 2, r: 5 },
    ],
    fill: 90,
    gap: 3,
    pullBack: 2.2,
    depth: 80,
    seed: 7,
    duration: 12,
  },
  ug = 1e3,
  dg = 7,
  fg = Wh + 1e7,
  pg = (e, t) => fg + (e + 1e3) * 2e3 + (t + 1e3),
  mg = (e, t) => ((e % t) + t) % t;
function hg(e) {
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
function gg(e, t) {
  let n = Array(49).fill(-1),
    r = Array(t).fill(0),
    i = 0;
  for (let a of e) {
    let e = a.r * dg + a.c;
    n[e] >= 0 || ((n[e] = i++ % t), r[n[e]]++);
  }
  let a = (e, t) => n[mg(t, dg) * dg + mg(e, dg)],
    o = i % t;
  for (let e = 0; e < dg; e++)
    for (let i = 0; i < dg; i++) {
      if (n[e * dg + i] >= 0) continue;
      let s = [a(i - 1, e), a(i + 1, e), a(i, e - 1), a(i, e + 1)],
        c = [a(i - 1, e - 1), a(i + 1, e - 1), a(i - 1, e + 1), a(i + 1, e + 1)],
        l = -1,
        u = 1 / 0;
      for (let e = 0; e < t; e++) {
        let n = (o + e) % t,
          i = s.filter((e) => e === n).length * 1e3 + c.filter((e) => e === n).length * 100 + r[n];
        i < u && ([l, u] = [n, i]);
      }
      ((n[e * dg + i] = l), r[l]++, (o = (l + 1) % t));
    }
  return n;
}
function _g(e) {
  let { route: t, fill: n, gap: r, pullBack: i, depth: a, seed: o, duration: s } = lg,
    c = gg(t, e.aspects.length),
    l = (e, t) => c[mg(t, dg) * dg + mg(e, dg)],
    u = (r / 100) * ug,
    d = (t, n) => ug / e.aspects[l(t, n)],
    f = Array.from({ length: dg }, (e, t) => {
      let n = [],
        r = -d(t, 0) / 2;
      for (let e = 0; e < dg; e++) (n.push(r + d(t, e) / 2), (r += d(t, e) + u));
      return { middles: n, total: r + d(t, 0) / 2 };
    }),
    p = hg(o),
    m = f.reduce((e, t) => e + t.total, 0) / dg / dg,
    h = f.map(() => (p() - 0.5) * m),
    g = ug + u,
    _ = (e, t) => {
      let n = f[mg(e, dg)],
        r = n.middles[mg(t, dg)] + Math.floor(t / dg) * n.total;
      return [e * g, h[mg(e, dg)] - r];
    },
    v = Array.from({ length: 49 }, (e, t) => -1 + (2 * t) / 48),
    y = hg(o);
  for (let e = v.length - 1; e > 0; e--) {
    let t = Math.floor(y() * (e + 1));
    [v[e], v[t]] = [v[t], v[e]];
  }
  let b = v.map((e) => v.filter((t) => t < e).length),
    x = (t) => (V / (n / 100)) * Math.max(ug / e.base.width, d(t.c, t.r) / e.base.height),
    S = (e) => {
      let n = t.length,
        r = mg(e / s, 1) * n,
        a = Math.min(n - 1, Math.floor(r)),
        o = Y(r - a, 0, 1),
        [c, l] = [t[a], t[(a + 1) % n]],
        [u, d] = _(c.c, c.r),
        [f, p] = _(l.c, l.r),
        m = x(c),
        h = Math.sin(Math.PI * o);
      return {
        x: u + (f - u) * o,
        y: d + (p - d) * o,
        distance: m * (x(l) / m) ** o * (1 + (i - 1) * h),
        wave: h,
      };
    },
    C = fe(0, 0, 0),
    w = (t, n, r) => {
      let i = mg(n, dg) * dg + mg(t, dg),
        [o, s] = _(t, n),
        c = (a / 100) * 0.5 * r.distance * v[i] * r.wave,
        u = l(t, n);
      return {
        key: pg(t, n),
        picture: u,
        at: Kh([o - r.x, s - r.y, c - r.distance]),
        q: C,
        size: ug / qh(e.aspects[u])[0],
        haze: 0,
        shape: null,
        layer: b[i],
      };
    };
  return {
    framed: !0,
    step: s / t.length,
    waits: !0,
    lives: (t) => {
      let n = S(t),
        r = n.distance + (a / 100) * 0.5 * n.distance * n.wave,
        [i, o] = [e.base.width, e.base.height],
        s = Math.max(...Array.from({ length: 49 }, (e, t) => d(t % dg, Math.floor(t / dg)))),
        [c, l] = [(i * r) / V + ug, (o * r) / V + s],
        u = [];
      for (let t = Math.floor((n.x - c) / g); t <= Math.ceil((n.x + c) / g); t++) {
        let r = _(t, 0)[1],
          a = f[mg(t, dg)].total / dg,
          s = Math.floor((r - (n.y + l)) / a) - 2,
          c = Math.ceil((r - (n.y - l)) / a) + 2;
        for (let r = s; r <= c; r++) {
          let a = w(t, r, n),
            s = V / (V - a.at[2]),
            [c, l] = qh(e.aspects[a.picture]).map((e) => (e * a.size * s) / 2);
          Math.abs(a.at[0] * s) - c < i && Math.abs(a.at[1] * s) - l < o && u.push(a);
        }
      }
      return u;
    },
    life: (e, t) => {
      let n = e - fg;
      return n < 0 || n >= 4e6 ? null : w(Math.floor(n / 2e3) - 1e3, mg(n, 2e3) - 1e3, S(t));
    },
    comes: (t) => Zh(t, e.base, qh(e.aspects[t.picture])),
    end: () => Kh([0, 0, -3 * x(t[0])]),
  };
}
var vg = {
    rings: 2,
    count: 24,
    inner: 241.92,
    gap: 278.208,
    width: 172.8,
    wobble: 3,
    duration: 18,
    wide: 0.94,
    high: 0.9,
    fan: 1.5,
  },
  yg = Wh + 1e3,
  bg = Math.PI / 180;
function xg(e, t, n, r, i) {
  let a = Array.from({ length: e }, (e, t) => Math.max(1, n + t * r)),
    o = a.reduce((e, t) => e + t, 0),
    s = 0;
  return a.map((e, n) => {
    let r = Math.max(3, Math.round((t * e) / o)),
      a = {
        radius: e,
        cards: r,
        first: s,
        spin: n % 2 == 1 ? -1 : 1,
        tip: fe(n % 2 == 0 ? i * (n / 2 + 1) * bg : 0, n % 2 == 1 ? -i * ((n + 1) / 2) * bg : 0, 0),
      };
    return ((s += r), a);
  });
}
function Sg(e) {
  let { rings: t, count: n, inner: r, gap: i, width: a, wobble: o, duration: s } = vg,
    c = xg(t, n, r, i, o),
    l = e.aspects.length,
    u = (t) => qh(e.aspects[t]),
    d = (e, t, n) => {
      let r = c[e],
        i = 2 * Math.PI * (t / r.cards + (r.spin * n) / s);
      return {
        at: ke(r.tip, [Math.sin(i) * r.radius, Math.cos(i) * r.radius, vg.fan * t]),
        q: qe(r.tip, fe(0, 0, -i)),
      };
    },
    f = [(vg.wide * e.base.width) / 2, (vg.high * e.base.height) / 2],
    p = (e) =>
      c.every((t, n) =>
        Array.from({ length: 64 }, (e, t) => t).every((r) => {
          let i = (t.first + (r % t.cards)) % l,
            [o, c] = u(i),
            p = a / o,
            { at: m, q: h } = d(n, r % t.cards, (r / 64) * s);
          return [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].every(([t, n]) => {
            let r = ke(h, [(t * o * p) / 2, (n * c * p) / 2, 0]),
              i = e - m[2] - r[2];
            return (
              i > 0 &&
              (Math.abs(m[0] + r[0]) * 1e3) / i <= f[0] &&
              (Math.abs(m[1] + r[1]) * 1e3) / i <= f[1]
            );
          });
        }),
      ),
    [m, h] = [300, 2e4];
  for (let e = 0; e < 40; e++) {
    let e = (m + h) / 2;
    p(e) ? (h = e) : (m = e);
  }
  h = Math.max(h, 1e3);
  let g = (e, t, n) => {
    let r = c[e],
      i = (r.first + t) % l,
      { at: o, q: s } = d(e, t, n);
    return {
      key: yg + r.first + t,
      picture: i,
      at: Kh([o[0], o[1], o[2] - h]),
      q: s,
      size: a / u(i)[0],
      haze: 0,
      shape: null,
      layer: r.first + t,
    };
  };
  return {
    framed: !1,
    lives: (e) => c.flatMap((t, n) => Array.from({ length: t.cards }, (t, r) => g(n, r, e))),
    life: (e, t) => {
      let n = e - yg,
        r = c.findIndex((e) => n >= e.first && n < e.first + e.cards);
      return r < 0 ? null : g(r, n - c[r].first, t);
    },
    comes: (t) => Zh(t, e.base, u(t.picture)),
    end: () => Kh([0, 0, -h - 2 * (r + i * (t - 1))]),
  };
}
var Cg = {
    width: 900,
    gap: 28,
    flat: 0.56,
    radius: 320,
    shade: 0.45,
    distance: 1e3,
    duration: 16,
  },
  wg = Wh + 3e3,
  Tg = (e, t) => ((e % t) + t) % t;
function Eg(e) {
  let { width: t, gap: n, radius: r, shade: i, distance: a, duration: o } = Cg,
    s = e.aspects.length,
    c = e.base.height / 2,
    l = Cg.flat * c,
    u = l + (Math.PI / 2) * r,
    d = e.aspects.map((e) => t / e),
    f = d.reduce((e, t) => e + t, 0) / s,
    p = f + n,
    m = d.reduce((e, t) => e + Math.abs(t - f), 0),
    h = Math.max(l + Math.PI * r, c * 1.3) + m,
    g = s * Math.max(1, Math.ceil((2 * h + 2 * p) / (s * p))),
    _ = [],
    v = -d[0] / 2;
  for (let e = 0; e < g; e++) {
    let t = d[e % s];
    (_.push(v + t / 2), (v += t + n));
  }
  let y = v + d[0] / 2,
    b = (e) => _[Tg(e, g)] + Math.floor(e / g) * y,
    x = (e) => {
      let t = Math.floor(e);
      return b(t) + (e - t) * (b(t + 1) - b(t));
    },
    S = (e, t) => {
      let n = x(e) - x(-t),
        r = Tg(e + t + g / 2, g) - g / 2;
      return n - Math.round((e + t - r) / g) * y;
    },
    C = (e) => {
      let [t, n, o] = I(e, l, r);
      return {
        at: Kh([0, t, n - a]),
        q: fe(-o, 0, 0),
        drum: { middle: e, flat: l, radius: r, shade: i },
        layer: n,
      };
    },
    w = (n, r) => {
      let i = n % s;
      return {
        key: wg + n,
        picture: i,
        size: t / qh(e.aspects[i])[0],
        haze: 0,
        shape: null,
        ...C(S(n, (r / o) * s)),
      };
    },
    T = (e) => Math.abs(e.drum.middle) - d[e.picture] / 2 < u + p / 2;
  return {
    framed: !1,
    step: o / s,
    waits: !0,
    lives: (e) => Array.from({ length: g }, (t, n) => w(n, e)).filter(T),
    life: (e, t) => {
      let n = e - wg;
      return n >= 0 && n < g ? w(n, t) : null;
    },
    comes: (e) => {
      let t = e.key - wg,
        r = e.drum.middle,
        i = Math.sign(r) * (u + d[e.picture] / 2 + n);
      return { ...w(t, 0), ...C(i), key: e.key, picture: e.picture };
    },
    end: () => Kh([0, 0, -3 * a]),
  };
}
var Dg = { duration: 4, count: 10, layers: 5, size: 1 },
  Og = Wh + 5e3,
  kg = (e, t) => ((e % t) + t) % t,
  Ag = (e) => 1 - (1 - Math.min(1, Math.max(0, e))) ** 5;
function jg(e) {
  let { duration: t, count: n, layers: r, size: i } = Dg,
    a = e.aspects.length,
    o = t / n,
    s = r * o,
    c = qh(e.aspects.reduce((e, t) => e + t, 0) / a),
    l = i * Math.min(e.base.width / c[0], e.base.height / c[1]),
    u = fe(0, 0, 0),
    d = Yh(n, a),
    f = (e, t) => {
      if (t < (e - 1) * o) return null;
      let r = Ag((t - e * o) / s);
      return {
        key: Og + e,
        picture: d[kg(e, n)],
        at: Kh([0, 0, -V]),
        q: u,
        size: l * r,
        haze: 0,
        shape: c,
        layer: e,
      };
    };
  return {
    framed: !1,
    lives: (e) => {
      let t = Math.floor(e / o) + 1;
      return Array.from({ length: Math.ceil(s / o) + 3 }, (n, r) => f(t - r, e))
        .filter((e) => e !== null)
        .reverse();
    },
    life: (e, t) => f(e - Og, t),
    comes: (e) => e,
    step: 2 * o,
    waits: !0,
    end: () => Kh([0, 0, -3 * V]),
  };
}
var Mg = {
    count: 18,
    duration: 10,
    life: 0.5,
    wide: 246.24,
    from: 0.5,
    box: [0.72, 0.52],
    birth: 0.16,
    melt: 0.32,
  },
  Ng = Wh + 7e3,
  Pg = (e, t) => ((e % t) + t) % t,
  Fg = (e, t, n) => Math.min(n, Math.max(t, e)),
  Ig = [
    [1, 0],
    [0.705, -0.705],
    [0, -1],
    [-0.705, -0.705],
    [-1, 0],
    [-0.705, 0.705],
    [0, 1],
    [0.705, 0.705],
  ];
function Lg(e) {
  let t = Ig.length,
    n = Pg(e, 1) * t,
    r = Math.min(t - 1, Math.floor(n)),
    i = n - r,
    a = (e) => Ig[Pg(r + e, t)],
    o = (e, t, n, r) =>
      0.5 *
      (2 * t +
        (-e + n) * i +
        (2 * e - 5 * t + 4 * n - r) * i * i +
        (-e + 3 * t - 3 * n + r) * i * i * i);
  return [0, 1].map((e) => o(a(-1)[e], a(0)[e], a(1)[e], a(2)[e]));
}
function Rg(e) {
  let { birth: t, melt: n, from: r } = Mg;
  if (e < t) {
    let n = e / t,
      i = 1 - (1 - n) ** 3 * (1 - 2.2 * n);
    return { scale: r + (1 - r) * i, shows: Fg(n * 3, 0, 1) };
  }
  if (e > 1 - n) {
    let t = (e - (1 - n)) / n;
    return { scale: 1 - 0.12 * t * t, shows: 1 - t * t };
  }
  return { scale: 1, shows: 1 };
}
function zg(e) {
  let { count: t, duration: n, life: r, wide: i, box: a } = Mg,
    o = e.aspects.length,
    s = n / t,
    [c, l] = [(a[0] * e.base.width) / 2, (a[1] * e.base.height) / 2],
    u = [0, 0, 0, 1],
    d = (a, d) => {
      let f = (d - a * s) / (r * n);
      if (f < 0 || f >= 1) return null;
      let p = Pg(a, t),
        m = p % o,
        h = e.aspects[m],
        [g, _] = Lg(p / t),
        { scale: v, shows: y } = Rg(f);
      return {
        key: Ng + a,
        picture: m,
        at: Kh([g * c, -_ * l, -V]),
        q: u,
        size: i * Math.max(1, 1 / h) * v,
        haze: 0,
        shows: y,
        shape: qh(h),
        layer: a,
      };
    };
  return {
    framed: !1,
    lives: (e) => {
      let n = Math.floor(e / s);
      return Array.from({ length: Math.ceil(t * r) + 1 }, (t, r) => d(n - r, e))
        .filter((e) => e !== null)
        .reverse();
    },
    life: (e, t) => d(e - Ng, t),
    comes: (e) => ({ ...e, shows: 0 }),
    rises: (e) => (e.shows ?? 1) < 1,
    end: () => Kh([0, 0, -3 * V]),
    laid: (e) => Pg(e - Ng, t) % o,
    waits: !0,
    start: 37 * s + 0.1 * r * n,
    pace: 10.5,
  };
}
var Bg = {
    count: 6,
    rings: 14,
    width: 1080,
    height: 1440,
    cell: 900,
    scale: 0.97,
    fade: 0.45,
    duration: 10,
  },
  Vg = 4,
  Hg = [fe(0, Math.PI / 2, 0), fe(0, -Math.PI / 2, 0), fe(-Math.PI / 2, 0, 0), fe(Math.PI / 2, 0, 0)],
  Ug = () => Bg.count * Math.max(1, Math.ceil(Bg.rings / Bg.count));
function Wg(e) {
  let t = Math.max(1, Ug() - 1);
  return (1 - Bg.fade * gt(0, 1, e / t)) * Math.min(1, Math.max(0, t - e));
}
var Gg = (e) => (e / Bg.duration) * Bg.count,
  Kg = (e, t) => ((e % t) + t) % t,
  qg = (e) => (V - e - 1) / Bg.cell - 0.5,
  Jg = 1.5,
  Yg = 6;
function Xg(e) {
  let { width: t, height: n, cell: r, scale: i } = Bg,
    a = Ug() - 1,
    o = e.aspects.length,
    s = Jh(r * i, n * i),
    c = Jh(t * i, r * i),
    l = [s, s, c, c],
    u = (e, t) => Wh + (e + 1e5) * Vg + t,
    d = (e, i, a) => {
      let s = -(a + 0.5) * r - 1,
        c = [
          [-t / 2, 0, s],
          [t / 2, 0, s],
          [0, -n / 2, s],
          [0, n / 2, s],
        ][i],
        d = (Kg(e, Bg.count) * Vg + i) % o;
      return {
        key: u(e, i),
        picture: d,
        at: Kh(c),
        q: Hg[i],
        size: l[i].size,
        shape: l[i].shape,
        haze: 1 - Wg(a),
      };
    };
  return {
    framed: !0,
    lives(e) {
      let t = Gg(e),
        n = [];
      for (let e = Math.ceil(t - 0.5); e - t < a + 1; e++)
        for (let r = 0; r < Vg; r++) n.push(d(e, r, e - t));
      return n;
    },
    life(e, t) {
      let n = e - Wh,
        r = Kg(n, Vg),
        i = (n - r) / Vg - 1e5;
      return d(i, r, i - Gg(t));
    },
    comes: (t) => Zh(t, e.base, t.shape ?? [1, 1]),
    end: () => Kh([0, 0, -(a + 1) * r - 1]),
    takes: (e) => qg(e.at[2]) >= Jg,
    rises: (e) => qg(e.at[2]) >= Yg,
    hazeAt: (e) => 1 - Wg(qg(e[2])),
  };
}
function Zg(e) {
  let t = e.met ? [...e.met] : [],
    n = new Float64Array(3 + 2 * e.ranks.size + 3 * e.shares.size + 3 * t.length),
    r = 0;
  n[r++] = e.ranks.size;
  for (let [t, i] of e.ranks) ((n[r++] = t), (n[r++] = i));
  for (let i of [[...e.shares], t]) {
    n[r++] = i.length;
    for (let [e, t] of i) {
      let [i, a] = e.split(`:`);
      ((n[r++] = Number(i)), (n[r++] = Number(a)), (n[r++] = t));
    }
  }
  return n;
}
function Qg(e) {
  let t = 0,
    n = new Map();
  for (let r = e[t++]; r > 0; r--, t += 2) n.set(e[t], e[t + 1]);
  let r = () => {
      let n = new Map();
      for (let r = e[t++]; r > 0; r--, t += 3) n.set(`${e[t]}:${e[t + 1]}`, e[t + 2]);
      return n;
    },
    i = r(),
    a = r();
  return a.size ? { ranks: n, shares: i, met: a } : { ranks: n, shares: i };
}
var $g = 12;
function e_(e) {
  let t = new Float64Array(e.size * $g),
    n = 0;
  for (let [r, i] of e)
    (t.set(
      [r, ...i.at, i.bend, i.bends, i.axis, i.flutter, i.flutters, i.phase, i.line ?? NaN, i.aim ?? NaN],
      n,
    ),
      (n += $g));
  return t;
}
function t_(e) {
  let t = new Map();
  for (let n = 0; n < e.length; n += $g) {
    let r = e[n + 10],
      i = {
        at: [e[n + 1], e[n + 2], e[n + 3]],
        bend: e[n + 4],
        bends: e[n + 5],
        axis: e[n + 6],
        flutter: e[n + 7],
        flutters: e[n + 8],
        phase: e[n + 9],
      };
    (Number.isNaN(r) || (i.line = r), Number.isNaN(e[n + 11]) || (i.aim = e[n + 11]), t.set(e[n], i));
  }
  return t;
}
function n_(e, t, n) {
  let r = e[t];
  if (!(r instanceof Float64Array)) return r;
  let i = n(r);
  return ((e[t] = i), i);
}
var r_ = {
  lens: 2,
  twist: (35 * Math.PI) / 180,
  tilt: (53 * Math.PI) / 180,
  roll: (-6 * Math.PI) / 180,
  size: 0.3,
  shape: Math.SQRT1_2,
  gap: 0.14,
  corner: 0.05,
  slide: 240,
};
function i_(e, t, n) {
  let r = (t, n) => t + (n - t) * e;
  return {
    left: r(t.left, n.left),
    top: r(t.top, n.top),
    right: r(t.left + t.width, n.left + n.width),
    bottom: r(t.top + t.height, n.top + n.height),
  };
}
var a_ = () => r_.lens * V,
  o_ = [0, 0, V];
function s_(e, t, n, r) {
  let i = a_(),
    a = [n / i, -r / i, -1],
    o = ke(e, [0, 0, 1]),
    s =
      (o[0] * (t[0] - o_[0]) + o[1] * (t[1] - o_[1]) + o[2] * (t[2] - o_[2])) /
      (o[0] * a[0] + o[1] * a[1] + o[2] * a[2]),
    c = [o_[0] + s * a[0] - t[0], o_[1] + s * a[1] - t[1], o_[2] + s * a[2] - t[2]],
    l = [-e[0], -e[1], -e[2], e[3]],
    u = ke(l, c);
  return [u[0], u[1]];
}
function c_(e, t) {
  let n = 1 / 0,
    r = -1 / 0;
  for (let i = 0; i < e.length; i++) {
    let [a, o] = e[i],
      [s, c] = e[(i + 1) % e.length];
    if ((o - t) * (c - t) > 0 || o === c) continue;
    let l = a + ((t - o) / (c - o)) * (s - a);
    ((n = Math.min(n, l)), (r = Math.max(r, l)));
  }
  return n <= r ? [n, r] : null;
}
function l_(e, t, n) {
  let r = rt(n),
    i = [];
  for (let n = 0; n < t; n++) {
    let a = new Set([i[n - 1], n === t - 1 ? i[0] : void 0]),
      o = e.filter((e) => !a.has(e)),
      s = o.length ? o : e;
    i.push(s[Math.floor(r() * s.length)]);
  }
  return i;
}
function u_(e, t, n) {
  let r = r_.size * Math.sqrt(e * t),
    i = r * r_.shape * (1 + r_.gap),
    a = r + r * r_.shape * r_.gap,
    o = qe(fe(0, 0, r_.roll), qe(fe(-r_.tilt, 0, 0), fe(0, 0, r_.twist))),
    s = [0, 0, V - a_()],
    c = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([n, r]) => s_(o, s, (n * e) / 2, (r * t) / 2)),
    l = c.map((e) => e[1]),
    u = [],
    d = [],
    f =
      n >= 6
        ? [0, 1].map((e) => Array.from({ length: n }, (e, t) => t).filter((t) => t % 2 === e))
        : [Array.from({ length: n }, (e, t) => t)];
  for (let e = Math.ceil((Math.min(...l) - r / 2) / a); e * a < Math.max(...l) + r / 2; e++) {
    let t = e * a,
      n = 1 / 0,
      o = -1 / 0;
    for (let e of [t - r / 2, t, t + r / 2]) {
      let t = c_(c, e);
      t && ([n, o] = [Math.min(n, t[0]), Math.max(o, t[1])]);
    }
    for (let [e, i] of c) Math.abs(i - t) <= r / 2 && ([n, o] = [Math.min(n, e), Math.max(o, e)]);
    if (n > o) continue;
    let s = Math.ceil((o - n + 2 * i) / i),
      l = u.length,
      p = ((e % 2) + 2) % 2;
    u.push({
      r: e,
      middle: (n + o) / 2,
      length: s * i,
      count: s,
      way: p ? -1 : 1,
    });
    let m = f[f.length > 1 ? p : 0];
    for (let [t, n] of l_(m, s, Math.imul(e + 101, 2654435761)).entries())
      d.push({ row: l, k: t, picture: n });
  }
  return {
    width: e,
    height: t,
    size: r,
    pitch: i,
    rise: a,
    turn: o,
    middle: s,
    rows: u,
    slots: d,
  };
}
function d_(e, t, n) {
  for (let [r, i] of e.rows.entries()) t[r] = i.way * r_.slide * n;
}
function f_(e, t, n) {
  let r = e.rows[t.row],
    i = t.k * e.pitch + (n[t.row] ?? 0),
    a = r.length;
  return r.middle + ((((i + a / 2) % a) + a) % a) - a / 2;
}
function p_(e, t, n) {
  let r = f_(e, t, n),
    i = e.rows[t.row].r * e.rise,
    a = ke(e.turn, [r, i, 0]);
  return {
    at: [e.middle[0] + a[0], e.middle[1] + a[1], e.middle[2] + a[2]],
    q: e.turn,
  };
}
function m_(e) {
  let t = a_(),
    n = o_[2] - e[2];
  return [(t * e[0]) / n, (-t * e[1]) / n];
}
function h_(e, t, n, r = r_.shape) {
  let { at: i, q: a } = p_(e, t, n);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([t, n]) => {
    let o = ke(a, [(t * r * e.size) / 2, (n * e.size) / 2, 0]);
    return m_([i[0] + o[0], i[1] + o[1], i[2] + o[2]]);
  });
}
function g_(e, t, n) {
  let r = e.width / 2,
    i = e.height / 2;
  return Th(h_(e, t, n), [
    [-r, -i],
    [r, -i],
    [r, i],
    [-r, i],
  ]);
}
var __ = {
    over: {
      leaves: [tt, 0.6],
      speed: 1.6,
      takes: [0.25, 0.45],
      after: 0.006,
      done: 0.95,
      soft: 0.05,
      turns: { last: 0.1, from: [0.35, 0.72], to: 0.85 },
      away: [tt, 0.1],
      gathers: [0.39, 0.95],
      slows: 0.85,
      round: {
        faces: 0.6,
        ahead: 1.15,
        apart: 1.3,
        turns: [0.2, 0.95],
        ride: 0.5,
        out: 0.6,
        sinks: 0.5,
      },
      far: [tt, 0.45],
      comes: 0.25,
      near: [0.75, 0.97],
      open: [0, 0.4],
      close: [0.5, 1],
    },
    runs: 1.5,
    setsOff: 0.25,
    air: 0.45,
    felt: 0.53,
    lands: 0.8,
    goes: 0.4,
    change: {
      over: 0.5,
      takes: [0.7, 1],
      turns: [0.25, 0.9],
      lift: 0.15,
      steps: 200,
      budget: 2,
      place: 0.25,
      rise: [0.5, 0.95],
      longer: 1.25,
      pace: 1.3,
      twins: 3,
    },
    paper: Be,
  },
  v_ = [`ring`, `rings`, `grids`, `roll`, `fields`, `scale`, `trail`],
  y_ = {
    ring: tg,
    rings: Sg,
    grids: _g,
    roll: Eg,
    fields: cg,
    scale: jg,
    trail: zg,
    tunnel: Xg,
  },
  b_ = new Map(),
  x_ = (e) => {
    let t = Y(e, 0, 1);
    return t ** 4 * (35 - 84 * t + 70 * t * t - 20 * t ** 3);
  },
  S_ = (e, [t, n]) => {
    let r = Y((e - t) / (n - t), 0, 1);
    return r ** 3 * (r * (6 * r - 15) + 10);
  },
  C_ = (e) => 1 - (10 * e ** 3 - 15 * e ** 4 + 6 * e ** 5),
  w_ = (e) => e - 6 * e ** 3 + 8 * e ** 4 - 3 * e ** 5,
  T_ = Math.max(...Array.from({ length: 101 }, (e, t) => w_(t / 100))),
  E_ = (e, t = 0.25) => {
    let n = 1 / (1 - t),
      r = (e) => n * t * (e ** 3 - e ** 4 / 2),
      i = Y(e, 0, 1);
    return i < t ? r(i / t) : i > 1 - t ? 1 - r((1 - i) / t) : n * (i - t / 2);
  },
  D_ = (e, t) => e && { ...e, middle: e.middle * t, flat: e.flat * t, radius: e.radius * t },
  O_ = (e, t, n) => ({
    key: e.key,
    picture: e.picture,
    at: e.at,
    q: e.q,
    size: e.size,
    bend: e.bend ?? 0,
    axis: 0,
    flutter: 0,
    phase: 0,
    corner: 0,
    clip: t,
    haze: e.haze,
    shape: e.shape,
    tube: null,
    lens: n,
    drum: e.drum && { ...e.drum, weight: 1 },
    ...(e.shows === void 0 ? {} : { shows: e.shows }),
  });
function k_(e) {
  let t = { width: 1, height: 1 },
    n = null,
    r = null,
    i = 0,
    a = 0,
    o = 0,
    s = null,
    c = new Map(),
    l = new Map(),
    u = new Map(),
    d = (e, t) => n_(e.steps, t, t_),
    f = [],
    p = () => {
      (c.clear(), l.clear(), u.clear(), (f = []));
    },
    m = null,
    h = -1,
    g = !1,
    _,
    v = null,
    y = null,
    b = De.scroll + Ae.stays,
    x = b + tt * Ae.over,
    S = (e) => new Map(m(e).cards.map((e) => [e.key, e])),
    C = new Map(),
    w = new Map(),
    T = Rh,
    E = (t) => t.shape ?? qh(e.aspects[t.picture]),
    D = (t) => (n) => {
      let r = w.get(n.key);
      if (r) return { ...n, picture: r.picture };
      if (!t.laid) return n;
      let i = (t) => (t ? { ...n, picture: (n.picture + 1) % e.aspects.length } : n);
      for (let e = 1; e < 64; e++) {
        let r = w.get(n.key - e);
        if (r) return i(t.laid(n.key - e + 1) === r.picture);
        let a = w.get(n.key + e);
        if (a) return i(t.laid(n.key + e - 1) === a.picture);
      }
      return n;
    },
    O = (e, t) => e.lives(t).map(D(e)),
    k = new WeakMap(),
    A = (e) => (k.has(e) || k.set(e, e.lives(0).length), k.get(e)),
    j = (e, t, n) => {
      let r = e.life(t, n);
      return r && D(e)(r);
    },
    M = (t, n, r = s?.gathers ?? __.over.gathers) => {
      if (!t.round || e.still) return 0;
      let i = A(t),
        [a, o] = r,
        c = __.over.slows,
        l = __.runs * (Ae.over / Ae.each),
        u = (e) => {
          let t = Y((e - c) / (1 - c), 0, 1);
          return (1 - c) * (t ** 3 - t ** 4 / 2);
        },
        d = u(o) - u(a),
        f = ((t.round * (i - 1)) / i - l * d) / (o - a - d);
      return f * n + (l - f) * u(n);
    },
    P = (t, n) => {
      let i = r.looks[t],
        a = t;
      for (; a > 0 && v_[a - 1] === v_[t];) a--;
      let o = a > 0 && i.waits,
        s = (i.start ?? 0) + (a === 0 ? M(i, 1) : 0);
      if (i.step !== void 0) {
        let t = n - a,
          r = Math.max(0, Math.floor(t)),
          c = r || !o ? 0 : __.change.over;
        return s + (e.still ? 0 : i.step * (r + S_((t - r - c) / (1 - c), [0, 1])));
      }
      let c = Math.max(0, n - (o ? a + __.change.over : a)),
        l = __.setsOff,
        u = !o || i.soft ? c : c < l ? l * ((c / l) ** 3 - (c / l) ** 4 / 2) : c - l / 2;
      return s + (e.still ? 0 : (i.pace ?? __.runs) * u);
    },
    F = (e, [n, r, i]) => {
      let a = Math.max(1, V - i);
      return [
        t.width / 2 + e.shift[0] + (e.zoom * V * n) / a,
        t.height / 2 + e.shift[1] - (e.zoom * V * r) / a,
        e.zoom / a,
      ];
    },
    I = (e, [n, r, i]) => {
      let a = e.zoom / Math.max(1e-9, i),
        o = a / e.zoom / V;
      return [(n - t.width / 2 - e.shift[0]) * o, -(r - t.height / 2 - e.shift[1]) * o, V - a];
    },
    L = (e, [t, n, r], [i, a, o]) => {
      let s = Math.max(1, V - r),
        c = (e.zoom * V) / s ** 2;
      return [c * (i * s + t * o), -c * (a * s + n * o), (e.zoom * o) / s ** 2];
    },
    R = (e, t) => {
      let n = ie(t, ...E(t)).map((n) => F(t.lens ?? e, n)),
        r = n.map(([e]) => e),
        i = n.map(([, e]) => e);
      return [Math.min(...r), Math.min(...i), Math.max(...r), Math.max(...i)];
    },
    ee = (e, t, n, r) => {
      let i = t.lens ?? e,
        a = Ie(ce(t, ...E(t), 8).map((e) => F(i, e))),
        o = a.reduce((e, t) => e + t[0], 0) / a.length,
        s = a.reduce((e, t) => e + t[1], 0) / a.length,
        c = a.map(([e, t]) => [o + 0.95 * (e - o), s + 0.95 * (t - s)]),
        l = ([e, t]) => {
          let n = c.map(([n, r], i) => {
            let [a, o] = c[(i + 1) % c.length];
            return (a - n) * (t - r) - (o - r) * (e - n);
          });
          return n.every((e) => e >= 0) || n.every((e) => e <= 0);
        },
        u = (e) => [o + (r[0] - o) * e, s + (r[1] - s) * e],
        d = (e, t = 1) => n.every(([n, r]) => l([u(e)[0] + t * n, u(e)[1] + t * r])),
        f = (e) => {
          if (e(1)) return 1;
          let [t, n] = [0, 1];
          for (let r = 0; r < 20; r++) [t, n] = e((t + n) / 2) ? [(t + n) / 2, n] : [t, (t + n) / 2];
          return t;
        },
        p = f((e) => d(0, e));
      return { at: u(f((e) => d(e, p))), k: p };
    },
    te = (e, t) => e[2] > t.left && e[0] < t.left + t.width && e[3] > t.top && e[1] < t.top + t.height,
    ne = (e, n) => ({
      zoom: n,
      shift: [e.left + e.width / 2 - t.width / 2, e.top + e.height / 2 - t.height / 2],
    }),
    B = () => ({ left: 0, top: 0, width: t.width, height: t.height }),
    re = (e, t) => ({
      left: e.left - t,
      top: e.top - t,
      width: e.width + 2 * t,
      height: e.height + 2 * t,
    }),
    H = (e, t) => {
      let n = Math.max(e.left, t.left),
        r = Math.max(e.top, t.top);
      return {
        left: n,
        top: r,
        width: Math.max(0, Math.min(e.left + e.width, t.left + t.width) - n),
        height: Math.max(0, Math.min(e.top + e.height, t.top + t.height) - r),
      };
    },
    ae = (e, t) => {
      let n = Math.min(e.left, t.left),
        r = Math.min(e.top, t.top);
      return {
        left: n,
        top: r,
        width: Math.max(e.left + e.width, t.left + t.width) - n,
        height: Math.max(e.top + e.height, t.top + t.height) - r,
      };
    },
    W = (e, t, n) => {
      let r = i_(e, t, n);
      return {
        left: r.left,
        top: r.top,
        width: r.right - r.left,
        height: r.bottom - r.top,
      };
    },
    oe = (t) => {
      if (r && Math.abs(r.width - t.width) < 0.5 && Math.abs(r.height - t.height) < 0.5) return;
      let { base: n, zoom: i } = Gh(t.width, t.height),
        a = [];
      for (let [t, r] of v_.entries())
        a.push(t && v_[t - 1] === r ? a[t - 1] : y_[r]({ aspects: e.aspects, base: n }));
      ((r = { looks: a, zoom: i, width: t.width, height: t.height }), (s = null), p(), w.clear());
    },
    se = (e, n) => {
      let [r, i, a] = F(e, n.at),
        o = n.size * V * a + 24,
        [, s, c] = [
          [r, -o - r, 0],
          [t.width - r, t.width + o - r, 0],
          [i, 0, -o - i],
          [t.height - i, 0, t.height + o - i],
        ].sort((e, t) => e[0] - t[0])[0];
      return { ...n, at: I(e, [r + s, i + c, a]) };
    },
    le = (i, a) => {
      let [o, s] = [r.looks[i - 1], r.looks[i]],
        c = __.change,
        [u, d] = [P(i - 1, i), P(i, i + c.over)],
        [f, p] = [o, s].map((e) => (e.framed ? n : B())),
        m = o.framed ? re(f, Math.max(f.width, f.height) / 2) : f,
        h = O(o, u).filter((e) => e.size > 0 && te(R(a, O_(e, o.framed ? 2 : 0, a)), m)),
        g = h.map((e) => O_(e, o.framed ? 2 : 0, a)),
        _ = s.lives(d).filter((e) => e.size > 0 && te(R(a, O_(e, 0, a)), p)),
        v = (e, t) => {
          let [n, r, i, o] = R(a, e),
            s = Math.min(i, t.left + t.width) - Math.max(n, t.left),
            c = Math.min(o, t.top + t.height) - Math.max(r, t.top);
          return (Math.max(0, s) * Math.max(0, c)) / Math.max(1e-9, (i - n) * (o - r));
        },
        y = (e) => {
          let t = ie(e, ...E(e)).map((e) => F(a, e));
          return Math.abs(
            t.reduce((e, n, r) => {
              let i = t[(r + 1) % t.length];
              return e + n[0] * i[1] - i[0] * n[1];
            }, 0) / 2,
          );
        },
        b = (e) => (e.drum ? y(e) / Math.max(1e-9, y({ ...e, drum: void 0, q: [0, 0, 0, 1] })) : 1),
        x = (e) => {
          let t = O_(e, 0, a);
          return v(t, p) * b(t);
        },
        S = (e) => x(e) < c.place,
        C = _.filter((e) => !S(e) && s.rises?.(e)),
        T = _.filter((e) => !S(e) && !s.rises?.(e)),
        D = _.filter(S),
        k = 0.001,
        A = (t) => {
          let n = e.still || o.step !== void 0 ? null : j(o, t.key, u + k);
          return n ? [0, 1, 2].map((e) => ((n.at[e] - t.at[e]) / k) * __.runs * c.over) : [0, 0, 0];
        },
        M = (e, t) => {
          let [n, r] = [F(a, e), F(a, t)];
          return Math.hypot(n[0] - r[0], n[1] - r[1]);
        },
        N = (e, t) => M(g[t].at, T[e].at),
        z = g.map((e) => v(e, f) * b(e)),
        ne = Math.max(0, ...z),
        H = z.map((e) => e >= Math.min(c.place, ne)),
        ae = Math.ceil(T.length / Math.max(1, H.filter(Boolean).length)),
        U = T.map(() => -1),
        W = g.map(() => 0),
        oe = T.map((e, t) => T.flatMap((n, r) => (r !== t && M(e.at, n.at) <= 1 ? [r] : []))),
        se = (e, t) => oe[e].some((e) => U[e] >= 0 && g[U[e]].picture === t),
        le = T.flatMap((e, t) =>
          g.flatMap((e, n) => (H[n] ? [{ p: t, i: n, reach: N(t, n) }] : [])),
        ).sort((e, t) => e.reach - t.reach),
        ue = o.keeps ? ye(l.get(i - 1), ve(i - 1))?.ranks : void 0,
        G = (e) => ue?.get(h[e].key),
        de = (e) => G(e) ?? h[e].layer ?? g[e].size * F(a, g[e].at)[2],
        K =
          s.step === void 0
            ? []
            : s.lives(d + 2 * s.step).filter((e) => !_.some((t) => t.key === e.key)),
        fe = Math.max(-1 / 0, ...T.map((e) => e.layer ?? 0)),
        me = new Set(K.filter((e) => Math.abs((e.layer ?? 0) - fe) < c.twins).map((e) => e.picture)),
        q = (e, t) => se(e, t) || (oe[e].length > 0 && me.has(t)),
        he = g.map((e) => ({ key: e.key, ...pe(e, a) })),
        J = (e, t) =>
          Th(he[e].seen, he[t].seen) &&
          (G(e) !== void 0 && G(t) !== void 0
            ? G(e) > G(t)
            : h[e].layer !== void 0 && h[t].layer !== void 0
              ? h[e].layer > h[t].layer
              : Ph(he[e], he[t], [0, 0, 1e3]) === 1),
        ge = (e) => g.some((t, n) => n !== e && J(n, e));
      for (let e of [0, 1, 2])
        for (let t of le)
          U[t.p] === -1 &&
            W[t.i] < ae &&
            (e === 2 || (!q(t.p, g[t.i].picture) && (e === 1 || !ge(t.i)))) &&
            ((U[t.p] = t.i), W[t.i]++);
      for (let e = 0, t = !0; t && e < 20; e++) {
        t = !1;
        for (let e = 0; e < T.length; e++)
          for (let n = e + 1; n < T.length; n++) {
            let [r, i] = [U[e], U[n]];
            r === i ||
              r < 0 ||
              i < 0 ||
              (Math.max(N(e, i), N(n, r)) < Math.max(N(e, r), N(n, i)) - 1e-6 &&
                (([U[e], U[n]] = [i, r]), (t = !0)));
          }
      }
      let _e = Math.max(0, ...T.map((e, t) => (U[t] < 0 ? 0 : N(t, U[t])))),
        be = (e, t) => T.every((n, r) => U[r] !== t || N(r, e) <= c.longer * _e);
      for (let e = 0, t = !0; t && e < g.length; e++) {
        t = !1;
        for (let e = 0; e < g.length; e++) {
          let n = (t) => T.some((n, r) => U[r] === e && q(r, g[t].picture)),
            r = (t) => H[t] && !W[t] && J(t, e) && be(t, e),
            i = W[e]
              ? (() => {
                  let e = g.findIndex((e, t) => r(t) && !n(t));
                  return e >= 0 ? e : g.findIndex((e, t) => r(t));
                })()
              : -1;
          if (!(i < 0)) {
            for (let t = 0; t < T.length; t++) U[t] === e && (U[t] = i);
            (([W[i], W[e]] = [W[e], 0]), (t = !0));
          }
        }
      }
      let xe = T.map((e) => ({ key: e.key, ...pe(O_(e, 0, a), a) })),
        Se = (e, t, n, r) =>
          M(T[e].at, T[t].at) <= 1 || (M(g[n].at, g[r].at) <= 1 && Th(xe[e].seen, xe[t].seen));
      for (let e = 0, t = !0; t && e < T.length; e++) {
        t = !1;
        for (let e = 0; e < T.length; e++)
          for (let n = 0; n < T.length; n++) {
            let [r, i] = [U[e], U[n]];
            r < 0 ||
              i < 0 ||
              r === i ||
              !Se(e, n, r, i) ||
              ((T[e].layer ?? 0) > (T[n].layer ?? 0) &&
                de(r) < de(i) &&
                (([U[e], U[n]] = [i, r]), (t = !0)));
          }
      }
      let Ce = T.map((e, t) =>
          T.map((n, r) => ({ q: r, d: r === t ? 1 / 0 : M(e.at, n.at) }))
            .sort((e, t) => e.d - t.d)
            .slice(0, 2)
            .map((e) => e.q),
        ),
        we = (e, t) => {
          if (!Th(xe[e].seen, xe[t].seen)) return !1;
          let n = Ph(xe[e], xe[t], [0, 0, V]);
          return n === 1 || (n === 0 && (T[e].layer ?? 0) > (T[t].layer ?? 0));
        },
        Te = T.map(() => -1),
        Ee = e.aspects.map(() => 0),
        De = new Set(),
        Oe = new Map();
      for (let [e, t] of g.entries()) {
        let n = T.map((e, t) => t)
            .filter((t) => U[t] === e)
            .sort((t, n) => N(t, e) - N(n, e)),
          r = n.find((e) => !n.some((t) => t !== e && we(t, e))) ?? n[0];
        r !== void 0 && (Oe.set(e, r), De.add(r), (Te[r] = t.picture), Ee[t.picture]++);
      }
      for (let t = 0; t < T.length; t++) {
        if (De.has(t) || U[t] === -1) continue;
        let n = [...Ce[t].map((e) => Te[e]), g[U[t]].picture];
        ((Te[t] = e.aspects
          .map((e, t) => t)
          .sort((e, t) => Number(n.includes(e)) - Number(n.includes(t)) || Ee[e] - Ee[t] || e - t)[0]),
          Ee[Te[t]]++);
      }
      let ke = Math.hypot(t.width, t.height),
        je = [],
        Me = c.over * Ae.each * t.height,
        Ne = (e) => vt(c.takes[0], c.takes[1], Y(e / ke, 0, 1)),
        Pe = (e) => Y(Math.max(Ne(e), e / (c.pace * Me)), c.takes[0], c.takes[1]),
        Fe = (e, t) => {
          let n = L(a, g[t].at, A(g[t])),
            [r, i] = [F(a, g[t].at), F(a, T[e].at)],
            o = (n[0] * (i[0] - r[0]) + n[1] * (i[1] - r[1])) / Math.max(1e-9, N(e, t));
          return N(e, t) + 2 * T_ * Pe(N(e, t)) * Math.max(0, -o);
        },
        Ie = (e, t) => Y(Math.max(Ne(N(e, t)), Fe(e, t) / (c.pace * Me)), c.takes[0], c.takes[1]),
        Le = (e, t) => (e.q.reduce((e, n, r) => e + n * t.q[r], 0) < 0 ? -1 : 1);
      for (let [e, t] of T.entries()) {
        let n = U[e];
        if (n < 0) continue;
        w.set(t.key, { wall: -1, picture: Te[e] });
        let r = g[n];
        if (De.has(e)) {
          je.push({
            key: t.key,
            twin: r.key,
            from: r,
            sets: o.keeps ? void 0 : h[n].layer,
            seenBy: a,
            velocity: A(r),
            to: t.key,
            a: 0,
            b: Ie(e, n),
            sign: Le(r, t),
            turn: c.turns,
            lift: c.lift,
          });
          continue;
        }
        let i = 1.05,
          [s, l, u] = r.at,
          d = Fe(e, n) / (c.pace * Me) <= Ne(N(e, n)),
          f = { ...O_(t, 0, a), key: t.key, picture: Te[e] },
          [p, m] = F(a, t.at),
          _ = ie(f, ...E(f)).map((e) => {
            let [t, n] = F(a, e);
            return [t - p, n - m, 0];
          }),
          {
            at: [v, y],
            k: b,
          } = ee(a, r, _, [p, m]),
          x = i * Math.max(...ce(r, ...E(r), 8).map((e) => V - e[2]));
        je.push({
          key: t.key,
          from:
            d && !r.drum
              ? {
                  ...r,
                  key: t.key,
                  picture: Te[e],
                  at: [s * i, l * i, V - (V - u) * i],
                  size: r.size * i * 0.9,
                  shape: E(r),
                }
              : {
                  ...f,
                  at: I(a, [v, y, a.zoom / x]),
                  size: (b * f.size * x) / (V - t.at[2]),
                  clip: r.clip,
                },
          seenBy: a,
          velocity: A(r),
          to: t.key,
          a: 0,
          b: Ie(e, n),
          sign: Le(r, t),
          turn: c.turns,
          lift: c.lift,
          behind: T[Oe.get(n)].key,
        });
      }
      for (let [e, t] of g.entries())
        W[e] ||
          je.push({
            key: t.key,
            twin: t.key,
            from: t,
            sets: o.keeps ? void 0 : h[e].layer,
            seenBy: a,
            velocity: A(t),
            cut: o.framed ? 2 : void 0,
            fades: C.length ? c.rise[0] : void 0,
            to: {
              ...t,
              at: [4 * t.at[0], 4 * t.at[1], V - 4 * (V - t.at[2])],
              haze: 1,
            },
            a: 0,
            b: c.takes[1],
          });
      for (let e of D)
        je.push({
          key: e.key,
          from: O_(s.comes(e, d), s.framed ? 2 : 0, a),
          seenBy: a,
          velocity: [0, 0, 0],
          to: e.key,
          a: 0,
          b: c.takes[1],
          comes: !0,
        });
      return {
        into: i,
        flights: je,
        from: f,
        to: p,
        orders: [],
        rises: new Set(C.map((e) => e.key)),
      };
    },
    ue = (e, o, c, l, u, d = i, f = a, p = []) => {
      let m = r.looks[d],
        h = ne(n, r.zoom),
        g = __.over,
        _ = H(re(o, 2 + r_.slide * (1 - l)), B()),
        v = (e) => {
          let [t, n] = F(c, e.at);
          return (t - _.left) / _.width + (_.top + _.height - n) / _.height;
        },
        y = (e) =>
          p.some((t) => {
            let n = t.get(e.key);
            return !!n && te(R(c, n), H(o, B()));
          }),
        b = e.filter((e) => te(R(c, e), _) || y(e)).sort((e, t) => v(e) - v(t)),
        [x, S] = [_.left + _.width / 2, _.top + _.height / 2],
        C = (e) => {
          let [t, n] = F(h, e.at);
          return Math.hypot(t - x, n - S);
        },
        T = O(m, f)
          .filter((e) => e.haze < 0.99 && te(R(h, O_(e, 0, h)), n))
          .sort((e, t) => e.at[2] - t.at[2] || C(t) - C(e)),
        D = (e) => m.takes?.(e) ?? !0,
        k = new Map(),
        N = new Map(),
        P = new Map(),
        I = __.over.gathers;
      if (u) {
        let e = new Map(T.map((e) => [e.key, e]));
        for (let [t, n] of w) e.has(t) && D(e.get(t)) && k.set(n.wall, e.get(t));
      } else if (m.round) {
        w.clear();
        let e = T.filter(D),
          n = Math.min(e.length, b.length),
          r = [],
          i = new Map(),
          a = b.length - 1;
        for (let e = 0; e < n; e++) {
          let t = [e - 1, e - 2, e + 1 - n, e + 2 - n].flatMap((t) =>
              t >= 0 && t < e ? [r[t].picture] : [],
            ),
            o = a,
            s = 1 / 0;
          for (let r = a; r >= n - 1 - e; r--) {
            let e = b[r].picture,
              n = (i.get(e) ?? 0) * 10 + (t.includes(e) ? 100 : 0) + (a - r);
            n < s && ([o, s] = [r, n]);
          }
          let c = b[o];
          for (
            r.push(c), i.set(c.picture, (i.get(c.picture) ?? 0) + 1), a = o - 1;
            a >= 0 && r.includes(b[a]);
          )
            a--;
          o < b.length - 1 && !r.includes(b[o + 1]) && (a = o + 1);
        }
        r.sort((e, t) => b.indexOf(e) - b.indexOf(t));
        let o = (e) =>
          [e - 2, e - 1, e + 1, e + 2].some(
            (t) => r[(t + n) % n] !== r[e] && r[(t + n) % n].picture === r[e].picture,
          );
        for (let e = 0; e < n; e++)
          if (o(e)) {
            for (let t = Math.max(0, e - 3); t < Math.min(n, e + 4); t++)
              if (t !== e) {
                if ((([r[e], r[t]] = [r[t], r[e]]), !o(e) && !o(t))) break;
                [r[e], r[t]] = [r[t], r[e]];
              }
          }
        let s = b.filter((e) => !r.includes(e));
        for (let [e, t] of s.entries())
          P.set(t.key, vt(g.away[0], g.away[1], s.length > 1 ? e / (s.length - 1) : 0));
        let [l, u] = [_.left + _.width / 2, _.top + _.height / 2];
        I = g.gathers;
        let [d, f] = g.gathers,
          p = M(m, d, I),
          v = O(m, p)
            .filter((e) => D(e) && ke(e.q, [0, 0, 1])[2] > g.round.faces)
            .map((e) => F(h, e.at))
            .sort((e, t) => Math.hypot(e[0] - l, e[1] - u) - Math.hypot(t[0] - l, t[1] - u))[0],
          y = r.map((e, t) => {
            let n = p + (t * m.round) / A(m),
              [r, i] = [d, f];
            for (let e = 0; e < 40; e++) {
              let e = (r + i) / 2;
              M(m, e, I) < n ? (r = e) : (i = e);
            }
            return t ? i : d;
          }),
          x = (e) => {
            let t = M(m, y[e], I) - (g.round.ride * m.round) / A(m),
              [n, r] = [y[e] - 0.5, y[e]];
            for (let e = 0; e < 40; e++) {
              let e = (n + r) / 2;
              M(m, e, I) < t ? (n = e) : (r = e);
            }
            return y[e] - r;
          },
          S = g.away[1];
        for (let [e, n] of r.entries()) {
          let [r, i] = F(c, n.at),
            a = v ? Math.hypot(v[0] - r, v[1] - i) : 0,
            o = x(e);
          ((S = Math.max(S + g.after, y[e] - o - Y(a / (Ae.over * t.height * g.speed), ...g.takes))),
            P.set(n.key, Math.max(g.away[1], Math.min(S, y[e] - o - g.takes[0]))));
        }
        let C = new Set(e.map((e) => e.key)),
          E = v ? [v[0], v[1]] : [l, u];
        for (let [e, t] of r.entries()) {
          let n = M(m, y[e], I),
            r = null,
            i = 1 / 0;
          for (let e of C) {
            let t = j(m, e, n);
            if (ke(t.q, [0, 0, 1])[2] < 0.25) continue;
            let [a, o] = F(h, t.at),
              s = Math.hypot(a - E[0], o - E[1]);
            s < i && ([r, i] = [t, s]);
          }
          (r && !e && (E = [F(h, r.at)[0], F(h, r.at)[1]]),
            r &&
              (C.delete(r.key),
              k.set(t.key, r),
              N.set(t.key, y[e]),
              w.set(r.key, { wall: t.key, picture: t.picture })));
        }
      } else {
        w.clear();
        let e = T.filter(D),
          t = new Set(),
          n = new Map();
        for (let r = 1; t.size < Math.min(e.length, b.length); r++)
          for (let i = b.length - 1; i >= 0 && t.size < e.length; i--) {
            let e = b[i];
            t.has(e) ||
              (n.get(e.picture) ?? 0) >= r ||
              (t.add(e), n.set(e.picture, (n.get(e.picture) ?? 0) + 1));
          }
        let r = b.filter((e) => t.has(e)),
          i = e.slice(e.length - r.length),
          a = new Map(T.map((e) => [e.key, e.picture]));
        for (let [e, t] of i.entries()) a.set(t.key, r[e].picture);
        let o = (e, t) => Math.hypot(...[0, 1, 2].map((n) => e.at[n] - t.at[n])),
          s = 1 / 0;
        for (let [e, t] of T.entries()) for (let n of T.slice(e + 1)) s = Math.min(s, o(t, n));
        let c = new Map(i.map((e) => [e.key, T.filter((t) => t !== e && o(t, e) < 2.05 * s)])),
          l = (e, t) => c.get(e.key).some((e) => a.get(e.key) === t);
        for (let [e, t] of i.entries())
          if (l(t, r[e].picture))
            for (let n = Math.max(0, e - 4); n < Math.min(i.length, e + 5); n++) {
              if (n === e) continue;
              let [o, s] = [r[e], r[n]];
              if (
                (([r[e], r[n]] = [s, o]),
                a.set(t.key, s.picture),
                a.set(i[n].key, o.picture),
                !l(t, s.picture) && !l(i[n], o.picture))
              )
                break;
              (([r[e], r[n]] = [o, s]), a.set(t.key, o.picture), a.set(i[n].key, s.picture));
            }
        for (let [e, t] of i.entries())
          (k.set(r[e].key, t), w.set(t.key, { wall: r[e].key, picture: r[e].picture }));
      }
      let L = new Map(T.map((e, t) => [e.key, t])),
        ee = (e) => (e ? L.get(e.key) : 1 / 0),
        z = b.map((e) => ({ c: e, l: k.get(e.key) }));
      u && z.sort((e, t) => ee(e.l) - ee(t.l) || 0);
      let ae = [],
        U = m.end(),
        W = z.map(({ c: e, l: n }, r) => {
          let i = z.length > 1 ? r / (z.length - 1) : 0,
            a = u
              ? { ...se(c, e), lens: c }
              : m.round
                ? {
                    ...e,
                    at: [e.at[0], e.at[1], e.at[2] - 5 * (V - e.at[2])],
                    haze: 1,
                    lens: c,
                  }
                : { ...e, at: U, haze: 1, lens: h },
            [o, s] = [F(c, e.at), n ? F(h, n.at) : F(a.lens, a.at)],
            l = Math.max(1, Math.hypot(s[0] - o[0], s[1] - o[1])),
            d = P.get(e.key) ?? vt(g.leaves[0], g.leaves[1], i);
          return {
            c: e,
            l: n,
            rank: i,
            out: a,
            trip: l,
            a: d,
            b:
              N.get(e.key) ??
              d + (!n && m.round && !u ? g.takes[1] : Y(l / (Ae.over * t.height * g.speed), ...g.takes)),
          };
        }),
        oe = -1 / 0;
      for (let e of W.filter((e) => e.l && !N.has(e.c.key)).sort((e, t) => ee(e.l) - ee(t.l)))
        ((e.b = Math.max(e.b, oe + g.after)), (oe = e.b));
      let ce = [...W].sort((e, t) => e.a - t.a);
      for (let [e, t] of ce.entries()) t.rank = ce.length > 1 ? e / (ce.length - 1) : 0;
      let le = (e, t) => {
          let n = (g.round.ride * m.round) / A(m),
            [r, i] = [0.3, 0.95];
          for (let a = 0; a < 40; a++) {
            let a = (r + i) / 2;
            M(m, t, I) - M(m, e + a * (t - e), I) > n ? (r = a) : (i = a);
          }
          return r;
        },
        ue = new Map([...N].sort((e, t) => e[1] - t[1]).map(([e], t) => [e, t]));
      for (let { c: e, l: n, rank: r, out: i, trip: a, a: o, b: s } of W) {
        let l = Y(1 - (g.turns.last * Math.hypot(t.width, t.height)) / a, ...g.turns.from);
        ae.push({
          key: n ? n.key : e.key,
          twin: e.key,
          from: e,
          seenBy: c,
          velocity: [0, 0, 0],
          to: n ? n.key : i,
          a: o,
          b: Math.min(s, g.done),
          sinks: !n,
          rank: r,
          turns: l,
          round: N.has(e.key),
          slides: N.has(e.key) ? le(o, Math.min(s, g.done)) : void 0,
          order: N.has(e.key) ? (ue.get(e.key) ?? 0) : void 0,
          far: !n && !!m.round && !u,
        });
      }
      let G = new Set(z.flatMap((e) => (e.l ? [e.l.key] : []))),
        de = T.filter((e) => !G.has(e.key) && D(e)),
        K = new Map();
      for (let [e, t] of de.entries()) {
        if (!m.rises?.(t)) continue;
        let n = vt(g.far[0], g.far[1] - g.comes, de.length > 1 ? e / (de.length - 1) : 0);
        K.set(t.key, [n, n + g.comes]);
      }
      for (let e of T) {
        if (G.has(e.key) || K.has(e.key)) continue;
        let t = de.indexOf(e),
          n =
            t < 0
              ? g.near[0]
              : vt(g.far[0], g.far[1] - g.comes, de.length > 1 ? t / (de.length - 1) : 0);
        ae.push({
          key: e.key,
          from: O_(m.comes(e, f), 1, h),
          seenBy: h,
          velocity: [0, 0, 0],
          to: e.key,
          a: n,
          b: t < 0 ? g.near[1] : n + g.comes,
          comes: !0,
        });
      }
      s = {
        flights: ae,
        wall: o,
        behind: Math.min(...b.map((e) => F(c, e.at)[2])) / 1.08,
        ahead: m.round
          ? g.round.ahead *
            Math.max(
              ...[0, 0.5].flatMap((e) =>
                O(m, M(m, g.gathers[0], I) + (e * m.round) / T.length)
                  .map((e) => O_(e, 0, h))
                  .flatMap((e) => [e.at, ...ie(e, ...E(e))])
                  .map((e) => F(h, e)[2]),
              ),
              ...b.flatMap((e) => ie(e, ...E(e)).map((e) => F(c, e)[2])),
            )
          : 0,
        rises: K,
        gathers: I,
      };
    },
    de = (e, t, i, a, o) => {
      let c = ne(n, r.zoom),
        l = G(t, [e.a, e.b]),
        u = e.round && typeof e.to == `number`,
        d = u ? e.slides : 1,
        f = e.a + d * (e.b - e.a),
        p = E_(l / d, Y(__.over.soft / (d * (e.b - e.a)), 0.25, 0.4)),
        m = u ? 1 - S_(p, [1 - __.over.round.sinks, 1]) : 1,
        h = (e, t, n) => {
          let r = O_(j(i, e, t), 1, c),
            a = n * __.over.round.out * r.size * E(r)[0],
            o = Me([-r.at[0], -r.at[1], V - r.at[2]]);
          return {
            ...r,
            at: [r.at[0] + o[0] * a, r.at[1] + o[1] * a, r.at[2] + o[2] * a],
          };
        },
        g =
          typeof e.to == `number` ? (u && l < d ? h(e.to, M(i, f), m) : O_(j(i, e.to, a), 1, c)) : e.to;
      if (e.comes) {
        let t = E_(l, 0.4);
        return {
          ...z(o, g, t),
          key: e.key,
          q: g.q,
          clip: i.framed ? 2 : 0,
          lens: c,
        };
      }
      let [_, v] = [F(e.seenBy, o.at), F(g.lens ?? c, g.at)],
        y = vt(o.size * _[2], g.size * v[2], p),
        b = s.behind / (1 + 0.1 * (1 - (e.rank ?? 1))),
        x = vt(_[2], b, S_(l, [0, 0.35])),
        S = S_(l, e.sinks ? [0.05, 0.8] : [0.08, 1]),
        C = vt(_[2], s.ahead * __.over.round.apart ** (e.order ?? 0), S_(l, [0, 0.35 * d])),
        w = u
          ? 1 / vt(1 / C, 1 / v[2], S_(l, [0.5 * d, d]))
          : 1 / vt(1 / (x + (v[2] - b) * S), 1 / x + (1 / v[2] - 1 / b) * S, 0.15),
        [T, D] = [vt(_[0], v[0], p), vt(_[1], v[1], p)],
        O = U(
          o.q,
          g.q,
          S_(
            l,
            u
              ? [__.over.round.turns[0] * d, __.over.round.turns[1] * d]
              : [e.turns ?? 0.5, __.over.turns.to],
          ),
        );
      if (u && l < d) {
        let t = 0.001,
          n = h(e.to, M(i, f + t), m),
          r = F(c, n.at),
          a = (-w_(1 - l / d) * d * (e.b - e.a)) / t;
        (([T, D] = [T + (r[0] - v[0]) * a, D + (r[1] - v[1]) * a]),
          (y += (n.size * r[2] - g.size * v[2]) * a));
        let [o, s, u, p] = qe(n.q, [-g.q[0], -g.q[1], -g.q[2], g.q[3]]),
          _ = Math.hypot(o, s, u) * Math.sign(p || 1),
          b = Math.abs(_) < 1e-12 ? 0 : (2 * Math.atan2(Math.abs(_), Math.abs(p)) * a) / _;
        O = qe(N([o * b, s * b, u * b]), O);
      }
      let k = {
          zoom: e.seenBy.zoom * (c.zoom / e.seenBy.zoom) ** p,
          shift: [vt(e.seenBy.shift[0], c.shift[0], p), vt(e.seenBy.shift[1], c.shift[1], p)],
        },
        [A, P] = [E(o), E(g)];
      return {
        ...z(o, { ...g, key: e.key }, p),
        key: e.key,
        picture: o.picture,
        at: I(k, [T, D, w]),
        felt: u ? I(k, [T, D, 1 / vt(1 / _[2], 1 / v[2], p)]) : void 0,
        size: y / w,
        q: O,
        haze: vt(o.haze, g.haze, S_(l, e.sinks ? [0.65, 0.92] : [0.4, 1])),
        clip: 1,
        shape: o.shape || g.shape ? [vt(A[0], P[0], p), vt(A[1], P[1], p)] : null,
        lens: k,
      };
    },
    K = (e, t, i, a, o) => {
      let s = ne(n, r.zoom),
        c =
          typeof e.to == `number`
            ? (() => {
                let t = j(i, e.to, a);
                return t ? O_(t, 1, s) : o;
              })()
            : e.to,
        l = x_(t),
        u = C_(t),
        d = e.b - e.a,
        [f, p] = [F(e.seenBy, o.at), F(s, c.at)],
        m = L(e.seenBy, o.at, e.velocity),
        [h, g] = [0, 1].map((e) => u * f[e] + w_(t) * m[e] * d + (1 - u) * p[e]),
        _ = vt(o.size, c.size, l),
        v = u * o.size * f[2] + w_(t) * o.size * m[2] * d + (1 - u) * c.size * p[2],
        y = e.lift ? 1 + e.lift * (S_(t, [0, 0.3]) - S_(t, [e.turn?.[1] ?? 0.85, 1])) : 1,
        b = [h, g, (v / _) * y],
        x = {
          zoom: e.seenBy.zoom * (s.zoom / e.seenBy.zoom) ** (1 - u),
          shift: [vt(e.seenBy.shift[0], s.shift[0], 1 - u), vt(e.seenBy.shift[1], s.shift[1], 1 - u)],
        },
        [S, C] = [E(o), E(c)];
      return {
        ...z(o, { ...c, key: e.key }, l),
        key: e.key,
        picture: o.picture,
        at: I(x, b),
        size: _ / y,
        drum: D_(z(o, c, l).drum, _ / y / (c.drum ? c.size : o.size)),
        felt: e.lift ? I(x, [h, g, v / _]) : void 0,
        q: e.sign
          ? pt([0, 1, 2, 3].map((n) => vt(o.q[n], e.sign * c.q[n], e.turn ? S_(t, e.turn) : l)))
          : U(o.q, c.q, e.turn ? S_(t, e.turn) : l),
        haze: i.hazeAt
          ? vt(o.haze, i.hazeAt(I(s, b)), S_(t, [0, 0.35]))
          : vt(o.haze, c.haze, e.fades ? S_(t, [0, e.fades]) : l),
        clip: e.cut ?? (e.comes ? (i.framed ? 2 : 0) : 1),
        shape: o.shape || c.shape ? [vt(S[0], C[0], l), vt(S[1], C[1], l)] : null,
        lens: x,
      };
    },
    fe = (e, t, n) => (e === t ? n : I(t, F(e, n))),
    pe = (e, t) => {
      let n = ie(e, ...E(e)).map((n) => fe(e.lens ?? t, t, n));
      return {
        corners: n,
        seen: n.map(([e, t, n]) => {
          let r = Math.max(1, V - n);
          return [(V * e) / r, (-V * t) / r];
        }),
        depth: V - fe(e.lens ?? t, t, e.at)[2],
      };
    },
    me = (e, t, n, r = !1) => {
      let i = new Map();
      for (let { card: t, twin: r } of e)
        r !== void 0 && !n.ranks.has(t.key) && n.ranks.has(r) && i.set(r, t.key);
      let a = e.map(
          ({ card: e, goal: n, under: r, layer: i, goes: a, sinks: o, rises: s, sets: c }) => ({
            key: e.key,
            ...pe(e, t),
            layer: i,
            sets: c,
            goal: { ...pe(n, t), layer: a },
            under: r,
            sinks: o,
            rises: s,
            haze: e.haze,
          }),
        ),
        o = zh(n, i),
        s = new Set(e.filter((e) => e.free).map((e) => e.card.key)),
        c = s.size
          ? {
              ranks: o.ranks,
              shares: new Map(
                [...o.shares].filter(([e]) => !e.split(`:`).some((e) => s.has(Number(e)))),
              ),
              met: o.met,
            }
          : o;
      return Uh(a, [0, 0, V], c, r);
    },
    q = (e, t) => {
      if (e.every((e) => e.layer !== void 0)) {
        let t = [...e].sort((e, t) => e.layer - t.layer);
        return (
          (T = {
            ranks: new Map(t.map((e, t) => [e.card.key, t])),
            shares: new Map(),
          }),
          t.map((e) => e.card)
        );
      }
      let n = me(e, t, T);
      return ((T = n.last), n.order.map((t) => e[t].card));
    },
    he = (e, t, n) => {
      let i = r.looks[e.into],
        a = P(e.into, e.into + t * __.change.over),
        o = [],
        s = new Map(),
        c = new Set();
      for (let r of e.flights) {
        let e = G(t, [r.a, r.b]);
        if (e >= 1) continue;
        (c.add(r.key), e > 0 && s.set(r.key, e));
        let l = K(r, e, i, a, r.from),
          u = typeof r.to == `number` ? j(i, r.to, a) : null,
          d = r.comes ? l : u ? O_(u, 1, n) : r.to;
        o.push({
          card: l,
          goal: d,
          twin: r.twin,
          free: r.comes && e > 0,
          under: r.behind,
          goes: u?.layer,
          sinks: !u && !r.comes,
          sets: e > 0 ? void 0 : r.sets,
        });
      }
      for (let e of o) {
        let t = e.under === void 0 ? null : o.find((t) => t.card.key === e.under);
        if (!t) continue;
        let [r, i] = [e.card, t.card].map((e) => ({ key: e.key, ...pe(e, n) }));
        if (!Th(r.seen, i.seen) || Ph(r, i, [0, 0, 1e3]) !== 0) continue;
        let a = Math.min(...r.corners.map((e) => V - e[2])),
          s = (1.01 * Math.max(...i.corners.map((e) => V - e[2]))) / Math.max(1, a),
          [c, l, u] = e.card.at;
        e.card = {
          ...e.card,
          at: [c * s, l * s, V - (V - u) * s],
          size: e.card.size * s,
          drum: D_(e.card.drum, s),
        };
      }
      for (let r of Be(i, a, c, n, e)) {
        let n = e.rises.has(r.card.key) && t < __.change.rise[1],
          i = n ? Math.max(r.card.haze, 1 - S_(t, __.change.rise)) : r.card.haze,
          a = { ...r.card, haze: i };
        o.push({ ...r, card: a, goal: a, rises: n });
      }
      return { items: o, flying: s };
    },
    J = (e) => e > 0 && e < 7 && r.looks[e - 1] !== r.looks[e],
    ge = (e) => {
      let t = e;
      for (; t > 0 && v_[t - 1] === v_[e];) t--;
      return t;
    },
    _e = (e) => [e + (J(e) ? __.change.over : 0), e + 1],
    ve = (e) => {
      let [t, n] = _e(e);
      return Math.round(((n - t) * __.change.steps) / __.change.over);
    },
    ye = (e, t) => (e && e.length > t ? n_(e, t, Qg) : void 0),
    be = (e, t, i) => {
      let a = r.looks[0],
        o = M(a, e),
        c = new Set(a.lives(o).map((e) => e.key)),
        l = [],
        u = new Map(),
        d = new Set(),
        f = new Set();
      for (let n of s.flights) {
        let r = G(e, [n.a, n.b]);
        if (
          (f.add(n.key),
          (n.sinks && r >= 1) ||
            (n.comes && r <= 0) ||
            (typeof n.to == `number` && r >= 1 && !c.has(n.to)))
        )
          continue;
        let s = typeof n.to == `number` ? j(a, n.to, o) : null,
          p = r >= 1 && s !== null,
          m = p ? O_(s, n.comes ? (a.framed ? 2 : 0) : 1, t) : de(n, e, a, o, i(n));
        (r > 0 && r < 1 && u.set(n.key, r), n.far && d.add(n.key));
        let h = s ? (n.comes ? m : O_(s, 1, t)) : n.to;
        l.push({
          card: m,
          goal: h,
          twin: n.twin,
          free: !(a.round && r < 1),
          layer: p && !a.keeps ? s.layer : void 0,
          goes: s?.layer,
        });
      }
      for (let n of Be(a, o, f, t)) {
        let t = s.rises.get(n.card.key),
          r = t ? Math.max(n.card.haze, 1 - S_(e, t)) : n.card.haze,
          i = { ...n.card, haze: r };
        l.push({ card: i, goal: i, free: !0 });
      }
      let p = ae(s.wall, n);
      return {
        items: l,
        flying: u,
        quiet: d,
        cut: e <= __.over.close[0] ? W(S_(e, __.over.open), s.wall, p) : W(S_(e, __.over.close), p, n),
      };
    },
    xe = (e, t) => {
      let i = Y(Math.floor(e), 0, 6);
      if (J(i) && e - i < __.change.over) {
        let n = c.get(i),
          r = (e - i) / __.change.over,
          { items: a, flying: o } = he(n, r, t),
          s = W(Ye(r, [0, 1]), n.from, n.to);
        return {
          items: a,
          flying: o,
          quiet: new Set(),
          cut: s,
          change: n,
          u: r,
        };
      }
      let a = r.looks[i];
      return {
        items: Be(a, P(i, e), new Set(), t, c.get(ge(i))),
        flying: new Map(),
        quiet: new Set(),
        cut: n,
      };
    },
    Se = (e) => Ae.over + e * Ae.each,
    Ce = (e, t) => {
      if (e >= Ae.over) return xe((e - Ae.over) / Ae.each, t);
      let n = m ? S(b + e) : null;
      return be(e / Ae.over, t, (e) => (e.twin === void 0 ? void 0 : n?.get(e.twin)) ?? e.from);
    },
    we = (e, t) => {
      if (!u.has(e)) {
        let t = [...Array(7).keys()].find((t) => t > e && J(t)) ?? 7;
        u.set(e, {
          from: e ? Se(e) : 0,
          to: Se(t),
          rests: e ? Se(e + __.change.over) : Ae.over,
          steps: [],
          done: !1,
        });
      }
      let n = u.get(e);
      if (n.done) return !1;
      let r = 1 / __.paper.steps,
        i = n.steps.length,
        a = n.from + i * r,
        o = [...u.values()].find((e) => e.to === n.from),
        s = o?.steps.length ? d(o, o.steps.length - 1) : void 0,
        c = i ? d(n, i - 1) : (s ?? b_),
        l = i || s ? r / __.paper.pace : 0,
        f = ze(c, Ce(a, t), l, t);
      return (n.steps.push(f), (a + r >= n.to - 1e-9 || (a >= n.rests && !f.size)) && (n.done = !0), !0);
    },
    Te = (e) => {
      let t;
      for (let n of u.values()) n.from <= e && (!t || n.from > t.from) && (t = n);
      return t?.steps.length ? t : void 0;
    },
    Ee = (e) => {
      let t = Te(e);
      if (!t) return b_;
      let n = (e - t.from) * __.paper.steps,
        r = t.steps.length - 1;
      if (n >= r) return d(t, r);
      let i = Math.max(0, Math.floor(n)),
        a = n - i,
        [o, s] = [d(t, i), d(t, i + 1)],
        c = new Map();
      for (let [e, t] of o) {
        let n = s.get(e);
        c.set(e, n ? Oe(t, n, a) : t);
      }
      for (let [e, t] of s) o.has(e) || c.set(e, t);
      return c;
    },
    Oe = (e, t, n) => ({
      ...e,
      bend: vt(e.bend, t.bend, n),
      axis: e.axis + mm(t.axis - e.axis) * n,
      flutter: vt(e.flutter, t.flutter, n),
      phase: vt(e.phase, t.phase, n),
      line:
        e.line === void 0 || t.line === void 0 ? (e.line ?? t.line) : e.line + mm(t.line - e.line) * n,
      aim: e.aim === void 0 || t.aim === void 0 ? (e.aim ?? t.aim) : e.aim + mm(t.aim - e.aim) * n,
    }),
    je = (e) => {
      let t = r.looks;
      if (!s && m && y) {
        let e = m(x),
          t = Et(x).slide,
          n = [S(b), S(Ue[1])];
        return (ue(e.cards, y, e.lens, t, !1, 0, 0, n), !0);
      }
      if (s && we(0, e)) return !0;
      let n = Ae.over * __.paper.steps;
      if (s && m && f.length <= n) {
        let t = f.length,
          { items: r } = Ce((t / n) * Ae.over, e);
        return (f.push(me(r, e, t ? n_(f, t - 1, Qg) : Rh).last), !0);
      }
      for (let n = 0; n < 7; n++) {
        if (J(n)) {
          if (!c.has(n)) return (c.set(n, le(n, e)), !0);
          if (we(n, e)) return !0;
          let r = c.get(n),
            i = r.orders.length;
          if (i <= __.change.steps) {
            let a = i ? n_(r.orders, i - 1, Qg) : t[n - 1].keeps ? ye(l.get(n - 1), ve(n - 1)) : Rh,
              { items: o } = he(r, i / __.change.steps, e);
            return (r.orders.push(me(o, e, a, i > 0).last), !0);
          }
        }
        if (t[n].keeps) {
          let r = l.get(n) ?? [];
          l.set(n, r);
          let i = ve(n),
            a = r.length;
          if (a <= i) {
            let o = a
                ? n_(r, a - 1, Qg)
                : J(n)
                  ? ye(c.get(n).orders, __.change.steps)
                  : t[n - 1] === t[n]
                    ? ye(l.get(n - 1), ve(n - 1))
                    : Rh,
              [s, u] = _e(n),
              d = P(n, s + ((u - s) * a) / i),
              f = Be(t[n], d, new Set(), e, c.get(ge(n)));
            return (r.push(me(f, e, o, !1).last), !0);
          }
        }
      }
      return !1;
    },
    Ne = (t) => {
      let n = performance.now() + (e.budget ?? __.change.budget);
      for (; performance.now() < n && je(t););
    },
    Pe = (e, t, n) =>
      e?.length ? n_(e, Math.min(Y(Math.floor(t * n + 1e-9), 0, n), e.length - 1), Qg) : void 0,
    Fe = (e, t) => {
      let i = n && r ? ne(n, r.zoom) : t;
      return { at: I(i, F(e.lens ?? t, e.felt ?? e.at)), zoom: i.zoom };
    },
    Le = (e, t, n) => gm(e, t, n, !0),
    Re = (e, t) =>
      Math.abs(e.bend) < 0.001 &&
      Math.abs(e.bends) < 0.01 &&
      e.flutter < 1e-4 &&
      Math.abs(e.flutters) < 0.001 &&
      (Math.abs(t.bend) < 1e-6 || e.line === void 0 || Math.abs(mm(e.line - t.axis)) < 0.001),
    ze = (e, t, n, r) => {
      let i = new Map();
      for (let { card: a, twin: o } of t.items) {
        let s = e.get(a.key) ?? (o === void 0 ? void 0 : e.get(o)),
          c = t.flying.get(a.key);
        if (c === void 0 && !s) continue;
        let { at: l, zoom: u } = Fe(a, r),
          d =
            c === void 0
              ? 0
              : __.felt *
                gt(0, __.air, c) *
                (1 - gt(__.lands, 1, c)) *
                (t.quiet.has(a.key) ? __.goes : 1),
          f = c === void 0 ? fm(s, l, n) : dm(s, l, a.q, n, (d * u * V) / Math.max(1, V - l[2])),
          [, p] = Le(a, { ...f, line: s?.line, aim: s?.aim }, n);
        (c === void 0 && Re(p, a)) || i.set(a.key, p);
      }
      return i;
    },
    Be = (e, t, n, r, i) => {
      let a = new Map(
        e.keeps && i ? i.flights.flatMap((e) => (e.behind === void 0 ? [] : [[e.key, e.behind]])) : [],
      );
      return O(e, t)
        .filter((e) => !n.has(e.key))
        .map((t) => {
          let n = O_(t, e.framed ? 2 : 0, r);
          return {
            card: n,
            goal: n,
            layer: e.keeps ? void 0 : t.layer,
            goes: t.layer,
            under: a.get(t.key),
          };
        });
    },
    Ve = new Set(),
    He = () => [...w],
    We = (e) => e.map((t, n) => Zg(n_(e, n, Qg)));
  return {
    get field() {
      return n;
    },
    makeOne() {
      return !!n && !!r && je(ne(n, r.zoom));
    },
    pieces() {
      let e = [],
        t = (t, n, r) => {
          n && !Ve.has(t) && (Ve.add(t), e.push(r()));
        };
      t(`way`, !!s, () => ({ kind: `way`, way: s, bonds: He() }));
      for (let [e, n] of u)
        t(`paper ${e}`, n.done, () => ({
          kind: `paper`,
          k: e,
          paper: { ...n, steps: n.steps.map((e, t) => e_(d(n, t))) },
        }));
      t(`way orders`, f.length > Ae.over * __.paper.steps, () => ({
        kind: `way orders`,
        steps: We(f),
      }));
      for (let [e, n] of c)
        (t(`swap ${e}`, !0, () => ({
          kind: `swap`,
          k: e,
          swap: { ...n, orders: [] },
          bonds: He(),
        })),
          t(`orders ${e}`, n.orders.length > __.change.steps, () => ({
            kind: `orders`,
            k: e,
            steps: We(n.orders),
          })));
      for (let [e, n] of l)
        t(`rest ${e}`, n.length > ve(e), () => ({
          kind: `rest`,
          k: e,
          steps: We(n),
        }));
      return e;
    },
    feed(e, t) {
      if (!(e !== h || g)) {
        if (`bonds` in t) for (let [e, n] of t.bonds) w.set(e, n);
        if (t.kind === `way`) s ??= t.way;
        else if (t.kind === `paper`) u.set(t.k, t.paper);
        else if (t.kind === `way orders`) f = t.steps;
        else if (t.kind === `swap`) c.has(t.k) || c.set(t.k, t.swap);
        else if (t.kind === `orders`) {
          let e = c.get(t.k);
          e && (e.orders = t.steps);
        } else l.set(t.k, t.steps);
      }
    },
    resize(e) {
      ((t = e), (r = null), (s = null), p(), w.clear());
    },
    step(t, u, d) {
      ((n = u.field), u.wall && (y = u.wall));
      for (let e of d.cards) C.set(e.key, e);
      ((m = d.ahead ?? null),
        m && d.casts !== h && ((h = d.casts), (s = null), p(), w.clear(), (g = !1)));
      let b = e.fed ? g : !m || !!d.made;
      if (!n || u.over <= 0)
        return (
          (o = u.over),
          (a = 0),
          (i = 0),
          (C = new Map(d.cards.map((e) => [e.key, e]))),
          (T = Rh),
          n ? (oe(n), m ? b && Ne(ne(n, r.zoom)) : ((s = null), p(), w.clear()), null) : null
        );
      oe(n);
      let x = r.looks,
        S = ne(n, r.zoom),
        { over: E } = u,
        D,
        O,
        k = null,
        A = !1;
      if (E < 1) {
        if (((i = 0), !s || (!m && o <= 0 && E > 0))) {
          if (!u.wall) return null;
          (p(), ue(d.cards, u.wall, d.lens, u.slide ?? 1, o >= 1), (g = !0));
        } else b && Ne(S);
        ((a = M(x[0], E)),
          (D = be(E, S, (e) => (e.twin === void 0 ? e.from : (C.get(e.twin) ?? e.from)))),
          (O = E * Ae.over),
          D.items.every((e) => e.layer !== void 0) || (k = Pe(f, E, Ae.over * __.paper.steps) ?? null));
      } else {
        let e = Math.max(0, u.pick ?? 0),
          t = Y(Math.floor(e), 0, 6);
        ((i = t), (a = P(t, e)));
        for (let t of [...c.values()].sort((e, t) => t.into - e.into)) {
          if (e >= t.into) continue;
          let n = new Map();
          for (let e of t.flights) e.twin !== void 0 && e.twin !== e.key && n.set(e.key, e.twin);
          T = zh(T, n);
        }
        b && Ne(S);
        for (let e = 1; e <= t; e++) J(e) && !c.has(e) && c.set(e, le(e, S));
        if (((D = xe(e, S)), (O = Se(e)), D.change))
          ((k = Pe(D.change.orders, D.u, __.change.steps) ?? T), (A = !0));
        else if (x[t].keeps) {
          let [n, r] = _e(t);
          k = Pe(l.get(t), (e - n) / (r - n), ve(t)) ?? null;
        }
      }
      o = E;
      let j = Te(O);
      (j && _ === null && O > j.from + 1e-9 && (v = O), (_ = j ?? null));
      let N = Ee(O);
      if (v !== null) {
        let e = Y(Math.abs(O - v) / __.paper.fade, 0, 1);
        if (e >= 1) v = null;
        else {
          let t = e * e * (3 - 2 * e);
          N = new Map([...N].map(([e, n]) => [e, { ...n, bend: n.bend * t, flutter: n.flutter * t }]));
        }
      }
      let F = D.items.map((e) => {
          let t = N.get(e.card.key) ?? (e.twin === void 0 ? void 0 : N.get(e.twin));
          return t ? { ...e, card: Le(e.card, t, 0)[0] } : e;
        }),
        { cut: I } = D;
      if (!k) return { cards: q(F, S), cut: I, field: n, lens: S };
      let L = me(F, S, k, A);
      return ((T = L.last), { cards: L.order.map((e) => F[e].card), cut: I, field: n, lens: S });
    },
  };
}
var A_ = {
  inner: 0.5,
  above: (22 * Math.PI) / 180,
  nearest: 2.6,
  wide: 0.4,
  high: 0.32,
};
function j_(e, t) {
  let n = Math.min(A_.wide * e.width, A_.high * e.height, V / A_.nearest),
    r = fe(A_.above, 0, 0);
  return {
    centre: [0, 0, 0],
    axis: ke(r, [0, 1, 0]),
    front: ke(r, [0, 0, 1]),
    side: [1, 0, 0],
    radius: n,
    count: t,
    width: (1 - A_.inner) * n,
  };
}
var M_ = (e, t) => [0, 1, 2].map((n) => Math.cos(t) * e.front[n] + Math.sin(t) * e.side[n]);
function N_(e, t, n) {
  let r = e[0] + t[1] + n[2];
  if (r > 0) {
    let i = 0.5 / Math.sqrt(r + 1);
    return [(t[2] - n[1]) * i, (n[0] - e[2]) * i, (e[1] - t[0]) * i, 0.25 / i];
  }
  if (e[0] > t[1] && e[0] > n[2]) {
    let r = 2 * Math.sqrt(1 + e[0] - t[1] - n[2]);
    return [0.25 * r, (t[0] + e[1]) / r, (n[0] + e[2]) / r, (t[2] - n[1]) / r];
  }
  if (t[1] > n[2]) {
    let r = 2 * Math.sqrt(1 + t[1] - e[0] - n[2]);
    return [(t[0] + e[1]) / r, 0.25 * r, (n[1] + t[2]) / r, (n[0] - e[2]) / r];
  }
  let i = 2 * Math.sqrt(1 + n[2] - e[0] - t[1]);
  return [(n[0] + e[2]) / i, (n[1] + t[2]) / i, 0.25 * i, (e[1] - t[0]) / i];
}
var P_ = (e, t, n) => (2 * Math.PI * t) / e.count + n;
function F_(e, t, n) {
  let r = M_(e, P_(e, t, n)),
    i = ((1 + A_.inner) / 2) * e.radius;
  return {
    at: [0, 1, 2].map((t) => e.centre[t] + i * r[t]),
    q: N_(r, e.axis, Se(r, e.axis)),
  };
}
function I_(e, t) {
  let n = [t[0] - e.centre[0], t[1] - e.centre[1], t[2] - e.centre[2]],
    r = n[0] * e.axis[0] + n[1] * e.axis[1] + n[2] * e.axis[2],
    i = n[0] * e.front[0] + n[1] * e.front[1] + n[2] * e.front[2],
    a = n[0] * e.side[0] + n[1] * e.side[1] + n[2] * e.side[2];
  return { angle: Math.atan2(a, i), out: Math.hypot(i, a), up: r };
}
function L_(e, t, n, r) {
  let i = M_(e, t);
  return [0, 1, 2].map((t) => e.centre[t] + n * i[t] + r * e.axis[t]);
}
var R_ = (e, t) => Math.hypot(e[0] - t[0], e[1] - t[1]);
function z_(e, t, n) {
  let r = e.map((e) => R_(e, t)),
    i = Math.max(...r),
    a = (e) => Math.floor((i - r[e]) / n),
    o = (n) => Math.atan2(e[n][1] - t[1], e[n][0] - t[0]);
  return e.map((e, t) => t).sort((e, t) => a(e) - a(t) || (a(e) % 2 ? -1 : 1) * (o(e) - o(t)) || e - t);
}
function B_(e, t, n, r = []) {
  let i = [...e],
    a = Array(n).fill(0);
  for (let t of e) t >= 0 && a[t]++;
  let o = Array.from({ length: n }, (e, t) => t);
  for (let [n, s] of e.entries()) {
    if (s >= 0) continue;
    let e = new Set((t[n] ?? []).map((e) => i[e]).filter((e) => e >= 0)),
      c = o.filter((t) => !e.has(t)),
      l = c.filter((e) => (r[n] ?? o).includes(e)),
      u = l.length ? l : c.length ? c : o,
      d = u[0];
    for (let e of u) a[e] < a[d] && (d = e);
    ((i[n] = d), a[d]++);
  }
  return i;
}
var V_ = {
    spin: 0.25,
    lies: 0.55,
    left: 0.3,
    over: 0.65,
    sway: (6 * Math.PI) / 180,
    swings: 1.2,
    drift: 0.04,
  },
  H_ = (e, t, n, r, i) => {
    let a = Y(i, 0, 1),
      o = a * a,
      s = o * a,
      c = s * a,
      l = c * a;
    return (
      e * (1 - 10 * s + 15 * c - 6 * l) +
      t * (a - 6 * s + 8 * c - 3 * l) +
      n * (0.5 * o - 1.5 * s + 1.5 * c - 0.5 * l) +
      r * (10 * s - 15 * c + 6 * l)
    );
  },
  U_ = (e) => H_(0, 0, 0, 1, e),
  W_ = (e) => {
    let t = Y(e, 0, 1);
    return -4 * t ** 3 + 7 * t ** 4 - 3 * t ** 5;
  },
  G_ = 14,
  K_ = (e) => {
    let t = Y(e / V_.spin, 0, 1);
    return V_.spin * (t - (t ** 6 - 3 * t ** 5 + 2.5 * t ** 4));
  },
  q_ = (e) => [-e[0], -e[1], -e[2], e[3]];
function J_(e, t, n, r, i, a, o) {
  let s = ke(n.turn, [1, 0, 0]),
    c = ke(n.turn, [0, 1, 0]),
    l = ke(n.turn, [0, 0, 1]),
    u = (e) => {
      let t = [e[0] - n.middle[0], e[1] - n.middle[1], e[2] - n.middle[2]];
      return [Te(t, s), Te(t, c), Te(t, l)];
    },
    d = (e) => [Te(e, s), Te(e, c), Te(e, l)],
    f = u(e.at),
    p = u(t),
    m = d(e.velocity).map((e) => e * i),
    h = d(e.curve).map((e) => e * i * i),
    g = r / V_.over,
    _ = V_.over,
    v = [0, 1].map((e) => H_(f[e], m[e] * _, h[e] * _ * _, p[e], g)),
    y = V_.lies,
    b = f[2] * V_.left,
    x = -b / (1 - y),
    S =
      r < y
        ? H_(f[2], m[2] * y, h[2] * y * y, b, r / y) + x * y * W_(r / y)
        : H_(b, x * (1 - y), 0, 0, (r - y) / (1 - y)),
    C = G_ + a * 0.5 * Math.sin(V_.sway),
    w = 0;
  if (b > C) {
    let e = 1;
    for (let t = 0; t < 24; t++) {
      let t = (w + e) / 2;
      b * (1 - t - 4 * t ** 3 + 7 * t ** 4 - 3 * t ** 5) > C ? (w = t) : (e = t);
    }
  }
  let T = y + (1 - y) * w,
    E = U_((r - y) / 0.3) * (1 - U_((r - T + 0.25) / 0.25)),
    D = 2 * Math.PI * V_.swings * r + o,
    O = Math.atan2(p[1] - f[1], p[0] - f[0]),
    k = [-Math.sin(O), Math.cos(O)],
    A = V_.drift * a * E * Math.sin(D),
    j = [0, 1, 2].map(
      (e) => n.middle[e] + s[e] * (v[0] + k[0] * A) + c[e] * (v[1] + k[1] * A) + l[e] * S,
    ),
    M = (t) => N(e.spin.map((e) => e * i * t)),
    P = qe(M(K_(1)), e.q),
    F = qe(n.turn, q_(P)),
    I = [0, 1, 2].map((e) => s[e] * k[1] - c[e] * k[0]),
    L = N(I.map((e) => e * V_.sway * E * Math.cos(D)));
  return {
    at: j,
    q: qe(L, qe(U([0, 0, 0, 1], F, U_(r / V_.lies)), qe(M(K_(r)), e.q))),
    over: U_(r / V_.over),
  };
}
var Y_ = (e, t, n) => vt(e, t, U_(n / V_.over)),
  X_ = {
    gathers: 0.5,
    comes: 0.13,
    still: 0.01,
    slides: 8,
    past: 0,
    rests: 0.03,
    ramp: 0.2,
  },
  Z_ = (e) => e * e * e - (e * e * e * e) / 2;
function Q_(e) {
  let t = (2 * Math.PI) / e,
    [n, r] = De.carousel,
    i = X_.slides,
    a = r,
    o = (R - a) / (e - 1 + i),
    s = i * o,
    c = a + s,
    l = t / o,
    u = X_.ramp * (r - n),
    d = (2 * Math.PI * X_.gathers) / (r - n - u / 2),
    f = (e) => {
      if (e <= n) return 0;
      if (e <= n + u) return d * u * Z_((e - n) / u);
      let t = d * (u / 2 + Math.min(e, r) - n - u);
      if (
        e <= r ||
        ((t += d * (Math.min(e, c) - r) + (l - d) * s * Z_(Math.min(1, (e - r) / s))), e <= c) ||
        ((t += l * (Math.min(e, R) - c)), e <= R)
      )
        return t;
      let i = Math.min(1, (e - R) / s);
      return t + l * s * (i - Z_(i));
    },
    p = (e) => {
      let t = 1e-6;
      return (f(e + t) - f(e - t)) / (2 * t);
    },
    m = Array.from(
      { length: e },
      (t, i) => n + X_.still + ((r - X_.comes - n - X_.still) * i) / Math.max(1, e - 1),
    ),
    h = Math.round((Math.PI / 2 - f(c)) / t),
    g = h * t + f(c),
    _ = Array.from({ length: e }, (t, n) => (((h - n) % e) + e) % e),
    v = Array(e).fill(0),
    y = Array(e).fill(0);
  for (let [e, t] of _.entries()) ((v[t] = a + e * o), (y[t] = c + e * o));
  let b = Array.from({ length: e }, (e, t) => t);
  return $_(
    {
      n: e,
      times: m,
      comes: [],
      sets: [],
      seats: [],
      goes: _,
      slides: v,
      lets: y,
      gate: g,
      turn: f,
      pace: p,
    },
    b,
  );
}
function $_(e, t) {
  let n = t.map((t) => e.times[t]);
  return {
    ...e,
    comes: t.map((e, t) => t).sort((e, n) => t[e] - t[n]),
    sets: n,
    seats: n.map((e) => e + X_.comes),
  };
}
var ev = 2,
  tv = De.freeze[1] * De.scroll,
  nv = 1,
  rv = 1e7,
  iv = 2e7,
  av = 14,
  ov = 0.35,
  sv = 4,
  cv = [0, 0, 0, 1],
  lv = [0, 1, 0, 0],
  uv = (e) => [-e[0], -e[1], -e[2], e[3]],
  dv = (e, t, n) => {
    let r = Math.acos(Y(e[0] * t[0] + e[1] * t[1] + e[2] * t[2] + e[3] * t[3], -1, 1));
    if (Math.sin(r) < 1e-6) return pt(e.map((e, r) => e * (1 - n) + t[r] * n));
    let [i, a] = [Math.sin((1 - n) * r), Math.sin(n * r)].map((e) => e / Math.sin(r));
    return e.map((e, n) => e * i + t[n] * a);
  },
  fv = (e) => {
    let t = Y(e, 0, 1);
    return t * t * t * (t * (6 * t - 15) + 10);
  },
  pv = (e) => {
    let t = Y(e, 0, 1);
    return t ** 4 * (35 - 84 * t + 70 * t * t - 20 * t ** 3);
  };
function mv(e) {
  let t = { width: 1, height: 1 },
    n = bh({ frame: t, aspects: e.aspects, count: e.count }),
    r = (t) => {
      let n = e.aspects[t];
      return n >= 1 ? [1, 1 / n] : [n, 1];
    },
    i = null,
    a = null,
    o = [],
    s = new Map(),
    c = null,
    l = 0,
    u = null,
    d = new Map(),
    f = Rh,
    p = null,
    m = 0,
    h = (e) => (e.last instanceof Float64Array ? (e.last = Qg(e.last)) : e.last),
    g = (e) => (e.airs instanceof Float64Array ? (e.airs = t_(e.airs)) : e.airs),
    _ = null,
    v = !1,
    y = null,
    b = () => 325 * Gp(t),
    x = (e) => {
      let t = Math.max(1, V - e[2]);
      return [(V * e[0]) / t, (-V * e[1]) / t];
    },
    S = (e) => [e.left + e.width / 2 - t.width / 2, e.top + e.height / 2 - t.height / 2],
    C = (e, t = o) => {
      if (!i || !a) return null;
      let n = i.slots[e],
        { at: r, q: s } = p_(i, n, t),
        c = n.over ? qe(s, lv) : s;
      return { ...me(iv + e, n.picture, r, c, i.size), corner: r_.corner };
    },
    w = (e, t, n, i, a, o = !1) => {
      let { at: s, q: c } = F_(e, t, a),
        l = o ? qe(c, lv) : c;
      return { ...me(n, i, s, l, e.width / r(i)[0]), corner: r_.corner };
    },
    T = (e) =>
      e.slots.map((t, n) =>
        e.slots.flatMap((r, i) => {
          if (i === n) return [];
          let a = e.rows[t.row],
            s = e.rows[r.row];
          if (a.r === s.r) {
            let e = (((r.k - t.k) % a.count) + a.count) % a.count;
            return e === 1 || e === a.count - 1 ? [i] : [];
          }
          return Math.abs(a.r - s.r) === 1 && Math.abs(f_(e, t, o) - f_(e, r, o)) < e.pitch ? [i] : [];
        }),
      ),
    E = (t, n) => {
      let r = e.aspects.map((e, t) => t);
      if (r.length < 6) return r;
      let i = ((t.rows[t.slots[n].row].r % 2) + 2) % 2;
      return r.filter((e) => e % 2 === i);
    },
    D = (e, t, n, r) => {
      let { angle: i, out: a, up: o } = I_(e, r.at),
        s = P_(e, n, t.turn(t.sets[n]));
      return {
        angle: i,
        out: a,
        up: o,
        wrap: Math.round((s - i) / (2 * Math.PI)),
      };
    },
    O = (e, t, n) => {
      let [i, a] = r(n),
        o = ((e.width / i) * Math.hypot(i, a)) / 2 + av;
      return Math.max(e.radius + o, o / Math.sin((4 * Math.PI) / t));
    },
    k = (e, t, n) => {
      let r = (Math.max(e, t) - t) / (Math.max(e, t) - n),
        i = 0,
        a = 1;
      for (let e = 0; e < 40; e++) {
        let e = (i + a) / 2;
        pv(e) < r ? (i = e) : (a = e);
      }
      return a;
    },
    A = (e, t, n, r, i, a, o, s) => {
      let c = ((1 + A_.inner) / 2) * e.radius,
        l = Math.max(a, ov),
        u = t.sets[n],
        d = t.seats[n] - u,
        f = P_(e, n, t.turn(s));
      if (o < l) {
        let i = o / l,
          a = u + l * d,
          s = 1e-4,
          c = P_(e, n, t.turn(a)),
          p = t.pace(a) * d * l,
          m = ((t.pace(a + s) - t.pace(a - s)) / (2 * s)) * (d * l) ** 2,
          h = r.angle + 2 * Math.PI * r.wrap;
        f =
          h +
          (c - h) * (10 * i ** 3 - 15 * i ** 4 + 6 * i ** 5) +
          p * (-4 * i ** 3 + 7 * i ** 4 - 3 * i ** 5) +
          m * (0.5 * i ** 3 - i ** 4 + 0.5 * i ** 5);
      }
      let p = r.out > i && a > 0 && a < l ? Math.log(a) / Math.log(l) : 1,
        m = vt(r.out, c, pv(o ** p));
      return L_(e, f, m, vt(r.up, 0, pv(o)));
    },
    j = (e, t, n, r, i, a) => {
      let o = P_(e, n, t.turn(i)) - r,
        s = i + a * X_.comes;
      return {
        by: Math.atan2(Math.sin(o), Math.cos(o)) + t.turn(s) - t.turn(i),
        goes: t.pace(s) * X_.comes * a,
      };
    },
    M = (a = n.poses()) => {
      let s = a.filter((e) => !e.wrapped || e.s + b() / 2 > 0).map((e) => kt(e, b())),
        c = i ? i.slots.flatMap((e, t) => (g_(i, e, o) ? [t] : [])) : [],
        l = Math.max(2, s.length, c.length),
        u = j_(t, l),
        d = Q_(l),
        f = M_(u, d.gate),
        p = [0, 1, 2].map((e) => -Math.sin(d.gate) * u.front[e] + Math.cos(d.gate) * u.side[e]),
        m = u.radius * (1 + X_.past) + u.width / 2 + av,
        h = d.pace(d.lets[d.goes[Math.min(1, l - 1)]]),
        g = {
          at: [0, 1, 2].map((e) => u.centre[e] + m * f[e]),
          velocity: p.map((e) => e * m * h),
          curve: f.map((e) => -e * m * h * h),
          q: N_(f, u.axis, Se(f, u.axis)),
          spin: u.axis.map((e) => e * h),
        },
        _ = (e) => {
          let t = [0, 1, 2].map((t) => e[t] - i.middle[t]);
          return [Te(t, ke(i.turn, [1, 0, 0])), Te(t, ke(i.turn, [0, 1, 0]))];
        },
        v = i
          ? z_(
              c.map((e) => _(p_(i, i.slots[e], o).at)),
              _(g.at),
              0.9 * i.rise,
            ).map((e) => c[e])
          : [],
        y = (e) => m_(p_(i, i.slots[e], o).at);
      if (i && v.length < l) {
        let e = new Set(v),
          t = i.slots
            .map((e, t) => t)
            .filter((t) => !e.has(t))
            .sort((e, t) => Math.hypot(...y(e)) - Math.hypot(...y(t)));
        v.push(...t.slice(0, l - v.length));
      }
      let S = Array(l).fill(-1);
      for (let [e, t] of d.goes.entries()) S[t] = v[e] ?? -1;
      let C = i ? T(i) : [],
        A = new Map();
      for (let [e, t] of S.entries()) t >= 0 && A.set(t, e);
      let M = (e) => [
          (e + l - 1) % l,
          (e + 1) % l,
          ...(S[e] >= 0 ? C[S[e]].flatMap((e) => A.get(e) ?? []) : []),
        ],
        N = ((1 + A_.inner) / 2) * u.radius,
        P = s.map((e) => I_(u, e.at)),
        F = s.map((e, t) => Math.max(k(P[t].out, O(u, l, e.picture), N), ov)),
        I = (e, t, n) => {
          let { by: r, goes: i } = j(u, d, t, P[e].angle, n, F[e]);
          return Math.abs(r - i / 2) + sv * Math.max(0, 0.4 * i - r) + Math.max(0, r - i / 2);
        },
        L = s.map((e, t) => t).sort((e, t) => P[t].angle - P[e].angle),
        R = 0;
      for (let e = 0; e < L.length; e++) {
        let t = (e) =>
          (((P[L[e]].angle - P[L[(e + 1) % L.length]].angle) % (2 * Math.PI)) + 2 * Math.PI) %
          (2 * Math.PI);
        t(e) > t(R) && (R = e);
      }
      let ee = L.map((e, t) => L[(R + 1 + t) % L.length]),
        te = Array(l).fill(null),
        z = Array(l).fill(-1),
        ne = ee.length,
        B = (e, t) => d.times[t] + X_.comes <= d.slides[e] - X_.rests,
        re = -1;
      for (let [e, t] of ee.entries()) {
        let n = Math.round((e * (l - 1)) / Math.max(1, ne - 1)),
          r = Math.max(re + 1, n - 1),
          i = Math.min(l - (ne - e), n + 1),
          a = (e) => !M(e).some((n) => n !== e && te[n]?.picture === s[t].picture),
          o = { cost: 1 / 0, j: -1, q: -1 };
        for (let e of [2, 1, 0]) {
          for (let n = r; n <= Math.max(r, i); n++)
            for (let r = 0; r < l; r++) {
              if (te[r] || (e > 0 && !B(r, n)) || (e > 1 && !a(r))) continue;
              let i = I(t, r, d.times[n]);
              i < o.cost && (o = { cost: i, j: r, q: n });
            }
          if (o.j >= 0) break;
        }
        ((te[o.j] = s[t]), (z[o.j] = o.q), (re = o.q));
      }
      let H = new Set(z.filter((e) => e >= 0)),
        ae = (e) => {
          let t = -1;
          for (let n = 0; n < l; n++)
            te[n] && (t < 0 || Math.abs(z[n] - e) < Math.abs(z[t] - e)) && (t = n);
          return t;
        };
      for (let e = l - 1; e >= 0; e--) {
        if (H.has(e)) continue;
        let t = ae(e),
          n = t >= 0 ? P_(u, t, d.turn(d.times[e])) + Math.PI : 0,
          r = -1,
          i = 1 / 0;
        for (let t of [!0, !1]) {
          for (let a = 0; a < l; a++) {
            if (te[a] || z[a] >= 0 || (t && !B(a, e))) continue;
            let o = P_(u, a, d.turn(d.times[e])) - n,
              s = Math.abs(Math.atan2(Math.sin(o), Math.cos(o)));
            s < i && ([r, i] = [a, s]);
          }
          if (r >= 0) break;
        }
        z[r] = e;
      }
      let U = $_(d, z),
        W = te.map((e, t) => e?.key ?? rv + t),
        oe = te.map((e, t) => {
          if (!e) return !1;
          let n = F_(u, t, U.turn(U.sets[t])).q,
            r = (t) => {
              let n = qe(uv(t), e.q);
              return Math.hypot(n[0], n[1]);
            };
          return r(qe(n, lv)) < r(n);
        }),
        se = Array(l).fill(0),
        ce = Array(l);
      for (let [e, t] of U.goes.entries()) ce[t] = e;
      let le = B_(
        U.goes.map((e) => te[e]?.picture ?? -1),
        U.goes.map((e) => M(e).map((e) => ce[e])),
        e.aspects.length,
        U.goes.map((e) => (i && S[e] >= 0 ? E(i, S[e]) : [])),
      );
      for (let [e, t] of U.goes.entries()) se[t] = le[e];
      if (i) {
        for (let e of i.slots) e.over = !1;
        for (let [e, t] of S.entries())
          t >= 0 && ((i.slots[t].picture = se[e]), (i.slots[t].over = oe[e]));
        let t = new Set(S),
          n = B_(
            i.slots.map((e, n) => (t.has(n) ? e.picture : -1)),
            C,
            e.aspects.length,
            i.slots.map((e, t) => E(i, t)),
          );
        for (let [e, t] of i.slots.entries()) t.picture = n[e];
      }
      let ue = (e) => {
          let n = w(u, e, W[e], se[e], U.turn(U.sets[e])),
            i = V - n.at[2],
            a = ie({ ...n, at: [0, 0, 0] }, ...r(n.picture)),
            o = (e) =>
              a.some((n) => {
                let [r, i] = x([e[0] + n[0], e[1] + n[1], e[2] + n[2]]);
                return Math.abs(r) < t.width / 2 && Math.abs(i) < t.height / 2;
              }),
            s = (e) => {
              let [r, a] = [Math.cos(e), Math.sin(e)],
                s = Math.min(
                  t.width / 2 / Math.max(1e-6, Math.abs(r)),
                  t.height / 2 / Math.max(1e-6, Math.abs(a)),
                ),
                c = (e) => [(r * e * i) / V, (-a * e * i) / V, n.at[2]],
                l = s + av;
              for (; o(c(l));) l += av;
              return { ...n, at: c(l + av) };
            },
            c = O(u, l, se[e]),
            d = new Map(),
            f = (t) => {
              let n = d.get(t);
              if (n !== void 0) return n;
              let { angle: r, out: i } = I_(u, s(t).at),
                a = Math.max(k(i, c, N), ov),
                { by: o, goes: l } = j(u, U, e, r, U.sets[e], a),
                f = o - l / 2,
                p = Math.atan2(Math.sin(f), Math.cos(f));
              return (d.set(t, p), p);
            },
            p = 0;
          for (let e = 1; e < 72; e++)
            Math.abs(f((2 * Math.PI * e) / 72)) < Math.abs(f(p)) && (p = (2 * Math.PI * e) / 72);
          let m = [p - (2 * Math.PI) / 72, p + (2 * Math.PI) / 72].find(
            (e) => Math.sign(f(e)) !== Math.sign(f(p)),
          );
          if (m === void 0) return s(p);
          let [h, g] = [p, m];
          for (let e = 0; e < 24; e++) {
            let e = (h + g) / 2;
            Math.sign(f(e)) === Math.sign(f(h)) ? (h = e) : (g = e);
          }
          return s((h + g) / 2);
        },
        G = [],
        de = [],
        K = [],
        fe = [],
        pe = (e, t) => {
          ((G[e] = t),
            (de[e] = D(u, U, e, t)),
            (K[e] = O(u, l, t.picture)),
            (fe[e] = k(de[e].out, K[e], N)));
        };
      for (let [e, t] of te.entries()) t && pe(e, t);
      let me = (e) => {
          G[e] || pe(e, ue(e));
        },
        q = new Set(S);
      return {
        carousel: u,
        schedule: U,
        keys: W,
        pictures: se,
        from: G,
        start: de,
        clear: K,
        latch: fe,
        door: me,
        lands: S,
        over: oe,
        thrown: g,
        ground: i ? { middle: i.middle, turn: i.turn } : { middle: [0, 0, 0], turn: [0, 0, 0, 1] },
        rest: (i?.slots ?? []).flatMap((e, t) => (q.has(t) ? [] : [t])),
        wall: i,
      };
    },
    P = (e, t, n, r, i, a = !1) => {
      e.door(t);
      let o = L(e, t, a),
        s = e.from[t].at,
        c = 1 - pv(r),
        l = pv(r / Math.max(e.latch[t], ov)),
        u = e.schedule,
        d = F_(e.carousel, t, u.turn(u.sets[t])).q,
        f = e.over[t] ? qe(d, lv) : d,
        p = qe(uv(f), o.q),
        m = Math.hypot(p[2], p[3]) > 1e-6 ? pt([0, 0, p[2], p[3]]) : cv,
        h = qe(p, uv(m)),
        g = h[3] < 0 ? h.map((e) => -e) : h,
        _ = 2 * Math.atan2(m[2], m[3]),
        v = Math.atan2(Math.sin(_), Math.cos(_)) * (1 - pv(r)),
        y = u.turn(i) - u.turn(u.sets[t]);
      return {
        ...z(o, n, pv(r)),
        at: A(e.carousel, u, t, e.start[t], e.clear[t], e.latch[t], r, i).map(
          (e, t) => e + (o.at[t] - s[t]) * c,
        ),
        q: qe(N(e.carousel.axis.map((e) => e * y * l)), qe(f, qe(dv(g, cv, l), N([0, 0, v])))),
      };
    },
    F = (e, t, n, r, i) => {
      let a = e.carousel.radius,
        o = vt(((1 + A_.inner) / 2) * a, a * (1 + X_.past) + e.carousel.width / 2 + av, fv(r)),
        s = M_(e.carousel, P_(e.carousel, t, e.schedule.turn(i)));
      return {
        ...n,
        at: [0, 1, 2].map((t) => e.carousel.centre[t] + o * s[t]),
      };
    },
    I = (e, t, n, r, i) => {
      let a = Y_(n.size, r.size, i),
        o = J_(e.thrown, r.at, e.ground, i, De.fly, a, 2.4 * t),
        { at: s, over: c } = o,
        l = e.over[t] ? qe(o.q, lv) : o.q;
      return { ...n, at: s, q: l, size: a, corner: vt(n.corner, r.corner, c) };
    },
    L = (e, t, n = !1) => (e.keys[t] < rv && !n ? s.get(e.keys[t]) : void 0) ?? e.from[t],
    R = (e = l, t = o, r = !1) => {
      if (!c)
        return n.poses().map((e) => {
          let t = kt(e, b());
          return { card: t, goal: t };
        });
      let a = c,
        s = a.schedule,
        u = s.turn(e),
        d = [];
      for (let [n, i] of a.keys.entries()) {
        let o = w(a.carousel, n, i, a.pictures[n], u, a.over[n]),
          c = a.lands[n] >= 0 ? C(a.lands[n], t) : null;
        if (e <= s.sets[n]) i < rv && d.push({ card: L(a, n, r), goal: o });
        else if (e < s.seats[n])
          d.push({
            card: P(a, n, o, (e - s.sets[n]) / (s.seats[n] - s.sets[n]), e, r),
            goal: o,
          });
        else if (!c || e <= s.slides[n]) d.push({ card: o, goal: o });
        else if (e < s.lets[n]) {
          let t = (e - s.slides[n]) / (s.lets[n] - s.slides[n]);
          d.push({ card: F(a, n, o, t, e), goal: c });
        } else {
          let t = (e - s.lets[n]) / De.fly;
          t >= 1
            ? d.push({ card: c, goal: c, twin: i })
            : d.push({ card: I(a, n, o, c, t), goal: c, twin: c.key });
        }
      }
      let f = +(e >= De.carousel[1]),
        p = d.map((e) => ({ ...e, card: { ...e.card, clip: f } }));
      for (let e of a.rest) {
        let n = C(e, t);
        n && i && g_(i, i.slots[e], t) && p.push({ card: { ...n, clip: 2 }, goal: n });
      }
      return p;
    },
    ee = (e, t) => {
      let n = new Map(),
        r = e.map(({ card: e, goal: r, twin: i }) => {
          let a = d.get(e.key) ?? (i === void 0 ? void 0 : d.get(i)),
            [o, s] = gm(e, { ...dm(a, e.at, e.q, t), line: a?.line, aim: a?.aim }, t);
          return (n.set(e.key, s), { card: o, goal: r, twin: i });
        });
      return ((d = n), r);
    },
    te = (e, t) => {
      let n = new Map(),
        r = e.map((e) => {
          let r = d.get(e.card.key);
          if (!r) return e;
          let [i, a] = gm(e.card, { ...fm(r, e.card.at, t), line: r.line, aim: r.aim }, t);
          return (n.set(e.card.key, a), { ...e, card: i });
        });
      return ((d = n), r);
    },
    ne = (e = l) => {
      let n = Ye(e, De.land),
        r = 1 + (r_.lens - 1) * n,
        [i, o] = a ? S(a) : [0, 0];
      return [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([e, a]) => [((e * t.width) / 2 - i * n) / r, ((a * t.height) / 2 - o * n) / r]);
    },
    B = (e) => {
      let t = e.flatMap((e) => ie(e, ...r(e.picture)).map(x)),
        n = t.map(([e]) => e),
        i = t.map(([, e]) => e);
      return [Math.min(...n), Math.min(...i), Math.max(...n), Math.max(...i)];
    },
    re = (e, n, r) => {
      let [i] = De.mask;
      l > i && !n.round && (n.round = B(R(i, []).map(({ card: e }) => e)));
      let [a, o, s, c] = l > i ? n.round : B(r),
        u = Ye(l, De.land),
        d = 1 + (r_.lens - 1) * u,
        [f, p] = S(e),
        m = Math.min(e.left, t.width / 2 + a * d + f * u),
        h = Math.min(e.top, t.height / 2 + o * d + p * u),
        g = Math.max(e.left + e.width, t.width / 2 + s * d + f * u),
        _ = Math.max(e.top + e.height, t.height / 2 + c * d + p * u),
        v = i_(Ye(l, De.mask), { left: m, top: h, width: g - m, height: _ - h }, e);
      return {
        left: v.left,
        top: v.top,
        width: v.right - v.left,
        height: v.bottom - v.top,
      };
    },
    H = (e, t, n = l) => {
      let i = new Map();
      for (let { card: n, twin: r } of e)
        r !== void 0 && !t.ranks.has(n.key) && t.ranks.has(r) && i.set(r, n.key);
      return Uh(
        e.map(({ card: e, goal: t }) => {
          let n = ie(e, ...r(e.picture)),
            i = ie(t, ...r(t.picture));
          return {
            key: e.key,
            corners: n,
            seen: n.map(x),
            depth: V - e.at[2],
            goal: { corners: i, seen: i.map(x), depth: V - t.at[2] },
          };
        }),
        [0, 0, V],
        zh(t, i),
        !1,
        ne(n),
      );
    },
    ae = (e, t = f) => {
      let n = H(e, t);
      return ((f = n.last), n.order.map((t) => e[t].card));
    },
    U = (e, n) => {
      let r = e.x - t.width / 2,
        i = e.y - t.height / 2,
        a = 1 - n * Sp(Math.hypot(r, i), Math.min(t.width, t.height));
      return {
        ...e,
        x: t.width / 2 + r * a,
        y: t.height / 2 + i * a,
        vx: e.vx * a,
        vy: e.vy * a,
      };
    },
    W = (e) => {
      let t = Ye(e, De.land),
        [n, r] = a ? S(a) : [0, 0];
      return { zoom: 1 + (r_.lens - 1) * t, shift: [n * t, r * t] };
    },
    oe = (e) => {
      if (e.heights !== void 0) return e.heights;
      if (e.progress < 1) return e.progress * De.scroll;
      let t = e.slide ?? 0,
        [n, r] = [De.scroll, Ue[1]];
      for (let e = 0; e < 40; e++) {
        let e = (n + r) / 2;
        Et(e).slide < t ? (n = e) : (r = e);
      }
      return r;
    },
    se = (t) => {
      let { progress: n, slide: r } = Et(t),
        a = [];
      return (i && d_(i, a, e.still ? 0 : r), { p: n, list: R(n, a, !0) });
    },
    ce = () => {
      let e = p.steps,
        t = e.length,
        n = tv + t / Be.steps,
        { p: r, list: i } = se(n),
        a = t ? g(e[t - 1]) : new Map(),
        o = t ? 1 / Be.steps / Be.pace : 0,
        s = new Map(),
        c = i.map((e) => {
          let t = a.get(e.card.key) ?? (e.twin === void 0 ? void 0 : a.get(e.twin)),
            [n, r] = gm(e.card, { ...dm(t, e.card.at, e.card.q, o), line: t?.line, aim: t?.aim }, o);
          return (s.set(e.card.key, r), { ...e, card: n });
        });
      e.push({ last: H(c, t ? h(e[t - 1]) : Rh, r).last, airs: s });
      let l = [...s.values()].every((e) => Math.abs(e.bend) < 0.001 && e.flutter < 1e-4);
      (n >= Ue[1] + nv || (n >= Ue[1] && l)) && (p.done = !0);
    },
    le = () => {
      let t = performance.now() + (e.budget ?? ev);
      for (; p && !p.done && performance.now() < t;) ce();
    },
    ue = (e, t, n) => ({
      ...e,
      bend: vt(e.bend, t.bend, n),
      axis: e.axis + mm(t.axis - e.axis) * n,
      flutter: vt(e.flutter, t.flutter, n),
      phase: vt(e.phase, t.phase, n),
      line:
        e.line === void 0 || t.line === void 0 ? (e.line ?? t.line) : e.line + mm(t.line - e.line) * n,
      aim: e.aim === void 0 || t.aim === void 0 ? (e.aim ?? t.aim) : e.aim + mm(t.aim - e.aim) * n,
    }),
    de = (e, t, n) => {
      let r = (e) => ({ ...e, bend: 0, flutter: 0 }),
        i = new Map();
      for (let [a, o] of t) i.set(a, ue(e.get(a) ?? r(o), o, n));
      for (let [a, o] of e) t.has(a) || i.set(a, ue(o, r(o), n));
      return i;
    },
    K = (e) => {
      let t = p.steps,
        n = Math.max(0, (e - tv) * Be.steps),
        r = t.length - 1;
      if (n >= r) return g(t[r]);
      let i = Math.floor(n),
        [a, o] = [g(t[i]), g(t[i + 1])],
        s = new Map();
      for (let [e, t] of a) {
        let r = o.get(e);
        s.set(e, r ? ue(t, r, n - i) : t);
      }
      for (let [e, t] of o) a.has(e) || s.set(e, t);
      return s;
    },
    fe = (e) => {
      let t = p.steps,
        n = Math.floor((e - tv) * Be.steps + 1e-9);
      return h(t[Math.min(t.length - 1, Math.max(0, n))]);
    },
    pe = (e, t) =>
      e.map((e) => {
        let n = t.get(e.card.key) ?? (e.twin === void 0 ? void 0 : t.get(e.twin));
        return n ? { ...e, card: gm(e.card, n, 0)[0] } : e;
      }),
    he = (t) => {
      ((a = t),
        t &&
          ((i && Math.abs(i.width - t.width) < 0.5 && Math.abs(i.height - t.height) < 0.5) ||
            ((i = u_(t.width, t.height, e.aspects.length)), (o.length = 0))));
    };
  return {
    world: n,
    get progress() {
      return l;
    },
    get box() {
      return a;
    },
    get wall() {
      return i;
    },
    get cut() {
      return u;
    },
    shown: ne,
    get frame() {
      return t;
    },
    middle: () => (a ? S(a) : [0, 0]),
    shapeOf: r,
    lensAt: W,
    get castInput() {
      return y;
    },
    castFrom(t, n, r) {
      (he(n), i && d_(i, o, e.still ? 0 : r), (c = M(t)), m++, (p = { steps: [], done: !1 }));
    },
    makeOne() {
      return !p || p.done ? !1 : (ce(), !0);
    },
    get stepsMade() {
      return p?.steps.length ?? 0;
    },
    packed(e, t = p?.steps.length ?? 0) {
      return (p?.steps ?? []).slice(e, t).map((e) => ({ last: Zg(h(e)), airs: e_(g(e)) }));
    },
    feed(e) {
      p && e.cast === m && (p.steps.push(...e.steps), (p.done = e.done));
    },
    get casts() {
      return m;
    },
    get made() {
      return p?.done ?? !1;
    },
    ahead(e) {
      let { p: t, list: n } = se(e);
      return {
        cards: (p?.steps.length ? pe(n, K(e)) : n).map((e) => e.card),
        lens: W(t),
      };
    },
    resize(r) {
      t = r;
      let i = n.time === 0;
      (n.resize(t), e.still && i && n.warm(14), (c = null), (p = null), (_ = null), d.clear());
    },
    step(t, r = jp, f = { progress: 0, wall: null }) {
      ((l = f.progress), he(f.wall));
      let h = q(l),
        g = 1 - Ye(l, De.lens),
        x = 1 - G(l, wt.hero);
      if (
        (n.step(t, x > 0 ? U(r, g) : jp, h, x),
        (s = new Map(n.poses().map((e) => [e.n, kt(e, b())]))),
        i && d_(i, o, e.still ? 0 : (f.slide ?? 0)),
        h > 0)
      )
        ((c = null), (p = null));
      else if (!c || c.wall !== i) {
        c && c.wall !== i && d.clear();
        let e = n.poses();
        ((y = { poses: e, slid: f.slide ?? 0 }), (c = M(e)), m++, (p = { steps: [], done: !1 }));
      } else e.fed || le();
      let S,
        C = (e, t) => ((f.over ?? 0) > 0 ? e.map((e) => e.card) : ae(e, t));
      if (c && p?.steps.length) {
        let e = oe(f);
        (!v && d.size && (_ = { from: d, at: e }), (v = !0));
        let t = K(e);
        if (_) {
          let n = Y(Math.abs(e - _.at) / Be.fade, 0, 1);
          n >= 1 ? (_ = null) : (t = de(_.from, t, n * n * (3 - 2 * n)));
        }
        ((d = t), (S = C(pe(R(), d), fe(e))));
      } else ((v = !1), (S = C(c ? ee(R(), t) : te(R(), t))));
      return ((u = a && c ? re(a, c, S) : null), S);
    },
  };
}
export { xp, sm, mm, hm, mv, k_, Rh, Kp, jp, bh, Gp, Uh, Up };
