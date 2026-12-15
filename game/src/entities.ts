import * as THREE from 'three';
import { B, isLava, isWater } from './blocks';
import { itemGeometry } from './icons';
import type { World } from './world';

interface Drop {
  id: number; count: number; dmg?: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; mesh: THREE.Mesh; sprite: boolean;
  /** multiplayer: network id (set when the drop has been announced) and pending pickup request time */
  nid?: string; pend?: number;
}

/** multiplayer hooks for dropped items */
export interface DropNet {
  pid: string;
  now: () => number;
  add: (d: { n: string; id: number; c: number; dm?: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number }) => void;
  take: (nid: string) => void;
  room: (id: number) => number;
}

/** Dropped items lying in the world that get picked up when the player walks over them. */
/** seconds a dropped item lies on the ground before it disappears (Minecraft: 5 minutes) */
export const DROP_LIFE = 300;

export class DropManager {
  drops: Drop[] = [];
  private group = new THREE.Group();
  readonly mat: THREE.MeshBasicMaterial;
  net: DropNet | null = null;
  /** 1.0.7: BedWars / SkyWars / Lava - items that fall below this height are lost in the void */
  voidY = -10;
  private seq = 0;
  private pickFn: ((id: number, count: number, dmg?: number) => number) | null = null;
  private pickedFn: (() => void) | null = null;

  constructor(scene: THREE.Scene, atlas: THREE.Texture) {
    this.mat = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
    scene.add(this.group);
  }

  clear() { for (const d of this.drops) this.group.remove(d.mesh); this.drops = []; }

  /** an item dropped by another player (or restored from the server) */
  spawnRemote(m: { n: string; id: number; c: number; dm?: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number }, still = false) {
    if (this.drops.some((d) => d.nid === m.n)) return;
    this.spawn(m.id, m.c, m.x, m.y, m.z, m.dm, false, m.n);
    const d = this.drops[this.drops.length - 1];
    if (!d) return;
    d.vx = still ? 0 : m.vx; d.vy = still ? 0 : m.vy; d.vz = still ? 0 : m.vz;
    // keep the real age so an item disappears for everybody at the same time (5 minutes)
    d.age = still ? Math.max(1, Number.isFinite(m.a) ? m.a : 1) : m.a;
  }

  removeNet(nid: string) {
    const i = this.drops.findIndex((d) => d.nid === nid);
    if (i >= 0) this.remove(i);
  }

  /** the server answered our pickup request */
  grant(nid: string, ok: boolean) {
    const i = this.drops.findIndex((d) => d.nid === nid);
    if (i < 0) return;
    const d = this.drops[i];
    if (!ok || !this.pickFn) { this.remove(i); return; }
    const left = this.pickFn(d.id, d.count, d.dmg);
    if (left < d.count) this.pickedFn?.();
    this.remove(i);
    if (left > 0) { this.spawn(d.id, left, d.x, d.y, d.z, d.dmg, false); const n = this.drops[this.drops.length - 1]; if (n) n.age = -3; }
  }

  private announce(d: Drop) {
    if (!this.net) return;
    d.nid = `${this.net.pid}.${++this.seq}.${Math.floor(this.net.now()).toString(36)}`;
    this.net.add({ n: d.nid, id: d.id, c: d.count, ...(d.dmg ? { dm: d.dmg } : {}), x: +d.x.toFixed(2), y: +d.y.toFixed(2), z: +d.z.toFixed(2), vx: +d.vx.toFixed(2), vy: +d.vy.toFixed(2), vz: +d.vz.toFixed(2), a: +d.age.toFixed(2) });
  }

  spawn(id: number, count: number, x: number, y: number, z: number, dmg?: number, toss = true, nid?: string) {
    if (count <= 0) return;
    const { geo, sprite } = itemGeometry(id);
    const mesh = new THREE.Mesh(geo, this.mat);
    mesh.scale.setScalar(sprite ? 0.45 : 0.26);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    const a = Math.random() * Math.PI * 2, s = toss ? 1 + Math.random() * 1.5 : 0;
    this.drops.push({ id, count, dmg, x, y, z, vx: Math.cos(a) * s, vy: toss ? 4 + Math.random() * 1.5 : 0, vz: Math.sin(a) * s, age: toss ? 0 : 1, mesh, sprite, nid });
    if (this.drops.length > 260) { const o = this.drops.shift()!; this.group.remove(o.mesh); }
  }

