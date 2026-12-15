/**
 * 1.1.0 Messenger (beta): private chats between players. Online / "in a game" / away / last seen, friends, search,
 * profiles, read marks, "typing…", game invites and real notifications (Web Push through public/sw.js).
 * Talks to the Messenger Durable Object (worker/src/messenger.ts) over a WebSocket, or over the HTTPS relay.
 */
import { apiBases, candidates, RelaySocket } from './online';
import { getAccount } from './auth';
import { t, getLang, onLanguageChange } from './i18n';
import { drawFace, hasOwnSkin, skinState, onSkinChange } from './skins';
import { emblemURL, rankDef } from './ranks';
import { pix } from './pixicons';
import { isTouch } from './touch';
import { onShop, shopState, loadShop, setBalance } from './shop';

export interface MsgHooks {
  /** the game the player is in now ('' = menu) */
  game(): string;
  /** "Play together" on an invite card */
  play(mode: string): void;
  /** not signed in: open the sign-in screen */
  auth(): void;
  /** a game mode can be invited to */
  modes(): string[];
}
interface Pub { uid: number; nick: string; av: string; st: string; fx?: string; on: number; away: number; game: string; seen: number }
interface Msg { id: number; fr: number; to: number; txt: string; kind: string; ex: string; at: number; rd: number; g?: number; cid?: string; fail?: string; local?: string }
/** 1.1.2: the group chat "Общалка" (everybody is in it) */
interface Grp { last: Msg | null; lu: Pub | null; unread: number; mute: number; ban: number; n: number; on: number; mod: number }
const GROUP = -1;
interface Chat { u: Pub; last: Msg; unread: number }
interface Hist { msgs: Msg[]; more: boolean; fr: boolean; bl: boolean; blme: boolean; loading: boolean }
type Sock = WebSocket | RelaySocket;

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
/** pixel smileys drawn for the chat (sent as ":px_smile:", shown as pictures) */
const PXS = ['px_smile', 'px_laugh', 'px_love', 'px_cool', 'px_wow', 'px_blush', 'px_cry', 'px_angry'];
const PX_EMO: Record<string, string> = { px_smile: '😊', px_laugh: '😂', px_love: '😍', px_cool: '😎', px_cry: '😢', px_angry: '😠', px_wow: '😮', px_blush: '☺️' };
const PX_RE = /:(px_[a-z]+):/g;
/** text for one line (chat list, toasts): pixel smileys as normal emoji */
const plain = (s: string) => s.replace(PX_RE, (m, k) => PX_EMO[k] ?? m);
/** a pixel icon as an element */
function px(name: string, cls = 'mg-pi'): HTMLElement { const e = h('i', cls); e.innerHTML = pix(name); return e; }
const EMO = ['😀', '😂', '😍', '😎', '🤔', '😭', '😡', '👍', '👎', '🙏', '👋', '🔥', '❤️', '💔', '🎉', '💎', '⚔️', '🛏️', '🏆', '💀', '👻', '🎃', '😴', '🤝'];
const MODE_NAME: Record<string, () => string> = {
  bedwars: () => 'BedWars', skywars: () => 'SkyWars', hunger: () => t('hg.name'), lava: () => t('lv.name'),
  night: () => t('pn.name'), granny: () => t('gr.name'), shooter: () => t('sh.name'), single: () => t('menu.single'), server: () => t('msg.gServer'),
};
const modeName = (g: string) => (MODE_NAME[g] ? MODE_NAME[g]() : g);
const COLORS = ['#e8604c', '#f0a030', '#d8c030', '#5cbf4a', '#2fb5a0', '#3d8fe0', '#7a6cf0', '#c05cd8', '#e05c94'];

let hooks: MsgHooks;
let sock: Sock | null = null;
let ready = false;
let token = '';
let me = 0;
let vapid = '';
let backoff = 1000;
let retryT = 0;
let pingT = 0;
const users = new Map<number, Pub>();
const chats = new Map<number, Chat>();
let friends: number[] = [], fans: number[] = [], blocks: number[] = [];
const hist = new Map<number, Hist>();
const typingT = new Map<number, number>();
let cur = 0; // the open chat (GROUP = the group chat)
let grp: Grp | null = null;
let gTypNick = '';
let tab: 'chats' | 'friends' | 'find' = 'chats';
let isOpen = false;
let built = false;
let found: Pub[] = [];
let foundQ = '';
let cidN = 0;
let pendingOpen = 0;
let lastTyping = 0;
/** the server didn't accept the saved token (old session): wait for a new sign-in */
let authBad = false;
/** photos are loaded through the site (it passes /api/* on to the server) */
const imgURL = (k: string) => `${location.protocol.startsWith('http') ? location.origin : apiBases()[0]}/api/msg/img/${k}`;

// ------------------------------------------------------------------ connection
function send(m: unknown) { if (sock && sock.readyState === 1 && ready) sock.send(JSON.stringify(m)); }
async function connect() {
  const acc = getAccount();
  clearTimeout(retryT);
  if (!acc) { token = ''; return; }
  token = acc.token;
  const list = await candidates().catch(() => apiBases().map((base) => ({ base, relay: false })));
  for (const { base, relay } of list) {
    if (getAccount()?.token !== token) return;
    const ok = await new Promise<boolean>((res) => {
      let s: Sock;
      try { s = relay ? new RelaySocket(base, 'messenger', 0) : new WebSocket(`${base.replace(/^http/, 'ws')}/ws?a=messenger&p=0`); } catch { res(false); return; }
      let opened = false;
      const to = setTimeout(() => { if (!opened) { try { s.close(); } catch { /* */ } res(false); } }, 9000);
      s.onopen = () => {
        opened = true; clearTimeout(to);
        sock = s;
        s.send(JSON.stringify({ t: 'hello', tok: token, vis: document.visibilityState === 'visible', game: hooks.game() }));
        res(true);
      };
      s.onmessage = (e: { data: unknown }) => { if (typeof e.data === 'string' && e.data !== 'pong') { try { onMsg(JSON.parse(e.data)); } catch { /* */ } } };
      s.onerror = () => { if (!opened) { clearTimeout(to); res(false); } };
      s.onclose = () => {
        if (!opened) { clearTimeout(to); res(false); return; }
        if (sock !== s) return;
        sock = null; ready = false; clearInterval(pingT);
        paintStatus();
        if (parked) return;
        if (getAccount() && !authBad) retryT = window.setTimeout(() => void connect(), backoff);
        backoff = Math.min(30_000, backoff * 2);
      };
    });
    if (ok) return;
  }
  retryT = window.setTimeout(() => void connect(), backoff);
  backoff = Math.min(30_000, backoff * 2);
}
// 1.1.1: through the HTTP relay an open messenger holds a server object busy all the time (billed by the second):
// a tab in the background for a minute lets it go (push notifications still arrive), back on the tab - reconnect
let parked = false, parkT = 0;
function parkCheck() {
  clearTimeout(parkT);
  if (document.visibilityState === 'hidden') {
    parkT = window.setTimeout(() => {
      if (document.visibilityState !== 'hidden' || !(sock instanceof RelaySocket)) return;
      parked = true; const s = sock; sock = null; ready = false; clearInterval(pingT);
      try { s.close(); } catch { /* */ }
    }, 60_000);
  } else if (parked) { parked = false; backoff = 1000; } // reconnectIfNeeded() right after opens it again
}
function reconnectIfNeeded() {
  if (parked) return;
  const tok = getAccount()?.token ?? '';
  if (tok === token && (sock || !tok)) return;
  if (sock) { const s = sock; sock = null; ready = false; try { s.close(); } catch { /* */ } }
  chats.clear(); hist.clear(); users.clear(); friends = []; fans = []; blocks = []; me = 0; cur = 0;
  backoff = 1000; authBad = false;
  updateBadges();
  if (tok) void connect(); else token = '';
  if (isOpen) renderAll();
}

function upd(u: Pub | null | undefined) { if (u && u.uid) users.set(u.uid, { ...users.get(u.uid), ...u }); return u; }

