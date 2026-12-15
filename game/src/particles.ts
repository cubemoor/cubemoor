import * as THREE from 'three';
import { ATLAS_TILES } from './blocks';
import { perf } from './perf';
/** 1.3.2: weak-PC mode spawns only a part of the particles */
const cut = (n: number) => (perf.scale < 1 && n > 1 ? Math.max(1, Math.round(n * perf.scale)) : n);

/** 16 frames of a pixelated "puff" that grows, cools from white to grey and dissolves (Minecraft-style explosion cloud) */
function makeFrames(): THREE.CanvasTexture[] {
  const out: THREE.CanvasTexture[] = [];
  let seed = 4242;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const blobs = Array.from({ length: 8 }, () => ({ x: 8 + (rnd() - 0.5) * 7, y: 8 + (rnd() - 0.5) * 7, r: 3 + rnd() * 2.6 }));
  const noise = Array.from({ length: 256 }, () => rnd());
  const lerp = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
  for (let f = 0; f < 16; f++) {
    const t = f / 15;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d')!;
    const img = g.createImageData(16, 16);
    const grow = 0.5 + 0.55 * Math.sqrt(t);
    const thr = 0.1 + 0.6 * t * t;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        let v = 0;
        for (const b of blobs) v = Math.max(v, 1 - Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y) / (b.r * grow));
        v += (noise[y * 16 + x] - 0.5) * 0.4;
        const i = (y * 16 + x) * 4;
        if (v < thr) { img.data[i + 3] = 0; continue; }
        const c = t < 0.3 ? lerp([255, 246, 205], [232, 226, 214], t / 0.3) : lerp([232, 226, 214], [124, 122, 120], (t - 0.3) / 0.7);
        const sh = 0.7 + 0.3 * Math.min(1, v * 1.5);
        img.data[i] = c[0] * sh; img.data[i + 1] = c[1] * sh; img.data[i + 2] = c[2] * sh; img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    out.push(tex);
  }
  return out;
}

interface P {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  kind: 'anim' | 'smoke' | 'debris' | 'flame';
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; delay: number; size: number; grow: number;
  active: boolean;
}

export class Particles {
  readonly group = new THREE.Group();
  private frames: THREE.CanvasTexture[] | null = null;
  private pool: P[] = [];
  private atlas: HTMLImageElement | null = null;
  private tileTex = new Map<number, THREE.CanvasTexture>();
  private static MAX = 420;

  constructor(scene: THREE.Scene) { scene.add(this.group); }
  setAtlas(img: HTMLImageElement) { this.atlas = img; this.tileTex.clear(); }

  clear() { for (const p of this.pool) { p.active = false; p.sprite.visible = false; } }

  private get(kind: P['kind']): P | null {
    let p = this.pool.find((q) => !q.active);
    if (!p) {
      if (this.pool.length >= Particles.MAX) return null;
      const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.renderOrder = 5;
      this.group.add(sprite);
      p = { sprite, mat, kind, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, delay: 0, size: 1, grow: 0, active: false };
      this.pool.push(p);
    }
    p.kind = kind; p.active = true; p.age = 0; p.delay = 0; p.grow = 0;
    p.mat.color.setScalar(1); p.mat.opacity = 1; p.mat.rotation = 0;
    return p;
  }

  /** Minecraft-like explosion: a big flash cloud, lots of puffs and lingering smoke */
  explosion(x: number, y: number, z: number, R: number) {
    if (!this.frames) this.frames = makeFrames();
    const big = this.get('anim');
    if (big) {
      big.x = x; big.y = y; big.z = z; big.vx = big.vy = big.vz = 0;
      big.life = 0.7; big.size = R * 2.4; big.grow = 0.35;
      big.sprite.position.set(x, y, z);
    }
    const n = Math.round(10 + R * 4);
    for (let i = 0; i < n; i++) {
      const p = this.get('anim');
      if (!p) break;
      const a = Math.random() * 6.283, e = Math.acos(2 * Math.random() - 1), rr = R * (0.2 + Math.random() * 0.75);
      p.x = x + Math.sin(e) * Math.cos(a) * rr; p.y = y + Math.cos(e) * rr * 0.8; p.z = z + Math.sin(e) * Math.sin(a) * rr;
      p.vx = (p.x - x) * 0.9; p.vy = (p.y - y) * 0.9 + 0.6; p.vz = (p.z - z) * 0.9;
      p.life = 0.55 + Math.random() * 0.5; p.delay = Math.random() * 0.22;
      p.size = R * (0.5 + Math.random() * 0.55); p.grow = 0.5;
      p.mat.rotation = (Math.random() - 0.5) * 1.2;
    }
    const m = Math.round(8 + R * 3);
    for (let i = 0; i < m; i++) {
      const p = this.get('smoke');
      if (!p) break;
      const a = Math.random() * 6.283, rr = Math.random() * R * 0.9;
      p.x = x + Math.cos(a) * rr; p.y = y + (Math.random() - 0.3) * R * 0.8; p.z = z + Math.sin(a) * rr;
      p.vx = Math.cos(a) * 0.5; p.vy = 0.9 + Math.random() * 1.6; p.vz = Math.sin(a) * 0.5;
      p.life = 1.3 + Math.random() * 1.4; p.delay = 0.15 + Math.random() * 0.3;
      p.size = R * (0.45 + Math.random() * 0.4); p.grow = 0.6;
      p.mat.rotation = Math.random() * 6.283;
    }
  }

