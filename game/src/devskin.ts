// Developer skin (1.0.8): a hand-made 64x64 skin only offered to developer accounts - emerald theme: gold glasses with
// green lenses, an open forest-green jacket with an emerald emblem, fingerless gloves, cargo pants and leather boots. Drawn in code, so it is never shipped as a file.
let cache: string | null = null;

/** deterministic noise so the skin is the same every time */
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

export function devSkinCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const R = rng(4242);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const px = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const rect = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  /** fill with a vertical light-to-dark gradient (k = how much darker at the bottom) and a little noise */
  const shade = (x: number, y: number, w: number, h: number, c: string, k = 0.25, n = 8) => {
    const [r, gg, b] = hex(c);
    for (let j = 0; j < h; j++) {
      const f = 1 + k * 0.5 - (h > 1 ? (j / (h - 1)) * k : 0);
      for (let i = 0; i < w; i++) { const d = (R() - 0.5) * n; g.fillStyle = `rgb(${clamp(r * f + d)},${clamp(gg * f + d)},${clamp(b * f + d)})`; g.fillRect(x + i, y + j, 1, 1); }
    }
  };
  const grid = (x: number, y: number, rows: string[], pal: Record<string, string>) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) px(x + i, y + j, c); } });

  // ---------------------------------------------------------------- palette: emerald / forest green with gold
  const SKIN = '#e2a881', SKIN_D = '#c48463', SKIN_L = '#efbd98';
  const HAIR = '#2a1f17', HAIR_L = '#3e2d20', TIP = '#2f9e55', TIP_L = '#5ee38a';
  const JK = '#2f7d45', JK_L = '#44a35e', JK_D = '#1f5631', JK_DD = '#163f24';
  const TEE = '#1b1f1c', GOLD = '#e8b84a', GOLD_D = '#a87a1e', GOLD_L = '#fff0a8';
  const EM = '#2fe07c', EM_L = '#b8ffd6', EM_D = '#0f8a45';
  const PANTS = '#3c4a2e', PANTS_D = '#2c3822', PANTS_L = '#4d5d3a';
  const BOOT = '#3b2a1f', BOOT_L = '#5a4230', SOLE = '#151210';
  const GLOVE = '#1d1d1f';
  const P: Record<string, string> = { g: GOLD, G: GOLD_D, y: GOLD_L, e: EM, E: EM_D, w: EM_L, k: '#101010', t: TEE, h: HAIR, H: HAIR_L, s: SKIN, S: SKIN_D, j: JK, J: JK_D, l: JK_L };

  // ================================================================ HEAD
  shade(0, 8, 32, 8, SKIN, 0.12, 6);
  shade(16, 0, 8, 8, SKIN_D, 0, 4); // chin
  // hair: top, back, sides, fringe; the ends are dyed emerald
  shade(8, 0, 8, 8, HAIR, 0, 10);
  for (const [x, y] of [[9, 1], [10, 2], [12, 1], [13, 3], [11, 5], [14, 5], [9, 6]]) px(x, y, HAIR_L);
  shade(24, 8, 8, 7, HAIR, 0.1, 10); rect(24, 15, 8, 1, HAIR_L);
  for (let x = 24; x < 32; x += 2) px(x, 14, TIP);
  shade(0, 8, 8, 3, HAIR, 0, 10); shade(16, 8, 8, 3, HAIR, 0, 10);
  rect(6, 11, 2, 2, HAIR); rect(16, 11, 2, 2, HAIR); // sideburns at the front edge
  rect(0, 11, 3, 1, HAIR); rect(21, 11, 3, 1, HAIR);
  // fringe swept to one side, green tips
  shade(8, 8, 8, 2, HAIR, 0, 10);
  grid(8, 8, ['hhhhhhhh', 'hHhhhhHh', 'e.....hE'], { h: HAIR, H: HAIR_L, e: TIP, E: TIP });
  px(13, 9, TIP); px(14, 9, TIP_L);
  for (const [x, y] of [[1, 10], [3, 10], [18, 10], [21, 10]]) px(x, y, TIP);
  // face: brows, green eyes, nose, soft smile, a bit of blush
  rect(9, 10, 2, 1, HAIR_L); rect(13, 10, 2, 1, HAIR_L);
  grid(8, 11, ['.we..ew.'], { w: '#f4f4f4', e: '#22b85e' });
  px(9, 12, SKIN_L); px(14, 12, SKIN_L);
  px(11, 12, SKIN_D); px(12, 12, SKIN_D);
  rect(11, 14, 3, 1, '#8f4c44'); px(14, 13, '#8f4c44'); // smirk
  px(9, 13, '#e8977f'); px(14, 13, '#e8977f');
  // ears with an emerald stud
  px(3, 12, SKIN_D); px(4, 12, SKIN_D); px(4, 13, EM); px(19, 12, SKIN_D); px(20, 12, SKIN_D); px(19, 13, EM);

  // ---------------------------------------------------------------- hat layer: gold glasses with emerald lenses
  const HX = 32;
  grid(HX + 8, 11, ['.GG..GG.', 'GweGGewG'], { g: GOLD, G: GOLD_D, w: EM_L, e: EM });
  px(HX + 10, 12, EM_D); px(HX + 13, 12, EM_D);
  rect(HX + 3, 11, 5, 1, GOLD_D); rect(HX + 16, 11, 5, 1, GOLD_D); // temples on both sides
  px(HX + 7, 11, GOLD); px(HX + 16, 11, GOLD);
  // a few loose strands of hair standing out over the fringe
  px(HX + 9, 8, HAIR); px(HX + 13, 8, HAIR_L); px(HX + 14, 8, TIP);

  // ================================================================ BODY: forest-green jacket open over a black tee
  // top (20,16) bottom (28,16)
  shade(20, 16, 8, 4, JK_L, 0, 8); rect(23, 16, 2, 4, TEE);
  shade(28, 16, 8, 4, JK_D, 0, 8);
  // sides (16,20) & (28,20)
  shade(16, 20, 4, 12, JK, 0.35, 8); shade(28, 20, 4, 12, JK, 0.35, 8);
  // front (20,20)
  shade(20, 20, 8, 12, JK, 0.35, 8);
  shade(22, 20, 4, 10, TEE, 0.1, 6); // the tee in the opening
  rect(22, 20, 4, 1, SKIN_D); px(22, 21, TEE); // neck
  for (let y = 20; y < 30; y++) { px(21, y, y % 2 ? GOLD : GOLD_D); px(26, y, y % 2 ? GOLD_D : GOLD); } // zippers
  rect(20, 20, 2, 2, JK_L); rect(26, 20, 2, 2, JK_L); // collar
  px(20, 22, JK_L); px(27, 22, JK_L);
  // emerald emblem on the tee: little gold-framed gem
  grid(22, 23, ['.gg.', 'gewg', 'gEeg', '.gg.'], { g: GOLD, e: EM, E: EM_D, w: EM_L });
  // chest pocket with a gold button on the jacket
  rect(26, 24, 2, 1, JK_D); px(27, 25, GOLD);
  rect(16, 24, 1, 3, JK_D); // side seam
  // belt
  rect(20, 30, 8, 1, '#4a2f1c'); rect(23, 30, 2, 1, GOLD); px(24, 30, GOLD_L);
  rect(20, 31, 8, 1, JK_D); rect(16, 30, 4, 2, JK_D); rect(28, 30, 4, 2, JK_D);
  // back (32,20): big emerald diamond with gold rays
  shade(32, 20, 8, 12, JK, 0.35, 8);
  rect(32, 20, 8, 2, JK_L); // hood lying on the shoulders
  rect(32, 22, 8, 1, JK_DD);
  grid(32, 23, ['...gg...', '..gwEg..', '.gweEEg.', '.geeEEg.', '..geEg..', '...gg...'], { g: GOLD, e: EM, E: EM_D, w: EM_L });
  px(32, 26, GOLD_D); px(39, 26, GOLD_D);
  rect(32, 30, 8, 2, JK_D); rect(35, 30, 2, 1, '#4a2f1c');
  // jacket layer (+16): raised collar, shoulder trim and the hem
  rect(20, 36, 2, 1, JK_L); rect(26, 36, 2, 1, JK_L); px(20, 37, JK); px(27, 37, JK);
  rect(32, 36, 8, 1, JK_L); // hood rim
  rect(20, 46, 2, 1, JK_D); rect(26, 46, 2, 1, JK_D);
  rect(20, 32, 2, 1, JK_L); rect(26, 32, 2, 1, JK_L); // collar top

  // ================================================================ ARMS: green sleeves, gold cuff band, fingerless gloves
  const arm = (x0: number, y0: number, left: boolean) => {
    // top (x0+4,y0) bottom (x0+8,y0); sides from y0+4: x0 (out/right), x0+4 front, x0+8 (in), x0+12 back
    shade(x0 + 4, y0, 4, 4, JK_L, 0, 8);
    shade(x0 + 8, y0, 4, 4, GLOVE, 0, 6);
    shade(x0, y0 + 4, 16, 8, JK, 0.25, 8);
    rect(x0, y0 + 4, 16, 1, JK_L); // shoulder light
    rect(x0, y0 + 7, 16, 1, JK_D); // elbow crease
    shade(x0, y0 + 12, 16, 1, JK_D, 0, 4); // cuff
    rect(x0, y0 + 13, 16, 1, left ? GOLD : JK_DD);
    if (left) { for (let x = x0; x < x0 + 16; x += 4) px(x + 1, y0 + 13, EM); px(x0 + 5, y0 + 13, EM_L); } // emerald bracelet
    shade(x0, y0 + 14, 16, 1, GLOVE, 0, 6); rect(x0 + 4, y0 + 14, 4, 1, '#2a2a2e');
    shade(x0, y0 + 15, 16, 1, SKIN, 0, 6); // fingers out of the gloves
    // gold stripe down the outside of the sleeve
    rect(left ? x0 + 8 : x0, y0 + 5, 1, 7, GOLD_D);
  };
  arm(40, 16, false); arm(32, 48, true);
  // sleeve layers: gold patch on the right shoulder, cuff rims
  grid(40, 37, ['gg', 'ge'], { g: GOLD, e: EM });
  rect(40, 44, 16, 1, JK_D); rect(48, 60, 16, 1, JK_D);

  // ================================================================ LEGS: olive cargo pants and leather boots with emerald laces
  const leg = (x0: number, y0: number, outer: number) => {
    shade(x0 + 4, y0, 4, 4, PANTS_L, 0, 6);
    shade(x0 + 8, y0, 4, 4, SOLE, 0, 4);
    shade(x0, y0 + 4, 16, 8, PANTS, 0.2, 8);
    rect(x0, y0 + 9, 16, 1, PANTS_D); // knee
    // cargo pocket on the outer side
    rect(x0 + outer, y0 + 6, 4, 3, PANTS_D); rect(x0 + outer, y0 + 6, 4, 1, PANTS_L); px(x0 + outer + 1, y0 + 7, GOLD_D);
    // boots
    shade(x0, y0 + 12, 16, 3, BOOT, 0.2, 8);
    rect(x0, y0 + 12, 16, 1, BOOT_L);
    rect(x0, y0 + 15, 16, 1, SOLE);
    px(x0 + 5, y0 + 13, EM); px(x0 + 6, y0 + 14, EM_D); // laces
    rect(x0 + 4, y0 + 12, 4, 1, BOOT_L);
  };
  leg(0, 16, 0); leg(16, 48, 8);
  // pants layer: gold-stitched knee pads
  rect(4, 41, 4, 1, PANTS_L); rect(4, 42, 4, 1, PANTS_D); px(4, 41, GOLD_D); px(7, 41, GOLD_D);
  rect(4, 57, 4, 1, PANTS_L); rect(4, 58, 4, 1, PANTS_D); px(4, 57, GOLD_D); px(7, 57, GOLD_D);
  void P;
  return cv;
}

/** PNG file of the skin (goes through the normal skin upload, so everybody sees it) */
export async function devSkinFile(): Promise<File> {
  cache ??= devSkinCanvas().toDataURL('image/png');
  const blob = await (await fetch(cache)).blob();
  return new File([blob], 'cubemoor-dev2.png', { type: 'image/png' });
}
export const devSkinURL = () => (cache ??= devSkinCanvas().toDataURL('image/png'));
