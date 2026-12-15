import { tn } from './i18n';
import { B, BLOCKS, WOOL_TILES, isMug, mugKind, isSign, isTV, isBed, isDoor, bedHead, doorTop, isLeaves, isLiquid, isLog, isTorch, type ToolKind } from './blocks';
import { T } from './tiles';

/** Item ids: < 128 are blocks, >= 128 are items. */
export const enum I {
  STICK = 128, COAL, IRON_INGOT, GOLD_INGOT, DIAMOND, CLAY_LUMP, CLAY_BRICK, APPLE, BREAD, FLINT,
  RAW_PORK, COOKED_PORK, RAW_BEEF, STEAK, RAW_CHICKEN, COOKED_CHICKEN, FEATHER, LEATHER, ROTTEN_FLESH,
  FLINT_STEEL, WHEAT, SEEDS, GUNPOWDER, BONE, ARROW, BOW, DOOR, // 147..154
  BUCKET, WATER_BUCKET, LAVA_BUCKET, // 155..157
  TOOLS = 160, // 16 tools: (tier-1)*4 + kind
  ARMOR = 180, // 16 armor pieces: material*4 + piece
  HOES = 196, // 4 hoes: wood, stone, iron, diamond
  POWER = 200, // 4 power tools (BedWars shop): pick, axe, shovel, sword — tier 5, faster and stronger than diamond
  FIREBALL = 204, // BedWars: thrown, explodes on impact
  SHEARS = 205, // cut wool (and leaves) very fast
  SIGN = 206, // places a standing / wall sign with 4 lines of text
  TV = 207, // places a TV (TikTok)
  DRINK = 208, // 1.1.2: 5 drinks (official server): cocoa, latte, lemonade, milkshake, bubble tea
  TERM = 213, // 1.1.2: places a payment terminal (B.TERM, official server)
  CHAIR = 214, SOFA, FTABLE, LAMP, DISCO, DFLOOR, // 1.1.2: furniture + the disco (place the world blocks B.CHAIR ..)
  PISTOL = 220, RIFLE, SHOTGUN, SNIPER, GRENADE, MEDKIT, // 1.1.2 Shooter (only in that mode)
  SPAWN_EGG = 226, // 1.3.1: 8 spawn eggs (pig, cow, sheep, chicken, zombie, skeleton, creeper, villager)
  XMAS_TREE = 234, // 1.3.1: places a decorated spruce
}
/** 1.1.2: furniture item -> world block (chair / sofa: + facing) */
export const FURN: Record<number, number> = { [I.CHAIR]: B.CHAIR, [I.SOFA]: B.SOFA, [I.FTABLE]: B.FTABLE, [I.LAMP]: B.LAMP, [I.DISCO]: B.DISCO, [I.DFLOOR]: B.DFLOOR };
export const isFurnItem = (id: number) => id >= I.CHAIR && id <= I.DFLOOR;

export interface ItemDef {
  name: string;
  tile: number;
  stack: number;
}

export const TIER_NAMES = ['Wooden', 'Stone', 'Iron', 'Diamond', 'Power'];
export const TIER_TILE = ['wood', 'stone', 'iron', 'diamond', 'diamond'];
export const TIER_SPEED = [2, 4, 6, 8, 22];
export const TIER_DUR = [59, 131, 250, 1561, 6000];
export const KINDS: ToolKind[] = ['pick', 'axe', 'shovel', 'sword'];
export const KIND_NAMES = ['Pickaxe', 'Axe', 'Shovel', 'Sword'];
const KIND_DMG: Record<ToolKind, number[]> = { pick: [2, 3, 4, 5, 6], axe: [3, 4, 5, 6, 8], shovel: [1, 2, 3, 4, 5], sword: [4, 5, 6, 7, 9] };

export const ARMOR_MATS = ['leather', 'iron', 'gold', 'diamond'];
export const ARMOR_MAT_NAMES = ['Leather', 'Iron', 'Golden', 'Diamond'];
export const ARMOR_PIECES = ['helmet', 'chestplate', 'leggings', 'boots'];
export const ARMOR_PIECE_NAMES = ['Cap', 'Tunic', 'Pants', 'Boots'];
const ARMOR_POINTS = [[1, 3, 2, 1], [2, 6, 5, 2], [2, 5, 3, 1], [3, 8, 6, 3]];
const ARMOR_DUR_BASE = [5, 15, 7, 33];
const ARMOR_DUR_MULT = [11, 16, 15, 13];

