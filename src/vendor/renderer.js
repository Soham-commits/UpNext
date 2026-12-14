// Premotio landing page motion, adapted with permission. Visual engine only.
import {
  F,
  L,
  te,
  B,
  re,
  V,
  ie,
  ae,
  W,
  G,
  de,
  he,
  ve,
  Ce,
  Y,
  De,
  Ne,
  Ye,
  Xe,
  it,
  dt,
  mt,
  gt,
  Tt,
  Dt,
  Ot,
  kt,
  M,
} from "./timeline.js";
import { xp, sm, mm, hm, mv, k_, Rh, Kp, jp, bh, Gp, Uh } from "./physics.js";
import {
  ShaderMaterial as mc,
  Vector2 as Z,
  Mesh as ns,
  PlaneGeometry as ac,
  Scene as Pa,
  OrthographicCamera as yl,
  WebGLRenderTarget as Ji,
  Vector3 as Q,
  Vector4 as Ki,
  HalfFloatType as Dn,
  DataArrayTexture as Yi,
  LinearFilter as _n,
  LinearMipmapLinearFilter as yn,
  InstancedBufferGeometry as Cl,
  InstancedBufferAttribute as bs,
  DynamicDrawUsage as Br,
  Box3 as Ya,
  BufferAttribute as mo,
  PerspectiveCamera as ml,
  Group as Ta,
  PMREMGenerator as mu,
  ImageBitmapLoader as Tl,
  Texture as Gi,
  SRGBColorSpace as Pr,
  WebGLRenderer as cp,
  TextureLoader as tl,
  DataTexture as gs,
} from "three";
import { RoomEnvironment as Oy } from "three/addons/environments/RoomEnvironment.js";
import { distortionConfig as hv, smooth as vv, distortionState as bv } from "./effects.js";
const lp = new gs(new Uint8Array(4), 1, 1);
lp.needsUpdate = true;
var up = 4,
  dp = `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,
  fp = (e, t) => `
precision highp float;
uniform sampler2D from;
uniform vec2 texel;
void main() {
  vec2 base = floor(gl_FragCoord.xy) * ${e}.0;
  float any = 0.0;
  for (int j = 0; j < ${e / 2}; j++) {
    for (int i = 0; i < ${e / 2}; i++) {
      any = max(any, texture2D(from, (base + vec2(float(i), float(j)) * 2.0 + 1.0) * texel).${t});
    }
  }
  gl_FragColor = vec4(any > 0.0 ? 1.0 : 0.0);
}
`;
function pp() {
  let e = (e, t) =>
      new mc({
        uniforms: { from: { value: lp }, texel: { value: new Z() } },
        vertexShader: dp,
        fragmentShader: fp(e, t),
        depthTest: !1,
        depthWrite: !1,
      }),
    t = e(up, `a`),
    n = e(32 / up, `r`),
    r = new ns(new ac(2, 2), t);
  r.frustumCulled = !1;
  let i = new Pa();
  i.add(r);
  let a = new yl(-1, 1, 1, -1, 0, 1),
    o = null,
    s = null,
    c = (e, t, n) =>
      e && e.width === t && e.height === n ? e : (e?.dispose(), new Ji(t, n, { depthBuffer: !1 }));
  return {
    of(e, l, u, d) {
      return (
        (o = c(o, Math.ceil(u / up), Math.ceil(d / up))),
        (s = c(s, Math.ceil(o.width / (32 / up)), Math.ceil(o.height / (32 / up)))),
        (r.material = t),
        (t.uniforms.from.value = l),
        t.uniforms.texel.value.set(1 / u, 1 / d),
        e.setRenderTarget(o),
        e.render(i, a),
        (r.material = n),
        (n.uniforms.from.value = o.texture),
        n.uniforms.texel.value.set(1 / o.width, 1 / o.height),
        e.setRenderTarget(s),
        e.render(i, a),
        s
      );
    },
    dispose() {
      (o?.dispose(), s?.dispose(), r.geometry.dispose(), t.dispose(), n.dispose());
    },
  };
}
var mp = 160,
  hp = 1700,
  gp = 12,
  _p = 0.35,
  vp = _p * 7,
  yp = (e) => {
    let t = Math.max(e.width, e.height);
    return {
      width: Math.max(1, Math.round((e.width / t) * mp)),
      height: Math.max(1, Math.round((e.height / t) * mp)),
    };
  };
function bp() {
  let e = null,
    t = 1 / 0;
  return {
    feed(n, r, i) {
      if (((t += n), !r.active))
        return ((e = null), { from: [0, 0], to: [0, 0], force: [0, 0], live: t < vp });
      let a = [r.x, i.height - r.y],
        o = e ?? a;
      e = a;
      let s = Math.hypot(r.vx, r.vy);
      if (s < gp) return { from: o, to: a, force: [0, 0], live: t < vp };
      t = 0;
      let c = Math.min(1, hp / s);
      return { from: o, to: a, force: [r.vx * c, -r.vy * c], live: !0 };
    },
  };
}
var Cp = 16,
  wp = [4, 8],
  Tp = 0.3,
  Ep = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,
  Dp = `
precision highp float;
uniform sampler2D sheets;
uniform sampler2D mask;
uniform vec2 cell;
uniform sampler2D wake;
uniform float stirred;
uniform vec2 nose;
uniform vec2 size;
uniform vec2 centre;
uniform vec2 ring;
uniform float appear;
uniform float prism;
uniform float edges;
uniform vec3 dFlare;
uniform vec3 dPrism;
uniform vec3 dBend;
uniform vec3 dTunnel;
uniform vec2 warp;
uniform vec3 paper;
// the long rays, drawn at half the frame's size this frame (whether there are any)
uniform sampler2D halfRays;
uniform float halfOn;
// what darkens the frame, and how much (the seventh screen's scrim)
uniform vec4 dim;
uniform float pixel;
varying vec2 vUv;

vec4 tap(vec2 p) {
  vec2 uv = p / size;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return texture2D(sheets, uv);
}

