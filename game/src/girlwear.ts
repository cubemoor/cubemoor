// 1.1.2: girls' clothes worn over any skin (bear / kitty / bunny onesies with a hood) and hair styles.
// Every piece is a slightly bigger box around a body part with its own pixel texture (2 texels per skin pixel).
import * as THREE from 'three';
import type { Humanoid } from './models';

type Painter = (g: CanvasRenderingContext2D, W: number, H: number, R: () => number) => void;
const S = 2; // texels per skin pixel
const lum = (b?: THREE.Color) => (b ? Math.max(0.6, (b.r + b.g + b.b) / 3) : 1);
function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** base for things made of boxes stuck to several body parts */
abstract class Wear {
  readonly group = new THREE.Group();
  protected parts: THREE.Object3D[] = [];
  private mats: { m: THREE.MeshBasicMaterial }[] = [];
  private disp: { dispose(): void }[] = [];
  protected t = Math.random() * 10;
  protected vis = true;
  /** a box w*h*d (skin pixels) with a painter per face: [+x, -x, +y, -y, +z front, -z back] */
  protected box(w: number, h: number, d: number, faces: (Painter | string)[], seed = 1): THREE.Mesh {
    const g = new THREE.BoxGeometry(w, h, d); this.disp.push(g);
    const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    const mats = faces.map((f, i) => {
      const [fw, fh] = dims[i];
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(fw * S)); cv.height = Math.max(1, Math.round(fh * S));
      const c = cv.getContext('2d')!;
      if (typeof f === 'string') { c.fillStyle = f; c.fillRect(0, 0, cv.width, cv.height); } else f(c, cv.width, cv.height, rng(seed * 31 + i * 7));
      const tx = new THREE.CanvasTexture(cv); tx.magFilter = tx.minFilter = THREE.NearestFilter; tx.colorSpace = THREE.NoColorSpace; this.disp.push(tx);
      const m = new THREE.MeshBasicMaterial({ map: tx, alphaTest: 0.5, transparent: false }); this.disp.push(m); this.mats.push({ m });
      return m;
    });
    return new THREE.Mesh(g, mats);
  }
  protected put(parent: THREE.Object3D, o: THREE.Object3D, x: number, y: number, z: number) { o.position.set(x, y, z); parent.add(o); this.parts.push(o); o.visible = this.vis; return o; }
  /** builds the pieces on this model (called again after the model is rebuilt) */
  fit(hum: Humanoid) { this.clear(); this.build(hum); }
  protected abstract build(hum: Humanoid): void;
  private clear() { for (const p of this.parts) p.removeFromParent(); this.parts = []; this.disp.forEach((x) => x.dispose()); this.disp = []; this.mats = []; }
  setVis(v: boolean) { this.vis = v; for (const p of this.parts) p.visible = v; }
  update(dt: number, _speed: number, _air: boolean, bright?: THREE.Color) {
    this.t += dt;
    const b = lum(bright);
    for (const x of this.mats) x.m.color.setScalar(b);
    this.anim(dt);
  }
  protected anim(_dt: number) {}
  dispose() { this.clear(); }
}
/** size of a limb mesh (slim arms are 3 wide) */
function limbSize(limb: THREE.Object3D) {
  const mesh = ((limb as THREE.Mesh).isMesh ? limb : limb.children[0]) as THREE.Mesh | undefined;
  mesh?.geometry.computeBoundingBox();
  const bb = mesh?.geometry.boundingBox;
  return { w: bb ? bb.max.x - bb.min.x : 4, d: bb ? bb.max.z - bb.min.z : 4 };
}

// ------------------------------------------------------------------ painters
const fur = (base: string, spots: string[], n = 0.07): Painter => (g, W, H, R) => {
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H * n; i++) { g.fillStyle = spots[(R() * spots.length) | 0]; g.fillRect((R() * W) | 0, (R() * H) | 0, 1, 1); }
};
const both = (...ps: Painter[]): Painter => (g, W, H, R) => ps.forEach((p) => p(g, W, H, R));
/** a band across the bottom (cuffs, paws, shoes) */
const band = (c: string, from: number, to = 1, edge?: string): Painter => (g, W, H) => { g.fillStyle = c; g.fillRect(0, Math.round(H * from), W, Math.round(H * (to - from))); if (edge) { g.fillStyle = edge; g.fillRect(0, Math.round(H * from), W, 1); } };
const ellipse = (c: string, cx: number, cy: number, rx: number, ry: number): Painter => (g, W, H) => { g.fillStyle = c; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x + 0.5 - cx * W) / (rx * W), dy = (y + 0.5 - cy * H) / (ry * H); if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1); } };
const heart = (c: string, x0: number, y0: number, k = 1): Painter => (g) => { g.fillStyle = c; for (const [x, y] of [[1, 0], [2, 0], [4, 0], [5, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [2, 4], [3, 4], [4, 4], [3, 5]]) g.fillRect(x0 + x * k, y0 + y * k, k, k); };
const stripes = (c: string, every: number, h = 1): Painter => (g, W, H) => { g.fillStyle = c; for (let y = 0; y < H; y += every) g.fillRect(0, y, W, h); };
const px = (c: string, pts: number[][]): Painter => (g) => { g.fillStyle = c; for (const [x, y, w = 1, h = 1] of pts) g.fillRect(x, y, w, h); };
/** hair: vertical strands */
const strands = (base: string, dark: string, light: string): Painter => (g, W, H, R) => {
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x++) { const r = R(); if (r < 0.3) { g.fillStyle = dark; g.fillRect(x, (R() * 3) | 0, 1, H); } else if (r > 0.82) { g.fillStyle = light; g.fillRect(x, 0, 1, (H * (0.3 + R() * 0.5)) | 0); } }
};
/** a jagged (tips) bottom edge: transparent bits */
const tips = (depth: number): Painter => (g, W, H, R) => { for (let x = 0; x < W; x++) { const d = (R() * depth) | 0; if (d) g.clearRect(x, H - d, 1, d); } };

