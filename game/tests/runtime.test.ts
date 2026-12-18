import {expect,test} from 'bun:test';
import {pixelScale,networkDelay,positionGap} from '../src/runtime131';
test('разрешение ноутбука не уменьшается при масштабе 100%',()=>expect(pixelScale(1366,768,1,4096,4800000)).toBe(1));
test('размер буфера ограничен площадью и возможностями GPU',()=>{
 for(const [w,h] of [[7680,4320],[5120,720],[390,844],[844,390]]){
 const k=pixelScale(w,h,2,4096,4800000);
 expect(Math.max(w,h)*k).toBeLessThanOrEqual(4096);expect(w*h*k*k).toBeLessThanOrEqual(4800001);
 }
});
test('неверный масштаб не приводит к нулевому буферу',()=>expect(pixelScale(1024,768,NaN,4096,4800000)).toBe(1));
test('сглаживание учитывает разброс интервалов',()=>{
 expect(networkDelay(67,5)).toBeLessThan(110);expect(networkDelay(67,40)).toBeGreaterThan(networkDelay(67,5));expect(networkDelay(1500,200)).toBe(1200);
});
test('частота движения зависит от нагрузки',()=>{
 expect(positionGap(2,false)).toBeCloseTo(1/15);expect(positionGap(7,false)).toBe(.1);expect(positionGap(0,true)).toBe(.2);
});
