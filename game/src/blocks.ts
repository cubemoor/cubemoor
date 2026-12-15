import { ATLAS_TILES, T } from './tiles';
export { ATLAS_TILES, T };

export const enum B {
  AIR = 0, GRASS, DIRT, STONE, COBBLE, SAND, LOG, PLANKS, LEAVES, WATER, GLASS, BRICK, SNOW, GRAVEL, COAL, IRON, BEDROCK, SANDSTONE,
  GOLD_ORE, DIAMOND_ORE, OBSIDIAN, CLAY, ICE, CACTUS, SUGARCANE, BOOKSHELF, STONEBRICK, IRON_BLOCK, GOLD_BLOCK, DIAMOND_BLOCK, COAL_BLOCK,
  TNT, FURNACE, CHEST, TABLE, TORCH, LAVA, BIRCH_LOG, BIRCH_LEAVES, SPRUCE_LOG, SPRUCE_LEAVES,
  ROSE, DANDELION, TULIP, VIOLA, GERANIUM, MUSHROOM_RED, MUSHROOM_BROWN, TALLGRASS, SHRUB,
  WOOL, // first of 15 consecutive wool colours (WOOL .. WOOL+14)
  // appended later — ids must never change so old saves keep working
  FARMLAND = WOOL + 15,
  WHEAT, // 8 growth stages: WHEAT .. WHEAT+7
  BED = WHEAT + 8, // foot piece, head toward +x. BED..BED+3 = foot (orientation 0..3), BED+4..BED+7 = head
  BED_F1, BED_F2, BED_F3, BED_H0, BED_H1, BED_H2, BED_H3,
  FARMLAND_WET,
  DOOR, // 16 ids: DOOR + top*8 + open*4 + side
  TORCH_WALL = DOOR + 16, // 4 ids: TORCH_WALL + side, side = direction of the wall it hangs on (0:+x 1:-x 2:+z 3:-z)
  WATER_FLOW = TORCH_WALL + 4, // 8 ids: level 1..7 (WATER_FLOW + level - 1), WATER_FLOW + 7 = falling water
  LAVA_FLOW = WATER_FLOW + 8, // 4 ids: level 1..3, LAVA_FLOW + 3 = falling lava
  SIGN = LAVA_FLOW + 4, // standing sign (rotation lives in the tile data)
  WALL_SIGN, // 4 ids: WALL_SIGN + side (0:+x 1:-x 2:+z 3:-z = direction of the wall)
  TV = WALL_SIGN + 4, // 4 ids: TV + facing (0:+x 1:-x 2:+z 3:-z = where the screen looks), drawn by the TV renderer
  PUMPKIN = TV + 4, // 1.0.8 (Halloween)
  JACK_O_LANTERN,
  SPEAKER, // 1.1.1: a speaker that plays music for the whole server (SPEAKER_ON = playing)
  SPEAKER_ON,
  MUG, // 1.1.2: 20 ids (128..147, world-only - never an inventory item): MUG + kind * 4 + facing, a drink standing on a block, drawn by drinks.ts
  TERM = MUG + 20, // 1.1.2: payment terminal ("Касса", official server) - the owner sells things for murites
  CHAIR, // 1.1.2 furniture: 4 ids CHAIR + facing (0:+x 1:-x 2:+z 3:-z = where the seat looks)
  SOFA = CHAIR + 4, // 4 ids SOFA + facing
  FTABLE = SOFA + 4, // a wooden table
  LAMP, // a floor lamp (light)
  DISCO, // a disco ball (light, spinning mirror ball + beams, drawn by disco.ts)
  DFLOOR, // a dance floor tile (colours flash, drawn by disco.ts on top of the block)
  COUNT,
}

export type ToolKind = 'pick' | 'axe' | 'shovel' | 'sword';

