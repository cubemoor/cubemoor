import { avatarItem } from './grip';
import { AppwriteSocket } from './awsocket';
import type { VoiceRtc } from './voice';
import { awEnabled } from './aw';
import { NICK_FX } from './girlwear';
import { applyEmote, resetRoot, isEmote, emoteLocked, type EmoteState } from './emotes';
import { CosSet } from './cosmetics';
import { getAccount } from './auth';
import { cosOf, cosVersion, myCos, santaHatOn, type Cos } from './shop';
import * as THREE from 'three';
import { createHumanoid, type Humanoid } from './models';
import { itemGeometry } from './icons';
import { glintMaterial, hasGlint } from './glint';
import { defaultTexture, mySkinNet, remoteSkin } from './skins';
import type { HumanoidOpts } from './models';
import { censor } from './censor';
import { drawDevBadge, drawModBadge, isModNick, drawCreatorBadge, creatorsOf, drawRoleBadge, isDevNick, markDev, markRole, roleOf, clearRoles, onDevChange, rankOf } from './devbadge';
import { drawEmblem } from './ranks';
import { ARMOR_MATS, ARMOR_PIECES, armorInfo } from './items';
import { makeHw, type HwFx } from './hwcos';
import { drawPix } from './pixicons';
import { grannyLook, grannyLookUpdate, grannySkin, type GrannyLook } from './granny';

/**
 * API / relay servers. VITE_API_URL may hold several addresses separated by commas (main server first, then mirrors),
 * e.g. "same-origin,https://cubemoor-host-api.example.workers.dev". "same-origin" = the site the game was opened from
 * (self-hosted setup in ../selfhost where Caddy proxies /ws and /api). The client tries them in order and remembers
 * the one that worked, so players in countries where one host is blocked/throttled (Russia: Cloudflare, Vercel) still get in.
 */
const RAW_API = String((import.meta.env.VITE_API_URL as string | undefined) || 'same-origin');
const resolveBase = (u: string) => (u === 'same-origin' || u === '/' ? location.origin : u.replace(/\/+$/, ''));
export function apiBases(): string[] {
  const list = RAW_API.split(/[\s,]+/).filter(Boolean).map(resolveBase).filter((u) => /^https?:\/\//.test(u));
  const uniq = [...new Set(list)];
  const last = localStorage.getItem('cubemoor.api');
  if (last && uniq.includes(last)) { uniq.splice(uniq.indexOf(last), 1); uniq.unshift(last); }
  return uniq.length ? uniq : [location.origin];
}
export const API_BASE: string = apiBases()[0];

/** client build: the game-mode servers refuse older ones (they had known holes) and ask for a reload */
import {Cadence} from './cadence';
import {networkDelay,positionGap} from './runtime131';
export const CLIENT_BUILD = 2;

// ------------------------------------------------------------------ transports
export type TransportPref = 'auto' | 'direct' | 'relay';
export const getTransportPref = (): TransportPref => (localStorage.getItem('cubemoor.transport') as TransportPref) || 'auto';
export const setTransportPref = (v: TransportPref) => localStorage.setItem('cubemoor.transport', v);
/** Can this network talk to Cloudflare directly? Russian providers cut every connection to it after ~16 KB (so a direct
 *  WebSocket dies), but a VPN, other countries and many mobile networks are fine - and the direct WebSocket has the lowest
 *  ping. So instead of guessing by the time zone we download 48 KB straight from the API: if it arrives, go direct. */
const PROBE_KEY = 'cubemoor.tprobe';
let probeP: Promise<boolean> | null = null;
export function directOk(): Promise<boolean> {
  try { const c = JSON.parse(localStorage.getItem(PROBE_KEY) || 'null'); if (c && Date.now() - c.at < (c.ok ? 10 * 60_000 : 2 * 60_000)) return Promise.resolve(!!c.ok); } catch { /* */ } // a failed probe is rechecked sooner: one slow check must not keep you on the slow relay
  if (probeP) return probeP;
  const base = apiBases().find((b) => b !== location.origin);
  if (!base) return Promise.resolve(false);
  probeP = (async () => {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000);
    let ok = false;
    try {
      const r = await fetch(`${base}/api/probe?kb=48&r=${Math.random().toString(36).slice(2)}`, { cache: 'no-store', signal: ctl.signal });
      ok = r.ok && (await r.arrayBuffer()).byteLength >= 48 * 1024;
    } catch { ok = false; }
    clearTimeout(to);
    localStorage.setItem(PROBE_KEY, JSON.stringify({ ok, at: Date.now() }));
    probeP = null;
    return ok;
  })();
  return probeP;
}
/** a direct connection turned out bad (slow or cut): use the relay for a while */
const directBad = () => localStorage.setItem(PROBE_KEY, JSON.stringify({ ok: false, at: Date.now() }));
if (typeof window !== 'undefined' && getTransportPref() === 'auto') setTimeout(() => void directOk(), 1500); // ready before "Play"
async function relayFirst(): Promise<boolean> {
  const p = getTransportPref();
  if (p === 'relay') return true;
  if (p === 'direct') return false;
  return !(await directOk());
}
export type Cand = { base: string; relay: boolean };
/** 1.1.1: the official server and the game modes run on their own deployment (separate free request quota);
 *  the site proxies its relay under /p (vercel.json) */
const RAW_PLAY = String((import.meta.env.VITE_PLAY_URL as string | undefined) || '').replace(/\/+$/, '');
const PLAY_ADDR = new Set(['bedwars', 'lava', 'skywars', 'hunger', 'night', 'granny', 'shooter', 'play.cubemoor.host', 'play', 'cubemoor', 'official']);
export const playBase = () => RAW_PLAY;
const MINI_ADDR = new Set(['bedwars', 'lava', 'skywars', 'hunger', 'night', 'granny', 'shooter']);
export const isPlayAddr = (a: string) => !!RAW_PLAY && PLAY_ADDR.has(a.trim().toLowerCase());
export async function candidates(play = false): Promise<Cand[]> {
  const ws = (play ? [RAW_PLAY] : apiBases()).map((base) => ({ base, relay: false }));
  // the relay runs behind this very site (vercel.json rewrites /api/rt/* to the API; selfhost: Caddy)
  const relay = location.protocol.startsWith('http') ? [{ base: play ? location.origin + '/p' : location.origin, relay: true }] : [];
  if (getTransportPref() === 'direct') return ws;
  return (await relayFirst()) ? [...relay, ...ws] : [...ws, ...relay];
}

