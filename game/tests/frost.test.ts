import {test,expect} from 'bun:test';
const page=await Bun.file('index.html').text();
test('поддержка доступна из трех экранов',()=>{
 expect(page.match(/class="ice-help"/g)?.length).toBe(3);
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