export interface BlockInfo {
  name: string;
  /** top, bottom, side tile indices */
  tiles: [number, number, number];
  solid: boolean;
  opaque: boolean;
  liquid?: boolean;
  cutout?: boolean;
  shape: 'cube' | 'cross' | 'box' | 'none' | 'parts';
  /** 1.1.2: several boxes (furniture), sizes in pixels 0..16; e = glows (full bright) */
  parts?: Part[];
  /** sub-cell box [x0,y0,z0,x1,y1,z1] (shape 'box') */
  box?: [number, number, number, number, number, number];
  /** per-face tile + uv transform for 'box' blocks, order +X,-X,+Y,-Y,+Z,-Z */
  faceTiles?: { tile: number; xf?: number }[];
  /** height of the collision box (for blocks lower than a full cell) */
  solidH?: number;
  /** block light emitted (0-10) */
  light: number;
  /** mining hardness in Minecraft units */
  hardness: number;
  tool?: ToolKind;
  /** minimum tool tier (1 wood .. 4 diamond) needed to get a drop */
  tier: number;
  placeable: boolean;
  /** visual/mesh height for partial blocks (0..1) */
  height?: number;
}

export interface Part { b: [number, number, number, number, number, number]; t: number; e?: boolean }
export const BLOCKS: BlockInfo[] = [];
type Opt = Partial<BlockInfo>;
function def(id: number, name: string, top: number, bottom: number, side: number, o: Opt = {}) {
  BLOCKS[id] = { name, tiles: [top, bottom, side], solid: true, opaque: true, shape: 'cube', light: 0, hardness: 1, tier: 0, placeable: true, ...o };
}
const same = (id: number, name: string, tile: number, o: Opt = {}) => def(id, name, tile, tile, tile, o);
const plant = (id: number, name: string, tile: number, o: Opt = {}) =>
  same(id, name, tile, { solid: false, opaque: false, cutout: true, shape: 'cross', hardness: 0, ...o });

