// Creates (or repairs) the OFFICIAL DEVELOPER account: label "admin" (commands /gm /ban /time /newyear) + the check mark badge.
// Run it on YOUR computer after setup.mjs. The API key needs the extra scope users.read + users.write.
//
//   cd appwrite
//   ADMIN_EMAIL=goh@gmail.com ADMIN_PASSWORD=your-password ADMIN_NICK=goh APPWRITE_API_KEY=new-key node make-admin.mjs
//   (PowerShell: $env:ADMIN_EMAIL="..."; $env:ADMIN_PASSWORD="..."; $env:ADMIN_NICK="goh"; $env:APPWRITE_API_KEY="..."; node make-admin.mjs)
//
// The password is read from the environment only (never written into a file of the repo). The game logs in with the
// nickname OR the e-mail and the same password. Use a longer password than 6 characters; delete the API key afterwards.
import { Client, Databases, Users, ID, Permission, Role, Query } from 'node-appwrite';

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://fra.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID || '6b20cdf0002c2fd1c6ea';
const DB = process.env.APPWRITE_DB || 'cubemoor';
const KEY = process.env.APPWRITE_API_KEY, EMAIL = (process.env.ADMIN_EMAIL || '').trim(), PASS = process.env.ADMIN_PASSWORD || '', NICK = (process.env.ADMIN_NICK || 'goh').trim();
if (!KEY || !EMAIL || !PASS) { console.error('Set APPWRITE_API_KEY, ADMIN_EMAIL and ADMIN_PASSWORD (and ADMIN_NICK, default "goh").'); process.exit(1); }
if (!/^[A-Za-z0-9_\u0400-\u04FF]{3,16}$/.test(NICK)) { console.error('ADMIN_NICK: 3-16 letters, digits or _'); process.exit(1); }

const client = new Client().setEndpoint(ENDPOINT).setProject(PROJECT).setKey(KEY);
const users = new Users(client), db = new Databases(client);
const nickId = async () => {   // same as the game: sha-1 of the lower-case nickname, 'n' + first 34 hex characters
  const { createHash } = await import('node:crypto');
  return 'n' + createHash('sha1').update(NICK.toLowerCase()).digest('hex').slice(0, 34);
};
const GAME_PASS = 'cm:' + PASS;  // the game adds this prefix (Appwrite wants 8+ characters)

let user;
const found = await users.list([Query.equal('email', EMAIL)]);
if (found.total > 0) {
  user = found.users[0];
  await users.updatePassword(user.$id, GAME_PASS);
  console.log('account exists: password reset to the one you gave');
} else {
  user = await users.create(ID.unique(), EMAIL, undefined, GAME_PASS, NICK);
  console.log('account created');
}
await users.updateName(user.$id, NICK);
await users.updateLabels(user.$id, ['admin']);
try { await users.updateEmailVerification(user.$id, true); } catch { /* not needed */ }
console.log('label admin set');

const nid = await nickId();
try { await db.createDocument(DB, 'nicks', nid, { nick: NICK, uid: user.$id, em: EMAIL }, [Permission.delete(Role.user(user.$id))]); console.log('nickname reserved'); }
catch (e) { if (e?.code === 409) { try { await db.updateDocument(DB, 'nicks', nid, { nick: NICK, uid: user.$id, em: EMAIL }); console.log('nickname updated'); } catch (e2) { console.error('nickname:', e2?.message || e2); } } else console.error('nickname:', e?.message || e); }
try { await db.createDocument(DB, 'staff', user.$id, { nick: NICK }); console.log('staff list: added (check mark)'); }
catch (e) { if (e?.code === 409) console.log('staff list: already there'); else console.error('staff:', e?.message || e); }
console.log(`Done. In the game log in with "${NICK}" (or ${EMAIL}) and your password. Now delete the API key.`);
