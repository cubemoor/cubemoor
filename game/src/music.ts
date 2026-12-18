// Background music (public/music/theme.mp3), loops quietly in the menu and in the game. Own volume slider in Options.
let el: HTMLAudioElement | null = null;
let vol = 0.4;
let started = false;
let track = 'theme'; // public/music/<track>.mp3 — 'sea' plays in BedWars
/** 1.0.8: Halloween theme (switched on in the admin panel): spooky tracks instead of the normal ones */
let hw = false;
let winter=false;
export function winterMusic(on:boolean){
  if(winter===on)return;
  winter=on;
  if(el){el.pause();el.src=file(track);el.load();if(started)play()}
}
const file = (n: string) => winter && n==='theme' ? `${import.meta.env.BASE_URL}music/frost26.mp3` : `${import.meta.env.BASE_URL}music/${hw && n !== 'granny' ? (n === 'sea' ? 'halloween2' : 'halloween') : n}.mp3`;

function audio(): HTMLAudioElement {
  if (!el) {
    el = new Audio(file(track));
    el.loop = true;
    el.preload = 'auto';
    el.volume = vol * 0.6;
  }
  return el;
}

function play() {
  if (vol <= 0 || document.hidden || document.getElementById('dawn')) return;
  const a = audio();
  if (!a.paused) return;
  const p = a.play() as Promise<void> | undefined;
  p?.catch?.(() => { started = false; });
}

/** switch the background track (keeps volume; restarts from the beginning) */
export function setMusicTrack(name: string) {
  if (name === track) return;
  track = name;
  if (el) { el.pause(); el.src = file(track); el.load(); }
  if (started) play();
}

export function setMusicHalloween(on: boolean) {
  if (on === hw) return;
  hw = on;
  if (el) { el.pause(); el.src = file(track); el.load(); if (started) play(); }
}

export function setMusicVolume(v: number) {
  vol = Math.max(0, Math.min(1, v));
  if (el) el.volume = vol * 0.6;
  if (vol <= 0) el?.pause();
  else if (started) play();
}

/** browsers only allow sound after the first tap / key press */
export function initMusic() {
  const kick = () => { if(document.getElementById('dawn'))return;started = true; play(); };
  window.addEventListener('dawn:exit',(ev)=>{
    const {began,mutedByUser}=(ev as CustomEvent).detail;
    if(!began||mutedByUser||vol<=0)return;
    // Reuse the unlocked audio element, especially on mobile Safari.
    const unlocked=document.getElementById('dawn-player') as HTMLAudioElement|null;
    if(unlocked){
      el?.pause();el=unlocked;el.onplaying=null;el.onpause=null;el.onerror=null;
      el.loop=true;el.volume=vol*0.6;el.src=file(track);el.load();
    }
    started=true;play();
  },{once:true});
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, kick, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) el?.pause();
    else if (started) play();
  });
}

