/**
 * 1.1.2 Payment terminal ("Касса", official server): a block a player puts up to sell things for murites.
 * The owner sets the price, a line about what is sold and up to 6 stacks of goods. Anybody else walks up, pays -
 * the server moves the murites from account to account for real and hands out one item of the chosen goods.
 */
import { t } from './i18n';
import { iconURL } from './icons';
import { itemName, type Stack } from './items';

export interface TermTile { type: 'term'; o?: number; on?: string; p: number; ds: string; it: (Stack | null)[] }
export interface TermHooks {
  /** the stack in the hand (taken out of the inventory) or null */
  takeHeld(): Stack | null;
  /** put a stack back into the inventory (or drop it) */
  give(s: Stack): void;
  /** save the owner's settings (the tile) */
  save(d: TermTile): void;
  /** buyer: pay for goods slot i (-1 = just pay) */
  buy(i: number): void;
  /** the window was closed */
  closed(): void;
  balance(): number | null;
}

let box: HTMLElement | null = null;
let hk: TermHooks | null = null;
let cur: TermTile | null = null;
let owner = false;
let busy = false;
const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
export const termOpen = () => !!box;
export function emptyTerm(): TermTile { return { type: 'term', p: 10, ds: '', it: [null, null, null, null, null, null] }; }

