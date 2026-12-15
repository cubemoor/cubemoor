// Shop cosmetic (1.0.3): "Aurora wings" — pixel-art feathered wings on the player's back.
// Two segments per wing (inner + outer) flap with a lag, an aurora shimmer sweeps over the feathers and sparkles fall off.
import * as THREE from 'three';

const W = 40, H = 32, ROOT_Y = 11; // texture size (texels); attach row
const S = 0.52; // model px per texel
const SPLIT = 15; // inner / outer segment boundary (texels)

const C = [[0xe8, 0xfd, 0xff], [0x6f, 0xe6, 0xff], [0x7a, 0x6c, 0xff], [0xc0, 0x5c, 0xff], [0xff, 0x6a, 0xd5]];
function grad(f: number): number[] {
  const x = Math.max(0, Math.min(0.999, f)) * (C.length - 1), i = Math.floor(x), k = x - i;
  return C[i].map((v, j) => v + (C[i + 1][j] - v) * k);
}
const top = (x: number) => Math.round(ROOT_Y - 2 - 8 * Math.sin(Math.PI * Math.pow(x / W, 0.85) * 0.9) + (x > W * 0.8 ? (x - W * 0.8) * 0.6 : 0));
const bottom = (x: number) => {
  const f = x / W;
  const len = 9 + 19 * Math.sin(Math.PI * Math.pow(f, 0.7) * 0.92);
  const tip = Math.abs((x % 4) - 1.5) * 1.3; // pointed feather ends
  return Math.round(top(x) + len - tip);
};

let texCache: THREE.CanvasTexture | null = null;
function wingTexture(): THREE.CanvasTexture {
  if (texCache) return texCache;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(W, H);
  const inside = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H && y >= top(x) && y <= bottom(x) && !(x === W - 1 && y > top(x) + 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) continue;
    const t0 = top(x), b0 = bottom(x), v = (y - t0) / Math.max(1, b0 - t0);
    let c = grad(x / W * 0.85 + v * 0.25);
    let k = 1;
    if (y - t0 < 3) c = c.map((q) => q + (255 - q) * 0.55); // bright covert feathers on the leading edge
    else if (y - t0 < 6) c = c.map((q) => q + (255 - q) * 0.25);
    else if (x % 4 === 0) k = 0.78; // feather shafts
    if ((x * 7 + y * 13) % 11 === 0) k *= 1.12; // sparkle-ish noise
    k *= 1 - v * 0.18;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (edge) { c = [0x3a, 0x2a, 0x8a]; k = 1; if (y === t0) c = [0xff, 0xff, 0xff]; }
    const o = (y * W + x) * 4;
    img.data[o] = Math.min(255, c[0] * k); img.data[o + 1] = Math.min(255, c[1] * k); img.data[o + 2] = Math.min(255, c[2] * k); img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return (texCache = t);
}

/** plane covering texels [u0, u1) of the wing, extending to -x from its left edge, attach row at y = 0 */
function segment(u0: number, u1: number, st: WingStyle = AURORA): THREE.PlaneGeometry {
  const w = (u1 - u0) * st.s, h = st.h * st.s;
  const g = new THREE.PlaneGeometry(w, h);
  g.translate(-w / 2, (st.rootY - st.h / 2) * st.s, 0);
  // plane u runs +x; the wing runs from the body outwards (-x): flip so texel u0 sits at the body
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setX(i, (u0 + (1 - u) * (u1 - u0)) / st.w); }
  return g;
}

// ------------------------------------------------------------------ styles
export interface WingStyle {
  id: string; w: number; h: number; rootY: number; s: number; split: number;
  tex: () => THREE.CanvasTexture; glow?: () => THREE.CanvasTexture; fs: string;
  /** soft (alpha-blended) feathers instead of solid pixels */
  soft: boolean; sparkUp: boolean; spark: (f: number) => number[]; nSpark: number; open: number; reach: number;
}
const AURORA: WingStyle = { id: 'wings_aurora', w: W, h: H, rootY: ROOT_Y, s: S, split: SPLIT, tex: () => wingTexture(), fs: '', soft: false, sparkUp: false, spark: (f) => grad(f), nSpark: 22, open: -0.42, reach: 24 };

