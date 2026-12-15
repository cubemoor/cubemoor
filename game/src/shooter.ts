// 1.1.2 Shooter: everyone for themselves in a walled city. Shared by the game client and the worker (no imports).
export interface ShWeapon { id: number; key: string; dmg: number; rate: number; mag: number; reload: number; range: number; hip: number; ads: number; pellets: number; auto: boolean; zoom: number; recoil: number }
export interface ShMap { spawns: { x: number; y: number; z: number; yaw: number; lane?: boolean }[]; pickups: { x: number; y: number; z: number; id: number; every: number }[]; lanes: number[] }
// ../game/src/shooter.ts
export const SH_Y = 40;
export const SH_A = 68;
export const SH_GOAL = 25;
export const SH_MATCH_MS = 8 * 6e4;
export const SH_RESPAWN_MS = 3e3;
export const SH_HS = 1.8;
export const SH_PISTOL = 220;
export const SH_RIFLE = 221;
export const SH_SHOTGUN = 222;
export const SH_SNIPER = 223;
export const SH_NADE = 224;
export const SH_MED = 225;
export const SH_W: Record<number, ShWeapon> = {
  [SH_PISTOL]: { id: SH_PISTOL, key: "pistol", dmg: 4, rate: 240, mag: 12, reload: 1100, range: 70, hip: 0.018, ads: 6e-3, pellets: 1, auto: false, zoom: 0.82, recoil: 0.022 },
  [SH_RIFLE]: { id: SH_RIFLE, key: "rifle", dmg: 3, rate: 105, mag: 30, reload: 1800, range: 100, hip: 0.03, ads: 9e-3, pellets: 1, auto: true, zoom: 0.68, recoil: 0.014 },
  [SH_SHOTGUN]: { id: SH_SHOTGUN, key: "shotgun", dmg: 2.4, rate: 820, mag: 6, reload: 2300, range: 24, hip: 0.085, ads: 0.06, pellets: 8, auto: false, zoom: 0.85, recoil: 0.06 },
  [SH_SNIPER]: { id: SH_SNIPER, key: "sniper", dmg: 17, rate: 1300, mag: 5, reload: 2500, range: 180, hip: 0.07, ads: 6e-4, pellets: 1, auto: false, zoom: 0.24, recoil: 0.09 }
};
export function shDamage(w: ShWeapon, hs: boolean, dist: number) {
  let d = w.dmg * (hs ? SH_HS : 1);
  if (w.id === SH_SHOTGUN && dist > 9) d *= Math.max(0.35, 1 - (dist - 9) / 18);
  if (w.id === SH_PISTOL && dist > 35) d *= 0.75;
  return d;
}
export const SH_NADE_R = 3.4;
export const SH_NADE_DM = 21;
/** blocks that stop bullets / grenades (not water, glass panes, plants, torches, lamps...) */
export const shSolid = (id: number | undefined) => !!id && id !== 9 && id !== 36 && !(id >= 103 && id < 111) && !(id >= 111 && id < 115) && id !== 48 && id !== 35 && id !== 158 && !(id >= 41 && id <= 49);
const S = { GRASS: 1, DIRT: 2, STONE: 3, COBBLE: 4, SAND: 5, LOG: 6, PLANKS: 7, LEAVES: 8, WATER: 9, GLASS: 10, BRICK: 11, GRAVEL: 13, SANDSTONE: 17, BOOKSHELF: 25, STONEBRICK: 26, IRON: 27, GOLD: 28, COAL_BLOCK: 30, BIRCH_LOG: 37, SPRUCE_LOG: 39, WOOL: 50, LAMP: 158, BEDROCK: 16 };
const W = (c: number) => S.WOOL + c;
function rngOf(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const LOT = 16;
const PITCH = 22;
const N2 = 6;
const X0 = -63;
/** the street middle lines (x and z) - bots walk them */
export const SH_LANES = [-65.5, ...[0, 1, 2, 3, 4].map((i) => X0 + PITCH * i + 20.5), 65.5];
export function buildShMap(seed: number, set: (x: number, y: number, z: number, id: number) => void): ShMap {
  const r = rngOf(seed * 7919 + 13);
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  const Y2 = SH_Y, A = SH_A;
  const spawns: ShMap['spawns'] = [], pickups: ShMap['pickups'] = [];
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) set(x, y, z, id);
  };
  const lotOf = (v: number) => {
    const o = v - X0;
    const i = Math.floor(o / PITCH), off = o - i * PITCH;
    return i >= 0 && i < N2 && off < LOT ? i : -1;
  };
  const roadOff = (v: number) => {
    const o = v - X0;
    return o - Math.floor(o / PITCH) * PITCH;
  };
  const inPlaza = (x: number, z: number) => x >= -19 && x <= 18 && z >= -19 && z <= 18;
  for (let x = -A; x <= A; x++) for (let z = -A; z <= A; z++) {
    const edge = Math.abs(x) === A || Math.abs(z) === A;
    if (edge) {
      set(x, Y2, z, S.STONEBRICK);
      for (let y = Y2 + 1; y <= Y2 + 9; y++) set(x, y, z, y === Y2 + 9 ? S.COBBLE : S.STONEBRICK);
      continue;
    }
    const lx = lotOf(x), lz = lotOf(z);
    let id: number;
    if (inPlaza(x, z)) id = (Math.abs(x) + Math.abs(z)) % 6 < 3 ? S.STONEBRICK : S.SANDSTONE;
    else if (lx >= 0 && lz >= 0) id = S.STONE;
    else {
      const ox = lx < 0 ? roadOff(x) : -1, oz = lz < 0 ? roadOff(z) : -1;
      const ring = Math.abs(x) >= 63 || Math.abs(z) >= 63;
      const side = (o: number) => o === 16 || o === 21;
      if (!ring && (ox >= 0 && side(ox) && lz >= 0 || oz >= 0 && side(oz) && lx >= 0)) id = S.STONEBRICK;
      else id = W(2);
      if (id === W(2) && !ring) {
        if (lz >= 0 && ox === 18 && (z + 64) % 6 < 3) id = W(6);
        if (lx >= 0 && oz === 18 && (x + 64) % 6 < 3) id = W(6);
      }
      if (ring && (Math.abs(x) === 64 || Math.abs(z) === 64) && Math.abs(x) <= 64 && Math.abs(z) <= 64 && (x + z & 3) < 2) id = W(6);
    }
    set(x, Y2, z, id);
  }
  for (let i = 0; i < N2 - 1; i++) for (let j = 0; j < N2 - 1; j++) {
    const cx = X0 + PITCH * i + 16, cz = X0 + PITCH * j + 16;
    if (inPlaza(cx + 3, cz + 3)) continue;
    for (let a = 0; a < 6; a += 2) for (const k of [-2, 7]) {
      set(cx + a, Y2, cz + k, W(0));
      set(cx + k, Y2, cz + a, W(0));
    }
  }
  {
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
      const d = Math.max(Math.abs(x), Math.abs(z));
      if (d === 4) set(x, Y2 + 1, z, S.STONEBRICK);
      else if (d >= 2) set(x, Y2 + 1, z, S.WATER);
    }
    box(-1, Y2 + 1, -1, 1, Y2 + 1, 1, S.STONEBRICK);
    box(0, Y2 + 2, 0, 0, Y2 + 4, 0, S.STONEBRICK);
    set(0, Y2 + 5, 0, S.GOLD);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const px = sx * 12, pz = sz * 12;
      box(px - 1, Y2 + 1, pz - 1, px + 1, Y2 + 1, pz + 1, S.BRICK);
      set(px, Y2 + 1, pz, S.GRASS);
      for (let y = 2; y <= 5; y++) set(px, Y2 + y, pz, S.LOG);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let y = 4; y <= 7; y++) if (Math.abs(a) + Math.abs(b) + Math.max(0, y - 6) * 2 <= 3 && !(a === 0 && b === 0 && y < 6)) set(px + a, Y2 + y, pz + b, S.LEAVES);
      for (let k = -3; k <= 3; k++) {
        set(sx * 7 + k, Y2 + 1, sz * 16, S.STONEBRICK);
        set(sx * 16, Y2 + 1, sz * 7 + k, S.STONEBRICK);
      }
      box(sx * 8, Y2 + 1, sz * 9, sx * 9, Y2 + 1, sz * 9, S.SAND);
      set(sx * 6, Y2 + 1, sz * 11, S.PLANKS);
      set(sx * 6, Y2 + 1, sz * 12, S.PLANKS);
    }
    box(-5, Y2 + 1, 9, -3, Y2 + 2, 9, S.STONEBRICK);
    box(4, Y2 + 1, -9, 6, Y2 + 2, -9, S.STONEBRICK);
    box(9, Y2 + 1, -5, 9, Y2 + 2, -3, S.STONEBRICK);
    box(-9, Y2 + 1, 4, -9, Y2 + 2, 6, S.STONEBRICK);
    pickups.push({ x: 0.5, y: Y2 + 6.3, z: 0.5, id: SH_SNIPER, every: 45e3 });
  }
  const kinds: string[] = [];
  const pool: [string, number][] = [["house", 8], ["tower", 4], ["ware", 4], ["park", 4], ["ruins", 4], ["yard", 4], ["market", 4]];
  for (const [k, n] of pool) for (let i = 0; i < n; i++) kinds.push(k);
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  let ki = 0;
  const stairs = (x: number, z: number, dx: number, dz: number, y0: number, n: number, w: number, mat: number) => {
    const sx = dz !== 0 ? 1 : 0, sz = dx !== 0 ? 1 : 0;
    for (let k = 0; k < n; k++) for (let s = 0; s < w; s++) {
      const bx = x + dx * k + sx * s, bz = z + dz * k + sz * s;
      set(bx, y0 + k, bz, mat);
      for (let y = y0 + k + 1; y <= y0 + k + 3; y++) set(bx, y, bz, 0);
    }
  };
  const spawnAt = (x: number, z: number, y = Y2 + 1) => spawns.push({ x: x + 0.5, y, z: z + 0.5, yaw: r() * Math.PI * 2 });
  for (let i = 0; i < N2; i++) for (let j = 0; j < N2; j++) {
    const x0 = X0 + PITCH * i, z0 = X0 + PITCH * j;
    if (inPlaza(x0 + 8, z0 + 8)) continue;
    const kind = kinds[ki++ % kinds.length];
    const at = (u: number, y: number, v: number, id: number) => set(x0 + u, y, z0 + v, id);
    const lbox = (u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, id: number) => box(x0 + u0, y0, z0 + v0, x0 + u1, y1, z0 + v1, id);
    if (kind === "house") {
      const mat = pick([S.BRICK, S.PLANKS, S.SANDSTONE, S.COBBLE, W(0), W(13)]), trim = pick([S.LOG, S.STONEBRICK, S.SPRUCE_LOG, S.BIRCH_LOG]);
      lbox(0, Y2, 0, 15, Y2, 15, S.GRASS);
      const a = 2, b = 13;
      for (let u = a; u <= b; u++) for (let v = a; v <= b; v++) {
        const wall = u === a || u === b || v === a || v === b, corner = (u === a || u === b) && (v === a || v === b);
        at(u, Y2, v, S.PLANKS);
        for (let y = Y2 + 1; y <= Y2 + 10; y++) {
          if (y === Y2 + 5 || y === Y2 + 10) {
            at(u, y, v, wall ? trim : y === Y2 + 10 ? S.STONEBRICK : S.PLANKS);
            continue;
          }
          if (!wall) continue;
          const along = u === a || u === b ? v : u;
          const win = !corner && (along % 4 === 1 || along % 4 === 2) && (y === Y2 + 2 || y === Y2 + 3 || y === Y2 + 7 || y === Y2 + 8);
          at(u, y, v, corner ? trim : win ? 0 : mat);
        }
        if (wall) at(u, Y2 + 11, v, mat);
      }
      for (const v of [7, 8]) for (let y = Y2 + 1; y <= Y2 + 3; y++) {
        at(a, y, v, 0);
        at(b, y, v, 0);
      }
      stairs(x0 + 4, z0 + 3, 1, 0, Y2 + 1, 5, 2, S.PLANKS);
      stairs(x0 + 11, z0 + 11, -1, 0, Y2 + 6, 5, 2, S.PLANKS);
      at(12, Y2 + 1, 12, S.BOOKSHELF);
      at(12, Y2 + 1, 11, S.BOOKSHELF);
      at(3, Y2 + 6, 12, S.LAMP);
      at(12, Y2 + 6, 3, S.LAMP);
      at(3, Y2 + 1, 12, S.LAMP);
      lbox(9, Y2 + 1, 5, 10, Y2 + 1, 5, S.PLANKS);
      spawnAt(x0 + 7, z0 + 10);
      if (r() < 0.5) pickups.push({ x: x0 + 7.5, y: Y2 + 6.3, z: z0 + 7.5, id: r() < 0.5 ? SH_MED : SH_NADE, every: 3e4 });
    } else if (kind === "tower") {
      const mat = pick([S.STONEBRICK, S.IRON, W(1), S.SANDSTONE]), glass = pick([W(9), W(3), W(10)]);
      const a = 1, b = 14, floors = 4, H2 = 5;
      for (let u = a; u <= b; u++) for (let v = a; v <= b; v++) {
        const wall = u === a || u === b || v === a || v === b, corner = (u === a || u === b) && (v === a || v === b);
        at(u, Y2, v, S.STONEBRICK);
        for (let f = 0; f < floors; f++) {
          const yb = Y2 + 1 + f * H2;
          for (let y = yb; y < yb + H2; y++) {
            if (y === yb + H2 - 1) {
              at(u, y, v, wall ? mat : S.STONEBRICK);
              continue;
            }
            if (!wall) continue;
            const along = u === a || u === b ? v : u;
            const pillar = corner || along % 3 === 0;
            const win = !pillar && (y === yb + 1 || y === yb + 2);
            at(u, y, v, win ? 0 : pillar ? mat : y === yb ? mat : glass);
          }
        }
        if (wall) at(u, Y2 + 1 + floors * H2, v, mat);
      }
      for (const v of [7, 8]) for (let y = Y2 + 1; y <= Y2 + 3; y++) {
        at(a, y, v, 0);
        at(b, y, v, 0);
        at(v, y, a, 0);
        at(v, y, b, 0);
      }
      for (let f = 0; f < floors; f++) {
        const yb = Y2 + 1 + f * H2;
        if (f % 2 === 0) stairs(x0 + 3, z0 + 2, 1, 0, yb, H2, 2, S.STONEBRICK);
        else stairs(x0 + 12, z0 + 12, -1, 0, yb, H2, 2, S.STONEBRICK);
        at(7, yb, 7, S.LAMP);
        at(12, yb, 6, S.LAMP);
        if (f > 0) {
          lbox(5, yb, 9, 8, yb, 9, S.PLANKS);
        }
      }
      spawnAt(x0 + 8, z0 + 4);
      pickups.push({ x: x0 + 8.5, y: Y2 + 1 + floors * H2 + 0.3, z: z0 + 8.5, id: SH_SNIPER, every: 4e4 });
    } else if (kind === "ware") {
      const mat = pick([S.COBBLE, S.IRON, S.BRICK, W(14)]);
      const a = 1, b = 14, H2 = 7;
      for (let u = a; u <= b; u++) for (let v = a; v <= b; v++) {
        const wall = u === a || u === b || v === a || v === b;
        at(u, Y2, v, S.GRAVEL);
        if (wall) for (let y = Y2 + 1; y <= Y2 + H2; y++) at(u, y, v, y === Y2 + H2 - 1 && (u + v) % 3 === 0 ? 0 : mat);
        if (!wall && (u % 4 !== 0 || v % 4 !== 0)) at(u, Y2 + H2, v, S.PLANKS);
      }
      for (let k = 5; k <= 10; k++) for (let y = Y2 + 1; y <= Y2 + 4; y++) {
        at(a, y, k, 0);
        at(b, y, k, 0);
      }
      for (let n = 0; n < 7; n++) {
        const u = ri(3, 11), v = ri(3, 11), h = ri(1, 2), cm = pick([S.PLANKS, S.LOG, S.SPRUCE_LOG]);
        if (u >= 6 && u <= 9) continue;
        lbox(u, Y2 + 1, v, u + 1, Y2 + h, v + (r() < 0.5 ? 1 : 0), cm);
      }
      lbox(6, Y2 + 1, 3, 9, Y2 + 2, 3, S.PLANKS);
      lbox(6, Y2 + 1, 12, 9, Y2 + 2, 12, S.PLANKS);
      at(7, Y2 + 1, 7, S.LAMP);
      spawnAt(x0 + 7, z0 + 8);
      pickups.push({ x: x0 + 8.5, y: Y2 + 1.3, z: z0 + 8.5, id: SH_SHOTGUN, every: 3e4 });
    } else if (kind === "park") {
      lbox(0, Y2, 0, 15, Y2, 15, S.GRASS);
      for (let u = 0; u <= 15; u++) for (let v = 0; v <= 15; v++) if (u === 7 || u === 8 || (v === 7 || v === 8)) at(u, Y2, v, S.GRAVEL);
      for (let n = 0; n < 4; n++) {
        const [u, v] = [[3, 3], [12, 3], [3, 12], [12, 12]][n], h = ri(4, 6), lg = pick([S.LOG, S.BIRCH_LOG]);
        for (let y = 1; y <= h; y++) at(u, Y2 + y, v, lg);
        for (let a2 = -2; a2 <= 2; a2++) for (let b2 = -2; b2 <= 2; b2++) for (let y = h - 1; y <= h + 2; y++) if (Math.abs(a2) + Math.abs(b2) + Math.max(0, y - h) * 2 <= 3 && !(a2 === 0 && b2 === 0 && y <= h)) at(u + a2, Y2 + y, v + b2, S.LEAVES);
      }
      for (const [u0, v0, u1, v1] of [[0, 0, 5, 0], [10, 0, 15, 0], [0, 15, 5, 15], [10, 15, 15, 15], [0, 0, 0, 5], [0, 10, 0, 15], [15, 0, 15, 5], [15, 10, 15, 15]]) lbox(u0, Y2 + 1, v0, u1, Y2 + 1, v1, S.LEAVES);
      lbox(10, Y2 + 1, 5, 11, Y2 + 1, 5, S.PLANKS);
      lbox(4, Y2 + 1, 10, 5, Y2 + 1, 10, S.PLANKS);
      spawnAt(x0 + 7, z0 + 3);
      pickups.push({ x: x0 + 8, y: Y2 + 1.3, z: z0 + 8, id: SH_MED, every: 25e3 });
    } else if (kind === "ruins") {
      for (let u = 0; u <= 15; u++) for (let v = 0; v <= 15; v++) at(u, Y2, v, r() < 0.5 ? S.GRAVEL : S.COBBLE);
      const mat = pick([S.STONEBRICK, S.COBBLE, S.BRICK]);
      for (let u = 2; u <= 13; u++) for (let v = 2; v <= 13; v++) {
        const wall = u === 2 || u === 13 || v === 2 || v === 13 || u === 8 && v < 10;
        if (!wall) continue;
        const h = Math.max(0, Math.floor(r() * 6) - (r() < 0.25 ? 4 : 0));
        for (let y = 1; y <= h; y++) at(u, Y2 + y, v, r() < 0.15 ? S.COBBLE : mat);
      }
      for (let n = 0; n < 6; n++) {
        const u = ri(3, 12), v = ri(3, 12);
        at(u, Y2 + 1, v, pick([S.COBBLE, S.GRAVEL, S.STONE]));
        if (r() < 0.4) at(u + 1, Y2 + 1, v, S.COBBLE);
      }
      spawnAt(x0 + 5, z0 + 5);
      pickups.push({ x: x0 + 5.5, y: Y2 + 1.3, z: z0 + 10.5, id: SH_NADE, every: 25e3 });
    } else if (kind === "yard") {
      lbox(0, Y2, 0, 15, Y2, 15, S.GRAVEL);
      const cont = (u: number, v: number, alongU: boolean, lvl: number, c: number) => {
        const lu = alongU ? 6 : 3, lv = alongU ? 3 : 6;
        for (let a2 = 0; a2 < lu; a2++) for (let b2 = 0; b2 < lv; b2++) for (let y = 0; y < 3; y++) {
          const shell = a2 === 0 || a2 === lu - 1 || b2 === 0 || b2 === lv - 1 || y === 0 || y === 2;
          const end = alongU ? a2 === 0 || a2 === lu - 1 : b2 === 0 || b2 === lv - 1;
          if (lvl === 0 && end && y < 2 && !(alongU ? b2 === 0 || b2 === lv - 1 : a2 === 0 || a2 === lu - 1) && c % 2 === 0) continue;
          if (shell) at(u + a2, Y2 + 1 + lvl * 3 + y, v + b2, W(c));
        }
      };
      const cs = [4, 5, 10, 11, 8, 14, 13, 9];
      cont(1, 1, true, 0, pick(cs));
      cont(1, 5, true, 0, pick(cs));
      if (r() < 0.6) cont(1, 1, true, 1, pick(cs));
      cont(9, 9, true, 0, pick(cs));
      cont(9, 12, true, 0, pick(cs));
      if (r() < 0.6) cont(9, 12, true, 1, pick(cs));
      cont(11, 1, false, 0, pick(cs));
      cont(2, 10, false, 0, pick(cs));
      spawnAt(x0 + 8, z0 + 7);
      pickups.push({ x: x0 + 7.5, y: Y2 + 1.3, z: z0 + 8.5, id: r() < 0.5 ? SH_SHOTGUN : SH_NADE, every: 3e4 });
    } else {
      lbox(0, Y2, 0, 15, Y2, 15, S.SANDSTONE);
      const cols = [4, 5, 6, 9, 10, 13, 7];
      for (const [u, v] of [[2, 2], [7, 2], [12, 2], [2, 11], [7, 11], [12, 11]]) {
        const c = pick(cols);
        for (const [a2, b2] of [[0, 0], [2, 0], [0, 2], [2, 2]]) for (let y = 1; y <= 3; y++) at(u + a2, Y2 + y, v + b2, S.LOG);
        lbox(u - 0, Y2 + 4, v - 0, u + 2, Y2 + 4, v + 2, W(c));
        lbox(u, Y2 + 1, v + 1, u + 2, Y2 + 1, v + 1, S.PLANKS);
      }
      for (let k = 3; k <= 12; k++) if (k < 6 || k > 9) {
        at(k, Y2 + 1, 7, S.SAND);
        at(k, Y2 + 1, 8, S.SAND);
      }
      spawnAt(x0 + 8, z0 + 6);
      pickups.push({ x: x0 + 7.5, y: Y2 + 1.3, z: z0 + 7.5, id: SH_MED, every: 25e3 });
    }
  }
  const carCols = [4, 10, 0, 3, 6, 8, 5, 1];
  for (let i = 0; i < N2 - 1; i++) for (let j = 0; j < N2; j++) {
    const rx = X0 + PITCH * i + 17, z0 = X0 + PITCH * j;
    for (const [sx, sz, along] of [[rx, z0, "z"], [z0, rx, "x"]] as [number, number, string][]) {
      if (inPlaza(sx + 2, sz + 8) && along === "z") continue;
      if (inPlaza(sx + 8, sz + 2) && along === "x") continue;
      if (r() < 0.75) {
        const st = ri(2, 10), c = pick(carCols);
        for (let k = 0; k < 4; k++) for (let w = 0; w < 2; w++) {
          const x = along === "z" ? sx + w : sx + st + k, z = along === "z" ? sz + st + k : sz + w;
          set(x, Y2 + 1, z, W(c));
          if (k === 1 || k === 2) set(x, Y2 + 2, z, W(3));
        }
      }
      if (r() < 0.5) {
        const st = ri(1, 13);
        for (let k = 0; k < 2; k++) {
          if (along === "z") set(sx + 2, Y2 + 1, sz + st + k, S.SAND);
          else set(sx + st + k, Y2 + 1, sz + 2, S.SAND);
        }
      }
    }
  }
  for (let a2 = 0; a2 < SH_LANES.length; a2++) for (let b2 = 0; b2 < SH_LANES.length - 1; b2++) {
    const lx = SH_LANES[a2], mz = (SH_LANES[b2] + SH_LANES[b2 + 1]) / 2;
    if (inPlaza(lx, mz) && Math.abs(lx) < 6) continue;
    if ((a2 + b2) % 2 === 0) spawns.push({ x: lx, y: Y2 + 1, z: mz, yaw: 0, lane: true });
    else spawns.push({ x: mz, y: Y2 + 1, z: lx, yaw: Math.PI / 2, lane: true });
  }
  for (const [x, z] of [[-65, -65], [65, -65], [-65, 65], [65, 65]]) pickups.push({ x: x + 0.5, y: Y2 + 1.3, z: z + 0.5, id: SH_NADE, every: 3e4 });
  return { spawns, pickups, lanes: SH_LANES };
}


export const shIsGun = (id: number) => !!SH_W[id];
/** grenade fuse */
export const SH_FUSE = 2200;
/** the map as chunk edits (the client builds it itself from the seed - the server only sends the waiting room) */
export function shEdits(seed: number) {
  const out: Record<string, Record<string, number>> = {};
  buildShMap(seed, (x, y, z, id) => {
    const o = (out[`${x >> 4},${z >> 4}`] ??= {}), k = String((y * 16 + (z & 15)) * 16 + (x & 15));
    if (id) o[k] = id; else delete o[k];
  });
  return out;
}
