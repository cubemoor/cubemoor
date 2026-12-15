import { markCreators, markMod, markRank } from './devbadge';
// Shop (1.0.4): murites (earned in BedWars), cosmetics stored on the account.
import { bases, getAccount } from './auth';

export interface ShopItem { id: string; price: number; slot: 'back' | 'head' | 'neck' | 'feet' | 'aura' | 'arm' | 'shoulder' | 'emote' | 'skin' | 'ring' | 'mbg' | 'outfit' | 'hair' | 'nick' | 'join' | 'nfr'; tags: string; rank?: number; isNew?: boolean; old?: number; cur?: 'candy'; /** 1.1.1: free - unlocked by playing */ free?: { k: 'days' | 'ticks' | 'wins' | 'top3' | 'top10'; n: number }; /** 1.1.0: legendary - a golden card */ rare?: boolean }
export const SHOP_ITEMS: ShopItem[] = [
  // 1.1.2: girls' clothes over any skin, hair styles, name colours
  { id: 'outfit_kitty', price: 450, old: 590, slot: 'outfit', isNew: true, tags: 'одежда костюм кошка кошечка котик пижама кигуруми капюшон ушки хвост юбка девочка девочек милая розовая outfit clothes kitty cat onesie hood ears tail skirt girl cute pink' },
  { id: 'outfit_bear', price: 390, old: 500, slot: 'outfit', isNew: true, tags: 'одежда костюм мишка медведь медвежонок пижама кигуруми капюшон ушки девочка девочек милая коричневая outfit clothes bear teddy onesie hood ears girl cute brown' },
  { id: 'outfit_bunny', price: 420, old: 550, slot: 'outfit', isNew: true, tags: 'одежда костюм зайка заяц кролик пижама кигуруми капюшон ушки девочка девочек милая белая outfit clothes bunny rabbit onesie hood ears girl cute white' },
  { id: 'hair_long', price: 249, old: 320, slot: 'hair', isNew: true, tags: 'волосы причёска прическа длинные локоны блондинка бантик девочка девочек hair long blonde bow girl' },
  { id: 'hair_tails', price: 199, old: 260, slot: 'hair', isNew: true, tags: 'волосы причёска прическа хвостики два хвоста розовые девочка девочек hair pigtails pink girl' },
  { id: 'outfit_dress', price: 520, old: 690, slot: 'outfit', isNew: true, tags: 'одежда платье принцесса принцессы бальное пышное юбка рукава фонарики туфельки колготки девочка девочек милая сиреневое фиолетовое outfit clothes dress princess gown skirt shoes girl cute lilac purple' },
  { id: 'hair_buns', price: 229, old: 290, slot: 'hair', isNew: true, tags: 'волосы причёска прическа пучки гульки шишечки цветы цветочки сакура заколки жемчуг шатенка девочка девочек hair buns space buns flowers sakura pins pearls brown girl' },
  { id: 'tiara_rose', price: 299, old: 390, slot: 'head', isNew: true, tags: 'тиара диадема корона принцесса серебро камни сердечко блестит сияет девочка девочек голова tiara diadem crown princess silver gems heart sparkle girl head' },
  // 1.1.2: server join banners - "<nick> joined the server!" with an animation for everyone on the server
  { id: 'join_legend', price: 2490, old: 2990, slot: 'join', isNew: true, rare: true, tags: 'вход заход зашёл зашел на сервер окно баннер объявление легенда легендарный золото золотой корона лучи дорогой анимация эффект блокмен го join banner announce legend legendary gold crown rays expensive animation effect blockman go' },
  { id: 'join_galaxy', price: 1690, slot: 'join', isNew: true, tags: 'вход заход зашёл зашел на сервер окно баннер объявление космос галактика звёзды звезды планета фиолетовый анимация эффект join banner announce galaxy space stars planet purple animation effect' },
  { id: 'join_fire', price: 1190, slot: 'join', isNew: true, tags: 'вход заход зашёл зашел на сервер окно баннер объявление огонь пламя огненный искры анимация эффект join banner announce fire flame blaze embers animation effect' },
  { id: 'nick_rainbow', price: 149, old: 199, slot: 'nick', isNew: true, tags: 'цвет ника ник никнейм имя радуга радужный цветной nick name color colour rainbow' },
  { id: 'nick_sakura', price: 129, slot: 'nick', isNew: true, tags: 'цвет ника ник никнейм имя сакура розовый фиолетовый nick name color colour sakura pink purple' },
  { id: 'nick_frost', price: 129, slot: 'nick', isNew: true, tags: 'цвет ника ник никнейм имя лёд лед ледяной голубой синий nick name color colour frost ice blue' },
  { id: 'wings_emerald', price: 100, old: 250, slot: 'back', tags: 'крылья wings изумруд изумрудные огонь пламя зелёные зеленые emerald flame fire green спина back скидка sale акция' },
  { id: 'fireflies', price: 19, old: 25, slot: 'aura', tags: 'светлячки огоньки fireflies lights аура' },
  { id: 'feet_stars', price: 49, old: 75, slot: 'feet', tags: 'круг звёзды звезды руны ноги эффект feet stars runes circle' },
  { id: 'halo_sun', price: 69, old: 100, slot: 'head', tags: 'нимб halo солнце голова head ангел' },
  { id: 'wings_aurora', price: 99, old: 150, slot: 'back', tags: 'крылья wings аврора сияние спина back' },
  { id: 'wreath_flowers', price: 29, old: 40, slot: 'head', isNew: true, tags: 'венок цветы цветочный бабочка бантик девочка девочек милый розовый flowers wreath butterfly bow girl cute pink голова head' },
  { id: 'crown_emerald', price: 599, old: 800, slot: 'head', rank: 2, isNew: true, tags: 'корона crown изумруд изумрудная emerald король king золото gold голова head' },
  { id: 'veins_emerald', price: 899, old: 1200, slot: 'arm', rank: 3, isNew: true, tags: 'вены veins рука arm изумруд изумрудные emerald сила power магия magic светятся glow' },
  { id: 'skin_mousie', price: 690, old: 900, slot: 'skin', isNew: true, tags: 'скин персонаж девочка мышка мышь кофта худи толстовка уши волосы блондинка милая розовая юбка girl mouse hoodie ears hair cute' },
  { id: 'skin_kitty', price: 690, old: 900, slot: 'skin', isNew: true, tags: 'скин персонаж девочка кошка кошечка котик кофта худи толстовка уши розовые волосы милая юбка girl cat kitty hoodie ears pink hair cute' },
  { id: 'ring_gold', price: 249, old: 320, slot: 'ring', isNew: true, tags: 'мессенджер кружок рамка аватарка золото золотой блеск messenger ring frame avatar gold' },
  { id: 'ring_rainbow', price: 149, slot: 'ring', isNew: true, tags: 'мессенджер кружок рамка аватарка радуга радужный messenger ring frame avatar rainbow' },
  { id: 'ring_fire', price: 199, slot: 'ring', isNew: true, tags: 'мессенджер кружок рамка аватарка огонь огненный пламя messenger ring frame avatar fire flame' },
  { id: 'ring_neon', price: 129, slot: 'ring', isNew: true, tags: 'мессенджер кружок рамка аватарка неон неоновый голубой розовый messenger ring frame avatar neon' },
  { id: 'ring_cosmic', price: 259, slot: 'ring', isNew: true, tags: 'мессенджер кружок рамка аватарка космос космическая планета звёзды звезды орбита фиолетовый анимация messenger ring frame avatar cosmic space planet stars orbit purple animated' },
  { id: 'ring_storm', price: 219, slot: 'ring', isNew: true, tags: 'мессенджер кружок рамка аватарка гроза молния молнии электричество синий анимация messenger ring frame avatar storm lightning electric blue animated' },
  { id: 'ring_hearts', price: 179, slot: 'ring', isNew: true, tags: 'мессенджер кружок рамка аватарка сердце сердечки любовь розовый красный анимация messenger ring frame avatar hearts love pink red animated' },
  { id: 'nfr_royal', price: 249, slot: 'nfr', isNew: true, tags: 'рамка ника ник никнейм имя королевская корона золото золотая украшение name frame nick royal crown gold' },
  { id: 'nfr_flame', price: 199, slot: 'nfr', isNew: true, tags: 'рамка ника ник никнейм имя огонь огненная пламя украшение name frame nick fire flame blaze' },
  { id: 'nfr_frost', price: 149, slot: 'nfr', isNew: true, tags: 'рамка ника ник никнейм имя лёд лед ледяная снежинки снег украшение name frame nick frost ice snow snowflake' },
  { id: 'mbg_aurora', price: 229, old: 300, slot: 'mbg', isNew: true, tags: 'мессенджер фон задний профиль северное сияние messenger background profile aurora' },
  { id: 'mbg_galaxy', price: 199, slot: 'mbg', isNew: true, tags: 'мессенджер фон задний профиль космос галактика звёзды звезды messenger background profile galaxy space stars' },
  { id: 'mbg_sakura', price: 179, slot: 'mbg', isNew: true, tags: 'мессенджер фон задний профиль сакура лепестки розовый messenger background profile sakura petals pink' },
  { id: 'emo_ultra', price: 4999, old: 6999, slot: 'emote', isNew: true, rare: true, tags: 'анимация эмоция танец ультра жёсткий жесткий самый дорогой легендарный фонк брейк брейкданс сальто шпагат молнии огонь музыка ultra dance emote hardest legendary expensive phonk breakdance backflip splits lightning fire music' },
  { id: 'emo_rave', price: 349, old: 450, slot: 'emote', isNew: true, tags: 'анимация эмоция танец жёсткий жесткий рейв техно музыка дискотека диско клуб шаффл хедбэнг emote dance hard rave techno music disco club shuffle headbang' },
  { id: 'emo_headspin', price: 179, old: 250, slot: 'emote', isNew: true, tags: 'анимация эмоция танец брейк брейкданс вертушка голова кружиться emote dance breakdance headspin spin' },
  { id: 'emo_ascend', price: 219, old: 300, slot: 'emote', isNew: true, tags: 'анимация эмоция вознесение полёт левитация сила удар волна emote ascension fly levitate power slam' },
  // 1.0.9: the two most expensive items of the shop and a cheap cute one
  { id: 'pet_dragon', price: 2990, old: 3500, slot: 'shoulder', isNew: true, tags: 'дракон дракончик питомец пет плечо звёздный звездный фиолетовый крылья летает star dragon pet shoulder purple cute' },
  { id: 'wings_phoenix', price: 2490, old: 2900, slot: 'back', isNew: true, tags: 'крылья феникс огонь огненные пламя красные золотые спина phoenix fire flame wings back gold red' },
  { id: 'ears_kitty', price: 35, slot: 'head', isNew: true, tags: 'ушки кошачьи кошка котик бантик сердечки девочка девочек милые розовые kitty cat ears bow hearts girl cute pink голова head' },
  // 1.0.8: Halloween - for candies, sold only while the Halloween theme is on (bought ones stay forever)
  // 1.0.9: Halloween player skins (owned, worn from the wardrobe like any other skin)
  // 1.1.0: the rarest and most expensive item of the shop
  // 1.1.1: free items - unlocked by playing
  { id: 'fr_band', price: 0, slot: 'head', free: { k: 'days', n: 3 }, isNew: true, tags: 'повязка бандана боец красная звезда бесплатно free headband bandana fighter red star head голова' },
  { id: 'fr_cap', price: 0, slot: 'head', free: { k: 'ticks', n: 6 }, isNew: true, tags: 'кепка бейсболка синяя геймер бесплатно free cap gamer blue baseball head голова' },
  // 1.1.3: season trophies (free for the season's best)
  { id: 'join_champ', price: 0, slot: 'join', free: { k: 'top3', n: 1 }, isNew: true, rare: true, tags: 'вход заход сезон чемпион кубок трофей топ награда золото бесплатно free join banner season champion cup trophy top reward gold' },
  { id: 'nick_champ', price: 0, slot: 'nick', free: { k: 'top10', n: 1 }, isNew: true, tags: 'цвет ника ник сезон чемпион золотой золото топ награда бесплатно free nick name colour season champion gold top reward' },
  { id: 'fr_bow', price: 0, slot: 'neck', free: { k: 'wins', n: 3 }, isNew: true, tags: 'бабочка галстук красная воротник бесплатно free bow tie red collar neck шея' },
  { id: 'skin_hw_king', price: 9999, slot: 'skin', cur: 'candy', isNew: true, rare: true, tags: 'скин персонаж король корона легендарный редкий самый дорогой эсассурар колений второй 2 ii хэллоуин тыква мантия плащ skin character king crown legendary rare esassurar kolenius halloween pumpkin robe cape' },
  { id: 'hw_mantle', price: 4999, slot: 'back', cur: 'candy', isNew: true, rare: true, tags: 'мантия плащ накидка королевская король колений эсассурар легендарный редкий дорогой тыква горностай золото спина хэллоуин mantle cape cloak royal king kolenius esassurar legendary rare pumpkin ermine gold back halloween' },
  { id: 'skin_hw_vamp', price: 2490, slot: 'skin', cur: 'candy', isNew: true, tags: 'скин персонаж мальчик вампир граф плащ дракула хэллоуин одежда костюм skin character boy vampire count cape dracula halloween costume outfit' },
  { id: 'skin_hw_witch', price: 2490, slot: 'skin', cur: 'candy', isNew: true, tags: 'скин персонаж девочка ведьма ведьмочка тыква платье хэллоуин одежда костюм skin character girl witch pumpkin dress halloween costume outfit' },
  { id: 'hw_wings', price: 1999, slot: 'back', cur: 'candy', isNew: true, tags: 'крылья летучая мышь мыши тыквенная ночь хэллоуин фиолетовые оранжевые светятся дорогие bat wings pumpkin night halloween purple orange glow back' },
  { id: 'nick_hw', price: 300, slot: 'nick', cur: 'candy', isNew: true, tags: 'цвет ника ник никнейм имя хэллоуин хеллоуин тыква оранжевый фиолетовый зелёный светится мерцает nick name color colour halloween pumpkin orange purple green glow' },
  { id: 'hw_pumpkin', price: 360, slot: 'head', cur: 'candy', isNew: true, tags: 'тыква тыквенная голова джек фонарь хэллоуин pumpkin jack lantern halloween head' },
  { id: 'hw_witch', price: 270, slot: 'head', cur: 'candy', isNew: true, tags: 'шляпа ведьма ведьмы паук колдунья хэллоуин witch hat spider halloween head' },
  { id: 'hw_horns', price: 200, slot: 'head', cur: 'candy', isNew: true, tags: 'рога демон дьявол чёрт черт огонь хэллоуин horns devil demon fire halloween head' },
  { id: 'hw_bones', price: 150, slot: 'neck', cur: 'candy', isNew: true, tags: 'ожерелье кости череп шея хэллоуин bones necklace skull neck halloween' },
  { id: 'hw_scarf', price: 210, slot: 'neck', cur: 'candy', isNew: true, tags: 'шарф полосатый вязаный шея хэллоуин scarf striped knitted neck halloween' },
  { id: 'hw_amulet', price: 480, slot: 'neck', cur: 'candy', isNew: true, tags: 'амулет кулон душа души призраки шея хэллоуин amulet pendant soul wisps ghost neck halloween' },
];
/** 1.0.8: candy exchange rates (same as the server): 1 murite -> CANDY_IN candies, CANDY_OUT candies -> 1 murite */
export const CANDY_IN = 3, CANDY_OUT = 4;
/** 1.0.8: how many cosmetics may be worn at once, by rank (same as the server) */
export const WEAR_LIMIT = [3, 4, 5, 6, 6, 7, 8, 10];
export type Cos = Record<string, string>;
export interface Act { days: number; ticks: number; wins: number; top3: number; top10: number; streak: number; claimed: boolean; tickLeft: number }
export interface ShopState { act: Act; bal: number; candy: number; hw: boolean; dev: boolean; own: string[]; eq: Cos; rank: number; lim: number }

