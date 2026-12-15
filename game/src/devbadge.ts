// Developer badge (1.0.4): a small pixel icon left of the nickname of the developer account.
// Only the server can grant it: it checks the session token of the account that owns the nickname
// (and the API confirms the nick is the developer's), so nobody can copy it.
const devs = new Set<string>();
const subs = new Set<() => void>();
export const isDevNick = (n: string | null | undefined) => !!n && devs.has(n.toLowerCase());
export function markDev(n: string, on = true) {
  const k = n.toLowerCase();
  if (devs.has(k) === on) return;
  if (on) devs.add(k); else devs.delete(k);
  subs.forEach((f) => f());
}
export const onDevChange = (f: () => void) => subs.add(f);

/** the badge itself: hand-made 10x10 pixel art in Minecraft style - a little command block with a ">_" prompt */
const PIX = [
  'kkkkkkkkkk',
  'kOOOOOOOdk',
  'kOssssssdk',
  'kOsgssssdk',
  'kOssgsssdk',
  'kOsgssssdk',
  'kOssssssdk',
  'kOssgggsdk',
  'kddddddddk',
  'kkkkkkkkkk',
];
const PAL: Record<string, string> = { k: '#24140a', O: '#f0b04c', d: '#9a5a1e', s: '#4a2c14', g: '#f4f1e6' };
/** draws the badge at (x, y); s = size in px (best a multiple of 10) */
export function drawDevBadge(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const p = s / 10;
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
    // orange frame: light on top / left, dark on bottom / right, like a Minecraft block
    g.fillStyle = PAL[PIX[r][c]];
    g.fillRect(Math.round(x + c * p), Math.round(y + r * p), Math.ceil(p), Math.ceil(p));
  }
}

let url = '';
/** small <img> for chat / player list / menus */
export function devBadgeEl(title: string, px = 16): HTMLImageElement {
  if (!url) { const cv = document.createElement('canvas'); cv.width = cv.height = 10; drawDevBadge(cv.getContext('2d')!, 0, 0, 10); url = cv.toDataURL(); }
  const im = document.createElement('img');
  im.src = url; im.className = 'devb'; im.alt = title; im.title = title;
  im.width = im.height = px;
  return im;
}

// ---- server roles (1.0.5): crown = the player owns this server, shield = server admin (Cubemoor Essentials build).
// Also granted only by the server (it checks the account token against the server owner / admin list).
export type Role = 'o' | 'a';
const roles = new Map<string, Role>();
export const roleOf = (n: string | null | undefined): Role | null => (n ? roles.get(n.toLowerCase()) ?? null : null);
export function markRole(n: string, r: unknown) {
  const k = n.toLowerCase();
  const v: Role | null = r === 'o' || r === 'a' ? r : null;
  if ((roles.get(k) ?? null) === v) return;
  if (v) roles.set(k, v); else roles.delete(k);
  subs.forEach((f) => f());
}
export const clearRoles = () => { if (roles.size) { roles.clear(); subs.forEach((f) => f()); } };
const ROLE_PIX: Record<Role, string[]> = {
  o: [ // golden crown with a ruby and a sapphire
    '..........',
    '.Y..YY..Y.',
    '.Y..YY..Y.',
    'YYY.YY.YYY',
    'YYYYYYYYYY',
    'YrYYbbYYrY',
    'YYYYYYYYYY',
    'OOOOOOOOOO',
    '..........',
    '..........',
  ],
  a: [ // iron and blue shield
    '..........',
    '.kkkkkkkk.',
    '.kWWWWBBk.',
    '.kWWWWBBk.',
    '.kWWWBBBk.',
    '.kWWBBBBk.',
    '..kWBBBk..',
    '...kBBk...',
    '....kk....',
    '..........',
  ],
};
const ROLE_PAL: Record<string, string> = { Y: '#ffd84a', O: '#c98a12', r: '#e8344a', b: '#39b6ff', k: '#1b2a3a', W: '#e6eef5', B: '#3d8bff' };
export function drawRoleBadge(g: CanvasRenderingContext2D, x: number, y: number, s: number, r: Role) {
  const p = s / 10, pix = ROLE_PIX[r];
  for (let rr = 0; rr < 10; rr++) for (let c = 0; c < 10; c++) {
    const ch = pix[rr][c];
    if (ch === '.') continue;
    g.fillStyle = ROLE_PAL[ch];
    g.fillRect(Math.round(x + c * p), Math.round(y + rr * p), Math.ceil(p), Math.ceil(p));
  }
}
const roleUrl: Partial<Record<Role, string>> = {};
export function roleBadgeEl(r: Role, title: string, px = 16): HTMLImageElement {
  if (!roleUrl[r]) { const cv = document.createElement('canvas'); cv.width = cv.height = 10; drawRoleBadge(cv.getContext('2d')!, 0, 0, 10, r); roleUrl[r] = cv.toDataURL(); }
  const im = document.createElement('img');
  im.src = roleUrl[r]!; im.className = 'devb roleb'; im.alt = title; im.title = title;
  im.width = im.height = px;
  return im;
}

