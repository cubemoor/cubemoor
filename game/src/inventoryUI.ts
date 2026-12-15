import { t } from './i18n';
import { isTouch } from './touch';
import { CharView } from './charview';
import { myCos } from './shop';
import { iconURL } from './icons';
import { glintHTML } from './glint';
import {
  I, Inventory, armorInfo, fuelTime, itemName, maxDurability, maxStack, matchRecipe, smeltResult, recipeList, cellMatches, type Recipe, type Slot, type Stack,
} from './items';

export interface FurnaceState { slots: Slot[]; burn: number; burnMax: number; cook: number }
export type Container =
  | { kind: 'inv' }
  | { kind: 'table' }
  | { kind: 'furnace'; f: FurnaceState }
  | { kind: 'chest'; slots: Slot[] };

interface Opts {
  creative: () => boolean;
  palette: () => number[];
  onChange: () => void;
  dropItem: (s: Stack) => void;
  onClose?: () => void;
  /** 1.0.9: items that can't be crafted right now (BedWars / SkyWars: the crafting table) */
  noCraft?: () => number[];
}

export const SMELT_TIME = 10;
const px = (v: number) => `calc(var(--u) * ${v})`;
const ROWS = 5;

/** Original Beta-style GUIs: player inventory (with live character), crafting table, furnace, chest, creative palette. */
export class InventoryUI {
  cursor: Slot = null;
  cont: Container = { kind: 'inv' };
  craft: Slot[] = [null, null, null, null];
  private root: HTMLElement;
  private tip: HTMLElement;
  private cursorEl: HTMLElement;
  private tools: HTMLElement | null = null;
  private tShift = false;
  private tRight = false;
  private mx = 0;
  private my = 0;
  private hoverKey: string | null = null;
  private palRow = 0;
  private bookTop=0;
  private maxRow(){return Math.max(0,Math.ceil(this.o.palette().length/9)-ROWS);}
  private goRow(row:number){
    const next=Math.max(0,Math.min(this.maxRow(),row));
    if(this.palRow===next)return;
    this.palRow=next;this.render();
  }
  private u = 3;
  private sig = '';
  /** creative mode: 'pal' = item palette, 'inv' = the normal survival inventory (armor, crafting, all 36 slots) */
  private creativeTab: 'pal' | 'inv' = 'pal';
  readonly view = new CharView();
  isOpen = false;

