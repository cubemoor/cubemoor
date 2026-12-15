// Emotes (1.0.3): wave, long dance, triple backflip. Pure pose functions on top of the normal pose of a humanoid,
// used by the own avatar (3rd person), other players online and the skins screen preview.
import * as THREE from 'three';
import type { Humanoid } from './models';
import { DrinkModel } from './drinks';

export type EmoteKind = 'wave' | 'dance' | 'flip' | 'ascend' | 'headspin' | 'rave' | 'ultra' | 'd0' | 'd1' | 'd2' | 'd3' | 'd4';
/** item = shop item that unlocks the emote (1.0.8: paid emotes with their own effects) */
export const EMOTES: { k: EmoteKind; dur: number; item?: string }[] = [
  { k: 'wave', dur: 2.8 },
  { k: 'dance', dur: 12 },
  { k: 'flip', dur: 2.5 },
  { k: 'headspin', dur: 6.2, item: 'emo_headspin' },
  { k: 'ascend', dur: 6.6, item: 'emo_ascend' },
  { k: 'rave', dur: 900, item: 'emo_rave' }, // 1.1.1: 15 minutes - in practice until you walk away
  { k: 'ultra', dur: 900, item: 'emo_ultra' }, // 1.1.2 "ULTRA" - the hardest dance, until you walk away
  // 1.1.2: drinking (not in the menu - played while a player drinks, the cup is in the right hand)
  { k: 'd0', dur: 2.2 }, { k: 'd1', dur: 2.2 }, { k: 'd2', dur: 2.2 }, { k: 'd3', dur: 2.2 }, { k: 'd4', dur: 2.2 },
];
const isDrinkEmo = (k: EmoteKind) => k[0] === 'd' && k.length === 2;
export const isEmote = (k: unknown): k is EmoteKind => EMOTES.some((e) => e.k === k);
/** emotes that play to the end even when the player moves */
export const emoteLocked = (k: EmoteKind) => k === 'flip';
export const emoteDur = (k: EmoteKind) => EMOTES.find((e) => e.k === k)!.dur;
export interface EmoteState { k: EmoteKind; t: number }
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

/** pose channels (radians / blocks) */
interface Pose { aRx: number; aRy: number; aRz: number; aLx: number; aLy: number; aLz: number; lRx: number; lRz: number; lLx: number; lLz: number; hx: number; hy: number; hz: number; rx: number; ry: number; rz: number; lift: number }
const zero = (): Pose => ({ aRx: 0, aRy: 0, aRz: 0, aLx: 0, aLy: 0, aLz: 0, lRx: 0, lRz: 0, lLx: 0, lLz: 0, hx: 0, hy: 0, hz: 0, rx: 0, ry: 0, rz: 0, lift: 0 });
const mix = (a: Pose, b: Pose, f: number): Pose => { const o = zero(); for (const k of Object.keys(o) as (keyof Pose)[]) o[k] = a[k] + (b[k] - a[k]) * f; return o; };
const ss = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
const easeIO = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const TAU = Math.PI * 2;
// arm conventions (Minecraft model): rotation.x < 0 lifts the arm forward / up, the right arm splays out with rotation.z > 0

function wave(t: number): Pose {
  const p = zero();
  const w = Math.sin(t * 10.5); // ~1.7 waves per second
  p.aRx = -2.75; p.aRz = 0.35 + w * 0.42; p.aRy = 0.15;
  p.aLx = 0.12; p.aLz = -0.12;
  p.hz = -w * 0.06; p.hx = -0.12 + Math.sin(t * 5.2) * 0.04; p.hy = 0.12;
  p.rz = w * 0.025; p.lift = Math.abs(Math.sin(t * 5.25)) * 0.02;
  return p;
}

/** four dance moves, 3 s each, crossfaded, on a 120 bpm beat */
function danceMove(m: number, t: number): Pose {
  const p = zero();
  const b = t * Math.PI * 2; // 1 cycle per second = 2 beats
  const bounce = Math.abs(Math.sin(b)) * 0.09;
  switch (m) {
    case 0: { // arm pumps: hands up in turns, knees bounce
      p.aRx = -2.6 + Math.sin(b) * 0.55; p.aLx = -2.6 - Math.sin(b) * 0.55;
      p.aRz = 0.25; p.aLz = -0.25;
      p.lRx = Math.max(0, Math.sin(b)) * 0.45; p.lLx = Math.max(0, -Math.sin(b)) * 0.45;
      p.hx = Math.sin(b * 2) * 0.12; p.lift = bounce; p.rz = Math.sin(b) * 0.05;
      break;
    }
    case 1: { // floss: arms swing across the body, hips go the other way
      const s = Math.sin(b * 1.5);
      p.aRx = 0.25 * Math.cos(b * 3); p.aLx = -0.25 * Math.cos(b * 3);
      p.aRz = s * 0.85; p.aLz = s * 0.85;
      p.rz = -s * 0.1; p.ry = -s * 0.12;
      p.lRz = -s * 0.1; p.lLz = -s * 0.1;
      p.hz = s * 0.1; p.lift = Math.abs(Math.cos(b * 1.5)) * 0.04;
      break;
    }
    case 2: { // running man: legs slide, arms punch forward
      p.lRx = Math.sin(b) * 0.85; p.lLx = -Math.sin(b) * 0.85;
      p.aRx = -1.25 - Math.sin(b) * 0.45; p.aLx = -1.25 + Math.sin(b) * 0.45;
      p.aRz = 0.15; p.aLz = -0.15;
      p.lift = bounce * 1.3; p.hx = 0.1 + Math.sin(b * 2) * 0.08; p.rx = 0.06;
      break;
    }
    default: { // spin and clap above the head
      const f = (t % 3) / 3;
      p.ry = easeIO(Math.min(1, f * 1.6)) * TAU;
      const c = Math.abs(Math.sin(b * 1.5));
      p.aRx = -2.9; p.aLx = -2.9; p.aRz = 0.05 + c * 0.35; p.aLz = -0.05 - c * 0.35;
      p.lift = bounce; p.hx = -0.25;
      p.lRz = 0.08; p.lLz = -0.08;
    }
  }
  return p;
}
function dance(t: number): Pose {
  const seg = 3, i = Math.floor(t / seg), f = (t % seg) / seg;
  const a = danceMove(i % 4, t), nb = danceMove((i + 1) % 4, t);
  return f > 0.88 ? mix(a, nb, ss((f - 0.88) / 0.12)) : a;
}

