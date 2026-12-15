import { B } from './blocks';
import { I } from './items';
import { hash3 } from './noise';

/** Villages are generated deterministically from the world seed: one candidate per 96x96 region. */
/** one village candidate per 288x288 block region (~50 % of regions) -> villages are several hundred blocks apart */
export const REGION = 288;
export const VILLAGE_R = 22; // all outer house corners at (19,8) have a solid apron
const SEA_LEVEL = 28;

export interface Village { cx: number; cz: number; y: number; desert: boolean; seed: number }

interface TerrainLike {
  height(x: number, z: number): number;
  desert(x: number, z: number): boolean;
  cold(x: number, z: number): boolean;
}

const cache = new Map<string, Village | null>();

export function villageInRegion(t: TerrainLike, seed: number, rx: number, rz: number): Village | null {
  const key = `${seed}:${rx},${rz}`;
  if (cache.has(key)) return cache.get(key)!;
  let found: Village | null = null;
  if (hash3(rx, rz, 11, seed) < 0.5) {
    for (let k = 0; k < 7 && !found; k++) {
      const cx = rx * REGION + 30 + Math.floor(hash3(rx, rz, 20 + k, seed) * (REGION - 60));
      const cz = rz * REGION + 30 + Math.floor(hash3(rx, rz, 40 + k, seed) * (REGION - 60));
      const hs: number[] = [];
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) hs.push(t.height(cx + dx * 9, cz + dz * 9));
      const sorted = [...hs].sort((a, b) => a - b);
      if (sorted[0] < SEA_LEVEL + 3 || sorted[24] > 50 || sorted[24] - sorted[0] > 4) continue;
      if (t.cold(cx, cz)) continue;
      found = { cx, cz, y: sorted[12], desert: t.desert(cx, cz), seed: (hash3(rx, rz, 99, seed) * 1e9) | 0 };
    }
  }
  if(cache.size>=4096)cache.delete(cache.keys().next().value!);
  cache.set(key, found);
  return found;
}

export function villagesNear(t: TerrainLike, seed: number, x: number, z: number, r: number): Village[] {
  const out: Village[] = [];
  const rx0 = Math.floor((x - r) / REGION), rx1 = Math.floor((x + r) / REGION);
  const rz0 = Math.floor((z - r) / REGION), rz1 = Math.floor((z + r) / REGION);
  for (let rz = rz0; rz <= rz1; rz++)
    for (let rx = rx0; rx <= rx1; rx++) {
      const v = villageInRegion(t, seed, rx, rz);
      if (v && Math.hypot(v.cx - x, v.cz - z) <= r) out.push(v);
    }
  return out;
}

type Set3 = (x: number, y: number, z: number, id: number) => void;