// red at 0, through green, to blue at 1
vec3 spectrum(float t) {
  vec3 c = clamp(abs(mod(t * 4.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return mix(vec3(1.0), c, 0.85);
}

float ease(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * (3.0 - 2.0 * x);
}

// whether no sheet is anywhere along the stretch of reach pixels through p: the sum of looksOver in mask.ts
bool bare(vec2 p, vec2 dir, float reach) {
  float span = reach + 4.0;
  float steps = max(1.0, ceil(span / 32.0));
  if (steps + 1.0 > 9.0) return false;
  for (int k = 0; k < 9; k++) {
    if (float(k) > steps) break;
    if (texture2D(mask, (p + dir * span * (float(k) / steps - 0.5)) * cell).r > 0.0) return false;
  }
  return true;
}

// the sheets at p, drawn out along dir over a length of reach pixels, each colour from its own place on it
vec4 rays(vec2 p, vec2 dir, float reach, out vec3 cover) {
  vec3 colour = vec3(0.0);
  cover = vec3(0.0);
  if (reach < 0.75 * pixel) {
    vec4 c = tap(p);
    cover = vec3(c.a);
    return c;
  }
  // nothing to draw out: the same as every tap finding nothing, without the taps
  if (bare(p, dir, reach)) return vec4(0.0);
  vec3 weights = vec3(0.0);
  // each pixel starts its taps at a place of its own: the steps between them show as grain, not as bands
#ifdef HALF
  // (at half size, stretched over two pixels, the even grain below shows as a weave: a grain with no pattern instead,
  // and twice the taps, so it is as fine)
  uvec2 h = uvec2(gl_FragCoord.xy) * uvec2(1597334677u, 3812015801u);
  float grain = float((h.x ^ h.y) * 1597334677u) / 4294967296.0;
  const int most = 32;
  float apart = 1.5;
#else
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  const int most = ${Cp};
  float apart = 3.0;
#endif
  // a short ray takes fewer taps: no two closer than a few pixels
  float taps = clamp(ceil(reach / (apart * pixel)), 4.0, float(most));
  for (int i = 0; i < most; i++) {
    if (float(i) >= taps) break;
    float t = (float(i) + grain) / taps;
    vec4 c = tap(p + dir * reach * (t - 0.5));
    vec3 k = spectrum(t);
    colour += c.rgb * k;
    cover += c.a * k;
    weights += k;
  }
  cover /= weights;
  return vec4(colour / weights, 1.0);
}

void main() {
  // the seventh screen's distortions, as the app's (story/distortion.ts, sourceOf, line for line): where this pixel takes
  // its colour from — across its lane for a flare (the lane going left to right), then bent outwards, then inwards
  vec2 q = vUv;
  float aspect = size.x / size.y;
  // the ninth screen's warp (story/devices.ts, warpSource, line for line): a point at radius r from the middle is seen
  // at r / √(1 + k²r²), z times nearer, so all round the middle is drawn out into rays (how far into them: rayed)
  float rayed = 0.0;
  float warped = 0.0;
  if (warp.x > 0.0 || warp.y != 1.0) {
    vec2 b = (q - 0.5) * vec2(aspect, 1.0);
    float r = length(b);
    float kr = warp.x * r;
    float len = r / sqrt(1.0 + kr * kr) / warp.y;
    rayed = kr * kr / (1.0 + kr * kr);
    warped = len;
    q = 0.5 + (r > 0.0 ? b / r * len : vec2(0.0)) / vec2(aspect, 1.0);
  }
  vec2 m = q - 0.5;
  float corner = (aspect * aspect + 1.0) / 4.0;
  float lane = 0.0;
  if (dFlare.x > 0.0) {
    lane = ease((abs(2.0 * q.x - 1.0) - (1.0 - dFlare.y)) / max(dFlare.y, 1e-4));
    q.y = 0.5 + (q.y - 0.5) / (1.0 + dFlare.x * lane);
  }
  if (dBend.x > 0.0) {
    vec2 b = q - 0.5;
    vec2 s = vec2(b.x * aspect, b.y);
    q = 0.5 + b * (1.0 + dBend.x * dot(s, s)) / (1.0 + dBend.x * corner);
  }
  if (dTunnel.x > 0.0) {
    vec2 b = q - 0.5;
    vec2 s = vec2(b.x * aspect, b.y);
    float inner = min(aspect, 1.0) * min(aspect, 1.0) / 4.0;
    float back = 1.0 + dTunnel.x * corner;
    q = 0.5 + b * (back / sqrt(1.0 + (back * back - 1.0) / inner * dot(s, s)));
  }
  // and how far it is drawn out: from the middle for a prism and a bend, across the lane for a flare
  float rim = max(abs(2.0 * m.x), abs(2.0 * m.y));
  float outward = size.x * (
    dPrism.z * ease((rim - (1.0 - dPrism.y)) / max(dPrism.y, 1e-4)) +
    dBend.z * ease((rim - (1.0 - dBend.y)) / max(dBend.y, 1e-4)) +
    dTunnel.z * ease((rim - (1.0 - dTunnel.y)) / max(dTunnel.y, 1e-4))
  );
  float across = size.x * dFlare.z * lane;
  // (the warp's rays as the film draws them: along the radius, as long as the stretch is far out, the colours parting)
  outward += size.y * ${Tp.toFixed(3)} * rayed * warped;

  vec2 p = q * size;
  vec2 c = p - centre;
  float dist = length(c);
  vec2 dir = dist > 0.0 ? c / dist : vec2(0.0);
  float shorter = min(size.x, size.y);

  // the lens over the whole frame: everything is seen larger, most in the middle
  float far0 = dist / shorter;
  float pull = ${xp.lens.toFixed(3)} * appear * exp(-far0 * far0 / ${(2 * xp.spread ** 2).toFixed(4)});
  // the pointer's wake, where there is one: its flow in the page's pixels a second, and how it curls
  vec2 flow = vec2(0.0);
  float curl = 0.0;
  if (stirred > 0.5) {
    vec4 w = texture2D(wake, vUv);
    flow = w.xy;
    curl = w.z;
  }
  float speed = length(flow);
  vec2 seenAt = c * (1.0 - pull) - flow * ${xp.wakeShift.toFixed(4)} * pixel;
  float d = length(seenAt);

  // drawn out into rays where the sheets come out, and again towards the frame's edges; clean between
  float x = (d - ring.x) / ring.y;
  float near = prism * exp(-pow((x + 1.0) / 0.6, 2.0));
  vec2 e = abs(2.0 * vUv - 1.0);
  float far = edges * ease((max(e.x, e.y) - ${(1 - xp.edge).toFixed(3)}) / ${xp.edge.toFixed(3)});
  float reach =
    ring.y * near * ${(xp.nearSmear + xp.nearSplit).toFixed(3)} +
    shorter * far * ${(xp.farSmear + xp.farSplit).toFixed(3)};
  // the wake draws the scene out along its own way: the two stretches are laid end to end, never against each other
  vec2 stretch = dir * (reach + outward) + vec2(0.0, m.y < 0.0 ? -across : across);
  if (speed > 1.0) {
    vec2 way = flow / speed;
    float drawn = min(speed * ${xp.wakeRays.toFixed(4)}, shorter / pixel * ${xp.wakeMost.toFixed(4)}) * pixel;
    stretch += (dot(way, dir) < 0.0 ? -way : way) * drawn;
  }
  float drawnOut = length(stretch);
  vec2 way = drawnOut > 0.0 ? stretch / drawnOut : dir;
  // the light in the ring's hole falls on the sheets alone: they come out of white, and the page stays the page
  float light = appear * exp(-pow(d / max(0.8 * (ring.x - ring.y), 1.0), 2.0));
#ifdef HALF
  // (the long rays alone, at half the frame's size: the frame's own pass takes them from here)
  if (drawnOut < ${(wp[0] / 2).toFixed(1)} * pixel) {
    gl_FragColor = vec4(paper, 1.0);
    return;
  }
  vec3 cover;
  vec4 seen = rays(centre + seenAt, way, drawnOut, cover);
  gl_FragColor = vec4(paper * (1.0 - cover) + mix(seen.rgb, cover, light), 1.0);
#else
  float drawnFar = halfOn * smoothstep(${wp[0].toFixed(1)} * pixel, ${wp[1].toFixed(1)} * pixel, drawnOut);
  vec3 colour = vec3(0.0);
  if (drawnFar < 1.0) {
    vec3 cover;
    vec4 seen = rays(centre + seenAt, way, drawnOut, cover);
    colour = paper * (1.0 - cover) + mix(seen.rgb, cover, light);
  }
  if (drawnFar > 0.0) colour = mix(colour, texture2D(halfRays, vUv).rgb, drawnFar);
  colour *= 1.0 + ${xp.wakeGlint.toFixed(4)} * clamp(curl / 500.0, -1.0, 1.0);
  if (speed > 1.0) {
    // the flow read a little ahead and a little behind: where it rises or falls the three colours part
    vec2 apart = flow / speed * ${xp.noseApart.toFixed(1)} * pixel / size;
    vec3 parted = vec3(length(texture2D(wake, vUv + apart).xy), speed, length(texture2D(wake, vUv - apart).xy));
    vec2 round = (vUv * size - nose) / (${xp.noseRound.toFixed(3)} * shorter);
    colour +=
      ${xp.noseSplit.toFixed(3)} * exp(-dot(round, round)) * (parted - dot(parted, vec3(1.0 / 3.0))) / ${hp.toFixed(1)};
  }

  colour = mix(colour, dim.rgb, dim.a);
  // a few steps of grey over a wide round show as rings without grain
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17.0, vec2(0.06711056, 0.00583715))));
  gl_FragColor = vec4(colour + (noise - 0.5) / 255.0, 1.0);
#endif
}
`,
  Op = (e, t) =>
    !t &&
    e.appear <= 0 &&
    e.prism <= 0 &&
    e.edges <= 0 &&
    (e.warp?.k ?? 0) <= 0 &&
    (e.warp?.z ?? 1) === 1 &&
    (e.dim?.[3] ?? 0) <= 0 &&
    Object.values(e.distort ?? {}).every(([e, , t]) => e <= 0 && t <= 0),
  kp = `