/** 1.1.1 "Hard Dance" (rave): six hard moves on a 128 bpm techno beat, 8 beats each - goes on until you walk away */
export const RAVE_BPM = 128;
const RV_POSES: [number, number, number, number][] = [ // aRx, aRz, aLx, aLz for the robot snaps
  [-0.1, 1.55, -0.1, -1.55], [-2.95, 0.15, 0.05, -0.1], [-1.57, 0.05, -1.57, -0.05], [-2.6, 1.0, -0.4, -1.1],
];
function raveMove(m: number, t: number): Pose {
  const p = zero();
  const beat = t * RAVE_BPM / 60, ph = beat % 1, e = Math.exp(-ph * 7); // e: a hard hit on every beat
  const bounce = Math.abs(Math.sin(Math.PI * beat)) * 0.12;
  const alt = Math.floor(beat) % 2 ? 1 : -1;
  switch (m) {
    case 0: { // shuffle: legs kick on every beat, fists punch the air in turns
      p.lRx = Math.sin(Math.PI * beat) * 0.95; p.lLx = -Math.sin(Math.PI * beat) * 0.95;
      p.lRz = 0.08; p.lLz = -0.08;
      p.aRx = -1.1 - (alt > 0 ? e * 1.8 : 0); p.aLx = -1.1 - (alt < 0 ? e * 1.8 : 0);
      p.aRz = 0.3; p.aLz = -0.3;
      p.lift = bounce; p.rz = Math.sin(Math.PI * beat) * 0.08; p.ry = Math.sin(Math.PI * beat * 0.5) * 0.35;
      p.hx = -0.1 + e * 0.25;
      break;
    }
    case 1: { // headbang with the rock horns up
      p.rx = 0.18 + e * 0.38; p.hx = -0.35 + e * 0.95;
      p.aRx = -2.75 + e * 0.45; p.aLx = -2.75 + e * 0.45; p.aRz = 0.45; p.aLz = -0.45;
      p.lRx = -0.25 * e; p.lLx = -0.25 * e; p.lRz = 0.15; p.lLz = -0.15;
      p.lift = -0.09 * e;
      break;
    }
    case 2: { // windmill: both arms spin full circles, wide stance, body sways
      const a = ((beat * 0.5) % 1) * TAU;
      p.aRx = -a; p.aLx = -a - Math.PI; p.aRz = 0.2; p.aLz = -0.2;
      p.lRz = 0.22; p.lLz = -0.22;
      p.rz = Math.sin(a) * 0.12; p.ry = Math.sin(a) * 0.25; p.lift = bounce * 0.7;
      p.hx = Math.sin(a * 2) * 0.15;
      break;
    }
    case 3: { // robot: the arms snap into a new pose on every beat
      const i = Math.floor(beat) % 4, j = (i + 3) % 4, f = ss(ph * 6);
      const A = RV_POSES[j], Bp = RV_POSES[i];
      p.aRx = lerp(A[0], Bp[0], f); p.aRz = lerp(A[1], Bp[1], f); p.aLx = lerp(A[2], Bp[2], f); p.aLz = lerp(A[3], Bp[3], f);
      const r0 = [0.45, -0.45, 0, 0.9][j], r1 = [0.45, -0.45, 0, 0.9][i];
      p.ry = lerp(r0, r1, f); p.hy = -p.ry * 0.5;
      p.lRx = -0.2 * e; p.lLx = -0.2 * e; p.lift = -0.05 * e;
      break;
    }
    case 4: { // jump spin every 4 beats, fist pumps in between
      if (Math.floor(beat) % 4 === 0) {
        const f = ph;
        p.lift = 4 * 1.0 * f * (1 - f); p.ry = easeIO(f) * TAU;
        const tk = Math.sin(f * Math.PI);
        p.aRx = -2.95; p.aLx = -2.95; p.aRz = 0.35; p.aLz = -0.35;
        p.lRx = -0.9 * tk; p.lLx = -0.9 * tk;
      } else {
        p.aRx = -2.2 - e * 0.8; p.aRz = 0.2; p.aLx = -0.5; p.aLz = -0.25;
        p.lift = bounce; p.hx = -0.2 + e * 0.3; p.lRx = Math.max(0, Math.sin(Math.PI * beat)) * 0.4; p.lLx = Math.max(0, -Math.sin(Math.PI * beat)) * 0.4;
      }
      break;
    }
    default: { // horse ride: hopping from leg to leg, crossed wrists forward
      p.lRx = Math.max(0, Math.sin(Math.PI * beat)) * 0.85; p.lLx = Math.max(0, -Math.sin(Math.PI * beat)) * 0.85;
      p.aRx = -1.35 + e * 0.25; p.aLx = -1.35 + e * 0.25; p.aRz = -0.45; p.aLz = 0.45;
      p.lift = Math.abs(Math.sin(Math.PI * beat * 2)) * 0.1; p.hx = -0.1 + e * 0.3; p.rx = 0.08;
      p.rz = alt * 0.06;
    }
  }
  return p;
}
function rave(t: number): Pose {
  const beats = t * RAVE_BPM / 60, i = Math.floor(beats / 8), f = (beats % 8) / 8;
  const a = raveMove(i % 6, t), nb = raveMove((i + 1) % 6, t);
  return f > 0.9 ? mix(a, nb, ss((f - 0.9) / 0.1)) : a;
}

/** 1.1.2 "ULTRA": seven brutal moves on a 150 bpm phonk beat, 8 beats each - electro whips, power stomps, a tornado spin,
 * jump splits, a breakdance windmill on the floor, backflips and a one-hand freeze. Goes on until you walk away. */
