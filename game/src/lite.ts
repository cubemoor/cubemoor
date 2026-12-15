import { getLang } from './i18n';
import { perf } from './perf';

/**
 * 1.3.2: "Weak PC" settings tab - one switch that turns the game into a light version for old laptops
 * (Windows 7 / 10 / 11, integrated graphics, 2-4 GB of memory): shorter view distance, lower resolution,
 * 30 fps limit, fewer particles and snow, no clouds. It can detect a weak computer on its own.
 */
type LiteSettings = { rd: number; res: number; fpsCap: number; autoPerf: boolean; clouds: boolean; bob: boolean; fps: boolean; lite: boolean; liteLvl: number; lowFx: boolean; [k: string]: any };
export interface LiteDeps { settings: LiteSettings; save(): void; apply(): void; sync(): void; toast(msg: string): void }

const LEVELS = [
  { rd: 5, res: 85, fpsCap: 60, lowFx: false },
  { rd: 3, res: 70, fpsCap: 30, lowFx: true },
  { rd: 2, res: 50, fpsCap: 30, lowFx: true },
];
const BACKUP = 'cubemoor.liteBackup', ASKED = 'cubemoor.liteAsked', OFF = 'cubemoor.liteOff';
const T = {
  ru: {
    tab: 'Слабый ПК', head: 'Режим для слабых ПК и ноутбуков', desc: 'Для старых компьютеров и ноутбуков (Windows 7, 10, 11): игра станет плавнее и перестанет лагать. Меньше дальность прорисовки, ниже разрешение, лимит 30 кадров, меньше частиц и снега.',
    on: 'Режим для слабых ПК', level: 'Уровень', l0: 'Лёгкий', l1: 'Слабый', l2: 'Минимум', lh: ['Для среднего ноутбука', 'Для старого ноутбука', 'Для очень слабого ПК'],
    fx: 'Меньше эффектов (частицы, снег)', auto: 'Определить мой ПК', yours: 'Ваш компьютер', cores: 'Ядер процессора', mem: 'Память', gpu: 'Видеокарта', unknown: 'неизвестно',
    weak: 'Похоже, ваш ПК слабый: лучше включить режим.', ok: 'Ваш ПК выглядит нормально. Режим включайте, только если есть лаги.', applied: 'Режим для слабых ПК включён', off: 'Обычные настройки возвращены',
    tipsH: 'Если всё равно тормозит', tips: ['Включите аппаратное ускорение в браузере (Настройки → Система) и обновите драйвер видеокарты.', 'Закройте другие вкладки и программы: игре нужно 1–2 ГБ памяти.', 'Лучше всего работают актуальные Chrome, Edge, Firefox. На Windows 7 используйте Chrome 109, Firefox ESR 115 или Яндекс Браузер.', 'Включите счётчик FPS (вкладка «Графика»): он показывает, помогли ли настройки.'],
    suggest: 'Игра тормозит. Включён режим для слабых ПК (можно отключить в Настройки → Слабый ПК)',
  },
  en: {
    tab: 'Weak PC', head: 'Weak PC / laptop mode', desc: 'For old computers and laptops (Windows 7, 10, 11): smoother play without lag. Shorter view distance, lower resolution, 30 fps limit, fewer particles and snow.',
    on: 'Weak PC mode', level: 'Level', l0: 'Light', l1: 'Weak', l2: 'Minimum', lh: ['For a mid laptop', 'For an old laptop', 'For a very weak PC'],
    fx: 'Fewer effects (particles, snow)', auto: 'Detect my PC', yours: 'Your computer', cores: 'CPU cores', mem: 'Memory', gpu: 'Graphics', unknown: 'unknown',
    weak: 'Your PC looks weak: the mode is recommended.', ok: 'Your PC looks fine. Turn the mode on only if you have lag.', applied: 'Weak PC mode is on', off: 'Normal settings restored',
    tipsH: 'If it is still slow', tips: ['Turn on hardware acceleration in your browser (Settings → System) and update the graphics driver.', 'Close other tabs and programs: the game needs 1-2 GB of memory.', 'Current Chrome, Edge or Firefox work best. On Windows 7 use Chrome 109, Firefox ESR 115 or Yandex Browser.', 'Turn on the FPS counter (Graphics tab) to see if the settings helped.'],
    suggest: 'The game is lagging. Weak PC mode is on (you can turn it off in Options → Weak PC)',
  },
};
const L = () => T[getLang() === 'ru' ? 'ru' : 'en'];