/** Builds every structure of a village through `set` (which clips to the chunk being generated). */
export function paintVillage(v: Village, set: Set3, chest: (x: number, y: number, z: number, seed: number) => void) {
  const { cx, cz, y: H, desert } = v;
  const wall = desert ? B.SANDSTONE : B.PLANKS;
  const post = desert ? B.SANDSTONE : B.LOG;
  const h = (a: number, b: number, c = 0) => hash3(a, b, c + 7, v.seed);

  // Three-wide roads and a paved ring: villagers can walk around the well.
  for(let lane=-1;lane<=1;lane++){
    for(let d=-19;d<=19;d++)set(cx+d,H,cz+lane,lane===0?B.GRAVEL:desert?B.SANDSTONE:B.COBBLE);
    for(let d=-11;d<=11;d++)set(cx+lane,H,cz+d,lane===0?B.GRAVEL:desert?B.SANDSTONE:B.COBBLE);
  }
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
    if(Math.max(Math.abs(a),Math.abs(b))===2)set(cx+a,H,cz+b,Math.abs(a)===Math.abs(b)?B.BRICK:B.COBBLE);
  }
  // Resting places on the farm lane. Keep an unobstructed aisle next to each stall.
  for(const side of [-1,1]){
    const x=cx+side*3,z=cz+side*7;
    for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
      set(x+i,H,z+j,desert?B.SANDSTONE:B.PLANKS);
      set(x+i,H+4,z+j,B.WOOL+(j%2===0?(side===1?9:4):0));
      if(i===side&&Math.abs(j)===2)for(let y=1;y<=3;y++)set(x+i,H+y,z+j,post);
    }
    for(let j=-1;j<=1;j++)set(x,H+1,z+j,j===0?B.TABLE:wall);
    set(x,H+2,z+1,B.TORCH);
    for(const end of [-1,1]){
      set(cx+side*19,H+1,cz+end,post);set(cx+side*19,H+2,cz+end,B.TORCH);
      if(!desert)for(const d of [5,6,8,9,14,16,17]){
        set(cx+side*d,H,cz+end*10,B.GRASS);
        set(cx+side*d,H+1,cz+end*10,h(side*d,end,13)<0.5?B.ROSE:B.DANDELION);
      }
    }
  }

  // ---- well
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dz === 0) { set(cx, H - 1, cz, B.WATER); set(cx, H, cz, B.WATER); continue; }
      set(cx + dx, H, cz + dz, B.COBBLE);
      set(cx + dx, H + 1, cz + dz, B.COBBLE);
      set(cx + dx, H + 4, cz + dz, B.PLANKS);
    }
  set(cx, H + 4, cz, B.PLANKS);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { set(cx + dx, H + 2, cz + dz, B.LOG); set(cx + dx, H + 3, cz + dz, B.LOG); }

  // ---- lamp posts
  for (const [dx, dz] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) {
    set(cx + dx, H + 1, cz + dz, B.LOG); set(cx + dx, H + 2, cz + dz, B.LOG); set(cx + dx, H + 3, cz + dz, B.TORCH);
  }

  // ---- houses along the east / west road
  for (let arm = 0; arm < 2; arm++)
    for (let side = 0; side < 2; side++)
      for (let k = 0; k < 2; k++) {
        const id = arm * 4 + side * 2 + k;
        const forced = k === 0 && (arm === side);
        if (!forced && h(id, 1) > 0.7) continue;
        const dir = arm === 0 ? 1 : -1, s = side === 0 ? 1 : -1;
        const w = k === 1 && h(id, 2) < 0.45 ? 7 : 5;
        const d = 5 + Math.floor(h(id, 3) * 3);
        const u0 = k === 0 ? 7 : 15 + (w === 7 ? 1 : 0);
        const variant = Math.floor(h(id, 4) * 3);
        const map = (u: number, vv: number): [number, number] => [cx + dir * u, cz + s * vv];
        house(map, u0, w, d, variant, H, wall, post, desert, set, chest, v.seed + id);
      }

  // ---- farms on the north / south road
  for (let arm = 0; arm < 2; arm++) {
    const dir = arm === 0 ? 1 : -1;
    if (arm === 1 && h(50, 0) < 0.25) continue;
    const map = (u: number, l: number): [number, number] => [cx + l, cz + dir * u];
    for (let d = 11; d <= 17; d++) for (let l = -4; l <= 4; l++) {
      const [x, z] = map(d, l);
      const inner = d >= 12 && d <= 16 && Math.abs(l) <= 3;
      if(!inner){set(x,H,z,desert?B.SANDSTONE:B.PLANKS);continue;}
      if(l===0 && d===14){set(x,H,z,B.PLANKS);continue;}
      if (l === 0) { set(x, H, z, B.WATER); continue; }
      set(x, H, z, B.FARMLAND_WET);
      set(x, H + 1, z, B.WHEAT + 3 + Math.floor(h(x, z, 5) * 5));
    }
    // fence-like posts with a torch at the corners
    for (const [d, l] of [[11, -4], [11, 4], [17, -4], [17, 4]]) {
      const [x, z] = map(d, l);
      set(x, H + 1, z, B.LOG); set(x, H + 2, z, B.TORCH);
    }
  }
}

