// Halloween player skins (1.0.9): two hand-made 64x64 skins sold in the shop for candies - the Vampire Count (boy, classic arms)
// and the Pumpkin Witch (girl, slim arms). Drawn in code like the developer skin; wearing one goes through the normal skin
// upload, so every other player sees it too.
import { normalizeSkin, setSkinOption, skinState, uploadSkin } from './skins';

export const HW_SKINS: Record<string, { slim: boolean }> = { skin_hw_king: { slim: false }, skin_hw_vamp: { slim: false }, skin_hw_witch: { slim: true }, skin_mousie: { slim: true }, skin_kitty: { slim: true } };
export const isHwSkin = (id: string) => Object.hasOwn(HW_SKINS, id);

function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** painter helpers bound to one canvas */
function kit(g: CanvasRenderingContext2D, seed: number) {
  const R = rng(seed);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const px = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const rect = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  /** vertical light-to-dark gradient with a little cloth noise */
  const shade = (x: number, y: number, w: number, h: number, c: string, k = 0.22, n = 8) => {
    const [r, gg, b] = hex(c);
    for (let j = 0; j < h; j++) {
      const f = 1 + k * 0.5 - (h > 1 ? (j / (h - 1)) * k : 0);
      for (let i = 0; i < w; i++) { const d = (R() - 0.5) * n; g.fillStyle = `rgb(${cl(r * f + d)},${cl(gg * f + d)},${cl(b * f + d)})`; g.fillRect(x + i, y + j, 1, 1); }
    }
  };
  const grid = (x: number, y: number, rows: string[], pal: Record<string, string>) =>
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) px(x + i, y + j, c); } });
  /** faces of a skin box (Minecraft layout): u,v = corner, w = width, h = height, d = depth */
  const box = (u: number, v: number, w: number, h: number, d: number) => ({
    top: [u + d, v, w, d], bottom: [u + d + w, v, w, d],
    right: [u, v + d, d, h], front: [u + d, v + d, w, h], left: [u + d + w, v + d, d, h], back: [u + d + w + d, v + d, w, h],
  } as Record<'top' | 'bottom' | 'right' | 'front' | 'left' | 'back', [number, number, number, number]>);
  /** paint a band of rows on all four sides of a box */
  const band = (u: number, v: number, w: number, h: number, d: number, y0: number, rows: number, c: string, k = 0.15, n = 8) => {
    const b = box(u, v, w, h, d);
    for (const f of [b.right, b.front, b.left, b.back]) shade(f[0], f[1] + y0, f[2], rows, c, k, n);
  };
  return { R, px, rect, shade, grid, box, band };
}

