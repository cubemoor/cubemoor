// 1.1.2: cases in the shop (like Standoff 2): Common / Mythic / Legendary. The server rolls the prize (worker/src/cases.ts),
// the client shows the case shaking open, a long reel of cards that slows down under the marker, and the prize reveal.
import { CASES, type Drop } from './casedata';
import { drawCosIcon } from './cosmetics';
import { t } from './i18n';
import { sfx } from './sound';
import { getAccount } from './auth';
import { applyShop, caseReq, shopState } from './shop';
import { emblemEl, rankDef } from './ranks';
import { getLang } from './i18n';

export const CASE_IDS = ['case_c', 'case_m', 'case_l', 'case_s'] as const;
const THEME: Record<string, [string, string, string]> = { case_c: ['#5aa0ff', '#2a4f8a', '#cfe4ff'], case_m: ['#b06cff', '#4e2290', '#ecd9ff'], case_l: ['#ffd24a', '#a8700c', '#fff3c4'], case_s: ['#ff4fd8', '#2a0f55', '#ffffff'] };
export const RCOL = ['#4b8bff', '#a35cff', '#ff4fd8', '#ff3b3b', '#ffc93a', '#7dfcff'];
const CW = 116, GAP = 6, STEP = CW + GAP, N = 58, WIN = 50;

const h = (tag: string, cls = '', txt?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

/** the case box drawn on a canvas (a chest with metal corners, an emblem and a glow) */
export function drawCase(id: string, cv: HTMLCanvasElement, open = 0) {
  const g = cv.getContext('2d')!, W = cv.width, H = cv.height, [c1, c2, c3] = THEME[id];
  g.clearRect(0, 0, W, H);
  const gl = g.createRadialGradient(W / 2, H * 0.55, 4, W / 2, H * 0.55, W * 0.55);
  gl.addColorStop(0, c1 + 'aa'); gl.addColorStop(1, c1 + '00'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  const bx = W * 0.18, bw = W * 0.64, by = H * 0.38, bh = H * 0.5;
  let body: CanvasGradient;
  if (id === 'case_s') { body = g.createLinearGradient(bx, 0, bx + bw, 0); ['#ff4f6e', '#ffb03a', '#ffe94a', '#5cff8a', '#4fc8ff', '#a35cff', '#ff4fd8'].forEach((c, i, a) => body.addColorStop(i / (a.length - 1), c)); }
  else { body = g.createLinearGradient(0, by, 0, by + bh); body.addColorStop(0, c1); body.addColorStop(1, c2); }
  g.fillStyle = body; g.fillRect(bx, by, bw, bh);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx, by + bh * 0.45, bw, bh * 0.08);
  // lid (lifts when opening)
  const ly = by - H * 0.16 - open * H * 0.12;
  const lid = g.createLinearGradient(0, ly, 0, ly + H * 0.16); lid.addColorStop(0, c3); lid.addColorStop(1, c1);
  g.fillStyle = lid; g.fillRect(bx - 4, ly, bw + 8, H * 0.16);
  if (open > 0) { const lg = g.createLinearGradient(0, ly + H * 0.16, 0, by); lg.addColorStop(0, `rgba(255,255,230,${open})`); lg.addColorStop(1, 'rgba(255,255,230,0)'); g.fillStyle = lg; g.fillRect(bx, ly + H * 0.16, bw, by - ly - H * 0.16 + 6); }
  // metal corners + lock
  g.fillStyle = '#e8e8f0';
  for (const [x, y] of [[bx - 4, by + bh - 10], [bx + bw - 6, by + bh - 10], [bx - 4, ly], [bx + bw - 6, ly]]) g.fillRect(x, y, 10, 10);
  g.fillStyle = '#20202a'; g.fillRect(W / 2 - 9, by - 4, 18, 20); g.fillStyle = c3; g.fillRect(W / 2 - 5, by + 2, 10, 9);
  // emblem: a star
  g.save(); g.translate(W / 2, by + bh * 0.68); g.fillStyle = c3; g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill(); g.restore();
  if (id === 'case_s') { g.fillStyle = 'rgba(20,0,40,.35)'; g.fillRect(bx, by, bw, bh); g.fillStyle = '#ffe94a'; g.save(); g.translate(W / 2, ly - 2); g.beginPath(); g.moveTo(-16, 0); g.lineTo(-16, -12); g.lineTo(-8, -5); g.lineTo(0, -16); g.lineTo(8, -5); g.lineTo(16, -12); g.lineTo(16, 0); g.closePath(); g.fill(); g.restore(); }
  if (id === 'case_l' || id === 'case_s') { g.fillStyle = '#fff'; for (const [x, y] of [[0.12, 0.2], [0.86, 0.3], [0.8, 0.86], [0.2, 0.9]]) { g.fillRect(W * x - 1, H * y - 5, 2, 10); g.fillRect(W * x - 5, H * y - 1, 10, 2); } }
}

const dropName = (d: Drop) => (d.k === 'm' ? t('cs.mur', { n: d.n }) : d.k === 'c' ? t('cs.candy', { n: d.n }) : d.k === 'r' ? t('cs.rank', { r: rankDef(d.n!).name[getLang()] }) : t('shopi.' + d.id));
function card(d: Drop, big = false): HTMLElement {
  const c = h('div', 'cs-card r' + d.r + (big ? ' big' : ''));
  const ic = h('div', 'cs-ic');
  if (d.k === 'r') { ic.append(emblemEl(d.n!, dropName(d), big ? 96 : 50)); ic.classList.add('rk'); }
  else if (d.k === 'i') { const cv = document.createElement('canvas'); cv.width = 104; cv.height = 52; drawCosIcon(d.id!, cv); ic.append(cv); }
  else { const i = h('i', d.k === 'm' ? 'mur-ic' : 'candy-ic'); ic.append(i, h('b', '', String(d.n))); ic.classList.add('cur'); }
  c.append(ic, h('span', 'cs-nm', dropName(d)));
  return c;
}

let root: HTMLElement | null = null;
let busy = false;
function balEl() { const b = root?.querySelector('.cs-bal b'); if (b) b.textContent = shopState?.dev ? '∞' : String(shopState?.bal ?? 0); }

export function openCases() {
  if (!root) build();
  root!.classList.remove('hidden');
  showList();
}
function close() { if (busy) return; root?.classList.add('hidden'); }
let view: 'list' | 'open' = 'list';
/** the back arrow: from the reel / prize back to the cases, from the cases out */
function back() { if (busy) return; if (view === 'open') showList(); else close(); }

function build() {
  root = h('div', 'cs-root hidden');
  root.innerHTML = `<div class="cs-panel"><div class="cs-head"><h2></h2><div class="cs-bal"><i class="mur-ic"></i><b>0</b></div><button class="btn small cs-x" aria-label="Back"><svg viewBox="0 0 8 8" width="22" height="22" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M3 1h1v1H3zM2 2h1v1H2zM1 3h6v2H1zM2 5h1v1H2zM3 6h1v1H3z"/></svg></button></div><div class="cs-body"></div></div>`;
  root.querySelector('h2')!.textContent = '🎁 ' + t('cs.title');
  (root.querySelector('.cs-x') as HTMLElement).onclick = back;
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root && !root.classList.contains('hidden')) { e.preventDefault(); e.stopPropagation(); back(); } }, true);
  root.onclick = (e) => { if (e.target === root) close(); };
  document.body.append(root);
  // 1.1.2: opened before the shop finished loading - the balance showed 0 until the first case; keep it fresh
  setInterval(() => { if (root && !root.classList.contains('hidden') && !busy) balEl(); }, 700);
}

