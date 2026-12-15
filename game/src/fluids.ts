import { B, BLOCKS, SOLID, isLava, isWater } from './blocks';
import type { World } from './world';

/**
 * Minecraft-style flowing water and lava.
 * Sources (B.WATER / B.LAVA) spread into flowing blocks whose level drops by one per block
 * (water 7 blocks, lava 3 blocks), liquid falls down without limit, flowing water fed by two
 * sources on solid ground becomes a new source, water meeting lava makes obsidian / cobblestone.
 * Only cells near a change are simulated (event queue), so a still ocean costs nothing.
 */
interface Kind { src: number; base: number; max: number; fall: number; step: number; is: (id: number) => boolean }
const WATER: Kind = { src: B.WATER, base: B.WATER_FLOW, max: 7, fall: B.WATER_FLOW + 7, step: 0.25, is: isWater };
const LAVA: Kind = { src: B.LAVA, base: B.LAVA_FLOW, max: 3, fall: B.LAVA_FLOW + 3, step: 1.5, is: isLava };
const H4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Fluids {
  /** false on online clients that are not the simulation host: they only receive the results */
  enabled = true;
  /** a plant / torch was washed away (drop its item) */
  onWash: ((x: number, y: number, z: number, id: number) => void) | null = null;
  private qw = new Map<string, [number, number, number]>();
  private ql = new Map<string, [number, number, number]>();
  private tw = 0; private tl = 0;
  private busy = false;

  constructor(private w: World) {}

  clear() { this.qw.clear(); this.ql.clear(); }

  /** a block changed at x,y,z: re-check it and its neighbours if any liquid is involved */
  changed(x: number, y: number, z: number) {
    if (!this.enabled || this.busy) return;
    this.near(x, y, z);
  }
  private near(x: number, y: number, z: number) {
    const w = this.w;
    let wat = false, lav = false;
    const look = (xx: number, yy: number, zz: number) => { const v = w.getBlock(xx, yy, zz); if (isWater(v)) wat = true; else if (isLava(v)) lav = true; };
    look(x, y, z); look(x + 1, y, z); look(x - 1, y, z); look(x, y + 1, z); look(x, y - 1, z); look(x, y, z + 1); look(x, y, z - 1);
    if (!wat && !lav) return;
    const add = (q: Map<string, [number, number, number]>) => {
      for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) q.set(`${x + dx},${y + dy},${z + dz}`, [x + dx, y + dy, z + dz]);
    };
    if (wat) add(this.qw);
    if (lav) add(this.ql);
  }

  update(dt: number) {
    if (!this.enabled) { this.clear(); return; }
    this.tw += dt; this.tl += dt;
    if (this.tw >= WATER.step) { this.tw = 0; this.run(WATER, this.qw); }
    if (this.tl >= LAVA.step) { this.tl = 0; this.run(LAVA, this.ql); }
  }

  /** blocks a liquid can flow into (plants and torches get washed away) */
  private soft(id: number) {
    if (id === B.AIR) return true;
    if (id < 0) return false;
    const b = BLOCKS[id];
    return !!b && b.shape === 'cross' && id !== B.SUGARCANE;
  }

  private levelOf(k: Kind, id: number): number {
    if (id === k.src) return k.max + 1;
    if (id === k.fall) return k.max + 1;
    if (id >= k.base && id < k.base + k.max) return id - k.base + 1;
    return 0;
  }
  /** does the liquid at (x,y,z) spread sideways? (sources always, flowing liquid only when it rests on something) */
  private feeds(k: Kind, x: number, y: number, z: number, id: number) {
    if (id === k.src) return true;
    const below = this.w.getBlock(x, y - 1, z);
    if (below < 0) return false;
    return !this.soft(below) && !(k.is(below) && below !== k.src);
  }

  private desired(k: Kind, x: number, y: number, z: number, cur: number): number {
    if (cur === k.src) return cur;
    const w = this.w;
    if (k.is(w.getBlock(x, y + 1, z))) return k.fall;
    let best = 0, sources = 0;
    for (const [dx, dz] of H4) {
      const v = w.getBlock(x + dx, y, z + dz);
      if (!k.is(v)) continue;
      if (v === k.src) sources++;
      if (!this.feeds(k, x + dx, y, z + dz, v)) continue;
      best = Math.max(best, this.levelOf(k, v) - 1);
    }
    if (k === WATER && sources >= 2) {
      const below = w.getBlock(x, y - 1, z);
      if (below === B.WATER || (below > 0 && SOLID[below])) return k.src;
    }
    return best > 0 ? k.base + Math.min(k.max, best) - 1 : B.AIR;
  }

  private run(k: Kind, q: Map<string, [number, number, number]>) {
    if (!q.size) return;
    const w = this.w;
    const list = [...q.values()];
    q.clear();
    const other = k === WATER ? LAVA : WATER;
    let budget = 600;
    this.busy = true;
    try {
      for (const [x, y, z] of list) {
        if (budget-- <= 0) { q.set(`${x},${y},${z}`, [x, y, z]); continue; }
        if (y < 1 || y >= 80) continue;
        const cur = w.getBlock(x, y, z);
        if (cur < 0) continue;
        const mine = k.is(cur);
        if (!mine && !this.soft(cur) && !other.is(cur)) continue;
        let want = this.desired(k, x, y, z, cur);
        if (want === cur) continue;
        if (other.is(cur)) {
          // water touching lava / lava touching water
          if (want === B.AIR) continue;
          want = k === WATER ? (cur === B.LAVA ? B.OBSIDIAN : B.COBBLE) : (cur === B.WATER ? B.STONE : B.COBBLE);
        } else if (!mine && want === B.AIR) continue;
        if (!mine && cur !== B.AIR && !other.is(cur)) this.onWash?.(x, y, z, cur);
        if (!w.setBlock(x, y, z, want)) continue;
        // re-check this cell and its neighbours on the next step
        this.busy = false;
        this.near(x, y, z);
        this.busy = true;
      }
    } finally { this.busy = false; }
  }
}
