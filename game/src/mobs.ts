import { winterOn, winterHat } from './winter';
import * as THREE from 'three';
import { B, LIGHT, SOLID, doorOpen, isDoor, isLeaves, isWater, isLava } from './blocks';
import { I } from './items';
import {
  buildChicken, buildCow, buildCreeper, buildPig, buildSheep, buildSkeleton, buildVillager, setBowDraw, type BowRig, chickenTexture, cowTexture, creeperTexture, createHumanoid,
  pigTexture, sheepTexture, skeletonTexture, villagerTexture, woolTexture, zombieTexture,
} from './models';
import { CH, CS, chunkKey, type Chunk, type World } from './world';
import { pumpkinHead } from './hwworld';

export type MobType = 'pig' | 'cow' | 'sheep' | 'chicken' | 'zombie' | 'skeleton' | 'creeper' | 'villager';

interface Spec { hw: number; h: number; hp: number; speed: number; hostile: boolean }
const SPECS: Record<MobType, Spec> = {
  pig: { hw: 0.42, h: 0.9, hp: 10, speed: 1.1, hostile: false },
  cow: { hw: 0.45, h: 1.4, hp: 10, speed: 1.0, hostile: false },
  sheep: { hw: 0.42, h: 1.3, hp: 8, speed: 1.1, hostile: false },
  chicken: { hw: 0.2, h: 0.7, hp: 4, speed: 1.2, hostile: false },
  zombie: { hw: 0.3, h: 1.8, hp: 20, speed: 1.9, hostile: true },
  skeleton: { hw: 0.3, h: 1.9, hp: 20, speed: 1.7, hostile: true },
  creeper: { hw: 0.3, h: 1.6, hp: 20, speed: 2.0, hostile: true },
  villager: { hw: 0.3, h: 1.8, hp: 20, speed: 1.25, hostile: false },
};
export const PASSIVE: MobType[] = ['pig', 'cow', 'sheep', 'chicken'];
const isPassive = (t: MobType) => PASSIVE.includes(t);
/** Minecraft: a freshly generated chunk gets a herd with 10 % probability; group sizes 2..4 */
const HERD_CHANCE = 0.1;
/** herd weights (same as Minecraft: sheep 12, pig 10, chicken 10, cow 8) */
const HERD_TABLE: [MobType, number][] = [['sheep', 12], ['pig', 10], ['chicken', 10], ['cow', 8]];
/** entities farther than this are frozen (like Minecraft's entity tick range) */
const SIM_RANGE = 72;

/** compact animal record kept while its chunk is unloaded / in the save file: [type, x, y, z, yaw, wool, hp] */
export type StoredMob = [number, number, number, number, number, number, number];

export const WOOL_COLORS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 12]; // mostly white, sometimes others (index into WOOL_TILES)

export const MOB_TYPES: MobType[] = ['pig', 'cow', 'sheep', 'chicken', 'zombie', 'skeleton', 'creeper', 'villager'];

/** multiplayer: another player's position as a mob target */
export interface MobTarget { id: string; x: number; y: number; z: number; alive: boolean }

export interface Mob {
  /** network id (unique on the host; replicas use the host's ids) */
  id: number;
  /** replica: position the mob is being smoothed towards */
  rx?: number; ry?: number; rz?: number; ryaw?: number;
  type: MobType;
  spec: Spec;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number;
  onGround: boolean;
  hp: number;
  hurt: number;
  dead: number; // >0 while playing death animation
  panic: number;
  wanderT: number;
  moving: boolean;
  walking?: boolean;
  attackCd: number;
  shootCd: number;
  fuse: number;
  gone: boolean;
  inWater: boolean;
  walkYaw?: number;
  home?: { x: number; z: number };
  groundScan?: number; avoidUntil?:number; steer?:number;
  lightX?:number; lightZ?:number; lightY?:number; lightAge?:number; terrainHeight?:number;
  prof: number;
  goal?: { x: number; z: number };
  stuckT: number; lastX: number; lastZ: number; talkT: number;
  anim: number;
  age: number;
  /** skeleton: currently has a target in sight and is drawing the bow */
  aiming?: boolean;
  /** seconds of burning left (set on fire by sunrise / sunlight) */
  burn: number;
  fxT: number;
  bow?: BowRig;
  woolColor: number;
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  legs: THREE.Group[];
  head?: THREE.Group;
  arms?: THREE.Group[];
  extra?: THREE.Group[];
}

export interface MobCtx {
  px: number; py: number; pz: number;
  /** id of the player the mob is currently after: 'me' or a remote player id */
  tid: string;
  /** other players (multiplayer host only) */
  others: MobTarget[];
  daylight: number;
  bright: THREE.Color;
  held?:number;
  playerAlive: boolean;
  hurtPlayer: (dmg: number, fromX: number, fromZ: number) => void;
  sound: (name: string, x: number, y: number, z: number) => void;
  shootArrow: (x: number, y: number, z: number, vx: number, vy: number, vz: number) => void;
  explodeAt: (x: number, y: number, z: number, radius: number) => void;
  flame: (x: number, y: number, z: number) => void;
}

function overlaps(world: World, x: number, y: number, z: number, hw: number, h: number): boolean {
  const x0 = Math.floor(x - hw), x1 = Math.floor(x + hw), y0 = Math.floor(y), y1 = Math.floor(y + h), z0 = Math.floor(z - hw), z1 = Math.floor(z + hw);
  for (let yy = y0; yy <= y1; yy++) for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) if (world.isSolid(xx, yy, zz)) return true;
  return false;
}

export class MobManager {
  mobs: Mob[] = [];
  private group = new THREE.Group();
  private tex: Record<string, THREE.Texture>;
  private spawnT = 0;
  /** no natural spawning / herds */
  disabled = false;
  /** 1.1.2: no monsters at all (the official server) - animals and villagers stay */
  peaceful = false;
  /** multiplayer client that is not the host: mobs are only shown, the host simulates them */
  replica = false;
  /** 1.0.8: Halloween in single player - zombies and skeletons often wear a jack-o'-lantern */
  hw = false;
  private nextId = 1;
  private nTargets = 1;
  private targets: { id: string; x: number; y: number; z: number; alive: boolean }[] = [];
  /** chunks that already got their natural animals (they never get new ones, like Minecraft) */
  populated = new Set<number>();
  /** animals belonging to currently unloaded chunks */
  private stored = new Map<number, StoredMob[]>();
  private wool: THREE.Texture;

  constructor(scene: THREE.Scene, public world: World) {
    scene.add(this.group);
    this.tex = { pig: pigTexture(), cow: cowTexture(), sheep: sheepTexture(), chicken: chickenTexture(), zombie: zombieTexture(), skeleton: skeletonTexture(), creeper: creeperTexture(), villager0: villagerTexture(0), villager1: villagerTexture(1), villager2: villagerTexture(2) };
    this.wool = woolTexture();
    this.setWorld(world);
  }