// ------------------------------------------------------------------ onesies with a hood
interface Look { base: string; spots: string[]; light: string; dark: string; accent: string }
abstract class Onesie extends Wear {
  protected tail: THREE.Object3D | null = null;
  protected abstract look: Look;
  protected abstract bodyFront(): Painter;
  protected abstract ears(hood: THREE.Group): void;
  protected legs(): Painter { const L = this.look; return both(fur(L.base, L.spots), band(L.light, 0.82, 1, L.dark)); }
  protected sleeves(): Painter { const L = this.look; return both(fur(L.base, L.spots), band(L.light, 0.84, 1, L.dark)); }
  protected extra(_hum: Humanoid) {}
  protected build(hum: Humanoid) {
    const L = this.look, f = fur(L.base, L.spots), e = 0.5;
    // body
    this.put(hum.body, this.box(8 + e * 2, 12 + e * 2, 4 + e * 2, [f, f, f, f, this.bodyFront(), f], 3), 0, 0, 0);
    // sleeves / trousers
    for (const [arm, sd] of [[hum.armR, 5], [hum.armL, 6]] as const) {
      const { w, d } = limbSize(arm), sl = this.sleeves();
      this.put(arm, this.box(w + 0.8, 12.6, d + 0.8, [sl, sl, f, L.light, sl, sl], sd), 0, -6.1, 0);
    }
    for (const [leg, sd] of [[hum.legR, 7], [hum.legL, 8]] as const) {
      const lg = this.legs();
      this.put(leg, this.box(4.7, 12.4, 4.7, [lg, lg, f, L.light, lg, lg], sd), 0, -6.1, 0);
    }
    // the hood: top, back, sides and a soft rim around the face
    const hood = new THREE.Group(); this.put(hum.head, hood, 0, 0, 0);
    const add = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); hood.add(o); };
    add(this.box(9.6, 1.3, 9.6, [f, f, f, f, f, f], 11), 0, 8.75, 0);
    add(this.box(9.6, 9.2, 1.2, [f, f, f, f, f, f], 12), 0, 4.2, -4.6);
    for (const sx of [-1, 1]) add(this.box(1.2, 9.2, 8.4, [f, f, f, f, f, f], 13 + sx), sx * 4.6, 4.2, -0.2);
    const rim = fur(L.light, ['#ffffff'], 0.05);
    add(this.box(9.6, 1.5, 0.9, [rim, rim, rim, rim, rim, rim], 15), 0, 8.15, 4.45);
    for (const sx of [-1, 1]) add(this.box(1.3, 8.6, 0.9, [rim, rim, rim, rim, rim, rim], 16 + sx), sx * 4.15, 3.9, 4.45);
    this.ears(hood);
    this.extra(hum);
  }
}

class BearSuit extends Onesie {
  protected look: Look = { base: '#8b5a3a', spots: ['#7a4c2f', '#9a6845', '#6f4429'], light: '#d8ac7c', dark: '#6a4128', accent: '#ff8fb1' };
  protected bodyFront(): Painter {
    const L = this.look;
    return both(fur(L.base, L.spots), ellipse(L.light, 0.5, 0.62, 0.36, 0.33), ellipse('#e7c194', 0.5, 0.6, 0.24, 0.22),
      heart(L.accent, 3, 3, 1), px('#5a341f', [[7, 4, 2, 1]]), px('#ffffff', [[4, 4]]), stripes('rgba(0,0,0,0.06)', 6));
  }
  protected ears(hood: THREE.Group) {
    const L = this.look, f = fur(L.base, L.spots), inner = both(fur(L.base, L.spots), ellipse(L.light, 0.5, 0.55, 0.32, 0.32), ellipse(L.accent, 0.5, 0.6, 0.16, 0.16));
    for (const sx of [-1, 1]) { const e = this.box(3.4, 3.2, 1.3, [f, f, f, f, inner, f], 20 + sx); e.position.set(sx * 3.4, 10.5, 0.2); e.rotation.z = -sx * 0.15; hood.add(e); }
  }
  protected extra(hum: Humanoid) {
    const L = this.look, f = fur(L.light, ['#c99a6b', '#ead0a8']);
    this.tail = this.put(hum.body, this.box(2.6, 2.6, 2.2, [f, f, f, f, f, f], 30), 0, -4.2, -3.4);
  }
}