export interface ToolInfo { kind: ToolKind; tier: number; speed: number; damage: number; durability: number }
export interface ArmorInfo { mat: number; piece: number; points: number; durability: number }

export const toolInfo = (id: number): ToolInfo | null => {
  const power = id >= I.POWER && id < I.POWER + 4;
  if (!power && (id < I.TOOLS || id >= I.TOOLS + 16)) return null;
  const n = power ? 16 + (id - I.POWER) : id - I.TOOLS, tier = (n >> 2), kind = KINDS[n & 3];
  return { kind, tier: tier + 1, speed: TIER_SPEED[tier], damage: KIND_DMG[kind][tier], durability: TIER_DUR[tier] };
};
export const armorInfo = (id: number): ArmorInfo | null => {
  if (id < I.ARMOR || id >= I.ARMOR + 16) return null;
  const n = id - I.ARMOR, mat = n >> 2, piece = n & 3;
  return { mat, piece, points: ARMOR_POINTS[mat][piece], durability: ARMOR_DUR_BASE[mat] * ARMOR_DUR_MULT[piece] };
};
export const hoeTier = (id: number) => (id >= I.HOES && id < I.HOES + 4 ? id - I.HOES : -1);
/** hunger points restored (each drumstick = 2 points) */
export const FOOD: Record<number, number> = {
  [I.APPLE]: 4, [I.BREAD]: 5, [I.RAW_PORK]: 3, [I.COOKED_PORK]: 8, [I.RAW_BEEF]: 3, [I.STEAK]: 8,
  [I.RAW_CHICKEN]: 2, [I.COOKED_CHICKEN]: 6, [I.ROTTEN_FLESH]: 4,
};
export const maxDurability = (id: number) =>
  toolInfo(id)?.durability ?? armorInfo(id)?.durability ??
  (id === I.FLINT_STEEL ? 65 : id === I.SHEARS ? 238 : id === I.BOW ? 385 : hoeTier(id) >= 0 ? TIER_DUR[hoeTier(id)] : 0);

const ITEMS = new Map<number, ItemDef>();
const item = (id: number, name: string, tile: number, stack = 64) => ITEMS.set(id, { name, tile, stack });
item(I.STICK, 'Stick', T.i_stick); item(I.COAL, 'Coal', T.i_coal); item(I.IRON_INGOT, 'Iron Ingot', T.i_iron_ingot);
item(I.GOLD_INGOT, 'Gold Ingot', T.i_gold_ingot); item(I.DIAMOND, 'Diamond', T.i_diamond); item(I.CLAY_LUMP, 'Clay', T.i_clay_lump);
item(I.CLAY_BRICK, 'Brick', T.i_clay_brick); item(I.APPLE, 'Apple', T.i_apple); item(I.BREAD, 'Bread', T.i_bread); item(I.FLINT, 'Flint', T.i_flint);
item(I.RAW_PORK, 'Raw Porkchop', T.i_raw_pork); item(I.COOKED_PORK, 'Cooked Porkchop', T.i_cooked_pork);
item(I.RAW_BEEF, 'Raw Beef', T.i_raw_beef); item(I.STEAK, 'Steak', T.i_steak);
item(I.RAW_CHICKEN, 'Raw Chicken', T.i_raw_chicken); item(I.COOKED_CHICKEN, 'Cooked Chicken', T.i_cooked_chicken);
item(I.FEATHER, 'Feather', T.i_feather); item(I.LEATHER, 'Leather', T.i_leather); item(I.ROTTEN_FLESH, 'Rotten Flesh', T.i_rotten_flesh);
item(I.FLINT_STEEL, 'Flint and Steel', T.i_flint_steel, 1); item(I.WHEAT, 'Wheat', T.i_wheat); item(I.SEEDS, 'Wheat Seeds', T.i_seeds);
item(I.BUCKET, 'Bucket', T.i_bucket, 16); item(I.WATER_BUCKET, 'Water Bucket', T.i_bucket_water, 1); item(I.LAVA_BUCKET, 'Lava Bucket', T.i_bucket_lava, 1);
item(I.GUNPOWDER, 'Gunpowder', T.i_gunpowder); item(I.BONE, 'Bone', T.i_bone); item(I.ARROW, 'Arrow', T.i_arrow); item(I.BOW, 'Bow', T.i_bow, 1); item(I.DOOR, 'Wooden Door', T.i_door);
for (let t = 0; t < 4; t++) item(I.HOES + t, `${TIER_NAMES[t]} Hoe`, (T as any)[`i_hoe_${TIER_TILE[t]}`], 1);
for (let t = 0; t < 4; t++)
  for (let k = 0; k < 4; k++)
    item(I.TOOLS + t * 4 + k, `${TIER_NAMES[t]} ${KIND_NAMES[k]}`, (T as any)[`i_${TIER_TILE[t]}_${KINDS[k]}`], 1);
