// Cubemoor TV (1.0.4): a block that really plays TikTok.
// The video is TikTok's own embed player (an iframe) laid into the 3D world with CSS3D, so it sits on the screen of the TV.
// Search goes through our API (/api/tv/search), the TV panel is the "remote": search, feed, next / previous, pause, sound, power.
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { B, OPAQUE, isTV } from './blocks';
import type { World } from './world';
import { bases } from './auth';
import { t, getLang } from './i18n';

export interface TvTile { type: 'tv'; v: string; u?: string; ti?: string; th?: string; at?: number; by?: string }
export interface TvItem { id: string; u: string; t: string; th: string; du: string; vw?: string }

const DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1];
/** model sizes in blocks: a flat TV on a stand, wider than its block like a real one */
const PW = 1.6, PH = 0.96, PD = 0.07, PY = 0.3 + PH / 2;
const SW = 1.5, SH = 0.844, SY = PY + 0.02;
/** iframe size in CSS px (TikTok is 9:16) */
const IW = 324, IH = 576;
const VIEW_DIST = 26, SOUND_DIST = 14;

async function api(path: string): Promise<any> {
  for (const b of bases()) {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(`${b}/api/tv/${path}`, { signal: ctl.signal });
      clearTimeout(to);
      if (!(r.headers.get('content-type') ?? '').includes('json')) continue;
      return await r.json();
    } catch { /* next base */ }
  }
  return { ok: false, error: 'network' };
}
const proxied = (u: string) => (u ? `${bases()[0] ?? ''}/api/tv/img?u=${encodeURIComponent(u)}` : '');

// ------------------------------------------------------------------ the TikTok embed player
const PARAMS = 'autoplay=1&loop=1&controls=1&progress_bar=1&play_button=1&volume_control=1&fullscreen_button=0&timestamp=1&music_info=1&description=1&rel=0&native_context_menu=0&closed_caption=0';
const players = new Set<TikPlayer>();
window.addEventListener('message', (e) => {
  const d = e.data as any;
  if (!d || typeof d !== 'object' || !d['x-tiktok-player']) return;
  for (const p of players) if (p.el.contentWindow === e.source) p.onMsg(d);
});
class TikPlayer {
  readonly el = document.createElement('iframe');
  ready = false; cur = 0; dur = 0; muted = true; paused = false;
  private seekOnce: number;
  private want: boolean; // muted wanted
  onEnd: (() => void) | null = null;
  onTick: (() => void) | null = null;
  constructor(readonly id: string, parent: HTMLElement, start: number, mute: boolean, interactive: boolean) {
    this.seekOnce = start; this.want = mute;
    const f = this.el;
    f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write';
    f.setAttribute('allowfullscreen', '');
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.style.cssText = `width:100%;height:100%;border:0;display:block;background:#000;pointer-events:${interactive ? 'auto' : 'none'}`;
    f.src = `https://www.tiktok.com/player/v1/${id}?${PARAMS}`;
    parent.append(f);
    players.add(this);
  }
  cmd(type: string, value?: unknown) { try { this.el.contentWindow?.postMessage({ type, value, 'x-tiktok-player': true }, 'https://www.tiktok.com'); } catch { /* */ } }
  setMute(m: boolean) { this.want = m; if (this.ready && m !== this.muted) this.cmd(m ? 'mute' : 'unMute'); }
  play() { this.paused = false; this.cmd('play'); }
  pause() { this.paused = true; this.cmd('pause'); }
  onMsg(d: any) {
    const v = d.value;
    if (d.type === 'onPlayerReady') { this.ready = true; this.cmd(this.want ? 'mute' : 'unMute'); }
    else if (d.type === 'onMute') this.muted = !!v;
    else if (d.type === 'onStateChange') { if (v === 0) this.onEnd?.(); else if (v === 1) this.paused = false; else if (v === 2) this.paused = true; }
    else if (d.type === 'onCurrentTime' && v && typeof v.currentTime === 'number') {
      const prev = this.cur;
      this.cur = v.currentTime; this.dur = Number(v.duration) || this.dur;
      if (this.seekOnce > 1.5 && this.dur > 2) { const s = this.seekOnce % this.dur; this.seekOnce = 0; if (s > 1 && s < this.dur - 1) this.cmd('seekTo', s); }
      else this.seekOnce = 0;
      // loop=1: the end shows up as the time jumping back to the start
      if (this.dur > 2 && prev > this.dur - 1.3 && this.cur < 1) this.onEnd?.();
      if (this.muted !== this.want && this.ready) this.cmd(this.want ? 'mute' : 'unMute');
      this.onTick?.();
    }
  }
  destroy() { players.delete(this); this.el.src = 'about:blank'; this.el.remove(); }
}

