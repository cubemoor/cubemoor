// Rules and policies (1.0.5): shown in Options -> Rules. Five short documents, readable on phones and PC.
import { getLang } from './i18n';
import { pix } from './pixicons';

interface Doc { id: string; icon: string; title: string; sub: string; items: string[] }
const UPDATED = { en: 'Updated October 12, 2026', ru: 'Обновлено 12 октября 2026' };

const DOCS: Record<'en' | 'ru', Doc[]> = {
  ru: [
    { id: 'game', icon: '⚔', title: 'Правила игры', sub: 'Как играть честно и дружно', items: [
      'Уважай других игроков: без оскорблений, угроз, травли и дискриминации.',
      'Никаких читов, макросов, ботов и использования багов. Нашёл баг — напиши разработчику в Чат игры.',
      'Второй аккаунт можно завести, но нельзя использовать его, чтобы фармить муриты и награды (например, поддаваться в мини-играх), переводить муриты на основной аккаунт или обходить бан. За это блокируются все аккаунты нарушителя.',
      'Не выдавай себя за другого игрока, разработчика или владельца сервера.',
      'Без спама, флуда, рекламы и ссылок на чужие проекты в чате и на табличках.',
      'Не ломай и не воруй чужие постройки (гриферство), если на сервере это не разрешено.',
      'Нарушителей можно выгнать, забанить на сервере или заблокировать аккаунт.',
    ] },
    { id: 'owners', icon: '👑', title: 'Правила для владельцев серверов', sub: 'Cubemoor Host и сборки', items: [
      'Владелец отвечает за то, что происходит на его сервере, и за выбор админов.',
      'Баны и режим игры выдавай честно: нельзя наказывать игроков без причины.',
      'Нельзя продавать за реальные деньги вещи, режимы или права на своём сервере.',
      'Название, описание и постройки не должны нарушать правила игры.',
      'Бесплатный сервер работает 5 дней, его можно продлевать. Заброшенные серверы удаляются через 7 дней после окончания срока.',
    ] },
    { id: 'privacy', icon: '🔒', title: 'Политика конфиденциальности', sub: 'Какие данные мы храним', items: [
      'Для аккаунта мы храним e-mail, ник, зашифрованный пароль, муриты и купленные украшения.',
      'На сервере хранятся постройки, сообщения чата не сохраняются надолго.',
      'Настройки и одиночные миры хранятся только в твоём браузере.',
      'Мы не продаём и не передаём твои данные третьим лицам, кроме случаев, которых требует закон.',
      'Чтобы удалить аккаунт и данные, напиши разработчику в Чат игры с этого аккаунта.',
    ] },
    { id: 'terms', icon: '📜', title: 'Условия использования', sub: 'Что ты принимаешь, когда играешь', items: [
      'Cubemoor — бесплатная браузерная игра в бета-версии: возможны ошибки, сбросы и перерывы в работе.',
      'Аккаунт личный: не передавай пароль. За действия с аккаунта отвечает его владелец.',
      'Мы можем менять игру, правила и эти условия; о важных изменениях пишем в «Что нового».',
      'Cubemoor не связан с Mojang и Microsoft. Minecraft — их торговая марка.',
      'Играя, ты соглашаешься с правилами игры и политикой конфиденциальности.',
    ] },
    { id: 'shop', icon: '💎', title: 'Муриты и покупки', sub: 'Игровая валюта и украшения', items: [
      'Муриты — игровая валюта. Их дают за победы в мини-играх (не больше 20 наград за победы в день), ежедневный бонус, время на серверах и награды ранга.',
      'Муриты и украшения не имеют денежной стоимости, их нельзя обменять на деньги. Муриты можно перевести другому игроку в Чате, но нельзя продавать их или покупать за реальные деньги.',
      'Покупки в магазине остаются на аккаунте навсегда и видны другим игрокам.',
      'Если потратил муриты по ошибке или вещь пропала — напиши разработчику в Чат игры, разберёмся.',
      'Муриты, полученные через баги или читы, забираются, аккаунт могут заблокировать.',
    ] },
  ],
  en: [
    { id: 'game', icon: '⚔', title: 'Game rules', sub: 'Play fair and be friendly', items: [
      'Respect other players: no insults, threats, bullying or discrimination.',
      'No cheats, macros, bots or bug abuse. Found a bug? Message the developer in the game Chat.',
      'You may have a second account, but you may not use it to farm murites and rewards (for example by losing on purpose in game modes), to send murites to your main account or to get around a ban. All accounts of the rule breaker get blocked for that.',
      'Do not pretend to be another player, the developer or a server owner.',
      'No spam, flooding, ads or links to other projects in chat and on signs.',
      'Do not break or steal other people\'s builds (griefing) unless the server allows it.',
      'Rule breakers can be kicked, banned on a server or have their account blocked.',
    ] },
    { id: 'owners', icon: '👑', title: 'Rules for server owners', sub: 'Cubemoor Host and builds', items: [
      'The owner is responsible for what happens on the server and for choosing admins.',
      'Use bans and game modes fairly: do not punish players without a reason.',
      'Do not sell items, modes or permissions on your server for real money.',
      'The name, description and builds must follow the game rules.',
      'A free server runs for 5 days and can be extended. Abandoned servers are deleted 7 days after they expire.',
    ] },
    { id: 'privacy', icon: '🔒', title: 'Privacy policy', sub: 'What data we keep', items: [
      'For your account we keep the e-mail, nickname, encrypted password, murites and bought items.',
      'Servers keep their builds; chat messages are not stored for long.',
      'Settings and singleplayer worlds stay only in your browser.',
      'We do not sell or share your data with third parties, except when the law requires it.',
      'To delete your account and data, message the developer in the game Chat from that account.',
    ] },
    { id: 'terms', icon: '📜', title: 'Terms of use', sub: 'What you accept when you play', items: [
      'Cubemoor is a free browser game in beta: bugs, resets and downtime can happen.',
      'Your account is personal: do not share the password. The account owner is responsible for what happens on it.',
      'We can change the game, the rules and these terms; important changes are listed in "What\'s new".',
      'Cubemoor is not affiliated with Mojang or Microsoft. Minecraft is their trademark.',
      'By playing you accept the game rules and the privacy policy.',
    ] },
    { id: 'shop', icon: '💎', title: 'Murites and purchases', sub: 'In-game currency and cosmetics', items: [
      'Murites are an in-game currency. You get them for wins in game modes (up to 20 win rewards a day), the daily bonus, time on servers and rank rewards.',
      'Murites and cosmetics have no money value and cannot be exchanged for money. Murites can be sent to another player in the Chat, but they may not be sold or bought for real money.',
      'Shop purchases stay on your account forever and other players see them.',
      'Spent murites by mistake or an item is missing? Message the developer in the game Chat.',
      'Murites gained through bugs or cheats are removed and the account may be blocked.',
    ] },
  ],
};

