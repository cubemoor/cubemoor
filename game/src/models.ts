import * as THREE from 'three';

// ------------------------------------------------------------------ box geometry with Minecraft-style UV layout
export interface BoxDef {
  w: number; h: number; d: number;
  /** top-left of the box's UV layout on the texture (pixels) */
  u: number; v: number;
}

/** UV rectangles of every face of a box (pixels). */
export function boxRects(b: BoxDef) {
  const { w, h, d, u, v } = b;
  return {
    top: { x: u + d, y: v, w, h: d },
    bottom: { x: u + d + w, y: v, w, h: d },
    right: { x: u, y: v + d, w: d, h },
    front: { x: u + d, y: v + d, w, h },
    left: { x: u + d + w, y: v + d, w: d, h },
    back: { x: u + 2 * d + w, y: v + d, w, h },
  };
}

export function boxGeometry(b: BoxDef, texW: number, texH: number, inflate = 0, mirror = false): THREE.BufferGeometry {
  const hx = b.w / 2 + inflate, hy = b.h / 2 + inflate, hz = b.d / 2 + inflate;
  const r = boxRects(b);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const face = (c: number[][], rect: { x: number; y: number; w: number; h: number }, flipU: boolean) => {
    const u0 = rect.x / texW, u1 = (rect.x + rect.w) / texW;
    const v0 = 1 - (rect.y + rect.h) / texH, v1 = 1 - rect.y / texH;
    const [a, bb] = flipU ? [u1, u0] : [u0, u1];
    const o = pos.length / 3;
    for (const p of c) pos.push(p[0], p[1], p[2]);
    uv.push(a, v0, bb, v0, bb, v1, a, v1);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const m = mirror;
  face([[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], r.front, m);
  face([[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], r.back, m);
  face([[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], m ? r.left : r.right, m);
  face([[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], m ? r.right : r.left, m);
  face([[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]], r.top, m);
  face([[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], r.bottom, m);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ humanoid (player skin / armor / zombie)
export interface Humanoid {
  root: THREE.Group;
  head: THREE.Group;
  body: THREE.Mesh;
  armR: THREE.Group;
  armL: THREE.Group;
  legR: THREE.Group;
  legL: THREE.Group;
}

const THIN_ARM = { w: 2, h: 12, d: 2, u: 40, v: 16 };
const THIN_LEG = { w: 2, h: 12, d: 2, u: 0, v: 16 };
const HB = {
  head: { w: 8, h: 8, d: 8, u: 0, v: 0 },
  body: { w: 8, h: 12, d: 4, u: 16, v: 16 },
  arm: { w: 4, h: 12, d: 4, u: 40, v: 16 },
  leg: { w: 4, h: 12, d: 4, u: 0, v: 16 },
};

/** player model options: 64x64 skin layout with overlay layers, slim (Alex) arms, arm / leg size */
export interface HumanoidOpts { tex64?: boolean; layers?: boolean; slim?: boolean; arms?: number; legs?: number }

/** Builds a classic-layout humanoid, 32px tall (with normal legs), feet at y=0, facing +z. */
export function createHumanoid(mat: THREE.Material, inflate = 0, scale = 0.0562, thin = false, o: HumanoidOpts = {}): Humanoid {
  const tex64 = !!o.tex64, texH = tex64 ? 64 : 32;
  const aw = thin ? 2 : o.slim ? 3 : 4;
  const armB = thin ? THIN_ARM : { ...HB.arm, w: aw }, legB = thin ? THIN_LEG : HB.leg;
  const A = o.arms ?? 1, L = o.legs ?? 1;
  const Ay = 1 + (A - 1) * 0.5; // bigger arms are a bit longer too
  const dy = 12 * (L - 1); // longer legs lift the upper body
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(scale);
  root.add(inner);
  const mk = (b: BoxDef, mirror: boolean, inf = 0) => new THREE.Mesh(boxGeometry(b, 64, texH, inflate + inf, mirror), mat);
  const limb = (b: BoxDef, x: number, y: number, mirror: boolean, sx: number, sy: number, layer?: BoxDef) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    g.scale.set(sx, sy, sx);
    const m = mk(b, mirror);
    m.position.y = -b.h / 2;
    g.add(m);
    if (layer) { const l = mk(layer, false, 0.25); l.position.y = -b.h / 2; g.add(l); }
    inner.add(g);
    return g;
  };
  const head = new THREE.Group();
  head.position.set(0, 24 + dy, 0);
  const hm = mk(HB.head, false);
  hm.position.y = 4;
  head.add(hm);
  if (o.layers) { const hat = mk({ ...HB.head, u: 32, v: 0 }, false, 0.5); hat.position.y = 4; head.add(hat); }
  inner.add(head);
  const body = mk(HB.body, false);
  body.position.set(0, 18 + dy, 0);
  if (o.layers && tex64) body.add(mk({ ...HB.body, v: 32 }, false, 0.25));
  inner.add(body);
  // character's right side is -x when facing +z
  const ax = thin ? 5 : 4 + (aw * A) / 2;
  const lay = o.layers && tex64;
  const armR = limb(armB, -ax, 24 + dy, false, A, Ay, lay ? { ...armB, u: 40, v: 32 } : undefined);
  const armL = tex64
    ? limb({ ...armB, u: 32, v: 48 }, ax, 24 + dy, false, A, Ay, lay ? { ...armB, u: 48, v: 48 } : undefined)
    : limb(armB, ax, 24 + dy, true, A, Ay);
  const legR = limb(legB, -2, 12 * L, false, L, L, lay ? { ...legB, u: 0, v: 32 } : undefined);
  const legL = tex64
    ? limb({ ...legB, u: 16, v: 48 }, 2, 12 * L, false, L, L, lay ? { ...legB, u: 0, v: 48 } : undefined)
    : limb(legB, 2, 12 * L, true, L, L);
  return { root, head, body, armR, armL, legR, legL };
}

// ------------------------------------------------------------------ procedural textures for mobs
type RGB = [number, number, number];
const rgb = (c: RGB, k = 1) => `rgb(${Math.max(0, Math.min(255, c[0] * k)) | 0},${Math.max(0, Math.min(255, c[1] * k)) | 0},${Math.max(0, Math.min(255, c[2] * k)) | 0})`;

class Painter {
  cv: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  private seed = 1234;
  constructor(public w: number, public h: number) {
    this.cv = document.createElement('canvas');
    this.cv.width = w; this.cv.height = h;
    this.g = this.cv.getContext('2d')!;
  }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  rect(x: number, y: number, w: number, h: number, c: RGB, noise = 0.08) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      this.g.fillStyle = rgb(c, 1 + (this.rnd() - 0.5) * 2 * noise);
      this.g.fillRect(x + i, y + j, 1, 1);
    }
  }
  px(x: number, y: number, c: RGB) { this.g.fillStyle = rgb(c); this.g.fillRect(x, y, 1, 1); }
  /** fill every face of a box; top slightly lighter, bottom darker */
  box(b: BoxDef, c: RGB, noise = 0.08) {
    const r = boxRects(b);
    for (const [k, f] of Object.entries(r)) {
      const shade = k === 'top' ? 1.1 : k === 'bottom' ? 0.75 : k === 'left' || k === 'right' ? 0.92 : 1;
      this.rect(f.x, f.y, f.w, f.h, c, noise);
      if (shade !== 1) { this.g.fillStyle = shade > 1 ? `rgba(255,255,255,${(shade - 1) * 0.6})` : `rgba(0,0,0,${1 - shade})`; this.g.fillRect(f.x, f.y, f.w, f.h); }
    }
    return r;
  }
  texture(): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(this.cv);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.colorSpace = THREE.NoColorSpace;
    return t;
  }
}

export function zombieTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 32);
  const skin: RGB = [78, 130, 62], skinDark: RGB = [55, 95, 45], shirt: RGB = [0, 150, 160], pants: RGB = [52, 52, 140];
  const head = p.box(HB.head, skin, 0.12);
  p.box(HB.body, shirt, 0.08);
  p.box(HB.arm, skin, 0.12);
  p.box(HB.leg, pants, 0.08);
  // face
  const f = head.front;
  p.rect(f.x, f.y, 8, 2, skinDark, 0.05);
  p.rect(f.x + 1, f.y + 3, 2, 2, [10, 10, 10]); p.rect(f.x + 5, f.y + 3, 2, 2, [10, 10, 10]);
  p.px(f.x + 1, f.y + 3, [190, 30, 30]); p.px(f.x + 6, f.y + 3, [190, 30, 30]);
  p.rect(f.x + 2, f.y + 6, 4, 1, [25, 45, 20]);
  p.rect(f.x + 3, f.y + 5, 2, 1, skinDark, 0.05);
  // torn shirt / arm sleeves
  const armR = boxRects(HB.arm);
  p.rect(armR.front.x, armR.front.y, 4, 3, shirt, 0.08); p.rect(armR.right.x, armR.right.y, 4, 3, shirt, 0.08);
  p.rect(armR.left.x, armR.left.y, 4, 3, shirt, 0.08); p.rect(armR.back.x, armR.back.y, 4, 3, shirt, 0.08);
  return p.texture();
}

interface MobModel {
  root: THREE.Group;
  legs: THREE.Group[];
  head?: THREE.Group;
  extra?: THREE.Group[];
}

function part(mat: THREE.Material, b: BoxDef, tw: number, th: number, pivot: [number, number, number], center: [number, number, number], inflate = 0) {
  const g = new THREE.Group();
  g.position.set(...pivot);
  const m = new THREE.Mesh(boxGeometry(b, tw, th, inflate), mat);
  m.position.set(...center);
  g.add(m);
  return g;
}

const S = 1 / 16;

export function buildPig(mat: THREE.Material): MobModel {
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.scale.setScalar(S); root.add(inner);
  const B = { body: { w: 10, h: 8, d: 16, u: 0, v: 0 }, head: { w: 8, h: 8, d: 8, u: 0, v: 24 }, snout: { w: 4, h: 3, d: 1, u: 32, v: 24 }, leg: { w: 4, h: 6, d: 4, u: 40, v: 0 } };
  inner.add(part(mat, B.body, 64, 64, [0, 10, 0], [0, 0, 0]));
  const head = part(mat, B.head, 64, 64, [0, 12, 8], [0, 0, 4]);
  head.add(part(mat, B.snout, 64, 64, [0, -1.5, 8.5], [0, 0, 0]));
  inner.add(head);
  const legs = [[-3, 5.5], [3, 5.5], [-3, -5.5], [3, -5.5]].map(([x, z]) => { const l = part(mat, B.leg, 64, 64, [x, 6, z], [0, -3, 0]); inner.add(l); return l; });
  return { root, legs, head };
}
export function pigTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 64);
  const pink: RGB = [240, 160, 165];
  p.box({ w: 10, h: 8, d: 16, u: 0, v: 0 }, pink, 0.07);
  const h = p.box({ w: 8, h: 8, d: 8, u: 0, v: 24 }, pink, 0.07);
  const sn = p.box({ w: 4, h: 3, d: 1, u: 32, v: 24 }, [225, 130, 135], 0.06);
  p.box({ w: 4, h: 6, d: 4, u: 40, v: 0 }, [230, 145, 150], 0.07);
  p.rect(h.front.x + 1, h.front.y + 2, 2, 2, [255, 255, 255]); p.rect(h.front.x + 5, h.front.y + 2, 2, 2, [255, 255, 255]);
  p.px(h.front.x + 2, h.front.y + 3, [20, 20, 20]); p.px(h.front.x + 5, h.front.y + 3, [20, 20, 20]);
  p.px(sn.front.x + 1, sn.front.y + 1, [120, 60, 65]); p.px(sn.front.x + 2, sn.front.y + 1, [120, 60, 65]);
  return p.texture();
}

