import * as THREE from 'three';
import { ATLAS_TILES, B, T, isSign } from './blocks';
import type { World } from './world';
import { censor } from './censor';

/** sign tile data: 4 lines of text + rotation (standing signs, 0..15 like Minecraft) */
export interface SignTile { type: 'sign'; lines: string[]; rot: number }
export const SIGN_LINES = 4, SIGN_LEN = 24;
export const DIRX = [1, -1, 0, 0], DIRZ = [0, 0, 1, -1];

const W = 256, H = 128; // sign face texture (2x for crisp text)
/** board 16 x 8 px of a 16 px block, 2/3 of Minecraft's 24 x 12 */
const BW = 1.0, BH = 0.5, BT = 1 / 12;

export class SignRenderer {
  private group = new THREE.Group();
  private map = new Map<string, { g: THREE.Group; sig: string; tex: THREE.CanvasTexture; mats: THREE.MeshBasicMaterial[] }>();
  private wood: HTMLCanvasElement | null = null;
  private woodMat: THREE.MeshBasicMaterial;
  private t = 0;
  constructor(scene: THREE.Scene, atlas: HTMLImageElement) {
    scene.add(this.group);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d')!;
    g.drawImage(atlas, (T.planks % ATLAS_TILES) * 16, Math.floor(T.planks / ATLAS_TILES) * 16, 16, 16, 0, 0, 16, 16);
    this.wood = cv;
    const wt = new THREE.CanvasTexture(cv);
    wt.magFilter = wt.minFilter = THREE.NearestFilter; wt.colorSpace = THREE.NoColorSpace; wt.generateMipmaps = false;
    this.woodMat = new THREE.MeshBasicMaterial({ map: wt });
  }