export const ULTRA_BPM = 150;
export const ultraMoveOf = (t: number) => Math.floor(t * ULTRA_BPM / 60 / 8) % 7;
function ultraMove(m: number, t: number): Pose {
  const p = zero();
  const beat = t * ULTRA_BPM / 60, ph = beat % 1, e = Math.exp(-ph * 8);
  const alt = Math.floor(beat) % 2 ? 1 : -1, sb = Math.sin(Math.PI * beat);
  switch (m) {
    case 0: { // electro whips: the arms lash around the head in turns, quick steps, snapping turns
      const a = beat * Math.PI;
      p.aRx = -2.3 + Math.sin(a) * 0.9; p.aRz = 0.7 + Math.cos(a) * 0.7;
      p.aLx = -2.3 - Math.sin(a) * 0.9; p.aLz = -0.7 + Math.cos(a) * 0.7;
      p.lRx = Math.max(0, sb) * 0.7; p.lLx = Math.max(0, -sb) * 0.7;
      p.ry = alt * 0.35 * (1 - e * 0.3); p.hy = -p.ry * 0.6; p.hx = -0.15 + e * 0.2;
      p.lift = Math.abs(sb) * 0.1;
      break;
    }
    case 1: { // power stomps: a knee goes up high, then slams down with both fists and the head
      const up = 1 - e;
      if (alt > 0) { p.lRx = -1.5 * up; p.lLx = 0.1; } else { p.lLx = -1.5 * up; p.lRx = 0.1; }
      p.aRx = -0.4 - up * 1.6 + e * 0.9; p.aLx = p.aRx; p.aRz = 0.35; p.aLz = -0.35;
      p.hx = -0.3 + e * 0.9; p.rx = e * 0.35 - up * 0.08; p.lift = -0.1 * e + up * 0.06;
      break;
    }
    case 2: { // tornado: full spin on every beat, arms out like blades, legs cross
      p.ry = beat * TAU; p.aRz = 1.55; p.aLz = -1.55; p.aRx = Math.sin(beat * TAU) * 0.2; p.aLx = -p.aRx;
      p.lRz = -0.12; p.lLz = 0.12; p.lRx = sb * 0.3; p.lLx = -sb * 0.3;
      p.lift = 0.08 + Math.abs(sb) * 0.12; p.hx = -0.2;
      break;
    }
    case 3: { // jump splits: up in the air every 2 beats with the legs split wide and the arms in a V
      const f = (beat % 2) / 2, s2 = Math.sin(f * Math.PI);
      p.lift = 4 * 1.25 * f * (1 - f);
      p.lRz = 1.35 * s2; p.lLz = -1.35 * s2;
      p.aRx = -2.8 * s2; p.aLx = p.aRx; p.aRz = 0.2 + 0.5 * s2; p.aLz = -p.aRz;
      p.hx = -0.35 * s2; p.ry = Math.floor(beat / 2) % 2 ? 0.4 : -0.4;
      if (f > 0.85) { const c = (f - 0.85) / 0.15; p.lRx = -0.5 * c; p.lLx = -0.5 * c; p.lift -= 0.08 * c; }
      break;
    }
    case 4: { // windmill: flat on the floor spinning around, legs scissoring in a V
      const sp = beat * Math.PI;
      p.rx = 1.35; p.ry = sp; p.lift = -0.62 + Math.abs(Math.sin(sp)) * 0.1;
      const sc = Math.sin(sp * 2);
      p.lRz = 0.95 + sc * 0.35; p.lLz = -0.95 + sc * 0.35; p.lRx = sc * 0.5; p.lLx = -sc * 0.5;
      p.aRx = -1.4 + Math.cos(sp) * 0.6; p.aLx = -1.4 - Math.cos(sp) * 0.6; p.aRz = 0.6; p.aLz = -0.6;
      p.hx = -0.5;
      break;
    }
    case 5: { // backflip on every 4 beats, fist pumps + headbang in between
      const b4 = beat % 4;
      if (b4 < 1.6) {
        const f = b4 / 1.6, tuck = Math.sin(f * Math.PI);
        p.lift = 4 * 1.55 * f * (1 - f); p.rx = -easeIO(f) * TAU;
        p.aRx = -1.6 * tuck; p.aLx = p.aRx; p.lRx = -1.5 * tuck; p.lLx = p.lRx; p.hx = 0.35 * tuck;
      } else {
        p.aRx = -2.9 + e * 0.8; p.aLx = -0.4; p.aRz = 0.25; p.aLz = -0.3;
        p.hx = -0.3 + e * 0.8; p.rx = e * 0.2; p.lift = -0.06 * e;
        p.lRx = Math.max(0, sb) * 0.4; p.lLx = Math.max(0, -sb) * 0.4;
      }
      break;
    }
    default: { // freeze: upside down on one hand, legs split, pumps on the beat
      p.rx = Math.PI; p.lift = 0.48 + e * 0.06; p.ry = Math.sin(beat * 0.25) * 0.6;
      p.aRx = -3.05; p.aRz = 0.1; p.aLx = -1.2; p.aLz = -1.4 + e * 0.3;
      p.lRz = 0.55 + Math.sin(beat * 0.5) * 0.15; p.lLz = -0.95; p.lRx = -0.3; p.lLx = 0.4 + e * 0.2;
      p.hx = 0.4;
    }
  }
  return p;
}
function ultra(t: number): Pose {
  const beats = t * ULTRA_BPM / 60, i = Math.floor(beats / 8), f = (beats % 8) / 8;
  const a = ultraMove(i % 7, t), nb = ultraMove((i + 1) % 7, t);
  return f > 0.93 ? mix(a, nb, ss((f - 0.93) / 0.07)) : a;
}
/** drinking: the cup comes to the mouth, the head tips back, three gulps, the cup goes down */
function drink(t: number): Pose {
  const p = zero();
  const up = ss(t / 0.35) * (1 - ss((t - 1.85) / 0.3));
  const g = Math.max(0, Math.sin((t - 0.35) * 9)) * up;
  p.aRx = -1.55 * up - g * 0.08; p.aRz = -0.42 * up; p.aRy = -0.2 * up;
  p.hx = -0.35 * up - g * 0.05; p.hy = 0.1 * up;
  p.aLx = 0.05; p.aLz = -0.08 * up;
  return p;
}

/** triple backflip: crouch, launch, three turns in the air (tucked), landing */
function flip(t: number): Pose {
  const p = zero();
  const T0 = 0.38, T1 = 1.95; // take-off / landing
  if (t < T0) {
    const c = ss(t / T0);
    p.lift = -0.16 * c; p.aRx = 0.9 * c; p.aLx = 0.9 * c; p.lRx = -0.5 * c; p.lLx = -0.5 * c; p.rx = 0.25 * c; p.hx = 0.2 * c;
  } else if (t < T1) {
    const f = (t - T0) / (T1 - T0);
    p.lift = 4 * 1.7 * f * (1 - f); // 1.7 blocks high
    p.rx = -easeIO(f) * 3 * TAU; // backwards
    const tuck = Math.sin(Math.min(1, f * 1.15) * Math.PI);
    p.aRx = -1.6 * tuck + 0.9 * (1 - tuck) * (f < 0.2 ? 1 : 0); p.aLx = p.aRx;
    p.aRz = 0.2 * tuck; p.aLz = -0.2 * tuck;
    p.lRx = -1.5 * tuck; p.lLx = -1.5 * tuck; p.hx = 0.35 * tuck;
  } else {
    const f = Math.min(1, (t - T1) / 0.45);
    const c = Math.sin(f * Math.PI); // squash on landing, then stand up
    p.lift = -0.14 * c; p.lRx = -0.45 * c; p.lLx = -0.45 * c; p.rx = 0.2 * c;
    // arms up: "ta-da!"
    p.aRx = -2.4 * ss(f * 1.5); p.aLx = p.aRx; p.aRz = 0.45 * ss(f * 1.5); p.aLz = -p.aRz;
  }
  return p;
}