// ------------------------------------------------------------------ 3D models
type Model = { g: THREE.Group; tex: THREE.CanvasTexture; cv: HTMLCanvasElement; sig: string; led: THREE.Mesh; img: HTMLImageElement | null; o: number; x: number; y: number; z: number };

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawLogo(g: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  // TikTok-like note in cyan / pink / white
  const note = (dx: number, dy: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(cx + dx - 2 * s, cy + dy - 10 * s, 4 * s, 16 * s);
    g.beginPath(); g.arc(cx + dx - 5 * s, cy + dy + 6 * s, 5 * s, 0, Math.PI * 2); g.fill();
    g.fillRect(cx + dx, cy + dy - 10 * s, 6 * s, 4 * s);
  };
  note(-1.2 * s, -1.2 * s, '#25f4ee'); note(1.2 * s, 1.2 * s, '#fe2c55'); note(0, 0, '#fff');
}

class Models {
  readonly group = new THREE.Group();
  readonly map = new Map<string, Model>();
  private plastic = new THREE.MeshBasicMaterial({ color: 0x18181d });
  private rim = new THREE.MeshBasicMaterial({ color: 0x2c2c34 });
  private metal = new THREE.MeshBasicMaterial({ color: 0x3a3a44 });
  private geo = {
    base: new THREE.BoxGeometry(0.66, 0.045, 0.36), neck: new THREE.BoxGeometry(0.12, 0.29, 0.05),
    panel: new THREE.BoxGeometry(PW, PH, PD), back: new THREE.BoxGeometry(PW * 0.62, PH * 0.62, 0.07),
    screen: new THREE.PlaneGeometry(SW, SH), led: new THREE.BoxGeometry(0.035, 0.018, 0.01), strip: new THREE.BoxGeometry(PW - 0.02, 0.012, 0.012),
  };
  private ledOn = new THREE.MeshBasicMaterial({ color: 0x37ff8b });
  private ledOff = new THREE.MeshBasicMaterial({ color: 0xff3030 });
  constructor(scene: THREE.Scene) { scene.add(this.group); }

