/**
 * 1.1.3 Community (instead of the Discord button): news posts by the developers. Everybody (also guests) reads the
 * feed; signed-in players like posts and get notifications (Web Push + an in-game toast). Developers post from here:
 * a title, text and a photo. Server side: worker/src/messenger.ts (news tables, push in batches from the alarm).
 */
import { apiBases } from './online';
import { getAccount } from './auth';
import { t, getLang, onLanguageChange } from './i18n';
import { pix } from './pixicons';
import { devBadgeEl } from './devbadge';
import { onMsgExtra, msgSend, msgReady, msgPushOn, msgEnablePush, msgPushCan } from './messenger';

export interface Post { id: number; nick: string; title: string; txt: string; img: string; at: number; likes: number }
interface Hooks { auth(): void }

let hooks: Hooks;
let posts: Post[] = [];
let more = false, loading = false, loaded = false;
let unread = 0, rd = 0, mute = 0, dev = false;
const liked = new Set<number>();
let isOpen = false, built = false;
let pendImg = '';
let cidN = 0;
let delArm = 0;

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e;
}
const base = () => (location.protocol.startsWith('http') && !/localhost|127\.0\.0\.1/.test(location.hostname) ? location.origin : apiBases()[0]);
const imgURL = (k: string) => `${base()}/api/msg/img/${k}`;

