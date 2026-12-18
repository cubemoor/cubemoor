import {strength,mismatch} from './formChecks';
// 1.6.0: the account window of the Online Beta: only a nickname and a password. Pop-up with animations,
// live nickname check, password strength, a "done" celebration. Used when the game runs on Appwrite (see aw.ts).
import { getLang } from './i18n';
import { registerNick, loginNick, nickFree, AuthError, type Account } from './auth';

const T = {
  ru: {
    welcome: 'Добро пожаловать в Cubemoor', sub: 'Играй с друзьями в общем мире. Для входа нужны ник и пароль.',
    up: 'Создать аккаунт', inn: 'Войти', nick: 'Никнейм', pass: 'Пароль',
    nickHint: '3–16 символов: буквы, цифры или _', passHint: 'Минимум 6 символов. Запомни пароль: восстановить его нельзя.',
    free: 'Ник свободен', taken: 'Этот ник уже занят', checking: 'Проверяем…', bad: 'Только буквы, цифры и _, от 3 до 16',
    goUp: 'Создать аккаунт и играть', goIn: 'Войти и играть', weak: 'Слабый', mid: 'Нормальный', good: 'Хороший', great: 'Отличный',
    done: 'Готово!', hello: (n: string) => `Привет, ${n}!`, doneIn: 'Ты вошёл в аккаунт', doneUp: 'Аккаунт создан', loading: 'Открываем сервер…',
    close: 'Закрыть', skip: 'Пока без аккаунта: играть одному', ready: 'Можно играть', show: 'Показать пароль', haveNo: 'Нет аккаунта? Создай его за 10 секунд', haveYes: 'Уже есть аккаунт? Войди',
    e: { nick: 'Ник: 3–16 символов, буквы, цифры или _', pass: 'Пароль: минимум 6 символов', nick_taken: 'Этот ник уже занят, придумай другой', wrong: 'Неверный ник или пароль', wait: 'Слишком много попыток, подожди пару минут', network: 'Нет связи с сервером, попробуй ещё раз', error: 'Что-то пошло не так, попробуй ещё раз', email: 'Неверный ник', email_taken: 'Такой аккаунт уже есть, нажми «Войти»' },
  },
  en: {
    welcome: 'Welcome to Cubemoor', sub: 'Play with friends in a shared world. All you need is a nickname and a password.',
    up: 'Create account', inn: 'Log in', nick: 'Nickname', pass: 'Password',
    nickHint: '3-16 characters: letters, digits or _', passHint: 'At least 6 characters. Remember it: it cannot be recovered.',
    free: 'Nickname is free', taken: 'This nickname is taken', checking: 'Checking…', bad: 'Letters, digits and _ only, 3 to 16',
    goUp: 'Create account and play', goIn: 'Log in and play', weak: 'Weak', mid: 'Okay', good: 'Good', great: 'Great',
    done: 'Done!', hello: (n: string) => `Hello, ${n}!`, doneIn: 'You are logged in', doneUp: 'Account created', loading: 'Opening the server…',
    close: 'Close', skip: 'Not now: play alone', ready: 'Ready to play', show: 'Show password', haveNo: 'No account? Make one in 10 seconds', haveYes: 'Already have one? Log in',
    e: { nick: 'Nickname: 3-16 characters, letters, digits or _', pass: 'Password: at least 6 characters', nick_taken: 'This nickname is taken, pick another', wrong: 'Wrong nickname or password', wait: 'Too many attempts, wait a couple of minutes', network: 'No connection to the server, try again', error: 'Something went wrong, try again', email: 'Wrong nickname', email_taken: 'This account already exists, press "Log in"' },
  },
};
const L = () => T[getLang() === 'ru' ? 'ru' : 'en'];
const NICK_OK = /^[A-Za-z0-9_\u0400-\u04FF]{3,16}$/;

