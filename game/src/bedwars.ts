// BedWars (beta): HUD (teams / beds), big centre messages, shop. Game rules live on the server (worker/src/bedwars.ts).
import { B } from './blocks';
import { I, type Inventory, itemName } from './items';
import { iconURL } from './icons';
import { t } from './i18n';
import { pix } from './pixicons';

/** pixel clock (emoji / symbol fonts are missing on some PCs and phones) */
const CLOCK_SVG = '<svg viewBox="0 0 9 9" width="18" height="18" shape-rendering="crispEdges" style="vertical-align:-2px"><path fill="#fff" d="M3 0h3v1h1v1h1v1h1v3H8v1H7v1H6v1H3V8H2V7H1V6H0V3h1V2h1V1h1z"/><path fill="#333" d="M3 1h3v1h1v1h1v3H7v1H6v1H3V7H2V6H1V3h1V2h1z"/><path fill="#fff" d="M4 2h1v3h2v1H4z"/></svg>';
export interface BwTeam { i: number; key: string; color: string; wool: number; bed: boolean; pl: { i: string; n: string; a: boolean; e: boolean }[] }
export interface BwState {
  ph: 'room' | 'play' | 'end'; me: number; alive: boolean; elim: boolean; id: string;
  room: { x: number; y: number; z: number }; spawn: { x: number; y: number; z: number }; shop: { x: number; y: number; z: number };
  start: number | null; left?: number | null; loaded: number; total: number; teams: BwTeam[]; win: number;
  /** "Rising lava": lava level, ms to the next rise (null = not rising yet), arena half size, floor level */
  lava?: { y: number; next: number | null; a: number; y0: number };
  /** SkyWars: ms to the chest refill (null = done), build area half size */
  sky?: { refill: number | null; a: number };
  /** Hunger Games: ms since the start, real ms per game hour, ms left on the pedestals, border table [hour, half size], build limit, plaza height */
  hg?: { el: number; hour: number; fz: number; b: [number, number][]; a: number; h0: number };
  /** 1.1.2 Shooter: kills to win, scoreboard [pid, nick, kills, deaths] (best first) */
  sh?: { goal: number; sc: [string, string, number, number][] };
  /** 1.0.8 Pumpkin Night: ms to midnight, released, my candies, survivors / pumpkins left, my catches */
  pn?: { rel: number; on: number; c: number; n: number; p: number; k: number; g?: { p: number; need: number; f: number; e: string[]; car: { x: number; z: number } } };
}

export const teamName = (key: string) => t('bw.team.' + key);