  private paint(m: Model, tile: TvTile | undefined) {
    const g = m.cv.getContext('2d')!;
    const W = m.cv.width, H = m.cv.height;
    g.save();
    if (!tile?.v) {
      // switched off: dark glass with a soft reflection
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0b0d14'); gr.addColorStop(1, '#05060a');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.globalAlpha = 0.07; g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(W * 0.55, 0); g.lineTo(W * 0.75, 0); g.lineTo(W * 0.45, H); g.lineTo(W * 0.25, H); g.fill();
      g.globalAlpha = 0.35; drawLogo(g, W / 2, H / 2, 2.2); g.globalAlpha = 1;
    } else {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      const vw = H * 9 / 16, vx = (W - vw) / 2;
      if (m.img && m.img.complete && m.img.naturalWidth) {
        const iw = m.img.naturalWidth, ih = m.img.naturalHeight;
        // blurred backdrop on the sides, like TikTok on a big screen
        g.filter = 'blur(10px) brightness(0.45) saturate(1.3)';
        const sc = Math.max(W / iw, H / ih); g.drawImage(m.img, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc);
        g.filter = 'none';
        const s2 = Math.max(vw / iw, H / ih); g.save(); g.beginPath(); g.rect(vx, 0, vw, H); g.clip();
        g.drawImage(m.img, vx + (vw - iw * s2) / 2, (H - ih * s2) / 2, iw * s2, ih * s2); g.restore();
      } else {
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#111'); gr.addColorStop(1, '#1c1c24');
        g.fillStyle = gr; g.fillRect(vx, 0, vw, H);
        drawLogo(g, W / 2, H / 2, 2);
      }
      // channel bar
      g.fillStyle = 'rgba(0,0,0,.55)'; roundRect(g, 8, 8, 120, 26, 6); g.fill();
      drawLogo(g, 22, 21, 0.7);
      g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textBaseline = 'middle'; g.fillText('TikTok', 34, 21);
      g.fillStyle = '#fe2c55'; g.beginPath(); g.arc(102, 21, 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = '10px sans-serif'; g.fillText('LIVE', 109, 21);
      if (tile.u) { g.font = 'bold 13px sans-serif'; g.fillStyle = 'rgba(255,255,255,.9)'; g.textAlign = 'right'; g.fillText('@' + tile.u, W - 10, H - 14); }
    }
    g.restore();
    m.tex.needsUpdate = true;
  }

  private build(k: string, id: number, tile: TvTile | undefined): Model {
    const [x, y, z] = k.split(',').map(Number);
    const oo = tvFacing(id);
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number) => { const ms = new THREE.Mesh(geo, mat); ms.position.set(px, py, pz); g.add(ms); return ms; };
    add(this.geo.base, this.metal, 0, 0.0225, -0.02);
    add(this.geo.neck, this.metal, 0, 0.045 + 0.145, -0.05);
    add(this.geo.panel, this.plastic, 0, PY, 0);
    add(this.geo.back, this.plastic, 0, PY, -PD / 2 - 0.035);
    add(this.geo.strip, this.rim, 0, PY - PH / 2 + 0.006, PD / 2 - 0.004);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 288;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
    add(this.geo.screen, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, SY, PD / 2 + 0.002);
    const led = add(this.geo.led, this.ledOff, PW / 2 - 0.12, PY - PH / 2 + 0.03, PD / 2 + 0.004);
    g.position.set(x + 0.5, y, z + 0.5);
    g.rotation.y = Math.atan2(DX[oo], DZ[oo]);
    this.group.add(g);
    const m: Model = { g, tex, cv, sig: '', led, img: null, o: oo, x, y, z };
    this.setTile(m, tile);
    return m;
  }
  setTile(m: Model, tile: TvTile | undefined) {
    const sig = `${tile?.v ?? ''}|${tile?.th ?? ''}|${tile?.u ?? ''}`;
    if (sig === m.sig) return;
    m.sig = sig;
    m.led.material = tile?.v ? this.ledOn : this.ledOff;
    m.img = null;
    if (tile?.v && tile.th) {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { if (m.img === im) this.paint(m, tile); };
      im.src = proxied(tile.th);
      m.img = im;
    }
    this.paint(m, tile);
  }
  drop(k: string) {
    const m = this.map.get(k); if (!m) return;
    this.group.remove(m.g); m.tex.dispose();
    m.g.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry === this.geo.screen) (o.material as THREE.Material).dispose(); });
    this.map.delete(k);
  }
  clear() { for (const k of [...this.map.keys()]) this.drop(k); }
  sync(world: World, cx: number, cz: number) {
    const seen = new Set<string>();
    for (const [k, tile] of world.tiles) {
      if (!tile || tile.type !== 'tv') continue;
      const [x, y, z] = k.split(',').map(Number);
      if (Math.abs(x - cx) > 96 || Math.abs(z - cz) > 96) continue;
      const id = world.getBlock(x, y, z);
      if (!isTV(id)) continue;
      seen.add(k);
      const cur = this.map.get(k);
      if (cur && cur.o !== tvFacing(id)) this.drop(k);
      const m = this.map.get(k);
      if (m) this.setTile(m, tile as TvTile); else this.map.set(k, this.build(k, id, tile as TvTile));
    }
    for (const k of [...this.map.keys()]) if (!seen.has(k)) this.drop(k);
  }
  bright(c: THREE.Color) {
    this.plastic.color.setRGB(0.094, 0.094, 0.114).multiply(c);
    this.rim.color.setRGB(0.17, 0.17, 0.2).multiply(c);
    this.metal.color.setRGB(0.23, 0.23, 0.27).multiply(c);
  }
}
/** where the screen looks: 0:+x 1:-x 2:+z 3:-z */
export const tvFacing = (id: number) => (id - B.TV) & 3;