/** 1.0.8 "Ascension": gathers power, floats up with arms spread and turns, then slams down with a shockwave */
const ASC = { gather: 0.9, rise: 1.7, turn: 4.5, charge: 5.15, slam: 5.4 };
function ascend(t: number): Pose {
  const p = zero();
  if (t < ASC.gather) { // crouch, arms crossed, head down
    const c = ss(t / 0.5);
    p.lift = -0.14 * c; p.lRx = -0.35 * c; p.lLx = -0.35 * c; p.rx = 0.12 * c;
    p.aRx = -1.3 * c; p.aLx = -1.3 * c; p.aRz = -0.55 * c; p.aLz = -0.55 * c; p.hx = 0.45 * c;
  } else if (t < ASC.turn) {
    const f = ss((t - ASC.gather) / (ASC.rise - ASC.gather)); // 0..1 rising
    const bob = Math.sin((t - ASC.gather) * 2.4) * 0.07 * f;
    p.lift = lerp(-0.14, 1.25, f) + bob;
    const br = Math.sin(t * 2.4) * 0.08;
    p.aRx = lerp(-1.3, -0.25, f); p.aLx = p.aRx; p.aRz = lerp(-0.55, 1.35 + br, f); p.aLz = p.aRz;
    p.hx = lerp(0.45, -0.38, f); p.rx = lerp(0.12, -0.05, f);
    p.lRx = lerp(-0.35, 0.1 + Math.sin(t * 1.6) * 0.08, f); p.lLx = lerp(-0.35, 0.28 - Math.sin(t * 1.6) * 0.08, f);
    p.lRz = 0.04 * f; p.lLz = 0.04 * f;
    p.ry = easeIO(Math.max(0, Math.min(1, (t - ASC.rise) / (ASC.turn - ASC.rise)))) * TAU;
  } else if (t < ASC.charge) { // fists up over the head, rise a little more
    const f = ss((t - ASC.turn) / (ASC.charge - ASC.turn));
    p.lift = 1.25 + 0.3 * f; p.ry = 0;
    p.aRx = lerp(-0.25, -2.95, f); p.aLx = p.aRx; p.aRz = lerp(1.35, 0.15, f); p.aLz = p.aRz;
    p.hx = lerp(-0.38, -0.2, f); p.lRx = 0.1 - 0.4 * f; p.lLx = 0.28 - 0.1 * f; p.rx = -0.12 * f;
  } else if (t < ASC.slam) { // dive down
    const f = (t - ASC.charge) / (ASC.slam - ASC.charge), e = f * f;
    p.lift = 1.55 * (1 - e); p.ry = 0;
    p.aRx = lerp(-2.95, -0.7, e); p.aLx = p.aRx; p.aRz = 0.15; p.aLz = 0.15;
    p.rx = lerp(-0.12, 0.38, e); p.hx = 0.2; p.lRx = lerp(-0.3, -0.8, e); p.lLx = lerp(0.18, 0.4, e);
  } else { // landing pose on one knee, then stand up
    const f = (t - ASC.slam) / (6.6 - ASC.slam);
    const hold = f < 0.45 ? 1 : 1 - ss((f - 0.45) / 0.55);
    p.ry = 0; p.lift = -0.3 * hold; p.rx = 0.38 * hold; p.hx = 0.2 * hold - 0.15 * (1 - hold);
    p.aRx = -0.7 * hold; p.aLx = -0.7 * hold; p.aRz = 0.15 * hold; p.aLz = 0.15 * hold;
    p.lRx = -0.8 * hold - 0.15 * (1 - hold) * Math.sin(f * 9); p.lLx = 0.4 * hold;
  }
  return p;
}

/** 1.0.8 "Headspin": a breakdance spin on the head with the legs in a V, then a flip back onto the feet */
const HS = { down: 0.45, flip: 0.85, spin: 4.85, up: 5.4 };
function headspin(t: number): Pose {
  const p = zero();
  if (t < HS.down) { // crouch, hands down to the floor
    const c = ss(t / HS.down);
    p.lift = -0.12 * c; p.rx = 0.55 * c; p.aRx = -1.1 * c; p.aLx = -1.1 * c; p.lRx = -0.4 * c; p.lLx = -0.4 * c;
  } else if (t < HS.flip) { // tip over onto the head
    const f = easeIO((t - HS.down) / (HS.flip - HS.down));
    p.rx = lerp(0.55, Math.PI, f); p.lift = Math.sin(f * Math.PI) * 0.25 - 0.12 * (1 - f);
    p.aRx = lerp(-1.1, -0.2, f); p.aLx = p.aRx; p.aRz = 1.1 * f; p.aLz = p.aRz;
    p.lRx = lerp(-0.4, 0, f); p.lLx = p.lRx; p.lRz = 0.7 * f; p.lLz = 0.7 * f;
  } else if (t < HS.spin) {
    const f = (t - HS.flip) / (HS.spin - HS.flip);
    // 9 turns: slow - fast - slow
    p.ry = TAU * 9 * (f - Math.sin(TAU * f) / TAU);
    p.rx = Math.PI + Math.sin(t * 7) * 0.05; p.rz = Math.cos(t * 7) * 0.05;
    const sw = Math.sin(t * 5);
    p.lRz = 0.75 + sw * 0.18; p.lLz = 0.75 - sw * 0.18; p.lRx = Math.sin(t * 3) * 0.2; p.lLx = -p.lRx;
    p.aRz = 1.25 + Math.sin(t * 9) * 0.08; p.aLz = p.aRz; p.aRx = -0.15; p.aLx = -0.15;
    p.hx = -0.2;
  } else if (t < HS.up) { // kick over back onto the feet
    const f = easeIO((t - HS.spin) / (HS.up - HS.spin));
    p.ry = TAU * 9; p.rx = lerp(Math.PI, TAU, f); p.lift = Math.sin(f * Math.PI) * 0.55;
    p.lRz = 0.75 * (1 - f); p.lLz = p.lRz; p.aRz = 1.25 * (1 - f); p.aLz = p.aRz;
    p.lRx = -0.9 * Math.sin(f * Math.PI); p.lLx = p.lRx;
  } else { // "ta-da"
    const f = Math.min(1, (t - HS.up) / 0.35), c = Math.sin(Math.min(1, f) * Math.PI);
    p.ry = TAU * 9; p.rx = TAU + 0.15 * c; p.lift = -0.12 * c; p.lRx = -0.35 * c; p.lLx = -0.35 * c;
    const up = ss((t - HS.up) / 0.4) * (1 - ss((t - 5.9) / 0.3));
    p.aRx = -2.5 * up; p.aLx = p.aRx; p.aRz = 0.5 * up; p.aLz = p.aRz;
  }
  return p;
}

