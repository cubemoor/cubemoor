// 1.1.2: cases (loot boxes) in the shop. The same tables live in game/src/casedata.ts (the client draws the reel from them).
// A drop: m = murites, c = candies, i = a shop item (an owned duplicate gives back half of its price in murites).
// r = rarity colour on the reel: 0 blue, 1 purple, 2 pink, 3 red, 4 gold, 5 rainbow (God rank).
// k = 'r': an account rank n (if yours is already that high: RANK_DUP murites instead).
export type Drop = { k: 'm' | 'c' | 'i' | 'r'; n?: number; id?: string; w: number; r: number };
export const CASES: Record<string, { price: number; drops: Drop[] }> = {
  case_c: { price: 99, drops: [
    { k: 'm', n: 30, w: 30, r: 0 }, { k: 'm', n: 60, w: 25, r: 0 }, { k: 'm', n: 100, w: 15, r: 1 }, { k: 'm', n: 250, w: 4, r: 2 }, { k: 'm', n: 500, w: 1, r: 3 },
    { k: 'c', n: 150, w: 10, r: 0 }, { k: 'c', n: 400, w: 4, r: 1 },
    { k: 'i', id: 'fireflies', w: 2, r: 0 }, { k: 'i', id: 'wreath_flowers', w: 2, r: 0 }, { k: 'i', id: 'ears_kitty', w: 2, r: 1 }, { k: 'i', id: 'feet_stars', w: 2, r: 1 },
    { k: 'i', id: 'halo_sun', w: 1, r: 2 }, { k: 'i', id: 'wings_aurora', w: 1, r: 2 }, { k: 'i', id: 'nick_frost', w: 1, r: 3 },
  ] },
  case_m: { price: 399, drops: [
    { k: 'm', n: 150, w: 30, r: 0 }, { k: 'm', n: 300, w: 22, r: 1 }, { k: 'm', n: 500, w: 12, r: 1 }, { k: 'm', n: 1000, w: 4, r: 3 }, { k: 'm', n: 2500, w: 1, r: 4 },
    { k: 'c', n: 600, w: 10, r: 0 }, { k: 'c', n: 1500, w: 4, r: 2 },
    { k: 'i', id: 'nick_rainbow', w: 2, r: 1 }, { k: 'i', id: 'emo_headspin', w: 2, r: 1 }, { k: 'i', id: 'ring_fire', w: 2, r: 1 }, { k: 'i', id: 'emo_ascend', w: 2, r: 2 },
    { k: 'i', id: 'mbg_aurora', w: 2, r: 2 }, { k: 'i', id: 'hair_long', w: 2, r: 2 }, { k: 'i', id: 'tiara_rose', w: 2, r: 2 }, { k: 'i', id: 'outfit_bear', w: 2, r: 3 },
    { k: 'i', id: 'skin_mousie', w: 1, r: 3 },
  ] },
  case_l: { price: 1299, drops: [
    { k: 'm', n: 500, w: 60, r: 0 }, { k: 'm', n: 1000, w: 44, r: 1 }, { k: 'm', n: 2000, w: 20, r: 2 }, { k: 'm', n: 5000, w: 6, r: 3 }, { k: 'm', n: 15000, w: 1, r: 4 },
    { k: 'c', n: 2000, w: 20, r: 1 }, { k: 'c', n: 6000, w: 8, r: 2 },
    { k: 'i', id: 'outfit_kitty', w: 10, r: 1 }, { k: 'i', id: 'outfit_dress', w: 8, r: 2 }, { k: 'i', id: 'skin_kitty', w: 8, r: 2 },
    { k: 'i', id: 'wings_phoenix', w: 6, r: 3 }, { k: 'i', id: 'pet_dragon', w: 6, r: 3 }, { k: 'i', id: 'emo_ultra', w: 3, r: 4 },
  ] },
  // 1.1.2: Super Legend - the only case with ranks, even God (0.5%)
  case_s: { price: 4999, drops: [
    { k: 'm', n: 1500, w: 70, r: 0 }, { k: 'm', n: 3000, w: 50, r: 1 }, { k: 'm', n: 6000, w: 20, r: 2 }, { k: 'm', n: 20000, w: 4, r: 3 }, { k: 'm', n: 50000, w: 1, r: 4 },
    { k: 'c', n: 8000, w: 17, r: 1 }, { k: 'c', n: 20000, w: 6, r: 2 },
    { k: 'i', id: 'wings_phoenix', w: 8, r: 2 }, { k: 'i', id: 'pet_dragon', w: 8, r: 3 }, { k: 'i', id: 'emo_ultra', w: 6, r: 3 },
    { k: 'r', n: 5, w: 6, r: 3 }, { k: 'r', n: 6, w: 3, r: 4 }, { k: 'r', n: 8, w: 1, r: 5 },
  ] },
};
/** murites instead of a rank you already have */
export const RANK_DUP: Record<number, number> = { 5: 2000, 6: 5000, 8: 25000 };
/** a fair roll (crypto random) -> index in the table */
export function rollCase(drops: Drop[]): number {
  const total = drops.reduce((a, d) => a + d.w, 0);
  const u = new Uint32Array(1); crypto.getRandomValues(u);
  let x = (u[0] / 0x100000000) * total;
  for (let i = 0; i < drops.length; i++) { x -= drops[i].w; if (x < 0) return i; }
  return drops.length - 1;
}