// ---- account ranks (1.0.7): emblem next to the nickname for Rank 2+ (comes with the public cosmetics of the account)
const ranks = new Map<string, number>();
export const rankOf = (n: string | null | undefined): number => (n ? ranks.get(n.toLowerCase()) ?? 1 : 1);
export function markRank(n: string, r: unknown) {
  const k = n.toLowerCase(), v = Math.max(1, Math.min(7, Number(r) | 0 || 1));
  if ((ranks.get(k) ?? 1) === v) return;
  if (v > 1) ranks.set(k, v); else ranks.delete(k);
  subs.forEach((f) => f());
}

// ---- moderator badge (1.0.8): granted by an admin in the admin panel; comes with the public cosmetics of the account (md = '1').
// Hand-made 10x10 pixel art: a green shield with a white check mark.
const mods = new Set<string>();
export const isModNick = (n: string | null | undefined) => !!n && mods.has(n.toLowerCase());
export function markMod(n: string, on: boolean) {
  const k = n.toLowerCase();
  if (mods.has(k) === on) return;
  if (on) mods.add(k); else mods.delete(k);
  subs.forEach((f) => f());
}
const MOD_PIX = [
  '.kkkkkkkk.',
  'kLLLLLLGGk',
  'kLGGGGGWDk',
  'kLGGGGWWDk',
  'kLWGGWWGDk',
  'kLWWWWGGDk',
  '.kGWWGGDk.',
  '.kGGGGDDk.',
  '..kDDDDk..',
  '...kkkk...',
];
const MOD_PAL: Record<string, string> = { k: '#0d2a14', L: '#8ff09a', G: '#2fbf4a', D: '#1a7a2c', W: '#ffffff' };
export function drawModBadge(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const p = s / 10;
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
    const ch = MOD_PIX[r][c];
    if (ch === '.') continue;
    g.fillStyle = MOD_PAL[ch];
    g.fillRect(Math.round(x + c * p), Math.round(y + r * p), Math.ceil(p), Math.ceil(p));
  }
}
let modUrl = '';
export function modBadgeEl(title: string, px = 16): HTMLImageElement {
  if (!modUrl) { const cv = document.createElement('canvas'); cv.width = cv.height = 10; drawModBadge(cv.getContext('2d')!, 0, 0, 10); modUrl = cv.toDataURL(); }
  const im = document.createElement('img');
  im.src = modUrl; im.className = 'devb modb'; im.alt = title; im.title = title;
  im.width = im.height = px;
  return im;
}