// ------------------------------------------------------------------ effects of the paid emotes
function canvasTex(S: number, draw: (g: CanvasRenderingContext2D, S: number) => void) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  draw(cv.getContext('2d')!, S);
  return new THREE.CanvasTexture(cv);
}
const texCache: Record<string, THREE.CanvasTexture> = {};
const T = {
  glow: () => (texCache.glow ??= canvasTex(64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); })),
  ring: () => (texCache.ring ??= canvasTex(128, (g) => { const r = g.createRadialGradient(64, 64, 40, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.7, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })),
  runes: () => (texCache.runes ??= canvasTex(128, (g) => {
    g.translate(64, 64);
    const ring = (r: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
    g.shadowColor = '#fff2b0'; g.shadowBlur = 6;
    ring(60, 3, '#fff6c8'); ring(52, 2, '#ffd25e'); ring(30, 2, '#9ff3ff');
    for (let i = 0; i < 6; i++) { // hexagram
      const a = (i / 6) * Math.PI * 2, b = ((i + 2) / 6) * Math.PI * 2;
      g.strokeStyle = '#ffe9a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(Math.cos(a) * 52, Math.sin(a) * 52); g.lineTo(Math.cos(b) * 52, Math.sin(b) * 52); g.stroke();
    }
    g.fillStyle = '#fff6c8';
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.save(); g.rotate(a); g.fillRect(-2, -58, 4, i % 2 ? 3 : 5); g.restore(); }
  })),
  beam: () => (texCache.beam ??= canvasTex(64, (g) => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.6, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const h = g.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = h; g.fillRect(0, 0, 64, 64); })),
  swirl: () => (texCache.swirl ??= canvasTex(128, (g) => {
    g.translate(64, 64);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 60; i++) {
      const a = (k / 3) * Math.PI * 2 + (i / 60) * Math.PI * 1.1, r = 50 + Math.sin(i / 9) * 4;
      g.fillStyle = `rgba(255,255,255,${(i / 60) ** 2})`; g.fillRect(Math.cos(a) * r - 2, Math.sin(a) * r - 2, 4, 4);
    }
  })),
};
const add = (c: number, op = 1, map?: THREE.Texture) => new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const spr = (c: number) => new THREE.SpriteMaterial({ map: T.glow(), color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
interface Part { s: THREE.Sprite; p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number }
abstract class EmoteFx {
  readonly group = new THREE.Group();
  protected mats: THREE.Material[] = [];
  protected geos: THREE.BufferGeometry[] = [];
  protected parts: Part[] = [];
  protected m<M extends THREE.Material>(x: M) { this.mats.push(x); return x; }
  protected g<G extends THREE.BufferGeometry>(x: G) { this.geos.push(x); return x; }
  protected spawn(c: number, p: THREE.Vector3, v: THREE.Vector3, life: number, size: number) {
    let q = this.parts.find((x) => x.life <= 0);
    if (!q) { if (this.parts.length > 70) return; const s = new THREE.Sprite(this.m(spr(c))); this.group.add(s); q = { s, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0.1 }; this.parts.push(q); }
    (q.s.material as THREE.SpriteMaterial).color.setHex(c);
    q.p.copy(p); q.v.copy(v); q.life = q.max = life; q.size = size; q.s.visible = true;
  }
  protected tickParts(dt: number, grav = 0) {
    for (const q of this.parts) {
      if (q.life <= 0) { q.s.visible = false; continue; }
      q.life -= dt; q.v.y -= grav * dt; q.p.addScaledVector(q.v, dt);
      const k = Math.max(0, q.life / q.max);
      q.s.position.copy(q.p); q.s.scale.setScalar(q.size * (0.4 + 0.6 * k));
      (q.s.material as THREE.SpriteMaterial).opacity = Math.min(1, k * 2);
    }
  }
  abstract update(t: number, dt: number, lift: number): void;
  dispose() { this.group.removeFromParent(); this.mats.forEach((x) => x.dispose()); this.geos.forEach((x) => x.dispose()); }
}
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
class AscendFx extends EmoteFx {
  private circle: THREE.Mesh; private beam: THREE.Mesh; private wave: THREE.Mesh; private wave2: THREE.Mesh; private halo: THREE.Sprite;
  private slammed = false; private acc = 0;
  constructor() {
    super();
    this.circle = new THREE.Mesh(this.g(new THREE.PlaneGeometry(3.2, 3.2)), this.m(add(0xffe7a0, 0, T.runes())));
    this.circle.rotation.x = -Math.PI / 2; this.circle.position.y = 0.04;
    this.beam = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.75, 0.95, 5, 24, 1, true)), this.m(add(0xfff0b8, 0, T.beam())));
    this.beam.position.y = 2.5;
    this.wave = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1, 1)), this.m(add(0xfff3c4, 0, T.ring())));
    this.wave.rotation.x = -Math.PI / 2; this.wave.position.y = 0.08;
    this.wave2 = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1, 1)), this.m(add(0x8ff0ff, 0, T.ring())));
    this.wave2.rotation.x = -Math.PI / 2; this.wave2.position.y = 0.12;
    this.halo = new THREE.Sprite(this.m(spr(0xfff2c0)));
    this.group.add(this.circle, this.beam, this.wave, this.wave2, this.halo);
  }
  update(t: number, dt: number, lift: number) {
    const a = ASC;
    // rune circle: grows while gathering, spins, fades after the slam
    const on = ss(t / a.gather) * (1 - ss((t - a.slam - 0.2) / 0.6));
    const cm = this.circle.material as THREE.MeshBasicMaterial;
    cm.opacity = on * (0.75 + 0.25 * Math.sin(t * 6)); this.circle.rotation.z += dt * (0.6 + on);
    this.circle.scale.setScalar(0.4 + 0.6 * ss(t / a.gather) + (t > a.slam ? (t - a.slam) * 0.6 : 0));
    // light pillar while floating
    const bm = this.beam.material as THREE.MeshBasicMaterial;
    bm.opacity = 0.3 * ss((t - a.gather) / 0.5) * (1 - ss((t - a.turn) / 0.5)); this.beam.rotation.y += dt * 1.5;
    // glow around the body
    const hm = this.halo.material as THREE.SpriteMaterial;
    const charge = ss((t - a.turn) / (a.charge - a.turn)) * (t < a.slam ? 1 : 0);
    hm.opacity = Math.min(1, 0.22 * ss((t - a.gather) / 0.6) * (t < a.slam ? 1 : 0) + charge * 0.45);
    this.halo.position.set(0, 0.95 + lift, 0); this.halo.scale.setScalar(1.6 + charge * 1.2 + Math.sin(t * 8) * 0.08);
    // gathering motes spiral in, then rise around the pillar
    this.acc += dt;
    while (this.acc > 0.03) {
      this.acc -= 0.03;
      if (t < a.gather) { const an = Math.random() * TAU, r = 1.6; _p.set(Math.cos(an) * r, 0.2 + Math.random() * 1.6, Math.sin(an) * r); _q.copy(_p).multiplyScalar(-1.7).setY(0.3); this.spawn(Math.random() < 0.5 ? 0xfff0a0 : 0x9ff3ff, _p, _q, 0.6, 0.18); }
      else if (t < a.charge) { const an = Math.random() * TAU, r = 0.6 + Math.random() * 0.6; _p.set(Math.cos(an) * r, Math.random() * 0.5, Math.sin(an) * r); _q.set(-Math.sin(an) * 0.6, 1.4 + Math.random(), Math.cos(an) * 0.6); this.spawn(Math.random() < 0.6 ? 0xffe9a0 : 0xffffff, _p, _q, 1.4, 0.14); }
    }
    if (t >= a.slam && !this.slammed) { // shockwave + burst
      this.slammed = true;
      for (let i = 0; i < 46; i++) { const an = (i / 46) * TAU; _p.set(Math.cos(an) * 0.3, 0.1, Math.sin(an) * 0.3); _q.set(Math.cos(an) * (3 + Math.random() * 2), 1 + Math.random() * 2.5, Math.sin(an) * (3 + Math.random() * 2)); this.spawn(i % 3 ? 0xffe28a : 0x9ff3ff, _p, _q, 0.7 + Math.random() * 0.4, 0.22); }
    }
    const wt = t - a.slam;
    const w1 = this.wave.material as THREE.MeshBasicMaterial, w2 = this.wave2.material as THREE.MeshBasicMaterial;
    if (wt > 0) { const f = Math.min(1, wt / 0.7); this.wave.scale.setScalar(0.5 + f * 7); w1.opacity = (1 - f) * 1; const f2 = Math.min(1, Math.max(0, wt - 0.12) / 0.8); this.wave2.scale.setScalar(0.3 + f2 * 5); w2.opacity = (1 - f2) * 0.9 * (wt > 0.12 ? 1 : 0); }
    else { w1.opacity = 0; w2.opacity = 0; }
    this.tickParts(dt, t > a.slam ? 6 : 0);
  }
}
class HeadspinFx extends EmoteFx {
  private rings: THREE.Mesh[] = []; private acc = 0; private puffed = 0;
  constructor() {
    super();
    const cols = [0xff5fd2, 0x5ff0ff, 0xfff05f];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1, 1)), this.m(add(cols[i], 0, T.swirl())));
      r.rotation.x = -Math.PI / 2; r.position.y = 0.25 + i * 0.55; this.rings.push(r); this.group.add(r);
    }
  }
  update(t: number, dt: number) {
    const a = HS;
    const f = Math.max(0, Math.min(1, (t - a.flip) / (a.spin - a.flip)));
    const sp = t > a.flip && t < a.spin ? 1 - Math.cos(TAU * f) : 0; // 0..2, matches the spin speed
    this.rings.forEach((r, i) => {
      r.rotation.z -= dt * (4 + sp * 9) * (i % 2 ? -1 : 1);
      r.scale.setScalar(1.3 + i * 0.35 + sp * 0.3);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.min(1, sp * 0.55) * (0.8 + 0.2 * Math.sin(t * 10 + i));
    });
    this.acc += dt;
    while (this.acc > 0.025) {
      this.acc -= 0.025;
      if (sp > 0.3 && Math.random() < sp * 0.6) { // sparks thrown off the spinning feet
        const an = Math.random() * TAU, h = 1.1 + Math.random() * 0.6;
        _p.set(Math.cos(an) * 0.45, h, Math.sin(an) * 0.45);
        _q.set(-Math.sin(an) * 3.2 + Math.cos(an) * 1.2, 0.6 + Math.random(), Math.cos(an) * 3.2 + Math.sin(an) * 1.2);
        this.spawn([0xff5fd2, 0x5ff0ff, 0xfff05f, 0xffffff][(Math.random() * 4) | 0], _p, _q, 0.5 + Math.random() * 0.3, 0.13);
      }
    }
    // dust puffs when the head touches down and on the landing
    for (const [at, n] of [[a.flip, 1], [a.up, 2]] as const) if (t >= at && this.puffed < n) {
      this.puffed = n;
      for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU; _p.set(0, 0.1, 0); _q.set(Math.cos(an) * 2.2, 0.4 + Math.random() * 0.5, Math.sin(an) * 2.2); this.spawn(0xd8d0e8, _p, _q, 0.5, 0.3); }
    }
    this.tickParts(dt, 1.5);
  }
}
/** 1.1.1 Hard Dance: a disco floor under the feet, rotating club lights and sparks on the beat */
class RaveFx extends EmoteFx {
  private floor: THREE.Mesh; private beams: THREE.Mesh[] = []; private glow: THREE.Sprite; private lastBeat = -1;
  private static COLS = [0xff2fd0, 0x2ff3ff, 0xfff02f, 0x7a3bff, 0x3bff6a];
  constructor() {
    super();
    const tex = canvasTex(64, (g) => { // 4x4 disco tiles
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.35)'; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); }
    });
    tex.magFilter = THREE.NearestFilter;
    this.floor = new THREE.Mesh(this.g(new THREE.PlaneGeometry(2.4, 2.4)), this.m(add(0xff2fd0, 0, tex)));
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = 0.03;
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.05, 0.6, 4.2, 12, 1, true)), this.m(add(RaveFx.COLS[i], 0, T.beam())));
      b.geometry.translate(0, -2.1, 0); // cone hangs down from its tip
      this.beams.push(b); this.group.add(b);
    }
    this.glow = new THREE.Sprite(this.m(spr(0xff2fd0)));
    this.group.add(this.floor, this.glow);
  }
  update(t: number, dt: number) {
    const beat = t * RAVE_BPM / 60, bi = Math.floor(beat), ph = beat % 1, e = Math.exp(-ph * 6);
    const on = ss(t / 0.6);
    const col = RaveFx.COLS[bi % RaveFx.COLS.length];
    const fm = this.floor.material as THREE.MeshBasicMaterial;
    fm.color.setHex(col); fm.opacity = on * (0.35 + 0.5 * e);
    this.floor.rotation.z = (bi % 2) * (Math.PI / 2);
    this.floor.scale.setScalar(1 + e * 0.12);
    this.beams.forEach((b, i) => {
      const a = t * (1.3 + i * 0.4) + (i / 3) * TAU;
      b.position.set(Math.cos(a) * 1.4, 4.4, Math.sin(a) * 1.4);
      b.rotation.set(Math.sin(t * 1.7 + i) * 0.35, 0, Math.cos(a) * 0.32);
      const m = b.material as THREE.MeshBasicMaterial;
      m.color.setHex(RaveFx.COLS[(bi + i) % RaveFx.COLS.length]); m.opacity = on * (0.18 + 0.22 * e);
    });
    const gm = this.glow.material as THREE.SpriteMaterial;
    gm.color.setHex(col); gm.opacity = on * 0.25 * e; this.glow.position.set(0, 1, 0); this.glow.scale.setScalar(2.2 + e);
    if (bi !== this.lastBeat) { // sparks fly off on the beat (more on the 1 of every bar)
      this.lastBeat = bi;
      const n = bi % 4 === 0 ? 16 : 6;
      for (let i = 0; i < n; i++) { const an = Math.random() * TAU; _p.set(Math.cos(an) * 0.4, 0.2 + Math.random() * 1.6, Math.sin(an) * 0.4); _q.set(Math.cos(an) * (1.5 + Math.random() * 2), 1.5 + Math.random() * 2, Math.sin(an) * (1.5 + Math.random() * 2)); this.spawn(RaveFx.COLS[(Math.random() * 5) | 0], _p, _q, 0.6 + Math.random() * 0.3, 0.14); }
    }
    this.tickParts(dt, 5);
  }
}
/** 1.1.2 ULTRA: a burning floor, fire pillars, shockwaves on the beat, lightning from the sky, embers and a crimson-gold aura */
class UltraFx extends EmoteFx {
  private floor: THREE.Mesh; private runes: THREE.Mesh; private pillars: THREE.Mesh[] = []; private waves: { m: THREE.Mesh; t: number }[] = [];
  private bolts: { g: THREE.Group; t: number }[] = []; private glow: THREE.Sprite; private lastBeat = -1; private acc = 0;
  private static COLS = [0xff2a2a, 0xff8a00, 0xffd700, 0xff3df0, 0x9b30ff];
  private boltMat = this.m(add(0xd8c8ff, 1)); private boltGeo = this.g(new THREE.BoxGeometry(0.07, 1, 0.07));
  constructor() {
    super();
    this.floor = new THREE.Mesh(this.g(new THREE.PlaneGeometry(3.2, 3.2)), this.m(add(0xff4a00, 0, T.ring())));
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = 0.04;
    this.runes = new THREE.Mesh(this.g(new THREE.PlaneGeometry(2.6, 2.6)), this.m(add(0xffc400, 0, T.runes())));
    this.runes.rotation.x = -Math.PI / 2; this.runes.position.y = 0.06;
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(this.g(new THREE.CylinderGeometry(0.22, 0.32, 1, 10, 1, true)), this.m(add(0xff6a00, 0, T.beam())));
      b.geometry.translate(0, 0.5, 0); b.rotation.x = Math.PI; // bright at the bottom
      this.pillars.push(b); this.group.add(b);
    }
    for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(this.g(new THREE.PlaneGeometry(1, 1)), this.m(add(0xffb000, 0, T.ring()))); w.rotation.x = -Math.PI / 2; w.position.y = 0.09 + i * 0.01; this.waves.push({ m: w, t: 9 }); this.group.add(w); }
    this.glow = new THREE.Sprite(this.m(spr(0xff3a1a)));
    this.group.add(this.floor, this.runes, this.glow);
  }
  /** a jagged bolt from the sky down to (x, z) */
  private bolt(x: number, z: number) {
    let cur = this.bolts.find((b) => b.t <= 0);
    if (!cur) { if (this.bolts.length > 4) return; cur = { g: new THREE.Group(), t: 0 }; this.bolts.push(cur); this.group.add(cur.g); }
    cur.g.clear(); cur.t = 0.28;
    let px = x + (Math.random() - 0.5), py = 9, pz = z + (Math.random() - 0.5);
    while (py > 0.1) {
      const nx = x + (Math.random() - 0.5) * (py / 9) * 1.6, ny = Math.max(0, py - 0.6 - Math.random() * 0.8), nz = z + (Math.random() - 0.5) * (py / 9) * 1.6;
      const seg = new THREE.Mesh(this.boltGeo, this.boltMat);
      const dx = nx - px, dy = ny - py, dz = nz - pz, len = Math.hypot(dx, dy, dz);
      seg.scale.set(1, len, 1); seg.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
      cur.g.add(seg); px = nx; py = ny; pz = nz;
    }
    for (let i = 0; i < 14; i++) { const an = Math.random() * TAU; _p.set(x, 0.1, z); _q.set(Math.cos(an) * 3, 1 + Math.random() * 2, Math.sin(an) * 3); this.spawn(i % 2 ? 0xd8c8ff : 0xffffff, _p, _q, 0.4, 0.2); }
  }
  update(t: number, dt: number, lift: number) {
    const beat = t * ULTRA_BPM / 60, bi = Math.floor(beat), ph = beat % 1, e = Math.exp(-ph * 6), m = ultraMoveOf(t);
    const on = ss(t / 0.5), bar1 = bi % 4 === 0;
    const col = UltraFx.COLS[bi % 3];
    const fm = this.floor.material as THREE.MeshBasicMaterial;
    fm.color.setHex(col); fm.opacity = on * (0.5 + 0.5 * e); this.floor.scale.setScalar(1 + e * 0.25);
    const rm = this.runes.material as THREE.MeshBasicMaterial;
    rm.opacity = on * (0.45 + 0.35 * e); this.runes.rotation.z -= dt * (1.2 + e * 4);
    this.pillars.forEach((b, i) => {
      const a = t * 0.9 + (i / 4) * TAU;
      b.position.set(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7);
      const h = 0.6 + (bar1 ? 2.6 : 1.4) * e + Math.sin(t * 9 + i) * 0.15;
      b.scale.set(1, h, 1); b.position.y = h;
      const mm = b.material as THREE.MeshBasicMaterial; mm.color.setHex(i % 2 ? 0xff3a00 : 0xffa000); mm.opacity = on * (0.35 + 0.4 * e);
    });
    const gm = this.glow.material as THREE.SpriteMaterial;
    gm.color.setHex(col); gm.opacity = on * (0.25 + 0.35 * e); this.glow.position.set(0, 1 + lift, 0); this.glow.scale.setScalar(2.4 + e * 1.2);
    if (bi !== this.lastBeat && t > 0.3) {
      this.lastBeat = bi;
      const w = this.waves.find((x) => x.t > 0.6) ?? this.waves[0]; w.t = 0;
      (w.m.material as THREE.MeshBasicMaterial).color.setHex(bar1 ? 0xffe066 : 0xff5a1a);
      if (bar1 && (m === 1 || m === 3 || m === 5 || m === 6)) this.bolt((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4);
      const n = bar1 ? 26 : 10;
      for (let i = 0; i < n; i++) { const an = Math.random() * TAU; _p.set(Math.cos(an) * 0.5, 0.2 + Math.random() * 1.4 + lift, Math.sin(an) * 0.5); _q.set(Math.cos(an) * (2 + Math.random() * 3), 1.5 + Math.random() * 3, Math.sin(an) * (2 + Math.random() * 3)); this.spawn(UltraFx.COLS[(Math.random() * 5) | 0], _p, _q, 0.5 + Math.random() * 0.4, 0.16); }
    }
    for (const w of this.waves) {
      w.t += dt; const f = Math.min(1, w.t / 0.55);
      w.m.scale.setScalar(0.6 + f * 6); (w.m.material as THREE.MeshBasicMaterial).opacity = on * (1 - f) * 0.9;
    }
    for (const b of this.bolts) { if (b.t > 0) { b.t -= dt; b.g.visible = b.t > 0 && (b.t * 30 | 0) % 3 !== 0; } else b.g.visible = false; }
    this.acc += dt;
    while (this.acc > 0.03) { // embers rising all the time
      this.acc -= 0.03;
      const an = Math.random() * TAU, r = 0.3 + Math.random() * 1.4;
      _p.set(Math.cos(an) * r, 0.1, Math.sin(an) * r); _q.set((Math.random() - 0.5) * 0.4, 1.2 + Math.random() * 1.8, (Math.random() - 0.5) * 0.4);
      this.spawn(Math.random() < 0.5 ? 0xff7a00 : Math.random() < 0.5 ? 0xffd000 : 0xff2a00, _p, _q, 0.9 + Math.random() * 0.6, 0.1);
    }
    this.tickParts(dt, 2.5);
  }
}
/** 1.1.2: the cup in the right hand while drinking (lives on the arm, sizes in skin pixels) */
class DrinkFx extends EmoteFx {
  private cup: DrinkModel;
  constructor(k: number) {
    super();
    this.cup = new DrinkModel(k, false);
    this.cup.group.scale.setScalar(16 * 0.72); this.cup.group.position.set(0, -10.5, 2.6); this.cup.group.rotation.set(1.0, Math.PI / 2, 0);
    this.group.add(this.cup.group);
  }
  update() { /* follows the arm */ }
  dispose() { super.dispose(); this.cup.dispose(); }
}
const fxOf = new WeakMap<Humanoid, { e: EmoteState; fx: EmoteFx }>();
function clearFx(h: Humanoid) { const o = fxOf.get(h); if (o) { o.fx.dispose(); fxOf.delete(h); } }
function tickFx(h: Humanoid, e: EmoteState, dt: number, lift: number) {
  let o = fxOf.get(h);
  if (o && o.e !== e) { clearFx(h); o = undefined; }
  if (!o) {
    const fx = e.k === 'ascend' ? new AscendFx() : e.k === 'headspin' ? new HeadspinFx() : e.k === 'rave' ? new RaveFx() : e.k === 'ultra' ? new UltraFx() : isDrinkEmo(e.k) ? new DrinkFx(Number(e.k[1])) : null;
    if (!fx || !h.root.parent) return;
    if (fx instanceof DrinkFx) h.armR.add(fx.group); else h.root.parent.add(fx.group);
    o = { e, fx }; fxOf.set(h, o);
  }
  o.fx.update(e.t, dt, lift);
}

