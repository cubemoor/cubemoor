// Survival servers screen: the shared server, recently joined servers and joining by address (1.3.2: the host panel is gone).
import { apiBases, playBase } from './online';
import { t, getLang } from './i18n';
import { awEnabled, awOnlineCount } from './aw';

export interface SvHooks { join(addr: string, port: number): void }
interface Recent { addr: string; port: number; name: string; at: number }
const RKEY = 'cubemoor.servers.recent';

export function recent(): Recent[] {
  try { const l = JSON.parse(localStorage.getItem(RKEY) ?? '[]'); return Array.isArray(l) ? l.filter((r) => r && r.addr && r.port).slice(0, 6) : []; } catch { return []; }
}
export function addRecent(addr: string, port: number, name: string) {
  const l = recent().filter((r) => !(r.addr === addr && r.port === port));
  l.unshift({ addr, port, name: String(name || addr).slice(0, 40), at: Date.now() });
  localStorage.setItem(RKEY, JSON.stringify(l.slice(0, 6)));
}
function delRecent(addr: string, port: number) { localStorage.setItem(RKEY, JSON.stringify(recent().filter((r) => !(r.addr === addr && r.port === port)))); }

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
export const OFFICIAL = { addr: 'play.cubemoor.host', port: 25565 };
/** 1.1.0: the official server for everybody - one tap to join */
async function renderOfficial(k: SvHooks) {
  const box = document.getElementById('sv-off');
  if (!box) return;
  const draw = (on: number | null, max = 40) => {
    box.textContent = '';
    const c = h('div', 'sv-card2 off-srv');
    const info = h('div', 'sv-info');
    const top = h('div', 'sv-top');
    top.append(h('b', '', t('sv.offT')), h('span', 'sv-pill on', t('sv.offTag')));
    info.append(top, h('span', 'dim sv-offd', t('sv.offD')), h('small', 'sv-online', on === null ? t('sv.survival') : `● ${t('sv.offOn', { n: on, m: max })}`));
    const go = h('button', 'btn sv-go sv-big', t('sv.join'));
    go.onclick = () => k.join(OFFICIAL.addr, OFFICIAL.port);
    c.append(info, go); box.append(c);
  };
  if (!box.firstChild) draw(null);
  for (const base of [...(playBase() ? [playBase()] : []), ...apiBases()]) {
    try { const j = await (await fetch(base + '/api/official')).json(); draw(Number(j.online) || 0, Number(j.max_players) || 40); return; } catch { /* next */ }
  }
}
export async function renderServers(k: SvHooks) {
  const rec = document.getElementById('sv-recent')!;
  void renderOfficial(k);
  // recent
  rec.textContent = '';
  const rl = recent();
  if (!rl.filter((x) => x.addr !== OFFICIAL.addr).length) rec.append(h('div', 'sv-empty dim', t('sv.noRecent')));
  for (const r of rl.filter((x) => x.addr !== OFFICIAL.addr)) {
    const c = h('div', 'sv-card2');
    const info = h('div', 'sv-info');
    info.append(h('b', '', r.name), h('span', 'sv-addr', `${r.addr}:${r.port}`), h('small', 'dim', new Date(r.at).toLocaleDateString(getLang(), { day: 'numeric', month: 'short' })));
    const go = h('button', 'btn small sv-go', t('sv.join')); go.onclick = () => k.join(r.addr, r.port);
    const x = h('button', 'sv-x', '✕'); x.title = t('sv.forget'); x.onclick = () => { delRecent(r.addr, r.port); void renderServers(k); };
    c.append(info, go, x); rec.append(c);
  }
}

/** 1.3.2: players on the shared Online Beta server (null = unreachable) */
export async function officialInfo(): Promise<{ online: number; max: number } | null> {
  if (awEnabled()) { const n = await awOnlineCount(); return n === null ? null : { online: n, max: 40 }; }
  for (const base of [...(playBase() ? [playBase()] : []), ...apiBases()]) {
    try { const j = await (await fetch(base + '/api/official')).json(); return { online: Number(j.online) || 0, max: Number(j.max_players) || 40 }; } catch { /* next */ }
  }
  return null;
}
