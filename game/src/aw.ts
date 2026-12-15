// 1.4.0: Appwrite backend (GitHub Pages build). Only PUBLIC values live here: the endpoint and the project id.
// Never put an Appwrite API key into the game: everything in a Pages site is readable by everybody.
import { Client, Account, Databases, ID, Query, Permission, Role } from 'appwrite';

const env = import.meta.env as Record<string, string | undefined>;
export const awEnabled = (): boolean => env.VITE_BACKEND === 'appwrite';
export const AW_ENDPOINT = env.VITE_APPWRITE_ENDPOINT || 'https://fra.cloud.appwrite.io/v1';
export const AW_PROJECT = env.VITE_APPWRITE_PROJECT_ID || '6b20cdf0002c2fd1c6ea';
export const DB = env.VITE_APPWRITE_DB || 'cubemoor';

export const client = new Client().setEndpoint(AW_ENDPOINT).setProject(AW_PROJECT);
export const account = new Account(client);
export const databases = new Databases(client);
export { ID, Query, Permission, Role };

/** a plain error code of the game's auth screen out of whatever Appwrite threw */
export function awErr(e: unknown): string {
  const x = e as { code?: number; type?: string; message?: string } | null;
  const c = x?.code ?? 0, ty = String(x?.type ?? '');
  if (c === 0 || /fetch|network|failed to/i.test(String(x?.message ?? ''))) return 'network';
  if (c === 409 || /already_exists/.test(ty)) return 'email_taken';
  if (c === 429) return 'wait';
  if (c === 401) return 'wrong';
  if (/password/.test(ty)) return 'pass';
  if (/email|param_invalid/.test(ty) && c === 400) return 'email';
  return 'error';
}

/** how many players were seen in the last 40 s (the Online Beta screen) */
export async function awOnlineCount(): Promise<number | null> {
  try {
    const r = await databases.listDocuments(DB, 'presence', [Query.greaterThan('ts', Date.now() - 40_000), Query.limit(100)]);
    return r.documents.length;
  } catch { return null; }
}

/** sha-1 based document id of a nickname (document ids are limited to 36 chars of a-z 0-9 _ . -) */
export async function nickDocId(nick: string): Promise<string> {
  const data = new TextEncoder().encode(nick.trim().toLowerCase());
  const h = await crypto.subtle.digest('SHA-1', data);
  return 'n' + [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 34);
}

/** site-wide switches set by the owner (collection "settings", readable by everybody, also by visitors without an account) */
export interface SiteSettings { newyear: 'on' | 'off' | '' }
const toSettings = (d: any): SiteSettings => ({ newyear: d?.newyear === 'on' ? 'on' : d?.newyear === 'off' ? 'off' : '' });
export async function awSettings(): Promise<SiteSettings | null> {
  try { return toSettings(await databases.getDocument(DB, 'settings', 'main')); } catch { return null; }
}
/** live changes: returns the function that stops listening */
export function awWatchSettings(cb: (s: SiteSettings) => void): () => void {
  try {
    const stop = client.subscribe([`databases.${DB}.collections.settings.documents`], (r: any) => { const p = r?.payload; if (p && String(p.$id) === 'main') cb(toSettings(p)); });
    return stop as unknown as () => void;
  } catch { return () => { /* */ }; }
}