export function buildCow(mat: THREE.Material): MobModel {
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.scale.setScalar(S); root.add(inner);
  const B = { body: { w: 12, h: 10, d: 18, u: 0, v: 0 }, head: { w: 8, h: 8, d: 6, u: 0, v: 28 }, horn: { w: 1, h: 3, d: 1, u: 30, v: 28 }, leg: { w: 4, h: 12, d: 4, u: 40, v: 0 }, snout: { w: 4, h: 3, d: 1, u: 34, v: 28 } };
  inner.add(part(mat, B.body, 64, 64, [0, 17, 0], [0, 0, 0]));
  const head = part(mat, B.head, 64, 64, [0, 19, 9], [0, 0, 3]);
  head.add(part(mat, B.horn, 64, 64, [-4.5, 5, 3], [0, 1.5, 0]));
  head.add(part(mat, B.horn, 64, 64, [4.5, 5, 3], [0, 1.5, 0]));
  head.add(part(mat, B.snout, 64, 64, [0, -2, 6.5], [0, 0, 0]));
  inner.add(head);
  const legs = [[-4, 7], [4, 7], [-4, -7], [4, -7]].map(([x, z]) => { const l = part(mat, B.leg, 64, 64, [x, 12, z], [0, -6, 0]); inner.add(l); return l; });
  return { root, legs, head };
}
export function cowTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 64);
  const brown: RGB = [70, 45, 30], white: RGB = [235, 235, 235];
  const b = p.box({ w: 12, h: 10, d: 18, u: 0, v: 0 }, brown, 0.1);
  for (const f of Object.values(b)) for (let k = 0; k < 3; k++) p.rect(f.x + ((p.rnd() * f.w) | 0), f.y + ((p.rnd() * f.h) | 0), 2 + ((p.rnd() * 4) | 0), 2 + ((p.rnd() * 3) | 0), white, 0.04);
  const h = p.box({ w: 8, h: 8, d: 6, u: 0, v: 28 }, brown, 0.1);
  p.rect(h.front.x + 2, h.front.y, 4, 8, white, 0.04);
  p.rect(h.front.x + 1, h.front.y + 2, 2, 2, [255, 255, 255]); p.rect(h.front.x + 5, h.front.y + 2, 2, 2, [255, 255, 255]);
  p.px(h.front.x + 1, h.front.y + 3, [10, 10, 10]); p.px(h.front.x + 6, h.front.y + 3, [10, 10, 10]);
  p.box({ w: 1, h: 3, d: 1, u: 30, v: 28 }, [225, 220, 190], 0.04);
  const sn = p.box({ w: 4, h: 3, d: 1, u: 34, v: 28 }, [190, 150, 130], 0.05);
  p.px(sn.front.x + 1, sn.front.y + 1, [90, 50, 45]); p.px(sn.front.x + 2, sn.front.y + 1, [90, 50, 45]);
  p.box({ w: 4, h: 12, d: 4, u: 40, v: 0 }, [95, 62, 42], 0.1);
  return p.texture();
}

