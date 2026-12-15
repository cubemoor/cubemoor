// On-screen controls for phones / tablets: floating stick, look pad, tap = use, hold = mine, action buttons.
let on = false;
export const isTouch = () => on;
export const looksTouch = () => {
  try { return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches); } catch { return false; }
};

export interface TouchApi {
  active(): boolean;
  look(dx: number, dy: number): void;
  move(f: number, s: number, sprint?: boolean): void;
  key(code: string, down: boolean): void;
  tap(): void;
  hold(on: boolean): void;
  select(i: number): void;
  pause(): void;
  /** emote hook kept for the touch API shape — the emotes themselves are removed from the game */
  emote(): void;
  chat(): void;
  flying(): boolean;
  creative(): boolean;
  online(): boolean;
  /** 1.0.1: explicit action buttons (mine / use), button size factor, show action buttons */
  btn(kind: 'mine' | 'use', down: boolean): void;
  lefty():boolean;
  btnScale(): number;
  actions(): boolean;
  /** BedWars: shop button */
  shop(): void;
  bw(): boolean;
  /** Minecraft D-pad instead of the floating stick */
  dpad(): boolean;
  /** short vibration (respects the vibration setting) */
  vibe(ms: number): void;
  /** 1.1.2 Shooter: show the gun buttons, aiming now, a gun button pressed / released */
  sh(): boolean;
  shAim(): boolean;
  shBtn(kind: 'fire' | 'aim' | 'reload' | 'nade' | 'swap', down: boolean): void;
}

import { pix } from './pixicons';
import nipplejs from 'nipplejs';
const SVG = { wave: 'wave', shop: 'shop', jump: 'jump', down: 'down', sneak: 'sneak', pause: 'pause', bag: 'bag', chat: 'chat', users: 'users', fly: 'fly', drop: 'drop', fs: 'fs', fsx: 'fsx', mine: 'mine', use: 'use' };
const ic = (name: string) => pix(name);

