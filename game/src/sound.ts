/**
 * Sound engine. Real recorded samples (public/sounds/*.mp3, built by scripts/sounds.py from the free VoxeLibre sound set,
 * see public/SOUNDS-LICENSE.txt) with a tiny WebAudio synth as fallback while they load / if decoding fails.
 */
import { B, BLOCKS, isLiquid, isTorch } from './blocks';

let actx: AudioContext | null = null;
let volume = 0.6;
let lx = 0, ly = 0, lz = 0, lyaw = 0;

export const setVolume = (v: number) => { volume = v; };
export const setListener = (x: number, y: number, z: number, yaw = 0) => { lx = x; ly = y; lz = z; lyaw = yaw; };

function ac(): AudioContext | null {
  if (volume <= 0) return null;
  try {
    if (!actx) { actx = new AudioContext(); void loadSamples(actx); }
    if (actx.state === 'suspended') void actx.resume();
    return actx;
  } catch { return null; }
}
/** call once at start-up so the samples are downloaded before the first sound is needed */
export function initSound() { ac(); }

// ------------------------------------------------------------------ samples
const COUNTS: Record<string, number> = {"sleigh":1,"drink":3,"gulp":3,"ahh":1,"click":1,"step_grass":3,"step_dirt":2,"step_gravel":4,"step_sand":3,"step_stone":3,"step_wood":2,"step_cloth":4,"step_glass":1,"step_metal":3,"step_snow":4,"step_ice":3,"step_water":3,"dig_stone":3,"dig_wood":3,"dig_dirt":1,"dig_gravel":2,"dig_metal":1,"dig_ice":3,"dig_plant":1,"break_stone":2,"break_gravel":3,"break_glass":3,"break_metal":2,"break_ice":1,"place_soft":3,"place_hard":2,"place_metal":2,"explode":1,"fuse":1,"flint":1,"bow":1,"arrow_hit":1,"player_hurt":1,"player_fall":1,"toolbreak":1,"pickup":1,"eat":2,"door_open":1,"door_close":1,"chest_open":1,"chest_close":1,"punch":1,"splash":2,"lava_pop":3,"poof":1,"armor":2,"cave":5,"pig_say":4,"pig_hurt":2,"cow_say":1,"cow_hurt":1,"sheep_say":3,"sheep_hurt":1,"chicken_say":3,"chicken_hurt":1,"zombie_say":6,"zombie_hurt":4,"zombie_death":1,"skeleton_say":2,"skeleton_hurt":1,"skeleton_death":1,"creeper_hurt":1,"creeper_death":1,"villager_say":7,"villager_hurt":2,"villager_yes":2,"villager_trade":4};
const samples = new Map<string, AudioBuffer[]>();
let loadStarted = false;
async function loadSamples(a: AudioContext) {
  if (loadStarted) return;
  loadStarted = true;
  const base = `${import.meta.env.BASE_URL}sounds/`;
  await Promise.all(Object.entries(COUNTS).flatMap(([key, n]) =>
    Array.from({ length: n }, async (_, i) => {
      try {
        const r = await fetch(`${base}${key}_${i + 1}.mp3`);
        const buf = await a.decodeAudioData(await r.arrayBuffer());
        let l = samples.get(key);
        if (!l) samples.set(key, l = []);
        l.push(buf);
      } catch { /* missing sample: synth fallback is used */ }
    })));
}

/** 1.0.8 "Pumpkin Night" sounds: loaded only when that mode starts (see loadNightSounds) */
const PN_COUNTS: Record<string, number> = { pn_bell: 1, pn_laugh: 3, pn_howl: 1, pn_owl: 2, pn_whoosh: 1, pn_heart: 1, pn_scream: 2, pn_creak: 2, pn_slam: 1, pn_roar: 1, pn_groan: 1, pn_candy: 1, pn_flash: 1,
  gr_scare: 1, gr_bell: 2, gr_crow: 2, gr_twig: 2, gr_breath: 1, gr_part: 1, gr_engine: 1, gr_cackle: 1, gr_screech: 1 };
