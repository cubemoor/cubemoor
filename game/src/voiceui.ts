// 1.0.9: voice chat UI - HUD buttons (mic / voices), "who is talking" list, the settings panel in the pause menu.
import { voice, type VoiceRange } from './voice';
import { pix } from './pixicons';
import { t } from './i18n';
import { censor } from './censor';
import type { OnlineSession, RemotePlayers } from './online';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let sess: OnlineSession | null = null;
let rem: RemotePlayers | null = null;
let toastFn: (s: string) => void = () => {};
let tickT = 0;
let teamMode: () => boolean = () => false;

function setIcon(el: Element | null, name: string) { const i = el?.querySelector('i'); if (i && i.dataset.pix !== name) { i.dataset.pix = name; i.innerHTML = pix(name); } }

function syncButtons() {
  const mic = voice.mic, spk = voice.prefs.spk;
  const bm = $('vc-mic'), bs = $('vc-spk');
  bm.classList.toggle('on', mic); bm.classList.toggle('tx', mic && voice.sending);
  setIcon(bm, mic ? 'mic' : 'micx');
  bm.title = (mic ? t('vc.micOn') : t('vc.micOff')) + ' (V)';
  bs.classList.toggle('off', !spk);
  setIcon(bs, spk ? 'spk' : 'spkx');
  bs.title = (spk ? t('vc.spkOn') : t('vc.spkOff')) + ' (M)';
  const pm = $('vc-p-mic'), ps = $('vc-p-spk');
  pm.classList.toggle('on', mic); pm.classList.toggle('off', !mic); setIcon(pm, mic ? 'mic' : 'micx'); pm.querySelector('span')!.textContent = (mic ? t('vc.micOn') : t('vc.micOff'));
  ps.classList.toggle('on', spk); ps.classList.toggle('off', !spk); setIcon(ps, spk ? 'spk' : 'spkx'); ps.querySelector('span')!.textContent = (spk ? t('vc.spkOn') : t('vc.spkOff'));
  if (voice.prefs.ptt) { bm.title = t('vc.pttHold') + ' (V)'; bm.classList.toggle('ptt', mic); }
  else bm.classList.remove('ptt');
  const tb = $('vc-test'); tb.classList.toggle('on', voice.test); tb.textContent = voice.test ? t('vc.testStop') : t('vc.test');
  document.querySelectorAll<HTMLElement>('#vc-mode [data-m]').forEach((b) => b.classList.toggle('on', (b.dataset.m === 'ptt') === voice.prefs.ptt));
  const tm = teamMode();
  $('vc-team-row').classList.toggle('hidden', !tm);
  document.querySelectorAll<HTMLElement>('#vc-team [data-t]').forEach((b) => b.classList.toggle('on', (b.dataset.t === 'team') === voice.prefs.team));
  bm.classList.toggle('team', tm && voice.prefs.team);
  // the touch controls have their own mic / voices buttons (placed by the layout)
  const tmic = document.querySelector<HTMLElement>('.tcb[data-lid="mic"]'), tspk = document.querySelector<HTMLElement>('.tcb[data-lid="spk"]');
  if (tmic) {
    tmic.classList.toggle('on', mic); tmic.classList.toggle('tx', mic && voice.sending); tmic.classList.toggle('ptt', voice.prefs.ptt && mic); tmic.classList.toggle('team', tm && voice.prefs.team);
    const nm = mic ? 'mic' : 'micx'; if (tmic.dataset.ic !== nm) { tmic.dataset.ic = nm; const lv = tmic.querySelector('.vc-lv'); tmic.innerHTML = pix(nm); if (lv) tmic.append(lv); }
  }
  if (tspk) { tspk.classList.toggle('off', !spk); const nm = spk ? 'spk' : 'spkx'; if (tspk.dataset.ic !== nm) { tspk.dataset.ic = nm; tspk.innerHTML = pix(nm); } }
  renderTalk();
}

function renderTalk() {
  const box = $('vc-talk');
  const rows: HTMLElement[] = [];
  const add = (nick: string, me: boolean) => {
    const d = document.createElement('div'); if (me) d.className = 'me';
    const i = document.createElement('i'); i.innerHTML = pix(me ? 'mic' : 'vtalk');
    d.append(i, document.createTextNode(censor(nick)));
    rows.push(d);
  };
  if (sess && voice.mic && voice.sending) add(sess.nick + ' (' + (teamMode() && voice.prefs.team ? t('vc.youTeam') : t('vc.you')) + ')', true);
  if (sess) for (const pid of voice.talkers()) add(sess.players.get(pid) ?? '?', false);
  box.replaceChildren(...rows);
  syncUnlock();
}
/** the browser still blocks sound (no tap yet): a big button that unlocks it */
function syncUnlock() {
  const show = !!sess && voice.prefs.spk && voice.blocked;
  $('vc-unlock').classList.toggle('hidden', !show);
}