// ================================================================== Vampire Count (boy)
function vampire(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const { px, rect, shade, grid, box, band } = kit(g, 1031);
  const SKIN = '#ece0e3', SKIN_D = '#cdbcc6', HAIR = '#1b1a2c', HAIR_L = '#34335a';
  const COAT = '#1c1622', COAT_L = '#2e2438', RED = '#a3122a', RED_L = '#d8304a', RED_D = '#6a0a1c';
  const SHIRT = '#f1ece6', SHIRT_D = '#cfc6bd', GOLD = '#e8b84a', GOLD_D = '#a87a1e', PUMP = '#ff8a1e', PUMP_D = '#c25a0a', STEM = '#3fa14a';
  const PANTS = '#17141c', SHOE = '#0c0b10', SHOE_L = '#3a3644', SILVER = '#c9ccd6';
  // ---- head
  const H = box(0, 0, 8, 8, 8);
  shade(...H.right, SKIN, 0.1, 5); shade(...H.front, SKIN, 0.1, 5); shade(...H.left, SKIN, 0.1, 5); shade(...H.back, SKIN, 0.1, 5);
  shade(...H.top, HAIR, 0.05, 10); shade(...H.bottom, SKIN_D, 0, 4);
  // slicked-back hair with a widow's peak
  grid(8, 8, [
    'hhhhhhhh',
    'hHhhhhHh',
    'hsshhssh',
    'sbbssbbs',
    'swrssrws',
    'sssSSsss',
    'ssmmmmss',
    'ssfssfss',
  ], { h: HAIR, H: HAIR_L, b: '#2a1f2c', w: '#fff6f0', r: '#e0162e', S: SKIN_D, m: '#9a2436', M: '#5a0816', f: '#ffffff' });
  // glowing pupils
  px(10, 12, '#ff3048'); px(13, 12, '#ff3048');
  for (const [x0, fwd] of [[0, 1], [16, 0]] as const) {
    // sides: hair over the top half and the back column, sideburn near the face
    shade(x0, 8, 8, 3, HAIR, 0.05, 10);
    for (let i = 0; i < 8; i++) { const back = fwd ? i < 4 : i > 3; if (back) shade(x0 + i, 11, 1, 3, HAIR, 0.05, 10); }
    px(x0 + (fwd ? 6 : 1), 11, HAIR); px(x0 + (fwd ? 6 : 1), 12, HAIR); px(x0 + (fwd ? 7 : 0), 11, HAIR);
    px(x0 + (fwd ? 3 : 4), 13, SKIN_D); // ear shadow
  }
  shade(24, 8, 8, 6, HAIR, 0.1, 10); rect(25, 9, 1, 4, HAIR_L); rect(29, 9, 1, 4, HAIR_L);
  rect(8, 0, 8, 1, HAIR_L);
  // hat layer: the tall cape collar standing up behind the head (black outside, red rim)
  shade(56, 11, 8, 5, COAT, 0.2, 6); rect(56, 11, 8, 1, RED_L);
  shade(32, 12, 4, 4, COAT, 0.2, 6); rect(32, 12, 4, 1, RED_L); px(35, 13, RED_D);
  shade(52, 12, 4, 4, COAT, 0.2, 6); rect(52, 12, 4, 1, RED_L); px(52, 13, RED_D);
  // ---- body: black tailcoat over a red waistcoat, white shirt with a jabot and a pumpkin brooch
  const B = box(16, 16, 8, 12, 4);
  for (const f of [B.right, B.front, B.left, B.back]) shade(f[0], f[1], f[2], f[3], COAT, 0.25, 7);
  shade(...B.top, COAT_L, 0, 6); shade(...B.bottom, PANTS, 0, 4);
  rect(23, 16, 2, 4, SHIRT); // collar opening seen from above
  shade(22, 20, 4, 10, RED, 0.2, 8);
  shade(23, 20, 2, 8, SHIRT, 0.1, 6);
  grid(20, 20, [
    'cRswwsRc',
    'cRwRRwRc',
    'cRrssrRc',
    'crrppr rc'.replace(' ', ''),
    'crrPPrrc',
    'crrsgrrc',
    'crrsgrrc',
    'crrrrrrc',
    'cCrgrrCc',
    'kkkGkkkk',
    'cccppccc',
    'cccccccc',
  ], { c: COAT, C: COAT_L, R: RED_L, r: RED, s: SHIRT, w: SHIRT_D, p: PUMP, P: PUMP_D, g: GOLD_D, G: GOLD, k: '#0a080c' });
  px(23, 22, STEM); // brooch stem
  rect(23, 30, 2, 1, COAT); // tails split
  // coat tails at the back
  rect(35, 29, 2, 3, '#120e16'); rect(32, 30, 8, 1, '#0a080c'); px(34, 30, GOLD); px(37, 30, GOLD);
  // jacket layer: the cape over the back with a crimson lining at the edges, lapels in front
  const J = box(16, 32, 8, 12, 4);
  shade(...J.back, '#241a2e', 0.3, 6);
  for (let i = 0; i < 8; i += 2) rect(J.back[0] + i, J.back[1] + 1, 1, 11, '#1a1222');
  rect(J.back[0], J.back[1], 8, 1, RED_L); rect(J.back[0], J.back[1] + 11, 8, 1, RED_D);
  rect(J.back[0], J.back[1] + 1, 1, 11, RED); rect(J.back[0] + 7, J.back[1] + 1, 1, 11, RED);
  shade(J.right[0], J.right[1], 1, 12, RED_D, 0.2, 6); shade(J.left[0] + 3, J.left[1], 1, 12, RED_D, 0.2, 6);
  rect(J.front[0] + 1, J.front[1], 1, 7, RED_L); rect(J.front[0] + 6, J.front[1], 1, 7, RED_L);
  px(J.front[0] + 2, J.front[1], RED); px(J.front[0] + 5, J.front[1], RED);
  // ---- arms (classic): coat sleeves, red cuffs, shirt ruffles, pale hands with a gold ring
  const arm = (u: number, v: number, su: number, sv: number) => {
    const A = box(u, v, 4, 12, 4);
    band(u, v, 4, 12, 4, 0, 8, COAT, 0.2, 7);
    band(u, v, 4, 12, 4, 8, 1, RED, 0.1, 6);
    band(u, v, 4, 12, 4, 9, 1, SHIRT, 0.05, 6);
    band(u, v, 4, 12, 4, 10, 2, SKIN, 0.1, 5);
    shade(...A.top, COAT_L, 0, 6); shade(...A.bottom, SKIN_D, 0, 4);
    px(A.front[0] + 1, A.front[1] + 11, GOLD);
    const S = box(su, sv, 4, 12, 4);
    for (const f of [S.right, S.front, S.left, S.back]) { rect(f[0], f[1] + 8, f[2], 1, RED_L); rect(f[0], f[1] + 9, f[2], 1, '#fffaf4'); }
    rect(S.top[0], S.top[1], 4, 4, COAT_L); rect(S.top[0] + 1, S.top[1] + 1, 2, 2, COAT); // shoulder pad
    for (const f of [S.right, S.front, S.left, S.back]) rect(f[0], f[1], f[2], 1, COAT_L);
  };
  arm(40, 16, 40, 32); arm(32, 48, 48, 48);
  // ---- legs: black trousers, polished shoes with silver buckles
  const leg = (u: number, v: number, pu: number, pv: number) => {
    const L = box(u, v, 4, 12, 4);
    band(u, v, 4, 12, 4, 0, 9, PANTS, 0.2, 6);
    band(u, v, 4, 12, 4, 9, 3, SHOE, 0.1, 4);
    for (const f of [L.right, L.front, L.left, L.back]) rect(f[0], f[1] + 9, f[2], 1, SHOE_L);
    px(L.front[0] + 1, L.front[1] + 10, SILVER); px(L.front[0] + 2, L.front[1] + 10, SILVER);
    rect(L.right[0] + 1, L.right[1], 1, 9, '#2a2532'); // side stripe
    rect(L.left[0] + 2, L.left[1], 1, 9, '#2a2532');
    shade(...L.top, PANTS, 0, 4); shade(...L.bottom, SHOE, 0, 3);
    const P = box(pu, pv, 4, 12, 4);
    rect(P.front[0], P.front[1] + 9, 4, 1, '#4a4656'); // shoe shine
    void P;
  };
  leg(0, 16, 0, 32); leg(16, 48, 0, 48);
  return cv;
}

