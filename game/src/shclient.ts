// 1.1.2 Shooter, client side: first-person guns, firing (hitscan against the other players), tracers, grenades, HUD
import * as THREE from 'three';
import { SH_W, shSolid, shIsGun, SH_FUSE, SH_PISTOL, SH_RIFLE, SH_SHOTGUN, SH_SNIPER, SH_NADE, SH_MED, type ShWeapon } from './shooter';
import type { RemotePlayers } from './online';

export interface ShDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  block(x: number, y: number, z: number): number;
  remotes: RemotePlayers;
  sparks(x: number, y: number, z: number, r: number, g: number, b: number, count?: number, speed?: number, life?: number, size?: number): void;
  sfx(name: string, x?: number, y?: number, z?: number): void;
  send(m: Record<string, unknown>): void;
  sendX(k: string, data: Record<string, unknown>): void;
  explode(x: number, y: number, z: number): void;
  t(k: string, v?: Record<string, string | number>): string;
}
/** what the game tells the gun every frame */
export interface ShInput { held: number; fire: boolean; aim: boolean; can: boolean; moving: boolean; ground: boolean; crouch: boolean; view0: boolean }
interface Nade { mesh: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; t: number; own: boolean; from: string }
interface Tracer { line: THREE.Mesh; t: number; life: number }

