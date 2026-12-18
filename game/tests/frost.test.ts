import {test,expect} from 'bun:test';
const page=await Bun.file('index.html').text();
test('поддержка только в разделе Онлайн',()=>{
 expect(page.match(/class="ice-help"/g)?.length).toBe(1);
 const online=page.slice(page.indexOf('id="online"'),page.indexOf('id="btn-online-back"'));
 expect(online).toContain('id="ob-play"');
 expect(online.indexOf('class="ice-help"')).toBeGreaterThan(online.indexOf('id="ob-play"'));
 expect(page).toContain('mailto:cubemoor@proton.me');
});
test('каждой вкладке соответствует страница и графические профили доступны',()=>{
 for(const k of ['video','sound','ctl','screen']){
  expect(page).toContain(`data-tab="${k}"`);expect(page).toContain(`data-page="${k}"`);
 }
 for(const k of ['fast','mid','nice'])expect(page).toContain(`id="o-pre-${k}"`);
});
test('зимняя музыка и панорама входят в архив',async()=>{
 for(const name of ['music/frost26.mp3','aurora26.png'])expect(await Bun.file('public/'+name).exists()).toBe(true);
 expect(await Bun.file('src/music.ts').text()).toContain('music/frost26.mp3');
});
const base=await Bun.file('src/style.css').text(),frost=await Bun.file('src/frost.css').text();
test('крупный шрифт назначен логотипу, а не всей шапке',()=>{
 const mast=Array.from(base.matchAll(/#title\.bm \.moor-mast\{([^}]+)\}/g),m=>m[1]);
 expect(mast.length).toBeGreaterThan(0);
 for(const rule of mast)expect(rule).not.toMatch(/font-size:[^;}]*(vh|vw)/);
 expect(base).toContain('#title .moor-line{font-size:min(');
 expect(base).not.toContain('#title .moor-edition span{');
});
test('нет стилей поддержки на главном экране и внизу настроек',()=>{
 expect(frost).not.toContain('.moor-edition .ice-help');
 expect(page).not.toContain('ice-footer');
 expect(page).toContain('aria-controls="ice-contact"');
});
test('модальные окна исключают друг друга',async()=>{
 expect(await Bun.file('src/updates.ts').text()).toContain("!document.querySelector('#ice-contact[open]')");
 expect(await Bun.file('src/main.ts').text()).toContain("document.querySelector('#cm-release[open]')");
});
