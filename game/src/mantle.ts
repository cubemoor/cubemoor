// 1.1.0: Mantle of Kolenius II - a legendary royal cape made for the Esassurar Kolenius II skin (back slot).
// Midnight-purple velvet with golden embroidery, a crimson lining, a glowing golden pumpkin sigil, an ermine collar with
// golden clasps, and embers / soul wisps drifting from the hem. The cape billows when running and in the air.
import * as THREE from 'three';
import type { CosFx } from './cosmetics';

const TW = 20, TH = 34; // texture pixels (2 per model unit)
const W = 10, H = 17; // cape size in model units
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** outer = velvet side, inner = crimson lining, glow = additive mask (sigil face + border) */
export function mantleCanvas(kind: 'outer' | 'inner' | 'glow'): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const g = cv.getContext('2d')!;
  const R = rng(kind === 'inner' ? 5 : 11);
  const px = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const noisy = (base: [number, number, number], k: number, y: number) => { const f = 1.08 - (y / TH) * 0.3, d = (R() - 0.5) * k; return `rgb(${Math.round(base[0] * f + d)},${Math.round(base[1] * f + d)},${Math.round(base[2] * f + d)})`; };
  const pump = [
    '....gG....',
    '....G.....',
    '.YoooooooY',
    'YoOOoooOOoY'.slice(0, 10),
    'oOeeOOeeOo',
    'oOeeOOeeOo',
    'oOOOooOOOo',
    'oOmOmmOmOo',
    'YoommmmooY',
    '.YoooooooY'.slice(0, 10),
  ];
  if (kind === 'glow') {
    // only what glows: the carved face of the sigil, the inner border line and the hem spikes
    pump.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = r[i]; if (c === 'e' || c === 'm') px(5 + i, 7 + j, '#ffd060'); else if (c === 'o' || c === 'O') px(5 + i, 7 + j, 'rgba(255,120,20,0.25)'); } });
    for (let y = 3; y < TH - 3; y++) { px(1, y, 'rgba(255,200,80,0.5)'); px(TW - 2, y, 'rgba(255,200,80,0.5)'); }
    for (let x = 1; x < TW - 1; x++) px(x, TH - 3, 'rgba(255,200,80,0.6)');
    return cv;
  }
  if (kind === 'inner') {
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) px(x, y, noisy([150, 18, 42], 14, y));
    for (let y = 2; y < TH; y += 4) for (let x = (y / 4) % 2 ? 2 : 4; x < TW - 1; x += 4) px(x, y, '#c43050');
    for (let y = 0; y < TH; y++) { px(0, y, '#a8741a'); px(TW - 1, y, '#a8741a'); }
    for (let x = 0; x < TW; x++) { px(x, TH - 1, '#f2c040'); px(x, TH - 2, '#a8741a'); }
    return cv;
  }
  // ---- outer: velvet
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) px(x, y, noisy([96, 50, 146], 14, y));
  // soft folds
  for (const fx of [4, 9, 14]) for (let y = 4; y < TH - 3; y++) px(fx + ((y >> 3) % 2), y, 'rgba(30,10,50,0.45)');
  // embroidered golden diamonds
  for (let y = 21; y < TH - 5; y += 5) for (let x = (y % 2 ? 4 : 6); x < TW - 3; x += 5) { px(x, y, '#c9952a'); px(x - 1, y + 1, '#8a5e16'); px(x + 1, y + 1, '#8a5e16'); px(x, y + 2, '#c9952a'); }
  // golden border + inner line
  for (let y = 0; y < TH; y++) { px(0, y, '#f2c040'); px(TW - 1, y, '#f2c040'); px(1, y, '#7a5212'); px(TW - 2, y, '#7a5212'); }
  // top band (under the collar)
  for (let x = 0; x < TW; x++) { px(x, 0, '#1a0c28'); px(x, 1, '#f2c040'); px(x, 2, '#a8741a'); }
  // hem: gold band with spikes and little orange gems
  for (let x = 0; x < TW; x++) { px(x, TH - 1, '#a8741a'); px(x, TH - 2, '#f2c040'); px(x, TH - 3, '#fff0a0'); if (x % 3 === 1) { px(x, TH - 4, '#f2c040'); px(x, TH - 5, '#a8741a'); } }
  for (let x = 2; x < TW - 1; x += 6) px(x, TH - 2, '#ff6a00');
  // the golden pumpkin sigil with a halo ring
  for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; px(Math.round(9.5 + Math.cos(t) * 7.2), Math.round(11.5 + Math.sin(t) * 6.6), '#a8741a'); }
  const C: Record<string, string> = { o: '#ff7a10', O: '#ffa53a', Y: '#f2c040', e: '#3a1000', m: '#3a1000', g: '#3fa14a', G: '#2a7a34' };
  pump.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = C[r[i]]; if (c) px(5 + i, 7 + j, c); } });
  // a small crown above the sigil
  for (const [x, y] of [[7, 4], [9, 3], [10, 3], [12, 4], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5], [12, 5]] as const) px(x, y, '#f2c040');
  px(9, 4, '#b44cff'); px(10, 4, '#ff6a00');
  return cv;
}
function tex(cv: HTMLCanvasElement) { const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; }
function ermineTex() {
  const cv = document.createElement('canvas'); cv.width = 24; cv.height = 6;
  const g = cv.getContext('2d')!;
  const R = rng(3);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 24; x++) { const v = 238 + Math.round((R() - 0.5) * 22); g.fillStyle = `rgb(${v},${v - 4},${v + 8})`; g.fillRect(x, y, 1, 1); }
  g.fillStyle = '#141018'; for (let x = 1; x < 24; x += 4) { g.fillRect(x, (x >> 2) % 2 ? 1 : 3, 1, 2); }
  return tex(cv);
}
function softTex(rgb: string) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.4, `rgba(${rgb},0.6)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(cv);
}

export class Mantle implements CosFx {
  readonly group = new THREE.Group();
  private geo: THREE.PlaneGeometry;
  private base: Float32Array;
  private mats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private texs: THREE.Texture[] = [];
  private outer: THREE.MeshBasicMaterial; private inner: THREE.MeshBasicMaterial; private glow: THREE.MeshBasicMaterial;
  private gems: THREE.MeshBasicMaterial; private gold: THREE.MeshBasicMaterial; private erm: THREE.MeshBasicMaterial;
  private gemGlow: THREE.SpriteMaterial[] = [];
  private motes: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; soul: boolean }[] = [];
  private lift = 0.1;
  private t = Math.random() * 10;
  constructor() {
    const top = 2.6; // body top relative to the wings anchor (0, 3.5, -2.4 on the body)
    this.geo = new THREE.PlaneGeometry(W, H, 6, 12);
    this.geo.translate(0, -H / 2, 0);
    this.base = (this.geo.attributes.position.array as Float32Array).slice();
    this.geos.push(this.geo);
    const to = tex(mantleCanvas('outer')), ti = tex(mantleCanvas('inner')), tg = tex(mantleCanvas('glow'));
    this.texs.push(to, ti, tg);
    this.outer = new THREE.MeshBasicMaterial({ map: to, side: THREE.BackSide });
    this.inner = new THREE.MeshBasicMaterial({ map: ti, side: THREE.FrontSide });
    this.glow = new THREE.MeshBasicMaterial({ map: tg, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mats.push(this.outer, this.inner, this.glow);
    const cape = new THREE.Group(); cape.position.set(0, top, 0.15);
    // the outer side faces backwards: flip the texture so the sigil reads the right way from behind
    to.wrapS = THREE.RepeatWrapping; to.repeat.x = -1; tg.wrapS = THREE.RepeatWrapping; tg.repeat.x = -1;
    cape.add(new THREE.Mesh(this.geo, this.outer), new THREE.Mesh(this.geo, this.inner), new THREE.Mesh(this.geo, this.glow));
    this.group.add(cape);
    // ermine collar around the shoulders, golden clasps with orange gems and a chain on the chest
    const et = ermineTex(); this.texs.push(et);
    this.erm = new THREE.MeshBasicMaterial({ map: et }); this.gold = new THREE.MeshBasicMaterial({ color: 0xf2c040 }); this.gems = new THREE.MeshBasicMaterial({ color: 0xff6a00 });
    this.mats.push(this.erm, this.gold, this.gems);
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const gg = new THREE.BoxGeometry(w, h, d); this.geos.push(gg); const me = new THREE.Mesh(gg, m); me.position.set(x, y, z); this.group.add(me); return me; };
    box(9.2, 1.5, 5.0, this.erm, 0, top - 0.3, 2.4);
    box(10.4, 1.1, 1.2, this.erm, 0, top - 0.1, -0.05);
    for (const s of [-1, 1]) {
      box(1.4, 1.4, 0.5, this.gold, s * 2.6, top - 1.5, 4.95);
      const gm = box(0.8, 0.8, 0.4, this.gems, s * 2.6, top - 1.5, 5.25); gm.rotation.z = Math.PI / 4;
      const sm = new THREE.SpriteMaterial({ map: softTex('255,140,40'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 });
      this.gemGlow.push(sm); this.mats.push(sm); this.texs.push(sm.map!);
      const sp = new THREE.Sprite(sm); sp.position.set(s * 2.6, top - 1.5, 5.5); sp.scale.setScalar(2.6); this.group.add(sp);
    }
    box(3.8, 0.3, 0.3, this.gold, 0, top - 1.9, 4.95);
    // embers and violet soul wisps rising from the hem
    const ember = softTex('255,150,50'), soul = softTex('190,110,255'); this.texs.push(ember, soul);
    for (let i = 0; i < 10; i++) {
      const isSoul = i % 4 === 3;
      const m = new THREE.SpriteMaterial({ map: isSoul ? soul : ember, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      this.mats.push(m);
      const s = new THREE.Sprite(m); this.group.add(s);
      this.motes.push({ s, v: new THREE.Vector3(), life: -i * 0.3, max: 1, soul: isSoul });
    }
  }
  update(dt: number, speed: number, air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = bright ? Math.max(0.6, (bright.r + bright.g + bright.b) / 3) : 1;
    const want = air ? 0.85 : Math.min(0.75, 0.08 + speed * 0.11);
    this.lift += (want - this.lift) * Math.min(1, dt * 3);
    // bend the cape: every row turns further back the lower it is, plus a travelling ripple
    const p = this.geo.attributes.position.array as Float32Array, B = this.base;
    const amp = 0.18 + this.lift * 0.45, sp = 3 + speed * 0.5;
    for (let i = 0; i < p.length; i += 3) {
      const x = B[i], d = -B[i + 1]; // 0 at the top .. H at the hem
      const v = d / H;
      const a = 0.06 + this.lift * (0.35 + 0.65 * v);
      const wave = Math.sin(this.t * sp - v * 5 + x * 0.35) * amp * v;
      p[i] = x * (1 - v * 0.06);
      p[i + 1] = -d * Math.cos(a);
      p[i + 2] = -d * Math.sin(a) - wave - 0.02 * v * Math.abs(x);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeBoundingSphere();
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.2);
    this.outer.color.setScalar(b); this.inner.color.setScalar(b); this.erm.color.setScalar(b);
    this.glow.opacity = 0.45 + 0.55 * pulse;
    this.gold.color.setHex(0xf2c040).multiplyScalar(b * (0.9 + 0.25 * Math.max(0, Math.sin(this.t * 1.7)) ** 6));
    this.gems.color.setHex(0xff6a00).multiplyScalar(0.85 + 0.35 * pulse);
    for (const m of this.gemGlow) m.opacity = 0.35 + 0.45 * pulse;
    // motes come off the hem
    const hemY = 2.6 - H * Math.cos(0.06 + this.lift), hemZ = -H * Math.sin(0.06 + this.lift);
    for (const m of this.motes) {
      m.life -= dt;
      if (m.life <= 0) {
        m.max = m.life = (m.soul ? 1.8 : 1.1) + Math.random() * 0.8;
        m.s.position.set((Math.random() - 0.5) * W, hemY + Math.random() * 4, hemZ + 0.15 - Math.random() * 0.6);
        m.v.set((Math.random() - 0.5) * 1.2, m.soul ? 2.2 + Math.random() : 1.2 + Math.random() * 1.5, -0.4 - Math.random() * 0.8);
      }
      m.s.position.addScaledVector(m.v, dt);
      if (m.soul) m.s.position.x += Math.sin(this.t * 3 + m.max * 7) * dt * 1.5;
      const k = Math.min(1, (m.max - m.life) * 4) * Math.min(1, m.life * 2);
      (m.s.material as THREE.SpriteMaterial).opacity = Math.max(0, k) * (m.soul ? 0.7 : 0.9);
      m.s.scale.setScalar((m.soul ? 1.6 : 0.8) * (0.6 + 0.4 * k));
    }
  }
  dispose() { this.geos.forEach((g) => g.dispose()); this.mats.forEach((m) => m.dispose()); this.texs.forEach((t) => t.dispose()); }
}

/** shop card icon: the cape from behind with its glow and collar */
export function drawMantleIcon(cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const gl = g.createRadialGradient(cv.width / 2, cv.height / 2, 3, cv.width / 2, cv.height / 2, cv.width / 2);
  gl.addColorStop(0, 'rgba(255,170,50,0.65)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gl; g.fillRect(0, 0, cv.width, cv.height);
  const s = Math.max(1, Math.floor((cv.height - 6) / TH));
  const w = TW * s, x0 = Math.round((cv.width - w) / 2), y0 = Math.round((cv.height - TH * s) / 2) + 1;
  // slightly flared: draw row by row a bit wider towards the hem
  const src = mantleCanvas('outer'), glow = mantleCanvas('glow');
  for (let y = 0; y < TH; y++) {
    const f = 1 + (y / TH) * 0.25, ww = Math.round(w * f);
    g.drawImage(src, 0, y, TW, 1, Math.round(cv.width / 2 - ww / 2), y0 + y * s, ww, s);
    g.globalCompositeOperation = 'lighter'; g.drawImage(glow, 0, y, TW, 1, Math.round(cv.width / 2 - ww / 2), y0 + y * s, ww, s); g.globalCompositeOperation = 'source-over';
  }
  // ermine collar
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 3 === 1 ? '#141018' : '#f4f0ff'; g.fillRect(x0 - s * 2 + i * Math.ceil((w + s * 4) / 12), y0 - s, Math.ceil((w + s * 4) / 12), s * 2); }
  g.fillStyle = '#f2c040'; g.fillRect(x0 - s, y0 + s, s, s); g.fillRect(x0 + w, y0 + s, s, s);
}
