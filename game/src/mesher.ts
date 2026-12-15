import { ATLAS_TILES, B, BLOCKS, CORNERS, DIRX, DIRZ, FACES, LIGHT, OPAQUE, T, faceTile, isLava, isTorch, isWater, isWheat, liquidHeight } from './blocks';
import { CH, CS } from './dims';
import type { Chunk, World } from './world';

export interface MeshData {
  pos: Float32Array;
  uv: Float32Array;
  col: Uint8Array;
  idx: Uint32Array | Uint16Array;
}

class Builder {
  pos = new Float32Array(3 * 4096);
  uv = new Float32Array(2 * 4096);
  col = new Uint8Array(3 * 4096);
  idx = new Uint32Array(6 * 1024);
  nv = 0;
  ni = 0;

  private grow(extraV: number) {
    if ((this.nv + extraV) * 3 > this.pos.length) {
      const n = this.pos.length * 2;
      const p = new Float32Array(n); p.set(this.pos); this.pos = p;
      const u = new Float32Array((n / 3) * 2); u.set(this.uv); this.uv = u;
      const c = new Uint8Array(n); c.set(this.col); this.col = c;
    }
    if (this.ni + 12 > this.idx.length) {
      const i = new Uint32Array(this.idx.length * 2); i.set(this.idx); this.idx = i;
    }
  }

  vert(x: number, y: number, z: number, u: number, v: number, r: number, g: number, b: number) {
    this.grow(1);
    const i = this.nv++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b;
  }

  quad(a: number, b: number, c: number, d: number, flip: boolean, both = false) {
    this.grow(0);
    const o = this.nv - 4;
    const I = this.idx;
    let n = this.ni;
    if (!flip) { I[n++] = o + a; I[n++] = o + b; I[n++] = o + c; I[n++] = o + a; I[n++] = o + c; I[n++] = o + d; }
    else { I[n++] = o + b; I[n++] = o + c; I[n++] = o + d; I[n++] = o + b; I[n++] = o + d; I[n++] = o + a; }
    if (both) { I[n++] = o + c; I[n++] = o + b; I[n++] = o + a; I[n++] = o + d; I[n++] = o + c; I[n++] = o + a; }
    this.ni = n;
  }

  finish(): MeshData | null {
    if (this.nv === 0) return null;
    const idx = this.nv <= 65535 ? Uint16Array.from(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni);
    const out = {
      pos: this.pos.slice(0, this.nv * 3),
      uv: this.uv.slice(0, this.nv * 2),
      col: this.col.slice(0, this.nv * 3),
      idx,
    };
    this.reset();
    return out;
  }
  reset() {
    this.nv = this.ni = 0;
    // a huge chunk once must not keep megabytes forever
    if (this.pos.length > 3 * 65536) { this.pos = new Float32Array(3 * 4096); this.uv = new Float32Array(2 * 4096); this.col = new Uint8Array(3 * 4096); this.idx = new Uint32Array(6 * 1024); }
  }
  /** 1.1.2: an axis box (block units inside the cell at ox,y,oz) with the tile mapped like Minecraft (pixel = pixel); skips faces hidden by opaque neighbours */
  box(ox: number, y: number, oz: number, b: readonly number[], tile: number, sk: number, bl: number, hidden: (f: number) => boolean, lean?: [number, number, number, number]) {
    const tu0 = (tile % ATLAS_TILES) * TS, tv0 = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * TS;
    const [bx0, by0, bz0, bx1, by1, bz1] = b;
    for (let f = 0; f < 6; f++) {
      if (hidden(f)) continue;
      const fd = FACES[f];
      for (let c = 0; c < 4; c++) {
        const cd = CORNERS[f][c];
        let px = cd.p[0] ? bx1 : bx0, py = cd.p[1] ? by1 : by0, pz = cd.p[2] ? bz1 : bz0;
        let a: number, bb: number;
        if (f === 2 || f === 3) { a = px; bb = pz; }
        else { const ax = fd.r[0] !== 0 ? 0 : 2; const pv = ax === 0 ? px : pz; a = fd.r[ax] > 0 ? pv : 1 - pv; bb = py; }
        if (lean) { const k = (py - by0) / (by1 - by0 || 1); px += lean[0] * (1 - k) + lean[2] * k; pz += lean[1] * (1 - k) + lean[3] * k; }
        this.vert(ox + px, y + py, oz + pz, tu0 + EPS + Math.min(1, Math.max(0, a)) * (TS - 2 * EPS), tv0 + EPS + Math.min(1, Math.max(0, bb)) * (TS - 2 * EPS), sk, bl, (fd.shade * 255 + 0.5) | 0);
      }
      this.quad(0, 1, 2, 3, false);
    }
  }
}

