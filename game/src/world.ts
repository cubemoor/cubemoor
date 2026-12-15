import * as THREE from 'three';
import { B, LIGHT, SOLID, doorId, doorOpen, doorSide, doorTop, isDoor, isLiquid, isSource, isWater, isWheat } from './blocks';
import type { Slot } from './items';
import { Perlin, hash3 } from './noise';
import { meshChunk, type MeshData } from './mesher';
import { VILLAGE_R, REGION, paintVillage, villageInRegion, villageLoot, villagesNear, type Village } from './village';

import { CS, CH } from './dims';
export { CS, CH };
export const SEA = 28;
const SLICE = CS * CS;

export const chunkKey = (cx: number, cz: number) => (cx + 0x8000) * 0x10000 + (cz + 0x8000);

export class Chunk {
  blocks = new Uint8Array(SLICE * CH);
  solid: THREE.Mesh | null = null;
  water: THREE.Mesh | null = null;
  cut: THREE.Mesh | null = null;
  dirty = true;
  meshed = false;
  /** block indices of wheat plants (for growth ticks) */
  crops = new Set<number>();
  /** 1.1.2: effect spots found while meshing: [kind, x, y, z, ...] world coords (0 torch flame tip, 1 disco ball, 2 dance floor top) */
  fx: number[] = [];
  constructor(public cx: number, public cz: number) {}
}

class Terrain {
  cont: Perlin; hills: Perlin; temp: Perlin; forest: Perlin; cave1: Perlin; cave2: Perlin; patch: Perlin; birch: Perlin; clay: Perlin;
  constructor(public seed: number) {
    this.cont = new Perlin(seed);
    this.hills = new Perlin(seed + 101);
    this.temp = new Perlin(seed + 202);
    this.forest = new Perlin(seed + 303);
    this.cave1 = new Perlin(seed + 404);
    this.cave2 = new Perlin(seed + 505);
    this.patch = new Perlin(seed + 606);
    this.birch = new Perlin(seed + 707);
    this.clay = new Perlin(seed + 808);
  }

  height(x: number, z: number): number {
    const c = this.cont.fbm2(x * 0.004, z * 0.004, 4);
    const hl = this.hills.fbm2(x * 0.02 + 50, z * 0.02 - 50, 3);
    let h = 34 + c * 24 + hl * 6 * (0.6 + c);
    h += Math.max(0, c - 0.2) * 70;
    return Math.max(3, Math.min(CH - 12, Math.floor(h)));
  }

  climate(x: number, z: number): number {
    return this.temp.fbm2(x * 0.0035, z * 0.0035, 2);
  }
  desert(x: number, z: number): boolean { return this.climate(x, z) > 0.16; }
  cold(x: number, z: number): boolean { return this.climate(x, z) < -0.15; }

  /** top block id for column */
  surface(x: number, z: number, h: number): B {
    if (h <= SEA + 1) {
      if (h < SEA - 1 && this.clay.noise2(x * 0.09, z * 0.09) > 0.32) return B.CLAY;
      return this.patch.noise2(x * 0.08, z * 0.08) > 0.35 ? B.GRAVEL : B.SAND;
    }
    if (this.desert(x, z)) return B.SAND;
    if (h >= 62 || this.cold(x, z)) return B.SNOW;
    if (h >= 52 && this.patch.noise2(x * 0.05, z * 0.05) > 0) return B.STONE;
    return B.GRASS;
  }

  treeDensity(x: number, z: number): number {
    const f = this.forest.fbm2(x * 0.012, z * 0.012, 2);
    return f > 0.05 ? 0.55 : f > -0.15 ? 0.16 : 0.03;
  }
}

const TREE_CELL = 5;