export function buildSheep(mat: THREE.Material, woolMat: THREE.Material): MobModel {
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.scale.setScalar(S); root.add(inner);
  const B = { body: { w: 8, h: 7, d: 14, u: 0, v: 0 }, head: { w: 6, h: 6, d: 8, u: 0, v: 22 }, leg: { w: 4, h: 12, d: 4, u: 40, v: 0 } };
  // wool layers use the wool material with the same layout
  const wb = part(woolMat, B.body, 64, 64, [0, 17, 0], [0, 0, 0], 2.2);
  inner.add(part(mat, B.body, 64, 64, [0, 17, 0], [0, 0, 0]));
  inner.add(wb);
  const head = part(mat, B.head, 64, 64, [0, 20, 8], [0, 0, 3]);
  head.add(part(woolMat, { w: 6, h: 6, d: 6, u: 0, v: 22 }, 64, 64, [0, 0, 1], [0, 0, 0], 0.8));
  inner.add(head);
  const legs = [[-3, 6], [3, 6], [-3, -6], [3, -6]].map(([x, z]) => {
    const l = part(mat, B.leg, 64, 64, [x, 12, z], [0, -6, 0]);
    l.add(part(woolMat, { w: 4, h: 6, d: 4, u: 40, v: 0 }, 64, 64, [0, 0, 0], [0, -1.5, 0], 0.6));
    inner.add(l);
    return l;
  });
  return { root, legs, head };
}
export function sheepTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 64);
  p.box({ w: 8, h: 7, d: 14, u: 0, v: 0 }, [200, 180, 160], 0.06);
  const h = p.box({ w: 6, h: 6, d: 8, u: 0, v: 22 }, [190, 165, 140], 0.06);
  p.rect(h.front.x + 1, h.front.y + 2, 1, 1, [10, 10, 10]); p.rect(h.front.x + 4, h.front.y + 2, 1, 1, [10, 10, 10]);
  p.rect(h.front.x + 2, h.front.y + 4, 2, 1, [110, 80, 70]);
  p.box({ w: 4, h: 12, d: 4, u: 40, v: 0 }, [185, 160, 135], 0.06);
  return p.texture();
}
export function woolTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 64);
  p.rect(0, 0, 64, 64, [245, 245, 245], 0.1);
  for (let i = 0; i < 260; i++) p.px((p.rnd() * 64) | 0, (p.rnd() * 64) | 0, [215, 215, 220]);
  return p.texture();
}

