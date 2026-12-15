// Player accounts: e-mail + nickname + password or Google. The session token and the saved nickname live in localStorage.
import { apiBases } from './online';
import { awEnabled, account, databases, DB, ID, awErr, nickDocId, Permission, Role } from './aw';

export interface Account { token: string; nick: string; email: string; google: boolean; admin?: boolean }
const KEY = 'cubemoor.auth';

export function getAccount(): Account | null {
  try { const a = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return a && a.token && a.nick ? a : null; } catch { return null; }
}
function save(a: Account | null) {
  if (a) { localStorage.setItem(KEY, JSON.stringify(a)); localStorage.setItem('cubemoor.nick', a.nick); } else localStorage.removeItem(KEY);
}
export const accountNick = () => getAccount()?.nick ?? localStorage.getItem('cubemoor.nick') ?? '';

/** the site itself first (Vercel rewrites /api/* to the API, works where workers.dev is throttled), then the API hosts */
export function bases(): string[] {
  const l = location.protocol.startsWith('http') && !/^(localhost|127\.)/.test(location.hostname) ? [location.origin] : [];
  return [...new Set([...l, ...apiBases()])];
}
export class AuthError extends Error { constructor(public code: string) { super(code); } }

async function call(op: string, body: unknown = {}, token?: string): Promise<any> {
  let netErr = true;
  for (const b of bases()) {
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 12000);
      const r = await fetch(`${b}/api/auth/${op}`, {
        method: op === 'config' ? 'GET' : 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
        body: op === 'config' ? undefined : JSON.stringify(body),
      });
      clearTimeout(to);
      if (!(r.headers.get('content-type') ?? '').includes('json')) continue;
      const j = await r.json();
      netErr = false;
      if (op === 'config') return j;
      if (!j.ok) throw new AuthError(String(j.error ?? 'error'));
      return j;
    } catch (e) { if (e instanceof AuthError) throw e; }
  }
  throw new AuthError(netErr ? 'network' : 'error');
}

// ---- 1.4.0: Appwrite accounts (GitHub Pages build): e-mail + nickname + password, the session lives in Appwrite
const NICK_OK = /^[A-Za-z0-9_\u0400-\u04FF]{3,16}$/;
const accOf = (u: any): Account => ({ token: String(u.$id), nick: String(u.name || ''), email: String(u.email || ''), google: false, admin: Array.isArray(u.labels) && u.labels.includes('admin') });
/** an account needs an e-mail in Appwrite, the player only has a nickname: the e-mail is made from the nickname (nothing is ever sent to it) */
async function pseudoEmail(nick: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode('cubemoor:' + nick.trim().toLowerCase()));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24) + '@players.cubemoor.invalid';
}
/** Appwrite wants at least 8 characters: a fixed prefix lets the player keep a short password (older accounts used the plain one) */
const pw = (p: string) => 'cm:' + p;
async function awRegister(email: string, nick: string, pass: string): Promise<Account> {
  email = email.trim(); nick = nick.trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new AuthError('email');
  if (!NICK_OK.test(nick)) throw new AuthError('nick');
  if (pass.length < 6) throw new AuthError('pass');
  const nid = await nickDocId(nick);
  try { await databases.getDocument(DB, 'nicks', nid); throw new AuthError('nick_taken'); }
  catch (e) { if (e instanceof AuthError) throw e; /* 404 = free */ }
  try {
    const u: any = await account.create(ID.unique(), email, pw(pass), nick);
    try { await account.deleteSession('current'); } catch { /* no session */ }
    await account.createEmailPasswordSession(email, pw(pass));
    try { await databases.createDocument(DB, 'nicks', nid, { nick, uid: String(u.$id), em: email }, [Permission.delete(Role.user(String(u.$id)))]); }
    catch (e: any) { if (e?.code === 409) { try { await account.deleteSession('current'); } catch { /* */ } throw new AuthError('nick_taken'); } }
    const a = accOf(u); save(a); return a;
  } catch (e) { if (e instanceof AuthError) throw e; throw new AuthError(awErr(e)); }
}
async function awLogin(loginId: string, pass: string): Promise<Account> {
  let email = loginId.trim();
  if (!email) throw new AuthError('wrong');
  if (!email.includes('@')) {                       // a nickname: its account e-mail is stored next to the nickname
    const nick = email;
    email = await pseudoEmail(nick);
    try { const d: any = await databases.getDocument(DB, 'nicks', await nickDocId(nick)); if (d.em) email = String(d.em); }
    catch (e: any) { if (e?.code === 404) throw new AuthError('wrong'); throw new AuthError(awErr(e)); }
  }
  try { await account.deleteSession('current'); } catch { /* no session */ }
  for (const p of [pw(pass), pass]) {
    try {
      await account.createEmailPasswordSession(email, p);
      const a = accOf(await account.get()); save(a); return a;
    } catch (e: any) { if (e?.code !== 401 || p === pass) throw new AuthError(awErr(e)); }
  }
  throw new AuthError('wrong');
}
/** the new account screen: just a nickname and a password */
export async function registerNick(nick: string, pass: string): Promise<Account> {
  nick = nick.trim();
  if (!NICK_OK.test(nick)) throw new AuthError('nick');
  return awRegister(await pseudoEmail(nick), nick, pass);
}
export const loginNick = (nick: string, pass: string) => awLogin(nick, pass);
/** true = free, false = taken, null = could not check */
export async function nickFree(nick: string): Promise<boolean | null> {
  if (!NICK_OK.test(nick.trim())) return null;
  try { await databases.getDocument(DB, 'nicks', await nickDocId(nick)); return false; }
  catch (e: any) { return e?.code === 404 ? true : null; }
}
async function awRefresh(): Promise<Account | null> {
  const a = getAccount(); if (!a) return null;
  try { const n = accOf(await account.get()); save(n); return n; }
  catch (e: any) { if (e?.code === 401) { save(null); return null; } return a; }
}
async function awChangeNick(nick: string): Promise<Account> {
  const a = getAccount(); if (!a) throw new AuthError('auth');
  nick = nick.trim();
  if (!NICK_OK.test(nick)) throw new AuthError('nick');
  const nid = await nickDocId(nick);
  try { await databases.getDocument(DB, 'nicks', nid); throw new AuthError('nick_taken'); } catch (e) { if (e instanceof AuthError) throw e; }
  try {
    const u: any = await account.updateName(nick);
    try { await databases.createDocument(DB, 'nicks', nid, { nick, uid: a.token }, [Permission.delete(Role.user(a.token))]); } catch { /* */ }
    try { await databases.deleteDocument(DB, 'nicks', await nickDocId(a.nick)); } catch { /* the old name was not ours / not registered */ }
    const n = accOf(u); save(n); return n;
  } catch (e) { throw new AuthError(awErr(e)); }
}
const done = (j: any): Account => { const a = { token: j.token, ...j.user } as Account; save(a); return a; };

