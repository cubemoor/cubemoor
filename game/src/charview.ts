import * as THREE from 'three';
import { createHumanoid, type Humanoid, type HumanoidOpts } from './models';
import { myTexture, mySkinOpts, onSkinChange } from './skins';
import { applyEmote, resetRoot, type EmoteKind, type EmoteState } from './emotes';
import { CosSet } from './cosmetics';
import { ARMOR_MATS, ARMOR_PIECES, armorInfo, type Slot } from './items';

const BASE = import.meta.env.BASE_URL;
const INFLATE = [0.9, 0.6, 0.35, 0.75]; // helmet, chestplate, leggings, boots

function loadTex(url: string): THREE.Texture {
  const t = new THREE.TextureLoader().load(url);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = false;
  return t;
}

/** The "living" player model shown in the inventory: follows the mouse, breathes, wears armor. */
export class CharView {
  readonly canvas = document.createElement('canvas');
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 49 / 70, 0.1, 30);
  private base: Humanoid;
  private overlays: (Humanoid | null)[] = [null, null, null, null];
  private overlayIds = [-1, -1, -1, -1];
  private armorTex = new Map<string, THREE.Texture>();
  private t = 0;
  private yaw = 0;
  private headYaw = 0;
  private headPitch = 0;
  private pivot = new THREE.Group();

  /** clear: transparent background (the main menu draws the character over the panorama) */
  constructor(private clear = false) {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: clear });
    this.renderer.setClearColor(0x1c1c1c, clear ? 0 : 1);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.mat = new THREE.MeshLambertMaterial({ map: myTexture, transparent: true, alphaTest: 0.5 });
    this.opts = mySkinOpts();
    this.base = createHumanoid(this.mat, 0, 0.0562, false, this.opts);
    this.pivot.add(this.base.root);
    onSkinChange(() => this.rebuild());
    this.scene.add(this.pivot);
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(-1.5, 2.5, 3);
    this.scene.add(sun);
    this.camera.position.set(0, 1.08, 5.3);
    this.camera.lookAt(0, 0.98, 0);
    this.canvas.style.cssText = 'width:100%;height:100%;display:block;image-rendering:auto';
  }

  private mat: THREE.MeshLambertMaterial;
  private opts: HumanoidOpts;
  private lastArmor: Slot[] = [];
  /** skin or arm / leg size changed: rebuild the model (armor follows the new proportions) */
  private rebuild() {
    this.pivot.remove(this.base.root);
    this.opts = this.skinOv ? { ...mySkinOpts(), slim: this.skinOv.slim } : mySkinOpts();
    this.base = createHumanoid(this.mat, 0, 0.0562, false, this.opts);
    this.pivot.add(this.base.root);
    this.cos?.rehome(this.base);
    for (let p = 0; p < 4; p++) { const o = this.overlays[p]; if (o) this.pivot.remove(o.root); this.overlays[p] = null; this.overlayIds[p] = -1; }
    this.setArmor(this.lastArmor);
  }

  /** 1.0.9: try on a skin without wearing it (shop preview); null = back to my own skin */
  private skinOv: { src: HTMLCanvasElement; tex: THREE.Texture; slim: boolean } | null = null;
  previewSkin(src: HTMLCanvasElement | null, slim = false) {
    if ((this.skinOv?.src ?? null) === src) return;
    this.skinOv?.tex.dispose();
    if (src) {
      const t = new THREE.CanvasTexture(src);
      t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false;
      this.skinOv = { src, tex: t, slim };
    } else this.skinOv = null;
    this.mat.map = this.skinOv?.tex ?? myTexture; this.mat.needsUpdate = true;
    this.rebuild();
  }

  setSize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setArmor(armor: Slot[]) {
    this.lastArmor = armor.slice();
    for (let p = 0; p < 4; p++) {
      const s = armor[p];
      const id = s ? s.id : -1;
      if (this.overlayIds[p] === id) continue;
      this.overlayIds[p] = id;
      const old = this.overlays[p];
      if (old) { this.pivot.remove(old.root); this.overlays[p] = null; }
      const info = s ? armorInfo(s.id) : null;
      if (!info) continue;
      const key = `${ARMOR_PIECES[p]}_${ARMOR_MATS[info.mat]}`;
      let tex = this.armorTex.get(key);
      if (!tex) this.armorTex.set(key, (tex = loadTex(`${BASE}skins/armor_${key}.png`)));
      const m = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4 });
      const h = createHumanoid(m, INFLATE[p], 0.0562, false, { arms: this.opts.arms, legs: this.opts.legs });
      this.pivot.add(h.root);
      this.overlays[p] = h;
    }
  }

  private cos: CosSet | null = null;
  /** shop cosmetics on the preview: { back, head, feet } */
  setCos(c: Record<string, string | undefined>) {
    if (!this.cos) this.cos = new CosSet(this.base, this.pivot);
    this.cos.set(c);
  }
  /** camera distance / background (the shop shows wings, so it zooms out) */
  setCam(dist: number, bg = 0x1c1c1c) { this.camDist = dist; this.camera.position.set(0, 2.6, dist); this.camera.lookAt(0, 0.9, 0); this.renderer.setClearColor(bg, this.clear ? 0 : 1); }
  /** 1.3.2: level camera a bit further away (room for hats) without the downward tilt of setCam */
  setLevelCam(dist: number, y: number) { this.camera.position.set(0, y, dist); this.camera.lookAt(0, y, 0); }
  private camDist = 0;
  /** 1.0.8: the camera backs off while the model flies up (Ascension emote) */
  private camK = 0;
  /** turn the model (radians) — e.g. to show the back in the shop */
  spin = 0;
  /** fake running speed for the wings preview (0 = idle) */
  wingFlap = 0;
  /** mx,my: mouse position in client px; the canvas rect gives the anchor point */
  private emo: EmoteState | null = null;
  /** play an emote on the preview */
  emote(k: EmoteKind) { this.emo = { k, t: 0 }; }
  get emoting() { return this.emo?.k ?? null; }
  update(dt: number, mx: number, my: number) {
    this.t += dt;
    const r = this.canvas.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.3;
    const u = r.width / 49; // gui units
    const ax = Math.atan((mx - cx) / (u * 26));
    const ay = Math.atan((my - cy) / (u * 26));
    // ease towards target
    const k = 1 - Math.exp(-12 * dt);
    this.yaw += (ax * 0.55 - this.yaw) * k;
    this.headYaw += (ax * 0.7 - this.headYaw) * k;
    this.headPitch += (ay * 0.55 - this.headPitch) * k;
    const b = this.base;
    this.pivot.rotation.y = this.yaw + this.spin;
    b.head.rotation.set(this.headPitch, this.headYaw - this.yaw * 0.0, 0);
    const br = Math.sin(this.t * 1.7) * 0.035;
    b.armR.rotation.set(Math.sin(this.t * 1.1) * 0.05, 0, 0.06 + br);
    b.armL.rotation.set(-Math.sin(this.t * 1.1) * 0.05, 0, -0.06 - br);
    b.legR.rotation.set(0, 0, 0);
    b.legL.rotation.set(0, 0, 0);
    this.pivot.position.y = Math.sin(this.t * 1.7) * 0.004;
    if (this.camDist) {
      const want = this.emo?.k === 'ascend' ? 1 : 0;
      const nk = this.camK + (want - this.camK) * Math.min(1, dt * 2.5);
      if (Math.abs(nk - this.camK) > 1e-4 || (want && nk !== this.camK)) {
        this.camK = nk;
        this.camera.position.set(0, 2.6 + nk * 1.1, this.camDist * (1 + 0.4 * nk));
        this.camera.lookAt(0, 0.9 + nk * 0.85, 0);
      }
    }
    if (this.emo) {
      // the preview faces the camera while dancing
      this.pivot.rotation.y = this.yaw * 0.3;
      if (!applyEmote(b, this.emo, dt, 0)) { this.emo = null; resetRoot(b, 0); }
    }
    this.cos?.update(dt, this.wingFlap, this.wingFlap > 2);
    for (const o of this.overlays) {
      if (!o) continue;
      o.root.rotation.copy(b.root.rotation); o.root.position.copy(b.root.position);
      o.head.rotation.copy(b.head.rotation);
      o.armR.rotation.copy(b.armR.rotation);
      o.armL.rotation.copy(b.armL.rotation);
      o.legR.rotation.copy(b.legR.rotation);
      o.legL.rotation.copy(b.legL.rotation);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
