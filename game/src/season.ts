/**
 * 1.1.3 Quests & Season: three daily quests (the same for everybody, murites go straight to the balance, a streak bonus
 * for doing all three on consecutive days) and the monthly season table (points from matches, prizes for the top 10).
 * Server side: worker/src/accounts.ts (quests / season / matchStats), points come from the game modes (bedwars.ts).
 */
import { getAccount, fetchQuests, fetchSeason } from './auth';
import { t, getLang, onLanguageChange } from './i18n';
import { pix } from './pixicons';

interface Hooks { auth(): void; bal(n: number): void }
interface Quest { k: string; need: number; rew: number; n: number; done: boolean }
let hooks: Hooks;
let isOpen = false, built = false, tab: 'q' | 's' = 'q', mode = 'all';
let qs: any = null, ss: any = null, qAt = 0, sAt = 0, tmr = 0;
const MODES = ['all', 'sh', 'bw', 'sky', 'hg', 'lava', 'gr', 'pn'];
const TIER = ['', '★', '★★', '★★★'];
const QTIER: Record<string, number> = { play3: 1, kills8: 1, win1: 1, win3: 3, sh_top3: 3, bw_win: 3, sky_win: 3, lava_win: 3, gr_esc: 3, pn_sv: 3 };

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e;
}
function dur(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d > 0) return t('ss.dh', { d, h: hh });
  return `${String(hh).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
const monthName = (sid: string) => { const [y, m] = sid.split('-').map(Number); try { return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(getLang(), { month: 'long', year: 'numeric' }); } catch { return sid; } };
const mur = (n: number) => { const s = h('span', 'ssn-mur'); s.append(h('i', 'mur-ic'), h('b', '', '+' + n)); return s; };

function build() {
  if (built) return; built = true;
  const r = h('div', 'hidden'); r.id = 'ssn';
  r.innerHTML = `<div class="ssn-win">
    <div class="ssn-head"><div class="ssn-logo">${pix('trophy')}</div><div class="ssn-ht"><b id="ssn-t"></b><span id="ssn-sub"></span></div>
      <button class="ssn-x" id="ssn-x" aria-label="close">×</button></div>
    <div class="ssn-tabs"><button id="ssn-tq" data-t="q"></button><button id="ssn-ts" data-t="s"></button></div>
    <div class="ssn-body" id="ssn-body"></div></div>`;
  document.body.append(r);
  r.addEventListener('click', (e) => { if (e.target === r) closeSeason(); });
  $('#ssn-x').onclick = () => closeSeason();
  for (const b of r.querySelectorAll<HTMLButtonElement>('.ssn-tabs button')) b.onclick = () => { tab = b.dataset.t as 'q' | 's'; render(); void load(); };
  applyText();
}
function applyText() {
  if (!built) return;
  $('#ssn-t').textContent = t('ss.title');
  $('#ssn-tq').textContent = t('q.tab'); $('#ssn-ts').textContent = t('ss.tab');
}

async function load(force = false) {
  const now = Date.now();
  if (tab === 'q') {
    if (!getAccount()) { qs = null; render(); return; }
    if (!force && qs && now - qAt < 20_000) return;
    try { qs = await fetchQuests(); qs.at = Date.now(); qAt = now; } catch { qs = qs ?? { err: 1 }; }
  } else {
    if (!force && ss && ss.mode === mode && now - sAt < 20_000) return;
    try { ss = await fetchSeason(mode); ss.at = Date.now(); sAt = now; } catch { ss = { err: 1, mode }; }
  }
  if (isOpen) render();
}

function render() {
  if (!built) return;
  for (const b of document.querySelectorAll<HTMLButtonElement>('.ssn-tabs button')) b.classList.toggle('on', b.dataset.t === tab);
  const body = $('#ssn-body'); body.textContent = '';
  if (tab === 'q') renderQuests(body); else renderSeason(body);
  tick();
}

function renderQuests(body: HTMLElement) {
  $('#ssn-sub').textContent = t('q.sub');
  if (!getAccount()) {
    const e = h('div', 'ssn-empty'); e.append(h('b', '', t('q.guest')));
    const b = h('button', 'ssn-btn', t('q.login')); b.onclick = () => { closeSeason(); hooks.auth(); }; e.append(b); body.append(e); return;
  }
  if (!qs) { body.append(h('div', 'ssn-empty', t('ss.loading'))); return; }
  if (qs.err) { body.append(h('div', 'ssn-empty', t('ss.err'))); return; }
  const top = h('div', 'ssn-qtop');
  top.append(h('span', '', t('q.reset')), h('b', 'ssn-tm', ''));
  body.append(top);
  for (const q of qs.list as Quest[]) {
    const c = h('div', 'ssn-q' + (q.done ? ' done' : ''));
    const tier = QTIER[q.k] ?? 2;
    const tx = h('div', 'ssn-qt');
    tx.append(h('em', 't' + tier, TIER[tier]), h('b', '', t('q.' + q.k, { n: q.need })));
    const bar = h('div', 'ssn-bar'); const f = h('i'); f.style.width = Math.round((100 * q.n) / q.need) + '%'; bar.append(f);
    tx.append(bar, h('span', '', q.done ? t('q.done') : `${q.n} / ${q.need}`));
    c.append(tx, q.done ? h('div', 'ssn-ok', '✔') : mur(q.rew));
    body.append(c);
  }
  const st = h('div', 'ssn-streak' + (qs.all ? ' all' : ''));
  const days = h('div', 'ssn-days');
  const s = Number(qs.streak) || 0;
  for (let i = 1; i <= 7; i++) { const d = h('i', i <= s ? 'on' : '', String(i)); days.append(d); }
  st.append(h('b', '', t('q.streak', { n: s })), days, h('span', '', qs.all ? t('q.allDone') : t('q.bonus', { n: qs.bonus })));
  body.append(st);
  body.append(h('div', 'ssn-note', t('q.note')));
}

function renderSeason(body: HTMLElement) {
  const tabs = h('div', 'ssn-modes');
  for (const m of MODES) { const b = h('button', m === mode ? 'on' : '', t('ss.m.' + m)); b.onclick = () => { mode = m; render(); void load(); }; tabs.append(b); }
  body.append(tabs);
  if (!ss || ss.mode !== mode) { $('#ssn-sub').textContent = t('ss.sub'); body.append(h('div', 'ssn-empty', t('ss.loading'))); return; }
  if (ss.err) { body.append(h('div', 'ssn-empty', t('ss.err'))); return; }
  $('#ssn-sub').textContent = t('ss.season', { m: monthName(ss.sid) });
  const top = h('div', 'ssn-qtop'); top.append(h('span', '', t('ss.ends')), h('b', 'ssn-tm', '')); body.append(top);
  // prizes (counted by the total table)
  const pr = h('div', 'ssn-prizes');
  const P: number[] = ss.prize ?? [];
  for (const [lab, n, cls] of [['1', P[0], 'g'], ['2', P[1], 's'], ['3', P[2], 'b'], ['4-10', P[3], '']] as [string, number, string][]) {
    const c = h('div', 'ssn-pz ' + cls); c.append(h('em', '', lab), mur(n)); pr.append(c);
  }
  body.append(pr, h('div', 'ssn-note', t('ss.prizeNote', { n: ss.min })));
  if (ss.me) {
    const me = h('div', 'ssn-me');
    me.append(h('span', '', t('ss.myPlace')), h('b', '', ss.me.place ? '#' + ss.me.place : '—'), h('span', '', t('ss.pts', { n: ss.me.pts })));
    body.append(me);
  } else { const e = h('div', 'ssn-me guest'); const b = h('button', 'ssn-btn', t('q.login')); b.onclick = () => { closeSeason(); hooks.auth(); }; e.append(h('span', '', t('ss.guest')), b); body.append(e); }
  const tb = h('div', 'ssn-table');
  if (!ss.top.length) tb.append(h('div', 'ssn-empty', t('ss.empty')));
  ss.top.forEach((r: { n: string; p: number; me: boolean }, i: number) => {
    const row = h('div', 'ssn-row' + (r.me ? ' me' : '') + (i < 3 ? ' p' + (i + 1) : ''));
    row.append(h('em', '', String(i + 1)), h('b', '', r.n), h('span', '', String(r.p)));
    tb.append(row);
  });
  body.append(tb);
  if (ss.last?.top?.length) {
    const l = h('div', 'ssn-last'); l.append(h('b', '', t('ss.last', { m: monthName(ss.last.sid) })));
    for (const r of ss.last.top) { const x = h('div', 'ssn-row p' + r.pl); x.append(h('em', '', String(r.pl)), h('b', '', r.n), h('span', '', String(r.p))); l.append(x); }
    body.append(l);
  }
  if (ss.mine) {
    const m = h('div', 'ssn-mine');
    m.append(h('b', '', t('ss.trophies')), h('span', '', ss.mine.n ? t('ss.trophyN', { n: ss.mine.n, b: ss.mine.best }) : t('ss.trophy0')));
    m.append(h('span', 'ssn-dim', t('ss.rewards')));
    body.append(m);
  }
  body.append(h('div', 'ssn-note', t('ss.how')));
}

function tick() {
  const e = $('#ssn-body .ssn-tm'); if (!e) return;
  const d = tab === 'q' ? qs : ss; if (!d || d.err) return;
  const left = (Number(d.left) || 0) - (Date.now() - (d.at ?? Date.now()));
  e.textContent = dur(left);
  if (left <= 0 && Date.now() - (tab === 'q' ? qAt : sAt) > 5000) void load(true);
}

export function openSeason(which: 'q' | 's' = 'q') {
  build();
  if (document.pointerLockElement) document.exitPointerLock();
  isOpen = true; tab = which;
  const r = $('#ssn'); r.classList.remove('hidden'); requestAnimationFrame(() => r.classList.add('show'));
  render(); void load(true);
  clearInterval(tmr); tmr = window.setInterval(tick, 1000);
}
export function closeSeason() {
  if (!isOpen) return; isOpen = false; clearInterval(tmr);
  const r = $('#ssn'); r.classList.remove('show');
  setTimeout(() => { if (!isOpen) r.classList.add('hidden'); }, 180);
}
export const seasonOpen = () => isOpen;
/** the server's answer after a match: what was done, the season points */
export function onQuestResult(m: any): string[] {
  const out: string[] = [];
  for (const d of (m.done ?? []) as { k: string; rew: number; need: number }[]) out.push(t('q.toast', { q: t('q.' + d.k, { n: d.need }), n: d.rew }));
  if (m.bonus > 0) out.push(t('q.toastBonus', { n: m.bonus, d: m.streak }));
  if (m.pts > 0) out.push(t('ss.toast', { n: m.pts }));
  if (typeof m.bal === 'number' && (m.done?.length || m.bonus > 0)) hooks.bal(m.bal);
  qAt = 0; sAt = 0; // stale now
  return out;
}
export function initSeason(hk: Hooks) {
  hooks = hk;
  onLanguageChange(() => { applyText(); if (isOpen) render(); });
}
