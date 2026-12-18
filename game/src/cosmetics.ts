import { drawJoinIcon } from './joinfx';
import { drawHwSkinIcon, isHwSkin } from './hwskins';
// Shop cosmetics (1.0.4): wings (back), halo (head), star circle (feet), fireflies (aura). One set per player model.
import * as THREE from 'three';
import type { Humanoid } from './models';
import { Wings, attachWings, drawWingsIcon, EMERALD, PHOENIX, BATWINGS } from './wings';
import { drawPix } from './pixicons';
import { makeHw, drawHwIcon, HW_HEAD, HW_NECK, FR_HEAD, FR_NECK } from './hwcos';
import { Mantle, drawMantleIcon } from './mantle';
import { GIRL_WEAR, makeGirlWear, isGirlWear, isHair, hasHood, drawGirlWearIcon, drawNickIcon } from './girlwear';

export interface CosFx { group: THREE.Group; update(dt: number, speed: number, air: boolean, bright?: THREE.Color): void; dispose(): void }
export type Slot = 'back' | 'head' | 'neck' | 'feet' | 'aura' | 'arm' | 'shoulder' | 'outfit' | 'hair';
export const SLOTS: Slot[] = ['back', 'head', 'neck', 'feet', 'aura', 'arm', 'shoulder', 'outfit', 'hair'];

const lum = (b?: THREE.Color) => (b ? Math.max(0.6, (b.r + b.g + b.b) / 3) : 1);