async function req(path: string, body?: unknown): Promise<any> {
  const a = getAccount();
  let last: any = { ok: false, error: 'network' };
  for (const b of bases()) {
    try {
      const r = await fetch(`${b}/api/shop/${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'content-type': 'application/json', ...(a ? { authorization: 'Bearer ' + a.token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!(r.headers.get('content-type') ?? '').includes('json')) continue;
      return await r.json();
    } catch (e) { last = { ok: false, error: 'network' }; }
  }
  return last;
}

export let shopState: ShopState | null = null;
const listeners = new Set<() => void>();
export const onShop = (f: () => void) => listeners.add(f);
let ver = 0;
/** bumps whenever my equipped cosmetics change (others refetch them) */
export const cosVersion = () => ver;
function setState(j: any) {
  if (!j?.ok) return j;
  const before = JSON.stringify(shopState?.eq ?? {});
  shopState = { act: { days: j.act?.days | 0, ticks: j.act?.ticks | 0, wins: j.act?.wins | 0, top3: j.act?.top3 | 0, top10: j.act?.top10 | 0, streak: j.act?.streak | 0, claimed: !!j.act?.claimed, tickLeft: j.act?.tickLeft | 0 }, bal: j.bal | 0, candy: j.candy | 0, hw: !!j.hw, dev: !!j.dev, own: j.own ?? [], eq: j.eq ?? {}, rank: Math.max(1, j.rank | 0), lim: j.lim | 0 || 3 };
  if (JSON.stringify(shopState.eq) !== before) ver++;
  const me = getAccount()?.nick;
  if (me) cosCache.set(me.toLowerCase(), { at: Date.now(), cos: shopState.eq });
  listeners.forEach((f) => f());
  return j;
}
/** 1.1.2: open a case; the state is applied later (after the reel stops) with applyShop */
export const caseReq = async (kind: string) => req('case', { kind });
export const applyShop = (j: any) => setState(j);
export const loadShop = async () => (getAccount() ? setState(await req('me', {})) : null);
export const buyItem = async (item: string) => setState(await req('buy', { item }));
export const claimDaily = async () => setState(await req('daily', {}));
export const playTick = async () => setState(await req('tick', {}));
export const swapCandy = async (dir: 'in' | 'out', n: number) => setState(await req('swap', { dir, n }));
export const equipItem = async (slot: string, item: string | null) => setState(await req('equip', { slot, item }));
/** BedWars reward arrived: new balance */
export function setBalance(bal: number, candy?: number) { if (shopState) { shopState.bal = bal; if (candy !== undefined) shopState.candy = candy; listeners.forEach((f) => f()); } }
/** 1.3.2: the free New Year hat from the skins screen (kept on this device) */
const HAT_KEY = 'cubemoor.hat';
export const santaHatOn = (): boolean => { try { return localStorage.getItem(HAT_KEY) === '1'; } catch { return false; } };
export function setSantaHat(on: boolean) { try { localStorage.setItem(HAT_KEY, on ? '1' : '0'); } catch { /* storage blocked */ } ver++; window.dispatchEvent(new Event('cubemoor-hat')); }
export const myCos = (): Cos => (santaHatOn() ? { ...(shopState?.eq ?? {}), head: 'hat_santa' } : shopState?.eq ?? {});

// ---- other players' cosmetics (public, cached by nick)
const cosCache = new Map<string, { at: number; cos: Cos }>();
const want = new Map<string, ((c: Cos) => void)[]>();
let timer = 0;
export function cosOf(nick: string, cb: (c: Cos) => void, fresh = false) {
  const k = nick.toLowerCase();
  const c = cosCache.get(k);
  if (c && !fresh && Date.now() - c.at < 120_000) { cb(c.cos); return; }
  if (!want.has(k)) want.set(k, []);
  want.get(k)!.push(cb);
  if (!timer) timer = window.setTimeout(flush, 250);
}
async function flush() {
  timer = 0;
  const batch = [...want.entries()].slice(0, 32);
  for (const [k] of batch) want.delete(k);
  if (want.size) timer = window.setTimeout(flush, 250);
  const j = await req('cos?n=' + encodeURIComponent(batch.map(([k]) => k).join(',')));
  const got: Record<string, Cos> = {};
  for (const [n, c] of Object.entries(j?.cos ?? {})) { got[n.toLowerCase()] = c as Cos; markRank(n, (c as Cos).rk ?? 1); markMod(n, (c as Cos).md === '1'); markCreators(n, (c as Cos).cr ?? ''); }
  for (const [k, cbs] of batch) {
    const cos = got[k] ?? {};
    if (!got[k]) { markRank(k, 1); markMod(k, false); markCreators(k, ''); }
    cosCache.set(k, { at: Date.now(), cos });
    cbs.forEach((f) => f(cos));
  }
}
