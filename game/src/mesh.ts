// 1.4.1: a small WebRTC mesh. Players connect to each other directly (data channels) so movement, voice, mobs,
// drops and containers travel at real-time speed and cost no Appwrite requests. Appwrite is only the signalling mailbox.
// Channel "r" is reliable and ordered (edits, drops, items), channel "u" is unreliable (positions, voice).

const env = import.meta.env as Record<string, string | undefined>;
const ICE: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:global.stun.twilio.com:3478'] },
  // your own TURN server (best): VITE_TURN_URL=turn:host:443?transport=tcp,turns:host:443  VITE_TURN_USER / VITE_TURN_PASS
  ...(env.VITE_TURN_URL && env.VITE_TURN_URL !== 'none' ? [{ urls: String(env.VITE_TURN_URL).split(',').map(v => v.trim()).filter(Boolean), username: env.VITE_TURN_USER || '', credential: env.VITE_TURN_PASS || '' }]
    // otherwise the public Open Relay of Metered (free, no promises: it only helps when two players cannot reach each other directly;
    // port 443 over TCP also gets through strict networks). Set VITE_TURN_URL=none to switch it off.
    : env.VITE_TURN_URL === 'none' ? [] : [{ urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }]),
];
const MAX_PEERS = 12;                                 // a full mesh does not scale further

export interface MeshEvents {
  onMsg(from: string, m: any): void;
  onOpen(id: string): void;
  onClose(id: string): void;
  signal(to: string, kind: 'offer' | 'answer', data: string): void;
  /** the voice of a player arrived (WebRTC audio, Opus) */
  onTrack?(id: string, stream: MediaStream): void;
}
interface Peer { id: string; pc: RTCPeerConnection; r: RTCDataChannel | null; u: RTCDataChannel | null; open: boolean; initiator: boolean; timer: number }

/** Opus for speech: in-band error correction, silence is nearly free (DTX), 32 kbit/s is plenty for a voice */
function tuneOpus(sdp: string): string {
  try { return sdp.replace(/a=fmtp:(\d+) ([^\r\n]*useinbandfec=1[^\r\n]*)/g, (m, pt, rest) => (/usedtx=/.test(rest) ? m : `a=fmtp:${pt} ${rest};usedtx=1;maxaveragebitrate=32000;stereo=0`)); }
  catch { return sdp; }
}

const waitIce = (pc: RTCPeerConnection) => new Promise<void>((res) => {
  if (pc.iceGatheringState === 'complete') { res(); return; }
  let t = 0;
  const done = () => { pc.removeEventListener('icegatheringstatechange', ch); clearTimeout(t); res(); };
  const ch = () => { if (pc.iceGatheringState === 'complete') done(); };
  pc.addEventListener('icegatheringstatechange', ch);
  t = window.setTimeout(done, 3500);
});

export class Mesh {
  private peers = new Map<string, Peer>();
  private failedAt = new Map<string, number>();
  private retries = new Map<string, number>();
  private dead = false;
  private mic: MediaStreamTrack | null = null;
  constructor(private me: string, private ev: MeshEvents) {}

  /** is there a working direct channel to this player? */
  connected(id: string): boolean { return !!this.peers.get(id)?.open; }
  get busy(){
    let total=0,slow=0;
    for(const p of this.peers.values())if(p.open&&p.u){total++;if(p.u.bufferedAmount>3072)slow++}
    return slow>0&&slow*2>=total;
  }
  get openCount(): number { let n = 0; for (const p of this.peers.values()) if (p.open) n++; return n; }
  get supported(): boolean { return typeof RTCPeerConnection !== 'undefined'; }

  /** called for every player we know about: the one with the smaller id starts the connection */
  ensure(id: string) {
    if (this.dead || !this.supported || id === this.me || this.peers.has(id)) return;
    if (Date.now() < (this.failedAt.get(id) ?? 0)) return;
    if (this.peers.size >= MAX_PEERS) return;
    if (this.me < id) void this.offer(id);
  }