  setWorld(w: World) {
    this.clear();
    this.populated = new Set();
    this.stored.clear();
    this.world = w;
    w.onChunkGenerated = (c) => this.chunkLoaded(c);
    w.onChunkUnload = (c) => this.chunkUnloaded(c);
  }

  // ---------------------------------------------------------------- persistent animals (Minecraft-style)
  /** natural animal spawning happens once per chunk, when it is generated the first time */
  private chunkLoaded(c: Chunk) {
    if (this.replica) return;
    const key = chunkKey(c.cx, c.cz);
    const back = this.stored.get(key);
    if (back) {
      this.stored.delete(key);
      for (const r of back) this.restore(r);
    }
    if (this.disabled || this.populated.has(key)) return;
    this.populated.add(key);
    if (Math.random() >= HERD_CHANCE) return;
    // pick the herd species by weight
    let total = 0;
    for (const [, w] of HERD_TABLE) total += w;
    let roll = Math.random() * total, type: MobType = 'sheep';
    for (const [t, w] of HERD_TABLE) { if ((roll -= w) < 0) { type = t; break; } }
    const groundAt = (lx: number, lz: number): number => {
      for (let y = CH - 2; y > 0; y--) {
        const b = c.blocks[(y * CS + lz) * CS + lx];
        if (b === B.AIR) continue;
        if (b !== B.GRASS) return -1;
        return c.blocks[((y + 1) * CS + lz) * CS + lx] === B.AIR && c.blocks[((y + 2) * CS + lz) * CS + lx] === B.AIR ? y : -1;
      }
      return -1;
    };
    // find a grassy spot for the herd centre
    let cxl = -1, czl = -1;
    for (let k = 0; k < 8 && cxl < 0; k++) {
      const lx = 2 + ((Math.random() * (CS - 4)) | 0), lz = 2 + ((Math.random() * (CS - 4)) | 0);
      if (groundAt(lx, lz) >= 0) { cxl = lx; czl = lz; }
    }
    if (cxl < 0) return;
    const size = 2 + ((Math.random() * 3) | 0);
    for (let i = 0; i < size; i++) {
      const lx = Math.max(0, Math.min(CS - 1, cxl + Math.round((Math.random() - 0.5) * 5)));
      const lz = Math.max(0, Math.min(CS - 1, czl + Math.round((Math.random() - 0.5) * 5)));
      const y = groundAt(lx, lz);
      if (y < 0) continue;
      this.spawn(type, c.cx * CS + lx + 0.5, y + 1.01, c.cz * CS + lz + 0.5);
    }
  }