let built = '';
/** 1.1.3: each document has its own colour and hand-drawn pixel icon */
const LOOK: Record<string, { ic: string; c: string; c2: string }> = {
  game: { ic: 'sword', c: '#5fd06a', c2: '#2f7a3a' },
  owners: { ic: 'r_crown', c: '#ffc93a', c2: '#a8701a' },
  privacy: { ic: 'lock', c: '#5aaeff', c2: '#2a5aa8' },
  terms: { ic: 'r_scroll', c: '#b78cff', c2: '#5e3aa8' },
  shop: { ic: 'r_gem', c: '#4fe0d8', c2: '#1f8a8a' },
};
const TXT = {
  ru: { title: 'Правила и документы', hint: 'Играй честно и дружно — тогда весело всем', items: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'пункт' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'пункта' : 'пунктов'}`, foot: 'Остались вопросы или нашёл нарушителя? Напиши разработчику в Чат игры.' },
  en: { title: 'Rules and documents', hint: 'Play fair and be friendly - then everyone has fun', items: (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`, foot: 'Questions, or found a rule breaker? Message the developer in the game Chat.' },
};
function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt?: string) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
export function renderRules(root: HTMLElement) {
  const lang = getLang() === 'ru' ? 'ru' : 'en';
  if (built === lang && root.childElementCount) return;
  built = lang;
  root.replaceChildren();
  const T = TXT[lang];
  // header: shield, title, date
  const hero = el('div', 'rl-hero');
  const hi = el('div', 'rl-hic'); hi.innerHTML = pix('r_shield');
  const ht = el('div', 'rl-ht'); ht.append(el('b', '', T.title), el('span', '', T.hint));
  const upd = el('div', 'rl-upd'); upd.innerHTML = `<i>${pix('clock')}</i>`; upd.append(UPDATED[lang]);
  hero.append(hi, ht, upd);
  root.append(hero);
  // chips: jump to a document
  const chips = el('div', 'rl-chips');
  root.append(chips);
  const cards: HTMLElement[] = [];
  DOCS[lang].forEach((d) => {
    const lk = LOOK[d.id] ?? LOOK.game;
    const card = el('section', 'rl-card'); card.style.setProperty('--c', lk.c); card.style.setProperty('--c2', lk.c2);
    const head = el('button', 'rl-head'); head.type = 'button';
    const ic = el('span', 'rl-ic'); ic.innerHTML = pix(lk.ic);
    const tt = el('span', 'rl-tt'); tt.append(el('b', '', d.title), el('small', '', d.sub));
    const meta = el('span', 'rl-meta', T.items(d.items.length));
    const arr = el('span', 'rl-arr');
    head.append(ic, tt, meta, arr);
    const body = el('div', 'rl-body'); const inner = el('div', 'rl-inner');
    const ol = el('ol', 'rl-list');
    d.items.forEach((it, k) => { const li = el('li'); li.style.setProperty('--d', (k * 0.04).toFixed(2) + 's'); li.append(el('em', '', String(k + 1)), el('span', '', it)); ol.append(li); });
    inner.append(ol); body.append(inner);
    card.append(head, body);
    head.onclick = () => { const was = card.classList.contains('open'); cards.forEach((o) => o.classList.remove('open')); if (!was) card.classList.add('open'); chips.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', cards[k].classList.contains('open'))); };
    cards.push(card); root.append(card);
    const ch = el('button', 'rl-chip'); ch.type = 'button'; ch.style.setProperty('--c', lk.c); ch.style.setProperty('--c2', lk.c2);
    const ci = el('i'); ci.innerHTML = pix(lk.ic); ch.append(ci, el('span', '', d.title));
    ch.onclick = () => { if (!card.classList.contains('open')) head.click(); setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); };
    chips.append(ch);
  });
  if (cards[0]) { cards[0].classList.add('open'); chips.firstElementChild?.classList.add('on'); }
  const foot = el('div', 'rl-foot'); foot.innerHTML = `<i>${pix('chat')}</i>`; foot.append(T.foot);
  root.append(foot);
}