// ================================================================== Pumpkin Witch (girl, slim arms)
function witch(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const { px, rect, shade, grid, box, band } = kit(g, 777);
  const SKIN = '#f6d2b6', SKIN_D = '#e0b192', HAIR = '#e2662a', HAIR_L = '#ff9447', HAIR_D = '#a8401a';
  const DRESS = '#6b2fa6', DRESS_L = '#9455d6', DRESS_D = '#43177a', BLACK = '#1a1320', LACE = '#2c2236';
  const OR = '#ff8a1e', OR_D = '#c25a0a', OR_L = '#ffc35a', STEM = '#3fa14a', BOOT = '#1d1624', BOOT_L = '#3b3046';
  // ---- head: long ginger hair, green eyes, freckles and blush
  const H = box(0, 0, 8, 8, 8);
  for (const f of [H.right, H.front, H.left, H.back]) shade(f[0], f[1], f[2], f[3], SKIN, 0.1, 5);
  shade(...H.top, HAIR, 0.05, 12); shade(...H.bottom, SKIN_D, 0, 4);
  grid(8, 8, [
    'hhhhhhhh',
    'hHhhhhLh',
    'hhsshhsh',
    'hkkssKkh',
    'hwgssgwh',
    'hpfssfph',
    'hssmmssh',
    'hssssssh',
  ], { h: HAIR, H: HAIR_L, L: HAIR_L, s: SKIN, k: '#2a1a20', K: '#2a1a20', w: '#ffffff', g: '#2fbf5a', p: '#ff9db0', f: '#d98a62', m: '#d23a5a' });
  for (const [x0, fwd] of [[0, 1], [16, 0]] as const) {
    shade(x0, 8, 8, 8, HAIR, 0.15, 12);
    // the ear peeks out of the hair
    px(x0 + (fwd ? 5 : 2), 12, SKIN); px(x0 + (fwd ? 5 : 2), 13, SKIN_D);
    for (let j = 0; j < 8; j += 2) px(x0 + (fwd ? 1 : 6), 8 + j, HAIR_D);
  }
  shade(24, 8, 8, 8, HAIR, 0.15, 12);
  for (let i = 1; i < 8; i += 2) rect(24 + i, 10, 1, 6, HAIR_D);
  // hat layer: purple ribbon with a little pumpkin hair clip, fuller hair at the back and the sides
  const T = box(32, 0, 8, 8, 8);
  for (const f of [T.right, T.front, T.left, T.back]) rect(f[0], f[1], f[2], 1, DRESS);
  rect(T.top[0], T.top[1] + 6, 8, 1, DRESS); rect(T.top[0], T.top[1] + 7, 8, 1, DRESS_D);
  shade(T.back[0], T.back[1] + 3, 8, 5, HAIR, 0.2, 12);
  for (let i = 0; i < 8; i += 3) rect(T.back[0] + i, T.back[1] + 4, 1, 4, HAIR_D);
  shade(T.right[0], T.right[1] + 3, 5, 5, HAIR, 0.2, 12); shade(T.left[0] + 3, T.left[1] + 3, 5, 5, HAIR, 0.2, 12);
  // pumpkin clip on the front-right of the ribbon
  grid(T.front[0] + 5, T.front[1], ['ooo', 'oOo'], { o: OR, O: OR_D }); px(T.top[0] + 6, T.top[1] + 7, STEM);
  // ---- body: purple corset dress with orange lacing, black lace collar, pumpkin buckle
  const B = box(16, 16, 8, 12, 4);
  for (const f of [B.right, B.front, B.left, B.back]) shade(f[0], f[1], f[2], f[3], DRESS, 0.25, 9);
  shade(...B.top, DRESS_L, 0, 6); shade(...B.bottom, DRESS_D, 0, 5);
  rect(22, 16, 4, 2, SKIN);
  grid(20, 20, [
    'dlsssslD',
    'dLlsslLD',
    'dLoLLoLD',
    'dLLooLLD',
    'dLoLLoLD',
    'dLLooLLD',
    'dLoLLoLD',
    'dLLooLLD',
    'kkkOokkk',
    'ddddddDD',
    'DddddddD',
    'oOoOoOoO',
  ], { d: DRESS, D: DRESS_D, L: DRESS_L, l: LACE, s: SKIN, o: OR, O: OR_D, k: BLACK });
  // back: hair falling over the shoulders and a laced bodice
  shade(32, 20, 8, 5, HAIR, 0.2, 12); for (let i = 0; i < 8; i += 2) px(32 + i, 24, HAIR_D);
  for (let j = 26; j < 28; j++) { px(35, j, OR); px(36, j, OR_D); }
  rect(32, 28, 8, 1, BLACK); rect(32, 31, 8, 1, OR);
  for (const f of [B.right, B.left]) { rect(f[0], f[1] + 8, f[2], 1, BLACK); rect(f[0], f[1] + 11, f[2], 1, OR); }
  // jacket layer: flared skirt with a black lace hem, bow at the back, long hair locks
  const J = box(16, 32, 8, 12, 4);
  for (const f of [J.right, J.front, J.left, J.back]) { shade(f[0], f[1] + 9, f[2], 2, DRESS_L, 0.3, 8); rect(f[0], f[1] + 11, f[2], 1, LACE); }
  for (const f of [J.right, J.front, J.left, J.back]) for (let i = 0; i < f[2]; i += 2) px(f[0] + i, f[1] + 11, OR);
  shade(J.back[0], J.back[1], 8, 6, HAIR, 0.25, 12); for (let i = 1; i < 8; i += 2) rect(J.back[0] + i, J.back[1] + 3, 1, 3, HAIR_D);
  px(J.back[0] + 3, J.back[1] + 6, HAIR); px(J.back[0] + 4, J.back[1] + 7, HAIR_D); px(J.back[0] + 1, J.back[1] + 6, HAIR_D); px(J.back[0] + 6, J.back[1] + 6, HAIR_D);
  grid(J.back[0] + 2, J.back[1] + 8, ['DdkdD'], { d: DRESS, D: DRESS_D, k: BLACK });
  rect(J.front[0] + 1, J.front[1], 1, 2, LACE); rect(J.front[0] + 6, J.front[1], 1, 2, LACE);
  // ---- slim arms: puffy sleeves, an orange trim, black lace bell cuffs
  const arm = (u: number, v: number, su: number, sv: number) => {
    const A = box(u, v, 3, 12, 4);
    band(u, v, 3, 12, 4, 0, 6, DRESS, 0.2, 9);
    band(u, v, 3, 12, 4, 6, 1, OR, 0.05, 6);
    band(u, v, 3, 12, 4, 7, 2, LACE, 0.1, 6);
    band(u, v, 3, 12, 4, 9, 3, SKIN, 0.1, 5);
    shade(...A.top, DRESS_L, 0, 6); shade(...A.bottom, SKIN_D, 0, 4);
    px(A.front[0] + 1, A.front[1] + 10, '#7d2fd0'); // purple ring
    const S = box(su, sv, 3, 12, 4);
    for (const f of [S.right, S.front, S.left, S.back]) { shade(f[0], f[1], f[2], 3, DRESS_L, 0.3, 8); rect(f[0], f[1] + 3, f[2], 1, DRESS_D); }
    shade(S.top[0], S.top[1], 3, 4, DRESS_L, 0, 6);
    for (const f of [S.right, S.front, S.left, S.back]) { rect(f[0], f[1] + 7, f[2], 1, OR_L); rect(f[0], f[1] + 8, f[2], 1, BLACK); for (let i = 0; i < f[2]; i += 2) px(f[0] + i, f[1] + 9, LACE); }
  };
  arm(40, 16, 40, 32); arm(32, 48, 48, 48);
  // ---- legs: the skirt, orange/black striped stockings, buckled boots
  const leg = (u: number, v: number) => {
    const L = box(u, v, 4, 12, 4);
    band(u, v, 4, 12, 4, 0, 4, DRESS, 0.2, 9);
    band(u, v, 4, 12, 4, 4, 1, OR, 0.05, 6);
    for (let j = 5; j < 9; j++) band(u, v, 4, 12, 4, j, 1, j % 2 ? '#1c1424' : OR, 0, 5);
    band(u, v, 4, 12, 4, 9, 3, BOOT, 0.1, 5);
    for (const f of [L.right, L.front, L.left, L.back]) rect(f[0], f[1] + 9, f[2], 1, BOOT_L);
    px(L.front[0] + 1, L.front[1] + 10, OR_L); px(L.front[0] + 2, L.front[1] + 10, OR_L);
    shade(...L.top, DRESS_D, 0, 5); shade(...L.bottom, BOOT, 0, 3);
  };
  leg(0, 16); leg(16, 48);
  // pants layer: the skirt sticks out over the legs, laced boot tops
  for (const [pu, pv] of [[0, 32], [0, 48]] as const) {
    const P = box(pu, pv, 4, 12, 4);
    for (const f of [P.right, P.front, P.left, P.back]) { shade(f[0], f[1], f[2], 3, DRESS_L, 0.3, 8); rect(f[0], f[1] + 3, f[2], 1, LACE); for (let i = 1; i < f[2]; i += 2) px(f[0] + i, f[1] + 3, OR); }
    for (const f of [P.right, P.front, P.left, P.back]) rect(f[0], f[1] + 9, f[2], 1, BOOT_L);
  }
  return cv;
}