function slotEl(s: Stack | null) {
  const d = h('div', 'tm-slot' + (s ? '' : ' empty'));
  if (s) {
    const im = h('img'); im.src = iconURL(s.id); im.alt = ''; d.append(im);
    if (s.count > 1) d.append(h('b', '', String(s.count)));
    d.title = itemName(s.id);
  }
  return d;
}
function render() {
  if (!box || !cur || !hk) return;
  const card = box.querySelector('.tm-card')!;
  card.textContent = '';
  const x = h('button', 'tm-x'); x.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'; x.onclick = () => closeTerminal();
  const head = h('div', 'tm-head');
  head.append(h('span', 'tm-ic', '🏧'), h('b', '', owner ? t('tm.setup') : t('tm.of', { n: cur.on ?? '?' })));
  card.append(x, head);
  if (owner) {
    const f = h('div', 'tm-form');
    const lp = h('label', '', t('tm.price'));
    const pi = h('input') as HTMLInputElement; pi.type = 'number'; pi.min = '1'; pi.max = '10000'; pi.value = String(cur.p);
    pi.oninput = () => { cur!.p = Math.max(1, Math.min(10000, Math.trunc(Number(pi.value) || 1))); };
    lp.append(pi);
    const ld = h('label', '', t('tm.what'));
    const di = h('input') as HTMLInputElement; di.maxLength = 40; di.placeholder = t('tm.whatPh'); di.value = cur.ds;
    di.oninput = () => { cur!.ds = di.value.slice(0, 40); };
    ld.append(di);
    f.append(lp, ld);
    card.append(f, h('div', 'tm-sub', t('tm.goods')));
    const g = h('div', 'tm-goods');
    cur.it.forEach((s, i) => {
      const w = h('div', 'tm-cell');
      w.append(slotEl(s));
      if (s) { const b = h('button', 'tm-sm', t('tm.take')); b.onclick = () => { hk!.give(s); cur!.it[i] = null; render(); }; w.append(b); }
      g.append(w);
    });
    card.append(g);
    const put = h('button', 'tm-btn', '⬇ ' + t('tm.put'));
    put.onclick = () => {
      const s = hk!.takeHeld();
      if (!s) { flash(t('tm.handEmpty')); return; }
      const same = cur!.it.findIndex((x) => x && x.id === s.id && x.dmg === s.dmg && x.count + s.count <= 64);
      const free = cur!.it.findIndex((x) => !x);
      if (same >= 0) cur!.it[same]!.count += s.count;
      else if (free >= 0) cur!.it[free] = s;
      else { hk!.give(s); flash(t('tm.full')); return; }
      render();
    };
    const save = h('button', 'tm-btn pri', '✔ ' + t('tm.save'));
    save.onclick = () => closeTerminal();
    card.append(h('div', 'tm-row', undefined), h('p', 'tm-note', t('tm.ownNote')));
    card.querySelector('.tm-row')!.append(put, save);
  } else {
    if (cur.ds) card.append(h('div', 'tm-ds', cur.ds));
    const pr = h('div', 'tm-price'); pr.append(h('span', '', '💎'), h('b', '', String(cur.p)), h('span', '', t('tm.mur'))); card.append(pr);
    const bal = hk.balance();
    if (bal !== null) card.append(h('div', 'tm-bal', t('tm.bal', { n: bal })));
    const goods = cur.it.map((s, i) => [s, i] as const).filter(([s]) => s);
    if (goods.length) {
      card.append(h('div', 'tm-sub', t('tm.pick')));
      const g = h('div', 'tm-goods buy');
      for (const [s, i] of goods) {
        const w = h('div', 'tm-cell');
        w.append(slotEl(s), h('span', 'tm-nm', itemName(s!.id)));
        const b = h('button', 'tm-btn pri', t('tm.buy', { n: cur.p }));
        b.disabled = busy;
        b.onclick = () => { if (busy) return; busy = true; render(); hk!.buy(i); };
        w.append(b); g.append(w);
      }
      card.append(g);
    } else {
      const b = h('button', 'tm-btn pri big', '💸 ' + t('tm.pay', { n: cur.p }));
      b.disabled = busy;
      b.onclick = () => { if (busy) return; busy = true; render(); hk!.buy(-1); };
      card.append(b);
    }
    card.append(h('p', 'tm-note', t('tm.buyNote', { n: cur.on ?? '?' })));
  }
  card.append(h('div', 'tm-flash hidden'));
}
function flash(s: string) {
  const f = box?.querySelector<HTMLElement>('.tm-flash');
  if (!f) return;
  f.textContent = s; f.classList.remove('hidden');
  clearTimeout(Number(f.dataset.t)); f.dataset.t = String(window.setTimeout(() => f.classList.add('hidden'), 2600));
}
export function openTerminal(tile: TermTile, isOwner: boolean, hooks: TermHooks) {
  closeTerminal(true);
  hk = hooks; owner = isOwner; busy = false;
  cur = { type: 'term', o: tile.o, on: tile.on, p: Math.max(1, Math.trunc(tile.p) || 10), ds: String(tile.ds ?? ''), it: Array.from({ length: 6 }, (_, i) => (tile.it?.[i] ? { ...tile.it[i]! } : null)) };
  box = h('div'); box.id = 'term';
  box.append(h('div', 'tm-card'));
  box.addEventListener('pointerdown', (e) => { if (e.target === box) closeTerminal(); });
  const stop = (e: KeyboardEvent) => { if (!box) return; if (e.key === 'Escape' && e.type === 'keydown') { e.preventDefault(); closeTerminal(); } e.stopPropagation(); };
  box.addEventListener('keydown', stop); box.addEventListener('keyup', stop);
  document.body.append(box);
  window.addEventListener('keydown', escCap, true);
  render();
}
function escCap(e: KeyboardEvent) { if (box && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeTerminal(); } }
/** the server answered a purchase */
export function termResult(ok: boolean, msg: string) { busy = false; render(); flash(msg); void ok; }
/** the tile changed (somebody bought the last one / the owner restocked) */
export function termUpdate(tile: TermTile) { if (!cur || owner) return; cur.it = Array.from({ length: 6 }, (_, i) => (tile.it?.[i] ? { ...tile.it[i]! } : null)); cur.p = tile.p; cur.ds = tile.ds; render(); }
export function closeTerminal(silent = false) {
  if (!box) return;
  // the owner closed without saving: goods put in stay in the terminal only when saved - give them back
  box.remove(); box = null;
  window.removeEventListener('keydown', escCap, true);
  const k = hk, c = cur, own = owner; hk = null; cur = null;
  if (own && c && k) k.save(c); // the owner's goods / price are kept whatever way the window is closed
  if (!silent) k?.closed();
}
