// One-time setup (and later updates) of the Appwrite database for Cubemoor Online Beta. Safe to run again: it only adds what is missing.
// Run it on YOUR computer (never in the repo / the browser), with a NEW API key. Scopes needed: databases.read/write,
// collections.read/write, attributes.read/write, indexes.read/write, documents.read/write.
//
//   cd appwrite && npm install
//   APPWRITE_API_KEY=your-new-key node setup.mjs            (Windows PowerShell: $env:APPWRITE_API_KEY="..."; node setup.mjs)
//
// Delete the API key in the Appwrite console afterwards. The key is read from the environment only.
import { Client, Databases, Permission, Role } from 'node-appwrite';

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://fra.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID || '6b20cdf0002c2fd1c6ea';
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DB || 'cubemoor';
if (!KEY) { console.error('Set APPWRITE_API_KEY (a NEW key, not the one that was pasted anywhere).'); process.exit(1); }

const db = new Databases(new Client().setEndpoint(ENDPOINT).setProject(PROJECT).setKey(KEY));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = async (label, fn) => {
  try { await fn(); console.log('created ', label); }
  catch (e) { if (e?.code === 409) console.log('exists  ', label); else { console.error('FAILED  ', label, e?.message || e); process.exitCode = 1; } }
};

const users = Role.users(), any = Role.any(), admin = Role.label('admin');
const shared = [Permission.read(users), Permission.create(users), Permission.update(users)]; // everybody who is signed in may write
const adminOnly = [Permission.read(users), Permission.create(admin), Permission.update(admin), Permission.delete(admin)];
// docSec = "document security": the permissions given to a single document when it is created are checked as well
const COLS = [
  { id: 'world', name: 'World', docSec: false, perms: [Permission.read(users)],                 // seed + start of time: created below, never changed by players
    attrs: [['str', 'seed', 64], ['int', 't0']] },
  { id: 'clock', name: 'Clock', docSec: false, perms: [...shared],                               // sleeping in a bed moves the time of day
    attrs: [['int', 't0']] },
  { id: 'chunks', name: 'Chunks', docSec: false, perms: [...shared],
    attrs: [['str', 'data', 1000000]] },
  { id: 'presence', name: 'Presence', docSec: true, perms: [Permission.read(users), Permission.create(users)], // a player can only change his own record
    attrs: [['str', 'nick', 32], ['float', 'x'], ['float', 'y'], ['float', 'z'], ['float', 'yw'], ['float', 'pt'], ['int', 'sn'], ['int', 'dd'], ['int', 'cr'], ['int', 'ts'], ['int', 'jt']],
    indexes: [['ts_idx', 'key', ['ts']]] },
  { id: 'chat', name: 'Chat', docSec: false, perms: [Permission.read(users), Permission.create(users)],
    attrs: [['str', 'uid', 36], ['str', 'nick', 32], ['str', 'msg', 300], ['int', 'ts']] },
  { id: 'nicks', name: 'Nicknames', docSec: true, perms: [Permission.read(any), Permission.create(users)],
    attrs: [['str', 'nick', 32], ['str', 'uid', 36], ['str', 'em', 64]] },
  { id: 'signals', name: 'Signals', docSec: true, perms: [Permission.create(users)],              // only the receiver can read / delete a message
    attrs: [['str', 'from', 36], ['str', 'to', 36], ['str', 'kind', 16], ['str', 'data', 30000], ['int', 'ts']] },
  { id: 'tiles', name: 'Tiles', docSec: false, perms: [...shared, Permission.delete(users)],
    attrs: [['str', 'd', 250000]] },
  { id: 'hostdata', name: 'Host data', docSec: false, perms: [...shared],
    attrs: [['str', 'd', 500000]] },
  // 1.5.0: only accounts with the label "admin" can write here (Appwrite console -> Auth -> Users -> your user -> Labels -> add "admin")
  { id: 'modes', name: 'Game modes', docSec: false, perms: [...adminOnly],                         // creative mode is given by an admin; everybody else plays survival
    attrs: [['str', 'mode', 16], ['str', 'by', 32]] },
  { id: 'staff', name: 'Staff', docSec: false, perms: [...adminOnly],                              // the official developer / staff accounts (they get the check mark)
    attrs: [['str', 'nick', 32]] },
  { id: 'settings', name: 'Settings', docSec: false, perms: [Permission.read(any), Permission.create(admin), Permission.update(admin), Permission.delete(admin)], // site-wide switches, readable by every visitor
    attrs: [['str', 'newyear', 8]] },
  { id: 'bans', name: 'Bans', docSec: false, perms: [...adminOnly],
    attrs: [['str', 'nick', 32], ['str', 'reason', 100], ['str', 'by', 32], ['int', 'ts']] },
];

await ok('database ' + DB, () => db.create(DB, 'Cubemoor'));
for (const c of COLS) {
  await ok('collection ' + c.id, () => db.createCollection(DB, c.id, c.name, c.perms, c.docSec, true));
  // an older run may have made it with other permissions: bring them up to date
  try { await db.updateCollection(DB, c.id, c.name, c.perms, c.docSec, true); } catch (e) { console.error('could not update permissions of', c.id, e?.message || e); process.exitCode = 1; }
  for (const [kind, key, size] of c.attrs) {
    await ok(`  ${c.id}.${key}`, () =>
      kind === 'str' ? db.createStringAttribute(DB, c.id, key, size, false)
      : kind === 'int' ? db.createIntegerAttribute(DB, c.id, key, false)
      : db.createFloatAttribute(DB, c.id, key, false));
  }
}
console.log('waiting for attributes to become available ...');
for (let i = 0; i < 60; i++) {
  let pending = 0;
  for (const c of COLS) {
    const r = await db.listAttributes(DB, c.id);
    pending += r.attributes.filter((a) => a.status !== 'available').length;
  }
  if (!pending) break;
  await sleep(1500);
}
for (const c of COLS) for (const [name, type, attrs] of c.indexes || []) await ok(`  index ${c.id}.${name}`, () => db.createIndex(DB, c.id, name, type, attrs));
// the world itself: created here with the admin key, so a player can never replace the seed
await ok('world/main', () => db.createDocument(DB, 'world', 'main', { seed: process.env.WORLD_SEED || '20261215', t0: Date.now() }));
await ok('settings/main', () => db.createDocument(DB, 'settings', 'main', { newyear: '' }));
console.log(process.exitCode ? 'Finished with errors (see above).' : 'Done. Next: add the Web platform (your github.io host name) in the Appwrite console, give your own account the label "admin", then delete the API key.');
