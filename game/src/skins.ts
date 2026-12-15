import * as THREE from 'three';
import type { HumanoidOpts } from './models';

/**
 * Player skins: the original Cubemoor skin or your own PNG (64x64 or classic 64x32, HD skins are scaled down),
 * arm model (classic / slim, auto-detected) and arm / leg size. Everything is normalised to a 64x64 Minecraft layout.
 */
export interface SkinState { img: string | null; useOwn: boolean; model: 'auto' | 'classic' | 'slim'; arms: number; legs: number }
const KEY = 'cubemoor.skin';
/** size steps for arms / legs: small, normal, big */
export const SIZES = [0.8, 1, 1.25];
export const MAX_SKIN_URL = 30000;

function load(): SkinState {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (o && typeof o === 'object') return {
      img: typeof o.img === 'string' && o.img.startsWith('data:image/png;base64,') && o.img.length <= MAX_SKIN_URL ? o.img : null,
      useOwn: o.useOwn !== false,
      model: o.model === 'classic' || o.model === 'slim' ? o.model : 'auto',
      arms: [0, 1, 2].includes(o.arms) ? o.arms : 1,
      legs: [0, 1, 2].includes(o.legs) ? o.legs : 1,
    };
  } catch { /* */ }
  return { img: null, useOwn: false, model: 'auto', arms: 1, legs: 1 };
}
const state = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ } };

const mkCanvas = () => { const c = document.createElement('canvas'); c.width = c.height = 64; return c; };
const mkTex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = false;
  return t;
};

/** normalise any skin image to a 64x64 canvas (legacy 64x32 skins get their left arm / leg like Minecraft does) */
export function normalizeSkin(img: CanvasImageSource & { width: number; height: number }): { cv: HTMLCanvasElement; slim: boolean } | null {
  const w = img.width, h = img.height;
  if (!w || !h || w % 64 !== 0 || !(h === w || h * 2 === w) || w > 1024) return null;
  const legacy = h * 2 === w;
  const cv = mkCanvas();
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, w, h, 0, 0, 64, legacy ? 32 : 64);
  if (legacy) {
    const flip = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number) => {
      g.save(); g.translate(dx + sw, dy); g.scale(-1, 1); g.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh); g.restore();
    };
    for (const [ox, oy, nx, ny] of [[0, 16, 16, 48], [40, 16, 32, 48]]) {
      flip(ox + 4, oy, 4, 4, nx + 4, ny); flip(ox + 8, oy, 4, 4, nx + 8, ny);
      flip(ox, oy + 4, 4, 12, nx + 8, ny + 4); flip(ox + 4, oy + 4, 4, 12, nx + 4, ny + 4);
      flip(ox + 8, oy + 4, 4, 12, nx, ny + 4); flip(ox + 12, oy + 4, 4, 12, nx + 12, ny + 4);
    }
  }
  const d = g.getImageData(0, 0, 64, 64);
  const a = (x: number, y: number) => d.data[(y * 64 + x) * 4 + 3];
  // old skins often fill the hat area: if it has no transparent pixel at all it is not a hat
  let hatOpaque = true;
  for (let y = 0; y < 16 && hatOpaque; y++) for (let x = 32; x < 64; x++) if (a(x, y) < 128) { hatOpaque = false; break; }
  const clear = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.data[(y * 64 + x) * 4 + 3] = 0; };
  const solid = (x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.data[(y * 64 + x) * 4 + 3] = 255; };
  if (hatOpaque) clear(32, 0, 64, 16);
  if (legacy) clear(0, 32, 64, 48), clear(0, 48, 16, 64), clear(48, 48, 64, 64);
  // the base layer is never see-through (like Minecraft)
  solid(0, 0, 32, 16); solid(0, 16, 64, 32); solid(16, 48, 48, 64);
  const slim = !legacy && a(54, 24) < 128 && a(55, 24) < 128 && a(50, 16) < 128;
  g.putImageData(d, 0, 0);
  return { cv, slim };
}

// ---- my skin
const myCv = mkCanvas();
export const myTexture = mkTex(myCv);
let myAutoSlim = false;
let myURL: string | null = null;
/** the original skin (also used by bots and players without a custom skin) */
const defCv = mkCanvas();
export const defaultTexture = mkTex(defCv);
let defReady = false;
const listeners = new Set<() => void>();
export const onSkinChange = (fn: () => void) => { listeners.add(fn); };
const changed = () => { for (const f of listeners) f(); };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = src; });
}
function paint(dst: HTMLCanvasElement, src: HTMLCanvasElement) { const g = dst.getContext('2d')!; g.clearRect(0, 0, 64, 64); g.drawImage(src, 0, 0); }

