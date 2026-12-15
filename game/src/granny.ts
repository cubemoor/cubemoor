// 1.0.9 "Granny's Dark Forest" (horror mode): Granny's skin and her jump-scare face (drawn in code), the truck part sprite,
// the screens of the mode (jump scare, "you were caught", "you escaped", the intro cut-scene with letterbox and subtitles,
// the screamer warning) and the 3D bits (parts, the truck beacon, the silhouette between the trees, the doll on the stump).
import * as THREE from 'three';

export const GR_Y = 40;
const SCARE_KEY = 'cubemoor.scare';
/** jump scares on? (null = never asked) */
export function scareSetting(): boolean | null { const v = localStorage.getItem(SCARE_KEY); return v === 'on' ? true : v === 'off' ? false : null; }
export function setScare(on: boolean) { localStorage.setItem(SCARE_KEY, on ? 'on' : 'off'); }

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
function painter(g: CanvasRenderingContext2D, seed: number) {
  const R = rng(seed), cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const px = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const shade = (x: number, y: number, w: number, h: number, c: string, k = 0.2, n = 10) => {
    const [r, gg, b] = hex(c);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const f = 1 + k * 0.5 - (h > 1 ? (j / (h - 1)) * k : 0), d = (R() - 0.5) * n;
      g.fillStyle = `rgb(${cl(r * f + d)},${cl(gg * f + d)},${cl(b * f + d)})`; g.fillRect(x + i, y + j, 1, 1);
    }
  };
  const grid = (x: number, y: number, rows: string[], pal: Record<string, string>) =>
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) px(x + i, y + j, c); } });
  /** all 6 faces of a skin box (u, v = corner of the net; w, h, d = size) */
  const box = (u: number, v: number, w: number, h: number, d: number, side: string, top: string, bottom = top) => {
    shade(u + d, v, w, d, top, 0.05); shade(u + d + w, v, w, d, bottom, 0.05);
    shade(u, v + d, d, h, side); shade(u + d, v + d, w, h, side); shade(u + d + w, v + d, d, h, side); shade(u + d + w + d, v + d, w, h, side);
  };
  /** rows y0..y0+n of the 4 side faces */
  const band = (u: number, v: number, w: number, d: number, y0: number, n: number, c: string, k = 0.1) => {
    shade(u, v + d + y0, d, n, c, k); shade(u + d, v + d + y0, w, n, c, k); shade(u + d + w, v + d + y0, d, n, c, k); shade(u + d + w + d, v + d + y0, w, n, c, k);
  };
  return { R, px, shade, grid, box, band };
}