for (let k = 0; k < 4; k++) item(I.POWER + k, `Power ${KIND_NAMES[k]}`, (T as any)[`i_diamond_${KINDS[k]}`], 1);
item(I.FIREBALL, 'Fireball', T.i_coal, 16);
item(I.SHEARS, 'Shears', T.i_shears, 1);
item(I.SIGN, 'Sign', T.i_sign, 16);
item(I.TV, 'TV', T.i_tv, 16);
item(I.TERM, 'Payment Terminal', T.term_side, 16);
item(I.CHAIR, 'Chair', T.i_chair); item(I.SOFA, 'Sofa', T.i_sofa); item(I.FTABLE, 'Table', T.i_ftable);
item(I.LAMP, 'Floor Lamp', T.i_lamp); item(I.DISCO, 'Disco Ball', T.i_disco, 16); item(I.DFLOOR, 'Dance Floor', T.i_dfloor);
export const SPAWN_EGG_MOBS = ['pig', 'cow', 'sheep', 'chicken', 'zombie', 'skeleton', 'creeper', 'villager'] as const;
export type SpawnEggMob = typeof SPAWN_EGG_MOBS[number];
const MOB_EGG_NAMES = ['Pig', 'Cow', 'Sheep', 'Chicken', 'Zombie', 'Skeleton', 'Creeper', 'Villager'];
for (let k = 0; k < SPAWN_EGG_MOBS.length; k++) item(I.SPAWN_EGG + k, `${MOB_EGG_NAMES[k]} Spawn Egg`, (T as any)[`i_egg_${SPAWN_EGG_MOBS[k]}`]);
item(I.XMAS_TREE, 'Christmas Tree', T.i_xmas_tree, 16);
item(I.PISTOL, 'Pistol', T.i_pistol, 1); item(I.RIFLE, 'Assault Rifle', T.i_rifle, 1); item(I.SHOTGUN, 'Shotgun', T.i_shotgun, 1); item(I.SNIPER, 'Sniper Rifle', T.i_sniper, 1); item(I.GRENADE, 'Grenade', T.i_nade, 4); item(I.MEDKIT, 'Medkit', T.i_med, 3);
export const DRINK_NAMES = ['Hot Cocoa', 'Latte', 'Lemonade', 'Strawberry Milkshake', 'Bubble Tea'];
const DRINK_TILES = [T.i_drink_cocoa, T.i_drink_latte, T.i_drink_lemon, T.i_drink_shake, T.i_drink_boba];
for (let k = 0; k < 5; k++) item(I.DRINK + k, DRINK_NAMES[k], DRINK_TILES[k], 16);
export const isDrink = (id: number) => id >= I.DRINK && id < I.DRINK + 5;
export const isPowerTool = (id: number) => id >= I.POWER && id < I.POWER + 4;
for (let m = 0; m < 4; m++)
  for (let p = 0; p < 4; p++)
    item(I.ARMOR + m * 4 + p, `${ARMOR_MAT_NAMES[m]} ${ARMOR_PIECE_NAMES[p]}`, (T as any)[`i_${ARMOR_MATS[m]}_${ARMOR_PIECES[p]}`], 1);

