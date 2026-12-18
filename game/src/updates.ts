import {newer,parseRelease,VERSION} from './release';
export function initUpdates(inMenu:()=>boolean){
  const check=document.getElementById('cm-check') as HTMLButtonElement;
  const dialog=document.createElement('dialog');dialog.id='cm-release';
  dialog.innerHTML=`<small>CUBEMOOR / DAWN</small><h2></h2><ul></ul><p role="status"></p><div class="cm-track"></div><footer><button type="button">Позже</button><button type="button">Обновить</button></footer>`;
  document.body.append(dialog);
  const title=dialog.querySelector('h2')!,list=dialog.querySelector('ul')!,status=dialog.querySelector('p')!;
  const [later,install]=Array.from(dialog.querySelectorAll('button'));
  let seen='',busy=false,target='';
  const close=()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')};
  later.onclick=close;
  dialog.oncancel=e=>{if(install.disabled)e.preventDefault()};
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  function show(heading:string,message:string,notes:string[]=[],version=''){
    title.textContent=heading;status.textContent=message;target=version;
    list.replaceChildren();for(const note of notes){const li=document.createElement('li');li.textContent=note;list.append(li)}
    later.textContent=version?'Позже':'Закрыть';install.hidden=!version;
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  }
  async function request(url:URL){
    const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);
    try{const r=await fetch(url,{cache:'no-store',signal:c.signal,mode:'same-origin'});if(!r.ok)throw Error('http');return await r.text()}finally{clearTimeout(t)}
  }
  function ready(){return inMenu()&&!document.hidden&&!document.getElementById('dawn')&&!dialog.hasAttribute('open')}
  async function poll(manual=false){
    if(!ready()||busy)return;
    busy=true;check.disabled=true;check.textContent='Проверка…';
    try{
      const u=new URL('./version.json',location.href);u.searchParams.set('t',String(Date.now()));
      const d=parseRelease(JSON.parse(await request(u)));if(!ready())return;
      if(newer(d.version)){
        if(manual||seen!==d.version){seen=d.version;show('Что нового в '+d.version,'Установлена версия '+VERSION+'. Для обновления страница перезагрузится.',d.notes,d.version)}
      }else if(manual)show('CubeMoor '+VERSION,'Новых обновлений нет.',d.version===VERSION?d.notes:[]);
    }catch{if(manual&&ready())show('Нет связи с сайтом','Проверить версию не удалось. Повторите позже.')}
    finally{busy=false;check.disabled=false;check.textContent='↻ Обновить'}
  }
  install.onclick=async()=>{
    if(!target||!inMenu()||install.disabled)return;
    later.disabled=install.disabled=true;dialog.classList.add('loading');status.textContent='Загружаем CubeMoor '+target+'…';
    try{
      const url=new URL(location.href);url.searchParams.set('cm_build',target);
      const [html]=await Promise.all([request(url),new Promise<void>(r=>setTimeout(r,950))]);
      if(!html.includes('v'+target+'</span>')||!inMenu())throw Error('not yet');
      location.replace(url.href);
    }catch{status.textContent='Новая страница пока недоступна. Попробуйте позже.';later.disabled=install.disabled=false;dialog.classList.remove('loading')}
  };
  check.onclick=()=>void poll(true);
  window.addEventListener('dawn:exit',()=>void poll(),{once:true});
  window.addEventListener('online',()=>void poll());
  let lastCheck=0;
  function onMenu(){if(ready()&&Date.now()-lastCheck>60000){lastCheck=Date.now();void poll()}}
  new MutationObserver(onMenu).observe(document.getElementById('title')!,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',onMenu);
  window.setInterval(()=>void poll(),300000);void poll();
}