// ================================================================== Granny's skin (64x64, classic arms)
let skinCv: HTMLCanvasElement | null = null;
export function grannySkin(): HTMLCanvasElement {
  if (skinCv) return skinCv;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const { px, shade, grid, box, band } = painter(g, 6661);
  const SKIN = '#b9b29a', SKIN_D = '#8f8873', HAIR = '#c9c9c4', HAIR_D = '#8d8d88', DRESS = '#2a2230', DRESS_L = '#3d3346';
  const SHAWL = '#4a2a3a', SHAWL_L = '#6a3a50', APRON = '#7d776a', APRON_D = '#57524a', SHOE = '#141016', BLOOD = '#6e0a0a';
  // ---- head: grey hair all around, the face in front
  box(0, 0, 8, 8, 8, HAIR, HAIR, SKIN_D);
  grid(8, 8, [
    'hHhhhhHh',
    'hhhHhhhh',
    'hsssSssh',
    'skkssKks',
    'sRkssKRs',
    'SsssnsSs',
    'smtmmtms',
    'sSmmmmSs',
  ], { h: HAIR, H: HAIR_D, s: SKIN, S: SKIN_D, k: '#16100e', K: '#16100e', R: '#ff2a1a', n: '#7a735f', m: '#2a0606', t: '#d8cf8a' });
  px(9, 12, '#ff2a1a'); px(14, 12, '#ff2a1a');
  // sides: hair down to the ears, a little face skin at the front
  for (const [x0, fwd] of [[0, 1], [16, 0]] as const) {
    for (let i = 0; i < 8; i++) { const front = fwd ? i === 7 : i === 0; if (front) shade(x0 + i, 10, 1, 6, SKIN, 0.1, 6); }
    px(x0 + (fwd ? 6 : 1), 13, SKIN_D);
  }
  // hat layer: the bun on the back of the head and stray hair
  shade(32 + 8, 0, 8, 8, HAIR, 0.1, 18);
  shade(32 + 24, 8, 8, 5, HAIR, 0.1, 18);
  for (const [x, y] of [[57, 13], [62, 13], [59, 14], [33, 9], [38, 9], [49, 9], [54, 9], [40, 8], [47, 8]]) px(x, y, HAIR_D);
  // ---- body: a dark dress with a shawl over the shoulders and a dirty apron
  box(16, 16, 8, 12, 4, DRESS, SHAWL, DRESS);
  band(16, 16, 8, 4, 0, 4, SHAWL, 0.15);
  grid(20, 20, ['ssLssLss', 'sLssssLs', '.ssLLss.', '..ssss..'], { s: SHAWL, L: SHAWL_L });
  shade(21, 24, 6, 8, APRON, 0.2, 14);
  for (const [x, y] of [[22, 27], [25, 29], [23, 30], [26, 25]]) px(x, y, APRON_D);
  px(24, 28, BLOOD); px(24, 29, BLOOD); px(22, 30, BLOOD);
  shade(32, 24, 8, 8, DRESS_L, 0.2);
  // ---- arms: shawl / sleeves, bony grey hands
  for (const [u, v] of [[40, 16], [32, 48]] as const) {
    box(u, v, 4, 12, 4, DRESS, SHAWL, SKIN_D);
    band(u, v, 4, 4, 0, 4, SHAWL, 0.15);
    band(u, v, 4, 4, 9, 3, SKIN, 0.15);
    shade(u + 8, v, 4, 4, SKIN_D, 0.05);
  }
  // ---- legs: the long skirt, black boots
  for (const [u, v] of [[0, 16], [16, 48]] as const) {
    box(u, v, 4, 12, 4, DRESS, DRESS, SHOE);
    band(u, v, 4, 4, 10, 2, SHOE, 0.1);
    band(u, v, 4, 4, 0, 1, DRESS_L, 0.1);
  }
  return (skinCv = cv);
}

// ================================================================== the jump-scare face (32x32)
let faceUrl = '';
export function grannyFace(): string {
  if (faceUrl) return faceUrl;
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d')!;
  const { R, px } = painter(g, 1313);
  const inEl = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const n = (R() - 0.5) * 22;
    if (inEl(x + 0.5, y + 0.5, 16, 18, 11.5, 13.5)) { // the face
      const sh = (Math.abs(x - 16) / 12) * 40 + (y > 27 ? 20 : 0);
      g.fillStyle = `rgb(${190 - sh + n},${182 - sh + n},${152 - sh + n})`; g.fillRect(x, y, 1, 1);
    } else if (inEl(x + 0.5, y + 0.5, 16, 13, 15.5, 13) || (y > 10 && (x < 5 || x > 26) && R() < 0.55 - (y - 10) * 0.02)) { // wild grey hair
      const v = 150 + n * 2 + (R() < 0.2 ? -60 : 0);
      g.fillStyle = `rgb(${v},${v},${v - 6})`; g.fillRect(x, y, 1, 1);
    }
  }
  // hair over the forehead, strands down the face
  for (let x = 6; x < 26; x++) { const h = 6 + Math.floor(R() * 3) + (Math.abs(x - 16) > 6 ? 2 : 0); for (let y = 4; y < h; y++) { const v = 160 + (R() - 0.5) * 60; g.fillStyle = `rgb(${v},${v},${v - 5})`; g.fillRect(x, y, 1, 1); } }
  for (const sx of [6, 8, 24, 25]) for (let y = 9; y < 20 + (sx & 3); y++) px(sx + (y % 5 === 0 ? 1 : 0), y, R() < 0.5 ? '#a8a8a2' : '#d0d0ca');
  // wrinkles
  for (const [x, y, w] of [[11, 9, 10], [12, 10, 8], [9, 21, 3], [21, 21, 3], [8, 23, 2], [23, 23, 2]]) for (let i = 0; i < w; i++) px(x + i, y + (i % 3 === 1 ? 1 : 0), '#6d6754');
  // eye sockets, glowing red eyes
  for (const cx of [11, 21]) {
    for (let y = 11; y < 18; y++) for (let x = cx - 4; x <= cx + 4; x++) if (inEl(x + 0.5, y + 0.5, cx + 0.5, 14.5, 4.2, 3.2)) px(x, y, '#120808');
    px(cx - 1, 13, '#ff1a0a'); px(cx, 13, '#ff1a0a'); px(cx + 1, 13, '#ff1a0a'); px(cx - 1, 14, '#ff1a0a'); px(cx, 14, '#ffd0a0'); px(cx + 1, 14, '#ff1a0a'); px(cx, 15, '#c00a00');
  }
  // angry brows
  for (let i = 0; i < 6; i++) { px(7 + i, 9 + Math.floor(i / 2), '#2a2420'); px(24 - i, 9 + Math.floor(i / 2), '#2a2420'); }
  // the nose
  for (let y = 16; y < 21; y++) px(16, y, '#857e66'); px(15, 20, '#3a2f28'); px(17, 20, '#3a2f28');
  // the gaping mouth with broken teeth
  for (let y = 21; y < 30; y++) for (let x = 8; x < 25; x++) if (inEl(x + 0.5, y + 0.5, 16.5, 25.5, 7.6, 4.2)) px(x, y, y > 27 ? '#5a0606' : '#1a0202');
  const teeth = [[10, 22, 2], [12, 22, 3], [15, 22, 2], [19, 22, 3], [21, 23, 2], [11, 28, 2], [14, 28, 2], [18, 27, 3], [21, 27, 2]];
  for (const [x, y, h] of teeth) for (let i = 0; i < h; i++) { px(x, y + (y > 25 ? -i : i), i === h - 1 ? '#a8a060' : '#e0d79a'); }
  // blood running from the mouth and an eye
  for (const [x, y0, l] of [[9, 26, 4], [23, 25, 5], [12, 17, 4], [20, 29, 3]]) for (let i = 0; i < l; i++) px(x, y0 + i, i === l - 1 ? '#5a0000' : '#9a0a0a');
  return (faceUrl = cv.toDataURL());
}