let root: HTMLElement | null = null;
let mode: 'up' | 'in' = 'up';
let onDone: ((a: Account) => void) | null = null;
let busy = false;
let goOnline = true;
let checkT=0,checkSeq=0,focusT=0,closeT=0;
let onCancel:(()=>void)|undefined;
let backTo:HTMLElement|null=null;
let repeat:HTMLInputElement;
const mismatchText=()=>getLang()==='ru'?'Пароли не совпадают':'Passwords do not match';
function resetSecrets(){
 if(!els)return;
 els.pass.value=repeat.value='';els.pass.type=repeat.type='password';
 els.eye.classList.remove('on');els.eye.setAttribute('aria-pressed','false');
 repeat.removeAttribute('aria-invalid');onPass();
}
function stopCheck(){clearTimeout(checkT);checkSeq++;}

let els: { card: HTMLElement; tabs: HTMLElement; ink: HTMLElement; form: HTMLFormElement; nick: HTMLInputElement; pass: HTMLInputElement; nickState: HTMLElement; nickHint: HTMLElement; passHint: HTMLElement; str: HTMLElement; strT: HTMLElement; msg: HTMLElement; go: HTMLButtonElement; goT: HTMLElement; done: HTMLElement; doneN: HTMLElement; doneS: HTMLElement; title: HTMLElement; sub: HTMLElement; swap: HTMLButtonElement; skip: HTMLButtonElement; tabUp: HTMLButtonElement; tabIn: HTMLButtonElement; eye: HTMLButtonElement; confetti: HTMLElement; x: HTMLButtonElement } | null = null;