class KittySuit extends Onesie {
  protected look: Look = { base: '#f7a9cf', spots: ['#f29bc5', '#fbb9da', '#ee93bf'], light: '#fff2f8', dark: '#e07fb2', accent: '#a66bd8' };
  private sway = 0;
  protected bodyFront(): Painter {
    const L = this.look;
    // white tummy with a cat face, a purple collar with a golden bell
    return both(fur(L.base, L.spots), ellipse(L.light, 0.5, 0.64, 0.34, 0.3),
      px('#3a2140', [[5, 13, 2, 2], [9, 13, 2, 2]]), px('#ffffff', [[5, 13], [9, 13]]), px('#ff6fa8', [[7, 15, 2, 1]]), px('#c26a9a', [[6, 16], [7, 17, 2, 1], [9, 16]]),
      px('#d79ab9', [[2, 15, 3, 1], [11, 15, 3, 1], [2, 17, 3, 1], [11, 17, 3, 1]]),
      band(L.accent, 0, 0.09), px('#ffd84a', [[7, 2, 3, 3]]), px('#b88a1a', [[8, 4]]));
  }
  protected legs(): Painter { const L = this.look; return both(fur(L.light, ['#f3e4ee', '#ffffff'], 0.1), stripes(L.base, 4, 2), band(L.accent, 0.86, 1, '#7d4aa8')); }
  protected sleeves(): Painter { const L = this.look; return both(fur(L.base, L.spots), band(L.light, 0.8, 1, L.dark)); }
  protected ears(hood: THREE.Group) {
    const L = this.look, f = fur(L.base, L.spots), inner = '#ffc6e0';
    for (const sx of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(sx * 2.9, 9.4, 0.3); e.rotation.z = -sx * 0.2; hood.add(e);
      [[3.4, 0], [2.6, 1], [1.8, 2], [1.0, 3]].forEach(([w, y], i) => { const b = this.box(w, 1, 1.2, [f, f, f, f, f, f], 40 + i); b.position.set(0, y + 0.5, 0); e.add(b); });
      [[2.0, 0.3], [1.2, 1.3]].forEach(([w, y], i) => { const b = this.box(w, 1, 0.3, [inner, inner, inner, inner, inner, inner], 45 + i); b.position.set(0, y + 0.5, 0.65); e.add(b); });
    }
    // a little bow on the hood
    const rib = '#a66bd8', bow = new THREE.Group(); bow.position.set(-2.6, 9.2, 4.2); bow.rotation.z = 0.3; hood.add(bow);
    for (const sx of [-1, 1]) { const b = this.box(1.6, 1.4, 0.6, [rib, rib, rib, rib, rib, rib], 48); b.position.set(sx * 1.0, 0, 0); bow.add(b); }
    const k = this.box(0.8, 0.8, 0.8, ['#ffd84a', '#ffd84a', '#ffd84a', '#ffd84a', '#ffd84a', '#ffd84a'], 49); bow.add(k);
  }
  protected extra(hum: Humanoid) {
    const L = this.look, f = fur(L.base, L.spots), tip = L.light;
    // a pleated skirt over the hips
    const pleat: Painter = both((g, W, H) => { for (let x = 0; x < W; x++) { g.fillStyle = (x >> 1) % 2 ? '#fff2f8' : '#f7a9cf'; g.fillRect(x, 0, 1, H); } }, band('#a66bd8', 0, 0.2), band('#ffffff', 0.85, 1));
    this.put(hum.body, this.box(10.2, 3.6, 6.4, [pleat, pleat, '#f7a9cf', '#f7a9cf', pleat, pleat], 50), 0, -6.4, 0);
    // a curvy tail: segments that sway
    const tail = new THREE.Group(); this.tail = this.put(hum.body, tail, 0, -4.6, -2.8);
    let p: THREE.Object3D = tail;
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Group(); seg.position.set(0, i ? 1.5 : 0, i ? 0 : -0.6); seg.rotation.x = i ? -0.32 : -0.9; p.add(seg);
      const c = i === 5 ? tip : f;
      const b = this.box(1.5, 1.7, 1.5, [c, c, c, c, c, c], 60 + i); b.position.y = 0.75; seg.add(b);
      p = seg;
    }
  }
  protected anim(dt: number) {
    this.sway += dt;
    if (this.tail) this.tail.rotation.z = Math.sin(this.sway * 2.4) * 0.35;
  }
}

class BunnySuit extends Onesie {
  protected look: Look = { base: '#fbfaff', spots: ['#efeef8', '#ffffff', '#e8e6f4'], light: '#ffc3dc', dark: '#e9a0c0', accent: '#8fd6ff' };
  protected bodyFront(): Painter {
    const L = this.look;
    return both(fur(L.base, L.spots), ellipse('#ffe3ef', 0.5, 0.62, 0.33, 0.3), heart('#ff8fbd', 5, 10, 1), px('#8fd6ff', [[2, 2, 12, 1]]), px('#ffffff', [[6, 11]]));
  }
  protected legs(): Painter { const L = this.look; return both(fur(L.base, L.spots), band(L.light, 0.84, 1, L.dark)); }
  protected ears(hood: THREE.Group) {
    const L = this.look, f = fur(L.base, L.spots), inner = both(fur(L.base, L.spots), ellipse(L.light, 0.5, 0.52, 0.28, 0.42));
    for (const sx of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(sx * 2.2, 9.2, -0.2); e.rotation.z = -sx * 0.12; hood.add(e);
      const lo = this.box(2.2, 4.6, 1.1, [f, f, f, f, inner, f], 70 + sx); lo.position.y = 2.3; e.add(lo);
      // the right ear flops over
      const up = new THREE.Group(); up.position.y = 4.6; up.rotation.z = sx < 0 ? 0.9 : 0.05; e.add(up);
      const hi = this.box(2.0, 3.6, 1.0, [f, f, f, f, inner, f], 72 + sx); hi.position.y = 1.8; up.add(hi);
    }
  }
  protected extra(hum: Humanoid) {
    const f = fur('#ffffff', ['#f1f0fa', '#e8e6f4'], 0.25);
    this.tail = this.put(hum.body, this.box(3.2, 3.2, 2.6, [f, f, f, f, f, f], 80), 0, -4.4, -3.6);
  }
}


