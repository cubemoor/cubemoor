// 1.4.1: a "virtual game server" in the browser with the same interface as a WebSocket. OnlineSession talks to it
// exactly like to the old server (same JSON messages), so the game code stays the same.
//  * Appwrite Databases: accounts, world blocks (saved), containers, chat, who is online, saved mob state
//  * Appwrite Realtime + a WebRTC mesh (mesh.ts): everything fast - positions, voice, mobs, drops, equipment
//  * the oldest player acts as the "host" (simulates the mobs, decides who gets a dropped item / a container lock)
import { client, account, databases, DB, ID, Query, Permission, Role, nickDocId } from './aw';
import { Mesh } from './mesh';
import { markDev } from './devbadge';
import type { VoiceRtc } from './voice';

const C_CHUNKS = 'chunks', C_PRES = 'presence', C_CHAT = 'chat', C_WORLD = 'world', C_SIG = 'signals', C_TILES = 'tiles', C_HOST = 'hostdata';
// 1.5.0: admin-only data (only accounts with the label "admin" can write there; the database enforces it)
const C_MODES = 'modes', C_BANS = 'bans', C_CLOCK = 'clock', C_STAFF = 'staff', C_SET = 'settings';
const STALE = 40_000;           // a player not heard of for 40 s has left
const HEARTBEAT = 15_000;       // a standing player still refreshes the presence document
const FLUSH_MS = 1500;          // block edits are written in batches
const WORLD_SEED = '20261215';
const DAY_MS = 1200 * 1000;
const DROP_LIFE = 5 * 60_000;

type Edits = Map<number, number>;
type Json = Record<string, any>;
interface PlayerRec { n: string; seen: number; jt: number }
interface DropRec { n: string; t: number; [k: string]: any }
const chunkDocId = (cx: number, cz: number) => `c${cx + 32768}_${cz + 32768}`;
const chunkOfDoc = (id: string): [number, number] | null => {
  const m = /^c(\d+)_(\d+)$/.exec(id);
  return m ? [Number(m[1]) - 32768, Number(m[2]) - 32768] : null;
};
const TILE_RE = /^(-?\d+),(-?\d+),(-?\d+)$/;
const tileDocId = (k: string): string | null => {
  const m = TILE_RE.exec(k); if (!m) return null;
  return `t${Number(m[1]) + 500000}_${Number(m[2]) + 1000}_${Number(m[3]) + 500000}`;
};
const tileKeyOfDoc = (id: string): string | null => {
  const m = /^t(\d+)_(\d+)_(\d+)$/.exec(id);
  return m ? `${Number(m[1]) - 500000},${Number(m[2]) - 1000},${Number(m[3]) - 500000}` : null;
};

export class AppwriteSocket {
  static readonly OPEN = 1;
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;

  private uid = '';
  private admin = false;
  private mode: 'survival' | 'creative' = 'survival';
  /** accounts that were given creative mode by an admin */
  private creative = new Set<string>();
  /** players that show creative mode without being given it: their blocks and items are ignored */
  private cheaters = new Set<string>();
  /** accounts of the official developer / staff (only an admin can write this list): they get the check mark */
  private staff = new Set<string>();
  private dev(id: string): Json { return this.staff.has(id) ? { d: 1 } : {}; }
  private nick = '';
  private jt = Date.now();
  private known = new Map<string, Edits>();     // what this client believes is in every chunk
  private dirty = new Map<string, Edits>();     // my edits that are not written yet
  private players = new Map<string, PlayerRec>();
  private unsub: (() => void) | null = null;
  private timers: number[] = [];
  private flushT = 0;
  private lastPos: Json | null = null;
  private posSent = '';
  private posAt = 0;
  private chatAt = 0;
  private closed = false;
  private started = false;
  private mesh: Mesh | null = null;
  private host = '';
  private t0 = 0;
  private drops = new Map<string, DropRec>();
  private taken = new Set<string>();
  private tiles = new Map<string, any>();
  private tileT = new Map<string, number>();
  private locks = new Map<string, { pid: string; ts: number }>();
  private sleepers = new Map<string, number>();
  private blob: string | null = null;
  private blobSaved: string | null = null;
  private blobAt = 0;
  // 1.4.2: voice through WebRTC audio
  private micTrack: MediaStreamTrack | null = null;
  private streams = new Map<string, MediaStream>();
  private trackCb: ((pid: string, s: MediaStream) => void) | null = null;
  private goneCb: ((pid: string) => void) | null = null;
  /** the game's voice chat plugs in here */
  readonly rtc: VoiceRtc = {
    setTrack: (t) => { this.micTrack = t; this.mesh?.setMic(t); },
    onTrack: (cb) => { this.trackCb = cb; for (const [id, st] of this.streams) cb(id, st); },
    onGone: (cb) => { this.goneCb = cb; },
  };
  // 1.4.2: limits against abuse by a modified client
  private rate = new Map<string, { t: number; n: number }>();
  private where = new Map<string, { x: number; z: number }>();
  private warned = new Set<string>();
  private allow(from: string, kind: string, n: number, max: number, win = 5000): boolean {
    const k = from + kind, now = Date.now();
    let r = this.rate.get(k);
    if (!r || now - r.t > win) { r = { t: now, n: 0 }; this.rate.set(k, r); }
    r.n += n;
    return r.n <= max;
  }