def(B.AIR, 'Air', 0, 0, 0, { solid: false, opaque: false, placeable: false, hardness: 0 });
def(B.GRASS, 'Grass Block', T.grass_top, T.dirt, T.grass_side, { hardness: 0.6, tool: 'shovel' });
same(B.DIRT, 'Dirt', T.dirt, { hardness: 0.5, tool: 'shovel' });
same(B.STONE, 'Stone', T.stone, { hardness: 1.5, tool: 'pick', tier: 1 });
same(B.COBBLE, 'Cobblestone', T.cobble, { hardness: 2, tool: 'pick', tier: 1 });
same(B.SAND, 'Sand', T.sand, { hardness: 0.5, tool: 'shovel' });
def(B.LOG, 'Oak Log', T.log_top, T.log_top, T.log_side, { hardness: 2, tool: 'axe' });
same(B.PLANKS, 'Wooden Planks', T.planks, { hardness: 2, tool: 'axe' });
same(B.LEAVES, 'Oak Leaves', T.leaves, { opaque: false, cutout: true, hardness: 0.2 });
same(B.WATER, 'Water', T.water, { solid: false, opaque: false, liquid: true, placeable: false, hardness: Infinity });
same(B.GLASS, 'Glass', T.glass, { opaque: false, cutout: true, hardness: 0.3 });
same(B.BRICK, 'Bricks', T.brick, { hardness: 2, tool: 'pick', tier: 1 });
def(B.SNOW, 'Snow', T.snow, T.dirt, T.snow_side, { hardness: 0.2, tool: 'shovel' });
same(B.GRAVEL, 'Gravel', T.gravel, { hardness: 0.6, tool: 'shovel' });
same(B.COAL, 'Coal Ore', T.coal_ore, { hardness: 3, tool: 'pick', tier: 1 });
same(B.IRON, 'Iron Ore', T.iron_ore, { hardness: 3, tool: 'pick', tier: 2 });
same(B.BEDROCK, 'Bedrock', T.bedrock, { placeable: false, hardness: Infinity });
same(B.SANDSTONE, 'Sandstone', T.sandstone, { hardness: 0.8, tool: 'pick', tier: 1 });
same(B.GOLD_ORE, 'Gold Ore', T.gold_ore, { hardness: 3, tool: 'pick', tier: 3 });
same(B.DIAMOND_ORE, 'Diamond Ore', T.diamond_ore, { hardness: 3, tool: 'pick', tier: 3 });
same(B.OBSIDIAN, 'Obsidian', T.obsidian, { hardness: 50, tool: 'pick', tier: 4 });
same(B.CLAY, 'Clay', T.clay, { hardness: 0.6, tool: 'shovel' });
same(B.ICE, 'Ice', T.ice, { hardness: 0.5, tool: 'pick', opaque: false });
def(B.CACTUS, 'Cactus', T.cactus_top, T.cactus_top, T.cactus_side, { hardness: 0.4, opaque: false });
plant(B.SUGARCANE, 'Sugar Cane', T.papyrus);
def(B.BOOKSHELF, 'Bookshelf', T.planks, T.planks, T.bookshelf, { hardness: 1.5, tool: 'axe' });
same(B.STONEBRICK, 'Stone Bricks', T.stone_brick, { hardness: 1.5, tool: 'pick', tier: 1 });
same(B.IRON_BLOCK, 'Block of Iron', T.steel_block, { hardness: 5, tool: 'pick', tier: 2 });
same(B.GOLD_BLOCK, 'Block of Gold', T.gold_block, { hardness: 3, tool: 'pick', tier: 3 });
same(B.DIAMOND_BLOCK, 'Block of Diamond', T.diamond_block, { hardness: 5, tool: 'pick', tier: 3 });
same(B.COAL_BLOCK, 'Block of Coal', T.coal_block, { hardness: 5, tool: 'pick', tier: 1 });
def(B.TNT, 'TNT', T.tnt_top, T.tnt_bottom, T.tnt_side, { hardness: 0 });
def(B.FURNACE, 'Furnace', T.furnace_top, T.furnace_top, T.furnace_front, { hardness: 3.5, tool: 'pick', tier: 1 });
def(B.CHEST, 'Chest', T.chest_top, T.chest_top, T.chest_front, { hardness: 2.5, tool: 'axe' });
def(B.TABLE, 'Crafting Table', T.table_top, T.planks, T.table_side, { hardness: 2.5, tool: 'axe' });
plant(B.TORCH, 'Torch', T.torch, { light: 10 });
same(B.LAVA, 'Lava', T.lava, { solid: false, opaque: false, liquid: true, placeable: false, hardness: Infinity, light: 8 });
def(B.BIRCH_LOG, 'Birch Log', T.birch_top, T.birch_top, T.birch_log, { hardness: 2, tool: 'axe' });
same(B.BIRCH_LEAVES, 'Birch Leaves', T.birch_leaves, { opaque: false, cutout: true, hardness: 0.2 });
def(B.SPRUCE_LOG, 'Spruce Log', T.spruce_top, T.spruce_top, T.spruce_log, { hardness: 2, tool: 'axe' });
same(B.SPRUCE_LEAVES, 'Spruce Leaves', T.spruce_leaves, { opaque: false, cutout: true, hardness: 0.2 });
plant(B.ROSE, 'Rose', T.rose);
plant(B.DANDELION, 'Dandelion', T.dandelion);
plant(B.TULIP, 'Tulip', T.tulip);
plant(B.VIOLA, 'Viola', T.viola);
plant(B.GERANIUM, 'Blue Flower', T.geranium);
plant(B.MUSHROOM_RED, 'Red Mushroom', T.mushroom_red);
plant(B.MUSHROOM_BROWN, 'Brown Mushroom', T.mushroom_brown);
plant(B.TALLGRASS, 'Tall Grass', T.tallgrass, { placeable: false });
plant(B.SHRUB, 'Dead Bush', T.shrub);
export const WOOL_NAMES = ['White', 'Light Gray', 'Gray', 'Black', 'Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Cyan', 'Blue', 'Purple', 'Magenta', 'Pink', 'Brown'];
export const WOOL_TILES = [T.wool_white, T.wool_grey, T.wool_dark_grey, T.wool_black, T.wool_red, T.wool_orange, T.wool_yellow, T.wool_green, T.wool_dark_green, T.wool_cyan, T.wool_blue, T.wool_violet, T.wool_magenta, T.wool_pink, T.wool_brown];
WOOL_NAMES.forEach((n, i) => same(B.WOOL + i, `${n} Wool`, WOOL_TILES[i], { hardness: 0.8 }));