  private make(id: string, initiator: boolean): Peer {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const p: Peer = { id, pc, r: null, u: null, open: false, initiator, timer: window.setTimeout(() => this.fail(id), 22_000) };
    this.peers.set(id, p);
    const wire = (ch: RTCDataChannel) => {
      if (ch.label === 'r') p.r = ch; else p.u = ch;
      ch.onopen = () => this.check(p);
      ch.onclose = () => { if (this.peers.get(id) === p) this.fail(id); };
      ch.onmessage = (e) => { if (this.peers.get(id) !== p) return; try { this.ev.onMsg(id, JSON.parse(String(e.data))); } catch { /* broken packet */ } };
    };
    // voice: one audio line in every connection from the start, so the microphone can be switched on without a new negotiation
    pc.ontrack = (e) => { if (this.peers.get(id) !== p) return; try { this.ev.onTrack?.(id, e.streams[0] ?? new MediaStream([e.track])); } catch { /* */ } };
    if (initiator) { const tr = pc.addTransceiver('audio', { direction: 'sendrecv' }); if (this.mic) void tr.sender.replaceTrack(this.mic).catch(() => { /* */ }); }
    if (initiator) { wire(pc.createDataChannel('r')); wire(pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 })); }
    else pc.ondatachannel = (e) => wire(e.channel);
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (this.peers.get(id) !== p) return;
      if (s === 'failed' || s === 'closed') this.fail(id);
      else if (s === 'disconnected') setTimeout(() => { if (this.peers.get(id) === p && pc.connectionState !== 'connected') this.fail(id); }, 6000);
    };
    return p;
  }
  private check(p: Peer) {
    if (p.open || this.dead || this.peers.get(p.id) !== p) return;
    if (p.r?.readyState === 'open' && p.u?.readyState === 'open') { p.open = true; this.retries.delete(p.id); this.failedAt.delete(p.id); clearTimeout(p.timer); this.ev.onOpen(p.id); }
  }
  private async offer(id: string) {
    let attempt: Peer | undefined;
    try {
      const p = attempt = this.make(id, true);
      const o = await p.pc.createOffer();
      await p.pc.setLocalDescription({ type: o.type, sdp: tuneOpus(o.sdp || '') });
      await waitIce(p.pc);
      if (this.peers.get(id) !== p || !p.pc.localDescription) return;
      this.ev.signal(id, 'offer', JSON.stringify(p.pc.localDescription));
    } catch { if (!attempt) { this.fail(id); this.backoff(id); } else if (this.peers.get(id) === attempt) this.fail(id); }
  }
  /** an offer / answer arrived through the signalling mailbox */
  async onSignal(from: string, kind: string, data: string) {
    if (this.dead || !this.supported || from === this.me) return;
    let attempt: Peer | undefined;
    try {
      const desc = JSON.parse(data) as RTCSessionDescriptionInit;
      if (kind === 'offer') {
        const old = this.peers.get(from);
        if (!old && this.peers.size >= MAX_PEERS) return;
        if (old) { if (old.open && !old.initiator) return; this.fail(from, true); } // a new attempt replaces a stuck one
        const p = attempt = this.make(from, false);
        await p.pc.setRemoteDescription(desc);
        for (const tr of p.pc.getTransceivers()) {
          if (tr.receiver.track.kind !== 'audio') continue;
          tr.direction = 'sendrecv';
          if (this.mic) void tr.sender.replaceTrack(this.mic).catch(() => { /* */ });
        }
        const a = await p.pc.createAnswer();
        await p.pc.setLocalDescription({ type: a.type, sdp: tuneOpus(a.sdp || '') });
        await waitIce(p.pc);
        if (this.peers.get(from) !== p || !p.pc.localDescription) return;
        this.ev.signal(from, 'answer', JSON.stringify(p.pc.localDescription));
      } else if (kind === 'answer') {
        const p = attempt = this.peers.get(from);
        if (p && p.initiator && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription(desc);
      }
    } catch { if (attempt && this.peers.get(from) === attempt) this.fail(from); }
  }
  private backoff(id: string) {
    const n = Math.min(4, this.retries.get(id) ?? 0);
    this.retries.set(id, n + 1);
    this.failedAt.set(id, Date.now() + 2000 * 2 ** n + Math.random() * 1000);
  }
  private fail(id: string, silent = false) {
    const p = this.peers.get(id); if (!p) return;
    this.peers.delete(id);
    clearTimeout(p.timer);
    try { p.pc.close(); } catch { /* */ }
    if (!silent) this.backoff(id);
    if (p.open && !silent) this.ev.onClose(id);
  }
  /** a player left the game */
  drop(id: string) { this.fail(id, true); this.failedAt.delete(id); this.retries.delete(id); }

  private targets(to: string | null): Peer[] {
    if (to) { const p = this.peers.get(to); return p?.open ? [p] : []; }
    return [...this.peers.values()].filter((p) => p.open);
  }
  /** my microphone: the same track goes to everybody (null = off); the game switches it on / off with track.enabled */
  setMic(track: MediaStreamTrack | null) {
    this.mic = track;
    for (const p of this.peers.values()) for (const tr of p.pc.getTransceivers()) {
      if (tr.receiver.track.kind === 'audio') void tr.sender.replaceTrack(track).catch(() => { /* not negotiated yet */ });
    }
  }
  /** reliable, ordered */
  sendR(to: string | null, o: unknown) { this.put('r', to, o); }
  /** unreliable, unordered (positions, voice) */
  sendU(to: string | null, o: unknown) { this.put('u', to, o); }
  private pendingPos=new WeakMap<RTCDataChannel,{value:string;at:number}>();
  private queuePosition(ch:RTCDataChannel,value:string){
    const entry=this.pendingPos.get(ch);
    if(entry){entry.value=value;entry.at=performance.now();return}
    const state={value,at:performance.now()};this.pendingPos.set(ch,state);
    ch.bufferedAmountLowThreshold=768;
    const drained=()=>{
      ch.removeEventListener('bufferedamountlow',drained);
      if(this.pendingPos.get(ch)!==state)return;
      this.pendingPos.delete(ch);
      if(!this.dead&&ch.readyState==='open'&&performance.now()-state.at<350){
        try{ch.send(state.value)}catch{ /* peer left */ }
      }
    };
    ch.addEventListener('bufferedamountlow',drained);
    if(ch.bufferedAmount<=768)drained();
  }
  private put(kind: 'r' | 'u', to: string | null, o: unknown) {
    const s = JSON.stringify(o);
    for (const p of this.targets(to)) {
      const ch = kind === 'r' ? p.r : p.u;
      if(kind==='u' && ch?.readyState==='open' && (o as {t?:string})?.t==='p'){
        if(ch.bufferedAmount>3072||this.pendingPos.has(ch)){
          if(typeof ch.addEventListener==='function')this.queuePosition(ch,s);
          continue;
        }
      }
      if (ch && ch.readyState === 'open' && (kind === 'r' || ch.bufferedAmount < 16_384)) { try { ch.send(s); } catch { /* channel closing */ } }
    }
  }
  closeAll() {
    this.dead = true;
    for (const id of [...this.peers.keys()]) this.fail(id, true);
  }
}