// 1.1.3: the Community rides on the same connection
const extra: ((m: any) => void)[] = [];
export const onMsgExtra = (f: (m: any) => void) => { extra.push(f); };
export const msgSend = (m: unknown) => send(m);
export const msgReady = () => ready;
export const msgPushOn = () => pushOn();
export const msgEnablePush = () => enablePush();
export const msgDisablePush = () => disablePush();
export const msgPushCan = () => pushOk();
function onMsg(m: any) {
  if (m && typeof m.t === 'string' && m.t[0] === 'n' && m.t !== 'nope') { for (const f of extra) { try { f(m); } catch { /* */ } } }
  switch (m.t) {
    case 'ready':
      ready = true; me = m.uid; vapid = m.vapid || ''; backoff = 1000;
      clearInterval(pingT); if (!(sock instanceof RelaySocket)) pingT = window.setInterval(() => { try { sock?.send('ping'); } catch { /* */ } }, 25_000); // the relay keeps its own socket alive
      setTimeout(sendAvatar, 1500); // after the list (it tells which face the server has)
      fxSent = ''; setTimeout(sendFx, 1800);
      void resubscribe();
      if (cur) requestHist(cur, true);
      paintStatus();
      return;
    case 'err': if (m.code === 'auth') authBad = true; return;
    case 'list': {
      upd(m.me);
      chats.clear();
      for (const c of m.chats as Chat[]) { upd(c.u); chats.set(c.u.uid, c); }
      friends = (m.friends as Pub[]).map((u) => upd(u)!.uid);
      fans = (m.fans as Pub[]).map((u) => upd(u)!.uid);
      blocks = (m.blocks as Pub[]).map((u) => upd(u)!.uid);
      if (m.grp) { grp = m.grp; upd(m.grp.lu); }
      updateBadges();
      if (pendingOpen) { const o = pendingOpen; pendingOpen = 0; openChat(o); }
      if (isOpen) { renderList(); renderHead(); }
      return;
    }
    case 'hist': {
      upd(m.u);
      for (const u of (m.us ?? []) as Pub[]) upd(u);
      if (m.grp) grp = m.grp;
      const o = Number(m.with);
      const old = hist.get(o);
      const msgs = m.msgs as Msg[];
      const before = old && old.loading && old.msgs.length && msgs.length && msgs[msgs.length - 1].id < old.msgs[0].id;
      const pend = old?.msgs.filter((x) => x.id < 0) ?? [];
      const hh: Hist = { msgs: before ? [...msgs, ...old!.msgs] : [...msgs, ...pend], more: !!m.more, fr: !!m.fr, bl: !!m.bl, blme: !!m.blme, loading: false };
      hist.set(o, hh);
      if (o === cur && isOpen) { renderConv(before ? 'keep' : 'bottom'); renderHead(); markRead(); }
      return;
    }
    case 'sent': case 'msg': {
      const x = m.m as Msg;
      const other = x.g ? GROUP : x.fr === me ? x.to : x.fr;
      upd(m.u);
      const hh = hist.get(other);
      if (hh) {
        const i = m.t === 'sent' ? hh.msgs.findIndex((y) => y.cid === m.cid) : -1;
        if (i >= 0) hh.msgs[i] = { ...x, local: hh.msgs[i].local }; else if (!hh.msgs.some((y) => y.id === x.id)) hh.msgs.push(x);
      }
      const c = chats.get(other);
      const watching = isOpen && cur === other && document.visibilityState === 'visible';
      const unread = x.fr !== me && !watching ? (c?.unread ?? 0) + 1 : (x.fr === me ? 0 : c?.unread ?? 0);
      if (other === GROUP) { if (grp) { grp.last = x; grp.lu = users.get(x.fr) ?? (m.u as Pub); grp.unread = x.fr === me ? 0 : watching ? grp.unread : grp.unread + 1; } if (gTypNick === users.get(x.fr)?.nick) typingT.delete(GROUP); }
      else { chats.set(other, { u: users.get(other) ?? c?.u ?? (m.u as Pub), last: x, unread }); typingT.delete(other); }
      updateBadges();
      if (isOpen) { renderList(); if (cur === other) { renderConv('bottom'); renderHead(); markRead(); } }
      if (x.kind === 'pay' && x.fr !== me) void loadShop(); // the murites are already on the account
      if (x.fr !== me && !watching && !(other === GROUP && grp?.mute)) { if (isOpen && !cur && document.visibilityState === 'visible') ding(); else notifyIn(other, x); }
      return;
    }
    case 'fail': {
      for (const hh of hist.values()) { const y = hh.msgs.find((z) => z.cid === m.cid); if (y) y.fail = m.code; }
      if (isOpen) renderConv('keep');
      return;
    }
    case 'read': {
      const hh = hist.get(Number(m.by));
      if (hh) for (const y of hh.msgs) if (y.fr === me && y.id > 0 && y.id <= m.upto) y.rd = 1;
      const c = chats.get(Number(m.by)); if (c && c.last.fr === me && c.last.id <= m.upto) c.last.rd = 1;
      if (isOpen) { if (cur === Number(m.by)) renderConv('keep'); renderList(); }
      return;
    }
    case 'readme': { if (Number(m.with) === GROUP) { if (grp) grp.unread = 0; updateBadges(); if (isOpen) renderList(); return; } const c = chats.get(Number(m.with)); if (c) { c.unread = 0; updateBadges(); if (isOpen) renderList(); } return; }
    case 'typing': {
      const o = Number(m.from);
      if (o === GROUP) gTypNick = String(m.nick ?? '');
      clearTimeout(typingT.get(o));
      typingT.set(o, window.setTimeout(() => { typingT.delete(o); if (isOpen) { renderHead(); renderList(); } }, 4500));
      if (isOpen) { renderHead(); renderList(); }
      return;
    }
    case 'del': {
      const hh = hist.get(Number(m.with));
      if (hh) hh.msgs = hh.msgs.filter((y) => y.id !== m.id);
      send({ t: 'list' });
      if (isOpen && cur === Number(m.with)) renderConv('keep');
      return;
    }
    case 'found': if (m.q === foundQ) { found = (m.l as Pub[]).map((u) => upd(u)!); if (isOpen && tab === 'find') renderList(); } return;
    case 'prof': showProfile(m.p); return;
    case 'fan': upd(m.u); if (!fans.includes(m.u.uid) && !friends.includes(m.u.uid)) fans.unshift(m.u.uid); toastIn(m.u, t('msg.wantsFriend'), () => { openUI(); tab = 'friends'; renderAll(); }); updateBadges(); if (isOpen) renderList(); return;
    case 'pres': upd(m.u); if (isOpen) { renderList(); if (cur === m.u.uid) renderHead(); } return;
    case 'meok': upd(m.u); if (isOpen) renderMe(); return;
    case 'subok': paintBell(); return;
    case 'payr': {
      const w = document.querySelector<HTMLElement>('#mg .mg-paycard');
      if (m.ok) { if (typeof m.bal === 'number') setBalance(m.bal); w?.closest('.mg-modal')?.remove(); toastText('💸 ' + t('msg.paySent', { n: m.n })); }
      else { const e = w?.querySelector<HTMLElement>('.mg-payerr'); const k = 'msg.payErr.' + m.error; if (e) e.textContent = t(k) !== k ? t(k) : t('msg.payErr.x'); w?.querySelector<HTMLButtonElement>('.mg-btn.pri')?.removeAttribute('disabled'); }
      return;
    }
    case 'gbanok': toastText(m.min ? '🔇 ' + t('msg.gBanOk') : '🔊 ' + t('msg.gUnbanOk')); return;
    case 'gbanned': if (grp) grp.ban = Number(m.until) || 0; toastText('🔇 ' + t('msg.fail.gmuted')); if (isOpen) renderHead(); return;
  }
}

// ------------------------------------------------------------------ presence / avatar
let lastPres = '';
function presence() {
  const vis = document.visibilityState === 'visible', game = hooks?.game() ?? '';
  const k = vis + game;
  if (k === lastPres) return;
  lastPres = k;
  send({ t: 'pres', vis, game });
}
function myFace(): string {
  const cv = document.createElement('canvas'); cv.width = cv.height = 8;
  try { drawFace(cv, skinState().useOwn && hasOwnSkin()); return cv.toDataURL('image/png'); } catch { return ''; }
}
function sendAvatar() {
  const av = myFace();
  if (!av || av.length >= 3000 || users.get(me)?.av === av) return;
  send({ t: 'me', av });
}