// ------------------------------------------------------------------ 1.1.2: princess dress (no hood)
class PrincessDress extends Wear {
  private skirt: THREE.Object3D | null = null;
  protected build(hum: Humanoid) {
    const lav = '#c9a6ff', lavD = '#a982ea', pink = '#ff9fd0', lace = '#fff6fc', gold = '#ffd966';
    const satin: Painter = both(fur(lav, ['#d4b6ff', '#bf9af7', '#cfaeff'], 0.06), stripes('rgba(255,255,255,0.10)', 5));
    // bodice: lace neckline, a pink ribbon at the waist with a bow and golden buttons
    const front: Painter = both(satin, band(lace, 0, 0.12), px('#ffffff', [[2, 2], [6, 2], [10, 2], [14, 2]]),
      px(gold, [[8, 6, 2, 2], [8, 10, 2, 2]]), band(pink, 0.58, 0.68, '#ff7fbf'),
      px('#ff7fbf', [[5, 14, 3, 3], [10, 14, 3, 3]]), px(gold, [[8, 15, 2, 2]]), heart('#ffd2ea', 6, 19, 1));
    const sideB: Painter = both(satin, band(lace, 0, 0.12), band(pink, 0.58, 0.68, '#ff7fbf'));
    this.put(hum.body, this.box(9, 12.6, 5, [sideB, sideB, satin, satin, front, sideB], 3), 0, 0, 0);
    // a big flared skirt in two tiers with lace hems and little golden stars
    const tier = (c: string, d: string): Painter => both(fur(c, [d, '#e0c8ff'], 0.05), (g, W, H) => { for (let x = 0; x < W; x += 4) { g.fillStyle = d; g.fillRect(x, 0, 1, H); } },
      (g, W, H, R) => { g.fillStyle = gold; for (let i = 0; i < W / 6; i++) g.fillRect((R() * W) | 0, (R() * H * 0.7) | 0, 1, 1); },
      band(lace, 0.8, 1), (g, W, H) => { g.fillStyle = '#ffffff'; for (let x = 0; x < W; x += 3) g.fillRect(x, H - 1, 2, 1); });
    const skirt = new THREE.Group(); this.skirt = this.put(hum.body, skirt, 0, -6, 0);
    const t1 = tier(lav, lavD), t2 = tier('#e3cdff', '#c3a2f4');
    const a = this.box(11, 4, 7, [t1, t1, lav, lav, t1, t1], 4); a.position.y = -1.6; skirt.add(a);
    const b = this.box(13.4, 3.6, 9.4, [t2, t2, '#e3cdff', '#e3cdff', t2, t2], 5); b.position.y = -5.2; skirt.add(b);
    const rib: Painter = both(fur(pink, ['#ffb3db'], 0.05)); const bw = this.box(11.4, 0.9, 7.4, [rib, rib, rib, rib, rib, rib], 6); bw.position.y = 0.2; skirt.add(bw);
    // puffy sleeves and lace cuffs
    for (const [arm, sd] of [[hum.armR, 7], [hum.armL, 8]] as const) {
      const { w, d } = limbSize(arm), puff = both(satin, stripes(lavD, 3), band(lace, 0.75, 1));
      this.put(arm, this.box(w + 1.8, 4, d + 1.8, [puff, puff, satin, puff, puff, puff], sd), 0, -1.6, 0);
      this.put(arm, this.box(w + 0.6, 1.2, d + 0.6, [lace, lace, lace, lace, lace, lace], sd + 2), 0, -10.6, 0);
    }
    // white tights and pink shoes with golden buckles
    for (const [leg, sd] of [[hum.legR, 11], [hum.legL, 12]] as const) {
      const tights = both(fur('#fdf7ff', ['#f3e9fb'], 0.08), stripes('rgba(201,166,255,0.35)', 3));
      this.put(leg, this.box(4.4, 9.6, 4.4, [tights, tights, '#fdf7ff', '#fdf7ff', tights, tights], sd), 0, -5.2, 0);
      const shoe = both(fur(pink, ['#ff8cc6'], 0.05), band('#e66aa8', 0.8, 1)), shoeF = both(shoe, px(gold, [[3, 1, 3, 2]]));
      this.put(leg, this.box(4.7, 2.6, 4.9, [shoe, shoe, shoe, '#e66aa8', shoeF, shoe], sd + 2), 0, -10.8, 0.1);
    }
  }
  protected anim() { if (this.skirt) { this.skirt.rotation.z = Math.sin(this.t * 1.7) * 0.025; this.skirt.rotation.x = Math.sin(this.t * 1.3) * 0.02; } }
}

