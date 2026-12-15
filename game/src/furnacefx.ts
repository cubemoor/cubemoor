import * as THREE from 'three';
import { ATLAS_TILES, B, BLOCKS, T } from './blocks';
import type { World } from './world';
import { spriteTile, isBlockItem } from './items';
import { SMELT_TIME } from './inventoryUI';

/**
 * Furnace effects: a lit furnace shows a glowing fire box and a hot chamber, the item being smelted is visible in the
 * upper opening (it browns while it cooks), plus flame / smoke particles.
 */
const NX = [1, -1, 0, 0], NZ = [0, 0, 1, -1];
interface Entry { g: THREE.Group; fire: THREE.Mesh[]; item: THREE.Mesh[]; itemMat: THREE.MeshBasicMaterial; itemId: number }

export class FurnaceFX {
  private group = new THREE.Group();
  private map = new Map<string, Entry>();
  private fireMat: THREE.MeshBasicMaterial;
  private atlasTex: THREE.Texture;
  private scanT = 0;
  private time = 0;
  private quad = new THREE.PlaneGeometry(1, 1);
  constructor(scene: THREE.Scene, atlas: HTMLImageElement, atlasTex: THREE.Texture) {
    scene.add(this.group);
    this.atlasTex = atlasTex;
    // glow mask: fire pixels of the lit front + a hot glow inside the upper opening
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d')!;
    const tx = (T.furnace_front_active % ATLAS_TILES) * 16, ty = Math.floor(T.furnace_front_active / ATLAS_TILES) * 16;
    g.drawImage(atlas, tx, ty, 16, 16, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const i = (y * 16 + x) * 4, r = d.data[i], b = d.data[i + 2];
      const fire = r > b + 60;
      if (y >= 3 && y <= 6 && x >= 4 && x <= 11 && !(y === 3 || y === 6) || (y === 3 || y === 6) && x >= 5 && x <= 10) {
        // chamber: dark red at the top, orange near the bottom (heated from the fire below)
        const k = (y - 3) / 3;
        d.data[i] = 120 + k * 110; d.data[i + 1] = 30 + k * 60; d.data[i + 2] = 8; d.data[i + 3] = 255;
      } else if (!fire) d.data[i + 3] = 0;
    }
    g.putImageData(d, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false;
    this.fireMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  }

  private itemGeo(id: number): THREE.BufferGeometry | null {
    let tile = spriteTile(id);
    if (tile < 0 && isBlockItem(id)) tile = BLOCKS[id]?.tiles?.[2] ?? -1;
    if (tile < 0) return null;
    const u0 = (tile % ATLAS_TILES) / ATLAS_TILES, v1 = 1 - Math.floor(tile / ATLAS_TILES) / ATLAS_TILES, s = 1 / ATLAS_TILES;
    const geo = new THREE.PlaneGeometry(1, 1);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * s, v1 - s + uv.getY(i) * s);
    return geo;
  }

  private build(x: number, y: number, z: number): Entry {
    const g = new THREE.Group();
    g.position.set(x + 0.5, y, z + 0.5);
    const itemMat = new THREE.MeshBasicMaterial({ map: this.atlasTex, transparent: true, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const fire: THREE.Mesh[] = [], item: THREE.Mesh[] = [];
    for (let s = 0; s < 4; s++) {
      const f = new THREE.Mesh(this.quad, this.fireMat);
      f.position.set(NX[s] * 0.501, 0.5, NZ[s] * 0.501);
      f.rotation.y = Math.atan2(NX[s], NZ[s]);
      g.add(f); fire.push(f);
      const it = new THREE.Mesh(this.quad, itemMat);
      it.scale.setScalar(5 / 16);
      // centre of the upper opening (px 4..11, 3..6), slightly recessed look by sitting on the glow
      it.position.set(NX[s] * 0.503, 1 - 4.6 / 16, NZ[s] * 0.503);
      it.rotation.y = f.rotation.y;
      g.add(it); item.push(it);
    }
    this.group.add(g);
    return { g, fire, item, itemMat, itemId: -1 };
  }

  private drop(k: string) {
    const e = this.map.get(k);
    if (!e) return;
    this.group.remove(e.g);
    e.itemMat.dispose();
    for (const m of e.item) if (m.geometry !== this.quad) m.geometry.dispose();
    this.map.delete(k);
  }
  clear() { for (const k of [...this.map.keys()]) this.drop(k); }

  update(dt: number, world: World | null, bright: THREE.Color, cx: number, cz: number, particles?: { fire(x: number, y: number, z: number, c?: number): void; sparks(x: number, y: number, z: number, r: number, g: number, b: number, count?: number, speed?: number, life?: number, size?: number): void }) {
    this.time += dt;
    this.scanT += dt;
    if (!world) { if (this.map.size) this.clear(); return; }
    // flicker of the fire box
    const fl = 0.85 + Math.sin(this.time * 13.1) * 0.08 + Math.sin(this.time * 7.3) * 0.07;
    this.fireMat.color.setRGB(fl, fl, fl);
    if (this.scanT >= 0.25) {
      this.scanT = 0;
      const seen = new Set<string>();
      for (const [k, tile] of world.tiles) {
        if (!tile || tile.type !== 'furnace') continue;
        const [x, y, z] = k.split(',').map(Number);
        if (Math.abs(x - cx) > 64 || Math.abs(z - cz) > 64) continue;
        if (world.getBlock(x, y, z) !== B.FURNACE) continue;
        const inp = tile.slots?.[0];
        if (!(tile.burn > 0) && !inp) continue;
        seen.add(k);
        let e = this.map.get(k);
        if (!e) { e = this.build(x, y, z); this.map.set(k, e); }
        (e as any).tile = tile;
      }
      for (const k of [...this.map.keys()]) if (!seen.has(k)) this.drop(k);
    }
    for (const [k, e] of this.map) {
      const tile = (e as any).tile;
      if (!tile) continue;
      const lit = tile.burn > 0;
      for (const f of e.fire) f.visible = lit;
      const id = tile.slots?.[0]?.id ?? 0;
      if (id !== e.itemId) {
        e.itemId = id;
        const geo = id ? this.itemGeo(id) : null;
        for (const m of e.item) { if (m.geometry !== this.quad) m.geometry.dispose(); m.geometry = geo ? (m === e.item[0] ? geo : geo.clone()) : this.quad; m.visible = !!geo; }
      }
      if (e.itemId) {
        // lit: warm glow, the food browns while cooking; unlit: just dimly visible in the dark opening
        const c = Math.min(1, (tile.cook ?? 0) / SMELT_TIME);
        if (lit) e.itemMat.color.setRGB(1 - c * 0.3, (0.82 - c * 0.3) * fl, (0.62 - c * 0.3) * fl);
        else e.itemMat.color.copy(bright).multiplyScalar(0.35);
      }
      if (lit && particles) {
        const [x, y, z] = k.split(',').map(Number);
        if (Math.random() < dt * 1.2) particles.sparks(x + 0.5, y + 1.02, z + 0.5, 0.32, 0.32, 0.32, 1, 0.35, 1.4, 0.12);
        if (Math.random() < dt * 2.5) {
          const s = (Math.random() * 4) | 0;
          particles.sparks(x + 0.5 + NX[s] * 0.53 + NZ[s] * (Math.random() - 0.5) * 0.4, y + 0.2 + Math.random() * 0.2, z + 0.5 + NZ[s] * 0.53 + NX[s] * (Math.random() - 0.5) * 0.4, 1, 0.55 + Math.random() * 0.35, 0.1, 1, 0.15, 0.45, 0.06);
        }
      }
    }
  }
}