// ------------------------------------------------------------------ notifications
const pushOk = () => { try { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; } catch { return false; } };
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as any).standalone === true;
function keyBytes(b64: string) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o;
}
async function swReg() { return navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', { scope: import.meta.env.BASE_URL }); }
async function subscribe(): Promise<boolean> {
  if (!pushOk() || !vapid) return false;
  const reg = await swReg();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    // a new server key (shouldn't happen): subscribe again
    const k = sub.options?.applicationServerKey;
    if (k && btoa(String.fromCharCode(...new Uint8Array(k))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== vapid) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapid) });
  send({ t: 'sub', sub: sub.toJSON() });
  localStorage.setItem('cubemoor.msgpush', '1');
  return true;
}
async function resubscribe() {
  if (!pushOk() || Notification.permission !== 'granted' || localStorage.getItem('cubemoor.msgpush') !== '1') return;
  try { await subscribe(); } catch { /* */ }
}
async function enablePush() {
  if (!pushOk()) { alertBox(isIOS() && !standalone() ? t('msg.iosHint') : t('msg.noPush')); return; }
  const p = await Notification.requestPermission();
  if (p !== 'granted') { alertBox(t('msg.pushDenied')); paintBell(); return; }
  try { await subscribe(); toastText('🔔 ' + t('msg.pushOn')); } catch { alertBox(t('msg.noPush')); }
  paintBell();
}
async function disablePush() {
  localStorage.setItem('cubemoor.msgpush', '0');
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { send({ t: 'unsub', ep: sub.endpoint }); await sub.unsubscribe(); }
  } catch { /* */ }
  paintBell();
}
const pushOn = () => pushOk() && Notification.permission === 'granted' && localStorage.getItem('cubemoor.msgpush') === '1';

let actx: AudioContext | null = null;
function ding() {
  if (localStorage.getItem('cubemoor.msgsnd') === '0') return;
  try {
    actx ??= new AudioContext();
    const a = actx, now = a.currentTime;
    for (const [f, d] of [[880, 0], [1320, 0.09]] as const) {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, now + d); g.gain.linearRampToValueAtTime(0.12, now + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + d + 0.22);
      o.connect(g).connect(a.destination); o.start(now + d); o.stop(now + d + 0.25);
    }
  } catch { /* */ }
}
function notifyIn(from: number, x: Msg) {
  const u = users.get(from === GROUP ? x.fr : from);
  if (!u) return;
  ding();
  toastIn(u, (from === GROUP ? '💬 ' + t('msg.group') + ' · ' : '') + (x.kind === 'inv' ? '🎮 ' + t('msg.invited', { g: modeName(x.ex) }) : x.kind === 'img' ? '📷 ' + (plain(x.txt) || t('msg.photo')) : plain(x.txt)), () => { openUI(); openChat(from); });
}

// ------------------------------------------------------------------ badges / toasts
function totalUnread() { let n = grp && !grp.mute ? grp.unread : 0; for (const c of chats.values()) n += c.unread; return n; }
function updateBadges() {
  const n = totalUnread();
  const s = n > 99 ? '99+' : n ? String(n) : '';
  document.querySelectorAll<HTMLElement>('.msg-unread').forEach((e) => { e.textContent = s; e.classList.toggle('hidden', !n); });
  const fb = document.querySelector<HTMLElement>('#mg .mg-tab[data-t="friends"] i');
  if (fb) { fb.textContent = fans.length ? String(fans.length) : ''; fb.classList.toggle('hidden', !fans.length); }
  const cb = document.querySelector<HTMLElement>('#mg .mg-tab[data-t="chats"] i');
  if (cb) { cb.textContent = s; cb.classList.toggle('hidden', !n); }
  try { if (n) (navigator as any).setAppBadge?.(n); else (navigator as any).clearAppBadge?.(); } catch { /* */ }
}
/** 1.1.1: the bought Messenger looks of a user: [avatar ring, profile background] */
const RINGS = ['ring_rainbow', 'ring_fire', 'ring_neon', 'ring_gold', 'ring_storm', 'ring_hearts', 'ring_cosmic'], BGS = ['mbg_galaxy', 'mbg_sakura', 'mbg_aurora'];
function fxOf(u: Pub | undefined | null): [string, string] {
  const [r = '', b = ''] = String(u?.fx ?? '').split('|');
  return [RINGS.includes(r) ? r : '', BGS.includes(b) ? b : ''];
}
/** 1.1.3: name frames */
const NFRS = ['nfr_royal', 'nfr_flame', 'nfr_frost'];
const ORBS: Record<string, string[]> = { ring_storm: ['⚡', '⚡', '⚡'], ring_hearts: ['💖', '💗', '💕'], ring_cosmic: ['🪐', '⭐', '✨'] };
function nfrOf(u: Pub | undefined | null): string { const f = String(u?.fx ?? '').split('|')[2] ?? ''; return NFRS.includes(f) ? f : ''; }
/** a nickname, in its frame if the user has one */
function nameB(u: Pub | undefined | null, txt: string, cls = ''): HTMLElement {
  const b = h('b', cls), f = u && u.uid === me && shopState ? (NFRS.includes(shopState.eq?.nfr ?? '') ? shopState.eq.nfr : '') : nfrOf(u);
  if (f) { b.classList.add('nfrb'); b.append(h('span', 'nfr ' + f, txt)); } else b.textContent = txt;
  return b;
}
function ringEls(w: HTMLElement, ring: string) {
  w.classList.add('fxr', ring); w.append(h('span', 'mg-ring'));
  const o = ORBS[ring]; if (o) { const orb = h('span', 'mg-orb'); o.forEach((c, i) => { const e = h('i', '', c); e.style.setProperty('--a', (i * 360 / o.length) + 'deg'); orb.append(e); }); w.append(orb); }
}
/** 1.1.3: the shop preview of an avatar ring (my own face) */
export function msgAvatarPreview(ring: string, size = 84): HTMLElement {
  const w = h('span', 'mg-av'); w.style.setProperty('--s', size + 'px');
  if (RINGS.includes(ring)) ringEls(w, ring);
  const av = myFace(); if (av) { const i = h('img'); i.src = av; i.alt = ''; w.append(i); } else { w.classList.add('ltr'); w.style.background = COLORS[0]; w.textContent = '?'; }
  return w;
}
function setBg(el: Element, bg: string) {
  for (const c of [...el.classList]) if (c.startsWith('mbg_') || c === 'mbg') el.classList.remove(c);
  if (bg) el.classList.add('mbg', bg);
}
let fxSent = '';
function sendFx() {
  const k = `${shopState?.eq?.ring ?? ''}|${shopState?.eq?.mbg ?? ''}|${shopState?.eq?.nfr ?? ''}`;
  if (!ready || !shopState || k === fxSent) return;
  fxSent = k; send({ t: 'me', fx: 1 });
}
function avatar(u: Pub | undefined | null, size = 40, dot = true): HTMLElement {
  const w = h('span', 'mg-av');
  const ring = fxOf(u)[0];
  if (ring) ringEls(w, ring);
  w.style.setProperty('--s', size + 'px');
  if (u?.av) { const i = h('img'); i.src = u.av; i.alt = ''; w.append(i); }
  else { w.classList.add('ltr'); w.style.background = COLORS[(u?.uid ?? 0) % COLORS.length]; w.textContent = (u?.nick ?? '?').slice(0, 1).toUpperCase(); }
  if (dot && u) { const d = h('i', 'mg-dot' + (u.on ? (u.away ? ' away' : u.game ? ' game' : ' on') : '')); w.append(d); }
  return w;
}
let toastBox: HTMLElement | null = null;
function toastIn(u: Pub, text: string, click: () => void) {
  if (!toastBox) { toastBox = h('div'); toastBox.id = 'mg-toasts'; document.body.append(toastBox); }
  const c = h('button', 'mg-toast');
  const body = h('span', 'mg-tb');
  body.append(h('b', '', u.nick), h('span', '', text.length > 90 ? text.slice(0, 90) + '…' : text));
  c.append(avatar(u, 38, false), body, h('small', '', hooks.game() && !isTouch() ? t('msg.toastEsc') : ''));
  c.onclick = () => { c.remove(); click(); };
  toastBox.append(c);
  while (toastBox.children.length > 3) toastBox.firstElementChild!.remove();
  requestAnimationFrame(() => c.classList.add('show'));
  setTimeout(() => { c.classList.remove('show'); setTimeout(() => c.remove(), 400); }, 5200);
}
function toastText(s: string) {
  if (!toastBox) { toastBox = h('div'); toastBox.id = 'mg-toasts'; document.body.append(toastBox); }
  const c = h('div', 'mg-toast plain', s); toastBox.append(c);
  requestAnimationFrame(() => c.classList.add('show'));
  setTimeout(() => { c.classList.remove('show'); setTimeout(() => c.remove(), 400); }, 3000);
}
function alertBox(s: string) {
  const root = $('#mg') ?? document.body;
  const b = h('div', 'mg-modal');
  const card = h('div', 'mg-card mg-alert');
  card.append(h('p', '', s));
  const ok = h('button', 'mg-btn pri', 'OK'); ok.onclick = () => b.remove();
  card.append(ok); b.append(card); b.onclick = (e) => { if (e.target === b) b.remove(); };
  root.append(b);
}

