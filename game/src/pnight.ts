// 1.0.8 "Pumpkin Night" (Halloween mode): candies on the ground, howl markers, the flashlight beam (3D) and the mode's HUD -
// ability buttons with candy costs and cooldowns, the candy counter, the pumpkin mask, the blinding flash, "BOO!" and the dawn.
import * as THREE from 'three';
import { candyIcon } from './hwcos';
import { pix } from './pixicons';

export const PN_SURV = 12, PN_PUMP = 7;
export interface PnAbility { k: string; cost: number; cd: number; icon: string; who: 's' | 'p' }
export const PN_ABS: PnAbility[] = [
  { k: 'dash', cost: 2, cd: 6000, icon: 'fly', who: 's' },
  { k: 'inv', cost: 4, cd: 16000, icon: 'ghost', who: 's' },
  { k: 'fl', cost: 3, cd: 10000, icon: 'flash', who: 's' },
  { k: 'bar', cost: 3, cd: 12000, icon: 'boards', who: 's' },
  { k: 'leap', cost: 2, cd: 6000, icon: 'jump', who: 'p' },
  { k: 'howl', cost: 3, cd: 20000, icon: 'howl', who: 'p' },
];
/** 1.0.9 Granny's Forest: free abilities with longer cooldowns (hiding works only next to a hiding place) */
export const GR_ABS: PnAbility[] = [
  { k: 'dash', cost: 0, cd: 9000, icon: 'fly', who: 's' },
  { k: 'inv', cost: 0, cd: 25000, icon: 'bush', who: 's' },
  { k: 'fl', cost: 0, cd: 22000, icon: 'flash', who: 's' },
];

function glowTex(rgb: string): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb},0.9)`); gr.addColorStop(0.35, `rgba(${rgb},0.35)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
function markTex(): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,90,40,0)'); gr.addColorStop(0.5, 'rgba(255,90,40,0.55)'); gr.addColorStop(1, 'rgba(255,90,40,0)');
  g.fillStyle = gr; g.fillRect(13, 0, 6, 64);
  g.fillStyle = '#1a0500'; g.fillRect(8, 6, 16, 16); g.fillStyle = '#ff6a1a'; g.fillRect(9, 7, 14, 14);
  g.fillStyle = '#ffe07a'; g.fillRect(11, 10, 3, 3); g.fillRect(18, 10, 3, 3); g.fillRect(12, 16, 8, 2);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; return t;
}

