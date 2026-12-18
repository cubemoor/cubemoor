import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {createMap} from '../house-map.mjs';
import {once} from 'node:events';
const proc=spawn(process.execPath,['house-server.mjs'],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});
try{
const line=String((await once(proc.stdout,'data'))[0]),base=line.trim().split(' ').pop().replace('localhost','127.0.0.1');
const api=async(op,p={},data={})=>(await fetch(base+'/house-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...p,op,...data})})).json();
const html=await (await fetch(base)).text();assert(html.includes('house-api'));assert((await fetch(base+'/house-audio/i-see-you.mp3')).ok);
let a=await api('join'),b=await api('join',{code:a.code});assert.equal((await api('wait',a)).count,2);assert(!(await api('start',b)).playing);let x=await api('start',a);assert(x.playing);assert.deepEqual((await api('wait',b)).enemy,x.enemy);
await new Promise(ok=>setTimeout(ok,1750));assert.notDeepEqual((await api('wait',b)).enemy,x.enemy);console.log('Лобби и движение ОК');
const m=createMap();async function use(p,t,pos){const o=[...m.props.values()].find(o=>o.type===t);return api('sync',p,{night:1,pos,events:[{k:m.id(o)}]})}
assert(!(await use(b,'car',m.pt(10,5,8))).end);assert((await use(a,'fuse',m.pt(15,12,0))).flags.fuse);assert((await api('wait',b)).flags.fuse);assert((await use(b,'panel',m.pt(15,2,0))).flags.power);
await use(a,'battery',m.pt(3,2,8));await use(b,'wrench',m.pt(15,3,8));await use(a,'fuel',m.pt(4,3,5));assert.equal((await use(b,'car',m.pt(10,5,8))).end,'car');assert.equal((await api('wait',a)).end,'car');console.log('Общий инвентарь и финал ОК');
let solo=await api('join');assert((await api('start',solo)).playing);await api('leave',solo);let c=await api('join'),d=await api('join',{code:c.code});await api('leave',c);assert((await api('wait',d)).host);console.log('Старт одному и смена ведущего ОК');
}finally{proc.kill()}
