import { accountNick, getAccount, changeNick } from './auth';
import { getLang } from './i18n';
import { CharView } from './charview';
import { myCos, santaHatOn, setSantaHat } from './shop';
import { drawSantaIcon } from './cosmetics';
import { normalizeSkin, onSkinChange, skinSource, originalSource, uploadSkin, useSkin } from './skins';

/**
 * 1.3.2: Minecraft-style character card on the main menu: your skin with a nickname plate under it.
 * Click it to open the profile window: upload any skin, change the name, press Save.
 */
const RU = {
  title: 'Профиль игрока', name: 'Никнейм', upload: 'Загрузить скин', drop: 'Нажми или перетащи PNG-скин сюда',
  hint: 'PNG 64×64 или 64×32', reset: 'Вернуть оригинал', save: 'Сохранить', saving: 'Сохраняем…', saved: 'Сохранено!', close: 'Закрыть',
  errNick: 'Ник: 2–16 символов — буквы, цифры или _', errType: 'Это не PNG-картинка', errDim: 'Неверный размер: нужен 64×64 или 64×32', errSize: 'Файл слишком большой',
  errNet: 'Не удалось сменить ник. Попробуй другой', hat: 'Новогодняя шапка', hatOn: 'Надета', hatOff: 'Снята', guest: 'Игрок', picked: 'Новый скин выбран — нажми «Сохранить»', changes: 'Есть несохранённые изменения', open: 'Открыть профиль',
};
const EN = {
  title: 'Player profile', name: 'Nickname', upload: 'Upload skin', drop: 'Click or drop a PNG skin here',
  hint: 'PNG 64×64 or 64×32', reset: 'Use original', save: 'Save', saving: 'Saving…', saved: 'Saved!', close: 'Close',
  errNick: 'Nick: 2–16 characters — letters, digits or _', errType: 'This is not a PNG image', errDim: 'Wrong size: 64×64 or 64×32 needed', errSize: 'The file is too big',
  errNet: 'Could not change the nickname. Try another one', hat: 'New Year hat', hatOn: 'On', hatOff: 'Off', guest: 'Player', picked: 'New skin picked — press “Save”', changes: 'Unsaved changes', open: 'Open profile',
};
const L = (k: keyof typeof RU) => (getLang() === 'ru' ? RU : EN)[k];
const NICK_RE = /^[A-Za-z0-9_А-Яа-яЁё]{2,16}$/;

/** front view of a 64x64 skin: head, body, arms, legs + the second layer */
export function drawBody(cv: HTMLCanvasElement, src: CanvasImageSource) {
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  const k = cv.width / 16;
  const part = (sx: number, sy: number, w: number, h: number, dx: number, dy: number) => g.drawImage(src, sx, sy, w, h, dx * k, dy * k, w * k, h * k);
  // base layer
  part(8, 8, 8, 8, 4, 0); part(20, 20, 8, 12, 4, 8); part(44, 20, 4, 12, 0, 8); part(36, 52, 4, 12, 12, 8); part(4, 20, 4, 12, 4, 20); part(20, 52, 4, 12, 8, 20);
  // second layer (hat, jacket, sleeves, pants)
  part(40, 8, 8, 8, 4, 0); part(20, 36, 8, 12, 4, 8); part(44, 36, 4, 12, 0, 8); part(52, 52, 4, 12, 12, 8); part(4, 36, 4, 12, 4, 20); part(4, 52, 4, 12, 8, 20);
}

let card: HTMLButtonElement, plate: HTMLElement, mini: HTMLCanvasElement;
let left3d: HTMLElement, modal: HTMLElement, big: HTMLCanvasElement, nickIn: HTMLInputElement, saveBtn: HTMLButtonElement, msg: HTMLElement, drop: HTMLElement, fileIn: HTMLInputElement;
let pendingFile: File | null = null, pendingCv: HTMLCanvasElement | null = null, pendingReset = false, pendingSlim = false, pendingHat: boolean | null = null;
let hatBtn: HTMLButtonElement;
let heroV: CharView | null = null, bigV: CharView | null = null, spinT = 0, spinC = 0, drag: { x: number; s: number; moved: boolean } | null = null, ptrX = innerWidth / 2, ptrY = innerHeight / 3;
addEventListener('pointermove', (e) => { ptrX = e.clientX; ptrY = e.clientY; });
/** a live 3D view in a box; falls back to the flat picture when WebGL is not available */
function mount3d(box: HTMLElement, flat: HTMLCanvasElement): CharView | null {
  try {
    const v = new CharView(true); v.setLevelCam(6.4, 1.15);
    box.append(v.canvas); flat.style.display = 'none';
    try { v.setCos(myCos()); } catch { /* cosmetics are optional */ }
    addEventListener('cubemoor-hat', () => { try { v.setCos(myCos()); } catch { /* */ } });
    new ResizeObserver(() => { const r = box.getBoundingClientRect(); if (r.width > 1 && r.height > 1) v.setSize(r.width, r.height); }).observe(box);
    return v;
  } catch { flat.style.display = ''; return null; }
}
let lastT = 0;
function loop(t: number) {
  requestAnimationFrame(loop);
  if(document.hidden||document.body.classList.contains('cm-overlay')||(!drag&&t-lastT<31))return;
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
  if (heroV && card.offsetParent !== null) {
    if (!drag) spinT += dt * 0.7;
    spinC += (spinT - spinC) * Math.min(1, dt * 8);
    heroV.spin = spinC; heroV.update(dt, ptrX, ptrY);
  }
  if (bigV && !modal.classList.contains('hidden')) { bigV.spin += dt * 0.5; bigV.update(dt, ptrX, ptrY); }
}

