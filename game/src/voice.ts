// 1.4.2: when players are connected directly (WebRTC, see mesh.ts) the voice travels as Opus audio: much better quality,
// echo cancellation / noise suppression / auto gain from the browser, lower delay and no CPU spent on encoding.
// The old 16 kHz ADPCM packets below stay as the fallback for the server mode.
// 1.0.9: real voice chat. Click the mic button (or press V) to talk, press again to stop; the speaker button (or M)
// silences everybody else. Audio goes through the same game connection as the chat (WebSocket or the HTTPS relay), so it
// works wherever the game works - also in Russia through the relay and on Windows 7 browsers.
// Codec: 16 kHz mono IMA-ADPCM (4 bit) in 40 ms packets = ~8 KB/s per speaker, only while the speaker is actually talking.
// Players are heard by distance (and from the side they stand on); every player can be muted / made louder.

const RATE = 16000;
const FRAME = 640; // 40 ms
const LS = 'cubemoor.voice';

export type VoiceRange = 'near' | 'far' | 'all';
/** ptt = push-to-talk (hold V / the mic button) instead of on / off; team = BedWars: only my team hears me; dev = microphone */
interface Prefs { spk: boolean; vol: number; gain: number; thr: number; range: VoiceRange; ptt: boolean; team: boolean; dev: string; peers: Record<string, { v?: number; m?: boolean }> }
const DEF: Prefs = { spk: true, vol: 1, gain: 1, thr: 0.3, range: 'far', ptt: false, team: false, dev: '', peers: {} };
function loadPrefs(): Prefs {
  try { return { ...DEF, ...JSON.parse(localStorage.getItem(LS) || '{}') }; } catch { return { ...DEF }; }
}
const RANGE: Record<VoiceRange, number> = { near: 24, far: 56, all: Infinity };

// ------------------------------------------------------------------ IMA ADPCM
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** encoder state is kept between packets (smooth), but every packet carries it, so a lost / late packet breaks nothing */
const enc = { pred: 0, idx: 0 };
function encode(pcm: Int16Array, seq: number): Uint8Array {
  const out = new Uint8Array(4 + pcm.length / 2);
  out[0] = seq & 255; out[1] = enc.pred & 255; out[2] = (enc.pred >> 8) & 255; out[3] = enc.idx;
  let pred = enc.pred, idx = enc.idx;
  for (let i = 0; i < pcm.length; i++) {
    const step = STEP[idx];
    let diff = pcm[i] - pred, code = 0;
    if (diff < 0) { code = 8; diff = -diff; }
    let d = step >> 3;
    if (diff >= step) { code |= 4; diff -= step; d += step; }
    if (diff >= step >> 1) { code |= 2; diff -= step >> 1; d += step >> 1; }
    if (diff >= step >> 2) { code |= 1; d += step >> 2; }
    pred = clamp(code & 8 ? pred - d : pred + d, -32768, 32767);
    idx = clamp(idx + IDX[code & 7], 0, 88);
    if (i & 1) out[4 + (i >> 1)] |= code << 4; else out[4 + (i >> 1)] = code;
  }
  enc.pred = pred; enc.idx = idx;
  return out;
}
function decode(b: Uint8Array): Float32Array | null {
  if (b.length < 8 || b.length > 4 + FRAME) return null;
  let pred = (b[1] | (b[2] << 8)) << 16 >> 16, idx = clamp(b[3], 0, 88);
  const n = (b.length - 4) * 2, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const code = (b[4 + (i >> 1)] >> ((i & 1) * 4)) & 15, step = STEP[idx];
    let d = step >> 3;
    if (code & 4) d += step; if (code & 2) d += step >> 1; if (code & 1) d += step >> 2;
    pred = clamp(code & 8 ? pred - d : pred + d, -32768, 32767);
    idx = clamp(idx + IDX[code & 7], 0, 88);
    out[i] = pred / 32768;
  }
  return out;
}
const toB64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
const fromB64 = (s: string) => { const r = atob(s), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };

