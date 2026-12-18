import {test,expect} from 'bun:test';
import {VERSION,BUILD,parseRelease,compareRelease,matchesPage} from '../src/release';
import {strength,mismatch,menuLimit} from '../src/formChecks';
import manifest from '../public/version.json';
const current=parseRelease(manifest);
test('номер сборки совпадает в HTML, JS и манифесте',async()=>{
 expect(current.build).toBe(BUILD);expect(current.version).toBe(VERSION);
 expect(await Bun.file('index.html').text()).toContain(`name="cm-build" content="${BUILD}"`);
 expect(compareRelease(current)).toBe(0);
});
test('исправления без смены версии и запрет отката',()=>{
 expect(compareRelease({...current,build:BUILD+1})).toBe(1);
 expect(compareRelease({...current,build:BUILD-1})).toBe(-1);
 expect(compareRelease({version:'1.3.1',build:BUILD+100})).toBe(-1);
 expect(compareRelease({version:'1.4.0',build:1})).toBe(1);
});
test('не переключаться на несовпадающую или устаревшую страницу',()=>{
 const incoming={...current,build:BUILD+1};
 expect(matchesPage(incoming,VERSION,String(BUILD))).toBe(false);
 expect(matchesPage(incoming,'1.3.1',String(BUILD+1))).toBe(false);
 expect(matchesPage(incoming,VERSION,String(BUILD+1))).toBe(true);
 expect(matchesPage(current,VERSION,String(BUILD))).toBe(false);
});
test('отбрасывать неверные номера сборки',()=>{
 for(const build of [-1,0.1,'2',null,Infinity])expect(()=>parseRelease({...manifest,build})).toThrow();
 expect(compareRelease(parseRelease({version:VERSION,notes:[]}))).toBe(-1);
});
test('повтор пароля нужен при регистрации, но не при входе',()=>{
 expect(mismatch(true,'abc123','abc123 ')).toBe(true);expect(mismatch(true,'abc123','abc123')).toBe(false);expect(mismatch(false,'abc123','')).toBe(false);
});
test('короткий пароль не получает высокую оценку',()=>{expect(strength('')).toBe(0);expect(strength('Ab1!')).toBe(1);expect(strength('SomeWord88!_')).toBe(4)});
test('ограничение частоты фона не затрагивает игру и низкие лимиты',()=>{
 expect(menuLimit(0,true,false)).toBe(30);expect(menuLimit(60,true,true)).toBe(15);expect(menuLimit(10,true,true)).toBe(10);expect(menuLimit(120,false,true)).toBe(120);expect(menuLimit(0,false,false)).toBe(0);
});