// ================================================================== 1.1.0: Esassurar Kolenius II - the rarest, most expensive skin
// An ancient pumpkin king: long silver hair and beard, glowing amber eyes, a golden crown with an orange "pumpkin fire" gem
// and violet stones, a midnight-purple royal robe with an ermine mantle, a crimson sash, a glowing amulet and a black cape
// with a golden pumpkin sigil.
function king(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const { px, rect, shade, grid, box, band } = kit(g, 2026);
  const SKIN = '#c9b8d8', SKIN_D = '#9f8cb6', HAIR = '#eef1fa', HAIR_D = '#a9b0c9', HAIR_S = '#c8cee0';
  const EYE = '#ffae1a', EYE_L = '#fff4a8', BROW = '#8a8fa8', MOUTH = '#6a4a6e';
  const GOLD = '#f2c040', GOLD_L = '#fff0a0', GOLD_D = '#a8741a', ORG = '#ff6a00', ORG_L = '#ffb347', VIO = '#b44cff', VIO_D = '#6a1fb0', GRN = '#3dffa0';
  const ROBE = '#2c1744', ROBE_L = '#4a2870', ROBE_D = '#170b26', RED = '#b0142f', RED_L = '#e03050';
  const ERM = '#f6f2ff', ERM_D = '#d8d0ea', FLK = '#141018', CAPE = '#140a20', CAPE_L = '#24123a';
  const PANTS = '#1b1226', BOOT = '#0e0a14', BOOT_L = '#2e2440', GLOVE = '#16101e';
  const pal = { h: HAIR, H: HAIR_D, S: HAIR_S, s: SKIN, d: SKIN_D, b: BROW, o: EYE, O: EYE_L, m: MOUTH,
    G: GOLD, Y: GOLD_L, g: GOLD_D, R: ORG, r: ORG_L, p: VIO, P: VIO_D, n: GRN, E: ERM, e: FLK, F: ERM_D,
    v: ROBE, V: ROBE_L, w: ROBE_D, c: RED, C: RED_L, k: CAPE, K: CAPE_L } as Record<string, string>;
  // ---- head: ashen face, glowing amber eyes, long silver hair and a beard
  const H = box(0, 0, 8, 8, 8);
  for (const f of [H.right, H.front, H.left, H.back]) shade(f[0], f[1], f[2], f[3], SKIN, 0.1, 4);
  shade(...H.top, HAIR, 0.05, 8); shade(...H.bottom, HAIR_D, 0, 4);
  grid(8, 8, [
    'hhhhhhhh',
    'hSssssSh',
    'hbbssbbh',
    'hoOssOoh',
    'hsssdssh',
    'hSsddsSh',
    'hsmmmmsh',
    'HhhhhhhH',
  ], pal);
  for (const [x0, fwd] of [[0, 1], [16, 0]] as const) {
    shade(x0, 8, 8, 8, HAIR, 0.18, 9);
    for (let j = 1; j < 8; j += 2) px(x0 + (fwd ? 2 : 5), 8 + j, HAIR_D);
    px(x0 + (fwd ? 6 : 1), 11, SKIN); px(x0 + (fwd ? 6 : 1), 12, SKIN_D);
    rect(x0 + (fwd ? 7 : 0), 13, 1, 3, HAIR_S);
  }
  shade(24, 8, 8, 8, HAIR, 0.18, 9); for (let i = 1; i < 8; i += 2) rect(24 + i, 10, 1, 6, HAIR_D);
  // hat layer: the crown (spikes with gems), long hair falling at the back and the sides
  const T = box(32, 0, 8, 8, 8);
  grid(T.front[0], T.front[1], ['Y.GRRG.Y', 'GpGRrGpG', 'gGgGGgGg'], pal);
  grid(T.back[0], T.back[1], ['G.Y..Y.G', 'GnGpPGnG', 'gGgGGgGg'], pal);
  grid(T.right[0], T.right[1], ['G..Y..G.', 'GGpGGpGG', 'gGgggGgg'], pal);
  grid(T.left[0], T.left[1], ['.G..Y..G', 'GGpGGpGG', 'ggGgggGg'], pal);
  for (let i = 0; i < 8; i++) { px(T.top[0] + i, T.top[1], GOLD_D); px(T.top[0] + i, T.top[1] + 7, GOLD_D); px(T.top[0], T.top[1] + i, GOLD_D); px(T.top[0] + 7, T.top[1] + i, GOLD_D); }
  shade(T.back[0], T.back[1] + 3, 8, 5, HAIR, 0.22, 9); for (let i = 0; i < 8; i += 2) rect(T.back[0] + i, T.back[1] + 4, 1, 4, HAIR_D);
  shade(T.right[0], T.right[1] + 4, 3, 4, HAIR, 0.2, 9); shade(T.left[0] + 5, T.left[1] + 4, 3, 4, HAIR, 0.2, 9);
  grid(T.front[0], T.front[1] + 6, ['S......S', 'ShhhhhhS'], pal); // the long beard sticks out a little
  // ---- body: royal robe, ermine collar, amulet, sash, golden belt
  const B = box(16, 16, 8, 12, 4);
  for (const f of [B.right, B.left, B.back]) { shade(f[0], f[1], f[2], f[3], ROBE, 0.25, 7); rect(f[0], f[1] + 7, f[2], 1, GOLD); rect(f[0], f[1] + 11, f[2], 1, GOLD_D); }
  shade(...B.top, ERM, 0, 4); shade(...B.bottom, ROBE_D, 0, 4);
  shade(20, 20, 8, 12, ROBE, 0.25, 7);
  grid(20, 20, [
    'EeEFFEeE',
    'EFgssgFE',
    'vVgYYgVc',
    'vVGRrGcC',
    'vVgRRcCv',
    'vVvgcCVv',
    'vVvcCvVv',
    'GGcCGYGG',
    'vVvGYvVv',
    'vVvGYvVv',
    'wVvGYvVw',
    'gGgGYgGg',
  ], pal);
  for (const f of [B.right, B.left, B.back]) { for (let i = 0; i < f[2]; i++) px(f[0] + i, f[1], i % 3 === 1 ? FLK : ERM); }
  // jacket layer: ermine mantle over the shoulders and the black cape with a golden pumpkin sigil
  const J = box(16, 32, 8, 12, 4);
  for (const f of [J.right, J.front, J.left, J.back]) for (let i = 0; i < f[2]; i++) { px(f[0] + i, f[1], (i + f[0]) % 3 === 0 ? FLK : ERM); px(f[0] + i, f[1] + 1, (i + f[0]) % 4 === 1 ? FLK : ERM_D); }
  shade(J.back[0], J.back[1] + 2, 8, 10, CAPE, 0.2, 6);
  rect(J.back[0], J.back[1] + 2, 1, 10, GOLD_D); rect(J.back[0] + 7, J.back[1] + 2, 1, 10, GOLD_D); rect(J.back[0], J.back[1] + 11, 8, 1, GOLD);
  grid(J.back[0] + 1, J.back[1] + 4, ['...n..', '.GYYG.', 'GYrRYG', 'GRYYRG', '.GRRG.'], pal);
  for (const f of [J.right, J.left]) { shade(f[0] + (f === J.right ? 3 : 0), f[1] + 2, 1, 10, CAPE_L, 0.2, 6); }
  // ---- arms: robe sleeves, golden cuffs, black gloves with rings; ermine pauldrons on the sleeve layer
  const arm = (u: number, v: number, su: number, sv: number, gem: string) => {
    const A = box(u, v, 4, 12, 4);
    band(u, v, 4, 12, 4, 0, 8, ROBE, 0.22, 7);
    band(u, v, 4, 12, 4, 8, 1, GOLD, 0.05, 5);
    band(u, v, 4, 12, 4, 9, 3, GLOVE, 0.1, 4);
    shade(...A.top, ERM, 0, 4); shade(...A.bottom, GLOVE, 0, 3);
    rect(A.front[0] + 1, A.front[1] + 4, 2, 1, ROBE_L);
    px(A.front[0] + 1, A.front[1] + 10, GOLD); px(A.front[0] + 2, A.front[1] + 10, gem);
    const S = box(su, sv, 4, 12, 4);
    for (const f of [S.right, S.front, S.left, S.back]) {
      for (let i = 0; i < f[2]; i++) { px(f[0] + i, f[1], (i + f[0]) % 3 === 0 ? FLK : ERM); px(f[0] + i, f[1] + 1, (i + f[0]) % 4 === 2 ? FLK : ERM_D); px(f[0] + i, f[1] + 2, GOLD_D); }
      rect(f[0], f[1] + 8, f[2], 1, GOLD_L);
    }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) px(S.top[0] + i, S.top[1] + j, (i + j) % 3 === 0 ? FLK : ERM);
  };
  arm(40, 16, 40, 32, ORG); arm(32, 48, 48, 48, VIO);
  // ---- legs: dark trousers with golden stripes, tall boots with buckles; the robe hangs over them (pants layer)
  const leg = (u: number, v: number) => {
    const L = box(u, v, 4, 12, 4);
    band(u, v, 4, 12, 4, 0, 8, PANTS, 0.2, 6);
    band(u, v, 4, 12, 4, 8, 4, BOOT, 0.1, 4);
    for (const f of [L.right, L.front, L.left, L.back]) rect(f[0], f[1] + 8, f[2], 1, BOOT_L);
    rect(L.right[0] + 1, L.right[1], 1, 8, GOLD_D); rect(L.left[0] + 2, L.left[1], 1, 8, GOLD_D);
    px(L.front[0] + 1, L.front[1] + 9, GOLD); px(L.front[0] + 2, L.front[1] + 9, GOLD); px(L.front[0] + 1, L.front[1] + 10, ORG); px(L.front[0] + 2, L.front[1] + 10, GOLD);
    shade(...L.top, ROBE_D, 0, 4); shade(...L.bottom, BOOT, 0, 3);
  };
  leg(0, 16); leg(16, 48);
  for (const [pu, pv] of [[0, 32], [0, 48]] as const) {
    const P = box(pu, pv, 4, 12, 4);
    for (const f of [P.right, P.front, P.left, P.back]) { shade(f[0], f[1], f[2], 3, ROBE_L, 0.3, 7); rect(f[0], f[1] + 3, f[2], 1, GOLD); for (let i = 0; i < f[2]; i += 2) px(f[0] + i, f[1] + 3, GOLD_L); }
    for (const f of [P.right, P.front, P.left, P.back]) rect(f[0], f[1] + 8, f[2], 1, GOLD_D);
  }
  return cv;
}