// ------------------------------------------------------------------ audio unlock
// Browsers start sound only after a real "activation" gesture. On phones touchstart / pointerdown are NOT one - only
// touchend / click are, and the old code listened to the wrong events, so on phones voices were never heard.
// These listeners stay on (capture phase, before the game can stop the event) and wake every suspended context.
const wakers = new Set<() => void>();
function wakeAll() { for (const w of wakers) w(); }
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchend', 'click', 'keydown', 'keyup'])
    window.addEventListener(ev, wakeAll, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeAll(); });
}
/** iOS: without this the phone's silent switch mutes web audio, and the call-like mode keeps the speaker loud */
function iosSession(kind: 'playback' | 'play-and-record') {
  try { const s = (navigator as any).audioSession; if (s && s.type !== kind) s.type = kind; } catch { /* */ }
}

/** linear resampling 16 kHz -> the context rate (older Safari cannot make 16 kHz buffers at all) */
function upsample(pcm: Float32Array, rate: number): Float32Array {
  if (rate === RATE) return pcm;
  const n = Math.round(pcm.length * rate / RATE), out = new Float32Array(n), k = RATE / rate;
  for (let i = 0; i < n; i++) {
    const p = i * k, j = p | 0, f = p - j, a = pcm[j], b = j + 1 < pcm.length ? pcm[j + 1] : a;
    out[i] = a + (b - a) * f;
  }
  return out;
}

// ------------------------------------------------------------------ voice chat
interface Peer { gain: GainNode; pan: StereoPannerNode | null; next: number; last: number; lead: number; level: number; an?: AnalyserNode; el?: HTMLAudioElement; node?: MediaStreamAudioSourceNode; buf?: Float32Array<ArrayBuffer> }
/** direct audio connections to the other players (provided by the online session when it has them) */
export interface VoiceRtc { setTrack(t: MediaStreamTrack | null): void; onTrack(cb: (pid: string, s: MediaStream) => void): void; onGone(cb: (pid: string) => void): void }
export interface VoiceHooks {
  /** send one packet to the server (team = only my team) */
  send: (d: string, team: boolean) => void;
  /** nick of a player id */
  nick: (pid: string) => string | undefined;
  /** where a player is (null = unknown) */
  pos: (pid: string) => { x: number; y: number; z: number } | null;
  /** me: position + view direction */
  me: () => { x: number; y: number; z: number; yaw: number } | null;
  /** who is talking changed (for name tags / HUD) */
  onTalk: (pid: string, on: boolean) => void;
  /** my mic / speaker state changed */
  onState: () => void;
  /** messages for the player: 'denied' | 'nomic' | 'unsupported' | 'insecure' */
  onError: (code: string) => void;
  /** 1.4.2: WebRTC audio instead of the packets */
  rtc?: VoiceRtc;
}
const SELF = '@self';

class Voice {
  prefs = loadPrefs();
  /** I want to talk (on / off mode) or push-to-talk mode is on with the microphone open */
  mic = false;
  /** push-to-talk key / button is held */
  ptt = false;
  /** "hear yourself" microphone test */
  test = false;
  /** my microphone level 0..1 (for the meters) and whether I am sending right now */
  level = 0;
  sending = false;
  private hooks: VoiceHooks | null = null;
  private ctx: AudioContext | null = null;
  private cap: AudioContext | null = null; // capture context (the same one, or a second one at the mic's rate - Firefox)
  private out: GainNode | null = null;
  private stream: MediaStream | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private proc: ScriptProcessorNode | null = null;
  private sink: GainNode | null = null;
  private peers = new Map<string, Peer>();
  private talking = new Set<string>();
  private acc = new Float32Array(FRAME);
  private accN = 0;
  private rsPos = 0; // resampler position inside the input block
  private rsSum = 0; private rsCnt = 0;
  private hold = 0;
  private seq = 0;
  private starting = false;
  private sentT: number[] = [];
  private pend: string[] = [];
  private track: MediaStreamTrack | null = null;
  private poll = 0;
  private analyser: AnalyserNode | null = null;
  private delay: DelayNode | null = null;
  /** relay connections (HTTP) send two frames per message: half the requests */
  batch = 1;