// ---- creator badges (1.0.9): YouTuber / TikToker. Granted by an admin in the admin panel; come with the public cosmetics
// of the account (cr = 'yt' | 'tt' | 'yt,tt'). Hand-made 10x10 pixel art like the other badges.
export type Creator = 'ok' | 'yt' | 'tt';
/** 1.1.2: ok = official account (a blue verified tick), given in the admin panel */
export const CREATORS: Creator[] = ['ok', 'yt', 'tt'];
const creators = new Map<string, Creator[]>();
export const creatorsOf = (n: string | null | undefined): Creator[] => (n ? creators.get(n.toLowerCase()) ?? [] : []);
/** v = list or the 'yt,tt' string from the cosmetics answer */
export function markCreators(n: string, v: unknown) {
  const k = n.toLowerCase();
  const raw = Array.isArray(v) ? v : String(v ?? '').split(',');
  const list = CREATORS.filter((c) => raw.includes(c));
  if ((creators.get(k) ?? []).join() === list.join()) return;
  if (list.length) creators.set(k, list); else creators.delete(k);
  subs.forEach((f) => f());
}
const CR_PIX: Record<Creator, string[]> = {
  ok: [ // blue rosette with a white tick
    '..kkkkkk..',
    '.kLLLLLLk.',
    'kLBBBBBBWk',
    'kBBBBBBWWk',
    'kBWBBBWWBk',
    'kBWWBWWBBk',
    'kBBWWWBBDk',
    'kBBBWBBBDk',
    '.kDDDDDDk.',
    '..kkkkkk..',
  ],
  yt: [ // red YouTube button with a white play triangle
    '..........',
    '.kkkkkkkk.',
    'kLLLLLLLLk',
    'kRRRWRRRDk',
    'kRRRWWRRDk',
    'kRRRWWWRDk',
    'kRRRWWRRDk',
    'kRRRWRRRDk',
    'kRDDDDDDDk',
    '.kkkkkkkk.',
  ],
  tt: [ // black TikTok tile with the white note and its cyan / pink shadows
    '.kkkkkkkk.',
    'kBBBcBBBBk',
    'kBBBcWBBBk',
    'kBBBcWWBBk',
    'kBBBcWWWBk',
    'kBcccWpppk',
    'kccWWWpBBk',
    'kBWWWWpBBk',
    'kBBWWppBBk',
    '.kkkkkkkk.',
  ],
};
const CR_PAL: Record<Creator, Record<string, string>> = {
  ok: { k: '#0b2a55', L: '#7cc4ff', B: '#1d8bff', D: '#0a5fc4', W: '#ffffff' },
  yt: { k: '#2a0508', L: '#ff6b78', R: '#ff1a35', D: '#b3001b', W: '#ffffff' },
  tt: { k: '#000000', B: '#16161a', c: '#25f4ee', p: '#fe2c55', W: '#ffffff' },
};
export function drawCreatorBadge(g: CanvasRenderingContext2D, x: number, y: number, s: number, c: Creator) {
  const p = s / 10, pix = CR_PIX[c], pal = CR_PAL[c];
  for (let r = 0; r < 10; r++) for (let cc = 0; cc < 10; cc++) {
    const ch = pix[r][cc];
    if (ch === '.') continue;
    g.fillStyle = pal[ch];
    g.fillRect(Math.round(x + cc * p), Math.round(y + r * p), Math.ceil(p), Math.ceil(p));
  }
}
const crUrl: Partial<Record<Creator, string>> = {};
export function creatorBadgeEl(c: Creator, title: string, px = 16): HTMLImageElement {
  if (!crUrl[c]) { const cv = document.createElement('canvas'); cv.width = cv.height = 10; drawCreatorBadge(cv.getContext('2d')!, 0, 0, 10, c); crUrl[c] = cv.toDataURL(); }
  const im = document.createElement('img');
  im.src = crUrl[c]!; im.className = 'devb crb ' + c; im.alt = title; im.title = title;
  im.width = im.height = px;
  return im;
}
/** <img> badges of every creator kind this nick has (title via the i18n key cr.yt / cr.tt is passed in) */
export const creatorEls = (n: string, title: (c: Creator) => string, px = 16) => creatorsOf(n).map((c) => creatorBadgeEl(c, title(c), px));