export function buildChicken(mat: THREE.Material): MobModel {
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.scale.setScalar(S); root.add(inner);
  const B = {
    body: { w: 6, h: 6, d: 8, u: 0, v: 0 }, head: { w: 4, h: 6, d: 3, u: 0, v: 16 }, beak: { w: 2, h: 2, d: 2, u: 20, v: 16 },
    wattle: { w: 2, h: 2, d: 1, u: 32, v: 22 }, comb: { w: 2, h: 2, d: 2, u: 32, v: 16 }, leg: { w: 1, h: 5, d: 1, u: 40, v: 0 }, wing: { w: 1, h: 4, d: 6, u: 44, v: 0 },
  };
  inner.add(part(mat, B.body, 64, 32, [0, 8, 0], [0, 0, 0]));
  // head pivot at the neck; head box spans y 0..6 (group space), front face at z = 2.5
  const head = part(mat, B.head, 64, 32, [0, 11, 4], [0, 3, 1]);
  head.add(part(mat, B.beak, 64, 32, [0, 2, 3.5], [0, 0, 0]));        // rows 3-4 (y 1..3), pokes 1.5px out
  head.add(part(mat, B.wattle, 64, 32, [0, 0.4, 3], [0, 0, 0]));       // below the beak
  head.add(part(mat, B.comb, 64, 32, [0, 7, 1], [0, 0, 0]));
  inner.add(head);
  const legs = [-1.5, 1.5].map((x) => { const l = part(mat, B.leg, 64, 32, [x, 5, 0], [0, -2.5, 0]); inner.add(l); return l; });
  const wings = [-3.5, 3.5].map((x) => { const w = part(mat, B.wing, 64, 32, [x, 10, 0], [0, -2, 0]); inner.add(w); return w; });
  return { root, legs, head, extra: wings };
}
export function chickenTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 32);
  p.box({ w: 6, h: 6, d: 8, u: 0, v: 0 }, [240, 240, 240], 0.05);
  const h = p.box({ w: 4, h: 6, d: 3, u: 0, v: 16 }, [246, 246, 246], 0.03);
  const eye: RGB = [12, 12, 12];
  // eyes: one dark pixel each side above the beak on the front, repeated on the front column of both side faces
  for (const cx of [0, 3]) p.px(h.front.x + cx, h.front.y + 2, eye);
  p.px(h.right.x + 2, h.right.y + 2, eye);
  p.px(h.left.x, h.left.y + 2, eye);
  p.box({ w: 2, h: 2, d: 2, u: 20, v: 16 }, [238, 172, 32], 0.03);
  p.box({ w: 2, h: 2, d: 1, u: 32, v: 22 }, [214, 42, 42], 0.03);
  p.box({ w: 2, h: 2, d: 2, u: 32, v: 16 }, [214, 42, 42], 0.03);
  p.box({ w: 1, h: 5, d: 1, u: 40, v: 0 }, [235, 170, 30], 0.04);
  p.box({ w: 1, h: 4, d: 6, u: 44, v: 0 }, [225, 225, 225], 0.05);
  return p.texture();
}