export interface PcInfo { cores: number; mem: number | null; gpu: string; weak: boolean }
let pc: PcInfo | null = null;
export function detectPc(): PcInfo {
  if (pc) return pc;
  const cores = navigator.hardwareConcurrency || 0;
  const mem = (navigator as any).deviceMemory ?? null;
  let gpu = '';
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl') || c.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* no WebGL info */ }
  const software = /SwiftShader|llvmpipe|softpipe|Basic Render|Software/i.test(gpu);
  const oldGpu = /GMA|Q45|G41|G45|Ironlake|Mali-4|Mali-T[0-6]\d\d|PowerVR SGX|Intel\(R\) HD Graphics(?: (?:2000|2500|3000|4000|P3000|P4000))?(?!\s*\d)/i.test(gpu);
  pc = { cores, mem, gpu, weak: software || oldGpu || (cores > 0 && cores <= 2) || (mem !== null && mem <= 2) };
  return pc;
}

let D: LiteDeps, page: HTMLElement, info: HTMLElement, master: HTMLButtonElement, fxBtn: HTMLButtonElement, lvBtns: HTMLButtonElement[] = [], tabBtn: HTMLElement, lvHint: HTMLElement;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

export function syncPerf() {
  const s = D?.settings; if (!s) return;
  perf.lite = !!s.lite;
  perf.scale = s.lowFx ? 0.3 : 1;
  perf.snow = s.lowFx ? 0.25 : 1;
}
function applyLevel(n: number) {
  const s = D.settings, v = LEVELS[n];
  Object.assign(s, { rd: v.rd, res: v.res, fpsCap: v.fpsCap, lowFx: v.lowFx, autoPerf: true, clouds: false, bob: false, fps: true, lite: true, liteLvl: n });
  D.save(); syncPerf(); D.apply(); D.sync();
}
export function setLite(on: boolean, lvl = 1, silent = false) {
  const s = D.settings;
  if (on) {
    if (!s.lite) { try { localStorage.setItem(BACKUP, JSON.stringify({ rd: s.rd, res: s.res, fpsCap: s.fpsCap, autoPerf: s.autoPerf, clouds: s.clouds, bob: s.bob, fps: s.fps })); localStorage.removeItem(OFF); } catch { /* */ } }
    applyLevel(lvl);
    if (!silent) D.toast(L().applied);
  } else {
    let b: any = null; try { b = JSON.parse(localStorage.getItem(BACKUP) || 'null'); localStorage.setItem(OFF, '1'); } catch { /* */ }
    Object.assign(s, b ?? { rd: 8, res: 100, fpsCap: 0, autoPerf: false, clouds: true, bob: true }, { lite: false, lowFx: false });
    D.save(); syncPerf(); D.apply(); D.sync();
    D.toast(L().off);
  }
}

export function liteRefresh() {
  if (!page || !D) return;
  const s = D.settings, l = L(), p = detectPc();
  tabBtn.querySelector('span')!.textContent = l.tab;
  (page.querySelector('.lt-h') as HTMLElement).textContent = l.head;
  (page.querySelector('.lt-d') as HTMLElement).textContent = l.desc;
  (page.querySelector('.lt-on') as HTMLElement).textContent = l.on;
  (page.querySelector('.lt-lv') as HTMLElement).textContent = l.level;
  (page.querySelector('.lt-fx') as HTMLElement).textContent = l.fx;
  (page.querySelector('.lt-th') as HTMLElement).textContent = l.tipsH;
  (page.querySelector('.lt-tips') as HTMLElement).innerHTML = l.tips.map((x) => `<li>${x}</li>`).join('');
  (page.querySelector('.lt-auto') as HTMLElement).textContent = l.auto;
  const set = (b: HTMLButtonElement, on: boolean) => { b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.setAttribute('role', 'switch'); b.textContent = on ? (getLang() === 'ru' ? 'Вкл' : 'On') : (getLang() === 'ru' ? 'Выкл' : 'Off'); };
  set(master, !!s.lite); set(fxBtn, !!s.lowFx);
  [l.l0, l.l1, l.l2].forEach((n, i) => { lvBtns[i].textContent = n; lvBtns[i].classList.toggle('on', !!s.lite && s.liteLvl === i); lvBtns[i].disabled = false; });
  lvHint.textContent = s.lite ? l.lh[s.liteLvl] ?? '' : '';
  const mem = p.mem === null ? l.unknown : `≥ ${p.mem} GB`;
  info.innerHTML = `<b>${l.yours}</b><div>${l.cores}: ${p.cores || l.unknown}</div><div>${l.mem}: ${mem}</div><div class="lt-gpu">${l.gpu}: ${p.gpu ? p.gpu.replace(/[<>&]/g, '') : l.unknown}</div><div class="lt-v ${p.weak ? 'weak' : 'ok'}">${p.weak ? l.weak : l.ok}</div>`;
}