const curNick = () => accountNick() || L('guest');
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

function previewSrc(): CanvasImageSource { return pendingCv ?? (pendingReset ? originalSource() : skinSource()); }

function hatNow() { return pendingHat ?? santaHatOn(); }
function previewCos(): Record<string, string> {
  const c: Record<string, string> = { ...myCos() };
  if (pendingHat === true) c.head = 'hat_santa'; else if (pendingHat === false && c.head === 'hat_santa') delete c.head;
  return c;
}
function dirty() { return !!pendingFile || pendingReset || (pendingHat !== null && pendingHat !== santaHatOn()) || nickIn.value.trim() !== accountNick() && nickIn.value.trim() !== ''; }
function say(text: string, cls = '') { msg.textContent = text; msg.className = 'pc2-msg ' + cls; }
function sync() {
  const d = dirty();
  saveBtn.disabled = !d; saveBtn.classList.toggle('ready', d);
  if (d && !msg.classList.contains('err') && !msg.classList.contains('ok')) say(pendingFile ? L('picked') : L('changes'));
  drawBody(big, previewSrc());
  try { bigV?.setCos(previewCos()); } catch { /* */ }
  hatBtn.classList.toggle('on', hatNow()); hatBtn.setAttribute('aria-pressed', String(hatNow()));
  (hatBtn.querySelector('b') as HTMLElement).textContent = hatNow() ? L('hatOn') : L('hatOff');
  (hatBtn.querySelector('span') as HTMLElement).textContent = L('hat');
  try { bigV?.previewSkin(pendingCv ?? (pendingReset ? originalSource() : null), pendingCv ? pendingSlim : false); } catch { /* flat preview stays */ }
}
export function refreshMenuCard() {
  if (!card) return;
  plate.textContent = curNick();
  drawBody(mini, skinSource());
  card.setAttribute('aria-label', L('open'));
}

async function stage(file: File) {
  if (!/\.png$/i.test(file.name) && !/^image\/png$/i.test(file.type)) { say(L('errType'), 'err'); return; }
  if (file.size > 2_000_000) { say(L('errSize'), 'err'); return; }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = url; });
    const n = normalizeSkin(img);
    if (!n) { say(L('errDim'), 'err'); return; }
    pendingFile = file; pendingCv = n.cv; pendingSlim = n.slim; pendingReset = false;
    say(L('picked')); msg.classList.remove('err', 'ok'); sync();
  } catch { say(L('errType'), 'err'); }
  finally { URL.revokeObjectURL(url); }
}

async function save() {
  const nick = nickIn.value.trim();
  if (nick && nick !== accountNick() && !NICK_RE.test(nick)) { say(L('errNick'), 'err'); nickIn.focus(); return; }
  saveBtn.disabled = true; saveBtn.classList.add('busy'); saveBtn.querySelector('span')!.textContent = L('saving');
  try {
    if (nick && nick !== accountNick()) {
      if (getAccount()) { try { await changeNick(nick); } catch { say(L('errNet'), 'err'); throw new Error('nick'); } }
      else localStorage.setItem('cubemoor.nick', nick);
    }
    if (pendingFile) {
      const err = await uploadSkin(pendingFile);
      if (err) { say(err === 'skin.errDim' ? L('errDim') : err === 'skin.errSize' ? L('errSize') : L('errType'), 'err'); throw new Error('skin'); }
    } else if (pendingReset) useSkin(false);
    if (pendingHat !== null) setSantaHat(pendingHat);
    pendingFile = null; pendingCv = null; pendingReset = false; pendingHat = null;
    say(L('saved'), 'ok');
    saveBtn.classList.remove('busy'); saveBtn.classList.add('done'); saveBtn.querySelector('span')!.textContent = L('saved');
    refreshMenuCard();
    setTimeout(() => { saveBtn.classList.remove('done'); saveBtn.querySelector('span')!.textContent = L('save'); msg.className = 'pc2-msg'; msg.textContent = ''; sync(); }, 1600);
  } catch {
    saveBtn.classList.remove('busy'); saveBtn.querySelector('span')!.textContent = L('save'); sync();
  }
}

function open() {
  pendingFile = null; pendingCv = null; pendingReset = false; pendingHat = null;
  nickIn.value = accountNick(); nickIn.placeholder = L('guest');
  modal.classList.remove('hidden'); say('');
  if (!bigV) bigV = mount3d(left3d, big);
  try { bigV?.previewSkin(null); } catch { /* */ }
  sync(); setTimeout(() => nickIn.focus(), 50);
}
function close() { modal.classList.add('hidden'); }