const fmtPct = (v: number) => Math.round(v * 100) + '%';
function syncSliders() {
  const p = voice.prefs;
  $<HTMLInputElement>('vc-vol').value = String(Math.round(p.vol * 100)); $('vc-vol-v').textContent = fmtPct(p.vol);
  $<HTMLInputElement>('vc-gain').value = String(Math.round(p.gain * 100)); $('vc-gain-v').textContent = fmtPct(p.gain);
  $<HTMLInputElement>('vc-thr').value = String(Math.round(p.thr * 100)); $('vc-thr-v').textContent = fmtPct(p.thr);
  $('vc-thr-mark').style.left = Math.min(100, (0.002 + p.thr * p.thr * 0.05) * 6 * 100) + '%';
  document.querySelectorAll<HTMLElement>('#vc-range [data-r]').forEach((b) => b.classList.toggle('on', b.dataset.r === p.range));
}

function renderList() {
  const list = $('vc-list'); list.replaceChildren();
  if (!sess) return;
  const others = [...sess.players].filter(([pid]) => pid !== sess!.pid);
  if (!others.length) { const d = document.createElement('div'); d.className = 'dim'; d.textContent = t('vc.nobody'); list.append(d); return; }
  for (const [pid, nick] of others) {
    const pr = voice.peerPref(pid);
    const row = document.createElement('div'); row.className = 'vc-pl' + (pr.m ? ' muted' : '') + (voice.isTalking(pid) ? ' talk' : ''); row.dataset.pid = pid;
    const i = document.createElement('i'); i.innerHTML = pix('vtalk');
    const nk = document.createElement('span'); nk.className = 'nk'; nk.textContent = censor(nick);
    const r = document.createElement('input'); r.type = 'range'; r.min = '0'; r.max = '200'; r.step = '10'; r.value = String(Math.round((pr.v ?? 1) * 100)); r.title = fmtPct(pr.v ?? 1);
    r.oninput = () => { voice.setPeer(pid, { v: Number(r.value) / 100 }); r.title = fmtPct(Number(r.value) / 100); };
    const b = document.createElement('button'); b.className = 'btn small'; b.textContent = pr.m ? t('vc.unmute') : t('vc.mute');
    b.onclick = () => { voice.setPeer(pid, { m: !voice.peerPref(pid).m }); renderList(); };
    row.append(i, nk, r, b);
    list.append(row);
  }
}

export function openVoicePanel() {
  if (!sess) return;
  updHint();
  syncButtons(); syncSliders(); renderList(); void fillDevices();
  $('vc-panel').classList.remove('hidden');
}
export function closeVoicePanel() { $('vc-panel').classList.add('hidden'); if (voice.test) void voice.setTest(false); }
function updHint() {
  const touch = document.body.classList.contains('touch');
  $('vc-hint').textContent = voice.prefs.ptt ? (touch ? t('vc.hintPttTouch') : t('vc.hintPtt')) : (touch ? t('vc.hintTouch') : t('vc.hint'));
}
async function fillDevices() {
  const sel = $<HTMLSelectElement>('vc-dev');
  const list = await voice.devices();
  sel.replaceChildren();
  const def = document.createElement('option'); def.value = ''; def.textContent = t('vc.devDef'); sel.append(def);
  for (const d of list) { if (d.id === 'default' || d.id === 'communications' || !d.id) continue; const o = document.createElement('option'); o.value = d.id; o.textContent = d.label; sel.append(o); }
  sel.value = [...sel.options].some((o) => o.value === voice.prefs.dev) ? voice.prefs.dev : '';
  $('vc-dev-row').classList.toggle('hidden', sel.options.length < 2);
}
export const voicePanelOpen = () => !$('vc-panel').classList.contains('hidden');