def(B.FARMLAND, 'Farmland', T.farmland_top, T.dirt, T.dirt, { hardness: 0.6, tool: 'shovel', placeable: false, opaque: false, height: 15 / 16 });
for (let i = 0; i < 8; i++) plant(B.WHEAT + i, 'Wheat', (T as any)[`wheat_${i}`], { placeable: false });
def(B.FARMLAND_WET, 'Farmland', T.farmland_wet, T.dirt, T.dirt, { hardness: 0.6, tool: 'shovel', placeable: false, opaque: false, height: 15 / 16, solidH: 15 / 16 });
BLOCKS[B.FARMLAND].solidH = 15 / 16;

// ---- beds (two blocks: foot + head). orientation o = direction from foot to head: 0:+x 1:-x 2:+z 3:-z
export const DIRX = [1, -1, 0, 0], DIRZ = [0, 0, 1, -1];
const BN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const BR = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]];
export const isBed = (id: number) => id >= B.BED && id < B.BED + 8;
export const bedHead = (id: number) => id >= B.BED + 4;
export const bedDir = (id: number) => (id - B.BED) & 3;
for (let hd = 0; hd < 2; hd++)
  for (let o = 0; o < 4; o++) {
    const D = [DIRX[o], DIRZ[o]];
    const ft: { tile: number; xf?: number }[] = [];
    for (let f = 0; f < 6; f++) {
      const n = BN[f];
      if (f === 2) ft.push({ tile: hd ? T.bed_top : T.bed_top_foot, xf: [0, 1, 2, 3][o] });
      else if (f === 3) ft.push({ tile: T.bed_bottom });
      else if (n[0] * D[0] + n[2] * D[1] > 0) ft.push({ tile: T.bed_end_head });
      else if (n[0] * D[0] + n[2] * D[1] < 0) ft.push({ tile: T.bed_end_foot });
      else {
        const r = BR[f];
        const towardsRight = r[0] * D[0] + r[2] * D[1] > 0;
        ft.push(hd ? { tile: T.bed_side_head, xf: towardsRight ? 0 : 1 } : { tile: T.bed_side_foot });
      }
    }
    def(B.BED + hd * 4 + o, 'Bed', T.bed_top, T.bed_bottom, T.bed_side_foot, { hardness: 0.2, opaque: false, shape: 'box', box: [0, 0, 0, 1, 9 / 16, 1], faceTiles: ft, solidH: 9 / 16, placeable: hd === 0 && o === 0 });
  }

// ---- doors (two blocks tall). side = which cell edge the closed slab sits on: 0:+x 1:-x 2:+z 3:-z
export const OPEN_SIDE = [2, 3, 1, 0];
export const isDoor = (id: number) => id >= B.DOOR && id < B.DOOR + 16;
export const doorTop = (id: number) => ((id - B.DOOR) >> 3) & 1;
export const doorOpen = (id: number) => ((id - B.DOOR) >> 2) & 1;
export const doorSide = (id: number) => (id - B.DOOR) & 3;
export const doorId = (top: number, open: number, side: number) => B.DOOR + top * 8 + open * 4 + side;
const T3 = 3 / 16, T13 = 13 / 16;
const SLAB: [number, number, number, number, number, number][] = [
  [T13, 0, 0, 1, 1, 1], [0, 0, 0, T3, 1, 1], [0, 0, T13, 1, 1, 1], [0, 0, 0, 1, 1, T3],
];
for (let id = B.DOOR; id < B.DOOR + 16; id++) {
  const top = doorTop(id), open = doorOpen(id), side = open ? OPEN_SIDE[doorSide(id)] : doorSide(id);
  const ft: { tile: number; xf?: number }[] = [];
  const axisFace = side < 2 ? [0, 1] : [4, 5];
  for (let f = 0; f < 6; f++) ft.push(axisFace.includes(f) ? { tile: f === axisFace[0] ? (top ? T.door_top : T.door_bottom) : (top ? T.door_top_b : T.door_bottom_b) } : { tile: T.planks });
  def(id, 'Wooden Door', T.planks, T.planks, T.planks, { hardness: 1, tool: 'axe', opaque: false, cutout: true, shape: 'box', box: SLAB[side], faceTiles: ft, solid: !open, placeable: false });
}

