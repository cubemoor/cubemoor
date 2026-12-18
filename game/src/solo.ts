export type Slot='survival'|'creative';
export const legacyKey='betacraft.save.v2';
export const slotKey=(slot:Slot)=>`${legacyKey}.${slot}`;
export function readSlot(store:Pick<Storage,'getItem'>,slot:Slot){
  const own=store.getItem(slotKey(slot));
  const raw=own??store.getItem(legacyKey);
  if(raw===null)return null;
  const data=JSON.parse(raw);
  if(own===null&&(data?.mode??'survival')!==slot)return null;
  const p=data?.p;
  if(!p||![p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite)||typeof data.seed!=='string'||(data.mode!=null&&data.mode!=='survival'&&data.mode!=='creative'))throw Error('Invalid world');
  return data;
}
export function soloFlight(p:{flying:boolean;vy:number;vx:number;vz:number;cancelJump():void}){
  p.cancelJump();p.flying=!p.flying;p.vy=0;
  if(p.flying){p.vx*=.4;p.vz*=.4;}
  return p.flying;
}
export function soloClock(dt:number,paused:boolean){return paused?0:dt;}
export function lowSupply(food:number,air:number,underwater:boolean){
  return underwater&&air<=5?'air':food<=6?'food':'';
}