let pnStarted = false;
export function loadNightSounds() {
  const a = ac();
  if (!a || pnStarted) return;
  pnStarted = true;
  const base = `${import.meta.env.BASE_URL}sounds/`;
  for (const [key, n] of Object.entries(PN_COUNTS)) for (let i = 0; i < n; i++) {
    void fetch(`${base}${key}_${i + 1}.mp3`).then((r) => r.arrayBuffer()).then((b) => a.decodeAudioData(b)).then((buf) => {
      let l = samples.get(key);
      if (!l) samples.set(key, l = []);
      l.push(buf);
    }).catch(() => { pnStarted = false; });
  }
}

const ALIAS: Record<string, string> = {
  pop: 'pickup', hit: 'punch', ignite: 'flint', break_tool: 'toolbreak', dooropen: 'door_open', doorclose: 'door_close',
  villager: 'villager_say', trade: 'villager_yes', zombie: 'zombie_say', hurt: 'player_hurt', death: 'player_hurt',
};
/** max hearing distance in blocks */
const RANGE: Record<string, number> = { gun_pistol: 70, gun_rifle: 80, gun_shotgun: 70, gun_sniper: 140, nade_bounce: 18, reload: 14, drink: 14, gulp: 12, ahh: 14, explode: 70, fuse: 32, arrow_hit: 40, pn_howl: 70, pn_laugh: 40, pn_scream: 40, pn_roar: 30, pn_slam: 30, pn_creak: 24, pn_flash: 24, pn_whoosh: 20, pn_groan: 22, gr_bell: 30, gr_crow: 40, gr_twig: 16, gr_breath: 10, gr_cackle: 45, gr_screech: 40, gr_engine: 50, gr_part: 20 };
/** loudness of each sample relative to the master volume */
const GAIN: Record<string, number> = {
  drink: 0.75, gulp: 0.95, ahh: 0.5, // 1.1.2 drinks
  gr_scare: 1.5, gr_bell: 0.75, gr_crow: 0.5, gr_twig: 0.8, gr_breath: 0.7, gr_part: 0.7, gr_engine: 0.9, gr_cackle: 0.9, gr_screech: 0.8,
  explode: 1.5, fuse: 0.7, pn_bell: 0.8, pn_howl: 0.75, pn_laugh: 0.85, pn_owl: 0.45, pn_heart: 0.9, pn_candy: 0.6, pn_scream: 0.7, pn_creak: 0.7, pn_groan: 0.6, pn_whoosh: 0.7, pn_flash: 0.6, step: 0.32, dig: 0.55, break: 0.9, place: 0.8, punch: 0.9, pickup: 0.5, eat: 0.9, bow: 0.8,
  click: 0.85, pig_say: 0.7, pig_hurt: 0.7, zombie_say: 0.75, zombie_hurt: 0.8, zombie_death: 0.8, player_hurt: 1, player_fall: 1, toolbreak: 0.9, cave: 0.55, splash: 0.7, door_open: 0.9, door_close: 0.9,
};

export const soundLog: string[] = [];
export const soundStats = () => ({ keys: samples.size, files: [...samples.values()].reduce((n, l) => n + l.length, 0), state: actx?.state });
function playSample(a: AudioContext, key: string, k: number, x?: number, z?: number, rate = 1, delay = 0): boolean {
  const list = samples.get(key);
  if (!list || !list.length) return false;
  soundLog.push(key); if (soundLog.length > 60) soundLog.shift();
  const src = a.createBufferSource();
  src.buffer = list[Math.floor(Math.random() * list.length)];
  src.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
  const g = a.createGain();
  g.gain.value = k;
  let node: AudioNode = g;
  src.connect(g);
  if (x !== undefined && z !== undefined && a.createStereoPanner) {
    const p = a.createStereoPanner();
    // angle of the source relative to where the player looks (camera forward = (-sin yaw, -cos yaw))
    const dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz) || 1;
    p.pan.value = Math.max(-0.8, Math.min(0.8, ((dx * Math.cos(lyaw) - dz * Math.sin(lyaw)) / d) * Math.min(1, d / 3)));
    g.connect(p); node = p;
  }
  node.connect(a.destination);
  src.start(a.currentTime + delay);
  return true;
}