// ------------------------------------------------------------------ time
const HM = (d: Date) => d.toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit' });
function dayKey(ms: number) { const d = new Date(ms); return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate(); }
function shortTime(ms: number) {
  const d = new Date(ms), now = Date.now();
  if (dayKey(ms) === dayKey(now)) return HM(d);
  if (dayKey(ms) === dayKey(now - 864e5)) return t('msg.yest');
  return d.toLocaleDateString(getLang(), { day: 'numeric', month: 'short' });
}
function dayLabel(ms: number) {
  if (dayKey(ms) === dayKey(Date.now())) return t('msg.today');
  if (dayKey(ms) === dayKey(Date.now() - 864e5)) return t('msg.yesterday');
  return new Date(ms).toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
function statusText(u: Pub | undefined): { s: string; cls: string } {
  if (!u) return { s: '', cls: '' };
  if (typingT.has(u.uid)) return { s: t('msg.typing'), cls: 'typing' };
  if (u.on) {
    if (u.game) return { s: t('msg.inGame', { g: modeName(u.game) }), cls: 'game' };
    if (u.away) return { s: t('msg.away'), cls: 'away' };
    return { s: t('msg.online'), cls: 'on' };
  }
  if (!u.seen) return { s: t('msg.offline'), cls: '' };
  const m = Math.max(1, Math.round((Date.now() - u.seen) / 60000));
  if (m < 60) return { s: t('msg.seenMin', { n: m }), cls: '' };
  if (m < 60 * 24 && dayKey(u.seen) === dayKey(Date.now())) return { s: t('msg.seenAt', { t: HM(new Date(u.seen)) }), cls: '' };
  if (dayKey(u.seen) === dayKey(Date.now() - 864e5)) return { s: t('msg.seenYest', { t: HM(new Date(u.seen)) }), cls: '' };
  return { s: t('msg.seenDay', { d: new Date(u.seen).toLocaleDateString(getLang(), { day: 'numeric', month: 'short' }) }), cls: '' };
}

// ------------------------------------------------------------------ UI
function build() {
  if (built) return;
  built = true;
  const r = h('div'); r.id = 'mg'; r.className = 'hidden';
  r.innerHTML = `
    <div class="mg-win">
      <aside class="mg-side">
        <div class="mg-top">
          <div class="mg-brand"><span class="mg-logo">${pix('chat')}</span><b data-k="msg.title"></b><em>BETA</em></div>
          <button class="mg-ib mg-bell" title=""></button>
          <button class="mg-ib mg-x" aria-label="Close"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
        </div>
        <div class="mg-me"></div>
        <div class="mg-tabs">
          <button class="mg-tab on" data-t="chats"><span data-k="msg.chats"></span><i class="hidden"></i></button>
          <button class="mg-tab" data-t="friends"><span data-k="msg.friends"></span><i class="hidden"></i></button>
          <button class="mg-tab" data-t="find"><span data-k="msg.find"></span></button>
        </div>
        <div class="mg-search hidden"><input type="search" maxlength="16" spellcheck="false" autocomplete="off" /></div>
        <div class="mg-list"></div>
        <div class="mg-conn hidden"></div>
      </aside>
      <section class="mg-main">
        <div class="mg-empty"><span class="mg-bigic">${pix('chat')}</span><b data-k="msg.pick"></b><span data-k="msg.pickSub"></span></div>
        <div class="mg-conv hidden">
          <header class="mg-head">
            <button class="mg-ib mg-back" aria-label="Back"><svg viewBox="0 0 16 16" width="18" height="18"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <button class="mg-who"></button>
            <button class="mg-ib mg-more" aria-label="More">${pix('m_dots')}</button>
          </header>
          <div class="mg-msgs"></div>
          <div class="mg-view hidden"><img alt="" /></div>
          <div class="mg-typing hidden"><i></i><i></i><i></i><span></span></div>
          <div class="mg-emo hidden"></div>
          <div class="mg-inv hidden"></div>
          <div class="mg-note hidden"></div>
          <footer class="mg-comp">
            <button class="mg-ib mg-emob" aria-label="Emoji">${pix('px_smile')}</button>
            <button class="mg-ib mg-photob" aria-label="Photo">${pix('m_photo')}</button>
            <button class="mg-ib mg-invb" aria-label="Invite">${pix('ctl')}</button>
            <button class="mg-ib mg-payb" aria-label="Murites">💸</button>
            <input class="mg-file" type="file" accept="image/*" hidden />
            <textarea rows="1" maxlength="600" spellcheck="true"></textarea>
            <button class="mg-send" aria-label="Send">${pix('m_send')}</button>
          </footer>
        </div>
      </section>
    </div>`;
  document.body.append(r);
  $('.mg-x', r).onclick = () => closeUI();
  r.addEventListener('pointerdown', (e) => { if (e.target === r) closeUI(); });
  r.querySelectorAll<HTMLButtonElement>('.mg-tab').forEach((b) => (b.onclick = () => { tab = b.dataset.t as typeof tab; renderAll(); if (tab === 'find') $<HTMLInputElement>('.mg-search input', r).focus(); }));
  const si = $<HTMLInputElement>('.mg-search input', r);
  let st = 0;
  si.oninput = () => { clearTimeout(st); st = window.setTimeout(() => { foundQ = si.value.trim(); if (foundQ.length >= 2) send({ t: 'search', q: foundQ }); else { found = []; renderList(); } }, 250); };
  $('.mg-back', r).onclick = () => { cur = 0; r.classList.remove('chat'); renderAll(); };
  $('.mg-who', r).onclick = () => { if (cur === GROUP) alertBox(t('msg.gRules')); else if (cur) send({ t: 'prof', uid: cur }); };
  $('.mg-more', r).onclick = (e) => moreMenu(e.currentTarget as HTMLElement);
  $('.mg-bell', r).onclick = () => { if (pushOn()) void disablePush(); else void enablePush(); };
  const ta = $<HTMLTextAreaElement>('textarea', r);
  const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
  ta.oninput = () => { fit(); if (cur && Date.now() - lastTyping > 2500 && ta.value.trim()) { lastTyping = Date.now(); send({ t: 'typing', to: cur }); } };
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendText(); } };
  $('.mg-send', r).onclick = () => { sendText(); ta.focus(); };
  const emo = $('.mg-emo', r);
  const ins = (x: string) => { ta.setRangeText(x, ta.selectionStart, ta.selectionEnd, 'end'); if (!isTouch()) ta.focus(); fit(); };
  // pixel smileys: one tap sends the smiley at once (like a sticker) when the field is empty
  for (const k of PXS) {
    const b = h('button', 'pxs'); b.append(px(k)); b.title = PX_EMO[k];
    b.onclick = () => { if (!ta.value.trim()) { sendRaw(`:${k}:`, 't', ''); emo.classList.add('hidden'); } else ins(`:${k}:`); };
    emo.append(b);
  }
  for (const x of EMO) { const b = h('button', '', x); b.onclick = () => ins(x); emo.append(b); }
  const file = $<HTMLInputElement>('.mg-file', r);
  $('.mg-photob', r).onclick = () => { file.value = ''; file.click(); };
  file.onchange = () => { const f = file.files?.[0]; if (f) void sendPhoto(f); };
  const view = $('.mg-view', r);
  view.onclick = () => view.classList.add('hidden');
  $('.mg-emob', r).onclick = () => { emo.classList.toggle('hidden'); $('.mg-inv', r).classList.add('hidden'); };
  $('.mg-payb', r).onclick = () => payDialog();
  $('.mg-invb', r).onclick = () => { renderInvites(); $('.mg-inv', r).classList.toggle('hidden'); emo.classList.add('hidden'); };
  const box = $('.mg-msgs', r);
  box.addEventListener('scroll', () => {
    const hh = hist.get(cur);
    if (box.scrollTop < 60 && hh && hh.more && !hh.loading && hh.msgs.length) { hh.loading = true; send({ t: 'hist', with: cur, before: hh.msgs.find((x) => x.id > 0)?.id ?? 0 }); }
  });
  // the game must not see keys typed here; Esc closes
  const esc = (e: KeyboardEvent) => {
    if (e.type !== 'keydown' || e.key !== 'Escape') return;
    e.preventDefault();
    const modal = r.querySelector('.mg-modal'), pop = r.querySelector('.mg-pop'), view = r.querySelector('.mg-view:not(.hidden)');
    if (view) view.classList.add('hidden'); else if (modal) modal.remove(); else if (pop) pop.remove(); else closeUI();
  };
  // keys aimed inside the window: let them reach the inputs, then stop them on the way up
  const inner = (e: KeyboardEvent) => { if (isOpen) { esc(e); e.stopPropagation(); } };
  r.addEventListener('keydown', inner); r.addEventListener('keyup', inner);
  // keys aimed elsewhere (focus on the page): stop them before the game sees them
  const outer = (e: KeyboardEvent) => { if (isOpen && !r.contains(e.target as Node)) { esc(e); e.stopPropagation(); } };
  window.addEventListener('keydown', outer, true); window.addEventListener('keyup', outer, true);
  applyText();
}
function applyText() {
  if (!built) return;
  const r = $('#mg');
  r.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (e.textContent = t(e.dataset.k!)));
  $<HTMLInputElement>('.mg-search input', r).placeholder = t('msg.findPh');
  $<HTMLTextAreaElement>('textarea', r).placeholder = t('msg.write');
  paintBell();
}
function paintBell() {
  const b = document.querySelector<HTMLElement>('#mg .mg-bell');
  if (!b) return;
  const on = pushOn();
  b.innerHTML = pix(on ? 'm_bell' : 'm_bellx');
  b.classList.toggle('on', on);
  b.title = on ? t('msg.pushOffBtn') : t('msg.pushOnBtn');
}
function paintStatus() {
  const c = document.querySelector<HTMLElement>('#mg .mg-conn');
  if (!c) return;
  const bad = !!getAccount() && !ready;
  c.classList.toggle('hidden', !bad);
  c.textContent = t('msg.connecting');
}
function renderAll() {
  if (!built) return;
  const r = $('#mg');
  r.querySelectorAll<HTMLElement>('.mg-tab').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  $('.mg-search', r).classList.toggle('hidden', tab !== 'find');
  r.classList.toggle('chat', !!cur);
  renderMe(); renderList(); renderHead(); renderConv('bottom'); updateBadges(); paintStatus();
}
function renderMe() {
  const box = $('#mg .mg-me');
  box.textContent = '';
  const acc = getAccount();
  if (!acc) {
    const p = h('div', 'mg-login');
    p.append(h('span', '', t('msg.needLogin')));
    const b = h('button', 'mg-btn pri', t('prof.login')); b.onclick = () => { closeUI(); hooks.auth(); };
    p.append(b); box.append(p); return;
  }
  const u = users.get(me) ?? { uid: me, nick: acc.nick, av: myFace(), st: '', on: 1, away: 0, game: '', seen: 0 };
  box.append(avatar({ ...u, av: u.av || myFace() }, 44, true));
  setBg(box, fxOf(u)[1]);
  const col = h('div', 'mg-mecol');
  col.append(nameB(u, acc.nick));
  const st = h('input', 'mg-st') as HTMLInputElement;
  st.maxLength = 60; st.placeholder = t('msg.statusPh'); st.value = u.st || '';
  st.onkeydown = (e) => { if (e.key === 'Enter') st.blur(); };
  st.onchange = () => send({ t: 'me', st: st.value });
  col.append(st);
  box.append(col);
}
function row(u: Pub, sub: string, subCls: string, right?: HTMLElement | null, onClick?: () => void) {
  const b = h('div', 'mg-row' + (u.uid === cur ? ' on' : ''));
  b.tabIndex = 0;
  b.append(avatar(u, 44));
  const mid = h('div', 'mg-rmid');
  const top = h('div', 'mg-rtop'); top.append(nameB(u, u.nick));
  mid.append(top, h('span', 'mg-rsub ' + subCls, sub));
  b.append(mid);
  if (right) b.append(right);
  if (onClick) { b.onclick = onClick; b.onkeydown = (e) => { if (e.key === 'Enter') onClick(); }; }
  return b;
}
function renderList() {
  if (!built) return;
  const box = $('#mg .mg-list');
  const keep = box.scrollTop;
  box.textContent = '';
  if (!getAccount()) return;
  if (tab === 'chats') {
    const l = [...chats.values()].sort((a, b) => b.last.id - a.last.id);
    box.append(groupRow());
    if (!l.length) { box.append(emptyHint(t('msg.noChats'), t('msg.noChatsSub'), () => { tab = 'find'; renderAll(); $<HTMLInputElement>('#mg .mg-search input').focus(); }, t('msg.findBtn'))); }
    for (const c of l) {
      const u = users.get(c.u.uid) ?? c.u;
      const typing = typingT.has(u.uid);
      const lt = c.last.kind === 'pay' ? '💸 ' + t('msg.payShort', { n: parseInt(c.last.ex) || 0 }) : c.last.kind === 'inv' ? '🎮 ' + t('msg.invite', { g: modeName(c.last.ex) }) : c.last.kind === 'img' ? '📷 ' + (plain(c.last.txt) || t('msg.photo')) : plain(c.last.txt);
      const right = h('div', 'mg-rr');
      right.append(h('small', '', shortTime(c.last.at)));
      if (c.unread) right.append(h('i', 'mg-cnt', c.unread > 99 ? '99+' : String(c.unread)));
      else if (c.last.fr === me) right.append(h('i', 'mg-tick' + (c.last.rd ? ' rd' : ''), c.last.rd ? '✓✓' : '✓'));
      const r = row(u, typing ? t('msg.typing') : (c.last.fr === me ? t('msg.you') + ': ' : '') + lt, typing ? 'typing' : '', right, () => openChat(u.uid));
      if (c.unread) r.classList.add('unread');
      box.append(r);
    }
  } else if (tab === 'friends') {
    if (fans.length) {
      box.append(h('div', 'mg-sec', t('msg.fans')));
      for (const id of fans) {
        const u = users.get(id); if (!u) continue;
        const add = h('button', 'mg-btn sm pri', '+'); add.title = t('msg.addFriend');
        add.onclick = (e) => { e.stopPropagation(); send({ t: 'friend', uid: id, on: 1 }); };
        box.append(row(u, t('msg.wantsFriend'), '', add, () => openChat(id)));
      }
    }
    const l = friends.map((id) => users.get(id)!).filter(Boolean).sort((a, b) => (b.on - a.on) || (b.seen - a.seen));
    const on = l.filter((u) => u.on);
    box.append(h('div', 'mg-sec', `${t('msg.friends')} · ${on.length}/${l.length} ${t('msg.onlineShort')}`));
    if (!l.length) box.append(emptyHint(t('msg.noFriends'), t('msg.noFriendsSub'), () => { tab = 'find'; renderAll(); }, t('msg.findBtn')));
    for (const u of l) {
      const s = statusText(u);
      const w = h('button', 'mg-ib sm'); w.append(px('m_mail')); w.onclick = (e) => { e.stopPropagation(); openChat(u.uid); };
      box.append(row(u, u.st && !u.on ? u.st : s.s, s.cls, w, () => send({ t: 'prof', uid: u.uid })));
    }
  } else {
    if (foundQ.length < 2) box.append(emptyHint(t('msg.findHint'), '', null, ''));
    else if (!found.length) box.append(emptyHint(t('msg.notFound'), '', null, ''));
    for (const u0 of found) {
      const u = users.get(u0.uid) ?? u0;
      const s = statusText(u);
      const w = h('button', 'mg-ib sm'); w.append(px('m_mail')); w.onclick = (e) => { e.stopPropagation(); openChat(u.uid); };
      box.append(row(u, s.s, s.cls, w, () => send({ t: 'prof', uid: u.uid })));
    }
  }
  box.scrollTop = keep;
}
/** the group chat avatar: a speech bubble on a gradient */
function gAvatar(size = 44) {
  const w = h('span', 'mg-av mg-gav'); w.style.setProperty('--s', size + 'px'); w.innerHTML = pix('chat'); return w;
}
function gLast(): string {
  const x = grp?.last;
  if (!x) return t('msg.groupSub');
  const who = x.fr === me ? t('msg.you') : users.get(x.fr)?.nick ?? grp?.lu?.nick ?? '?';
  const lt = x.kind === 'inv' ? '🎮 ' + t('msg.invite', { g: modeName(x.ex) }) : x.kind === 'img' ? '📷 ' + (plain(x.txt) || t('msg.photo')) : plain(x.txt);
  return who + ': ' + lt;
}
function groupRow() {
  const b = h('div', 'mg-row mg-grow' + (cur === GROUP ? ' on' : ''));
  b.tabIndex = 0;
  b.append(gAvatar(44));
  const mid = h('div', 'mg-rmid');
  const top = h('div', 'mg-rtop'); top.append(h('b', '', t('msg.group')));
  if (grp?.mute) top.append(h('span', 'mg-gmute', '🔕'));
  const typing = typingT.has(GROUP);
  mid.append(top, h('span', 'mg-rsub' + (typing ? ' typing' : ''), typing ? gTypNick + ' ' + t('msg.typing') : gLast()));
  b.append(mid);
  const right = h('div', 'mg-rr');
  if (grp?.last) right.append(h('small', '', shortTime(grp.last.at)));
  if (grp?.unread) right.append(h('i', 'mg-cnt' + (grp.mute ? ' mute' : ''), grp.unread > 98 ? '99+' : String(grp.unread)));
  b.append(right);
  if (grp?.unread && !grp.mute) b.classList.add('unread');
  const go = () => openChat(GROUP);
  b.onclick = go; b.onkeydown = (e) => { if (e.key === 'Enter') go(); };
  return b;
}
function emptyHint(a: string, b: string, act: (() => void) | null, label: string) {
  const e = h('div', 'mg-hint');
  e.append(h('b', '', a));
  if (b) e.append(h('span', '', b));
  if (act) { const btn = h('button', 'mg-btn pri', label); btn.onclick = act; e.append(btn); }
  return e;
}
function renderHead() {
  if (!built) return;
  const r = $('#mg');
  $('.mg-empty', r).classList.toggle('hidden', !!cur);
  $('.mg-conv', r).classList.toggle('hidden', !cur);
  if (!cur) return;
  if (cur === GROUP) { renderGroupHead(r); return; }
  const u = users.get(cur);
  const who = $('.mg-who', r);
  who.textContent = '';
  who.append(avatar(u, 40));
  setBg($('.mg-conv', r), fxOf(u)[1]); // 1.1.1: their profile background behind the chat
  const c = h('span', 'mg-whoc');
  const s = statusText(u);
  c.append(nameB(u, u?.nick ?? '…'), h('small', s.cls, s.s));
  who.append(c);
  const ty = $('.mg-typing', r);
  ty.classList.toggle('hidden', !typingT.has(cur));
  ty.querySelector('span')!.textContent = (u?.nick ?? '') + ' ' + t('msg.typing');
  const hh = hist.get(cur);
  const note = $('.mg-note', r);
  const blocked = hh?.bl || blocks.includes(cur);
  note.classList.toggle('hidden', !(blocked || hh?.blme));
  note.textContent = '';
  if (blocked) { note.append(h('span', '', t('msg.youBlocked'))); const b = h('button', 'mg-btn sm', t('msg.unblock')); b.onclick = () => { send({ t: 'block', uid: cur, on: 0 }); if (hh) hh.bl = false; blocks = blocks.filter((x) => x !== cur); renderHead(); }; note.append(b); }
  else if (hh?.blme) note.append(h('span', '', t('msg.blockedYou')));
  $('.mg-comp', r).classList.toggle('dis', !!(blocked || hh?.blme));
  $('.mg-payb', r).classList.remove('hidden');
}
function renderGroupHead(r: HTMLElement) {
  const who = $('.mg-who', r);
  who.textContent = '';
  who.append(gAvatar(40));
  setBg($('.mg-conv', r), '');
  const c = h('span', 'mg-whoc');
  const typing = typingT.has(GROUP);
  c.append(h('b', '', t('msg.group')), h('small', typing ? 'typing' : 'on', typing ? gTypNick + ' ' + t('msg.typing') : t('msg.members', { n: grp?.n ?? 0, o: grp?.on ?? 0 })));
  who.append(c);
  const ty = $('.mg-typing', r);
  ty.classList.toggle('hidden', !typing);
  ty.querySelector('span')!.textContent = gTypNick + ' ' + t('msg.typing');
  const note = $('.mg-note', r);
  const banned = !!grp && grp.ban > Date.now();
  note.classList.toggle('hidden', !banned);
  note.textContent = '';
  if (banned) note.append(h('span', '', t('msg.fail.gmuted') + ' · ' + t('msg.gUntil', { t: HM(new Date(grp!.ban)) })));
  $('.mg-comp', r).classList.toggle('dis', banned);
  $('.mg-payb', r).classList.add('hidden');
}
function renderConv(scroll: 'bottom' | 'keep') {
  if (!built || !cur) return;
  const box = $('#mg .mg-msgs');
  const hh = hist.get(cur);
  const prevH = box.scrollHeight, prevT = box.scrollTop, atBottom = prevH - prevT - box.clientHeight < 80;
  box.textContent = '';
  if (!hh) { box.append(h('div', 'mg-load', '…')); return; }
  if (hh.more) box.append(h('div', 'mg-load', hh.loading ? '…' : '↑'));
  const isG = cur === GROUP;
  if (isG && !hh.more) {
    const e = h('div', 'mg-hello mg-ghello');
    e.append(gAvatar(72), h('b', '', t('msg.group')), h('span', '', t('msg.gHello')));
    box.append(e);
  } else if (!hh.msgs.length) {
    const u = users.get(cur);
    const e = h('div', 'mg-hello');
    e.append(avatar(u, 72, false), nameB(u, u?.nick ?? ''), h('span', '', t('msg.sayHi')));
    const b = h('button', 'mg-btn pri', '👋 ' + t('msg.hiBtn'));
    b.onclick = () => { $<HTMLTextAreaElement>('#mg textarea').value = t('msg.hiText'); sendText(); };
    e.append(b); box.append(e);
  }
  let lastDay = 0, prev: Msg | null = null;
  const lastMine = [...hh.msgs].reverse().find((x) => x.fr === me && x.id > 0);
  for (const x of hh.msgs) {
    const dk = dayKey(x.at);
    if (dk !== lastDay) { lastDay = dk; box.append(h('div', 'mg-day', dayLabel(x.at))); prev = null; }
    const mine = x.fr === me;
    const cont = prev && prev.fr === x.fr && x.at - prev.at < 5 * 60_000;
    if (isG && !mine && !cont) { // the group: who wrote it (a tap opens the profile)
      const su = users.get(x.fr);
      const nb = h('button', 'mg-gnick');
      nb.append(avatar(su, 22, false), nameB(su, su?.nick ?? '?'));
      nb.style.color = COLORS[x.fr % COLORS.length];
      nb.onclick = () => send({ t: 'prof', uid: x.fr });
      box.append(nb);
    }
    const b = h('div', 'mg-b ' + (mine ? 'me' : 'them') + (cont ? ' grp' : '') + (isG ? ' gm' : '') + (x.id < 0 && !x.fail ? ' pend' : '') + (x.fail ? ' fail' : ''));
    if (x.kind === 'pay') { // 1.1.2: murites sent
      b.classList.add('pay');
      const n = parseInt(x.ex) || 0, term = x.ex.endsWith(':t');
      const card = h('div', 'mg-payc');
      card.append(h('span', 'mg-payic', term ? '🏧' : '💸'));
      const col = h('div');
      col.append(h('b', '', (mine ? '−' : '+') + n + ' ' + t('tm.mur')), h('span', '', term ? (mine ? t('msg.payTermMe') : t('msg.payTermThem')) : mine ? t('msg.payMe') : t('msg.payThem')));
      if (x.txt) col.append(h('q', '', x.txt));
      card.append(col); b.append(card);
    } else if (x.kind === 'inv') {
      b.classList.add('inv');
      const card = h('div', 'mg-invc');
      card.append(h('span', 'mg-invic', '🎮'));
      const col = h('div');
      col.append(h('b', '', mine ? t('msg.youInvited', { g: modeName(x.ex) }) : t('msg.invited', { g: modeName(x.ex) })));
      if (x.txt) col.append(h('span', '', x.txt));
      card.append(col);
      const go = h('button', 'mg-btn pri', '▶ ' + t('msg.playTogether'));
      go.onclick = () => { closeUI(); hooks.play(x.ex); };
      b.append(card, go);
    } else if (x.kind === 'img') {
      b.classList.add('img');
      const im = h('img', 'mg-photo'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
      im.src = x.local || imgURL(x.ex);
      im.onload = () => { if (scroll === 'bottom' || atBottom) box.scrollTop = box.scrollHeight; };
      im.onerror = () => { im.replaceWith(h('span', 'mg-gone', '📷 ' + t('msg.photoGone'))); };
      im.onclick = (e) => { e.stopPropagation(); const v = $('#mg .mg-view'); $<HTMLImageElement>('img', v).src = im.src; v.classList.remove('hidden'); };
      b.append(im);
      if (x.txt) b.append(linkify(x.txt));
    } else {
      b.append(linkify(x.txt));
      const bare = x.txt.replace(PX_RE, '').replace(/\s/g, '');
      const n = (x.txt.match(PX_RE)?.length ?? 0) + [...bare].length;
      if ((!bare || /^(\p{Extended_Pictographic}|\u200d|\ufe0f)+$/u.test(bare)) && n <= 6) b.classList.add('big');
    }
    const meta = h('span', 'mg-meta');
    meta.append(document.createTextNode(HM(new Date(x.at))));
    if (mine) meta.append(h('i', 'mg-tick' + (x.rd ? ' rd' : ''), x.fail ? '!' : x.id < 0 ? '🕓' : isG ? '✓' : x.rd ? '✓✓' : '✓'));
    b.append(meta);
    if (x.fail) b.append(h('span', 'mg-err', t('msg.fail.' + x.fail)));
    if ((mine || (isG && grp?.mod)) && x.id > 0) {
      b.onclick = (e) => { if ((e.target as HTMLElement).closest('a,button')) return; const was = b.classList.contains('sel'); box.querySelectorAll('.mg-b.sel').forEach((z) => z.classList.remove('sel')); if (!was) b.classList.add('sel'); };
      const del = h('button', 'mg-del', '🗑 ' + t('msg.del'));
      del.onclick = (e) => { e.stopPropagation(); send({ t: 'del', id: x.id, g: isG ? 1 : undefined }); };
      b.append(del);
      if (isG && !mine) { // moderators: 1 hour without writing in the group
        const mu = h('button', 'mg-del', '🔇 ' + t('msg.gBan'));
        mu.onclick = (e) => { e.stopPropagation(); send({ t: 'gban', uid: x.fr, min: 60 }); };
        b.append(mu);
      }
    }
    box.append(b);
    if (!isG && x === lastMine && x.rd && x === hh.msgs[hh.msgs.length - 1]) box.append(h('div', 'mg-seen', t('msg.seen')));
    prev = x;
  }
  if (scroll === 'bottom' || atBottom) box.scrollTop = box.scrollHeight;
  else box.scrollTop = prevT + (box.scrollHeight - prevH);
}
function linkify(s: string) {
  const f = document.createDocumentFragment();
  const re = /https?:\/\/[^\s<>"']+/g;
  let i = 0, m: RegExpExecArray | null;
  const txt = (t0: string) => { // text with pixel smileys
    let j = 0, q: RegExpExecArray | null;
    const pr = new RegExp(PX_RE.source, 'g');
    while ((q = pr.exec(t0))) { if (q.index > j) f.append(t0.slice(j, q.index)); if (PX_EMO[q[1]]) f.append(px(q[1], 'mg-pxs')); else f.append(q[0]); j = q.index + q[0].length; }
    if (j < t0.length) f.append(t0.slice(j));
  };
  while ((m = re.exec(s))) {
    if (m.index > i) txt(s.slice(i, m.index));
    const a = h('a', '', m[0]); a.href = m[0]; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow';
    f.append(a); i = m.index + m[0].length;
  }
  if (i < s.length) txt(s.slice(i));
  const w = h('span', 'mg-txt'); w.append(f); return w;
}
function renderInvites() {
  const box = $('#mg .mg-inv');
  box.textContent = '';
  box.append(h('b', '', t('msg.inviteTo')));
  const g = h('div', 'mg-invg');
  for (const md of hooks.modes()) {
    const b = h('button', 'mg-btn', modeName(md));
    b.onclick = () => { box.classList.add('hidden'); sendRaw('', 'inv', md); };
    g.append(b);
  }
  box.append(g);
}
function sendText() {
  const ta = $<HTMLTextAreaElement>('#mg textarea');
  const txt = ta.value.trim();
  if (!txt || !cur) return;
  if (!ready) { toastText(t('msg.connecting')); return; }
  ta.value = ''; ta.style.height = 'auto';
  $('#mg .mg-emo').classList.add('hidden');
  sendRaw(txt, 't', '');
}
function sendRaw(txt: string, kind: string, ex: string, img = '') {
  if (!cur || !ready) return;
  const cid = 'c' + Date.now().toString(36) + (++cidN);
  const hh = hist.get(cur) ?? { msgs: [], more: false, fr: false, bl: false, blme: false, loading: false };
  hist.set(cur, hh);
  hh.msgs.push({ id: -cidN, fr: me, to: cur, txt, kind, ex, at: Date.now(), rd: 0, cid, local: img || undefined });
  renderConv('bottom');
  send({ t: 'send', to: cur, txt, kind, ex, cid, img: img || undefined });
  lastTyping = 0;
}
/** a photo: made smaller (at most 1280 px, JPEG) before sending */
async function sendPhoto(f: File) {
  if (!cur) return;
  if (!ready) { toastText(t('msg.connecting')); return; }
  if (!f.type.startsWith('image/')) return;
  let bmp: ImageBitmap | HTMLImageElement;
  try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' } as ImageBitmapOptions); }
  catch {
    const u = URL.createObjectURL(f);
    try { bmp = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; }); }
    catch { alertBox(t('msg.photoBad')); return; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  }
  let side = 1280, q = 0.82, url = '';
  for (let tries = 0; tries < 6; tries++) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
    const g = cv.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(bmp, 0, 0, cv.width, cv.height);
    url = cv.toDataURL('image/jpeg', q);
    if (url.length < 520_000) break;
    side = Math.round(side * 0.8); q = Math.max(0.5, q - 0.08);
  }
  if ('close' in bmp) bmp.close();
  if (!url || url.length >= 520_000) { alertBox(t('msg.fail.big')); return; }
  const ta = $<HTMLTextAreaElement>('#mg textarea');
  const cap = ta.value.trim().slice(0, 600);
  ta.value = ''; ta.style.height = 'auto';
  sendRaw(cap, 'img', '', url);
}
function markRead() {
  if (!cur || !isOpen || document.visibilityState !== 'visible') return;
  const hh = hist.get(cur);
  if (!hh) return;
  if (cur === GROUP) {
    const last = [...hh.msgs].reverse().find((x) => x.id > 0);
    if (last && grp && (grp.unread || !grp.last || last.id >= grp.last.id)) { if (grp.unread) { grp.unread = 0; updateBadges(); renderList(); } send({ t: 'read', with: GROUP, upto: last.id }); }
    return;
  }
  const last = [...hh.msgs].reverse().find((x) => x.fr !== me && x.id > 0);
  const c = chats.get(cur);
  if (last && (!last.rd || c?.unread)) { for (const x of hh.msgs) if (x.fr !== me) x.rd = 1; send({ t: 'read', with: cur, upto: last.id }); }
  if (c && c.unread) { c.unread = 0; updateBadges(); renderList(); }
}
function requestHist(o: number, force = false) {
  if (!force && hist.has(o)) return;
  send({ t: 'hist', with: o });
}
function openChat(o: number) {
  if (!o || o === me) return;
  cur = o;
  if (!ready) pendingOpen = o;
  requestHist(o, true);
  const r = $('#mg');
  if (r) {
    r.classList.add('chat');
    $('.mg-emo', r).classList.add('hidden'); $('.mg-inv', r).classList.add('hidden');
    renderList(); renderHead(); renderConv('bottom'); markRead();
    if (!matchMedia('(pointer: coarse)').matches) $<HTMLTextAreaElement>('textarea', r).focus();
  }
}
/** 1.1.2: send murites to the player of the open chat */
function payDialog() {
  if (!cur || cur === GROUP) return;
  if (!ready) { toastText(t('msg.connecting')); return; }
  const u = users.get(cur);
  const root = $('#mg');
  root.querySelector('.mg-modal')?.remove();
  const b = h('div', 'mg-modal');
  const card = h('div', 'mg-card mg-paycard');
  card.append(h('b', 'mg-payt', '💸 ' + t('msg.payTitle', { n: u?.nick ?? '' })));
  const bal = shopState?.bal;
  if (typeof bal === 'number') card.append(h('span', 'mg-paybal', t('tm.bal', { n: bal })));
  const amt = h('input', 'mg-payin') as HTMLInputElement; amt.type = 'number'; amt.min = '1'; amt.max = '10000'; amt.placeholder = t('msg.payAmt');
  const quick = h('div', 'mg-payq');
  for (const v of [10, 50, 100, 500, 1000]) { const q = h('button', 'mg-btn sm', String(v)); q.onclick = () => { amt.value = String(v); }; quick.append(q); }
  const note = h('input', 'mg-payin') as HTMLInputElement; note.maxLength = 80; note.placeholder = t('msg.payNote');
  const err = h('span', 'mg-payerr');
  const row = h('div', 'mg-payrow');
  const no = h('button', 'mg-btn', t('msg.cancel')); no.onclick = () => b.remove();
  const go = h('button', 'mg-btn pri', '💸 ' + t('msg.paySend'));
  go.onclick = () => {
    const n = Math.trunc(Number(amt.value) || 0);
    if (n < 1 || n > 10000) { err.textContent = t('msg.payErr.amount'); return; }
    if (typeof shopState?.bal === 'number' && shopState.bal < n) { err.textContent = t('msg.payErr.funds'); return; }
    if (!go.dataset.sure) { go.dataset.sure = '1'; go.textContent = '✔ ' + t('msg.paySure', { n, w: u?.nick ?? '' }); return; } // a second tap: sure
    go.setAttribute('disabled', ''); err.textContent = '';
    send({ t: 'pay', to: cur, n, note: note.value.trim().slice(0, 80), cid: 'p' + Date.now().toString(36) });
  };
  amt.oninput = () => { delete go.dataset.sure; go.textContent = '💸 ' + t('msg.paySend'); };
  row.append(no, go);
  card.append(amt, quick, note, err, row, h('small', 'mg-paynote', t('msg.payRules')));
  b.append(card); b.onclick = (e) => { if (e.target === b) b.remove(); };
  root.append(b);
  setTimeout(() => amt.focus(), 50);
}
function moreMenu(anchor: HTMLElement) {
  const r = $('#mg');
  r.querySelector('.mg-pop')?.remove();
  const p = h('div', 'mg-pop');
  const o = cur;
  const hh = hist.get(o);
  const isFr = friends.includes(o), isBl = hh?.bl || blocks.includes(o);
  const item = (label: string, f: () => void, cls = '') => { const b = h('button', cls, label); b.onclick = () => { p.remove(); f(); }; p.append(b); };
  if (o === GROUP) {
    const mu = !!grp?.mute;
    item(mu ? '🔔 ' + t('msg.gUnmute') : '🔕 ' + t('msg.gMute'), () => { send({ t: 'gmute', on: mu ? 0 : 1 }); if (grp) grp.mute = mu ? 0 : 1; updateBadges(); renderList(); if (!mu) toastText('🔕 ' + t('msg.gMuted')); else toastText('🔔 ' + t('msg.gUnmuted')); });
    item('📜 ' + t('msg.gRulesBtn'), () => alertBox(t('msg.gRules')));
  } else {
  item('👤 ' + t('msg.profile'), () => send({ t: 'prof', uid: o }));
  item(isFr ? '💔 ' + t('msg.unfriend') : '➕ ' + t('msg.addFriend'), () => { send({ t: 'friend', uid: o, on: isFr ? 0 : 1 }); });
  item('🧹 ' + t('msg.clear'), () => { send({ t: 'clear', with: o }); hist.delete(o); chats.delete(o); cur = 0; renderAll(); });
  item(isBl ? '✅ ' + t('msg.unblock') : '⛔ ' + t('msg.block'), () => { send({ t: 'block', uid: o, on: isBl ? 0 : 1 }); if (hh) hh.bl = !isBl; renderHead(); }, 'warn');
  }
  const rc = anchor.getBoundingClientRect();
  p.style.top = rc.bottom + 6 + 'px'; p.style.right = Math.max(8, innerWidth - rc.right) + 'px';
  r.append(p);
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!p.contains(e.target as Node)) { p.remove(); document.removeEventListener('pointerdown', off, true); } }, true), 0);
}
function showProfile(p: any) {
  upd(p);
  const r = $('#mg');
  if (!r || !isOpen) return;
  r.querySelector('.mg-modal')?.remove();
  const m = h('div', 'mg-modal');
  const c = h('div', 'mg-card mg-prof');
  const rk = rankDef(p.rank || 1);
  c.style.setProperty('--rk', rk.color); c.style.setProperty('--rkg', rk.glow);
  const x = h('button', 'mg-ib mg-px'); x.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'; x.onclick = () => m.remove();
  const top = h('div', 'mg-ptop');
  if (p.eq) p.fx = `${p.eq.ring ?? ''}|${p.eq.mbg ?? ''}|${p.eq.nfr ?? ''}`; else p.fx = users.get(p.uid)?.fx ?? '';
  setBg(top, fxOf(p)[1]);
  top.append(avatar(p, 96, true));
  const nm = h('div', 'mg-pn');
  const em = h('img', 'mg-pem'); em.src = emblemURL(rk.n); em.alt = '';
  nm.append(em, nameB(p, p.nick));
  top.append(nm);
  const s = statusText(p);
  top.append(h('span', 'mg-ps ' + s.cls, s.s));
  const tags = h('div', 'mg-ptags');
  tags.append(h('span', 'rk', rk.name[getLang()]));
  if (p.dev) tags.append(h('span', 'dev', '⚒ ' + t('msg.dev')));
  if (p.mod) tags.append(h('span', 'mod', '🛡 ' + t('msg.mod')));
  if (String(p.cr ?? '').split(',').includes('ok')) tags.append(h('span', 'ok', '✔ ' + t('msg.official')));
  if (/yt|tt/.test(String(p.cr ?? ''))) tags.append(h('span', 'cr', '🎬 ' + t('msg.creator')));
  if (p.frme && p.fr) tags.append(h('span', 'fr', '🤝 ' + t('msg.mutual')));
  top.append(tags);
  if (p.st) top.append(h('q', 'mg-pst', p.st));
  const stats = h('div', 'mg-pstats');
  const days = p.created ? Math.max(1, Math.ceil((Date.now() - p.created) / 864e5)) : 0;
  for (const [v, l] of [[days, t('prof.days')], [p.wins, t('msg.wins')], [p.own, t('prof.items')], [p.friends, t('msg.followers')]] as const) {
    const d = h('div'); d.append(h('b', '', String(v ?? 0)), h('span', '', l)); stats.append(d);
  }
  const acts = h('div', 'mg-pacts');
  if (p.uid !== me) {
    const w = h('button', 'mg-btn pri', '✉ ' + t('msg.write2')); w.onclick = () => { m.remove(); openChat(p.uid); };
    const f = h('button', 'mg-btn', p.fr ? '💔 ' + t('msg.unfriend') : '➕ ' + t('msg.addFriend'));
    f.onclick = () => { send({ t: 'friend', uid: p.uid, on: p.fr ? 0 : 1 }); p.fr = p.fr ? 0 : 1; f.textContent = p.fr ? '💔 ' + t('msg.unfriend') : '➕ ' + t('msg.addFriend'); };
    const b = h('button', 'mg-btn warn', p.bl ? '✅ ' + t('msg.unblock') : '⛔ ' + t('msg.block'));
    b.onclick = () => { send({ t: 'block', uid: p.uid, on: p.bl ? 0 : 1 }); p.bl = p.bl ? 0 : 1; b.textContent = p.bl ? '✅ ' + t('msg.unblock') : '⛔ ' + t('msg.block'); const hh = hist.get(p.uid); if (hh) hh.bl = !!p.bl; renderHead(); };
    acts.append(w, f, b);
  }
  if (p.created) c.append(x, top, stats, h('div', 'mg-pjoin', t('msg.joined', { d: new Date(p.created).toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: 'numeric' }) })), acts);
  else c.append(x, top, stats, acts);
  m.append(c);
  m.onclick = (e) => { if (e.target === m) m.remove(); };
  r.append(m);
}

