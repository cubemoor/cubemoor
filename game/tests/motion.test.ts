import {test,expect} from 'bun:test';
import {Player} from '../src/player';
import {Cadence} from '../src/cadence';
const still={forward:0,strafe:0,jump:false,sprint:false,sneak:false};
const walk={...still,forward:1};
function floor(){const p=new Player({getBlock:(_x:number,y:number)=>y<1?3:0} as any);p.teleport(0,1,0);p.update(.02,still);return p}
test('прыжок и приземление на 15, 30, 60, 120 Гц',()=>{
 for(const fps of [15,30,60,120]){const p=floor();let h=0;p.queueJump();for(let i=0;i<fps;i++){p.update(1/fps,still);h=Math.max(h,p.y)}expect(h).toBeGreaterThan(2.18);expect(h).toBeLessThan(2.32);expect(p.onGround).toBe(true);expect(p.y).toBe(1)}
});
test('остановка и ограничение скорости по диагонали',()=>{const p=floor();for(let i=0;i<60;i++)p.update(1/60,{...walk,strafe:1});expect(Math.hypot(p.vx,p.vz)).toBeCloseTo(4.3,2);for(let i=0;i<20;i++)p.update(1/60,still);expect(Math.hypot(p.vx,p.vz)).toBe(0)});
test('прыжок после схода с края без повторного прыжка в воздухе',()=>{const p=floor();p.y=1.1;p.update(.03,still);p.queueJump();p.update(.01,still);const vy=p.vy;expect(vy).toBeGreaterThan(7);p.update(.03,{...still,jump:true});expect(p.vy).toBeLessThan(vy)});
test('заранее нажатый прыжок сохраняется до приземления',()=>{const p=floor();p.teleport(0,1.02,0);p.vy=-2;p.queueJump();p.update(.04,still);expect(p.vy).toBeGreaterThan(6)});
test('буфер реагирует на регулярные задержки и возвращается к норме',()=>{const c=new Cadence();for(let i=0;i<48;i++)c.observe(i%4?65:200);expect(c.delay(85)).toBeGreaterThan(145);expect(c.delay(85)).toBeLessThanOrEqual(180);for(let i=0;i<90;i++)c.observe(65);expect(c.delay(85)).toBe(85);c.observe(2000);expect(c.delay(100)).toBe(100)});
