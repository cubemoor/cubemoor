// 1.1.2: server join banners (shop items, slot 'join'): "<nick> joined the server!" pops up for everyone on the server
import { t } from './i18n';
import { sfx } from './sound';

export const JOIN_FX: Record<string, { cls: string; label: string; ic: string; parts: string[]; snd: string }> = {
  join_legend: { cls: 'jb-legend', label: 'join.t.legend', ic: 'crown', parts: ['#fff6b8', '#ffd84a', '#ffb02e', '#ffffff'], snd: 'clegend' },
  join_galaxy: { cls: 'jb-galaxy', label: 'join.t.galaxy', ic: 'planet', parts: ['#ffffff', '#b9a3ff', '#6fd8ff', '#ff8af0'], snd: 'cwin' },
  /** only for the developer account (the server marks it) - never sold */
  join_dev: { cls: 'jb-dev', label: 'join.t.dev', ic: 'dev', parts: ['#7dfcff', '#ff6bf2', '#fff36b', '#7dff9a', '#ffffff'], snd: 'clegend' },
  /** 1.1.3: season top 3 */
  join_champ: { cls: 'jb-champ', label: 'join.t.champ', ic: 'cup', parts: ['#fffbe0', '#ffe14a', '#3fe0ff', '#ffffff'], snd: 'clegend' },
  join_fire: { cls: 'jb-fire', label: 'join.t.fire', ic: 'flame', parts: ['#fff2a8', '#ffb02e', '#ff5a1f', '#ff2a2a'], snd: 'cwin' },
};

// pixel icons (k = outline, letters = colours)
const PAL: Record<string, string> = { k: '#1a1022', y: '#ffd84a', Y: '#fff3a0', o: '#e8921c', r: '#e8344a', b: '#4aa8ff', w: '#ffffff', p: '#9a6bff', P: '#d2b8ff', c: '#6fe8ff', m: '#ff7ae0', R: '#ff3b1f', O: '#ff8a1c', l: '#fff6c8', d: '#7a3cff' };
const ICONS: Record<string, string[]> = {
  cup: [
    '................',
    '..kkkkkkkkkkkk..',
    'kkkYyyyyyyyyykkk',
    'kyklYyyyyyyyokyk',
    'kykkYyyyyyyyokyk',
    '.kkkYyyyyyyyokk.',
    '...kYyyyyyyyok..',
    '....kYyyyyyok...',
    '.....kkyyokk....',
    '......kyok......',
    '......kyok......',
    '....kkyyyokk....',
    '...kccccccccck..',
    '...kkkkkkkkkkk..',
  ],
  crown: [
    '................',
    '.......kk.......',
    '..kk..kYyk..kk..',
    '.kYyk..kk..kYyk.',
    '..kk.kk..kk.kk..',
    '..kykYyk.kYykyk.',
    '..kyyyyykyyyyyk.',
    '..kyyrryyybbyyk.',
    '..kyyrryyybbyyk.',
    '..kyyyyyyyyyyyk.',
    '..koooooooooook.',
    '..kYYYYYYYYYYYk.',
    '..kkkkkkkkkkkkk.',
    '................',
  ],
  planet: [
    '.............k..',
    '.....kkkkk..kwk.',
    '...kkPPPPPkk.k..',
    '..kPPwwPPPPPk...',
    '.kPPwPPPPPPppk..',
    'kkkkkkPPPPpppkkk',
    'kcccckkkkkkkkcck',
    '.kkccccccccccckk',
    '.kkkkkkkkkkkkkk.',
    '..kpPPPPPpppdk..',
    '...kpppppppdk...',
    '....kkdddddk..k.',
    '......kkkkk..kwk',
    '..............k.',
  ],
  dev: [
    '....kkkkkkkk....',
    '...kccccccccck..',
    '..kcwwwwwwwwwck.',
    '..kcwkkkkkkkwck.',
    '..kcwkmkkcckwck.',
    '..kcwkkmkkkkwck.',
    '..kcwkmkkyykwck.',
    '..kcwkkkkkkkwck.',
    '..kcwwwwwwwwwck.',
    '...kccccccccck..',
    '......kcck......',
    '....kkccccckk...',
    '...kwwwwwwwwwk..',
    '....kkkkkkkkk...',
  ],
  flame: [
    '.......k........',
    '......kOk.......',
    '......kOk...k...',
    '.....kORRk.kOk..',
    '..k..kORRk.kOk..',
    '.kOk.kORRRkkORk.',
    '.kORkkORRRRkORk.',
    '.kORROORyyRRORk.',
    '.kORRORyyyyRRRk.',
    '.kORRRyyllyyRRk.',
    '..kORRyllllyRk..',
    '..kkOOylllyOOk..',
    '....kkkkkkkk....',
    '................',
  ],
};
export function drawJoinIc(cv: HTMLCanvasElement, ic: string, x0: number, y0: number, s: number) {
  const g = cv.getContext('2d')!; const rows = ICONS[ic];
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = PAL[ch]; g.fillRect(x0 + x * s, y0 + y * s, s, s); } }));
}
function icCanvas(ic: string, s: number) { const c = document.createElement('canvas'); c.width = 16 * s; c.height = 14 * s; drawJoinIc(c, ic, 0, 0, s); c.className = 'jb-ic'; return c; }

