import { iconURL } from './icons';
import { glintHTML } from './glint';
import { maxDurability, type Inventory } from './items';

type Pal = Record<string, string>;
function pixelIcon(rows: string[], pal: Pal, half?: 'left' | 'none'): string {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 9;
  const g = cv.getContext('2d')!;
  rows.forEach((r, y) => {
    for (let x = 0; x < 9; x++) {
      const ch = r[x];
      if (ch === '.') continue;
      let c = pal[ch];
      if (ch === '1' || ch === '2' || ch === 'b') {
        if (half === 'none' || (half === 'left' && x > 4)) c = pal.e;
      }
      g.fillStyle = c;
      g.fillRect(x, y, 1, 1);
    }
  });
  return cv.toDataURL();
}

const HEART = [
  '.00...00.',
  '0210.0110',
  '011111110',
  '011111110',
  '011111110',
  '.0111110.',
  '..01110..',
  '...010...',
  '....0....',
];
const ARMOR = [
  '00.....00',
  '0110.0110',
  '011111110',
  '.0111110.',
  '.0111110.',
  '.0111110.',
  '.0111110.',
  '.0111110.',
  '.0000000.',
];
const BUBBLE = [
  '..00000..',
  '.0111110.',
  '012111110',
  '011111110',
  '011111110',
  '011111110',
  '011111110',
  '.0111110.',
  '..00000..',
];

const FOOD_ICON = [
  '......000',
  '....00110',
  '...011110',
  '..0111120',
  '..0111110',
  '.0b011100',
  '0bb000000',
  '0bb0.....',
  '.00......',
];
const food = { p: { '0': '#2a1608', '1': '#c8742a', '2': '#f2b262', b: '#f0ead0', e: '#3a2a20' }, r: FOOD_ICON };
const heart = { p: { '0': '#000', '1': '#d81818', '2': '#ff9a9a', e: '#3a1010' }, r: HEART };
const armor = { p: { '0': '#000', '1': '#c4c4d0', '2': '#ffffff', e: '#2a2a30' }, r: ARMOR };
const bubble = { p: { '0': '#123a8a', '1': '#8ec2ff', '2': '#ffffff', e: '#8ec2ff' }, r: BUBBLE };

let cache: { h: string[]; a: string[]; b: string; f: string[] } | null = null;
function icons() {
  if (cache) return cache;
  cache = {
    h: [pixelIcon(heart.r, heart.p, 'none'), pixelIcon(heart.r, heart.p, 'left'), pixelIcon(heart.r, heart.p)],
    a: [pixelIcon(armor.r, armor.p, 'none'), pixelIcon(armor.r, armor.p, 'left'), pixelIcon(armor.r, armor.p)],
    b: pixelIcon(bubble.r, bubble.p),
    f: [pixelIcon(food.r, food.p, 'none'), pixelIcon(food.r, food.p, 'left'), pixelIcon(food.r, food.p)],
  };
  return cache;
}

export class Hud {
  private hearts = document.getElementById('hearts')!;
  private armor = document.getElementById('armorbar')!;
  private bubbles = document.getElementById('bubbles')!;
  private foodEl = document.getElementById('food')!;
  private kF = '';
  private kH = '';
  private kA = '';
  private kB = '';

  private row(el: HTMLElement, set: string[], value: number) {
    let h = '';
    for (let i = 0; i < 10; i++) {
      const v = value - i * 2;
      h += `<img src="${set[v >= 2 ? 2 : v === 1 ? 1 : 0]}">`;
    }
    el.innerHTML = h;
  }

  setHealth(hp: number) {
    const k = `${hp}`;
    if (k === this.kH) return;
    this.kH = k;
    this.row(this.hearts, icons().h, Math.max(0, Math.ceil(hp)));
    this.hearts.classList.toggle('low', hp <= 6);
  }
  setFood(f: number) {
    const k = `${f}`;
    if (k === this.kF) return;
    this.kF = k;
    this.row(this.foodEl, icons().f, Math.max(0, Math.ceil(f)));
    this.foodEl.classList.toggle('low', f <= 6);
  }
  setArmor(points: number) {
    const k = `${points}`;
    if (k === this.kA) return;
    this.kA = k;
    if (points <= 0) { this.armor.innerHTML = ''; return; }
    this.row(this.armor, icons().a, points);
  }
  /** air in seconds (15 = full) */
  setAir(air: number) {
    const n = air >= 15 ? 0 : Math.max(0, Math.ceil(air / 1.5));
    const k = `${n}`;
    if (k === this.kB) return;
    this.kB = k;
    this.bubbles.innerHTML = `<img src="${icons().b}">`.repeat(n);
  }
}

export function buildHotbar(el: HTMLElement, inv: Inventory, sel: number, showCount: boolean) {
  let h = '';
  for (let i = 0; i < 9; i++) {
    const st = inv.slots[i];
    let dur = '';
    if (st?.dmg) {
      const max = maxDurability(st.id);
      if (max) { const r = Math.max(0, 1 - st.dmg / max); dur = `<div class="dur"><i style="width:${(r * 100).toFixed(0)}%;background:hsl(${(r * 120).toFixed(0)},90%,45%)"></i></div>`; }
    }
    h += `<div class="slot${i === sel ? ' sel' : ''}">${st ? `<img src="${iconURL(st.id)}" />${glintHTML(st.id)}` : ''}${st && st.count > 1 && showCount ? `<b>${st.count}</b>` : ''}${dur}</div>`;
  }
  el.innerHTML = h;
}