// ------------------------------------------------------------------ hair
interface HairLook { base: string; dark: string; light: string; tie: string }
abstract class Hair extends Wear {
  protected abstract look: HairLook;
  /** pieces hidden under a hood (an outfit is worn too) */
  protected underHood: THREE.Object3D[] = [];
  private hooded = false;
  setHooded(h: boolean) { this.hooded = h; for (const o of this.underHood) o.visible = !h && this.vis; }
  setVis(v: boolean) { super.setVis(v); this.setHooded(this.hooded); }
  fit(hum: Humanoid) { this.underHood = []; super.fit(hum); this.setHooded(this.hooded); }
  protected back: THREE.Object3D | null = null;
  protected cap(hum: Humanoid) {
    const L = this.look, s = strands(L.base, L.dark, L.light), sTip = both(s, tips(3));
    const h = hum.head;
    this.underHood.push(this.put(h, this.box(9.0, 1.2, 9.0, [s, s, s, s, s, s], 1), 0, 8.6, 0));
    this.put(h, this.box(9.0, 2.8, 0.7, [s, s, s, s, sTip, s], 2), 0, 6.9, 4.4); // bangs
    for (const sx of [-1, 1]) this.put(h, this.box(0.9, 7.4, 7.0, [sTip, sTip, s, s, sTip, sTip], 3 + sx), sx * 4.45, 4.9, -0.9);
    this.put(h, this.box(9.0, 8.2, 0.9, [s, s, s, s, s, s], 5), 0, 4.6, -4.45);
  }
}
class LongHair extends Hair {
  protected look: HairLook = { base: '#e7b45f', dark: '#c48a3a', light: '#f8dc9c', tie: '#ff6fae' };
  protected build(hum: Humanoid) {
    this.cap(hum);
    const L = this.look, s = strands(L.base, L.dark, L.light), sTip = both(s, tips(4));
    // long locks down the back (on the body: they don't swing up when the head looks down)
    this.back = this.put(hum.body, this.box(8.8, 10, 1.1, [s, s, s, s, sTip, sTip], 9), 0, 1.0, -2.75);
    // front locks over the shoulders
    for (const sx of [-1, 1]) this.put(hum.body, this.box(1.6, 6.5, 1.4, [sTip, sTip, s, s, sTip, sTip], 10 + sx), sx * 3.3, 3.0, 2.6);
    // a big bow at the back of the head
    const r = L.tie, bow = new THREE.Group(); this.underHood.push(this.put(hum.head, bow, 0, 6.4, -5.1));
    for (const sx of [-1, 1]) { const b = this.box(2.4, 2.0, 0.7, [r, r, r, r, r, r], 12); b.position.set(sx * 1.5, 0, 0); b.rotation.z = sx * 0.2; bow.add(b); }
    const k = this.box(1.1, 1.1, 0.9, ['#ff9fca', '#ff9fca', '#ff9fca', '#ff9fca', '#ff9fca', '#ff9fca'], 13); bow.add(k);
  }
  protected anim() { if (this.back) this.back.rotation.x = Math.sin(this.t * 1.6) * 0.03; }
}
class PigTails extends Hair {
  protected look: HairLook = { base: '#f49cc8', dark: '#d877aa', light: '#ffd0e6', tie: '#8fd6ff' };
  private tails: THREE.Object3D[] = [];
  protected build(hum: Humanoid) {
    this.cap(hum); this.tails = [];
    const L = this.look, s = strands(L.base, L.dark, L.light), sTip = both(s, tips(3)), r = L.tie;
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); this.put(hum.head, g, sx * 5.3, 6.4, -1.6); g.rotation.z = sx * 0.35;
      const tie = this.box(2.2, 1.0, 2.2, [r, r, r, r, r, r], 20); g.add(tie);
      const a = this.box(2.6, 4.2, 2.6, [s, s, s, s, s, s], 21 + sx); a.position.set(0, -2.6, 0); g.add(a);
      const b = this.box(2.1, 3.4, 2.1, [sTip, sTip, s, s, sTip, sTip], 23 + sx); b.position.set(sx * 0.3, -6.2, 0); g.add(b);
      this.tails.push(g);
    }
  }
  protected anim() { this.tails.forEach((g, i) => { const sx = i ? 1 : -1; g.rotation.z = sx * (0.35 + Math.sin(this.t * 2 + i) * 0.06); }); }
}

