import http from 'node:http';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createMap} from './house-map.mjs';
const rooms=new Map();
function init(r){r.night=1;r.flags={};r.started=Date.now();reset(r)}
function reset(r){const m=r.map;r.enemy=m.pt(3,10,1);r.point=null;r.goal=m.routes[0];r.index=1;r.alert=0;r.target=0;r.removed=[];r.freeze=Date.now()+1300;
 for(const d of m.doors.values())d.open=false;
 for(const p of r.people.values()){p.pos={x:7.95,z:11.15,f:3};p.hidden=false}}
function tick(r,dt){if(!r.started||r.end||Date.now()<r.freeze)return;
 const {id,path,dist,edge,sight,routes,doors,hallHeight}=r.map,e=r.enemy;
 r.alert=Math.max(0,r.alert-dt);r.target=0;let near=6.6;
 for(const p of r.people.values()){if(p.hidden)continue;let a=p.pos,d=dist(a,e);if(a.f===3)d=Math.hypot(d,hallHeight(a.x,a.z)-hallHeight(e.x,e.z));
 if(d>=near||!sight(e,a))continue;
 if(d<.62&&(a.f!==3||edge(a.x,a.z,e.x,e.z))){if(r.night===3)r.end='lost';else{r.night++;reset(r)}return}
 near=d;r.target=p.slot;r.goal={...a};r.alert=4}
 if(!r.alert&&(id(e)===id(r.goal)||dist(e,r.goal)<.22))r.goal=routes[r.index++%routes.length];
 if(!r.point||dist(e,r.point)<.045){r.point=path(e,r.goal);if(r.point.f!==e.f){r.enemy={...r.point};r.point=null;return}}
 const door=doors.get(id(r.point));if(door)door.open=true;
 const v=Math.min(1,(r.alert?1.47+r.night*.12:.9)*dt/Math.max(.001,dist(e,r.point)));e.x+=(r.point.x-e.x)*v;e.z+=(r.point.z-e.z)*v}
function sync(r,p,q){const m=r.map,s=r.flags,a=q.pos;
 if(q.night!==r.night||r.end||!a||!Number.isFinite(a.x)||!Number.isFinite(a.z)||a.x<1||a.x>=18||a.z<1||a.z>=14||!Number.isInteger(a.f)||a.f<0||a.f>8||m.solid(m.id(a),true))return;
 p.pos={x:a.x,z:a.z,f:a.f};p.hidden=!!q.hidden&&[...m.props.values()].some(o=>['wardrobe','bed','bush'].includes(o.type)&&m.dist(a,o)<1.7);
 for(const ev of Array.isArray(q.events)?q.events.slice(0,10):[]){if(!ev)continue;
 if(ev.noise){const b=ev.noise;if(Number.isFinite(b.x)&&Number.isFinite(b.z)&&m.dist(a,b)<6.2&&b.x>=1&&b.x<18&&b.z>=1&&b.z<14&&!m.solid(m.id(b),true)&&!r.target){r.goal={x:b.x,z:b.z,f:a.f};r.alert=5}continue}
 if(ev.trap!==undefined&&Number.isInteger(ev.trap)&&ev.trap===m.id(a)&&!r.removed.includes(ev.trap))r.removed.push(ev.trap);
 const d=m.doors.get(ev.k);if(d&&m.dist(a,d)<1.8){if(ev.open||[...r.people.values()].every(j=>m.dist(j.pos,d)>.79)&&m.dist(d,r.enemy)>.79)d.open=!!ev.open;continue}
 const o=m.props.get(ev.k);if(!o||m.dist(o,a)>1.8||!m.sight(a,o)||p.hidden)continue;const t=['hood','boot'].includes(o.type)?'car':o.type;
 const req={battery:[],fuel:[],wrench:[],crank:[],handle:[],lens:[],fuse:[],panel:['fuse'],clock:['crank'],scope:['lens'],well:['handle'],pump:['well','power'],safe:['power','time','scope'],car:['power','fuel','battery','wrench'],exit:['key'],sluice:['pump']};
 if(!Object.hasOwn(req,t)||!req[t].every(k=>s[k]))continue;
 if(['exit','sluice','car'].includes(t)){r.end=t;break}s[t]=true;if(t==='safe')s.key=true;if(t==='clock')s.time=true;if(t==='panel')s.power=true}}
function run(q){let r=rooms.get(q.code);
 if(q.op==='join'){
 if(!q.code){if(rooms.size>=64)return {error:'Сервер заполнен'};let code;do{code=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code));r={code,people:new Map(),map:createMap()};rooms.set(code,r)}
 if(!r||r.started||r.people.size>=4)return {error:'Комната не найдена, заполнена или уже играет'};
 const token=randomUUID(),slot=[1,2,3,4].find(i=>![...r.people.values()].some(p=>p.slot===i));r.people.set(token,{slot,last:Date.now()});return {token,slot,code:r.code}}
 const p=r?.people.get(q.token);if(!p)return {error:'Сеанс завершён'};p.last=Date.now();
 if(q.op==='leave'){r.people.delete(q.token);if(!r.people.size)rooms.delete(r.code);return {ok:true}}
 const host=r.people.values().next().value===p;
 if(q.op==='start'&&host&&!r.started)init(r);
 if(!r.started)return {host,count:r.people.size};
 if(q.op==='sync')sync(r,p,q);
 return {playing:true,night:r.night,enemy:r.enemy,flags:r.flags,alert:r.alert,target:r.target,end:r.end,removed:r.removed,seconds:(Date.now()-r.started)/1000,open:[...r.map.doors].filter(([,d])=>d.open).map(([k])=>k),peers:[...r.people.values()].filter(j=>j!==p).map(j=>({...j.pos,slot:j.slot,hidden:j.hidden}))}}
let last=Date.now();setInterval(()=>{const now=Date.now();for(const [code,r] of rooms){for(const [key,p] of r.people)if(now-p.last>15000)r.people.delete(key);if(!r.people.size||now-r.started>7200000)rooms.delete(code);else tick(r,Math.min(.12,(now-last)/1000))}last=now},50);
const server=http.createServer(async(req,res)=>{try{const url=req.url.split('?')[0];res.setHeader('Cache-Control','no-store');
 if(req.method==='POST'&&url==='/house-api'&&req.headers['content-type']==='application/json'){
 let body='';for await(const b of req){body+=b;if(body.length>4096){res.writeHead(413);res.end();return}}const out=run(JSON.parse(body));res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(out));return}
 const name=url==='/'||url==='/signal.html'?'signal.html':/^\/(sounds|house-audio)\/[a-z0-9_-]+\.mp3$/.test(url)?url.slice(1):null;
 if(!name)throw Error();const data=await readFile(new URL('./public/'+name,import.meta.url));res.writeHead(200,{'Content-Type':name.endsWith('.mp3')?'audio/mpeg':'text/html; charset=utf-8'});res.end(data)
 }catch{res.writeHead(404);res.end()}});server.listen(Number(process.env.PORT||8790),'0.0.0.0',()=>console.log('Дом: http://localhost:'+server.address().port));