// ---- "Emerald Flame Wings" (1.0.5): big fiery feathered wings in lime, green and teal that sweep up and out, embers rising
const EW = 72, EH = 64, EROOT = 54;
const EC = [[0xff, 0xff, 0x9a], [0xe9, 0xff, 0x4a], [0x9c, 0xff, 0x2e], [0x32, 0xe8, 0x4a], [0x1c, 0xc8, 0x8a], [0x5a, 0xf0, 0xe0]];
function egrad(f: number): number[] {
  const x = Math.max(0, Math.min(0.999, f)) * (EC.length - 1), i = Math.floor(x), k = x - i;
  return EC[i].map((v, j) => v + (EC[i + 1][j] - v) * k);
}
let eTex: THREE.CanvasTexture | null = null, eGlow: THREE.CanvasTexture | null = null, eCanvas: HTMLCanvasElement | null = null, eGlowCanvas: HTMLCanvasElement | null = null;
function rnd(seed: number) { let x = seed >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
function emeraldCanvas(): HTMLCanvasElement {
  if (eCanvas) return eCanvas;
  const cv = document.createElement('canvas'); cv.width = EW; cv.height = EH;
  const g = cv.getContext('2d')!;
  const r = rnd(7331);
  const rx = 1.5, ry = EROOT;
  const rgb = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const feather = (ang: number, len: number, w0: number, bend: number, alpha: number, shift: number) => {
    let x = rx, y = ry, a = ang;
    const steps = Math.ceil(len / 0.7);
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      a -= bend / steps; // tips curl outwards and down a little, like flames blown back
      x += Math.cos(a) * 0.7; y -= Math.sin(a) * 0.7;
      const wd = Math.max(0.45, w0 * (1 - f * 0.85));
      g.fillStyle = rgb(egrad(Math.min(1, f * 0.95 + shift)), alpha * (f < 0.08 ? f / 0.08 : 1) * (1 - f * 0.25));
      g.fillRect(x - wd / 2, y - wd / 2, wd, wd);
    }
  };
  // long primaries fanning from almost horizontal to steeply up, longest in the middle-top
  const N = 46;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const ang = -0.12 + t * 1.32 + (r() - 0.5) * 0.05;
    const len = 26 + 50 * Math.sin(Math.PI * Math.pow(t, 0.75) * 0.95) * (0.85 + r() * 0.2);
    feather(ang, len, 2.6, 0.35 + r() * 0.25, 0.9, t * 0.12);
  }
  // thin wisps over them for the fiery look
  for (let i = 0; i < 70; i++) {
    const t = r();
    feather(-0.1 + t * 1.3, 18 + r() * 52 * Math.sin(Math.PI * Math.pow(t, 0.75)), 1.1, 0.5 + r() * 0.5, 0.55, 0.15 + r() * 0.2);
  }
  // short bright coverts at the root
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    feather(0.05 + t * 1.1, 8 + r() * 10, 3.2, 0.2, 0.95, -0.05);
  }
  // pixel-art crispness: quantise alpha (a few steps) so it still looks blocky up close
  const img = g.getImageData(0, 0, EW, EH);
  for (let o = 3; o < img.data.length; o += 4) { const a = img.data[o]; img.data[o] = a < 40 ? 0 : a < 110 ? 120 : a < 190 ? 200 : 255; }
  g.putImageData(img, 0, 0);
  return (eCanvas = cv);
}
function emeraldGlowCanvas(): HTMLCanvasElement {
  if (eGlowCanvas) return eGlowCanvas;
  const cv = document.createElement('canvas'); cv.width = EW; cv.height = EH;
  const g = cv.getContext('2d')!;
  g.filter = 'blur(2.2px)';
  g.drawImage(emeraldCanvas(), 0, 0);
  g.filter = 'none';
  g.globalAlpha = 0.6; g.drawImage(emeraldCanvas(), 0, 0);
  return (eGlowCanvas = cv);
}
function canvasTex(cv: HTMLCanvasElement, nearest: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
  return t;
}
const EMERALD_FS = `uniform sampler2D map; uniform float time; uniform float amp; varying vec2 vUv;
void main(){
  vec4 t = texture2D(map, vUv); if (t.a < 0.02) discard;
  float flick = 0.55 + 0.25 * sin(time * 7.0 + vUv.y * 18.0 + vUv.x * 6.0) + 0.2 * sin(time * 11.0 - vUv.x * 23.0);
  float d = fract(vUv.x * 0.7 - vUv.y * 0.6 - time * 0.5);
  float band = smoothstep(0.0, 0.1, d) * (1.0 - smoothstep(0.1, 0.32, d));
  gl_FragColor = vec4(t.rgb * t.a * (flick * 0.75 + band * 0.9) * amp, 1.0);
}`;
export const EMERALD: WingStyle = {
  id: 'wings_emerald', w: EW, h: EH, rootY: EROOT, s: 0.36, split: 26,
  tex: () => (eTex ??= canvasTex(emeraldCanvas(), true)), glow: () => (eGlow ??= canvasTex(emeraldGlowCanvas(), false)),
  fs: EMERALD_FS, soft: true, sparkUp: true, spark: (f) => egrad(f), nSpark: 34, open: -0.36, reach: 22,
};