// ================================================================== 1.1.1: hoodie girls - Mousie (grey mouse hoodie) and Kitty (black cat hoodie)
interface HoodCfg {
  seed: number; skin: string; skinD: string; hair: string; hairL: string; hairD: string; eye: string;
  hood: string; hoodL: string; hoodD: string; ear: string; print: (grid: (x: number, y: number, r: string[], p: Record<string, string>) => void) => void;
  skirt: string; skirtD: string; sock: string; sock2: string; shoe: string; shoeL: string; cat: boolean;
}
function hoodieGirl(o: HoodCfg): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const { px, rect, shade, grid, box, band } = kit(g, o.seed);
  // ---- head: long shiny hair, big eyes with a sparkle, blush
  const H = box(0, 0, 8, 8, 8);
  for (const f of [H.right, H.front, H.left, H.back]) shade(f[0], f[1], f[2], f[3], o.skin, 0.1, 4);
  shade(...H.top, o.hair, 0.05, 10); shade(...H.bottom, o.skinD, 0, 4);
  grid(8, 8, [
    'hhhhhhhh',
    'hLhhhLhh',
    'hhhsshhh',
    'hkkssKkh',
    'hwessewh',
    'hpssssph',
    'hssmmssh',
    'hssssssh',
  ], { h: o.hair, L: o.hairL, s: o.skin, k: '#1d1420', K: '#1d1420', w: '#ffffff', e: o.eye, p: '#ff9db8', m: '#e0607e' });
  px(10, 11, '#ffffff'); px(13, 11, '#ffffff'); // big eyes: two pixels tall with a sparkle on top
  for (const x0 of [0, 16]) { shade(x0, 8, 8, 8, o.hair, 0.12, 10); for (let j = 0; j < 8; j += 2) px(x0 + 3, 8 + j, o.hairL); for (let j = 1; j < 8; j += 3) px(x0 + 6, 8 + j, o.hairD); }
  shade(24, 8, 8, 8, o.hair, 0.15, 10); for (let i = 1; i < 8; i += 2) rect(24 + i, 9, 1, 7, o.hairD); for (let i = 0; i < 8; i += 3) rect(24 + i, 8, 1, 4, o.hairL);
  // ---- hat layer: the hood with ears (pink inside) around the face, hair spilling out at the front
  const T = box(32, 0, 8, 8, 8);
  shade(...T.top, o.hood, 0.08, 6);
  for (const f of [T.right, T.left, T.back]) shade(f[0], f[1], f[2], f[3], o.hood, 0.18, 7);
  rect(T.front[0], T.front[1], 8, 1, o.hoodD); px(T.front[0], T.front[1] + 1, o.hoodD); px(T.front[0] + 7, T.front[1] + 1, o.hoodD);
  for (let j = 1; j < 8; j++) { px(T.front[0], T.front[1] + j, o.hood); px(T.front[0] + 7, T.front[1] + j, o.hood); }
  // hair locks peeking out of the hood
  for (const x of [1, 6]) for (let j = 2; j < 8; j++) px(T.front[0] + x, T.front[1] + j, j % 3 ? o.hair : o.hairL);
  // ears: on the top corners (seen from the front and the sides)
  if (o.cat) {
    grid(T.top[0], T.top[1], ['oo....oo', 'oi....io', '........'], { o: o.hoodD, i: o.ear });
    for (const f of [T.right, T.left]) grid(f[0] + 1, f[1], ['oiio', '.oo.'], { o: o.hoodD, i: o.ear });
    grid(T.front[0], T.front[1], ['oio..oio'], { o: o.hoodD, i: o.ear });
  } else {
    grid(T.top[0], T.top[1], ['ooo..ooo', 'oio..oio', 'ooo..ooo'], { o: o.hoodD, i: o.ear });
    for (const f of [T.right, T.left]) grid(f[0] + 1, f[1], ['.oo.', 'oiio', 'oiio', '.oo.'], { o: o.hoodD, i: o.ear });
    grid(T.front[0], T.front[1], ['oio..oio'], { o: o.hoodD, i: o.ear });
  }
  // ---- body: the hoodie with a front pocket, strings and the animal print
  const B = box(16, 16, 8, 12, 4);
  for (const f of [B.right, B.front, B.left, B.back]) shade(f[0], f[1], f[2], f[3], o.hood, 0.2, 7);
  shade(...B.top, o.hoodL, 0, 5); shade(...B.bottom, o.hoodD, 0, 5);
  px(22, 20, '#f2f2f2'); px(25, 20, '#f2f2f2'); px(22, 21, '#f2f2f2'); px(25, 21, '#f2f2f2'); // hood strings
  o.print(grid);
  rect(21, 28, 6, 1, o.hoodD); rect(20, 29, 1, 2, o.hoodD); rect(27, 29, 1, 2, o.hoodD); // pocket
  rect(20, 31, 8, 1, o.hoodD); rect(32, 31, 8, 1, o.hoodD); rect(16, 31, 4, 1, o.hoodD); rect(28, 31, 4, 1, o.hoodD);
  // the hood hanging on the back + long hair over it
  const J = box(16, 32, 8, 12, 4);
  shade(J.back[0], J.back[1], 8, 7, o.hair, 0.25, 10);
  for (let i = 0; i < 8; i += 2) rect(J.back[0] + i, J.back[1] + 2, 1, 5, o.hairD);
  for (let i = 1; i < 8; i += 3) rect(J.back[0] + i, J.back[1], 1, 4, o.hairL);
  px(J.back[0] + 1, J.back[1] + 7, o.hair); px(J.back[0] + 3, J.back[1] + 8, o.hairD); px(J.back[0] + 5, J.back[1] + 7, o.hair); px(J.back[0] + 6, J.back[1] + 8, o.hairD);
  // hair locks over the shoulders at the front
  for (const x of [0, 7]) for (let j = 0; j < 6; j++) px(J.front[0] + x, J.front[1] + j, j % 2 ? o.hairL : o.hair);
  px(J.front[0] + 1, J.front[1], o.hair); px(J.front[0] + 6, J.front[1], o.hair);
  // ---- slim arms: hoodie sleeves with cuffs
  const arm = (u: number, v: number, su: number, sv: number) => {
    const A = box(u, v, 3, 12, 4);
    band(u, v, 3, 12, 4, 0, 9, o.hood, 0.2, 7);
    band(u, v, 3, 12, 4, 9, 1, o.hoodD, 0.05, 4);
    band(u, v, 3, 12, 4, 10, 2, o.skin, 0.1, 4);
    shade(...A.top, o.hoodL, 0, 5); shade(...A.bottom, o.skinD, 0, 3);
    const S = box(su, sv, 3, 12, 4);
    for (const f of [S.right, S.front, S.left, S.back]) { rect(f[0], f[1] + 8, f[2], 1, o.hoodL); rect(f[0], f[1] + 9, f[2], 1, o.ear); }
  };
  arm(40, 16, 40, 32); arm(32, 48, 48, 48);
  // ---- legs: a pleated skirt, long striped socks, cute shoes
  const leg = (u: number, v: number) => {
    const L = box(u, v, 4, 12, 4);
    band(u, v, 4, 12, 4, 0, 3, o.skirt, 0.2, 7);
    for (const f of [L.right, L.front, L.left, L.back]) for (let i = 0; i < f[2]; i += 2) px(f[0] + i, f[1] + 2, o.skirtD);
    band(u, v, 4, 12, 4, 3, 1, o.skin, 0.05, 3);
    for (let j = 4; j < 10; j++) band(u, v, 4, 12, 4, j, 1, j % 2 ? o.sock2 : o.sock, 0, 3);
    band(u, v, 4, 12, 4, 10, 2, o.shoe, 0.1, 4);
    for (const f of [L.right, L.front, L.left, L.back]) rect(f[0], f[1] + 10, f[2], 1, o.shoeL);
    shade(...L.top, o.skirtD, 0, 4); shade(...L.bottom, o.shoe, 0, 3);
  };
  leg(0, 16); leg(16, 48);
  for (const [pu, pv] of [[0, 32], [0, 48]] as const) {
    const P = box(pu, pv, 4, 12, 4);
    for (const f of [P.right, P.front, P.left, P.back]) { shade(f[0], f[1], f[2], 3, o.skirt, 0.3, 7); for (let i = 1; i < f[2]; i += 2) px(f[0] + i, f[1] + 2, o.skirtD); }
  }
  return cv;
}
function mousie(): HTMLCanvasElement {
  return hoodieGirl({
    seed: 4242, skin: '#f8dcc6', skinD: '#e4b89c', hair: '#e7b75e', hairL: '#ffd98a', hairD: '#b9853a', eye: '#3a8de0',
    hood: '#a3a8b6', hoodL: '#c6cad6', hoodD: '#6f7484', ear: '#ffa3c4', cat: false,
    print: (grid) => grid(21, 22, ['.oo..oo.', 'oiio.iio', '.oowwoo.', '..wkkw..', '..wwpw..', '...ww...'], { o: '#6f7484', i: '#ffa3c4', w: '#eef0f5', k: '#1d1420', p: '#ff7aa8' }),
    skirt: '#ff8fbf', skirtD: '#d8608f', sock: '#ffffff', sock2: '#ffc0d8', shoe: '#ffffff', shoeL: '#ff8fbf',
  });
}
function kitty(): HTMLCanvasElement {
  return hoodieGirl({
    seed: 9191, skin: '#fbe2d2', skinD: '#e8bca6', hair: '#f49ac9', hairL: '#ffc9e4', hairD: '#c8649c', eye: '#9b5cff',
    hood: '#2a2533', hoodL: '#433b52', hoodD: '#16131c', ear: '#ff9fc6', cat: true,
    print: (grid) => grid(20, 21, ['o......o', 'oo....oo', 'oooooooo', 'oyyooyyo', 'oykooyko', 'oooppooo', 'w.oooo.w', '.w....w.'], { o: '#3c3448', y: '#ffd84a', k: '#16131c', p: '#ff8fbf', w: '#d8d2e6' }),
    skirt: '#3b3346', skirtD: '#221d2a', sock: '#ffffff', sock2: '#2a2533', shoe: '#1b1722', shoeL: '#ff8fbf',
  });
}