  constructor(root: HTMLElement, private inv: Inventory, private o: Opts) {
    this.root = root;
    this.tip = document.createElement('div');
    this.tip.id = 'tip';
    this.cursorEl = document.createElement('div');
    this.cursorEl.id = 'cursor-item';
    document.body.append(this.tip, this.cursorEl);
    root.addEventListener('mousedown', (e) => {
      const had = !!this.cursor;
      const pk = had && !e.shiftKey && (e.button === 0 || e.button === 2) ? this.paintKey(e.target) : null;
      if (pk) { this.paint = { keys: [pk], right: e.button === 2 }; this.markPaint(); return; } // decided on mouse up
      this.onDown(e);
      const el = (e.target as HTMLElement | null)?.closest?.('[data-k]') as HTMLElement | null;
      this.dragFrom = !had && this.cursor && el && e.button === 0 && !e.shiftKey ? { k: el.dataset.k!, x: e.clientX, y: e.clientY } : null;
    });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    // Keep capture on the persistent screen: palette rows are replaced while scrolling.
    let gesture: {id:number; bar:DOMRect|null; x:number; y:number; angle:number; grab:number; thumb:number}|null=null;
    const moveBar=(y:number)=>{
      if(!gesture?.bar)return;
      const {bar,thumb,grab}=gesture;
      this.goRow(Math.round((y-bar.top-grab)*this.maxRow()/Math.max(1,bar.height-thumb)));
    };
    window.addEventListener('blur',()=>{gesture=null;root.classList.remove('spinning');});
    root.addEventListener('pointerdown', e=>{
      const node=e.target as HTMLElement;
      const bar=node.closest('.sbar'), avatar=node.closest('#previewHolder');
      if(!bar && !avatar || e.button!==0)return;
      e.preventDefault();e.stopImmediatePropagation(); if(gesture)return;
      const rect=bar?.getBoundingClientRect()??null;
      const knob=bar?.querySelector('i')?.getBoundingClientRect();
      gesture={id:e.pointerId,bar:rect,x:e.clientX,y:e.clientY,angle:this.view.spin,grab:knob && e.clientY>=knob.top && e.clientY<=knob.bottom?e.clientY-knob.top:(knob?.height??0)/2,thumb:knob?.height??0};
      root.setPointerCapture(e.pointerId);
      if(bar)moveBar(e.clientY);
      else root.classList.add('spinning');
    },true);
    root.addEventListener('pointermove',e=>{
      if(!gesture||gesture.id!==e.pointerId)return;
      e.stopImmediatePropagation();
      if(gesture.bar)moveBar(e.clientY);
      else this.view.spin=gesture.angle+(e.clientX-gesture.x)*Math.PI/(36*this.u);
    },true);
    const finish=(e:PointerEvent)=>{
      if(gesture?.id!==e.pointerId)return;
      gesture=null;root.classList.remove('spinning');e.stopImmediatePropagation();
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)root.addEventListener(type,finish,true);
    root.addEventListener('mousedown',e=>{if(gesture||(e.target as HTMLElement).closest('.sbar,#previewHolder'))e.stopImmediatePropagation();},true);
    let pixels=0,lastWheel=0;
    root.addEventListener('wheel',e=>{
      if(e.ctrlKey||!e.deltaY)return;
      const node=e.target as HTMLElement, delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?240:1);
      if(node.closest('#previewHolder'))this.view.spin+=Math.sign(delta)*Math.min(0.45,Math.abs(delta)/200);
      else if(this.isCreativePal()){
        const now=performance.now();if(now-lastWheel>220||pixels*delta<0)pixels=0;lastWheel=now;
        pixels+=Math.max(-54,Math.min(54,delta));
        const rows=Math.trunc(pixels/40);pixels-=rows*40;if(rows)this.goRow(this.palRow+rows);
      }else{
        const list=root.querySelector<HTMLElement>('.rb-g');if(!list)return;
        list.scrollTop+=delta;this.bookTop=list.scrollTop;
      }
      e.preventDefault();e.stopPropagation();
    },{passive:false});
    window.addEventListener('keydown',e=>{
      if(!this.isOpen||e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLInputElement)return;
      const k=e.code;
      if(!['PageUp','PageDown','Home','End','ArrowUp','ArrowDown'].includes(k))return;
      const dir=k==='Home'?-10000:k==='End'?10000:k.endsWith('Up')?-1:1;
      if(this.isCreativePal())this.goRow(this.palRow+dir*(k.startsWith('Page')?ROWS:1));
      else {const list=root.querySelector<HTMLElement>('.rb-g');if(list)list.scrollTop+=dir*(k.startsWith('Page')?list.clientHeight:52);}
      e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      this.mx = e.clientX; this.my = e.clientY;
      this.moveFloating();
      if (this.paint) this.paintOver(document.elementFromPoint(e.clientX, e.clientY));
    });
    window.addEventListener('mouseup', () => {
      const pt = this.paint; this.paint = null;
      if (!pt || !this.isOpen) return;
      if (pt.keys.length > 1) this.spread(pt.keys, pt.right);
      else { const el = this.root.querySelector(`[data-k="${pt.keys[0]}"]`); this.onDown({ target: el, button: pt.right ? 2 : 0, shiftKey: false }); }
    });
    // drag & drop (1.0.4): press on a slot, move, release over another slot = put the stack there
    window.addEventListener('mouseup', (e) => {
      const d = this.dragFrom; this.dragFrom = null;
      if (!d || !this.isOpen || !this.cursor || e.button !== 0) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
      const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest?.('[data-k]') as HTMLElement | null;
      if (el && el.dataset.k !== d.k && this.root.contains(el)) this.onDown({ target: el, button: 0, shiftKey: false });
    });
    this.initTouch();
    window.addEventListener('resize', () => { this.fit(); if (this.isOpen) this.render(); });
    this.fit();
  }

  private fit() {
    const w=innerWidth,h=innerHeight, touch=isTouch(), vertical=touch && h>=w;
    const pal=this.isCreativePal(), book=!!this.craftSize()&&!pal;
    const tabs=this.cont.kind==='inv'&&this.o.creative();
    const tools=touch&&!vertical?202:0;
    const roomW=w-14-tools-(book&&!vertical?(touch?122:178):0);
    const roomH=h-12-(tabs?46:0)-(vertical?80+(book?142:0):0);
    this.u=Math.max(0.85,Math.min(4,Math.floor(20*Math.min(roomW/(pal?197:178),roomH/(pal?142:168)))/20));
    document.documentElement.style.setProperty('--u', `${this.u}px`);
    this.view.setSize(49 * this.u, 70 * this.u);
  }

  private isCreativePal() { return this.cont.kind === 'inv' && this.o.creative() && this.creativeTab === 'pal'; }
  private craftSize() { return this.cont.kind === 'table' ? 3 : this.cont.kind === 'inv' ? 2 : 0; }
  private contSlots(): Slot[] { return this.cont.kind === 'furnace' ? this.cont.f.slots : this.cont.kind === 'chest' ? this.cont.slots : []; }
  private recipe(): Stack | null {
    const n = this.craftSize();
    if (!n) return null;
    const r = matchRecipe(this.craft, n);
    if (r && this.o.noCraft?.().includes(r.id)) return null;
    return r ? { id: r.id, count: r.count } : null;
  }

  // ---- slot access
  private get(k: string): Slot {
    const [t, i] = k.split(':');
    if (t === 'inv') return this.inv.slots[+i];
    if (t === 'armor') return this.inv.armor[+i];
    if (t === 'craft') return this.craft[+i];
    if (t === 'cont') return this.contSlots()[+i] ?? null;
    if (t === 'out') return this.recipe();
    return null;
  }
  private set(k: string, s: Slot) {
    const [t, i] = k.split(':');
    if (t === 'inv') this.inv.slots[+i] = s;
    else if (t === 'armor') this.inv.armor[+i] = s;
    else if (t === 'craft') this.craft[+i] = s;
    else if (t === 'cont') this.contSlots()[+i] = s;
  }
  private takeOnly(k: string) {
    return k === 'out' || (this.cont.kind === 'furnace' && k === 'cont:2');
  }
  private accepts(k: string, s: Stack): boolean {
    if (this.takeOnly(k)) return false;
    if (k.startsWith('armor:')) return armorInfo(s.id)?.piece === +k.slice(6);
    return true;
  }

  private takeCraftIngredients() {
    for (let i = 0; i < this.craft.length; i++) {
      const s = this.craft[i];
      if (s && --s.count <= 0) this.craft[i] = null;
    }
  }

  // ---- interaction
  /** slot where a mouse drag started (with the stack picked up there) */
  private dragFrom: { k: string; x: number; y: number } | null = null;
  private onDown(e: { target: EventTarget | null; button: number; shiftKey: boolean; mouse?: boolean }) {
    const tgt = e.target as HTMLElement | null;
    const rb = tgt?.closest?.('[data-r]') as HTMLElement | null;
    if (rb) { this.pickRecipe(+rb.dataset.r!, e.shiftKey || this.tShift); if (this.tShift) this.setTool('quick', false); return; }
    if (tgt?.closest?.('.rbook')) return;
    const tab = tgt?.closest?.('[data-tab]') as HTMLElement | null;
    if (tab) { this.creativeTab = tab.dataset.tab === 'inv' ? 'inv' : 'pal'; this.open(this.cont, true); return; }
    const el = tgt?.closest?.('[data-k]') as HTMLElement | null;
    const right = e.button === 2;
    if (!el) {
      // click outside the window: throw the held stack away (one item with the right button), like Minecraft
      if (this.cursor && !tgt?.closest?.('.gui')) {
        if (this.o.creative()) this.cursor = null;
        else if (right) {
          this.o.dropItem({ ...this.cursor, count: 1 });
          if (--this.cursor.count <= 0) this.cursor = null;
        } else { this.o.dropItem(this.cursor); this.cursor = null; }
        this.changed();
      }
      return;
    }
    const k = el.dataset.k!;
    if (k.startsWith('pal:')) return this.clickPalette(+k.slice(4), right, e.shiftKey);
    if (this.isCreativePal() && k.startsWith('inv:')) return this.clickCreativeSlot(k, right, e.shiftKey);
    if (e.shiftKey && !right) this.shiftClick(k);
    else this.click(k, right);
    this.changed();
  }

  private clickPalette(id: number, right: boolean, shift: boolean) {
    if (shift) { this.inv.add(id, maxStack(id)); }
    else if (this.cursor && this.cursor.id === id) {
      if (right) this.cursor.count = Math.min(maxStack(id), this.cursor.count + 1);
      else this.cursor = null; // putting an item back into the palette deletes it
    } else this.cursor = { id, count: right ? 1 : maxStack(id) }; // holding something else: take the new item right away
    this.changed();
  }
  /** hotbar row under the creative palette: works like normal slots, and the held stack is let go after placing it */
  private clickCreativeSlot(k: string, right: boolean, shift = false) {
    const s = this.get(k);
    if (shift) { this.set(k, null); this.changed(); return; }
    const cur = this.cursor;
    if (cur) {
      if (right) {
        if (!s) this.set(k, { id: cur.id, count: 1 });
        else if (s.id === cur.id && s.count < maxStack(s.id)) s.count++;
        else { this.set(k, { ...cur }); this.cursor = null; }
      } else if (s && s.id === cur.id && maxStack(s.id) > 1) { s.count = maxStack(s.id); this.cursor = null; }
      else { this.set(k, { ...cur }); this.cursor = s ? { ...s } : null; }
    } else if (s) {
      if (right) { const n = Math.ceil(s.count / 2); this.cursor = { ...s, count: n }; s.count -= n; if (s.count <= 0) this.set(k, null); }
      else { this.cursor = { ...s }; this.set(k, null); }
    }
    this.changed();
  }

  private click(k: string, right: boolean) {
    const s = this.get(k);
    if (this.takeOnly(k)) {
      if (!s) return;
      if (!this.cursor) this.cursor = { ...s };
      else if (this.cursor.id === s.id && this.cursor.count + s.count <= maxStack(s.id)) this.cursor.count += s.count;
      else return;
      if (k === 'out') this.takeCraftIngredients(); else this.set(k, null);
      return;
    }
    const cur = this.cursor;
    if (!right) {
      if (!cur) { this.cursor = s; this.set(k, null); }
      else if (!this.accepts(k, cur)) return;
      else if (!s) { this.set(k, cur); this.cursor = null; }
      else if (s.id === cur.id && maxStack(s.id) > 1) {
        const m = Math.min(maxStack(s.id) - s.count, cur.count);
        s.count += m; cur.count -= m;
        if (cur.count <= 0) this.cursor = null;
      } else { this.set(k, cur); this.cursor = s; }
    } else {
      if (!cur) {
        if (s) {
          const n = Math.ceil(s.count / 2);
          this.cursor = { id: s.id, count: n, ...(s.dmg ? { dmg: s.dmg } : {}) };
          s.count -= n;
          if (s.count <= 0) this.set(k, null);
        }
      } else if (!this.accepts(k, cur)) return;
      else if (!s) {
        this.set(k, { id: cur.id, count: 1, ...(cur.dmg ? { dmg: cur.dmg } : {}) });
        if (--cur.count <= 0) this.cursor = null;
      } else if (s.id === cur.id && s.count < maxStack(s.id) && maxStack(s.id) > 1) {
        s.count++;
        if (--cur.count <= 0) this.cursor = null;
      } else { this.set(k, cur); this.cursor = s; }
    }
  }

  private moveInto(list: Slot[], stack: Stack, from: number, to: number): number {
    const max = maxStack(stack.id);
    if (max > 1)
      for (let i = from; i < to && stack.count > 0; i++) {
        const s = list[i];
        if (s && s.id === stack.id && s.count < max) {
          const m = Math.min(max - s.count, stack.count);
          s.count += m; stack.count -= m;
        }
      }
    for (let i = from; i < to && stack.count > 0; i++) {
      if (!list[i]) { list[i] = { id: stack.id, count: stack.count, ...(stack.dmg ? { dmg: stack.dmg } : {}) }; stack.count = 0; }
    }
    return stack.count;
  }

  // ---- spreading a held stack over several slots (drag with the item, like Minecraft)
  private paint: { keys: string[]; right: boolean } | null = null;
  /** slot key under the pointer where the held stack could go */
  private paintKey(target: EventTarget | null): string | null {
    const el = (target as HTMLElement | null)?.closest?.('[data-k]') as HTMLElement | null;
    const k = el?.dataset.k;
    if (!k || !this.root.contains(el) || k.startsWith('pal:') || this.takeOnly(k) || !this.cursor) return null;
    if (this.isCreativePal() && !k.startsWith('inv:')) return null;
    if (!this.accepts(k, this.cursor)) return null;
    const s = this.get(k);
    return !s || (s.id === this.cursor.id && s.count < maxStack(s.id)) ? k : null;
  }
  private paintOver(el: Element | null) {
    const pt = this.paint; if (!pt) return;
    const k = this.paintKey(el);
    if (k && !pt.keys.includes(k) && pt.keys.length < (this.cursor?.count ?? 0) + (pt.right ? 0 : 0)) { pt.keys.push(k); this.markPaint(); }
  }
  private markPaint() {
    this.root.querySelectorAll('.gs.paint').forEach((e) => e.classList.remove('paint'));
    for (const k of this.paint?.keys ?? []) this.root.querySelector(`[data-k="${k}"]`)?.classList.add('paint');
  }
  /** left: the stack is split evenly, right: one item per slot */
  private spread(keys: string[], right: boolean) {
    const cur = this.cursor; if (!cur) return;
    const n = keys.length;
    const each = right ? 1 : Math.max(1, Math.floor(cur.count / n));
    for (const k of keys) {
      if (cur.count <= 0) break;
      const s = this.get(k);
      const room = s ? maxStack(cur.id) - s.count : maxStack(cur.id);
      const m = Math.min(each, room, cur.count);
      if (m <= 0) continue;
      if (s) s.count += m; else this.set(k, { id: cur.id, count: m, ...(cur.dmg ? { dmg: cur.dmg } : {}) });
      if (!this.o.creative() || !this.isCreativePal()) cur.count -= m;
    }
    if (cur.count <= 0) this.cursor = null;
    this.changed();
  }

  // ---- recipe book: tap a recipe and the grid is filled from the inventory
  private recipes(): Recipe[] {
    const n = this.craftSize();
    const no = this.o.noCraft?.() ?? [];
    return recipeList().filter((r) => r.w <= n && r.h <= n && (!r.shapeless || r.cells.length <= n * n) && !no.includes(r.out.id));
  }
  /** grid cell index for every recipe cell (null cells skipped) */
  private layout(r: Recipe): { gi: number; key: string }[] {
    const n = this.craftSize();
    const out: { gi: number; key: string }[] = [];
    if (r.shapeless) r.cells.forEach((c, i) => out.push({ gi: i, key: c! }));
    else for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const c = r.cells[y * r.w + x]; if (c !== null) out.push({ gi: y * n + x, key: c }); }
    return out;
  }
  /** items I own (inventory + grid), by id */
  private haveCounts(): Map<number, number> {
    const m = new Map<number, number>();
    for (const s of [...this.inv.slots.slice(0, 36), ...this.craft]) if (s && !s.dmg) m.set(s.id, (m.get(s.id) ?? 0) + s.count);
    return m;
  }
  private canMake(r: Recipe, have = this.haveCounts()): boolean {
    if (this.o.creative()) return true;
    const h = new Map(have);
    for (const c of this.layout(r)) {
      let id = -1;
      for (const [i, n] of h) if (n > 0 && cellMatches(i, c.key)) { id = i; break; }
      if (id < 0) return false;
      h.set(id, h.get(id)! - 1);
    }
    return true;
  }
  /** representative item for a recipe cell (creative mode, icons) */
  private anyFor(key: string): number {
    if (!key.startsWith('#')) return +key;
    for (let i = 1; i < 2000; i++) if (cellMatches(i, key)) return i;
    return 0;
  }
  private takeFromInv(key: string, prefer: number): number {
    const sl = this.inv.slots;
    let best = -1;
    for (let i = 0; i < 36; i++) { const s = sl[i]; if (s && !s.dmg && cellMatches(s.id, key) && (prefer < 0 || s.id === prefer)) { best = i; break; } }
    if (best < 0) return -1;
    const s = sl[best]!; const id = s.id;
    if (--s.count <= 0) sl[best] = null;
    return id;
  }
  ghost: Recipe | null = null;
  private pickRecipe(ri: number, many: boolean) {
    const r = this.recipes()[ri];
    if (!r) return;
    const lay = this.layout(r);
    const creative = this.o.creative();
    // grid holds something else: give it back first
    const fits = lay.every((c) => { const s = this.craft[c.gi]; return !s || cellMatches(s.id, c.key); }) &&
      this.craft.every((s, i) => !s || lay.some((c) => c.gi === i));
    if (!fits) { for (let i = 0; i < this.craft.length; i++) { const s = this.craft[i]; if (s) { this.giveBack(s); this.craft[i] = null; } } }
    if (!creative && !this.canMake(r)) { this.ghost = r; this.render(); return; } // show where the items go
    this.ghost = null;
    let sets = 0;
    const max = many ? 64 : 1;
    while (sets < max) {
      // all cells must have room and an ingredient
      if (lay.some((c) => { const s = this.craft[c.gi]; return s && s.count >= maxStack(s.id); })) break;
      if (!creative) {
        const h = this.haveCounts();
        for (const s of this.craft) if (s) h.set(s.id, (h.get(s.id) ?? 0) - s.count); // only the inventory counts now
        let ok = true;
        const need = new Map<number, number>();
        for (const c of lay) {
          const s = this.craft[c.gi];
          let id = -1;
          if (s) id = (h.get(s.id) ?? 0) - (need.get(s.id) ?? 0) > 0 ? s.id : -1;
          else for (const [i, n] of h) if (n - (need.get(i) ?? 0) > 0 && cellMatches(i, c.key)) { id = i; break; }
          if (id < 0) { ok = false; break; }
          need.set(id, (need.get(id) ?? 0) + 1);
        }
        if (!ok) break;
      }
      for (const c of lay) {
        const s = this.craft[c.gi];
        if (creative) { if (s) s.count++; else this.craft[c.gi] = { id: this.anyFor(c.key), count: 1 }; continue; }
        const id = this.takeFromInv(c.key, s ? s.id : -1);
        if (id < 0) continue;
        if (s) s.count++; else this.craft[c.gi] = { id, count: 1 };
      }
      sets++;
    }
    this.changed();
  }
  private bookHTML(): string {
    const list = this.recipes();
    const have = this.haveCounts();
    const items = list.map((r, i) => ({ r, i, ok: this.canMake(r, have) }));
    items.sort((a, b) => Number(b.ok) - Number(a.ok));
    let h = `<div class="rbook"><div class="rb-t">${t('inv.recipes')}</div><div class="rb-g">`;
    for (const it of items) {
      const cnt = it.r.out.count > 1 ? `<b>${it.r.out.count}</b>` : '';
      h += `<button class="rb${it.ok ? '' : ' no'}${this.ghost === it.r ? ' sel' : ''}" data-r="${it.i}" title="${itemName(it.r.out.id)}"><img src="${iconURL(it.r.out.id)}">${cnt}</button>`;
    }
    return h + `</div></div>`;
  }

  private shiftClick(k: string) {
    const s = this.get(k);
    if (!s) return;
    const inv = this.inv.slots;
    if (k === 'out') {
      let guard = 64;
      while (guard-- > 0) {
        const r = this.recipe();
        if (!r) break;
        if (this.inv.room(r.id) < r.count) break; // 1.3.2: never half-insert the result (it duplicated items)
        if (this.moveInto(inv, r, 0, 36) > 0) break;
        this.takeCraftIngredients();
      }
      return;
    }
    const stack = { ...s };
    let left: number;
    if (k.startsWith('inv:')) {
      const idx = +k.slice(4);
      const c = this.cont;
      if (c.kind === 'chest') left = this.moveInto(c.slots, stack, 0, 27);
      else if (c.kind === 'furnace') {
        const t = smeltResult(s.id) ? 0 : fuelTime(s.id) > 0 ? 1 : -1;
        left = t < 0 ? stack.count : this.moveInto(c.f.slots, stack, t, t + 1);
        if (t < 0) left = idx >= 9 ? this.moveInto(inv, stack, 0, 9) : this.moveInto(inv, stack, 9, 36);
      } else {
        const ai = armorInfo(s.id);
        if (c.kind === 'inv' && ai && !this.inv.armor[ai.piece]) left = this.moveInto(this.inv.armor, stack, ai.piece, ai.piece + 1);
        else left = idx >= 9 ? this.moveInto(inv, stack, 0, 9) : this.moveInto(inv, stack, 9, 36);
      }
    } else left = this.moveInto(inv, stack, 0, 36);
    if (left <= 0) this.set(k, null);
    else if (left < s.count) s.count = left;
  }

  /** Q while the inventory is open: drop one item (or the whole stack) from the slot under the mouse */
  dropHovered(all: boolean) {
    const k = this.hoverKey;
    if (!k || k.startsWith('pal:') || this.takeOnly(k)) return;
    const s = this.get(k);
    if (!s) return;
    const n = all ? s.count : 1;
    if (!this.o.creative()) this.o.dropItem({ ...s, count: n });
    s.count -= n;
    if (s.count <= 0) this.set(k, null);
    this.changed();
  }

  /** re-draw after the container changed from outside (another player) */
  refresh() { if (this.isOpen) this.render(); }

  private changed() {
    this.o.onChange();
    this.render();
  }

  // ---- touch: tap = click, long press = right click, swipe = scroll the creative palette
  private initTouch() {
    const root = this.root;
    let down: { id: number; x: number; y: number; ay: number; t: number; el: EventTarget | null; moved: boolean; long: boolean; timer: number; drag: boolean; scroll: boolean; row0: number; paint: string[] | null } | null = null;
    const keyOf = (el: EventTarget | null) => ((el as HTMLElement | null)?.closest?.('[data-k]') as HTMLElement | null)?.dataset.k ?? null;
    const track = (e: PointerEvent) => { this.mx = e.clientX; this.my = e.clientY; this.moveFloating(); };
    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || down) return;
      e.preventDefault();
      root.setPointerCapture(e.pointerId);
      track(e);
      const d = { id: e.pointerId, x: e.clientX, y: e.clientY, ay: e.clientY, t: performance.now(), el: e.target, moved: false, long: false, timer: 0, drag: false, scroll: false, row0: this.palRow, paint: null as string[] | null };
      // Long press explicitly arms a vertical drag to the hotbar; a normal swipe never takes an item.
      if(this.isCreativePal() && keyOf(d.el)?.startsWith('pal:') && !this.cursor && !this.tRight && !this.tShift){
        d.timer=window.setTimeout(()=>{
          if(down!==d||!this.isOpen||!this.isCreativePal()||d.moved||this.cursor||!root.contains(d.el as Node))return;
          d.long=true;d.drag=true;d.moved=true;this.onDown({target:d.el,button:0,shiftKey:false});
        },380);
      }
      if (this.cursor && this.paintKey(d.el)) { d.paint = [this.paintKey(d.el)!]; this.paint = { keys: d.paint, right: this.tRight }; this.markPaint(); }
      down = d;
    });
    root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') return;
      track(e);
      const d = down;
      if (!d || e.pointerId !== d.id) return;
      if (d.paint) { // dragging a held stack over slots: spread it
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) d.moved = true;
        this.paintOver(document.elementFromPoint(e.clientX, e.clientY));
        return;
      }
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) {
        d.moved = true; clearTimeout(d.timer);
        const k = keyOf(d.el);
        const fromPal = this.isCreativePal() && (!k || k.startsWith('pal:'));
        const recipes=(d.el as HTMLElement)?.closest('.rbook');
        if(recipes){d.scroll=true;d.row0=root.querySelector<HTMLElement>('.rb-g')?.scrollTop??0;}
        // a vertical swipe on the palette scrolls it; any other swipe from a slot drags its stack
        else if (fromPal && Math.abs(e.clientY - d.y) > Math.abs(e.clientX - d.x)) d.scroll = true;
        else if (k && !d.long) {
          d.drag = true;
          if (!this.cursor) this.onDown({ target: d.el, button: 0, shiftKey: false });
        }
      }
      if(d.scroll){
        const distance=d.y-e.clientY;
        if(this.isCreativePal())this.goRow(d.row0+Math.round(distance/(16*this.u)));
        else {const list=root.querySelector<HTMLElement>('.rb-g');if(list){list.scrollTop=d.row0+distance;this.bookTop=list.scrollTop;}}
      }
    });
    const up = (e: PointerEvent) => {
      const d = down;
      if (e.pointerType === 'mouse' || !d || e.pointerId !== d.id) return;
      down = null;
      clearTimeout(d.timer);
      track(e);
      if (d.paint) {
        const pt = this.paint; this.paint = null;
        if (e.type === 'pointerup' && pt && pt.keys.length > 1) { this.spread(pt.keys, pt.right); if (pt.right) this.setTool('split', false); return; }
        this.markPaint();
        if (e.type !== 'pointerup') return;
        // a simple tap: fall through to the normal tap below
        d.moved = false;
      }
      if (e.type === 'pointerup' && d.drag) {
        // drop the dragged stack on the slot under the finger
        const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest?.('[data-k]') as HTMLElement | null;
        if(d.long && !el?.dataset.k?.startsWith('inv:'))return;
        if (el && this.root.contains(el) && this.cursor) this.onDown({ target: el, button: 0, shiftKey: false });
        return;
      }
      if (e.type === 'pointerup' && !d.moved && !d.long) {
        const right = this.tRight;
        this.onDown({ target: d.el, button: right ? 2 : 0, shiftKey: this.tShift });
        if (right) this.setTool('split', false);
      }
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('lostpointercapture', up);
    window.addEventListener('blur',()=>{down=null;this.paint=null;this.dragFrom=null;});
    // stop the browser from also sending emulated mouse events
    root.addEventListener('touchstart', (e) => { if (e.cancelable && !(e.target as HTMLElement)?.closest?.('.rbook')) e.preventDefault(); }, { passive: false });
    root.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

    const tools = document.createElement('div');
    tools.id = 'inv-tools';
    tools.innerHTML = '<button class="x" data-a="x"></button><button data-a="split"></button><button data-a="quick"></button>';
    document.body.appendChild(tools);
    this.tools = tools;
    tools.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button') as HTMLElement | null;
      if (!b) return;
      e.preventDefault();
      const a = b.dataset.a;
      if (a === 'x') this.o.onClose?.();
      else if (a === 'split') this.setTool('split', !this.tRight);
      else if (a === 'quick') this.setTool('quick', !this.tShift);
    });
    tools.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  }
  private setTool(k: 'split' | 'quick', on: boolean) {
    if(on)this.setTool(k==='split'?'quick':'split',false);
    if (k === 'split') this.tRight = on; else this.tShift = on;
    this.tools?.querySelector(`[data-a="${k}"]`)?.classList.toggle('on', on);
  }
  private syncTools() {
    if (!this.tools) return;
    const b = this.tools.querySelectorAll('button');
    b[0].textContent = `X ${t('inv.close')}`;
    b[1].textContent = `½ ${t('inv.split')}`;
    b[2].textContent = `» ${t('inv.quick')}`;
    this.tools.classList.toggle('show', this.isOpen);
  }

  // ---- lifecycle
  open(c: Container = { kind: 'inv' }, keepTab = false) {
    if (!keepTab) this.creativeTab = 'pal';
    // switching creative tabs: give crafting leftovers back first
    if (keepTab) for (const s of this.craft) if (s) this.giveBack(s);
    this.cont = c;
    this.craft = Array.from({ length: this.craftSize() }, () => null);
    if(!keepTab){this.palRow=0;this.bookTop=0;this.view.spin=0;}
    this.isOpen = true;
    this.setTool('split', false); this.setTool('quick', false);
    this.syncTools();
    this.fit();
    this.render();
    this.moveFloating();
  }

  private giveBack(s: Stack) {
    const left = this.inv.add(s.id, s.count, s.dmg);
    if (left > 0) this.o.dropItem({ ...s, count: left });
  }

  close() {
    this.ghost = null; this.paint = null;
    for (const s of this.craft) if (s) this.giveBack(s);
    this.craft = [];
    if (this.cursor && !this.o.creative()) this.giveBack(this.cursor);
    this.cursor = null;
    this.isOpen = false;
    this.root.replaceChildren();
    this.syncTools();
    this.tip.style.display = 'none';
    this.cursorEl.style.display = 'none';
    this.o.onChange();
  }

  /** per-frame while open: animate the character and furnace progress */
  tick(dt: number) {
    if (!this.isOpen) return;
    if (this.cont.kind === 'inv' && !this.isCreativePal()) {
      this.view.setArmor(this.inv.armor);
      this.view.setCos(myCos());
      this.view.update(dt, this.mx, this.my);
    }
    if (this.cont.kind === 'furnace') {
      const f = this.cont.f;
      const sig = f.slots.map((s) => (s ? `${s.id}:${s.count}` : '-')).join(',');
      if (sig !== this.sig) { this.render(); return; }
      const fl = this.root.querySelector<HTMLElement>('#fl-fill');
      if (fl) fl.style.height = `${f.burnMax > 0 ? Math.max(0, Math.min(1, f.burn / f.burnMax)) * 100 : 0}%`;
      const ar = this.root.querySelector<HTMLElement>('#ar-fill');
      if (ar) ar.style.width = px(16 * Math.min(1, f.cook / SMELT_TIME));
    }
  }

  // ---- rendering
  private slotHTML(k: string, x: number, y: number, s: Slot, extra = '', ghost = 0): string {
    const img = s ? `<img src="${iconURL(s.id)}">${glintHTML(s.id)}` : ghost ? `<img class="ghost" src="${iconURL(ghost)}">` : '';
    const cnt = s && s.count > 1 ? `<b>${s.count}</b>` : '';
    return `<div class="gs ${extra}" data-k="${k}" style="left:${px(x - 1)};top:${px(y - 1)}">${img}${cnt}${this.durHTML(s)}</div>`;
  }
  private ghostCells(): number[] {
    const g: number[] = [];
    if (this.ghost && this.craft.every((s) => !s)) for (const c of this.layout(this.ghost)) g[c.gi] = this.anyFor(c.key);
    return g;
  }
  private durHTML(s: Slot): string {
    if (!s || !s.dmg) return '';
    const max = maxDurability(s.id);
    if (!max) return '';
    const r = Math.max(0, 1 - s.dmg / max);
    return `<div class="dur"><i style="width:${(r * 100).toFixed(0)}%;background:hsl(${(r * 120).toFixed(0)},90%,45%)"></i></div>`;
  }
  private label(t: string, x: number, y: number) {
    return `<div class="glabel" style="left:${px(x)};top:${px(y)}">${t}</div>`;
  }
  private playerRows(y0: number, y1: number) {
    let h = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) h += this.slotHTML(`inv:${9 + r * 9 + c}`, 8 + c * 18, y0 + r * 18, this.inv.slots[9 + r * 9 + c]);
    for (let c = 0; c < 9; c++) h += this.slotHTML(`inv:${c}`, 8 + c * 18, y1, this.inv.slots[c]);
    return h;
  }

  render() {
    const c = this.cont;
    let h = '';
    if (this.isCreativePal()) {
      const pal = this.o.palette();
      const total = Math.ceil(pal.length / 9);
      this.palRow = Math.max(0, Math.min(Math.max(0, total - ROWS), this.palRow));
      h += `<div class="gui" style="width:${px(195)};height:${px(140)}">`;
      h += this.label(t('inv.creative'), 8, 6);
      h += this.label(`${this.palRow+1}–${Math.min(total,this.palRow+ROWS)} / ${total}`,135,6);
      for (let r = 0; r < ROWS; r++)
        for (let cc = 0; cc < 9; cc++) {
          const id = pal[(this.palRow + r) * 9 + cc];
          if (id !== undefined) h += this.slotHTML(`pal:${id}`, 9 + cc * 18, 19 + r * 18, { id, count: 1 });
          else h += `<div class="gs" style="left:${px(8 + cc * 18)};top:${px(18 + r * 18)};cursor:default"></div>`;
        }
      const th = Math.max(12,88 * (ROWS / Math.max(ROWS, total))), ty = 18 + (total > ROWS ? (88 - th) * (this.palRow / (total - ROWS)) : 0);
      h += `<div class="sbar" role="scrollbar" aria-label="${t('inv.creative')}" aria-valuemin="0" aria-valuemax="${total-ROWS}" aria-valuenow="${this.palRow}" style="left:${px(175)};top:${px(18)};width:${px(12)};height:${px(90)}"><i style="top:${px(ty - 18)};height:${px(th)}"></i></div>`;
      for (let cc = 0; cc < 9; cc++) h += this.slotHTML(`inv:${cc}`, 9 + cc * 18, 113, this.inv.slots[cc]);
      h += `</div>`;
    } else if (c.kind === 'inv') {
      h += `<div class="gui" style="width:${px(176)};height:${px(166)}">`;
      for (let i = 0; i < 4; i++) h += this.slotHTML(`armor:${i}`, 8, 8 + i * 18, this.inv.armor[i], 'armor', I.ARMOR + i);
      h += `<div id="previewHolder" style="left:${px(26)};top:${px(8)};width:${px(49)};height:${px(70)}"></div>`;
      h += this.label(t('inv.crafting'), 86, 16);
      const cx = [88, 106], cy = [26, 44];
      const g2 = this.ghostCells();
      for (let i = 0; i < 4; i++) h += this.slotHTML(`craft:${i}`, cx[i % 2], cy[(i / 2) | 0], this.craft[i], '', g2[i] ?? 0);
      h += `<div class="arrow" style="left:${px(126)};top:${px(37)}"></div>`;
      h += this.slotHTML('out', 144, 36, this.recipe(), 'out');
      h += this.playerRows(84, 142);
      h += `</div>`;
    } else if (c.kind === 'table') {
      h += `<div class="gui" style="width:${px(176)};height:${px(166)}">`;
      h += this.label(t('inv.crafting'), 28, 6);
      const g3 = this.ghostCells();
      for (let i = 0; i < 9; i++) h += this.slotHTML(`craft:${i}`, 30 + (i % 3) * 18, 17 + ((i / 3) | 0) * 18, this.craft[i], '', g3[i] ?? 0);
      h += `<div class="arrow" style="left:${px(92)};top:${px(37)}"></div>`;
      h += this.slotHTML('out', 124, 35, this.recipe(), 'out');
      h += this.label(t('inv.inventory'), 8, 73);
      h += this.playerRows(84, 142);
      h += `</div>`;
    } else if (c.kind === 'furnace') {
      const f = c.f;
      this.sig = f.slots.map((s) => (s ? `${s.id}:${s.count}` : '-')).join(',');
      h += `<div class="gui" style="width:${px(176)};height:${px(166)}">`;
      h += this.label(t('inv.furnace'), 60, 6);
      h += this.slotHTML('cont:0', 56, 17, f.slots[0]);
      h += this.slotHTML('cont:1', 56, 53, f.slots[1]);
      h += `<div class="flame" style="left:${px(56)};top:${px(36)}"><i id="fl-fill" style="height:${f.burnMax > 0 ? Math.max(0, Math.min(1, f.burn / f.burnMax)) * 100 : 0}%"></i></div>`;
      h += `<div class="arwrap" style="left:${px(79)};top:${px(34)}"><div class="arrow" style="left:0;top:0"></div><div class="arwrap in" id="ar-fill" style="width:${px(16 * Math.min(1, f.cook / SMELT_TIME))}"><div class="arrow fill" style="left:0;top:0"></div></div></div>`;
      h += this.slotHTML('cont:2', 116, 35, f.slots[2], 'out');
      h += this.label(t('inv.inventory'), 8, 73);
      h += this.playerRows(84, 142);
      h += `</div>`;
    } else {
      h += `<div class="gui" style="width:${px(176)};height:${px(168)}">`;
      h += this.label(t('inv.chest'), 8, 6);
      for (let i = 0; i < 27; i++) h += this.slotHTML(`cont:${i}`, 8 + (i % 9) * 18, 18 + ((i / 9) | 0) * 18, c.slots[i]);
      h += this.label(t('inv.inventory'), 8, 74);
      h += this.playerRows(85, 143);
      h += `</div>`;
    }
    if (this.craftSize() && !this.isCreativePal()) h = `<div class="inv-row">${this.bookHTML()}${h}</div>`;
    if (c.kind === 'inv' && this.o.creative()) {
      const on = (k: string) => (this.creativeTab === k ? ' on' : '');
      h = `<div class="ctabs"><button class="ctab${on('pal')}" data-tab="pal">${t('inv.tabItems')}</button><button class="ctab${on('inv')}" data-tab="inv">${t('inv.tabInv')}</button></div>` + h;
    }
    const previous=this.root.querySelector<HTMLElement>('.rb-g');
    if(previous && this.root.isConnected)this.bookTop=previous.scrollTop;
    this.root.innerHTML = h;
    const recipes=this.root.querySelector<HTMLElement>('.rb-g');if(recipes)recipes.scrollTop=this.bookTop;
    const holder = this.root.querySelector<HTMLElement>('#previewHolder');
    if (holder) {
      holder.appendChild(this.view.canvas);
      this.view.setArmor(this.inv.armor);
    }
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((el) => {
      el.addEventListener('mouseenter', () => { this.hoverKey = el.dataset.k!; this.updateTip(); });
      el.addEventListener('mouseleave', () => { this.hoverKey = null; this.updateTip(); });
    });
    const under = document.elementFromPoint(this.mx, this.my)?.closest('[data-k]') as HTMLElement | null;
    this.hoverKey = under ? under.dataset.k! : null;
    this.updateTip();
    this.updateCursor();
  }

  private updateTip() {
    const k = this.hoverKey;
    if (isTouch()) { this.tip.style.display = 'none'; return; }
    const s: Slot = k ? (k.startsWith('pal:') ? { id: +k.slice(4), count: 1 } : this.get(k)) : null;
    if (s && !this.cursor) {
      let html = itemName(s.id);
      const max = maxDurability(s.id);
      if (max && s.dmg) html += `<div class="dim2">${t('inv.durability', { cur: max - s.dmg, max })}</div>`;
      else if (max) html += `<div class="dim2">${t('inv.durabilityMax', { max })}</div>`;
      const ai = armorInfo(s.id);
      if (ai) html += `<div class="dim2">${t('inv.armor', { points: ai.points })}</div>`;
      this.tip.innerHTML = html;
      this.tip.style.display = 'block';
      this.moveFloating();
    } else this.tip.style.display = 'none';
  }

  private updateCursor() {
    const c = this.cursor;
    if (!c) { this.cursorEl.style.display = 'none'; return; }
    this.cursorEl.innerHTML = `<img src="${iconURL(c.id)}">${glintHTML(c.id)}${c.count > 1 ? `<b>${c.count}</b>` : ''}`;
    this.cursorEl.style.display = 'block';
    this.moveFloating();
  }

  private moveFloating() {
    this.cursorEl.style.transform = `translate(${this.mx - 20}px, ${this.my - 20}px)`;
    this.tip.style.transform = `translate(${this.mx + 14}px, ${this.my - 30}px)`;
  }
}
export { Inventory };