const ownCv = mkCanvas();
let ownSlim = false;
async function applyMine() {
  if (state.img) {
    try { const n = normalizeSkin(await loadImage(state.img)); if (n) { paint(ownCv, n.cv); ownSlim = n.slim; } else state.img = null; } catch { state.img = null; }
    if (!state.img) save();
  }
  if (state.img && state.useOwn) {
    try {
      const n = normalizeSkin(await loadImage(state.img));
      if (n) { paint(myCv, n.cv); myAutoSlim = n.slim; myURL = state.img; myTexture.needsUpdate = true; changed(); return; }
    } catch { /* fall back to the original */ }
  }
  myURL = null; myAutoSlim = false;
  if (defReady) { paint(myCv, defCv); myTexture.needsUpdate = true; }
  changed();
}
void loadImage(`${import.meta.env.BASE_URL}skins/character.png`).then((img) => {
  const n = normalizeSkin(img);
  if (n) { paint(defCv, n.cv); defReady = true; defaultTexture.needsUpdate = true; }
  void applyMine();
});

export const skinState = (): Readonly<SkinState> => state;
export const hasCustomSkin = () => !!myURL;
/** data URL that is sent to the other players (null = original skin) */
export const mySkinURL = () => myURL;
export function mySkinOpts(): HumanoidOpts {
  return { tex64: true, layers: true, slim: state.model === 'slim' || (state.model === 'auto' && myAutoSlim), arms: SIZES[state.arms], legs: SIZES[state.legs] };
}
/** network form of the options */
export function mySkinNet() { const o = mySkinOpts(); return { d: myURL, sl: o.slim ? 1 : 0, as: state.arms, ls: state.legs }; }

/** load a PNG chosen by the player; returns an error key or null */
export async function uploadSkin(file: File): Promise<string | null> {
  if (!/^image\/png$/i.test(file.type) && !/\.png$/i.test(file.name)) return 'skin.errType';
  if (file.size > 2_000_000) return 'skin.errSize';
  const url = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
  let img: HTMLImageElement;
  try { img = await loadImage(url); } catch { return 'skin.errType'; }
  const n = normalizeSkin(img);
  if (!n) return 'skin.errDim';
  const out = n.cv.toDataURL('image/png');
  if (out.length > MAX_SKIN_URL) return 'skin.errSize';
  state.img = out; state.useOwn = true; save();
  await applyMine();
  return null;
}
export function useSkin(own: boolean) { state.useOwn = own && !!state.img; save(); void applyMine(); }
export const hasOwnSkin = () => !!state.img;
/** small face picture (head + hat) of the original or the uploaded skin */
export function drawFace(cv: HTMLCanvasElement, own: boolean) {
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  const src = own ? ownCv : defCv;
  g.drawImage(src, 8, 8, 8, 8, 0, 0, cv.width, cv.height);
  g.drawImage(src, 40, 8, 8, 8, 0, 0, cv.width, cv.height);
}
export const ownAutoSlim = () => ownSlim;
/** 1.3.2: the 64x64 canvas of the skin that is worn right now (for the menu card) */
export const originalSource = (): HTMLCanvasElement => defCv;
export const skinSource = (): HTMLCanvasElement => (state.img && state.useOwn ? ownCv : defCv);
export function setSkinOption(k: 'model' | 'arms' | 'legs', v: any) { (state as any)[k] = v; save(); changed(); }

// ---- other players' skins (decoded once per data URL)
const remoteCache = new Map<string, { tex: THREE.CanvasTexture; slim: boolean } | Promise<{ tex: THREE.CanvasTexture; slim: boolean } | null>>();
export async function remoteSkin(url: string): Promise<{ tex: THREE.CanvasTexture; slim: boolean } | null> {
  if (typeof url !== 'string' || !url.startsWith('data:image/png;base64,') || url.length > MAX_SKIN_URL) return null;
  const c = remoteCache.get(url);
  if (c) return c;
  const p = loadImage(url).then((img) => {
    const n = normalizeSkin(img);
    const r = n ? { tex: mkTex(n.cv), slim: n.slim } : null;
    if (r) remoteCache.set(url, r); else remoteCache.delete(url);
    if (remoteCache.size > 40) { const k = remoteCache.keys().next().value; if (k) remoteCache.delete(k); }
    return r;
  }).catch(() => { remoteCache.delete(url); return null; });
  remoteCache.set(url, p);
  return p;
}
