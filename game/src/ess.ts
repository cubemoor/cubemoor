// Server build "Cubemoor Essentials" (beta 1.0.0): spawn plaza, pretty respawn, chat commands (/gm, /ban, /unban, /spawn...).
// The server enables it after the owner installs the build in the panel and restarts the server.
import { B } from './blocks';
import type { World } from './world';
import { t } from './i18n';

export type Pos = { x: number; y: number; z: number };

/** builds the round spawn plaza around (sx, sz) on the ground; returns where players should appear */
export function buildPlaza(w: World, sx: number, sz: number): Pos {
  const X = Math.floor(sx), Z = Math.floor(sz);
  const fy = w.terrain.height(X, Z);
  const put = (x: number, y: number, z: number, id: number) => { if (!w.setBlock(x, y, z, id)) { w.applyRemote(x, y, z, id); w.onEdit?.(x, y, z, id); } };
  const R = 6.5;
  for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
    const d = Math.hypot(dx, dz);
    if (d > R) continue;
    const x = X + dx, z = Z + dz;
    let id: number = B.STONEBRICK;
    if (d < 1.2) id = B.WOOL + 9; // cyan heart of the spawn
    else if (d < 2.7) id = B.SANDSTONE;
    else if (d > 5.4) id = (dx === 0 || dz === 0) ? B.SANDSTONE : B.BRICK;
    else if ((dx === 0 || dz === 0)) id = B.SANDSTONE; // four paths
    else if (d > 3.6 && d < 4.5) id = B.COBBLE;
    put(x, fy, z, id);
    // foundation down to the ground so the plaza never floats
    const th = w.terrain.height(x, z);
    for (let y = fy - 1; y > th && y > fy - 9; y--) put(x, y, z, B.STONEBRICK);
  }
  // free space above (a bit wider than the plaza so no branches hang over it)
  for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) {
    if (Math.hypot(dx, dz) > R + 1.2) continue;
    for (let y = fy + 1; y <= fy + 11; y++) { if (w.getBlock(X + dx, y, Z + dz) !== 0) put(X + dx, y, Z + dz, B.AIR); }
  }
  // lamp posts on the diagonals
  for (const [dx, dz] of [[4, 4], [-4, 4], [4, -4], [-4, -4]]) {
    put(X + dx, fy + 1, Z + dz, B.STONEBRICK);
    put(X + dx, fy + 2, Z + dz, B.STONEBRICK);
    put(X + dx, fy + 3, Z + dz, B.TORCH);
  }
  return { x: X + 0.5, y: fy + 1, z: Z + 0.5 };
}

/** big centred title with a glow ring (welcome / respawn / mode change) */
export function essFx(title: string, sub: string, kind: 'welcome' | 'respawn' | 'info' = 'info') {
  document.querySelector('.ess-fx')?.remove();
  const el = document.createElement('div');
  el.className = 'ess-fx k-' + kind;
  el.innerHTML = '<div class="ess-flash"></div><div class="ess-ring"></div><div class="ess-box"><h2></h2><p></p></div>';
  el.querySelector('h2')!.textContent = title;
  el.querySelector('p')!.textContent = sub;
  for (let i = 0; i < 18; i++) {
    const s = document.createElement('i');
    s.style.setProperty('--a', `${(i / 18) * 360}deg`);
    s.style.setProperty('--d', `${(i % 3) * 0.08}s`);
    el.appendChild(s);
  }
  document.body.appendChild(el);
  setTimeout(() => el.remove(), kind === 'info' ? 2200 : 3400);
}

/** translates a command reply from the server into chat lines */
export function essText(k: string, a: Record<string, any> = {}): string[] {
  if (k === 'timeSet' || k === 'timeAll') return [t('ess.' + k, { ...a, p: t('ess.ph.' + (a.p === 'night' ? 'night' : 'day')) })];
  if (k === 'help') return a.op ? [t('ess.help'), t('ess.helpOp')] : [t('ess.help')];
  if (k === 'gmSet') return [t(a.on ? 'ess.gmSet' : 'ess.gmSetOff', { n: a.n, mode: t('ess.mode.' + a.m) })];
  if (k === 'banlist') return [Array.isArray(a.l) && a.l.length ? t('ess.banlist', { l: a.l.join(', ') }) : t('ess.banlistEmpty')];
  if (k === 'banned' && a.r) return [`${t('ess.banned', a)} (${a.r})`];
  if (k === 'youBanned' && a.r) return [`${t('ess.youBanned', a)} (${a.r})`];
  return [t('ess.' + k, a)];
}