async function fetchPosts(before = 0): Promise<{ posts: Post[]; more: number } | null> {
  for (const b of [base(), ...apiBases()]) {
    try {
      const r = await fetch(`${b}/api/news${before ? '?before=' + before : ''}`, { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (j?.ok) return j; }
    } catch { /* next */ }
  }
  return null;
}
async function load(older = false) {
  if (loading) return; loading = true; paintMore();
  const j = await fetchPosts(older && posts.length ? posts[posts.length - 1].id : 0);
  loading = false;
  if (!j) { paintMore(); if (!loaded) { const f = $('#cmy-feed'); if (f) { f.textContent = ''; f.append(h('div', 'cmy-empty', t('cmy.err'))); } } return; }
  if (older) { for (const p of j.posts) if (!posts.some((x) => x.id === p.id)) posts.push(p); }
  else posts = j.posts;
  more = !!j.more; loaded = true;
  renderFeed();
  if (isOpen) markRead();
}

function ago(ms: number) {
  const d = Date.now() - ms, m = Math.floor(d / 60000);
  if (m < 1) return t('cmy.now');
  if (m < 60) return t('cmy.min', { n: m });
  const hh = Math.floor(m / 60); if (hh < 24) return t('cmy.hour', { n: hh });
  return new Date(ms).toLocaleDateString(getLang(), { day: 'numeric', month: 'long', year: new Date(ms).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ', ' + new Date(ms).toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit' });
}
function linkify(s: string) {
  const f = document.createDocumentFragment(); const re = /https?:\/\/[^\s<>"']+/g; let i = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) { if (m.index > i) f.append(s.slice(i, m.index)); const a = h('a', '', m[0]); a.href = m[0]; a.target = '_blank'; a.rel = 'noopener noreferrer'; f.append(a); i = m.index + m[0].length; }
  if (i < s.length) f.append(s.slice(i));
  return f;
}

function build() {
  if (built) return; built = true;
  const r = h('div', 'hidden'); r.id = 'cmy';
  r.innerHTML = `<div class="cmy-win">
    <div class="cmy-head"><div class="cmy-logo">${pix('megaphone')}</div><div class="cmy-ht"><b></b><span></span></div>
      <button class="cmy-bell" id="cmy-bell"></button><button class="cmy-x" id="cmy-x" aria-label="close">×</button></div>
    <div class="cmy-body" id="cmy-body">
      <div class="cmy-compose hidden" id="cmy-compose">
        <input id="cmy-title" maxlength="100" autocomplete="off" />
        <textarea id="cmy-txt" maxlength="3000" rows="4"></textarea>
        <div class="cmy-prev hidden" id="cmy-prev"><img alt="" /><button id="cmy-unimg">✕</button></div>
        <div class="cmy-crow"><label class="cmy-btn sec" id="cmy-photo"><input type="file" accept="image/*" hidden /><span></span></label><em id="cmy-cmsg"></em><button class="cmy-btn pri" id="cmy-post"></button></div>
      </div>
      <div id="cmy-feed"></div>
      <button class="cmy-btn sec cmy-more hidden" id="cmy-more"></button>
    </div></div>`;
  document.body.append(r);
  r.addEventListener('click', (e) => { if (e.target === r) closeCommunity(); });
  $('#cmy-x').onclick = () => closeCommunity();
  $('#cmy-bell').onclick = () => void bell();
  $('#cmy-more').onclick = () => void load(true);
  $('#cmy-post').onclick = () => post();
  $('#cmy-unimg').onclick = () => { pendImg = ''; paintPrev(); };
  const fi = $('#cmy-photo').querySelector('input') as HTMLInputElement;
  fi.onchange = () => { const f = fi.files?.[0]; fi.value = ''; if (f) void pickPhoto(f); };
  document.addEventListener('keydown', (e) => { if (isOpen && e.key === 'Escape') { e.stopPropagation(); closeCommunity(); } }, true);
  applyText();
}
function applyText() {
  if (!built) return;
  ($('#cmy .cmy-ht b')).textContent = t('cmy.title');
  ($('#cmy .cmy-ht span')).textContent = t('cmy.sub');
  $<HTMLInputElement>('#cmy-title').placeholder = t('cmy.ph.title');
  $<HTMLTextAreaElement>('#cmy-txt').placeholder = t('cmy.ph.txt');
  ($('#cmy-photo span')).textContent = '📷 ' + t('cmy.photo');
  $('#cmy-post').textContent = t('cmy.post');
  paintBell(); paintMore();
}
function paintBell() {
  const b = $('#cmy-bell'); if (!b) return;
  const on = !!getAccount() && !mute && msgPushOn();
  b.textContent = (on ? '🔔 ' : '🔕 ') + t(on ? 'cmy.notifOn' : 'cmy.notifOff');
  b.classList.toggle('on', on);
}
function paintMore() { const b = $('#cmy-more'); if (!b) return; b.classList.toggle('hidden', !more); b.textContent = loading ? '…' : t('cmy.more'); }
function paintPrev() { const p = $('#cmy-prev'); if (!p) return; p.classList.toggle('hidden', !pendImg); (p.querySelector('img') as HTMLImageElement).src = pendImg || ''; }
function cmsg(s: string, err = false) { const e = $('#cmy-cmsg'); if (e) { e.textContent = s; e.className = err ? 'err' : ''; } }

async function bell() {
  if (!getAccount()) { closeCommunity(); hooks.auth(); return; }
  const on = !mute && msgPushOn();
  if (on) { mute = 1; msgSend({ t: 'nmute', on: 1 }); ctoast('🔕 ' + t('cmy.mutedT'), () => {}); paintBell(); return; }
  if (!msgPushCan()) { ctoast(t('msg.noPush'), () => {}); }
  else if (!msgPushOn()) await msgEnablePush();
  mute = 0; msgSend({ t: 'nmute', on: 0 });
  paintBell();
}

function card(p: Post): HTMLElement {
  const c = h('article', 'cmy-card' + (p.id > rd && getAccount() ? ' new' : '')); c.dataset.id = String(p.id);
  const top = h('div', 'cmy-ctop');
  const av = h('div', 'cmy-av'); av.innerHTML = pix('megaphone');
  const who = h('div', 'cmy-who'); const nm = h('b', '', p.nick); nm.append(devBadgeEl(t('dev.badge'), 16)); who.append(nm, h('span', '', ago(p.at)));
  top.append(av, who);
  if (p.id > rd && getAccount()) top.append(h('em', 'cmy-newtag', t('cmy.new')));
  c.append(top);
  if (p.title) c.append(h('h3', 'cmy-t', p.title));
  if (p.txt) { const d = h('div', 'cmy-txt'); d.append(linkify(p.txt)); c.append(d); }
  if (p.img) { const im = h('img', 'cmy-img'); im.src = imgURL(p.img); im.loading = 'lazy'; im.alt = ''; im.onclick = () => window.open(imgURL(p.img), '_blank', 'noopener'); c.append(im); }
  const ft = h('div', 'cmy-ft');
  const lk = h('button', 'cmy-like' + (liked.has(p.id) ? ' on' : ''));
  lk.append(h('i', '', '❤'), h('span', '', String(p.likes || 0)));
  lk.onclick = () => {
    if (!getAccount()) { closeCommunity(); hooks.auth(); return; }
    if (!msgReady()) { ctoast(t('msg.connecting'), () => {}); return; }
    const on = !liked.has(p.id); if (on) liked.add(p.id); else liked.delete(p.id);
    p.likes = Math.max(0, (p.likes || 0) + (on ? 1 : -1)); msgSend({ t: 'nlike', id: p.id });
    lk.classList.toggle('on', on); lk.classList.remove('pop'); void lk.offsetWidth; if (on) lk.classList.add('pop');
    (lk.querySelector('span') as HTMLElement).textContent = String(p.likes);
  };
  ft.append(lk);
  if (dev) {
    const del = h('button', 'cmy-del', '🗑 ' + t('cmy.del'));
    del.onclick = () => {
      if (delArm !== p.id) { delArm = p.id; del.textContent = '🗑 ' + t('cmy.delSure'); setTimeout(() => { if (delArm === p.id) { delArm = 0; del.textContent = '🗑 ' + t('cmy.del'); } }, 4000); return; }
      delArm = 0; msgSend({ t: 'ndel', id: p.id });
    };
    ft.append(del);
  }
  c.append(ft);
  return c;
}
function renderFeed() {
  const f = $('#cmy-feed'); if (!f) return;
  f.textContent = '';
  if (!posts.length) { const e = h('div', 'cmy-empty'); const ic = h('div', 'cmy-eic'); ic.innerHTML = pix('megaphone'); e.append(ic, h('b', '', t(loaded ? 'cmy.empty' : 'cmy.loading')), h('span', '', loaded ? t('cmy.emptySub') : '')); f.append(e); }
  for (const p of posts) f.append(card(p));
  $('#cmy-compose').classList.toggle('hidden', !dev);
  paintMore();
}
function markRead() {
  if (!getAccount()) { communitySeenLocal(); unread = 0; paintBadge(); return; }
  const top = posts[0]?.id ?? 0;
  if (!getAccount() || !top) return;
  if (top > rd) { msgSend({ t: 'nread', upto: top }); }
  unread = 0; paintBadge();
  // the "new" marks stay while the window is open, then go away
}
function paintBadge() {
  const b = document.querySelector('#btn-community .msg-unread') as HTMLElement | null;
  if (b) { b.textContent = unread > 9 ? '9+' : String(unread); b.classList.toggle('hidden', !unread); }
  document.getElementById('btn-community')?.classList.toggle('glow', unread > 0);
}

/** a small clickable note at the top of the screen */
function ctoast(text: string, click: () => void) {
  let box = document.getElementById('cmy-toasts'); if (!box) { box = h('div'); box.id = 'cmy-toasts'; document.body.append(box); }
  const e = h('button', 'cmy-toast'); const ic = h('i'); ic.innerHTML = pix('megaphone'); e.append(ic, h('span', '', text));
  e.onclick = () => { e.remove(); click(); };
  box.append(e); while (box.children.length > 3) box.firstElementChild!.remove();
  setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 300); }, 6000);
}
async function pickPhoto(f: File) {
  if (!f.type.startsWith('image/')) return;
  let bmp: ImageBitmap | HTMLImageElement;
  try { bmp = await createImageBitmap(f); }
  catch { const u = URL.createObjectURL(f); try { bmp = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; }); } catch { cmsg(t('cmy.photoBad'), true); return; } }
  let side = 1600, q = 0.85, url = '';
  for (let k = 0; k < 7; k++) {
    const s = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * s)); cv.height = Math.max(1, Math.round(bmp.height * s));
    const g = cv.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
    url = cv.toDataURL('image/jpeg', q);
    if (url.length < 520_000) break;
    side *= 0.8; q = Math.max(0.5, q - 0.07);
  }
  if (url.length >= 540_000) { cmsg(t('cmy.photoBig'), true); return; }
  pendImg = url; paintPrev(); cmsg('');
}
let postCid = '';
function post() {
  const title = $<HTMLInputElement>('#cmy-title').value.trim(), txt = $<HTMLTextAreaElement>('#cmy-txt').value.trim();
  if (!title && !txt) { cmsg(t('cmy.emptyPost'), true); return; }
  if (!msgReady()) { cmsg(t('msg.connecting'), true); return; }
  postCid = 'n' + Date.now().toString(36) + (++cidN);
  msgSend({ t: 'npost', title, txt, img: pendImg || undefined, cid: postCid });
  ($('#cmy-post') as HTMLButtonElement).disabled = true; cmsg('…');
}