// ------------------------------------------------------------------ skeleton / creeper / villager
const SK_BOW = { w: 1, h: 12, d: 2, u: 48, v: 0 };
export function skeletonTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 32);
  const bone: RGB = [212, 212, 205], dark: RGB = [110, 110, 105];
  const head = p.box(HB.head, bone, 0.07);
  const f = head.front;
  p.rect(f.x + 1, f.y + 3, 2, 2, [20, 20, 20], 0); p.rect(f.x + 5, f.y + 3, 2, 2, [20, 20, 20], 0);
  p.rect(f.x + 3, f.y + 5, 2, 1, dark, 0.05); p.rect(f.x + 2, f.y + 6, 4, 1, [50, 50, 48], 0.05);
  for (let i = 0; i < 4; i++) p.px(f.x + 2 + i, f.y + 7, [40, 40, 40]);
  const body = p.box(HB.body, [190, 190, 184], 0.06);
  for (const r of [body.front, body.back]) {
    p.rect(r.x + 3, r.y, 2, r.h, dark, 0.04); // spine
    for (let y = 1; y < 9; y += 2) p.rect(r.x + 1, r.y + y, 6, 1, dark, 0.04);
  }
  p.box(THIN_ARM, bone, 0.06);
  p.box(THIN_LEG, bone, 0.06);
  p.box(SK_BOW, [110, 76, 38], 0.08);
  return p.texture();
}