// ---------------------------------------------------------------- shop
type Price = { id: number; n: number };
export interface ShopItem { id: number | 'wool'; n: number; price: Price; armor?: number[]; cat: 'blocks' | 'fight' | 'tools' | 'other' }
const IRON = I.IRON_INGOT, GOLD = I.GOLD_INGOT, DIA = I.DIAMOND;
const tool = (tier: number, kind: number) => I.TOOLS + tier * 4 + kind;
const armorSet = (mat: number) => [0, 1, 2, 3].map((p) => I.ARMOR + mat * 4 + p);
export const SHOP: ShopItem[] = [
  { id: 'wool', n: 16, price: { id: IRON, n: 4 }, cat: 'blocks' },
  { id: B.PLANKS, n: 16, price: { id: GOLD, n: 2 }, cat: 'blocks' },
  { id: B.COBBLE, n: 12, price: { id: IRON, n: 20 }, cat: 'blocks' },
  { id: B.GLASS, n: 8, price: { id: IRON, n: 12 }, cat: 'blocks' },
  { id: B.OBSIDIAN, n: 4, price: { id: DIA, n: 4 }, cat: 'blocks' },
  { id: tool(1, 3), n: 1, price: { id: IRON, n: 10 }, cat: 'fight' },
  { id: tool(2, 3), n: 1, price: { id: GOLD, n: 7 }, cat: 'fight' },
  { id: tool(3, 3), n: 1, price: { id: DIA, n: 4 }, cat: 'fight' },
  { id: I.POWER + 3, n: 1, price: { id: DIA, n: 8 }, cat: 'fight' }, // 9 damage + strong knockback
  { id: I.FIREBALL, n: 1, price: { id: IRON, n: 20 }, cat: 'fight' },
  { id: I.ARMOR + 1 * 4 + 1, n: 1, armor: armorSet(1), price: { id: GOLD, n: 12 }, cat: 'fight' },
  { id: I.ARMOR + 3 * 4 + 1, n: 1, armor: armorSet(3), price: { id: DIA, n: 6 }, cat: 'fight' },
  { id: I.BOW, n: 1, price: { id: GOLD, n: 12 }, cat: 'fight' },
  { id: I.ARROW, n: 8, price: { id: GOLD, n: 2 }, cat: 'fight' },
  { id: tool(1, 0), n: 1, price: { id: IRON, n: 10 }, cat: 'tools' },
  { id: tool(2, 0), n: 1, price: { id: GOLD, n: 3 }, cat: 'tools' },
  { id: tool(3, 0), n: 1, price: { id: GOLD, n: 8 }, cat: 'tools' },
  { id: tool(1, 1), n: 1, price: { id: IRON, n: 10 }, cat: 'tools' },
  { id: tool(2, 1), n: 1, price: { id: GOLD, n: 3 }, cat: 'tools' },
  { id: I.SHEARS, n: 1, price: { id: IRON, n: 20 }, cat: 'tools' }, // wool in an instant
  { id: I.POWER + 0, n: 1, price: { id: DIA, n: 4 }, cat: 'tools' }, // breaks obsidian in ~3 s
  { id: I.POWER + 1, n: 1, price: { id: GOLD, n: 14 }, cat: 'tools' },
  { id: I.STEAK, n: 2, price: { id: IRON, n: 4 }, cat: 'other' },
  { id: I.APPLE, n: 3, price: { id: GOLD, n: 2 }, cat: 'other' },
  { id: B.TNT, n: 1, price: { id: GOLD, n: 4 }, cat: 'other' },
  { id: I.FLINT_STEEL, n: 1, price: { id: IRON, n: 6 }, cat: 'other' },
  { id: I.WATER_BUCKET, n: 1, price: { id: GOLD, n: 3 }, cat: 'other' },
];

function take(inv: Inventory, id: number, n: number) {
  for (let i = 35; i >= 0 && n > 0; i--) {
    const s = inv.slots[i];
    if (!s || s.id !== id) continue;
    const m = Math.min(n, s.count);
    s.count -= m; n -= m;
    if (s.count <= 0) inv.slots[i] = null;
  }
}