// ---- wall torches (hang on the side of a block)
for (let sd = 0; sd < 4; sd++) plant(B.TORCH_WALL + sd, 'Torch', T.torch, { light: 10, placeable: false });
export const isTorch = (id: number) => id === B.TORCH || (id >= B.TORCH_WALL && id < B.TORCH_WALL + 4);
export const torchSide = (id: number) => id - B.TORCH_WALL;

// ---- flowing liquids. level: 8 = source, 1..7 flowing (7 next to the source), falling = 8 as well
for (let l = 0; l < 8; l++) same(B.WATER_FLOW + l, 'Water', T.water, { solid: false, opaque: false, liquid: true, placeable: false, hardness: Infinity });
for (let l = 0; l < 4; l++) same(B.LAVA_FLOW + l, 'Lava', T.lava, { solid: false, opaque: false, liquid: true, placeable: false, hardness: Infinity, light: 8 });

// ---- signs: drawn by the sign renderer (board + text), not by the chunk mesher
for (let i = 0; i < 5; i++) def(B.SIGN + i, 'Sign', T.planks, T.planks, T.planks, { solid: false, opaque: false, shape: 'none', hardness: 1, tool: 'axe', placeable: false });
export const isSign = (id: number) => id >= B.SIGN && id < B.SIGN + 5;

// ---- TV (1.0.4): plays TikTok, model + screen drawn by tv.ts
for (let i = 0; i < 4; i++) def(B.TV + i, 'TV', T.coal_block, T.coal_block, T.coal_block, { solid: true, opaque: false, shape: 'none', hardness: 1.5, tool: 'pick', placeable: false, light: 6 });
export const isTV = (id: number) => id >= B.TV && id < B.TV + 4;
// 1.0.8: Halloween pumpkins (grow in single-player worlds while Halloween is on; a pumpkin + a torch = a jack-o'-lantern)
def(B.PUMPKIN, 'Pumpkin', T.pumpkin_top, T.pumpkin_top, T.pumpkin_side, { hardness: 1, tool: 'axe' });
def(B.JACK_O_LANTERN, "Jack o'Lantern", T.pumpkin_top, T.pumpkin_top, T.jack_face, { hardness: 1, tool: 'axe', light: 10 });
// 1.1.1: speaker - right click turns the music on / off for everybody
def(B.SPEAKER, 'Speaker', T.speaker_top, T.speaker_top, T.speaker_side, { hardness: 1, tool: 'axe' });
def(B.SPEAKER_ON, 'Speaker', T.speaker_top, T.speaker_top, T.speaker_on, { hardness: 1, tool: 'axe', light: 5, placeable: false });
export const isSpeaker = (id: number) => id === B.SPEAKER || id === B.SPEAKER_ON;
// 1.1.2: drinks put on a block (official server): tiny models drawn by drinks.ts, broken with one hit
for (let i = 0; i < 20; i++) def(B.MUG + i, 'Drink', T.glass, T.glass, T.glass, { solid: false, opaque: false, shape: 'none', hardness: 0, placeable: false });
def(B.TERM, 'Payment Terminal', T.term_top, T.term_top, T.term_side, { hardness: 1.5, tool: 'pick', light: 4, placeable: false });
// 1.1.2: furniture (several boxes, meshed with the chunk) + the disco
/** turn a box drawn for facing 2 (+z) to facing o */
function rotPart(p: Part, o: number): Part {
  const [x0, y0, z0, x1, y1, z1] = p.b;
  const b: Part['b'] = o === 0 ? [z0, y0, 16 - x1, z1, y1, 16 - x0] : o === 1 ? [16 - z1, y0, x0, 16 - z0, y1, x1] : o === 3 ? [16 - x1, y0, 16 - z1, 16 - x0, y1, 16 - z0] : [x0, y0, z0, x1, y1, z1];
  return { ...p, b };
}
const P = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, e = false): Part => ({ b: [x0, y0, z0, x1, y1, z1], t, e });
const CHAIR_P = [
  P(2, 0, 2, 4, 8, 4, T.planks), P(12, 0, 2, 14, 8, 4, T.planks), P(2, 0, 12, 4, 8, 14, T.planks), P(12, 0, 12, 14, 8, 14, T.planks),
  P(2, 8, 2, 14, 9, 14, T.planks), P(3, 9, 4, 13, 10, 13, T.sofa), P(2, 9, 2, 14, 16, 4, T.planks), P(4, 11, 4, 12, 15, 4.5, T.sofa),
];
const SOFA_P = [
  P(1, 0, 2, 3, 2, 4, T.planks), P(13, 0, 2, 15, 2, 4, T.planks), P(1, 0, 13, 3, 2, 15, T.planks), P(13, 0, 13, 15, 2, 15, T.planks),
  P(0, 2, 1, 16, 7, 16, T.sofa), P(0, 7, 1, 16, 15, 5, T.sofa), P(0, 7, 5, 2, 11, 16, T.sofa), P(14, 7, 5, 16, 11, 16, T.sofa), P(2, 7, 5, 14, 8, 15.5, T.wool_red),
];
for (let o = 0; o < 4; o++) {
  def(B.CHAIR + o, 'Chair', T.planks, T.planks, T.planks, { shape: 'parts', parts: CHAIR_P.map((p) => rotPart(p, o)), opaque: false, cutout: true, solidH: 10 / 16, hardness: 1, tool: 'axe', placeable: false });
  def(B.SOFA + o, 'Sofa', T.sofa, T.sofa, T.sofa, { shape: 'parts', parts: SOFA_P.map((p) => rotPart(p, o)), opaque: false, cutout: true, solidH: 8 / 16, hardness: 0.8, tool: 'axe', placeable: false });
}
def(B.FTABLE, 'Table', T.planks, T.planks, T.planks, { shape: 'parts', opaque: false, cutout: true, hardness: 1.5, tool: 'axe', placeable: false,
  parts: [P(0, 13, 0, 16, 16, 16, T.planks), P(1, 0, 1, 3, 13, 3, T.planks), P(13, 0, 1, 15, 13, 3, T.planks), P(1, 0, 13, 3, 13, 15, T.planks), P(13, 0, 13, 15, 13, 15, T.planks)] });