function onNet(m: any) {
  switch (m.t) {
    case 'nst':
      unread = Number(m.unread) || 0; rd = Number(m.rd) || 0; mute = Number(m.mute) || 0; dev = !!m.dev;
      liked.clear(); for (const id of m.liked ?? []) liked.add(Number(id));
      if (isOpen) { markRead(); renderFeed(); }
      paintBadge(); paintBell();
      return;
    case 'news': {
      const p = m.p as Post; if (!p || posts.some((x) => x.id === p.id)) return;
      posts.unshift(p);
      if (isOpen) { renderFeed(); markRead(); return; }
      unread++; paintBadge();
      if (!mute) ctoast(p.title || t('cmy.title'), () => openCommunity());
      return;
    }
    case 'nposted':
      if (m.cid !== postCid) return;
      ($('#cmy-post') as HTMLButtonElement).disabled = false;
      $<HTMLInputElement>('#cmy-title').value = ''; $<HTMLTextAreaElement>('#cmy-txt').value = ''; pendImg = ''; paintPrev();
      cmsg('✔ ' + t('cmy.posted'));
      rd = Math.max(rd, Number(m.p?.id) || 0);
      if (m.p && !posts.some((x) => x.id === m.p.id)) posts.unshift(m.p);
      renderFeed();
      return;
    case 'nfail':
      if (m.cid !== postCid) return;
      ($('#cmy-post') as HTMLButtonElement).disabled = false;
      cmsg(t(m.code === 'big' ? 'cmy.photoBig' : m.code === 'empty' ? 'cmy.emptyPost' : m.code === 'dev' ? 'cmy.onlyDev' : 'cmy.err'), true);
      return;
    case 'nlikes': { const p = posts.find((x) => x.id === Number(m.id)); if (p) { p.likes = Number(m.n) || 0; const s = document.querySelector(`#cmy .cmy-card[data-id="${p.id}"] .cmy-like span`); if (s) s.textContent = String(p.likes); } return; }
    case 'nliked': { const id = Number(m.id); if (m.on) liked.add(id); else liked.delete(id); document.querySelector(`#cmy .cmy-card[data-id="${id}"] .cmy-like`)?.classList.toggle('on', !!m.on); return; }
    case 'ndel': posts = posts.filter((x) => x.id !== Number(m.id)); if (isOpen) renderFeed(); return;
  }
}