export function initLite(deps: LiteDeps) {
  if (page) return;
  D = deps; syncPerf();
  const tabs = document.querySelector('#options .opt-tabs'), body = document.querySelector('#options .opt-body');
  if (!tabs || !body) return;
  tabBtn = el('button', 'otab'); (tabBtn as HTMLButtonElement).type = 'button'; tabBtn.dataset.tab = 'lite';
  tabBtn.innerHTML = '<i aria-hidden="true">⚡</i><span></span>'; tabs.append(tabBtn);
  page = el('div', 'opage'); page.dataset.page = 'lite';
  page.innerHTML = '<div class="lt-card"><h3 class="lt-h"></h3><p class="lt-d"></p></div>';
  const row = (cls: string) => { const r = el('div', 'orow'); const sp = el('span', cls); r.append(sp); return r; };
  const r1 = row('lt-on'); master = el('button', 'sw'); master.type = 'button'; r1.append(master);
  master.onclick = () => setLite(!D.settings.lite, D.settings.liteLvl || 1);
  const r2 = el('div', 'orow col'); const lv = el('span', 'lt-lv'); const seg = el('div', 'lt-seg');
  for (let i = 0; i < 3; i++) { const b = el('button', 'btn small'); b.type = 'button'; b.onclick = () => setLite(true, i); lvBtns.push(b); seg.append(b); }
  lvHint = el('small', 'lt-hint'); r2.append(lv, seg, lvHint);
  const r3 = row('lt-fx'); fxBtn = el('button', 'sw'); fxBtn.type = 'button'; r3.append(fxBtn);
  fxBtn.onclick = () => { D.settings.lowFx = !D.settings.lowFx; D.save(); syncPerf(); D.sync(); };
  info = el('div', 'lt-info');
  const auto = el('button', 'btn small lt-auto'); auto.type = 'button';
  auto.onclick = () => { pc = null; const p = detectPc(); if (p.weak) setLite(true, p.cores > 0 && p.cores <= 2 ? 2 : 1); else { liteRefresh(); D.toast(L().ok); } };
  const tips = el('div', 'lt-card'); tips.innerHTML = '<h3 class="lt-th"></h3><ul class="lt-tips"></ul>';
  page.append(r1, r2, r3, info, auto, tips);
  body.append(page);
  liteRefresh();
  // first launch on a weak computer: switch the mode on once (it can be turned off in this tab)
  try {
    if (!localStorage.getItem(ASKED)) {
      localStorage.setItem(ASKED, '1');
      if (!deps.settings.lite && detectPc().weak) { setLite(true, detectPc().cores > 0 && detectPc().cores <= 2 ? 2 : 1, true); setTimeout(() => deps.toast(L().suggest), 1500); }
    }
  } catch { /* storage blocked */ }
}

/** called once a second while playing: a long stretch of low fps on a normal setup turns the mode on */
let low = 0, offered = false;
export function noteFps(fps: number, playing: boolean) {
  if (!D || offered || D.settings.lite || !playing) { low = 0; return; }
  low = fps > 0 && fps < 24 ? low + 1 : 0;
  if (low >= 24) { // called twice a second: 12 s
    offered = true;
    try { if (localStorage.getItem(OFF) === '1') return; } catch { /* */ }
    setLite(true, 1, true); D.toast(L().suggest);
  }
}