class FlowerBuns extends Hair {
  protected look: HairLook = { base: '#6b3f2a', dark: '#4e2c1d', light: '#8f5a3c', tie: '#ffb7d9' };
  private buns: THREE.Object3D[] = [];
  protected build(hum: Humanoid) {
    this.cap(hum); this.buns = [];
    const L = this.look, s = strands(L.base, L.dark, L.light), sTip = both(s, tips(2));
    const petal = '#ffc4e1', petalD = '#ff8fc4', mid = '#ffe066';
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); this.underHood.push(this.put(hum.head, g, sx * 3.0, 9.6, -0.6)); g.rotation.z = -sx * 0.18;
      const bun = this.box(3.8, 3.4, 3.8, [s, s, s, s, s, s], 30 + sx); bun.position.y = 1.4; g.add(bun);
      const top = this.box(2.6, 1, 2.6, [s, s, s, s, s, s], 32 + sx); top.position.y = 3.5; g.add(top);
      // a little sakura flower stuck into each bun
      const fl = new THREE.Group(); fl.position.set(sx * 1.6, 1.8, 1.7); g.add(fl);
      for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const p = this.box(1, 1, 0.5, [petal, petal, petal, petal, petal, petalD], 34); p.position.set(x * 0.85, y * 0.85, 0); fl.add(p); }
      const c = this.box(0.9, 0.9, 0.7, [mid, mid, mid, mid, mid, mid], 35); fl.add(c);
      this.buns.push(g);
    }
    // two thin locks framing the face and a short back
    for (const sx of [-1, 1]) this.put(hum.head, this.box(1.2, 4.6, 1.2, [sTip, sTip, s, s, sTip, sTip], 36 + sx), sx * 3.9, 1.6, 3.9);
    // pearl hair-pins on the fringe
    const pearl = '#fff8f0'; for (const x of [-2.4, -1.2]) this.put(hum.head, this.box(0.8, 0.8, 0.5, [pearl, pearl, pearl, pearl, pearl, pearl], 38), x, 7.2, 4.85);
  }
  protected anim() { this.buns.forEach((g, i) => { g.position.y = 9.6 + Math.max(0, Math.sin(this.t * 2.2 + i * 1.3)) * 0.12; }); }
}

// ------------------------------------------------------------------ 1.1.2: a sparkling tiara (head slot)
class RoseTiara extends Wear {
  private sparks: THREE.Object3D[] = [];
  protected build(hum: Humanoid) {
    this.sparks = [];
    const sil = '#e9eef8', silD = '#aab4c8', gem = '#ff5fae', gemL = '#ffb3da', blue = '#8fd6ff';
    const metal: Painter = both(fur(sil, ['#ffffff', '#cfd6e6'], 0.2), band(silD, 0.8, 1));
    const g = new THREE.Group(); this.put(hum.head, g, 0, 8.9, 2.2); g.rotation.x = -0.25;
    const band0 = this.box(8.6, 0.8, 0.7, [metal, metal, metal, metal, metal, metal], 1); g.add(band0);
    for (const sx of [-1, 1]) { const side = this.box(0.7, 0.8, 4.4, [metal, metal, metal, metal, metal, metal], 2); side.position.set(sx * 4.0, 0, -2.4); g.add(side); }
    // spikes: a tall centre one, two middle, two small
    for (const [x, h, w] of [[0, 3.2, 1.2], [-2.0, 2.0, 1], [2.0, 2.0, 1], [-3.5, 1.2, 0.8], [3.5, 1.2, 0.8]]) {
      const sp = this.box(w, h, 0.5, [metal, metal, sil, sil, metal, metal], 3); sp.position.set(x, 0.4 + h / 2, 0); g.add(sp);
      const tip = this.box(Math.max(0.5, w - 0.5), 0.6, 0.5, [sil, sil, sil, sil, sil, sil], 4); tip.position.set(x, 0.7 + h, 0); g.add(tip);
    }
    // gems: a big pink heart-cut one in the middle, small blue ones on the sides
    const big = this.box(1.6, 1.6, 0.7, [gem, gem, gemL, gem, both(px(gem, [[0, 0, 4, 4]]), px(gemL, [[0, 0, 2, 1], [0, 1]]), px('#ffffff', [[0, 0]])), gem], 5); big.position.set(0, 1.6, 0.25); g.add(big);
    for (const sx of [-1, 1]) { const sm = this.box(0.8, 0.8, 0.6, [blue, blue, '#d8f3ff', blue, both(px(blue, [[0, 0, 2, 2]]), px('#ffffff', [[0, 0]])), blue], 6); sm.position.set(sx * 2.0, 1.4, 0.2); g.add(sm); }
    for (const sx of [-1, 1]) { const pr = this.box(0.6, 0.6, 0.6, ['#fff8f0', '#fff8f0', '#fff8f0', '#fff8f0', '#fff8f0', '#fff8f0'], 7); pr.position.set(sx * 3.5, 0, 0.4); g.add(pr); }
    // twinkles that pop around the gems
    const w = '#ffffff';
    for (const [x, y] of [[0, 4.3], [-2.6, 2.9], [2.7, 2.4]]) {
      const sp = new THREE.Group(); sp.position.set(x, y, 0.5); g.add(sp);
      const a = this.box(0.3, 1.1, 0.2, [w, w, w, w, w, w], 8), b = this.box(1.1, 0.3, 0.2, [w, w, w, w, w, w], 9); sp.add(a, b);
      this.sparks.push(sp);
    }
  }
  protected anim() { this.sparks.forEach((s, i) => { const k = Math.max(0, Math.sin(this.t * 2.6 + i * 2.1)); s.scale.setScalar(0.05 + k * k); s.rotation.z = this.t * 0.8; }); }
}