export function initTouch(api: TouchApi) {
  if (looksTouch()) enable();
  else window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !on) enable(); }, { capture: true });

  function enable() {
    if (on) return;
    on = true;
    document.body.classList.add('touch');
    build();
    // 1.1.2: on-screen keyboard: --vvh = the part of the screen the keyboard leaves free (the messenger shrinks to it,
    // so the text field is never hidden under the keyboard); iOS also scrolls the whole page up on focus — undo that
    const vv = window.visualViewport;
    if (vv) {
      const upd = () => {
        document.documentElement.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
        document.body.classList.toggle('kb-open', window.innerHeight - vv.height > 120);
        if (window.scrollY || document.documentElement.scrollTop) window.scrollTo(0, 0);
      };
      vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd); upd();
    }
  }

  function build() {
    const hud = document.getElementById('hud')!;
    const root = document.createElement('div');
    root.id = 'tc';
    root.innerHTML = `
      <div id="tc-look"></div>
      <div id="tc-move"></div>
      <div id="tc-stick"><div class="base"><div class="knob"></div></div></div>
`;
    hud.appendChild(root);
    const $q = <T extends HTMLElement>(s: string) => root.querySelector(s) as T;
    const look = $q('#tc-look'), moveZone = $q('#tc-move'), stickEl = $q('#tc-stick'), knob = $q('.knob');
    // 1.1.2: the screen does not dim / lock while you play (Screen Wake Lock, where the browser supports it)
    type WL = { release(): Promise<void>; released?: boolean };
    let wl: WL | null = null, wlBusy = false;
    const wake = (want: boolean) => {
      const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<WL> } };
      if (!nav.wakeLock || wlBusy) return;
      if (want && (!wl || wl.released)) { wlBusy = true; nav.wakeLock.request('screen').then((l) => { wl = l; }, () => { /* */ }).finally(() => { wlBusy = false; }); }
      else if (!want && wl && !wl.released) { const l = wl; wl = null; void l.release().catch(() => { /* */ }); }
    };
    // ---- scale + hotbar fit
    let tcs = 1;
    let makeStick: (() => void) | null = null;
    const fit = () => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const s = Math.min(vh>vw?vw/350:Math.min(vh/335,vw/570), Math.max(0.78,Math.min(1.26,Math.min(vw,vh)/390)*api.btnScale()));
      root.classList.toggle("lefty",api.lefty());
      const changed = Math.abs(s - tcs) > 0.001;
      tcs = s;
      document.documentElement.style.setProperty('--tcs', String(s));
      if (changed) makeStick?.();
      // 1.1.2: upright phone: no buttons beside the hotbar, so it may use (almost) the full width — bigger slots
      const hs = vh>vw ? Math.min(1,(vw-18)/520) : Math.max(0.4, Math.min(1,(vw-354*s-32)/520));
      document.documentElement.style.setProperty('--hs', String(hs));
    };
    fit();
    refit = fit;
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', () => setTimeout(fit, 250));
    // cached: reading the computed style on every finger move forced a style recalculation (jank on phones)
    const scale = () => tcs;

    // ---- movement stick (nipplejs, 1.0.9): appears under the thumb anywhere on the left part of the screen and FOLLOWS the
    // thumb when it slides past the edge, so the stick never "runs out"; pushed to the edge = sprint
    let stickOn = false;
    let nip: ReturnType<typeof nipplejs.create> | null = null;
    let running=false;
    const stickMove = (vx: number, vy: number, force: number) => {
      const m = Math.min(1, force);
      if (m < 0.13) { running=false;api.move(0, 0); moveZone.classList.remove('run'); return; }
      const l = Math.hypot(vx, vy) || 1, k = Math.min(1, (m - 0.12) / 0.78); // dead zone, then full speed from 90 %
      const f = (vy / l) * k, st = (vx / l) * k;
      const run=running ? m>0.73 && f>0.5 : m>0.91 && f>0.68;
      if(run&&!running)api.vibe(9);running=run;
      api.move(f, st, run);
      moveZone.classList.toggle('run', run);
    };
    makeStick = () => {
      try { nip?.destroy(); } catch { /* */ }
      nip = null;
      if (stickOn) { stickOn = false; api.move(0, 0); }
      const sz = Math.round(BASE_SIZE.stick * scale());
      nip = nipplejs.create({
        zone: moveZone, mode: 'dynamic', size: sz, threshold: 0.05, fadeTime: 90, follow: true, multitouch: false, maxNumberOfJoysticks: 1,
        restOpacity: 0.9, color: { front: 'rgba(255,255,255,.62)', back: 'rgba(20,24,32,.42)' },
      });
      nip.on('start', () => { stickOn = true; stickEl.classList.add('act'); api.vibe(6); });
      nip.on('move', (e) => { const d = e.data; stickMove(d.vector.x, d.vector.y, d.force); });
      nip.on('end', () => { running=false;stickOn = false; api.move(0, 0); stickEl.classList.remove('act'); moveZone.classList.remove('run'); });
    };
    makeStick();
    // the resting stick (where it is drawn when not touched) is only a hint now
    const setStick = (_x: number, _y: number, show: boolean) => stickEl.classList.toggle('act', show);
    const resetStick = () => { if (stickOn) makeStick?.(); api.move(0, 0); setStick(0, 0, false); knob.style.transform = 'translate(0,0)'; };

    // ---- look pad: the rest of the screen. Coalesced events (smooth on 120 Hz screens), a light speed curve
    // (slow = precise aim, a fast swipe turns around), tap = use / hit, hold = mine
    type Look = { id: number; x: number; y: number; sx: number; sy: number; t: number; lt: number; moved: boolean; held: boolean; timer: number };
    let lk: Look | null = null;
    const lookBy = (dx: number, dy: number, dtMs: number) => {
      const v = Math.hypot(dx, dy) / Math.max(4, dtMs); // px per ms
      const g=0.80+Math.min(0.58,Math.max(0,v-0.20)*0.46);
      api.look(dx * g, dy * g);
    };
    /** a finger dragged on a button (jump / mine / use) also turns the camera, like Minecraft Bedrock */
    const dragLook = (b: HTMLElement) => {
      let st: { id: number; x: number; y: number; t: number } | null = null;
      b.addEventListener('pointerdown', (e) => { st = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
      b.addEventListener('pointermove', (e) => {
        if (!st || e.pointerId !== st.id || !api.active()) return;
        const now = performance.now();
        lookBy(e.clientX - st.x, e.clientY - st.y, now - st.t);
        st.x = e.clientX; st.y = e.clientY; st.t = now;
      });
      const up = () => { st = null; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    };
    look.addEventListener('contextmenu', (e) => e.preventDefault());
    moveZone.addEventListener('contextmenu', (e) => e.preventDefault());
    look.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !api.active()) return;
      e.preventDefault();
      if (lk) return;
      try { look.setPointerCapture(e.pointerId); } catch { /* */ }
      const now = performance.now();
      const l: Look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: now, lt: now, moved: false, held: false, timer: 0 };
      l.timer = window.setTimeout(() => { if (lk === l && !l.moved) { l.held = true; api.hold(true); api.vibe(10); } }, 300);
      lk = l;
    });
    look.addEventListener('pointermove', (e) => {
      if (!lk || e.pointerId !== lk.id) return;
      const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
      const last = evs.length ? evs[evs.length - 1] : e;
      const now = performance.now();
      if(!lk.moved && !lk.held && Math.hypot(last.clientX-lk.sx,last.clientY-lk.sy)<5*scale())return;
      lookBy(last.clientX - lk.x, last.clientY - lk.y, now - lk.lt);
      lk.x = last.clientX; lk.y = last.clientY; lk.lt = now;
      // a little wobble of the finger is still a tap / a hold (mining), not a camera turn
      if (!lk.moved && Math.hypot(last.clientX - lk.sx, last.clientY - lk.sy) > 7 * scale()) { lk.moved = true; if (!lk.held) clearTimeout(lk.timer); }
    });
    const end = (e: PointerEvent) => {
      if (lk && e.pointerId === lk.id) {
        const l = lk; lk = null;
        clearTimeout(l.timer);
        if (l.held) api.hold(false);
        else if (!l.moved && e.type === 'pointerup' && performance.now() - l.t < 300) api.tap();
      }
    };
    look.addEventListener('pointerup', end);
    look.addEventListener('pointercancel', end);
    look.addEventListener('lostpointercapture', end);
    const releases=new Set<()=>void>();
    const resetAll = () => { for(const release of releases)release();running=false;moveZone.classList.remove('run');resetStick(); if (lk) { clearTimeout(lk.timer); if (lk.held) api.hold(false); } lk = null; };
    window.addEventListener('blur', resetAll);
    // 1.1.2: phone locked / app switched / a call came in: let go of everything and open the pause menu
    document.addEventListener('visibilitychange', () => { if (document.hidden) { resetAll(); if (api.active()) api.pause(); } });
    // safety net: when no finger is on the screen any more, nothing may stay pressed
    window.addEventListener('touchend', (e) => { if (e.touches.length === 0 && (stickOn || lk)) resetAll(); }, { capture: true });
    window.addEventListener('touchcancel', (e) => { if (e.touches.length === 0) resetAll(); }, { capture: true });

    // ---- buttons (every control is placed by the layout: default positions or the player's own)
    const mk = (cls: string, icon: string, label: string, lid: string) => {
      const b = document.createElement('button');
      b.className = `tcb ${cls}`;
      b.dataset.lid = lid;
      b.setAttribute('aria-label', label);
      b.innerHTML = ic(icon);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      root.appendChild(b);
      return b;
    };
    const press = (b: HTMLElement, down: () => void, up?: () => void) => {
      let owner=-1;
      b.addEventListener('pointerdown', e=>{
        e.preventDefault();e.stopPropagation();if(owner!==-1||!api.active())return;
        owner=e.pointerId;
        try{b.setPointerCapture(owner);}catch{ /* pointer already gone */ }
        b.classList.add('down');api.vibe(7);down();
      });
      const release=()=>{if(owner<0)return;owner=-1;b.classList.remove('down');up?.();};
      releases.add(release);
      for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)b.addEventListener(type,e=>{if(e.pointerId===owner)release();});
    };
    const bPlayers = mk('sm', SVG.users, 'Players', 'players');
    const bChat = mk('sm', SVG.chat, 'Chat', 'chat');
    const bShop = mk('sm', SVG.shop, 'Shop', 'shop');
    const bInv = mk('sm', SVG.bag, 'Inventory', 'inv');
    press(bShop, () => api.shop());
    const bFs = mk('sm', SVG.fs, 'Fullscreen', 'fs');
    const bPause = mk('sm', SVG.pause, 'Pause', 'pause');
    // 1.0.9: voice chat - the microphone (tap = on / off, or hold in push-to-talk mode) and the voices switch
    const bMic = mk('mid vc', 'micx', 'Microphone', 'mic');
    const bSpk = mk('sm vc', 'spk', 'Voices', 'spk');
    bMic.insertAdjacentHTML('beforeend', '<span class="vc-lv"></span>');
    press(bMic, () => api.key('KeyV', true), () => api.key('KeyV', false));
    bMic.addEventListener('lostpointercapture', () => { if (bMic.classList.contains('down')) { bMic.classList.remove('down'); api.key('KeyV', false); } });
    press(bSpk, () => api.key('KeyM', true), () => api.key('KeyM', false));
    const canFs = !!(document.documentElement.requestFullscreen || (document.documentElement as unknown as { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen);
    press(bFs, () => { if (isFullscreen()) void exitFullscreen(); else void goFullscreen(); });
    document.addEventListener('fullscreenchange', () => { bFs.innerHTML = ic(isFullscreen() ? SVG.fsx : SVG.fs); setTimeout(fit, 200); });
    press(bPlayers, () => api.key('Tab', true), () => api.key('Tab', false));
    press(bChat, () => api.chat());
    press(bInv, () => api.key('KeyE', true),()=>api.key('KeyE',false));
    press(bPause, () => api.pause());

    const bFly = mk('sm fly', SVG.fly, 'Fly', 'fly');
    const bDrop = mk('sm drop', SVG.drop, 'Drop', 'drop');
    const bSneak = mk('mid sneak', SVG.sneak, 'Sneak', 'sneak');
    const bJump = mk('big jump', SVG.jump, 'Jump', 'jump');
    press(bFly, () => api.key('KeyF', true), () => api.key('KeyF', false));
    // Deliberate hold instead of dropping a valuable stack on a stray tap.
    let dropTimer=0;
    press(bDrop,()=>{dropTimer=window.setTimeout(()=>{if(api.active()){api.vibe(18);api.key('KeyQ',true);api.key('KeyQ',false);}},350);},()=>clearTimeout(dropTimer));
    press(bJump, () => api.key('Space', true), () => api.key('Space', false));
    // explicit action buttons: hold the pickaxe to mine / attack, the block button to place / use (hold = repeat)
    const bMine = mk('mid act mine', SVG.mine, 'Mine', 'mine');
    const bUse = mk('mid act use', SVG.use, 'Use', 'use');
    press(bMine, () => api.btn('mine', true), () => api.btn('mine', false));
    press(bUse, () => api.btn('use', true), () => api.btn('use', false));
    // 1.1.2 Shooter: fire (big red + a second one on the left for the other thumb), aim, reload, grenade, next gun
    const bFire = mk('big act sh fire', 'shfire', 'Fire', 'fire');
    const bFire2 = mk('mid act sh fire', 'shfire', 'Fire', 'fire2');
    const bAim = mk('mid act sh', 'shscope', 'Aim', 'aim');
    const bReload = mk('sm sh', 'shreload', 'Reload', 'reload');
    const bNade = mk('mid sh', 'shnade', 'Grenade', 'nade');
    const bSwap = mk('sm sh', 'shswap', 'Next gun', 'swap');
    for (const [b, k] of [[bFire, 'fire'], [bFire2, 'fire'], [bAim, 'aim'], [bReload, 'reload'], [bNade, 'nade'], [bSwap, 'swap']] as const) press(b, () => api.shBtn(k, true), () => api.shBtn(k, false));
    for (const b of [bJump, bMine, bUse, bSneak, bFire, bFire2, bAim]) dragLook(b);
    let sneakOn = false;
    const toggleSneak = () => {
      if (api.flying()) { sneakOn = false; api.key('ShiftLeft', true); }
      else { sneakOn = !sneakOn; api.key('ShiftLeft', sneakOn); }
    };
    press(bSneak, toggleSneak, () => { if (api.flying()) api.key('ShiftLeft', false); });

    // ---- Minecraft-style D-pad: arrows, sneak in the middle, diagonals while walking forward, double tap forward = sprint
    const dpad = document.createElement('div');
    dpad.id = 'tc-dpad';
    dpad.dataset.lid = 'dpad';
    const cells: Record<string, HTMLElement> = {};
    for (const [k, r, c, icon, rot] of [['ul', 0, 0, 'jump', -45], ['u', 0, 1, 'jump', 0], ['ur', 0, 2, 'jump', 45], ['l', 1, 0, 'jump', -90], ['c', 1, 1, 'sneak', 0], ['r', 1, 2, 'jump', 90], ['d', 2, 1, 'jump', 180]] as const) {
      const d = document.createElement('div');
      d.className = 'dp dp-' + k;
      d.style.gridRow = String(r + 1); d.style.gridColumn = String(c + 1);
      d.innerHTML = `<span style="transform:rotate(${rot}deg)">${ic(icon)}</span>`;
      dpad.appendChild(d); cells[k] = d;
    }
    root.appendChild(dpad);
    let dpId = -1, dpCell = '', lastUp = 0, sprint = false;
    const dpMove: Record<string, [number, number]> = { u: [1, 0], ul: [1, -1], ur: [1, 1], l: [0, -1], r: [0, 1], d: [-1, 0], c: [0, 0], '': [0, 0] };
    const dpSet = (k: string) => {
      if (k === dpCell) return;
      const was = dpCell;
      dpCell = k;
      for (const [n, el] of Object.entries(cells)) el.classList.toggle('down', n === k);
      if (k === 'u' && was === '') { const t2 = performance.now(); sprint = t2 - lastUp < 320; lastUp = t2; }
      if (k === '' || k === 'd' || k === 'l' || k === 'r' || k === 'c') sprint = false;
      if (k === 'c' && was === '') toggleSneak();
      dpad.classList.toggle('fwd', k === 'u' || k === 'ul' || k === 'ur');
      const [f, st] = dpMove[k] ?? [0, 0];
      api.move(f, st, sprint);
    };
    const dpHit = (x: number, y: number) => {
      const r = dpad.getBoundingClientRect();
      const cx = Math.floor(((x - r.left) / r.width) * 3), cy = Math.floor(((y - r.top) / r.height) * 3);
      if (cx < 0 || cy < 0 || cx > 2 || cy > 2) return dpCell && Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < r.width ? dpCell : '';
      const k = [['ul', 'u', 'ur'], ['l', 'c', 'r'], ['', 'd', '']][cy][cx];
      // diagonals only exist while walking forward (like Minecraft)
      if ((k === 'ul' || k === 'ur') && !(dpCell === 'u' || dpCell === 'ul' || dpCell === 'ur')) return dpCell === 'l' && k === 'ul' ? 'l' : dpCell === 'r' && k === 'ur' ? 'r' : dpCell || '';
      return k;
    };
    dpad.addEventListener('contextmenu', (e) => e.preventDefault());
    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { dpad.setPointerCapture(e.pointerId); } catch { /* */ }
      dpId = e.pointerId;
      dpSet(dpHit(e.clientX, e.clientY));
    });
    dpad.addEventListener('pointermove', (e) => { if (e.pointerId === dpId) dpSet(dpHit(e.clientX, e.clientY)); });
    const dpEnd = (e: PointerEvent) => { if (e.pointerId === dpId) { dpId = -1; dpSet(''); } };
    dpad.addEventListener('pointerup', dpEnd); dpad.addEventListener('pointercancel', dpEnd); dpad.addEventListener('lostpointercapture', dpEnd);

    // ---- layout
    const els: Record<string, HTMLElement> = { mic: bMic, spk: bSpk, players: bPlayers, chat: bChat, shop: bShop, inv: bInv, fs: bFs, pause: bPause, fly: bFly, drop: bDrop, sneak: bSneak, jump: bJump, mine: bMine, use: bUse, fire: bFire, fire2: bFire2, aim: bAim, reload: bReload, nade: bNade, swap: bSwap, dpad, stick: stickEl.querySelector('.base') as HTMLElement };
    applyLayout = () => {
      const vw = window.innerWidth, vh = window.innerHeight, s = scale();
      const L = currentLayout(vw, vh, s);
      for (const [id, el] of Object.entries(els)) {
        const it = L[id]; if (!it) continue;
        const size = BASE_SIZE[id] * s * it.s;
        const mirror=api.lefty()&&canMirror(id);
        const x=Math.min(vw-size/2-4,Math.max(size/2+4,(mirror?1-it.x:it.x)*vw));
        const y=Math.min(vh-size/2-4,Math.max(size/2+4,it.y*vh));
        if (id === 'stick') {
          stickEl.style.setProperty('--rx', `${x}px`); stickEl.style.setProperty('--ry', `${y}px`);
          stickEl.style.setProperty('--sz', `${size}px`);
          continue;
        }
        el.style.width = el.style.height = `${size}px`;
        el.style.left = `${x - size / 2}px`;
        el.style.top = `${y - size / 2}px`;
      }
    };
    applyLayout();
    window.addEventListener('resize', () => applyLayout?.());

    window.addEventListener('orientationchange',()=>{resetAll();dpId=-1;dpSet('');setTimeout(()=>{fit();applyLayout?.();},300);});
    // ---- hotbar taps
    const hb = document.getElementById('hotbar')!;
    // 1.1.2: slide the finger along the hotbar to pick a slot; hold a slot (0.5 s) to open the inventory
    const slotAt = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null, s = el?.closest('.slot');
      return s ? Array.prototype.indexOf.call(hb.querySelectorAll('.slot'), s) as number : -1;
    };
    let hbP = -1, hbT = 0, hbX = 0, hbY = 0, hbLast = -1;
    const hbEnd = () => { hbP = -1; clearTimeout(hbT); };
    hb.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      const i = slotAt(e.clientX, e.clientY);
      if (i < 0) return;
      e.preventDefault(); api.select(i);
      hbP = e.pointerId; hbX = e.clientX; hbY = e.clientY; hbLast = i;
      try { hb.setPointerCapture(e.pointerId); } catch { /* */ }
      clearTimeout(hbT);
      hbT = window.setTimeout(() => { if (hbP === e.pointerId && api.active()) { api.vibe(25); api.key('KeyE', true); setTimeout(() => api.key('KeyE', false), 60); } hbEnd(); }, 500);
    });
    hb.addEventListener('pointermove', (e) => {
      if (e.pointerId !== hbP) return;
      const i = slotAt(e.clientX, hb.getBoundingClientRect().top + hb.getBoundingClientRect().height / 2);
      if (Math.hypot(e.clientX - hbX, e.clientY - hbY) > 10) clearTimeout(hbT);
      if (i >= 0 && i !== hbLast) { hbLast = i; api.select(i); api.vibe(8); }
    });
    hb.addEventListener('pointerup', hbEnd); hb.addEventListener('pointercancel', hbEnd); hb.addEventListener('lostpointercapture', hbEnd);

    // ---- state sync (visibility of context buttons)
    setInterval(() => {
      const fly = api.flying(), dp = api.dpad();
      bFs.classList.toggle('hidden', !canFs);
      bFly.classList.toggle('hidden', !api.creative());
      bFly.classList.toggle('on', fly);
      bChat.classList.toggle('hidden', !api.online());
      bShop.classList.toggle('hidden', !api.bw());
      bPlayers.classList.toggle('hidden', !api.online());
      bMic.classList.toggle('hidden', !api.online());
      bSpk.classList.toggle('hidden', !api.online());
      bSneak.classList.toggle('on', sneakOn && !fly);
      bSneak.classList.toggle('hidden', dp && !fly);
      cells.c.classList.toggle('on', sneakOn && !fly);
      if (bSneak.dataset.ic !== (fly ? 'd' : 's')) { bSneak.dataset.ic = fly ? 'd' : 's'; bSneak.innerHTML = ic(fly ? SVG.down : SVG.sneak); }
      dpad.classList.toggle('hidden', !dp);
      stickEl.classList.toggle('hidden', dp);
      moveZone.classList.toggle('hidden', dp);
      if (dp && stickOn) resetStick();
      root.classList.toggle('dpad', dp);
      if (!api.active() && sneakOn) { sneakOn = false; api.key('ShiftLeft', false); }
      if (!api.active() && (stickOn || lk || root.querySelector('.tcb.down'))) resetAll();
      if (!api.active() && dpCell) { dpId = -1; dpSet(''); }
      const sh = api.sh();
      bMine.classList.toggle('hidden', !api.actions() || sh);
      bUse.classList.toggle('hidden', !api.actions() || sh);
      for (const b of [bFire, bFire2, bAim, bReload, bNade, bSwap]) b.classList.toggle('hidden', !sh);
      bAim.classList.toggle('on', sh && api.shAim());
      bDrop.classList.toggle('hidden', sh);
      wake(api.active() && !document.hidden);
    }, 350);

    // no page zoom / scroll / pull-to-refresh while playing
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => { if (api.active() && e.cancelable) e.preventDefault(); }, { passive: false });
  }
}