// ------------------------------------------------------------------ 1.1.1: Hard Dance music
// A techno loop synthesised live with WebAudio (128 bpm, A minor): kick, claps, hats, a pumping bass and a lead
// that comes in after the build-up. Plays while you (or a player near you) do the Hard Dance emote.
let rx: AudioContext | null = null, rOut: GainNode | null = null, rTimer = 0, rNext = 0, rStep = 0, rLevel = 0, rIdle = 0;
let noiseBuf: AudioBuffer | null = null;
const RBPM = 128, STEP = 60 / RBPM / 4;
const BASS = [45, 41, 48, 43]; // A1 F1 C2 G1, one per bar
const LEAD = [[69, 72, 76, 72], [65, 69, 72, 69], [72, 76, 79, 76], [67, 71, 74, 71]];
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
function rNoise(a: AudioContext) {
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(); s.buffer = noiseBuf; return s;
}
function env(a: AudioContext, t: number, peak: number, dec: number) { const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); g.connect(rOut!); return g; }
function rSchedule(a: AudioContext, s: number, t: number) {
  const bar = Math.floor(s / 16), st = s % 16, ph = bar % 8, chord = bar % 4;
  const full = ph >= 2; // two bars of build-up, then the drop
  if (st % 4 === 0) { // kick
    const o = a.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(env(a, t, 1.0, 0.32)); o.start(t); o.stop(t + 0.34);
  }
  if (st % 8 === 4 && full) { // clap
    const n = rNoise(a), f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.8;
    n.connect(f); f.connect(env(a, t, 0.45, 0.16)); n.start(t, Math.random() * 0.5); n.stop(t + 0.18);
  }
  { // hats: closed on every 16th, open on the off-beat
    const open = st % 4 === 2, n = rNoise(a), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = open ? 7000 : 9000;
    n.connect(f); f.connect(env(a, t, open ? 0.2 : 0.07, open ? 0.14 : 0.035)); n.start(t, Math.random() * 0.5); n.stop(t + 0.16);
  }
  if (st % 4 !== 0) { // rolling bass between the kicks (sidechain feel)
    const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(BASS[chord] + (st % 4 === 3 ? 12 : 0));
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(full ? 900 : 380, t); f.frequency.exponentialRampToValueAtTime(160, t + STEP * 0.9); f.Q.value = 6;
    o.connect(f); f.connect(env(a, t, 0.32, STEP * 0.95)); o.start(t); o.stop(t + STEP);
  }
  if (full && ph >= 4 && st % 2 === 0) { // lead arpeggio in the second half of the phrase
    const o = a.createOscillator(), o2 = a.createOscillator(); o.type = o2.type = 'square';
    const n = LEAD[chord][(st / 2) % 4]; o.frequency.value = hz(n); o2.frequency.value = hz(n) * 1.006;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
    o.connect(f); o2.connect(f); f.connect(env(a, t, 0.09, STEP * 1.8)); o.start(t); o2.start(t); o.stop(t + STEP * 2); o2.stop(t + STEP * 2);
  }
  if (ph === 1 && st >= 8) { // snare roll + riser into the drop
    const n = rNoise(a), f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600 + (st - 8) * 400;
    n.connect(f); f.connect(env(a, t, 0.12 + (st - 8) * 0.04, 0.09)); n.start(t, Math.random() * 0.5); n.stop(t + 0.1);
  }
}
function rTick() {
  if (!rx) return;
  while (rNext < rx.currentTime + 0.15) { rSchedule(rx, rStep, rNext); rStep++; rNext += STEP; }
}
/** level 0..1 (0 = silent). Call every frame. */
export function raveMusic(level: number, dt: number) {
  const want = Math.max(0, Math.min(1, level)) * vol;
  if (want <= 0.001 && !rTimer) return;
  if (want > 0.001 && !rTimer) {
    try { rx ??= new AudioContext(); } catch { return; }
    if (rx.state === 'suspended') void rx.resume();
    rOut = rx.createGain(); rOut.gain.value = 0; rOut.connect(rx.destination);
    rStep = 0; rNext = rx.currentTime + 0.05; rTimer = window.setInterval(rTick, 25); rTick();
  }
  rLevel += (want - rLevel) * Math.min(1, dt * 4);
  if (rOut && rx) rOut.gain.setTargetAtTime(rLevel * 0.55, rx.currentTime, 0.05);
  duckBg(); // the background music steps aside
  if (want <= 0.001) {
    rIdle += dt;
    if (rIdle > 1.2) { clearInterval(rTimer); rTimer = 0; rOut?.disconnect(); rOut = null; rLevel = 0; duckBg(); }
  } else rIdle = 0;
}

