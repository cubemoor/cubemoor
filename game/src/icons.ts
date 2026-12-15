import * as THREE from 'three';
import { ATLAS_TILES, BLOCKS } from './blocks';
import { cubeData } from './mesher';
import { isBlockItem, spriteTile } from './items';

let atlasImg: HTMLImageElement | null = null;
let pixels: ImageData | null = null;
const iconCache = new Map<number, string>();
const geoCache = new Map<number, THREE.BufferGeometry>();

export function setAtlas(img: HTMLImageElement) {
  atlasImg = img;
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  pixels = g.getImageData(0, 0, img.width, img.height);
  iconCache.clear();
  geoCache.clear();
}

function spriteIcon(tile: number, tint = ''): string {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 16;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(atlasImg!, (tile % ATLAS_TILES) * 16, Math.floor(tile / ATLAS_TILES) * 16, 16, 16, 0, 0, 16, 16);
  if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, 16, 16); }
  return cv.toDataURL();
}

function cubeIcon(id: number): string {
  const s = 44, half = s / 2, q = s / 4;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const face = (tile: number, ox: number, oy: number, ax: number, ay: number, bx: number, by: number, dark: number) => {
    g.save();
    g.setTransform(ax / 16, ay / 16, bx / 16, by / 16, ox, oy);
    g.drawImage(atlasImg!, (tile % ATLAS_TILES) * 16, Math.floor(tile / ATLAS_TILES) * 16, 16, 16, 0, 0, 16, 16);
    if (dark) { g.fillStyle = `rgba(0,0,0,${dark})`; g.fillRect(0, 0, 16, 16); }
    g.restore();
  };
  const t = BLOCKS[id].tiles;
  face(t[2], 0, q, half, q, 0, half, 0.3);
  face(t[2], half, half, half, -q, 0, half, 0.5);
  face(t[0], half, 0, half, q, -half, q, 0);
  return cv.toDataURL();
}

/** data-URL icon for any block or item */
export function iconURL(id: number): string {
  let u = iconCache.get(id);
  if (u) return u;
  const st = spriteTile(id);
  // power tools glow purple, the fireball is orange-hot (they reuse the diamond / coal sprites)
  const tint = id >= 200 && id < 204 ? 'rgba(190,70,255,0.28)' : id === 204 ? 'rgba(255,110,0,0.7)' : '';
  u = st >= 0 ? spriteIcon(st, tint) : cubeIcon(id);
  iconCache.set(id, u);
  return u;
}

/** Extruded 16x16 sprite, 1 unit wide, 1/16 thick, centred on origin. Grey vertex colours. */
function spriteGeometry(tile: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const W = pixels!.width;
  const tx = (tile % ATLAS_TILES) * 16, ty = Math.floor(tile / ATLAS_TILES) * 16;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < 16 && y < 16 && pixels!.data[((ty + y) * W + tx + x) * 4 + 3] > 127;
  const s = 1 / 16, t = 1 / 32;
  const quad = (p: number[][], u: number, v: number, c: number) => {
    const o = pos.length / 3;
    for (const q of p) { pos.push(q[0], q[1], q[2]); uv.push(u, v); col.push(c, c, c); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (!solid(x, y)) continue;
      const x0 = (x - 8) * s, x1 = x0 + s, y1 = (8 - y) * s, y0 = y1 - s;
      const u = (tx + x + 0.5) / (W), v = 1 - (ty + y + 0.5) / pixels!.height;
      quad([[x0, y0, t], [x1, y0, t], [x1, y1, t], [x0, y1, t]], u, v, 255);
      quad([[x1, y0, -t], [x0, y0, -t], [x0, y1, -t], [x1, y1, -t]], u, v, 200);
      if (!solid(x + 1, y)) quad([[x1, y0, t], [x1, y0, -t], [x1, y1, -t], [x1, y1, t]], u, v, 175);
      if (!solid(x - 1, y)) quad([[x0, y0, -t], [x0, y0, t], [x0, y1, t], [x0, y1, -t]], u, v, 175);
      if (!solid(x, y - 1)) quad([[x0, y1, t], [x1, y1, t], [x1, y1, -t], [x0, y1, -t]], u, v, 230);
      if (!solid(x, y + 1)) quad([[x0, y0, -t], [x1, y0, -t], [x1, y0, t], [x0, y0, t]], u, v, 150);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(col), 3, true));
  g.setIndex(idx);
  return g;
}

/** Geometry for holding / dropping an item. `sprite` items are flat extruded pixel art, others unit cubes. */
export function itemGeometry(id: number): { geo: THREE.BufferGeometry; sprite: boolean } {
  let geo = geoCache.get(id);
  const st = spriteTile(id);
  if (!geo) {
    if (st >= 0) geo = spriteGeometry(st);
    else {
      const d = cubeData(id);
      geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(d.col, 3, true));
      geo.setIndex(new THREE.BufferAttribute(d.idx, 1));
    }
    geoCache.set(id, geo);
  }
  return { geo, sprite: st >= 0 };
}
export { isBlockItem };
