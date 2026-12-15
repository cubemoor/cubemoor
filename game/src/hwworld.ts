// 1.0.8: Halloween inside the single-player world - pumpkin heads for zombies / skeletons and bats flying around at dusk and night.
import * as THREE from 'three';
import { T } from './tiles';
import { pix } from './pixicons';

// ---- textures cut out of the block atlas (pumpkin top / side / glowing face)
const texCache = new Map<number, THREE.CanvasTexture>();
let atlas: HTMLImageElement | null = null;
const waiting: [number, HTMLCanvasElement, THREE.CanvasTexture][] = [];
function tileTex(tile: number): THREE.CanvasTexture {
  let t = texCache.get(tile); if (t) return t;
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
  texCache.set(tile, t);
  const draw = (c: HTMLCanvasElement, tx: THREE.CanvasTexture) => { c.getContext('2d')!.drawImage(atlas!, (tile % 16) * 16, Math.floor(tile / 16) * 16, 16, 16, 0, 0, 16, 16); tx.needsUpdate = true; };
  if (atlas?.complete && atlas.naturalWidth) draw(cv, t);
  else {
    waiting.push([tile, cv, t]);
    if (!atlas) {
      atlas = new Image(); atlas.crossOrigin = 'anonymous'; atlas.src = `${import.meta.env.BASE_URL}atlas.png?v=112d`;
      atlas.onload = () => { for (const [tl, c, tx] of waiting.splice(0)) { void tl; c.getContext('2d')!.drawImage(atlas!, (tl % 16) * 16, Math.floor(tl / 16) * 16, 16, 16, 0, 0, 16, 16); tx.needsUpdate = true; } };
    }
  }
  return t;
}
let pkGeo: THREE.BoxGeometry | null = null;
/** a jack-o'-lantern over a humanoid head (head group: 8x8x8 from y=0). side materials follow the light (returned), the face glows */
export function pumpkinHead(): { mesh: THREE.Mesh; lit: THREE.MeshBasicMaterial[] } {
  pkGeo ??= new THREE.BoxGeometry(9, 9, 9);
  const side = new THREE.MeshBasicMaterial({ map: tileTex(T.pumpkin_side) });
  const top = new THREE.MeshBasicMaterial({ map: tileTex(T.pumpkin_top) });
  const face = new THREE.MeshBasicMaterial({ map: tileTex(T.jack_face) });
  // box faces: +x, -x, +y, -y, +z (front), -z
  const mesh = new THREE.Mesh(pkGeo, [side, side, top, top, face, side]);
  mesh.position.y = 4.4;
  return { mesh, lit: [side, top] };
}

// ---- bats
function batTex(frame: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const g = cv.getContext('2d')!;
  const img = new Image();
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
  // the menu bat icon (svg) - the second frame squashes the wings up
  img.onload = () => { g.clearRect(0, 0, 16, 16); if (frame) { g.drawImage(img, 0, 0, 16, 16, 1, 3, 14, 10); } else g.drawImage(img, 0, 0, 16, 16); t.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pix('bat').replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"'));
  return t;
}
export class HwBats {
  private group = new THREE.Group();
  private bats: { s: THREE.Sprite; ph: number; r: number; h: number; sp: number; flap: number }[] = [];
  private mats: THREE.SpriteMaterial[] = [];
  private tex: THREE.CanvasTexture[];
  private t = 0;
  constructor(private scene: THREE.Scene, n = 7) {
    this.tex = [batTex(0), batTex(1)];
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: this.tex[0], transparent: true, alphaTest: 0.3, depthWrite: false, fog: true });
      this.mats.push(m);
      const s = new THREE.Sprite(m); s.scale.setScalar(1 + Math.random() * 0.4);
      this.group.add(s);
      this.bats.push({ s, ph: Math.random() * Math.PI * 2, r: 5 + Math.random() * 9, h: 4 + Math.random() * 7, sp: (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5), flap: Math.random() });
    }
    scene.add(this.group);
  }
  /** night: 0 day .. 1 night - bats only come out at dusk and at night */
  update(dt: number, x: number, y: number, z: number, night: number) {
    this.t += dt;
    const vis = Math.max(0, Math.min(1, (night - 0.25) * 3));
    this.group.visible = vis > 0.02;
    if (!this.group.visible) return;
    for (const b of this.bats) {
      const a = b.ph + this.t * b.sp;
      const wob = Math.sin(this.t * 1.3 + b.ph * 3);
      b.s.position.set(x + Math.cos(a) * b.r + wob * 1.5, y + b.h + Math.sin(this.t * 2.1 + b.ph) * 1.2, z + Math.sin(a) * b.r);
      b.flap += dt * 9;
      (b.s.material as THREE.SpriteMaterial).map = this.tex[Math.floor(b.flap) % 2];
      (b.s.material as THREE.SpriteMaterial).opacity = vis;
    }
  }
  dispose() { this.scene.remove(this.group); this.mats.forEach((m) => m.dispose()); this.tex.forEach((t) => t.dispose()); }
}
