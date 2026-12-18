import {VERSION,BUILD,compareRelease,matchesPage,parseRelease,type Release} from './release';
import {getLang,onLanguageChange} from './i18n';
const tr=(ru:string,en:string)=>getLang()==='ru'?ru:en;
async function request(url:URL){
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
  try{const r=await fetch(url,{cache:'no-store',signal:controller.signal,mode:'same-origin'});if(!r.ok)throw Error('http');return await r.text();}
  finally{clearTimeout(timeout);}
}
export function initUpdates(inMenu:()=>boolean){
 const check=document.getElementById('cm-check') as HTMLButtonElement;
 const dialog=document.createElement('dialog');dialog.id='cm-release';dialog.setAttribute('aria-labelledby','cm-heading');
 dialog.innerHTML=`<div class="ice-sky"></div><div class="cm-inner"><small>CUBEMOOR / ${VERSION}</small><h2 id="cm-heading"></h2>
 <div class="cm-pair"><div><span></span><strong></strong></div><div><span></span><strong></strong></div></div>
 <p role="status" aria-live="polite"></p><progress hidden></progress><time></time><h3></h3><ul></ul><details><summary></summary><div></div></details>
 <footer><button type="button"></button><button type="button"></button><button type="button" hidden></button></footer></div>`;
 document.body.append(dialog);
 const q=(s:string)=>dialog.querySelector<HTMLElement>(s)!;
 const [close,retry,install]=Array.from(dialog.querySelectorAll('button'));
 const status=q('p'),progress=dialog.querySelector('progress')!,details=dialog.querySelector('details')!;
 const open=()=>dialog.hasAttribute('open');
 let found:Release|null=null, checking=false,loading=false,manual=false,seen='',last=0,checked=0;
 const ready=()=>inMenu()&&!document.hidden&&!document.getElementById('dawn')&&!document.querySelector('#ice-contact[open]')&&!document.querySelector('#aw-auth:not(.hidden),dialog[open]:not(#cm-release),.pc2:not(.hidden)');
 function label(){check.textContent=tr('↻ Обновления','↻ Updates');check.setAttribute('aria-haspopup','dialog');check.setAttribute('aria-controls',dialog.id);}
 label();onLanguageChange(label);
 function entries(list:HTMLElement,notes:string[]){list.textContent='';for(const note of notes){const li=document.createElement('li');li.textContent=note;list.append(li);}}
 function render(){
  const lang=getLang()==='ru'?'ru':'en';const state=found?compareRelease(found):null;
  const update=state===1;
  q('h2').textContent=tr('Центр обновлений','Update center');
  q('.cm-pair div:first-child span').textContent=tr('Установлено','Installed');q('.cm-pair div:last-child span').textContent=tr('На сайте','Published');
  q('.cm-pair div:first-child strong').textContent=`${VERSION} · #${BUILD}`;
  q('.cm-pair div:last-child strong').textContent=checking?'…':found?`${found.version} · #${found.build||'?'}`:tr('Нет данных','Unavailable');
  status.textContent=checking?tr('Проверяем сборку…','Checking build…'):state===null?tr('Не удалось проверить обновления. Проверьте подключение и повторите попытку.','Check your connection and try again.'):update?tr('Доступна новая сборка. Страница перезагрузится только после подтверждения.','A new build is available. Reload only when ready.'):state===0?tr('У вас последняя сборка.','You are up to date.'):tr('На сайте более ранняя сборка. Текущую оставляем.','An older build is published. Keeping your current build.');
  progress.hidden=!checking;retry.disabled=checking;install.hidden=!update||checking;install.disabled=false;close.disabled=false;
  q('time').textContent=checked?tr('Последняя успешная проверка: ','Last successful check: ')+new Date(checked).toLocaleString(lang):'';
  const notes=found&&state!==-1&&!checking?(lang==='en'&&found.notesEn.length?found.notesEn:found.notes):[];
  q('h3').hidden=!notes.length;q('h3').textContent=tr('Что изменилось','Release notes');entries(q('ul'),notes);
  q('summary').textContent=tr('История версий','Version history');
  close.textContent=update?tr('Позже','Later'):tr('Закрыть','Close');retry.textContent=tr('Проверить','Check again');install.textContent=tr('Обновить','Update');
 }
 details.ontoggle=async()=>{
  if(!details.open)return;
  const history=q('details div');history.textContent=tr('Загрузка…','Loading…');
  try{
   const {CHANGELOG}=await import('./changelog');history.textContent='';
   const lang=getLang()==='ru'?'ru':'en';
   for(const item of CHANGELOG.slice(0,4)){
    const name=document.createElement('b');name.textContent=`${item.v} · ${item.date}`;const list=document.createElement('ul');entries(list,[...item.n,...item.i,...item.f].slice(0,4).map(x=>x[lang]));history.append(name,list);
   }
  }catch{history.textContent=tr('История пока недоступна.','History is unavailable.');}
 };
 function show(){document.body.classList.add('cm-overlay');render();if(open())return;details.open=false;if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');dialog.scrollTop=0;close.focus({preventScroll:true});}
 dialog.addEventListener('close',()=>document.body.classList.remove('cm-overlay'));
 close.onclick=()=>{if(loading)return;document.body.classList.remove('cm-overlay');manual=checking;if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');check.focus({preventScroll:true});};
 dialog.oncancel=e=>{if(loading)e.preventDefault();else manual=checking;};dialog.addEventListener('keydown',e=>e.stopPropagation());
 async function poll(user=false){
  if(!ready()||loading||(!user&&open()))return;
  if(user){manual=true;if(checking){show();return;}}
  if(checking||(!user&&Date.now()-last<60000))return;
  checking=true;last=Date.now();if(user)show();
  try{
    const url=new URL('./version.json',location.href);url.searchParams.set('t',String(last));
    found=parseRelease(JSON.parse(await request(url)));checked=Date.now();
  }catch{found=null;}finally{checking=false;}
  const key=found?`${found.version}:${found.build}`:'';
  const available=found&&compareRelease(found)>0;
  check.classList.toggle('has-update',!!available);
  if(open()){render();if(available)seen=key;}
  else if(!manual&&available&&seen!==key&&ready()){seen=key;show();}
  manual=false;
 }
 check.onclick=()=>void poll(true);retry.onclick=()=>void poll(true);
 install.onclick=async()=>{
  const target=found;if(!target||compareRelease(target)!==1||loading||checking||!ready())return;
  loading=close.disabled=retry.disabled=install.disabled=true;progress.hidden=false;
  try{
   status.textContent=tr('1/2 · Проверяем опубликованную страницу…','1/2 · Checking published page…');
   const url=new URL('./index.html',location.href);url.searchParams.set('cm_build',target.version+'-'+target.build);
   const page=new DOMParser().parseFromString(await request(url),'text/html');
   const v=page.querySelector('.moor-edition>span')?.textContent?.match(/v(\d+\.\d+\.\d+)\s*$/)?.[1]||'';
   const b=page.querySelector('meta[name="cm-build"]')?.getAttribute('content')||'';
   if(!matchesPage(target,v,b))throw Error('build');
   status.textContent=tr('2/2 · Проверяем файлы игры…','2/2 · Checking game files…');
   const js=page.querySelector('script[type="module"][src]')?.getAttribute('src'),css=page.querySelector('link[rel="stylesheet"]')?.getAttribute('href');
   if(!js||!css)throw Error('missing');
   await Promise.all([js,css].map(async(src,i)=>{
    const asset=new URL(src,url);if(asset.origin!==location.origin)throw Error('origin');
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);
    try{const r=await fetch(asset,{method:'HEAD',mode:'same-origin',cache:'no-store',signal:c.signal});if(!r.ok||!(i?/text\/css/:/javascript|ecmascript/).test(r.headers.get('content-type')||''))throw Error('asset');}finally{clearTimeout(timer);}
   }));
   if(!ready()||!open())throw Error('menu');location.replace(url.href);
  }catch{loading=close.disabled=retry.disabled=install.disabled=false;progress.hidden=true;status.textContent=tr('Не все файлы доступны. Текущая игра остаётся открытой. Повторите проверку позже.','Build not ready. Your game remains open. Try again later.');}
 };
 const wake=()=>void poll();window.addEventListener('dawn:exit',wake,{once:true});window.addEventListener('online',wake);
 new MutationObserver(wake).observe(document.getElementById('title')!,{attributes:true,attributeFilter:['class']});
 document.addEventListener('visibilitychange',wake);window.setInterval(wake,300000);wake();
}