export const isBlockItem = (id: number) => id > 0 && id < 128;
export const itemDef = (id: number) => ITEMS.get(id);
export const itemName = (id: number) => tn(isBlockItem(id) ? BLOCKS[id].name : ITEMS.get(id)?.name ?? '?');
export const maxStack = (id: number) => (isBlockItem(id) ? 64 : ITEMS.get(id)?.stack ?? 64);
/** flat sprite tile for non-cube icons (items and cross plants), or -1 for cube blocks */
export const spriteTile = (id: number): number => {
  if (isBed(id)) return T.i_bed;
  if (isBlockItem(id)) return BLOCKS[id].shape === 'cross' ? BLOCKS[id].tiles[2] : -1;
  return ITEMS.get(id)?.tile ?? -1;
};

// ---------------------------------------------------------------- drops
export interface Drop { id: number; count: number }
export function blockDrops(id: number, harvested: boolean, rnd: () => number = Math.random): Drop[] {
  if (id === B.BEDROCK || id === B.AIR || isLiquid(id)) return [];
  if (isTorch(id)) return [{ id: B.TORCH, count: 1 }];
  if (isSign(id)) return [{ id: I.SIGN, count: 1 }];
  if (isTV(id)) return [{ id: I.TV, count: 1 }];
  if (id === B.TERM) return [{ id: I.TERM, count: 1 }];
  if (id >= B.CHAIR && id < B.CHAIR + 4) return [{ id: I.CHAIR, count: 1 }];
  if (id >= B.SOFA && id < B.SOFA + 4) return [{ id: I.SOFA, count: 1 }];
  if (id === B.FTABLE) return [{ id: I.FTABLE, count: 1 }];
  if (id === B.LAMP) return [{ id: I.LAMP, count: 1 }];
  if (id === B.DISCO) return [{ id: I.DISCO, count: 1 }];
  if (id === B.DFLOOR) return [{ id: I.DFLOOR, count: 1 }];
  if (isMug(id)) return [{ id: I.DRINK + mugKind(id), count: 1 }];
  if (id === B.SPEAKER_ON) return [{ id: B.SPEAKER, count: 1 }];
  const info = BLOCKS[id];
  if (info.tier > 0 && !harvested) return [];
  switch (id) {
    case B.GRASS: return [{ id: B.DIRT, count: 1 }];
    case B.STONE: return [{ id: B.COBBLE, count: 1 }];
    case B.COAL: return [{ id: I.COAL, count: 1 }];
    case B.DIAMOND_ORE: return [{ id: I.DIAMOND, count: 1 }];
    case B.CLAY: return [{ id: I.CLAY_LUMP, count: 4 }];
    case B.GRAVEL: return rnd() < 0.12 ? [{ id: I.FLINT, count: 1 }] : [{ id: B.GRAVEL, count: 1 }];
    case B.FARMLAND: case B.FARMLAND_WET: return [{ id: B.DIRT, count: 1 }];
    case B.TALLGRASS: return rnd() < 0.12 ? [{ id: I.SEEDS, count: 1 }] : [];
    case B.GLASS: case B.ICE: return [];
    case B.LEAVES: case B.BIRCH_LEAVES: case B.SPRUCE_LEAVES: {
      // like Minecraft: sticks from every kind of leaves, apples from oak leaves (a bit more generous)
      const out: Drop[] = [];
      if (rnd() < 0.1) out.push({ id: I.STICK, count: 1 + (rnd() < 0.5 ? 1 : 0) });
      if (id === B.LEAVES && rnd() < 0.05) out.push({ id: I.APPLE, count: 1 });
      return out;
    }
    default:
      if (isBed(id)) return bedHead(id) ? [] : [{ id: B.BED, count: 1 }];
      if (isDoor(id)) return doorTop(id) ? [] : [{ id: I.DOOR, count: 1 }];
      if (id >= B.WHEAT && id < B.WHEAT + 8) {
        if (id < B.WHEAT + 7) return [{ id: I.SEEDS, count: 1 }];
        return [{ id: I.WHEAT, count: 1 }, { id: I.SEEDS, count: 1 + Math.floor(rnd() * 3) }];
      }
      return [{ id, count: 1 }];
  }
}

// ---------------------------------------------------------------- crafting
export interface Stack { id: number; count: number; dmg?: number }
export type Slot = Stack | null;