// ------------------------------------------------------------------ block materials
export type Mat = 'grass' | 'dirt' | 'gravel' | 'sand' | 'stone' | 'wood' | 'cloth' | 'glass' | 'metal' | 'snow' | 'ice' | 'plant' | 'none';
export function matOf(id: number): Mat {
  if (id <= 0 || isLiquid(id)) return 'none';
  if (id >= B.WOOL && id < B.WOOL + 15) return 'cloth';
  if (id >= B.BED && id <= B.BED_H3) return 'cloth';
  if ((id >= B.DOOR && id < B.DOOR + 16) || isTorch(id)) return 'wood';
  if (id >= B.WHEAT && id < B.WHEAT + 8) return 'plant';
  switch (id) {
    case B.GRASS: case B.TNT: return 'grass';
    case B.DIRT: case B.CLAY: case B.FARMLAND: case B.FARMLAND_WET: return 'dirt';
    case B.GRAVEL: return 'gravel';
    case B.SAND: return 'sand';
    case B.LOG: case B.BIRCH_LOG: case B.SPRUCE_LOG: case B.PLANKS: case B.BOOKSHELF: case B.TABLE: case B.CHEST: case B.TORCH: return 'wood';
    case B.LEAVES: case B.BIRCH_LEAVES: case B.SPRUCE_LEAVES: case B.CACTUS: case B.SUGARCANE: return 'plant';
    case B.GLASS: return 'glass';
    case B.IRON_BLOCK: case B.GOLD_BLOCK: case B.DIAMOND_BLOCK: return 'metal';
    case B.SNOW: return 'snow';
    case B.ICE: return 'ice';
    case B.WATER: case B.LAVA: return 'none';
  }
  return BLOCKS[id]?.shape === 'cross' ? 'plant' : 'stone';
}
const STEP: Record<Mat, string> = { grass: 'step_grass', dirt: 'step_dirt', gravel: 'step_gravel', sand: 'step_sand', stone: 'step_stone', wood: 'step_wood', cloth: 'step_cloth', glass: 'step_glass', metal: 'step_metal', snow: 'step_snow', ice: 'step_ice', plant: 'step_grass', none: '' };
const DIG: Record<Mat, string> = { grass: 'dig_dirt', dirt: 'dig_dirt', gravel: 'dig_gravel', sand: 'dig_dirt', stone: 'dig_stone', wood: 'dig_wood', cloth: 'dig_plant', glass: 'dig_stone', metal: 'dig_metal', snow: 'dig_dirt', ice: 'dig_ice', plant: 'dig_plant', none: '' };
const BREAK: Record<Mat, string> = { grass: 'break_stone', dirt: 'break_stone', gravel: 'break_gravel', sand: 'break_stone', stone: 'break_stone', wood: 'break_stone', cloth: 'step_cloth', glass: 'break_glass', metal: 'break_metal', snow: 'step_snow', ice: 'break_ice', plant: 'step_grass', none: '' };
const PLACE: Record<Mat, string> = { grass: 'place_soft', dirt: 'place_soft', gravel: 'place_soft', sand: 'place_soft', stone: 'place_hard', wood: 'place_hard', cloth: 'step_cloth', glass: 'place_hard', metal: 'place_metal', snow: 'step_snow', ice: 'place_hard', plant: 'step_grass', none: '' };

/** block sounds by material: 'step' | 'dig' (mining hit) | 'break' | 'place'. gain scales the result (sneaking, landing...) */
export function blockSfx(kind: 'step' | 'dig' | 'break' | 'place', blockId: number, x?: number, y?: number, z?: number, gain = 1) {
  const a = ac();
  if (!a) return;
  const m = matOf(blockId);
  const key = (kind === 'step' ? STEP : kind === 'dig' ? DIG : kind === 'break' ? BREAK : PLACE)[m];
  if (!key) return;
  let k = volume * GAIN[kind] * gain;
  if (x !== undefined) {
    const d = Math.hypot(x - lx, (y ?? ly) - ly, (z ?? lz) - lz);
    k *= Math.max(0, 1 - d / 26);
    if (k <= 0.01) return;
  }
  if (!playSample(a, key, k, x, z, kind === 'step' ? 1 : 1)) noise(a, kind === 'place' ? 0.09 : 0.14, kind === 'step' ? 700 : 1200, 0.4 * k);
}

