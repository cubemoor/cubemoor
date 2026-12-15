// 1.1.2: drinks on the official server - five drinks, each in its own cup: hot cocoa in a red mug, a latte on a saucer,
// lemonade in a tall glass, a strawberry milkshake in a sundae glass and bubble tea with a dome lid.
// Held in the hand (the item icon), drunk with an animation + sip / gulp sounds, and put on any block (a tiny 3D model).
import * as THREE from 'three';
import { B, isMug, mugKind, mugFacing } from './blocks';
import type { World } from './world';
import { sfx } from './sound';

export const DRINK_KINDS = 5;
/** hot drinks steam */
const HOT = [true, true, false, false, false];
/** pixel (1/16 block) boxes with baked face shading (top 1, front/back .84, sides .68, bottom .5) like the world blocks */
const SHADE = [0.68, 0.68, 1, 0.5, 0.84, 0.84];
const boxGeo = new Map<string, THREE.BoxGeometry>();
function geo(w: number, h: number, d: number) {
  const k = `${w},${h},${d}`;
  let g = boxGeo.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w / 16, h / 16, d / 16);
    const c: number[] = [];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) c.push(SHADE[f], SHADE[f], SHADE[f]);
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    boxGeo.set(k, g);
  }
  return g;
}
const steamTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const g = cv.getContext('2d')!; const r = g.createRadialGradient(8, 8, 1, 8, 8, 8);
  r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 16, 16);
  return new THREE.CanvasTexture(cv);
})();