export function openCommunity() {
  build();
  if (document.pointerLockElement) document.exitPointerLock();
  isOpen = true;
  const r = $('#cmy'); r.classList.remove('hidden'); requestAnimationFrame(() => r.classList.add('show'));
  renderFeed(); paintBell();
  void load();
  if (msgReady()) msgSend({ t: 'nst' });
}
export function closeCommunity() {
  if (!isOpen) return; isOpen = false;
  const r = $('#cmy'); r.classList.remove('show');
  setTimeout(() => { if (!isOpen) r.classList.add('hidden'); }, 180);
  rd = Math.max(rd, posts[0]?.id ?? 0);
}
export const communityOpen = () => isOpen;

export function initCommunity(hk: Hooks) {
  hooks = hk;
  onMsgExtra(onNet);
  onLanguageChange(() => { applyText(); if (isOpen) renderFeed(); });
  const q = new URLSearchParams(location.search).get('news');
  if (q) { history.replaceState(null, '', location.pathname); setTimeout(() => openCommunity(), 700); }
  try { navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.t === 'news') openCommunity(); }); } catch { /* sandboxed page: no service worker */ }
  // guests: show the dot from the newest post they haven't seen on this device
  if (!getAccount()) void fetchPosts().then((j) => { if (!j?.posts?.length) return; const seen = Number(localStorage.getItem('cubemoor.newsSeen')) || 0; posts = j.posts; loaded = true; more = !!j.more; if (j.posts[0].id > seen) { unread = j.posts.filter((p) => p.id > seen).length; paintBadge(); } });
  setInterval(() => { if (isOpen) document.querySelectorAll('#cmy .cmy-who span').forEach((s, i) => { if (posts[i]) s.textContent = ago(posts[i].at); }); }, 60_000);
}
/** guests remember what they have seen on this device */
export function communitySeenLocal() { if (!getAccount() && posts[0]) localStorage.setItem('cubemoor.newsSeen', String(posts[0].id)); }