  update(dt: number, world: World, px: number, py: number, pz: number, canPick: boolean, pickup: (id: number, count: number, dmg?: number) => number, onPick: () => void) {
    this.pickFn = pickup; this.pickedFn = onPick;
    if (this.net) for (const d of this.drops) if (!d.nid) this.announce(d);
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      const here = world.getBlock(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z));
      if (here >= 0) {
        if (isLava(here)) { this.remove(i); continue; }
        const inWater = isWater(here);
        d.vy -= (inWater ? 3 : 22) * dt;
        if (inWater) { d.vy *= 0.9; d.vx *= 0.95; d.vz *= 0.95; if (d.vy < -1.2) d.vy = -1.2; }
        // move with simple collision
        let nx = d.x + d.vx * dt;
        if (world.isSolid(Math.floor(nx), Math.floor(d.y + 0.1), Math.floor(d.z))) { nx = d.x; d.vx *= -0.3; }
        d.x = nx;
        let nz = d.z + d.vz * dt;
        if (world.isSolid(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(nz))) { nz = d.z; d.vz *= -0.3; }
        d.z = nz;
        let ny = d.y + d.vy * dt;
        if (d.vy > 0) {
          // rising: stop under the ceiling (item is ~0.3 tall), never pop into the block above
          if (world.isSolid(Math.floor(d.x), Math.floor(ny + 0.3), Math.floor(d.z))) { ny = Math.floor(ny + 0.3) - 0.31; if (ny < d.y) ny = d.y; d.vy = 0; }
        } else if (world.isSolid(Math.floor(d.x), Math.floor(ny), Math.floor(d.z))) {
          ny = Math.floor(ny) + 1;
          d.vy = 0;
          d.vx *= 0.8; d.vz *= 0.8;
        }
        d.y = ny;
        // stuck inside a block (e.g. one was placed on it): slide out sideways / down, up only as a last resort
        if (world.isSolid(Math.floor(d.x), Math.floor(d.y + 0.05), Math.floor(d.z))) {
          const bx = Math.floor(d.x), by = Math.floor(d.y + 0.05), bz = Math.floor(d.z);
          const free = (x: number, y: number, z: number) => !world.isSolid(x, y, z);
          const opts: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]];
          for (const [ox, oy, oz] of opts) {
            if (free(bx + ox, by + oy, bz + oz)) {
              d.x += ox * dt * 3; d.z += oz * dt * 3; d.y += oy * dt * 3;
              break;
            }
          }
        }
      }
      if (d.age > DROP_LIFE || d.y < this.voidY) { this.remove(i); continue; }
      // blink during the last 10 seconds before disappearing
      d.mesh.visible = d.age < DROP_LIFE - 10 || Math.floor(d.age * 6) % 2 === 0;
      // pickup
      if (canPick && d.age > 0.7) {
        const dx = px - d.x, dy = py + 0.8 - d.y, dz = pz - d.z;
        const dist2 = dx * dx + dy * dy + dz * dz;
        if (dist2 < 2.0 * 2.0) {
          if (dist2 < 0.9 * 0.9 && this.net) {
            // online: the server decides who gets the item
            const nowT = performance.now();
            if (d.nid && (!d.pend || nowT - d.pend > 2500) && this.net.room(d.id) > 0) { d.pend = nowT; this.net.take(d.nid); }
          } else if (dist2 < 0.9 * 0.9) {
            const left = pickup(d.id, d.count, d.dmg);
            if (left < d.count) { onPick(); }
            if (left <= 0) { this.remove(i); continue; }
            d.count = left;
          } else {
            const k = dt * 9 / Math.sqrt(dist2);
            d.x += dx * k; d.y += dy * k * 0.6; d.z += dz * k;
          }
        }
      }
      const bob = Math.sin(d.age * 2.6) * 0.06;
      d.mesh.position.set(d.x, d.y + (d.sprite ? 0.28 : 0.2) + bob, d.z);
      d.mesh.rotation.y = d.age * 1.6;
    }
  }

  private remove(i: number) {
    this.group.remove(this.drops[i].mesh);
    this.drops.splice(i, 1);
  }
}

interface Tnt { x: number; y: number; z: number; fuse: number; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; remote: boolean }

/** Primed TNT blocks counting down. */
export class TntManager {
  list: Tnt[] = [];
  private group = new THREE.Group();
  private blast: THREE.Mesh;
  private blastT = 0;
  /** multiplayer: called when a block is primed on this machine */
  onIgnite: ((x: number, y: number, z: number, fuse: number) => void) | null = null;

  constructor(scene: THREE.Scene, private atlas: THREE.Texture) {
    scene.add(this.group);
    this.blast = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0.8, depthWrite: false, fog: false }),
    );
    this.blast.visible = false;
    scene.add(this.blast);
  }

  clear() { for (const t of this.list) this.group.remove(t.mesh); this.list = []; this.blast.visible = false; }

  ignite(x: number, y: number, z: number, fuse = 3, remote = false) {
    const { geo } = itemGeometry(B.TNT);
    const mat = new THREE.MeshBasicMaterial({ map: this.atlas, vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.group.add(mesh);
    this.list.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, fuse, mesh, mat, remote });
    if (!remote) this.onIgnite?.(x, y, z, fuse);
  }

  showBlast(x: number, y: number, z: number, r: number) {
    this.blast.position.set(x, y, z);
    this.blast.scale.setScalar(r);
    this.blastT = 0.45;
    this.blast.visible = true;
  }

  update(dt: number, boom: (x: number, y: number, z: number) => void) {
    if (this.blastT > 0) {
      this.blastT -= dt;
      const m = this.blast.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, this.blastT / 0.45) * 0.8;
      this.blast.scale.multiplyScalar(1 + dt * 2.2);
      if (this.blastT <= 0) this.blast.visible = false;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const t = this.list[i];
      t.fuse -= dt;
      const flash = Math.floor(t.fuse * 5) % 2 === 0;
      t.mat.color.setScalar(flash ? 2.2 : 1);
      const s = 1 + Math.max(0, 0.9 - t.fuse) * 0.12;
      t.mesh.scale.setScalar(s);
      if (t.fuse <= 0) {
        this.group.remove(t.mesh);
        this.list.splice(i, 1);
        if (!t.remote) boom(t.x, t.y, t.z);
      }
    }
  }
}