  /** animals go to sleep with their chunk and wake up again when it is regenerated */
  private chunkUnloaded(c: Chunk) {
    if (this.replica) return;
    const key = chunkKey(c.cx, c.cz);
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (!isPassive(m.type) || m.dead > 0 || (Math.floor(m.x) >> 4) !== c.cx || (Math.floor(m.z) >> 4) !== c.cz) continue;
      let list = this.stored.get(key);
      if (!list) this.stored.set(key, (list = []));
      list.push(this.pack(m));
      this.release(m);
      this.mobs.splice(i, 1);
    }
  }

  private pack(m: Mob): StoredMob {
    const r2 = (v: number) => Math.round(v * 100) / 100;
    return [PASSIVE.indexOf(m.type), r2(m.x), r2(m.y), r2(m.z), r2(m.yaw), m.woolColor, m.hp];
  }

  private restore(r: StoredMob) {
    const type = PASSIVE[r[0]];
    if (!type) return;
    const m = this.spawn(type, r[1], r[2], r[3]);
    m.yaw = r[4]; m.woolColor = r[5]; m.hp = r[6];
  }

  /** everything that has to be saved: populated chunks + all living animals */
  serialize(): { pop: number[]; animals: StoredMob[] } {
    const animals: StoredMob[] = [];
    for (const m of this.mobs) if (isPassive(m.type) && m.dead === 0) animals.push(this.pack(m));
    for (const l of this.stored.values()) animals.push(...l);
    return { pop: [...this.populated], animals: animals.slice(0, 600) };
  }

  /** loaded animals wait in `stored` until their chunk is generated */
  load(data: { pop?: number[]; animals?: StoredMob[] } | undefined) {
    if (!data) return;
    this.populated = new Set(Array.isArray(data.pop)?data.pop.filter(Number.isSafeInteger):[]);
    this.stored.clear();
    if(!Array.isArray(data.animals))return;
    for (const a of data.animals) {
      if(!Array.isArray(a)||a.length!==7||!a.every(Number.isFinite)||!Number.isInteger(a[0])||!PASSIVE[a[0]]||
        Math.abs(a[1])>3e7||Math.abs(a[3])>3e7||a[2]<0||a[2]>CH+64||a[6]<=0||!Number.isInteger(a[5])||a[5]<0||a[5]>=15)continue;
      const key = chunkKey(Math.floor(a[1]) >> 4, Math.floor(a[3]) >> 4);
      let list = this.stored.get(key);
      if (!list) this.stored.set(key, (list = []));
      list.push(a);
    }
  }

  /** after becoming the host: animals of chunks that are already loaded wake up right away */
  restoreLoaded() {
    for (const [key, list] of [...this.stored]) {
      if (!this.world.chunks.has(key)) continue;
      this.stored.delete(key);
      for (const r of list) this.restore(r);
    }
  }

  /** morning after sleeping: every monster catches fire and burns to death */
  igniteHostile() {
    for (const m of this.mobs) if (m.spec.hostile && m.dead === 0) m.burn = 6 + Math.random() * 2;
  }

  /** after respawn: drop monsters and villagers, animals stay where they are */
  clearHostile() {
    this.mobs = this.mobs.filter((m) => {
      if (isPassive(m.type)) return true;
      this.release(m);
      return false;
    });
  }

  clear() {
    for (const m of this.mobs) this.release(m);
    this.locals.length=0;
    this.mobs = [];
    this.openDoors = [];
  }

  private release(m:Mob){
    this.group.remove(m.group);
    // Geometry and materials belong to the instance. The atlas textures are shared.
    m.group.traverse(node=>{if(node instanceof THREE.Mesh)node.geometry.dispose();});
    for(const material of m.mats)material.dispose();
  }

  private material(tex: THREE.Texture) {
    return new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 });
  }

  spawn(type: MobType, x: number, y: number, z: number, prof = (Math.random() * 3) | 0): Mob {
    const spec = SPECS[type];
    const mats: THREE.MeshBasicMaterial[] = [];
    let bowRig: BowRig | undefined;
    let root: THREE.Group, legs: THREE.Group[] = [], head: THREE.Group | undefined, extra: THREE.Group[] | undefined, arms: THREE.Group[] | undefined;
    const mat = this.material(this.tex[type === 'villager' ? `villager${prof}` : type]);
    mats.push(mat);
    const woolColor = WOOL_COLORS[(Math.random() * WOOL_COLORS.length) | 0];
    if (type === 'zombie') {
      const h = createHumanoid(mat);
      root = h.root; legs = [h.legR, h.legL]; head = h.head; arms = [h.armR, h.armL];
      h.armR.rotation.x = h.armL.rotation.x = -Math.PI / 2 + 0.15;
    } else if (type === 'skeleton') {
      const bowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
      mats.push(bowMat);
      const sk = buildSkeleton(mat, bowMat);
      bowRig = sk.rig;
      const h = sk.h;
      root = h.root; legs = [h.legR, h.legL]; head = h.head; arms = [h.armR, h.armL];
      h.armR.rotation.x = h.armL.rotation.x = -Math.PI / 2 + 0.1;
    } else {
      let model;
      if (type === 'pig') model = buildPig(mat);
      else if (type === 'cow') model = buildCow(mat);
      else if (type === 'chicken') model = buildChicken(mat);
      else if (type === 'creeper') model = buildCreeper(mat);
      else if (type === 'villager') model = buildVillager(mat);
      else {
        const wm = this.material(this.wool);
        mats.push(wm);
        model = buildSheep(mat, wm);
      }
      root = model.root; legs = model.legs; head = model.head; extra = model.extra;
    }
    if(winterOn() && head && (type==='zombie'||type==='skeleton'||type==='villager')){
      const cap=winterHat(type==='villager');head.add(cap);mats.push(cap.material);
    } else if (this.hw && head && (type === 'zombie' || type === 'skeleton') && Math.random() < 0.6) {
      const pk = pumpkinHead(); head.add(pk.mesh); mats.push(...pk.lit);
    }
    const group = new THREE.Group();
    group.add(root);
    this.group.add(group);
    const m: Mob = {
      id: this.nextId++,
      type, spec, x, y, z, vx: 0, vy: 0, vz: 0, yaw: Math.random() * 6.28, onGround: false, hp: spec.hp, hurt: 0, dead: 0, panic: 0,
      wanderT: Math.random() * 3, moving: false, attackCd: 0, shootCd: 2 + Math.random() * 2, fuse: 0, gone: false, inWater: false, anim: Math.random() * 6, age: 0, burn: 0, fxT: 0, woolColor, prof, stuckT: 0, lastX: x, lastZ: z, talkT: 3 + Math.random() * 6, group, mats, legs, head, arms, extra, bow: bowRig,
    };
    this.mobs.push(m);
    return m;
  }

  count(hostile: boolean) { return this.mobs.filter((m) => m.spec.hostile === hostile && m.dead === 0).length; }

  // ---------------------------------------------------------------- update
  update(dt: number, ctx: MobCtx, allowSpawn: boolean) {
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(0.1,dt);
    if (this.replica) { this.updateReplica(dt, ctx); return; }
    const w = this.world;
    // every player is a possible target (me + the other players when hosting)
    const me = { id: 'me', x: ctx.px, y: ctx.py, z: ctx.pz, alive: ctx.playerAlive };
    const tg = this.targets;
    tg.length = 0;
    tg.push(me);
    for (const o of ctx.others) tg.push(o);
    this.nTargets = Math.min(3, tg.filter((t) => t.alive).length || 1);
    this.spawnT -= dt;
    if (allowSpawn && !this.disabled && this.spawnT <= 0) {
      this.spawnT = 0.6;
      const alive = tg.filter((t) => t.alive);
      const pick = alive.length ? alive[(Math.random() * alive.length) | 0] : me;
      this.aim(ctx, pick);
      if (!this.peaceful) this.trySpawn(ctx);
    }
    this.tickDoors(dt, ctx);
    this.locals.length=0;
    for(const v of this.mobs)if(v.type==='villager' && !v.gone && !v.dead)this.locals.push(v);
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      m.age += dt;
      // nearest player is the one this mob cares about
      let best = tg[0], bd = Infinity;
      for (const t of tg) {
        const ddx = m.x - t.x, ddz = m.z - t.z;
        const dd = ddx * ddx + ddz * ddz + (t.alive ? 0 : 1e6);
        if (dd < bd) { bd = dd; best = t; }
      }
      this.aim(ctx, best);
      const dx = m.x - ctx.px, dz = m.z - ctx.pz;
      const d2 = dx * dx + dz * dz;
      if (this.peaceful && m.spec.hostile && m.dead === 0) m.gone = true;
      if (m.gone) { this.release(m); this.mobs.splice(i, 1); continue; }
      if (m.dead > 0) {
        m.dead += dt;
        if (m.dead > 0.9) { this.release(m); this.mobs.splice(i, 1); continue; }
      } else if (!isPassive(m.type) && (d2 > 90 * 90 || (m.spec.hostile && d2 > 55 * 55 && m.age > 20))) {
        // hostile mobs and villagers vanish when far away; animals never despawn
        this.release(m); this.mobs.splice(i, 1); continue;
      }
      // far away entities are frozen
      if (m.dead === 0 && d2 > SIM_RANGE * SIM_RANGE) continue;
      // skip mobs whose chunk isn't loaded
      if (w.getBlock(Math.floor(m.x), Math.floor(m.y), Math.floor(m.z)) < 0) continue;
      if (m.dead === 0) this.think(m, dt, ctx, d2);
      this.physics(m, dt);
      this.animate(m, dt, ctx);
    }
    this.aim(ctx, me);
  }

  private aim(ctx: MobCtx, t: { id: string; x: number; y: number; z: number; alive: boolean }) {
    ctx.px = t.x; ctx.py = t.y; ctx.pz = t.z; ctx.playerAlive = t.alive; ctx.tid = t.id;
  }

  // ---------------------------------------------------------------- multiplayer: host -> replicas
  /** compact state of every mob near a player, sent ~10 times per second by the host */
  snapshot(): unknown[][] {
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const out: unknown[][] = [];
    for (const m of this.mobs) {
      if (m.gone) continue;
      let near = false;
      for (const t of this.targets) if (Math.abs(m.x - t.x) < 110 && Math.abs(m.z - t.z) < 110) { near = true; break; }
      if (!near) continue;
      const fl = (m.aiming ? 1 : 0) | (m.dead > 0 ? 2 : 0) | (m.onGround ? 4 : 0) | (m.hurt > 0 ? 8 : 0) | (m.burn > 0 ? 16 : 0);
      out.push([m.id, MOB_TYPES.indexOf(m.type), r2(m.x), r2(m.y), r2(m.z), r2(m.yaw), Math.round(m.hp), fl, r2(m.fuse), m.woolColor, m.prof, r2(m.vx), r2(m.vz), r2(m.shootCd)]);
    }
    return out;
  }

  applySnapshot(list: unknown[][]) {
    if(!Array.isArray(list)||list.length>2048)return;
    const byId = new Map<number, Mob>();
    for (const m of this.mobs) byId.set(m.id, m);
    const seen = new Set<number>();
    for (const r of list) {
      if (!Array.isArray(r) || r.length < 14) continue;
      const [id, ti, x, y, z, yaw, hp, fl, fuse, wool, prof, vx, vz, sc] = r as number[];
      if(!Number.isSafeInteger(id)||id<0||seen.has(id)||!Number.isInteger(ti)||!Number.isInteger(prof)||prof<0||prof>2||
        !Number.isInteger(wool)||wool<0||wool>=15||!Number.isInteger(fl)||!Number.isFinite(sc)||!Number.isFinite(hp)||
        !Number.isFinite(yaw)||!Number.isFinite(fuse)||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||
        !Number.isFinite(vx)||!Number.isFinite(vz)||Math.abs(x)>3e7||Math.abs(z)>3e7||Math.abs(y)>4096)continue;
      const type = MOB_TYPES[ti];
      if (!type) continue;
      seen.add(id);
      let m = byId.get(id);
      if(m && (m.type!==type || (m.dead>0 && !(fl&2)))){
        this.release(m); this.mobs.splice(this.mobs.indexOf(m),1);m=undefined;
      }
      if (!m) {
        m = this.spawn(type, x, y, z, prof);
        m.id = id; m.woolColor = wool; m.yaw = yaw;
        m.rx = x; m.ry = y; m.rz = z; m.ryaw = yaw;
      }
      m.rx = x; m.ry = y; m.rz = z; m.ryaw = yaw;
      m.woolColor=wool;m.hp = hp; m.fuse = fuse; m.vx = vx; m.vz = vz; m.shootCd = sc;
      m.aiming = !!(fl & 1); m.onGround = !!(fl & 4); m.burn = fl & 16 ? 1 : 0;
      if (fl & 8) m.hurt = Math.max(m.hurt, 0.12);
      if (fl & 2 && m.dead === 0) m.dead = 0.001;
    }
    if(list.length && !seen.size)return;
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (!seen.has(m.id) && m.dead === 0) { this.release(m); this.mobs.splice(i, 1); }
    }
  }

  private updateReplica(dt: number, ctx: MobCtx) {
    const k = Math.min(1, dt * 12);
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      m.age += dt;
      if (m.dead > 0) {
        m.dead += dt;
        if (m.dead > 0.9) { this.release(m); this.mobs.splice(i, 1); continue; }
      } else {
        m.hurt = Math.max(0, m.hurt - dt);
        m.shootCd -= dt;
        if (m.rx !== undefined) {
          if (Math.abs(m.rx - m.x) + Math.abs(m.rz! - m.z) > 8) { m.x = m.rx; m.y = m.ry!; m.z = m.rz!; }
          else { m.x += (m.rx - m.x) * k; m.y += (m.ry! - m.y) * k; m.z += (m.rz! - m.z) * k; }
          let dy = m.ryaw! - m.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          m.yaw += dy * k;
        }
      }
      this.animate(m, dt, ctx);
    }
  }

  /** replica: show the hit right away, the host applies the real damage */
  hitFeedback(m: Mob, fromX: number, fromZ: number) {
    m.hurt = 0.45;
    const dx = m.x - fromX, dz = m.z - fromZ, l = Math.hypot(dx, dz) || 1;
    if (m.rx !== undefined) { m.x += (dx / l) * 0.25; m.z += (dz / l) * 0.25; }
  }

  private think(m: Mob, dt: number, ctx: MobCtx, d2: number) {
    const w = this.world;
    m.hurt = Math.max(0, m.hurt - dt);
    m.attackCd -= dt;
    m.shootCd -= dt;
    m.panic = Math.max(0, m.panic - dt);
    let speed = m.spec.speed;
    m.moving = false;
    m.walkYaw = undefined;
    const bx = Math.floor(m.x), bz = Math.floor(m.z);
    const feetWater = isWater(w.getBlock(bx, Math.floor(m.y + 0.2), bz));
    const chestWater = isWater(w.getBlock(bx, Math.floor(m.y + m.spec.h * 0.55), bz));
    m.inWater = feetWater;
    const hostile = m.spec.hostile;
    if (!hostile && m.type !== 'villager') {
      // animals now and then make their noise
      m.talkT -= dt;
      if (m.talkT <= 0) { m.talkT = 9 + Math.random() * 24; if (d2 < 26 * 26) ctx.sound(m.type + '_say', m.x, m.y, m.z); }
    }

    if (hostile) {
      const exposed = lightTop(w,m) <= Math.floor(m.y);
      const deep = (m.terrainHeight ??= w.terrain.height(bx,bz)) - m.y >= 6;
      if (m.type !== 'creeper') {
        // undead burn in sunlight
        if (ctx.daylight > 0.45 && exposed && !feetWater) m.burn = Math.max(m.burn, 1);
      }
      if (feetWater) m.burn = 0;
      if (m.burn > 0) {
        m.burn -= dt;
        m.hp -= dt * 4;
        m.hurt = Math.max(m.hurt, 0.12);
        m.fxT -= dt;
        if (m.fxT <= 0) { m.fxT = 0.05; ctx.flame(m.x, m.y + Math.random() * m.spec.h, m.z); }
        if (m.hp <= 0) { this.kill(m, ctx); return; }
      }
      // whatever is left of the night's mobs quietly disappears in the morning
      if (ctx.daylight > 0.55 && !deep && d2 > 64 && Math.random() < dt * 0.25) m.gone = true;
      const range = m.type === 'skeleton' ? 24 : 20;
      m.aiming = false;
      if (m.type === 'zombie' && this.zombieHuntVillager(m, dt, ctx, d2)) { /* busy with a villager */ }
      else if (ctx.playerAlive && d2 < range * range && Math.abs(m.y - ctx.py) < 12) this.hostileAI(m, dt, ctx, d2);
      else {
        m.fuse = Math.max(0, m.fuse - dt);
        this.wander(m, dt, 0.4);
      }
    } else if (m.panic > 0) {
      speed *= m.type === 'villager' ? 1.35 : 1.9; // villagers run a bit slower than zombies chase
      m.moving = true;
    } else if (m.type === 'villager') this.villagerAI(m, dt, ctx, d2);
    else if(ctx.tid==='me' && d2<81 && Math.abs(ctx.py-m.y)<3 &&
      ((ctx.held===I.WHEAT && (m.type==='cow'||m.type==='sheep')) || (m.type==='chicken' && ctx.held===I.SEEDS))){
      const angle=Math.atan2(ctx.px-m.x,ctx.pz-m.z)-m.yaw;
      m.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*6);
      m.moving=d2>2.8; speed*=1.45;
    }else this.wander(m, dt, 0.45);

    if(m.moving && m.onGround && !feetWater && (!hostile||m.type==='zombie')){
      if(m.age>=(m.groundScan??0)){
        m.groundScan=m.age+0.12;
        const a=m.walkYaw??m.yaw,step=m.spec.hw+0.58;
        const x=Math.floor(m.x+step*Math.sin(a)),z=Math.floor(m.z+step*Math.cos(a)),y=Math.floor(m.y+0.06);
        const foot=w.getBlock(x,y,z),base=w.getBlock(x,y-1,z),below=w.getBlock(x,y-2,z);
        if(foot<0||isLava(foot)||isLava(base)||(!SOLID[base] && (isLava(below)||!SOLID[below]||isWater(base)))||
          (SOLID[foot] && !isDoor(foot) && w.isSolid(x,y+1,z))){
          m.avoidUntil=m.age+0.45; m.steer=a+((m.id%2)?1:-1)*1.72;
          if(isPassive(m.type))m.yaw=m.steer;
        }
      }
      if(m.age<(m.avoidUntil??0))m.walkYaw=m.steer;
    }

    if (feetWater) speed *= 0.4;
    if (m.moving) {
      const ay = m.walkYaw ?? m.yaw;
      const tvx = Math.sin(ay) * speed, tvz = Math.cos(ay) * speed;
      const k = Math.min(1, dt * 8);
      m.vx += (tvx - m.vx) * k;
      m.vz += (tvz - m.vz) * k;
    } else {
      const k = Math.min(1, dt * 8);
      m.vx -= m.vx * k;
      m.vz -= m.vz * k;
    }
    // swimming: float with the chest at the surface (no running on top of the water)
    if (feetWater) {
      const want = chestWater ? 1.3 : 0.15;
      m.vy += (want - m.vy) * Math.min(1, dt * 5);
    }
  }

  private tmpO = new THREE.Vector3();
  private tmpD = new THREE.Vector3();

  private clearReach(m:Mob,x:number,y:number,z:number){
    const dx=x-m.x,dy=y-m.y,dz=z-m.z;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)*12));
    for(let i=0;i<=n;i++){
      const k=i/n,b=this.world.getBlock(Math.floor(m.x+dx*k),Math.floor(m.y+1.12+dy*k),Math.floor(m.z+dz*k));
      if(b<0 || (isDoor(b)?!doorOpen(b):SOLID[b]))return false;
    }
    return true;
  }
  private hostileAI(m: Mob, dt: number, ctx: MobCtx, d2: number) {
    const tx = ctx.px - m.x, tz = ctx.pz - m.z;
    const want = Math.atan2(tx, tz);
    let diff = want - m.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    m.yaw += diff * Math.min(1, dt * 8);
    const dist = Math.sqrt(d2);
    if (Math.random() < dt * 0.12 && m.type !== 'creeper') ctx.sound(m.type + '_say', m.x, m.y, m.z);
    if (m.type === 'zombie') {
      m.moving = d2 > 0.6;
      if (d2 < 1.4 * 1.4 && Math.abs(ctx.py - m.y) < 1.6 && m.attackCd <= 0 && this.clearReach(m,ctx.px,ctx.py,ctx.pz)) {
        m.attackCd = 1.0;
        ctx.hurtPlayer(3, m.x, m.z);
      }
    } else if (m.type === 'skeleton') {
      // eye -> player line of sight
      const ex = m.x, ey = m.y + 1.5, ez = m.z;
      const py = ctx.py + 1.3;
      const dx = ctx.px - ex, dy = py - ey, dz = ctx.pz - ez;
      const len = Math.hypot(dx, dy, dz) || 1;
      this.tmpO.set(ex, ey, ez);
      this.tmpD.set(dx / len, dy / len, dz / len);
      const los = len < 1 || !this.world.raycast(this.tmpO, this.tmpD, Math.max(0, len - 0.6));
      if (dist < 5.5) { m.moving = true; m.walkYaw = want + Math.PI; }        // back off
      else if (dist > 12 || !los) m.moving = true;                             // close in
      m.aiming = los && dist < 20;
      if (los && dist < 20 && m.shootCd <= 0) {
        m.shootCd = 1.6 + Math.random() * 0.8;
        const speed = 26, g = 20;
        const t = len / speed;
        const vx = dx / len * speed + (Math.random() - 0.5) * 0.8;
        const vz = dz / len * speed + (Math.random() - 0.5) * 0.8;
        const vy = dy / len * speed + 0.5 * g * t + (Math.random() - 0.5) * 0.8;
        ctx.shootArrow(ex + Math.sin(m.yaw) * 0.4, ey - 0.1, ez + Math.cos(m.yaw) * 0.4, vx, vy, vz);
        ctx.sound('bow', m.x, m.y, m.z);
      }
    } else if (m.type === 'creeper') {
      // like Minecraft: the fuse only burns while the creeper can actually see the player (no walls in between)
      let sees = false;
      if (dist < 7) {
        const ex = m.x, ey = m.y + 1.2, ez = m.z;
        const dx = ctx.px - ex, dy = ctx.py + 1.0 - ey, dz = ctx.pz - ez;
        const len = Math.hypot(dx, dy, dz) || 1;
        this.tmpO.set(ex, ey, ez);
        this.tmpD.set(dx / len, dy / len, dz / len);
        sees = len < 1 || !this.world.raycast(this.tmpO, this.tmpD, Math.max(0, len - 0.5));
      }
      const near = sees && dist < 3.0 && Math.abs(ctx.py - m.y) < 2.4;
      if (near) {
        if (m.fuse === 0) ctx.sound('fuse', m.x, m.y, m.z);
        m.fuse += dt;
        m.moving = dist > 1.6 && m.fuse < 0.4;
        if (m.fuse >= 1.5) {
          m.gone = true;
          ctx.explodeAt(m.x, m.y + 0.7, m.z, 3.3);
          return;
        }
      } else {
        m.fuse = Math.max(0, m.fuse - dt * 1.2);
        m.moving = dist > 1.6 && !(sees && dist < 3.0);
      }
    }
  }

  /**
   * Zombies go after villagers (like in Minecraft): the closest villager within 16 blocks is chased and hit,
   * unless the player is clearly closer. Returns true when the zombie handled this tick.
   */
  private locals:Mob[]=[];
  private zombieHuntVillager(m: Mob, dt: number, ctx: MobCtx, d2Player: number): boolean {
    let best: Mob | null = null, bd = 16 * 16;
    for (const v of this.locals) {
      if (v.dead > 0 || v.gone || !v.group.parent) continue;
      const dx = v.x - m.x, dz = v.z - m.z;
      const d = dx * dx + dz * dz;
      if (d < bd && Math.abs(v.y - m.y) < 6) { bd = d; best = v; }
    }
    if (!best) return false;
    // the player is a more urgent target when he is close
    if (ctx.playerAlive && d2Player < bd && d2Player < 10 * 10) return false;
    const want = Math.atan2(best.x - m.x, best.z - m.z);
    let diff = want - m.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    m.yaw += diff * Math.min(1, dt * 8);
    const dist = Math.sqrt(bd);
    m.moving = dist > 0.9;
    if (Math.random() < dt * 0.12) ctx.sound('zombie_say', m.x, m.y, m.z);
    // the villager runs away from the zombie
    if (dist < 7 && best.panic < 0.6) {
      best.panic = 0.8;
      best.goal = undefined;
      best.yaw = Math.atan2(best.x - m.x, best.z - m.z);
    }
    if (dist < 1.4 && Math.abs(best.y - m.y) < 1.6 && m.attackCd <= 0 && this.clearReach(m,best.x,best.y,best.z)) {
      m.attackCd = 1.0;
      this.damage(best, 3, m.x, m.z, ctx);
    }
    return true;
  }

  /** villagers stroll between random spots around their village, open doors and look at the player */
  private villagerAI(m: Mob, dt: number, ctx: MobCtx, d2: number) {
    const turn = (want: number, k: number) => {
      let diff = want - m.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      m.yaw += diff * Math.min(1, dt * k);
    };
    m.talkT -= dt;
    if (m.talkT <= 0) { m.talkT = 8 + Math.random() * 14; if (d2 < 100) ctx.sound('villager_say', m.x, m.y, m.z); }
    m.wanderT -= dt;
    if (m.goal) {
      const gx = m.goal.x - m.x, gz = m.goal.z - m.z;
      if (Math.hypot(gx, gz) < 0.6 || m.wanderT <= 0) { m.goal = undefined; m.wanderT = 1 + Math.random() * 4; return; }
      turn(Math.atan2(gx, gz), 7);
      m.moving = true;
      // gave up: hardly any progress in the last second
      m.stuckT += dt;
      if (m.stuckT >= 1) {
        if (Math.hypot(m.x - m.lastX, m.z - m.lastZ) < 0.35) { m.goal = undefined; m.wanderT = 0.2; }
        m.stuckT = 0; m.lastX = m.x; m.lastZ = m.z;
      }
      this.openDoorAhead(m);
      return;
    }
    m.stuckT = 0; m.lastX = m.x; m.lastZ = m.z;
    // stand and watch the player who comes near
    if (ctx.playerAlive && d2 < 36) turn(Math.atan2(ctx.px - m.x, ctx.pz - m.z), 3);
    if (m.wanderT <= 0) {
      const cx = m.home ? m.home.x : m.x, cz = m.home ? m.home.z : m.z;
      // Take the main streets between the market and fields, especially after dark.
      if(m.home && (ctx.daylight<0.35 || Math.random()<0.45)){
        const dx=m.x-cx,dz=m.z-cz,side=(m.id%2?1:-1);
        const alongX=Math.abs(dx)>3 || (Math.abs(dz)<3 && Math.random()<0.5);
        const gx=cx+(alongX?(Math.abs(dx)>5?3*Math.sign(dx):side*(6+Math.floor(Math.random()*9))):side*2);
        const gz=cz+(alongX?side:(Math.abs(dz)>5?3*Math.sign(dz):side*8));
        const y=Math.floor(m.y+0.05),x=Math.floor(gx),z=Math.floor(gz);
        if(this.world.isSolid(x,y-1,z)&&this.world.getBlock(x,y,z)===B.AIR&&!this.world.isSolid(x,y+1,z)){
          m.goal={x:gx,z:gz};m.wanderT=12;return;
        }
      }
      const r = m.home ? 16 : 8;
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * 6.283, d = 3 + Math.random() * 8;
        let gx = m.x + Math.cos(a) * d, gz = m.z + Math.sin(a) * d;
        if (Math.hypot(gx - cx, gz - cz) > r) { gx = cx + (gx - cx) * 0.5; gz = cz + (gz - cz) * 0.5; }
        const top = this.world.columnTop(Math.floor(gx), Math.floor(gz));
        if (top < 0 || !SOLID[this.world.getBlock(Math.floor(gx), top, Math.floor(gz))] || Math.abs(top + 1 - m.y) > 3) continue;
        m.goal = { x: gx, z: gz };
        m.wanderT = 14;
        break;
      }
      if (!m.goal) m.wanderT = 1;
    }
  }

  /** open a closed door right in front of the mob; it swings shut again a few seconds later */
  private openDoorAhead(m: Mob) {
    const w = this.world;
    const ax = m.x + Math.sin(m.yaw) * 0.75, az = m.z + Math.cos(m.yaw) * 0.75;
    for (const dy of [0.2, 1.2]) {
      const bx = Math.floor(ax), by = Math.floor(m.y + dy), bz = Math.floor(az);
      const id = w.getBlock(bx, by, bz);
      if (isDoor(id) && doorOpen(id) === 0 && w.setDoor(bx, by, bz, true)) {
        this.openDoors.push({ x: bx, y: by, z: bz, t: 3.5 });
        return;
      }
    }
  }

  private openDoors: { x: number; y: number; z: number; t: number }[] = [];
  private tickDoors(dt: number, ctx: MobCtx) {
    for (let i = this.openDoors.length - 1; i >= 0; i--) {
      const d = this.openDoors[i];
      d.t -= dt;
      if (d.t > 0) continue;
      const busy = (mx: number, mz: number, my: number) => Math.abs(mx - (d.x + 0.5)) < 1.1 && Math.abs(mz - (d.z + 0.5)) < 1.1 && Math.abs(my - d.y) < 2.2;
      if (this.targets.some((t) => busy(t.x, t.z, t.y)) || this.mobs.some((m) => m.dead === 0 && busy(m.x, m.z, m.y))) { d.t = 0.8; continue; }
      this.world.setDoor(d.x, d.y, d.z, false);
      ctx.sound('doorclose', d.x + 0.5, d.y + 0.5, d.z + 0.5);
      this.openDoors.splice(i, 1);
    }
  }

  private wander(m: Mob, dt: number, walkChance: number) {
    m.wanderT -= dt;
    if (m.wanderT <= 0) {
      m.wanderT = 2 + Math.random() * 4;
      m.walking = Math.random() < walkChance;
      if (m.walking) m.yaw += (Math.random() - 0.5) * 3.2;
    }
    m.moving = !!m.walking;
  }

  private physics(m: Mob, dt: number) {
    const w = this.world;
    const { hw, h } = m.spec;
    m.vy -= (m.inWater ? 5 : 27) * dt;
    if(m.type==='chicken' && !m.inWater && m.dead===0)m.vy=Math.max(-3.4,m.vy);
    if (m.vy < -40) m.vy = -40;
    if (m.dead > 0) { m.vx *= 0.9; m.vz *= 0.9; }
    let hit = false;
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(m.vx), Math.abs(m.vy), Math.abs(m.vz)) * dt) / 0.25));
    const sdt = dt / steps;
    let grounded = false;
    for (let s = 0; s < steps; s++) {
      let nx = m.x + m.vx * sdt;
      if (overlaps(w, nx, m.y, m.z, hw, h)) { nx = m.x; m.vx = 0; hit = true; }
      m.x = nx;
      let nz = m.z + m.vz * sdt;
      if (overlaps(w, m.x, m.y, nz, hw, h)) { nz = m.z; m.vz = 0; hit = true; }
      m.z = nz;
      let ny = m.y + m.vy * sdt;
      if (overlaps(w, m.x, ny, m.z, hw, h)) {
        if (m.vy < 0) { ny = Math.floor(ny) + 1; grounded = true; } else ny = Math.floor(ny + h) - h - 1e-4;
        if (overlaps(w, m.x, ny, m.z, hw, h)) ny = m.y;
        m.vy = 0;
      }
      m.y = ny;
    }
    m.onGround = grounded;
    if (hit && grounded && m.moving && m.dead === 0) m.vy = 8.2; // hop up a block
    else if (hit && m.inWater && m.moving && m.dead === 0) m.vy = 4.2; // climb out of the water
    if (m.y < -20) m.hp = 0;
  }

  private animate(m: Mob, dt: number, ctx: MobCtx) {
    const sp = Math.hypot(m.vx, m.vz);
    m.anim += dt * (2 + sp * 3.4);
    const swing = Math.min(1, sp / 1.2) * (m.spec.hostile ? 0.7 : 0.9);
    const a = Math.sin(m.anim) * swing;
    if (m.legs.length === 4) {
      m.legs[0].rotation.x = a; m.legs[3].rotation.x = a; m.legs[1].rotation.x = -a; m.legs[2].rotation.x = -a;
    } else if (m.legs.length === 2) {
      m.legs[0].rotation.x = a; m.legs[1].rotation.x = -a;
      if (m.arms) { m.arms[0].rotation.x = -Math.PI / 2 + 0.15 + a * 0.15; m.arms[1].rotation.x = -Math.PI / 2 + 0.15 - a * 0.15; }
    }
    if (m.bow) {
      const draw = m.aiming && m.dead === 0 ? Math.max(0, Math.min(1, 1 - m.shootCd / 0.9)) : 0;
      setBowDraw(m.bow, draw);
      if (m.arms && draw > 0) m.arms[1].rotation.x = -Math.PI / 2 + 0.1 + a * 0.05;
    }
    if (m.extra) m.extra.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (m.onGround ? 0 : 0.9 + Math.sin(m.age * 30) * 0.5); });
    if(m.head && !m.spec.hostile){
      const idle=m.onGround&&!m.inWater&&sp<0.15&&m.panic<=0;
      const beat=m.age+m.id*2.73;
      const graze=idle && (m.type==='cow'||m.type==='sheep') ? Math.max(0,Math.sin(beat*0.87)-0.35)*1.04 : 0;
      const peck=idle && m.type==='chicken' ? Math.max(0,Math.sin(beat*1.65))*Math.max(0,Math.sin(beat*9))*0.62 : 0;
      m.head.rotation.x+=(graze+peck+0.065*Math.sin(beat*1.4)-m.head.rotation.x)*Math.min(1,dt*12);
      m.head.rotation.y=idle?0.19*Math.sin(beat*1.08):0;
    }
    m.group.position.set(m.x, m.y, m.z);
    m.group.rotation.y = m.yaw;
    // death: tip over; hurt: red flash
    if (m.dead > 0) { m.group.rotation.z = Math.min(1, m.dead / 0.4) * (Math.PI / 2); }
    if (m.type === 'creeper') {
      const k = m.fuse / 1.5;
      m.group.scale.set(1 + k * 0.3, 1 + k * 0.12, 1 + k * 0.3);
    }
    const lit = w2(ctx, this.world, m);
    for (const mat of m.mats) {
      if (m.hurt > 0 || m.dead > 0) mat.color.setRGB(1, 0.35, 0.35).multiply(lit);
      else if (m.type === 'creeper' && m.fuse > 0 && Math.floor(m.fuse * 8) % 2 === 0) mat.color.setScalar(2.6);
      else mat.color.copy(lit);
    }
    // sheep wool tint
    if (m.type === 'sheep' && m.mats[1]) {
      const c = WOOL_TINTS[m.woolColor] ?? WOOL_TINTS[0];
      if (!(m.hurt > 0 || m.dead > 0)) m.mats[1].color.copy(lit).multiply(c);
    }
  }

  // ---------------------------------------------------------------- combat
  private kill(m: Mob, ctx: MobCtx) {
    if (m.dead > 0) return;
    m.dead = 0.001;
    ctx.sound(m.type + '_death', m.x, m.y, m.z);
  }

  /** Damage a mob. Returns item drops when it dies. */
  damage(m: Mob, dmg: number, fromX: number, fromZ: number, ctx: MobCtx): { id: number; count: number }[] {
    if (m.dead > 0) return [];
    m.hp -= dmg;
    m.hurt = 0.45;
    const dx = m.x - fromX, dz = m.z - fromZ, l = Math.hypot(dx, dz) || 1;
    m.vx += (dx / l) * 5; m.vz += (dz / l) * 5; m.vy = 5;
    m.panic = m.spec.hostile ? 0 : 4;
    if (!m.spec.hostile) m.yaw = Math.atan2(dx, dz);
    ctx.sound(m.type + '_hurt', m.x, m.y, m.z);
    if (m.hp > 0) return [];
    this.kill(m, ctx);
    return this.drops(m);
  }

  private drops(m: Mob) {
    const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
    switch (m.type) {
      case 'pig': return [{ id: I.RAW_PORK, count: r(1, 3) }];
      case 'cow': return [{ id: I.RAW_BEEF, count: r(1, 3) }, { id: I.LEATHER, count: r(0, 2) }];
      case 'sheep': return [{ id: B.WOOL + m.woolColor, count: 1 }, ...(Math.random() < 0.5 ? [{ id: B.WOOL + m.woolColor, count: 1 }] : [])];
      case 'chicken': return [{ id: I.RAW_CHICKEN, count: 1 }, { id: I.FEATHER, count: r(0, 2) }];
      case 'zombie': return [{ id: I.ROTTEN_FLESH, count: r(0, 2) }, ...(Math.random() < 0.05 ? [{ id: I.IRON_INGOT, count: 1 }] : [])];
      case 'skeleton': return [{ id: I.BONE, count: r(0, 2) }, { id: I.ARROW, count: r(0, 2) }];
      case 'creeper': return [{ id: I.GUNPOWDER, count: r(0, 2) }];
      case 'villager': return [];
    }
  }

  /** nearest mob hit by a ray */
  raycast(o: THREE.Vector3, d: THREE.Vector3, maxDist: number): { mob: Mob; dist: number } | null {
    let best: { mob: Mob; dist: number } | null = null;
    for (const m of this.mobs) {
      if (m.dead > 0) continue;
      const hw = m.spec.hw + 0.1;
      const min = [m.x - hw, m.y, m.z - hw], max = [m.x + hw, m.y + m.spec.h, m.z + hw];
      const org = [o.x, o.y, o.z], dir = [d.x, d.y, d.z];
      let t0 = 0, t1 = maxDist, ok = true;
      for (let k = 0; k < 3 && ok; k++) {
        if (Math.abs(dir[k]) < 1e-8) { if (org[k] < min[k] || org[k] > max[k]) ok = false; }
        else {
          let a = (min[k] - org[k]) / dir[k], b = (max[k] - org[k]) / dir[k];
          if (a > b) [a, b] = [b, a];
          t0 = Math.max(t0, a); t1 = Math.min(t1, b);
          if (t0 > t1) ok = false;
        }
      }
      if (ok && (!best || t0 < best.dist)) best = { mob: m, dist: t0 };
    }
    return best;
  }

  // ---------------------------------------------------------------- spawning
  /** true when no light source (torch, lava...) is close to the spot */
  private isDark(x: number, y: number, z: number): boolean {
    const w = this.world;
    for (let dy = -2; dy <= 3; dy++)
      for (let dz = -6; dz <= 6; dz++)
        for (let dx = -6; dx <= 6; dx++) {
          const id = w.getBlock(x + dx, y + dy, z + dz);
          if (id > 0 && LIGHT[id] > 0) return false;
        }
    return true;
  }

  private trySpawn(ctx: MobCtx) {
    const w = this.world;
    const hostile = this.count(true);
    const night = ctx.daylight < 0.25;
    if (hostile >= (night ? 9 : 5) * this.nTargets) return;
    const ang = Math.random() * Math.PI * 2;
    const dist = 18 + Math.random() * 16;
    const x = Math.floor(ctx.px + Math.cos(ang) * dist), z = Math.floor(ctx.pz + Math.sin(ang) * dist);
    const top = w.columnTop(x, z);
    if (top < 1) return;
    {
      // hostile mobs: on the surface only at night, or deep underground in the dark (never on a sunlit surface by day)
      let y: number;
      const natural = w.terrain.height(x, z);
      if (night && Math.random() < 0.65) {
        y = top;
        if (isLeaves(w.getBlock(x, y, z))) return;
      } else {
        y = -1;
        for (let k = 0; k < 8; k++) {
          const yy = Math.floor(ctx.py) + Math.floor((Math.random() - 0.5) * 16);
          if (yy < 3 || natural - yy < 7) continue;
          if (w.getBlock(x, yy, z) === B.AIR && w.getBlock(x, yy + 1, z) === B.AIR && SOLID[w.getBlock(x, yy - 1, z)]) { y = yy - 1; break; }
        }
        if (y < 0) return;
      }
      const below = w.getBlock(x, y, z);
      if (!SOLID[below] || w.getBlock(x, y + 1, z) !== B.AIR || w.getBlock(x, y + 2, z) !== B.AIR) return;
      if (!this.isDark(x, y + 1, z)) return;
      const r = Math.random();
      const type: MobType = r < 0.45 ? 'zombie' : r < 0.75 ? 'skeleton' : 'creeper';
      const n = type === 'zombie' && Math.random() < 0.3 ? 2 : 1;
      for (let i = 0; i < n; i++) this.spawn(type, x + 0.5 + i * 0.6, y + 1.01, z + 0.5);
    }
  }

  private villT = 0;
  /** keep up to five villagers alive in every village near the player */
  villageTick(dt: number, villages: { cx: number; cz: number; y: number }[]) {
    this.villT -= dt;
    if (this.villT > 0) return;
    this.villT = 3;
    for (const v of villages) {
      let n = 0;
      for (const m of this.mobs) if (m.type === 'villager' && Math.hypot(m.x - v.cx, m.z - v.cz) < 30) n++;
      if(n>=5)continue;
      // Try the centre of road cells, not roofs, crops, water or the well.
      for(let k=0;k<12;k++){
        const step=(k+Math.floor(Math.random()*8))%8,dir=step%2?1:-1;
        const dist=4+Math.floor(Math.random()*6);
        const x=v.cx+0.5+(step<4?dist*dir:0), z=v.cz+0.5+(step<4?0:dist*dir);
        const floor=this.world.getBlock(Math.floor(x),v.y,Math.floor(z));
        if(!SOLID[floor]||isLava(floor)||overlaps(this.world,x,v.y+1.01,z,0.3,1.8)||
           this.world.getBlock(Math.floor(x),v.y+1,Math.floor(z))!==B.AIR||
           this.mobs.some(other=>Math.abs(other.x-x)<0.9 && Math.abs(other.z-z)<0.9))continue;
        const m=this.spawn('villager',x,v.y+1.01,z,n%3);
        m.home={x:v.cx+0.5,z:v.cz+0.5};break;
      }
    }
  }
}