/** WebSocket look-alike that tunnels the game protocol over plain HTTPS (Server-Sent Events down, POST up) */
export class RelaySocket {
  static readonly OPEN = 1;
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  private sid = '';
  private es: EventSource | null = null;
  private since = 0;
  private out: string[] = [];
  private flushT = 0;
  private fails = 0;
  constructor(private base: string, address: string, port: number) {
    void this.start(address, port);
  }
  private async start(address: string, port: number) {
    try {
      const r = await fetch(`${this.base}/api/rt/open?a=${encodeURIComponent(address)}&p=${port}`, { method: 'POST' });
      const j = await r.json().catch(() => null) as { sid?: string; error?: string } | null;
      if (!r.ok || !j?.sid) {
        if (j?.error === 'notfound') { this.readyState = 1; this.onmessage?.({ data: JSON.stringify({ t: 'err', code: 'notfound' }) }); }
        throw new Error('open');
      }
      this.sid = j.sid;
      this.listen();
    } catch { this.fail(); }
  }
  private renewT = 0;
  private listen() {
    if (this.readyState === 3) return;
    const es = new EventSource(`${this.base}/api/rt/down?sid=${this.sid}&since=${this.since}`);
    const prev = this.es;
    this.es = es;
    es.onopen = () => {
      this.fails = 0;
      if (prev && prev !== es) { prev.onerror = null; prev.close(); } // the new stream is up: drop the old one (no gap)
      if (this.readyState === 0) { this.readyState = 1; this.onopen?.(); }
      // the server ends a stream after ~50 s: open the next one a bit earlier
      clearTimeout(this.renewT); this.renewT = window.setTimeout(() => { if (this.es === es) this.listen(); }, 42_000);
    };
    es.onmessage = (e) => {
      const n = Number(e.lastEventId);
      if (n && n <= this.since) return;
      if (n) this.since = n;
      if (e.data.startsWith('{"t":"__close"')) { let code = 1006; try { code = JSON.parse(e.data).code; } catch { /* */ } this.end(code); return; }
      this.onmessage?.({ data: e.data });
    };
    es.onerror = () => {
      // the stream ends every ~50 s on purpose; reconnect with the last sequence number
      es.close();
      if (this.readyState === 3 || this.es !== es) return;
      if (++this.fails > 6) { this.fail(); return; }
      setTimeout(() => this.listen(), Math.min(4000, 250 * this.fails));
    };
  }
  private inFlight = 0;
  private upSeq = 0;
  send(s: string) {
    if (this.readyState !== 1) return;
    this.out.push(s);
    // several requests in flight (numbered, the relay puts them back in order): a slow request no longer holds up the next messages
    if (!this.flushT && this.inFlight < 4) this.flushT = window.setTimeout(() => this.flush(), 0);
  }
  private flush() {
    this.flushT = 0;
    while (this.out.length && this.inFlight < 4 && this.readyState === 1) void this.post(this.out.splice(0, 400), ++this.upSeq);
  }
  private async post(batch: string[], n: number) {
    this.inFlight++;
    for (let tries = 0; ; tries++) {
      try {
        const r = await fetch(`${this.base}/api/rt/up?sid=${this.sid}&n=${n}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(batch) });
        if (r.status === 410) { this.inFlight--; this.end(1006); return; }
        if (!r.ok) throw new Error(String(r.status));
        this.fails = 0;
        break;
      } catch {
        if (++this.fails > 8 || this.readyState !== 1) { this.inFlight--; this.fail(); return; }
        await new Promise((res) => setTimeout(res, 300));
      }
    }
    this.inFlight--;
    if (this.out.length && !this.flushT) this.flushT = window.setTimeout(() => this.flush(), 0);
  }
  private fail() { const was = this.readyState; this.end(1006); if (was === 0) this.onerror?.(); }
  private end(code: number) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.es?.close();
    clearTimeout(this.flushT); clearTimeout(this.renewT);
    this.onclose?.({ code });
  }
  close() {
    if (this.readyState === 3) return;
    if (this.sid) void fetch(`${this.base}/api/rt/close?sid=${this.sid}`, { method: 'POST', keepalive: true }).catch(() => {});
    this.end(1000);
  }
}
type Sock = WebSocket | RelaySocket | AppwriteSocket;

export interface ServerInfo {
  id: string; name: string; address: string; port: number; status: 'running' | 'stopped';
  game_mode: 'survival' | 'creative'; max_players: number; motd: string; seed: string; epoch: number;
  now: number; world_t0: number;
  /** server build "Cubemoor Essentials" when it is installed and live */
  /** my role on this server: o = owner, a = admin */
  role?: 'o' | 'a';
  pack?: { id: string; v: string; at?: string; spawn: { x: number; y: number; z: number } | null; op: boolean };
}

export type JoinError = 'notfound' | 'stopped' | 'full' | 'network' | 'nick' | 'nick_owned' | 'expired' | 'cancel' | 'banned' | 'maint';
/** BedWars matchmaking: queue updates while waiting, cancel() leaves the queue */
export interface JoinHooks { onQueue?: (m: any) => void; cancel?: () => void }
export class JoinFail extends Error {
  constructor(public code: JoinError) { super(code); }
}

export type Edits = Record<string, Record<string, number>>;

export interface RemoteState { id: string; nick: string; x: number; y: number; z: number; yaw: number; pitch: number; sneak: boolean; dead: boolean; creative?: boolean }

/** a dropped item as it travels over the wire */
export interface DropMsg { n: string; id: number; c: number; dm?: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number }

export class OnlineSession {
  pid = '';
  /** round trip to the server in ms (-1 = not measured yet) */
  ping = -1;
  pingLost = false;
  private warmup = 0;
  get meshCount() { return this.ws instanceof AppwriteSocket ? this.ws.directCount : null; }
  private pgS: number[] = [];
  private pgT = 0;
  info!: ServerInfo;
  /** server clock minus local clock, ms */
  clockOffset = 0;
  players = new Map<string, string>(); // id -> nick
  /** last known spots of the other players (1.1.1: far away / alone = fewer position packets) */
  private near = new Map<string, { x: number; z: number; t: number }>();
  private nearDist(x: number, z: number) {
    let best = Infinity; const now = performance.now();
    for (const [, q] of this.near) if (now - q.t < 20_000) best = Math.min(best, Math.hypot(q.x - x, q.z - z));
    return best;
  }
  /** callbacks (set by the game) */
  onBlock: ((x: number, y: number, z: number, id: number) => void) | null = null;
  onChat: ((nick: string, msg: string, system: boolean) => void) | null = null;
  onState: ((s: RemoteState) => void) | null = null;
  onLeftPlayer: ((id: string) => void) | null = null;
  onJoin: ((nick: string) => void) | null = null;
  onLeave: ((nick: string) => void) | null = null;
  onKick: ((reason: 'stopped' | 'restarted' | 'deleted' | 'expired' | 'network' | 'bwend' | 'banned' | 'afk' | 'maint') => void) | null = null;
  /** server build messages: gm (game mode set), pkm (command reply), pks (spawn moved), pkt (teleport) */
  onPack: ((m: any) => void) | null = null;
  /** BedWars match messages (state, events, respawn); buffered until the game attaches */
  onBw: ((m: any) => void) | null = null;
  preBw: any[] = [];
  onLock: ((k: string, ok: boolean, d: any) => void) | null = null;
  onCount: ((n: number) => void) | null = null;
  /** who simulates the mobs (the oldest connected player) */
  hostPid = '';
  get isHost() { return this.hostPid === this.pid; }
  onHost: (() => void) | null = null;
  /** persisted mob state for the (new) host: JSON string or null */
  hostMs: string | null | undefined = undefined;
  onHostData: ((ms: string | null) => void) | null = null;
  onX: ((k: string, from: string, m: any) => void) | null = null;
  /** 1.0.9: a voice chat packet from another player */
  onVoice: ((from: string, d: unknown) => void) | null = null;
  onDropAdd: ((d: DropMsg) => void) | null = null;
  onDropDel: ((n: string) => void) | null = null;
  onDropGrant: ((n: string, ok: boolean) => void) | null = null;
  onTile: ((k: string, d: any) => void) | null = null;
  onTerm: ((m: any) => void) | null = null;
  onT0: ((morning: boolean) => void) | null = null;
  onBedWait: ((n: number, need: number) => void) | null = null;
  /** edits that arrived before the world was ready */
  pre: [number, number, number, number][] = [];
  preDrops: DropMsg[] = [];
  preTiles: Record<string, any> = {};

  private ws!: Sock;
  /** 'relay' = HTTP tunnel through this site */
  transport: 'ws' | 'relay' = 'ws';
  /** a match-based game mode (BedWars & co): the server wants frequent updates there, no economy */
  mini = false;
  /** 1.1.1: through the HTTP relay every outgoing batch is a whole billed request (a WebSocket frame costs 1/20 of it):
   *  send less often there (not in game modes) */
  private get eco() { return !this.mini && this.ws instanceof RelaySocket; }
  private edits: Edits = {};
  private outEdits: [number, number, number, number][] = [];
  private tPos = 0; private tEdit = 0;
  private pingT = 0;
  private lastPos = '';
  private dead = false;
  private ready = false;

  constructor(public nick: string) {}

  static async join(address: string, port: number, nick: string, hooks?: JoinHooks): Promise<OnlineSession> {
    if (awEnabled()) { // 1.4.0: Pages build - the "server" is Appwrite (see awsocket.ts)
      const s = new OnlineSession(nick);
      await s.connect('', address, port, 25000, false, hooks);
      s.transport = 'ws';
      return s;
    }
    const play = isPlayAddr(address);
    const list = await candidates(play);
    let last: unknown = new JoinFail('network');
    let queued = false;
    if (hooks) { const orig = hooks.onQueue; hooks.onQueue = (m) => { queued = true; orig?.(m); }; }
    for (let i = 0; i < list.length; i++) {
      const s = new OnlineSession(nick);
      s.mini = MINI_ADDR.has(address.trim().toLowerCase());
      const c = list[i];
      try {
        // the last candidate gets the full timeout, mirrors before it a shorter one
        await s.connect(c.base, address, port, i === list.length - 1 ? 25000 : c.relay ? 15000 : 9000, c.relay, hooks);
        if (!c.relay && !play) localStorage.setItem('cubemoor.api', c.base);
        localStorage.setItem('cubemoor.lastTransport', c.relay ? 'relay' : 'ws');
        s.transport = c.relay ? 'relay' : 'ws';
        return s;
      } catch (e) {
        last = e;
        // a real answer from a server (not found, full, ...) is final; only network trouble moves on to the next mirror
        if (!(e instanceof JoinFail) || e.code !== 'network' || queued) throw e;
        if (!c.relay) directBad(); // the direct way did not work on this network: the relay first next time
      }
    }
    throw last;
  }

  private connect(base: string, address: string, port: number, timeout = 20000, relay = false, hooks?: JoinHooks): Promise<void> {
    return new Promise((resolve, reject) => {
      let ws: Sock;
      const a = address.trim().toLowerCase();
      try {
        ws = awEnabled() ? new AppwriteSocket() : relay ? new RelaySocket(base, a, port) : new WebSocket(`${base.replace(/^http/, 'ws')}/ws?a=${encodeURIComponent(a)}&p=${port}`);
      } catch { reject(new JoinFail('network')); return; }
      this.ws = ws;
      let settled = false;
      const fail = (c: JoinError) => { if (settled) return; settled = true; clearTimeout(to); this.dispose(); reject(new JoinFail(c)); };
      let to = setTimeout(() => fail('network'), timeout);
      if (hooks) hooks.cancel = () => { if (!settled) { try { ws.send(JSON.stringify({ t: 'leave' })); } catch { /* */ } fail('cancel'); } };
      // the session token proves the nickname is ours (BedWars wins give murites, the developer gets the badge)
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', b: CLIENT_BUILD, nick: this.nick, ...(getAccount() ? { tok: getAccount()!.token } : {}) }));
      ws.onmessage = (e: { data: unknown }) => {
        if (typeof e.data !== 'string') return;
        let m: any;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === 'err') {
          // this page is an old build: load the new one (once, so a server problem cannot loop the page)
          if (m.code === 'update' && !sessionStorage.getItem('cubemoor.reloaded')) { sessionStorage.setItem('cubemoor.reloaded', '1'); location.reload(); return; }
          fail((['notfound', 'stopped', 'full', 'nick', 'nick_owned', 'expired', 'cancel', 'banned', 'maint'].includes(m.code) ? m.code : 'network') as JoinError);
          return;
        }
        if (m.t === 'bwq' && !settled) {
          // in the matchmaking queue: no join timeout while waiting (a lone player gets no updates for minutes,
          // the old 45 s dead-line dropped him with a network error); the socket close still ends the wait
          clearTimeout(to); to = setTimeout(() => fail('network'), 10 * 60_000);
          if (!this.pingT && !relay) this.pingT = window.setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 20000);
          hooks?.onQueue?.(m);
          return;
        }
        if (m.t === 'ready' && !settled) {
          sessionStorage.removeItem('cubemoor.reloaded');
          clearInterval(this.pgT);
          const pg = () => { if (this.dead || document.hidden) return; if (this.ws === ws) this.send({ t: 'pg', c: 0 }); else if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'pg', c: Math.round(performance.now()) })); };
          pg();
          if (!(ws instanceof AppwriteSocket)) this.warmup = window.setTimeout(pg, 800);
          this.pgT = window.setInterval(pg, ws instanceof AppwriteSocket ? 12000 : relay && !this.mini ? 15000 : 3000);
        }
        if (m.t === 'ready' && !settled) { document.addEventListener('visibilitychange', this.onVis); this.onVis(); }
        if (m.t === 'ready' && !settled) { settled = true; clearTimeout(to); this.ready = true; clearInterval(this.pingT); if (!relay) this.pingT = window.setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 20000); resolve(); return; }
        this.receive(m);
      };
      ws.onerror = () => fail('network');
      ws.onclose = (e: { code: number }) => {
        if (!settled) return fail('network');
        if (this.dead) return;
        this.dispose();
        // lost the direct connection mid-game: next time try the relay first (helps where Cloudflare is throttled)
        if (!relay && (e.code === 1006 || e.code === 1005)) directBad();
        this.onKick?.(e.code === 4100 ? 'bwend' : e.code === 4001 ? 'stopped' : e.code === 4002 ? 'restarted' : e.code === 4003 ? 'deleted' : e.code === 4004 ? 'expired' : e.code === 4005 ? 'banned' : e.code === 4006 ? 'maint' : 'network');
      };
    });
  }

  get serverNow(): number { return Date.now() + this.clockOffset; }
  /** day fraction (0..1) derived from the server clock: same time for everybody */
  dayFraction(daySeconds: number): number {
    const t = (this.serverNow - this.info.world_t0) / 1000;
    return (((t / daySeconds + 1000 / 24000) % 1) + 1) % 1;
  }

  /** world edits saved on the server (received while joining) */
  async loadEdits(): Promise<Edits> { return this.edits; }
  async flushSave() { /* the server persists edits itself */ }

  private receive(m: any) {
    switch (m.t) {
      case 'hello':
        this.pid = m.pid;
        this.info = m.info as ServerInfo;
        this.clockOffset = this.info.now - Date.now();
        this.hostPid = String(m.host ?? this.pid);
        this.players.clear();
        this.players.set(this.pid, this.nick);
        clearRoles();
        if (m.info?.role) markRole(this.nick, m.info.role);
        for (const p of m.players ?? []) { this.players.set(p.i, p.n); if (p.d) markDev(String(p.n)); if (p.r) markRole(String(p.n), p.r); }
        break;
      case 'edits':
        for (const k of Object.keys(m.c ?? {})) this.edits[k] = { ...(this.edits[k] ?? {}), ...m.c[k] };
        break;
      case 'p':
        if (m.d) markDev(String(m.n ?? ''));
        if (m.r && roleOf(String(m.n ?? '')) !== m.r) markRole(String(m.n ?? ''), m.r);
        this.near.set(String(m.i), { x: +m.x, z: +m.z, t: performance.now() });
        this.onState?.({ id: m.i, nick: String(m.n ?? '?').slice(0, 20), x: +m.x, y: +m.y, z: +m.z, yaw: +m.yw, pitch: +m.pt, sneak: !!m.sn, dead: !!m.dd, creative: !!m.cr });
        break;
      case 'x': this.onX?.(String(m.k), String(m.from), m); break;
      case 'vc': this.onVoice?.(String(m.i), m.d); break;
      case 'gm': case 'pkm': case 'pks': case 'pkt': this.onPack?.(m); break;
      case 'pgLost': this.pingLost = true; this.ping = -1; this.pgS = []; break;
      case 'pg': {
        const rtt = performance.now() - Number(m.c);
        if (!(Number.isFinite(rtt) && rtt >= 0 && rtt < 30000)) break;
        if (document.hidden) break; // a background tab answers late: that is not the connection
        this.pingLost = false;
        this.pgS.push(rtt); if (this.pgS.length > (this.ws instanceof AppwriteSocket ? 3 : 7)) this.pgS.shift();
        const srt = [...this.pgS].sort((a, b) => a - b);
        // the median ignores single spikes (a frame hitch, a chunk being built); smoothing stops the number from jumping
        const med = srt[srt.length >> 1];
        this.ping = this.ping < 0 || this.pgS.length < 3 ? med : this.ping * 0.6 + med * 0.4;
        // a direct connection that is this slow is usually throttled: use the relay through the site next time
        if (this.ws instanceof WebSocket && this.pgS.length >= 5 && srt[0] > 900) directBad();
        break;
      }
      case 'host': this.hostPid = m.pid; this.hostMs = undefined; this.onHost?.(); break;
      case 'hostdata': this.hostMs = typeof m.ms === 'string' ? m.ms : null; this.onHostData?.(this.hostMs ?? null); break;
      case 'd+': if (this.onDropAdd) this.onDropAdd(m as DropMsg); else this.preDrops.push(m as DropMsg); break;
      case 'drops': for (const d of m.l ?? []) { if (this.onDropAdd) this.onDropAdd(d); else this.preDrops.push(d); } break;
      case 'd-': this.onDropDel?.(String(m.n)); this.preDrops = this.preDrops.filter((d) => d.n !== m.n); break;
      case 'dg': this.onDropGrant?.(String(m.n), !!m.ok); break;
      case 'tl': if (this.onTile) this.onTile(String(m.k), m.d); else this.preTiles[String(m.k)] = m.d; break;
      case 'tiles': for (const k of Object.keys(m.d ?? {})) { if (this.onTile) this.onTile(k, m.d[k]); else this.preTiles[k] = m.d[k]; } break;
      case 't0': this.info.world_t0 = m.v; this.clockOffset = m.now - Date.now(); this.onT0?.(!!m.m); break;
      case 'tlk': this.onLock?.(String(m.k), !!m.ok, m.d); break;
      case 'tget': case 'tbuy': case 'tpaid': this.onTerm?.(m); break;
      case 'bedwait': this.onBedWait?.(+m.n, +m.need); break;
      case 'bw': case 'bwev': case 'bwr': if (this.onBw) this.onBw(m); else this.preBw.push(m); break;
      case 'b':
        if (Array.isArray(m.e)) for (const e of m.e) {
          if (!Array.isArray(e) || e.length !== 4) continue;
          if (this.onBlock) this.onBlock(e[0], e[1], e[2], e[3]); else this.pre.push([e[0], e[1], e[2], e[3]]);
        }
        break;
      case 'c':
        if (m.ess) break; // reload hint for old game pages
        if (m.d) markDev(String(m.n ?? ''));
        if (m.r) markRole(String(m.n ?? ''), m.r);
        this.onChat?.(String(m.n ?? '?').slice(0, 20), String(m.m ?? '').slice(0, 200), !!m.s);
        break;
      case 'j':
        this.players.set(m.i, String(m.n));
        if (m.d) markDev(String(m.n));
        if (m.r) markRole(String(m.n), m.r);
        this.eqForce = true; // let the newcomer see what we hold / wear
        if (this.ready) { this.onJoin?.(String(m.n)); this.onCount?.(this.players.size); }
        break;
      case 'l':
        this.players.delete(m.i); this.near.delete(String(m.i));
        this.onLeftPlayer?.(m.i);
        if (this.ready) { this.onLeave?.(String(m.n)); this.onCount?.(this.players.size); }
        break;
    }
  }

  // 1.1.1: outgoing messages are collected and sent as one bundle a few times a second - every WebSocket frame
  // is a billed request on the server (Cloudflare free plan: 100 000 a day for everything)
  private outQ: { k: string; m: Record<string, unknown> }[] = [];
  private outT = 0;
  private outDue = 0;
  private send(payload: unknown) {
    if (this.dead || this.ws.readyState !== 1) return;
    let m = payload as Record<string, unknown>;
    if (m.t === 'pg' && this.ws instanceof AppwriteSocket) { this.ws.send(JSON.stringify(m)); return; }
    if (m.t === 'pg') m = { ...m, c: Math.round(performance.now()) }; // stamped when queued: the shown ping includes our own send delay
    if (m.t === 'join' || m.t === 'mp' || m.t === 'vc') { this.flushOut(); this.ws.send(JSON.stringify(m)); return; }
    // only the newest position / ping / mob snapshot / equipment matters
    const k = m.t === 'p' || m.t === 'pg' ? String(m.t) : m.t === 'x' && !m.to && (m.k === 'ms' || m.k === 'eq') ? 'x' + m.k : '';
    const i = k ? this.outQ.findIndex((q) => q.k === k) : -1;
    if (i >= 0) this.outQ[i].m = m; else this.outQ.push({ k, m });
    const wait = this.ws instanceof WebSocket ? (k === 'p' ? 10 : 45) : this.ws instanceof AppwriteSocket ? (k === 'p' ? 4 : 35) : !this.eco ? 500 : k ? 700 : 350;
    const due = performance.now() + wait;
    if (!this.outT || due < this.outDue - 5) { clearTimeout(this.outT); this.outDue = due; this.outT = window.setTimeout(() => this.flushOut(), wait); }
  }
  private flushOut() {
    clearTimeout(this.outT); this.outT = 0;
    if (!this.outQ.length || this.dead || this.ws.readyState !== 1) { this.outQ = []; return; }
    const list = this.outQ.map((q) => q.m);
    this.outQ = [];
    // split so one frame stays well under the server's message size limit
    let part: Record<string, unknown>[] = [], size = 0;
    const put = () => { if (part.length) this.ws.send(JSON.stringify(part.length === 1 ? part[0] : { t: 'k', m: part })); part = []; size = 0; };
    for (const m of list) { const n = JSON.stringify(m).length; if (size + n > 60_000 || part.length >= 60) put(); part.push(m); size += n; }
    put();
  }

  /** called by the game for each local block edit */
  queueEdit(x: number, y: number, z: number, id: number) {
    this.outEdits.push([x, y, z, id]);
  }

  sendChat(msg: string) { this.send({ t: 'c', m: msg }); }
  /** 1.4.2: direct WebRTC audio (only in the Appwrite mode) */
  get voiceRtc(): VoiceRtc | null { return this.ws instanceof AppwriteSocket ? this.ws.rtc : null; }
  sendVoice(d: string, team = false) { this.send(team ? { t: 'vc', d, tm: 1 } : { t: 'vc', d }); }
  /** tell the server where the spawn plaza was built (server build) */
  spawnBuilt(x: number, y: number, z: number) { this.send({ t: 'pks', x, y, z }); }
  /** generic relay: to = player id, 'host' or undefined (everybody else) */
  sendX(k: string, data: Record<string, unknown> = {}, to?: string) { this.send({ t: 'x', k, ...(to ? { to } : {}), ...data }); }
  sendMobBlob(json: string) { this.send({ t: 'mp', d: json }); }
  dropAdd(d: DropMsg) { this.send({ t: 'd+', ...d }); }
  dropTake(n: string) { this.send({ t: 'dq', n }); }
  tileSet(k: string, d: unknown) { this.send({ t: 'tl', k, d }); }
  // 1.1.2: payment terminal (official server): read it, pay for one item / the service
  termGet(k: string) { this.send({ t: 'tget', k }); }
  termBuy(k: string, i: number, p: number, tok: string, cid: string) { this.send({ t: 'tbuy', k, i, p, tok, cid }); }
  tileLock(k: string) { this.send({ t: 'tlk', k }); }
  tileUnlock(k: string) { this.send({ t: 'tul', k }); }
  bed() { this.send({ t: 'bed' }); }
  /** BedWars */
  bwSend(m: Record<string, unknown>) { this.send(m); }
  hostStats(d: Record<string, number>) { this.send({ t: 'hs', ...d }); }

  // ---- equipment (held item, armor) and arm swings, relayed to the other players via 'x'
  private eqSig = '';
  private eqT = 0;
  private eqForce = true;
  private skT = 0; private skNext = 1; private skSig = ''; private skSent = false;
  private swT = 0;
  /** call every frame with what the local player holds / wears */
  equip(dt: number, held: number, armor: number[]) {
    if (this.dead) return;
    this.eqT += dt; this.swT += dt;
    const sig = `${held}|${armor.join(',')}`;
    // on change (throttled), when someone joined, and every few seconds as a keep-alive
    const force = this.eqForce;
    if ((sig !== this.eqSig && this.eqT >= 0.1) || this.eqForce || (this.eqT >= (this.eco ? 25 : 8) && this.players.size > 1)) {
      this.eqSig = sig; this.eqT = 0; this.eqForce = false;
      this.sendX('eq', { h: held, a: armor, pg: Math.round(this.ping) });
    }
    // skin: when someone joins, when it changes, a few times at the start (BedWars match) and every 30 s
    this.skT += dt;
    // the server only passes known fields on, so the hat rides in the lowest bit of the cosmetics version (cv = version * 2 + hat)
    const sk = { ...mySkinNet(), cv: cosVersion() * 2 + (santaHatOn() ? 1 : 0) }, skSig = `${sk.d ? sk.d.length + sk.d.slice(-40) : '-'}|${sk.sl}|${sk.as}|${sk.ls}|${sk.cv}`;
    if (force || skSig !== this.skSig || (this.skT >= this.skNext && (this.players.size > 1 || this.skNext < 4))) {
      this.skSig = skSig; this.skT = 0;
      this.skNext = this.skNext < 4 ? this.skNext * 2 + 1 : 30;
      if (sk.d || sk.sl || sk.as !== 1 || sk.ls !== 1 || sk.cv || force || this.skSent) { this.sendX('skin', sk); this.skSent = true; }
    }
  }
  swingArm() {
    if (this.swT < 0.2) return;
    this.swT = 0;
    this.sendX('sw');
  }

  private lastPosAt = 0;
  private confirmStop=false;
  tick(dt: number, p: { x: number; y: number; z: number; yaw: number; pitch: number; sneak: boolean; dead?: boolean; creative?: boolean }) {
    if (this.dead) return;
    this.tPos += dt; this.tEdit += dt;
    // 1.1.1: fewer packets (Cloudflare request limit): alone on the server - every 3 s, nobody within 80 blocks - ~1 s,
    // somebody close - 5 a second (bundled with everything else)
    const eco = this.eco;
    const peers=this.meshCount??0;
    const congested=this.ws instanceof AppwriteSocket ? this.ws.directBusy : this.ws instanceof WebSocket && this.ws.bufferedAmount>32768;
    const fast = this.ws instanceof WebSocket || peers > 0; // direct socket: send positions 10 times a second
    const gap = this.players.size <= 1 ? (eco ? 6 : 3) : this.nearDist(p.x, p.z) > 80 ? (eco ? 2.5 : 1.2) : eco ? 0.5 : fast ? positionGap(peers,congested) : 0.3;
    if (this.tPos >= gap) {
      this.tPos = Math.min(this.tPos-gap,gap*.5);
      const sig = `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)},${p.yaw.toFixed(2)},${p.pitch.toFixed(2)},${+p.sneak},${+!!p.dead},${+!!p.creative}`;
      // A single duplicate after stopping covers a lost final unordered position.
      const elapsed=performance.now()-this.lastPosAt;
      const changed=sig!==this.lastPos;
      if(changed || (this.confirmStop && peers>0 && !congested && elapsed>=180) || elapsed>(eco?12000:this.mini?2500:4000)){
        this.confirmStop=changed&&peers>0&&gap<.5;
        this.lastPos = sig; this.lastPosAt = performance.now();
        this.send({ t: 'p', x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yw: +p.yaw.toFixed(3), pt: +p.pitch.toFixed(3), sn: p.sneak ? 1 : 0, dd: p.dead ? 1 : 0, ...(p.creative ? { cr: 1 } : {}) });
      }
    }
    if (this.tEdit >= 0.1 && this.outEdits.length) {
      this.tEdit = 0;
      this.send({ t: 'b', e: this.outEdits.splice(0, 500) });
    }
  }

  async leave() { this.dispose(); }

  // 1.1.1: a tab left in the background drops the connection after a while (an idle player still costs server requests)
  private afkT = 0;
  private onVis = () => {
    clearTimeout(this.afkT);
    if (this.dead) { document.removeEventListener('visibilitychange', this.onVis); return; }
    if (document.hidden) this.afkT = window.setTimeout(() => {
      if (this.dead || !document.hidden) return;
      this.dispose();
      this.onKick?.('afk');
    }, 4 * 60_000);
  };

  dispose() {
    if (this.dead) return;
    if (this.ready && this.ws instanceof AppwriteSocket && this.ws.readyState === 1) {
      while (this.outEdits.length) this.send({ t: 'b', e: this.outEdits.splice(0, 500) });
      this.flushOut();
    }
    this.dead = true;
    clearTimeout(this.outT); clearTimeout(this.warmup); this.outQ = [];
    clearTimeout(this.afkT); document.removeEventListener('visibilitychange', this.onVis);
    clearInterval(this.pingT);
    clearInterval(this.pgT);
    try { this.ws?.close(1000, 'bye'); } catch { /* */ }
  }
}

// ------------------------------------------------------------------ remote players
/** the original skin (players without their own skin, bots) */
const skin = (): THREE.Texture => defaultTexture;

function hueColor(nick: string): THREE.Color {
  let h = 0;
  for (let i = 0; i < nick.length; i++) h = (h * 31 + nick.charCodeAt(i)) >>> 0;
  return new THREE.Color().setHSL((h % 360) / 360, 0.4, 0.84);
}

function nameTag(nick: string, color = '#fff', fx = ''): THREE.Sprite {
  const nf = NICK_FX[fx];
  const dev = isDevNick(nick);
  const role = roleOf(nick);
  nick = censor(nick);
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d')!;
  const font = '32px VT323, CubeCyr, monospace';
  g.font = font;
  const rb = role ? 24 : 0; // crown / shield (server owner / admin)
  const rk = rankOf(nick), kb = rk > 1 ? 26 : 0; // account rank emblem (1.0.7)
  const mb = isModNick(nick) ? 24 : 0; // moderator badge (1.0.8)
  const crs = creatorsOf(nick), cb = crs.length * 24; // YouTuber / TikToker badges (1.0.9)
  const bw = (dev ? 24 : 0) + rb + kb + mb + cb; // badges on the left
  const w = Math.ceil(g.measureText(nick).width) + 16 + bw;
  cv.width = w; cv.height = 40;
  g.font = font;
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, w, 40);
  if (role) drawRoleBadge(g, 8 + (dev ? 24 : 0), 10, 20, role);
  if (kb) drawEmblem(g, 8 + (dev ? 24 : 0) + rb, 9, 22, rk);
  if (mb) drawModBadge(g, 8 + (dev ? 24 : 0) + rb + kb, 10, 20);
  crs.forEach((c, i) => drawCreatorBadge(g, 8 + (dev ? 24 : 0) + rb + kb + mb + i * 24, 10, 20, c));
  if (dev) {
    drawDevBadge(g, 8, 10, 20);
    const gr = g.createLinearGradient(bw, 0, w, 0); gr.addColorStop(0, '#ffe27a'); gr.addColorStop(1, '#ffb43a');
    g.fillStyle = gr;
  } else if (nf && color === '#fff') {
    // 1.1.2: a bought name colour (BedWars team colours win over it)
    const gr = g.createLinearGradient(8 + bw, 0, w - 8, 0); nf.stops.forEach((c, i) => gr.addColorStop(i / (nf.stops.length - 1), c));
    g.fillStyle = gr; g.shadowColor = nf.glow; g.shadowBlur = 6;
  } else g.fillStyle = color;
  g.textBaseline = 'middle'; g.fillText(nick, 8 + bw, 21); g.shadowBlur = 0;
  if (dev && color !== '#fff') { g.fillStyle = color; g.fillRect(bw + 8, 36, w - bw - 16, 3); } // BedWars team colour stays visible
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  sp.scale.set(w / 40 * 0.32, 0.32, 1);
  sp.renderOrder = 999;
  sp.center.set(0.5, 0);
  return sp;
}

const ARMOR_INFLATE = [0.9, 0.6, 0.35, 0.75]; // helmet, chestplate, leggings, boots
const armorTexCache = new Map<string, THREE.Texture>();
function armorTex(key: string): THREE.Texture {
  let t = armorTexCache.get(key);
  if (!t) {
    t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}skins/armor_${key}.png`);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = false;
    armorTexCache.set(key, t);
  }
  return t;
}