function build() {
  const r = document.createElement('div');
  r.setAttribute('aria-labelledby','awa-heading');r.id = 'aw-auth'; r.className = 'awa hidden'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-modal', 'true');
  let blocks = '';
  const cols = ['#62d84e', '#3fa631', '#8a5a36', '#6d4527', '#ffd54a', '#9ad4ff'];
  for (let i = 0; i < 7; i++) {
    const s = 18 + ((i * 7) % 26), x = (i * 61) % 100, d = 9 + ((i * 5) % 9), dl = -((i * 3) % 12);
    blocks += `<i style="left:${x}%;width:${s}px;height:${s}px;background:${cols[i % cols.length]};animation-duration:${d}s;animation-delay:${dl}s"></i>`;
  }
  r.innerHTML = `
    <div class="awa-bg" aria-hidden="true">${blocks}</div>
    <div class="awa-card" tabindex="-1">
      <button class="awa-x" type="button">✕</button>
      <div class="awa-cube" aria-hidden="true"><div><b class="t"></b><b class="f"></b><b class="b"></b><b class="l"></b><b class="r"></b><b class="d"></b></div></div>
      <h2 class="awa-title" id="awa-heading"></h2>
      <p class="awa-sub"></p>
      <div class="awa-tabs" role="tablist"><button type="button" class="on" data-m="up" role="tab"></button><button type="button" data-m="in" role="tab"></button><i class="awa-ink"></i></div>
      <form class="awa-form" autocomplete="on" novalidate>
        <label class="awa-f"><span class="awa-l nl"></span><input name="username" type="text" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false" enterkeyhint="next"><i class="awa-st"></i></label>
        <div class="awa-hint nh" aria-live="polite"></div>
        <label class="awa-f"><span class="awa-l pl"></span><input name="password" type="password" maxlength="64" autocomplete="new-password" enterkeyhint="go"><button type="button" class="awa-eye">👁</button></label>
        <div class="awa-str" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>
        <div class="awa-hint ph"></div>
        <label class="awa-f awa-repeat"><span class="awa-l"></span><input type="password" autocomplete="new-password" maxlength="64" enterkeyhint="go"></label>
        <div class="awa-msg" role="alert"></div>
        <button class="awa-go" type="submit"><span class="awa-go-t"></span><span class="awa-spin"></span><b class="awa-shine"></b></button>
        <button class="awa-swap" type="button"></button>
        <button class="awa-skip" type="button"></button>
      </form>
      <div class="awa-done hidden" aria-live="polite">
        <svg viewBox="0 0 52 52" class="awa-check"><circle cx="26" cy="26" r="23"/><path d="M16 27l7 7 14-15"/></svg>
        <h3 class="awa-dn"></h3><p class="awa-ds"></p>
        <div class="awa-conf"></div>
      </div>
    </div>`;
  document.body.append(r);
  const q = <T extends HTMLElement>(s: string) => r.querySelector(s) as T;
  els = {
    card: q('.awa-card'), tabs: q('.awa-tabs'), ink: q('.awa-ink'), form: q('.awa-form'), nick: q('input[name=username]'), pass: q('input[name=password]'),
    nickState: q('.awa-st'), nickHint: q('.nh'), passHint: q('.ph'), str: q('.awa-str'), strT: q('.awa-str b'), msg: q('.awa-msg'), go: q('.awa-go'), goT: q('.awa-go-t'),
    done: q('.awa-done'), doneN: q('.awa-dn'), doneS: q('.awa-ds'), title: q('.awa-title'), sub: q('.awa-sub'), swap: q('.awa-swap'), skip: q('.awa-skip'),
    tabUp: q('[data-m=up]'), tabIn: q('[data-m=in]'), eye: q('.awa-eye'), confetti: q('.awa-conf'), x: q('.awa-x'),
  };
  repeat=q<HTMLInputElement>('.awa-repeat input');
  repeat.oninput=()=>{repeat.removeAttribute('aria-invalid');els!.msg.textContent='';els!.msg.className='awa-msg';};
  repeat.onblur=()=>{if(repeat.value&&mismatch(mode==='up',els!.pass.value,repeat.value)){repeat.setAttribute('aria-invalid','true');els!.msg.textContent=mismatchText();els!.msg.className='awa-msg err';}};
  els.x.onclick = () => close();
  r.addEventListener('pointerdown', (e) => { if (e.target === r || (e.target as HTMLElement).classList.contains('awa-bg')) close(); });
  window.addEventListener('keydown',e=>{
    if(!root||root.classList.contains('hidden'))return;
    if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close();return;}
    if(e.key==='Tab'){
      const focusable=Array.from(r.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')).filter(el=>el.getClientRects().length);
      const first=focusable[0],last=focusable[focusable.length-1];
      if(!first){e.preventDefault();return;}
      if(!r.contains(document.activeElement)||(e.shiftKey?document.activeElement===first:document.activeElement===last)){e.preventDefault();(e.shiftKey?last:first).focus();}
    }
  },true);
  els.tabUp.onclick=()=>{if(mode!=='up')setMode('up');};els.tabIn.onclick=()=>{if(mode!=='in')setMode('in');};
  els.swap.onclick = () => setMode(mode === 'up' ? 'in' : 'up');
  els.skip.onclick = () => close();
  els.eye.onclick = () => { const on = els!.pass.type === 'password'; els!.pass.type = on ? 'text' : 'password'; els!.eye.classList.toggle('on', on);els!.eye.setAttribute('aria-pressed',String(on));repeat.type=els!.pass.type; };
  els.nick.addEventListener('input', onNick);
  els.nick.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();els!.pass.focus();}});
  els.pass.addEventListener('keydown',e=>{if(e.key==='Enter'&&mode==='up'&&!e.isComposing){e.preventDefault();repeat.focus();}});
  els.pass.addEventListener('input', onPass);
  els.form.addEventListener('submit', (e) => { e.preventDefault(); void submit(); });
  root = r;
}

function texts() {
  if (!els) return;
  const l = L();
  els.title.textContent = l.welcome; els.sub.textContent = l.sub;
  els.tabUp.textContent = l.up; els.tabIn.textContent = l.inn;
  (root!.querySelector('.nl') as HTMLElement).textContent = l.nick; (root!.querySelector('.pl') as HTMLElement).textContent = l.pass;
  els.eye.setAttribute('aria-label',l.show);
  root!.querySelector('.awa-repeat span')!.textContent=getLang()==='ru'?'Повторите пароль':'Confirm password';
  els.eye.title = l.show; els.x.setAttribute('aria-label', l.close);
  els.goT.textContent = goOnline?(mode==='up'?l.goUp:l.goIn):(mode==='up'?l.up:l.inn);
  els.swap.textContent = mode === 'up' ? l.haveYes : l.haveNo;
  els.skip.textContent = l.skip;
  els.nickHint.textContent = mode === 'up' ? l.nickHint : '';
  els.passHint.textContent = mode === 'up' ? l.passHint : '';
}
function setMode(m: 'up' | 'in') {
  if (!els || busy) return;
  stopCheck();resetSecrets();mode = m;
  repeat.disabled=m==='in';repeat.parentElement!.classList.toggle('hidden',m==='in');
  els.pass.setAttribute('enterkeyhint',m==='up'?'next':'go');
  els.nickHint.className='awa-hint nh';
  els.card.classList.toggle('mode-in', m === 'in');
  els.tabUp.classList.toggle('on', m === 'up'); els.tabIn.classList.toggle('on', m === 'in');
  els.tabUp.setAttribute('aria-selected', String(m === 'up')); els.tabIn.setAttribute('aria-selected', String(m === 'in'));
  els.ink.style.transform = m === 'up' ? 'translateX(0)' : 'translateX(100%)';
  els.pass.autocomplete = m === 'up' ? 'new-password' : 'current-password';
  els.str.classList.toggle('hidden', m === 'in');
  els.nickState.className = 'awa-st';
  els.msg.textContent = ''; els.msg.className = 'awa-msg';
  texts();
  if (m === 'in') { const last = localStorage.getItem('cubemoor.lastnick'); if (last && !els.nick.value) els.nick.value = last; } else onNick();
}

