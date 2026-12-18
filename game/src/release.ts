export const VERSION='1.3.2';
const valid=/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/;
export function newer(next:string, current=VERSION){
  if(!valid.test(next))return false;
  const a=next.split('.').map(Number), b=current.split('.').map(Number);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false;
}
export function parseRelease(data:unknown){
  const d=data as {version:string;notes:string[]};
  if(!d||typeof d.version!=='string'||!valid.test(d.version)||!Array.isArray(d.notes)||!d.notes.every(n=>typeof n==='string'))throw Error('format');
  return {version:d.version,notes:d.notes.slice(0,10).map(n=>n.slice(0,280))};
}