// ---------------------------------------------------------------- arrows
export interface Arrow {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  fromPlayer: boolean; dmg: number; stuck: number; age: number; mesh: THREE.Mesh;
  /** shot by another player: only flies and sticks, the shooter's machine resolves the hits */
  visual: boolean;
}

export class ArrowManager {
  list: Arrow[] = [];
  private group = new THREE.Group();
  private geo: THREE.BufferGeometry;
  private mat = new THREE.MeshBasicMaterial({ color: 0xd8c9a0 });
  private tipMat = new THREE.MeshBasicMaterial({ color: 0x8a8a92 });

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.geo = new THREE.BoxGeometry(0.05, 0.05, 0.75);
  }

  clear() { for (const a of this.list) this.group.remove(a.mesh); this.list = []; }

  /** multiplayer: called for every arrow shot on this machine */
  onShoot: ((x: number, y: number, z: number, vx: number, vy: number, vz: number, fromPlayer: boolean, dmg: number) => void) | null = null;

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, fromPlayer: boolean, dmg: number, remote = false) {
    const mesh = new THREE.Mesh(this.geo, this.mat);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), this.tipMat);
    tip.position.z = 0.4;
    mesh.add(tip);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.list.push({ x, y, z, vx, vy, vz, fromPlayer, dmg, stuck: -1, age: 0, mesh, visual: remote && fromPlayer });
    if (!remote) this.onShoot?.(x, y, z, vx, vy, vz, fromPlayer, dmg);
    if (this.list.length > 80) { const o = this.list.shift()!; this.group.remove(o.mesh); }
  }

  update(
    dt: number, world: World, mobs: import('./mobs').MobManager,
    player: { x: number; y: number; z: number; alive: boolean },
    hit: { mob: (m: import('./mobs').Mob, a: Arrow) => void; player: (a: Arrow) => void; block: (x: number, y: number, z: number) => void },
  ) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      a.age += dt;
      if (a.stuck >= 0) {
        a.stuck += dt;
        if (a.stuck > 6) { this.group.remove(a.mesh); this.list.splice(i, 1); }
        continue;
      }
      a.vy -= 20 * dt;
      const sp = Math.hypot(a.vx, a.vy, a.vz);
      const steps = Math.max(1, Math.ceil((sp * dt) / 0.25));
      const sdt = dt / steps;
      let dead = false;
      for (let s = 0; s < steps && !dead; s++) {
        const nx = a.x + a.vx * sdt, ny = a.y + a.vy * sdt, nz = a.z + a.vz * sdt;
        const bid = world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz));
        if (bid < 0) { dead = true; this.group.remove(a.mesh); this.list.splice(i, 1); break; }
        if (world.isSolid(Math.floor(nx), Math.floor(ny), Math.floor(nz))) {
          a.stuck = 0; a.vx = a.vy = a.vz = 0;
          hit.block(Math.floor(nx), Math.floor(ny), Math.floor(nz));
          break;
        }
        a.x = nx; a.y = ny; a.z = nz;
        if (a.fromPlayer) {
          if (!a.visual) for (const m of mobs.mobs) {
            if (m.dead > 0 || m.gone) continue;
            const hw = m.spec.hw + 0.15;
            if (Math.abs(a.x - m.x) < hw && Math.abs(a.z - m.z) < hw && a.y > m.y - 0.1 && a.y < m.y + m.spec.h + 0.1) {
              hit.mob(m, a);
              dead = true;
              break;
            }
          }
        } else if (player.alive && Math.abs(a.x - player.x) < 0.45 && Math.abs(a.z - player.z) < 0.45 && a.y > player.y && a.y < player.y + 1.85) {
          hit.player(a);
          dead = true;
        }
        if (dead) { this.group.remove(a.mesh); this.list.splice(i, 1); }
      }
      if (dead) continue;
      if (a.age > 12 || a.y < -10) { this.group.remove(a.mesh); this.list.splice(i, 1); continue; }
      a.mesh.position.set(a.x, a.y, a.z);
      if (a.stuck < 0) a.mesh.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
    }
  }
}