// ------------------------------------------------------------------ halo
function glowTex(inner: number, outer: number, rgb: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, inner * 32, 32, 32, outer * 32);
  gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.45, `rgba(${rgb},0.9)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
class Halo implements CosFx {
  readonly group = new THREE.Group();
  private ring = new THREE.Group();
  private mats: THREE.MeshBasicMaterial[] = [];
  private glow: THREE.MeshBasicMaterial;
  private t = Math.random() * 10;
  constructor() {
    const N = 22, R = 4.6;
    const geo = new THREE.BoxGeometry(1.5, 0.9, 1.1);
    const cols = [0xfff4b0, 0xffd54a, 0xffb52e];
    for (let i = 0; i < N; i++) {
      const m = new THREE.MeshBasicMaterial({ color: cols[i % 3] });
      this.mats.push(m);
      const b = new THREE.Mesh(geo, m);
      const a = (i / N) * Math.PI * 2;
      b.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      b.rotation.y = -a;
      this.ring.add(b);
    }
    this.glow = new THREE.MeshBasicMaterial({ map: glowTex(0.5, 1, '255,214,90'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), this.glow);
    gp.rotation.x = -Math.PI / 2;
    this.ring.add(gp);
    this.group.add(this.ring);
  }
  update(dt: number, speed: number, _air: boolean, bright?: THREE.Color) {
    this.t += dt;
    this.ring.position.y = Math.sin(this.t * 2) * 0.5;
    this.ring.rotation.set(0.12 + Math.sin(this.t * 1.3) * 0.05 - Math.min(speed, 6) * 0.03, this.t * 0.9, Math.sin(this.t * 0.9) * 0.06);
    const b = lum(bright);
    const shine = (this.t * 1.6) % (Math.PI * 2);
    this.mats.forEach((m, i) => {
      const a = (i / this.mats.length) * Math.PI * 2;
      const d = Math.cos(a - shine);
      const k = (0.85 + Math.max(0, d) ** 8 * 0.6) * b;
      m.color.setHex([0xfff4b0, 0xffd54a, 0xffb52e][i % 3]).multiplyScalar(k);
    });
    this.glow.opacity = 0.55 + Math.sin(this.t * 3) * 0.2;
  }
  dispose() { this.mats.forEach((m) => m.dispose()); this.glow.map?.dispose(); this.glow.dispose(); }
}

// ------------------------------------------------------------------ star circle under the feet
let runeCache: THREE.CanvasTexture | null = null;
function runeTexture(): THREE.CanvasTexture {
  if (runeCache) return runeCache;
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  const px = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const ring = (r: number, c: string) => { for (let a = 0; a < 720; a++) { const t = (a / 720) * Math.PI * 2; px(32 + Math.cos(t) * r - 0.5, 32 + Math.sin(t) * r - 0.5, c); } };
  ring(30, '#bff3ff'); ring(29, '#6fd8ff'); ring(22, '#a98bff'); ring(12, '#6fd8ff');
  // 8-pointed star between the rings
  const pts: [number, number][] = [];
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; pts.push([32 + Math.cos(t) * 22, 32 + Math.sin(t) * 22]); }
  for (let i = 0; i < 8; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 3) % 8];
    const n = 60; for (let k = 0; k <= n; k++) px(x0 + (x1 - x0) * k / n - 0.5, y0 + (y1 - y0) * k / n - 0.5, '#d9c9ff');
  }
  // little runes on the outer band
  const glyphs = ['010111010', '101010101', '111101111', '011110011', '110011110', '010101111', '111010010', '100111001'];
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2 + 0.2, cx = 32 + Math.cos(t) * 25.8, cy = 32 + Math.sin(t) * 25.8, gl = glyphs[i % 8];
    for (let k = 0; k < 9; k++) if (gl[k] === '1') px(cx - 1.5 + (k % 3), cy - 1.5 + Math.floor(k / 3), i % 2 ? '#ffffff' : '#9fe8ff');
  }
  runeCache = new THREE.CanvasTexture(cv);
  runeCache.magFilter = runeCache.minFilter = THREE.NearestFilter;
  runeCache.generateMipmaps = false;
  return runeCache;
}
let dotTex: THREE.CanvasTexture | null = null;
function dotTexture() {
  if (dotTex) return dotTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 4;
  const g = cv.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(1, 0, 2, 4); g.fillRect(0, 1, 4, 2);
  dotTex = new THREE.CanvasTexture(cv); dotTex.magFilter = dotTex.minFilter = THREE.NearestFilter;
  return dotTex;
}
const N_MOTE = 26;
class StarCircle implements CosFx {
  readonly group = new THREE.Group();
  private outer: THREE.Mesh;
  private inner: THREE.Mesh;
  private matO: THREE.MeshBasicMaterial;
  private matI: THREE.MeshBasicMaterial;
  private motes: THREE.Points;
  private m: { a: number; r: number; y: number; v: number; life: number }[] = [];
  private t = Math.random() * 10;
  constructor() {
    const tex = runeTexture();
    const mk = () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0xffffff });
    this.matO = mk(); this.matI = mk();
    this.outer = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), this.matO);
    this.inner = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), this.matI);
    for (const p of [this.outer, this.inner]) { p.rotation.x = -Math.PI / 2; p.renderOrder = 3; this.group.add(p); }
    this.outer.position.y = 0.03; this.inner.position.y = 0.045;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_MOTE * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N_MOTE * 3), 3));
    this.motes = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.06, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.frustumCulled = false;
    this.group.add(this.motes);
    for (let i = 0; i < N_MOTE; i++) this.m.push({ a: 0, r: 0, y: 0, v: 0, life: -Math.random() * 1.5 });
  }
  update(dt: number, speed: number, air: boolean, bright?: THREE.Color) {
    this.t += dt;
    this.outer.rotation.z = this.t * 0.6;
    this.inner.rotation.z = -this.t * 1.1;
    const pulse = 0.75 + Math.sin(this.t * 2.6) * 0.25;
    const b = lum(bright);
    this.matO.color.setRGB(0.55 * pulse * b, 0.85 * pulse * b, 1 * pulse * b);
    this.matI.color.setRGB(0.85 * b, 0.7 * b, 1 * b).multiplyScalar(0.7 + 0.3 * Math.sin(this.t * 4));
    const sc = 1 + Math.sin(this.t * 2.6) * 0.04 + (air ? -0.15 : 0);
    this.outer.scale.setScalar(sc);
    const pos = this.motes.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.motes.geometry.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < N_MOTE; i++) {
      const p = this.m[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.life > -0.05 || Math.random() < dt * (4 + speed)) { p.a = Math.random() * Math.PI * 2; p.r = 0.3 + Math.random() * 0.42; p.y = 0.05; p.v = 0.4 + Math.random() * 0.7; p.life = 1 + Math.random() * 1.2; }
        else { pos.setXYZ(i, 0, -999, 0); continue; }
      }
      p.y += p.v * dt; p.a += dt * 0.8;
      pos.setXYZ(i, Math.cos(p.a) * p.r, p.y, Math.sin(p.a) * p.r);
      const k = Math.min(1, p.life) * (0.6 + 0.4 * Math.sin(this.t * 15 + i));
      if (i % 3 === 0) col.setXYZ(i, 0.85 * k, 0.7 * k, 1 * k); else col.setXYZ(i, 0.5 * k, 0.9 * k, 1 * k);
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }
  dispose() { this.matO.dispose(); this.matI.dispose(); this.motes.geometry.dispose(); (this.motes.material as THREE.Material).dispose(); }
}

// ------------------------------------------------------------------ fireflies (cheap aura)
class Fireflies implements CosFx {
  readonly group = new THREE.Group();
  private flies: { core: THREE.Sprite; glow: THREE.Sprite; trail: THREE.Sprite[]; hist: THREE.Vector3[]; r: number; h: number; sp: number; ph: number }[] = [];
  private mats: THREE.SpriteMaterial[] = [];
  private t = Math.random() * 10;
  constructor() {
    const glowT = glowTex(0, 1, '210,255,120');
    const mk = (c: number, op: number) => { const m = new THREE.SpriteMaterial({ map: glowT, color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }); this.mats.push(m); return m; };
    const cols = [0xd8ff7a, 0xfff07a, 0x9affc8];
    for (let i = 0; i < 3; i++) {
      const glow = new THREE.Sprite(mk(cols[i], 0.75)); glow.scale.setScalar(0.32);
      const core = new THREE.Sprite(mk(0xffffff, 1)); core.scale.setScalar(0.09);
      const trail: THREE.Sprite[] = [];
      for (let k = 0; k < 5; k++) { const tr = new THREE.Sprite(mk(cols[i], 0.4 * (1 - k / 5))); tr.scale.setScalar(0.08 * (1 - k / 7)); trail.push(tr); this.group.add(tr); }
      this.group.add(glow, core);
      this.flies.push({ core, glow, trail, hist: [], r: 0.55 + i * 0.09, h: 0.7 + i * 0.4, sp: (i % 2 ? -1 : 1) * (1.3 + i * 0.35), ph: (i / 3) * Math.PI * 2 });
    }
  }
  update(dt: number, speed: number, _air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = bright ? Math.max(0.75, lum(bright)) : 1;
    for (const f of this.flies) {
      const a = f.ph + this.t * f.sp * (1 + Math.min(speed, 6) * 0.08);
      const x = Math.cos(a) * f.r + Math.sin(this.t * 2.3 + f.ph) * 0.06;
      const z = Math.sin(a) * f.r;
      const y = f.h + Math.sin(this.t * 1.7 + f.ph * 2) * 0.22;
      f.core.position.set(x, y, z); f.glow.position.set(x, y, z);
      const blink = 0.55 + 0.45 * Math.max(0, Math.sin(this.t * 3.1 + f.ph * 3)) ** 0.5;
      (f.glow.material as THREE.SpriteMaterial).opacity = 0.75 * blink * b;
      f.glow.scale.setScalar(0.26 + 0.1 * blink);
      f.hist.unshift(new THREE.Vector3(x, y, z)); if (f.hist.length > 16) f.hist.pop();
      f.trail.forEach((tr, k) => { const h = f.hist[Math.min(f.hist.length - 1, (k + 1) * 3)]; if (h) tr.position.copy(h); });
    }
  }
  dispose() { this.mats.forEach((m) => m.dispose()); }
}


// ------------------------------------------------------------------ emerald crown (1.0.8)
const GOLD = [0xfff1a0, 0xffd54a, 0xe8a91c, 0xb87a10];
let sparkCache: THREE.CanvasTexture | null = null;
/** 4-pointed star sparkle */
function sparkTex(): THREE.CanvasTexture {
  if (sparkCache) return sparkCache;
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 9); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#fff';
  for (let i = 0; i < 16; i++) { const w = Math.max(1, 3 - Math.floor(i / 3)); g.fillRect(16 - w / 2, 16 - i, w, 1); g.fillRect(16 - w / 2, 15 + i, w, 1); g.fillRect(16 - i, 16 - w / 2, 1, w); g.fillRect(15 + i, 16 - w / 2, 1, w); }
  return (sparkCache = new THREE.CanvasTexture(cv));
}
class Crown implements CosFx {
  readonly group = new THREE.Group();
  private gold: { m: THREE.MeshBasicMaterial; a: number; c: number }[] = [];
  private gems: { m: THREE.MeshBasicMaterial; base: number; ph: number }[] = [];
  private glows: { s: THREE.Sprite; ph: number; k: number }[] = [];
  private sparks: { s: THREE.Sprite; t: number; at: THREE.Vector3[] }[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private t = Math.random() * 10;
  constructor() {
    const H = 4.95; // half size of the band (the head is 8 wide, the hat layer 9)
    const box = (w: number, h: number, d: number) => { const g = new THREE.BoxGeometry(w, h, d); this.geos.push(g); return g; };
    const glowT = glowTex(0, 1, '90,255,150');
    const goldM = (c: number, a: number) => { const m = new THREE.MeshBasicMaterial({ color: GOLD[c] }); this.gold.push({ m, a, c }); return m; };
    const gemM = (base: number, ph: number) => { const m = new THREE.MeshBasicMaterial({ color: base }); this.gems.push({ m, base, ph }); return m; };
    const glow = (x: number, y: number, z: number, k: number, ph: number, parent: THREE.Object3D) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0x7dffb0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.position.set(x, y, z); s.scale.setScalar(k); parent.add(s); this.glows.push({ s, ph, k });
    };
    const sparkAt: THREE.Vector3[] = [];
    // four sides, built along +z (front) then turned around the head
    for (let side = 0; side < 4; side++) {
      const sg = new THREE.Group(); sg.rotation.y = (side * Math.PI) / 2;
      const ang = (side * Math.PI) / 2;
      // band: 7 segments so a gleam can run around it
      const N = 7, sw = (H * 2) / N;
      for (let i = 0; i < N; i++) {
        const x = -H + sw * (i + 0.5);
        const a = Math.atan2(x, H) + ang;
        const seg = new THREE.Mesh(box(sw + 0.02, 2.2, 0.7), goldM(1, a)); seg.position.set(x, 8.3, H); sg.add(seg);
        const rimB = new THREE.Mesh(box(sw + 0.02, 0.55, 0.95), goldM(3, a)); rimB.position.set(x, 7.15, H); sg.add(rimB);
        const rimT = new THREE.Mesh(box(sw + 0.02, 0.45, 0.9), goldM(0, a)); rimT.position.set(x, 9.45, H); sg.add(rimT);
      }
      // spikes: tall one in the middle, small ones between, corners get a thick post
      const spike = (x: number, tall: boolean) => {
        const a = Math.atan2(x, H) + ang;
        const h1 = tall ? 1.6 : 1.1, h2 = tall ? 1.3 : 0.8;
        const b1 = new THREE.Mesh(box(tall ? 1.7 : 1.2, h1, 0.6), goldM(1, a)); b1.position.set(x, 9.7 + h1 / 2, H); sg.add(b1);
        const b2 = new THREE.Mesh(box(tall ? 0.9 : 0.6, h2, 0.5), goldM(0, a)); b2.position.set(x, 9.7 + h1 + h2 / 2, H); sg.add(b2);
        const top = 9.7 + h1 + h2;
        if (tall) {
          const orb = new THREE.Mesh(box(1, 1, 1), gemM(0x46ff98, side + 0.5)); orb.position.set(x, top + 0.45, H); orb.rotation.set(Math.PI / 4, 0, Math.PI / 4); sg.add(orb);
          glow(x, top + 0.45, H, 3.2, side + 0.5, sg);
          sparkAt.push(new THREE.Vector3(x, top + 0.45, H + 0.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang));
        }
      };
      spike(0, true); spike(-H * 0.55, false); spike(H * 0.55, false);
      const post = new THREE.Mesh(box(1.1, 3.3, 1.1), goldM(2, ang + Math.PI / 4)); post.position.set(H, 9.1, H); sg.add(post);
      const pc = new THREE.Mesh(box(0.8, 0.8, 0.8), gemM(0x2fe07c, side + 2)); pc.position.set(H, 11.1, H); pc.rotation.y = Math.PI / 4; sg.add(pc);
      // emeralds set in the band: a big cut gem in the middle (largest on the front), little ones beside it
      const big = side === 0 ? 2.1 : 1.6;
      const setting = new THREE.Mesh(box(big + 0.7, big + 0.7, 0.5), goldM(3, ang)); setting.position.set(0, 8.3, H + 0.45); setting.rotation.z = Math.PI / 4; sg.add(setting);
      const g1 = new THREE.Mesh(box(big, big, 0.6), gemM(0x1fd46a, side)); g1.position.set(0, 8.3, H + 0.65); g1.rotation.z = Math.PI / 4; sg.add(g1);
      const g1c = new THREE.Mesh(box(big * 0.45, big * 0.45, 0.2), gemM(0xc8ffe0, side + 0.2)); g1c.position.set(-big * 0.12, 8.45, H + 1.0); g1c.rotation.z = Math.PI / 4; sg.add(g1c);
      glow(0, 8.3, H + 1, side === 0 ? 5.2 : 4.2, side, sg);
      sparkAt.push(new THREE.Vector3(-0.3, 8.7, H + 1.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang));
      for (const x of [-H * 0.62, H * 0.62]) {
        const g2 = new THREE.Mesh(box(0.85, 0.85, 0.5), gemM(0x37f08a, side + x)); g2.position.set(x, 8.3, H + 0.5); sg.add(g2);
        glow(x, 8.3, H + 0.8, 2.2, side + x, sg);
      }
      this.group.add(sg);
    }
    // twinkling star glints
    const sm = () => new THREE.SpriteMaterial({ map: sparkTex(), color: 0xeafff2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(sm()); this.group.add(s); this.sparks.push({ s, t: -i * 0.7, at: sparkAt }); }
  }
  update(dt: number, _speed: number, _air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = lum(bright);
    const shine = (this.t * 1.4) % (Math.PI * 2);
    for (const g of this.gold) {
      const d = Math.cos(g.a - shine);
      g.m.color.setHex(GOLD[g.c]).multiplyScalar((0.88 + Math.max(0, d) ** 10 * 0.7) * b);
    }
    for (const g of this.gems) g.m.color.setHex(g.base).multiplyScalar(0.85 + 0.35 * (0.5 + 0.5 * Math.sin(this.t * 2.4 + g.ph * 1.7)));
    for (const g of this.glows) {
      const k = 0.5 + 0.5 * Math.sin(this.t * 2.4 + g.ph * 1.7);
      (g.s.material as THREE.SpriteMaterial).opacity = 0.35 + 0.4 * k;
      g.s.scale.setScalar(g.k * (0.85 + 0.25 * k));
    }
    for (const s of this.sparks) {
      s.t += dt;
      if (s.t > 1.1) { s.t = -Math.random() * 0.8; s.s.position.copy(s.at[(Math.random() * s.at.length) | 0]); }
      const k = s.t < 0 ? 0 : Math.sin((s.t / 1.1) * Math.PI);
      (s.s.material as THREE.SpriteMaterial).opacity = k;
      s.s.scale.setScalar(0.4 + 2.6 * k); s.s.material.rotation = s.t * 1.5;
    }
  }
  dispose() {
    this.geos.forEach((g) => g.dispose());
    this.gold.forEach((g) => g.m.dispose()); this.gems.forEach((g) => g.m.dispose());
    this.glows.forEach((g) => g.s.material.dispose()); this.sparks.forEach((s) => s.s.material.dispose());
  }
}

// ------------------------------------------------------------------ emerald veins on the arm (1.0.8)
/** vein mask for one face of the arm: r = bright core, a = coverage; veins grow from the wrist (bottom) up to the shoulder */
function veinTex(seed: number, gem: boolean): THREE.CanvasTexture {
  const W = 16, H = 48, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const core: [number, number][] = [];
  const grow = (x: number, y: number, len: number, depth: number) => {
    let dx = 0;
    for (let i = 0; i < len && y > 0; i++) {
      core.push([Math.round(x), Math.round(y)]);
      y -= 1; dx += (rnd() - 0.5) * 0.9; dx *= 0.8; x = Math.max(1, Math.min(W - 2, x + dx));
      if (depth < 1 && rnd() < 0.07) grow(x, y, 5 + rnd() * 9, depth + 1);
    }
  };
  if (gem) { // veins burst out of the gem in every direction
    const gx = 8, gy = 33;
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.42 + (rnd() - 0.5) * 0.2; let x = gx, y = gy; for (let i = 0; i < 26; i++) { x += Math.cos(a) * 0.6 + (rnd() - 0.5) * 0.7; y += Math.sin(a) * 0.9; if (x < 1 || x > W - 2 || y < 1) break; core.push([Math.round(x), Math.round(y)]); } }
    for (let k = 0; k < 3; k++) { let x = gx + (k - 1) * 3, y = gy + 3; for (let i = 0; i < 14; i++) { x += (rnd() - 0.5) * 0.8; y += 1; if (y > H - 1) break; core.push([Math.round(x), Math.round(y)]); } }
  } else {
    grow(3 + rnd() * 3, H - 1, 38 + rnd() * 10, 0);
    grow(10 + rnd() * 3, H - 1, 30 + rnd() * 16, 0);
  }
  // glow (soft, 3px) then the bright core
  g.fillStyle = 'rgba(0,0,0,0.85)';
  for (const [x, y] of core) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(255,0,0,1)';
  for (const [x, y] of core) g.fillRect(x, y, 1, 1);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
const VEIN_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const VEIN_FS = `uniform sampler2D map; uniform float t; uniform float k; varying vec2 vUv;
void main() {
  vec4 tx = texture2D(map, vUv);
  if (tx.a < 0.01) discard;
  // energy pulses run from the wrist up to the shoulder
  float w = pow(0.5 + 0.5 * sin(vUv.y * 9.0 - t * 4.0), 6.0);
  float flick = 0.85 + 0.15 * sin(t * 13.0 + vUv.y * 40.0);
  // dark emerald rim around a glowing core, so the veins read on any skin or shirt
  vec3 deep = vec3(0.01, 0.20, 0.09), mid = vec3(0.16, 0.95, 0.46), hot = vec3(0.85, 1.0, 0.9);
  vec3 rim = mix(deep, vec3(0.05, 0.6, 0.26), w * 0.7);
  vec3 c = mix(rim, mid * (0.85 + 0.5 * w) * k, tx.r);
  c = mix(c, hot, tx.r * w * 0.75);
  gl_FragColor = vec4(c * flick, max(tx.a, tx.r));
}`;
export class Veins implements CosFx {
  readonly group = new THREE.Group();
  private mats: THREE.ShaderMaterial[] = [];
  private other: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private texs: THREE.Texture[] = [];
  private gem: THREE.MeshBasicMaterial;
  private gemGlow: THREE.SpriteMaterial;
  /** 1st-person arm: no big soft glow right in front of the camera */
  set fpMode(v: boolean) { this.aura.visible = !v; }
  private aura: THREE.Sprite;
  private motes: { s: THREE.Sprite; v: THREE.Vector3; life: number }[] = [];
  private w = 4;
  private t = Math.random() * 10;
  constructor() {
    const g = this.group;
    const glowT = glowTex(0, 1, '80,255,140');
    this.gem = new THREE.MeshBasicMaterial({ color: 0x3dff8e }); this.other.push(this.gem);
    this.gemGlow = new THREE.SpriteMaterial({ map: glowT, color: 0x6dffad, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.other.push(this.gemGlow);
    const am = new THREE.SpriteMaterial({ map: glowT, color: 0x2bdc6e, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }); this.other.push(am);
    this.aura = new THREE.Sprite(am); this.aura.position.set(0, -7, 0); this.aura.scale.set(9, 15, 1); g.add(this.aura);
    for (let i = 0; i < 7; i++) {
      const m = new THREE.SpriteMaterial({ map: glowT, color: i % 2 ? 0x9affc8 : 0x3dff8e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); this.other.push(m);
      const s = new THREE.Sprite(m); g.add(s); this.motes.push({ s, v: new THREE.Vector3(), life: -i * 0.25 });
    }
  }
  /** fit the vein shell to this arm (slim / classic / bigger arms) */
  fit(arm: THREE.Object3D) {
    const mesh = ((arm as THREE.Mesh).isMesh ? arm : arm.children[0]) as THREE.Mesh | undefined;
    mesh?.geometry.computeBoundingBox();
    const bb = mesh?.geometry.boundingBox;
    const w = bb ? bb.max.x - bb.min.x : 4, d = bb ? bb.max.z - bb.min.z : 4, h = bb ? bb.max.y - bb.min.y : 12;
    if (this.mats.length && Math.abs(w - this.w) < 0.01) return;
    this.w = w;
    for (const c of [...this.group.children]) if (c.userData.vein) { c.removeFromParent(); }
    this.geos.forEach((x) => x.dispose()); this.geos = [];
    this.mats.forEach((x) => x.dispose()); this.mats = [];
    this.texs.forEach((x) => x.dispose()); this.texs = [];
    const hide = new THREE.MeshBasicMaterial({ visible: false }); this.other.push(hide);
    const mat = (seed: number, gem: boolean) => {
      const tx = veinTex(seed, gem); this.texs.push(tx);
      const m = new THREE.ShaderMaterial({ vertexShader: VEIN_VS, fragmentShader: VEIN_FS, uniforms: { map: { value: tx }, t: { value: 0 }, k: { value: 1 } }, transparent: true, depthWrite: false });
      this.mats.push(m); return m;
    };
    // faces: +x (outer side of the right arm is -x), -x, +y, -y, +z front, -z back
    const geo = new THREE.BoxGeometry(w + 0.36, h + 0.1, d + 0.36); this.geos.push(geo);
    const shell = new THREE.Mesh(geo, [mat(3, false), mat(7, true), hide, hide, mat(11, false), mat(5, false)]);
    shell.position.y = -h / 2; shell.userData.vein = 1; shell.renderOrder = 2;
    this.group.add(shell);
    // emerald set into the outer side of the forearm, the veins spread out of it
    const gg = new THREE.BoxGeometry(0.5, 1.5, 1.5); this.geos.push(gg);
    const gem = new THREE.Mesh(gg, this.gem); gem.rotation.x = Math.PI / 4; gem.position.set(-(w / 2 + 0.3), -h * (33 / 48), 0); gem.userData.vein = 1;
    this.group.add(gem);
    const gs = new THREE.Sprite(this.gemGlow); gs.position.copy(gem.position).x -= 0.4; gs.scale.setScalar(4.5); gs.userData.vein = 1;
    this.group.add(gs);
    // a gold-and-emerald cuff at the wrist
    const cg = new THREE.BoxGeometry(w + 0.7, 1.1, d + 0.7); this.geos.push(cg);
    const cm = new THREE.MeshBasicMaterial({ color: 0xe0a62a }); this.other.push(cm);
    const cuff = new THREE.Mesh(cg, cm); cuff.position.y = -h + 1.6; cuff.userData.vein = 1; cuff.userData.cuff = 1;
    this.group.add(cuff);
    const cg2 = new THREE.BoxGeometry(w + 0.8, 0.35, d + 0.8); this.geos.push(cg2);
    const cuff2 = new THREE.Mesh(cg2, this.gem); cuff2.position.y = -h + 1.6; cuff2.userData.vein = 1;
    this.group.add(cuff2);
    this.aura.position.set(0, -h * 0.55, 0); this.aura.scale.set(w * 2.4, h * 1.3, 1);
  }
  update(dt: number, speed: number, _air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = lum(bright);
    const beat = Math.max(0, Math.sin(this.t * 2.2)) ** 4; // heartbeat-like surge
    for (const m of this.mats) { m.uniforms.t.value = this.t; m.uniforms.k.value = 0.9 + beat * 0.5; }
    this.gem.color.setHex(0x3dff8e).multiplyScalar(0.8 + beat * 0.5);
    this.gemGlow.opacity = 0.55 + beat * 0.45;
    (this.aura.material as THREE.SpriteMaterial).opacity = 0.14 + beat * 0.16;
    for (const c of this.group.children) if (c.userData.cuff) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0xe0a62a).multiplyScalar(b);
    const h = 12;
    for (const p of this.motes) {
      p.life -= dt * (1 + Math.min(speed, 6) * 0.1);
      if (p.life <= 0) {
        p.life = 0.9 + Math.random() * 0.6;
        const side = Math.random() < 0.5 ? -1 : 1;
        p.s.position.set(side * (this.w / 2 + 0.4) * (Math.random() < 0.6 ? 1 : 0.3), -h * (0.2 + Math.random() * 0.75), (Math.random() - 0.5) * 4.4);
        p.v.set(side * (0.4 + Math.random()), 1.5 + Math.random() * 2, (Math.random() - 0.5));
      }
      p.s.position.addScaledVector(p.v, dt);
      const k = Math.min(1, p.life * 2) * Math.min(1, (1.5 - p.life) * 3);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.9 * Math.max(0, k);
      p.s.scale.setScalar(0.5 + 0.5 * k);
    }
  }
  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.texs.forEach((t) => t.dispose()); this.other.forEach((m) => m.dispose()); }
}

// ------------------------------------------------------------------ flower wreath with a butterfly (1.0.8)
const FLOWERS = [
  { p: 0xff9ccf, c: 0xffe27a }, { p: 0xffffff, c: 0xffcf4a }, { p: 0xc9a2ff, c: 0xfff1a0 },
  { p: 0xffb98a, c: 0xfff6c8 }, { p: 0xff7fb5, c: 0xffffff }, { p: 0x9fd8ff, c: 0xffe27a },
];
class Wreath implements CosFx {
  readonly group = new THREE.Group();
  private tint: { m: THREE.MeshBasicMaterial; c: number }[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private bfly = new THREE.Group();
  private wingL = new THREE.Group();
  private wingR = new THREE.Group();
  private petals: { s: THREE.Sprite; v: THREE.Vector3; life: number }[] = [];
  private petalMats: THREE.SpriteMaterial[] = [];
  private t = Math.random() * 10;
  constructor() {
    const box = (w: number, h: number, d: number) => { const g = new THREE.BoxGeometry(w, h, d); this.geos.push(g); return g; };
    const mat = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c }); this.tint.push({ m, c }); return m; };
    const H = 4.75, Y = 8.15;
    const leafA = mat(0x5cc95a), leafB = mat(0x3f9e46), stem = mat(0x7bd86a);
    const fm = FLOWERS.map((f) => ({ p: mat(f.p), c: mat(f.c) }));
    // a twisted green vine around the head
    for (let side = 0; side < 4; side++) {
      const sg = new THREE.Group(); sg.rotation.y = (side * Math.PI) / 2;
      for (let i = 0; i < 6; i++) {
        const x = -H + (H * 2 * (i + 0.5)) / 6;
        const v = new THREE.Mesh(box(1.7, 0.7, 0.7), i % 2 ? leafA : stem); v.position.set(x, Y + (i % 2 ? 0.15 : -0.1), H); sg.add(v);
        if (i % 2 === 0) { const l = new THREE.Mesh(box(1.1, 0.5, 0.8), leafB); l.position.set(x + 0.4, Y - 0.55, H + 0.35); l.rotation.z = 0.5; sg.add(l); }
      }
      // flowers: big one in the middle of each side (front - the largest), small ones beside
      const flower = (x: number, k: number, f: { p: THREE.MeshBasicMaterial; c: THREE.MeshBasicMaterial }, up = 0) => {
        const g = new THREE.Group(); g.position.set(x, Y + 0.35 + up, H + 0.45);
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const pt = new THREE.Mesh(box(0.95 * k, 0.95 * k, 0.45), f.p); pt.position.set(dx * 0.8 * k, dy * 0.8 * k, 0); g.add(pt); }
        const c = new THREE.Mesh(box(0.75 * k, 0.75 * k, 0.6), f.c); c.position.z = 0.1; g.add(c);
        sg.add(g);
      };
      flower(0, side === 0 ? 1.35 : 1.1, fm[side % fm.length], 0.25);
      flower(-H * 0.62, 0.8, fm[(side + 2) % fm.length]);
      flower(H * 0.62, 0.8, fm[(side + 4) % fm.length]);
      // little buds on the corners
      const bud = new THREE.Mesh(box(0.8, 0.8, 0.8), fm[(side + 1) % fm.length].p); bud.position.set(H, Y + 0.4, H); bud.rotation.y = Math.PI / 4; sg.add(bud);
      this.group.add(sg);
    }
    // a pink ribbon bow at the back with two hanging tails
    const bow = new THREE.Group(); bow.position.set(0, Y - 0.2, -H - 0.5);
    const rib = mat(0xff8fc4), ribD = mat(0xe0609e);
    const l1 = new THREE.Mesh(box(1.8, 1.4, 0.5), rib); l1.position.set(-1.2, 0, 0); l1.rotation.z = 0.25; bow.add(l1);
    const l2 = new THREE.Mesh(box(1.8, 1.4, 0.5), rib); l2.position.set(1.2, 0, 0); l2.rotation.z = -0.25; bow.add(l2);
    const kn = new THREE.Mesh(box(0.8, 0.8, 0.7), ribD); bow.add(kn);
    const t1 = new THREE.Mesh(box(0.6, 2.4, 0.3), ribD); t1.position.set(-0.5, -1.6, 0); t1.rotation.z = -0.15; bow.add(t1);
    const t2 = new THREE.Mesh(box(0.6, 2.0, 0.3), rib); t2.position.set(0.55, -1.4, 0); t2.rotation.z = 0.2; bow.add(t2);
    this.group.add(bow);
    // a butterfly fluttering around
    const wm = new THREE.MeshBasicMaterial({ color: 0xff9ccf, side: THREE.DoubleSide }); this.tint.push({ m: wm, c: 0xff9ccf });
    const wm2 = new THREE.MeshBasicMaterial({ color: 0xffd8ee, side: THREE.DoubleSide }); this.tint.push({ m: wm2, c: 0xffd8ee });
    for (const [w, sx] of [[this.wingL, -1], [this.wingR, 1]] as const) {
      const up = new THREE.Mesh(box(1.5, 0.12, 1.3), wm); up.position.set(sx * 0.8, 0, 0.25); w.add(up);
      const lo = new THREE.Mesh(box(1.0, 0.12, 0.9), wm2); lo.position.set(sx * 0.55, 0, -0.75); w.add(lo);
      this.bfly.add(w);
    }
    const body = new THREE.Mesh(box(0.3, 0.3, 1.6), mat(0x5a3a6e)); this.bfly.add(body);
    this.group.add(this.bfly);
    // falling petals
    const glow = glowTex(0, 1, '255,170,215');
    for (let i = 0; i < 5; i++) {
      const m = new THREE.SpriteMaterial({ map: glow, color: i % 2 ? 0xffc2e2 : 0xffffff, transparent: true, opacity: 0, depthWrite: false }); this.petalMats.push(m);
      const sp = new THREE.Sprite(m); this.group.add(sp); this.petals.push({ s: sp, v: new THREE.Vector3(), life: -i * 0.6 });
    }
  }
  update(dt: number, speed: number, _air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = lum(bright);
    for (const { m, c } of this.tint) m.color.setHex(c).multiplyScalar(b);
    // butterfly: lazy loops around the head, wings flapping
    const a = this.t * 0.9;
    this.bfly.position.set(Math.cos(a) * 7.5, 11 + Math.sin(this.t * 1.7) * 1.5, Math.sin(a) * 7.5);
    this.bfly.rotation.set(0, -a, Math.sin(this.t * 2) * 0.2);
    const f = Math.sin(this.t * 16) * 0.9;
    this.wingL.rotation.z = -f; this.wingR.rotation.z = f;
    for (const p of this.petals) {
      p.life -= dt * (1 + Math.min(speed, 6) * 0.1);
      if (p.life <= 0) {
        p.life = 1.6 + Math.random();
        const an = Math.random() * Math.PI * 2;
        p.s.position.set(Math.cos(an) * 5, 8.4, Math.sin(an) * 5);
        p.v.set(Math.cos(an) * 1.2, -2.5 - Math.random() * 1.5, Math.sin(an) * 1.2);
      }
      p.s.position.addScaledVector(p.v, dt);
      p.s.position.x += Math.sin(this.t * 4 + p.life * 3) * dt * 1.5;
      const k = Math.min(1, p.life) * Math.min(1, (2.6 - p.life) * 3);
      p.s.material.opacity = 0.85 * Math.max(0, k);
      p.s.scale.setScalar(0.7 + 0.3 * k);
    }
  }
  dispose() { this.geos.forEach((g) => g.dispose()); this.tint.forEach((x) => x.m.dispose()); this.petalMats.forEach((m) => m.dispose()); }
}

// ------------------------------------------------------------------ 1.0.9: Star Dragon (a pet on the shoulder)
// A little crystal-violet dragon sits on the left shoulder: golden horns and belly, glowing cyan eyes, sky-blue wings that
// flap, a tail with a golden star on the tip. It looks around, blinks, and now and then breathes a puff of star sparkles.
const DR = { body: 0x9a6bff, bodyD: 0x6a44e0, belly: 0xffd56a, horn: 0xffe27a, wing: 0x5fd8ff, wingD: 0x2f8fe0, bone: 0x4b28b8, eye: 0xb8fdff, star: 0xffe45a };
class StarDragon implements CosFx {
  readonly group = new THREE.Group();
  private tint: { m: THREE.MeshBasicMaterial; c: number }[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private head = new THREE.Group();
  private wings: THREE.Group[] = [];
  private tail: THREE.Group[] = [];
  private eyes: THREE.Mesh[] = [];
  private glow: THREE.Sprite;
  private puffs: { s: THREE.Sprite; v: THREE.Vector3; life: number }[] = [];
  private puffMats: THREE.SpriteMaterial[] = [];
  private t = Math.random() * 10;
  private nextPuff = 2 + Math.random() * 3;
  private baseY: number | null = null;
  private blinkT = 2;
  constructor() {
    const box = (w: number, h: number, d: number) => { const g = new THREE.BoxGeometry(w, h, d); this.geos.push(g); return g; };
    const mat = (c: number, op = 1) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, side: op < 1 ? THREE.DoubleSide : THREE.FrontSide }); this.tint.push({ m, c }); return m; };
    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
    const body = mat(DR.body), bodyD = mat(DR.bodyD), belly = mat(DR.belly), horn = mat(DR.horn), bone = mat(DR.bone), star = mat(DR.star);
    const eye = new THREE.MeshBasicMaterial({ color: DR.eye }); // eyes always glow
    // sitting body
    add(this.group, box(2.2, 2.0, 3.0), body, 0, 1.3, 0);
    add(this.group, box(1.6, 1.3, 0.4), belly, 0, 1.1, 1.45);
    add(this.group, box(1.4, 0.4, 2.2), belly, 0, 0.35, 0.2);
    // little legs gripping the shoulder
    for (const [x, z] of [[-0.85, 1.0], [0.85, 1.0], [-0.85, -0.9], [0.85, -0.9]]) add(this.group, box(0.7, 0.8, 0.9), bodyD, x, 0.35, z);
    // back spikes
    for (let i = 0; i < 4; i++) add(this.group, box(0.35, 0.55 - i * 0.07, 0.45), horn, 0, 2.5 - i * 0.12, 0.8 - i * 0.75);
    // neck + head
    add(this.group, box(1.2, 1.4, 1.2), body, 0, 2.5, 1.1);
    this.head.position.set(0, 3.3, 1.5);
    this.group.add(this.head);
    add(this.head, box(2.0, 1.7, 2.0), body, 0, 0.3, 0);
    add(this.head, box(1.4, 0.9, 1.3), body, 0, 0, 1.5);
    add(this.head, box(1.2, 0.35, 1.1), belly, 0, -0.45, 1.5);
    add(this.head, box(0.25, 0.25, 0.1), bodyD, -0.35, 0.25, 2.18); add(this.head, box(0.25, 0.25, 0.1), bodyD, 0.35, 0.25, 2.18);
    for (const sx of [-1, 1]) {
      const e = add(this.head, box(0.2, 0.5, 0.55), eye, sx * 1.02, 0.45, 0.45); this.eyes.push(e);
      const h1 = add(this.head, box(0.4, 1.1, 0.4), horn, sx * 0.6, 1.4, -0.5); h1.rotation.x = -0.6;
      const h2 = add(this.head, box(0.3, 0.6, 0.3), horn, sx * 0.6, 1.95, -1.05); h2.rotation.x = -1.0;
      const fr = add(this.head, box(0.2, 0.6, 0.6), mat(DR.wing), sx * 1.05, 0.5, -0.6); fr.rotation.x = 0.4; // ear fins
    }
    // wings: a bone along the top and a two-tone membrane, hinged on the back
    for (const sx of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(sx * 1.0, 2.2, -0.2);
      add(w, box(3.4, 0.35, 0.35), bone, sx * 1.7, 0.2, 0);
      add(w, box(3.0, 0.12, 2.0), mat(DR.wing, 0.9), sx * 1.6, 0, -1.0);
      add(w, box(1.6, 0.13, 1.0), mat(DR.wingD, 0.9), sx * 2.5, 0.02, -2.2);
      add(w, box(0.4, 0.4, 0.4), horn, sx * 3.4, 0.25, 0);
      this.wings.push(w); this.group.add(w);
    }
    // tail: nested segments, so a wave runs down it; a golden star on the tip
    let parent: THREE.Object3D = this.group, px = 0, py = 0.9, pz = -1.5;
    for (let i = 0; i < 6; i++) {
      const sg = new THREE.Group(); sg.position.set(px, py, pz); parent.add(sg);
      const k = 1 - i * 0.12;
      add(sg, box(1.0 * k, 0.9 * k, 1.1), i % 2 ? bodyD : body, 0, 0, -0.5);
      if (i % 2 === 0) add(sg, box(0.3, 0.4 * k, 0.4), horn, 0, 0.55 * k, -0.5);
      this.tail.push(sg); parent = sg; px = 0; py = -0.15; pz = -1.0;
    }
    const tip = new THREE.Group(); tip.position.set(0, -0.1, -1.2); parent.add(tip);
    for (const [w, h] of [[1.4, 0.45], [0.45, 1.4]]) add(tip, box(w, h, 0.3), star, 0, 0, 0);
    add(tip, box(0.6, 0.6, 0.35), mat(0xffffff), 0, 0, 0);
    // soft magic glow around it
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(0, 1, '150,120,255'), color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.scale.setScalar(9); this.glow.position.set(0, 2, 0);
    this.group.add(this.glow);
    const pcols = [0x9ffcff, 0xff9ce8, 0xffe45a, 0xffffff];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.SpriteMaterial({ map: sparkTex(), color: pcols[i % pcols.length], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      this.puffMats.push(m);
      const sp = new THREE.Sprite(m); sp.scale.setScalar(0.9); sp.visible = false; this.group.add(sp);
      this.puffs.push({ s: sp, v: new THREE.Vector3(), life: 0 });
    }
    this.group.scale.setScalar(1.75);
  }
  update(dt: number, speed: number, air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = lum(bright);
    for (const x of this.tint) x.m.color.setHex(x.c).multiplyScalar(b);
    // wings: lazy flaps when standing, fast when running / flying
    const fast = air || speed > 3;
    const fl = fast ? Math.sin(this.t * 16) * 0.75 + 0.35 : Math.max(0, Math.sin(this.t * 2.2)) ** 3 * 0.9 + Math.sin(this.t * 1.1) * 0.08 - 0.25;
    this.wings[0].rotation.z = -fl; this.wings[1].rotation.z = fl;
    this.wings[0].rotation.y = -0.25; this.wings[1].rotation.y = 0.25;
    // head looks around; the tail sways
    this.head.rotation.y = Math.sin(this.t * 0.7) * 0.6 + Math.sin(this.t * 1.9) * 0.15;
    this.head.rotation.x = Math.sin(this.t * 1.3) * 0.12 - (this.nextPuff < 0.4 ? 0.25 : 0);
    this.tail.forEach((sg, i) => { sg.rotation.y = Math.sin(this.t * 2.4 - i * 0.7) * 0.28; sg.rotation.x = 0.22 + Math.sin(this.t * 1.6 - i * 0.5) * 0.06; });
    if (this.baseY === null) this.baseY = this.group.position.y;
    this.group.position.y = (this.baseY ?? 0) + Math.abs(Math.sin(this.t * 2.2)) * 0.25;
    // blink
    this.blinkT -= dt; if (this.blinkT < -0.12) this.blinkT = 2 + Math.random() * 3;
    for (const e of this.eyes) e.scale.y = this.blinkT < 0 ? 0.15 : 1;
    (this.glow.material as THREE.SpriteMaterial).opacity = (0.3 + 0.15 * Math.sin(this.t * 2.5)) * b;
    // star breath
    this.nextPuff -= dt;
    if (this.nextPuff <= 0) {
      this.nextPuff = 3 + Math.random() * 4;
      const yaw = this.head.rotation.y;
      for (const p of this.puffs) {
        p.life = 0.6 + Math.random() * 0.6;
        p.s.position.set(Math.sin(yaw) * 2.4, 3.3, 1.5 + Math.cos(yaw) * 2.4);
        const sp = 4 + Math.random() * 5, a = yaw + (Math.random() - 0.5) * 0.7;
        p.v.set(Math.sin(a) * sp, (Math.random() - 0.3) * 2.5, Math.cos(a) * sp);
        p.s.visible = true;
      }
    }
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 2);
      (p.s.material as THREE.SpriteMaterial).opacity = Math.min(1, p.life * 2);
      p.s.scale.setScalar(0.5 + p.life * 0.8);
    }
  }
  dispose() { this.geos.forEach((g) => g.dispose()); this.tint.forEach((x) => x.m.dispose()); this.puffMats.forEach((m) => m.dispose()); (this.glow.material as THREE.Material).dispose(); }
}

// ------------------------------------------------------------------ 1.0.9: Kitty Ears (cheap, cute)
// Fluffy white-pink cat ears with a pink bow; the ears twitch now and then and little hearts float up.
let heartCache: THREE.CanvasTexture | null = null;
function heartTex(): THREE.CanvasTexture {
  if (heartCache) return heartCache;
  const cv = document.createElement('canvas'); cv.width = cv.height = 9;
  const g = cv.getContext('2d')!;
  const rows = ['.xx...xx.', 'xwxx.xxxx', 'xwxxxxxxx', 'xxxxxxxxx', '.xxxxxxx.', '..xxxxx..', '...xxx...', '....x....'];
  rows.forEach((r, y) => { for (let x = 0; x < 9; x++) if (r[x] !== '.') { g.fillStyle = r[x] === 'w' ? '#ffffff' : '#ff6fae'; g.fillRect(x, y, 1, 1); } });
  const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return (heartCache = t);
}
class KittyEars implements CosFx {
  readonly group = new THREE.Group();
  private tint: { m: THREE.MeshBasicMaterial; c: number }[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private ears: THREE.Group[] = [];
  private hearts: { s: THREE.Sprite; life: number; x: number; ph: number }[] = [];
  private hMats: THREE.SpriteMaterial[] = [];
  private t = Math.random() * 10;
  private twitch = [0, 0];
  private nextTw = 1.5;
  private nextHeart = 1;
  constructor() {
    const box = (w: number, h: number, d: number) => { const g = new THREE.BoxGeometry(w, h, d); this.geos.push(g); return g; };
    const mat = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c }); this.tint.push({ m, c }); return m; };
    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
    const fur = mat(0xfff3f8), furD = mat(0xf2d4e2), inner = mat(0xff9ccf), rib = mat(0xff5fa8), ribD = mat(0xd83f86), tip = mat(0xffd6ea);
    const Y = 8.0;
    for (const sx of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(sx * 2.4, Y, 0.4); e.rotation.z = -sx * 0.18;
      // a stepped triangle ear
      [[3.0, 0], [2.4, 0.9], [1.7, 1.8], [1.0, 2.6], [0.5, 3.2]].forEach(([w, y], i) => add(e, box(w, 1.0, 1.0), i === 4 ? tip : i % 2 ? furD : fur, 0, y + 0.5, 0));
      [[1.8, 0.4], [1.2, 1.3], [0.6, 2.1]].forEach(([w, y]) => add(e, box(w, 0.95, 0.3), inner, 0, y + 0.5, 0.55));
      this.ears.push(e); this.group.add(e);
    }
    // the bow at the base of the right ear (character's right = -x)
    const bow = new THREE.Group(); bow.position.set(-1.0, Y + 0.6, 1.2); bow.rotation.z = 0.35;
    add(bow, box(1.5, 1.3, 0.6), rib, -0.95, 0, 0); add(bow, box(1.5, 1.3, 0.6), rib, 0.95, 0, 0);
    add(bow, box(0.7, 0.7, 0.6), ribD, -1.3, 0, 0.05); add(bow, box(0.7, 0.7, 0.6), ribD, 1.3, 0, 0.05);
    add(bow, box(0.8, 0.9, 0.8), mat(0xffb3d6), 0, 0, 0.05);
    add(bow, box(0.5, 1.2, 0.4), ribD, -0.4, -1.0, 0); add(bow, box(0.5, 1.2, 0.4), ribD, 0.4, -1.0, 0);
    this.group.add(bow);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.SpriteMaterial({ map: heartTex(), transparent: true, opacity: 0, depthWrite: false });
      this.hMats.push(m);
      const s = new THREE.Sprite(m); s.scale.setScalar(1.3); s.visible = false; this.group.add(s);
      this.hearts.push({ s, life: 0, x: 0, ph: 0 });
    }
  }
  update(dt: number, _speed: number, _air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = lum(bright);
    for (const x of this.tint) x.m.color.setHex(x.c).multiplyScalar(b);
    this.nextTw -= dt;
    if (this.nextTw <= 0) { this.nextTw = 1.5 + Math.random() * 3; const i = Math.random() < 0.5 ? 0 : 1; this.twitch[i] = 0.35; if (Math.random() < 0.3) this.twitch[1 - i] = 0.35; }
    this.ears.forEach((e, i) => {
      const sx = i ? 1 : -1;
      this.twitch[i] = Math.max(0, this.twitch[i] - dt);
      const tw = this.twitch[i] > 0 ? Math.sin((0.35 - this.twitch[i]) * 40) * 0.35 : 0;
      e.rotation.z = -sx * (0.18 + tw * 0.5); e.rotation.x = -0.05 + tw * 0.3 + Math.sin(this.t * 1.5 + i) * 0.03;
    });
    this.nextHeart -= dt;
    if (this.nextHeart <= 0) {
      this.nextHeart = 1.2 + Math.random() * 1.8;
      const h = this.hearts.find((x) => x.life <= 0);
      if (h) { h.life = 2.2; h.x = (Math.random() - 0.5) * 7; h.ph = Math.random() * 6; h.s.visible = true; }
    }
    for (const h of this.hearts) {
      if (h.life <= 0) continue;
      h.life -= dt;
      if (h.life <= 0) { h.s.visible = false; continue; }
      const age = 2.2 - h.life;
      h.s.position.set(h.x + Math.sin(age * 3 + h.ph) * 0.8, 10 + age * 2.6, 0.5);
      (h.s.material as THREE.SpriteMaterial).opacity = Math.min(1, age * 3, h.life);
      h.s.scale.setScalar(0.9 + Math.sin(age * 8) * 0.12);
    }
  }
  dispose() { this.geos.forEach((g) => g.dispose()); this.tint.forEach((x) => x.m.dispose()); this.hMats.forEach((m) => m.dispose()); }
}

// ------------------------------------------------------------------ 1.0.9 Halloween: bat wings + little bats flying around
let batFrames: THREE.CanvasTexture[] | null = null;
function batTex(): THREE.CanvasTexture[] {
  if (batFrames) return batFrames;
  const fr = [
    ['x.........x', 'xx.......xx', 'xxx.o.o.xxx', 'xxxxxxxxxxx', '.xxxxxxxxx.', '...x...x...'],
    ['...........', '....o.o....', 'xxxxxxxxxxx', 'xxxxxxxxxxx', 'xx..xxx..xx', 'x....x....x'],
  ];
  batFrames = fr.map((rows) => {
    const cv = document.createElement('canvas'); cv.width = 11; cv.height = 6;
    const g = cv.getContext('2d')!;
    rows.forEach((r, y) => { for (let x = 0; x < 11; x++) if (r[x] !== '.') { g.fillStyle = r[x] === 'o' ? '#ffb030' : '#1a0a26'; g.fillRect(x, y, 1, 1); } });
    const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
  });
  return batFrames;
}
class HwBatWings implements CosFx {
  readonly wings = new Wings(BATWINGS);
  readonly group = this.wings.group;
  private bats: { s: THREE.Sprite; r: number; h: number; sp: number; ph: number }[] = [];
  private mats: THREE.SpriteMaterial[] = [];
  private t = Math.random() * 10;
  constructor() {
    const [f0] = batTex();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.SpriteMaterial({ map: f0, transparent: true, depthWrite: false });
      this.mats.push(m);
      const sp = new THREE.Sprite(m); sp.scale.set(3.6, 2, 1);
      this.group.add(sp);
      this.bats.push({ s: sp, r: 13 + i * 3, h: 4 + i * 5, sp: (i % 2 ? -1 : 1) * (1.1 + i * 0.3), ph: (i / 3) * Math.PI * 2 });
    }
  }
  update(dt: number, speed: number, air: boolean, bright?: THREE.Color) {
    this.wings.update(dt, speed, air, bright);
    this.t += dt;
    const fr = batTex(), b = lum(bright);
    this.bats.forEach((bt, i) => {
      const a = bt.ph + this.t * bt.sp;
      bt.s.position.set(Math.cos(a) * bt.r, bt.h + Math.sin(this.t * 2.1 + i) * 2.5, Math.sin(a) * bt.r + 2.4);
      const m = bt.s.material as THREE.SpriteMaterial, f = fr[Math.floor(this.t * 9 + i) % 2];
      if (m.map !== f) { m.map = f; m.needsUpdate = true; }
      m.color.setScalar(b);
    });
  }
  dispose() { this.wings.dispose(); this.mats.forEach((m) => m.dispose()); }
}
function drawHwWingsIcon(cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  drawWingsIcon(cv, BATWINGS);
  g.globalCompositeOperation = 'destination-over'; iconGlow(g, cv, '255,120,30', 0.45); g.globalCompositeOperation = 'source-over';
  // a moon and two bats
  g.fillStyle = 'rgba(255,240,190,0.9)'; g.beginPath(); g.arc(cv.width / 2, 10, 6, 0, Math.PI * 2); g.fill();
  const bat = batTex()[0].image as HTMLCanvasElement;
  g.imageSmoothingEnabled = false; g.drawImage(bat, 8, 6, 22, 12); g.drawImage(bat, cv.width - 28, 30, 18, 10);
}

// ------------------------------------------------------------------ registry

/** 1.3.2: New Year Santa hat - red cap with a white fur brim, a drooping tip and a fluffy pompom */
class SantaHat implements CosFx {
  readonly group = new THREE.Group();
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private tip = new THREE.Group();
  private pom = new THREE.Group();
  private t = Math.random() * 10;
  constructor() {
    const mat = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c }); this.mats.push(m); return m; };
    const RED = mat(0xd8201f), RED_D = mat(0xa51515), RED_L = mat(0xf24848), WHITE = mat(0xffffff), FUR = mat(0xe3ebf6), FUR_D = mat(0xc9d6e8), GOLD = mat(0xffd54a);
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.group) => {
      const g = new THREE.BoxGeometry(w, h, d); this.geos.push(g);
      const me = new THREE.Mesh(g, m); me.position.set(x, y, z); parent.add(me); return me;
    };
    // fur brim: a thick band with fluffy bumps on all four sides
    box(9.8, 2, 9.8, WHITE, 0, 8.3, 0);
    box(9.9, 0.5, 9.9, FUR, 0, 7.55, 0);
    for (let i = 0; i < 5; i++) {
      const p = -3.8 + i * 1.9;
      box(1.5, 1.3, 0.6, i % 2 ? FUR : WHITE, p, 8.1, 5.1); box(1.5, 1.3, 0.6, i % 2 ? WHITE : FUR, p, 8.1, -5.1);
      box(0.6, 1.3, 1.5, i % 2 ? FUR : WHITE, 5.1, 8.1, p); box(0.6, 1.3, 1.5, i % 2 ? WHITE : FUR, -5.1, 8.1, p);
    }
    box(8, 0.35, 8, FUR_D, 0, 9.4, 0);
    // the red cap: tapering layers that lean to the back, with a lighter stripe on the front and a darker one behind
    const layers: [number, number, number, number, number][] = [[8.6, 2, 10.5, 0, -0.1], [7.3, 2, 12.4, 0.3, -0.5], [6, 1.9, 14.2, 0.7, -1.0], [4.8, 1.8, 15.9, 1.2, -1.6]];
    for (const [w, h, y, x, z] of layers) {
      box(w, h, w, RED, x, y, z);
      box(w + 0.05, h, 0.5, RED_L, x, y, z + w / 2 - 0.1); // lit front
      box(w * 0.5, h, w + 0.05, RED_D, x - w * 0.28, y, z); // shaded side
      box(0.5, h, w + 0.05, RED_D, x - w / 2 + 0.1, y, z);
    }
    // the tip flops down behind the head
    this.tip.position.set(1.5, 16.6, -2.0); this.tip.rotation.set(-1.9, 0, -0.25);
    box(3.8, 1.9, 3.8, RED, 0, 0.7, 0, this.tip); box(2.9, 1.8, 2.9, RED_D, 0, 2.5, 0, this.tip); box(2.1, 1.6, 2.1, RED, 0, 4.2, 0, this.tip);
    this.group.add(this.tip);
    // pompom with a few fluffy tufts and a little gold bell
    this.pom.position.set(0, 5.9, 0); this.tip.add(this.pom);
    box(2.8, 2.8, 2.8, WHITE, 0, 0, 0, this.pom);
    for (const [x, y, z] of [[1.6, 0.4, 0.2], [-1.6, -0.3, -0.3], [0.2, 1.6, 0.4], [-0.3, -1.6, 0.2], [0.4, 0.2, 1.6], [-0.2, 0.3, -1.6]]) box(1.1, 1.1, 1.1, FUR, x, y, z, this.pom);
    box(0.9, 0.9, 0.9, GOLD, 0, -1.7, 1.2, this.pom);
    this.group.scale.setScalar(1);
  }
  update(dt: number, speed: number, air: boolean) {
    this.t += dt;
    const k = 0.06 + Math.min(1, speed) * 0.12 + (air ? 0.1 : 0);
    this.tip.rotation.x = -1.9 + Math.sin(this.t * 1.7) * k;
    this.tip.rotation.z = -0.25 + Math.sin(this.t * 1.1 + 1) * k * 0.6;
    this.pom.rotation.y += dt * 0.6;
  }
  dispose() { for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); }
}
/** pixel icon of the hat (skins screen) */
export function drawSantaIcon(cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!; g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height);
  const rows = ['................', '.........wWWW...', '........RRWWWW..', '.......RRRRWWW..', '......RRrRRRR...', '.....RRRRrRRR...', '....RRrRRRRRR...', '....RRRRRRRRR...', '...RRRRrRRRRRR..', '...RRRRRRRRRRR..', '..wWwWWwWWwWWWw.', '.WWwWWWwWWWwWWWW', '.WWWWWWWWWWWWWWW', '..WWwWWWWWwWWWW.', '................', '................'];
  const col: Record<string, string> = { R: '#d8201f', r: '#a51515', W: '#ffffff', w: '#c9d6e8' };
  const k = cv.width / 16;
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(Math.floor(x * k), Math.floor(y * k), Math.ceil(k), Math.ceil(k)); } }));
}

export const COS_SLOT: Record<string, Slot> = { wings_emerald: 'back', wings_aurora: 'back', wings_phoenix: 'back', hw_wings: 'back', hw_mantle: 'back', pet_dragon: 'shoulder', ears_kitty: 'head', hat_santa: 'head', halo_sun: 'head', crown_emerald: 'head', wreath_flowers: 'head', feet_stars: 'feet', fireflies: 'aura', veins_emerald: 'arm',
  ...Object.fromEntries(HW_HEAD.map((k) => [k, 'head'])), ...Object.fromEntries(HW_NECK.map((k) => [k, 'neck'])), ...Object.fromEntries(FR_HEAD.map((k) => [k, 'head'])), ...Object.fromEntries(FR_NECK.map((k) => [k, 'neck'])), ...GIRL_WEAR };
function make(id: string): CosFx | null {
  if (id === 'wings_aurora') return new Wings();
  if (id === 'wings_emerald') return new Wings(EMERALD);
  if (id === 'wings_phoenix') return new Wings(PHOENIX);
  if (id === 'hw_wings') return new HwBatWings();
  if (id === 'hw_mantle') return new Mantle();
  if (id === 'pet_dragon') return new StarDragon();
  if (id === 'ears_kitty') return new KittyEars();
  if (id === 'hat_santa') return new SantaHat();
  if (id === 'halo_sun') return new Halo();
  if (id === 'crown_emerald') return new Crown();
  if (id === 'wreath_flowers') return new Wreath();
  if (id === 'veins_emerald') return new Veins();
  if (id === 'feet_stars') return new StarCircle();
  if (id === 'fireflies') return new Fireflies();
  const gw = makeGirlWear(id); if (gw) return gw;
  return makeHw(id);
}
function attach(id: string, fx: CosFx, hum: Humanoid, root: THREE.Object3D) {
  const s = COS_SLOT[id];
  if (isGirlWear(fx)) { fx.fit(hum); root.add(fx.group); return; } // 1.1.2: clothes / hair sit on several body parts
  if (s === 'back') attachWings(hum.body, fx as Wings);
  else if (s === 'neck') hum.body.add(fx.group);
  else if (s === 'shoulder') { fx.group.position.set(6, 6, 0); hum.body.add(fx.group); }
  else if (id === 'crown_emerald' || id === 'wreath_flowers' || id === 'tiara_rose' || id === 'ears_kitty' || id === 'hat_santa' || HW_HEAD.includes(id) || FR_HEAD.includes(id)) { fx.group.position.set(0, 0, 0); hum.head.add(fx.group); }
  else if (s === 'head') { fx.group.position.set(0, 11.5, 0); hum.head.add(fx.group); }
  else if (s === 'arm') { (fx as Veins).fit(hum.armR); hum.armR.add(fx.group); }
  else root.add(fx.group);
}

/** the cosmetics worn by one model */
export class CosSet {
  private on = new Map<Slot, { id: string; fx: CosFx }>();
  constructor(private hum: Humanoid, private root: THREE.Object3D) {}
  set(c: Record<string, string | undefined>) {
    for (const s of SLOTS) {
      const id = c[s] && COS_SLOT[c[s]!] === s ? c[s]! : '';
      const cur = this.on.get(s);
      if (cur?.id === id) continue;
      if (cur) { cur.fx.group.removeFromParent(); cur.fx.dispose(); this.on.delete(s); }
      const fx = id ? make(id) : null;
      if (fx) { attach(id, fx, this.hum, this.root); this.on.set(s, { id, fx }); }
    }
    this.fpHide();
    const hair = this.on.get('hair')?.fx; if (isHair(hair)) hair.setHooded(hasHood(this.on.get('outfit')?.fx)); // 1.1.2: the hood covers the top of the hair
  }
  /** the humanoid was rebuilt (new skin proportions) */
  rehome(hum: Humanoid) { this.hum = hum; for (const { id, fx } of this.on.values()) { fx.group.removeFromParent(); attach(id, fx, hum, this.root); } }
  /** own avatar in 1st person (effects stay where they are; the body itself is hidden by the owner) */
  fp = false;
  setFp(fp: boolean) { this.fp = fp; this.fpHide(); }
  /** in 1st person things on the arm and around the head would stick into the camera - hide them */
  private fpHide() { for (const [s, { id, fx }] of this.on) if (isGirlWear(fx)) fx.setVis(!this.fp); else fx.group.visible = !(this.fp && (s === 'arm' || s === 'neck' || s === 'shoulder' || id === 'hw_mantle' || id === 'crown_emerald' || id === 'wreath_flowers' || id === 'tiara_rose' || id === 'ears_kitty' || id === 'hat_santa' || HW_HEAD.includes(id) || FR_HEAD.includes(id))); }
  get any() { return this.on.size > 0; }
  update(dt: number, speed: number, air: boolean, bright?: THREE.Color) { for (const { fx } of this.on.values()) fx.update(dt, speed, air, bright); }
  dispose() { for (const { fx } of this.on.values()) fx.dispose(); this.on.clear(); }
}

/** shop card icons */
export function drawCosIcon(id: string, cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  if (isHwSkin(id)) { drawHwSkinIcon(id, cv); return; }
  if (id.startsWith('ring_') || id.startsWith('mbg_')) { drawMsgIcon(id, cv); return; }
  if (id.startsWith('nfr_')) { drawNfrIcon(id, cv); return; }
  if (drawGirlWearIcon(id, cv) || drawNickIcon(id, cv) || drawJoinIcon(id, cv)) return;
  if (id === 'wings_aurora') { drawWingsIcon(cv); return; }
  if (id === 'wings_emerald') { drawWingsIcon(cv, EMERALD); return; }
  if (id === 'wings_phoenix') { drawPhoenixIcon(cv); return; }
  if (id === 'hw_wings') { drawHwWingsIcon(cv); return; }
  if (id === 'hw_mantle') { drawMantleIcon(cv); return; }
  if (id === 'pet_dragon') { drawDragonIcon(cv); return; }
  if (id === 'ears_kitty') { drawKittyIcon(cv); return; }
  if (id === 'hat_santa') { drawSantaIcon(cv); return; }
  if (drawHwIcon(id, cv)) return;
  const cx = cv.width / 2, cy = cv.height / 2;
  if (id === 'halo_sun') {
    const gr = g.createRadialGradient(cx, cy, 6, cx, cy, 26); gr.addColorStop(0, 'rgba(255,214,90,0)'); gr.addColorStop(0.6, 'rgba(255,214,90,0.5)'); gr.addColorStop(1, 'rgba(255,214,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    const cols = ['#fff4b0', '#ffd54a', '#ffb52e'];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; g.fillStyle = cols[i % 3]; g.fillRect(Math.round(cx + Math.cos(a) * 30 - 3), Math.round(cy + Math.sin(a) * 11 - 2), 6, 4); }
    return;
  }
  if (id === 'emo_ultra') { // 1.1.2: burning floor, lightning, the dancer in flames
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 36); gr.addColorStop(0, 'rgba(255,90,0,0.8)'); gr.addColorStop(0.6, 'rgba(255,30,30,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = '#e8dcff'; g.lineWidth = 2; g.shadowColor = '#b48cff'; g.shadowBlur = 6;
    for (const [x0, s] of [[cx - 34, 1], [cx + 30, -1]]) { g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 6 * s, cy - 8); g.lineTo(x0 - 2 * s, cy - 4); g.lineTo(x0 + 8 * s, cy + 18); g.stroke(); }
    g.shadowBlur = 0;
    const cols = ['#ff2a2a', '#ff8a00', '#ffd700'];
    for (let i = 0; i < 9; i++) { g.fillStyle = cols[i % 3]; g.fillRect(Math.round(cx - 36 + i * 8), Math.round(cy + 18 + (i % 2) * 2), 6, 6 - (i % 2) * 2); }
    drawPix('ultra', g, Math.round(cx - 24), Math.round(cy - 26), 3);
    return;
  }
  if (id === 'emo_rave') { // disco floor + lights behind the dancer
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 32); gr.addColorStop(0, 'rgba(255,47,208,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    const cols = ['#ff2fd0', '#2ff3ff', '#fff02f', '#7a3bff'];
    for (let i = 0; i < 4; i++) { g.fillStyle = cols[i] + '55'; g.beginPath(); g.moveTo(cx - 30 + i * 20, cy - 34); g.lineTo(cx - 40 + i * 20, cy + 30); g.lineTo(cx - 20 + i * 20, cy + 30); g.fill(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = cols[i % 4]; g.fillRect(Math.round(cx - 27 + i * 9), Math.round(cy + 20), 8, 4); }
    drawPix('rave', g, Math.round(cx - 24), Math.round(cy - 26), 3);
    return;
  }
  if (id === 'emo_ascend' || id === 'emo_headspin') {
    const asc = id === 'emo_ascend';
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 30); gr.addColorStop(0, asc ? 'rgba(255,230,140,0.7)' : 'rgba(255,95,210,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    if (asc) { g.strokeStyle = 'rgba(255,240,180,0.6)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17); g.lineTo(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25); g.stroke(); } }
    else { g.lineWidth = 3; for (const [c, r] of [['rgba(95,240,255,0.8)', 21], ['rgba(255,95,210,0.8)', 25]] as const) { g.strokeStyle = c; g.beginPath(); g.ellipse(cx, cy + 14, r + 6, 6, 0, Math.PI * 0.1, Math.PI * 1.3); g.stroke(); } }
    drawPix(asc ? 'ascend' : 'headspin', g, Math.round(cx - 24), Math.round(cy - 24), 3);
    return;
  }
  if (id === 'wreath_flowers') {
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 34); gr.addColorStop(0, 'rgba(255,150,210,0.4)'); gr.addColorStop(1, 'rgba(255,150,210,0)');
    g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    const P = 3;
    // vine as a flat ellipse
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.fillStyle = i % 2 ? '#5cc95a' : '#3f9e46'; g.fillRect(Math.round(cx + Math.cos(a) * 30 - P / 2), Math.round(cy + 4 + Math.sin(a) * 9 - P / 2), P, P); }
    const fl = [['#ff9ccf', '#ffe27a'], ['#ffffff', '#ffcf4a'], ['#c9a2ff', '#fff1a0'], ['#ffb98a', '#fff6c8'], ['#ff7fb5', '#ffffff'], ['#9fd8ff', '#ffe27a']];
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.08 + (i / 6) * Math.PI * 0.84, x = Math.round(cx - Math.cos(a) * 30), y = Math.round(cy + 4 + Math.sin(a) * 9);
      const [p, c] = fl[i % fl.length], k = i === 3 ? 2 : 1;
      g.fillStyle = p; g.fillRect(x - P * k, y - P * 2 * k + P, P * k * 2, P * k); g.fillRect(x - P * k, y + P, P * k * 2, P * k); g.fillRect(x - P * 2 * k, y - P * k + P, P * k, P * k * 2); g.fillRect(x + P * k, y - P * k + P, P * k, P * k * 2);
      g.fillStyle = c; g.fillRect(x - P * k, y - P * k + P, P * k * 2, P * k * 2);
    }
    // butterfly
    const bx = cx + 30, by = cy - 14;
    g.fillStyle = '#ff9ccf'; g.fillRect(bx - 8, by - 6, 7, 6); g.fillRect(bx + 2, by - 6, 7, 6);
    g.fillStyle = '#ffd8ee'; g.fillRect(bx - 6, by, 5, 4); g.fillRect(bx + 2, by, 5, 4);
    g.fillStyle = '#5a3a6e'; g.fillRect(bx - 1, by - 6, 3, 11);
    return;
  }
  if (id === 'crown_emerald') {
    // pixel crown, 4px per pixel
    const P = 3, ox = Math.round(cx - 13 * P), oy = Math.round(cy - 8 * P);
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 34); gr.addColorStop(0, 'rgba(70,255,150,0.45)'); gr.addColorStop(1, 'rgba(70,255,150,0)');
    g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    const rows = [
      '............e............',
      '...........eEe...........',
      '..e.........y.........e..',
      '.eEe.......yYy.......eEe.',
      '..y....s...yYy...s....y..',
      '..Yy..yYy.yYYYy.yYy..yY..',
      '..YYyyYYYyYYYYYyYYYyyYY..',
      '..TTTTTTTTTTTTTTTTTTTTT..',
      '..YYYYeYYYYEEEYYYYeYYYY..',
      '..YYYeEeYYEEcEEYYeEeYYY..',
      '..YYYYeYYYYEEEYYYYeYYYY..',
      '..DDDDDDDDDDDDDDDDDDDDD..',
    ];
    const C: Record<string, string> = { y: '#fff1a0', Y: '#ffc93a', T: '#fff6c8', D: '#b87a10', e: '#34ef86', E: '#14b95a', c: '#d8ffe9', s: '#ffffff' };
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = C[r[x]]; if (c) { g.fillStyle = c; g.fillRect(ox + x * P + P, oy + y * P + 4, P, P); } } });
    return;
  }
  if (id === 'veins_emerald') {
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 34); gr.addColorStop(0, 'rgba(60,255,140,0.4)'); gr.addColorStop(1, 'rgba(60,255,140,0)');
    g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    // a horizontal arm (shoulder on the left, hand on the right)
    const x0 = Math.round(cx - 40), y0 = Math.round(cy - 9), L = 80, T = 18;
    g.fillStyle = '#1d3a2a'; g.fillRect(x0, y0, L, T);
    g.fillStyle = '#284c37'; g.fillRect(x0, y0, L, 3);
    g.fillStyle = '#e0a62a'; g.fillRect(x0 + L - 14, y0 - 1, 4, T + 2);
    g.fillStyle = '#3dff8e'; g.fillRect(x0 + L - 14, y0 + T / 2 - 1, 4, 2);
    let r = 7; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const gx = x0 + L - 26, gy = y0 + T / 2;
    for (let k = 0; k < 6; k++) {
      let x = gx, y = gy + (k - 2.5) * 2, dy = 0;
      for (let i = 0; i < 60; i++) {
        x -= 1; dy += (rnd() - 0.5) * 0.8; dy *= 0.85; y = Math.max(y0 + 1, Math.min(y0 + T - 2, y + dy));
        if (x < x0 + 1) break;
        g.fillStyle = 'rgba(40,220,110,0.5)'; g.fillRect(x, Math.round(y) - 1, 1, 3);
        g.fillStyle = i % 9 < 2 ? '#e6fff0' : '#5dffa0'; g.fillRect(x, Math.round(y), 1, 1);
      }
    }
    g.fillStyle = '#b87a10'; g.fillRect(gx - 3, gy - 4, 7, 8);
    g.fillStyle = '#34ef86'; g.fillRect(gx - 2, gy - 3, 5, 6);
    g.fillStyle = '#d8ffe9'; g.fillRect(gx - 1, gy - 2, 2, 2);
    return;
  }
  if (id === 'fireflies') {
    const pts = [[0.28, 0.6, '#d8ff7a'], [0.55, 0.3, '#fff07a'], [0.75, 0.68, '#9affc8']] as const;
    for (const [fx, fy, c] of pts) {
      const x = fx * cv.width, y = fy * cv.height;
      const gr = g.createRadialGradient(x, y, 0, x, y, 14); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - 14, y - 14, 28, 28);
      g.fillStyle = '#fff'; g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    }
    return;
  }
  if (id === 'feet_stars') {
    const src = runeTexture().image as HTMLCanvasElement;
    g.save(); g.translate(cx, cy); g.scale(1, 0.5); g.drawImage(src, -40, -40, 80, 80); g.restore();
  }
}

// ---- 1.0.9 shop icons
function iconGlow(g: CanvasRenderingContext2D, cv: HTMLCanvasElement, rgb: string, a = 0.5) {
  const cx = cv.width / 2, cy = cv.height / 2, gr = g.createRadialGradient(cx, cy, 3, cx, cy, Math.max(cx, cy));
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
}
function pixRows(g: CanvasRenderingContext2D, rows: string[], C: Record<string, string>, ox: number, oy: number, P: number) {
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = C[r[x]]; if (c) { g.fillStyle = c; g.fillRect(ox + x * P, oy + y * P, P, P); } } });
}
function drawPhoenixIcon(cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  drawWingsIcon(cv, PHOENIX);
  g.globalCompositeOperation = 'destination-over'; iconGlow(g, cv, '255,120,30', 0.55); g.globalCompositeOperation = 'source-over';
}
function drawDragonIcon(cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  iconGlow(g, cv, '140,110,255', 0.55);
  // side view, facing right
  const rows = [
    '..................hh....',
    '....w.............hh....',
    '...wWw..........ppppp...',
    '..wWWWw........ppppppe..',
    '..wWWWWw..s....ppEpppppn',
    '.wWWWWWWw.s...pppppppppp',
    '.WWWWWWWWwss..pppp.yyyy.',
    '..WWWWWWWWpppppppp......',
    '....WWWWppppppppp.......',
    '...*...pppppyyyypp......',
    '..***.ppppyyyyyyyp......',
    '...*..pp..pyyyyyp.......',
    '.....pp...dd...dd.......',
    '....pp..................',
  ];
  const C: Record<string, string> = { p: '#7a4dff', d: '#5530d0', y: '#ffd56a', h: '#ffe27a', w: '#5fd8ff', W: '#2f8fe0', e: '#b8fdff', E: '#1a0b3a', n: '#5530d0', s: '#ffe27a', '*': '#ffe45a' };
  const P = 3, ox = Math.round(cv.width / 2 - 12 * P), oy = Math.round(cv.height / 2 - 7 * P);
  pixRows(g, rows, C, ox, oy, P);
  // star breath
  g.fillStyle = '#9ffcff'; g.fillRect(ox + 25 * P, oy + 4 * P, P, P); g.fillStyle = '#ff9ce8'; g.fillRect(ox + 27 * P, oy + 3 * P, P, P); g.fillStyle = '#fff'; g.fillRect(ox + 28 * P, oy + 5 * P, P, P);
}
function drawKittyIcon(cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  iconGlow(g, cv, '255,150,210', 0.45);
  const rows = [
    '..w..............w..',
    '.wtw............wtw.',
    '.wiw............wiw.',
    'wwiiw..........wiiww',
    'wwiiw..........wiiww',
    'wiiiiw........wiiiiw',
    'wiiiiw..RR.RR.wiiiiw',
    'wwwwww..RrbrR.wwwwww',
    '........RR.RR.......',
    '.........r..r.......',
  ];
  const C: Record<string, string> = { w: '#fff3f8', i: '#ff9ccf', t: '#ffd6ea', R: '#ff5fa8', r: '#d83f86', b: '#ffb3d6' };
  const P = 4, ox = Math.round(cv.width / 2 - 10 * P), oy = Math.round(cv.height / 2 - 5 * P);
  pixRows(g, rows, C, ox, oy, P);
  const heart = (x: number, y: number) => pixRows(g, ['.x.x.', 'xxxxx', '.xxx.', '..x..'], { x: '#ff6fae' }, x, y, 2);
  heart(ox + 9 * P, oy - 2); heart(ox + 3 * P, oy + 9 * P);
}

/** 1.1.1: shop icons of the Messenger looks - a little avatar with its ring, or a chat card with its background */
function drawMsgIcon(id: string, cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!, W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const face = (x: number, y: number, s: number) => { // a pixel Steve face
    const P = ['hhhhhhhh', 'hhhhhhhh', 'hssssssh', 'ssssssss', 'swessews', 'ssssssss', 'ssshhsss', 'ssssssss'], C: Record<string, string> = { h: '#4a2f1a', s: '#e8b08a', w: '#ffffff', e: '#3d5bc9' };
    const p = s / 8; P.forEach((r, j) => { for (let i = 0; i < 8; i++) { g.fillStyle = C[r[i]]; g.fillRect(Math.round(x + i * p), Math.round(y + j * p), Math.ceil(p), Math.ceil(p)); } });
  };
  if (id.startsWith('ring_')) {
    const S = Math.min(W, H) * 0.5, x = cx - S / 2, y = cy - S / 2, t = S * 0.11;
    const cols: Record<string, string[]> = { ring_rainbow: ['#ff4d6d', '#ffb84d', '#fff04d', '#4dff88', '#4dd8ff', '#8f6bff', '#ff4dd8'], ring_fire: ['#ff3d00', '#ffb300', '#ff6d00', '#ffe066', '#ff3d00'], ring_neon: ['#00f0ff', '#00f0ff', '#ff2fd0', '#ff2fd0'], ring_gold: ['#8a5a10', '#ffd75e', '#fff6c8', '#ffd75e', '#b98420'], ring_storm: ['#1a3cff', '#7fe6ff', '#ffffff', '#3f7bff', '#bff6ff'], ring_hearts: ['#ff2a6a', '#ff8ab8', '#ffd0e2', '#ff4d8a', '#c8104a'], ring_cosmic: ['#2a0f6a', '#7a3cff', '#ff7ae0', '#3fd8ff', '#14093a'] };
    const glow: Record<string, string> = { ring_rainbow: 'rgba(255,120,220,.55)', ring_fire: 'rgba(255,120,0,.8)', ring_neon: 'rgba(0,230,255,.75)', ring_gold: 'rgba(255,210,80,.75)', ring_storm: 'rgba(90,180,255,.85)', ring_hearts: 'rgba(255,80,150,.75)', ring_cosmic: 'rgba(150,90,255,.85)' };
    const gr = g.createRadialGradient(cx, cy, S * 0.3, cx, cy, S * 0.95); gr.addColorStop(0, glow[id]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const cg = (g as any).createConicGradient ? (g as any).createConicGradient(0.6, cx, cy) : g.createLinearGradient(x, y, x + S, y + S);
    const cs = cols[id]; cs.forEach((c, i) => cg.addColorStop(i / cs.length, c)); cg.addColorStop(1, cs[0]);
    g.fillStyle = cg; rr(x - t, y - t, S + 2 * t, S + 2 * t, S * 0.36); g.fill();
    g.fillStyle = '#14173a'; rr(x - t * 0.15, y - t * 0.15, S + t * 0.3, S + t * 0.3, S * 0.3); g.fill();
    g.save(); rr(x, y, S, S, S * 0.28); g.clip(); face(x, y, S); g.restore();
    const orb: Record<string, [string, string]> = { ring_storm: ['⚡', '#fff36b'], ring_hearts: ['💖', '#ff4d8a'], ring_cosmic: ['🪐', '#ffe0ff'] };
    if (orb[id]) { g.fillStyle = orb[id][1]; g.font = `bold ${Math.round(S * 0.34)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(orb[id][0], x + S * 1.02, y - S * 0.02); g.fillText(orb[id][0], x - S * 0.02, y + S * 1.02); g.textAlign = 'start'; g.textBaseline = 'alphabetic'; }
    if (id === 'ring_gold') { g.fillStyle = '#fff3b0'; g.font = `${Math.round(S * 0.32)}px sans-serif`; g.fillText('✦', x + S * 0.86, y + S * 0.02); }
    return;
  }
  const w = W * 0.8, h = H * 0.7, x = cx - w / 2, y = cy - h / 2;
  g.save(); rr(x, y, w, h, 10); g.clip();
  const bg = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  if (id === 'mbg_galaxy') { bg.addColorStop(0, '#4b1f8f'); bg.addColorStop(0.5, '#22124d'); bg.addColorStop(1, '#0b0a24'); }
  else if (id === 'mbg_sakura') { bg.addColorStop(0, '#5a2a4f'); bg.addColorStop(1, '#24163a'); }
  else { bg.addColorStop(0, '#0a1a33'); bg.addColorStop(1, '#120c2c'); }
  g.fillStyle = bg; g.fillRect(x, y, w, h);
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (id === 'mbg_galaxy') for (let i = 0; i < 40; i++) { g.fillStyle = ['#ffffff', '#cfe6ff', '#ffd9fb'][i % 3]; const q = R() < 0.2 ? 2 : 1; g.fillRect(x + R() * w, y + R() * h, q, q); }
  if (id === 'mbg_sakura') for (let i = 0; i < 18; i++) { g.fillStyle = ['#ffc1dc', '#ffe2ef', '#ff9cc6'][i % 3]; g.beginPath(); g.ellipse(x + R() * w, y + R() * h, 3.5, 2, R() * 3, 0, Math.PI * 2); g.fill(); }
  if (id === 'mbg_aurora') for (const [c, o] of [['rgba(40,255,170,.55)', 0.3], ['rgba(60,140,255,.5)', 0.45], ['rgba(190,80,255,.5)', 0.6]] as const) { g.strokeStyle = c; g.lineWidth = h * 0.16; g.beginPath(); g.moveTo(x - 10, y + h * o); g.bezierCurveTo(x + w * 0.3, y + h * (o - 0.3), x + w * 0.6, y + h * (o + 0.25), x + w + 10, y + h * (o - 0.1)); g.stroke(); }
  // a chat bubble on top
  g.fillStyle = 'rgba(20,23,52,.75)'; g.fillRect(x, y, w, h * 0.2);
  g.fillStyle = '#5b6cff'; rr(x + w * 0.45, y + h * 0.55, w * 0.45, h * 0.18, 6); g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)'; rr(x + w * 0.08, y + h * 0.3, w * 0.4, h * 0.16, 6); g.fill();
  g.restore();
  face(x + 6, y + 3, Math.max(8, h * 0.14));
}