function house(
  map: (u: number, v: number) => [number, number], u0: number, w: number, d: number, variant: number, H: number,
  wall: number, post: number, desert: boolean, set: Set3, chest: (x: number, y: number, z: number, seed: number) => void, seed: number,
) {
  const hw = (w - 1) / 2;
  const umin = u0 - hw, umax = u0 + hw, vmin = 2, vmax = 2 + d - 1;
  const P = (u: number, v: number, y: number, id: number) => { const [x, z] = map(u, v); set(x, y, z, id); };
  const stone = variant === 1 ? B.COBBLE : wall;
  const roof = variant === 1 ? B.COBBLE : desert ? B.SANDSTONE : variant === 2 ? B.BRICK : B.PLANKS;
  // path to the door
  P(u0, 1, H, B.GRAVEL);
  for (let u = umin; u <= umax; u++)
    for (let v = vmin; v <= vmax; v++) {
      const edge = u === umin || u === umax || v === vmin || v === vmax;
      const corner = (u === umin || u === umax) && (v === vmin || v === vmax);
      P(u, v, H, B.PLANKS);
      for (let y = H + 1; y <= H + 3; y++) P(u, v, y, edge ? (corner ? post : stone) : B.AIR);
    }
  // door opening (2 high) and windows
  {
    const [ax, az] = map(u0, vmin), [bx, bz] = map(u0, vmin - 1);
    const dx = bx - ax, dz = bz - az;
    const side = dz > 0 ? 2 : dz < 0 ? 3 : dx > 0 ? 0 : 1; // slab on the outer face of the wall
    P(u0, vmin, H + 1, B.DOOR + side); P(u0, vmin, H + 2, B.DOOR + 8 + side);
  }
  /** two-block bed: foot at (u,v), head at (u+du, v+dv) */
  const bed = (u: number, v: number, du: number, dv: number) => {
    const [fx, fz] = map(u, v), [hx, hz] = map(u + du, v + dv);
    const dx = hx - fx, dz = hz - fz;
    const o = dx > 0 ? 0 : dx < 0 ? 1 : dz > 0 ? 2 : 3;
    set(fx, H + 1, fz, B.BED + o); set(hx, H + 1, hz, B.BED + 4 + o);
  };
  P(umin, Math.round((vmin + vmax) / 2), H + 2, B.GLASS); P(umax, Math.round((vmin + vmax) / 2), H + 2, B.GLASS);
  P(u0, vmax, H + 2, B.GLASS);
  if (w === 7) { P(u0 - 2, vmin, H + 2, B.GLASS); P(u0 + 2, vmin, H + 2, B.GLASS); }
  // roof (stepped pyramid)
  for (let k = 0; ; k++) {
    const a = umin + k, b = umax - k, c = vmin + k, e = vmax - k;
    if (a > b || c > e) break;
    for (let u = a; u <= b; u++) for (let v = c; v <= e; v++) P(u, v, H + 4 + k, roof);
  }
  // Lit front steps; a different roof crest marks each workshop.
  P(umin,vmin-1,H+1,post);P(umin,vmin-1,H+2,B.TORCH);
  if(variant===1){
    const top=H+5+Math.min(hw,Math.floor((d-1)/2));
    for(let y=H+4;y<=top;y++)P(umax-1,vmax-1,y,B.BRICK);
  }
  // furniture
  P(umin + 1, vmin + 1, H + 1, B.TORCH);
  if (variant === 0) {
    bed(umin + 2, vmax - 1, -1, 0);
    P(umax - 1, vmax - 1, H + 1, B.TABLE);
    if (w === 7) { bed(umin + 4, vmax - 1, -1, 0); P(umax - 1, vmax - 2, H + 1, B.CHEST); const [x, z] = map(umax - 1, vmax - 2); chest(x, H + 1, z, seed); }
  } else if (variant === 1) {
    P(umin + 1, vmax - 1, H + 1, B.FURNACE);
    P(umax - 1, vmax - 1, H + 1, B.CHEST);
    const [x, z] = map(umax - 1, vmax - 1);
    chest(x, H + 1, z, seed);
    P(umax - 1, vmin + 1, H + 1, B.TABLE);
  } else {
    for (let u = umin + 1; u <= umax - 1; u++) { P(u, vmax - 1, H + 1, B.BOOKSHELF); P(u, vmax - 1, H + 2, B.BOOKSHELF); }
    bed(umin + 2, vmax - 2, -1, 0);
    P(umax - 1, vmin + 1, H + 1, B.TABLE);
    P(umax - 1, vmin + 2, H + 1, B.CHEST);
    const [x, z] = map(umax - 1, vmin + 2);
    chest(x, H + 1, z, seed);
  }
}

/** loot for village chests, deterministic per chest */
export function villageLoot(x: number, y: number, z: number, seed: number): { id: number; count: number }[] {
  const table: [number, number, number][] = [
    [I.BREAD, 1, 3], [I.SEEDS, 2, 6], [I.WHEAT, 2, 5], [I.COAL, 2, 6], [I.IRON_INGOT, 1, 3], [I.APPLE, 1, 3], [B.TORCH, 2, 6],
    [I.GOLD_INGOT, 1, 2], [B.PLANKS, 4, 10], [I.FLINT, 1, 2], [I.FEATHER, 1, 3], [I.ARROW, 3, 9],
  ];
  const out: { id: number; count: number }[] = [];
  const n = 3 + Math.floor(hash3(x, y, z, seed) * 3);
  for (let i = 0; i < n; i++) {
    const [id, lo, hi] = table[Math.floor(hash3(x, y + i, z, seed + 5) * table.length)];
    out.push({ id, count: lo + Math.floor(hash3(x, y + i, z, seed + 9) * (hi - lo + 1)) });
  }
  return out;
}