export const register = async (email: string, nick: string, pass: string) => (awEnabled() ? awRegister(email, nick, pass) : done(await call('register', { email, nick, pass })));
export const login = async (loginId: string, pass: string) => (awEnabled() ? awLogin(loginId, pass) : done(await call('login', { login: loginId, pass })));
export const googleLogin = async (cred: string, nick?: string, sb?: string) => done(await call('google', { cred, nick, sb }));
export interface AuthCfg { google: string; sb?: string; sbKey?: string }
export async function authConfig(): Promise<AuthCfg> { if (awEnabled()) return { google: '' }; try { return await call('config'); } catch { return { google: '' }; } }
/** Google through Supabase: is the provider switched on there? */
export async function sbGoogleOn(c: AuthCfg): Promise<boolean> {
  if (!c.sb || !c.sbKey) return false;
  try { const r = await fetch(`${c.sb}/auth/v1/settings`, { headers: { apikey: c.sbKey } }); return !!(await r.json())?.external?.google; } catch { return false; }
}
export function sbGoogleGo(c: AuthCfg) {
  location.href = `${c.sb}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`;
}
/** back from Supabase: #access_token=... in the address */
export function takeSbToken(): string {
  const h = new URLSearchParams(location.hash.slice(1));
  const tok = h.get('access_token') ?? '';
  if (tok || h.get('error')) history.replaceState(null, '', location.pathname + location.search);
  return tok;
}
/** checks the saved session; 'auth' error = logged out on the server */
export async function refresh(): Promise<Account | null> {
  if (awEnabled()) return awRefresh();
  const a = getAccount(); if (!a) return null;
  try { const j = await call('me', {}, a.token); const n = { ...a, ...j.user }; save(n); return n; }
  catch (e) { if (e instanceof AuthError && e.code === 'auth') { save(null); return null; } return a; }
}
export async function changeNick(nick: string) {
  if (awEnabled()) return awChangeNick(nick);
  const a = getAccount(); if (!a) throw new AuthError('auth');
  const j = await call('nick', { nick }, a.token);
  const n = { ...a, ...j.user }; save(n); return n;
}
export async function logout() { const a = getAccount(); save(null); if (awEnabled()) { try { await account.deleteSession('current'); } catch { /* */ } return; } if (a) { try { await call('logout', {}, a.token); } catch { /* */ } } }

// ---- Google Identity Services
let gsiP: Promise<any> | null = null;
export function loadGsi(): Promise<any> {
  return (gsiP ??= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res((window as any).google); s.onerror = () => { gsiP = null; rej(new Error('gsi')); };
    document.head.append(s);
  }));
}

// 1.0.7: profile - nickname, days in Cubemoor, balance, rank, BedWars wins, shop items
export interface Profile { nick: string; google: boolean; created: number; days: number; bal: number; dev: boolean; mod?: boolean; cr?: string; rank: number; pool: number; claimed: boolean; wins: number; own: number; total: number; got?: number; candy?: number; gotC?: number }
/** 1.1.3: today's quests / the season table (guests see the table too) */
export async function fetchQuests(): Promise<any> { const a = getAccount(); if (!a) throw new AuthError('auth'); return call('quests', {}, a.token); }
export async function fetchSeason(mode: string): Promise<any> { return call('season', { mode }, getAccount()?.token); }
export async function fetchProfile(): Promise<Profile> { const a = getAccount(); if (!a) throw new AuthError('auth'); return call('profile', {}, a.token); }
export async function buyRank(n: number): Promise<Profile> { const a = getAccount(); if (!a) throw new AuthError('auth'); return call('rank', { rank: n }, a.token); }
export async function claimRank(): Promise<Profile> { const a = getAccount(); if (!a) throw new AuthError('auth'); return call('claim', {}, a.token); }