/** 1.1.3: shop icons of the name frames - "Nick" in its frame */
function drawNfrIcon(id: string, cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!, W = cv.width, H = cv.height;
  const st: Record<string, { bg: [string, string]; bd: string; gl: string; tx: string; d: string; dc: string }> = {
    nfr_royal: { bg: ['#5a3c08', '#281802'], bd: '#ffd84a', gl: 'rgba(255,200,60,.8)', tx: '#fff3b0', d: '👑', dc: '#ffd84a' },
    nfr_flame: { bg: ['#280600', '#781400'], bd: '#ff6a1c', gl: 'rgba(255,100,0,.9)', tx: '#ffe0a0', d: '🔥', dc: '#ff8a1c' },
    nfr_frost: { bg: ['#1f5a8a', '#0c2440'], bd: '#9ff0ff', gl: 'rgba(120,220,255,.85)', tx: '#eafcff', d: '❄️', dc: '#bff6ff' },
  };
  const s = st[id]; if (!s) return;
  const w = W * 0.62, h = H * 0.36, x = (W - w) / 2, y = (H - h) / 2 + 2;
  g.save(); g.shadowColor = s.gl; g.shadowBlur = 12;
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, s.bg[0]); gr.addColorStop(1, s.bg[1]);
  g.fillStyle = gr; g.fillRect(x, y, w, h); g.restore();
  g.strokeStyle = s.bd; g.lineWidth = 3; g.strokeRect(x, y, w, h);
  g.font = '24px VT323, CubeCyr, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s.tx; g.fillText('Nick', W / 2, y + h / 2 + 1);
  g.font = `${Math.round(h * 0.7)}px sans-serif`; g.fillStyle = s.dc;
  if (id === 'nfr_royal') g.fillText(s.d, W / 2, y - h * 0.32);
  else { g.fillText(s.d, x - h * 0.45, y + h / 2); g.fillText(s.d, x + w + h * 0.45, y + h / 2); }
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}