let sel: string = 'case_c';
function showList() {
  view = 'list';
  balEl();
  const body = root!.querySelector('.cs-body')!; body.textContent = '';
  const row = h('div', 'cs-row');
  for (const id of CASE_IDS) {
    const b = h('div', 'cs-case ' + id + (id === sel ? ' sel' : ''));
    const cv = document.createElement('canvas'); cv.width = 180; cv.height = 140; drawCase(id, cv);
    const go = h('button', 'btn cs-go'); go.innerHTML = `${t('cs.open')} · <i class="mur-ic"></i>${CASES[id].price}`;
    go.onclick = (e) => { e.stopPropagation(); void start(id); };
    b.append(cv, h('div', 'cs-cn', t('cs.' + id)), go);
    b.onclick = () => { sel = id; showList(); };
    row.append(b);
  }
  body.append(row);
  // what can drop + chances
  const cs = CASES[sel], total = cs.drops.reduce((a, d) => a + d.w, 0);
  body.append(h('div', 'cs-sub', t('cs.inside') + ' — ' + t('cs.' + sel)));
  const grid = h('div', 'cs-grid');
  for (const d of [...cs.drops].sort((a, b) => b.r - a.r)) {
    const c = card(d); const p = (d.w * 100) / total;
    c.append(h('span', 'cs-ch', (p < 1 ? p.toFixed(1) : Math.round(p)) + '%'));
    if ((d.k === 'i' && shopState?.own.includes(d.id!)) || (d.k === 'r' && (shopState?.rank ?? 1) >= d.n!)) c.append(h('span', 'cs-own', '✔'));
    grid.append(c);
  }
  body.append(grid, h('div', 'cs-note dim', t('cs.note')), h('div', 'cs-msg'));
}

const msg = (s: string) => { const m = root?.querySelector('.cs-msg'); if (m) m.textContent = s; };