  get directBusy(){return this.mesh?.busy??false}
  get directCount() { return this.mesh?.openCount ?? 0; }
  private probing = false;
  private probeVersion = 0;
  private touched = new Set<string>();
  private writing = false;
  private published = false;
  private retryAt = 0;
  private failures = 0;
  private sequence = 0;
  private received = new Map<string, number>();
  private resume = () => {
    if (this.closed || document.hidden) return;
    this.posAt = this.retryAt = 0;
    void this.tick();
    void this.probe();
  };
  // Time an actual presence query, not the local adapter. Reuse its result
  // to recover joins and fallback positions missed by Realtime.
  private async probe() {
    if (this.closed || this.probing || document.hidden) return;
    this.probing = true;
    this.touched.clear();
    const version = ++this.probeVersion;
    const c = performance.now();
    const timeout = window.setTimeout(() => {
      if (this.closed || version !== this.probeVersion) return;
      this.probeVersion++; this.probing = false;
      this.emit({ t: 'pgLost' });
    }, 8500);
    try {
      const result = await databases.listDocuments(DB, C_PRES, [Query.greaterThan('ts', Date.now() - STALE), Query.limit(100)]);
      if (this.closed || version !== this.probeVersion || document.hidden) return;
      this.emit({ t: 'pg', c });
      for (const d of result.documents) {
        if (this.touched.has(d.$id) || d.$id === this.uid || !Number.isFinite(d.ts) || Date.now() - d.ts >= STALE) continue;
        this.live({ events: [`databases.${DB}.collections.${C_PRES}.documents.${d.$id}.update`], payload: d, snapshot: true });
      }
    } catch { if (version === this.probeVersion) this.emit({ t: 'pgLost' }); }
    finally { clearTimeout(timeout); if (version === this.probeVersion) this.probing = false; }
  }

  constructor() {
    queueMicrotask(() => { if (this.closed) return; this.readyState = 1; this.onopen?.(); });
  }

  // ------------------------------------------------------------------ out (to the game)
  private emit(m: Json) {
    if (this.closed) return;
    try { this.onmessage?.({ data: JSON.stringify(m) }); } catch { /* the game handler failed: keep going */ }
  }
  private fail(code: string) {
    if (this.closed) return;
    this.emit({ t: 'err', code });
    this.close(4000);
  }
  private sys(text: string) { this.emit({ t: 'c', n: '', m: text, s: 1 }); }
  private get isHost() { return this.host === this.uid; }