const WOOL_TINTS: THREE.Color[] = [
  new THREE.Color(1, 1, 1), new THREE.Color(0.7, 0.7, 0.72), new THREE.Color(0.42, 0.42, 0.45), new THREE.Color(0.22, 0.22, 0.24),
  new THREE.Color(1, 0.45, 0.45), new THREE.Color(1, 0.7, 0.35), new THREE.Color(1, 0.95, 0.4), new THREE.Color(0.55, 1, 0.45),
  new THREE.Color(0.45, 0.6, 0.35), new THREE.Color(0.4, 0.85, 0.9), new THREE.Color(0.4, 0.5, 1), new THREE.Color(0.7, 0.45, 0.95), new THREE.Color(0.95, 0.5, 0.9),
  new THREE.Color(1, 0.7, 0.8), new THREE.Color(0.6, 0.4, 0.28),
];

const tmpLit = new THREE.Color();
function lightTop(world:World,m:Mob){
  const x=Math.floor(m.x),z=Math.floor(m.z);
  if(x!==m.lightX||z!==m.lightZ||m.age>=(m.lightAge??0)){
    if(x!==m.lightX||z!==m.lightZ)m.terrainHeight=undefined;
    m.lightX=x;m.lightZ=z;m.lightAge=m.age+0.22+(m.id%7)*0.012;m.lightY=world.columnTop(x,z);
  }
  return m.lightY!;
}
function w2(ctx: MobCtx, world: World, m: Mob): THREE.Color {
  const exposed = lightTop(world,m) <= Math.floor(m.y + 0.5);
  tmpLit.copy(ctx.bright);
  if (!exposed) tmpLit.multiplyScalar(0.55).addScalar(0.1);
  return tmpLit;
}