const _v = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
/**
 * Puts the emote on top of the current pose (fades in and out). baseYaw = the model's normal root yaw.
 * The model root rotates around its middle (0.9 blocks up) so flips look right. Returns false when the emote is over.
 */
export function applyEmote(h: Humanoid, e: EmoteState, dt: number, baseYaw: number): boolean {
  e.t += dt;
  const dur = emoteDur(e.k);
  if (e.t >= dur) { resetRoot(h, baseYaw); return false; }
  const P = e.k === 'wave' ? wave(e.t) : e.k === 'dance' ? dance(e.t) : e.k === 'ascend' ? ascend(e.t) : e.k === 'headspin' ? headspin(e.t) : e.k === 'rave' ? rave(e.t) : e.k === 'ultra' ? ultra(e.t) : isDrinkEmo(e.k) ? drink(e.t) : flip(e.t);
  const w = e.k === 'flip' || e.k === 'headspin' ? 1 : ss(Math.min(e.t / 0.3, (dur - e.t) / 0.35)); // flips have their own in / out
  if (e.k === 'ascend' || e.k === 'headspin' || e.k === 'rave' || e.k === 'ultra' || isDrinkEmo(e.k)) tickFx(h, e, dt, P.lift * w); else clearFx(h);
  const L = (cur: number, v: number) => cur + (v - cur) * w;
  h.armR.rotation.x = L(h.armR.rotation.x, P.aRx); h.armR.rotation.y = L(h.armR.rotation.y, P.aRy); h.armR.rotation.z = L(h.armR.rotation.z, -P.aRz);
  h.armL.rotation.x = L(h.armL.rotation.x, P.aLx); h.armL.rotation.y = L(h.armL.rotation.y, P.aLy); h.armL.rotation.z = L(h.armL.rotation.z, -P.aLz);
  h.legR.rotation.x = L(h.legR.rotation.x, P.lRx); h.legR.rotation.z = L(h.legR.rotation.z, -P.lRz);
  h.legL.rotation.x = L(h.legL.rotation.x, P.lLx); h.legL.rotation.z = L(h.legL.rotation.z, -P.lLz);
  h.head.rotation.x = L(h.head.rotation.x, P.hx); h.head.rotation.y = L(h.head.rotation.y, P.hy); h.head.rotation.z = L(h.head.rotation.z, P.hz);
  // root: yaw + lean / flip around the middle of the body
  const H = 0.9;
  const rx = P.rx * w, rz = P.rz * w, ry = baseYaw + P.ry * w;
  h.root.rotation.order = 'YXZ';
  h.root.rotation.set(rx, ry, rz);
  _e.set(rx, ry, rz, 'YXZ');
  _v.set(0, H, 0).applyEuler(_e);
  h.root.position.set(-_v.x, H - _v.y + P.lift * w, -_v.z);
  return true;
}
export function resetRoot(h: Humanoid, baseYaw: number) {
  clearFx(h);
  h.root.rotation.set(0, baseYaw, 0);
  h.root.position.set(0, 0, 0);
  h.head.rotation.z = 0;
}