/** one drink model; origin = bottom centre, sizes in blocks (~0.3 wide, up to 0.6 high) */
export class DrinkModel {
  readonly group = new THREE.Group();
  private mats: { m: THREE.MeshBasicMaterial; c: THREE.Color }[] = [];
  private steam: { s: THREE.Sprite; t: number }[] = [];
  private top = 0.4;
  constructor(readonly kind: number, withSteam = true) {
    this.build();
    if (withSteam && HOT[kind]) for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 }));
      this.group.add(s); this.steam.push({ s, t: i / 3 });
    }
  }
  private mat(c: string, op = 1) {
    const m = new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: op < 1, opacity: op, depthWrite: op >= 1 });
    this.mats.push({ m, c: new THREE.Color(c) });
    return m;
  }
  /** a box of w*h*d pixels whose bottom-centre sits at (x, y, z) pixels */
  private b(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, op = 1, rz = 0) {
    const m = new THREE.Mesh(geo(w, h, d), this.mat(c, op));
    m.position.set(x / 16, (y + h / 2) / 16, z / 16); m.rotation.z = rz;
    if (op < 1) m.renderOrder = 2;
    this.group.add(m); return m;
  }
  private build() {
    const b = this.b.bind(this);
    switch (this.kind) {
      case 0: { // hot cocoa: a red mug with a white stripe, marshmallows on top
        b(5, 0.6, 5, '#a8222f'); b(5, 5.4, 5, '#d6343f', 0, 0.6); b(5.1, 0.9, 5.1, '#fbf3f3', 0, 3.2);
        b(4.2, 0.3, 4.2, '#6e3e26', 0, 5.7); b(1.3, 1.1, 1.3, '#ffffff', -0.9, 5.7, 0.6); b(1.2, 1, 1.2, '#ffd6e6', 1, 5.8, -0.7); b(1.1, 0.9, 1.1, '#ffffff', 0.5, 5.8, 1.1);
        b(1, 1, 1, '#d6343f', 3, 4.3); b(1, 3, 1, '#d6343f', 3.8, 1.6); b(1, 1, 1, '#d6343f', 3, 1.2);
        b(1.2, 1.2, 0.2, '#ff8f9a', -1, 2.2, 2.55); this.top = 7 / 16;
        break;
      }
      case 1: { // latte: a white cup on a saucer, latte art heart
        b(7, 0.6, 7, '#efebe3'); b(5.6, 0.3, 5.6, '#d9d3c8', 0, 0.6);
        b(3.6, 0.6, 3.6, '#f6f3ec', 0, 0.9); b(4.6, 3.4, 4.6, '#f8f5ee', 0, 1.5);
        b(4, 0.3, 4, '#b77f4e', 0, 4.65);
        b(0.8, 0.12, 1.2, '#fff4e4', -0.45, 4.95, -0.2); b(0.8, 0.12, 1.2, '#fff4e4', 0.45, 4.95, -0.2); b(0.7, 0.12, 0.8, '#fff4e4', 0, 4.95, 0.6);
        b(1, 0.9, 1, '#f8f5ee', 2.7, 3.6); b(0.9, 2, 0.9, '#f8f5ee', 3.4, 2.1); b(1, 0.8, 1, '#f8f5ee', 2.7, 1.9);
        this.top = 5.5 / 16;
        break;
      }
      case 2: { // lemonade: a tall glass, ice, a lemon slice and a striped straw
        b(4.2, 0.5, 4.2, '#cfeff8', 0, 0, 0, 0.6);
        b(3.4, 6, 3.4, '#ffe25a', 0, 0.5); b(1.3, 1.2, 1.3, '#eafaff', -0.6, 5.3, 0.4, 0.85); b(1.2, 1.1, 1.2, '#eafaff', 0.7, 5.5, -0.5, 0.85);
        b(4.2, 7.2, 4.2, '#dff6ff', 0, 0.5, 0, 0.32);
        b(0.5, 2.6, 2.6, '#fff27a', 2.2, 5.6, 0); b(0.55, 2.0, 2.0, '#ffd21f', 2.2, 5.9, 0); b(0.6, 0.6, 0.6, '#ffffff', 2.25, 6.6, 0);
        const st = b(0.6, 6, 0.6, '#ffffff', -0.6, 3.6, -0.4, 1, 0.22); void st;
        b(0.65, 0.8, 0.65, '#e8323f', -1.05, 6.9, -0.4, 1, 0.22); b(0.65, 0.8, 0.65, '#e8323f', -1.4, 8.4, -0.4, 1, 0.22);
        this.top = 8 / 16;
        break;
      }
      case 3: { // strawberry milkshake: a sundae glass, whipped cream, a cherry
        b(3.4, 0.5, 3.4, '#d6eef6', 0, 0, 0, 0.7); b(0.9, 1.6, 0.9, '#d6eef6', 0, 0.5, 0, 0.7);
        b(3.2, 0.8, 3.2, '#ff9cc8', 0, 2.1); b(4, 3.6, 4, '#ff9cc8', 0, 2.9); b(4.6, 4.6, 4.6, '#e6f6fb', 0, 2.1, 0, 0.3);
        b(4.2, 1.2, 4.2, '#fffaf4', 0, 6.5); b(3, 1, 3, '#ffffff', 0, 7.7); b(1.6, 0.8, 1.6, '#fffaf4', 0, 8.7);
        b(1.3, 1.3, 1.3, '#e01c38', 0.2, 9.4); b(0.25, 1.2, 0.25, '#3c8a2a', 0.5, 10.6, 0, 1, -0.4);
        b(0.6, 5, 0.6, '#ff5fa0', -1.2, 6, 0.6, 1, 0.3); b(0.65, 0.8, 0.65, '#ffffff', -1.75, 8.6, 0.6, 1, 0.3);
        b(0.9, 0.9, 0.2, '#ff6fa8', 1.2, 4, 2.35);
        this.top = 10 / 16;
        break;
      }
      default: { // bubble tea: taro milk tea, black pearls, a dome lid, a wide pink straw
        b(3.6, 0.4, 3.6, '#a985d6'); b(3.8, 5.4, 3.8, '#c4a0eb', 0, 0.4);
        for (const [x, y, z] of [[-1.1, 0.5, 1.2], [0.4, 0.5, 1.3], [1.3, 0.6, 0.2], [-1.3, 0.6, -0.5], [0.9, 1.4, 1.3], [-0.3, 1.3, 1.35], [1.35, 1.3, -1]]) b(0.9, 0.9, 0.9, '#2a1c1e', x, y, z);
        b(4.4, 6, 4.4, '#efe6ff', 0, 0, 0, 0.3);
        b(4.6, 0.5, 4.6, '#f2f6ff', 0, 6, 0, 0.75); b(3.6, 1.1, 3.6, '#eef4ff', 0, 6.5, 0, 0.5); b(2.2, 0.6, 2.2, '#eef4ff', 0, 7.6, 0, 0.5);
        b(1.1, 7, 1.1, '#ff78b4', 0.4, 3.4, 0, 1, -0.12);
        b(2, 1.5, 0.2, '#ffffff', 0, 2.6, 2.25); b(1.2, 0.8, 0.22, '#ff8fc4', 0, 3, 2.27);
        this.top = 10 / 16;
      }
    }
  }
  /** light of the place (world brightness) */
  bright(c: THREE.Color) { for (const x of this.mats) x.m.color.copy(x.c).multiply(c); }
  update(dt: number) {
    for (const st of this.steam) {
      st.t = (st.t + dt * 0.45) % 1;
      const k = st.t;
      st.s.position.set(Math.sin(k * 7 + st.t * 3) * 0.04, this.top + k * 0.35, Math.cos(k * 5) * 0.03);
      st.s.scale.setScalar(0.06 + k * 0.12);
      (st.s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.45;
    }
  }
  dispose() {
    this.group.removeFromParent();
    for (const x of this.mats) x.m.dispose();
    for (const s of this.steam) (s.s.material as THREE.Material).dispose();
  }
}

