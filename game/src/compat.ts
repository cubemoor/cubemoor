/**
 * Small polyfills for old browsers (Windows 7: Chrome 109 / Firefox 115 and older builds, old Yandex / Opera / Edge).
 * Syntax is already lowered by Vite (build.target), these cover the few newer built-in APIs.
 */
const AP = Array.prototype as any;
if (!AP.at) Object.defineProperty(AP, 'at', { configurable: true, writable: true, value(this: any[], n: number) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return n < 0 || n >= this.length ? undefined : this[n]; } });
if (!AP.flat) Object.defineProperty(AP, 'flat', { configurable: true, writable: true, value(this: any[], d = 1): any[] { return d > 0 ? this.reduce((a: any[], v: any) => a.concat(Array.isArray(v) ? (v as any).flat(d - 1) : v), []) : this.slice(); } });
if (!AP.flatMap) Object.defineProperty(AP, 'flatMap', { configurable: true, writable: true, value(this: any[], f: (v: any, i: number, a: any[]) => any, t?: any) { return (this.map(f, t) as any).flat(); } });
const O = Object as any;
if (!O.fromEntries) O.fromEntries = (it: Iterable<[PropertyKey, unknown]>) => { const o: any = {}; for (const [k, v] of it) o[k] = v; return o; };
if (!O.hasOwn) O.hasOwn = (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k);
const SP = String.prototype as any;
if (!SP.replaceAll) Object.defineProperty(SP, 'replaceAll', { configurable: true, writable: true, value(this: string, a: string | RegExp, b: any) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(b); } });
if (typeof (globalThis as any) === 'undefined') (window as any).globalThis = window;

// 1.3.2: more fallbacks for old browsers (Windows 7: Chrome 109 and older, Firefox ESR 115, old Opera / Yandex / Edge)
const def = (o: any, k: string, v: any) => { if (!o[k]) try { Object.defineProperty(o, k, { configurable: true, writable: true, value: v }); } catch { /* frozen */ } };
def(AP, 'findLast', function (this: any[], f: (v: any, i: number, a: any[]) => boolean, t?: any) { for (let i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return this[i]; return undefined; });
def(AP, 'findLastIndex', function (this: any[], f: (v: any, i: number, a: any[]) => boolean, t?: any) { for (let i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return i; return -1; });
def(SP, 'at', function (this: string, n: number) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return n < 0 || n >= this.length ? undefined : this.charAt(n); });
const W = window as any;
if (!W.structuredClone) W.structuredClone = (v: unknown) => JSON.parse(JSON.stringify(v));
if (!W.queueMicrotask) W.queueMicrotask = (f: () => void) => { Promise.resolve().then(f); };
if (!W.requestIdleCallback) W.requestIdleCallback = (f: (d: { timeRemaining(): number; didTimeout: boolean }) => void) => setTimeout(() => f({ timeRemaining: () => 8, didTimeout: false }), 1);
if (!W.cancelIdleCallback) W.cancelIdleCallback = (id: number) => clearTimeout(id);
if (!W.ResizeObserver) W.ResizeObserver = class { private f: () => void; private t = 0; constructor(f: () => void) { this.f = f; } observe() { window.addEventListener('resize', this.f); this.t = window.setTimeout(this.f, 50); } unobserve() { window.removeEventListener('resize', this.f); } disconnect() { window.removeEventListener('resize', this.f); clearTimeout(this.t); } };
const PR = Promise as any;
if (!PR.allSettled) PR.allSettled = (a: Iterable<any>) => Promise.all([...a].map((p) => Promise.resolve(p).then((value) => ({ status: 'fulfilled', value }), (reason) => ({ status: 'rejected', reason }))));
if (!PR.any) PR.any = (a: Iterable<any>) => new Promise((res, rej) => { const L = [...a]; let n = L.length; if (!n) rej(new Error('No promises')); L.forEach((p) => Promise.resolve(p).then(res, () => { if (--n === 0) rej(new Error('All promises were rejected')); })); });
const EP = (window as any).Element?.prototype;
if (EP && !EP.replaceChildren) EP.replaceChildren = function (this: Element, ...n: (Node | string)[]) { while (this.firstChild) this.removeChild(this.firstChild); n.forEach((x) => this.appendChild(typeof x === 'string' ? document.createTextNode(x) : x)); };
if (EP && !EP.closest) EP.closest = function (this: Element, s: string) { let e: Element | null = this; while (e) { if ((e.matches || (e as any).msMatchesSelector).call(e, s)) return e; e = e.parentElement; } return null; };
const AS = (window as any).AbortSignal;
if (AS && !AS.timeout) AS.timeout = (ms: number) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
const CR = (window as any).crypto;
if (CR && !CR.randomUUID) CR.randomUUID = () => '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c: string) => (Number(c) ^ (CR.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
export {};