export interface ShopOpts { inv: Inventory; wool: number; onChange: () => void; onClose: () => void; toast: (s: string) => void; sound: (k: string) => void }
export function openShop(o: ShopOpts) {
  let el = document.getElementById('bw-shop');
  if (!el) {
    el = document.createElement('div');
    el.id = 'bw-shop';
    el.className = 'screen dim-bg';
    document.body.appendChild(el);
  }
  const root = el;
  let cat: ShopItem['cat'] = 'blocks';
  // the tap / click that opened the shop must not buy whatever card ends up under the finger (was: free glass x16)
  const openedAt = performance.now();
  let armed = false;
  root.onpointerdown = () => { if (performance.now() - openedAt > 150) armed = true; };
  const close = () => { root.classList.add('hidden'); o.onClose(); };
  const render = () => {
    root.replaceChildren();
    const box = document.createElement('div');
    box.className = 'bws-box';
    const head = document.createElement('div');
    head.className = 'bws-head';
    const h = document.createElement('h2'); h.textContent = t('bw.shop');
    const wallet = document.createElement('div'); wallet.className = 'bws-wallet';
    for (const id of [IRON, GOLD, DIA]) {
      const w = document.createElement('span');
      const im = document.createElement('img'); im.src = iconURL(id); im.alt = '';
      w.append(im, String(o.inv.has(id)));
      wallet.append(w);
    }
    const x = document.createElement('button'); x.className = 'btn small bws-x'; x.textContent = 'X'; x.onclick = close;
    head.append(h, wallet, x);
    const tabs = document.createElement('div'); tabs.className = 'bws-tabs';
    for (const c of ['blocks', 'fight', 'tools', 'other'] as const) {
      const b = document.createElement('button'); b.className = 'otab' + (c === cat ? ' on' : '');
      b.textContent = t('bw.cat.' + c);
      b.onclick = () => { cat = c; render(); };
      tabs.append(b);
    }
    const grid = document.createElement('div'); grid.className = 'bws-grid';
    for (const it of SHOP.filter((s) => s.cat === cat)) {
      const id = it.id === 'wool' ? B.WOOL + o.wool : it.id;
      const can = o.inv.has(it.price.id) >= it.price.n;
      const card = document.createElement('button');
      card.className = 'bws-item' + (can ? '' : ' no');
      const im = document.createElement('img'); im.src = iconURL(id); im.alt = '';
      const nm = document.createElement('div'); nm.className = 'nm';
      nm.textContent = (it.armor ? t('bw.armorSet', { name: itemName(id) }) : itemName(id)) + (it.n > 1 ? ` ×${it.n}` : '');
      const pr = document.createElement('div'); pr.className = 'pr';
      const pi = document.createElement('img'); pi.src = iconURL(it.price.id); pi.alt = '';
      pr.append(pi, String(it.price.n));
      card.append(im, nm, pr);
      card.onclick = () => {
        if (!armed || performance.now() - openedAt < 350) return;
        if (o.inv.has(it.price.id) < it.price.n) { o.toast(t('bw.noMoney', { item: itemName(it.price.id) })); return; }
        if (it.armor) {
          take(o.inv, it.price.id, it.price.n);
          it.armor.forEach((a, p) => { o.inv.armor[p] = { id: a, count: 1 }; });
        } else {
          if (o.inv.room(id) < it.n) { o.toast(t('bw.full')); return; }
          take(o.inv, it.price.id, it.price.n);
          // a better sword replaces the wooden one
          if (typeof it.id === 'number' && ((it.id >= I.TOOLS + 4 && it.id < I.TOOLS + 16 && (it.id - I.TOOLS) % 4 === 3) || it.id === I.POWER + 3)) {
            const w = o.inv.slots.findIndex((s) => s && s.id === I.TOOLS + 3);
            if (w >= 0) o.inv.slots[w] = null;
          }
          o.inv.add(id, it.n);
        }
        o.sound('pop');
        o.onChange();
        render();
      };
      grid.append(card);
    }
    box.append(head, tabs, grid);
    root.append(box);
  };
  root.onclick = (e) => { if (e.target === root) close(); };
  render();
  root.classList.remove('hidden');
  return { close, refresh: render, isOpen: () => !root.classList.contains('hidden') };
}