// ------------------------------------------------------------------ 1.1.2: ULTRA music
// A hard drift-phonk loop (150 bpm, C# minor): a distorted 808 kick + sliding bass, the phonk cowbell riff, claps on 2 and 4,
// rolling hats and a siren riser into the drop. Plays while you (or a player near you) do the ULTRA dance.
let ux: AudioContext | null = null, uOut: GainNode | null = null, uDist: WaveShaperNode | null = null, uTimer = 0, uNext = 0, uStep = 0, uLevel = 0, uIdle = 0;
const UBPM = 150, USTEP = 60 / UBPM / 4;
const UBASS = [37, 37, 33, 35]; // C#2 C#2 A1 B1
const BELL = [0, -1, 0, -1, 3, -1, 0, 7, -1, 5, -1, 3, 0, -1, -2, -1]; // semitones over C#5, -1 = rest
function uEnv(t: number, peak: number, dec: number, dist = false) { const a = ux!; const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); g.connect(dist ? uDist! : uOut!); return g; }
function uSchedule(a: AudioContext, s: number, t: number) {
  const bar = Math.floor(s / 16), st = s % 16, ph = bar % 8, chord = bar % 4;
  const drop = ph >= 2;
  const kick = drop ? [0, 6, 8, 11, 14].includes(st) : st % 4 === 0;
  if (kick) { // distorted 808 kick with a long tail
    const o = a.createOscillator(); o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(drop ? hz(UBASS[chord]) : 45, t + 0.09);
    o.connect(uEnv(t, drop ? 0.9 : 0.8, drop ? 0.42 : 0.28, true)); o.start(t); o.stop(t + 0.45);
  }
  if (drop && (st === 4 || st === 12)) { // clap
    const n = rNoise(a), f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.9;
    n.connect(f); f.connect(uEnv(t, 0.5, 0.2)); n.start(t, Math.random() * 0.5); n.stop(t + 0.22);
  }
  { // hats: 16ths, a fast roll at the end of every second bar
    const roll = drop && bar % 2 === 1 && st >= 12;
    for (let r = 0; r < (roll ? 3 : 1); r++) {
      const tt = t + (r * USTEP) / 3, n = rNoise(a), f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 8500;
      n.connect(f); f.connect(uEnv(tt, st % 4 === 2 ? 0.16 : 0.07, 0.04)); n.start(tt, Math.random() * 0.5); n.stop(tt + 0.06);
    }
  }
  if (drop && BELL[st] >= 0) { // the phonk cowbell: two detuned squares through a band-pass
    const k = Math.pow(2, (BELL[st] + (chord === 2 ? -4 : chord === 3 ? -2 : 0)) / 12);
    const o = a.createOscillator(), o2 = a.createOscillator(); o.type = o2.type = 'square';
    o.frequency.value = 554 * k; o2.frequency.value = 831 * k;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 * k; f.Q.value = 2.2;
    o.connect(f); o2.connect(f); f.connect(uEnv(t, 0.22, 0.2)); o.start(t); o2.start(t); o.stop(t + 0.22); o2.stop(t + 0.22);
  }
  if (ph === 1) { // siren riser + snare roll into the drop
    if (st === 0) {
      const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(1400, t + USTEP * 16);
      const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = 6; lg.gain.value = 60; l.connect(lg).connect(o.frequency);
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
      const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + USTEP * 15); g.gain.exponentialRampToValueAtTime(0.0001, t + USTEP * 16);
      o.connect(f).connect(g).connect(uOut!); o.start(t); l.start(t); o.stop(t + USTEP * 16); l.stop(t + USTEP * 16);
    }
    if (st >= 8 || st % 2 === 0) { const n = rNoise(a), f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + st * 120; n.connect(f); f.connect(uEnv(t, 0.1 + st * 0.012, 0.08)); n.start(t, Math.random() * 0.5); n.stop(t + 0.09); }
  }
}
function uTick() {
  if (!ux) return;
  while (uNext < ux.currentTime + 0.15) { uSchedule(ux, uStep, uNext); uStep++; uNext += USTEP; }
}
/** level 0..1 (0 = silent). Call every frame. */
export function ultraMusic(level: number, dt: number) {
  const want = Math.max(0, Math.min(1, level)) * vol;
  if (want <= 0.001 && !uTimer) return;
  if (want > 0.001 && !uTimer) {
    try { ux ??= rx ?? new AudioContext(); } catch { return; }
    if (ux.state === 'suspended') void ux.resume();
    uOut = ux.createGain(); uOut.gain.value = 0; uOut.connect(ux.destination);
    uDist = ux.createWaveShaper(); const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * 3.2); } uDist.curve = c; uDist.connect(uOut);
    uStep = 0; uNext = ux.currentTime + 0.05; uTimer = window.setInterval(uTick, 25); uTick();
  }
  uLevel += (want - uLevel) * Math.min(1, dt * 4);
  if (uOut && ux) uOut.gain.setTargetAtTime(uLevel * 0.6, ux.currentTime, 0.05);
  duckBg();
  if (want <= 0.001) {
    uIdle += dt;
    if (uIdle > 1.2) { clearInterval(uTimer); uTimer = 0; uOut?.disconnect(); uDist?.disconnect(); uOut = null; uDist = null; uLevel = 0; duckBg(); }
  } else uIdle = 0;
}

// ------------------------------------------------------------------ 1.1.1: speakers
// Every switched-on speaker plays music/bananini.mp3. The song position comes from the clock (server clock online),
// so all players hear the same moment. Loud near a speaker, quiet but still audible everywhere else on the server.
let sp: HTMLAudioElement | null = null, sLevel = 0, sDuck = 0;
export function speakerMusic(level: number, dt: number, nowMs: number) {
  const want = Math.max(0, Math.min(1, level)) * vol;
  if (want <= 0.001 && (!sp || sp.paused)) { sDuck = 0; return; }
  if (!sp) { sp = new Audio(`${import.meta.env.BASE_URL}music/bananini.mp3`); sp.loop = true; sp.preload = 'auto'; sp.volume = 0; }
  sLevel += (want - sLevel) * Math.min(1, dt * 3);
  if (want <= 0.001 && sLevel < 0.01) { sp.pause(); sLevel = 0; sDuck = 0; duckBg(); return; }
  sp.volume = Math.max(0, Math.min(1, sLevel * 1.5));
  if (sp.paused && !document.hidden) { const p = sp.play() as Promise<void> | undefined; p?.catch?.(() => { /* waits for the first tap */ }); }
  if (document.hidden) sp.pause();
  const d = sp.duration;
  if (Number.isFinite(d) && d > 0) { // keep in sync with everybody
    const target = (nowMs / 1000) % d;
    let diff = Math.abs(sp.currentTime - target); diff = Math.min(diff, d - diff);
    if (diff > 1.2) try { sp.currentTime = target; } catch { /* not seekable yet */ }
  }
  sDuck = Math.min(1, sLevel / Math.max(0.01, vol));
  duckBg();
}
function duckBg() {
  if (!el) return;
  const r = Math.min(1, Math.max(rLevel, uLevel) / Math.max(0.01, vol));
  el.volume = vol * 0.6 * (1 - Math.max(r, sDuck) * 0.85);
}