  // ------------------------------------------------------------------ in (from the game)
  send(s: string) {
    if (this.closed || s === 'ping') return;
    let m: any;
    try { m = JSON.parse(s); } catch { return; }
    this.handle(m);
  }
  private handle(m: any) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'k': if (Array.isArray(m.m)) for (const x of m.m) this.handle(x); break;
      case 'join': if (!this.started) { this.started = true; void this.start(String(m.nick ?? '')); } break;
      case 'pg': void this.probe(); break;
      case 'p': this.lastPos = { ...m, seq: ++this.sequence }; this.mesh?.sendU(null, { ...this.lastPos, f: this.uid, n: this.nick }); break;
      case 'b': this.edit(m.e); break;
      case 'c': this.chat(String(m.m ?? '')); break;
      case 'x': this.relayX(m); break;
      case 'vc': break; // voice goes through WebRTC audio (mesh.ts), not packets
      case 'mp': if (this.isHost && typeof m.d === 'string' && m.d.length < 400_000) this.blob = m.d; break;
      case 'd+': this.dropAdd(m, true); break;
      case 'dq': this.dropTake(String(m.n ?? '')); break;
      case 'tl': this.tileSet(String(m.k ?? ''), m.d); break;
      case 'tlk': this.tileLock(String(m.k ?? '')); break;
      case 'tul': this.tileUnlock(String(m.k ?? '')); break;
      case 'bed': this.bed(); break;
      case 'leave': this.close(1000); break;
      default: break; // terminals, BedWars and the other game modes: not part of this mode
    }
  }

  close(code = 1000) {
    if (this.closed) return;
    this.closed = true;
    this.probeVersion++;
    window.removeEventListener('online', this.resume);
    document.removeEventListener('visibilitychange', this.resume);
    this.readyState = 3;
    for (const t of this.timers) clearInterval(t);
    clearTimeout(this.flushT);
    try { this.unsub?.(); } catch { /* */ }
    try { this.mesh?.closeAll(); } catch { /* */ }
    if (this.uid) {
      void this.saveAll().catch(() => { /* */ });
      void this.saveBlob(true).catch(() => { /* */ });
      if (this.published && !this.writing) void databases.deleteDocument(DB, C_PRES, this.uid).catch(() => { /* already gone */ });
    }
    queueMicrotask(() => { try { this.onclose?.({ code }); } catch { /* */ } });
  }

  // ------------------------------------------------------------------ joining
  private async start(wantNick: string) {
    try {
      let me: { $id: string; name: string; labels?: string[] };
      try { me = (await account.get()) as unknown as { $id: string; name: string; labels?: string[] }; } catch { return this.fail('network'); }
      if (this.closed) return;
      this.uid = me.$id;
      this.nick = String(me.name || wantNick || 'Player').slice(0, 16);
      this.admin = Array.isArray(me.labels) && me.labels.includes('admin');
      // banned? (an admin writes the ban list; nobody else can)
      try { await databases.getDocument(DB, C_BANS, this.uid); return this.fail('banned'); } catch (e: any) { if (e?.code !== 404 && e?.code !== 401) console.warn('ban check', e); }
      // my game mode: survival unless an admin gave me creative
      try { await this.loadModes(); } catch (e) { console.warn('online beta: modes not loaded', e); }
      try { await this.loadStaff(); } catch (e) { console.warn('online beta: staff not loaded', e); }
      if (this.admin || this.staff.has(this.uid)) markDev(this.nick);
      const world = await this.world();
      if (this.closed) return;
      this.t0 = world.t0;
      const now = Date.now();
      const list = await databases.listDocuments(DB, C_PRES, [Query.greaterThan('ts', now - STALE), Query.limit(100)]);
      if (this.closed) return;
      const others = (list.documents as unknown as { $id: string; nick: string; ts: number; jt: number }[])
        .filter((d) => d.$id !== this.uid && now - Number(d.ts) < STALE);
      for (const d of others) this.players.set(d.$id, { n: String(d.nick), seen: Math.min(now, Number(d.ts)), jt: Number(d.jt) || 0 });
      this.host = this.pickHost();
      this.emit({
        t: 'hello', pid: this.uid, host: this.host,
        info: { id: 'online-beta', name: 'Cubemoor Online', seed: world.seed, game_mode: this.mode, ...(this.admin ? { role: 'o' } : {}), max_players: 40, motd: '', epoch: 1, now, world_t0: world.t0 },
        players: others.map((d) => ({ i: d.$id, n: String(d.nick), ...this.dev(d.$id) })),
      });
      // the mailbox for connections between players, and live updates (nothing is missed while the world loads)
      if (this.closed) return;
      this.mesh = new Mesh(this.uid, {
        onMsg: (from, m) => this.fromPeer(from, m),
        onOpen: (id) => this.peerOpen(id),
        onClose: (id) => { this.received.delete(id); this.streams.delete(id); this.goneCb?.(id); },
        onTrack: (id, st) => { this.streams.set(id, st); this.trackCb?.(id, st); },
        signal: (to, kind, data) => { void databases.createDocument(DB, C_SIG, ID.unique(), { from: this.uid, to, kind, data, ts: Date.now() }, [Permission.read(Role.user(to)), Permission.delete(Role.user(to))]).catch(() => { /* */ }); },
      });
      if (this.micTrack) this.mesh.setMic(this.micTrack);
      const ch = [C_CHUNKS, C_PRES, C_CHAT, C_CLOCK, C_SIG, C_TILES, C_MODES, C_BANS, C_STAFF].map((c) => `databases.${DB}.collections.${c}.documents`);
      this.unsub = client.subscribe(ch, (r: any) => this.live(r)) as unknown as () => void;
      await this.loadChunks();
      if (this.closed) return;
      await this.loadTiles();
      if (this.isHost) { const ms = await this.loadBlob(); this.emit({ t: 'hostdata', ms }); }
      if (this.closed) return;
      await this.writePresence(true);
      if (this.closed) return;
      window.addEventListener('online', this.resume);
      document.addEventListener('visibilitychange', this.resume);
      this.emit({ t: 'ready' });
      for (const id of this.players.keys()) this.mesh.ensure(id);
      this.timers.push(window.setInterval(() => void this.tick(), 1000));
    } catch (e) {
      console.warn('online beta: join failed', e);
      this.fail('network');
    }
  }

  /** the world (seed, start of time) is created by the setup script; the shared clock (sleeping, /time) is a separate document */
  private async world(): Promise<{ seed: string; t0: number }> {
    let seed = WORLD_SEED, t0 = 0;
    try { const d: any = await databases.getDocument(DB, C_WORLD, 'main'); seed = String(d.seed || WORLD_SEED); t0 = Number(d.t0) || 0; }
    catch (e: any) { if (e?.code !== 404) throw e; t0 = Date.now(); console.warn('online beta: world document missing - run appwrite/setup.mjs'); }
    try { const c: any = await databases.getDocument(DB, C_CLOCK, 'main'); if (Number(c.t0) > 0) t0 = Number(c.t0); } catch { /* no sleeping / time command yet */ }
    return { seed, t0 };
  }
  private async loadStaff() {
    this.staff.clear();
    const r = await databases.listDocuments(DB, C_STAFF, [Query.limit(50)]);
    for (const d of r.documents as unknown as { $id: string }[]) this.staff.add(d.$id);
  }
  private async loadModes() {
    this.creative.clear();
    const r = await databases.listDocuments(DB, C_MODES, [Query.limit(100)]);
    for (const d of r.documents as unknown as { $id: string; mode: string }[]) if (d.mode === 'creative') this.creative.add(d.$id);
    this.mode = this.creative.has(this.uid) ? 'creative' : 'survival';
  }

  private async loadChunks() {
    let after = '';
    while (!this.closed) {
      const q: string[] = [Query.limit(100)];
      if (after) q.push(Query.cursorAfter(after));
      const r = await databases.listDocuments(DB, C_CHUNKS, q);
      const batch: Record<string, Record<string, number>> = {};
      for (const d of r.documents as unknown as { $id: string; data: string }[]) {
        const c = chunkOfDoc(d.$id); if (!c) continue;
        let obj: Record<string, number> = {};
        try { obj = JSON.parse(d.data || '{}'); } catch { continue; }
        const key = `${c[0]},${c[1]}`;
        const mp: Edits = new Map();
        for (const k of Object.keys(obj)) mp.set(Number(k), Number(obj[k]));
        this.known.set(key, mp);
        batch[key] = obj;
      }
      if (Object.keys(batch).length) this.emit({ t: 'edits', c: batch });
      if (r.documents.length < 100) break;
      after = (r.documents[r.documents.length - 1] as unknown as { $id: string }).$id;
    }
  }
  private async loadTiles() {
    try {
      let after = '';
      while (!this.closed) {
        const q: string[] = [Query.limit(100)];
        if (after) q.push(Query.cursorAfter(after));
        const r = await databases.listDocuments(DB, C_TILES, q);
        const out: Record<string, any> = {};
        for (const d of r.documents as unknown as { $id: string; d: string }[]) {
          const k = tileKeyOfDoc(d.$id); if (!k) continue;
          try { const v = JSON.parse(d.d); this.tiles.set(k, v); out[k] = v; } catch { /* broken record */ }
        }
        if (Object.keys(out).length) this.emit({ t: 'tiles', d: out });
        if (r.documents.length < 100) break;
        after = (r.documents[r.documents.length - 1] as unknown as { $id: string }).$id;
      }
    } catch (e) { console.warn('online beta: tiles not loaded', e); }
  }

  // ------------------------------------------------------------------ the host (mobs, drops, locks)
  private pickHost(): string {
    let best = this.uid, bj = this.jt;
    for (const [id, p] of this.players) {
      const j = p.jt || Number.MAX_SAFE_INTEGER;
      if (j < bj || (j === bj && id < best)) { best = id; bj = j; }
    }
    return best;
  }
  private checkHost() {
    const h = this.pickHost();
    if (h === this.host) return;
    this.host = h;
    this.emit({ t: 'host', pid: h });
    if (h === this.uid) void this.loadBlob().then((ms) => this.emit({ t: 'hostdata', ms })).catch(() => this.emit({ t: 'hostdata', ms: null }));
  }
  private async loadBlob(): Promise<string | null> {
    try { const d: any = await databases.getDocument(DB, C_HOST, 'mobs'); return typeof d.d === 'string' ? d.d : null; } catch { return null; }
  }
  private async saveBlob(force = false) {
    if (!this.isHost || !this.blob || this.blob === this.blobSaved) return;
    if (!force && Date.now() - this.blobAt < 20_000) return;
    this.blobAt = Date.now(); const d = this.blob;
    try { await databases.updateDocument(DB, C_HOST, 'mobs', { d }); }
    catch (e: any) { if (e?.code === 404) await databases.createDocument(DB, C_HOST, 'mobs', { d }); else throw e; }
    this.blobSaved = d;
  }

  // ------------------------------------------------------------------ messages from other players (WebRTC)
  private peerOpen(id: string) {
    if (this.isHost && this.drops.size) this.mesh?.sendR(id, { t: 'drops', l: [...this.drops.values()].map(({ t: _t, ...d }) => d) });
    this.mesh?.sendU(id, { ...(this.lastPos ?? { t: 'p' }), f: this.uid, n: this.nick });
  }
  private fromPeer(from: string, m: any) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'p': {
        const q = this.players.get(from); if (q) q.seen = Date.now();
        if (![m.x, m.y, m.z].every(Number.isFinite) || Math.abs(m.x) > 3e7 || Math.abs(m.z) > 3e7) break;
        if (Number.isSafeInteger(m.seq)) {
          if (m.seq <= (this.received.get(from) ?? -1)) break;
          this.received.set(from, m.seq);
        }
        this.where.set(from, { x: m.x, z: m.z });
        if (m.cr && !this.creative.has(from)) {
          this.cheaters.add(from); // creative mode that no admin gave: everything this player builds or drops is ignored
          if (!this.warned.has(from)) { this.warned.add(from); this.sys(`${q?.n ?? 'Игрок'} показывает творческий режим без выдачи: его блоки игнорируются`); }
        } else if (!m.cr) this.cheaters.delete(from);
        this.emit({ t: 'p', i: from, n: String(m.n ?? q?.n ?? '?').slice(0, 20), x: m.x, y: m.y, z: m.z, yw: m.yw, pt: m.pt, sn: m.sn, dd: m.dd, ...(m.cr ? { cr: 1 } : {}), ...this.dev(from) });
        break;
      }
      case 'b': this.remoteEdits(m.e, from); break;
      case 'x': { if (!this.allow(from, 'x', 1, 400, 1000)) break; const { f: _f, t: _t, ...rest } = m; this.emit({ ...rest, t: 'x', from }); break; }
      case 'vc': break; // old packet voice: replaced by WebRTC audio
      case 'd+': if (this.cheaters.has(from) || !this.allow(from, 'd', 1, 80)) break; this.dropAdd(m, false); this.emit({ ...this.pub(m), t: 'd+' }); break;
      case 'drops': if (Array.isArray(m.l)) for (const d of m.l) { this.dropAdd(d, false); } this.emit({ t: 'drops', l: m.l }); break;
      case 'd-': this.drops.delete(String(m.n)); this.emit({ t: 'd-', n: String(m.n) }); break;
      case 'dg': this.emit({ t: 'dg', n: String(m.n), ok: m.ok ? 1 : 0 }); break;
      case 'dq': if (this.isHost) this.hostTake(String(m.n ?? ''), from); break;
      case 'tl': this.tiles.set(String(m.k), m.d ?? null); if (m.d === null) this.tiles.delete(String(m.k)); this.emit({ t: 'tl', k: String(m.k), d: m.d ?? null }); break;
      case 'tlk': if (this.isHost) this.hostLock(String(m.k ?? ''), from); break;
      case 'tul': if (this.isHost && this.locks.get(String(m.k))?.pid === from) this.locks.delete(String(m.k)); break;
      case 'tlr': this.emit({ t: 'tlk', k: String(m.k), ok: m.ok ? 1 : 0, d: m.d ?? null }); break;
      case 'bedv': this.sleepers.set(from, Date.now()); break;
      case 't0': this.setClock(Number(m.v), !!m.m, false); break;
      case 'pkm': this.emit({ t: 'pkm', k: m.k, a: m.a }); break;
      default: break;
    }
  }
  private pub(m: Json): Json { const { f: _f, ...rest } = m; return rest; }

  // ------------------------------------------------------------------ live events from Appwrite
  private live(r: any) {
    if (this.closed || !r) return;
    const events: string[] = Array.isArray(r.events) ? r.events : [];
    const ev = events.join(' ');
    const col = /collections\.([^.]+)\.documents/.exec(ev)?.[1] ?? '';
    const p = r.payload;
    if (!p) return;
    if (col === C_PRES) {
      const id = String(p.$id);
      if (id === this.uid) return;
      if (this.probing && !r.snapshot) this.touched.add(id);
      if (/\.delete/.test(ev)) { this.dropPlayer(id); return; }
      const nick = String(p.nick ?? '?').slice(0, 20), jt = Number(p.jt) || 0;
      let q = this.players.get(id);
      if (!q) { q = { n: nick, seen: r.snapshot ? 0 : Date.now(), jt }; this.players.set(id, q); this.emit({ t: 'j', i: id, n: nick, ...this.dev(id) }); this.checkHost(); }
      if (jt && jt !== q.jt) { this.received.delete(id); this.mesh?.drop(id); q.jt = jt; this.checkHost(); }
      q.seen = r.snapshot ? Math.max(q.seen, Math.min(Date.now(), Number(p.ts))) : Date.now();
      this.mesh?.ensure(id);
      if (this.mesh?.connected(id)) return; // the direct channel delivers the position
      this.emit({ t: 'p', i: id, n: nick, x: p.x, y: p.y, z: p.z, yw: p.yw, pt: p.pt, sn: p.sn, dd: p.dd, ...(p.cr ? { cr: 1 } : {}), ...this.dev(id) });
    } else if (col === C_CHAT) {
      if (!/\.create/.test(ev) || String(p.uid) === this.uid) return;
      if (Date.now() - Number(p.ts) > 60_000) return;
      this.emit({ t: 'c', n: String(p.nick ?? '?').slice(0, 20), m: String(p.msg ?? '').slice(0, 200), ...this.dev(String(p.uid)) });
    } else if (col === C_CHUNKS) {
      const c = chunkOfDoc(String(p.$id)); if (!c) return;
      let obj: Record<string, number> = {};
      try { obj = JSON.parse(p.data || '{}'); } catch { return; }
      this.applyRemote(`${c[0]},${c[1]}`, obj);
    } else if (col === C_SIG) {
      if (!/\.create/.test(ev) || String(p.to) !== this.uid) return;
      const doc = String(p.$id);
      void databases.deleteDocument(DB, C_SIG, doc).catch(() => { /* */ });
      if (Date.now() - Number(p.ts) > 60_000) return;
      void this.mesh?.onSignal(String(p.from), String(p.kind), String(p.data));
    } else if (col === C_TILES) {
      const k = tileKeyOfDoc(String(p.$id)); if (!k) return;
      if (/\.delete/.test(ev)) { if (this.tiles.delete(k)) this.emit({ t: 'tl', k, d: null }); return; }
      let v: any = null; try { v = JSON.parse(p.d); } catch { return; }
      if (JSON.stringify(this.tiles.get(k) ?? null) === JSON.stringify(v)) return;
      this.tiles.set(k, v); this.emit({ t: 'tl', k, d: v });
    } else if (col === C_CLOCK) {
      if (String(p.$id) === 'main' && Number(p.t0) > 0 && Number(p.t0) !== this.t0) this.setClock(Number(p.t0), false, false);
    } else if (col === C_MODES) {
      const id = String(p.$id), creative = !/\.delete/.test(ev) && p.mode === 'creative';
      if (creative) { this.creative.add(id); this.cheaters.delete(id); } else this.creative.delete(id);
      if (id === this.uid) {
        const m = creative ? 'creative' : 'survival';
        if (m !== this.mode) { this.mode = m; this.emit({ t: 'gm', m, by: String(p.by ?? 'admin') }); }
      }
    } else if (col === C_STAFF) {
      const id = String(p.$id);
      if (/\.delete/.test(ev)) { this.staff.delete(id); if (id !== this.uid) { const q = this.players.get(id); if (q) markDev(q.n, false); } }
      else { this.staff.add(id); const nm = id === this.uid ? this.nick : this.players.get(id)?.n; if (nm) markDev(nm); }
    } else if (col === C_BANS) {
      if (/\.create/.test(ev) && String(p.$id) === this.uid) { this.sys('Вы заблокированы администратором'); this.close(4005); }
    }
  }
  private dropPlayer(id: string) {
    const q = this.players.get(id); if (!q) return;
    this.players.delete(id); this.received.delete(id);
    this.mesh?.drop(id);
    this.streams.delete(id); this.goneCb?.(id);
    this.where.delete(id); this.rate.delete(id + 'b'); this.warned.delete(id); this.cheaters.delete(id);
    this.sleepers.delete(id);
    for (const [k, l] of this.locks) if (l.pid === id) this.locks.delete(k);
    this.emit({ t: 'l', i: id, n: q.n });
    this.checkHost();
  }
  private setClock(v: number, morning: boolean, save: boolean) {
    if (!Number.isFinite(v)) return;
    this.t0 = v;
    this.emit({ t: 't0', v, now: Date.now(), m: morning ? 1 : 0 });
    if (save) void this.saveClock(v);
  }

  private async saveClock(v: number) {
    try { await databases.updateDocument(DB, C_CLOCK, 'main', { t0: v }); }
    catch (e: any) { if (e?.code === 404) await databases.createDocument(DB, C_CLOCK, 'main', { t0: v }).catch((e2) => console.warn('time not saved', e2)); else console.warn('time not saved', e); }
  }

  // ------------------------------------------------------------------ blocks
  /** blocks changed elsewhere (saved state of a chunk): tell the game about every block that differs from what we know */
  private applyRemote(key: string, obj: Record<string, number>) {
    const [cx, cz] = key.split(',').map(Number);
    let mp = this.known.get(key); if (!mp) { mp = new Map(); this.known.set(key, mp); }
    const mine = this.dirty.get(key);
    const out: number[][] = [];
    for (const k of Object.keys(obj)) {
      const idx = Number(k), id = Number(obj[k]);
      if (mp.get(idx) === id || mine?.has(idx)) continue; // same, or my newer edit is waiting to be written
      mp.set(idx, id);
      out.push([cx * 16 + (idx & 15), idx >> 8, cz * 16 + ((idx >> 4) & 15), id]);
    }
    if (out.length) this.emit({ t: 'b', e: out });
  }
  /** edits that came straight from another player */
  private remoteEdits(e: unknown, from = '') {
    if (!Array.isArray(e)) return;
    if (from && this.cheaters.has(from)) return;
    if (from && !this.allow(from, 'b', Math.min(600, e.length), 4000)) return; // no world-wrecking floods
    const out: number[][] = [];
    for (const it of e.slice(0, 600)) {
      if (!Array.isArray(it) || it.length !== 4) continue;
      const [x, y, z, id] = it as number[];
      if (![x, y, z, id].every(Number.isInteger) || y < 1 || y >= 80 || id < 0 || id > 255) continue;
      const w = from ? this.where.get(from) : null; // a block far from where the sender stands is not his work
      if (w && Math.hypot(x - w.x, z - w.z) > 64) continue;
      const key = `${x >> 4},${z >> 4}`, idx = ((y * 16) + (z & 15)) * 16 + (x & 15);
      let k = this.known.get(key); if (!k) { k = new Map(); this.known.set(key, k); }
      k.set(idx, id); out.push([x, y, z, id]);
    }
    if (out.length) this.emit({ t: 'b', e: out });
  }
  private edit(e: unknown) {
    if (!Array.isArray(e)) return;
    const sent: number[][] = [];
    for (const it of e.slice(0, 600)) {
      if (!Array.isArray(it) || it.length !== 4) continue;
      const [x, y, z, id] = it as number[];
      if (![x, y, z, id].every(Number.isInteger)) continue;
      if (Math.abs(x) > 500000 || Math.abs(z) > 500000 || y < 1 || y >= 80 || id < 0 || id > 255) continue;
      const key = `${x >> 4},${z >> 4}`;
      const idx = ((y * 16) + (z & 15)) * 16 + (x & 15);
      let k = this.known.get(key); if (!k) { k = new Map(); this.known.set(key, k); }
      k.set(idx, id);
      let d = this.dirty.get(key); if (!d) { d = new Map(); this.dirty.set(key, d); }
      d.set(idx, id);
      sent.push([x, y, z, id]);
    }
    if (sent.length) this.mesh?.sendR(null, { t: 'b', f: this.uid, e: sent });
    if (!this.flushT) this.flushT = window.setTimeout(() => { this.flushT = 0; void this.saveAll().catch(() => { /* retried */ }); }, FLUSH_MS);
  }
  private saving: Promise<void> = Promise.resolve();
  private saveAll() {
    this.saving = this.saving.then(() => this.saveBatch(), () => this.saveBatch());
    return this.saving;
  }
  private async saveBatch() {
    const keys = [...this.dirty.keys()];
    for (const key of keys) {
      const entries = this.dirty.get(key); if (!entries || !entries.size) { this.dirty.delete(key); continue; }
      this.dirty.delete(key);
      try { await this.saveChunk(key, entries); }
      catch (e) {
        console.warn('online beta: chunk save failed', key, e);
        const back = this.dirty.get(key) ?? new Map();
        for (const [i, v] of entries) if (!back.has(i)) back.set(i, v);
        this.dirty.set(key, back);
        if (!this.flushT && !this.closed) this.flushT = window.setTimeout(() => { this.flushT = 0; void this.saveAll().catch(() => { /* */ }); }, 6000);
      }
    }
  }
  private async saveChunk(key: string, entries: Edits) {
    const [cx, cz] = key.split(',').map(Number);
    const id = chunkDocId(cx, cz);
    for (let attempt = 0; attempt < 3; attempt++) {
      let remote: Record<string, number> = {}, exists = true;
      try { const d: any = await databases.getDocument(DB, C_CHUNKS, id); remote = JSON.parse(d.data || '{}'); }
      catch (e: any) { if (e?.code === 404) exists = false; else throw e; }
      this.applyRemote(key, remote);                       // other players' edits we did not know yet
      const merged: Record<string, number> = { ...remote };
      for (const [i, v] of entries) merged[String(i)] = v;
      const data = JSON.stringify(merged);
      if (data.length > 900_000) throw new Error('chunk too big');
      try {
        if (exists) await databases.updateDocument(DB, C_CHUNKS, id, { data });
        else await databases.createDocument(DB, C_CHUNKS, id, { data });
        return;
      } catch (e: any) { if (e?.code === 409) continue; throw e; }
    }
    throw new Error('conflict');
  }

  // ------------------------------------------------------------------ relayed messages, dropped items, containers
  private relayX(m: Json) {
    const { to, ...rest } = m;
    const body = { ...rest, f: this.uid };
    if (to === 'host') { if (!this.isHost) this.mesh?.sendR(this.host, body); return; }
    if (typeof to === 'string' && to) { this.mesh?.sendR(to, body); return; }
    this.mesh?.sendR(null, body);
  }
  private dropAdd(m: Json, mine: boolean) {
    if (typeof m.n !== 'string' || m.n.length > 40 || !Number.isInteger(m.id) || !Number.isInteger(m.c)) return;
    const d: DropRec = { ...m, n: m.n, t: Date.now() - Math.max(0, Number(m.a) || 0) * 1000 };
    const now = Date.now();
    for (const [k, v] of this.drops) if (now - v.t > DROP_LIFE) this.drops.delete(k);
    this.drops.set(d.n, d);
    if (this.drops.size > 500) { const f = this.drops.keys().next().value; if (f !== undefined) this.drops.delete(f); }
    if (mine) this.mesh?.sendR(null, { ...this.pub(m), t: 'd+', f: this.uid });
  }
  private dropTake(n: string) {
    if (this.isHost || !this.mesh?.connected(this.host)) { this.hostTake(n, this.uid); return; }
    this.mesh.sendR(this.host, { t: 'dq', n, f: this.uid });
  }
  private hostTake(n: string, who: string) {
    // first to ask gets the item; an item this host never heard of is trusted once
    const ok = this.drops.delete(n) || !this.taken.has(n);
    if (ok) { this.taken.add(n); if (this.taken.size > 2000) { const f = this.taken.values().next().value; if (f !== undefined) this.taken.delete(f); } }
    if (who === this.uid) this.emit({ t: 'dg', n, ok: ok ? 1 : 0 });
    else this.mesh?.sendR(who, { t: 'dg', n, ok: ok ? 1 : 0 });
    if (ok) {
      for (const id of this.players.keys()) if (id !== who) this.mesh?.sendR(id, { t: 'd-', n });
      if (who !== this.uid) this.emit({ t: 'd-', n });
    }
  }
  private tileSet(k: string, d: unknown) {
    if (!TILE_RE.test(k)) return;
    if (d === null || d === undefined) this.tiles.delete(k); else this.tiles.set(k, d);
    this.mesh?.sendR(null, { t: 'tl', k, d: d ?? null, f: this.uid });
    clearTimeout(this.tileT.get(k));
    this.tileT.set(k, window.setTimeout(() => { this.tileT.delete(k); void this.saveTile(k).catch((e) => console.warn('container not saved', e)); }, 1000));
  }
  private async saveTile(k: string) {
    const id = tileDocId(k); if (!id) return;
    const v = this.tiles.get(k);
    if (v === undefined) { await databases.deleteDocument(DB, C_TILES, id).catch(() => { /* none */ }); return; }
    const d = JSON.stringify(v);
    if (d.length > 200_000) return;
    try { await databases.updateDocument(DB, C_TILES, id, { d }); }
    catch (e: any) { if (e?.code === 404) await databases.createDocument(DB, C_TILES, id, { d }); else throw e; }
  }
  private tileLock(k: string) {
    if (!TILE_RE.test(k)) return;
    if (this.isHost || !this.mesh?.connected(this.host)) { this.hostLock(k, this.uid); return; }
    this.mesh.sendR(this.host, { t: 'tlk', k, f: this.uid });
  }
  private hostLock(k: string, who: string) {
    if (!TILE_RE.test(k)) return;
    const cur = this.locks.get(k);
    const live = who === this.uid || this.players.has(who);
    const taken = !!cur && cur.pid !== who && (cur.pid === this.uid || this.players.has(cur.pid)) && Date.now() - cur.ts < 600_000;
    const ok = live && !taken;
    if (ok) this.locks.set(k, { pid: who, ts: Date.now() });
    const d = this.tiles.get(k) ?? null;
    if (who === this.uid) this.emit({ t: 'tlk', k, ok: ok ? 1 : 0, ...(ok ? { d } : {}) });
    else this.mesh?.sendR(who, { t: 'tlr', k, ok: ok ? 1 : 0, ...(ok ? { d } : {}) });
  }
  private tileUnlock(k: string) {
    if (this.isHost) { if (this.locks.get(k)?.pid === this.uid) this.locks.delete(k); }
    else this.mesh?.sendR(this.host, { t: 'tul', k, f: this.uid });
  }

  // ------------------------------------------------------------------ sleeping, time, chat and commands
  private bed() {
    const now = Date.now();
    this.sleepers.set(this.uid, now);
    this.mesh?.sendR(null, { t: 'bedv', f: this.uid });
    for (const [id, ts] of this.sleepers) if ((id !== this.uid && !this.players.has(id)) || now - ts > 15_000) this.sleepers.delete(id);
    const need = Math.max(1, Math.ceil((this.players.size + 1) / 2));
    if (this.sleepers.size >= need) {
      this.sleepers.clear();
      const v = now - Math.round((23 / 24) * DAY_MS);
      this.mesh?.sendR(null, { t: 't0', v, m: 1 });
      this.setClock(v, true, true);
    } else this.emit({ t: 'bedwait', n: this.sleepers.size, need });
  }
  private chat(msg: string) {
    const text = msg.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 200);
    if (!text) return;
    if (text.startsWith('/')) { this.command(text); return; }
    if (this.admin) { const ny = /^(включить|включи|вкл|выключить|выключи|выкл)\s+нов\S*\s+год$/i.exec(text); if (ny) { void this.setNewYear(/^вы/i.test(ny[1]) ? 'off' : 'on'); return; } }
    const now = Date.now();
    if (now - this.chatAt < 800) return; // no flooding
    this.chatAt = now;
    void databases.createDocument(DB, C_CHAT, ID.unique(), { uid: this.uid, nick: this.nick, msg: text, ts: now }).catch((e) => console.warn('chat failed', e));
  }
  /** admin: New Year mode (snow, music, frost sky) for every player and every new visitor */
  private async setNewYear(v: 'on' | 'off') {
    try {
      try { await databases.updateDocument(DB, C_SET, 'main', { newyear: v }); }
      catch (e: any) { if (e?.code === 404) await databases.createDocument(DB, C_SET, 'main', { newyear: v }); else throw e; }
      this.sys(v === 'on' ? 'Новый год включён для всех: снег, музыка, зимнее небо' : 'Новый год выключен для всех');
    } catch (e) { console.warn('newyear failed', e); this.sys('Не получилось: у аккаунта должна быть метка admin'); }
  }
  private async uidOf(nick: string): Promise<string | null> {
    if (!nick || nick.toLowerCase() === this.nick.toLowerCase()) return this.uid;
    try { const d: any = await databases.getDocument(DB, 'nicks', await nickDocId(nick)); return String(d.uid); } catch { return null; }
  }
  /** admin: give / take creative mode (the database accepts the write only from an account with the label "admin") */
  private async setMode(nick: string, mode: 'creative' | 'survival') {
    const who = nick || this.nick;
    const uid = await this.uidOf(who);
    if (!uid) { this.sys(`Игрок ${who} не найден`); return; }
    try {
      if (mode === 'creative') {
        try { await databases.updateDocument(DB, C_MODES, uid, { mode, by: this.nick }); }
        catch (e: any) { if (e?.code === 404) await databases.createDocument(DB, C_MODES, uid, { mode, by: this.nick }); else throw e; }
      } else await databases.deleteDocument(DB, C_MODES, uid).catch((e: any) => { if (e?.code !== 404) throw e; });
      this.emit({ t: 'pkm', k: 'gmSet', a: { n: who, m: mode, on: 1 } });
    } catch (e) { console.warn('gm failed', e); this.sys('Не получилось: у аккаунта должна быть метка admin'); }
  }
  private async banCmd(nick: string, reason: string, on: boolean) {
    const uid = await this.uidOf(nick);
    if (!uid) { this.sys(`Игрок ${nick} не найден`); return; }
    if (uid === this.uid) { this.emit({ t: 'pkm', k: 'cantBan', a: { n: nick } }); return; }
    try {
      if (on) {
        await databases.createDocument(DB, C_BANS, uid, { nick, reason: reason.slice(0, 100), by: this.nick, ts: Date.now() }).catch((e: any) => { if (e?.code !== 409) throw e; });
        this.emit({ t: 'pkm', k: 'banned', a: { n: nick } });
      } else {
        try { await databases.deleteDocument(DB, C_BANS, uid); this.emit({ t: 'pkm', k: 'unbanned', a: { n: nick } }); }
        catch (e: any) { if (e?.code === 404) this.emit({ t: 'pkm', k: 'notBanned', a: { n: nick } }); else throw e; }
      }
    } catch (e) { console.warn('ban failed', e); this.sys('Не получилось: у аккаунта должна быть метка admin'); }
  }
  private async banList() {
    try {
      const r = await databases.listDocuments(DB, C_BANS, [Query.limit(50)]);
      const names = (r.documents as unknown as { nick: string }[]).map((d) => d.nick);
      this.emit(names.length ? { t: 'pkm', k: 'banlist', a: { l: names.join(', ') } } : { t: 'pkm', k: 'banlistEmpty', a: {} });
    } catch { this.sys('Список недоступен'); }
  }
  private command(text: string) {
    const [raw, ...args] = text.slice(1).trim().split(/\s+/);
    const cmd = (raw ?? '').toLowerCase();
    const deny = () => { this.emit({ t: 'pkm', k: 'noPerm', a: {} }); };
    const TICKS: Record<string, number> = { day: 1000, 'день': 1000, morning: 0, 'утро': 0, noon: 6000, 'полдень': 6000, sunset: 12000, 'вечер': 12000, night: 13000, 'ночь': 13000, midnight: 18000, 'полночь': 18000 };
    if (cmd === 'help' || cmd === '?' || cmd === 'помощь') {
      this.sys('Онлайн: только выживание. Команды: /help');
      if (this.admin) this.sys('Админ: /gm creative|survival [ник] · /ban <ник> [причина] · /unban <ник> · /banlist · /time day|night|noon|midnight · /newyear on|off (или «включить новый год»)');
      return;
    }
    if (cmd === 'gm' || cmd === 'gamemode' || cmd === 'creative' || cmd === 'survival' || cmd === 'креатив' || cmd === 'выживание') {
      if (!this.admin) return deny();
      const word = (cmd === 'gm' || cmd === 'gamemode' ? args[0] ?? '' : cmd).toLowerCase();
      const nick = (cmd === 'gm' || cmd === 'gamemode' ? args[1] : args[0]) ?? '';
      const mode = ['creative', 'c', '1', 'креатив', 'к'].includes(word) ? 'creative' : ['survival', 's', '0', 'выживание', 'в'].includes(word) ? 'survival' : null;
      if (!mode) { this.emit({ t: 'pkm', k: 'usage', a: { u: '/gm creative|survival [ник]' } }); return; }
      void this.setMode(nick, mode);
      return;
    }
    if (cmd === 'ban') { if (!this.admin) return deny(); if (!args[0]) { this.emit({ t: 'pkm', k: 'usage', a: { u: '/ban <ник> [причина]' } }); return; } void this.banCmd(args[0], args.slice(1).join(' '), true); return; }
    if (cmd === 'unban' || cmd === 'pardon') { if (!this.admin) return deny(); if (!args[0]) { this.emit({ t: 'pkm', k: 'usage', a: { u: '/unban <ник>' } }); return; } void this.banCmd(args[0], '', false); return; }
    if (cmd === 'banlist' || cmd === 'bans') { if (!this.admin) return deny(); void this.banList(); return; }
    if (['time', 'day', 'night', 'noon', 'midnight', 'день', 'ночь', 'время'].includes(cmd)) {
      if (!this.admin) return deny();
      const w = (cmd === 'time' || cmd === 'время' ? (args[0] === 'set' ? args[1] : args[0]) ?? '' : cmd).toLowerCase();
      const tk = Object.prototype.hasOwnProperty.call(TICKS, w) ? TICKS[w] : NaN;
      if (!Number.isFinite(tk)) { this.emit({ t: 'pkm', k: 'usage', a: { u: '/time day|night|noon|midnight' } }); return; }
      const now = Date.now(), f = ((((tk - 1000) / 24000) % 1) + 1) % 1;
      const v = now - Math.round(f * DAY_MS), ph = tk >= 12500 && tk < 23500 ? 'night' : 'day';
      this.mesh?.sendR(null, { t: 't0', v, m: 0 });
      this.mesh?.sendR(null, { t: 'pkm', k: 'timeAll', a: { p: ph, by: this.nick } });
      this.setClock(v, false, true);
      this.emit({ t: 'pkm', k: 'timeSet', a: { p: ph, tk } });
      return;
    }
    if (cmd === 'newyear' || cmd === 'ny' || cmd === 'новыйгод' || cmd === 'нг' || cmd === 'зима') {
      if (!this.admin) return deny();
      const w = (args[0] ?? '').toLowerCase();
      const on = ['on', '1', 'вкл', 'включить', 'да', 'true'].includes(w) ? 'on' : ['off', '0', 'выкл', 'выключить', 'нет', 'false'].includes(w) ? 'off' : null;
      if (!on) { this.emit({ t: 'pkm', k: 'usage', a: { u: '/newyear on|off  (или: включить новый год)' } }); return; }
      void this.setNewYear(on);
      return;
    }
    if (cmd === 'setspawn') return deny();
    if (cmd === 'spawn') { this.emit({ t: 'pkm', k: 'noSpawn', a: {} }); return; }
    this.emit({ t: 'pkm', k: 'unknown', a: { c: cmd.slice(0, 20) } });
  }

  // ------------------------------------------------------------------ presence + housekeeping
  private async tick() {
    if (this.closed) return;
    const now = Date.now();
    for (const [id, q] of [...this.players]) if (now - q.seen > STALE) this.dropPlayer(id);
    for (const id of this.players.keys()) this.mesh?.ensure(id);
    void this.saveBlob().catch(() => { /* */ });
    const m = this.lastPos ?? {}; if (this.writing || now < this.retryAt) return;
    const sig = `${m.x},${m.y},${m.z},${m.yw},${m.pt},${m.sn},${m.dd},${m.cr}`;
    const direct = (this.mesh?.openCount ?? 0) > 0 && (this.mesh?.openCount ?? 0) >= this.players.size;
    const gap = direct || !this.players.size ? HEARTBEAT : 1500;
    if ((sig !== this.posSent && now - this.posAt >= gap) || now - this.posAt >= HEARTBEAT) await this.writePresence(false);
  }
  private async writePresence(first: boolean) {
    const m = this.lastPos ?? {};
    const now = Date.now();
    const doc = {
      nick: this.nick, x: Number(m.x ?? 0), y: Number(m.y ?? 40), z: Number(m.z ?? 0), yw: Number(m.yw ?? 0), pt: Number(m.pt ?? 0),
      sn: Number(m.sn ?? 0), dd: Number(m.dd ?? 0), cr: Number(m.cr ?? 0), ts: now, jt: this.jt,
    };
    this.writing = true;
    try {
      try { await databases.updateDocument(DB, C_PRES, this.uid, doc); }
      catch (e: any) {
        if (this.closed || (e?.code !== 404 && !(first && e?.code === 401))) throw e;
        await databases.createDocument(DB, C_PRES, this.uid, doc, [Permission.update(Role.user(this.uid)), Permission.delete(Role.user(this.uid))]);
      }
      this.published = true;
      this.failures = this.retryAt = 0;
      this.posSent = `${m.x},${m.y},${m.z},${m.yw},${m.pt},${m.sn},${m.dd},${m.cr}`; this.posAt = now;
    } catch (e) {
      if (first) throw e;
      this.retryAt = Date.now() + Math.min(12000, 1000 * 2 ** this.failures++);
      console.warn('presence failed', e);
    } finally {
      this.writing = false;
      if (this.closed && this.published) void databases.deleteDocument(DB, C_PRES, this.uid).catch(() => {});
    }
  }
}