// ---------------------------------------------------------------- HUD
export class BwHud {
  private sb: HTMLElement; private big: HTMLElement; private bigT = 0; private clock: HTMLElement; private clockTxt = '';
  constructor(hud: HTMLElement) {
    this.sb = document.getElementById('bw-sb') ?? document.createElement('div');
    this.sb.id = 'bw-sb';
    this.big = document.getElementById('bw-big') ?? document.createElement('div');
    this.big.id = 'bw-big';
    this.big.classList.add('hidden');
    this.clock = document.getElementById('bw-time') ?? document.createElement('div');
    this.clock.id = 'bw-time';
    this.clock.classList.add('hidden');
    hud.append(this.sb, this.big, this.clock);
  }
  show(on: boolean) { this.sb.classList.toggle('hidden', !on); if (!on) { this.hideBig(); this.time(-1); } }
  /** free text in the clock box (Hunger Games: the time of day) */
  label(txt: string, low = false) {
    if (txt === this.clockTxt) return;
    this.clockTxt = txt;
    this.clock.innerHTML = CLOCK_SVG + ' ';
    this.clock.append(txt);
    this.clock.classList.remove('hidden');
    this.clock.classList.toggle('low', low);
  }
  /** match clock; ms < 0 hides it */
  time(ms: number) {
    if (ms < 0) { this.clock.classList.add('hidden'); this.clockTxt = ''; return; }
    const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60);
    const txt = (h ? `${h}:${String(mm).padStart(2, '0')}` : String(mm)) + `:${String(s % 60).padStart(2, '0')}`;
    if (txt === this.clockTxt) return;
    this.clockTxt = txt;
    this.clock.innerHTML = CLOCK_SVG + ' ' + txt;
    this.clock.classList.remove('hidden');
    this.clock.classList.toggle('low', s <= 60);
  }
  teams(s: BwState) {
    this.sb.replaceChildren();
    if (s.pn) { // Pumpkin Night: survivors / pumpkins left (who is who: the player list)
      for (const [ti, key, ic] of [[12, 'pn.survivors', 'users'], [7, 'pn.pumpkins', 'pumpkin']] as const) {
        const tm = s.teams.find((x) => x.i === ti), g = ti === 7 ? s.pn.g : undefined; // Granny's Forest: who escaped instead of the pumpkins
        const n = g ? g.e.length : tm ? tm.pl.filter((p) => !p.e).length : 0;
        const d = document.createElement('div');
        d.className = 'bwt pnt' + (s.me === ti ? ' me' : '') + (!n && !g ? ' out' : '');
        d.style.setProperty('--tc', g ? '#7dff9a' : ti === 7 ? '#ff8a1a' : '#7fd4ff');
        const q = document.createElement('b'); q.className = 'pnic'; q.innerHTML = pix(g ? 'fly' : ic);
        const nm = document.createElement('span'); nm.textContent = `${t(g ? 'gr.escaped' : key)} ${n}`;
        d.append(q, nm);
        this.sb.append(d);
      }
      return;
    }
    if (s.lava || s.sky || s.hg) { // everyone for themselves: the lava level / players left, then every player
      const lv = document.createElement('div');
      lv.className = 'bwt lvl';
      lv.style.setProperty('--tc', s.lava ? '#ff7a1a' : s.hg ? '#ffc94d' : '#8fd8ff');
      const sq = document.createElement('i'), n = document.createElement('span');
      n.textContent = s.lava ? t('lv.level', { y: s.lava.y }) : t(s.hg ? 'hg.left' : 'sw.left', { n: s.teams.reduce((a, tm) => a + tm.pl.filter((p) => !p.e).length, 0) });
      lv.append(sq, n);
      this.sb.append(lv);
      // Hunger Games (up to 24): me first, then who is still in, at most 6 lines
      let list = s.teams.flatMap((tm) => tm.pl.map((p) => ({ tm, p })));
      let more = 0;
      // 1.0.8: phones have the buttons up there - only the count (players are in the player list)
      const touch = document.body.classList.contains('touch');
      if (s.hg || touch) {
        list.sort((a, b) => Number(b.tm.i === s.me) - Number(a.tm.i === s.me) || Number(a.p.e) - Number(b.p.e));
        const cap = touch ? 1 : 6;
        if (touch) list = [];
        else if (list.length > cap) { more = list.length - (cap - 1); list = list.slice(0, cap - 1); }
      }
      for (const { tm, p } of list) {
        const d = document.createElement('div');
        d.className = 'bwt' + (tm.i === s.me ? ' me' : '') + (p.e ? ' out' : '');
        d.style.setProperty('--tc', tm.color);
        const q = document.createElement('i'), nm = document.createElement('span');
        nm.textContent = p.n;
        d.append(q, nm);
        this.sb.append(d);
      }
      if (more) { const d = document.createElement('div'); d.className = 'bwt out'; const q = document.createElement('i'), nm = document.createElement('span'); nm.textContent = t('hg.more', { n: more }); d.append(q, nm); this.sb.append(d); }
      return;
    }
    for (const tm of s.teams) {
      const d = document.createElement('div');
      const left = tm.pl.filter((p) => !p.e).length;
      d.className = 'bwt' + (tm.i === s.me ? ' me' : '') + (!tm.bed && !left ? ' out' : '');
      d.style.setProperty('--tc', tm.color);
      const sq = document.createElement('i');
      const n = document.createElement('span');
      const nm = document.createElement('em'); nm.textContent = teamName(tm.key);
      n.append(nm, ` ${left}`);
      const bed = document.createElement('b'); bed.className = tm.bed ? 'bed' : 'bed gone';
      bed.innerHTML = tm.bed ? pix('bed') : 'X';
      d.append(sq, n, bed);
      this.sb.append(d);
    }
  }
  /** big centre text; ms = 0 keeps it until replaced */
  say(title: string, sub = '', ms = 2500, color = '#fff') {
    this.big.replaceChildren();
    const a = document.createElement('div'); a.className = 'bt'; a.textContent = title; a.style.color = color;
    const b = document.createElement('div'); b.className = 'bs'; b.textContent = sub;
    this.big.append(a, b);
    this.big.classList.remove('hidden', 'pop'); void this.big.offsetWidth; this.big.classList.add('pop');
    clearTimeout(this.bigT);
    if (ms > 0) this.bigT = window.setTimeout(() => this.big.classList.add('hidden'), ms);
  }
  hideBig() { clearTimeout(this.bigT); this.big.classList.add('hidden'); }
}
