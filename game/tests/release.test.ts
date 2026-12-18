import {test,expect} from 'bun:test';
import {newer,parseRelease,VERSION} from '../src/release';
import release from '../public/version.json';
test('версия пакета, страницы и манифеста совпадает',async()=>{
 expect(parseRelease(release).version).toBe(VERSION);
 expect((await Bun.file('package.json').json()).version).toBe(VERSION);
 expect(await Bun.file('index.html').text()).toContain('v'+VERSION+'</span>');
});
test('сравнение версий без отката',()=>{expect(newer('1.3.10')).toBe(true);expect(newer('1.4.0')).toBe(true);expect(newer('1.2.99')).toBe(false);expect(newer(VERSION)).toBe(false);expect(newer('dev')).toBe(false)});
test('некорректные данные релиза',()=>{expect(()=>parseRelease({notes:[3],version:'1.4.0'})).toThrow()});