/** a black figure with red eyes (the silhouette between the trees) */
function silhouetteTex(): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 32;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#050304';
  g.fillRect(4, 1, 8, 8); g.fillRect(3, 9, 10, 12); g.fillRect(2, 11, 2, 9); g.fillRect(12, 11, 2, 9); g.fillRect(4, 21, 8, 11); g.fillRect(6, 0, 4, 1);
  g.fillStyle = '#ff2010'; g.fillRect(5, 4, 2, 1); g.fillRect(9, 4, 2, 1);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t;
}
/** a little rag doll (on the stump by the swamp) */
function dollTex(): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
  const g = cv.getContext('2d')!;
  const { grid } = painter(g, 77);
  grid(0, 0, [
    '.....yyyyy......', '....yyyyyyy.....', '....ywwwwwy.....', '....wkwwwkw.....', '....wwwwwww.....', '....wwrrrww.....', '.....wwwww......', '...rrrrrrrrr....',
    '..wrrrrrrrrrw...', '..w.rrrrrrr.w...', '....rrrrrrr.....', '....rrrrrrr.....', '....w.....w.....', '....w.....w.....', '....k.....k.....', '................',
  ], { y: '#c8a050', w: '#d8cfc0', k: '#111', r: '#7a1a24' });
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t;
}
/** a rusty gear / spark plug: the truck part (16x16) */
export function partIcon(): string {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const g = cv.getContext('2d')!;
  const { grid } = painter(g, 5);
  grid(0, 0, [
    '......kkkk......', '...kk.kGGk.kk...', '..kGGkkggkkGGk..', '..kGggggggggGk..', '...kgggGGgggk...', '.kkggGkkkkGggkk.', 'kGgggkk..kkgggGk', 'kGggGk....kGggGk',
    'kGggGk....kGggGk', 'kGgggkk..kkgggGk', '.kkggGkkkkGggkk.', '...kgggGGgggk...', '..kGggggggggGk..', '..kGGkkggkkGGk..', '...kk.kGGk.kk...', '......kkkk......',
  ], { k: '#1a1410', g: '#d89a3a', G: '#8a5a1e' });
  return cv.toDataURL();
}
function glowTex(rgb: string): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},0.95)`); gr.addColorStop(0.3, `rgba(${rgb},0.4)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
function pillarTex(rgb: string): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 128;
  const g = cv.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.75, `rgba(${rgb},0.55)`); gr.addColorStop(1, `rgba(${rgb},0.1)`);
  g.fillStyle = gr; g.fillRect(5, 0, 6, 128);
  return new THREE.CanvasTexture(cv);
}

