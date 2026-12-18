import {test,expect} from 'bun:test';
import {lowSupply,readSlot,slotKey,legacyKey,soloFlight,soloClock} from '../src/solo';
import {Player} from '../src/player';
const mock=(map:Record<string,string>)=>({getItem:(k:string)=>map[k]??null});
const record=(seed:string,mode?:string)=>JSON.stringify({seed,mode,p:{x:1,y:67,z:-2,yaw:0,pitch:.4}});
test('старый мир без режима доступен в выживании',()=>{
 const old=mock({[legacyKey]:record('lake')});expect(readSlot(old,'survival').seed).toBe('lake');expect(readSlot(old,'creative')).toBeNull();
});
test('старый творческий мир не подменяет выживание',()=>{
 const old=mock({[legacyKey]:record('town','creative')});expect(readSlot(old,'creative').seed).toBe('town');expect(readSlot(old,'survival')).toBeNull();
});
test('два слота, перезапись и неизменная старая копия',()=>{
 const values={[slotKey('survival')]:record('snow','survival'),[slotKey('creative')]:record('sky','creative'),[legacyKey]:record('old')};
 const db=mock(values);values[slotKey('creative')]=record('new','creative');expect(readSlot(db,'creative').seed).toBe('new');expect(readSlot(db,'survival').seed).toBe('snow');expect(values[legacyKey]).toBe(record('old'));
});
test('повреждённые данные не превращаются в новый мир',()=>{
 for(const raw of ['{','{}','null','{"seed":"a","p":{}}'])expect(()=>readSlot(mock({[slotKey('creative')]:raw}),'creative')).toThrow();
});
test('включение полёта останавливает падение, выключение гасит набор высоты',()=>{
 const p=new Player({getBlock:()=>0} as any);p.teleport(0,60,0);p.vy=-43;expect(soloFlight(p)).toBe(true);expect(p.vy).toBe(0);p.vy=9;expect(soloFlight(p)).toBe(false);expect(p.vy).toBe(0);
});
test('точный полёт на 15, 30, 60 и 120 Гц',()=>{
 for(const fps of [15,30,60,120]){
 const p=new Player({getBlock:()=>0} as any);p.teleport(0,60,0);soloFlight(p);p.speedMul=.35;
 for(let i=0;i<fps;i++)p.update(1/fps,{forward:1,strafe:0,jump:false,sneak:false,sprint:false});
 expect(Math.hypot(p.vx,p.vz)).toBeCloseTo(3.85,2);expect(p.y).toBe(60);
 }
});
test('одиночная пауза останавливает часы',()=>{expect(soloClock(.08,true)).toBe(0);expect(soloClock(.08,false)).toBe(.08)});
test('воздух важнее голода, предупреждения на границе спринта',()=>{
 expect(lowSupply(6,5,true)).toBe('air');expect(lowSupply(6,5,false)).toBe('food');expect(lowSupply(7,6,true)).toBe('');
});