let remoteGlint: THREE.ShaderMaterial | null = null;
export interface Equip { h: number; a: number[]; pg?: number }

export class Remote {
  hum: Humanoid;
  root = new THREE.Group();
  tag: THREE.Sprite;
  mat: THREE.MeshBasicMaterial;
  tx: number; ty: number; tz: number; tyaw: number; tpitch: number;
  /** received positions (time-stamped): drawn ~120 ms in the past and interpolated, so movement is smooth even with jittery networks */
  buf: { t: number; x: number; y: number; z: number; yaw: number; pitch: number }[] = [];
  readonly cadence=new Cadence();
  gap = 120;
  jitter = 10;
  renderTime = 0;
  ipitch = 0;
  x: number; y: number; z: number; yaw: number;
  seen = performance.now();
  dead = false;
  /** 1.1.2: creative players are not hunted by monsters */
  creative = false;
  sneak = false;
  phase = 0;
  amt = 0;
  bodyYaw = 0;
  age = Math.random() * 100;
  speed = 0;
  swing = 0;
  hurtT = 0;
  tint: THREE.Color;
  held = 0;
  /** holder at the end of the right arm; the item mesh lives inside it */
  holder = new THREE.Group();
  item: THREE.Mesh | null = null;
  armorIds = [-1, -1, -1, -1];
  ping = -1;
  opts: HumanoidOpts = { tex64: true, layers: true };
  skinKey = '';
  /** emote being played (wave / dance / flip) */
  emo: EmoteState | null = null;
  emoWas = false;
  /** the own avatar: follows the given position exactly (no network smoothing) */
  snap = false;
  armor: ({ h: Humanoid; mat: THREE.MeshBasicMaterial } | null)[] = [null, null, null, null];
  /** shop cosmetics */
  cos: CosSet | null = null;
  cosV = -1;
  /** the free New Year hat (worn client-side, sent along with the skin) */
  hat = false;
  prevY = 0;
  vy = 0;
  /** own avatar in 1st person: only the shop cosmetics are drawn (body, armor and held item hidden) */
  fp = false;
  /** 1.0.8 Pumpkin Night: the pumpkin head of a Pumpkinhead; invisible until (performance.now), seen half transparent by the own team */
  pnk: HwFx | null = null;
  ghostT = 0; ghostSee = false;
  setPumpkin(on: boolean) {
    if (on === !!this.pnk) return;
    if (on) { this.pnk = makeHw('hw_pumpkin'); if (this.pnk) { this.pnk.group.scale.setScalar(1.12); this.hum.head.add(this.pnk.group); } }
    else if (this.pnk) { this.pnk.group.parent?.remove(this.pnk.group); this.pnk.dispose(); this.pnk = null; }
    this.cos?.setFp(this.fp || on); // no hats on a pumpkin
  }
  /** 1.0.9 Granny's Forest: Granny's skin, red eyes, a lantern; a bit taller, no name tag */
  grn: GrannyLook | null = null;
  setGranny(on: boolean) {
    if (on === !!this.grn) return;
    if (on) {
      const tex = new THREE.CanvasTexture(grannySkin());
      tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false;
      this.skinKey = 'granny';
      this.setSkin(tex, { tex64: true, layers: true });
      this.grn = grannyLook(this.hum.head, this.hum.armL);
      this.root.scale.setScalar(1.12);
      this.cos?.setFp(true);
    } else {
      this.grn?.dispose(); this.grn = null; this.root.scale.setScalar(1); this.skinKey = ''; this.setSkin(null, { tex64: true, layers: true }); this.cos?.setFp(this.fp);
    }
  }
  setFirstPerson(fp: boolean) {
    if (fp === this.fp) return;
    this.fp = fp;
    this.mat.visible = !fp;
    for (const a of this.armor) if (a) a.mat.visible = !fp;
    this.holder.visible = !fp;
    this.cos?.setFp(fp);
  }
  /** 1.1.2: bought name colour */
  nickFx = '';
  setCos(c: Cos) {
    this.nickFx = c.nick && NICK_FX[c.nick] ? c.nick : '';
    if (!this.cos) this.cos = new CosSet(this.hum, this.root);
    this.cos.set(c);
    this.cos.setFp(this.fp);
  }
  constructor(public id: string, public nick: string, s: RemoteState) {
    this.tint = hueColor(nick);
    this.mat = new THREE.MeshBasicMaterial({ map: skin(), color: this.tint.clone(), alphaTest: 0.5, transparent: true });
    this.hum = createHumanoid(this.mat, 0, 0.0562, false, this.opts);
    this.root.add(this.hum.root);
    // hand end of the 12px arm, slightly in front of it
    this.holder.position.set(0, -10.5, 0.5);
    this.hum.armR.add(this.holder);
    this.tag = nameTag(nick);
    this.tag.position.y = 2.05;
    this.root.add(this.tag);
    this.tx = this.x = s.x; this.ty = this.y = s.y; this.tz = this.z = s.z; this.tyaw = this.yaw = this.bodyYaw = s.yaw; this.tpitch = s.pitch;
    this.root.position.set(this.x, this.y, this.z);
  }

