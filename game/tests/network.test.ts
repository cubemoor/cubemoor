import { test, expect, mock } from 'bun:test';
const db = { listDocuments: async ():Promise<any> => ({documents:[]}), updateDocument: async () => {} };
mock.module('../src/aw', () => ({databases:db, Query:{limit:()=>'',greaterThan:()=>''}, DB:'test',client:{},account:{},Role:{},Permission:{},ID:{},nickDocId:()=>''}));
mock.module('../src/devbadge', () => ({markDev:()=>{}}));
Object.assign(globalThis,{window:Object.assign(new EventTarget(),{setTimeout,clearTimeout}),document:Object.assign(new EventTarget(),{hidden:false})});
const {AppwriteSocket} = await import('../src/awsocket');
function session(){const s:any = new AppwriteSocket(); const messages:any[]=[]; s.uid='me';s.host='peer';s.onmessage=({data}:any)=>messages.push(JSON.parse(data));return {s,messages};}
const peer=()=>({$id:'peer',ts:Date.now(),jt:1,nick:'Test',x:2,y:4,z:6});
test('API reply needed for ping, missed join recovered only once',async()=>{
 const {s,messages}=session(); let calls=0;
 db.listDocuments=async()=>{calls++;await Bun.sleep(10);return {documents:[peer()]}};
 s.send('{"t":"pg"}');expect(messages.length).toBe(0);await s.probe();expect(calls).toBe(1);await Bun.sleep(30);
 expect(messages[0].t).toBe('pg');expect(performance.now()-messages[0].c).toBeGreaterThan(8);await s.probe();expect(messages.filter(m=>m.t==='j')).toHaveLength(1);
});
test('API error, hidden tab, recovery',async()=>{
 const {s,messages}=session();db.listDocuments=async()=>{throw Error('offline')};await s.probe();expect(messages[0].t).toBe('pgLost');
 (document as any).hidden=true;await s.probe();expect(messages).toHaveLength(1);(document as any).hidden=false;
 db.listDocuments=async()=>({documents:[]});await s.probe();expect(messages[1].t).toBe('pg');
});
test('snapshot cannot undo a newer realtime departure',async()=>{
 const {s}=session();db.listDocuments=async()=>({documents:[peer()]});const pending=s.probe();s.live({events:['databases.test.collections.presence.documents.peer.delete'],payload:peer()});await pending;expect(s.players.size).toBe(0);
});
test('late and duplicate positions ignored',()=>{
 const {s,messages}=session();for(const seq of [3,2,3,4])s.fromPeer('peer',{t:'p',x:seq,y:1,z:1,seq});expect(messages.map(m=>m.x)).toEqual([3,4]);
});
test('no concurrent presence writes and no false success on failure',async()=>{
 const {s}=session();let count=0;db.updateDocument=async()=>{count++;await Bun.sleep(5);throw Error('test failure')};const warn=console.warn;try{console.warn=()=>{};await Promise.all([s.tick(),s.tick()]);expect(count).toBe(1);expect(s.posAt).toBe(0);expect(s.retryAt).toBeGreaterThan(Date.now())}finally{console.warn=warn}
});
test('closed socket discards pending response',async()=>{const {s,messages}=session();db.listDocuments=async()=>({documents:[peer()]});const task=s.probe();s.close();await task;expect(messages).toHaveLength(0);});
test('chunk writes serialize even when an edit arrives mid-save',async()=>{
 const {s}=session();const writes:number[]=[];let active=0,peak=0;
 s.saveChunk=async(_:string,entries:Map<number,number>)=>{peak=Math.max(peak,++active);writes.push([...entries.values()][0]);await Bun.sleep(8);active--};
 s.edit([[1,2,3,4]]);const first=s.saveAll();await Bun.sleep(2);s.edit([[1,2,3,5]]);await Promise.all([first,s.saveAll()]);expect(peak).toBe(1);expect(writes).toEqual([4,5]);s.close();
});
test('only unreliable packets can be dropped under high buffer pressure',async()=>{
 const {Mesh}=await import('../src/mesh');const mesh:any=new Mesh('me',{} as any);const sent:string[]=[];const channel={readyState:'open',bufferedAmount:50000,send:(data:string)=>sent.push(data)};
 mesh.peers.set('peer',{open:true,u:channel,r:channel});mesh.sendU('peer',{t:'p'});mesh.sendR('peer',{t:'b'});expect(sent).toEqual(['{"t":"b"}']);
});
test('для перегруженного канала хранится только последняя позиция',async()=>{
 const {Mesh}=await import('../src/mesh');const m:any=new Mesh('me',{} as any);const data:number[]=[];
 const ch=Object.assign(new EventTarget(),{readyState:'open',bufferedAmount:6000,send:(s:string)=>data.push(JSON.parse(s).x)});
 m.peers.set('peer',{open:true,u:ch});for(let x=1;x<=12;x++)m.sendU('peer',{t:'p',x});expect(data).toEqual([]);
 ch.bufferedAmount=0;ch.dispatchEvent(new Event('bufferedamountlow'));expect(data).toEqual([12]);
});
test('перегрузка определяется по активным каналам',async()=>{
 const {Mesh}=await import('../src/mesh');const m:any=new Mesh('me',{} as any);expect(m.busy).toBe(false);
 m.peers.set('a',{open:true,u:{bufferedAmount:9000}});expect(m.busy).toBe(true);
 for(const id of ['b','c'])m.peers.set(id,{open:true,u:{bufferedAmount:0}});expect(m.busy).toBe(false);
});