let inited = false;
function initOnce() {
  if (inited) return; inited = true;
  document.querySelectorAll<HTMLElement>('#vc-bar [data-pix], #vc-panel [data-pix]').forEach((el) => { el.innerHTML = pix(el.dataset.pix!); });
  const stop = (e: Event) => { e.stopPropagation(); };
  for (const id of ['vc-mic', 'vc-spk', 'vc-unlock']) { $(id).addEventListener('pointerdown', stop); $(id).addEventListener('mousedown', stop); $(id).addEventListener('touchstart', stop, { passive: true }); }
  // the mic button: tap = on / off; in push-to-talk mode hold it while talking
  const bm = $('vc-mic');
  bm.addEventListener('pointerdown', (e) => { e.preventDefault(); try { bm.setPointerCapture(e.pointerId); } catch { /* */ } micDown(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) bm.addEventListener(ev, () => micUp());
  bm.addEventListener('contextmenu', (e) => e.preventDefault());
  $('vc-spk').onclick = (e) => { e.stopPropagation(); toggleSpk(); };
  $('vc-p-mic').onclick = () => toggleMic();
  $('vc-p-spk').onclick = () => toggleSpk();
  $('vc-x').onclick = () => closeVoicePanel();
  $('vc-panel').onclick = (e) => { if (e.target === $('vc-panel')) closeVoicePanel(); };
  $('btn-voice').onclick = () => openVoicePanel();
  $('vc-unlock').onclick = (e) => { e.stopPropagation(); syncUnlock(); };
  $('vc-test').onclick = () => { void voice.setTest(!voice.test).then(() => { syncButtons(); void fillDevices(); }); };
  document.querySelectorAll<HTMLElement>('#vc-mode [data-m]').forEach((b) => { b.onclick = () => { voice.setPttMode(b.dataset.m === 'ptt'); syncButtons(); updHint(); }; });
  document.querySelectorAll<HTMLElement>('#vc-team [data-t]').forEach((b) => { b.onclick = () => { voice.setTeam(b.dataset.t === 'team'); syncButtons(); }; });
  $<HTMLSelectElement>('vc-dev').onchange = (e) => { void voice.setDevice((e.target as HTMLSelectElement).value); };
  $<HTMLInputElement>('vc-vol').oninput = (e) => { voice.setVol(Number((e.target as HTMLInputElement).value) / 100); syncSliders(); };
  $<HTMLInputElement>('vc-gain').oninput = (e) => { voice.setGain(Number((e.target as HTMLInputElement).value) / 100); syncSliders(); };
  $<HTMLInputElement>('vc-thr').oninput = (e) => { voice.setThr(Number((e.target as HTMLInputElement).value) / 100); syncSliders(); };
  document.querySelectorAll<HTMLElement>('#vc-range [data-r]').forEach((b) => { b.onclick = () => { voice.setRange(b.dataset.r as VoiceRange); syncSliders(); }; });
}

export function toggleMic() {
  if (!sess) return;
  const was = voice.mic;
  void voice.setMic(!was).then(() => { if (voice.mic !== was) toastFn(voice.mic ? t('vc.tMicOn') : t('vc.tMicOff')); });
}
/** V pressed / the mic button touched: toggle, or start talking in push-to-talk mode */
export function micDown() {
  if (!sess) return;
  if (voice.prefs.ptt) { voice.setPtt(true); return; }
  toggleMic();
}
export function micUp() { if (sess && voice.prefs.ptt && voice.ptt) voice.setPtt(false); }
export function toggleSpk() { if (!sess) return; voice.toggleSpk(); toastFn(voice.prefs.spk ? t('vc.tSpkOn') : t('vc.tSpkOff')); }

/** call when a multiplayer session starts */
export function voiceAttach(s: OnlineSession, remotes: RemotePlayers, me: () => { x: number; y: number; z: number; yaw: number } | null, toast: (s: string) => void, team: () => boolean = () => false) {
  initOnce();
  sess = s; rem = remotes; toastFn = toast; teamMode = team;
  // the HTTPS relay: two voice frames per message = half the requests (a little more delay, much more reliable)
  voice.batch = s.transport === 'relay' ? 2 : 1;
  s.onVoice = (pid, d) => { if (sess === s && pid !== s.pid) voice.receive(pid, d); };
  voice.attach({
    send: (d, tm) => s.sendVoice(d, tm && teamMode()),
    rtc: s.voiceRtc ?? undefined,
    nick: (pid) => s.players.get(pid),
    pos: (pid) => remotes.pos(pid),
    me,
    onTalk: (pid, on) => { rem?.setTalking(pid, on); renderTalk(); const row = document.querySelector(`#vc-list [data-pid="${CSS.escape(pid)}"]`); row?.classList.toggle('talk', on); },
    onState: () => syncButtons(),
    onError: (code) => toast(t('vc.e.' + code)),
  });
  $('vc-bar').classList.remove('hidden');
  $('btn-voice').classList.remove('hidden');
  syncButtons();
}
export function voiceDetach() {
  voice.detach();
  if (sess) sess.onVoice = null;
  sess = null; rem = null;
  if (!inited) return;
  $('vc-bar').classList.add('hidden');
  $('btn-voice').classList.add('hidden');
  $('vc-talk').replaceChildren();
  $('vc-unlock').classList.add('hidden');
  closeVoicePanel();
}
/** every frame */
export function voiceFrame(dt: number) {
  if (!sess) return;
  tickT += dt;
  if (tickT >= 0.1) { tickT = 0; voice.tick(); syncUnlock(); }
  const lv = Math.min(1, voice.level);
  const h = voice.mic ? Math.round(lv * 100) + '%' : '0';
  ($('vc-mic').querySelector('.vc-lv') as HTMLElement).style.height = h;
  const tl = document.querySelector<HTMLElement>('.tcb[data-lid="mic"] .vc-lv'); if (tl) tl.style.height = h;
  if (voicePanelOpen()) $('vc-meter').style.width = (voice.mic ? Math.round(lv * 100) : 0) + '%';
}