// ---- 1.0.9 "Phoenix Wings": huge wings of living fire - crimson at the root, orange, gold and white-hot tips; the fire
// runs along the feathers, embers and sparks rise all the time. The most expensive wings of the shop.
const PW = 80, PH = 70, PROOT = 60;
const PC = [[0xff, 0xec, 0x9a], [0xff, 0xbe, 0x3a], [0xff, 0x86, 0x1c], [0xf2, 0x4e, 0x16], [0xc8, 0x1c, 0x22], [0x80, 0x0a, 0x2a]];
function pgrad(f: number): number[] {
  // tips are white-hot: reverse the gradient (root = deep red, tip = white)
  const x = (1 - Math.max(0, Math.min(0.999, f))) * (PC.length - 1), i = Math.min(PC.length - 2, Math.floor(x)), k = x - i;
  return PC[i].map((v, j) => v + (PC[i + 1][j] - v) * k);
}
let pTex: THREE.CanvasTexture | null = null, pGlow: THREE.CanvasTexture | null = null, pCanvas: HTMLCanvasElement | null = null, pGlowCanvas: HTMLCanvasElement | null = null;
function phoenixCanvas(): HTMLCanvasElement {
  if (pCanvas) return pCanvas;
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const g = cv.getContext('2d')!;
  const r = rnd(9091);
  const rx = 1.5, ry = PROOT;
  const rgb = (c: number[], a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const feather = (ang: number, len: number, w0: number, bend: number, alpha: number, shift: number) => {
    let x = rx, y = ry, a = ang;
    const steps = Math.ceil(len / 0.7);
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      a -= bend / steps;
      x += Math.cos(a) * 0.7; y -= Math.sin(a) * 0.7;
      const wd = Math.max(0.45, w0 * (1 - f * 0.8));
      g.fillStyle = rgb(pgrad(Math.min(1, f * 0.95 + shift)), alpha * (f < 0.06 ? f / 0.06 : 1) * (1 - f * 0.2));
      g.fillRect(x - wd / 2, y - wd / 2, wd, wd);
    }
  };
  // long sweeping primaries: they rise high and curl back at the tips like a phoenix tail
  const N = 54;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const ang = -0.28 + t * 1.5 + (r() - 0.5) * 0.05;
    const len = 30 + 56 * Math.sin(Math.PI * Math.pow(t, 0.7) * 0.92) * (0.85 + r() * 0.2);
    feather(ang, len, 3, 0.55 + r() * 0.3, 0.92, t * 0.08);
  }
  // flame tongues licking out of the feathers
  for (let i = 0; i < 90; i++) {
    const t = r();
    feather(-0.25 + t * 1.5, 14 + r() * 60 * Math.sin(Math.PI * Math.pow(t, 0.7)), 1.2, 0.7 + r() * 0.7, 0.6, 0.12 + r() * 0.25);
  }
  // a crest of short glowing coverts and three long trailing "tail" plumes hanging down
  for (let i = 0; i < 30; i++) { const t = i / 29; feather(0.0 + t * 1.2, 9 + r() * 11, 3.4, 0.2, 0.95, 0.0); }
  for (let i = 0; i < 3; i++) feather(-0.55 - i * 0.12, 26 + i * 6, 2.2, -0.6, 0.85, 0.05);
  const img = g.getImageData(0, 0, PW, PH);
  for (let o = 3; o < img.data.length; o += 4) { const a = img.data[o]; img.data[o] = a < 40 ? 0 : a < 110 ? 120 : a < 190 ? 200 : 255; }
  g.putImageData(img, 0, 0);
  return (pCanvas = cv);
}
function phoenixGlowCanvas(): HTMLCanvasElement {
  if (pGlowCanvas) return pGlowCanvas;
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const g = cv.getContext('2d')!;
  g.filter = 'blur(2.6px)';
  g.drawImage(phoenixCanvas(), 0, 0);
  g.filter = 'none';
  g.globalAlpha = 0.65; g.drawImage(phoenixCanvas(), 0, 0);
  return (pGlowCanvas = cv);
}
const PHOENIX_FS = `uniform sampler2D map; uniform float time; uniform float amp; varying vec2 vUv;
void main(){
  vec4 t = texture2D(map, vUv); if (t.a < 0.02) discard;
  float flick = 0.6 + 0.25 * sin(time * 9.0 + vUv.y * 22.0 + vUv.x * 7.0) + 0.2 * sin(time * 13.0 - vUv.x * 27.0);
  float d = fract(vUv.x * 0.8 - vUv.y * 0.5 - time * 0.7);
  float band = smoothstep(0.0, 0.08, d) * (1.0 - smoothstep(0.08, 0.26, d));
  vec3 hot = mix(t.rgb, vec3(1.0, 0.85, 0.45), band * 0.45);
  gl_FragColor = vec4(hot * t.a * (flick * 0.6 + band * 0.8) * amp, 1.0);
}`;
export const PHOENIX: WingStyle = {
  id: 'wings_phoenix', w: PW, h: PH, rootY: PROOT, s: 0.36, split: 28,
  tex: () => (pTex ??= canvasTex(phoenixCanvas(), true)), glow: () => (pGlow ??= canvasTex(phoenixGlowCanvas(), false)),
  fs: PHOENIX_FS, soft: true, sparkUp: true, spark: (f) => pgrad(1 - f * 0.8), nSpark: 52, open: -0.32, reach: 24,
};