export interface Recipe { w: number; h: number; cells: (string | null)[]; out: Drop; shapeless?: boolean }
const RECIPES: Recipe[] = [];
const GROUPS: Record<string, (id: number) => boolean> = {
  '#log': isLog,
  '#leaves': isLeaves,
  '#wool': (id) => id >= B.WOOL && id < B.WOOL + 15,
};
/** all recipes (for the recipe book) */
export const recipeList = (): readonly Recipe[] => RECIPES;
/** does item id fit a recipe cell (number or #group)? */
export const cellMatches = (id: number, k: string) => key(id, k);
function key(id: number, k: string): boolean {
  if (k.startsWith('#')) return GROUPS[k](id);
  return id === Number(k);
}
function shaped(rows: string[], map: Record<string, number | string>, out: Drop) {
  const h = rows.length, w = rows[0].length;
  const cells: (string | null)[] = [];
  for (const r of rows) for (const c of r) cells.push(c === ' ' ? null : String(map[c]));
  RECIPES.push({ w, h, cells, out });
}
function shapeless(list: (number | string)[], out: Drop) {
  RECIPES.push({ w: list.length, h: 1, cells: list.map(String), out, shapeless: true });
}

shapeless(['#log'], { id: B.PLANKS, count: 4 });
shapeless([B.PUMPKIN, B.TORCH], { id: B.JACK_O_LANTERN, count: 1 });
shaped(['P', 'P'], { P: B.PLANKS }, { id: I.STICK, count: 4 });
shaped(['PP', 'PP'], { P: B.PLANKS }, { id: B.TABLE, count: 1 });
shaped(['PPP', 'P P', 'PPP'], { P: B.PLANKS }, { id: B.CHEST, count: 1 });
shaped(['CCC', 'C C', 'CCC'], { C: B.COBBLE }, { id: B.FURNACE, count: 1 });
shaped(['C', 'S'], { C: I.COAL, S: I.STICK }, { id: B.TORCH, count: 4 });
shaped(['SS', 'SS'], { S: B.SAND }, { id: B.SANDSTONE, count: 1 });
shaped(['BB', 'BB'], { B: I.CLAY_BRICK }, { id: B.BRICK, count: 1 });
shaped(['SS', 'SS'], { S: B.STONE }, { id: B.STONEBRICK, count: 4 });
shaped(['SGS', 'GSG', 'SGS'], { S: B.SAND, G: I.COAL }, { id: B.TNT, count: 1 });
shaped(['PPP', 'BBB', 'PPP'], { P: B.PLANKS, B: I.APPLE }, { id: B.BOOKSHELF, count: 1 }); // house recipe
for (const [ing, blk] of [[I.IRON_INGOT, B.IRON_BLOCK], [I.GOLD_INGOT, B.GOLD_BLOCK], [I.DIAMOND, B.DIAMOND_BLOCK], [I.COAL, B.COAL_BLOCK]] as const) {
  shaped(['III', 'III', 'III'], { I: ing }, { id: blk, count: 1 });
  shapeless([blk], { id: ing, count: 9 });
}
shapeless([I.IRON_INGOT, I.FLINT], { id: I.FLINT_STEEL, count: 1 });
shaped(['I I', ' I '], { I: I.IRON_INGOT }, { id: I.BUCKET, count: 1 });
shaped(['WWW'], { W: I.WHEAT }, { id: I.BREAD, count: 1 });
shaped(['WWW', 'PPP'], { W: '#wool', P: B.PLANKS }, { id: B.BED, count: 1 });
shaped(['PP', 'PP', 'PP'], { P: B.PLANKS }, { id: I.DOOR, count: 1 });
shaped(['PPP', 'PPP', ' S '], { P: B.PLANKS, S: I.STICK }, { id: I.SIGN, count: 3 });
shaped(['III', 'IGI', 'ICI'], { I: I.IRON_INGOT, G: B.GLASS, C: I.COAL }, { id: I.TV, count: 1 });
shaped(['IGI', 'IDI', 'III'], { I: I.IRON_INGOT, G: B.GLASS, D: I.GOLD_INGOT }, { id: I.TERM, count: 1 }); // 1.1.2 payment terminal
shaped(['PPP', 'PIP', 'PCP'], { P: B.PLANKS, I: I.IRON_INGOT, C: I.COAL }, { id: B.SPEAKER, count: 1 }); // 1.1.1 speaker
// 1.1.2 furniture + the disco
shaped(['P  ', 'PWP', 'S S'], { P: B.PLANKS, W: '#wool', S: I.STICK }, { id: I.CHAIR, count: 2 });
shaped(['W  ', 'WWW', 'P P'], { W: '#wool', P: B.PLANKS }, { id: I.SOFA, count: 1 });
shaped(['PPP', 'S S', 'S S'], { P: B.PLANKS, S: I.STICK }, { id: I.FTABLE, count: 1 });
shaped(['W', 'T', 'I'], { W: '#wool', T: B.TORCH, I: I.IRON_INGOT }, { id: I.LAMP, count: 1 });
shaped(['GIG', 'IDI', 'GIG'], { G: B.GLASS, I: I.IRON_INGOT, D: I.DIAMOND }, { id: I.DISCO, count: 1 });
shaped(['GWG', 'WTW', 'GWG'], { G: B.GLASS, W: '#wool', T: B.TORCH }, { id: I.DFLOOR, count: 4 });
shaped(['F', 'S', 'E'], { F: I.FLINT, S: I.STICK, E: I.FEATHER }, { id: I.ARROW, count: 4 });
shaped([' SF', 'S F', ' SF'], { S: I.STICK, F: I.FEATHER }, { id: I.BOW, count: 1 }); // house recipe (feathers instead of string)
shaped(['GSG', 'SGS', 'GSG'], { G: I.GUNPOWDER, S: B.SAND }, { id: B.TNT, count: 1 });
const TOOL_MAT = [B.PLANKS, B.COBBLE, I.IRON_INGOT, I.DIAMOND];
for (let t = 0; t < 4; t++) {
  const m = { M: TOOL_MAT[t], S: I.STICK };
  shaped(['MMM', ' S ', ' S '], m, { id: I.TOOLS + t * 4 + 0, count: 1 });
  shaped(['MM', 'MS', ' S'], m, { id: I.TOOLS + t * 4 + 1, count: 1 });
  shaped(['M', 'S', 'S'], m, { id: I.TOOLS + t * 4 + 2, count: 1 });
  shaped(['M', 'M', 'S'], m, { id: I.TOOLS + t * 4 + 3, count: 1 });
  shaped(['MM', ' S', ' S'], m, { id: I.HOES + t, count: 1 });
}
const ARM_MAT = [I.LEATHER, I.IRON_INGOT, I.GOLD_INGOT, I.DIAMOND];
for (let a = 0; a < 4; a++) {
  const m = { M: ARM_MAT[a] };
  shaped(['MMM', 'M M'], m, { id: I.ARMOR + a * 4 + 0, count: 1 });
  shaped(['M M', 'MMM', 'MMM'], m, { id: I.ARMOR + a * 4 + 1, count: 1 });
  shaped(['MMM', 'M M', 'M M'], m, { id: I.ARMOR + a * 4 + 2, count: 1 });
  shaped(['M M', 'M M'], m, { id: I.ARMOR + a * 4 + 3, count: 1 });
}