const cvCache = new Map<string, HTMLCanvasElement>();
export function hwSkinCanvas(id: string): HTMLCanvasElement {
  let c = cvCache.get(id);
  if (!c) cvCache.set(id, (c = id === 'skin_hw_witch' ? witch() : id === 'skin_hw_king' ? king() : id === 'skin_mousie' ? mousie() : id === 'skin_kitty' ? kitty() : vampire()));
  return c;
}

const WORN_KEY = 'cubemoor.hwskin';
/** put the skin on (normal skin upload + the arm model); returns an error key or null */
export async function wearHwSkin(id: string): Promise<string | null> {
  const blob = await new Promise<Blob | null>((res) => hwSkinCanvas(id).toBlob(res, 'image/png'));
  if (!blob) return 'skin.errType';
  const err = await uploadSkin(new File([blob], id + '.png', { type: 'image/png' }));
  if (err) return err;
  setSkinOption('model', HW_SKINS[id]?.slim ? 'slim' : 'classic');
  try { localStorage.setItem(WORN_KEY, JSON.stringify({ id, img: skinState().img })); } catch { /* */ }
  return null;
}
/** the Halloween skin I am wearing right now (null = another skin) */
export function wornHwSkin(): string | null {
  try {
    const o = JSON.parse(localStorage.getItem(WORN_KEY) ?? 'null');
    const st = skinState();
    if (o && isHwSkin(o.id) && st.useOwn && st.img && st.img === o.img) return o.id;
  } catch { /* */ }
  return null;
}