const NADE_G = 20;
const r2 = (v: number) => Math.round(v * 100) / 100;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export class ShClient {
  on = false;
  ammo: Record<number, number> = {};
  reloadT = 0; reloadW = 0;
  cool = 0;
  /** semi-automatic guns: the trigger must be released between shots */
  latch = false;
  /** 0 = from the hip, 1 = aiming down the sights */
  aimK = 0;
  kickT = 0; flashT = 0; equipT = 0; lastHeld = 0;
  /** recoil for the camera (the game applies and clears it) */
  kick = { p: 0, y: 0 };
  gun = new THREE.Group();
  models: Record<number, THREE.Group> = {};
  muzzle: THREE.Mesh;
  nades: Nade[] = [];
  tracers: Tracer[] = [];
  hud: HTMLElement;
  ammoEl: HTMLElement; hitEl: HTMLElement; scoreEl: HTMLElement; feedEl: HTMLElement; scopeEl: HTMLElement; rlEl: HTMLElement; nadeEl: HTMLElement;
  hitT = 0;
  private tmpO = new THREE.Vector3();
  private tmpD = new THREE.Vector3();
  private tmpV = new THREE.Vector3();
  private nadeGeo = new THREE.BoxGeometry(0.16, 0.2, 0.16);
  private nadeMat = new THREE.MeshBasicMaterial({ color: 0x55703a });
  private trMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.85, depthWrite: false });
  private trGeo = new THREE.BoxGeometry(0.035, 0.035, 1);

  constructor(private d: ShDeps) {
    const box = (w: number, h: number, l: number, color: number, x: number, y: number, z: number, g: THREE.Group) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z); m.layers.set(1); g.add(m); return m;
    };
    const skin = 0xd99f7a, dark = 0x2c2e33, metal = 0x4a4e57, wood = 0x7a4a24, olive = 0x4f6a34;
    const defs: [number, (g: THREE.Group) => void][] = [
      [SH_PISTOL, (g) => { box(0.06, 0.07, 0.24, metal, 0, 0, -0.06, g); box(0.05, 0.13, 0.07, dark, 0, -0.09, 0.03, g); box(0.08, 0.08, 0.1, skin, 0, -0.12, 0.05, g); }],
      [SH_RIFLE, (g) => {
        box(0.07, 0.09, 0.5, dark, 0, 0, -0.1, g); box(0.035, 0.035, 0.26, metal, 0, 0.01, -0.46, g); box(0.05, 0.15, 0.07, metal, 0, -0.11, -0.12, g);
        box(0.06, 0.1, 0.2, wood, 0, -0.03, 0.22, g); box(0.03, 0.05, 0.08, metal, 0, 0.07, -0.05, g); box(0.08, 0.08, 0.1, skin, 0.01, -0.09, 0.06, g); box(0.08, 0.07, 0.1, skin, -0.02, -0.06, -0.3, g);
      }],
      [SH_SHOTGUN, (g) => {
        box(0.07, 0.08, 0.62, metal, 0, 0, -0.14, g); box(0.08, 0.07, 0.18, wood, 0, -0.06, -0.3, g); box(0.065, 0.11, 0.2, wood, 0, -0.03, 0.24, g);
        box(0.08, 0.08, 0.1, skin, 0.01, -0.09, 0.07, g); box(0.08, 0.07, 0.1, skin, -0.02, -0.1, -0.3, g);
      }],
      [SH_SNIPER, (g) => {
        box(0.06, 0.07, 0.78, olive, 0, 0, -0.2, g); box(0.03, 0.03, 0.3, dark, 0, 0.01, -0.7, g); box(0.05, 0.05, 0.26, dark, 0, 0.08, -0.08, g);
        box(0.065, 0.12, 0.22, olive, 0, -0.04, 0.26, g); box(0.08, 0.08, 0.1, skin, 0.01, -0.09, 0.06, g);
      }],
      [SH_NADE, (g) => { box(0.11, 0.13, 0.11, olive, 0, 0, 0, g); box(0.04, 0.04, 0.04, metal, 0, 0.09, 0, g); box(0.1, 0.09, 0.1, skin, 0.02, -0.09, 0.02, g); }],
      [SH_MED, (g) => {
        box(0.18, 0.13, 0.08, 0xf2f2f2, 0, 0, 0, g); box(0.1, 0.03, 0.085, 0xd82e30, 0, 0, 0, g); box(0.03, 0.1, 0.085, 0xd82e30, 0, 0, 0, g); box(0.1, 0.09, 0.1, skin, 0.05, -0.09, 0.02, g);
      }],
    ];
    for (const [id, make] of defs) { const g = new THREE.Group(); make(g); g.visible = false; this.models[id] = g; this.gun.add(g); }
    this.muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.9 }));
    this.muzzle.layers.set(1); this.muzzle.visible = false;
    this.gun.add(this.muzzle);
    this.gun.visible = false;
    d.camera.add(this.gun);
    const hud = document.createElement('div');
    hud.id = 'sh-hud'; hud.className = 'hidden';
    hud.innerHTML = '<div id="sh-scope"></div><div id="sh-hit"></div><div id="sh-score"></div><div id="sh-feed"></div><div id="sh-ammo"><b></b><span></span><i id="sh-rl"></i></div><div id="sh-nades"></div>';
    document.getElementById('hud')!.appendChild(hud);
    this.hud = hud;
    const q = (s: string) => hud.querySelector(s) as HTMLElement;
    this.ammoEl = q('#sh-ammo'); this.hitEl = q('#sh-hit'); this.scoreEl = q('#sh-score'); this.feedEl = q('#sh-feed');
    this.scopeEl = q('#sh-scope'); this.rlEl = q('#sh-rl'); this.nadeEl = q('#sh-nades');
  }

  start() { this.on = true; this.hud.classList.remove('hidden'); this.reset(); this.feedEl.replaceChildren(); this.scoreEl.replaceChildren(); }
  stop() {
    this.on = false; this.hud.classList.add('hidden'); this.gun.visible = false; this.aimK = 0;
    for (const n of this.nades) this.d.scene.remove(n.mesh);
    for (const t of this.tracers) this.d.scene.remove(t.line);
    this.nades = []; this.tracers = [];
    document.body.classList.remove('sh-scoped');
  }
  /** full magazines (a new life) */
  reset() {
    for (const w of Object.values(SH_W)) this.ammo[w.id] = w.mag;
    this.reloadT = 0; this.cool = 0; this.latch = false; this.aimK = 0;
  }
  weapon(id: number): ShWeapon | null { return SH_W[id] ?? null; }
  reloading() { return this.reloadT > 0; }
  reload(id: number) {
    const w = SH_W[id];
    if (!w || this.reloadT > 0 || this.ammo[w.id] >= w.mag) return;
    this.reloadT = w.reload / 1000; this.reloadW = w.id;
    this.d.sfx('reload');
  }
  /** distance to the first bullet-stopping block along the ray (Infinity = none within max) */
  blockDist(o: THREE.Vector3, dir: THREE.Vector3, max: number) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    const sx = Math.sign(dir.x), sy = Math.sign(dir.y), sz = Math.sign(dir.z);
    const dx = sx ? Math.abs(1 / dir.x) : Infinity, dy = sy ? Math.abs(1 / dir.y) : Infinity, dz = sz ? Math.abs(1 / dir.z) : Infinity;
    let tx = sx > 0 ? (x + 1 - o.x) * dx : sx < 0 ? (o.x - x) * dx : Infinity;
    let ty = sy > 0 ? (y + 1 - o.y) * dy : sy < 0 ? (o.y - y) * dy : Infinity;
    let tz = sz > 0 ? (z + 1 - o.z) * dz : sz < 0 ? (o.z - z) * dz : Infinity;
    let t = 0;
    while (t <= max) {
      if (shSolid(this.d.block(x, y, z))) return t;
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += dx; }
      else if (ty < tz) { y += sy; t = ty; ty += dy; }
      else { z += sz; t = tz; tz += dz; }
    }
    return Infinity;
  }
  /** every frame: trigger, reload, aiming, the gun model, tracers, grenades, HUD; returns the FOV factor (zoom) */
  frame(dt: number, s: ShInput) {
    const w = SH_W[s.held] ?? null;
    if (s.held !== this.lastHeld) {
      this.lastHeld = s.held; this.equipT = 0.25; this.latch = true;
      if (this.reloadT > 0 && this.reloadW !== s.held) this.reloadT = 0;
    }
    this.equipT = Math.max(0, this.equipT - dt);
    this.cool -= dt;
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloadT = 0;
        const rw = SH_W[this.reloadW];
        if (rw) this.ammo[rw.id] = rw.mag;
        this.d.sfx('click');
      }
    }
    const aiming = !!w && s.aim && s.can && this.reloadT <= 0;
    this.aimK += (+aiming - this.aimK) * Math.min(1, dt * (w?.id === SH_SNIPER ? 9 : 12));
    if (!s.fire) this.latch = false;
    if (w && s.fire && s.can && this.cool <= 0 && this.reloadT <= 0 && this.equipT <= 0 && (w.auto || !this.latch)) {
      this.latch = true;
      if ((this.ammo[w.id] ?? 0) <= 0) { this.d.sfx('gun_empty'); this.cool = 0.25; this.reload(w.id); }
      else this.shoot(w, s);
    }
    if (w && (this.ammo[w.id] ?? 0) <= 0 && this.reloadT <= 0 && !s.fire) this.reload(w.id);
    // the gun in the hands (hidden while looking through the sniper scope)
    const show = this.on && s.view0 && (shIsGun(s.held) || s.held === SH_NADE || s.held === SH_MED);
    this.gun.visible = show && !(w?.id === SH_SNIPER && this.aimK > 0.8);
    for (const [id, g] of Object.entries(this.models)) g.visible = Number(id) === s.held;
    if (show) {
      const a = this.aimK, k = Math.max(0, this.kickT), tm = performance.now() / 1000, bob = s.moving && s.ground ? 1 : 0.15;
      const rl = this.reloadT > 0 ? Math.sin(Math.min(1, 1 - this.reloadT / ((SH_W[this.reloadW]?.reload ?? 1000) / 1000)) * Math.PI) : 0;
      this.gun.position.set(
        0.27 * (1 - a) + Math.sin(tm * 7) * 0.012 * bob * (1 - a),
        -0.25 * (1 - a) - 0.155 * a + Math.abs(Math.cos(tm * 7)) * 0.01 * bob - rl * 0.12 - this.equipT * 1.2,
        -0.5 * (1 - a) - 0.36 * a + k * 0.5,
      );
      this.gun.rotation.set(k * 2.2 + rl * 0.7, (1 - a) * 0.06, rl * 0.4);
    }
    this.kickT = Math.max(0, this.kickT - dt * 0.6);
    this.flashT -= dt;
    this.muzzle.visible = this.flashT > 0 && !!w;
    if (w) {
      const len = w.id === SH_PISTOL ? 0.2 : w.id === SH_SNIPER ? 0.85 : w.id === SH_SHOTGUN ? 0.46 : 0.6;
      this.muzzle.position.set(0, 0.01, -len); this.muzzle.rotation.z = Math.random() * 3;
    }
    this.tickNades(dt);
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.t += dt;
      (tr.line.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - tr.t / tr.life));
      if (tr.t >= tr.life) { this.d.scene.remove(tr.line); (tr.line.material as THREE.Material).dispose(); this.tracers.splice(i, 1); }
    }
    this.hitT -= dt;
    this.hitEl.classList.toggle('on', this.hitT > 0);
    const scoped = !!w && w.id === SH_SNIPER && this.aimK > 0.8;
    this.scopeEl.classList.toggle('on', scoped);
    document.body.classList.toggle('sh-scoped', scoped);
    if (w) {
      const n = this.ammo[w.id] ?? 0, name = this.d.t('sh.w.' + w.key), a = `${n}`, b = `/ ${w.mag}`;
      const be = this.ammoEl.querySelector('b')!, se = this.ammoEl.querySelector('span')!;
      if (be.textContent !== a) be.textContent = a;
      if (se.textContent !== b + ' · ' + name) se.textContent = b + ' · ' + name;
      this.ammoEl.classList.toggle('low', n <= Math.ceil(w.mag / 4));
      this.ammoEl.classList.remove('hidden');
      this.rlEl.style.width = this.reloadT > 0 ? `${Math.round((1 - this.reloadT / (w.reload / 1000)) * 100)}%` : '0';
    } else this.ammoEl.classList.add('hidden');
    return 1 + ((w?.zoom ?? 1) - 1) * this.aimK;
  }
  private shoot(w: ShWeapon, s: ShInput) {
    const cam = this.d.camera;
    this.ammo[w.id]--;
    this.cool = w.rate / 1000;
    const o = this.tmpO.copy(cam.position), dir = cam.getWorldDirection(this.tmpD).clone();
    const spread = (w.hip + (w.ads - w.hip) * this.aimK) * (s.moving ? 1.5 : 1) * (s.ground ? 1 : 2) * (s.crouch ? 0.7 : 1);
    const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(dir, up).normalize(), up2 = new THREE.Vector3().crossVectors(right, dir).normalize();
    const hits: [string, number][] = [];
    let first: THREE.Vector3 | null = null, head = false;
    for (let i = 0; i < w.pellets; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
      const pd = dir.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up2, Math.sin(a) * r).normalize();
      const bd = this.blockDist(o, pd, w.range);
      const ph = this.d.remotes.raycast(o, pd, Math.min(w.range, bd));
      let end: THREE.Vector3;
      if (ph && ph.dist < bd) {
        end = o.clone().addScaledVector(pd, ph.dist);
        const hs = end.y - ph.y > ph.h * 0.78;
        head ||= hs;
        hits.push([ph.id, hs ? 1 : 0]);
        this.d.sparks(end.x, end.y, end.z, 0.75, 0.05, 0.05, 6, 2.5, 0.35, 0.07);
      } else {
        end = o.clone().addScaledVector(pd, Math.min(bd, w.range));
        if (bd < Infinity) { this.d.sparks(end.x, end.y, end.z, 0.85, 0.8, 0.7, 4, 2, 0.3, 0.05); this.d.sparks(end.x, end.y, end.z, 0.4, 0.38, 0.35, 3, 1, 0.6, 0.08); }
      }
      first ??= end;
      if (i < 3) this.tracer(this.muzzleWorld(), end, 0.07);
    }
    if (hits.length) {
      this.d.send({ t: 'sh', w: w.id, h: hits });
      for (const [id] of hits) this.d.remotes.flash(id);
      this.hitT = 0.15;
      this.hitEl.classList.toggle('hs', head);
      this.d.sfx(head ? 'headshot' : 'hitmark');
    }
    const e = first!;
    this.d.sendX('shot', { w: w.id, x: r2(o.x), y: r2(o.y - 0.2), z: r2(o.z), ex: r2(e.x), ey: r2(e.y), ez: r2(e.z) });
    this.d.sfx('gun_' + w.key);
    this.kickT = Math.min(0.12, this.kickT + (w.id === SH_SNIPER || w.id === SH_SHOTGUN ? 0.1 : 0.04));
    this.flashT = 0.05;
    const k = w.recoil * (1 - this.aimK * 0.4);
    this.kick.p += k; this.kick.y += (Math.random() - 0.5) * k * 0.6;
  }
  private muzzleWorld() {
    this.gun.updateMatrixWorld(true);
    return this.gun.visible ? this.muzzle.getWorldPosition(new THREE.Vector3()) : this.d.camera.position.clone().add(new THREE.Vector3(0, -0.15, 0));
  }
  private tracer(a: THREE.Vector3, b: THREE.Vector3, life = 0.08) {
    const len = a.distanceTo(b);
    if (len < 0.5 || this.tracers.length > 40) return;
    const m = new THREE.Mesh(this.trGeo, this.trMat.clone());
    m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.scale.set(1, 1, len);
    this.d.scene.add(m);
    this.tracers.push({ line: m, t: 0, life });
  }
  /** somebody else fired: tracer, muzzle sparks, impact, sound */
  onShot(_from: string, m: any) {
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const w = SH_W[n(m.w)];
    if (!w) return;
    const a = new THREE.Vector3(n(m.x), n(m.y), n(m.z)), b = new THREE.Vector3(n(m.ex), n(m.ey), n(m.ez));
    if (a.distanceTo(b) > 250) return;
    const dir = b.clone().sub(a).normalize();
    this.tracer(a.clone().addScaledVector(dir, 0.6), b, 0.1);
    this.d.sparks(a.x + dir.x * 0.7, a.y + dir.y * 0.7, a.z + dir.z * 0.7, 1, 0.85, 0.4, 3, 1.5, 0.12, 0.08);
    this.d.sparks(b.x, b.y, b.z, 0.8, 0.75, 0.65, 3, 1.5, 0.25, 0.05);
    this.d.sfx('gun_' + w.key, a.x, a.y, a.z);
  }
  throwNade(myId: string) {
    const cam = this.d.camera, dir = cam.getWorldDirection(this.tmpV).clone();
    const p = cam.position.clone().addScaledVector(dir, 0.4), v = dir.multiplyScalar(17).add(new THREE.Vector3(0, 3.5, 0));
    this.addNade(p, v, true, myId);
    this.d.sendX('nade', { x: r2(p.x), y: r2(p.y), z: r2(p.z), vx: r2(v.x), vy: r2(v.y), vz: r2(v.z) });
    this.d.sfx('nade_pin');
  }
  onNade(from: string, m: any) {
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-300, Math.min(300, v)) : 0);
    this.addNade(new THREE.Vector3(n(m.x), n(m.y), n(m.z)), new THREE.Vector3(n(m.vx), n(m.vy), n(m.vz)), false, from);
  }
  /** somebody's grenade went off: remove their flying copy closest to the blast */
  onBoom(from: string, x: number, y: number, z: number) {
    let bi = -1, bd = 12;
    this.nades.forEach((n, i) => {
      if (n.own || n.from !== from) return;
      const d = n.p.distanceTo(this.tmpV.set(x, y, z));
      if (d < bd) { bd = d; bi = i; }
    });
    if (bi >= 0) { this.d.scene.remove(this.nades[bi].mesh); this.nades.splice(bi, 1); }
  }
  private addNade(p: THREE.Vector3, v: THREE.Vector3, own: boolean, from: string) {
    const m = new THREE.Mesh(this.nadeGeo, this.nadeMat);
    m.position.copy(p);
    this.d.scene.add(m);
    this.nades.push({ mesh: m, p: p.clone(), v: v.clone(), t: 0, own, from });
  }
  private tickNades(dt: number) {
    const solid = (x: number, y: number, z: number) => shSolid(this.d.block(Math.floor(x), Math.floor(y), Math.floor(z)));
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i];
      n.t += dt;
      const h = dt / 3;
      for (let s = 0; s < 3; s++) {
        n.v.y -= NADE_G * h;
        for (const ax of ['x', 'y', 'z'] as const) {
          const nv = n.p[ax] + n.v[ax] * h, q = n.p.clone();
          q[ax] = nv;
          if (solid(q.x, q.y - (ax === 'y' && n.v.y < 0 ? 0.1 : 0), q.z)) {
            const sp = Math.abs(n.v[ax]);
            n.v[ax] *= -0.35;
            if (ax === 'y') { n.v.x *= 0.7; n.v.z *= 0.7; }
            if (sp > 3) this.d.sfx('nade_bounce', n.p.x, n.p.y, n.p.z);
          } else n.p[ax] = nv;
        }
      }
      n.mesh.position.copy(n.p);
      n.mesh.rotation.x += dt * n.v.length() * 0.8;
      n.mesh.rotation.z += dt * 3;
      if (Math.random() < dt * 10) this.d.sparks(n.p.x, n.p.y + 0.15, n.p.z, 1, 0.6, 0.2, 1, 0.5, 0.3, 0.04);
      const fuse = SH_FUSE / 1000;
      if (n.t >= fuse || (!n.own && n.t > fuse + 1.2)) {
        this.d.scene.remove(n.mesh);
        this.nades.splice(i, 1);
        if (n.own && n.t >= fuse) this.d.explode(n.p.x, n.p.y + 0.2, n.p.z); // my grenade: I make it explode (damage + the message to the others)
      }
    }
  }
  /** touch aim assist: pull the view a little towards a visible enemy near the crosshair */
  assist(dt: number, yaw: number, pitch: number, k: number) {
    const cam = this.d.camera, p = cam.position, dir = cam.getWorldDirection(this.tmpD);
    let best: { dy: number; dp: number; s: number } | null = null;
    for (const o of this.d.remotes.targets()) {
      if (!o.alive) continue;
      const dx = o.x - p.x, dy = o.y + 1.2 - p.y, dz = o.z - p.z, len = Math.hypot(dx, dy, dz);
      if (len > 70 || len < 1) continue;
      const cos = (dx * dir.x + dy * dir.y + dz * dir.z) / len, ang = Math.acos(Math.min(1, cos));
      if (ang > Math.min(0.2, 1.4 / len + 0.03) || this.blockDist(p, this.tmpV.set(dx / len, dy / len, dz / len), len) < len - 0.5) continue;
      const ty = Math.atan2(-dx, -dz), tp = Math.atan2(dy, Math.hypot(dx, dz));
      let d = ty - yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (!best || ang < best.s) best = { dy: d, dp: tp - pitch, s: ang };
    }
    if (!best) return null;
    const f = Math.min(1, dt * 6 * k);
    return { yaw: yaw + best.dy * f, pitch: pitch + best.dp * f };
  }
  /** scoreboard: top 5 (+ me) as [pid, nick, kills, deaths] */
  score(sc: [string, string, number, number][], me: string, goal: number) {
    const top = sc.slice(0, 5), mi = sc.findIndex((r) => r[0] === me);
    if (mi >= 5) top.push(sc[mi]);
    this.scoreEl.innerHTML = `<div class="sh-goal">${this.d.t('sh.goal', { n: goal })}</div>` +
      top.map((r) => `<div class="${r[0] === me ? 'me' : ''}"><span>${sc.indexOf(r) + 1}. ${esc(r[1])}</span><b>${r[2]}</b><i>${r[3]}</i></div>`).join('');
  }
  /** kill feed line */
  feed(by: string | null, victim: string, w: number, hs: boolean, me: boolean) {
    const el = document.createElement('div');
    el.className = me ? 'me' : '';
    const wn = w ? this.d.t(w === SH_NADE ? 'sh.w.nade' : 'sh.w.' + (SH_W[w]?.key ?? 'rifle')) : '';
    el.innerHTML = by ? `<b>${esc(by)}</b> <span>[${esc(wn)}${hs ? ' · ' + esc(this.d.t('sh.hs')) : ''}]</span> <b>${esc(victim)}</b>` : `<b>${esc(victim)}</b> <span>☠</span>`;
    this.feedEl.prepend(el);
    while (this.feedEl.children.length > 5) this.feedEl.lastChild!.remove();
    setTimeout(() => el.remove(), 7000);
  }
  /** where the hit came from (angle relative to the view) */
  hurtDir(a: number) {
    const el = document.createElement('div');
    el.className = 'sh-dir';
    el.style.transform = `rotate(${-a}rad)`;
    this.hud.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
  nadeCount(n: number) { this.nadeEl.textContent = n ? `● ${n}` : ''; }
}