// ------------------------------------------------------------------ open / close
export function openUI(withUid = 0) {
  build();
  reconnectIfNeeded();
  if (document.pointerLockElement) document.exitPointerLock();
  isOpen = true;
  toastBox?.replaceChildren();
  const r = $('#mg');
  r.classList.remove('hidden');
  requestAnimationFrame(() => r.classList.add('show'));
  if (ready) send({ t: 'list' });
  renderAll();
  if (withUid) openChat(withUid);
  else if (cur) markRead();
}
export function closeUI() {
  if (!isOpen) return;
  isOpen = false;
  const r = $('#mg');
  r.classList.remove('show');
  r.querySelector('.mg-modal')?.remove(); r.querySelector('.mg-pop')?.remove();
  setTimeout(() => { if (!isOpen) r.classList.add('hidden'); }, 180);
  ($('#mg textarea') as HTMLTextAreaElement | null)?.blur();
}
export const msgrOpen = () => isOpen;
/** tell the server what we're playing (call when the game mode changes) */
export const msgPresence = () => presence();

export function initMessenger(hk: MsgHooks) {
  onShop(() => sendFx());
  hooks = hk;
  void connect();
  document.addEventListener('visibilitychange', () => { parkCheck(); presence(); if (document.visibilityState === 'visible') { reconnectIfNeeded(); markRead(); } });
  setInterval(() => { reconnectIfNeeded(); presence(); }, 3000);
  onSkinChange(() => sendAvatar());
  onLanguageChange(() => { applyText(); if (isOpen) renderAll(); });
  // statuses like "5 min ago" get old
  setInterval(() => { if (isOpen) { renderList(); renderHead(); } }, 60_000);
  // a click on a notification: ?dm=<uid> or a message from the service worker
  const q = new URLSearchParams(location.search).get('dm');
  if (q && Number(q)) {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => openUI(Number(q)), 600);
  }
  try { navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.t === 'dm' && Number(e.data.uid) !== -2) openUI(Number(e.data.uid) || 0); }); } catch { /* sandboxed page: no service worker */ }
}