export const GIRL_WEAR: Record<string, 'outfit' | 'hair' | 'head'> = { outfit_bear: 'outfit', outfit_kitty: 'outfit', outfit_bunny: 'outfit', outfit_dress: 'outfit', hair_long: 'hair', hair_tails: 'hair', hair_buns: 'hair', tiara_rose: 'head' };
export type GirlWear = Wear;
export const isGirlWear = (fx: unknown): fx is Wear => fx instanceof Wear;
export const isHair = (fx: unknown): fx is Hair => fx instanceof Hair;
/** an outfit with a hood (covers the top of the hair) */
export const hasHood = (fx: unknown) => fx instanceof Onesie;
export function makeGirlWear(id: string): Wear | null {
  if (id === 'outfit_bear') return new BearSuit();
  if (id === 'outfit_kitty') return new KittySuit();
  if (id === 'outfit_bunny') return new BunnySuit();
  if (id === 'hair_long') return new LongHair();
  if (id === 'hair_tails') return new PigTails();
  if (id === 'outfit_dress') return new PrincessDress();
  if (id === 'hair_buns') return new FlowerBuns();
  if (id === 'tiara_rose') return new RoseTiara();
  return null;
}

// ------------------------------------------------------------------ shop icons (104 x 52)
export function drawGirlWearIcon(id: string, cv: HTMLCanvasElement): boolean {
  if (!(id in GIRL_WEAR)) return false;
  const g = cv.getContext('2d')!, W = cv.width, H = cv.height, k = 3, x0 = Math.round(W / 2 - 4 * k), y0 = 4;
  g.imageSmoothingEnabled = false;
  const glow = g.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 30);
  glow.addColorStop(0, id === 'outfit_bear' ? 'rgba(255,190,120,.55)' : id === 'outfit_bunny' || id === 'tiara_rose' ? 'rgba(160,220,255,.55)' : id === 'outfit_dress' ? 'rgba(200,160,255,.6)' : 'rgba(255,140,210,.55)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const R = (c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x0 + x * k, y0 + y * k, w * k, h * k); };
  if (id === 'tiara_rose') {
    R('#e9eef8', -0.5, 9, 9, 1.2); R('#aab4c8', -0.5, 10, 9, 0.3);
    for (const [x, h] of [[3.5, 5], [1, 3], [6, 3], [-0.5, 1.6], [7.5, 1.6]]) R('#e9eef8', x, 9 - h, 1, h);
    R('#ff5fae', 3, 6.5, 2, 2); R('#ffb3da', 3, 6.5, 1, 0.6); R('#8fd6ff', 0.8, 7.6, 1.2, 1.2); R('#8fd6ff', 6, 7.6, 1.2, 1.2);
    R('#ffffff', 4, 1.5, 0.3, 1.5); R('#ffffff', 3.4, 2.1, 1.5, 0.3); R('#ffffff', 9, 5, 0.3, 1); R('#ffffff', 8.6, 5.35, 1, 0.3);
  } else if (id === 'outfit_dress') {
    R('#f2c7a5', 2, 0, 4, 4); R('#3a2a2a', 2.8, 1.6, 0.8, 0.8); R('#3a2a2a', 4.4, 1.6, 0.8, 0.8);
    R('#c9a6ff', 1.5, 4, 5, 4); R('#fff6fc', 1.5, 4, 5, 0.6); R('#ffd966', 3.6, 5, 0.8, 0.8); R('#ff9fd0', 1.5, 7, 5, 0.8);
    R('#c9a6ff', -0.5, 3.8, 2, 2); R('#c9a6ff', 6.5, 3.8, 2, 2); R('#f2c7a5', -0.2, 5.8, 1.2, 3); R('#f2c7a5', 7, 5.8, 1.2, 3);
    R('#c9a6ff', 0.5, 7.8, 7, 2.2); R('#e3cdff', -1, 10, 10, 2.4); R('#fff6fc', -1, 11.8, 10, 0.8); R('#ffd966', 1, 9, 0.5, 0.5); R('#ffd966', 6, 10.6, 0.5, 0.5);
    R('#ff9fd0', 1.5, 12.8, 2, 1); R('#ff9fd0', 4.5, 12.8, 2, 1);
  } else if (GIRL_WEAR[id] === 'outfit') {
    const L = id === 'outfit_bear' ? { b: '#8b5a3a', l: '#d8ac7c', a: '#ff8fb1' } : id === 'outfit_kitty' ? { b: '#f7a9cf', l: '#fff2f8', a: '#a66bd8' } : { b: '#f4f2ff', l: '#ffc3dc', a: '#8fd6ff' };
    // ears
    if (id === 'outfit_bear') { R(L.b, -1, -1, 3, 3); R(L.b, 6, -1, 3, 3); R(L.a, 0, 0); R(L.a, 7, 0); }
    else if (id === 'outfit_kitty') { R(L.b, 0, -1, 3, 1); R(L.b, 0, -2, 2, 1); R(L.b, 0, -3); R(L.b, 5, -1, 3, 1); R(L.b, 6, -2, 2, 1); R(L.b, 7, -3); }
    else { R(L.b, 1, -4, 2, 4); R(L.b, 5, -3, 2, 3); R(L.l, 1.5, -3, 1, 3); R(L.b, 7, -4, 2, 1); }
    R(L.b, 0, 0, 8, 7); R('#f2c7a5', 1.5, 1.5, 5, 5); R('#3a2a2a', 2.5, 3, 1, 1); R('#3a2a2a', 4.5, 3, 1, 1); R('#e88', 3.5, 5, 1, 0.5); // hood + face
    R(L.b, -0.5, 7, 9, 6); R(L.l, 2, 8, 4, 4); R(L.b, -3, 7, 2.5, 6); R(L.b, 8.5, 7, 2.5, 6); R(L.l, -3, 12, 2.5, 1); R(L.l, 8.5, 12, 2.5, 1);
    if (id === 'outfit_kitty') { R('#a66bd8', -0.5, 7, 9, 1); R('#ffd84a', 3.5, 7.5, 1, 1); R('#fff2f8', -1, 12.5, 10, 1.5); }
    if (id === 'outfit_bear') R(L.a, 3, 9, 2, 1.5);
    if (id === 'outfit_bunny') R('#ff8fbd', 3, 9, 2, 2);
  } else {
    const L = id === 'hair_long' ? { b: '#e7b45f', d: '#c48a3a', t: '#ff6fae' } : id === 'hair_buns' ? { b: '#6b3f2a', d: '#4e2c1d', t: '#ffc4e1' } : { b: '#f49cc8', d: '#d877aa', t: '#8fd6ff' };
    R('#f2c7a5', 1, 1, 6, 7); R('#3a2a2a', 2, 4, 1, 1); R('#3a2a2a', 5, 4, 1, 1); R('#e88', 3.5, 6, 1, 0.5);
    R(L.b, 0, -0.5, 8, 2.5); R(L.b, -0.5, 0, 1.5, 7); R(L.b, 7, 0, 1.5, 7); R(L.d, 2, 1, 1, 1); R(L.d, 5, 1, 1, 1);
    if (id === 'hair_long') { R(L.b, -1, 5, 2, 9); R(L.b, 7, 5, 2, 9); R(L.d, -0.5, 12, 1, 2); R(L.d, 7.5, 12, 1, 2); R(L.t, 6.5, -1.5, 2, 1.5); R(L.t, 8.5, -1, 1.5, 1.5); }
    else if (id === 'hair_buns') { R(L.b, -1, -3, 3, 3); R(L.b, 6, -3, 3, 3); R(L.t, -1.5, -2.5, 1, 1); R(L.t, -2.2, -1.8, 1, 1); R('#ffe066', -1.8, -2.2, 0.6, 0.6); R(L.t, 8.5, -2.5, 1, 1); R(L.t, 9.2, -1.8, 1, 1); R('#ffe066', 8.8, -2.2, 0.6, 0.6); R(L.b, -0.5, 5, 1, 4); R(L.b, 7.5, 5, 1, 4); R('#fff8f0', 1, 1.4, 0.7, 0.7); R('#fff8f0', 2, 1.4, 0.7, 0.7); }
    else { R(L.t, -2, 2, 1.5, 1.5); R(L.t, 8.5, 2, 1.5, 1.5); R(L.b, -3, 3.5, 2.5, 4); R(L.b, 8.5, 3.5, 2.5, 4); R(L.b, -2.8, 7.5, 2, 3); R(L.b, 8.8, 7.5, 2, 3); }
  }
  return true;
}