export function initMenuCard(root: HTMLElement) {
  if (card) return;
  // --- the card on the menu
  card = el('button', 'mc-char'); card.type = 'button';
  const fig = el('div', 'mc-char-fig'); mini = el('canvas'); mini.width = 128; mini.height = 256; fig.append(mini);
  plate = el('div', 'mc-plate'); const shadow = el('div', 'mc-char-shadow');
  card.append(fig, shadow, plate);
  card.onclick = () => { if (drag?.moved) return; open(); };
  card.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: spinT, moved: false }; });
  addEventListener('pointermove', (e) => { if (drag) { const d = e.clientX - drag.x; if (Math.abs(d) > 6) drag.moved = true; if (drag.moved) { spinT = drag.s + d * 0.012; } } });
  addEventListener('pointerup', () => { setTimeout(() => { drag = null; }, 0); });
  addEventListener('pointercancel', () => { drag = null; });
  root.append(card);
  heroV = mount3d(fig, mini);
  // --- the profile window
  modal = el('div', 'pc2 hidden'); modal.setAttribute('role', 'dialog');
  const box = el('div', 'pc2-box');
  const head = el('div', 'pc2-head'); const h = el('h2'); h.id = 'pc2-title'; head.append(h);
  const x = el('button', 'pc2-x', '✕'); x.type = 'button'; x.onclick = close; head.append(x);
  const body = el('div', 'pc2-body');
  const left = el('div', 'pc2-prev'); left3d = left; big = el('canvas'); big.width = 128; big.height = 256; left.append(big);
  const right = el('div', 'pc2-form');
  const lab = el('label', 'pc2-lab'); lab.htmlFor = 'pc2-nick';
  nickIn = el('input', 'pc2-in'); nickIn.id = 'pc2-nick'; nickIn.maxLength = 16; nickIn.autocomplete = 'off'; nickIn.spellcheck = false;
  nickIn.oninput = () => { msg.className = 'pc2-msg'; msg.textContent = ''; sync(); };
  nickIn.onkeydown = (e) => { if (e.key === 'Enter' && dirty()) void save(); };
  drop = el('div', 'pc2-drop'); drop.tabIndex = 0;
  fileIn = el('input'); fileIn.type = 'file'; fileIn.accept = 'image/png,.png'; fileIn.hidden = true;
  drop.onclick = () => fileIn.click();
  drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } };
  fileIn.onchange = () => { const f = fileIn.files?.[0]; fileIn.value = ''; if (f) void stage(f); };
  for (const ev of ['dragenter', 'dragover']) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop']) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', (e) => { const f = (e as DragEvent).dataTransfer?.files?.[0]; if (f) void stage(f); });
  const rst = el('button', 'pc2-link'); rst.type = 'button';
  rst.onclick = () => { pendingFile = null; pendingCv = null; pendingReset = true; msg.className = 'pc2-msg'; msg.textContent = ''; sync(); };
  hatBtn = el('button', 'pc2-hat'); hatBtn.type = 'button';
  const hi = el('canvas'); hi.width = hi.height = 48; drawSantaIcon(hi);
  hatBtn.append(hi, el('span'), el('b'));
  hatBtn.onclick = () => { pendingHat = !hatNow(); if (pendingHat === santaHatOn()) pendingHat = null; msg.className = 'pc2-msg'; msg.textContent = ''; sync(); };
  msg = el('div', 'pc2-msg');
  saveBtn = el('button', 'pc2-save'); saveBtn.type = 'button'; saveBtn.disabled = true;
  saveBtn.innerHTML = '<i class="pc2-gem" aria-hidden="true"></i><span></span><b class="pc2-shine" aria-hidden="true"></b>';
  saveBtn.onclick = () => void save();
  right.append(lab, nickIn, drop, fileIn, hatBtn, rst, msg, saveBtn);
  body.append(left, right); box.append(head, body); modal.append(box);
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) close(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) { e.stopPropagation(); close(); } }, true);
  root.append(modal);
  const texts = () => {
    h.textContent = L('title'); lab.textContent = L('name');
    drop.innerHTML = `<b>⬆</b><span>${L('drop')}</span><i>${L('hint')}</i>`;
    rst.textContent = L('reset'); if (!saveBtn.classList.contains('busy') && !saveBtn.classList.contains('done')) saveBtn.querySelector('span')!.textContent = L('save');
    x.setAttribute('aria-label', L('close'));
  };
  let lastLang = '';
  const retext = () => { const l = getLang(); if (l !== lastLang) { lastLang = l; texts(); } refreshMenuCard(); };
  retext();
  onSkinChange(() => { refreshMenuCard(); if (!modal.classList.contains('hidden')) sync(); });
  setInterval(retext, 1500);
  requestAnimationFrame(loop); // follows a language switch and a late-loading default skin
}