// ---------------------------------------------------------------- layout (default + saved by the player)
type LItem = { x: number; y: number; s: number };
type Layout = Record<string, LItem>;
const LKEY = 'cubemoor.tclayout';
const layoutKey=()=>innerHeight>innerWidth?LKEY+'.portrait':LKEY;
const canMirror=(id:string)=>!['fs','pause','inv','players','chat','shop','spk'].includes(id);
const BASE_SIZE: Record<string, number> = { mic: 54, spk: 46, players: 46, chat: 46, shop: 46, inv: 46, fs: 46, pause: 46, fly: 46, drop: 46, sneak: 58, jump: 80, mine: 62, use: 62, fire: 84, fire2: 60, aim: 60, reload: 48, nade: 54, swap: 44, dpad: 162, stick: 116 };
const LABEL: Record<string, string> = { mic: 'mic', spk: 'spk', players: 'users', chat: 'chat', shop: 'shop', inv: 'bag', fs: 'fs', pause: 'pause', fly: 'fly', drop: 'drop', sneak: 'sneak', jump: 'jump', fire: 'shfire', fire2: 'shfire', aim: 'shscope', reload: 'shreload', nade: 'shnade', swap: 'shswap', mine: 'mine', use: 'use' };
/** default places in viewport fractions (centres) */
function defaultLayout(vw: number, vh: number, s: number): Layout {
  const L: Layout = {};
  const VH = vh;
  const at = (id: string, x: number, y: number) => { L[id] = { x: x / vw, y: y / VH, s: 1 }; };
  const portrait=vh>vw;
  const top=10+23*s;
  const pitch=Math.min(52*s,(vw-14-46*s)/6);
  ['pause','inv','fs','chat','shop','players','spk'].forEach((id,i)=>at(id,vw-10-23*s-i*pitch,top));
  const bottom=portrait?Math.min(110,50+62*Math.min(1,(vw-18)/520)):12;
  vh-=bottom;
  const right=vw-12;
  at('jump',right-42*s,vh-49*s);
  at('sneak',right-122*s,vh-46*s);
  at('mine',right-124*s,vh-119*s);
  at('use',right-44*s,vh-132*s);
  at('fly',right-46*s,vh-204*s);
  at('drop',right-126*s,vh-193*s);
  at('mic',14+29*s,vh-222*s);
  const ay=vh-253*s;
  // 1.1.2 Shooter: fire where the pickaxe is, aim where the use button is, the small ones around the jump button; a second fire button on the left
  at('fire', vw - 26 - 112 * s, Math.max(top + 60 * s, ay + 4 * s));
  at('aim', vw - 22 - 31 * s, Math.max(top + 60 * s, ay));
  at('swap', vw - 22 - 31 * s, Math.max(top + 60 * s, ay) - 62 * s);
  at('reload', vw - 18 - 88 * s, vh - 14 - 100 * s);
  at('nade', vw - 18 - 30 * s, vh - 14 - 126 * s);
  at('fire2', 30 + 112 * s, Math.max(top + 70 * s, vh - 14 - 250 * s));
  at('dpad',12+81*s,vh-94*s);
  at('stick',14+78*s,vh-95*s);
  return L;
}
function loadLayout(): Layout | null {
  try { const v = JSON.parse(localStorage.getItem(layoutKey()) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; }
}
function currentLayout(vw: number, vh: number, s: number): Layout {
  const d = defaultLayout(vw, vh, s), u = loadLayout();
  if (u) for (const k of Object.keys(d)) {
    const it = u[k];
    if (it && Number.isFinite(it.x) && Number.isFinite(it.y)) d[k] = { x: Math.min(1, Math.max(0, it.x)), y: Math.min(1, Math.max(0, it.y)), s: Math.min(2.2, Math.max(0.5, Number(it.s) || 1)) };
  }
  return d;
}
let applyLayout: (() => void) | null = null;

/** full-screen editor: drag the controls, select one to resize it, save / reset */
export function openLayoutEditor(dpadMode: boolean, labels: { title: string; save: string; reset: string; cancel: string; hint: string; size: string }) {
  const vw = window.innerWidth, vh = window.innerHeight;
  const sc = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tcs')) || 1;
  const key=layoutKey();
  const mirrored=document.querySelector('#tc')?.classList.contains('lefty');
  const display=(layout:Layout)=>{
    if(mirrored) for(const [id,it] of Object.entries(layout)) if(canMirror(id))it.x=1-it.x;
    return layout;
  };
  let L = display(currentLayout(vw, vh, sc));
  const ov = document.createElement('div');
  ov.id = 'tc-editor';
  const bar = document.createElement('div'); bar.className = 'tce-bar';
  const title = document.createElement('div'); title.className = 'tce-t'; title.textContent = labels.title;
  const hint = document.createElement('div'); hint.className = 'tce-h'; hint.textContent = labels.hint;
  const mkb = (txt: string, cls = '') => { const b = document.createElement('button'); b.className = 'btn small ' + cls; b.textContent = txt; return b; };
  const minus = mkb('-'), plus = mkb('+'), sz = document.createElement('span'); sz.className = 'tce-sz';
  const reset = mkb(labels.reset), cancel = mkb(labels.cancel), save = mkb(labels.save, 'ok');
  bar.append(title, minus, sz, plus, reset, cancel, save);
  ov.append(hint, bar);
  const group=mkb('2 / 2'); bar.appendChild(group);
  let alt=false;
  const ids = Object.keys(BASE_SIZE).filter((id) => (dpadMode ? id !== 'stick' && id !== 'sneak' : id !== 'dpad'));
  const items: Record<string, HTMLElement> = {};
  let sel = '';
  const place = () => {
    for (const id of ids) {
      const el = items[id], it = L[id], size = BASE_SIZE[id] * sc * it.s;
      const other=['fire','fire2','aim','reload','nade','swap'];
      el.classList.toggle('hidden',alt?['mine','use','drop','fly'].includes(id):other.includes(id));
      el.style.width = el.style.height = `${size}px`;
      el.style.left = `${it.x * vw - size / 2}px`; el.style.top = `${it.y * vh - size / 2}px`;
      el.classList.toggle('sel', id === sel);
    }
    sz.textContent = sel ? `${labels.size} ${Math.round(L[sel].s * 100)}%` : labels.size;
  };
  for (const id of ids) {
    const el = document.createElement('div');
    el.className = 'tce-i' + (id === 'dpad' ? ' dp' : id === 'stick' ? ' st' : '');
    el.innerHTML = id === 'dpad' ? ['jump', 'jump', 'sneak', 'jump', 'jump'].map((n, i) => `<b class="c${i}">${pix(n)}</b>`).join('') : id === 'stick' ? '<i></i>' : pix(LABEL[id]);
    let drag: { id: number; dx: number; dy: number } | null = null;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch { /* */ }
      sel = id;
      drag = { id: e.pointerId, dx: e.clientX - L[id].x * vw, dy: e.clientY - L[id].y * vh };
      place();
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const half = (BASE_SIZE[id] * sc * L[id].s) / 2;
      const x = Math.min(vw - half, Math.max(half, e.clientX - drag.dx)), y = Math.min(vh - half, Math.max(half, e.clientY - drag.dy));
      L[id] = { ...L[id], x: x / vw, y: y / vh };
      place();
    });
    const up = () => { drag = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    ov.appendChild(el); items[id] = el;
  }
  const resize = (d: number) => { if (!sel) return; L[sel] = { ...L[sel], s: Math.min(2.2, Math.max(0.5, Math.round((L[sel].s + d) * 10) / 10)) }; place(); };
  group.onclick=()=>{alt=!alt;sel='';group.textContent=alt?'1 / 2':'2 / 2';place();};
  minus.onclick = () => resize(-0.1);
  plus.onclick = () => resize(0.1);
  reset.onclick = () => { L = display(defaultLayout(vw, vh, sc)); place(); };
  const close = () => { ov.remove(); applyLayout?.(); };
  cancel.onclick = close;
  save.onclick = () => {
    display(L);
    const def = defaultLayout(vw, vh, sc), out: Layout = {};
    for (const k of Object.keys(L)) {
      const a = L[k], b = def[k];
      if (Math.abs(a.x - b.x) > 0.002 || Math.abs(a.y - b.y) > 0.002 || Math.abs(a.s - 1) > 0.01) out[k] = { x: Math.round(a.x * 10000) / 10000, y: Math.round(a.y * 10000) / 10000, s: a.s };
    }
    try { if (Object.keys(out).length) localStorage.setItem(key, JSON.stringify(out)); else localStorage.removeItem(key); } catch { /* */ }
    close();
  };
  document.body.appendChild(ov);
  place();
}

let refit: (() => void) | null = null;
/** re-apply the button size (options changed) */
export const refitTouch = () => { refit?.(); applyLayout?.(); };

/** best effort: fullscreen + landscape (Android Chrome / Yandex / Firefox); iOS Safari ignores it (use "Add to Home Screen") */
export async function goFullscreen(rotate = true) {
  try {
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
    if (!isFullscreen()) await (el.requestFullscreen?.({ navigationUI: 'hide' } as FullscreenOptions) ?? el.webkitRequestFullscreen?.());
  } catch { /* not allowed */ }
  if (rotate) await lockLandscape();
}
/** automatic screen rotation: keep the game in landscape (works in fullscreen on Android) */
export async function lockLandscape() {
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o?.lock?.('landscape');
  } catch { /* not supported */ }
}
export async function exitFullscreen() {
  try {
    const d = document as Document & { webkitExitFullscreen?: () => Promise<void> };
    await (document.exitFullscreen?.() ?? d.webkitExitFullscreen?.());
  } catch { /* */ }
}
export const isFullscreen = () => !!(document.fullscreenElement || (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement);