// ------------------------------------------------------------------ 1.1.2 name colours
export const NICK_FX: Record<string, { stops: string[]; glow: string }> = {
  nick_rainbow: { stops: ['#ff5f6d', '#ffb84d', '#fff35c', '#5dff8f', '#4dd8ff', '#9a7bff', '#ff6fd8'], glow: 'rgba(255,255,255,0.35)' },
  nick_sakura: { stops: ['#ffe0f0', '#ff8cc6', '#e45bd0', '#b57bff'], glow: 'rgba(255,120,200,0.6)' },
  nick_frost: { stops: ['#f2fdff', '#9ff0ff', '#45c3ff', '#5f7bff'], glow: 'rgba(90,200,255,0.65)' },
  nick_champ: { stops: ['#fff6c0', '#ffd84a', '#ffae1c', '#fff6c0', '#ffe680'], glow: 'rgba(255,200,60,0.75)' },
  nick_hw: { stops: ['#ffd36b', '#ff8a1c', '#ff4d00', '#b13cff', '#6b1fd1', '#7dff4f'], glow: 'rgba(255,110,0,0.75)' },
};
export function drawNickIcon(id: string, cv: HTMLCanvasElement, label = 'Nick'): boolean {
  const fx = NICK_FX[id]; if (!fx) return false;
  const g = cv.getContext('2d')!, W = cv.width, H = cv.height;
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(8, H / 2 - 14, W - 16, 28);
  g.font = '30px VT323, CubeCyr, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const gr = g.createLinearGradient(14, 0, W - 14, 0); fx.stops.forEach((c, i) => gr.addColorStop(i / (fx.stops.length - 1), c));
  g.shadowColor = fx.glow; g.shadowBlur = 8; g.fillStyle = gr; g.fillText(label, W / 2, H / 2 + 1);
  g.shadowBlur = 0; g.textAlign = 'start';
  return true;
}