/** Padding around the chunk so block light (max 10) can flow in from neighbours. */
export const PAD = 9;
const PW = CS + 2 * PAD;
const pad = new Uint8Array(PW * PW * CH);
const blight = new Uint8Array(PW * PW * CH);
const skyTop = new Int16Array(PW * PW);
const queue = new Int32Array(PW * PW * CH);
const AO = [0.5, 0.68, 0.84, 1.0];
const TS = 1 / ATLAS_TILES;
const EPS = 0.0006;
const LMAX = 10;
const DIRS = [1, -1, PW, -PW, PW * PW, -PW * PW];
/** builders are reused between chunks (no new megabyte buffers for every remesh) */
const BS = new Builder(), BW = new Builder(), BC = new Builder();
const P16 = 1 / 16;

/** solid = fully opaque blocks (no alpha test: much faster on phone GPUs), cut = leaves / glass / plants / torches (alpha test), water = translucent */
export function meshChunk(world: World, chunk: Chunk): { solid: MeshData | null; water: MeshData | null; cut: MeshData | null } {
  const cache: (Chunk | undefined)[] = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) cache.push(world.getChunk(chunk.cx + dx, chunk.cz + dz));
  const emit: number[] = [];
  for (let pz = 0; pz < PW; pz++) {
    for (let px = 0; px < PW; px++) {
      const lx = px - PAD, lz = pz - PAD;
      const dx = lx < 0 ? 0 : lx >= CS ? 2 : 1;
      const dz = lz < 0 ? 0 : lz >= CS ? 2 : 1;
      const c = cache[dz * 3 + dx];
      const bx = lx & 15, bz = lz & 15;
      let top = -1;
      if (c) {
        const b = c.blocks;
        for (let y = 0; y < CH; y++) {
          const id = b[(y * CS + bz) * CS + bx];
          const pi = (y * PW + pz) * PW + px;
          pad[pi] = id;
          if (id) {
            if (OPAQUE[id]) top = y;
            if (LIGHT[id]) emit.push(pi);
          }
        }
      } else {
        for (let y = 0; y < CH; y++) pad[(y * PW + pz) * PW + px] = 0;
      }
      skyTop[pz * PW + px] = top;
    }
  }

  // block light flood fill
  const hasBL = emit.length > 0;
  if (hasBL) {
    blight.fill(0);
    let qh = 0, qt = 0;
    for (const pi of emit) {
      blight[pi] = LIGHT[pad[pi]];
      queue[qt++] = pi;
    }
    while (qh < qt) {
      const i = queue[qh++];
      const l = blight[i] - 1;
      if (l <= 0) continue;
      const x = i % PW, z = ((i / PW) | 0) % PW, y = (i / (PW * PW)) | 0;
      for (let d = 0; d < 6; d++) {
        if ((d === 0 && x === PW - 1) || (d === 1 && x === 0) || (d === 2 && z === PW - 1) || (d === 3 && z === 0) || (d === 4 && y === CH - 1) || (d === 5 && y === 0)) continue;
        const ni = i + DIRS[d];
        if (blight[ni] < l && !OPAQUE[pad[ni]]) {
          blight[ni] = l;
          queue[qt++] = ni;
        }
      }
    }
  }

  const solid = BS, water = BW, cut = BC;
  solid.reset(); water.reset(); cut.reset();
  const fx: number[] = [];
  const wx0 = chunk.cx * CS, wz0 = chunk.cz * CS;

  const get = (x: number, y: number, z: number): number => (y < 0 ? B.STONE : y >= CH ? B.AIR : pad[(y * PW + z) * PW + x]);
  const sky = (x: number, y: number, z: number): number => (y >= CH || y > skyTop[z * PW + x] ? 1 : 0);
  const blk = (x: number, y: number, z: number): number => (hasBL && y >= 0 && y < CH ? blight[(y * PW + z) * PW + x] / LMAX : 0);

  for (let y = 1; y < CH; y++) {
    for (let z = PAD; z < PAD + CS; z++) {
      for (let x = PAD; x < PAD + CS; x++) {
        const id = pad[(y * PW + z) * PW + x];
        if (id === B.AIR) continue;
        const info = BLOCKS[id];
        if (!info) continue; // unknown block from a newer version: skip it instead of breaking the whole chunk
        const ox = x - PAD, oz = z - PAD;

        if (id === B.DISCO) fx.push(1, wx0 + ox, y, wz0 + oz);
        else if (id === B.DFLOOR && !OPAQUE[get(x, y + 1, z)]) fx.push(2, wx0 + ox, y + 1, wz0 + oz);
        if (info.shape === 'none') continue;
        if (isTorch(id)) {
          // 1.1.2: a real 3D torch: a 2x2 stick (leaning out of the wall for wall torches), a glowing tip and a flame
          const wall = id >= B.TORCH_WALL && id < B.TORCH_WALL + 4 ? id - B.TORCH_WALL : -1;
          const s = sky(x, y, z) * 255;
          const bsx = wall >= 0 ? DIRX[wall] * 0.4 : 0, bsz = wall >= 0 ? DIRZ[wall] * 0.4 : 0;
          const tsx = wall >= 0 ? DIRX[wall] * 0.17 : 0, tsz = wall >= 0 ? DIRZ[wall] * 0.17 : 0;
          const y0 = wall >= 0 ? 0.2 : 0, y1 = y0 + 10 * P16;
          // stick: tile columns 7-8, rows 5..15 (the tip = the 2 glowing rows)
          const tile = T.torch, tu0 = (tile % ATLAS_TILES) * TS, tv0 = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * TS;
          const U0 = tu0 + 7 * P16 * TS + EPS, U1 = tu0 + 9 * P16 * TS - EPS;
          const V = (row: number) => tv0 + (1 - row * P16) * TS;
          const h = P16;
          const cxx = 0.5, czz = 0.5;
          for (let f = 0; f < 6; f++) {
            if (f === 3) continue;
            const fd = FACES[f];
            for (let c = 0; c < 4; c++) {
              const cd = CORNERS[f][c];
              const t = f === 2 ? 1 : cd.p[1];
              const px = cxx + (cd.p[0] ? h : -h) + bsx * (1 - t) + tsx * t, pz = czz + (cd.p[2] ? h : -h) + bsz * (1 - t) + tsz * t;
              const py = y0 + (y1 - y0) * t;
              let u: number, v: number;
              if (f === 2) { u = cd.p[0] ? U1 : U0; v = cd.p[2] ? V(5) - EPS : V(7) + EPS; }
              else { const ax = fd.r[0] !== 0 ? 0 : 2; const pv = cd.p[ax]; u = (fd.r[ax] > 0 ? pv : 1 - pv) ? U1 : U0; v = t ? V(5) - EPS : V(15.9); }
              cut.vert(ox + px, y + py, oz + pz, u, v, s, 255, (fd.shade * 255 + 0.5) | 0);
            }
            cut.quad(0, 1, 2, 3, false);
          }
          // flame: two crossed quads above the tip (tile torch_flame, columns 5..11, rows 9..16)
          const ft = T.torch_flame, fu0 = (ft % ATLAS_TILES) * TS, fv0 = 1 - (Math.floor(ft / ATLAS_TILES) + 1) * TS;
          const fu = (col: number) => fu0 + col * P16 * TS, fvb = fv0 + EPS, fvt = fv0 + 7 * P16 * TS;
          const fx0 = cxx + tsx, fz0 = czz + tsz, fy0 = y + y1 - 0.5 * P16, fy1 = fy0 + 7 * P16, w = 3 * P16;
          for (const [dx, dz] of [[1, 0], [0, 1]]) {
            cut.vert(ox + fx0 - dx * w, fy0, oz + fz0 - dz * w, fu(5) + EPS, fvb, s, 255, 255);
            cut.vert(ox + fx0 + dx * w, fy0, oz + fz0 + dz * w, fu(11) - EPS, fvb, s, 255, 255);
            cut.vert(ox + fx0 + dx * w, fy1, oz + fz0 + dz * w, fu(11) - EPS, fvt, s, 255, 255);
            cut.vert(ox + fx0 - dx * w, fy1, oz + fz0 - dz * w, fu(5) + EPS, fvt, s, 255, 255);
            cut.quad(0, 1, 2, 3, false, true);
          }
          fx.push(0, wx0 + ox + fx0, y + y1 + 2.5 * P16, wz0 + oz + fz0);
          continue;
        }
        if (info.shape === 'parts' && info.parts) {
          // 1.1.2 furniture: lit by the light of its own cell
          const sk = (sky(x, y, z) * 255 + 0.5) | 0, bl0 = (blk(x, y, z) * 255 + 0.5) | 0;
          for (const pt of info.parts) {
            const b = pt.b;
            const bb = [b[0] * P16, b[1] * P16, b[2] * P16, b[3] * P16, b[4] * P16, b[5] * P16];
            cut.box(ox, y, oz, bb, pt.t, sk, pt.e ? 255 : bl0, (f) => {
              const bound = f === 0 ? b[3] >= 16 : f === 1 ? b[0] <= 0 : f === 2 ? b[4] >= 16 : f === 3 ? b[1] <= 0 : f === 4 ? b[5] >= 16 : b[2] <= 0;
              return bound && !!OPAQUE[get(x + FACES[f].n[0], y + FACES[f].n[1], z + FACES[f].n[2])];
            });
          }
          continue;
        }
        if (info.shape === 'cross') {
          const tile = info.tiles[2];
          const u0 = (tile % ATLAS_TILES) * TS + EPS, u1 = u0 + TS - 2 * EPS;
          const v0 = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * TS + EPS, v1 = v0 + TS - 2 * EPS;
          const s = sky(x, y, z) * 255, bl = info.light ? 255 : blk(x, y, z) * 255, sh = 235;
          const a = 0.06, b = 0.94;
          const yo = isWheat(id) ? y - 0.0625 : y;
          // wall torch: base against the wall, leaning out of it
          const wall = id >= B.TORCH_WALL && id < B.TORCH_WALL + 4 ? id - B.TORCH_WALL : -1;
          const bsx = wall >= 0 ? DIRX[wall] * 0.36 : 0, bsz = wall >= 0 ? DIRZ[wall] * 0.36 : 0;
          const tsx = wall >= 0 ? DIRX[wall] * 0.12 : 0, tsz = wall >= 0 ? DIRZ[wall] * 0.12 : 0;
          const y0 = wall >= 0 ? yo + 0.18 : yo, y1 = wall >= 0 ? yo + 1.0 : yo + 0.95;
          const planes = isWheat(id) ? [[0.25, 0.02, 0.25, 0.98], [0.75, 0.02, 0.75, 0.98], [0.02, 0.25, 0.98, 0.25], [0.02, 0.75, 0.98, 0.75]] : [[a, a, b, b], [a, b, b, a]];
          for (const [x0, z0, x1, z1] of planes) {
            cut.vert(ox + x0 + bsx, y0, oz + z0 + bsz, u0, v0, s, bl, sh);
            cut.vert(ox + x1 + bsx, y0, oz + z1 + bsz, u1, v0, s, bl, sh);
            cut.vert(ox + x1 + tsx, y1, oz + z1 + tsz, u1, v1, s, bl, sh);
            cut.vert(ox + x0 + tsx, y1, oz + z0 + tsz, u0, v1, s, bl, sh);
            cut.quad(0, 1, 2, 3, false, true);
          }
          continue;
        }

        if (info.shape === 'box' && info.box && info.faceTiles) {
          const [bx0, by0, bz0, bx1, by1, bz1] = info.box;
          for (let f = 0; f < 6; f++) {
            const fd = FACES[f];
            const bound = f === 0 ? bx1 >= 1 : f === 1 ? bx0 <= 0 : f === 2 ? by1 >= 1 : f === 3 ? by0 <= 0 : f === 4 ? bz1 >= 1 : bz0 <= 0;
            const nx = x + fd.n[0], ny = y + fd.n[1], nz = z + fd.n[2];
            if (bound && OPAQUE[get(nx, ny, nz)]) continue;
            const lo = OPAQUE[get(nx, ny, nz)] ? [x, y, z] : [nx, ny, nz];
            const sk = sky(lo[0], lo[1], lo[2]), bl = blk(lo[0], lo[1], lo[2]);
            const ft = info.faceTiles[f];
            const tu0 = (ft.tile % ATLAS_TILES) * TS;
            const tv0 = 1 - (Math.floor(ft.tile / ATLAS_TILES) + 1) * TS;
            const xf = ft.xf ?? 0;
            for (let c = 0; c < 4; c++) {
              const cd = CORNERS[f][c];
              const px = cd.p[0] ? bx1 : bx0, py = cd.p[1] ? by1 : by0, pz = cd.p[2] ? bz1 : bz0;
              let a: number, b: number;
              if (f === 2 || f === 3) { a = px; b = pz; }
              else {
                const ax = fd.r[0] !== 0 ? 0 : 2;
                const pv = ax === 0 ? px : pz;
                a = fd.r[ax] > 0 ? pv : 1 - pv;
                b = py;
              }
              let ua = a, ub = b;
              if (xf === 1) ua = 1 - a;
              else if (xf === 2) { ua = b; ub = a; }
              else if (xf === 3) { ua = 1 - b; ub = a; }
              cut.vert(ox + px, y + py, oz + pz, tu0 + EPS + ua * (TS - 2 * EPS), tv0 + EPS + ub * (TS - 2 * EPS), (sk * 255 + 0.5) | 0, (bl * 255 + 0.5) | 0, (fd.shade * 255 + 0.5) | 0);
            }
            cut.quad(0, 1, 2, 3, false);
          }
          continue;
        }

        const liquid = info.liquid;
        const wat = isWater(id);
        const bld = wat ? water : info.opaque || liquid ? solid : cut;
        const opaque = info.opaque;
        const kindOf = (v: number) => (isWater(v) ? 1 : isLava(v) ? 2 : 0);
        const kind = liquid ? kindOf(id) : 0;
        /** surface height of a liquid cell (1 when the same liquid is above it) */
        const lh = (xx: number, yy: number, zz: number, v: number) => (kindOf(get(xx, yy + 1, zz)) === kindOf(v) ? 1 : liquidHeight(v));
        const myH = liquid ? lh(x, y, z, id) : 1;
        const lowTop = liquid && myH < 1;
        const hgt = info.height ?? 1;

        for (let f = 0; f < 6; f++) {
          const fd = FACES[f];
          const nid = get(x + fd.n[0], y + fd.n[1], z + fd.n[2]);
          let floorY = 0;
          if (opaque) {
            if (OPAQUE[nid]) continue;
          } else if (liquid) {
            if (OPAQUE[nid]) continue;
            if (kindOf(nid) === kind) {
              if (f === 2 || f === 3) continue;
              const nh = lh(x + fd.n[0], y, z + fd.n[2], nid);
              if (nh >= myH) continue;
              floorY = nh; // only the part above the lower neighbour is visible
            }
          } else if (nid === id || OPAQUE[nid]) continue;

          const tile = faceTile(id, f);
          const tu0 = (tile % ATLAS_TILES) * TS;
          const tv0 = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * TS;
          const corners = CORNERS[f];
          const br = [0, 0, 0, 0];
          for (let c = 0; c < 4; c++) {
            const cd = corners[c];
            let sh = fd.shade;
            let sk: number, bl: number;
            if (opaque) {
              const a = cd.a;
              const s1 = OPAQUE[get(x + a[1][0], y + a[1][1], z + a[1][2])];
              const s2 = OPAQUE[get(x + a[2][0], y + a[2][1], z + a[2][2])];
              const cr = OPAQUE[get(x + a[3][0], y + a[3][1], z + a[3][2])];
              const ao = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
              let ss = sky(x + a[0][0], y + a[0][1], z + a[0][2]);
              let bb = blk(x + a[0][0], y + a[0][1], z + a[0][2]);
              let ln = 1;
              if (!s1) { ss += sky(x + a[1][0], y + a[1][1], z + a[1][2]); bb += blk(x + a[1][0], y + a[1][1], z + a[1][2]); ln++; }
              if (!s2) { ss += sky(x + a[2][0], y + a[2][1], z + a[2][2]); bb += blk(x + a[2][0], y + a[2][1], z + a[2][2]); ln++; }
              if (!cr) { ss += sky(x + a[3][0], y + a[3][1], z + a[3][2]); bb += blk(x + a[3][0], y + a[3][1], z + a[3][2]); ln++; }
              sh *= AO[ao];
              sk = ss / ln; bl = bb / ln;
            } else {
              sk = sky(x + fd.n[0], y + fd.n[1], z + fd.n[2]);
              bl = blk(x + fd.n[0], y + fd.n[1], z + fd.n[2]);
            }
            if (info.light && liquid) { bl = 1; sh = Math.max(sh, 0.9); }
            br[c] = sh * Math.max(sk, bl * 0.9);
            let py = cd.p[1];
            if (lowTop && py === 1) py = myH;
            if (floorY > 0 && py === 0) py = floorY;
            let vv = cd.uv[1];
            if (hgt < 1) {
              if (py === 1) py = hgt;
              if (f !== 2 && f !== 3) vv = 1 - hgt + vv * hgt;
            }
            bld.vert(
              ox + cd.p[0], y + py, oz + cd.p[2],
              tu0 + EPS + cd.uv[0] * (TS - 2 * EPS),
              tv0 + EPS + vv * (TS - 2 * EPS),
              (sk * 255 + 0.5) | 0, (bl * 255 + 0.5) | 0, (sh * 255 + 0.5) | 0,
            );
          }
          bld.quad(0, 1, 2, 3, br[0] + br[2] < br[1] + br[3]);
        }
      }
    }
  }

  chunk.fx = fx;
  return { solid: solid.finish(), water: water.finish(), cut: cut.finish() };
}

/** Unit cube geometry data (grey shaded) for held blocks. Centered on origin. */
export function cubeData(id: number): MeshData {
  const b = new Builder();
  for (let f = 0; f < 6; f++) {
    const fd = FACES[f];
    const tile = faceTile(id, f);
    const tu0 = (tile % ATLAS_TILES) * TS;
    const tv0 = 1 - (Math.floor(tile / ATLAS_TILES) + 1) * TS;
    const v255 = (fd.shade * 255) | 0;
    for (let c = 0; c < 4; c++) {
      const cd = CORNERS[f][c];
      b.vert(cd.p[0] - 0.5, cd.p[1] - 0.5, cd.p[2] - 0.5, tu0 + EPS + cd.uv[0] * (TS - 2 * EPS), tv0 + EPS + cd.uv[1] * (TS - 2 * EPS), v255, v255, v255);
    }
    b.quad(0, 1, 2, 3, false);
  }
  return b.finish()!;
}
