// 1.0.8: Halloween cosmetics - pumpkin head, witch hat, devil horns (head) and bone necklace, scarf, soul amulet (neck).
// Head items live in the head group (model units: head 8x8x8 from y=0 up), neck items on the body mesh (centre; top at y=6, front z=2).
import * as THREE from 'three';

export interface HwFx { group: THREE.Group; update(dt: number, speed: number, air: boolean, bright?: THREE.Color): void; dispose(): void }
const lum = (b?: THREE.Color) => (b ? Math.max(0.6, (b.r + b.g + b.b) / 3) : 1);
const glowCache = new Map<string, THREE.CanvasTexture>();
function glowTex(rgb: string): THREE.CanvasTexture {
  let t = glowCache.get(rgb); if (t) return t;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.4, `rgba(${rgb},0.55)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  t = new THREE.CanvasTexture(cv); glowCache.set(rgb, t); return t;
}

export abstract class BoxFx implements HwFx {
  readonly group = new THREE.Group();
  protected geos: THREE.BufferGeometry[] = [];
  protected tint: { m: THREE.MeshBasicMaterial; c: number }[] = [];
  protected own: THREE.Material[] = [];
  protected t = Math.random() * 10;
  protected box(w: number, h: number, d: number) { const g = new THREE.BoxGeometry(w, h, d); this.geos.push(g); return g; }
  /** a material that follows the world light */
  protected mat(c: number) { const m = new THREE.MeshBasicMaterial({ color: c }); this.tint.push({ m, c }); return m; }
  /** a glowing material (not darkened at night) */
  protected lit(c: number) { const m = new THREE.MeshBasicMaterial({ color: c }); this.own.push(m); return m; }
  protected cube(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.group) {
    const o = new THREE.Mesh(this.box(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o;
  }
  protected sprite(rgb: string, c: number, k: number, parent: THREE.Object3D = this.group) {
    const m = new THREE.SpriteMaterial({ map: glowTex(rgb), color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.own.push(m); const s = new THREE.Sprite(m); s.scale.setScalar(k); parent.add(s); return s;
  }
  update(dt: number, speed: number, air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = lum(bright);
    for (const { m, c } of this.tint) m.color.setHex(c).multiplyScalar(b);
    this.tick(dt, speed, air);
  }
  protected abstract tick(dt: number, speed: number, air: boolean): void;
  dispose() { this.geos.forEach((g) => g.dispose()); this.tint.forEach((x) => x.m.dispose()); this.own.forEach((m) => m.dispose()); }
}

/** pixel map -> boxes on a plane (x right, y down), centred on (cx, cy) */
function pixBoxes(fx: { cubeAt: (x: number, y: number, ch: string) => void }, rows: string[], u: number, cx: number, cy: number) {
  const w = Math.max(...rows.map((r) => r.length));
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') fx.cubeAt(cx + (i - (w - 1) / 2) * u, cy - (j - (rows.length - 1) / 2) * u, r[i]); });
}

// ------------------------------------------------------------------ jack-o'-lantern head
export class PumpkinHead extends BoxFx {
  private face: THREE.MeshBasicMaterial;
  private glow: THREE.Sprite;
  private embers: { s: THREE.Sprite; v: THREE.Vector3; life: number }[] = [];
  constructor() {
    super();
    const H = 5.1, Y = 4.2;
    const base = this.mat(0xee7a1c), rib = this.mat(0xc95a0e), top = this.mat(0xf79a3a), dark = this.mat(0x6e2a06);
    this.cube(H * 2, 9.2, H * 2, base, 0, Y, 0);
    this.cube(H * 2 - 1.6, 0.8, H * 2 - 1.6, top, 0, Y + 4.9, 0);
    this.cube(H * 2 - 1.6, 0.6, H * 2 - 1.6, rib, 0, Y - 4.8, 0);
    // vertical ribs on every side (the front only near the edges, the face is carved there)
    for (let s = 0; s < 4; s++) {
      const g = new THREE.Group(); g.rotation.y = (s * Math.PI) / 2; this.group.add(g);
      const xs = s === 0 ? [-4.3, 4.3] : [-2.6, 2.6];
      for (const x of xs) this.cube(0.8, 8.6, 0.3, rib, x, Y, H + 0.1, g);
      this.cube(0.8, 8.8, 0.8, rib, H, Y, H, g); // rounded corners
    }
    // carved glowing face
    this.face = this.lit(0xffc93a);
    const inner = this.lit(0xff8a1a);
    const rows = [
      '.YY.....YY.',
      'YYYY...YYYY',
      'YYYY...YYYY',
      '.....Y.....',
      '....YYY....',
      'Y.........Y',
      'YYY.Y.Y.YYY',
      '.YYYYYYYYY.',
      '..YY.Y.YY..',
    ];
    pixBoxes({ cubeAt: (x, y) => { this.cube(0.8, 0.8, 0.2, this.face, x, y, H + 0.06); this.cube(0.8, 0.8, 0.1, inner, x, y, H - 0.02); } }, rows, 0.8, 0, Y + 0.2);
    this.glow = this.sprite('255,170,60', 0xffa040, 9); this.glow.position.set(0, Y + 0.3, H + 1.2);
    // stem, leaf and a curly vine on top
    const stem = this.cube(1.5, 2.4, 1.5, this.mat(0x5b3a1a), 0.3, Y + 6.2, 0); stem.rotation.z = -0.18;
    const sc = this.cube(1.0, 0.8, 1.0, dark, 0.7, Y + 7.6, 0); sc.rotation.z = -0.3;
    const leafM = this.mat(0x4fae3a);
    const leaf = this.cube(2.6, 0.3, 1.6, leafM, 2.2, Y + 5.5, 0.6); leaf.rotation.set(0.1, -0.4, -0.25);
    for (let i = 0; i < 4; i++) { const a = i * 1.3; this.cube(0.4, 0.4, 0.4, leafM, -1.2 - Math.cos(a) * 0.9, Y + 5.6 + i * 0.35, Math.sin(a) * 0.9); }
    for (let i = 0; i < 4; i++) { const s = this.sprite('255,150,50', 0xffb050, 0.8); this.embers.push({ s, v: new THREE.Vector3(), life: -i * 0.5 }); }
  }
  protected tick(dt: number) {
    const f = 0.78 + 0.14 * Math.sin(this.t * 9) + 0.08 * Math.sin(this.t * 23 + 1);
    this.face.color.setRGB(1, 0.62 + 0.25 * f, 0.15 + 0.2 * f);
    (this.glow.material as THREE.SpriteMaterial).opacity = 0.35 + 0.35 * f;
    this.glow.scale.setScalar(8 + 2 * f);
    for (const e of this.embers) {
      e.life -= dt;
      if (e.life <= 0) { e.life = 1.2 + Math.random(); e.s.position.set((Math.random() - 0.5) * 6, 9.6, (Math.random() - 0.5) * 6); e.v.set((Math.random() - 0.5) * 1.5, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 1.5); }
      e.s.position.addScaledVector(e.v, dt);
      (e.s.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.min(1, e.life)) * 0.9;
    }
  }
}

// ------------------------------------------------------------------ witch hat with a hanging spider
export class WitchHat extends BoxFx {
  private cone = new THREE.Group();
  private spider = new THREE.Group();
  private thread: THREE.Mesh;
  private wisps: { s: THREE.Sprite; ph: number; r: number }[] = [];
  private buckle: THREE.MeshBasicMaterial;
  constructor() {
    super();
    const Y = 8.6;
    const brim = this.mat(0x3c2160), brimL = this.mat(0x5a3488), band = this.mat(0xff8a1e), bandD = this.mat(0xd8650c);
    this.cube(15, 0.5, 15, brim, 0, Y + 0.3, 0);
    this.cube(13, 0.3, 13, brimL, 0, Y + 0.6, 0);
    for (let s = 0; s < 4; s++) { const g = new THREE.Group(); g.rotation.y = (s * Math.PI) / 2; this.group.add(g); this.cube(15, 0.4, 0.6, brimL, 0, Y + 0.05, 7.2, g); }
    this.cube(9.4, 1.5, 9.4, band, 0, Y + 1.5, 0);
    this.cube(9.5, 0.3, 9.5, bandD, 0, Y + 0.85, 0);
    this.buckle = this.lit(0xffd34a);
    this.cube(2.6, 2.0, 0.3, this.buckle, 0, Y + 1.5, 4.8);
    this.cube(1.4, 0.9, 0.35, bandD, 0, Y + 1.5, 4.85);
    // the cone: shrinking layers that bend backwards
    this.cone.position.set(0, Y + 2.25, 0); this.group.add(this.cone);
    const pa = this.mat(0x5e3690), pb = this.mat(0x4c2a78);
    const sizes = [8.6, 7.7, 6.8, 5.9, 5.0, 4.2, 3.4, 2.7, 2.0, 1.4, 1.0];
    let parent: THREE.Object3D = this.cone;
    sizes.forEach((w, i) => {
      const g = new THREE.Group(); g.position.y = i ? 1.2 : 0; g.rotation.x = i > 5 ? -0.16 : -0.02; parent.add(g);
      this.cube(w, 1.25, w, i % 2 ? pb : pa, 0, 0.6, 0, g);
      parent = g;
    });
    const star = this.sprite('255,230,120', 0xffe680, 2.2, parent); star.position.y = 1.4;
    // a crescent moon pin on the band
    const moon = this.lit(0xfff1a0);
    for (const [x, y] of [[0, 0], [0.5, 0.5], [0.5, -0.5], [1.0, 0.9], [1.0, -0.9]]) this.cube(0.5, 0.5, 0.3, moon, 3.0 + x * 0.6, Y + 1.5 + y, 4.8);
    // spider on a thread from the brim
    this.thread = this.cube(0.12, 1, 0.12, this.lit(0xdddddd), 0, 0, 0);
    this.group.add(this.spider);
    const sb = this.mat(0x141018);
    this.cube(1.2, 0.8, 1.3, sb, 0, 0, 0, this.spider);
    this.cube(0.8, 0.6, 0.7, sb, 0, 0.1, 0.9, this.spider);
    const eye = this.lit(0xff3030);
    this.cube(0.2, 0.2, 0.1, eye, -0.2, 0.2, 1.26, this.spider); this.cube(0.2, 0.2, 0.1, eye, 0.2, 0.2, 1.26, this.spider);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const l = this.cube(1.4, 0.15, 0.15, sb, sx * 1.1, -0.2, -0.4 + k * 0.4, this.spider); l.rotation.z = sx * -0.5; }
    // magic wisps circling the cone
    for (let i = 0; i < 3; i++) this.wisps.push({ s: this.sprite('190,120,255', 0xc890ff, 1.4), ph: (i / 3) * Math.PI * 2, r: 5.5 });
  }
  protected tick(_dt: number, speed: number) {
    this.cone.rotation.z = Math.sin(this.t * 1.6) * 0.04 + Math.min(speed, 6) * 0.008;
    this.cone.rotation.x = -Math.min(speed, 6) * 0.02;
    const len = 4.2 + Math.sin(this.t * 1.3) * 1.4, sx = 6.6, sz = 2.5;
    this.thread.scale.y = len; this.thread.position.set(sx, 8.7 - len / 2, sz);
    this.spider.position.set(sx, 8.4 - len, sz); this.spider.rotation.y = Math.sin(this.t * 0.9) * 0.6;
    this.buckle.color.setRGB(1, 0.78 + 0.1 * Math.sin(this.t * 3), 0.3);
    for (const w of this.wisps) {
      const a = w.ph + this.t * 1.1;
      w.s.position.set(Math.cos(a) * w.r, 13 + Math.sin(this.t * 2 + w.ph) * 2.5, Math.sin(a) * w.r);
      (w.s.material as THREE.SpriteMaterial).opacity = 0.5 + 0.4 * Math.sin(this.t * 4 + w.ph * 3);
    }
  }
}

// ------------------------------------------------------------------ devil horns with embers
export class DevilHorns extends BoxFx {
  private tips: THREE.MeshBasicMaterial;
  private embers: { s: THREE.Sprite; v: THREE.Vector3; life: number; side: number }[] = [];
  private tipAt: THREE.Vector3[] = [];
  constructor() {
    super();
    const cols = [0xa01418, 0xc4201e, 0xe03424, 0xf2502c];
    this.tips = this.lit(0xff7a2a);
    for (const sx of [-1, 1]) {
      let parent: THREE.Object3D = this.group;
      const root = new THREE.Group(); root.position.set(sx * 2.9, 8.4, 0.6); root.rotation.z = -sx * 0.55; root.scale.setScalar(1.35); this.group.add(root); parent = root;
      const seg = [[1.9, 1.5], [1.6, 1.4], [1.3, 1.3], [1.0, 1.2], [0.7, 1.0]];
      seg.forEach(([w, h], i) => {
        const g = new THREE.Group(); g.position.y = i ? seg[i - 1][1] * 0.85 : 0; g.rotation.z = i ? sx * 0.32 : 0; g.rotation.x = i ? -0.08 : 0; parent.add(g);
        this.cube(w, h, w, i === seg.length - 1 ? this.tips : this.mat(cols[Math.min(i, 3)]), 0, h / 2, 0, g);
        parent = g;
      });
      const tip = new THREE.Object3D(); tip.position.y = 1.1; parent.add(tip);
      this.tipAt.push(new THREE.Vector3()); (tip as any).__i = this.tipAt.length - 1; this.tipObj.push(tip);
      const gl = this.sprite('255,90,40', 0xff6030, 2.6, tip); void gl;
    }
    for (let i = 0; i < 6; i++) this.embers.push({ s: this.sprite('255,120,40', 0xff8a3a, 0.7), v: new THREE.Vector3(), life: -i * 0.3, side: i % 2 });
  }
  private tipObj: THREE.Object3D[] = [];
  protected tick(dt: number) {
    const f = 0.75 + 0.25 * Math.sin(this.t * 7);
    this.tips.color.setRGB(1, 0.35 + 0.25 * f, 0.1);
    this.group.updateMatrixWorld();
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    this.tipObj.forEach((o, i) => this.tipAt[i].setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv));
    for (const e of this.embers) {
      e.life -= dt;
      if (e.life <= 0) { e.life = 0.8 + Math.random() * 0.6; e.s.position.copy(this.tipAt[e.side]); e.v.set((Math.random() - 0.5) * 1.2, 2 + Math.random() * 2, (Math.random() - 0.5) * 1.2); }
      e.s.position.addScaledVector(e.v, dt);
      (e.s.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.min(1, e.life * 1.5)) * 0.9;
      e.s.scale.setScalar(0.4 + 0.6 * Math.max(0, e.life));
    }
  }
}

// ------------------------------------------------------------------ bone necklace with a skull
export class BoneNecklace extends BoxFx {
  private pend = new THREE.Group();
  private eyes: THREE.MeshBasicMaterial;
  constructor() {
    super();
    const bone = this.mat(0xf1e8cc), boneD = this.mat(0xcfc29c), cord = this.mat(0x3a2414);
    // cord around the top of the body
    this.cube(0.35, 0.35, 4.6, cord, -4.15, 5.7, 0); this.cube(0.35, 0.35, 4.6, cord, 4.15, 5.7, 0);
    this.cube(8.6, 0.35, 0.35, cord, 0, 5.7, -2.25);
    // bones along a V on the chest
    const pts: [number, number][] = [];
    for (let i = 0; i <= 8; i++) { const k = i / 8 * 2 - 1; pts.push([k * 3.9, 5.6 - (1 - k * k) * 2.2]); }
    for (let i = 0; i < 8; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      const g = new THREE.Group(); g.position.set((x0 + x1) / 2, (y0 + y1) / 2, 2.35); g.rotation.z = Math.atan2(y1 - y0, x1 - x0); this.group.add(g);
      if (i % 2) { this.cube(0.9, 0.42, 0.42, bone, 0, 0, 0, g); for (const e of [-0.5, 0.5]) { this.cube(0.35, 0.75, 0.6, boneD, e, 0, 0, g); } }
      else this.cube(0.9, 0.3, 0.3, cord, 0, 0, 0, g);
    }
    // the skull pendant
    this.pend.position.set(0, 3.4, 2.45); this.group.add(this.pend);
    this.cube(0.3, 0.6, 0.3, cord, 0, 0, 0, this.pend);
    this.cube(2.2, 1.9, 0.7, bone, 0, -1.3, 0.1, this.pend);
    this.cube(1.5, 0.7, 0.6, boneD, 0, -2.5, 0.1, this.pend);
    this.eyes = this.lit(0x55ff99);
    this.cube(0.55, 0.55, 0.2, this.eyes, -0.5, -1.2, 0.48, this.pend); this.cube(0.55, 0.55, 0.2, this.eyes, 0.5, -1.2, 0.48, this.pend);
    this.cube(0.3, 0.35, 0.2, this.lit(0x1a1410), 0, -1.75, 0.48, this.pend);
    for (const x of [-0.45, 0, 0.45]) this.cube(0.15, 0.4, 0.2, this.lit(0x2a2018), x, -2.55, 0.42, this.pend);
    const gl = this.sprite('90,255,150', 0x60ff9a, 2.2, this.pend); gl.position.set(0, -1.2, 0.7);
  }
  protected tick(_dt: number, speed: number) {
    this.pend.rotation.x = -Math.min(speed, 6) * 0.05 - Math.abs(Math.sin(this.t * 7)) * Math.min(speed, 6) * 0.02;
    this.pend.rotation.z = Math.sin(this.t * 1.5) * 0.08;
    const k = 0.7 + 0.3 * Math.sin(this.t * 3);
    this.eyes.color.setRGB(0.3 * k, k, 0.55 * k);
  }
}

// ------------------------------------------------------------------ knitted Halloween scarf
export class HwScarf extends BoxFx {
  private tails: THREE.Group[][] = [];
  constructor() {
    super();
    const cols = [this.mat(0xff8a1e), this.mat(0x6a2fa0), this.mat(0x1c1426)];
    const fr = this.mat(0xffb35a);
    // a wrap around the neck: striped segments on all four sides
    const Y = 5.3;
    for (let i = 0; i < 9; i++) this.cube(1.02, 1.9, 0.9, cols[i % 3], -4.1 + i * 1.02, Y, 2.45);
    for (let i = 0; i < 9; i++) this.cube(1.02, 1.9, 0.9, cols[(i + 1) % 3], -4.1 + i * 1.02, Y, -2.45);
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) this.cube(0.9, 1.9, 1.0, cols[(i + 2) % 3], sx * 4.6, Y, -2 + i * 1.0);
    this.cube(2.0, 1.6, 1.0, cols[0], -2.1, Y - 0.9, 2.9); // the knot
    // two hanging tails: one on the chest, one flowing behind
    const tail = (x: number, z: number, n: number, back: boolean) => {
      const segs: THREE.Group[] = [];
      let parent: THREE.Object3D = this.group;
      for (let i = 0; i < n; i++) {
        const g = new THREE.Group(); g.position.set(i ? 0 : x, i ? -1.2 : Y - 1.4, i ? 0 : z); parent.add(g);
        this.cube(1.8, 1.25, 0.5, cols[i % 3], 0, -0.6, 0, g);
        segs.push(g); parent = g;
      }
      for (const fx of [-0.6, 0, 0.6]) this.cube(0.3, 0.7, 0.3, fr, fx, -1.5, 0, parent);
      this.tails.push(segs); void back;
    };
    tail(-2.4, 3.0, 5, false);
    tail(1.6, -3.0, 4, true);
  }
  protected tick(_dt: number, speed: number) {
    const s = Math.min(speed, 6) / 6;
    this.tails[0].forEach((g, i) => { g.rotation.x = s * 0.18 + Math.sin(this.t * 2.2 - i * 0.6) * 0.05; g.rotation.z = Math.sin(this.t * 1.7 - i * 0.5) * 0.06; });
    this.tails[1].forEach((g, i) => { g.rotation.x = -(i ? 0.25 : 0.6) * s * 2 - 0.08 - Math.sin(this.t * 9 - i) * 0.12 * s; g.rotation.z = Math.sin(this.t * 3 - i * 0.7) * (0.05 + s * 0.12); });
  }
}

// ------------------------------------------------------------------ soul amulet
export class SoulAmulet extends BoxFx {
  private pend = new THREE.Group();
  private gem: THREE.MeshBasicMaterial;
  private glow: THREE.Sprite;
  private wisps: { s: THREE.Sprite; tr: THREE.Sprite[]; hist: THREE.Vector3[]; ph: number }[] = [];
  constructor() {
    super();
    const ch = this.mat(0xffd34a), chD = this.mat(0xc08a24);
    this.cube(0.3, 0.3, 4.6, chD, -4.15, 5.75, 0); this.cube(0.3, 0.3, 4.6, chD, 4.15, 5.75, 0); this.cube(8.6, 0.3, 0.3, chD, 0, 5.75, -2.25);
    for (let i = 0; i <= 10; i++) { const k = i / 10 * 2 - 1; this.cube(0.45, 0.45, 0.3, i % 2 ? ch : chD, k * 3.9, 5.6 - (1 - k * k) * 2.4, 2.3); }
    this.pend.position.set(0, 2.6, 2.5); this.group.add(this.pend);
    const fr = this.mat(0xffd34a), frD = this.mat(0xb07812);
    const d = this.cube(2.7, 2.7, 0.45, frD, 0, -1.1, 0, this.pend); d.rotation.z = Math.PI / 4;
    const d2 = this.cube(2.2, 2.2, 0.55, fr, 0, -1.1, 0.05, this.pend); d2.rotation.z = Math.PI / 4;
    this.gem = this.lit(0xa45cff);
    const g1 = this.cube(1.5, 1.5, 0.75, this.gem, 0, -1.1, 0.1, this.pend); g1.rotation.z = Math.PI / 4;
    const hl = this.cube(0.45, 0.45, 0.2, this.lit(0xf2e0ff), -0.25, -0.8, 0.5, this.pend); hl.rotation.z = Math.PI / 4;
    this.glow = this.sprite('170,100,255', 0xb070ff, 4, this.pend); this.glow.position.set(0, -1.1, 0.8);
    for (let i = 0; i < 3; i++) {
      const tr: THREE.Sprite[] = [];
      for (let k = 0; k < 4; k++) { const s = this.sprite('120,255,190', 0x80ffc0, 0.7 - k * 0.12); (s.material as THREE.SpriteMaterial).opacity = 0.5 - k * 0.1; tr.push(s); }
      this.wisps.push({ s: this.sprite('140,255,200', 0xa0ffd0, 1.0), tr, hist: [], ph: (i / 3) * Math.PI * 2 });
    }
  }
  protected tick(_dt: number, speed: number) {
    this.pend.rotation.x = -Math.min(speed, 6) * 0.05;
    this.pend.position.z = 2.5 + Math.sin(this.t * 1.6) * 0.15;
    const k = 0.5 + 0.5 * Math.sin(this.t * 2.2);
    this.gem.color.setRGB(0.55 + 0.25 * k, 0.3 + 0.5 * (1 - k), 1);
    (this.glow.material as THREE.SpriteMaterial).opacity = 0.4 + 0.35 * k;
    for (const w of this.wisps) {
      const a = w.ph + this.t * 1.8;
      const p = new THREE.Vector3(Math.cos(a) * 3.2, 1.6 + Math.sin(a * 2) * 0.8, 2.6 + Math.sin(a) * 2.2);
      w.s.position.copy(p);
      w.hist.unshift(p); if (w.hist.length > 12) w.hist.pop();
      w.tr.forEach((s, i) => { const h = w.hist[Math.min(w.hist.length - 1, (i + 1) * 2)]; if (h) s.position.copy(h); });
    }
  }
}


// ------------------------------------------------------------------ 1.1.1: free items (unlocked by playing)
/** red fighter headband with a star and two fluttering tails */
class FrBand extends BoxFx {
  private tails: THREE.Group[][] = [];
  constructor() {
    super();
    const red = this.mat(0xd8262e), dark = this.mat(0xa81a22), star = this.lit(0xfff1c8);
    const Y = 5.7;
    this.cube(8.9, 1.7, 0.6, red, 0, Y, 4.3); this.cube(8.9, 1.7, 0.6, red, 0, Y, -4.3);
    this.cube(0.6, 1.7, 8.9, red, 4.3, Y, 0); this.cube(0.6, 1.7, 8.9, red, -4.3, Y, 0);
    this.cube(8.9, 0.3, 0.7, dark, 0, Y - 0.7, 4.32); this.cube(8.9, 0.3, 0.7, dark, 0, Y - 0.7, -4.32);
    this.cube(1.7, 1.7, 0.25, star, 0, Y, 4.72); this.cube(0.6, 2.4, 0.2, star, 0, Y, 4.8); this.cube(2.4, 0.6, 0.2, star, 0, Y, 4.8);
    this.cube(1.6, 1.6, 1.2, dark, 0, Y, -4.9); // the knot
    for (const sx of [-1, 1]) {
      const segs: THREE.Group[] = []; let parent: THREE.Object3D = this.group;
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group(); g.position.set(i ? 0 : sx * 0.7, i ? -1.4 : Y - 0.6, i ? 0 : -5.2); parent.add(g);
        this.cube(1.0, 1.5, 0.35, i % 2 ? dark : red, 0, -0.7, 0, g); segs.push(g); parent = g;
      }
      this.tails.push(segs);
    }
  }
  protected tick(_dt: number, speed: number) {
    const s = Math.min(speed, 6) / 6;
    this.tails.forEach((segs, k) => segs.forEach((g, i) => { g.rotation.x = -0.25 - s * 0.35 - Math.sin(this.t * 7 - i * 0.9 + k) * 0.12 * (0.4 + s); g.rotation.z = Math.sin(this.t * 3 - i * 0.6 + k * 2) * 0.1; }));
  }
}
/** blue gamer cap with a visor */
class FrCap extends BoxFx {
  constructor() {
    super();
    const b = this.mat(0x2f6fd8), bd = this.mat(0x24569f), v = this.mat(0x1f4a8c), w = this.lit(0xffffff);
    this.cube(8.9, 2.3, 8.9, b, 0, 7.85, 0);
    this.cube(8.0, 0.8, 8.0, b, 0, 9.4, 0);
    this.cube(1.0, 0.6, 1.0, w, 0, 10.0, 0);
    this.cube(9.0, 0.5, 9.0, bd, 0, 6.85, 0);
    const vi = this.cube(8.4, 0.5, 4.0, v, 0, 6.9, 6.7); vi.rotation.x = 0.12;
    this.cube(2.6, 1.3, 0.2, w, 0, 8.0, 4.5); this.cube(1.4, 0.7, 0.25, b, 0, 8.0, 4.52);
  }
  protected tick() { /* static */ }
}
/** a red bow tie on a white collar */
class FrBow extends BoxFx {
  private bow = new THREE.Group();
  constructor() {
    super();
    const r = this.mat(0xd8262e), d = this.mat(0x7a0f16), w = this.mat(0xf4f4f4);
    this.cube(8.5, 0.5, 4.5, w, 0, 5.75, 0);
    this.bow.position.set(0, 5.1, 2.5); this.group.add(this.bow);
    for (const sx of [-1, 1]) { this.cube(1.9, 1.7, 0.6, r, sx * 1.5, 0, 0, this.bow); this.cube(0.5, 1.2, 0.7, d, sx * 1.0, 0, 0.02, this.bow); }
    this.cube(1.0, 1.1, 0.9, d, 0, 0, 0.1, this.bow);
  }
  protected tick(_dt: number, speed: number) { this.bow.scale.setScalar(1 + Math.sin(this.t * 6) * 0.03 * Math.min(1, speed)); }
}
export const FR_HEAD = ['fr_band', 'fr_cap'];
export const FR_NECK = ['fr_bow'];

export const HW_HEAD = ['hw_pumpkin', 'hw_witch', 'hw_horns'];
export const HW_NECK = ['hw_bones', 'hw_scarf', 'hw_amulet'];
export function makeHw(id: string): HwFx | null {
  if (id === 'hw_pumpkin') return new PumpkinHead();
  if (id === 'hw_witch') return new WitchHat();
  if (id === 'hw_horns') return new DevilHorns();
  if (id === 'hw_bones') return new BoneNecklace();
  if (id === 'hw_scarf') return new HwScarf();
  if (id === 'hw_amulet') return new SoulAmulet();
  if (id === 'fr_band') return new FrBand();
  if (id === 'fr_cap') return new FrCap();
  if (id === 'fr_bow') return new FrBow();
  return null;
}

// ------------------------------------------------------------------ shop icons
const ICONS: Record<string, { rows: string[]; pal: Record<string, string>; glow: string }> = {
  fr_band: { glow: '255,70,70', pal: { R: '#d8262e', r: '#a81a22', W: '#fff1c8' }, rows: [
    '..RRRRRRRRRRRRR..',
    '.RRRRRRRRRRRRRRR.',
    'RRRRRRRRWRRRRRRRR',
    'RRRRRRRWWWRRRRRRR',
    'RRRRRRRRWRRRRRRRR',
    '.rrrrrrrrrrrrrrr.',
    '.............RR..',
    '............RRr..',
    '...........rR....'] },
  fr_cap: { glow: '80,140,255', pal: { B: '#2f6fd8', b: '#24569f', V: '#1f4a8c', W: '#ffffff' }, rows: [
    '.......W.......',
    '.....BBBBB.....',
    '...BBBBBBBBB...',
    '..BBBBBBBBBBB..',
    '.BBBBBBWWWBBBB.',
    '.BBBBBBWBWBBBB.',
    '.bbbbbbbbbbbbb.',
    '..VVVVVVVVVVVVV',
    '.VVVVVVVVVVVVVV'] },
  fr_bow: { glow: '255,70,70', pal: { R: '#d8262e', r: '#ff6a70', K: '#7a0f16', W: '#f4f4f4' }, rows: [
    'WWWW.......WWWW',
    '.RRRR.....RRRR.',
    'RRrRRRKKKRRRrRR',
    'RRRRRRKKKRRRRRR',
    '.RRRR.....RRRR.'] },
  hw_pumpkin: { glow: '255,150,40', pal: { S: '#5b3a1a', L: '#4fae3a', O: '#ee7a1c', o: '#c95a0e', Y: '#ffd04a' }, rows: [
    '.......S.LL....',
    '......SS.LLL...',
    '...OOOSSOOO....',
    '..OOOOOOOOOOO..',
    '.OOoOOOoOOOoOO.',
    'OOoYYOOoOOYYoOO',
    'OOYYYYOoOYYYYOO',
    'OOoOOOOYOOOOoOO',
    'OOYOOOYYYOOOYOO',
    'OOYYOYOYOYOYYOO',
    '.OoYYYYYYYYYoO.',
    '..OOoOYOYOoOO..',
    '...OOOOOOOOO...'] },
  hw_witch: { glow: '190,120,255', pal: { p: '#3a2156', q: '#56337e', O: '#ff8a1e', Y: '#ffd34a', P: '#2a1640', s: '#fff1a0' }, rows: [
    '..........pp..s..',
    '.........qpp.....',
    '........qppp.....',
    '........qpp......',
    '.......qppp......',
    '......qpppp......',
    '......qppppp.....',
    '.....qpppppp.....',
    '....qpppppppp....',
    '....OOOOYYOOO....',
    '....OOOOYYOOO....',
    '..PPPPPPPPPPPPP..',
    'PPPPPPPPPPPPPPPPP'] },
  hw_horns: { glow: '255,80,40', pal: { T: '#ff8a3a', R: '#e23a24', r: '#9e1418', d: '#7a0c10' }, rows: [
    'T..................T',
    'TR................RT',
    '.RR..............RR.',
    '.rRR............RRr.',
    '..rRR..........RRr..',
    '..rrR..........Rrr..',
    '..drr..........rrd..',
    '...dr..........rd...',
    '...dd..........dd...'] },
  hw_bones: { glow: '90,255,150', pal: { B: '#f1e8cc', b: '#cfc29c', W: '#f1e8cc', k: '#46ff90', n: '#1a1410', c: '#3a2414' }, rows: [
    'b.................b',
    'Bb...............bB',
    '.BBb...........bBB.',
    '...cc.........cc...',
    '....bBb.....bBb....',
    '......cc...cc......',
    '.......WWWWW.......',
    '......WWWWWWW......',
    '......WkkWkkW......',
    '......WWWnWWW......',
    '.......WWWWW.......',
    '.......bnbnb.......'] },
  hw_scarf: { glow: '255,150,60', pal: { O: '#ff8a1e', P: '#6a2fa0', K: '#2a1f36', f: '#ffb35a' }, rows: [
    'OOPPKKOOPPKKOOPPKKOO',
    'OOPPKKOOPPKKOOPPKKOO',
    'OOPPKKOOPPKKOOPPKKOO',
    '.....OOO............',
    '.....PPP............',
    '.....KKK............',
    '.....OOO............',
    '.....PPP............',
    '.....KKK............',
    '.....f.f............'] },
  hw_amulet: { glow: '170,100,255', pal: { C: '#b88a2a', c: '#6e4e14', G: '#ffd34a', V: '#a45cff', v: '#f2e0ff' }, rows: [
    'C...............C',
    '.c.............c.',
    '..C...........C..',
    '...c.........c...',
    '....C.......C....',
    '.....cC...Cc.....',
    '.......GGG.......',
    '......GVVVG......',
    '.....GVvVVVG.....',
    '.....GVVVVVG.....',
    '......GVVVG......',
    '.......GGG.......'] },
};
export function drawHwIcon(id: string, cv: HTMLCanvasElement): boolean {
  const ic = ICONS[id]; if (!ic) return false;
  const g = cv.getContext('2d')!;
  const cx = cv.width / 2, cy = cv.height / 2;
  const gr = g.createRadialGradient(cx, cy, 3, cx, cy, 34); gr.addColorStop(0, `rgba(${ic.glow},0.5)`); gr.addColorStop(1, `rgba(${ic.glow},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
  const w = Math.max(...ic.rows.map((r) => r.length)), h = ic.rows.length;
  const P = Math.max(2, Math.min(Math.floor((cv.width - 8) / w), Math.floor((cv.height - 6) / h)));
  const ox = Math.round(cx - (w * P) / 2), oy = Math.round(cy - (h * P) / 2);
  ic.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = ic.pal[r[x]]; if (c) { g.fillStyle = c; g.fillRect(ox + x * P, oy + y * P, P, P); } } });
  if (id === 'hw_amulet') for (const [x, y] of [[0.2, 0.75], [0.8, 0.7], [0.68, 0.2]]) { const px = x * cv.width, py = y * cv.height; const r = g.createRadialGradient(px, py, 0, px, py, 7); r.addColorStop(0, 'rgba(160,255,210,0.95)'); r.addColorStop(1, 'rgba(160,255,210,0)'); g.fillStyle = r; g.fillRect(px - 7, py - 7, 14, 14); }
  return true;
}

/** 1.0.8: pixel candy - the Halloween currency icon (9x9) */
export function candyIcon(): string {
  const cv = document.createElement('canvas'); cv.width = cv.height = 9;
  const g = cv.getContext('2d')!;
  const rows = ['a.......a', 'aa.....aa', 'abbcccbba', '.bcdcdcb.', '.bdcdcdb.', '.bcdcdcb.', 'abbcccbba', 'aa.....aa', 'a.......a'];
  const col: Record<string, string> = { a: '#ff9a2e', b: '#3a1a4a', c: '#ff7a1a', d: '#ffd27a' };
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } }));
  return cv.toDataURL();
}