// ---- 1.0.9 Halloween "Wings of the Pumpkin Night": huge bat wings - a deep purple membrane with glowing orange veins and
// rim, tattered tips; light pulses from the root to the tips, orange and violet embers rise. The most expensive Halloween item.
const BW_ = 84, BH_ = 72, BROOT = 30;
let bTex: THREE.CanvasTexture | null = null, bGlow: THREE.CanvasTexture | null = null, bCanvas: HTMLCanvasElement | null = null, bGlowCanvas: HTMLCanvasElement | null = null;
const BAT = { R: [1, 30], E: [22, 13], W: [40, 7], F: [[83, 1], [81, 29], [67, 53], [45, 66]], B: [1, 60] } as const;
function batShape(g: CanvasRenderingContext2D) {
  const [R, E, W, F, B] = [BAT.R, BAT.E, BAT.W, BAT.F, BAT.B];
  const scal = (a: readonly number[], b: readonly number[]) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; g.quadraticCurveTo(mx + (W[0] - mx) * 0.38, my + (W[1] - my) * 0.38, b[0], b[1]); };
  g.beginPath(); g.moveTo(R[0], R[1]); g.lineTo(E[0], E[1]); g.lineTo(W[0], W[1]); g.lineTo(F[0][0], F[0][1]);
  scal(F[0], F[1]); scal(F[1], F[2]); scal(F[2], F[3]); scal(F[3], B); g.closePath();
}
function batBones(g: CanvasRenderingContext2D, w: number, col: string) {
  const [R, E, W, F] = [BAT.R, BAT.E, BAT.W, BAT.F];
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(R[0], R[1]); g.lineTo(E[0], E[1]); g.lineTo(W[0], W[1]); g.stroke();
  for (const f of F) { g.beginPath(); g.moveTo(W[0], W[1]); g.quadraticCurveTo((W[0] + f[0]) / 2, (W[1] + f[1]) / 2 - 3, f[0], f[1]); g.stroke(); }
}
function batCanvas(): HTMLCanvasElement {
  if (bCanvas) return bCanvas;
  const cv = document.createElement('canvas'); cv.width = BW_; cv.height = BH_;
  const g = cv.getContext('2d')!;
  // membrane
  const gr = g.createRadialGradient(BAT.W[0], BAT.W[1], 2, BAT.W[0], BAT.W[1], 80);
  gr.addColorStop(0, '#6a2a9c'); gr.addColorStop(0.45, '#3f1468'); gr.addColorStop(1, '#1c0630');
  batShape(g); g.fillStyle = gr; g.fill();
  // thin veins over the membrane
  const r = rnd(4242);
  g.strokeStyle = 'rgba(255,140,40,0.55)'; g.lineWidth = 0.8;
  for (let i = 0; i < 16; i++) {
    const f = BAT.F[i % 4], k = 0.3 + r() * 0.5, x0 = BAT.W[0] + (f[0] - BAT.W[0]) * k, y0 = BAT.W[1] + (f[1] - BAT.W[1]) * k;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (r() - 0.3) * 14, y0 + 6 + r() * 12); g.stroke();
  }
  // glowing rim along the scalloped edge
  g.save(); batShape(g); g.clip(); g.strokeStyle = 'rgba(255,122,26,0.9)'; g.lineWidth = 3; batShape(g); g.stroke(); g.restore();
  // bones: dark with a hot orange core
  batBones(g, 3.2, '#12061c'); batBones(g, 1.1, '#ff9a2a');
  // claws at the wrist and the elbow
  g.fillStyle = '#efe6d0'; g.fillRect(BAT.W[0] - 1, BAT.W[1] - 4, 2, 3); g.fillRect(BAT.E[0] - 1, BAT.E[1] - 3, 2, 2);
  // tattered holes near the tips
  g.globalCompositeOperation = 'destination-out';
  for (const [x, y, s] of [[70, 40, 2.2], [56, 58, 1.8], [77, 18, 1.6], [34, 62, 1.6]]) { g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  const img = g.getImageData(0, 0, BW_, BH_);
  for (let o = 3; o < img.data.length; o += 4) { const a = img.data[o]; img.data[o] = a < 50 ? 0 : a < 140 ? 170 : 255; }
  g.putImageData(img, 0, 0);
  return (bCanvas = cv);
}
function batGlowCanvas(): HTMLCanvasElement {
  if (bGlowCanvas) return bGlowCanvas;
  const cv = document.createElement('canvas'); cv.width = BW_; cv.height = BH_;
  const g = cv.getContext('2d')!;
  // only the glowing parts: veins and the rim
  const lines = document.createElement('canvas'); lines.width = BW_; lines.height = BH_;
  const l = lines.getContext('2d')!;
  l.save(); batShape(l); l.clip(); l.strokeStyle = '#ff7a1a'; l.lineWidth = 3.5; batShape(l); l.stroke(); l.restore();
  batBones(l, 2.2, '#ffa040');
  l.fillStyle = 'rgba(170,80,255,0.35)'; batShape(l); l.fill();
  g.filter = 'blur(2.4px)'; g.drawImage(lines, 0, 0); g.filter = 'none';
  g.globalAlpha = 0.7; g.drawImage(lines, 0, 0);
  return (bGlowCanvas = cv);
}
const BAT_FS = `uniform sampler2D map; uniform float time; uniform float amp; varying vec2 vUv;
void main(){
  vec4 t = texture2D(map, vUv); if (t.a < 0.02) discard;
  float wave = 0.5 + 0.5 * sin(vUv.x * 12.0 - time * 3.5);
  float flick = 0.75 + 0.25 * sin(time * 9.0 + vUv.y * 17.0);
  vec3 c = mix(t.rgb, vec3(0.75, 0.35, 1.0), 0.25 + 0.25 * sin(time * 1.3));
  gl_FragColor = vec4(c * t.a * (0.35 + wave * 0.9) * flick * amp, 1.0);
}`;
const BATC = [[0xff, 0xd0, 0x6a], [0xff, 0x8a, 0x1a], [0xe0, 0x5a, 0x18], [0xb0, 0x5c, 0xff], [0x7a, 0x2a, 0xd0]];
function bgrad(f: number): number[] { const x = Math.max(0, Math.min(0.999, f)) * (BATC.length - 1), i = Math.floor(x), k = x - i; return BATC[i].map((v, j) => v + (BATC[i + 1][j] - v) * k); }
export const BATWINGS: WingStyle = {
  id: 'hw_wings', w: BW_, h: BH_, rootY: BROOT, s: 0.36, split: 30,
  tex: () => (bTex ??= canvasTex(batCanvas(), true)), glow: () => (bGlow ??= canvasTex(batGlowCanvas(), false)),
  fs: BAT_FS, soft: true, sparkUp: true, spark: (f) => bgrad(f), nSpark: 46, open: -0.3, reach: 22,
};
export const WING_STYLES: Record<string, WingStyle> = { wings_aurora: AURORA, wings_emerald: EMERALD, wings_phoenix: PHOENIX, hw_wings: BATWINGS };