def(B.LAMP, 'Floor Lamp', T.lamp_shade, T.lamp_shade, T.lamp_shade, { shape: 'parts', opaque: false, cutout: true, solid: false, hardness: 0.5, light: 10, placeable: false,
  parts: [P(5, 0, 5, 11, 1, 11, T.coal_block), P(7.5, 1, 7.5, 8.5, 10, 8.5, T.steel_block), P(4, 10, 4, 12, 15, 12, T.lamp_shade, true), P(6, 15, 6, 10, 15.5, 10, T.coal_block)] });
def(B.DISCO, 'Disco Ball', T.glass, T.glass, T.glass, { shape: 'none', solid: false, opaque: false, hardness: 0.3, light: 10, placeable: false });
def(B.DFLOOR, 'Dance Floor', T.dfloor, T.dfloor, T.dfloor, { hardness: 0.6, light: 7, placeable: false });
export const isChair = (id: number) => id >= B.CHAIR && id < B.CHAIR + 4;
export const isSofa = (id: number) => id >= B.SOFA && id < B.SOFA + 4;
/** something to sit on: facing or -1 */
export const seatFacing = (id: number) => (isChair(id) ? id - B.CHAIR : isSofa(id) ? id - B.SOFA : -1);
export const isMug = (id: number) => id >= B.MUG && id < B.MUG + 20;
export const mugKind = (id: number) => ((id - B.MUG) >> 2);
export const mugFacing = (id: number) => (id - B.MUG) & 3;