function noise(a: AudioContext, dur: number, freq: number, gain: number, type: BiquadFilterType = 'lowpass', q = 1) {
  const n = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

function tone(a: AudioContext, type: OscillatorType, f0: number, f1: number, dur: number, gain: number, lp = 0, vib = 0) {
  const o = a.createOscillator();
  o.type = type;
  const t = a.currentTime;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = o;
  if (lp) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
  node.connect(g).connect(a.destination);
  if (vib) {
    const l = a.createOscillator(); l.frequency.value = 9;
    const lg = a.createGain(); lg.gain.value = vib;
    l.connect(lg).connect(o.frequency);
    l.start(t); l.stop(t + dur);
  }
  o.start(t);
  o.stop(t + dur + 0.02);
}

function synth(a: AudioContext, name: string, k: number) {
  switch (name) {
    case 'break': noise(a, 0.16, 900, 0.6 * k); break;
    case 'place': noise(a, 0.09, 1500, 0.5 * k); break;
    case 'hit': noise(a, 0.07, 2500, 0.5 * k, 'bandpass'); break;
    case 'hurt': tone(a, 'sawtooth', 260, 120, 0.18, 0.22 * k, 900); break;
    case 'death': tone(a, 'sawtooth', 220, 50, 0.6, 0.25 * k, 700); break;
    case 'zombie': tone(a, 'sawtooth', 95, 62, 0.7, 0.2 * k, 380, 8); break;
    case 'pop': tone(a, 'sine', 500, 1000, 0.09, 0.25 * k); break;
    case 'drink': noise(a, 0.35, 2200, 0.35 * k, 'bandpass', 1.5); break;
    case 'gulp': tone(a, 'sine', 380, 140, 0.16, 0.4 * k); break;
    case 'eat': for (let i = 0; i < 3; i++) setTimeout(() => noise(a, 0.07, 1800, 0.5 * k, 'bandpass', 2), i * 110); break;
    case 'fuse': noise(a, 0.5, 4000, 0.3 * k, 'highpass'); break;
    case 'explode':
      noise(a, 1.3, 420, 1.0 * k); tone(a, 'sine', 80, 24, 1.0, 0.7 * k);
      setTimeout(() => noise(a, 0.9, 260, 0.6 * k), 90); setTimeout(() => noise(a, 0.7, 700, 0.35 * k, 'bandpass'), 40);
      break;
    case 'dooropen': tone(a, 'square', 220, 140, 0.14, 0.1 * k, 700); noise(a, 0.07, 900, 0.3 * k); break;
    case 'doorclose': noise(a, 0.08, 700, 0.5 * k); tone(a, 'square', 150, 80, 0.1, 0.12 * k, 500); break;
    case 'villager': tone(a, 'triangle', 230, 170, 0.28, 0.16 * k, 900, 14); setTimeout(() => tone(a, 'triangle', 200, 160, 0.2, 0.1 * k, 800, 10), 170); break;
    case 'click': tone(a, 'square', 400, 300, 0.04, 0.08 * k); break;
    // 1.1.2 Shooter
    case 'gun_pistol': noise(a, 0.12, 2600, 0.55 * k, 'bandpass', 0.8); tone(a, 'square', 220, 60, 0.08, 0.22 * k, 1600); break;
    case 'gun_rifle': noise(a, 0.09, 3200, 0.5 * k, 'bandpass', 0.7); tone(a, 'sawtooth', 160, 50, 0.07, 0.2 * k, 1400); break;
    case 'gun_shotgun': noise(a, 0.32, 1500, 0.8 * k, 'lowpass', 0.7); tone(a, 'square', 120, 35, 0.18, 0.3 * k, 900); break;
    case 'gun_sniper': noise(a, 0.45, 2200, 0.8 * k, 'lowpass', 0.6); tone(a, 'sawtooth', 180, 40, 0.3, 0.3 * k, 1200); setTimeout(() => noise(a, 0.5, 600, 0.18 * k), 120); break;
    case 'gun_empty': tone(a, 'square', 1800, 1500, 0.02, 0.06 * k, 5000); break;
    case 'reload': tone(a, 'square', 600, 500, 0.03, 0.07 * k, 3000); setTimeout(() => noise(a, 0.05, 2500, 0.2 * k, 'bandpass', 2), 260); setTimeout(() => tone(a, 'square', 900, 700, 0.03, 0.09 * k, 4000), 520); break;
    case 'hitmark': tone(a, 'square', 1400, 1300, 0.03, 0.07 * k, 6000); break;
    case 'headshot': tone(a, 'triangle', 1700, 2100, 0.07, 0.12 * k); break;
    case 'nade_bounce': tone(a, 'square', 700, 600, 0.03, 0.08 * k, 3000); break;
    case 'nade_pin': tone(a, 'square', 2200, 1800, 0.03, 0.08 * k, 6000); setTimeout(() => tone(a, 'triangle', 900, 700, 0.06, 0.06 * k), 80); break;
    // 1.1.2 cases
    case 'ctick': tone(a, 'square', 1500, 1100, 0.025, 0.06 * k, 4000); break;
    case 'cwhoosh': noise(a, 0.7, 1200, 0.35 * k, 'bandpass', 1.2); tone(a, 'sine', 200, 520, 0.7, 0.12 * k); break;
    case 'cpop': tone(a, 'sine', 400, 1200, 0.12, 0.25 * k); noise(a, 0.12, 3000, 0.3 * k, 'highpass'); break;
    case 'cwin': [523, 659, 784].forEach((f, i) => setTimeout(() => tone(a, 'triangle', f, f, 0.18, 0.2 * k), i * 90)); break;
    case 'clegend': [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(a, 'triangle', f, f * 1.01, 0.3, 0.22 * k), i * 110)); setTimeout(() => noise(a, 0.6, 6000, 0.15 * k, 'highpass'), 500); break;
    case 'bow': tone(a, 'triangle', 700, 180, 0.12, 0.22 * k); noise(a, 0.1, 3500, 0.25 * k, 'bandpass'); break;
    case 'ignite': noise(a, 0.25, 2500, 0.5 * k, 'bandpass', 3); tone(a, 'square', 1200, 600, 0.05, 0.08 * k); break;
    case 'sleep': tone(a, 'sine', 300, 200, 0.6, 0.12 * k); break;
    case 'trade': tone(a, 'sine', 500, 800, 0.08, 0.2 * k); setTimeout(() => tone(a, 'sine', 800, 1000, 0.1, 0.2 * k), 90); break;
    case 'break_tool': noise(a, 0.2, 3000, 0.6 * k, 'bandpass'); break;
  }
}

export function sfx(name: string, x?: number, y?: number, z?: number) {
  const a = ac();
  if (!a) return;
  const orig = name;
  name = ALIAS[name] ?? name;
  let k = volume;
  if (x !== undefined) {
    const d = Math.hypot(x - lx, (y ?? ly) - ly, (z ?? lz) - lz);
    k *= Math.max(0, 1 - d / (RANGE[name] ?? 26));
    if (k <= 0.01) return;
  }
  let key = name;
  if (!samples.has(key) && key.endsWith('_death')) key = key.replace('_death', '_hurt');
  if (key === 'eat' && samples.has('eat')) { for (let i = 0; i < 3; i++) playSample(a, 'eat', k * GAIN.eat, undefined, undefined, 1, i * 0.22); return; }
  if (samples.has(key) && playSample(a, key, k * (GAIN[key] ?? 0.9), x, z, key === 'explode' ? 0.95 : 1)) return;
  synth(a, orig, k);
}