async function start(id: string) {
  if (busy) return;
  if (!getAccount()) { msg(t('cs.login')); return; }
  if (!shopState?.dev && (shopState?.bal ?? 0) < CASES[id].price) { msg(t('cs.funds')); sfx('click'); return; }
  busy = true; sel = id; view = 'open';
  const body = root!.querySelector('.cs-body')!; body.textContent = '';
  // 1) the case shakes and opens while the server rolls
  const stage = h('div', 'cs-stage'); const cv = document.createElement('canvas'); cv.width = 260; cv.height = 200; cv.className = 'cs-shake';
  drawCase(id, cv); stage.append(cv, h('div', 'cs-cn', t('cs.' + id))); body.append(stage);
  sfx('cwhoosh');
  const [j] = await Promise.all([caseReq(id).catch(() => ({ ok: false, error: 'network' })), new Promise((r) => setTimeout(r, 900))]);
  if (!j?.ok) { busy = false; showList(); msg(t(j?.error === 'funds' ? 'cs.funds' : j?.error === 'auth' ? 'cs.login' : j?.error === 'slow' ? 'cs.slow' : 'cs.err')); return; }
  const t0 = performance.now();
  await new Promise<void>((res) => { const step = () => { const k = Math.min(1, (performance.now() - t0) / 350); drawCase(id, cv, k); if (k < 1) requestAnimationFrame(step); else res(); }; step(); });
  sfx('cpop');
  // 2) the reel
  const drops = CASES[id].drops, win = drops[j.prize as number] ?? drops[0];
  const pick = () => { const ws = drops.map((d) => Math.sqrt(d.w) * (1 + d.r * 0.35)); let x = Math.random() * ws.reduce((a, b) => a + b, 0); for (let i = 0; i < drops.length; i++) { x -= ws[i]; if (x < 0) return drops[i]; } return drops[0]; };
  const list: Drop[] = []; for (let i = 0; i < N; i++) list.push(i === WIN ? win : pick());
  // a "near miss": a top card right next to the prize now and then
  if (win.r < 3 && Math.random() < 0.55) { const top = drops.filter((d) => d.r >= 3); if (top.length) list[WIN + (Math.random() < 0.5 ? 1 : -1)] = top[(Math.random() * top.length) | 0]; }
  body.textContent = '';
  const reel = h('div', 'cs-reel'), strip = h('div', 'cs-strip'), mark = h('div', 'cs-mark');
  for (const d of list) strip.append(card(d));
  reel.append(strip, mark, h('div', 'cs-fade l'), h('div', 'cs-fade r'));
  body.append(h('div', 'cs-cn big', t('cs.' + id)), reel);
  await new Promise((r) => requestAnimationFrame(r));
  const rw = reel.clientWidth;
  const jit = (Math.random() - 0.5) * CW * 0.76;
  const target = WIN * STEP + CW / 2 + jit - rw / 2;
  const D = 7000, s0 = performance.now();
  let lastI = -1;
  await new Promise<void>((res) => {
    const f = () => {
      const k = Math.min(1, (performance.now() - s0) / D);
      const e = 1 - Math.pow(1 - k, 4.2);
      const x = target * e;
      strip.style.transform = `translate3d(${-x}px,0,0)`;
      const ci = Math.floor((x + rw / 2) / STEP);
      if (ci !== lastI) { lastI = ci; sfx('ctick'); mark.classList.remove('bump'); void mark.offsetWidth; mark.classList.add('bump'); }
      if (k < 1) requestAnimationFrame(f); else res();
    };
    requestAnimationFrame(f);
  });
  (strip.children[WIN] as HTMLElement).classList.add('won');
  await new Promise((r) => setTimeout(r, 650));
  // 3) the reveal
  applyShop(j);
  if (win.k === 'r' && !j.dup) window.dispatchEvent(new CustomEvent('cm-rankup'));
  sfx(win.r >= 3 ? 'clegend' : 'cwin');
  const wv = h('div', 'cs-win r' + win.r);
  wv.append(h('div', 'cs-rays'), h('div', 'cs-rar', t('cs.r' + win.r)), card(win, true));
  if (j.dup) wv.append(h('div', 'cs-dup', win.k === 'c' ? t('cs.conv', { n: j.dup }) : win.k === 'r' ? t('cs.dupRank', { n: j.dup }) : t('cs.dup', { n: j.dup })));
  if (win.r >= 3) { const cf = h('div', 'cs-conf'); for (let i = 0; i < 36; i++) { const p = h('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = RCOL[(Math.random() * 5) | 0]; p.style.animationDelay = Math.random() * 0.8 + 's'; p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's'; cf.append(p); } wv.append(cf); }
  const btns = h('div', 'cs-btns');
  const take = h('button', 'btn', t('cs.take')); take.onclick = () => { showList(); };
  const again = h('button', 'btn'); again.innerHTML = `${t('cs.again')} · <i class="mur-ic"></i>${CASES[id].price}`; again.onclick = () => { void start(id); };
  btns.append(take, again); wv.append(btns);
  body.append(wv);
  balEl();
  busy = false;
}