// ================================================================== Granny's extras on her avatar: red eyes and a lantern
export interface GrannyLook { group: THREE.Group; lantern: THREE.Group; glow: THREE.Sprite; flame: THREE.MeshBasicMaterial; t: number; dispose(): void }
const LANTERN_GLOW = () => glowTex('255,170,70');
let glowT: THREE.Texture | null = null;
/** eyes go on the head (px units of the humanoid), the lantern hangs from the left hand */
export function grannyLook(head: THREE.Object3D, armL: THREE.Object3D): GrannyLook {
  const group = new THREE.Group();
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a14, fog: false });
  const eg = new THREE.PlaneGeometry(1.1, 0.9);
  for (const x of [-2.5, 2.5]) { const e = new THREE.Mesh(eg, eyeMat); e.position.set(x, 3.5, 4.06); group.add(e); }
  const eyeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: (glowT ??= LANTERN_GLOW()), color: 0xff3018, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.55 }));
  eyeGlow.scale.set(10, 4, 1); eyeGlow.position.set(0, 3.5, 4.4); group.add(eyeGlow);
  head.add(group);
  const lantern = new THREE.Group();
  const frame = new THREE.MeshBasicMaterial({ color: 0x1c1712 });
  const flame = new THREE.MeshBasicMaterial({ color: 0xffc35a, fog: false });
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 3.4), flame);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 4.2), frame); cap.position.y = 2.5;
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 4.2), frame); base.position.y = -2.5;
  const ring = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.2, 0.6), frame); ring.position.y = 4;
  lantern.add(body, cap, base, ring);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: (glowT ??= LANTERN_GLOW()), color: 0xffb050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.85 }));
  glow.scale.setScalar(34);
  lantern.add(glow);
  lantern.position.set(0, -15.5, 0);
  armL.add(lantern);
  return {
    group, lantern, glow, flame, t: Math.random() * 9,
    dispose() { group.parent?.remove(group); lantern.parent?.remove(lantern); eyeMat.dispose(); eg.dispose(); (eyeGlow.material as THREE.Material).dispose(); (glow.material as THREE.Material).dispose(); frame.dispose(); flame.dispose(); },
  };
}
export function grannyLookUpdate(l: GrannyLook, dt: number, armL: THREE.Object3D) {
  l.t += dt;
  const f = 0.85 + Math.sin(l.t * 13) * 0.06 + Math.sin(l.t * 7.3) * 0.06 + (Math.random() < 0.04 ? -0.25 : 0);
  (l.glow.material as THREE.SpriteMaterial).opacity = 0.75 * f; l.glow.scale.setScalar(30 + f * 6);
  l.flame.color.setRGB(1, 0.72 * f + 0.1, 0.32 * f);
  armL.rotation.x = -0.55 + Math.sin(l.t * 2.1) * 0.08; // holds the lantern in front
  l.lantern.rotation.x = -armL.rotation.x; // hangs straight down
}