  private face(lines: string[]): THREE.CanvasTexture {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    // plank texture, 8 px per texel -> two planks tiles side by side
    if (this.wood) for (let x = 0; x < W; x += 128) g.drawImage(this.wood, 0, 0, 16, 8, x, 0, 128, H);
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#000';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // long lines get a smaller font instead of being squashed
    lines.slice(0, SIGN_LINES).forEach((l, i) => {
      const txt = censor(String(l ?? ''));
      let fs = 26;
      g.font = `${fs}px "Minecraft", "Courier New", monospace`;
      const w = g.measureText(txt).width;
      if (w > W - 12) { fs = Math.max(14, Math.floor(fs * (W - 12) / w)); g.font = `${fs}px "Minecraft", "Courier New", monospace`; }
      g.fillText(txt, W / 2, 18 + i * 30.6, W - 8);
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private build(k: string, id: number, tile: SignTile) {
    const [x, y, z] = k.split(',').map(Number);
    const g = new THREE.Group();
    const tex = this.face(tile.lines ?? []);
    const front = new THREE.MeshBasicMaterial({ map: tex });
    const back = new THREE.MeshBasicMaterial({ map: tex });
    const mats = [this.woodMat, this.woodMat, this.woodMat, this.woodMat, front, back];
    const board = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BT), mats);
    g.add(board);
    if (id === B.SIGN) {
      // standing: board on a post, turned in 16 steps
      board.position.y = 0.58 + BH / 2;
      const post = new THREE.Mesh(new THREE.BoxGeometry(BT, 0.58, BT), this.woodMat);
      post.position.y = 0.29;
      g.add(post);
      g.position.set(x + 0.5, y, z + 0.5);
      g.rotation.y = ((tile.rot ?? 0) & 15) * (Math.PI / 8);
    } else {
      const sd = id - B.WALL_SIGN; // wall direction
      board.position.y = 0.52;
      g.position.set(x + 0.5 + DIRX[sd] * (0.5 - BT / 2 - 0.001), y, z + 0.5 + DIRZ[sd] * (0.5 - BT / 2 - 0.001));
      g.rotation.y = Math.atan2(-DIRX[sd], -DIRZ[sd]);
    }
    this.group.add(g);
    return { g, tex, mats: [front, back] };
  }

  private drop(k: string) {
    const e = this.map.get(k);
    if (!e) return;
    this.group.remove(e.g);
    e.tex.dispose(); for (const m of e.mats) m.dispose();
    e.g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.map.delete(k);
  }

  clear() { for (const k of [...this.map.keys()]) this.drop(k); }

  update(dt: number, world: World | null, bright: THREE.Color, cx: number, cz: number) {
    this.t += dt;
    if (!world) { if (this.map.size) this.clear(); return; }
    this.woodMat.color.copy(bright);
    for (const e of this.map.values()) for (const m of e.mats) m.color.copy(bright);
    if (this.t < 0.25) return;
    this.t = 0;
    const seen = new Set<string>();
    for (const [k, tile] of world.tiles) {
      if (!tile || tile.type !== 'sign') continue;
      const [x, y, z] = k.split(',').map(Number);
      if (Math.abs(x - cx) > 96 || Math.abs(z - cz) > 96) continue;
      const id = world.getBlock(x, y, z);
      if (!isSign(id)) continue;
      seen.add(k);
      const sig = `${id}|${tile.rot}|${(tile.lines ?? []).join('\n')}`;
      const cur = this.map.get(k);
      if (cur && cur.sig === sig) continue;
      if (cur) this.drop(k);
      const b = this.build(k, id, tile as SignTile);
      this.map.set(k, { ...b, sig });
    }
    // standing / wall signs that were placed but have no text (yet)
    for (const k of [...this.map.keys()]) if (!seen.has(k)) this.drop(k);
  }
}

/** modal editor: 4 lines, like Minecraft's sign screen */
export function editSign(initial: string[], labels: { title: string; done: string }, done: (lines: string[]) => void) {
  const ov = document.createElement('div');
  ov.id = 'sign-ed';
  ov.className = 'screen dim-bg';
  const box = document.createElement('div'); box.className = 'se-box';
  const h = document.createElement('h2'); h.textContent = labels.title;
  const board = document.createElement('div'); board.className = 'se-board';
  const inputs: HTMLInputElement[] = [];
  for (let i = 0; i < SIGN_LINES; i++) {
    const inp = document.createElement('input');
    // no maxLength: on phones it breaks typing (the keyboard's word suggestions stop or eat letters);
    // instead a full line wraps on to the next one
    inp.type = 'text'; inp.value = (initial[i] ?? '').slice(0, SIGN_LEN);
    inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('autocorrect', 'off'); inp.setAttribute('autocapitalize', 'off'); inp.enterKeyHint = i < SIGN_LINES - 1 ? 'next' : 'done';
    const wrap = () => {
      if (inp.value.length <= SIGN_LEN) return;
      let cut = inp.value.lastIndexOf(' ', SIGN_LEN);
      if (cut < SIGN_LEN * 0.5) cut = SIGN_LEN; // no good space: cut the word
      const rest = inp.value.slice(cut).replace(/^ /, '');
      inp.value = inp.value.slice(0, cut);
      const nx = inputs[i + 1];
      if (nx) { nx.value = (rest + nx.value).slice(0, SIGN_LEN * 2); nx.focus(); const p = Math.min(rest.length, nx.value.length); nx.setSelectionRange(p, p); nx.dispatchEvent(new Event('input')); }
    };
    let composing = false;
    inp.addEventListener('compositionstart', () => { composing = true; });
    inp.addEventListener('compositionend', () => { composing = false; wrap(); });
    inp.addEventListener('input', () => { if (!composing) wrap(); });
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === 'Enter' || e.code === 'ArrowDown') { e.preventDefault(); if (i < SIGN_LINES - 1) inputs[i + 1].focus(); else finish(); }
      else if (e.code === 'ArrowUp') { e.preventDefault(); if (i > 0) inputs[i - 1].focus(); }
      else if (e.code === 'Escape') { e.preventDefault(); finish(); }
    });
    inp.addEventListener('keyup', (e) => e.stopPropagation());
    board.append(inp); inputs.push(inp);
  }
  const post = document.createElement('div'); post.className = 'se-post';
  const ok = document.createElement('button'); ok.className = 'btn'; ok.textContent = labels.done;
  let closed = false;
  const finish = () => {
    if (closed) return;
    closed = true;
    ov.remove();
    done(inputs.map((i) => i.value.slice(0, SIGN_LEN)));
    // (the last line may still be longer than allowed while composing)
  };
  ok.onclick = finish;
  box.append(h, board, post, ok);
  ov.append(box);
  document.body.append(ov);
  setTimeout(() => inputs[0].focus(), 50);
}