export function creeperTexture(): THREE.CanvasTexture {
  const p = new Painter(64, 32);
  const greens: RGB[] = [[62, 160, 52], [80, 185, 66], [45, 130, 40], [98, 200, 82]];
  const skin = (r: { x: number; y: number; w: number; h: number }) => {
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) p.px(r.x + i, r.y + j, greens[(p.rnd() * greens.length) | 0]);
  };
  const head = boxRects(HB.head), body = boxRects(HB.body), leg = boxRects({ w: 4, h: 6, d: 4, u: 0, v: 16 });
  for (const r of [...Object.values(head), ...Object.values(body), ...Object.values(leg)]) skin(r);
  const f = head.front, k: RGB = [8, 24, 8];
  for (const [x, y] of [[1, 2], [2, 2], [1, 3], [2, 3], [5, 2], [6, 2], [5, 3], [6, 3], [3, 4], [4, 4], [2, 5], [3, 5], [4, 5], [5, 5], [2, 6], [3, 6], [4, 6], [5, 6], [2, 7], [5, 7]]) p.px(f.x + x, f.y + y, k);
  return p.texture();
}
export function buildCreeper(mat: THREE.Material): MobModel {
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.scale.setScalar(S); root.add(inner);
  const body = part(mat, { w: 8, h: 12, d: 4, u: 16, v: 16 }, 64, 32, [0, 12, 0], [0, 0, 0]);
  inner.add(body);
  const head = part(mat, { w: 8, h: 8, d: 8, u: 0, v: 0 }, 64, 32, [0, 18, 0], [0, 4, 0]);
  inner.add(head);
  const lb = { w: 4, h: 6, d: 4, u: 0, v: 16 };
  const legs = [[-2, 4], [2, 4], [-2, -4], [2, -4]].map(([x, z]) => { const l = part(mat, lb, 64, 32, [x, 6, z], [0, -3, 0]); inner.add(l); return l; });
  return { root, legs, head };
}

export interface BowRig { strings: THREE.Mesh[]; arrow: THREE.Group; tipY: number }

