export function createMap(){const F=Math.floor,clamp=(x,l,h)=>Math.max(l,Math.min(x,h));
const pt=(x,z,f)=>({x:x+.5,z:z+.5,f}),id=o=>F(o.x)+19*F(o.z)+285*o.f,cell=i=>pt(i%19,F(i/19)%15,F(i/285)),dist=(a,b)=>a.f===b.f?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
const names=[['Котельная','Архив','Электрощитовая','Погреб','Спуск','Мастерская'],['Кухня','Парадная лестница','Часовой зал','Столовая','Прихожая','Кабинет'],['Спальня','Галерея','Детская','Гардероб','Библиотека','Гостевая']];
const place=o=>o.f>=4?zones[o.f-4][(o.z>=8?3:0)+(o.x<6?0:o.x<12?1:2)]:o.f===3?(hallHeight(o.x,o.z)>3?'Верхняя галерея':'Большой холл'):F(o.z)===7?'Коридор':names[o.f][(o.z>=8?3:0)+(o.x<6?0:o.x<12?1:2)];
const walls=new Set(),doors=new Map(),props=new Map(),stairs=new Map(),lamps=[];
function put(f,x,z,type){let o={...pt(x,z,f),type};props.set(id(o),o);return o}
for(let f=0;f<3;f++){
 for(let x=0;x<19;x++)for(let z=0;z<15;z++){
 let k=id(pt(x,z,f));if(!x||!z||x===18||z===14)walls.add(k);
 else if((z===6||z===8)&&[3,9,15].includes(x))doors.set(k,{...pt(x,z,f),open:false,type:'door'});
 else if(z===6||z===8||((x===6||x===12)&&z!==7&&z!==3&&z!==11))walls.add(k)}
 for(let x of [2,8,14])for(let z of [2,10])lamps.push(pt(x,z,f));
 for(let [x,z,t] of [[1,4,'wardrobe'],[16,9,'wardrobe'],[7,9,'wardrobe'],[5,10,'shelf'],[13,4,'shelf'],[11,4,'shelf'],[1,9,'chest'],[16,5,'chest'],[4,4,'chair'],[14,10,'chair'],[2,11,'table'],[15,11,'table']])put(f,x,z,t)
}
for(let [f,x,z,t] of [[2,1,1,'bed'],[2,4,1,'crank'],[2,14,1,'bed'],[2,16,2,'chair'],[2,8,13,'shelf'],[2,10,13,'shelf'],[2,16,13,'bed'],[2,1,12,'wardrobe'],[1,15,1,'clock'],[1,16,12,'safe'],[1,2,1,'stove'],[1,4,1,'chest'],[1,4,12,'chair'],[1,1,11,'chair'],[1,7,12,'chair'],[0,2,1,'boiler'],[0,4,2,'boiler'],[0,15,1,'panel'],[0,16,12,'fuse'],[0,2,13,'chest'],[0,8,1,'shelf'],[0,10,1,'shelf']])put(f,x,z,t);
for(const [f,x,z] of [[0,10,12],[1,8,2]]){let a=put(f,x,z,'up'),b=put(f+1,x,z,'down');stairs.set(id(a),b);stairs.set(id(b),a)}
// West wing: one continuous mesh for the floor, steps, landing and gallery.
const exit=put(3,4,8,'exit');
const hallHeight=(x,z)=>x>=12?3.2:x>=10?clamp((z-5)*3.2/6,0,3.2):0;
function edge(x,z,X,Z){return Math.abs(hallHeight(x,z)-hallHeight(X,Z))<.65&&!(Math.min(x,X)<10&&Math.max(x,X)>=10&&Math.max(z,Z)>5)}
for(let x=0;x<19;x++)for(let z=0;z<15;z++)if(x<5||x>=15||z<4||z>=14||(x>=12&&z<5))walls.add(id(pt(x,z,3)));
function link(a,b){stairs.set(id(a),b);stairs.set(id(b),a)}
link(put(3,7,4,'home'),put(1,9,13,'foyer'));link(put(3,14,12,'upper'),put(2,9,13,'balcony'));
put(3,5,12,'wardrobe');put(3,5,5,'chest');put(3,8,13,'table');put(3,13,6,'chair');put(3,14,7,'shelf');
// Each wing has its own topology. # masonry, + hinged door, . path.
const areas=['Подвал','1 этаж','2 этаж','Западное крыло','Чердак','Двор','Подземелье','Зимний сад'];
const zones=[['Сушильня','Стропила','Оптика','Кладовая','Мансарда','Комната кукол'],['Сарай','Старая яблоня','Колодец','Крыльцо','Садовая дорожка','Погребной люк'],['Водосброс','Коллектор','Цистерны','Насосная','Технический ход','Дренаж'],['Питомник','Фонтан','Купол','Теплица','Вестибюль','Звёздная комната']];
const plans=[[
'###################',
'#.....#.....#.....#',
'#.....#...........#',
'#.....#.....#.....#',
'###.+.#..#..###+###',
'#........#........#',
'#..####..#..####..#',
'#.....#.....#.....#',
'####+####.####+####',
'#.....#.....#.....#',
'#...........#.....#',
'#.....#...........#',
'#.....#.....#.....#',
'#.....#.....#.....#',
'###################'],[
'###################',
'#.....#...........#',
'#.....#...........#',
'#.....#...........#',
'#.....#....###....#',
'###+###......#....#',
'#............#....#',
'#..####...........#',
'#.....#..###...##.#',
'#.....#....#......#',
'#..#.......#......#',
'#..####...........#',
'#.................#',
'#.................#',
'###################'],[
'###################',
'#.....#...........#',
'#.....#..#######..#',
'#.....#..#.....#..#',
'###+###..#.....#..#',
'#........###+###..#',
'#..####...........#',
'#.....#######..#..#',
'###+###.....#..#..#',
'#.....#.....#..#..#',
'#.....###+###..#..#',
'#..............#..#',
'#.....#######.....#',
'#.....#...........#',
'###################'],[
'###################',
'#.....#.....#.....#',
'#.................#',
'#.....#.....#.....#',
'#.###.#.....#.###.#',
'#.....#.....#.....#',
'#.....#.....#.....#',
'###+###.....###+###',
'#.....#.....#.....#',
'#.....###+###.....#',
'#.................#',
'#.###.#.....#.###.#',
'#.....#.....#.....#',
'#.....#.....#.....#',
'###################']];
plans.forEach((rows,i)=>rows.forEach((row,z)=>{
 if(row.length!==19||rows.length!==15)throw Error('Размер секции '+i+':'+z);
 [...row].forEach((ch,x)=>{const p=pt(x,z,i+4);if(ch==='#')walls.add(id(p));if(ch==='+')doors.set(id(p),{...p,open:false,type:'door'})})
}));
const gateNames={};
function gate(a,b,from,to){const n='gate'+Object.keys(gateNames).length;gateNames[n]=from;gateNames[n+'r']=to;link(put(...a,n),put(...b,n+'r'))}
gate([2,15,12],[4,9,12],'На чердак','В гостевую (2)');
gate([1,2,4],[5,2,12],'Во двор','На кухню (1)');
gate([5,15,11],[6,16,11],'В дренаж','К погребному люку');
gate([0,3,12],[6,3,12],'За стену погреба','В погреб');
gate([5,9,1],[7,9,12],'В зимний сад','Во двор');
gate([7,2,5],[1,13,2],'В часовой зал','В зимний сад');
gate([4,2,2],[2,3,12],'В гардероб','За стену на чердак');
function decorate(f,items){for(let [x,z,t] of items){let k=id(pt(x,z,f));if(walls.has(k)||props.has(k)||doors.has(k))throw Error([f,x,z,t].join(':'));put(f,x,z,t)}}
decorate(4,[[1,1,'chest'],[4,2,'wardrobe'],[8,1,'crate'],[10,3,'crate'],[15,2,'lens'],[17,1,'shelf'],[2,10,'crate'],[3,10,'crate'],[1,12,'crate'],[7,12,'chair'],[11,10,'table'],[14,12,'bed'],[16,12,'doll'],[16,9,'wardrobe'],[5,7,'chest']]);
decorate(5,[[1,1,'wardrobe'],[4,2,'handle'],[1,3,'crate'],[8,3,'tree'],[15,3,'well'],[17,6,'tree'],[5,9,'tree'],[8,10,'bench'],[13,9,'bush'],[2,8,'bush'],[5,13,'bush'],[12,13,'tree'],[16,12,'crate'],[10,5,'bush']]);
decorate(6,[[2,1,'sluice'],[5,2,'crate'],[12,3,'boiler'],[14,4,'boiler'],[17,8,'crate'],[1,10,'pump'],[4,9,'boiler'],[10,9,'chest'],[8,9,'wardrobe'],[7,13,'crate'],[8,13,'crate']]);
decorate(7,[[2,2,'plant'],[4,3,'plant'],[8,4,'plant'],[9,5,'pool'],[10,4,'plant'],[13,3,'bench'],[15,2,'plant'],[16,6,'bush'],[2,9,'bush'],[4,10,'plant'],[2,12,'chest'],[7,12,'plant'],[11,12,'plant'],[15,12,'scope'],[16,10,'table'],[13,9,'chair']]);
// Break the old mirrored corridor layout; keep the north and south loops.
for(const [f,x,z] of [[0,6,3],[1,12,11],[2,12,3],[0,12,11],[2,6,11]])walls.add(id(pt(x,z,f)));
for(const [f,x,z] of [[0,6,2],[1,12,10],[2,12,5],[0,12,9],[2,6,12]])walls.delete(id(pt(x,z,f)));
decorate(0,[[1,1,'crate'],[5,12,'crate'],[13,12,'crate'],[11,1,'crate']]);
decorate(1,[[3,11,'table'],[4,11,'table'],[1,1,'sink'],[5,1,'sink'],[11,13,'plant'],[17,9,'shelf'],[17,2,'bench']]);
decorate(2,[[16,1,'doll'],[1,2,'bed'],[7,1,'plant'],[8,11,'shelf'],[17,13,'table']]);
for(const f of [4,6,7])for(const x of [3,9,15])for(const z of [2,10])if(!walls.has(id(pt(x,z,f))))lamps.push(pt(x,z,f));

areas.push('Гараж');zones.push(['Склад деталей','Ремонтная яма','Слесарная','Кладовка','Выезд','Раздевалка']);
for(let x=0;x<19;x++)for(let z=0;z<15;z++){
 const p=pt(x,z,8),k=id(p);
 if(z===7&&[3,15].includes(x))doors.set(k,{...p,open:false,type:'door'});
 else if(!x||!z||x===18||z===14||z===7&&(x<=5||x>=13)||[5,13].includes(x)&&![3,10].includes(z))walls.add(k)
}
gate([5,16,2],[8,9,12],'В гараж','К колодцу');gate([0,13,10],[8,16,12],'В гараж','В мастерскую');
decorate(8,[[2,2,'battery'],[1,4,'crate'],[2,4,'crate'],[4,5,'shelf'],[15,1,'table'],[16,3,'wrench'],[17,6,'boiler'],[15,11,'wardrobe'],[2,11,'wardrobe'],[3,12,'crate'],[9,5,'car'],[9,4,'hood'],[9,6,'boot'],[7,2,'crate'],[11,2,'crate']]);
decorate(5,[[4,4,'fuel']]);
for(let x of [3,9,15])for(let z of [4,11])lamps.push(pt(x,z,8));
const solid=(k,ai=false)=>walls.has(k)||(props.has(k)&&(!stairs.has(k)||(!ai&&gateNames[props.get(k).type])))||(!ai&&doors.has(k)&&!doors.get(k).open);
const routes=[pt(7,5,3),pt(13,12,3),pt(9,7,1),pt(3,3,2),pt(15,3,2),pt(14,11,1),pt(3,3,1),pt(15,3,0),pt(3,11,0),pt(3,5,6),pt(16,10,6),pt(9,7,5),pt(15,10,7),pt(9,10,4),pt(15,3,4),pt(10,9,8),pt(3,3,8)];
function path(a,b){let end=id(a),q=[id(b)],seen=new Set(q);if(end===q[0])return b;for(let k of q){let list=[k-1,k+1,k-19,k+19];if(stairs.has(k))list.push(id(stairs.get(k)));for(let n of list){let A=cell(k),B=cell(n);if(A.f===3&&B.f===3&&!edge(A.x,A.z,B.x,B.z))continue;if(n===end)return cell(k);if(!seen.has(n)&&!solid(n,true)){seen.add(n);q.push(n)}}}return a}
function sight(a,b){if(a.f!==b.f)return false;let n=Math.ceil(dist(a,b)*12);for(let i=1;i<n;i++){let k=id({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n,f:a.f});if(k!==id(b)&&solid(k))return false}return true}
return {id,pt,dist,solid,props,doors,path,sight,edge,routes,hallHeight}}
