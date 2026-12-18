// Isolated, compiled menu header. No game server, accounts or WebGL required.
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const html=readFileSync('dist/index.html','utf8');
const styles=html.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)?.join('');
const mast=html.match(/<header class="moor-mast">[\s\S]*?<\/header>/)?.[0];
if(!styles||!mast)throw Error('Built header or styles missing');
const sizes=[[1538,684],[1920,1080],[320,568],[360,800],[390,844],[568,320],[844,390]];
const page='dist/check-menu-local.html';
const test=`<!doctype html><meta charset="utf-8"><body><output></output><script>
const results=[];
async function run(){
 for(const [w,h] of ${JSON.stringify(sizes)})for(const winter of [false,true]){
  const f=document.createElement('iframe');f.width=w;f.height=h;
  const loaded=new Promise(resolve=>f.onload=resolve);
  f.srcdoc=${JSON.stringify('<!doctype html><meta charset="utf-8">'+styles+'<style>*{animation:none!important}</style><body class="')}+(winter?'winter':'')+${JSON.stringify('"><div class="screen bm" id="title"><div class="mc-wrap">'+mast+'</div></div>')};
  document.body.append(f); await loaded;
  const doc=f.contentDocument;await doc.fonts.ready;
  const q=s=>doc.querySelector(s),box=s=>q(s).getBoundingClientRect();
  const badge=box('.moor-edition>span'),update=box('#cm-check'),logo=box('.moor-line');
  if(q('.ice-help')||update.height>46||update.right>w||badge.left<0||update.top<logo.bottom-1||badge.right>update.left||Math.abs((badge.top+badge.bottom)-(update.top+update.bottom))>2)throw Error(JSON.stringify({w,h,winter,badge,update,logo}));
  results.push([w,h,winter,update.width,update.height]);f.remove();
 }
 document.querySelector('output').textContent='PASS '+JSON.stringify(results);
}
run().catch(e=>document.querySelector('output').textContent='FAIL '+e.message);
</script>`;
writeFileSync(page,test,{flag:'wx'});
try{
 const out=execFileSync(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--virtual-time-budget=15000','--dump-dom',pathToFileURL(page).href],{encoding:'utf8',timeout:45000});
 const result=out.match(/<output>([^<]*)<\/output>/)?.[1];
 if(!result?.startsWith('PASS '))throw Error(result||'Menu test did not finish');console.log(result);
}finally{unlinkSync(page)}