  setHeld(id: number, itemMat: THREE.Material | null) {
    if (id === this.held && (this.item || !id)) return;
    this.held = id;
    if (this.item) { this.holder.remove(this.item); this.item = null; }
    if (!id || !itemMat) return;
    let g: { geo: THREE.BufferGeometry; sprite: boolean };
    try { g = itemGeometry(id); } catch { return; }
    const m = new THREE.Mesh(g.geo, itemMat);
    m.frustumCulled = false;
    avatarItem(m,id,g.sprite);
    if (hasGlint(id)) {
      const map = (itemMat as THREE.MeshBasicMaterial).map;
      if (map) { remoteGlint ??= glintMaterial(map, false); const gm = new THREE.Mesh(g.geo, remoteGlint); gm.frustumCulled = false; gm.renderOrder = 1; m.add(gm); }
    }
    this.item = m;
    this.holder.add(m);
  }

  setArmor(ids: number[]) {
    for (let p = 0; p < 4; p++) {
      const id = Number.isInteger(ids[p]) ? ids[p] : -1;
      if (this.armorIds[p] === id) continue;
      this.armorIds[p] = id;
      const old = this.armor[p];
      if (old) { this.root.remove(old.h.root); old.mat.dispose(); this.armor[p] = null; }
      const info = id > 0 ? armorInfo(id) : null;
      if (!info) continue;
      const mat = new THREE.MeshBasicMaterial({ map: armorTex(`${ARMOR_PIECES[p]}_${ARMOR_MATS[info.mat]}`), alphaTest: 0.4, transparent: true });
      mat.visible = !this.fp;
      const h = createHumanoid(mat, ARMOR_INFLATE[p], 0.0562, false, { arms: this.opts.arms, legs: this.opts.legs });
      this.root.add(h.root);
      this.armor[p] = { h, mat };
    }
  }