/** shop card: the skin from the front and from the back */
export function drawHwSkinIcon(id: string, cv: HTMLCanvasElement) {
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const src = normalizeSkin(hwSkinCanvas(id))?.cv ?? hwSkinCanvas(id);
  const slim = !!HW_SKINS[id]?.slim, aw = slim ? 3 : 4;
  const s = Math.max(1, Math.floor(cv.height / 34));
  const gl = g.createRadialGradient(cv.width / 2, cv.height / 2, 4, cv.width / 2, cv.height / 2, cv.width / 2);
  gl.addColorStop(0, id === 'skin_mousie' ? 'rgba(255,160,200,0.55)' : id === 'skin_kitty' ? 'rgba(200,120,255,0.55)' : id === 'skin_hw_witch' ? 'rgba(170,90,255,0.55)' : id === 'skin_hw_king' ? 'rgba(255,190,60,0.7)' : 'rgba(255,60,80,0.5)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gl; g.fillRect(0, 0, cv.width, cv.height);
  const part = (sx: number, sy: number, w: number, h: number, dx: number, dy: number) => g.drawImage(src, sx, sy, w, h, dx, dy, w * s, h * s);
  const fig = (ox: number, back: boolean) => {
    const oy = Math.round((cv.height - 32 * s) / 2);
    const x = (n: number) => ox + n * s;
    if (!back) {
      part(8, 8, 8, 8, x(aw), oy); part(20, 20, 8, 12, x(aw), oy + 8 * s);
      part(44, 20, aw, 12, x(0), oy + 8 * s); part(36, 52, aw, 12, x(aw + 8), oy + 8 * s);
      part(4, 20, 4, 12, x(aw), oy + 20 * s); part(20, 52, 4, 12, x(aw + 4), oy + 20 * s);
      part(40, 8, 8, 8, x(aw), oy); part(20, 36, 8, 12, x(aw), oy + 8 * s);
      part(44, 36, aw, 12, x(0), oy + 8 * s); part(52, 52, aw, 12, x(aw + 8), oy + 8 * s);
      part(4, 36, 4, 12, x(aw), oy + 20 * s); part(4, 52, 4, 12, x(aw + 4), oy + 20 * s);
    } else {
      part(24, 8, 8, 8, x(aw), oy); part(32, 20, 8, 12, x(aw), oy + 8 * s);
      part(slim ? 43 : 44, 52, aw, 12, x(0), oy + 8 * s); part(slim ? 51 : 52, 20, aw, 12, x(aw + 8), oy + 8 * s);
      part(28, 52, 4, 12, x(aw), oy + 20 * s); part(12, 20, 4, 12, x(aw + 4), oy + 20 * s);
      part(56, 8, 8, 8, x(aw), oy); part(32, 36, 8, 12, x(aw), oy + 8 * s);
      part(slim ? 59 : 60, 52, aw, 12, x(0), oy + 8 * s); part(slim ? 51 : 52, 36, aw, 12, x(aw + 8), oy + 8 * s);
      part(12, 52, 4, 12, x(aw), oy + 20 * s); part(12, 36, 4, 12, x(aw + 4), oy + 20 * s);
    }
  };
  const fw = (8 + aw * 2) * s, gap = 8;
  const x0 = Math.round((cv.width - fw * 2 - gap) / 2);
  fig(x0, false); fig(x0 + fw + gap, true);
}