/** drinks standing on blocks: found in the player edits near the camera, one model each */
export class MugSystem {
  private group = new THREE.Group();
  private map = new Map<string, DrinkModel>();
  private t = 1;
  constructor(scene: THREE.Scene) { scene.add(this.group); }
  clear() { for (const m of this.map.values()) m.dispose(); this.map.clear(); }
  update(dt: number, world: World | null, bright: THREE.Color, cx: number, cz: number) {
    if (!world) { if (this.map.size) this.clear(); return; }
    this.t += dt;
    if (this.t > 0.4) { this.t = 0; this.sync(world, cx, cz); }
    for (const m of this.map.values()) { m.bright(bright); m.update(dt); }
  }
  private sync(world: World, px: number, pz: number) {
    const seen = new Set<string>();
    for (const [k, m] of world.edits) {
      const cx = Math.floor(k / 0x10000) - 0x8000, cz = (k % 0x10000) - 0x8000;
      if (Math.abs(cx * 16 + 8 - px) > 64 || Math.abs(cz * 16 + 8 - pz) > 64) continue;
      for (const [i, id] of m) {
        if (!isMug(id)) continue;
        const x = cx * 16 + (i & 15), y = Math.floor(i / 256), z = cz * 16 + ((i >> 4) & 15);
        if (world.getBlock(x, y, z) !== id) continue;
        const key = `${x},${y},${z},${id}`;
        seen.add(key);
        if (this.map.has(key) || seen.size > 120) continue;
        const d = new DrinkModel(mugKind(id));
        d.group.position.set(x + 0.5, y, z + 0.5);
        d.group.rotation.y = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][mugFacing(id)];
        this.group.add(d.group); this.map.set(key, d);
      }
    }
    for (const [k, d] of this.map) if (!seen.has(k)) { d.dispose(); this.map.delete(k); }
  }
}
export const mugBlock = (kind: number, facing: number) => B.MUG + kind * 4 + (facing & 3);

export const DRINK_TIME = 2.0;
/** sips while drinking (t = seconds since the start) and the gulp + "ahh" at the end; x/y/z = somebody else */
export function drinkSounds(at: number, prev: number, x?: number, y?: number, z?: number) {
  for (const s of [0.05, 0.6, 1.15]) if (prev < s && at >= s) sfx('drink', x, y, z);
  for (const s of [0.45, 1.0, 1.55]) if (prev < s && at >= s) sfx('gulp', x, y, z);
  if (prev < 1.95 && at >= 1.95) sfx('ahh', x, y, z);
}