  /** custom skin (null = original, tinted per nick) and model proportions */
  setSkin(tex: THREE.Texture | null, opts: HumanoidOpts) {
    this.mat.map = tex ?? skin();
    this.tint = tex ? new THREE.Color(1, 1, 1) : hueColor(this.nick);
    this.mat.needsUpdate = true;
    const same = JSON.stringify(opts) === JSON.stringify(this.opts);
    this.opts = opts;
    if (same) return;
    // rebuild the body with the new arms / legs; held item and armor move over
    this.root.remove(this.hum.root);
    this.hum.armR.remove(this.holder);
    this.hum = createHumanoid(this.mat, 0, 0.0562, false, opts);
    this.hum.armR.add(this.holder);
    this.root.add(this.hum.root);
    this.cos?.rehome(this.hum);
    if (this.pnk) this.hum.head.add(this.pnk.group);
    if (this.grn) { this.hum.head.add(this.grn.group); this.hum.armL.add(this.grn.lantern); }
    const ids = this.armorIds.slice();
    for (let p = 0; p < 4; p++) { const a = this.armor[p]; if (a) { this.root.remove(a.h.root); a.mat.dispose(); } this.armor[p] = null; this.armorIds[p] = -1; }
    this.setArmor(ids);
  }

  dispose() {
    this.pnk?.dispose(); this.grn?.dispose();
    this.cos?.dispose();
    this.mat.dispose();
    for (const a of this.armor) a?.mat.dispose();
    (this.tag.material as THREE.SpriteMaterial).map?.dispose();
    this.tag.material.dispose();
  }
}

