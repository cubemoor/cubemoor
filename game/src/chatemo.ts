// 1.1.2: five hand-drawn pixel emoji for the server chat. Sent as ":e_heart:" etc., drawn as pictures in the chat
// (old clients just see the text code). 16x16 grids, one <rect> per run of pixels.
const P: Record<string, string> = {"k": "#2a1a1e", "w": "#ffffff", "R": "#ff4a6e", "r": "#c2244a", "p": "#ff9ab4", "O": "#ff6a1a", "y": "#ffc23a", "W": "#fff4b0", "o": "#ff9a3c", "n": "#ffd9a8", "N": "#c8661a", "g": "#f6cf3a", "G": "#c98e14", "b": "#3d8fe0", "e": "#3ec46a", "m": "#ff5fd2", "s": "#ffd23a", "S": "#e8a017", "B": "#5a3a12", "t": "#ff8fb0", "x": "#141414"};
const G: Record<string, string[]> = {"e_heart": [".............w..", "..kkkk....kkkk..", ".kRRRRk..kRRRRk.", "kRwwRRRkkRRRRRRk", "kRwRRRRRRRRRRRRk", "kRRRRRRRRRRRRRrk", "kRRRRRRRRRRRRRrk", ".kRRRRRRRRRRRrk.", "..kRRRRRRRRRrk..", "...kRRRRRRRrk...", "....kRRRRRrk....", ".....kRRRrk.....", "......kRrk......", ".......kk.......", "................", "................"], "e_fire": [".......k........", "......kOk.......", "......kOOk......", ".....kOOOk...k..", "....kOOyOOk.kOk.", "...kOOyyOOkkOOk.", "..kOOyyyyOOOOOk.", "..kOyyyWyyOOOk..", ".kOOyyWWWyyOOOk.", ".kOyyWWWWWyyOOk.", ".kOyyWWWWWWyyOk.", ".kOyyWWWWWWyyOk.", "..kOyyWWWWyyOk..", "...kOyyyyyyOk...", "....kkOOOOkk....", "......kkkk......"], "e_cat": ["................", ".kk..........kk.", ".kok........kok.", ".kook......kook.", ".kotokkkkkkotok.", ".koooooooooooook", "kooooooooooooook", "koowxkoooowxkook", "kooxxkooooxxkook", "koooooooooooooOk", "kotooookkooootOk", "kootoookkoootoOk", ".koooxkookxooOk.", "..koooxxxxoooOk.", "...kkoooooOOkk..", ".....kkkkkkk...."], "e_crown": ["................", "................", "..k....kk....k..", ".kgk..kmmk..kgk.", "..k...kggk...k..", ".kgk..kggk..kgk.", ".kggk.kggk.kggk.", ".kgggkggggkgggk.", ".kggggggggggggk.", ".kgwggggggggggk.", ".kgGbGGeGGmGGgk.", ".kgGGGGGGGGGGgk.", ".kGGGGGGGGGGGGk.", ".kkkkkkkkkkkkkk.", "................", "................"], "e_star": [".....kkkkkk.....", "...kkssssssk....", "..kssssssssskk..", ".kssssssssssssk.", ".ksskRkssskRksk.", "kssRRRRsskRRRRsk", "ksskRRksssRRksSk", "ksskRkssssskRkSk", "kssssssssssssSSk", "ksstsssssssstsSk", "ksssskkkkkksssSk", ".kssskwwwwksssk.", ".ksssskBBkssSSk.", "..kSssskkssSSk..", "...kkSSSSSSkk...", ".....kkkkkk....."]};
export const CHAT_EMO = ["e_heart", "e_fire", "e_cat", "e_crown", "e_star"] as const;
/** plain emoji for places that can only show text (bubbles, toasts) */
export const CHAT_EMO_TXT: Record<string, string> = {"e_heart": "❤️", "e_fire": "🔥", "e_cat": "🐱", "e_crown": "👑", "e_star": "🤩"};
export const CHAT_EMO_RE = /:(e_heart|e_fire|e_cat|e_crown|e_star):/g;
const cache: Record<string, string> = {};
export function emoSvg(name: string): string {
  if (cache[name]) return cache[name];
  const rows = G[name] || [];
  let s = '';
  for (let y = 0; y < rows.length; y++) {
    const r = rows[y];
    for (let x = 0; x < r.length;) {
      const ch = r[x];
      if (ch === '.') { x++; continue; }
      let e = x + 1;
      while (e < r.length && r[e] === ch) e++;
      s += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${P[ch]}"/>`;
      x = e;
    }
  }
  return (cache[name] = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`);
}
/** text -> nodes: the emoji codes become pictures */
export function emoNodes(text: string): Node[] {
  const out: Node[] = [];
  let last = 0;
  for (const m of text.matchAll(CHAT_EMO_RE)) {
    if (m.index! > last) out.push(document.createTextNode(text.slice(last, m.index)));
    const i = document.createElement('i'); i.className = 'cemo'; i.innerHTML = emoSvg(m[1]); i.title = CHAT_EMO_TXT[m[1]] ?? '';
    out.push(i);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(document.createTextNode(text.slice(last)));
  return out;
}
export const emoPlain = (s: string) => s.replace(CHAT_EMO_RE, (m, k) => CHAT_EMO_TXT[k] ?? m);