/** small coloured box (vertex colours are multiplied by the mob's light colour) */
function colBox(w: number, h: number, d: number, r: number, g: number, b: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const n = geo.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/**
 * A proper recurve bow made of small wooden segments (arc bulging away from the archer),
 * a two-part string that can be pulled back and a nocked arrow. Built in the local space of the
 * (forward-pointing) skeleton arm: local +z = up, local -y = forward.
 */
export function buildSkeleton(mat: THREE.Material, bowMat: THREE.Material) {
  const h = createHumanoid(mat, 0, 0.0562, true);
  const bow = new THREE.Group();
  bow.position.set(0, -10.5, 0);
  // [z centre, forward offset, segment length, tilt]  grip in the middle, limbs curve back towards the archer
  const seg: [number, number, number][] = [[0, 2.2, 3], [3.2, 1.7, 3.4], [6.2, 0.6, 3.4], [8.8, -1.2, 3.2], [10.6, -3.0, 2.2]];
  for (const s of [1, -1]) {
    for (let i = s === 1 ? 0 : 1; i < seg.length; i++) {
      const [z, f, len] = seg[i];
      const nz = i + 1 < seg.length ? seg[i + 1] : seg[i];
      const pz = i > 0 ? seg[i - 1] : seg[i];
      const slope = (nz[1] - pz[1]) / Math.max(0.01, nz[0] - pz[0]); // dForward / dz
      const dark = i === 0 ? 0.34 : 0.55 - i * 0.03;
      const m = new THREE.Mesh(colBox(1.4, 1.5, len + 0.3, dark + 0.13, dark * 0.68 + 0.05, dark * 0.32), bowMat);
      m.position.set(0, -f, s * z);
      m.rotation.x = Math.atan(slope) * s * (s === 1 ? 1 : 1);
      bow.add(m);
    }
  }
  // grip wrap
  const grip = new THREE.Mesh(colBox(1.6, 1.8, 2.2, 0.28, 0.2, 0.12), bowMat);
  grip.position.set(0, -2.2, 0);
  bow.add(grip);
  // string (two halves from the tips to the nock point)
  const tipY = 3.0;
  const strings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(colBox(0.35, 0.35, 1, 0.92, 0.92, 0.88), bowMat);
    bow.add(m);
    strings.push(m);
  }
  // nocked arrow (points forward = local -y)
  const arrow = new THREE.Group();
  const shaft = new THREE.Mesh(colBox(0.5, 13, 0.5, 0.62, 0.46, 0.26), bowMat);
  shaft.position.y = -4;
  const head = new THREE.Mesh(colBox(1.1, 2, 1.1, 0.62, 0.62, 0.66), bowMat);
  head.position.y = -11;
  const fl = new THREE.Mesh(colBox(0.2, 2.6, 2.2, 0.95, 0.95, 0.95), bowMat);
  fl.position.y = 1.8;
  arrow.add(shaft, head, fl);
  bow.add(arrow);
  h.armR.add(bow);
  const rig: BowRig = { strings, arrow, tipY: tipY - 0 };
  setBowDraw(rig, 0);
  return { h, rig };
}

/** pull the string back (0..1); the nocked arrow only shows while drawing */
export function setBowDraw(rig: BowRig, draw: number) {
  const pull = draw * 4.5;
  const yTip = rig.tipY, tipZ = 11.4;
  rig.strings.forEach((m, i) => {
    const s = i === 0 ? 1 : -1;
    const len = Math.hypot(tipZ, pull);
    m.scale.z = len;
    m.position.set(0, yTip + pull / 2, s * tipZ / 2);
    m.rotation.x = s * Math.atan2(pull, tipZ);
  });
  rig.arrow.visible = draw > 0.05;
  rig.arrow.position.set(0, yTip + pull - 1.0, 0);
}

const V = {
  head: { w: 8, h: 10, d: 8, u: 0, v: 0 },
  nose: { w: 2, h: 4, d: 2, u: 24, v: 0 },
  robe: { w: 8, h: 18, d: 6, u: 0, v: 38 },
  body: { w: 8, h: 12, d: 6, u: 16, v: 20 },
  arm: { w: 4, h: 8, d: 4, u: 44, v: 22 },
  bar: { w: 8, h: 4, d: 4, u: 40, v: 38 },
  leg: { w: 4, h: 12, d: 4, u: 0, v: 22 },
};
export const VILLAGER_PROFS = ['farmer', 'librarian', 'blacksmith'];