/** grid is row-major, size x size (2 or 3) */
export function matchRecipe(grid: Slot[], size: number): Drop | null {
  let minX = size, minY = size, maxX = -1, maxY = -1, n = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (grid[y * size + x]) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); n++; }
  if (n === 0) return null;
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const ids: number[] = [];
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) ids.push(grid[y * size + x]?.id ?? -1);
  for (const r of RECIPES) {
    if (r.shapeless) {
      const list = ids.filter((i) => i >= 0);
      if (list.length !== r.cells.length) continue;
      const used = new Array(list.length).fill(false);
      let ok = true;
      for (const c of r.cells) {
        const j = list.findIndex((id, k) => !used[k] && key(id, c!));
        if (j < 0) { ok = false; break; }
        used[j] = true;
      }
      if (ok) return r.out;
      continue;
    }
    if (r.w !== w || r.h !== h) continue;
    for (const mirror of [false, true]) {
      let ok = true;
      for (let y = 0; y < h && ok; y++)
        for (let x = 0; x < w; x++) {
          const c = r.cells[y * w + (mirror ? w - 1 - x : x)];
          const id = ids[y * w + x];
          if (c === null ? id !== -1 : id === -1 || !key(id, c)) { ok = false; break; }
        }
      if (ok) return r.out;
    }
  }
  return null;
}

