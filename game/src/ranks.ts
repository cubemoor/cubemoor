// Ranks (1.0.7): account ranks bought with murites (1.0.9: rank 6 "Mythic", rank 7 "Pumpkin King" - Halloween, bought with candies). Every rank pays back more than it costs - but only for
// being active: the reward is collected once a day in the profile. Same numbers as the server (worker/src/accounts.ts).
export interface RankDef {
  n: number; id: string; price: number; daily: number; pool: number; bw: number;
  color: string; glow: string; name: { en: string; ru: string };
  /** price currency (default murites); hw = sold only while Halloween is on; candy = candies added to the daily reward */
  cur?: 'candy'; hw?: boolean; candy?: number;
}
export const RANKS: RankDef[] = [
  { n: 1, id: 'novice', price: 0, daily: 0, pool: 0, bw: 1, color: '#c3c9cf', glow: 'rgba(200,205,210,.35)', name: { en: 'Newcomer', ru: 'Новичок' } },
  { n: 2, id: 'wanderer', price: 500, daily: 100, pool: 1000, bw: 1.25, color: '#dbe9ff', glow: 'rgba(120,190,255,.55)', name: { en: 'Wanderer', ru: 'Странник' } },
  { n: 3, id: 'knight', price: 1500, daily: 150, pool: 3000, bw: 1.5, color: '#ffd25e', glow: 'rgba(255,200,70,.6)', name: { en: 'Knight', ru: 'Рыцарь' } },
  { n: 4, id: 'guardian', price: 4000, daily: 250, pool: 8000, bw: 1.75, color: '#5cf09a', glow: 'rgba(70,235,140,.6)', name: { en: 'Guardian', ru: 'Хранитель' } },
  { n: 5, id: 'legend', price: 10000, daily: 400, pool: 20000, bw: 2, color: '#d6a8ff', glow: 'rgba(190,120,255,.75)', name: { en: 'Legend', ru: 'Легенда' } },
  { n: 6, id: 'mythic', price: 25000, daily: 600, pool: 50000, bw: 2.25, color: '#7ff3ee', glow: 'rgba(90,240,235,.8)', name: { en: 'Mythic', ru: 'Мифический' } },
  { n: 8, id: 'god', price: 150000, daily: 3000, pool: 300000, bw: 3, color: '#fff3b0', glow: 'rgba(255,215,90,.95)', name: { en: 'God', ru: 'Бог' } },
  { n: 7, id: 'pumpkin', price: 3000, cur: 'candy', hw: true, candy: 40, daily: 800, pool: 80000, bw: 2.5, color: '#ff9a2e', glow: 'rgba(255,140,30,.85)', name: { en: 'Pumpkin King', ru: 'Тыквенный король' } },
];
RANKS.sort((a, b) => a.n - b.n);
export const MAX_RANK = RANKS.length;
export const rankDef = (n: number) => RANKS[Math.max(1, Math.min(MAX_RANK, n | 0)) - 1];
/** 1.1.2: the rank you must have before buying rank n (God comes right after Mythic) */
export const prevRank = (n: number) => (n === 8 ? 6 : n - 1);
/** 1.1.2: the next rank on the main path (Mythic leads to God; the seasonal Pumpkin King is a side rank); 0 = none */
export const nextRank = (n: number) => (n >= 8 ? 0 : n === 6 ? 8 : n + 1);

