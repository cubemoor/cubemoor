// 1.1.2: light effects found while meshing (Chunk.fx): torch glow + embers, the disco ball (a spinning mirror ball with
// coloured beams and twinkles) and dance floors (the tiles flash in colours to a 120 bpm beat).
// Everything is batched (one Points for all glows, one for embers, one InstancedMesh for the floors) and capped.
import * as THREE from 'three';
import { B } from './blocks';
import { CS } from './dims';
import type { World } from './world';

const MAX_GLOW = 64, MAX_EMBER = 160, MAX_FLOOR = 400, MAX_BALL = 8;
const FLOOR_COLS = [0xff3fb4, 0x2fe0ff, 0xffd630, 0x5cff5a, 0xff8a2a, 0x9a5cff].map((c) => new THREE.Color(c));

function radial(stops: [number, string][], n = 64) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d')!; const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [k, c] of stops) r.addColorStop(k, c);
  g.fillStyle = r; g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t;
}
function mirrorTex() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const g = cv.getContext('2d')!;
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 64; y += 6) for (let x = 0; x < 128; x += 6) {
    const v = 120 + rnd() * 135 | 0; g.fillStyle = `rgb(${v},${v},${Math.min(255, v + 12)})`; g.fillRect(x, y, 5, 5);
    if (rnd() < 0.06) { g.fillStyle = ['#ff6fd0', '#6ff0ff', '#fff07a'][rnd() * 3 | 0]; g.fillRect(x, y, 5, 5); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.NearestFilter; return t;
}

interface Ball { key: string; g: THREE.Group; spin: THREE.Object3D; beams: THREE.Mesh[]; tw: THREE.Sprite[]; ph: number }

export class LightFx {
  private root = new THREE.Group();
  private glowGeo = new THREE.BufferGeometry();
  private glowPos = new Float32Array(MAX_GLOW * 3);
  private glowCol = new Float32Array(MAX_GLOW * 3);
  private glow: THREE.Points;
  private emGeo = new THREE.BufferGeometry();
  private emPos = new Float32Array(MAX_EMBER * 3);
  private emCol = new Float32Array(MAX_EMBER * 3);
  private em: { x: number; y: number; z: number; vx: number; vz: number; t: number; life: number }[] = [];
  private embers: THREE.Points;
  private floor: THREE.InstancedMesh;
  private floorList: number[] = [];
  private torches: number[] = [];
  private balls = new Map<string, Ball>();
  private ballGeo = new THREE.SphereGeometry(0.3, 18, 12);
  private ballMat = new THREE.MeshBasicMaterial({ map: mirrorTex() });
  private chainGeo = new THREE.BoxGeometry(0.03, 0.2, 0.03);
  private chainMat = new THREE.MeshBasicMaterial({ color: 0x777788 });
  private beamGeo: THREE.ConeGeometry;
  private beamMats: THREE.MeshBasicMaterial[] = [];
  private twMat: THREE.SpriteMaterial;
  private scanT = 99;
  private time = 0;
  private emT = 0;
  constructor(scene: THREE.Scene) {
    scene.add(this.root);
    const glowTex = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
    this.glowGeo.setAttribute('position', new THREE.BufferAttribute(this.glowPos, 3));
    this.glowGeo.setAttribute('color', new THREE.BufferAttribute(this.glowCol, 3));
    this.glow = new THREE.Points(this.glowGeo, new THREE.PointsMaterial({ map: glowTex, size: 1.1, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.glow.frustumCulled = false; this.glow.renderOrder = 3;
    const emTex = radial([[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']], 16);
    this.emGeo.setAttribute('position', new THREE.BufferAttribute(this.emPos, 3));
    this.emGeo.setAttribute('color', new THREE.BufferAttribute(this.emCol, 3));
    this.embers = new THREE.Points(this.emGeo, new THREE.PointsMaterial({ map: emTex, size: 0.07, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.embers.frustumCulled = false; this.embers.renderOrder = 3;
    const pg = new THREE.PlaneGeometry(0.94, 0.94); pg.rotateX(-Math.PI / 2);
    this.floor = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAX_FLOOR);
    this.floor.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FLOOR * 3), 3);
    this.floor.count = 0; this.floor.frustumCulled = false; this.floor.renderOrder = 2;
    const bg = new THREE.ConeGeometry(0.55, 7, 10, 1, true); bg.translate(0, -3.5, 0); this.beamGeo = bg;
    for (const c of FLOOR_COLS) this.beamMats.push(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.twMat = new THREE.SpriteMaterial({ map: radial([[0, 'rgba(255,255,255,1)'], [0.15, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']], 32), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.root.add(this.glow, this.embers, this.floor);
  }

  clear() {
    for (const b of this.balls.values()) b.g.removeFromParent();
    this.balls.clear(); this.torches = []; this.floorList = []; this.floor.count = 0; this.em.length = 0;
    this.glowGeo.setDrawRange(0, 0); this.emGeo.setDrawRange(0, 0);
  }

  private scan(world: World, px: number, py: number, pz: number) {
    const ccx = Math.floor(px / CS), ccz = Math.floor(pz / CS);
    const tor: { d: number; x: number; y: number; z: number }[] = [];
    const flo: { d: number; x: number; y: number; z: number }[] = [];
    const seen = new Set<string>();
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const c = world.getChunk(ccx + dx, ccz + dz);
      if (!c || !c.meshed) continue;
      const f = c.fx;
      for (let i = 0; i < f.length; i += 4) {
        const k = f[i], x = f[i + 1], y = f[i + 2], z = f[i + 3];
        const d = (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2;
        if (k === 0) { if (d < 24 * 24) tor.push({ d, x, y, z }); }
        else if (k === 2) { if (d < 28 * 28) flo.push({ d, x, y, z }); }
        else if (k === 1 && d < 48 * 48) {
          const key = `${x},${y},${z}`;
          if (seen.size >= MAX_BALL) continue;
          seen.add(key);
          if (!this.balls.has(key)) this.balls.set(key, this.makeBall(key, x, y, z, world.isSolid(x, y + 1, z)));
        }
      }
    }
    for (const [k, b] of this.balls) if (!seen.has(k)) { b.g.removeFromParent(); this.balls.delete(k); }
    tor.sort((a, b) => a.d - b.d); flo.sort((a, b) => a.d - b.d);
    this.torches = []; for (const t of tor.slice(0, MAX_GLOW)) this.torches.push(t.x, t.y, t.z);
    this.floorList = []; for (const t of flo.slice(0, MAX_FLOOR)) this.floorList.push(t.x, t.y, t.z);
    const m = new THREE.Matrix4();
    this.floor.count = this.floorList.length / 3;
    for (let i = 0; i < this.floor.count; i++) { m.makeTranslation(this.floorList[i * 3] + 0.5, this.floorList[i * 3 + 1] + 0.004, this.floorList[i * 3 + 2] + 0.5); this.floor.setMatrixAt(i, m); }
    this.floor.instanceMatrix.needsUpdate = true;
  }

  private makeBall(key: string, x: number, y: number, z: number, hang: boolean): Ball {
    const g = new THREE.Group();
    g.position.set(x + 0.5, y + (hang ? 0.5 : 0.42), z + 0.5);
    const spin = new THREE.Group(); g.add(spin);
    spin.add(new THREE.Mesh(this.ballGeo, this.ballMat));
    if (hang) { const ch = new THREE.Mesh(this.chainGeo, this.chainMat); ch.position.y = 0.4; g.add(ch); }
    const beams: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(this.beamGeo, this.beamMats[i % this.beamMats.length]);
      const holder = new THREE.Group(); holder.rotation.y = (i / 8) * Math.PI * 2; holder.add(b); b.rotation.set(0, 0, 0.6 + (i % 3) * 0.35);
      spin.add(holder); beams.push(b);
    }
    const tw: THREE.Sprite[] = [];
    for (let i = 0; i < 5; i++) { const s = new THREE.Sprite(this.twMat); s.scale.setScalar(0.25); tw.push(s); g.add(s); }
    this.root.add(g);
    return { key, g, spin, beams, tw, ph: Math.random() * 10 };
  }

  update(dt: number, world: World | null, daylight: number, px: number, py: number, pz: number) {
    if (!world) { if (this.balls.size || this.torches.length || this.floor.count) this.clear(); return; }
    this.time += dt;
    this.scanT += dt;
    if (this.scanT > 0.6) { this.scanT = 0; this.scan(world, px, py, pz); }
    const t = this.time, night = 1 - daylight * 0.75;
    // torch glow: warm halo that flickers
    const nT = this.torches.length / 3;
    for (let i = 0; i < nT; i++) {
      const x = this.torches[i * 3], y = this.torches[i * 3 + 1], z = this.torches[i * 3 + 2];
      const fl = 0.8 + Math.sin(t * 11 + x * 3.1 + z * 1.7) * 0.1 + Math.sin(t * 23 + y * 5.3) * 0.08;
      const k = fl * 0.55 * night;
      this.glowPos[i * 3] = x; this.glowPos[i * 3 + 1] = y; this.glowPos[i * 3 + 2] = z;
      this.glowCol[i * 3] = k; this.glowCol[i * 3 + 1] = k * 0.72; this.glowCol[i * 3 + 2] = k * 0.38;
    }
    this.glowGeo.setDrawRange(0, nT);
    (this.glowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    // embers rising from the flames
    this.emT += dt * nT * 1.6;
    while (this.emT > 1) {
      this.emT -= 1;
      if (this.em.length >= MAX_EMBER || !nT) break;
      const i = (Math.random() * nT) | 0;
      this.em.push({ x: this.torches[i * 3] + (Math.random() - 0.5) * 0.06, y: this.torches[i * 3 + 1], z: this.torches[i * 3 + 2] + (Math.random() - 0.5) * 0.06, vx: (Math.random() - 0.5) * 0.12, vz: (Math.random() - 0.5) * 0.12, t: 0, life: 0.6 + Math.random() * 0.7 });
    }
    let n = 0;
    for (let i = this.em.length - 1; i >= 0; i--) {
      const e = this.em[i]; e.t += dt;
      if (e.t >= e.life) { this.em[i] = this.em[this.em.length - 1]; this.em.pop(); continue; }
      e.x += e.vx * dt; e.z += e.vz * dt; e.y += dt * 0.45;
      const k = 1 - e.t / e.life;
      this.emPos[n * 3] = e.x; this.emPos[n * 3 + 1] = e.y; this.emPos[n * 3 + 2] = e.z;
      this.emCol[n * 3] = k; this.emCol[n * 3 + 1] = k * (0.35 + 0.4 * k); this.emCol[n * 3 + 2] = k * 0.1;
      n++;
    }
    this.emGeo.setDrawRange(0, n);
    (this.emGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.emGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    // dance floor: every beat each tile picks a colour, then fades a bit
    if (this.floor.count) {
      const beat = t * 2, bi = Math.floor(beat), fr = beat - bi, pulse = 0.55 + 0.45 * Math.exp(-fr * 3.5);
      const col = this.floor.instanceColor!.array as Float32Array;
      for (let i = 0; i < this.floor.count; i++) {
        const x = this.floorList[i * 3], z = this.floorList[i * 3 + 2];
        const hsh = ((x * 73856093) ^ (z * 19349663) ^ (bi * 83492791)) >>> 0;
        const c = FLOOR_COLS[hsh % FLOOR_COLS.length];
        const on = (hsh >> 8) % 5 !== 0 ? 1 : 0.15;
        const k = pulse * on * (0.45 + 0.35 * night);
        col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
      }
      this.floor.instanceColor!.needsUpdate = true;
    }
    // disco balls
    for (const b of this.balls.values()) {
      b.spin.rotation.y += dt * 0.9;
      for (let i = 0; i < b.beams.length; i++) b.beams[i].rotation.z = 0.6 + (i % 3) * 0.35 + Math.sin(t * 0.8 + i) * 0.25;
      for (let i = 0; i < b.tw.length; i++) {
        const s = b.tw[i], ph = (t * 1.7 + i * 0.37 + b.ph) % 1;
        if (ph < 0.02) { const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.5) * 2.4; s.position.set(Math.cos(a) * Math.cos(e) * 0.31, Math.sin(e) * 0.31, Math.sin(a) * Math.cos(e) * 0.31); }
        s.scale.setScalar(0.28 * Math.sin(ph * Math.PI));
      }
    }
    for (const m of this.beamMats) m.opacity = 0.05 + 0.1 * night;
  }
}
export const isLightFx = (id: number) => id === B.DISCO || id === B.DFLOOR;
