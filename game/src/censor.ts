// Swear filter for online chat, nicknames and signs: bad words are shown as ***.
// Words are normalised first (latin look-alikes, digits, repeated letters, dots/stars between letters).
const enabled = true; // always on, can't be switched off

const LAT2CYR: Record<string, string> = { a: 'а', b: 'б', c: 'с', e: 'е', ё: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', r: 'г', t: 'т', u: 'и', x: 'х', y: 'у', '3': 'з', '0': 'о', '@': 'а', '6': 'б', '4': 'ч', '1': 'и' };
const RU: RegExp[] = [
  /х[уy]+[йяеиюё]/, /хуи/, /п[иеы]+зд/, /пидо?р/, /пидар/, /педик/,
  /^(за|на|у|вы|от|по|до|раз|рас|под|при|про|об|долбо|съ|въ|из)?еб(а|ал|ан|ат|ет|у|ут|ло|ля|лан|ну|нут|ись|аш|ош|ыв|уч|ырь)/,
  /^(за|на|у|вы|от|до|раз|по|долбо)?еб[ао]н/, /^(за|на|у|вы|от|до|раз|по)?ебл[аои]/, /^ебу/, /долбо[её]б/,
  /^бл[яэ]+([дт]|$)/, /бляд/, /блят/,
  /^с[уy]к(а|и|е|у|ой|ин|ины|ам|ами)?$/, /^суч(ка|ки|ара|ий)/,
  /^муд(ак|ач|ил|о[зх])/, /гандон/, /гондон/, /шлюх/, /шалав/, /залуп/, /дроч/, /^манд(а|у|ой|ы|ец)$/, /^говн/, /^хер(ня|ов|ни)/, /^нахер$/, /^жоп/,
];
const EN: RegExp[] = [/fu+c?k/, /sh[i1]+t/, /b[i1]+tch/, /cunt/, /n[i1]gg/, /^fag/, /assh[o0]le/, /^dick/, /pu+ss+y/, /wh[o0]re/, /motherf/];

function bad(word: string): boolean {
  const low = word.toLowerCase().replace(/ё/g, 'е');
  const flat = low.replace(/[^a-zа-я0-9@]/g, '');
  if (!flat) return false;
  const en = flat.replace(/(.)\1+/g, '$1$1');
  if (EN.some((r) => r.test(en))) return true;
  const toRu = (v: string) => [...v].map((c) => LAT2CYR[c] ?? c).join('').replace(/[^а-я]/g, '').replace(/(.)\1+/g, '$1');
  // with digits read as letters (п1зда) and with digits dropped (сука123)
  for (const ru of [toRu(flat), toRu(flat.replace(/[0-9]+/g, ''))]) if (ru && RU.some((r) => r.test(ru))) return true;
  return false;
}

/** replaces swear words with stars (keeps spaces and punctuation around them) */
export function censor(text: string): string {
  if (!enabled || !text) return text;
  // whole text with separators removed, to catch "х у й" / "х.у.й"
  return text.split(/(\s+)/).map((w) => (w.trim() && bad(w) ? '*'.repeat(Math.min(8, Math.max(3, w.length))) : w)).join('')
    .replace(/(?:^|\s)((?:[^\s]\s){2,}[^\s])(?=\s|$)/g, (m, g: string) => (bad(g.replace(/\s/g, '')) ? m.replace(g, '***') : m));
}
