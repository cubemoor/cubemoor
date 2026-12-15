import * as THREE from 'three';
import { CH } from './world';

const CELL = 12;          // blocks per cloud cell
const THICK = 4;
export const CLOUD_Y = CH + 26;
const SPEED = 1.5;        // blocks / second, drifting along +x

function hash(x: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z);
  const fx = x - xi, fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
/** cloud coverage at integer cell coordinates; fixed to the world */
const filled = (i: number, j: number) => vnoise(i * 0.23 + 11.3, j * 0.23 - 4.7) * 0.7 + vnoise(i * 0.61, j * 0.61 + 9) * 0.3 > 0.555;

/**
 * Flat, even box clouds that are fixed in the world (they do not follow the player),
 * drifting slowly with the wind. Geometry is rebuilt only when the camera crosses a cell.
 */
export class Clouds {
  readonly mesh: THREE.Mesh;
  private mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.FrontSide });
  private ci = 1e9;
  private cj = 1e9;
  private radius = 0;
  private drift = 0;

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    scene.add(this.mesh);
  }

  setRadiusBlocks(b: number) {
    const r = Math.max(8, Math.min(20, Math.ceil(b / CELL) + 2));
    if (r !== this.radius) { this.radius = r; this.ci = 1e9; }
  }

  update(dt: number, camX: number, camZ: number, tint: THREE.Color, visible: boolean) {
    this.mesh.visible = visible;
    if (!visible) return;
    this.drift += dt * SPEED;
    // pattern cell p sits at world x = p * CELL + drift, so the field moves as one rigid sheet
    const ci = Math.floor((camX - this.drift) / CELL);
    const cj = Math.floor(camZ / CELL);
    if (ci !== this.ci || cj !== this.cj) {
      this.ci = ci; this.cj = cj;
      this.rebuild(ci, cj);
    }
    this.mesh.position.set(this.drift, CLOUD_Y, 0);
    this.mat.color.copy(tint);
  }

  private rebuild(ci: number, cj: number) {
    const R = this.radius;
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const quad = (p: number[][], c: number) => {
      const o = pos.length / 3;
      for (const q of p) { pos.push(q[0], q[1], q[2]); col.push(c, c, c); }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const f = filled;
    for (let j = cj - R; j <= cj + R; j++) {
      for (let i = ci - R; i <= ci + R; i++) {
        if (!f(i, j)) continue;
        const x0 = i * CELL, x1 = x0 + CELL, z0 = j * CELL, z1 = z0 + CELL, y0 = 0, y1 = THICK;
        quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 1);
        quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0.72);
        if (!f(i + 1, j)) quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 0.86);
        if (!f(i - 1, j)) quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 0.86);
        if (!f(i, j + 1)) quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0.8);
        if (!f(i, j - 1)) quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0.8);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }
}
