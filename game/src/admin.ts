// 1.0.7: admin panel (developers only) - players list, murites, ranks, bans, maintenance switch, action log.
// Also the maintenance / ban gate every player sees.
import { setTheme } from './theme';
import { bases, getAccount, logout } from './auth';
import { CREATORS, creatorBadgeEl, devBadgeEl, markCreators, markMod, modBadgeEl, type Creator } from './devbadge';
import { RANKS, emblemEl, rankDef } from './ranks';
import { getLang, t } from './i18n';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

async function api(path: string, body: unknown = {}): Promise<any> {
  const a = getAccount();
  let last: any = { ok: false, error: 'network' };
  for (const b of bases()) {
    try {
      const r = await fetch(`${b}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(a ? { authorization: 'Bearer ' + a.token } : {}) }, body: JSON.stringify(body) });
      if (!(r.headers.get('content-type') ?? '').includes('json')) continue;
      return await r.json();
    } catch (e) { last = { ok: false, error: 'network' }; }
  }
  return last;
}

// ------------------------------------------------------------------ gate (maintenance / ban)
export interface GateState { maint: boolean; msg: string; dev: boolean; ban?: number; reason?: string; until?: number }
export let gate: GateState = { maint: false, msg: '', dev: false };
let gateHooks: { onBlock: () => void; openAuth: () => void; onChange: () => void } | null = null;
let authPeek = false; // the maintenance screen is hidden while an admin logs in

export async function checkGate(): Promise<GateState> {
  const j = await api('/api/auth/status');
  if (j && j.ok) { gate = { maint: !!j.maint, msg: String(j.msg ?? ''), dev: !!j.dev, ban: j.ban, reason: j.reason, until: Number(j.until) || 0 }; setTheme(String(j.theme ?? '')); }
  applyGate();
  return gate;
}
// 1.1.2: maintenance with an end time - a countdown on the screen, and a re-check as soon as it is over
let untilT = 0;
function paintUntil() {
  clearTimeout(untilT);
  const el2 = $('mt-until'), u = gate.maint ? gate.until ?? 0 : 0;
  el2.classList.toggle('hidden', !u);
  if (!u) return;
  const left = u - Date.now();
  if (left <= 0) { el2.textContent = t('mt.soon'); untilT = window.setTimeout(() => void checkGate(), 4000); return; }
  const m = Math.ceil(left / 60_000), hm = new Date(u).toLocaleTimeString(getLang() === 'ru' ? 'ru-RU' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  el2.textContent = t('mt.until', { t: hm, m: m >= 60 ? `${Math.floor(m / 60)} ${t('mt.h')} ${m % 60} ${t('mt.m')}` : `${m} ${t('mt.m')}` });
  untilT = window.setTimeout(paintUntil, Math.min(30_000, left + 500));
}
export const blocked = () => (gate.maint && !gate.dev) || !!gate.ban;
function applyGate() {
  const ban = !!gate.ban, mt = gate.maint && !gate.dev && !ban;
  $('banned').classList.toggle('hidden', !ban);
  $('ban-reason').textContent = gate.reason ? t('ban.reason', { r: gate.reason }) : '';
  // the maintenance screen is only hidden while the login form itself is open - never afterwards
  const authOpen = !$('auth').classList.contains('hidden');
  if (!mt || !authOpen) authPeek = false;
  $('maint').classList.toggle('hidden', !mt || (authPeek && authOpen));
  $('mt-msg').textContent = gate.msg;
  paintUntil();
  if (ban || mt) gateHooks?.onBlock();
  gateHooks?.onChange();
}
export function initGate(h: { onBlock: () => void; openAuth: () => void; onChange: () => void }) {
  gateHooks = h;
  $('mt-retry').onclick = () => { $('mt-retry').classList.add('busy'); void checkGate().finally(() => $('mt-retry').classList.remove('busy')); };
  $('mt-login').onclick = () => { authPeek = true; $('maint').classList.add('hidden'); h.openAuth(); };
  $('ban-out').onclick = () => { void logout().then(() => { gate.ban = undefined; gate.reason = undefined; void checkGate(); }); };
  // the login form was closed (or a login finished): re-check at once and bring the maintenance screen back
  new MutationObserver(() => { if ($('auth').classList.contains('hidden')) { applyGate(); void checkGate(); } }).observe($('auth'), { attributes: true, attributeFilter: ['class'] });
  void checkGate();
  // 1.1.1: every 3 min (each check is a billed server request; bans also kick from servers at once)
  setInterval(() => { if (!document.hidden) void checkGate(); }, 180_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkGate(); });
}

// ------------------------------------------------------------------ admin panel
interface Row { id: number; nick: string; email: string; g: boolean; created: number; bal: number; candy?: number; rank: number; wins: number; ban: string | null; banAt: number | null; seen: number | null; items: number; dev: boolean; md: boolean; cr?: string; isBan?: boolean }
const CR_NAME: Record<Creator, string> = { ok: 'Официальный аккаунт', yt: 'Ютубер', tt: 'Тиктокер' };
const crList = (r: Row): Creator[] => CREATORS.filter((c) => String(r.cr ?? '').split(',').includes(c));
let rows: Row[] = [];
let data: any = null;
let qT = 0;
const fmtD = (ms: number | null) => (ms ? new Date(ms).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
function ago(ms: number | null) {
  if (!ms) return 'никогда';
  const s = (Date.now() - ms) / 1000;
  if (s < 300) return 'онлайн';
  if (s < 3600) return `${Math.floor(s / 60)} мин назад`;
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`;
  return `${Math.floor(s / 86400)} дн назад`;
}
function msg(text: string, cls = '') { $('ad-msg').textContent = text; $('ad-msg').className = 'skin-msg' + (cls ? ' ' + cls : ''); }
const ERR: Record<string, string> = { forbidden: 'Нет доступа — нужен аккаунт разработчика', network: 'Нет связи с сервером', amount: 'Неверное количество', no_user: 'Игрок не найден', ban_dev: 'Нельзя забанить разработчика или себя' };

let loadN = 0;
async function load() {
  msg('Загрузка…');
  const my = ++loadN; // 1.1.2: a slow older answer (fast typing in the search) must not overwrite a newer one
  const j = await api('/api/admin/list', { q: $<HTMLInputElement>('ad-q').value, sort: $<HTMLSelectElement>('ad-sort').value });
  if (my !== loadN) return;
  if (!j.ok) { msg(ERR[j.error] ?? 'Ошибка: ' + j.error, 'err'); return; }
  data = j; rows = (j.rows as Row[]).map((r) => ({ ...r, isBan: r.banAt != null })); msg('');
  render();
}
function stat(n: number | string, l: string, cls = '') { const d = el('div', 'ad-st ' + cls); d.append(el('b', '', String(n)), el('span', '', l)); return d; }
function render() {
  if (!data) return;
  $('ad-stats').replaceChildren(stat(data.total, 'игроков'), stat(data.online ?? 0, 'онлайн сейчас', 'green'), stat(data.active, 'активны за сутки'), stat(data.today, 'новых за сутки'), stat(data.banned, 'в бане', 'red'),
    stat(data.maint.on ? 'ВКЛ' : 'выкл', 'тех. работы', data.maint.on ? 'red' : 'green'));
  // 1.1.3: the Halloween theme stat is removed — the theme no longer exists
  const list = $('ad-list'); list.replaceChildren();
  const head = el('div', 'ad-row ad-hd');
  for (const h of ['ID', 'Игрок', 'Ранг', 'Муриты', 'Победы', 'Регистрация', 'Был в игре', 'Статус']) head.append(el('span', '', h));
  list.append(head);
  if (!rows.length) list.append(el('div', 'dim ad-empty', 'Никого не найдено'));
  for (const r of rows) {
    const b = el('button', 'ad-row' + (r.isBan ? ' ban' : ''));
    const nm = el('span', 'ad-nm');
    const top = el('b'); if (r.dev) top.append(devBadgeEl('Разработчик', 16)); if (r.md) top.append(modBadgeEl('Модератор', 16)); for (const c of crList(r)) top.append(creatorBadgeEl(c, CR_NAME[c], 16)); top.append(r.nick); markMod(r.nick, r.md); markCreators(r.nick, crList(r));
    nm.append(top, el('small', 'dim', r.email + (r.g ? ' · Google' : '')));
    const rk = el('span', 'ad-rk'); rk.title = `${r.rank} · ${rankDef(r.rank).name[getLang()]}`; rk.append(emblemEl(r.rank, rankDef(r.rank).name[getLang()], 18)); rk.append(String(r.rank));
    const bal = el('span', 'ad-bal'); bal.innerHTML = '<i class="mur-ic"></i>'; bal.append(String(r.bal));
    const on = !!r.seen && Date.now() - r.seen < 300_000;
    b.append(el('span', 'ad-id', '#' + r.id), nm, rk, bal, el('span', '', String(r.wins)), el('span', 'dim', fmtD(r.created)), el('span', on ? 'ad-on' : 'dim', ago(r.seen)),
      el('span', r.isBan ? 'ad-tag red' : r.dev ? 'ad-tag gold' : r.md ? 'ad-tag mod' : crList(r).length ? 'ad-tag ' + crList(r)[0] : 'ad-tag', r.isBan ? 'БАН' : r.dev ? 'АДМИН' : r.md ? 'МОДЕР' : crList(r).length ? crList(r).map((c) => c === 'yt' ? 'ЮТУБ' : c === 'ok' ? '✔ ОФИЦ' : 'ТИКТОК').join('+') : 'ок'));
    b.onclick = () => openPlayer(r);
    list.append(b);
  }
  // maintenance tab
  const mt = data.maint;
  $('ad-mt-state').className = 'ad-mt-state ' + (mt.on ? 'on' : 'off');
  $('ad-mt-state').textContent = mt.on ? '🔧 Тех. работы ВКЛЮЧЕНЫ — игра закрыта для игроков' + (mt.until ? ` (до ${new Date(mt.until).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}, потом откроется сама)` : '') : '✅ Тех. работы выключены — игра доступна всем';
  $('ad-mt-opts').classList.toggle('hidden', mt.on);
  $('ad-mt-save').classList.toggle('hidden', !mt.on);
  if (document.activeElement !== $('ad-mt-msg')) $<HTMLTextAreaElement>('ad-mt-msg').value = mt.msg;
  $('ad-mt-btn').textContent = mt.on ? 'Выключить тех. работы' : 'Включить тех. работы';
  $('ad-mt-btn').classList.toggle('danger', !mt.on);
  // 1.1.3: the seasonal theme controls are removed
  // log
  const lg = $('ad-log'); lg.replaceChildren();
  if (!data.log.length) lg.append(el('div', 'dim', 'Пока пусто'));
  for (const l of data.log) { const d = el('div', 'ad-lg'); d.append(el('span', 'dim', fmtD(l.at)), el('b', '', l.who), el('span', '', l.what)); lg.append(d); }
}
function closePm() { $('ad-pm').classList.add('hidden'); }
function openPlayer(r: Row, done = '') {
  const box = $('ad-pm-box'); box.replaceChildren();
  const hd = el('div', 'ad-pm-hd'); const ttl = el('b'); if (r.dev) ttl.append(devBadgeEl('Разработчик', 20)); if (r.md) ttl.append(modBadgeEl('Модератор', 20)); for (const c of crList(r)) ttl.append(creatorBadgeEl(c, CR_NAME[c], 20)); ttl.append(r.nick + '  #' + r.id);
  const x = el('button', 'btn small', 'X'); x.onclick = closePm; hd.append(ttl, x); box.append(hd);
  const info = el('div', 'ad-info');
  const kv = (k: string, v: string) => { const d = el('div'); d.append(el('span', 'dim', k), el('b', '', v)); info.append(d); };
  kv('E-mail', r.email); kv('Вход', r.g ? 'Google' : 'пароль'); kv('Ранг', `${r.rank} · ${rankDef(r.rank).name[getLang()]}`); kv('Муриты', String(r.bal)); kv('Конфеты', String(r.candy ?? 0));
  kv('Победы', String(r.wins)); kv('Предметы', String(r.items)); kv('Регистрация', fmtD(r.created)); kv('Был в игре', ago(r.seen) + (r.seen ? ' (' + fmtD(r.seen) + ')' : ''));
  if (r.isBan) kv('Забанен', fmtD(r.banAt) + (r.ban ? ' — ' + r.ban : ''));
  box.append(info);
  const pmMsg = el('div', 'skin-msg' + (done ? ' ok' : ''), done ? '✔ ' + done : '');
  const say = (t2: string, c = '') => { pmMsg.textContent = t2; pmMsg.className = 'skin-msg' + (c ? ' ' + c : ''); };
  const act = async (op: string, body: Record<string, unknown>, ok: string) => {
    say('…'); const j = await api('/api/admin/' + op, { uid: r.id, ...body });
    if (!j.ok) { say(ERR[j.error] ?? 'Ошибка: ' + j.error, 'err'); return null; }
    await load(); const nr = rows.find((x) => x.id === r.id); if (nr) openPlayer(nr, ok); msg(ok, 'ok'); return j;
  };
  // murites
  box.append(el('div', 'ch-sub', 'Выдать муриты'));
  const mr = el('div', 'ad-give');
  for (const n of [100, 500, 1000, 5000]) { const b = el('button', 'btn small', '+' + n); b.onclick = () => void act('give', { n }, `Выдано +${n} муритов`); mr.append(b); }
  const inp = el('input') as HTMLInputElement; inp.type = 'number'; inp.placeholder = 'Сколько (минус — забрать)';
  const go = el('button', 'btn small', 'Выдать'); go.onclick = () => { const n = Math.trunc(Number(inp.value)); if (!n) { say('Введи число', 'err'); return; } void act('give', { n }, n > 0 ? `Выдано +${n} муритов` : `Забрано ${-n} муритов`); };
  mr.append(inp, go); box.append(mr);
  // 1.0.8: Halloween candies
  box.append(el('div', 'ch-sub', 'Выдать конфеты 🍬'));
  const cr = el('div', 'ad-give');
  for (const n of [50, 150, 500, 1000]) { const b = el('button', 'btn small', '+' + n); b.onclick = () => void act('give', { n, cur: 'candy' }, `Выдано +${n} конфет`); cr.append(b); }
  const cinp = el('input') as HTMLInputElement; cinp.type = 'number'; cinp.placeholder = 'Сколько (минус — забрать)';
  const cgo = el('button', 'btn small', 'Выдать'); cgo.onclick = () => { const n = Math.trunc(Number(cinp.value)); if (!n) { say('Введи число', 'err'); return; } void act('give', { n, cur: 'candy' }, n > 0 ? `Выдано +${n} конфет` : `Забрано ${-n} конфет`); };
  cr.append(cinp, cgo); box.append(cr);
  // rank
  box.append(el('div', 'ch-sub', 'Ранг'));
  const rr = el('div', 'ad-give');
  // 1.1.2: all 8 ranks (God was missing), each with its emblem and name
  for (let n = 1; n <= RANKS.length; n++) { const b = el('button', 'btn small ad-rkb' + (n === r.rank ? ' on' : '')); b.title = rankDef(n).name[getLang()]; b.append(emblemEl(n, '', 18), ` ${n} · ${rankDef(n).name[getLang()]}`); b.onclick = () => void act('rank', { rank: n }, `Ранг ${n} выдан`); rr.append(b); }
  box.append(rr);
  // moderator badge
  const mh = el('div', 'ch-sub'); mh.append('Значок модератора '); mh.append(modBadgeEl('Модератор', 18)); box.append(mh);
  const mdr = el('div', 'ad-give');
  if (r.md) { const b = el('button', 'btn', 'Снять значок модератора'); b.onclick = () => void act('mod', { on: false }, 'Значок модератора снят'); mdr.append(b); }
  else { const b = el('button', 'btn mod'); b.append(modBadgeEl('', 20), ' Выдать значок модератора'); b.onclick = () => void act('mod', { on: true }, 'Значок модератора выдан'); mdr.append(b); }
  box.append(mdr);
  // 1.0.9: YouTuber / TikToker badges (a player can have both)
  const ch = el('div', 'ch-sub'); ch.append('Галочка и значки блогера '); for (const c of CREATORS) ch.append(creatorBadgeEl(c, CR_NAME[c], 18)); box.append(ch);
  const crr = el('div', 'ad-give'), has = crList(r);
  for (const c of CREATORS) {
    const on = has.includes(c), b = el('button', on ? 'btn' : 'btn ' + c);
    b.append(creatorBadgeEl(c, '', 20), on ? ` Снять значок «${CR_NAME[c]}»` : ` Выдать значок «${CR_NAME[c]}»`);
    b.onclick = () => void act('creator', { kind: c, on: !on }, on ? `Значок «${CR_NAME[c]}» снят` : `Значок «${CR_NAME[c]}» выдан`);
    crr.append(b);
  }
  box.append(crr);
  // ban
  box.append(el('div', 'ch-sub', 'Бан'));
  const br = el('div', 'ad-give');
  if (r.isBan) { const b = el('button', 'btn', '✅ Разбанить'); b.onclick = () => void act('ban', { on: false }, 'Игрок разбанен'); br.append(b); }
  else if (r.dev) br.append(el('span', 'dim', 'Разработчика забанить нельзя'));
  else {
    const rs = el('input') as HTMLInputElement; rs.placeholder = 'Причина (необязательно)'; rs.maxLength = 200;
    // 1.0.8: no browser confirm() (some browsers / in-app webviews block it silently) - press twice instead
    const b = el('button', 'btn danger', '⛔ Забанить'); let armed = 0;
    b.onclick = () => {
      if (!armed) { armed = window.setTimeout(() => { armed = 0; b.textContent = '⛔ Забанить'; }, 4000); b.textContent = `Точно забанить ${r.nick}? Нажми ещё раз`; return; }
      clearTimeout(armed); armed = 0; b.disabled = true;
      void act('ban', { on: true, reason: rs.value }, 'Игрок забанен').finally(() => { b.disabled = false; });
    };
    br.append(rs, b);
  }
  box.append(br, pmMsg);
  $('ad-pm').classList.remove('hidden');
}

export function initAdmin(o: { show: (id: string) => void; back: () => void }) {
  initMaintSave();
  $('t-admin').onclick = () => { o.show('admin'); void load(); };
  $('btn-admin-back').onclick = () => { closePm(); o.back(); };
  $('ad-pm').onclick = (e) => { if (e.target === $('ad-pm')) closePm(); };
  $('ad-q').oninput = () => { clearTimeout(qT); qT = window.setTimeout(() => void load(), 350); };
  $('ad-sort').onchange = () => void load();
  document.querySelectorAll<HTMLElement>('#admin .ad-tabs button').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll<HTMLElement>('#admin .ad-tabs button').forEach((x) => x.classList.toggle('on', x === b));
      document.querySelectorAll<HTMLElement>('#admin .ad-page').forEach((p) => p.classList.toggle('hidden', p.dataset.ap !== b.dataset.at));
    };
  });
  // 1.1.3: the Halloween toggle is removed together with the theme
  $('ad-mt-btn').onclick = async () => {
    const on = !data?.maint.on;
    const btn = $('ad-mt-btn');
    if (on && !btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = 'Точно включить? Нажми ещё раз'; setTimeout(() => { delete btn.dataset.armed; if (data) render(); }, 4000); return; }
    delete btn.dataset.armed;
    msg('…');
    const min = Number($<HTMLSelectElement>('ad-mt-min').value) || 0, kick = $<HTMLInputElement>('ad-mt-kick').checked;
    const j = await api('/api/admin/maint', { on, msg: $<HTMLTextAreaElement>('ad-mt-msg').value, min, kick });
    if (!j.ok) { msg(ERR[j.error] ?? 'Ошибка: ' + j.error, 'err'); return; }
    msg(on ? 'Тех. работы включены' + (min ? ` на ${min} мин` : '') + (kick ? ', игроки отключены' : '') : 'Тех. работы выключены — игра снова доступна', 'ok');
    await load(); void checkGate();
  };
}
export const isAdminUi = () => gate.dev;
// 1.1.2: change the message while maintenance is on
export function initMaintSave() {
  $('ad-mt-save').onclick = async () => {
    msg('…');
    const j = await api('/api/admin/maint', { keep: 1, msg: $<HTMLTextAreaElement>('ad-mt-msg').value });
    if (!j.ok) { msg(ERR[j.error] ?? 'Ошибка: ' + j.error, 'err'); return; }
    msg('Сообщение обновлено — игроки увидят его на экране тех. работ', 'ok');
    await load();
  };
}