// ---- emblem: 20x20 pixel shield; higher ranks get a gem, a crown, wings and sparkles
const PALS: Record<number, Record<string, string>> = {
  1: { a: '#b4bac0', b: '#959ba2', c: '#71777e', g: '#71777e', G: '#5a5f65' },
  2: { a: '#f4f8fc', b: '#cfd8e2', c: '#97a3b0', g: '#7fd0ff', G: '#2f7fc0' },
  3: { a: '#ffe98a', b: '#f6c53a', c: '#c08712', g: '#ff5d6c', G: '#a3162a' },
  4: { a: '#9dffc4', b: '#3fd47c', c: '#1d8448', g: '#d4fbff', G: '#46bfd2' },
  5: { a: '#ecd6ff', b: '#b07cff', c: '#6a3ec2', g: '#8ff7f1', G: '#24a8a2' },
  6: { a: '#c8fffb', b: '#45d8d0', c: '#16807e', g: '#ff7ad9', G: '#a5208a', v: '#e4fffd', V: '#7fd8e6', y: '#fff3a0', Y: '#d39c1c' },
  8: { k: '#7a4a00', y: '#ffd84a', Y: '#e09a12', s: '#fffbe0', o: '#ffb43a', c: '#7ff3ff', C: '#22b8d8', r: '#ff3355', v: '#ffffff', V: '#ffe9a8', h: '#fff6a8', w: '#ffffff' },
  7: { k: '#1a0b05', O: '#ff8a1a', o: '#ffc06a', Q: '#b8520a', y: '#ffe45a', Y: '#b9850e', v: '#a45cff', V: '#5a24a0', s: '#fff6a8' },
};
/** 1.0.9: the Halloween rank has its own drawing - a glowing jack-o'-lantern with a golden crown and bat wings */
const PUMPKIN_KING = ["s.s................s", ".s..y..y.yy.y..y..s.", "....yy.yyyyyy.yy....", "....yyyyyvvyyyyy....", "....YYYYYYYYYYYY....", "...kkQOOOOOOOOQkk...", "V.kQOooOOOOOOooOQk.V", "VVkOooOOOOOOOOooOkVV", "VvkOOOkOOOOOOkOOOkvV", "VvkOOkykOOOOkykOOkvV", "VVkOkyyykOOkyyykOkVV", ".VkQkkkkkOOkkkkkQkV.", "..kQOOOOOkkOOOOOQk..", "..kQOOOOkyykOOOOQk..", "..kQkkOOkkkkOOkkQk..", "..kQkyykyyyykyykQk..", "...kQkkyyyyyykkQk...", "....kQQkkkkkkQQk....", ".....kkkkkkkkkk.....", "..s..............s.."];
/** 1.1.2 "God": a radiant golden sun with a glowing core, a crown, a halo and great white wings */
const GOD = ((): string[] => {
  const m: string[][] = Array.from({ length: 20 }, () => Array(20).fill('.'));
  const cx = 9.5, cy = 11.5;
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) { // rays
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d > 5.6 && d < 8.8 && Math.abs(Math.sin(a * 4)) > 0.93) m[y][x] = d < 7.2 ? 'o' : 'y';
  }
  const wl = ['v.....', 'vv....', 'vvv...', 'Vvvv..', '.Vvvv.', '..Vvvv', '.VVvvv', '..VVvv', '...VVv', '....VV'];
  for (let r = 0; r < wl.length; r++) for (let c = 0; c < 6; c++) if (wl[r][c] !== '.') { m[5 + r][c] = wl[r][c]; m[5 + r][19 - c] = wl[r][c]; }
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) { // the sun disc
    const d = Math.hypot(x - cx, y - cy);
    if (d <= 5.2) m[y][x] = d > 4.3 ? 'k' : d > 3.4 ? 'Y' : d > 2.2 ? 'y' : 's';
  }
  for (const [x, y, c] of [[9, 11, 'c'], [10, 11, 'c'], [9, 12, 'C'], [10, 12, 'C'], [9, 10, 'w'], [10, 10, 'w'], [8, 11, 'w'], [11, 12, 'w']] as const) m[y][x] = c;
  const cr = ['.y..y..y..y.', '.yy.yyyy.yy.', 'yyyyyrryyyyy', 'YYYYYYYYYYYY'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) if (cr[r][c] !== '.') m[2 + r][4 + c] = cr[r][c];
  for (let x = 6; x < 14; x++) m[0][x] = 'h'; m[1][5] = 'h'; m[1][14] = 'h'; // halo
  for (const [x, y] of [[1, 1], [18, 1], [1, 18], [18, 18]]) { m[y][x] = 'w'; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < 20 && yy >= 0 && yy < 20 && m[yy][xx] === '.') m[yy][xx] = 's'; } }
  return m.map((r) => r.join(''));
})();
const COMMON: Record<string, string> = { k: '#120c1c', w: '#ffffff', y: '#ffd84a', Y: '#b9850e', v: '#dfe7f3', V: '#9fb0c6', s: '#fff6a8' };
function grid(rank: number): string[] {
  if (rank === 7) return PUMPKIN_KING;
  if (rank === 8) return GOD;
  const W = 20, H = 20, m: string[][] = Array.from({ length: H }, () => Array(W).fill('.'));
  const half = (y: number) => (y <= 12 ? 7 : [6, 5, 4, 3, 2, 1][y - 13] ?? 0);
  for (let y = 4; y <= 18; y++) {
    const h = half(y); if (!h) continue;
    for (let x = 10 - h; x < 10 + h; x++) {
      const edge = x === 10 - h || x === 10 + h - 1 || y === 4 || (y >= 13 && (x === 10 - h || x === 10 + h - 1)) || y === 18;
      m[y][x] = edge ? 'k' : y === 5 ? 'a' : x < 10 ? (y > 14 ? 'b' : 'a') : (y > 12 ? 'c' : 'b');
    }
  }
  // the bottom tip
  m[18][9] = 'k'; m[18][10] = 'k';
  if (rank === 1) { for (const [x, y] of [[6, 7], [12, 9], [8, 12], [11, 14], [13, 6]]) m[y][x] = 'c'; }
  else {
    // gem in the middle with a light spark
    const gem: [number, number, string][] = [[9, 8, 'g'], [10, 8, 'g'], [8, 9, 'g'], [9, 9, 'w'], [10, 9, 'g'], [11, 9, 'G'], [8, 10, 'g'], [9, 10, 'g'], [10, 10, 'G'], [11, 10, 'G'], [9, 11, 'G'], [10, 11, 'G']];
    for (const [x, y, c] of gem) m[y][x] = c;
    for (const [x, y] of [[8, 8], [11, 8], [7, 9], [12, 9], [7, 10], [12, 10], [8, 11], [11, 11], [9, 12], [10, 12]]) m[y][x] = 'k';
  }
  if (rank === 2) for (const [x, y] of [[5, 6], [14, 6], [5, 12], [14, 12]]) m[y][x] = 'w'; // rivets
  if (rank >= 3) { // crown with a little gem
    const cr = ['.y...yy...y.', '.yy.yyyy.yy.', 'yyyyygGyyyyy', 'YYYYYYYYYYYY'];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) if (cr[r][c] !== '.') m[r][c + 4] = cr[r][c];
  }
  if (rank >= 4) { // feathered wings on both sides
    const wl = ['v..', 'vv.', 'vvv', 'Vvv', '.Vv', 'VVv', '.VV', '..V'];
    for (let r = 0; r < wl.length; r++) for (let c = 0; c < 3; c++) {
      if (wl[r][c] !== '.') { m[4 + r][c] = wl[r][c]; m[4 + r][19 - c] = wl[r][c]; }
    }
  }
  if (rank >= 6) { // a second gem pair on the shield and a halo of tiny stars around the crown
    for (const [x, y] of [[6, 13], [13, 13]]) { m[y][x] = 'g'; m[y + 1][x] = 'G'; }
    for (const [x, y] of [[3, 0], [16, 0], [2, 3], [17, 3]]) if (m[y][x] === '.') m[y][x] = 's';
  }
  if (rank >= 5) for (const [x, y] of [[1, 1], [18, 1], [1, 15], [18, 16]]) { // four-point sparkles
    m[y][x] = 's';
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < 20 && yy >= 0 && yy < 20 && m[yy][xx] === '.') m[yy][xx] = 'w'; }
  }
  return m.map((r) => r.join(''));
}
const urlCache = new Map<number, string>();
export function drawEmblem(g: CanvasRenderingContext2D, x: number, y: number, s: number, rank: number) {
  const pal = { ...COMMON, ...PALS[rankDef(rank).n] }, rows = grid(rankDef(rank).n), p = s / 20;
  for (let r = 0; r < 20; r++) for (let c = 0; c < 20; c++) {
    const ch = rows[r][c]; if (ch === '.') continue;
    g.fillStyle = pal[ch] ?? '#f0f';
    g.fillRect(Math.round(x + c * p), Math.round(y + r * p), Math.ceil(p), Math.ceil(p));
  }
}
export function emblemURL(rank: number): string {
  const n = rankDef(rank).n;
  let u = urlCache.get(n);
  if (!u) { const cv = document.createElement('canvas'); cv.width = cv.height = 20; drawEmblem(cv.getContext('2d')!, 0, 0, 20, n); u = cv.toDataURL(); urlCache.set(n, u); }
  return u;
}
export function emblemEl(rank: number, title: string, px = 20): HTMLImageElement {
  const im = document.createElement('img');
  im.src = emblemURL(rank); im.className = 'rankb r' + rankDef(rank).n; im.alt = title; im.title = title;
  im.width = im.height = px;
  return im;
}