export const OPAQUE = new Uint8Array(256);
export const SOLIDH = new Float32Array(256).fill(1);
export const SOLID = new Uint8Array(256);
export const LIGHT = new Uint8Array(256);
BLOCKS.forEach((b, i) => {
  OPAQUE[i] = b.opaque ? 1 : 0;
  SOLID[i] = b.solid ? 1 : 0;
  LIGHT[i] = b.light;
  if (b.solidH) SOLIDH[i] = b.solidH;
});
export const isWheat = (id: number) => id >= B.WHEAT && id < B.WHEAT + 8;
export const isWater = (id: number) => id === B.WATER || (id >= B.WATER_FLOW && id < B.WATER_FLOW + 8);
export const isLava = (id: number) => id === B.LAVA || (id >= B.LAVA_FLOW && id < B.LAVA_FLOW + 4);
export const isLiquid = (id: number) => isWater(id) || isLava(id);
export const isSource = (id: number) => id === B.WATER || id === B.LAVA;
/** liquid strength: 8 = source or falling, 1..7 flowing water (lava: 1..3 scaled to 2,4,6) */
export function liquidLevel(id: number): number {
  if (id === B.WATER || id === B.LAVA) return 8;
  if (id >= B.WATER_FLOW && id < B.WATER_FLOW + 8) return id === B.WATER_FLOW + 7 ? 8 : id - B.WATER_FLOW + 1;
  if (id >= B.LAVA_FLOW && id < B.LAVA_FLOW + 4) return id === B.LAVA_FLOW + 3 ? 8 : (id - B.LAVA_FLOW + 1) * 2;
  return 0;
}
/** height of the liquid surface inside its cell (0..1) */
export function liquidHeight(id: number): number {
  const l = liquidLevel(id);
  return l >= 8 ? 0.88 : Math.max(0.12, (l / 8) * 0.88);
}
export const isLog = (id: number) => id === B.LOG || id === B.BIRCH_LOG || id === B.SPRUCE_LOG;
export const isLeaves = (id: number) => id === B.LEAVES || id === B.BIRCH_LEAVES || id === B.SPRUCE_LEAVES;

/** Face order: +X, -X, +Y, -Y, +Z, -Z */
export interface FaceDef {
  n: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
  shade: number;
  /** horizontal texture axis direction for side faces (as seen from outside) */
  r: [number, number, number];
}

export const FACES: FaceDef[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], shade: 0.68, r: [0, 0, -1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], shade: 0.68, r: [0, 0, 1] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], shade: 1.0, r: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], shade: 0.5, r: [1, 0, 0] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], shade: 0.84, r: [1, 0, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], shade: 0.84, r: [-1, 0, 0] },
];

export interface CornerDef {
  /** local position 0/1 */
  p: [number, number, number];
  uv: [number, number];
  /** neighbour offsets for AO / light: front, side1, side2, corner */
  a: [number, number, number][];
}

export const CORNERS: CornerDef[][] = FACES.map((f, fi) => {
  const out: CornerDef[] = [];
  for (const [su, sv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const p: [number, number, number] = [0, 0, 0];
    for (let k = 0; k < 3; k++) p[k] = (f.n[k] > 0 ? 1 : 0) + su * f.u[k] + sv * f.v[k];
    const du = su ? 1 : -1, dv = sv ? 1 : -1;
    const front = f.n;
    const s1 = [0, 1, 2].map((k) => f.n[k] + du * f.u[k]) as [number, number, number];
    const s2 = [0, 1, 2].map((k) => f.n[k] + dv * f.v[k]) as [number, number, number];
    const cr = [0, 1, 2].map((k) => f.n[k] + du * f.u[k] + dv * f.v[k]) as [number, number, number];
    let tu: number, tv: number;
    if (fi === 2 || fi === 3) {
      tu = p[0];
      tv = p[2];
    } else {
      const ax = f.r[0] !== 0 ? 0 : 2;
      tu = f.r[ax] > 0 ? p[ax] : 1 - p[ax];
      tv = p[1];
    }
    out.push({ p, uv: [tu, tv], a: [front, s1, s2, cr] });
  }
  return out;
});

export function faceTile(id: number, face: number): number {
  const t = BLOCKS[id].tiles;
  return face === 2 ? t[0] : face === 3 ? t[1] : t[2];
}