uniform sampler2D seen;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(seen, vUv);
}
`;
function Ap() {
  let e = {
      sheets: { value: lp },
      mask: { value: lp },
      cell: { value: new Z(1, 1) },
      wake: { value: lp },
      stirred: { value: 0 },
      nose: { value: new Z() },
      size: { value: new Z(1, 1) },
      centre: { value: new Z() },
      ring: { value: new Z(150, 55) },
      appear: { value: 0 },
      prism: { value: 0 },
      edges: { value: 1 },
      dFlare: { value: new Q() },
      dPrism: { value: new Q() },
      dBend: { value: new Q() },
      dTunnel: { value: new Q() },
      warp: { value: new Z(0, 1) },
      paper: { value: new Q(245 / 255, 245 / 255, 247 / 255) },
      dim: { value: new Ki(0, 0, 0, 0) },
      halfRays: { value: lp },
      halfOn: { value: 0 },
      pixel: { value: 1 },
    },
    t = (t) =>
      new mc({
        uniforms: e,
        defines: t,
        vertexShader: Ep,
        fragmentShader: Dp,
        depthTest: !1,
        depthWrite: !1,
      }),
    n = t({}),
    r = t({ HALF: 1 }),
    i = new mc({
      uniforms: { seen: { value: lp } },
      vertexShader: Ep,
      fragmentShader: kp,
      depthTest: !1,
      depthWrite: !1,
      blending: 5,
      blendSrc: 201,
      blendDst: 205,
    }),
    a = null,
    o = new ns(new ac(2, 2), n);
  o.frustumCulled = !1;
  let s = new Pa();
  s.add(o);
  let c = new yl(-1, 1, 1, -1, 0, 1),
    l = pp(),
    u = e.paper.value,
    d = (e) => {
      e.setRenderTarget(null);
      let t = e.state.buffers.color;
      (t.setClear(u.x, u.y, u.z, 1, !0), e.clear(), t.setClear(0, 0, 0, 0, !0));
    };
  return {
    ground: d,
    over(e, t, r) {
      (d(e), (i.uniforms.seen.value = t), (o.material = i));
      let a = e.getPixelRatio();
      (r && (e.setScissor(r.x / a, r.y / a, r.width / a, r.height / a), e.setScissorTest(!0)),
        e.render(s, c),
        e.setScissorTest(!1),
        (o.material = n));
    },
    draw(t, i, u, d, f) {
      let p = e,
        m = l.of(t, i, u.width, u.height);
      ((p.mask.value = m.texture),
        p.cell.value.set(1 / (m.width * 32), 1 / (m.height * 32)),
        (p.sheets.value = i),
        (p.wake.value = d ?? lp),
        (p.stirred.value = +!!d),
        p.nose.value.set(...f),
        p.size.value.set(u.width, u.height),
        p.centre.value.set(...(u.centre ?? [u.width / 2, u.height / 2])),
        p.ring.value.set(u.R, u.a),
        (p.pixel.value = u.pixel),
        (p.appear.value = u.appear),
        (p.prism.value = u.prism),
        (p.edges.value = u.edges));
      let h = u.distort;
      (p.dFlare.value.set(...(h?.flare ?? [0, 0, 0])),
        p.dPrism.value.set(...(h?.prism ?? [0, 0, 0])),
        p.dBend.value.set(...(h?.bend ?? [0, 0, 0])),
        p.dTunnel.value.set(...(h?.tunnel ?? [0, 0, 0])),
        p.warp.value.set(u.warp?.k ?? 0, u.warp?.z ?? 1),
        p.dim.value.set(...(u.dim ?? [0, 0, 0, 0])));
      let g =
        u.prism > 0 ||
        u.edges > 0 ||
        (u.warp?.k ?? 0) > 0 ||
        !!d ||
        Object.values(h ?? {}).some(([e, , t]) => e > 0 && t > 0);
      if (((p.halfOn.value = +!!g), g)) {
        let [e, n] = [Math.ceil(u.width / 2), Math.ceil(u.height / 2)];
        ((!a || a.width !== e || a.height !== n) &&
          (a?.dispose(), (a = new Ji(e, n, { type: Dn, depthBuffer: !1 }))),
          (o.material = r),
          t.setRenderTarget(a),
          t.render(s, c),
          (p.halfRays.value = a.texture));
      }
      ((o.material = n), t.setRenderTarget(null), t.render(s, c));
    },
    dispose() {
      (l.dispose(), a?.dispose(), o.geometry.dispose(), n.dispose(), r.dispose(), i.dispose());
    },
  };
}
var _m = 28,
  vm = { near: 10, far: V * 40 },
  ym = `
uniform vec3 ring;
// its middle, its turn; its shape (width, height) and how much of its picture is cut away; its bend, the line it
// bends along, its wave and where its wave is; its lens (zoom, shift) and its size; on the tube: how far its own pose
// it is, how far along the way over the ring, its roll, its size there (none: not on the tube), the way it goes and
// how far it is pushed; its corner, cut, haze and how much of it shows; its drum; the drum's shade, its slot of the
// depth, how near and how far it can be; its picture's layer
attribute vec3 iAt;
attribute vec4 iQ;
attribute vec4 iShape;
attribute vec4 iPaper;
attribute vec4 iLens;
attribute vec4 iTube;
attribute vec4 iWay;
attribute vec4 iLook;
attribute vec4 iDrum;
attribute vec4 iMore;
attribute float iLayer;
uniform float slots;
varying vec2 vUv;
varying vec3 vNormal;
// how much of it shows (on the tube), how much its drum darkens it, and its depth
varying vec3 vLit;
// how much of its picture is cut away (x, y), its corner and its width over its height; its cut, its haze, how much of
// it shows and its picture's layer
flat varying vec4 vCut;
flat varying vec4 vLook;