// ------------------------------------------------------------------ the whole TV system
const CHIPS: Record<'ru' | 'en', string[]> = {
  ru: ['Тренды', 'Minecraft', 'Котики', 'Мемы', 'Приколы', 'Танцы', 'Музыка', 'Футбол', 'Игры', 'Еда', 'Животные', 'Лайфхаки'],
  en: ['Trending', 'Minecraft', 'Cats', 'Memes', 'Funny', 'Dance', 'Music', 'Football', 'Gaming', 'Food', 'Animals', 'Life hacks'],
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export class TvSystem {
  private models: Models;
  private css = new CSS3DRenderer();
  private cssScene = new THREE.Scene();
  private wrap = document.createElement('div');
  private obj: CSS3DObject;
  private world: World | null = null;
  /** the TV whose video runs in the world */
  private active: { k: string; v: string } | null = null;
  private player: TikPlayer | null = null;
  private t = 0;
  // remote / feed
  private ui: HTMLDivElement | null = null;
  private uiKey = '';
  private uiPlayer: TikPlayer | null = null;
  private onClose: (() => void) | null = null;
  private me = '';
  private list: TvItem[] = [];
  private idx = -1;
  private q = '';
  private page = 0;
  private more = false;
  private busy = false;
  muted = false;
  auto = true;
  constructor(scene: THREE.Scene, canvas: HTMLCanvasElement) {
    this.models = new Models(scene);
    const d = this.css.domElement;
    d.id = 'tv-css';
    d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden';
    canvas.after(d);
    this.wrap.className = 'tv-world';
    this.wrap.style.cssText = `width:${IW}px;height:${IH}px;background:#000;overflow:hidden;backface-visibility:hidden;pointer-events:none`;
    this.obj = new CSS3DObject(this.wrap);
    this.obj.scale.setScalar(SH / IH);
    this.obj.visible = false;
    this.cssScene.add(this.obj);
    const rs = () => this.css.setSize(window.innerWidth, window.innerHeight);
    rs(); window.addEventListener('resize', rs);
  }
  get isOpen() { return !!this.ui; }
  private keyH: ((e: KeyboardEvent) => void) | null = null;

  clear() {
    this.models.clear();
    this.player?.destroy(); this.player = null; this.active = null;
    this.obj.visible = false; this.wrap.style.visibility = 'hidden';
    if (this.ui) this.close();
    this.world = null;
  }

  // 1.0.6: tiles come from other players in multiplayer - only trust a numeric video id and an https thumbnail
  private tileAt(k: string) {
    const x = this.world?.tiles.get(k); if (!x || x.type !== 'tv') return undefined;
    const tv = x as TvTile;
    if ((tv.v && !/^\d{1,32}$/.test(String(tv.v))) || (tv.th && !/^https:\/\//.test(String(tv.th)))) return { ...tv, v: '', th: undefined } as TvTile;
    return tv;
  }
  private liveStart(tile: TvTile) { return tile.at ? Math.max(0, (Date.now() - tile.at) / 1000) : 0; }

  /** every frame. live = the world is being played (not paused / in the title screen) */
  update(dt: number, world: World | null, bright: THREE.Color, camera: THREE.Camera, live: boolean) {
    if (!world) { if (this.world || this.models.map.size) this.clear(); return; }
    this.world = world;
    if (this.ui) { const [x, y, z] = this.uiKey.split(',').map(Number); if (!isTV(world.getBlock(x, y, z))) this.close(); }
    this.models.bright(bright);
    const cp = camera.position;
    this.t += dt;
    if (this.t > 0.25) {
      this.t = 0;
      this.models.sync(world, cp.x, cp.z);
      // the nearest TV that is switched on gets the real video
      let best: { k: string; v: string } | null = null, bd = VIEW_DIST * VIEW_DIST;
      for (const [k, m] of this.models.map) {
        const tile = this.tileAt(k);
        if (!tile?.v) continue;
        const dx = m.x + 0.5 - cp.x, dy = m.y + SY - cp.y, dz = m.z + 0.5 - cp.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bd) { bd = d2; best = { k, v: tile.v }; }
      }
      if (this.ui) best = null; // the remote shows it instead
      if (best?.k !== this.active?.k || best?.v !== this.active?.v) {
        this.player?.destroy(); this.player = null; this.active = best;
        if (best) {
          const tile = this.tileAt(best.k)!;
          this.player = new TikPlayer(best.v, this.wrap, this.liveStart(tile), true, false);
          this.player.onEnd = () => this.ended(best!.k);
        }
      }
    }
    // place the iframe on the active screen and hide it when it can't be seen
    const m = this.active ? this.models.map.get(this.active.k) : undefined;
    if (!m || !this.player) { this.obj.visible = false; return; }
    const o = m.o, nx = DX[o], nz = DZ[o];
    const sx = m.x + 0.5 + nx * (PD / 2 + 0.004), sy = m.y + SY, sz = m.z + 0.5 + nz * (PD / 2 + 0.004);
    this.obj.position.set(sx, sy, sz);
    this.obj.rotation.set(0, Math.atan2(nx, nz), 0);
    const vx = cp.x - sx, vy = cp.y - sy, vz = cp.z - sz, dist = Math.hypot(vx, vy, vz);
    let vis = live && dist < VIEW_DIST && vx * nx + vz * nz > 0.02;
    if (vis) {
      // anything solid between the eye and the screen hides it (the iframe is drawn on top of the world)
      const n = Math.ceil(dist / 0.2);
      for (let i = 2; i < n - 2; i++) {
        const f = i / n, px = cp.x - vx * f, py = cp.y - vy * f, pz = cp.z - vz * f;
        const b = world.getBlock(Math.floor(px), Math.floor(py), Math.floor(pz));
        if (b && OPAQUE[b] && !(Math.floor(px) === m.x && Math.floor(pz) === m.z && Math.floor(py) === m.y)) { vis = false; break; }
      }
    }
    this.obj.visible = vis;
    this.wrap.style.visibility = vis ? 'visible' : 'hidden';
    this.player.setMute(this.muted || !live || dist > SOUND_DIST);
  }
  render(camera: THREE.Camera) { if (this.obj.visible) this.css.render(this.cssScene, camera); else if (this.wrap.isConnected && this.wrap.parentElement) this.wrap.style.visibility = 'hidden'; }

  /** video ended on this TV: the feed goes on (only for the player who chose it, or offline) */
  private ended(k: string) {
    if (!this.auto) return;
    const tile = this.tileAt(k);
    if (!tile?.v || (tile.by && tile.by !== this.me && this.me)) return;
    if (this.list.length && this.idx >= 0 && this.list[this.idx]?.id === tile.v) this.step(1, k);
  }

  // ---------------------------------------------------------------- the remote (panel)
  open(k: string, me: string, onClose: () => void) {
    if (this.ui) return;
    this.uiKey = k; this.me = me; this.onClose = onClose;
    this.player?.destroy(); this.player = null; this.active = null; this.obj.visible = false;
    const ov = document.createElement('div');
    ov.id = 'tv-ui';
    const chips = CHIPS[getLang()].map((c) => `<button class="tv-chip" data-q="${esc(c)}">${esc(c)}</button>`).join('');
    ov.innerHTML = `
      <div class="tv-box">
        <div class="tv-left">
          <div class="tv-frame"><div class="tv-screen"></div><div class="tv-brand">CUBEMOOR</div><i class="tv-led"></i></div>
          <div class="tv-now"></div>
          <div class="tv-remote">
            <button data-a="prev" title="${esc(t('tv.prev'))}">${ICON.up}</button>
            <button data-a="play" title="${esc(t('tv.play'))}">${ICON.pause}</button>
            <button data-a="next" title="${esc(t('tv.next'))}">${ICON.down}</button>
            <button data-a="mute" title="${esc(t('tv.sound'))}">${ICON.sound}</button>
            <button data-a="auto" title="${esc(t('tv.auto'))}">${ICON.auto}</button>
            <button data-a="power" class="pw" title="${esc(t('tv.power'))}">${ICON.power}</button>
          </div>
        </div>
        <div class="tv-right">
          <div class="tv-head"><span class="tv-logo">${ICON.note}</span><b>Cubemoor TV</b><small>TikTok</small><button class="tv-x" data-a="close" aria-label="Close">${ICON.x}</button></div>
          <form class="tv-search"><input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="${esc(t('tv.search'))}"><button type="submit" aria-label="Search">${ICON.search}</button></form>
          <div class="tv-chips">${chips}</div>
          <div class="tv-msg"></div>
          <div class="tv-list"></div>
        </div>
      </div>`;
    document.body.append(ov);
    this.ui = ov;
    const inp = ov.querySelector('input')!;
    this.keyH = (e: KeyboardEvent) => {
      if (!this.ui) return;
      if (e.code === 'Escape') { e.preventDefault(); this.close(); }
      else if (e.target !== inp && (e.code === 'ArrowDown' || e.code === 'ArrowRight')) { e.preventDefault(); this.step(1); }
      else if (e.target !== inp && (e.code === 'ArrowUp' || e.code === 'ArrowLeft')) { e.preventDefault(); this.step(-1); }
      else if (e.target !== inp && e.code === 'Space') { e.preventDefault(); this.togglePlay(); }
      else if (e.target !== inp && e.code === 'KeyE') { e.preventDefault(); this.close(); }
    };
    window.addEventListener('keydown', this.keyH, true);
    ov.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); inp.blur(); void this.search(inp.value); });
    ov.querySelectorAll<HTMLButtonElement>('.tv-chip').forEach((b) => { b.onclick = () => { inp.value = b.dataset.q!; void this.search(b.dataset.q!); }; });
    ov.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => { b.onclick = () => this.action(b.dataset.a!); });
    // mouse wheel / swipe on the list side of the screen = next / previous, like scrolling TikTok
    const scr = ov.querySelector<HTMLElement>('.tv-frame')!;
    let wheelT = 0;
    scr.addEventListener('wheel', (e) => { e.preventDefault(); const now = performance.now(); if (now - wheelT < 450) return; wheelT = now; this.step(e.deltaY > 0 ? 1 : -1); }, { passive: false });
    const list = ov.querySelector<HTMLElement>('.tv-list')!;
    list.addEventListener('scroll', () => { if (this.more && !this.busy && list.scrollTop + list.clientHeight > list.scrollHeight - 200) void this.search(this.q, true); });
    this.renderList();
    this.mountUiPlayer();
    if (!this.list.length) { const q = CHIPS[getLang()][0]; inp.value = ''; void this.search(q); }
  }
  close() {
    if (!this.ui) return;
    this.uiPlayer?.destroy(); this.uiPlayer = null;
    if (this.keyH) window.removeEventListener('keydown', this.keyH, true);
    this.ui.remove(); this.ui = null;
    const cb = this.onClose; this.onClose = null; this.t = 1; // pick the world TV again at once
    cb?.();
  }
  private mountUiPlayer() {
    if (!this.ui) return;
    const scr = this.ui.querySelector<HTMLElement>('.tv-screen')!;
    const tile = this.tileAt(this.uiKey);
    if (this.uiPlayer?.id === tile?.v && tile?.v) return;
    this.uiPlayer?.destroy(); this.uiPlayer = null;
    scr.innerHTML = '';
    this.ui.classList.toggle('off', !tile?.v);
    if (tile?.v) {
      this.uiPlayer = new TikPlayer(tile.v, scr, this.liveStart(tile), this.muted, true);
      this.uiPlayer.onEnd = () => { if (this.auto) this.step(1); };
      this.uiPlayer.onTick = () => this.syncButtons();
    } else scr.innerHTML = `<div class="tv-offmsg">${ICON.note}<span>${esc(t('tv.pick'))}</span></div>`;
    const now = this.ui.querySelector<HTMLElement>('.tv-now')!;
    now.innerHTML = tile?.v ? `<b>@${esc(tile.u ?? '')}</b><span>${esc(tile.ti ?? '')}</span><a href="https://www.tiktok.com/@${encodeURIComponent(tile.u ?? 'tiktok')}/video/${encodeURIComponent(String(tile.v))}" target="_blank" rel="noopener">${esc(t('tv.open'))}</a>` : '';
    this.syncButtons();
  }
  private syncButtons() {
    if (!this.ui) return;
    const p = this.uiPlayer;
    const q = (a: string) => this.ui!.querySelector<HTMLElement>(`[data-a="${a}"]`)!;
    q('play').innerHTML = p && !p.paused ? ICON.pause : ICON.play;
    q('mute').innerHTML = this.muted ? ICON.mute : ICON.sound;
    q('auto').classList.toggle('on', this.auto);
    this.ui.querySelectorAll<HTMLElement>('.tv-card').forEach((c) => c.classList.toggle('cur', c.dataset.id === this.tileAt(this.uiKey)?.v));
  }
  private togglePlay() { const p = this.uiPlayer; if (!p) { this.step(0); return; } if (p.paused) p.play(); else p.pause(); setTimeout(() => this.syncButtons(), 60); this.syncButtons(); }
  private action(a: string) {
    if (a === 'close') this.close();
    else if (a === 'prev') this.step(-1);
    else if (a === 'next') this.step(1);
    else if (a === 'play') this.togglePlay();
    else if (a === 'mute') { this.muted = !this.muted; this.uiPlayer?.setMute(this.muted); this.syncButtons(); }
    else if (a === 'auto') { this.auto = !this.auto; this.syncButtons(); }
    else if (a === 'power') {
      const tile = this.tileAt(this.uiKey);
      if (tile?.v) this.set({ type: 'tv', v: '' }); else this.step(0);
    }
  }
  /** play list[idx + d] (d = 0: the current / first one) */
  private step(d: number, k = this.uiKey) {
    if (!this.list.length) { if (this.ui) void this.search(this.q || CHIPS[getLang()][0]); return; }
    const cur = this.tileAt(k)?.v;
    const i = this.list.findIndex((x) => x.id === cur);
    let n = d === 0 ? (i >= 0 ? i : Math.max(0, this.idx)) : (i >= 0 ? i + d : this.idx >= 0 ? this.idx + d : 0);
    if (n < 0) n = 0;
    if (n >= this.list.length) {
      if (this.more && !this.busy) { void this.search(this.q, true).then(() => { if (n < this.list.length) this.playItem(n, k); }); return; }
      n = 0;
    }
    this.playItem(n, k);
  }
  private playItem(n: number, k = this.uiKey) {
    const it = this.list[n]; if (!it) return;
    this.idx = n;
    this.set({ type: 'tv', v: it.id, u: it.u, ti: it.t.slice(0, 140), th: it.th, at: Date.now(), by: this.me || undefined }, k);
    if (this.ui) this.ui.querySelector(`.tv-card[data-id="${it.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  private set(tile: TvTile, k = this.uiKey) {
    if (!this.world) return;
    this.world.tiles.set(k, tile);
    this.share?.(k, tile);
    this.models.sync(this.world, 0, 0);
    if (this.ui && k === this.uiKey) this.mountUiPlayer();
  }
  /** a TV changed here: save it / send it to the other players */
  share: ((k: string, tile: TvTile) => void) | null = null;

  private msg(s: string) { const m = this.ui?.querySelector<HTMLElement>('.tv-msg'); if (m) { m.textContent = s; m.classList.toggle('hidden', !s); } }
  async search(q: string, more = false) {
    q = q.trim();
    if (!q || this.busy) return;
    // a pasted TikTok link plays right away
    if (/tiktok\.com\//i.test(q)) {
      this.busy = true; this.msg(t('tv.loading'));
      const r = await api('resolve?u=' + encodeURIComponent(q));
      this.busy = false;
      if (!r.ok || !r.item) { this.msg(t('tv.badLink')); return; }
      this.msg('');
      const it = r.item as TvItem;
      this.list = [it, ...this.list.filter((x) => x.id !== it.id)];
      this.renderList(); this.playItem(0);
      return;
    }
    this.busy = true;
    if (!more) { this.q = q; this.page = 0; this.list = []; this.renderList(); }
    else this.page++;
    this.msg(more ? '' : t('tv.loading'));
    this.ui?.querySelectorAll<HTMLElement>('.tv-chip').forEach((c) => c.classList.toggle('on', c.dataset.q === this.q));
    const sq = /^(тренды|trending)$/i.test(q) ? (getLang() === 'ru' ? 'тренды' : 'trending viral') : q;
    const r = await api(`search?q=${encodeURIComponent(sq)}&p=${this.page}`);
    this.busy = false;
    if (!r.ok) { this.msg(t(r.error === 'network' ? 'tv.net' : 'tv.none')); return; }
    const seen = new Set(this.list.map((x) => x.id));
    const add = (r.items as TvItem[]).filter((x) => !seen.has(x.id));
    this.list.push(...add);
    this.more = !!r.more && add.length > 0;
    this.msg(this.list.length ? '' : t('tv.none'));
    this.renderList(!more);
  }
  private renderList(reset = true) {
    const el = this.ui?.querySelector<HTMLElement>('.tv-list');
    if (!el) return;
    const cur = this.tileAt(this.uiKey)?.v;
    const html = this.list.map((it, i) => `<button class="tv-card${it.id === cur ? ' cur' : ''}" data-i="${i}" data-id="${it.id}">
        <span class="tv-th">${it.th ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(it.th)}" alt="">` : ''}${it.du ? `<em>${esc(it.du)}</em>` : ''}<i class="tv-pl">${ICON.play}</i></span>
        <span class="tv-ti">${esc(it.t || '…')}</span>
        <span class="tv-au">@${esc(it.u)}${it.vw ? ` · ${esc(it.vw.replace(/ views?/, ''))}` : ''}</span></button>`).join('');
    el.innerHTML = html;
    if (reset) el.scrollTop = 0;
    el.querySelectorAll<HTMLButtonElement>('.tv-card').forEach((b) => { b.onclick = () => this.playItem(Number(b.dataset.i)); });
  }
}

const sv = (d: string) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
const ICON = {
  play: sv('M7 4v16l13-8z'),
  pause: sv('M6 4h4v16H6zM14 4h4v16h-4z'),
  up: sv('M12 5l-8 9h5v5h6v-5h5z'),
  down: sv('M12 19l8-9h-5V5H9v5H4z'),
  sound: sv('M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z'),
  mute: sv('M3 9v6h4l5 5V4L7 9H3zm18.7 1.4-1.4-1.4L18 11.3 15.7 9l-1.4 1.4 2.3 2.3-2.3 2.3 1.4 1.4 2.3-2.3 2.3 2.3 1.4-1.4-2.3-2.3z'),
  auto: sv('M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z'),
  power: sv('M11 2h2v10h-2zM17.7 5.3l-1.4 1.4A7 7 0 1 1 7.7 6.7L6.3 5.3a9 9 0 1 0 11.4 0z'),
  x: sv('M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z'),
  search: sv('M10 3a7 7 0 0 1 5.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z'),
  note: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#25f4ee" d="M15.2 2.8h-2.9v12.1a2.6 2.6 0 1 1-1.9-2.5V9.4a5.6 5.6 0 1 0 4.8 5.5V8.7a7 7 0 0 0 4.1 1.3V7.1a4.2 4.2 0 0 1-4.1-4.3z" transform="translate(-0.8,-0.8)"/><path fill="#fe2c55" d="M15.2 2.8h-2.9v12.1a2.6 2.6 0 1 1-1.9-2.5V9.4a5.6 5.6 0 1 0 4.8 5.5V8.7a7 7 0 0 0 4.1 1.3V7.1a4.2 4.2 0 0 1-4.1-4.3z" transform="translate(0.8,0.8)"/><path fill="#fff" d="M15.2 2.8h-2.9v12.1a2.6 2.6 0 1 1-1.9-2.5V9.4a5.6 5.6 0 1 0 4.8 5.5V8.7a7 7 0 0 0 4.1 1.3V7.1a4.2 4.2 0 0 1-4.1-4.3z"/></svg>`,
};