export class World {
  group = new THREE.Group();
  chunks = new Map<number, Chunk>();
  edits = new Map<number, Map<number, number>>();
  /** chests / furnaces keyed by 'x,y,z' */
  tiles = new Map<string, any>();
  terrain: Terrain;
  seedNum: number;
  /** BedWars: empty sky world, everything comes from the server's map */
  voidWorld = false;
  /** Hunger Games: the natural terrain without villages */
  noVillages = false;
  /** 1.0.8: Halloween in single player - pumpkins and jack-o'-lanterns on the grass */
  hwDeco = false;
  private order: { cx: number; cz: number; d2: number }[] = [];
  private lastCx = 1e9;
  private lastCz = 1e9;
  private lastR = -1;
  private urgent = new Set<number>();
  meshedCount = 0;
  /** hooks used by the mob manager (animals live and sleep with their chunks) */
  onChunkGenerated?: (c: Chunk) => void;
  onChunkUnload?: (c: Chunk) => void;
  /** called for every recorded (player) edit; used by multiplayer */
  onEdit?: (x: number, y: number, z: number, id: number) => void;
  /** any block change (local, remote or simulated); used by the liquid simulation */
  onChange?: (x: number, y: number, z: number) => void;

  constructor(seedNum: number, private solidMat: THREE.Material, private waterMat: THREE.Material, private cutMat: THREE.Material) {
    this.seedNum = seedNum;
    this.terrain = new Terrain(seedNum);
  }

  // ---------- block access ----------
  getChunk(cx: number, cz: number): Chunk | undefined {
    return this.chunks.get(chunkKey(cx, cz));
  }

  getBlock(x: number, y: number, z: number): number {
    if (y < 0) return B.BEDROCK;
    if (y >= CH) return B.AIR;
    const c = this.chunks.get(chunkKey(x >> 4, z >> 4));
    if (!c) return -1; // unloaded
    return c.blocks[(y * CS + (z & 15)) * CS + (x & 15)];
  }

  isSolid(x: number, y: number, z: number): boolean {
    const b = this.getBlock(x, y, z);
    return b < 0 ? true : SOLID[b] === 1;
  }