vec3 turned(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

// where a lane flat as far as drum.y each way, then over a drum of radius drum.z away from the lens, has a point a from
// its middle: how far up, how far away, how far turned (a quarter round at most: edge on, and all past it there too)
vec3 laneAt(float a, vec4 drum) {
  float over = abs(a) - drum.y;
  if (over <= 0.0) return vec3(a, 0.0, 0.0);
  float turn = min(over / drum.z, 1.5707963);
  return vec3(sign(a) * (drum.y + drum.z * sin(turn)), -drum.z * (1.0 - cos(turn)), sign(a) * turn);
}

void main() {
  vUv = uv;
  vCut = vec4(iShape.zw, iLook.x, iShape.x / iShape.y);
  vLook = vec4(iLook.yzw, iLayer);
  vec2 dims = iShape.xy;
  float bend = iPaper.x;
  float axis = iPaper.y;
  float flutter = iPaper.z;
  float size = iLens.w;
  vec4 drum = iDrum;
  // the quad is a unit square: a card is drawn as large as its shape
  vec2 drawn = position.xy * dims;
  float c = cos(axis);
  float s = sin(axis);
  float across = drawn.x * c + drawn.y * s;
  float length = -drawn.x * s + drawn.y * c;
  float bent = across;
  float z = 0.0;
  float tilt = 0.0;
  if (abs(bend) > 1e-4) {
    float r = dims.x / bend;
    tilt = across / r;
    bent = r * sin(tilt);
    z = r * (1.0 - cos(tilt));
  }
  // half a wave along its longer side: it sways, never folds into an S
  float k = 3.14159265 / max(dims.x, dims.y);
  float wave = length * k + iPaper.w;
  z += flutter * sin(wave);
  vec3 lie = normalize(vec3(-sin(tilt), -flutter * k * cos(wave), cos(tilt)));
  vec3 local = vec3(bent * c - length * s, bent * s + length * c, z);
  // on a lane over drums the card bends over its drum point by point, from its middle (drum.x), in its own frame turned
  // as its middle is, and darkens as it turns; as much of it as drum.w says
  float darker = 0.0;
  if (drum.w > 0.0) {
    vec3 m = laneAt(drum.x, drum);
    vec3 p = laneAt(drum.x + drawn.y, drum);
    float up = p.x - m.x;
    float back = p.y - m.y;
    vec3 rolled = vec3(drawn.x, up * cos(m.z) - back * sin(m.z), up * sin(m.z) + back * cos(m.z));
    local = mix(local, rolled, drum.w);
    darker = drum.w * iMore.x * min(1.0, 1.0 - cos(p.z));
  }
  vec3 world = iAt + turned(iQ, local * size);
  vec3 normal = normalize(turned(iQ, vec3(lie.x * c - lie.y * s, lie.x * s + lie.y * c, lie.z)));
  float shown = 1.0;
  if (iTube.w > 0.0) {
    float toward = iTube.x;
    vec2 heading = iWay.xy;
    float rc = cos(iTube.z);
    float rs = sin(iTube.z);
    vec2 d = vec2(drawn.x * rc - drawn.y * rs, drawn.x * rs + drawn.y * rc) * iTube.w;
    vec2 side = vec2(-heading.y, heading.x);
    float at = iTube.y + dot(d, heading);
    float top = ring.y * 1.5707963;
    float off = ring.y * ${(Math.PI - B).toFixed(6)};
    float rho = ring.x - ring.y;
    float h = at;
    vec2 goes = vec2(0.0, 1.0);
    if (at >= 0.0) {
      float t = 3.14159265 - min(at, off) / ring.y;
      float past = max(0.0, at - off);
      goes = vec2(sin(t), -cos(t));
      rho = ring.x + ring.y * cos(t) + past * goes.x;
      h = ring.y * sin(t) + past * goes.y;
    }
    vec3 tube = vec3(heading * rho + side * dot(d, side) + iWay.zw, ring.z - ring.y + h);
    // nothing of it shows in the hole: it comes to be seen as it rounds the tube's inner side
    world = mix(tube, world, toward);
    normal = normalize(mix(vec3(heading * -goes.y, goes.x), normal, toward));
    shown = mix(smoothstep(0.0, 0.42 * top, at), 1.0, toward);
  }
  vNormal = mat3(viewMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  // Each card lies on a depth of its own, the later nearer than any before it, so it is drawn whole over them however
  // they cross; within it, each point as far as it is between the nearest and the farthest any of it can be (its
  // depths), so a card that curls over itself still hides itself right, finer than the lens's own depth (plan 73). (It
  // goes with the distance as a line does, so it is told point by point as exactly as the distance.)
  float far = clamp((gl_Position.w - iMore.z) / (iMore.w - iMore.z), 0.0, 1.0);
  vLit = vec3(shown, darker, (slots - 1.0 - iMore.y + 0.999 * far) / slots);
  gl_Position.xy = gl_Position.xy * iLens.x + iLens.yz * gl_Position.w;
}
`,
  bm = `
precision highp sampler2DArray;
// (a run of cards whose pictures lie on the layers is drawn by one way of this shader, any other by another: no card
// samples two textures to keep one)
#ifdef LAYERED
uniform sampler2DArray layers;
#else
uniform sampler2D one;
#endif
uniform float shade;
uniform vec4 box;
uniform float boxRound;
uniform vec4 frame;
uniform vec3 ground;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vLit;
flat varying vec4 vCut;
flat varying vec4 vLook;

void main() {
  if (vLit.x < 0.003) discard;
  float corner = vCut.z;
  float clip = vLook.x;
  vec2 uv = vUv;
  vec3 n = normalize(vNormal);
  // turned over, the sheet shows the same picture the right way round
  if (!gl_FrontFacing) {
    uv.x = 1.0 - uv.x;
    n = -n;
  }
  // the picture cut to fill a card of a shape of its own, about its middle: its layer, or a texture of its own
  vec2 at = 0.5 + (uv - 0.5) * vCut.xy;
#ifdef LAYERED
  vec4 col = texture(layers, vec3(at, vLook.w));
#else
  vec4 col = texture2D(one, at);
#endif
  // how many pixels in from its edge this is, round its corners where they are rounded (a share of its width)
  vec2 px = max(fwidth(vUv), vec2(1e-6));
  vec2 halfSize = 0.5 / px;
  float r = 0.5 * corner * (1.0 / px.x + vCut.w / px.y);
  vec2 q = abs(vUv - 0.5) / px - (halfSize - r);
  float inside = r - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
  // a hair of shade along the edge: a white poster still has a shape on a ground nearly as white
  col.rgb *= 1.0 - 0.14 * (1.0 - smoothstep(0.0, 1.4, inside));
  // lit from the upper left, in front: full face on, darker as it turns away
  float lit = dot(n, normalize(vec3(-0.35, 0.5, 0.8)));
  float dim = 1.0 - shade * (1.0 - smoothstep(-0.1, 0.8, lit));
  // the wall's frame cuts it: the frame that closes in, or the wall's own
  float keep = 1.0;
  if (clip > 0.0) {
    vec4 b = clip > 1.0 ? frame : box;
    vec2 f = gl_FragCoord.xy;
    float br = clip > 1.0 ? 0.0 : boxRound;
    if (br > 0.0) {
      vec2 o = abs(f - 0.5 * (b.xy + b.zw)) - (0.5 * (b.zw - b.xy) - br);
      keep = clamp(br - length(max(o, 0.0)) - min(max(o.x, o.y), 0.0) + 0.5, 0.0, 1.0);
    } else
      keep = clamp(f.x - b.x + 0.5, 0.0, 1.0) * clamp(b.z - f.x + 0.5, 0.0, 1.0) *
        clamp(f.y - b.y + 0.5, 0.0, 1.0) * clamp(b.w - f.y + 0.5, 0.0, 1.0);
  }
  // the edge is softened here, over its last pixel: cheaper by far than drawing every pixel four times over
  float a = vLit.x * clamp(inside, 0.0, 1.0) * keep * vLook.z;
  // what does not show leaves no depth behind, or it would hide the rest of the card drawn after it
  if (a < 0.004) discard;
  gl_FragDepthEXT = vLit.z;
  gl_FragColor = vec4(mix(col.rgb * dim * (1.0 - vLit.y), ground, vLook.y), a);
}
`,
  xm = { least: 0.5, follows: 0.08 };
function Sm(e, t, n, r) {
  let i = Math.PI / Math.max(n, r),
    a = Math.abs(e) / n + Math.abs(t) * i * i,
    o = 1 / (xm.least * n);
  if (a <= o / 2) return [e, t];
  let s = sm(a, o, o / 2) / a;
  return [e * s, t * s];
}
function Cm(e, t, n) {
  if (!e || n <= 0) return t;
  let r = 1 - Math.exp(-Math.min(n, 0.1) / xm.follows);
  return {
    bend: e.bend + (t.bend - e.bend) * r,
    flutter: e.flutter + (t.flutter - e.flutter) * r,
    axis: e.axis + mm(t.axis - e.axis) * r,
    phase: e.phase + hm(t.phase - e.phase) * r,
  };
}
function wm(e, t, n, r, i) {
  let a = Math.hypot(t, n) / 2,
    o = e.size * (a + Math.abs(r)),
    [s, c] = [e.at[2] - o, e.at[2] + o],
    { tube: l } = e;
  if (l) {
    let e = i.a / ve,
      t = V - V / ve - e,
      n = e + Math.abs(l.along) + l.size * a;
    [s, c] = [Math.min(s, t - n), Math.max(c, t + n)];
  }
  let u = (e) => Math.min(vm.far, Math.max(vm.near, e)),
    d = u(V - c);
  return [d, Math.max(d + 0.001, u(V - s))];
}
async function Tm(e, t = async () => {}) {
  let n = (e) => e.texture.image,
    r = n(e[0]);
  if (!r?.width || !r.height || typeof document > `u`) return null;
  let [i, a] = [r.width, r.height],
    o = e.flatMap((e, t) => {
      let r = n(e);
      return r?.width === i && r.height === a ? [t] : [];
    }),
    s = document.createElement(`canvas`);
  [s.width, s.height] = [i, a];
  let c = s.getContext(`2d`, { willReadFrequently: !0 }),
    l = i * 4,
    u = new Uint8Array(i * a * 4 * o.length);
  for (let [n, r] of o.entries()) {
    (n && (await t()), c.clearRect(0, 0, i, a), c.drawImage(e[r].texture.image, 0, 0));
    let o = c.getImageData(0, 0, i, a).data;
    for (let e = 0; e < a; e++) u.set(o.subarray((a - 1 - e) * l, (a - e) * l), (n * a + e) * l);
  }
  let d = new Yi(u, i, a, o.length);
  return (
    (d.colorSpace = ``),
    (d.magFilter = _n),
    (d.minFilter = yn),
    (d.generateMipmaps = !0),
    (d.anisotropy = e[0].texture.anisotropy),
    (d.needsUpdate = !0),
    (d.onUpdate = () => {
      d.image.data = null;
    }),
    { texture: d, layer: new Map(o.map((e, t) => [e, t])) }
  );
}
var Em = {
  iAt: 3,
  iQ: 4,
  iShape: 4,
  iPaper: 4,
  iLens: 4,
  iTube: 4,
  iWay: 4,
  iLook: 4,
  iDrum: 4,
  iMore: 4,
  iLayer: 1,
};
function Dm(e, t, n = null) {
  let r = new Pa(),
    i = new ac(1, 1, _m, _m),
    a = {
      ring: { value: new Q() },
      shade: { value: 0.3 },
      box: { value: new Ki() },
      boxRound: { value: 0 },
      frame: { value: new Ki() },
      ground: { value: new Q(...t) },
      slots: { value: 1 },
      layers: { value: n?.texture ?? null },
    },
    o = [],
    s = (e) => {
      let t = new Cl();
      ((t.index = i.index),
        t.setAttribute(`position`, i.getAttribute(`position`)),
        t.setAttribute(`uv`, i.getAttribute(`uv`)));
      let n = {};
      for (let [r, i] of Object.entries(Em)) {
        n[r] = new Float32Array(e * i);
        let a = new bs(n[r], i);
        (a.setUsage(Br), t.setAttribute(r, a));
      }
      return { g: t, arrays: n };
    },
    c = (e, t) => {
      for (; o.length <= e;) {
        let { g: e, arrays: t } = s(64),
          n = (e) =>
            new mc({
              uniforms: { ...a, one: { value: lp } },
              defines: e ? { LAYERED: 1 } : {},
              vertexShader: ym,
              fragmentShader: bm,
              side: 2,
              transparent: !0,
              forceSinglePass: !0,
            }),
          i = { layered: n(!0), own: n(!1) },
          c = new ns(e, i.layered);
        ((c.frustumCulled = !1), r.add(c), o.push({ mesh: c, materials: i, arrays: t, room: 64 }));
      }
      let n = o[e];
      if (t > n.room) {
        let e = Math.max(t, 2 * n.room);
        n.mesh.geometry.dispose();
        let { g: r, arrays: i } = s(e);
        ((n.mesh.geometry = r), (n.arrays = i), (n.room = e));
      }
      return n;
    },
    l = new Map();
  return {
    scene: r,
    update(t, r, i, s, u = 0) {
      let d = l;
      ((l = new Map()),
        a.ring.value.set(r.R / ve, r.a / ve, V - V / ve),
        a.box.value.set(...s.box),
        (a.boxRound.value = s.round ?? 0),
        a.frame.value.set(...s.frame),
        (a.slots.value = t.length));
      let f = (e) => (n?.layer.has(e) ? -1 : e),
        p = -1,
        m = 0;
      for (let n = 0; n <= t.length; n++)
        if (
          !(n < t.length && n > m && f(t[n].picture) === f(t[m].picture)) &&
          (n > m || n === t.length)
        ) {
          if (n > m) {
            p++;
            let r = n - m,
              i = c(p, r),
              a = t[m].picture;
            ((i.mesh.material = f(a) < 0 ? i.materials.layered : i.materials.own),
              (i.materials.own.uniforms.one.value = f(a) < 0 ? lp : e[a].texture),
              (i.mesh.renderOrder = p),
              (i.mesh.visible = !0),
              (i.mesh.geometry.instanceCount = r));
            for (let e = 0; e < r; e++) h(i.arrays, e, m + e);
            for (let e of Object.keys(Em)) {
              let t = i.mesh.geometry.getAttribute(e);
              (t.clearUpdateRanges(), t.addUpdateRange(0, r * Em[e]), (t.needsUpdate = !0));
            }
          }
          m = n;
        }
      for (let e = p + 1; e < o.length; e++) o[e].mesh.visible = !1;
      function h(a, o, s) {
        let c = t[s],
          f = (e, ...t) => a[e].set(t, o * Em[e]);
        (f(`iAt`, ...c.at), f(`iQ`, ...c.q));
        let { aspect: p } = e[c.picture],
          [m, h] = p >= 1 ? [1, 1 / p] : [p, 1],
          [g, _] = c.shape ?? [m, h],
          v = g / _ > m / h;
        f(`iShape`, g, _, v ? 1 : g / _ / (m / h), v ? m / h / (g / _) : 1);
        let [y, b] = Sm(c.bend, c.flutter, g, _),
          x = Cm(d.get(c.key), { bend: y, flutter: b, axis: c.axis, phase: c.phase }, u);
        (l.set(c.key, x), f(`iPaper`, x.bend, x.axis, x.flutter, x.phase));
        let S = c.lens ?? i;
        f(`iLens`, S.zoom, (2 * S.shift[0]) / i.width, (-2 * S.shift[1]) / i.height, c.size);
        let { tube: C } = c;
        (C
          ? (f(`iTube`, C.toward, C.along, C.roll, C.size),
            f(`iWay`, Math.cos(C.heading), -Math.sin(C.heading), ...C.pushed))
          : f(`iTube`, 1, 0, 0, 0),
          f(`iLook`, c.corner, c.clip > 1 ? 2 : +(c.clip > 0), c.haze, c.shows ?? 1));
        let { drum: w } = c;
        (w && w.weight > 0
          ? f(`iDrum`, w.middle / c.size, w.flat / c.size, w.radius / c.size, w.weight)
          : f(`iDrum`, 0, 0, 1, 0),
          f(`iMore`, w && w.weight > 0 ? w.shade : 0, s, ...wm(c, g, _, x.flutter, r)),
          f(`iLayer`, n?.layer.get(c.picture) ?? 0));
      }
    },
    onLayers: (e) => !!n?.layer.has(e),
    async prepare(e, t, i) {
      n && e.initTexture(n.texture);
      let a = c(0, 1),
        [o, s, l] = [a.mesh.visible, a.mesh.material, a.mesh.geometry.instanceCount],
        u = [];
      for (let n of [a.materials.layered, a.materials.own]) {
        (Object.assign(a.mesh, { material: n, visible: !0 }), (a.mesh.geometry.instanceCount = 0));
        let o = e.getRenderTarget();
        (e.setRenderTarget(i), u.push(e.compileAsync(r, t)), e.setRenderTarget(o));
      }
      (Object.assign(a.mesh, { visible: o, material: s }),
        (a.mesh.geometry.instanceCount = l),
        await Promise.all(u));
    },
    dispose() {
      (i.dispose(), n?.texture.dispose());
      for (let e of o)
        (e.mesh.geometry.dispose(), e.materials.layered.dispose(), e.materials.own.dispose());
    },
  };
}
var Om = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,
  km = `
precision highp float;
uniform sampler2D field;
uniform vec2 texel;
uniform vec2 frame;
uniform float dt;
uniform vec2 from;
uniform vec2 to;
uniform vec2 force;
uniform float radius;
uniform float take;
varying vec2 vUv;

vec2 at(vec2 uv) {
  return texture2D(field, uv).xy;
}

void main() {
  vec2 uv = vUv - at(vUv) * dt / frame;
  vec2 e = vec2(texel.x, 0.0);
  vec2 n = vec2(0.0, texel.y);
  vec2 c = at(uv);
  vec2 E = at(uv + e);
  vec2 W = at(uv - e);
  vec2 N = at(uv + n);
  vec2 S = at(uv - n);
  vec2 NE = at(uv + e + n);
  vec2 NW = at(uv - e + n);
  vec2 SE = at(uv + e - n);
  vec2 SW = at(uv - e - n);
  // the slope of how much it gathers: pushed down that slope it spreads to the sides and rolls up
  vec2 gathers = vec2(
    E.x - 2.0 * c.x + W.x + 0.25 * (NE.y - NW.y - SE.y + SW.y),
    N.y - 2.0 * c.y + S.y + 0.25 * (NE.x - NW.x - SE.x + SW.x)
  );
  c = (c + 0.2 * gathers) * exp(-dt / ${_p.toFixed(3)});

  vec2 p = vUv * frame;
  vec2 stroke = to - from;
  float along = clamp(dot(p - from, stroke) / max(dot(stroke, stroke), 1e-6), 0.0, 1.0);
  float d = length(p - from - stroke * along);
  c += (force - c) * take * exp(-d * d / (radius * radius)) * step(1e-3, dot(force, force));

  gl_FragColor = vec4(c, (E.y - W.y) - (N.x - S.x), 1.0);
}
`,
  Am = 0.05,
  jm = 22;
function Mm(e) {
  if (!(e.extensions.has(`EXT_color_buffer_float`) || e.extensions.has(`EXT_color_buffer_half_float`)))
    return null;
  let t = new mc({
      uniforms: {
        field: { value: lp },
        texel: { value: new Z() },
        frame: { value: new Z() },
        dt: { value: 0 },
        from: { value: new Z() },
        to: { value: new Z() },
        force: { value: new Z() },
        radius: { value: 40 },
        take: { value: 0 },
      },
      vertexShader: Om,
      fragmentShader: km,
      depthTest: !1,
      depthWrite: !1,
    }),
    n = new ns(new ac(2, 2), t);
  n.frustumCulled = !1;
  let r = new Pa();
  r.add(n);
  let i = new yl(-1, 1, 1, -1, 0, 1),
    a = bp(),
    o = null,
    s = !1,
    c = [0, 0],
    l = (e, t) => new Ji(e, t, { type: Dn, depthBuffer: !1 });
  return {
    get live() {
      return s;
    },
    get nose() {
      return c;
    },
    get texture() {
      return o[0].texture;
    },
    step(n, u, d) {
      let f = yp(d);
      if (!o || o[0].width !== f.width || o[0].height !== f.height) {
        (o?.forEach((e) => e.dispose()), (o = [l(f.width, f.height), l(f.width, f.height)]));
        for (let t of o) (e.setRenderTarget(t), e.clear());
      }
      let p = a.feed(n, u, d);
      if (((s = p.live), u.active && (c = p.to), !s)) return;
      let m = t.uniforms;
      ((m.field.value = o[0].texture),
        m.texel.value.set(1 / f.width, 1 / f.height),
        m.frame.value.set(d.width, d.height),
        (m.dt.value = n),
        m.from.value.set(...p.from),
        m.to.value.set(...p.to),
        m.force.value.set(...p.force),
        (m.radius.value = Am * Math.min(d.width, d.height)),
        (m.take.value = 1 - Math.exp(-n * jm)),
        e.setRenderTarget(o[1]),
        e.render(r, i),
        (o = [o[1], o[0]]));
    },
    dispose() {
      (o?.forEach((e) => e.dispose()), n.geometry.dispose(), t.dispose());
    },
  };
}
var xv = (e, t) => {
    let [n, r] = hv.calms,
      i = 1 - vv((t - n) / (r - n));
    return Object.fromEntries(Object.entries(e).map(([e, [t, n, r]]) => [e, [t * i, n, r * i]]));
  },
  Sv = /swiftshader|llvmpipe|softpipe|software|basic render driver|offscreen/i,
  Cv = (e) => !!e && Sv.test(e),
  wv = (e) => {
    let t = e.getExtension(`WEBGL_debug_renderer_info`);
    return t ? e.getParameter(t.UNMASKED_RENDERER_WEBGL) : null;
  };
var Ay = `/devices/`,
  jy = {
    sheet: 168 / 874,
    bar: [797 / 874, 860 / 874, 16 / 402, 386 / 402],
    round: 22,
    island: [0.342, 0.654, 0.019, 0.06],
  },
  My = 0.06,
  Ny = { Frame: 0, Glass: 0, Island: 0 },
  Py = `
vec3 neutralTone(vec3 color) {
  float x = min(color.r, min(color.g, color.b));
  color -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < 0.76) return color;
  float d = 0.24;
  float top = 1.0 - d * d / (peak + d - 0.76);
  color *= top / peak;
  return mix(color, vec3(top), 1.0 - 1.0 / (0.15 * (peak - top) + 1.0));
}
`,
  Fy = (e, t) => {
    ((e.onBeforeCompile = (e) => {
      e.fragmentShader = e.fragmentShader
        .replace(`void main() {`, `${Py}\nvoid main() {`)
        .replace(
          `#include <colorspace_fragment>`,
          `#include <colorspace_fragment>\n${t ? `gl_FragColor.rgb = neutralTone(gl_FragColor.rgb);` : ``}\ngl_FragColor = sRGBTransferOETF(gl_FragColor);`,
        );
    }),
      (e.customProgramCacheKey = () => `phone-${t}`));
  },
  Iy = (e, t, n) => {
    let r = t.matrixWorld.clone().invert().multiply(n.matrixWorld),
      i = new Ya().setFromBufferAttribute(n.geometry.attributes.position).clone().applyMatrix4(r),
      a = i.getSize(new Q()),
      o = i.getCenter(new Q()),
      [s, c, l] = [0, 1, 2].sort((e, t) => a.getComponent(t) - a.getComponent(e)),
      u = (e) => `xyz`[e],
      d = new Ya().setFromBufferAttribute(t.geometry.attributes.position),
      f = o.getComponent(l) > d.getCenter(new Q()).getComponent(l) ? 1 : -1,
      p = a.getComponent(c),
      m = a.getComponent(s),
      h = {
        screenMid: { value: new Z(o.getComponent(c), o.getComponent(s)) },
        screenHalf: { value: new Z(p / 2 - 0.004 * p, m / 2 - 0.004 * p) },
        screenRound: { value: 0.14 * p },
        frontAt: { value: d.getCenter(new Q()).getComponent(l) },
      },
      g = e.onBeforeCompile;
    ((e.onBeforeCompile = (t, n) => {
      (g.call(e, t, n),
        Object.assign(t.uniforms, h),
        (t.vertexShader = t.vertexShader
          .replace(
            `void main() {`,
            `varying vec3 vFace;
void main() {`,
          )
          .replace(
            `#include <begin_vertex>`,
            `#include <begin_vertex>\nvFace = vec3(position.${u(c)}, position.${u(s)}, position.${u(l)});`,
          )),
        (t.fragmentShader = t.fragmentShader
          .replace(
            `void main() {`,
            `varying vec3 vFace;
uniform vec2 screenMid;
uniform vec2 screenHalf;
uniform float screenRound;
uniform float frontAt;
float rounded(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - (half_ - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {`,
          )
          .replace(
            `#include <alphamap_fragment>`,
            `#include <alphamap_fragment>
if (${f.toFixed(1)} * (vFace.z - frontAt) > 0.0) {
  float open = rounded(vFace.xy - screenMid, screenHalf, screenRound);
  float w = fwidth(open);
  float clear = 1.0 - smoothstep(-w, w, open);
  diffuseColor.a = mix(1.0, diffuseColor.a, clear);
}`,
          )));
    }),
      (e.customProgramCacheKey = () => `phone-glass`));
  },
  Ly = (e) => {
    let t = e.clone();
    t.computeBoundingBox();
    let { min: n, max: r } = t.boundingBox,
      i = [r.x - n.x, r.y - n.y, r.z - n.z],
      a = [n.x, n.y, n.z],
      [o, s] = [0, 1, 2].sort((e, t) => i[t] - i[e]),
      c = t.attributes.position,
      l = new Float32Array(c.count * 2);
    for (let e = 0; e < c.count; e++) {
      let t = [c.getX(e), c.getY(e), c.getZ(e)];
      ((l[2 * e] = (t[s] - a[s]) / i[s]), (l[2 * e + 1] = 1 - (t[o] - a[o]) / i[o]));
    }
    return (t.setAttribute(`uv`, new mo(l, 2)), t);
  },
  Ry = `
float islandOf(vec2 uv) {
  vec2 size = vec2(402.0, 874.0);
  vec2 lo = vec2(${jy.island[0].toFixed(5)}, ${jy.island[2].toFixed(5)}) * size + 1.5;
  vec2 hi = vec2(${jy.island[1].toFixed(5)}, ${jy.island[3].toFixed(5)}) * size - 1.5;
  vec2 extent = (hi - lo) / 2.0;
  vec2 q = abs(uv * size - (lo + hi) / 2.0) - vec2(extent.x - extent.y, 0.0);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - extent.y;
  float w = fwidth(d);
  return 1.0 - smoothstep(-w, w, d);
}
`,
  zy = `
float barOf(vec2 uv, float grow) {
  vec2 size = vec2(402.0, 874.0);
  vec2 lo = vec2(${jy.bar[2].toFixed(5)}, ${jy.bar[0].toFixed(5)}) * size - grow;
  vec2 hi = vec2(${jy.bar[3].toFixed(5)}, ${jy.bar[1].toFixed(5)}) * size + grow;
  vec2 extent = (hi - lo) / 2.0;
  vec2 q = abs(uv * size - (lo + hi) / 2.0) - vec2(extent.x - extent.y, 0.0);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - extent.y;
  float w = fwidth(d);
  return 1.0 - smoothstep(-w, w, d);
}
`,
  By = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  Vy = { polygonOffset: !0, polygonOffsetFactor: -2, polygonOffsetUnits: -2 },
  Hy = (e, t) =>
    new mc({
      uniforms: { base: { value: e }, sheet: { value: t }, rise: { value: 0 } },
      vertexShader: By,
      fragmentShader: `
      uniform sampler2D base;
      uniform sampler2D sheet;
      uniform float rise;
      varying vec2 vUv;
      ${zy}
      ${Ry}
      void main() {
        float top = ${jy.sheet.toFixed(5)};
        float edge = mix(1.0, top, rise);
        // where the sheet's picture is read, and the sheet's own shape in it (points): from its top edge down, its top
        // corners round, its edge smoothed; past it the editor as it is now, not what the picture had there
        vec2 at = vec2(vUv.x, vUv.y - edge + top);
        vec2 p = at * vec2(402.0, 874.0);
        float r = ${jy.round.toFixed(1)};
        vec2 inner = vec2(clamp(p.x, r, 402.0 - r), max(p.y, top * 874.0 + r));
        float d = length(p - inner) - r;
        // (inside it the distance stands still, and smoothstep wants its two ends apart)
        float w = max(fwidth(d), 1e-3);
        // the sheet's picture has the tab bar in it too, which must not ride up with it: on the way, the sheet's own ground
        // stands there (and its shadow's), till it has all but come to the bar that stays
        float riding = clamp((edge - top) * 874.0 / 8.0, 0.0, 1.0);
        vec4 own = mix(texture2D(sheet, at), texture2D(sheet, vec2(0.01, 0.6)), barOf(at, 6.0) * riding);
        vec4 c = mix(texture2D(base, vUv), own, 1.0 - smoothstep(-w, w, d));
        // (the capsule alone stays: round it the sheet's own picture goes on rising)
        c = mix(c, mix(texture2D(base, vUv), texture2D(sheet, vUv), rise), barOf(vUv, 0.0));
        gl_FragColor = sRGBTransferOETF(vec4(c.rgb * (1.0 - islandOf(vUv)), 1.0));
      }`,
      side: 2,
      ...Vy,
    }),
  Uy = (e) =>
    new mc({
      uniforms: { map: { value: e } },
      vertexShader: By,
      fragmentShader: `
      uniform sampler2D map;
      varying vec2 vUv;
      ${Ry}
      void main() {
        gl_FragColor = sRGBTransferOETF(vec4(texture2D(map, vUv).rgb * (1.0 - islandOf(vUv)), 1.0));
      }`,
      side: 2,
      ...Vy,
    }),
  Wy = new Q();