/** 3D bits of the mode */
export class PnFx {
  private group = new THREE.Group();
  private cand = new Map<number, { s: THREE.Sprite; g: THREE.Sprite; x: number; y: number; z: number; ph: number }>();
  private marks = new Map<string, { s: THREE.Sprite; until: number; x: number; y: number; z: number }>();
  private beams: { m: THREE.Mesh; t: number }[] = [];
  private candMat: THREE.SpriteMaterial; private glowMat: THREE.SpriteMaterial; private markMat: THREE.SpriteMaterial;
  private beamGeo = new THREE.ConeGeometry(2.6, 9, 20, 1, true);
  private t = 0;
  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    const ct = new THREE.TextureLoader().load(candyIcon()); ct.magFilter = THREE.NearestFilter; ct.minFilter = THREE.NearestFilter;
    this.candMat = new THREE.SpriteMaterial({ map: ct, transparent: true, alphaTest: 0.3, fog: false });
    this.glowMat = new THREE.SpriteMaterial({ map: glowTex('255,150,50'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.markMat = new THREE.SpriteMaterial({ map: markTex(), transparent: true, depthTest: false, depthWrite: false, fog: false });
    this.beamGeo.translate(0, -4.5, 0); this.beamGeo.rotateX(Math.PI / 2); // apex at the origin, opening along -z
  }
  setCandies(l: number[][]) { for (const id of [...this.cand.keys()]) this.removeCandy(id); this.addCandies(l); }
  addCandies(l: number[][]) {
    for (const [id, x, y, z] of l) {
      if (this.cand.has(id)) continue;
      const s = new THREE.Sprite(this.candMat); s.scale.setScalar(0.55);
      const g = new THREE.Sprite(this.glowMat); g.scale.setScalar(1.6);
      this.group.add(g, s);
      this.cand.set(id, { s, g, x, y, z, ph: Math.random() * 6 });
    }
  }
  removeCandy(id: number) { const c = this.cand.get(id); if (!c) return; this.group.remove(c.s, c.g); this.cand.delete(id); }
  /** candy within reach of the player (feet position) */
  nearCandy(x: number, y: number, z: number, r = 1.4): number {
    for (const [id, c] of this.cand) if (Math.hypot(c.x - x, c.z - z) < r && Math.abs(c.y - y - 0.5) < 1.6) return id;
    return 0;
  }
  candies() { return [...this.cand.values()].map((c) => ({ x: c.x, z: c.z })); }
  reveal(l: unknown[], ms: number) {
    const until = performance.now() + ms;
    for (const e of l) {
      if (!Array.isArray(e)) continue;
      const [id, x, y, z] = e as [string, number, number, number];
      let m = this.marks.get(id);
      if (!m) { const s = new THREE.Sprite(this.markMat); s.scale.set(0.9, 1.8, 1); s.renderOrder = 10; this.group.add(s); m = { s, until, x, y, z }; this.marks.set(id, m); }
      Object.assign(m, { until, x, y, z });
    }
  }
  /** a flashlight beam from (x, y, z) towards yaw */
  beam(x: number, y: number, z: number, yaw: number) {
    const m = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff1a0, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(x, y + 1.5, z); m.rotation.y = yaw;
    this.group.add(m); this.beams.push({ m, t: 0 });
  }
  update(dt: number, pos: (id: string) => { x: number; y: number; z: number } | null) {
    this.t += dt;
    for (const c of this.cand.values()) {
      const y = c.y + Math.sin(this.t * 2.4 + c.ph) * 0.12;
      c.s.position.set(c.x, y, c.z); c.g.position.set(c.x, y, c.z);
      c.s.material.rotation = Math.sin(this.t * 1.7 + c.ph) * 0.35;
      c.g.scale.setScalar(1.4 + Math.sin(this.t * 3 + c.ph) * 0.25);
    }
    const now = performance.now();
    for (const [id, m] of this.marks) {
      if (now > m.until) { this.group.remove(m.s); this.marks.delete(id); continue; }
      const p = pos(id); if (p) { m.x = p.x; m.y = p.y; m.z = p.z; }
      m.s.position.set(m.x, m.y + 2.9 + Math.sin(this.t * 5) * 0.08, m.z);
      m.s.material.opacity = Math.min(1, (m.until - now) / 600);
    }
    for (const b of [...this.beams]) {
      b.t += dt;
      (b.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.45 * (1 - b.t / 0.6));
      if (b.t > 0.6) { this.group.remove(b.m); (b.m.material as THREE.Material).dispose(); this.beams.splice(this.beams.indexOf(b), 1); }
    }
  }
  clear() {
    for (const id of [...this.cand.keys()]) this.removeCandy(id);
    for (const m of this.marks.values()) this.group.remove(m.s);
    this.marks.clear();
    for (const b of this.beams) { this.group.remove(b.m); (b.m.material as THREE.Material).dispose(); }
    this.beams = [];
  }
}

/** the mode's HUD (DOM) */
export class PnHud {
  root: HTMLElement; private cnt: HTMLElement; private bar: HTMLElement; private role: HTMLElement;
  private vig: HTMLElement; private blind: HTMLElement; private boo: HTMLElement; private heart: HTMLElement; private dawn: HTMLElement;
  private btns = new Map<string, HTMLButtonElement>();
  private who: 's' | 'p' | '' = '';
  candies = 0;
  cd: Record<string, number> = {};
  /** Granny's Forest look: the parts counter, free abilities */
  gr = false; canHide = true; private parts = -1;
  abs() { return this.gr ? GR_ABS : PN_ABS; }
  setGr(on: boolean) {
    this.gr = on; this.who = ''; this.parts = -1;
    this.root.classList.toggle('gr', on);
    this.cnt.innerHTML = on ? `<i class="tic">${pix('gear')}</i><span>${this.tr('gr.parts')}</span><b>0/5</b>` : `<i class="candy-ic"></i><b>0</b>`;
  }
  setParts(n: number, need: number) {
    if (n > this.parts && this.parts >= 0) { this.cnt.classList.remove('bump'); void this.cnt.offsetWidth; this.cnt.classList.add('bump'); }
    this.parts = n;
    (this.cnt.querySelector('b') as HTMLElement).textContent = `${n}/${need}`;
    this.cnt.classList.toggle('done', n >= need);
  }
  onUse: (k: string) => void = () => {};
  constructor(hud: HTMLElement, private tr: (k: string, v?: Record<string, string | number>) => string) {
    const mk = (id: string, cls = '') => { const d = document.getElementById(id) ?? document.createElement('div'); d.id = id; d.className = cls; return d; };
    this.root = mk('pn-hud', 'hidden');
    this.cnt = mk('pn-cand'); this.cnt.innerHTML = `<i class="candy-ic"></i><b>0</b>`;
    this.role = mk('pn-role');
    this.bar = mk('pn-ab');
    this.root.append(this.role, this.cnt, this.bar);
    this.vig = mk('pn-vig', 'hidden'); this.blind = mk('pn-blind', 'hidden'); this.boo = mk('pn-boo', 'hidden'); this.heart = mk('pn-heart'); this.dawn = mk('pn-dawn', 'hidden');
    hud.append(this.root);
    document.body.append(this.vig, this.heart, this.blind, this.boo, this.dawn);
  }
  show(on: boolean) {
    this.root.classList.toggle('hidden', !on); document.body.classList.toggle('pnm', on);
    if (!on) { this.vig.classList.add('hidden'); this.blind.classList.add('hidden'); this.boo.classList.add('hidden'); this.dawn.classList.add('hidden'); this.heart.style.opacity = '0'; this.who = ''; }
  }
  setRole(who: 's' | 'p') {
    this.vig.classList.toggle('hidden', who !== 'p');
    this.root.classList.toggle('pump', who === 'p');
    if (who === this.who) return;
    this.who = who;
    this.role.innerHTML = '';
    const ic = document.createElement('i'); ic.className = 'tic'; ic.innerHTML = pix(this.gr ? 'granny' : who === 'p' ? 'pumpkin' : 'users');
    const tx = document.createElement('span'); tx.textContent = this.tr(this.gr ? 'gr.who' : who === 'p' ? 'pn.rolePump' : 'pn.roleSurv');
    this.role.append(ic, tx);
    this.bar.replaceChildren(); this.btns.clear();
    const touch = document.body.classList.contains('touch');
    const lk = this.gr ? 'gr.ab.' : 'pn.ab.';
    this.abs().filter((a) => a.who === who).forEach((a, i) => {
      const b = document.createElement('button');
      b.className = 'pn-b'; b.dataset.a = a.k; b.title = this.tr(lk + a.k);
      b.innerHTML = `<i class="tic">${pix(a.icon)}</i><s></s>${this.gr ? '' : `<em><i class="candy-ic"></i>${a.cost}</em>`}${touch ? '' : `<kbd>${i + 1}</kbd>`}<span class="pn-bl">${this.tr(lk + a.k)}</span>`;
      const fire = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.onUse(a.k); };
      b.addEventListener('touchstart', fire, { passive: false });
      b.addEventListener('mousedown', fire);
      this.bar.append(b); this.btns.set(a.k, b);
    });
  }
  /** key 1..4 -> ability of my role */
  keyAbility(i: number): string | null { const l = this.abs().filter((a) => a.who === this.who); return l[i]?.k ?? null; }
  setCandies(n: number, cd?: Record<string, number>) {
    if (n > this.candies && !this.gr) { this.cnt.classList.remove('bump'); void this.cnt.offsetWidth; this.cnt.classList.add('bump'); }
    this.candies = n;
    if (!this.gr) (this.cnt.querySelector('b') as HTMLElement).textContent = String(n);
    if (cd) { const now = performance.now(); this.cd = Object.fromEntries(Object.entries(cd).map(([k, v]) => [k, now + Number(v)])); }
  }
  frame() {
    const now = performance.now();
    for (const a of this.abs()) {
      const b = this.btns.get(a.k); if (!b) continue;
      const left = Math.max(0, (this.cd[a.k] ?? 0) - now);
      b.style.setProperty('--p', String(left / a.cd));
      b.classList.toggle('cool', left > 0);
      b.classList.toggle('poor', this.gr ? a.k === 'inv' && !this.canHide : this.candies < a.cost);
      const s = b.querySelector('s') as HTMLElement;
      const txt = left > 0 ? String(Math.ceil(left / 1000)) : '';
      if (s.textContent !== txt) s.textContent = txt;
    }
  }
  flashBtn(k: string) { const b = this.btns.get(k); if (!b) return; b.classList.remove('used'); void b.offsetWidth; b.classList.add('used'); }
  blindFor(ms: number) {
    this.blind.style.setProperty('--ms', `${ms}ms`);
    this.blind.classList.remove('hidden', 'go'); void this.blind.offsetWidth; this.blind.classList.add('go');
    setTimeout(() => this.blind.classList.add('hidden'), ms);
  }
  booFx(text: string, sub = '') {
    this.boo.innerHTML = '';
    const a = document.createElement('b'); a.textContent = text; const s = document.createElement('small'); s.textContent = sub;
    this.boo.append(a, s);
    this.boo.classList.remove('hidden', 'go'); void this.boo.offsetWidth; this.boo.classList.add('go');
    setTimeout(() => this.boo.classList.add('hidden'), 2600);
  }
  /** heartbeat vignette: 0..1 (how close the nearest pumpkin is) */
  fear(k: number) { this.heart.style.opacity = String(Math.max(0, Math.min(1, k)) * 0.85); }
  dawnFx() { this.dawn.classList.remove('hidden', 'go'); void this.dawn.offsetWidth; this.dawn.classList.add('go'); setTimeout(() => this.dawn.classList.add('hidden'), 7000); }
}