  setBlock(x: number, y: number, z: number, id: number, record = true): boolean {
    if (y < 1 || y >= CH) return false;
    const cx = x >> 4, cz = z >> 4;
    const c = this.getChunk(cx, cz);
    if (!c) return false;
    const idx = (y * CS + (z & 15)) * CS + (x & 15);
    const prev = c.blocks[idx];
    c.blocks[idx] = id;
    if (isWheat(prev)) c.crops.delete(idx);
    if (isWheat(id)) c.crops.add(idx);
    if (record) {
      const k = chunkKey(cx, cz);
      let m = this.edits.get(k);
      if (!m) this.edits.set(k, (m = new Map()));
      m.set(idx, id);
      this.onEdit?.(x, y, z, id);
    }
    // mark this and neighbouring chunks (AO / sky / block light) for remesh
    const lx = x & 15, lz = z & 15;
    const reach = LIGHT[prev] || LIGHT[id] ? 10 : 1;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (dx === -1 && lx >= reach) continue;
        if (dx === 1 && lx < 16 - reach) continue;
        if (dz === -1 && lz >= reach) continue;
        if (dz === 1 && lz < 16 - reach) continue;
        const n = this.getChunk(cx + dx, cz + dz);
        if (n) {
          n.dirty = true;
          this.urgent.add(chunkKey(n.cx, n.cz));
        }
      }
    }
    this.onChange?.(x, y, z);
    return true;
  }

  /** a block edit made by another player: stored even when the chunk is not loaded yet */
  applyRemote(x: number, y: number, z: number, id: number) {
    if (y < 1 || y >= CH) return;
    const cx = x >> 4, cz = z >> 4;
    const k = chunkKey(cx, cz);
    let m = this.edits.get(k);
    if (!m) this.edits.set(k, (m = new Map()));
    m.set((y * CS + (z & 15)) * CS + (x & 15), id);
    if (this.getChunk(cx, cz)) this.setBlock(x, y, z, id, false);
  }

  // ---------- generation ----------
  generate(cx: number, cz: number): Chunk {
    if (this.voidWorld) {
      const c = new Chunk(cx, cz);
      const ed = this.edits.get(chunkKey(cx, cz));
      if (ed) for (const [i, id] of ed) c.blocks[i] = id;
      this.chunks.set(chunkKey(cx, cz), c);
      this.onChunkGenerated?.(c);
      return c;
    }
    const c = new Chunk(cx, cz);
    const t = this.terrain;
    const bl = c.blocks;
    const x0 = cx * CS, z0 = cz * CS;
    const seed = this.seedNum;
    const tops: number[] = new Array(SLICE);

    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const wx = x0 + lx, wz = z0 + lz;
        const h = t.height(wx, wz);
        tops[lz * CS + lx] = h;
        const top = t.surface(wx, wz, h);
        const sandy = top === B.SAND || top === B.GRAVEL || top === B.CLAY;
        for (let y = 0; y <= h; y++) {
          let id: number;
          if (y === 0) id = B.BEDROCK;
          else if (y === 1 && hash3(wx, y, wz, seed) < 0.5) id = B.BEDROCK;
          else if (y === h) id = top;
          else if (y >= h - 3) id = sandy ? (y >= h - 1 ? (top === B.CLAY ? B.CLAY : B.SAND) : B.SANDSTONE) : top === B.STONE || top === B.SNOW && h >= 62 ? B.STONE : B.DIRT;
          else {
            id = B.STONE;
            const r = hash3(wx, y, wz, seed + 7);
            if (r < 0.011 && y < 62) id = B.COAL;
            else if (r > 0.9935 && y < 40) id = B.IRON;
            else if (r > 0.986 && r <= 0.9935 && y < 26 && y > 8) id = B.GRAVEL;
            else if (y < 30 && hash3(wx, y, wz, seed + 9) < 0.0024) id = B.GOLD_ORE;
            else if (y < 16 && hash3(wx, y, wz, seed + 11) < 0.0016) id = B.DIAMOND_ORE;
            if (y > 4 && y < h - 3 && y < 56) {
              const a = t.cave1.noise3(wx * 0.045, y * 0.07, wz * 0.045);
              if (a > -0.07 && a < 0.07) {
                const b2 = t.cave2.noise3(wx * 0.045, y * 0.07, wz * 0.045);
                if (b2 > -0.075 && b2 < 0.075) id = y <= 10 ? B.LAVA : B.AIR;
              }
            }
          }
          bl[(y * CS + lz) * CS + lx] = id;
        }
        const cold = t.cold(wx, wz);
        for (let y = h + 1; y <= SEA; y++) bl[(y * CS + lz) * CS + lx] = cold && y === SEA ? B.ICE : B.WATER;
      }
    }

    const put = (x: number, y: number, z: number, id: number, overwriteLeaves: boolean) => {
      const lx = x - x0, lz = z - z0;
      if (lx < 0 || lx >= CS || lz < 0 || lz >= CS || y < 0 || y >= CH) return;
      const i = (y * CS + lz) * CS + lx;
      const cur = bl[i];
      if (cur === B.AIR || (overwriteLeaves && (cur === B.LEAVES || cur === B.BIRCH_LEAVES || cur === B.SPRUCE_LEAVES))) bl[i] = id;
    };

    // trees (grid-jittered so they cross chunk borders deterministically)
    const gx0 = Math.floor((x0 - 4) / TREE_CELL), gx1 = Math.floor((x0 + CS + 4) / TREE_CELL);
    const gz0 = Math.floor((z0 - 4) / TREE_CELL), gz1 = Math.floor((z0 + CS + 4) / TREE_CELL);
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const tx = gx * TREE_CELL + Math.floor(hash3(gx, gz, 1, seed) * TREE_CELL);
        const tz = gz * TREE_CELL + Math.floor(hash3(gx, gz, 2, seed) * TREE_CELL);
        const cold = t.cold(tx, tz);
        if (hash3(gx, gz, 3, seed) > t.treeDensity(tx, tz) * (cold ? 0.8 : 1)) continue;
        const h = t.height(tx, tz);
        if (h <= SEA + 1 || h >= 60) continue;
        const surf = t.surface(tx, tz, h);
        if (surf !== B.GRASS && !(surf === B.SNOW && cold && h < 60)) continue;
        if (cold) {
          const th = 6 + Math.floor(hash3(gx, gz, 4, seed) * 3);
          const topY = h + th;
          const radii = [0, 1, 1, 2, 1, 2, 2];
          for (let i = 0; i < radii.length; i++) {
            const ly = topY + 1 - i, rad = radii[i];
            for (let dz = -rad; dz <= rad; dz++)
              for (let dx = -rad; dx <= rad; dx++) {
                if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
                put(tx + dx, ly, tz + dz, B.SPRUCE_LEAVES, false);
              }
          }
          for (let y = h + 1; y <= topY; y++) put(tx, y, tz, B.SPRUCE_LOG, true);
        } else {
          const isBirch = t.birch.noise2(tx * 0.02, tz * 0.02) > 0.05;
          const th = (isBirch ? 5 : 4) + Math.floor(hash3(gx, gz, 4, seed) * 3);
          const topY = h + th;
          const leaf = isBirch ? B.BIRCH_LEAVES : B.LEAVES;
          for (let ly = topY - 2; ly <= topY + 1; ly++) {
            const rad = ly >= topY ? 1 : 2;
            for (let dz = -rad; dz <= rad; dz++)
              for (let dx = -rad; dx <= rad; dx++) {
                if (Math.abs(dx) === rad && Math.abs(dz) === rad && (rad === 1 || hash3(tx + dx, ly, tz + dz, seed) < 0.5)) continue;
                put(tx + dx, ly, tz + dz, leaf, false);
              }
          }
          for (let y = h + 1; y <= topY; y++) put(tx, y, tz, isBirch ? B.BIRCH_LOG : B.LOG, true);
        }
      }
    }

    // ground decoration: grass tufts, flowers, cacti, sugar cane
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const h = tops[lz * CS + lx];
        if (h >= CH - 6) continue;
        const wx = x0 + lx, wz = z0 + lz;
        const above = ((h + 1) * CS + lz) * CS + lx;
        if (bl[above] !== B.AIR) continue;
        const top = bl[(h * CS + lz) * CS + lx];
        const r = hash3(wx, 5, wz, seed + 21);
        if (top === B.GRASS) {
          const pk = this.hwDeco ? hash3(wx, 13, wz, seed + 5) : 1;
          if (pk < 0.005) bl[above] = pk < 0.0012 ? B.JACK_O_LANTERN : B.PUMPKIN;
          else if (r < 0.1) bl[above] = B.TALLGRASS;
          else if (r < 0.112) bl[above] = [B.ROSE, B.DANDELION, B.TULIP, B.VIOLA, B.GERANIUM][Math.floor(hash3(wx, 6, wz, seed) * 5)];
          else if (r < 0.1135) bl[above] = hash3(wx, 7, wz, seed) < 0.5 ? B.MUSHROOM_RED : B.MUSHROOM_BROWN;
        } else if (top === B.SAND) {
          if (t.desert(wx, wz) && h > SEA + 1) {
            if (r < 0.008) {
              const ch = 1 + Math.floor(hash3(wx, 8, wz, seed) * 3);
              for (let k = 1; k <= ch; k++) bl[((h + k) * CS + lz) * CS + lx] = B.CACTUS;
            } else if (r < 0.02) bl[above] = B.SHRUB;
          } else if ((h === SEA || h === SEA + 1) && r < 0.2) {
            const nw = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => t.height(wx + dx, wz + dz) < SEA);
            if (nw) {
              const ch = 1 + Math.floor(hash3(wx, 9, wz, seed) * 3);
              for (let k = 1; k <= ch; k++) bl[((h + k) * CS + lz) * CS + lx] = B.SUGARCANE;
            }
          }
        }
      }
    }

    // village (flattened plateau + buildings)
    const vil = this.noVillages ? null : villageInRegion(t, seed, Math.floor(x0 / REGION), Math.floor(z0 / REGION));
    if (vil && Math.abs(vil.cx - (x0 + 8)) <= VILLAGE_R + 12 && Math.abs(vil.cz - (z0 + 8)) <= VILLAGE_R + 12) this.paintVillageChunk(vil, c, tops);

    // apply player edits
    const ed = this.edits.get(chunkKey(cx, cz));
    if (ed) for (const [i, id] of ed) { bl[i] = id; if (isWheat(id)) c.crops.add(i); else c.crops.delete(i); }

    this.chunks.set(chunkKey(cx, cz), c);
    this.onChunkGenerated?.(c);
    return c;
  }

  private paintVillageChunk(v: Village, c: Chunk, tops: number[]) {
    const bl = c.blocks, x0 = c.cx * CS, z0 = c.cz * CS, H = v.y;
    const ground = v.desert ? B.SAND : B.GRASS, sub = v.desert ? B.SAND : B.DIRT;
    for (let lz = 0; lz < CS; lz++)
      for (let lx = 0; lx < CS; lx++) {
        const dist = (x0 + lx - v.cx)**2 + (z0 + lz - v.cz)**2;
        if (dist > (VILLAGE_R + 4)**2) continue;
        const h = tops[lz * CS + lx];
        if (dist <= VILLAGE_R**2) {
          for (let y = Math.max(1, Math.min(h, H - 4) + 1); y <= H; y++) bl[(y * CS + lz) * CS + lx] = y === H ? ground : sub;
          for (let y = Math.max(1, H - 3); y <= H; y++) bl[(y * CS + lz) * CS + lx] = y === H ? ground : sub;
          const top = Math.min(CH - 1, Math.max(h, H) + 14);
          for (let y = H + 1; y <= top; y++) bl[(y * CS + lz) * CS + lx] = B.AIR;
        } else {
          // Blend the rim into the terrain in four shallow steps.
          const blend=(VILLAGE_R+4-Math.sqrt(dist))/4;
          const level=Math.round(h+(H-h)*blend);
          for(let y=Math.max(1,Math.min(level,h)-1);y<=level;y++)bl[(y*CS+lz)*CS+lx]=y===level?ground:sub;
          for(let y=level+1;y<=h;y++)bl[(y*CS+lz)*CS+lx]=B.AIR;
          for (let y = Math.max(level,h) + 1; y <= Math.min(CH - 1, h + 14); y++) {
            const i = (y * CS + lz) * CS + lx, id = bl[i];
            if (id === B.LOG || id === B.BIRCH_LOG || id === B.SPRUCE_LOG || id === B.LEAVES || id === B.BIRCH_LEAVES || id === B.SPRUCE_LEAVES) bl[i] = B.AIR;
          }
        }
      }
    if(Math.abs(x0+8-v.cx)>28||Math.abs(z0+8-v.cz)>26)return;
    paintVillage(
      v,
      (x, y, z, id) => {
        const lx = x - x0, lz = z - z0;
        if (lx < 0 || lx >= CS || lz < 0 || lz >= CS || y < 1 || y >= CH) return;
        const i = (y * CS + lz) * CS + lx;
        bl[i] = id;
        if (isWheat(id)) c.crops.add(i);
      },
      (x,y,z,seed)=>{if((x>>4)===c.cx&&(z>>4)===c.cz)this.lootChests.set(this.tileKey(x,y,z),seed);},
    );
  }

  villagesNear(x: number, z: number, r: number): Village[] {
    return this.noVillages ? [] : villagesNear(this.terrain, this.seedNum, x, z, r);
  }

  /** random growth ticks for wheat near the player (call about once per second) */
  growCrops(px: number, pz: number, rc: number) {
    const ccx = Math.floor(px / CS), ccz = Math.floor(pz / CS);
    for (let dz = -rc; dz <= rc; dz++)
      for (let dx = -rc; dx <= rc; dx++) {
        const c = this.getChunk(ccx + dx, ccz + dz);
        if (!c || c.crops.size === 0) continue;
        for (const i of [...c.crops]) {
          const id = c.blocks[i];
          if (!isWheat(id) || id >= B.WHEAT + 7 || Math.random() > 0.07) continue;
          const lx = i % CS, lz = ((i / CS) | 0) % CS, y = (i / SLICE) | 0;
          const x = c.cx * CS + lx, z = c.cz * CS + lz;
          { const fb = this.getBlock(x, y - 1, z); if (fb !== B.FARMLAND && fb !== B.FARMLAND_WET) continue; }
          let wet = false;
          for (let wz = -4; wz <= 4 && !wet; wz++) for (let wx = -4; wx <= 4; wx++) if (isWater(this.getBlock(x + wx, y - 1, z + wz))) { wet = true; break; }
          if (!wet && Math.random() < 0.5) continue;
          this.setBlock(x, y, z, id + 1);
        }
      }
  }

  /** is there water within 4 blocks (horizontally) of this farmland cell? */
  waterNear(x: number, y: number, z: number): boolean {
    for (let wz = -4; wz <= 4; wz++) for (let wx = -4; wx <= 4; wx++) if (isWater(this.getBlock(x + wx, y, z + wz)) || isWater(this.getBlock(x + wx, y + 1, z + wz))) return true;
    return false;
  }

  /** open / close the door whose one half is at x,y,z. Returns false when nothing changed. */
  setDoor(x: number, y: number, z: number, open: boolean): boolean {
    const id = this.getBlock(x, y, z);
    if (!isDoor(id) || (doorOpen(id) === 1) === open) return false;
    const top = doorTop(id), side = doorSide(id);
    const oy = top ? y - 1 : y + 1;
    const oid = this.getBlock(x, oy, z);
    this.setBlock(x, y, z, doorId(top, open ? 1 : 0, side));
    if (isDoor(oid) && doorSide(oid) === side && doorTop(oid) !== top) this.setBlock(x, oy, z, doorId(1 - top, open ? 1 : 0, side));
    return true;
  }

  /** highest non-air y in a loaded column, or -1 */
  columnTop(x: number, z: number): number {
    const c = this.chunks.get(chunkKey(x >> 4, z >> 4));
    if (!c) return -1;
    for (let y = CH - 1; y >= 0; y--) if (c.blocks[(y * CS + (z & 15)) * CS + (x & 15)] !== B.AIR) return y;
    return -1;
  }

  // ---------- tile entities
  tileKey = (x: number, y: number, z: number) => `${x},${y},${z}`;
  lootChests = new Map<string, number>();
  chestAt(x: number, y: number, z: number): Slot[] {
    const k = this.tileKey(x, y, z);
    let t = this.tiles.get(k);
    if (!t) {
      this.tiles.set(k, (t = { type: 'chest', slots: Array.from({ length: 27 }, () => null) }));
      const ls = this.lootChests.get(k);
      if (ls !== undefined) {
        villageLoot(x, y, z, ls).forEach((it, n) => {
          let slot = Math.floor(hash3(x, y + n, z, ls + 3) * 27);
          while (t.slots[slot]) slot = (slot + 1) % 27;
          t.slots[slot] = it;
        });
      }
    }
    return t.slots;
  }
  furnaceAt(x: number, y: number, z: number) {
    const k = this.tileKey(x, y, z);
    let t = this.tiles.get(k);
    if (!t) this.tiles.set(k, (t = { type: 'furnace', slots: [null, null, null], burn: 0, burnMax: 0, cook: 0 }));
    return t as { slots: Slot[]; burn: number; burnMax: number; cook: number };
  }

  findSpawn(): { x: number; y: number; z: number } {
    for (let r = 0; r < 600; r += 3) {
      for (let a = 0; a < 8; a++) {
        const x = Math.round(Math.cos((a * Math.PI) / 4) * r);
        const z = Math.round(Math.sin((a * Math.PI) / 4) * r);
        const h = this.terrain.height(x, z);
        if (h > SEA + 2 && h < 56) return { x: x + 0.5, y: h + 1, z: z + 0.5 };
      }
    }
    return { x: 0.5, y: this.terrain.height(0, 0) + 2, z: 0.5 };
  }

  // ---------- streaming ----------
  private rebuildOrder(ccx: number, ccz: number, R: number) {
    const gr = R + 1.6;
    const list: { cx: number; cz: number; d2: number }[] = [];
    const ir = Math.ceil(gr);
    for (let dz = -ir; dz <= ir; dz++)
      for (let dx = -ir; dx <= ir; dx++) {
        const d2 = dx * dx + dz * dz;
        if (d2 <= gr * gr) list.push({ cx: ccx + dx, cz: ccz + dz, d2 });
      }
    list.sort((a, b) => a.d2 - b.d2);
    this.order = list;
  }

  private neighboursReady(cx: number, cz: number): boolean {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!this.chunks.has(chunkKey(cx + dx, cz + dz))) return false;
    return true;
  }

  private buildMesh(c: Chunk) {
    let res: ReturnType<typeof meshChunk>;
    try { res = meshChunk(this, c); } catch (e) { console.warn('mesh', c.cx, c.cz, e); c.dirty = false; c.meshed = true; return; } // a broken chunk must not throw every frame
    this.setMesh(c, 'solid', res.solid, this.solidMat);
    this.setMesh(c, 'water', res.water, this.waterMat);
    this.setMesh(c, 'cut', res.cut, this.cutMat);
    c.dirty = false;
    if (!c.meshed) this.meshedCount++;
    c.meshed = true;
  }

  private setMesh(c: Chunk, slot: 'solid' | 'water' | 'cut', data: MeshData | null, mat: THREE.Material) {
    const old = c[slot];
    if (old) {
      this.group.remove(old);
      old.geometry.dispose();
      c[slot] = null;
    }
    if (!data) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(data.uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(data.col, 3, true));
    g.setIndex(new THREE.BufferAttribute(data.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, CH / 2, 8), 60);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(CS, CH, CS));
    const m = new THREE.Mesh(g, mat);
    m.position.set(c.cx * CS, 0, c.cz * CS);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    if (slot === 'water') m.renderOrder = 1;
    this.group.add(m);
    c[slot] = m;
  }

  // ---- multiplayer host: keep the land around the other players alive too (mobs need it), without meshing it
  anchors: { cx: number; cz: number }[] = [];
  private anchorKey = '';
  private anchorOrder: { dx: number; dz: number }[] | null = null;
  static readonly ANCHOR_R = 4;

  private prune() {
    const ur = (this.lastR + 3) * (this.lastR + 3);
    const ar = (World.ANCHOR_R + 2) * (World.ANCHOR_R + 2);
    for (const [k, c] of this.chunks) {
      const dx = c.cx - this.lastCx, dz = c.cz - this.lastCz;
      if (dx * dx + dz * dz <= ur) continue;
      if (this.anchors.some((a) => (c.cx - a.cx) ** 2 + (c.cz - a.cz) ** 2 <= ar)) continue;
      this.onChunkUnload?.(c);
      this.disposeChunk(c);
      this.chunks.delete(k);
    }
  }
  setAnchors(list: { x: number; z: number }[]) {
    const a = list.map((p) => ({ cx: Math.floor(p.x / CS), cz: Math.floor(p.z / CS) }));
    const key = a.map((q) => `${q.cx},${q.cz}`).join(';');
    if (key === this.anchorKey) return;
    this.anchorKey = key;
    this.anchors = a;
    this.prune();
  }
  updateAnchors(genBudget: number) {
    if (!this.anchors.length) return;
    if (!this.anchorOrder) {
      const R = World.ANCHOR_R, o: { dx: number; dz: number }[] = [];
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dz * dz <= R * R) o.push({ dx, dz });
      o.sort((p, q) => p.dx * p.dx + p.dz * p.dz - (q.dx * q.dx + q.dz * q.dz));
      this.anchorOrder = o;
    }
    const t0 = performance.now();
    for (const o of this.anchorOrder) {
      for (const a of this.anchors) {
        if (!this.chunks.has(chunkKey(a.cx + o.dx, a.cz + o.dz))) {
          this.generate(a.cx + o.dx, a.cz + o.dz);
          if (performance.now() - t0 > genBudget) return;
        }
      }
    }
  }

  /** Generate & mesh chunks around (px,pz) within a time budget (ms). */
  update(px: number, pz: number, R: number, genBudget: number, meshBudget: number) {
    const ccx = Math.floor(px / CS), ccz = Math.floor(pz / CS);
    if (ccx !== this.lastCx || ccz !== this.lastCz || R !== this.lastR) {
      this.lastCx = ccx;
      this.lastCz = ccz;
      this.lastR = R;
      this.rebuildOrder(ccx, ccz, R);
      this.prune();
    }

    // urgent remeshes (block edits) always run first
    if (this.urgent.size) {
      let n = 0;
      for (const k of this.urgent) {
        const c = this.chunks.get(k);
        this.urgent.delete(k);
        if (c && c.meshed && this.neighboursReady(c.cx, c.cz)) {
          this.buildMesh(c);
          if (++n >= 4) break;
        }
      }
    }

    const t0 = performance.now();
    for (const e of this.order) {
      if (!this.chunks.has(chunkKey(e.cx, e.cz))) {
        this.generate(e.cx, e.cz);
        if (performance.now() - t0 > genBudget) break;
      }
    }
    const t1 = performance.now();
    let meshed = 0;
    const r2 = R * R;
    for (const e of this.order) {
      if (e.d2 > r2) break;
      const c = this.chunks.get(chunkKey(e.cx, e.cz));
      if (c && c.dirty && this.neighboursReady(e.cx, e.cz)) {
        this.buildMesh(c);
        meshed++;
        if (performance.now() - t1 > meshBudget) break;
      }
    }
    return meshed;
  }

  /** number of chunks within radius r that are meshed / total */
  progress(r: number): [number, number] {
    let done = 0, total = 0;
    for (const e of this.order) {
      if (e.d2 > r * r) break;
      total++;
      const c = this.chunks.get(chunkKey(e.cx, e.cz));
      if (c && c.meshed) done++;
    }
    return [done, total];
  }

  /** remesh everything (after the WebGL context came back) */
  remeshAll() { for (const c of this.chunks.values()) if (c.meshed) c.dirty = true; }

  private disposeChunk(c: Chunk) {
    for (const slot of ['solid', 'water', 'cut'] as const) {
      const m = c[slot];
      if (m) {
        this.group.remove(m);
        m.geometry.dispose();
        c[slot] = null;
      }
    }
  }

  dispose() {
    for (const c of this.chunks.values()) this.disposeChunk(c);
    this.chunks.clear();
    this.group.removeFromParent();
  }

  // ---------- raycast (voxel DDA) ----------
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, liquids = false) {
    let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
    const tdx = sx !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tdy = sy !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tdz = sz !== 0 ? Math.abs(1 / dir.z) : Infinity;
    let tx = sx > 0 ? (x + 1 - origin.x) * tdx : sx < 0 ? (origin.x - x) * tdx : Infinity;
    let ty = sy > 0 ? (y + 1 - origin.y) * tdy : sy < 0 ? (origin.y - y) * tdy : Infinity;
    let tz = sz > 0 ? (z + 1 - origin.z) * tdz : sz < 0 ? (origin.z - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0;
    let t = 0;
    while (t <= maxDist) {
      const b = this.getBlock(x, y, z);
      if (b > 0 && (liquids ? !isLiquid(b) || isSource(b) : !isLiquid(b))) return { x, y, z, nx, ny, nz, id: b };
      if (tx < ty && tx < tz) {
        x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0;
      } else if (ty < tz) {
        y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0;
      } else {
        z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz;
      }
    }
    return null;
  }

  // ---------- save / load ----------
  serializeEdits(): Record<string, [number, number][]> {
    const out: Record<string, [number, number][]> = {};
    for (const [k, m] of this.edits) {
      const cx = Math.floor(k / 0x10000) - 0x8000;
      const cz = (k % 0x10000) - 0x8000;
      out[`${cx},${cz}`] = [...m.entries()];
    }
    return out;
  }

  serializeTiles() { return Object.fromEntries(this.tiles); }
  loadTiles(d: Record<string, any>) { for (const k of Object.keys(d)) this.tiles.set(k, d[k]); }

  loadEdits(data: Record<string, [number, number][]>) {
    for (const key of Object.keys(data)) {
      const [cx, cz] = key.split(',').map(Number);
      this.edits.set(chunkKey(cx, cz), new Map(data[key]));
    }
  }

  /** multiplayer format: { "cx,cz": { "blockIndex": blockId } } */
  loadEditsObj(data: Record<string, Record<string, number>>) {
    for (const key of Object.keys(data)) {
      const [cx, cz] = key.split(',').map(Number);
      const m = new Map<number, number>();
      for (const i of Object.keys(data[key])) m.set(Number(i), data[key][i]);
      this.edits.set(chunkKey(cx, cz), m);
    }
  }
}

