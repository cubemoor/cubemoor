export function mismatch(registering:boolean,pass:string,repeat:string){return registering&&pass!==repeat;}
export function strength(p:string){
 if(!p)return 0;
 if(p.length<6)return 1;
 let score=1;
 if(p.length>=9)score++;
 if(/[a-zа-яё]/i.test(p)&&/\d/.test(p))score++;
 if(p.length>=12&&(/[^a-zа-яё0-9]/i.test(p)||(/[A-ZА-ЯЁ]/.test(p)&&/[a-zа-яё]/.test(p))))score++;
 return score;
}
export function menuLimit(cap:number,menu:boolean,overlay:boolean){
 if(!menu)return cap;
 return Math.min(cap>0?cap:60,overlay?15:30);
}
