const fs=require('fs'),assert=require('node:assert/strict');const canvas={fillRect(){},drawImage(){},getImageData(){return this.createImageData(32,32)},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}};const elems={};global.document={getElementById:k=>elems[k]??={style:{},getContext:()=>canvas},createElement:()=>({getContext:()=>canvas}),querySelectorAll:()=>[]};Object.assign(global,{window:global,self:global,parent:global,innerWidth:960,innerHeight:540,requestAnimationFrame(){}});
let code=fs.readFileSync('public/signal.html','utf8').split('<script>')[1].split('</script>')[0];eval(code.replace(/\}\)\(\);\s*$/,`start(true);console.log('props',props.size,'doors',doors.size,'links',stairs.size/2);
for(let [k,v] of stairs){assert.equal(id(stairs.get(id(v))),k);assert(!walls.has(k));}
for(let o of routes)assert(!solid(id(o),true),JSON.stringify(o));
for(let f=0;f<9;f++){
 for(let o of doors.values())o.open=true;
 let all=[];for(let i=f*285;i<(f+1)*285;i++)if(!solid(i))all.push(i);
 let seen=new Set([all[0]]);for(let i of seen)for(let j of [i-1,i+1,i-19,i+19]){let a=cell(i),b=cell(j);if(all.includes(j)&&(f!==3||edge(a.x,a.z,b.x,b.z)))seen.add(j)}
 assert.equal(seen.size,all.length);console.log(f,seen.size,all.length,all.filter(i=>!seen.has(i)).map(cell).slice(0,3));
 for(const o of props.values())if(o.f===f&&labels[o.type]){let ok=false;for(let k of seen){player=cell(k);angle=Math.atan2(o.z-player.z,o.x-player.x);if(target()===o){ok=true;break}}assert(ok,JSON.stringify(o))}
}
for(const o of doors.values())o.open=false;
function walkTo(t){let o=[...props.values()].find(p=>p.f===player.f&&p.type===t);assert(o,\`\${player.f} \${t}\`);let start=id(player),q=[start],prev=new Map([[start,null]]),end;
 for(let k of q){let a=cell(k);if(dist(a,o)<=1.01){end=k;break}for(let n of [k-1,k+1,k-19,k+19]){let b=cell(n);if(prev.has(n)||solid(n)&&!doors.has(n)||a.f===3&&!edge(a.x,a.z,b.x,b.z))continue;prev.set(n,k);q.push(n)}}assert(end,'no path '+t);let route=[];for(let k=end;k!==start;k=prev.get(k))route.unshift(k);
 function faceTo(b){angle=Math.atan2(b.z-player.z,b.x-player.x)}
 for(let k of [start,...route]){let b=cell(k);faceTo(b);if(doors.has(k)&&!doors.get(k).open){assert.equal(target()?.type,'door');action()}
 keys.KeyW=true;for(let j=0;j<30&&dist(b,player)>.001;j++){faceTo(b);tick(Math.min(.04,dist(b,player)/2.25))}keys.KeyW=false;assert(dist(b,player)<.01,\`stuck \${k} \${t}\`)}
 faceTo(o);assert(target()===o,\`\${t} instead \${target()?.type}\`);action();assert(!solid(id(player)));hud()}
for(const seq of [['home','down','fuse','panel','gate16','battery','wrench','gate14r','fuel','gate14','car'],['home','down','fuse','panel','up','up','crank','gate0','lens','gate12','balcony','home','clock','gate10r','scope','gate10','safe','foyer','exit'],['home','gate2','handle','well','gate4','gate6r','fuse','panel','gate6','pump','sluice']]){start(true);for(const t of seq)walkTo(t);assert(!game);console.log($('title').textContent,clock)}
start(false);for(let a of routes)for(let b of routes){let pos=a;for(let j=0;j<170&&id(pos)!==id(b);j++)pos=path(pos,b);assert.equal(id(pos),id(b))}console.log('patrol paths OK');
for(let [f,x,z,a] of [[3,7.95,11.15,-1.62],[4,13.5,3.5,-.5],[5,14.5,7.5,-1.27],[6,3.5,11.5,-2.7],[7,9.5,8.5,-1.57],[1,3.5,4.5,-1.58],[2,3.5,4.5,-1.7],[0,3.5,4.5,-1.65]]){player={x,z,f};angle=a;pitch=-.1;draw();showMap=true;hud();assert(depth.some(v=>v>0));}
start(false);state.lens=true;for(let i=1;i<=3;i++){enemy={...player};tick(.02);assert(state.lens);assert.equal(night,Math.min(3,i+1))}assert(!game);start(false);player=pt(1,3,1);angle=Math.PI/2;enemy=pt(9,7,0);action();assert(hidden);action();assert(!hidden);distract();assert(noise);pause();assert(paused);start(false,true);assert(game);console.log('capture, hiding, coin and pause OK');
const sounds=new Set();global.Audio=class{constructor(src){assert(fs.existsSync('public/'+src),src);sounds.add(src)}play(){return Promise.resolve()}pause(){}};
start(false);for(let f=0;f<9;f++)for(let j=0;j<6;j++)foot({f},.4);for(let name of laugh)say(name,true);for(let name of ['grannys-dialogues','i-see-you','breed','sound-effects','player'])clip(name,.4);
pause();assert(sounds.has('house-audio/1-06-main-menu-theme.mp3'));const played=[];global.Audio=class{constructor(src){this.src=src;assert(fs.existsSync('public/'+src))}play(){played.push(this.src);return Promise.resolve()}pause(){this.onpause?.()}};
const playedNotes=[];audio={resume(){},currentTime:0,createGain(){return {gain:{exponentialRampToValueAtTime(){}},connect(){}}},createOscillator(){return {frequency:{exponentialRampToValueAtTime(){}},connect(){},start(){playedNotes.push(this.frequency.value)},stop(){}}}};
for(const team of [false,true])for(const kind of ['exit','sluice','car','lost']){
 start(false);if(team)net={playing:true,slot:1};say('smeh-4',true);clip('breed',.1);played.length=playedNotes.length=0;
 ending(kind);assert.equal($('title').textContent,kind==='lost'?'GAME OVER':'YOU WIN');assert(!$('endingArt').hidden);assert.equal(activeClips.size,0);assert.equal(game,false);
 cue(outcome.at-1);assert.equal(played.length,0);assert.equal(playedNotes.length,0);
 const ts=outcome.at;for(let j=0;j<40;j++)cue(ts+j*160);
 if(kind==='lost'){assert.deepEqual(played,['house-audio/smeh-babki.mp3']);assert.equal(playedNotes.length,0)}else{assert.deepEqual(played,[]);assert.equal(playedNotes.length,8)}
 net=null;start(true);assert(!outcome);assert.equal($('menu').className,'');assert.equal(activeClips.size,1)
}
$('sound').onclick();played.length=0;ending('lost');cue(outcome.at+200);assert.equal(played.length,0);$('sound').onclick();console.log('Финалы, время звуков, сброс, тишина: ОК');
assert.equal([...sounds].filter(n=>n.startsWith('house-audio/')).length,12);console.log('audio and final screens OK');
`+'\n})();'));