  private tileMap(tile: number, cell: number): THREE.Texture | null {
    if (!this.atlas) return null;
    const key = tile * 16 + cell;
    let t = this.tileTex.get(key);
    if (!t) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 4;
      const g = cv.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(this.atlas, (tile % ATLAS_TILES) * 16 + (cell % 4) * 4, Math.floor(tile / ATLAS_TILES) * 16 + Math.floor(cell / 4) * 4, 4, 4, 0, 0, 4, 4);
      t = new THREE.CanvasTexture(cv);
      t.magFilter = t.minFilter = THREE.NearestFilter;
      t.colorSpace = THREE.SRGBColorSpace;
      this.tileTex.set(key, t);
    }
    return t;
  }

  /** small bits of a broken block */
  debris(x: number, y: number, z: number, tile: number, count = 10) {
    count = cut(count);
    for (let i = 0; i < count; i++) {
      const p = this.get('debris');
      if (!p) return;
      const map = this.tileMap(tile, (Math.random() * 16) | 0);
      if (!map) { p.active = false; return; }
      p.mat.map = map; p.mat.needsUpdate = true;
      p.x = x + (Math.random() - 0.5) * 0.8; p.y = y + (Math.random() - 0.5) * 0.8; p.z = z + (Math.random() - 0.5) * 0.8;
      p.vx = (Math.random() - 0.5) * 3.2; p.vy = Math.random() * 3.5 + 0.5; p.vz = (Math.random() - 0.5) * 3.2;
      p.life = 0.6 + Math.random() * 0.5; p.size = 0.1 + Math.random() * 0.08;
      p.sprite.position.set(p.x, p.y, p.z);
    }
  }

  private flameTex: THREE.CanvasTexture | null = null;
  /** a few flame sparks rising from a burning creature */
  fire(x: number, y: number, z: number, count = 1) {
    if (!this.flameTex) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 4;
      const g = cv.getContext('2d')!;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 4, 4);
      this.flameTex = new THREE.CanvasTexture(cv);
      this.flameTex.magFilter = this.flameTex.minFilter = THREE.NearestFilter;
    }
    for (let i = 0; i < count; i++) {
      const p = this.get('flame');
      if (!p) return;
      p.mat.map = this.flameTex; p.mat.needsUpdate = true;
      p.x = x + (Math.random() - 0.5) * 0.5; p.y = y; p.z = z + (Math.random() - 0.5) * 0.5;
      p.vx = (Math.random() - 0.5) * 0.6; p.vy = 1.2 + Math.random() * 1.4; p.vz = (Math.random() - 0.5) * 0.6;
      p.life = 0.35 + Math.random() * 0.3; p.size = 0.14 + Math.random() * 0.12;
      // yellow -> orange -> red
      p.mat.color.setRGB(1, 0.45 + Math.random() * 0.5, Math.random() * 0.15);
      p.sprite.position.set(p.x, p.y, p.z);
    }
  }

  /** coloured sparks flying out (power tools, fireworks) */
  sparks(x: number, y: number, z: number, r: number, g: number, b: number, count = 8, speed = 2, life = 0.5, size = 0.1) {
    this.fire(x, y, z, 0); // makes sure the square texture exists
    count = cut(count);
    for (let i = 0; i < count; i++) {
      const p = this.get('flame');
      if (!p) return;
      p.mat.map = this.flameTex; p.mat.needsUpdate = true;
      const a = Math.random() * 6.283, e = Math.acos(2 * Math.random() - 1), v = speed * (0.4 + Math.random() * 0.6);
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.sin(e) * Math.cos(a) * v; p.vy = Math.cos(e) * v; p.vz = Math.sin(e) * Math.sin(a) * v;
      p.life = life * (0.6 + Math.random() * 0.6); p.size = size * (0.7 + Math.random() * 0.6);
      const k = 0.75 + Math.random() * 0.25;
      p.mat.color.setRGB(r * k, g * k, b * k);
      p.sprite.position.set(p.x, p.y, p.z);
    }
  }

  update(dt: number, bright: THREE.Color) {
    if (!this.frames) this.frames = makeFrames();
    for (const p of this.pool) {
      if (!p.active) continue;
      if (p.delay > 0) { p.delay -= dt; p.sprite.visible = false; continue; }
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) { p.active = false; p.sprite.visible = false; continue; }
      p.sprite.visible = true;
      if (p.kind === 'flame') {
        p.mat.opacity = 1 - k * k;
        p.sprite.scale.setScalar(p.size * (1 - k * 0.6));
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.sprite.position.set(p.x, p.y, p.z);
        continue;
      }
      if (p.kind === 'debris') {
        p.vy -= 22 * dt;
        p.mat.color.copy(bright);
        p.mat.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
      } else {
        const damp = Math.exp(-2.2 * dt);
        p.vx *= damp; p.vz *= damp; p.vy *= p.kind === 'smoke' ? Math.exp(-0.6 * dt) : damp;
        const f = p.kind === 'anim' ? Math.min(15, Math.floor(k * 16)) : 9 + Math.min(6, Math.floor(k * 7));
        p.mat.map = this.frames[f];
        if (p.kind === 'smoke') { p.mat.opacity = Math.min(1, (1 - k) * 1.6) * 0.85; p.mat.color.setScalar(0.85); }
        else p.mat.opacity = 1;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.sprite.position.set(p.x, p.y, p.z);
      p.sprite.scale.setScalar(p.size * (1 + p.grow * k));
    }
  }
}