// ================================================================== 3D: parts, the truck beacon, silhouettes, the doll
export class GrFx {
  private group = new THREE.Group();
  private parts = new Map<number, { s: THREE.Sprite; g: THREE.Sprite; p: THREE.Sprite; x: number; y: number; z: number; ph: number }>();
  private partMat: THREE.SpriteMaterial; private glowMat: THREE.SpriteMaterial; private pillarMat: THREE.SpriteMaterial;
  private beacon: THREE.Mesh | null = null;
  private sil: THREE.Sprite; private silT = 0; private silSeen = 0;
  private doll: THREE.Sprite;
  private t = 0;
  constructor(scene: THREE.Scene) {
    scene.add(this.group); this.group.visible = false;
    const pt = new THREE.TextureLoader().load(partIcon()); pt.magFilter = THREE.NearestFilter; pt.minFilter = THREE.NearestFilter;
    this.partMat = new THREE.SpriteMaterial({ map: pt, transparent: true, alphaTest: 0.3, fog: false });
    this.glowMat = new THREE.SpriteMaterial({ map: glowTex('255,190,90'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.8 });
    this.pillarMat = new THREE.SpriteMaterial({ map: pillarTex('255,200,110'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.5 });
    this.sil = new THREE.Sprite(new THREE.SpriteMaterial({ map: silhouetteTex(), transparent: true, alphaTest: 0.3 }));
    this.sil.scale.set(1.05, 2.1, 1); this.sil.visible = false; this.group.add(this.sil);
    this.doll = new THREE.Sprite(new THREE.SpriteMaterial({ map: dollTex(), transparent: true, alphaTest: 0.3 }));
    this.doll.scale.setScalar(0.7); this.doll.position.set(-24.5, GR_Y + 2.33, 24.5); this.group.add(this.doll);
  }
  show(on: boolean) { this.group.visible = on; if (!on) this.clear(); }
  setParts(l: number[][]) { for (const id of [...this.parts.keys()]) this.removePart(id); for (const [id, x, y, z] of l) this.addPart(id, x, y, z); }
  addPart(id: number, x: number, y: number, z: number) {
    if (this.parts.has(id)) return;
    const s = new THREE.Sprite(this.partMat); s.scale.setScalar(0.62);
    const g = new THREE.Sprite(this.glowMat); g.scale.setScalar(1.8);
    const p = new THREE.Sprite(this.pillarMat); p.scale.set(0.9, 7, 1); p.center.set(0.5, 0);
    this.group.add(p, g, s);
    this.parts.set(id, { s, g, p, x, y, z, ph: Math.random() * 6 });
  }
  removePart(id: number) { const c = this.parts.get(id); if (!c) return; this.group.remove(c.s, c.g, c.p); this.parts.delete(id); }
  nearPart(x: number, y: number, z: number, r = 1.5): number {
    for (const [id, c] of this.parts) if (Math.hypot(c.x - x, c.z - z) < r && Math.abs(c.y - y - 0.5) < 1.6) return id;
    return 0;
  }
  /** green light pillar over the repaired truck */
  setBeacon(car: { x: number; z: number } | null) {
    if (this.beacon) { this.group.remove(this.beacon); (this.beacon.material as THREE.Material).dispose(); this.beacon.geometry.dispose(); this.beacon = null; }
    if (!car) return;
    const geo = new THREE.CylinderGeometry(0.7, 1.3, 46, 14, 1, true); geo.translate(0, 23, 0);
    this.beacon = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x5aff8a, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.beacon.position.set(car.x, GR_Y + 1, car.z);
    this.group.add(this.beacon);
  }
  /** a silhouette stands between the trees at (x, z) until it is looked at (or for a few seconds) */
  silhouette(x: number, z: number) { this.sil.position.set(x, GR_Y + 2.05, z); this.sil.visible = true; this.silT = 7; this.silSeen = 0; }
  get silOn() { return this.sil.visible; }
  /** returns true the moment the silhouette vanishes because it was looked at */
  update(dt: number, cam: THREE.Camera): boolean {
    this.t += dt;
    for (const c of this.parts.values()) {
      const y = c.y + Math.sin(this.t * 2.2 + c.ph) * 0.12;
      c.s.position.set(c.x, y, c.z); c.g.position.set(c.x, y, c.z); c.p.position.set(c.x, c.y - 0.4, c.z);
      c.s.material.rotation = this.t * 1.4 + c.ph;
      c.g.scale.setScalar(1.6 + Math.sin(this.t * 3 + c.ph) * 0.25);
    }
    if (this.beacon) (this.beacon.material as THREE.MeshBasicMaterial).opacity = 0.26 + Math.sin(this.t * 3) * 0.08;
    let gone = false;
    if (this.sil.visible) {
      this.silT -= dt;
      const d = new THREE.Vector3().subVectors(this.sil.position, cam.position), l = d.length();
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      if (l > 0.1 && d.dot(f) / l > 0.96) this.silSeen += dt;
      if (this.silSeen > 0.25 || this.silT <= 0 || l < 5) { gone = this.silSeen > 0.25 || l < 5; this.sil.visible = false; }
    }
    return gone;
  }
  dollPos() { return this.doll.position; }
  clear() { for (const id of [...this.parts.keys()]) this.removePart(id); this.setBeacon(null); this.sil.visible = false; }
}

// ================================================================== screens
export class GrUi {
  private scareEl: HTMLElement; private caughtEl: HTMLElement; private cineEl: HTMLElement; private subEl: HTMLElement; private bigEl: HTMLElement;
  onSkip: () => void = () => {};
  constructor(private tr: (k: string, v?: Record<string, string | number>) => string) {
    const mk = (id: string, cls = 'hidden') => { const d = document.createElement('div'); d.id = id; d.className = cls; document.body.append(d); return d; };
    this.scareEl = mk('gr-scare');
    this.scareEl.innerHTML = `<i class="gr-red"></i><img class="gr-face" alt="">`;
    this.caughtEl = mk('gr-caught');
    this.cineEl = mk('gr-cine');
    this.cineEl.innerHTML = `<i class="gr-lb t"></i><i class="gr-lb b"></i><div class="gr-sub"></div><button class="gr-skip"></button>`;
    this.subEl = this.cineEl.querySelector('.gr-sub')!;
    const sk = this.cineEl.querySelector('.gr-skip') as HTMLButtonElement;
    const skip = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.onSkip(); };
    sk.addEventListener('mousedown', skip); sk.addEventListener('touchstart', skip, { passive: false });
    this.bigEl = mk('gr-big');
  }
  /** the jump scare: Granny's face flies at the screen with a red flash (~1.6 s) */
  scare() {
    (this.scareEl.querySelector('img') as HTMLImageElement).src = grannyFace();
    this.scareEl.classList.remove('hidden', 'go'); void this.scareEl.offsetWidth; this.scareEl.classList.add('go');
    setTimeout(() => this.scareEl.classList.add('hidden'), 1700);
  }
  /** "YOU WERE CAUGHT" / "YOU ESCAPED" card */
  card(title: string, sub: string, kind: 'caught' | 'esc', ms = 4200) {
    this.caughtEl.className = kind;
    this.caughtEl.innerHTML = '';
    const b = document.createElement('b'); b.textContent = title; const s = document.createElement('small'); s.textContent = sub;
    this.caughtEl.append(b, s);
    void this.caughtEl.offsetWidth; this.caughtEl.classList.add('go');
    setTimeout(() => this.caughtEl.classList.add('hidden'), ms);
  }
  /** a big red word in the middle ("RUN!") */
  big(text: string, ms = 2200) {
    this.bigEl.textContent = text;
    this.bigEl.classList.remove('hidden', 'go'); void this.bigEl.offsetWidth; this.bigEl.classList.add('go');
    setTimeout(() => this.bigEl.classList.add('hidden'), ms);
  }
  cine(on: boolean) {
    this.cineEl.classList.toggle('hidden', !on); document.body.classList.toggle('gr-cine', on);
    (this.cineEl.querySelector('.gr-skip') as HTMLElement).textContent = this.tr('gr.skip');
    if (!on) this.subEl.textContent = '';
  }
  sub(text: string) {
    if (this.subEl.textContent === text) return;
    this.subEl.textContent = text;
    this.subEl.classList.remove('in'); void this.subEl.offsetWidth; this.subEl.classList.add('in');
  }
  hideAll() { for (const e of [this.scareEl, this.caughtEl, this.bigEl]) e.classList.add('hidden'); this.cine(false); }
  /** first time: warn about the screamers; resolves 'on' (play), 'off' (play without screamers) or null (back) */
  warn(): Promise<'on' | 'off' | null> {
    return new Promise((res) => {
      const d = document.createElement('div'); d.id = 'gr-warn';
      d.innerHTML = `<div class="gw-box"><img class="gw-face" alt=""><h3></h3><p></p><div class="gw-row"><button class="btn gw-on"></button><button class="btn gw-off"></button></div><button class="gw-x"></button></div>`;
      (d.querySelector('.gw-face') as HTMLImageElement).src = grannyFace();
      d.querySelector('h3')!.textContent = this.tr('gr.warnT');
      d.querySelector('p')!.textContent = this.tr('gr.warn');
      d.querySelector('.gw-on')!.textContent = this.tr('gr.warnPlay');
      d.querySelector('.gw-off')!.textContent = this.tr('gr.warnSoft');
      d.querySelector('.gw-x')!.textContent = this.tr('worlds.cancel');
      const done = (v: 'on' | 'off' | null) => { d.remove(); res(v); };
      (d.querySelector('.gw-on') as HTMLElement).onclick = () => done('on');
      (d.querySelector('.gw-off') as HTMLElement).onclick = () => done('off');
      (d.querySelector('.gw-x') as HTMLElement).onclick = () => done(null);
      document.body.append(d);
    });
  }
}