  constructor() { wakers.add(() => this.wake()); }
  save() { localStorage.setItem(LS, JSON.stringify(this.prefs)); }
  get supported() { return typeof window !== 'undefined' && !!(window.AudioContext || (window as any).webkitAudioContext); }
  /** true when sound is blocked by the browser until the player taps / clicks */
  get blocked() { return !!this.ctx && this.ctx.state !== 'running'; }

  attach(h: VoiceHooks) {
    this.hooks = h; this.ensureCtx();
    if (h.rtc) { h.rtc.onTrack((pid, st) => this.attachRemote(pid, st)); h.rtc.onGone((pid) => this.dropPeer(pid)); }
    h.onState();
  }
  /** the audio path through WebRTC is in use */
  private get rtcOn() { return !!this.hooks?.rtc; }
  detach() {
    this.ptt = false; this.test = false;
    void this.setMic(false);
    this.stopCapture();
    for (const id of [...this.peers.keys()]) this.dropPeer(id);
    this.hooks?.rtc?.onTrack(() => { /* */ }); this.hooks?.rtc?.onGone(() => { /* */ });
    this.hooks = null;
  }

  private wake() {
    if (!this.hooks) return;
    const c = this.ensureCtx();
    if (c && c.state !== 'running') void c.resume().catch(() => {});
    if (this.cap && this.cap !== c && this.cap.state !== 'running') void this.cap.resume().catch(() => {});
  }