function Gy(e, t, n, r, i) {
  let [a, o, s, c] = [1 / 0, 1 / 0, -1 / 0, -1 / 0];
  for (let i of e)
    if (!i.isEmpty())
      for (let e = 0; e < 8; e++) {
        if (
          (Wy.set(e & 1 ? i.max.x : i.min.x, e & 2 ? i.max.y : i.min.y, e & 4 ? i.max.z : i.min.z),
          Wy.applyMatrix4(t.matrixWorldInverse),
          Wy.z >= 0)
        )
          return { x: 0, y: 0, width: n, height: r };
        Wy.applyMatrix4(t.projectionMatrix);
        let [l, u] = [((Wy.x + 1) / 2) * n, ((Wy.y + 1) / 2) * r];
        ((a = Math.min(a, l)), (o = Math.min(o, u)), (s = Math.max(s, l)), (c = Math.max(c, u)));
      }
  if (a > s) return { x: 0, y: 0, width: 0, height: 0 };
  let [l, u] = [Math.max(0, Math.floor(a - i)), Math.max(0, Math.floor(o - i))],
    [d, f] = [Math.min(n, Math.ceil(s + i)), Math.min(r, Math.ceil(c + i))];
  return { x: l, y: u, width: Math.max(0, d - l), height: Math.max(0, f - u) };
}
var Ky = (e, t) => {
  if (!e.width || !e.height) return t;
  if (!t.width || !t.height) return e;
  let [n, r] = [Math.min(e.x, t.x), Math.min(e.y, t.y)],
    [i, a] = [Math.max(e.x + e.width, t.x + t.width), Math.max(e.y + e.height, t.y + t.height)];
  return { x: n, y: r, width: i - n, height: a - r };
};
function qy(e) {
  let t = new Pa(),
    n = new ml((W.fov * 180) / Math.PI, 1, 0.05, 40),
    r = [],
    i = null,
    a = [],
    o = { asked: !1, ready: !1, gone: !1 },
    s = Math.min(4, e.capabilities.maxSamples),
    c = null,
    l = null,
    u = ``,
    d = null,
    f = [new Ya(), new Ya(), new Ya()],
    p = ([e, n, o, s, c]) => {
      let l = e.scene,
        u = new Ya().setFromObject(l).getSize(new Q());
      (l.scale.setScalar(W.phone / u.y), l.updateMatrixWorld(!0));
      let d = (e) => {
          let t = null;
          return (
            l.traverse((n) => {
              let r = n;
              r.isMesh && r.material.name === e && (t = r);
            }),
            t
          );
        },
        [f, p] = [d(`Glass`), d(`Display`)],
        m = new Map();
      (l.traverse((e) => {
        let n = e;
        if (!n.isMesh) return;
        let r = n.material;
        if (r.name !== `Display`) {
          if (!m.has(r)) {
            let e = r.clone();
            (e.name === `Glass` && (e.opacity = My),
              e.name in Ny &&
                Object.assign(e, {
                  envMap: t.environment,
                  envMapIntensity: Ny[e.name],
                }),
              Fy(e, !0),
              e.name === `Glass` && f && p && Iy(e, f, p),
              m.set(r, e),
              a.push(e));
          }
          n.material = m.get(r);
        }
      }),
        (i = Hy(n, o)),
        a.push(i));
      for (let e of [null, s, c]) {
        let n = l.clone(!0);
        n.traverse((t) => {
          let n = t;
          n.isMesh &&
            n.material.name === `Display` &&
            ((n.geometry = Ly(n.geometry)),
            a.push(n.geometry),
            (n.material = e ? Uy(e) : i),
            e && a.push(n.material));
        });
        let o = new Ta();
        (o.add(n), t.add(o), r.push(o));
      }
    },
    m = null,
    h = () => {
      ((m ??= new Ji(4, 4, { samples: s })),
        a.includes(m) || a.push(m),
        (n.aspect = 1),
        n.position.set(0, 0, 8.8),
        n.updateProjectionMatrix());
      for (let e of r) e.position.set(0, 0, 0);
      return m;
    },
    g = async () => {
      let r = e.getRenderTarget();
      e.setRenderTarget(h());
      let i = e.compileAsync(t, n);
      (e.setRenderTarget(r), await i);
    },
    _ = () => {
      let r = e.getRenderTarget();
      (e.setRenderTarget(h()), e.render(t, n), e.setRenderTarget(r));
    },
    v = [],
    y = [
      () => {
        ((l = new mu(e)), (t.environment = l.fromScene(new Oy(), 0.04).texture));
      },
      () => {
        let t = new Tl(),
          n = (n) =>
            t.loadAsync(`${Ay}${n}.webp`).then((t) => {
              let n = new Gi(t);
              return (
                (n.flipY = !1),
                (n.colorSpace = Pr),
                (n.anisotropy = Math.min(8, e.capabilities.getMaxAnisotropy())),
                (n.needsUpdate = !0),
                a.push(n, { dispose: () => t.close() }),
                v.push(n),
                n
              );
            });
        return Promise.all([
          Promise.all([
            import("three/addons/libs/meshopt_decoder.module.js"),
            import("three/addons/loaders/GLTFLoader.js"),
          ]).then(([{ MeshoptDecoder: e }, { GLTFLoader: Ov }]) =>
            new Ov().setMeshoptDecoder(e).loadAsync(`${Ay}iphone.glb`),
          ),
          n(`screen-editor`),
          n(`screen-library`),
          n(`screen-loop-a`),
          n(`screen-loop-b`),
        ]).then((e) => {
          o.gone || p(e);
        });
      },
      () => g(),
      ...[0, 1, 2, 3].map((t) => () => v[t] && e.initTexture(v[t])),
      () => _(),
    ],
    b = (t) => {
      (c && c.width === t.width && c.height === t.height) ||
        (c?.dispose(),
        (c = new Ji(t.width, t.height, { samples: s, resolveDepthBuffer: !1 })),
        e.initRenderTarget(c),
        (u = ``),
        (d = null));
    },
    x = 0,
    S = Promise.resolve(),
    C = () => {
      if (x < y.length) {
        let e = y[x++];
        ((S = S.then(() => (o.gone ? void 0 : e()))),
          x === y.length &&
            (S = S.then(() => (o.ready = !o.gone)).catch((e) =>
              console.warn(`The phones could not be loaded`, e),
            )));
      }
      return S;
    };
  return {
    get ready() {
      return o.ready;
    },
    get box() {
      return d;
    },
    steps: y.length,
    get begun() {
      return x;
    },
    step: C,
    load: () => {
      for (o.asked = !0; x < y.length;) C();
    },
    reserve: b,
    draw(a, o, s) {
      b(a);
      let l = JSON.stringify([a.width, a.height, o.width, o.height, s]);
      if (l === u) return c.texture;
      ((u = l),
        (n.aspect = o.width / o.height),
        n.position.set(0, 0, s.distance),
        n.updateProjectionMatrix());
      for (let [e, t] of s.phones.entries()) {
        let n = r[e];
        (n.position.set(t.x, t.y, t.z), n.rotation.set(t.tilt, t.turn, -t.lean, `YZX`));
      }
      ((i.uniforms.rise.value = s.sheet), t.updateMatrixWorld(), n.updateMatrixWorld());
      for (let [e, t] of r.entries()) f[e].setFromObject(t);
      let p = Gy(f, n, a.width, a.height, 4),
        m = d ? Ky(d, p) : { x: 0, y: 0, width: a.width, height: a.height };
      return (
        (d = p),
        c.scissor.set(m.x, m.y, m.width, m.height),
        (c.scissorTest = !0),
        e.setRenderTarget(c),
        e.clear(),
        e.render(t, n),
        c.texture
      );
    },
    dispose() {
      o.gone = !0;
      let n;
      (t.traverse((t) => {
        for (let r of [t.material ?? []].flat()) n ??= e.properties.get(r).uniforms?.dfgLUT?.value;
      }),
        n?.dispose(),
        c?.dispose(),
        l?.dispose(),
        t.environment?.dispose());
      for (let e of a) e.dispose();
    },
  };
}
var Jy = 1.1,
  Yy = 0.12,
  Xy = { carousel: 0.45, wall: 0.35 },
  Zy = (e) => 1 - (1 - Math.min(1, Math.max(0, e))) ** 3;