const GHOST_TINT = new THREE.Color(0.45, 0.75, 1.6);
export class RemotePlayers {
  private group = new THREE.Group();
  private map = new Map<string, Remote>();
  /** equipment that arrived before the player's first position */
  private pendingEq = new Map<string, Equip>();
  /** atlas material used for held items (set by the game) */
  itemMat: THREE.Material | null = null;
  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    // the developer badge was confirmed after the name tag was made
    onDevChange(() => { for (const r of this.map.values()) this.retag(r); });
  }

  /** last ping each player reported (ms) */
  pings = new Map<string, number>();
  /** skins that arrived before the player's first position */
  private pendingSkin = new Map<string, any>();
  /** another player's skin message: { d: data URL | null, sl: slim, as / ls: arm / leg size 0..2 } */
  skin(id: string, m: any) {
    const r = this.map.get(id);
    if (!r) { this.pendingSkin.set(id, m); return; }
    if (r.grn) return; // Granny keeps her own skin
    const cv = Number.isInteger(m.cv) ? m.cv : 0;
    const hat = cv > 0 && (cv & 1) === 1;
    if (cv !== r.cosV || hat !== r.hat) { const first = r.cosV < 0; r.cosV = cv; r.hat = hat; cosOf(r.nick, (c) => { if (this.map.get(id) === r) { r.setCos(r.hat ? { ...c, head: 'hat_santa' } : c); this.retag(r); } }, !first); }
    const sz = [0.8, 1, 1.25];
    const idx = (v: unknown) => (v === 0 || v === 1 || v === 2 ? v : 1);
    const opts: HumanoidOpts = { tex64: true, layers: true, slim: !!m.sl, arms: sz[idx(m.as)], legs: sz[idx(m.ls)] };
    const key = `${typeof m.d === 'string' ? m.d.length + m.d.slice(-40) : '-'}|${JSON.stringify(opts)}`;
    if (key === r.skinKey) return;
    r.skinKey = key;
    if (typeof m.d === 'string') {
      void remoteSkin(m.d).then((sk) => { if (this.map.get(id) === r && r.skinKey === key) r.setSkin(sk ? sk.tex : null, opts); });
    } else r.setSkin(null, opts);
  }

  equip(id: string, e: Equip) {
    const h = Number.isInteger(e.h) && e.h >= 0 && e.h < 5000 ? e.h : 0;
    const a = Array.isArray(e.a) ? e.a.slice(0, 4).map((v) => (Number.isInteger(v) ? v : -1)) : [-1, -1, -1, -1];
    const r = this.map.get(id);
    const pg = typeof e.pg === 'number' && Number.isFinite(e.pg) ? Math.max(-1, Math.min(9999, Math.round(e.pg))) : -1;
    this.pings.set(id, pg);
    if (!r) { this.pendingEq.set(id, { h, a, pg }); return; }
    r.ping = pg;
    r.setHeld(h, this.itemMat);
    r.setArmor(a);
  }

  swing(id: string) { const r = this.map.get(id); if (r) r.swing = 1; }
  /** Pumpkin Night: who wears the pumpkin head (kept for players who appear later) */
  private pnSet = new Set<string>();
  setPumpkin(id: string, on: boolean) { if (on) this.pnSet.add(id); else this.pnSet.delete(id); this.map.get(id)?.setPumpkin(on); }
  /** Pumpkin Night: invisible for ms (see = drawn half transparent: my own team) */
  ghost(id: string, ms: number, see: boolean) { const r = this.map.get(id); if (r) { r.ghostT = performance.now() + ms; r.ghostSee = see; } }
  private grSet = new Set<string>();
  setGranny(id: string, on: boolean) { if (on) this.grSet.add(id); else this.grSet.delete(id); this.map.get(id)?.setGranny(on); }
  clearPn() { this.pnSet.clear(); this.grSet.clear(); for (const r of this.map.values()) { r.setPumpkin(false); r.setGranny(false); r.ghostT = 0; } }
  pos(id: string) { const r = this.map.get(id); return r ? { x: r.x, y: r.y, z: r.z } : null; }

  /** BedWars: team colour of the name tag (kept for players who appear later) */
  private tagColor = new Map<string, string>();
  setTagColor(id: string, color: string) {
    this.tagColor.set(id, color);
    const r = this.map.get(id);
    if (r) this.retag(r);
  }
  private retag(r: Remote) {
    const c = this.tagColor.get(r.id) ?? '#fff';
    const sig = `${c}|${r.nickFx}|${isDevNick(r.nick) ? 1 : 0}|${roleOf(r.nick) ?? ''}${rankOf(r.nick) > 1 ? '|' + rankOf(r.nick) : ''}${isModNick(r.nick) ? '|m' : ''}${creatorsOf(r.nick).length ? '|' + creatorsOf(r.nick).join() : ''}`;
    const ra = r as unknown as { tagSig?: string };
    if (ra.tagSig === sig || (ra.tagSig === undefined && sig === '#fff||0|')) { ra.tagSig = sig; return; }
    ra.tagSig = sig;
    r.root.remove(r.tag);
    (r.tag.material as THREE.SpriteMaterial).map?.dispose();
    r.tag.material.dispose();
    r.tag = nameTag(r.nick, c, r.nickFx);
    r.tag.position.y = 2.05;
    r.root.add(r.tag);
  }
  /** 1.0.9 voice chat: a little speaker over the head of a player who is talking */
  private talkTex: THREE.Texture | null = null;
  private talkSp = new Map<string, THREE.Sprite>();
  setTalking(id: string, on: boolean) {
    const r = this.map.get(id);
    let sp = this.talkSp.get(id);
    if (!on || !r) { if (sp) { sp.parent?.remove(sp); sp.material.dispose(); this.talkSp.delete(id); } return; }
    if (sp && sp.parent === r.root) return;
    if (!this.talkTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 16;
      drawPix('vtalk', cv.getContext('2d')!, 0, 0, 1);
      this.talkTex = new THREE.CanvasTexture(cv);
      this.talkTex.magFilter = this.talkTex.minFilter = THREE.NearestFilter;
    }
    sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.talkTex, depthTest: false, transparent: true, fog: false }));
    sp.scale.set(0.34, 0.34, 1); sp.center.set(0.5, 0); sp.position.y = 2.42; sp.renderOrder = 999;
    r.root.add(sp);
    this.talkSp.set(id, sp);
  }
  /** red flash when hit */
  flash(id: string) { const r = this.map.get(id); if (r) r.hurtT = 0.3; }
  /** closest player hit by a ray (PvP) */
  raycast(o: THREE.Vector3, d: THREE.Vector3, max: number): { id: string; dist: number; x: number; y: number; z: number; h: number } | null {
    let best: { id: string; dist: number; x: number; y: number; z: number; h: number } | null = null;
    for (const r of this.map.values()) {
      if (r.dead || !r.root.visible) continue;
      const h = r.sneak ? 1.5 : 1.8, w = 0.4;
      const mn = [r.x - w, r.y, r.z - w], mx = [r.x + w, r.y + h, r.z + w];
      const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
      let t0 = 0, t1 = max, ok = true;
      for (let a = 0; a < 3 && ok; a++) {
        if (Math.abs(dd[a]) < 1e-9) { if (oo[a] < mn[a] || oo[a] > mx[a]) ok = false; continue; }
        let ta = (mn[a] - oo[a]) / dd[a], tb = (mx[a] - oo[a]) / dd[a];
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) ok = false;
      }
      if (ok && (!best || t0 < best.dist)) best = { id: r.id, dist: t0, x: r.x, y: r.y, z: r.z, h };
    }
    return best;
  }

  get count() { return this.map.size; }

  /** positions of the other players (mob AI targets) */
  targets(): { id: string; x: number; y: number; z: number; alive: boolean }[] {
    const out: { id: string; x: number; y: number; z: number; alive: boolean }[] = [];
    for (const r of this.map.values()) out.push({ id: r.id, x: r.tx, y: r.ty, z: r.tz, alive: !r.dead && !r.creative });
    return out;
  }

  update(s: RemoteState) {
    let r = this.map.get(s.id);
    if (!r) {
      r = new Remote(s.id, s.nick, s);
      this.map.set(s.id, r);
      this.group.add(r.root);
      const e = this.pendingEq.get(s.id);
      if (e) { this.pendingEq.delete(s.id); r.ping = e.pg ?? -1; r.setHeld(e.h, this.itemMat); r.setArmor(e.a); }
      const sk = this.pendingSkin.get(s.id);
      if (sk) { this.pendingSkin.delete(s.id); this.skin(s.id, sk); }
      if (r.cosV < 0) { const rr = r; rr.cosV = 0; cosOf(rr.nick, (c) => { if (this.map.get(s.id) === rr) { rr.setCos(rr.hat ? { ...c, head: 'hat_santa' } : c); this.retag(rr); } }); }
      this.retag(r);
      if (this.pnSet.has(s.id)) r.setPumpkin(true);
      if (this.grSet.has(s.id)) r.setGranny(true);
    }
    const now = performance.now();
    r.seen = now;
    // teleport / respawn: no sliding across the map
    if (Math.hypot(s.x - r.tx, s.y - r.ty, s.z - r.tz) > 12) { r.buf.length = 0; r.cadence.reset(); r.gap=120;r.jitter=10;r.renderTime=0; r.x = s.x; r.y = s.y; r.z = s.z; }
    r.tx = s.x; r.ty = s.y; r.tz = s.z; r.tyaw = s.yaw; r.tpitch = s.pitch;
    const lt = r.buf.length ? r.buf[r.buf.length - 1].t : 0;
    if(lt)r.cadence.observe(now-lt);
    if(lt && now-lt>=8 && now-lt<1300){
      const delta=now-lt-r.gap;
      r.jitter+=(Math.min(160,Math.abs(delta))-r.jitter)*.15;
      r.gap+=delta*(delta<0 ? .32 : .16);
    } // typical time between packets (depends on the sender's connection)
    r.buf.push({ t: now, x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch });
    if (r.buf.length > 12) r.buf.splice(0, r.buf.length - 12);
    r.dead = s.dead;
    r.creative = !!s.creative;
    r.sneak = s.sneak;
    r.root.visible = !s.dead;
  }

  remove(id: string) {
    this.pings.delete(id); this.pendingEq.delete(id); this.pendingSkin.delete(id);
    const r = this.map.get(id);
    if (!r) return;
    this.group.remove(r.root);
    r.dispose();
    this.map.delete(id);
    this.talkSp.delete(id);
  }

  clear() { for (const id of [...this.map.keys()]) this.remove(id); this.pendingEq.clear(); this.pendingSkin.clear(); this.pings.clear(); this.tagColor.clear(); }

  /** 1.1.1: distance to the nearest other player doing this emote (Infinity = none) */
  /** 1.1.2: where a player is and which emote they play (drink sounds) */
  posOf(id: string): { x: number; y: number; z: number; emo: string } | null {
    const r = this.map.get(id); if (!r || !r.root.visible) return null;
    return { x: r.x, y: r.y, z: r.z, emo: r.emo?.k ?? '' };
  }
  nearestEmote(k: string, x: number, y: number, z: number): number {
    let d = Infinity;
    for (const r of this.map.values()) if (r.emo?.k === k && r.root.visible) d = Math.min(d, Math.hypot(r.x - x, r.y - y, r.z - z));
    return d;
  }
  emote(id: string, k: unknown) {
    const r = this.map.get(id);
    if (r) r.emo = isEmote(k) ? { k, t: 0 } : null;
  }
  frame(dt: number, bright: THREE.Color) {
    const now = performance.now();
    for (const r of [...this.map.values()]) {
      if (now - r.seen > 30000) { this.remove(r.id); continue; }
      this.animOne(r, dt, bright);
    }
    if (this.me && this.me.root.visible) this.animOne(this.me, dt, bright);
  }
  // ---- own avatar (seen in 2nd / 3rd person and while playing an emote)
  me: Remote | null = null;
  /** creates / updates the own avatar; call every frame with the player state */
  driveSelf(on: boolean, nick: string, s: { x: number; y: number; z: number; yaw: number; pitch: number; sneak: boolean }) {
    if (!this.me) {
      this.me = new Remote('me', nick, { id: 'me', nick, ...s, dead: false });
      this.me.snap = true;
      this.me.tag.visible = false;
      this.group.add(this.me.root);
    }
    const r = this.me;
    if (r.cosV !== cosVersion()) { r.cosV = cosVersion(); r.setCos(myCos()); }
    r.root.visible = on;
    r.tx = s.x; r.ty = s.y; r.tz = s.z; r.tyaw = s.yaw; r.tpitch = s.pitch; r.sneak = s.sneak;
    if (!on) { r.x = s.x; r.y = s.y; r.z = s.z; r.yaw = r.bodyYaw = s.yaw; }
  }
  private animOne(r: Remote, dt: number, bright: THREE.Color) {
    const now = performance.now();
    {
      const px = r.x, pz = r.z;
      {
        // Never rewind when jitter suddenly increases.
        const b=r.buf, rt=Math.max(r.renderTime,now-r.cadence.delay(networkDelay(r.gap,r.jitter)));
        r.renderTime=rt;
        let tx = r.tx, ty = r.ty, tz = r.tz, tyaw = r.tyaw, tp = r.tpitch;
        if (b.length >= 2) {
          let i = b.length - 1;
          while (i > 0 && b[i - 1].t > rt) i--;
          if (i === 0) { tx = b[0].x; ty = b[0].y; tz = b[0].z; tyaw = b[0].yaw; tp = b[0].pitch; }
          else {
            const a = b[i - 1], c = b[i];
            const f = Math.max(0, Math.min(1, (rt - a.t) / Math.max(1, c.t - a.t)));
            tx = a.x + (c.x - a.x) * f; ty = a.y + (c.y - a.y) * f; tz = a.z + (c.z - a.z) * f;
            const dyw = Math.atan2(Math.sin(c.yaw - a.yaw), Math.cos(c.yaw - a.yaw));
            tyaw = a.yaw + dyw * Math.min(1, f); tp = a.pitch + (c.pitch - a.pitch) * Math.min(1, f);
          }
        }
        const k = r.snap ? 1 : 1-Math.exp(-34*dt); // tiny extra smoothing against frame hitches
        r.x += (tx - r.x) * k; r.y += (ty - r.y) * k; r.z += (tz - r.z) * k;
        let dy = tyaw - r.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        r.yaw += dy * k;
        r.ipitch += (tp - r.ipitch) * k;
      }
      r.root.position.set(r.x, r.y - (r.sneak ? 0.12 : 0), r.z);
      const mdx = r.x - px, mdz = r.z - pz;
      const sp = Math.hypot(mdx, mdz) / Math.max(dt, 1e-3);
      const strideSpeed=sp<.065||sp>20?0:Math.min(sp,8);
      r.speed += (strideSpeed - r.speed) * (1-Math.exp(-16*dt));
      // Minecraft limb swing: distance driven, legs cos(limb*0.6662)*1.4*amount, arms opposite
      const tAmt = Math.min(1, (r.speed / 20) * 4);
      r.amt += (tAmt - r.amt) * (1-Math.exp(-15*dt));
      if(r.amt<.002&&strideSpeed===0)r.amt=0;
      r.phase += strideSpeed*dt*(r.sneak?4.4:3.6);
      r.age += dt;
      const lc = Math.cos(r.phase * 0.6662);
      const legSw = lc * 1.4 * r.amt, armSw = lc * r.amt;
      // the body turns towards where the player walks, the head can look up to 70 degrees to the side
      const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
      if (r.speed > 0.6) {
        let mv = Math.atan2(-mdx, -mdz);
        if (Math.abs(wrap(mv - r.yaw)) > Math.PI * 0.6) mv = wrap(mv + Math.PI); // walking backwards
        r.bodyYaw += wrap(mv - r.bodyYaw) * (1-Math.exp(-11*dt));
      }
      const off = wrap(r.yaw - r.bodyYaw), lim = 1.2;
      if (off > lim) r.bodyYaw = wrap(r.yaw - lim); else if (off < -lim) r.bodyYaw = wrap(r.yaw + lim);
      else if (r.speed <= 0.6 && Math.abs(off) > 0.9) r.bodyYaw += off * Math.min(1, dt * 3);
      r.hum.root.rotation.y = r.bodyYaw + Math.PI;
      const hum = r.hum;
      // holding something: the right arm is raised a little (Minecraft's "item in hand" pose)
      const hold = r.held ? -0.31 : 0;
      r.swing = Math.max(0, r.swing - dt * 4);
      const sp1 = Math.sin((1 - r.swing) * Math.PI) * (r.swing > 0 ? 1 : 0);
      const idleZ = Math.cos(r.age * 1.8) * 0.05 + 0.05, idleX = Math.sin(r.age * 1.34) * 0.05;
      const snk = r.sneak ? 0.4 : 0;
      hum.armR.rotation.x = (r.held ? armSw * 0.5 : armSw) + hold - sp1 * 1.4 + idleX - snk;
      hum.armR.rotation.z = -sp1 * 0.25 + idleZ;
      hum.armR.rotation.y = sp1 * 0.3;
      hum.armL.rotation.x = -armSw - idleX - snk;
      hum.armL.rotation.z = -idleZ;
      hum.legR.rotation.x = -legSw; hum.legL.rotation.x = legSw;
      hum.legR.rotation.z = 0; hum.legL.rotation.z = 0; hum.armL.rotation.y = 0; hum.head.rotation.z = 0; // 1.1.1: a dance used to leave the legs splayed after you walked off
      hum.head.rotation.x = -r.ipitch * 0.9;
      hum.head.rotation.y = wrap(r.yaw - r.bodyYaw);
      // emote on top of the normal pose; walking away stops it (the flip always finishes)
      if (r.emo && !emoteLocked(r.emo.k) && r.speed > 1.6 && r.emo.t > 0.3) r.emo = null;
      if (r.emo) { if (!applyEmote(hum, r.emo, dt, r.bodyYaw + Math.PI)) r.emo = null; r.emoWas = true; }
      else if (r.emoWas) { r.emoWas = false; resetRoot(hum, r.bodyYaw + Math.PI); }
      r.tag.material.opacity = r.sneak ? 0.35 : 1;
      r.mat.color.copy(r.tint).multiply(bright);
      if (r.cos?.any) {
        const vy = (r.y - r.prevY) / Math.max(1e-3, dt); r.prevY = r.y;
        r.vy += (vy - r.vy) * Math.min(1, dt * 8);
        r.cos.update(dt, r.speed, Math.abs(r.vy) > 2.5, bright);
      }
      if (r.hurtT > 0) { r.hurtT -= dt; r.mat.color.setRGB(1, 0.35, 0.35).multiply(bright); }
      if (r.pnk) r.pnk.update(dt, r.speed, false, bright);
      if (r.grn) { grannyLookUpdate(r.grn, dt, hum.armL); r.mat.color.setRGB(0.68, 0.56, 0.44); r.tag.visible = false; }
      if (r.ghostT) {
        const gh = r.ghostT > performance.now();
        if (gh && !r.ghostSee) r.root.visible = false;
        else if (!r.dead) r.root.visible = true;
        if (gh) r.mat.color.multiply(GHOST_TINT); r.tag.visible = !gh || r.ghostSee;
        if (!gh) r.ghostT = 0;
      }
      for (const a of r.armor) {
        if (!a) continue;
        a.h.root.rotation.copy(hum.root.rotation); a.h.root.position.copy(hum.root.position);
        a.h.head.rotation.copy(hum.head.rotation);
        a.h.armR.rotation.copy(hum.armR.rotation); a.h.armL.rotation.copy(hum.armL.rotation);
        a.h.legR.rotation.copy(hum.legR.rotation); a.h.legL.rotation.copy(hum.legL.rotation);
        a.mat.color.copy(bright);
      }
    }
  }
}