function onNick() {
  if (!els) return;
  els.msg.textContent = ''; els.msg.className = 'awa-msg';
  const v = els.nick.value.trim(), st = els.nickState, l = L();
  stopCheck();
  if (mode === 'in' || !v) { st.className = 'awa-st'; els.nickHint.textContent = mode === 'up' ? l.nickHint : ''; els.nickHint.className = 'awa-hint nh'; return; }
  if (!NICK_OK.test(v)) { st.className = 'awa-st bad'; els.nickHint.textContent = l.bad; els.nickHint.className = 'awa-hint nh err'; return; }
  st.className = 'awa-st wait'; els.nickHint.textContent = l.checking; els.nickHint.className = 'awa-hint nh';
  const seq = ++checkSeq;
  checkT = window.setTimeout(async () => {
    const free = await nickFree(v);
    if(seq!==checkSeq||!els||mode!=='up'||els.nick.value.trim()!==v||root?.classList.contains('hidden'))return;
    if (free === null) { st.className = 'awa-st'; els.nickHint.textContent = getLang()==='ru'?'Проверка ника недоступна. Попробуйте ещё раз.':'Nickname check unavailable. Try again.'; els.nickHint.className = 'awa-hint nh'; }
    else if (free) { st.className = 'awa-st ok'; els.nickHint.textContent = l.free; els.nickHint.className = 'awa-hint nh good'; }
    else { st.className = 'awa-st bad'; els.nickHint.textContent = l.taken; els.nickHint.className = 'awa-hint nh err'; }
  }, 380);
}
function onPass() {
  if (!els) return;
  els.msg.textContent = ''; els.msg.className = 'awa-msg';
  repeat.removeAttribute('aria-invalid');
  const s = els.pass.value ? strength(els.pass.value) : 0, l = L();
  els.str.dataset.s = String(s);
  els.strT.textContent = s ? [l.weak, l.mid, l.good, l.great][s - 1] : '';
}