const SHIMMER_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SHIMMER_FS = `uniform sampler2D map; uniform float time; uniform float amp; varying vec2 vUv;
vec3 hue(float h){ return clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); }
void main(){
  vec4 t = texture2D(map, vUv); if (t.a < 0.5) discard;
  float d = fract(vUv.x * 0.9 + vUv.y * 0.35 - time * 0.42);
  float band = smoothstep(0.0, 0.12, d) * (1.0 - smoothstep(0.12, 0.3, d));
  float pulse = 0.18 + 0.1 * sin(time * 2.3 + vUv.x * 9.0);
  vec3 c = mix(vec3(0.6,0.95,1.0), hue(fract(time*0.07 + vUv.x*0.5)), 0.55);
  gl_FragColor = vec4(c * (band * 0.85 + pulse) * amp, 1.0);
}`;

let sparkTex: THREE.CanvasTexture | null = null;
function sparkTexture() {
  if (sparkTex) return sparkTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 8;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(3, 0, 2, 8); g.fillRect(0, 3, 8, 2);
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(2, 2, 4, 4);
  sparkTex = new THREE.CanvasTexture(cv); sparkTex.magFilter = sparkTex.minFilter = THREE.NearestFilter;
  return sparkTex;
}


export class Wings {
  /** attach to the humanoid's body mesh (pixel units) */
  readonly group = new THREE.Group();
  private sides: { inner: THREE.Group; outer: THREE.Group }[] = [];
  private mat: THREE.MeshBasicMaterial;
  private shimmer: THREE.ShaderMaterial;
  private t = Math.random() * 10;
  private amp = 0.25;
  private gust = 0;
  private sparks: THREE.Points;
  private sp: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }[] = [];
  private st: WingStyle;
  private nSpark: number;
  constructor(style: WingStyle = AURORA) {
    const st = (this.st = style);
    this.nSpark = st.nSpark;
    const tex = st.tex();
    this.mat = st.soft
      ? new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, alphaTest: 0.05, transparent: true, depthWrite: false })
      : new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, alphaTest: 0.5, transparent: false });
    this.shimmer = new THREE.ShaderMaterial({
      uniforms: { map: { value: st.glow ? st.glow() : tex }, time: { value: 0 }, amp: { value: 1 } },
      vertexShader: SHIMMER_VS, fragmentShader: st.fs || SHIMMER_FS,
      side: THREE.DoubleSide, transparent: true, depthWrite: false,
      // 1.0.9: add light to the colour only - the shader writes alpha 1, and with plain additive blending that made the
      // faint wing edges opaque black on the transparent main-menu canvas
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    const gIn = segment(0, st.split, st), gOut = segment(st.split, st.w, st);
    for (const side of [1, -1]) {
      const holder = new THREE.Group();
      holder.scale.x = side; // +1: character's right wing (-x), -1: mirrored left wing
      holder.position.x = -side * 1.2;
      const inner = new THREE.Group();
      const outer = new THREE.Group();
      outer.position.x = -st.split * st.s;
      for (const [grp, geo] of [[inner, gIn], [outer, gOut]] as const) {
        grp.add(new THREE.Mesh(geo, this.mat));
        const sh = new THREE.Mesh(geo, this.shimmer); sh.position.z = -0.05; sh.renderOrder = 2; grp.add(sh);
        if (st.soft) (grp.children[0] as THREE.Mesh).renderOrder = 1;
      }
      inner.add(outer);
      holder.add(inner);
      this.group.add(holder);
      this.sides.push({ inner, outer });
    }
    // sparkles (body space)
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.nSpark * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.nSpark * 3), 3));
    this.sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, map: sparkTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    for (let i = 0; i < this.nSpark; i++) this.sp.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: -Math.random() * 2 });
  }

  /** speed: horizontal speed (blocks/s); air: in the air / falling; bright: world light */
  update(dt: number, speed = 0, air = false, bright?: THREE.Color) {
    this.t += dt;
    // occasional big flap while standing ("alive")
    if (this.gust <= 0 && Math.random() < dt * 0.12) this.gust = 1;
    this.gust = Math.max(0, this.gust - dt * 0.7);
    const want = air ? 1 : Math.min(0.8, 0.22 + speed * 0.12) + this.gust * 0.6;
    this.amp += (want - this.amp) * Math.min(1, dt * 3);
    const f = 2.1 + this.amp * 5.5; // flap speed
    const ph = this.t * f;
    const open = this.st.open - (1 - this.amp) * 0.25; // folded back a bit more while idle
    for (const s of this.sides) {
      s.inner.rotation.set(0, open + Math.sin(ph) * 0.42 * this.amp - 0.05 * Math.sin(this.t * 1.3), 0.08 + Math.sin(ph) * 0.22 * this.amp);
      s.outer.rotation.set(0, -0.22 + Math.sin(ph - 0.9) * 0.55 * this.amp, Math.sin(ph - 0.7) * 0.18 * this.amp);
    }
    this.shimmer.uniforms.time.value = this.t;
    const b = bright ? Math.max(0.55, (bright.r + bright.g + bright.b) / 3) : 1;
    this.mat.color.setScalar(b);
    this.shimmer.uniforms.amp.value = 0.6 + 0.4 * b;
    // sparkles fall from the wing edges
    const pos = this.sparks.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.sparks.geometry.attributes.color as THREE.BufferAttribute;
    const up = this.st.sparkUp;
    for (let i = 0; i < this.nSpark; i++) {
      const p = this.sp[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.life > -0.05 || Math.random() < dt * 6) {
          const side = Math.random() < 0.5 ? 1 : -1, r = 4 + Math.random() * this.st.reach;
          if (up) { // embers rise off the feathers like sparks from a fire
            p.x = -side * r; p.y = -2 + Math.random() * (r * 0.8); p.z = -2 - r * 0.35;
            p.vx = -side * (0.5 + Math.random() * 2); p.vy = 3 + Math.random() * 5; p.vz = -Math.random() * 1.5;
          } else {
            p.x = -side * r; p.y = -2 - Math.random() * 12; p.z = -2 - r * 0.45;
            p.vx = (Math.random() - 0.5) * 3; p.vy = -2 - Math.random() * 4; p.vz = -Math.random() * 2;
          }
          p.life = 0.8 + Math.random() * 0.9;
        } else { pos.setXYZ(i, 0, -999, 0); continue; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      pos.setXYZ(i, p.x, p.y, p.z);
      const a = Math.min(1, p.life * 1.6) * (0.6 + 0.4 * Math.sin(this.t * 20 + i));
      const c = this.st.spark(((i * 0.137 + this.t * 0.1) % 1));
      col.setXYZ(i, c[0] / 255 * a, c[1] / 255 * a, c[2] / 255 * a);
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }

  dispose() {
    this.mat.dispose(); this.shimmer.dispose();
    this.sparks.geometry.dispose(); (this.sparks.material as THREE.Material).dispose();
  }
}

/** puts wings on a humanoid body (pixel units: body centre at 18, back at z = -2) */
export function attachWings(body: THREE.Object3D, w: Wings) {
  w.group.position.set(0, 3.5, -2.4);
  body.add(w.group);
}

/** shop card icon: both wings side by side */
export function drawWingsIcon(cv: HTMLCanvasElement, style: WingStyle = AURORA) {
  const src = style.tex().image as HTMLCanvasElement;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  const k = Math.min(cv.width / (style.w * 2 + 4), cv.height / style.h);
  const w = style.w * k, h = style.h * k, cx = cv.width / 2, y = (cv.height - h) / 2;
  const glow = style.glow ? (style.glow().image as HTMLCanvasElement) : null;
  for (const sx of [1, -1]) {
    g.save(); g.translate(cx + sx * 2 * k, y); g.scale(sx, 1);
    if (glow) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.imageSmoothingEnabled = true; g.drawImage(glow, 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; }
    g.drawImage(src, 0, 0, w, h);
    g.restore();
  }
}