/** 64x64 Minecraft-style villager skin. kind: 0 farmer (brown), 1 librarian (white), 2 blacksmith (apron) */
export function villagerTexture(kind = 0): THREE.CanvasTexture {
  const p = new Painter(64, 64);
  const skin: RGB = [190, 142, 110], skinD: RGB = [160, 112, 84];
  const robeC: RGB[] = [[118, 82, 48], [228, 226, 220], [98, 70, 46]];
  const trim: RGB[] = [[88, 60, 34], [150, 148, 160], [60, 42, 28]];
  const robe = robeC[kind], dark = trim[kind];
  const head = p.box(V.head, skin, 0.05);
  p.box(V.nose, skinD, 0.05);
  const f = head.front;
  // bald head: a slightly darker crown, brow, eyes
  p.rect(head.top.x, head.top.y, 8, 8, skinD, 0.05);
  p.rect(f.x, f.y, 8, 1, skinD, 0.04);
  p.rect(f.x, f.y + 3, 8, 1, [64, 42, 28], 0.04);            // unibrow
  p.rect(f.x + 1, f.y + 4, 2, 1, [250, 250, 250], 0); p.rect(f.x + 5, f.y + 4, 2, 1, [250, 250, 250], 0);
  p.px(f.x + 2, f.y + 4, [56, 132, 64]); p.px(f.x + 5, f.y + 4, [56, 132, 64]);
  p.rect(f.x + 1, f.y + 5, 2, 1, skinD, 0.02); p.rect(f.x + 5, f.y + 5, 2, 1, skinD, 0.02);
  p.rect(f.x + 2, f.y + 8, 4, 1, skinD, 0.03);                   // mouth shadow
  // robe + body
  const rb = p.box(V.robe, robe, 0.06);
  p.box(V.body, robe, 0.06);
  for (const k of ['front', 'back', 'left', 'right'] as const) {
    const r = rb[k];
    p.rect(r.x, r.y + r.h - 2, r.w, 2, dark, 0.05);            // hem
    p.rect(r.x, r.y + 5, r.w, 1, dark, 0.05);                  // belt
  }
  if (kind === 1) p.rect(rb.front.x + 3, rb.front.y, 2, rb.front.h - 2, [180, 60, 70], 0.04);   // stole
  if (kind === 2) { p.rect(rb.front.x + 1, rb.front.y + 6, 6, 10, [46, 46, 52], 0.05); p.rect(rb.front.x + 1, rb.front.y + 6, 6, 1, [24, 24, 28], 0.03); }
  // folded arms
  p.box(V.arm, robe, 0.06);
  const bar = p.box(V.bar, robe, 0.06);
  p.rect(bar.front.x, bar.front.y + 1, 8, 1, dark, 0.05);
  p.box(V.leg, dark, 0.06);
  return p.texture();
}

export function buildVillager(mat: THREE.Material): MobModel {
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.scale.setScalar(0.053); root.add(inner);
  inner.add(part(mat, V.robe, 64, 64, [0, 15, 0], [0, 0, 0], 0.45));
  const head = part(mat, V.head, 64, 64, [0, 24, 0], [0, 5, 0]);
  head.add(part(mat, V.nose, 64, 64, [0, 3, 5], [0, 0, 0]));
  inner.add(head);
  const arms = new THREE.Group();
  arms.position.set(0, 21, 1.5);
  arms.rotation.x = -0.75;
  const a1 = part(mat, V.arm, 64, 64, [0, 0, 0], [-6, -2, 0]);
  const a2 = new THREE.Mesh(boxGeometry(V.arm, 64, 64, 0, true), mat); a2.position.set(6, -2, 0);
  const cross = part(mat, V.bar, 64, 64, [0, 0, 0], [0, -4, 0]);
  arms.add(a1, a2, cross);
  inner.add(arms);
  const legs = [[-2, 0], [2, 0]].map(([x]) => { const l = part(mat, V.leg, 64, 64, [x, 12, 0], [0, -6, 0]); inner.add(l); return l; });
  return { root, legs, head };
}