function fail(code: string) {
  if (!els) return;
  const m = (L().e as Record<string, string>)[code] ?? L().e.error;
  els.msg.textContent = m; els.msg.className = 'awa-msg err';
  els.card.classList.remove('shake'); void els.card.offsetWidth; els.card.classList.add('shake');
  if (code === 'nick' || code === 'nick_taken' || code === 'wrong' || code === 'email') els.nick.focus(); else if (code === 'pass') els.pass.focus();
}
function setBusy(b: boolean) {
  busy = b;
  if (!els) return;
  els.go.disabled = b; els.go.classList.toggle('busy', b);
  repeat.disabled=b||mode==='in';els.form.setAttribute('aria-busy',String(b));
  for(const btn of [els.tabUp,els.tabIn,els.x,els.swap,els.skip,els.eye])btn.disabled=b;
  els.nick.disabled = b; els.pass.disabled = b;
}
async function submit() {
  if (!els || busy) return;
  const nick = els.nick.value.trim(), pass = els.pass.value;
  if (!NICK_OK.test(nick)) return fail('nick');
  if (pass.length < 6) return fail('pass');
  if(mismatch(mode==='up',pass,repeat.value)){
    repeat.setAttribute('aria-invalid','true');els.msg.textContent=mismatchText();els.msg.className='awa-msg err';repeat.focus();return;
  }
  stopCheck();els.nickState.className='awa-st';els.nickHint.textContent='';
  setBusy(true); els.msg.textContent = ''; els.msg.className = 'awa-msg';
  try {
    const a = mode === 'up' ? await registerNick(nick, pass) : await loginNick(nick, pass);
    try{localStorage.setItem('cubemoor.lastnick',a.nick||nick);}catch{/* optional */}
    resetSecrets();
    setBusy(false);
    celebrate(a);
  } catch (e) {
    setBusy(false);
    fail(e instanceof AuthError ? e.code : 'error');
  }
}
function celebrate(a: Account) {
  if (!els || !root) return;
  const l = L();
  els.doneN.textContent = l.hello(a.nick || els.nick.value.trim());
  els.doneS.textContent = (mode === 'up' ? l.doneUp : l.doneIn) + ' · ' + (goOnline ? l.loading : l.ready);
  els.card.classList.add('finished');
  els.done.classList.remove('hidden');
  // confetti: little blocks flying out of the middle
  const cols = ['#62d84e', '#ffd54a', '#9ad4ff', '#ff8a8a', '#c59cff', '#ffffff'];
  let h = '';
  for (let i = 0; i < 44; i++) {
    const ang = (i / 44) * Math.PI * 2 + ((i * 37) % 10) / 10, dist = 90 + ((i * 53) % 150), sz = 6 + ((i * 7) % 8);
    h += `<i style="--dx:${Math.round(Math.cos(ang) * dist)}px;--dy:${Math.round(Math.sin(ang) * dist - 40)}px;--r:${(i * 83) % 540}deg;width:${sz}px;height:${sz}px;background:${cols[i % cols.length]};animation-delay:${(i % 6) * 0.03}s"></i>`;
  }
  els.confetti.innerHTML = h;
  window.setTimeout(() => { const cb = onDone; close(true); cb?.(a); }, 1700);
}

function close(done = false) {
  if (!root || !els) return;
  if(busy||(!done&&els.card.classList.contains('finished'))||root.classList.contains('leaving'))return;
  stopCheck();clearTimeout(focusT);resetSecrets();
  root.classList.add('leaving');document.body.classList.remove('cm-overlay');
  closeT=window.setTimeout(() => { root?.classList.add('hidden');if(!done&&backTo?.isConnected)backTo.focus({preventScroll:true}); root?.classList.remove('leaving'); els?.card.classList.remove('finished', 'shake'); els?.done.classList.add('hidden'); }, 220);
  if(!done){onDone=null;onCancel?.();}onCancel=undefined;
}

/** open the window; cb runs after the account is created / the player is logged in */
export function openAuthPopup(opts: { onCancel?:()=>void;msg?: string; mode?: 'up' | 'in'; goOnline?: boolean; onDone: (a: Account) => void }) {
  if (!root) build();
  if (!els || !root) return;
  if(busy||els.card.classList.contains('finished')&&!root.classList.contains('leaving'))return;
  clearTimeout(closeT);clearTimeout(focusT);onCancel=opts.onCancel;backTo=document.activeElement as HTMLElement|null;
  onDone = opts.onDone; busy = false; goOnline = opts.goOnline !== false;
  els.pass.value = ''; onPass();
  els.card.classList.remove('finished', 'shake'); els.done.classList.add('hidden'); els.confetti.innerHTML = '';
  root.classList.remove('hidden', 'leaving');document.body.classList.add('cm-overlay');
  const m = opts.mode ?? (localStorage.getItem('cubemoor.hadAcc') ? 'in' : 'up');
  mode = m === 'up' ? 'in' : 'up'; // setMode returns early when nothing changes: force a refresh
  setMode(m);
  if (opts.msg) { els.msg.textContent = opts.msg; els.msg.className = 'awa-msg info'; }
  els.card.scrollTop=0;focusT=window.setTimeout(() => (m === 'in' && els!.nick.value ? els!.pass : els!.nick).focus(), 250);
}