// ---------------------------------------------------------------- smelting
export function smeltResult(id: number): Drop | null {
  if (isLog(id)) return { id: I.COAL, count: 1 };
  switch (id) {
    case B.COBBLE: return { id: B.STONE, count: 1 };
    case B.SAND: return { id: B.GLASS, count: 1 };
    case B.IRON: return { id: I.IRON_INGOT, count: 1 };
    case B.GOLD_ORE: return { id: I.GOLD_INGOT, count: 1 };
    case I.CLAY_LUMP: return { id: I.CLAY_BRICK, count: 1 };
    case I.RAW_PORK: return { id: I.COOKED_PORK, count: 1 };
    case I.RAW_BEEF: return { id: I.STEAK, count: 1 };
    case I.RAW_CHICKEN: return { id: I.COOKED_CHICKEN, count: 1 };
    default: return null;
  }
}
/** seconds of burning per fuel item */
export function fuelTime(id: number): number {
  if (id === I.COAL) return 80;
  if (id === B.COAL_BLOCK) return 800;
  if (isLog(id) || id === B.PLANKS || id === B.TABLE || id === B.CHEST || id === B.BOOKSHELF) return 15;
  if (id === I.STICK || id === B.SHRUB) return 5;
  return 0;
}

// ---------------------------------------------------------------- inventory model
/** a real block or item id */
export const validItem = (id: number) => Number.isInteger(id) && (isBlockItem(id) ? !!BLOCKS[id] : ITEMS.has(id));
export class Inventory {
  /** 0-8 hotbar, 9-35 main */
  slots: Slot[] = Array.from({ length: 36 }, () => null);
  /** helmet, chestplate, leggings, boots */
  armor: Slot[] = [null, null, null, null];

  add(id: number, count: number, dmg?: number): number {
    if (!(count > 0) || !validItem(id)) return 0; // 1.3.2: ignore broken stacks
    count = Math.floor(count);
    const max = maxStack(id);
    if (max > 1)
      for (let i = 0; i < 36 && count > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === id && s.count < max) { const m = Math.min(max - s.count, count); s.count += m; count -= m; }
      }
    for (let i = 0; i < 36 && count > 0; i++)
      if (!this.slots[i]) { const m = Math.min(max, count); this.slots[i] = { id, count: m, ...(dmg ? { dmg } : {}) }; count -= m; }
    return count;
  }

  /** how many more of this item fit into the inventory */
  room(id: number): number {
    const max = maxStack(id);
    let r = 0;
    for (let i = 0; i < 36; i++) { const s = this.slots[i]; if (!s) r += max; else if (max > 1 && s.id === id) r += max - s.count; }
    return r;
  }

  /** count of an item */
  has(id: number): number {
    return this.slots.reduce((a, s) => a + (s && s.id === id ? s.count : 0), 0);
  }

  armorPoints(): number {
    return this.armor.reduce((a, s) => a + (s ? armorInfo(s.id)?.points ?? 0 : 0), 0);
  }

  toJSON() {
    const enc = (s: Slot) => (s ? [s.id, s.count, s.dmg ?? 0] : null);
    return { slots: this.slots.map(enc), armor: this.armor.map(enc) };
  }
  load(d: any) {
    // 1.3.2: drop unknown ids, clamp counts - a broken save slot no longer breaks the inventory
    const dec = (a: any): Slot => {
      if (!a || !validItem(+a[0])) return null;
      const id = +a[0], n = Math.min(maxStack(id), Math.floor(+a[1]));
      if (!(n > 0)) return null;
      return { id, count: n, ...(a[2] ? { dmg: +a[2] } : {}) };
    };
    const slots = Array.isArray(d) ? d : d?.slots ?? [];
    this.slots = Array.from({ length: 36 }, (_, i) => dec(slots[i]));
    this.armor = [0, 1, 2, 3].map((i) => dec(d?.armor?.[i]));
  }
}

export { WOOL_TILES };