  private ensureCtx(): AudioContext | null {
    if (this.ctx && this.ctx.state === 'closed') this.ctx = null;
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); return this.ctx; }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    iosSession(this.stream ? 'play-and-record' : 'playback');
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { try { this.ctx = new AC(); } catch { return null; } }
    const ctx = this.ctx!;
    this.out = ctx.createGain();
    this.out.gain.value = this.prefs.spk ? this.prefs.vol : 0;
    // voices are quiet next to the game sounds: a compressor evens them out, then some make-up gain
    let last: AudioNode = this.out;
    try {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -30; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
      const mk = ctx.createGain(); mk.gain.value = 2.2;
      last.connect(comp); comp.connect(mk); last = mk;
    } catch { /* */ }
    last.connect(ctx.destination);
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    ctx.onstatechange = () => this.hooks?.onState();
    return ctx;
  }

  // ---------------------------------------------------------------- my microphone
  /** on / off mode: talk or stop. Push-to-talk mode: open / close the microphone (talking = holding) */
  toggleMic() { void this.setMic(!this.mic); }
  async setMic(on: boolean) {
    if (on === this.mic) return;
    this.mic = on;
    if (!on) { this.ptt = false; this.sending = false; this.hold = 0; if (!this.test) this.stopCapture(); this.hooks?.onState(); return; }
    const ok = await this.startCapture();
    if (!ok) { this.mic = false; }
    this.hooks?.onState();
  }
  /** push-to-talk: the key / button is pressed (opens the microphone on the first press) */
  setPtt(down: boolean) {
    this.ptt = down;
    if (down && !this.mic) void this.setMic(true);
    if (!down) { this.hold = Math.min(this.hold, 3); }
    this.hooks?.onState();
  }
  /** "hear yourself": your voice comes back after a short delay, through the same codec */
  async setTest(on: boolean) {
    if (on === this.test) return;
    this.test = on;
    if (on) { if (!(await this.startCapture())) this.test = false; }
    else { this.dropPeer(SELF); if (!this.mic) this.stopCapture(); }
    if (this.rtcOn) this.rtcTest(on);
    this.hooks?.onState();
  }
  /** WebRTC mode: "hear yourself" is the microphone with a short delay */
  private rtcTest(on: boolean) {
    try { this.delay?.disconnect(); } catch { /* */ }
    this.delay = null;
    const ctx = this.ctx;
    if (!on || !ctx || !this.out || !this.src || this.cap !== ctx) return;
    const d = ctx.createDelay(1); d.delayTime.value = 0.35;
    const g = ctx.createGain(); g.gain.value = 0.5;
    this.src.connect(d); d.connect(g); g.connect(this.out); this.delay = d;
  }
  /** microphones of this device (names appear after the microphone was allowed once) */
  async devices(): Promise<{ id: string; label: string }[]> {
    try {
      const l = await navigator.mediaDevices.enumerateDevices();
      return l.filter((d) => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId, label: d.label || 'Mic ' + (i + 1) }));
    } catch { return []; }
  }
  async setDevice(id: string) {
    this.prefs.dev = id; this.save();
    if (this.stream) { this.stopCapture(); await this.startCapture(); this.hooks?.onState(); }
  }

  private stopCapture() {
    clearInterval(this.poll); this.poll = 0;
    try { this.hooks?.rtc?.setTrack(null); } catch { /* */ }
    try { this.analyser?.disconnect(); this.delay?.disconnect(); } catch { /* */ }
    this.analyser = null; this.delay = null; this.track = null;
    try { this.proc?.disconnect(); this.src?.disconnect(); this.sink?.disconnect(); } catch { /* */ }
    if (this.proc) this.proc.onaudioprocess = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.cap && this.cap !== this.ctx) void this.cap.close().catch(() => {});
    this.proc = null; this.src = null; this.stream = null; this.sink = null; this.cap = null;
    this.sending = false; this.level = 0;
    iosSession('playback');
  }

  private async startCapture(): Promise<boolean> {
    if (this.stream) return true;
    if (this.starting) { while (this.starting) await new Promise((r) => setTimeout(r, 50)); return !!this.stream; }
    if (!this.supported) { this.hooks?.onError('unsupported'); return false; }
    if (!window.isSecureContext) { this.hooks?.onError('insecure'); return false; }
    if (!navigator.mediaDevices?.getUserMedia) { this.hooks?.onError('unsupported'); return false; }
    const ctx = this.ensureCtx(); if (!ctx) { this.hooks?.onError('unsupported'); return false; }
    this.starting = true;
    iosSession('play-and-record');
    const base: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
    let stream: MediaStream | null = null;
    try {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: this.prefs.dev ? { ...base, deviceId: { exact: this.prefs.dev } } : base }); }
      catch (e) {
        // the saved microphone was unplugged: take the default one
        if (!this.prefs.dev || (e as { name?: string })?.name === 'NotAllowedError') throw e;
        this.prefs.dev = ''; this.save();
        stream = await navigator.mediaDevices.getUserMedia({ audio: base });
      }
    } catch (e) {
      this.starting = false;
      iosSession('playback');
      const n = (e as { name?: string })?.name;
      this.hooks?.onError(n === 'NotFoundError' || n === 'OverconstrainedError' ? 'nomic' : 'denied');
      return false;
    }
    this.starting = false;
    if (!this.hooks || (!this.mic && !this.test)) { stream.getTracks().forEach((t) => t.stop()); return false; } // left / changed mind meanwhile
    this.stream = stream;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    // Firefox cannot connect a microphone with another sample rate to the context: then a second context at its rate
    let cap: AudioContext = ctx, src: MediaStreamAudioSourceNode;
    try { src = ctx.createMediaStreamSource(stream); }
    catch {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      const sr = stream.getAudioTracks()[0]?.getSettings?.().sampleRate;
      try { cap = sr ? new AC({ sampleRate: sr }) : new AC(); src = cap.createMediaStreamSource(stream); }
      catch { this.stopCapture(); this.hooks?.onError('unsupported'); return false; }
      void cap.resume().catch(() => {});
    }
    this.cap = cap; this.src = src;
    if (this.rtcOn) {
      // WebRTC mode: the cleaned microphone track goes to the other players as it is; here only the level is measured
      this.track = stream.getAudioTracks()[0] ?? null;
      if (this.track) { this.track.enabled = false; this.hooks?.rtc?.setTrack(this.track); }
      const an = cap.createAnalyser(); an.fftSize = 1024; src.connect(an); this.analyser = an;
      const buf = new Float32Array(an.fftSize);
      this.poll = window.setInterval(() => {
        an.getFloatTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        this.rtcFrame(Math.sqrt(sum / buf.length));
      }, 40);
      if (this.test && cap === ctx && this.out) { // "hear yourself": the microphone comes back after a short delay
        const d = ctx.createDelay(1); d.delayTime.value = 0.35; const g = ctx.createGain(); g.gain.value = 0.5;
        src.connect(d); d.connect(g); g.connect(this.out); this.delay = d;
      }
      return true;
    }
    this.proc = cap.createScriptProcessor(2048, 1, 1);
    const ratio = cap.sampleRate / RATE;
    this.rsPos = 0; this.rsSum = 0; this.rsCnt = 0; this.accN = 0; enc.pred = 0; enc.idx = 0;
    this.proc.onaudioprocess = (ev) => {
      const inp = ev.inputBuffer.getChannelData(0);
      ev.outputBuffer.getChannelData(0).fill(0);
      // downsample to 16 kHz: average the input samples that fall into each output sample (a simple low-pass)
      for (let i = 0; i < inp.length; i++) {
        this.rsSum += inp[i]; this.rsCnt++;
        this.rsPos += 1;
        if (this.rsPos >= ratio) {
          this.rsPos -= ratio;
          this.acc[this.accN++] = this.rsSum / this.rsCnt;
          this.rsSum = 0; this.rsCnt = 0;
          if (this.accN === FRAME) { this.frame(this.acc); this.accN = 0; }
        }
      }
    };
    // the processor runs only when connected to the output; a zero gain keeps it silent everywhere
    this.sink = cap.createGain(); this.sink.gain.value = 0;
    src.connect(this.proc); this.proc.connect(this.sink); this.sink.connect(cap.destination);
    return true;
  }

  /** what the player wants right now: send my voice? */
  get talkWanted() { return this.mic && (!this.prefs.ptt || this.ptt); }

  /** WebRTC mode: the same gate as frame() (voice activation / push-to-talk), but it only opens or closes the track */
  private rtcFrame(raw: number) {
    const rms = raw * this.prefs.gain;
    this.level = Math.max(rms * 6, this.level * 0.7);
    const gate = this.prefs.ptt ? 0 : 0.002 + this.prefs.thr * this.prefs.thr * 0.05;
    if (rms > gate) this.hold = 8; else if (this.hold > 0) this.hold--;
    const was = this.sending;
    this.sending = this.talkWanted && this.hold > 0;
    if (this.track) this.track.enabled = this.sending;
    if (was !== this.sending) this.hooks?.onState();
  }

  private frame(f: Float32Array) {
    const g = this.prefs.gain;
    let sum = 0;
    const pcm = new Int16Array(FRAME);
    for (let i = 0; i < FRAME; i++) { const v = clamp(f[i] * g, -1, 1); sum += v * v; pcm[i] = v * 32767; }
    const rms = Math.sqrt(sum / FRAME);
    this.level = Math.max(rms * 6, this.level * 0.7);
    // voice activation: silence is not sent (saves traffic); 'thr' 0..1 maps to an RMS gate. Push-to-talk sends everything.
    const gate = this.prefs.ptt ? 0 : 0.002 + this.prefs.thr * this.prefs.thr * 0.05;
    if (rms > gate) this.hold = 10; else if (this.hold > 0) this.hold--;
    const was = this.sending;
    const want = this.talkWanted;
    this.sending = want && this.hold > 0;
    if (was !== this.sending) this.hooks?.onState();
    if (!this.hooks || (!this.sending && !this.test)) return;
    const pkt = toB64(encode(pcm, this.seq++));
    if (this.test && this.hold > 0) this.play(SELF, pkt, 0.35);
    if (!this.sending) return;
    // the server drops more than ~30 packets / s; never flood it after a hiccup
    this.pend.push(pkt);
    if (this.pend.length < this.batch) return;
    const now = performance.now();
    this.sentT = this.sentT.filter((t) => now - t < 1000);
    const d = this.pend.join(','); this.pend = [];
    if (this.sentT.length >= 28) return;
    this.sentT.push(now);
    this.hooks.send(d, this.prefs.team);
  }

  // ---------------------------------------------------------------- other players
  /** a player's voice arrives as a WebRTC audio stream */
  private attachRemote(pid: string, stream: MediaStream) {
    const ctx = this.ensureCtx(); if (!ctx || !this.out || !this.hooks) return;
    this.dropPeer(pid);
    // Chrome only delivers a remote stream that is also attached to a media element (kept silent, the sound goes through Web Audio)
    const el = document.createElement('audio'); el.muted = true; el.autoplay = true; (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    el.srcObject = stream; void el.play().catch(() => { /* needs a tap: the unlock handlers resume it */ });
    let node: MediaStreamAudioSourceNode;
    try { node = ctx.createMediaStreamSource(stream); } catch { return; }
    const gain = ctx.createGain(); gain.gain.value = 0;
    let pan: StereoPannerNode | null = null;
    try { pan = ctx.createStereoPanner(); } catch { pan = null; }
    const an = ctx.createAnalyser(); an.fftSize = 512;
    node.connect(an); an.connect(gain);
    if (pan) { gain.connect(pan); pan.connect(this.out); } else gain.connect(this.out);
    const p: Peer = { gain, pan, next: 0, last: performance.now(), lead: 0, level: 0, an, el, node, buf: new Float32Array(an.fftSize) };
    this.peers.set(pid, p);
    this.place(pid, p, true);
  }
  receive(pid: string, d: unknown) {
    if (typeof d !== 'string' || d.length > 1200 || !this.hooks) return;
    if (this.peerPref(pid).m) return;
    for (const part of d.split(',')) this.play(pid, part, 0.12);
  }
  private play(pid: string, d: string, lead0: number) {
    const ctx = this.ensureCtx(); if (!ctx || !this.out || !this.hooks) return;
    let pcm: Float32Array | null = null;
    try { pcm = decode(fromB64(d)); } catch { pcm = null; }
    if (!pcm) return;
    let p = this.peers.get(pid);
    if (!p) {
      const gain = ctx.createGain(); gain.gain.value = 0;
      let pan: StereoPannerNode | null = null;
      try { pan = ctx.createStereoPanner(); } catch { pan = null; }
      if (pan) { gain.connect(pan); pan.connect(this.out); } else gain.connect(this.out);
      p = { gain, pan, next: 0, last: 0, lead: lead0, level: 0 };
      this.peers.set(pid, p);
      this.place(pid, p, true);
    }
    const now = ctx.currentTime;
    // jitter buffer: start a bit in the future; an underrun makes the buffer a little longer (bad networks / the relay)
    if (p.next < now + 0.01) { if (pid !== SELF && p.last && performance.now() - p.last < 200) p.lead = Math.min(0.45, p.lead + 0.05); p.next = now + p.lead; }
    if (p.next > now + 1.2) p.next = now + p.lead; // way behind (the tab slept): drop the backlog instead of piling up delay
    const data = upsample(pcm, ctx.sampleRate);
    let buf: AudioBuffer;
    try { buf = ctx.createBuffer(1, data.length, ctx.sampleRate); } catch { return; }
    buf.getChannelData(0).set(data);
    const s = ctx.createBufferSource();
    s.buffer = buf; s.connect(p.gain); s.start(p.next);
    p.next += buf.duration;
    p.last = performance.now();
    let sum = 0; for (let i = 0; i < pcm.length; i += 4) sum += pcm[i] * pcm[i];
    p.level = Math.min(1, Math.sqrt(sum / (pcm.length / 4)) * 6);
    if (pid !== SELF && !this.talking.has(pid)) { this.talking.add(pid); this.hooks.onTalk(pid, true); }
  }
  private place(pid: string, p: Peer, now = false) {
    const pr = pid === SELF ? {} as { v?: number; m?: boolean } : this.peerPref(pid), me = this.hooks?.me(), at = pid === SELF ? null : this.hooks?.pos(pid);
    let g = pr.m ? 0 : pr.v ?? 1, pan = 0;
    const far = RANGE[this.prefs.range];
    if (me && at && far !== Infinity) {
      const dx = at.x - me.x, dy = at.y - me.y, dz = at.z - me.z, dist = Math.hypot(dx, dy, dz);
      const near = far * 0.25;
      g *= dist <= near ? 1 : Math.max(0, 1 - (dist - near) / (far - near)) ** 1.5;
      // left / right: the view direction is (-sin yaw, -cos yaw), the right side (cos yaw, -sin yaw)
      const h = Math.hypot(dx, dz) || 1;
      pan = clamp(((dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / h) * 0.7, -0.7, 0.7);
    }
    const ctx = this.ctx!;
    if (now) { p.gain.gain.value = g; if (p.pan) p.pan.pan.value = pan; return; }
    p.gain.gain.setTargetAtTime(g, ctx.currentTime, 0.08);
    if (p.pan) p.pan.pan.setTargetAtTime(pan, ctx.currentTime, 0.08);
  }
  /** call ~10 times a second: distance volume, and who stopped talking */
  tick() {
    if (!this.ctx) return;
    const now = performance.now();
    for (const [pid, p] of this.peers) {
      this.place(pid, p);
      if (p.an && p.buf) { // a WebRTC voice: who is talking comes from the level of the stream
        p.an.getFloatTimeDomainData(p.buf);
        let sum = 0; for (let i = 0; i < p.buf.length; i++) sum += p.buf[i] * p.buf[i];
        const rms = Math.sqrt(sum / p.buf.length);
        if (rms > 0.012 && !this.peerPref(pid).m) {
          p.last = now; p.level = Math.min(1, rms * 6);
          if (!this.talking.has(pid)) { this.talking.add(pid); this.hooks?.onTalk(pid, true); }
        }
      }
      if (this.talking.has(pid) && now - p.last > 350) { this.talking.delete(pid); p.level = 0; this.hooks?.onTalk(pid, false); }
      if (!p.an && now - p.last > 60_000) this.dropPeer(pid);
    }
    if (!this.sending) this.level *= 0.6;
  }
  dropPeer(pid: string) {
    const p = this.peers.get(pid); if (!p) return;
    try { p.gain.disconnect(); p.pan?.disconnect(); p.node?.disconnect(); p.an?.disconnect(); } catch { /* */ }
    if (p.el) { try { p.el.pause(); p.el.srcObject = null; } catch { /* */ } }
    this.peers.delete(pid);
    if (this.talking.delete(pid)) this.hooks?.onTalk(pid, false);
  }
  isTalking(pid: string) { return this.talking.has(pid); }
  levelOf(pid: string) { return this.talking.has(pid) ? this.peers.get(pid)?.level ?? 0 : 0; }
  talkers() { return [...this.talking]; }

  // ---------------------------------------------------------------- settings
  toggleSpk() { this.setSpk(!this.prefs.spk); }
  setSpk(on: boolean) {
    this.prefs.spk = on; this.save();
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(on ? this.prefs.vol : 0, this.ctx.currentTime, 0.03);
    if (on) this.ensureCtx();
    this.hooks?.onState();
  }
  setVol(v: number) { this.prefs.vol = clamp(v, 0, 2); this.save(); if (this.out && this.prefs.spk) this.out.gain.value = this.prefs.vol; }
  setGain(v: number) { this.prefs.gain = clamp(v, 0, 3); this.save(); }
  setThr(v: number) { this.prefs.thr = clamp(v, 0, 1); this.save(); }
  setRange(r: VoiceRange) { this.prefs.range = r; this.save(); }
  setPttMode(on: boolean) { this.prefs.ptt = on; this.ptt = false; this.save(); this.hooks?.onState(); }
  setTeam(on: boolean) { this.prefs.team = on; this.save(); this.hooks?.onState(); }
  private key(pid: string) { return (this.hooks?.nick(pid) ?? pid).toLowerCase(); }
  peerPref(pid: string) { return this.prefs.peers[this.key(pid)] ?? {}; }
  setPeer(pid: string, p: { v?: number; m?: boolean }) {
    const k = this.key(pid), cur = { ...(this.prefs.peers[k] ?? {}), ...p };
    if ((cur.v ?? 1) === 1 && !cur.m) delete this.prefs.peers[k]; else this.prefs.peers[k] = cur;
    this.save();
    const pe = this.peers.get(pid); if (pe) this.place(pid, pe, true);
    if (cur.m && this.talking.delete(pid)) this.hooks?.onTalk(pid, false);
  }
}
export const voice = new Voice();