/** the shop card icon: a tiny banner */
export function drawJoinIcon(id: string, cv: HTMLCanvasElement): boolean {
  const fx = JOIN_FX[id]; if (!fx) return false;
  const g = cv.getContext('2d')!, W = cv.width, H = cv.height;
  const bg: Record<string, string[]> = { join_legend: ['#5a3a08', '#c8901c', '#5a3a08'], join_galaxy: ['#1a0f3a', '#5a2fa8', '#13234f'], join_fire: ['#3a0a05', '#c8361a', '#3a0a05'], join_champ: ['#0a2a3a', '#1c8fc8', '#3a2a05'] };
  const gr = g.createLinearGradient(0, 0, W, 0); bg[id].forEach((c, i) => gr.addColorStop(i / 2, c));
  g.fillStyle = gr; g.fillRect(4, 10, W - 8, H - 20);
  g.fillStyle = fx.parts[1]; g.fillRect(4, 10, W - 8, 2); g.fillRect(4, H - 12, W - 8, 2);
  drawJoinIc(cv, fx.ic, 8, H / 2 - 14, 2);
  g.fillStyle = fx.parts[0]; g.fillRect(44, H / 2 - 7, 40, 5); g.globalAlpha = 0.7; g.fillStyle = '#fff'; g.fillRect(44, H / 2 + 3, 52, 3); g.globalAlpha = 1;
  for (let i = 0; i < 8; i++) { g.fillStyle = fx.parts[i % 4]; g.fillRect((i * 37 + 11) % (W - 6) + 2, (i * 23) % 10 + (i % 2 ? H - 9 : 0), 2, 2); }
  return true;
}

/** the banner element (also used for the shop preview) */
export function joinBanner(nick: string, id: string): HTMLElement | null {
  const fx = JOIN_FX[id]; if (!fx) return null;
  const el = document.createElement('div'); el.className = 'jb ' + fx.cls;
  const rays = document.createElement('div'); rays.className = 'jb-rays'; el.append(rays);
  const ring = document.createElement('div'); ring.className = 'jb-ring'; el.append(ring);
  const card = document.createElement('div'); card.className = 'jb-card';
  const badge = document.createElement('div'); badge.className = 'jb-badge'; badge.textContent = t(fx.label);
  const txt = document.createElement('div'); txt.className = 'jb-text';
  const nb = document.createElement('b'); nb.className = 'jb-nick'; nb.textContent = nick;
  const sp = document.createElement('span'); sp.textContent = t(id === 'join_dev' ? 'join.inDev' : 'join.in');
  txt.append(nb, sp);
  const shine = document.createElement('i'); shine.className = 'jb-shine';
  card.append(icCanvas(fx.ic, 4), txt, shine, badge);
  el.append(card);
  // particles: sparkles / stars / embers fly out of the card
  for (let i = 0; i < (id === 'join_dev' ? 44 : 26); i++) {
    const p = document.createElement('i'); p.className = 'jb-p';
    const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 170;
    p.style.setProperty('--dx', Math.round(Math.cos(a) * d * 1.6) + 'px');
    p.style.setProperty('--dy', Math.round(Math.sin(a) * d * 0.6 - (id === 'join_fire' ? 60 : 0)) + 'px');
    p.style.setProperty('--d', (0.25 + Math.random() * 0.9).toFixed(2) + 's');
    p.style.setProperty('--s', (3 + Math.floor(Math.random() * 4)) + 'px');
    p.style.background = fx.parts[i % fx.parts.length];
    el.append(p);
  }
  return el;
}

const queue: [string, string][] = [];
let busy = false;
/** show "<nick> joined the server!" in the middle-top of the screen; one at a time */
export function showJoinBanner(nick: string, id: string) {
  if (!JOIN_FX[id]) return;
  if (queue.length >= 4) return;
  queue.push([nick, id]);
  if (!busy) next();
}
function next() {
  const q = queue.shift(); if (!q) { busy = false; return; }
  busy = true;
  const el = joinBanner(q[0], q[1]); if (!el) { next(); return; }
  el.classList.add('jb-live');
  document.body.append(el);
  try { sfx(JOIN_FX[q[1]].snd); } catch { /* */ }
  const dev = q[1] === 'join_dev';
  window.setTimeout(() => el.classList.add('jb-out'), dev ? 6300 : 4300);
  window.setTimeout(() => { el.remove(); next(); }, dev ? 7000 : 5000);
}