async function Qy(e) {
  let t = {
      antialias: !1,
      alpha: !1,
      powerPreference: `high-performance`,
      failIfMajorPerformanceCaveat: !0,
    },
    r = e.context;
  if (!r) throw Error(`No WebGL here`);
  if (Cv(wv(r)))
    throw (r.getExtension(`WEBGL_lose_context`)?.loseContext(), Error(`WebGL is drawn by the CPU here`));
  let i = new cp({ canvas: e.canvas, context: r, ...t });
  (i.setClearColor(0, 0), (i.autoClear = !1));
  let a = !1,
    o = new tl(),
    s = async (t) => {
      let n = await o.loadAsync(t);
      ((n.colorSpace = ``), (n.anisotropy = Math.min(8, i.capabilities.getMaxAnisotropy())));
      let r = n.image,
        a = r.width / r.height,
        s = Math.max(r.width, r.height);
      if (e.most && s > e.most) {
        let t = e.most / s,
          i = document.createElement(`canvas`);
        ((i.width = Math.round(r.width * t)), (i.height = Math.round(r.height * t)));
        let a = i.getContext(`2d`);
        ((a.imageSmoothingQuality = `high`), a.drawImage(r, 0, 0, i.width, i.height), (n.image = i));
      }
      return { texture: n, aspect: a };
    },
    c = await Promise.all(e.pictures.map(s)),
    l = new Map();
  for (let t of e.backs ?? []) {
    let e = { texture: new Gi(), aspect: 1 };
    l.set(
      c.push(e) - 1,
      s(t).then(
        (t) => {
          if (a) return t.texture.dispose();
          (e.texture.dispose(), Object.assign(e, t));
        },
        (e) => console.warn(`A texture of the fifth screen could not be loaded`, e),
      ),
    );
  }
  let u = 1,
    d = c.slice(0, e.pictures.length).map((e) => e.aspect),
    f = null;
  try {
    f = new Worker(new URL("./posters.worker.js", import.meta.url), { type: `module` });
  } catch {
    f = null;
  }
  let p = { aspects: d, count: e.count, still: e.still, fed: !!f },
    m = { aspects: d, still: e.still, fed: !!f },
    h = mv(p),
    g = k_(m),
    _ = -1;
  f &&
    ((f.onmessage = (e) => {
      let t = e.data;
      if (t.kind === `passage`) h.feed(t);
      else for (let e of t.pieces) g.feed(t.cast, e);
    }),
    (f.onerror = () => {
      (f?.terminate(), (f = null), (p.fed = !1), (m.fed = !1), (_ = -1));
    }));
  let v = (t) => {
      let n = h.castInput;
      if (!f || !n || h.casts === _ || !t.wall || !t.field) return;
      _ = h.casts;
      let r = {
        cast: h.casts,
        frame: h.frame,
        aspects: d,
        count: e.count,
        still: e.still,
        wall: t.wall,
        field: t.field,
        poses: n.poses,
        slid: n.slid,
      };
      f.postMessage(r);
    },
    y = Dm(
      c,
      [1, 3, 5].map((t) => parseInt(e.ground.slice(t, t + 2), 16) / 255),
      await Tm(c, () => new Promise((e) => setTimeout(e))),
    ),
    [b, x, S, C] = (e.scrim?.match(/[\d.]+/g) ?? [`0`, `0`, `0`, `0`]).map(Number),
    w = Ap(),
    T = e.still ? null : Mm(i),
    E = new ml(50, 1, vm.near, vm.far);
  E.position.set(0, 0, V);
  let D = null,
    O = e.still ? Jy : 0,
    k = !1,
    A = 0,
    j,
    N = 0,
    P = qy(i),
    I = { k: 0, z: 1 },
    R = null,
    ee = null,
    z = Rh,
    ne = 0,
    B = null,
    H = null,
    U = { time: 0, x: 0, y: 0 },
    oe = ``,
    se = () => h.lensAt(h.progress),
    ce = 0,
    le = (t, n = null) => {
      if (!D) return;
      let { frame: r, progress: a } = h,
        o = Kp(r),
        s = Ye(a, De.land),
        c = { left: 0, top: 0, width: r.width, height: r.height },
        l = (e) => [
          e.left * u,
          (r.height - e.top - e.height) * u,
          (e.left + e.width) * u,
          (r.height - e.top) * u,
        ],
        d = n
          ? { box: l(n.cut), frame: l(n.field), round: (n.round ?? 0) * u }
          : { box: l(h.cut ?? c), frame: l(h.box ?? c) },
        f = n?.lens ?? se(),
        p = 1 - Ye(a, De.lens),
        m = Zy(O / Jy),
        g = Ye(a, [De.freeze[1], De.carousel[0] + 0.1]),
        _ = B ? Zy((e.still ? Jy : ne) / Jy) * B.seen : 0,
        v = {
          width: D.width,
          height: D.height,
          R: o.R * u,
          a: o.a * u,
          appear: B ? _ : m * p,
          prism: B ? _ : m * (1 - (1 - Xy.carousel) * g) * (1 - s),
          edges: B ? B.seen : (1 - (1 - Xy.wall) * s) * (1 - A),
          pixel: u,
          distort: j,
          warp: I,
          dim: [b / 255, x / 255, S / 255, N],
          ...(B ? { centre: [D.width / 2, (r.height / 2 - B.dy) * u] } : {}),
        },
        C = T?.live ? T.texture : null,
        k = Op(v, C),
        M = D.texture;
      if (R && P.ready) {
        if (((M = P.draw(D, r, R)), k)) return w.over(i, M, P.box);
      } else {
        if ((y.update(n?.cards ?? t, o, { ...r, ...f }, d, ce), k)) {
          (w.ground(i), i.render(y.scene, E));
          return;
        }
        (i.setRenderTarget(D), i.clear(), i.render(y.scene, E));
      }
      w.draw(i, M, v, C, T ? [T.nose[0] * u, T.nose[1] * u] : [0, 0]);
    },
    ue = null;
  return {
    world: h.world,
    prepare(e = () => {}) {
      return (
        (ue ??= (async () => {
          let t = () =>
              new Promise((e) =>
                typeof requestIdleCallback === "function"
                  ? requestIdleCallback(() => e(), { timeout: 400 })
                  : setTimeout(e, 30),
              ),
            r = D ?? new Ji(4, 4),
            o = [
              () => y.prepare(i, E, r),
              ...c.flatMap((e, t) =>
                y.onLayers(t)
                  ? []
                  : [
                      async () => {
                        (await l.get(t), i.initTexture(e.texture));
                      },
                    ],
              ),
              ...Array.from({ length: P.steps - P.begun }, () => () => P.step()),
              () => D && P.reserve(D),
            ];
          for (let [n, r] of o.entries()) {
            if ((await t(), a)) return;
            (await r(), e((n + 1) / o.length));
          }
          r !== D && r.dispose();
        })()),
        ue
      );
    },
    resize(e, t, n) {
      let r = { width: Math.max(1, e), height: Math.max(1, t) };
      ((u = n),
        i.setPixelRatio(u),
        i.setSize(r.width, r.height, !1),
        (E.fov = (2 * Math.atan(r.height / 2 / V) * 180) / Math.PI),
        (E.aspect = r.width / r.height),
        E.updateProjectionMatrix());
      let a = i.getDrawingBufferSize(new Z());
      (D?.dispose(),
        (D = new Ji(a.x, a.y, { depthBuffer: !0 })),
        h.resize(r),
        g.resize(r),
        ee?.resize(r),
        (z = Rh),
        (oe = ``));
    },
    frame(t, n = jp, r = { progress: 0, wall: null, over: 0, slide: 0, field: null }) {
      ((O += t), (ce = e.still ? 0 : t));
      let i = h.step(t, n, r);
      v(r);
      let a = { left: 0, top: 0, width: h.frame.width, height: h.frame.height },
        o = g.step(t, r.pick === void 0 ? r : { ...r, pick: Math.min(r.pick, 7) }, {
          cards: i,
          lens: se(),
          cut: h.cut ?? a,
          box: h.box ?? a,
          ahead: h.ahead,
          casts: h.casts,
          made: h.made,
        }),
        s = Xe(r.heights ?? 0);
      if (o && s > 0) {
        let e = {
          left: 0,
          top: 0,
          width: h.frame.width,
          height: h.frame.height,
        };
        ((o.cards = de(o.cards, o.lens, h.frame, s)), (o.cut = e), (o.field = e));
      }
      let c = L(r.heights ?? 0);
      if (
        ((A = gt(0, 0.3, c.comes)),
        (j = xv(bv(he(r.heights ?? 0)).look, Dt(r.heights ?? 0))),
        (N = C * G(he(r.heights ?? 0), hv.dark) * (1 - G(Dt(r.heights ?? 0), hv.lightens))),
        o && c.comes > 0 && r.panel)
      ) {
        let { comes: e, step: t } = c,
          n = mt(r.panel, r.later ?? r.panel, t, r.agents);
        ((o.cards = M(o.cards, h.frame, n, e, t, r.agents)),
          Object.assign(o, it(h.frame, n, e, t, r.agents)));
      }
      (r.heights ?? 0) >= Ne && P.load();
      let l = Tt(r.heights ?? 0);
      I = Ce(l);
      let u = te(r.heights ?? 0);
      if (
        ((R = l >= W.warp.cut && u < Ot.leave[1] && r.phone ? ae(l, h.frame, r.phone) : null),
        R && (R.phones[0].turn += re(u)),
        !e.still)
      ) {
        U.time += t;
        let r = h.frame,
          [i, a] = e.hover && n.active ? [(2 * n.x) / r.width - 1, 1 - (2 * n.y) / r.height] : [0, 0],
          o = 1 - Math.exp(-t * W.alive.follow);
        if (((U.x += (Y(i, -1, 1) - U.x) * o), (U.y += (Y(a, -1, 1) - U.y) * o), R)) {
          let e = 1 - Y(u / Ot.leave[1], 0, 1),
            t = dt(l, U.time, U),
            n = R.phones[0];
          ((n.y += t.y * e), (n.turn += t.turn * e), (n.tilt += t.tilt * e));
        }
      }
      let f = o && r.stage ? F(u, r.stage, h.frame, r.jelly) : null;
      o &&
        f &&
        ((o.cards = f.cards), (o.cut = f.cut), (o.field = f.cut), Object.assign(o, { round: 0 }));
      let p = h.frame,
        m = r.start;
      if (((B = null), !(o && m && m.top < 1.5 * p.height && m.top + m.height > -0.5 * p.height)))
        H = null;
      else {
        ee ||
          ((ee = bh({ frame: p, aspects: d, count: e.count, backward: !0 })), e.still && ee.warm(14));
        let r = p.height - m.height,
          i = Y(1 - (m.top - r) / p.height, 0, 1);
        H = H === null ? i : H + (i - H) * (1 - Math.exp(-t / Yy));
        let a = e.finger ? r / 2 : m.top + m.height / 2 - p.height / 2,
          s = gt(0.25, 1, H);
        e.still || ((ne += t), ee.step(t, { ...n, y: n.y - a }));
        let c = 325 * Gp(p),
          l = { zoom: 1, shift: [0, a] },
          u = ee.poses().map((e) => ({
            ...kt(e, c),
            lens: l,
            ...(s < 1 ? { shows: s } : {}),
          })),
          f = Uh(
            u.map((e) => {
              let t = d[e.picture],
                n = ie(e, t >= 1 ? 1 : t, t >= 1 ? 1 / t : 1);
              return {
                key: e.key,
                corners: n,
                seen: n.map((e) => {
                  let t = Math.max(1, V - e[2]);
                  return [(V * e[0]) / t, (-V * e[1]) / t];
                }),
                depth: V - e.at[2],
              };
            }),
            [0, 0, V],
            z,
          );
        ((z = f.last), (o.cards = [...o.cards, ...f.order.map((e) => u[e])]), (B = { dy: a, seen: H }));
      }
      T?.step(t, n, h.frame);
      let { box: _, progress: y, frame: b } = h,
        x = o ? o.field : _;
      if (y >= 1 && x !== null && x.top + x.height <= 0 && !T?.live && !B) {
        (k || le([]), (k = !0));
        return;
      }
      if (((k = !1), e.still)) {
        let e = `${y}|${_?.top}|${_?.width}|${b.width}|${b.height}|${r.over}|${r.pick}|${r.field?.top}|${r.heights}`;
        if (e === oe && !o) return;
        oe = e;
      }
      le(i, o);
    },
    dispose() {
      ((a = !0), f?.terminate(), D?.dispose(), y.dispose(), w.dispose(), P.dispose(), T?.dispose());
      for (let e of c) e.texture.dispose();
      (lp.dispose(), i.dispose(), i.getContext().isContextLost() || i.forceContextLoss());
    },
  };
}
export { Qy as createScene };
