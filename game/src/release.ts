export const VERSION='1.3.2';
const valid=/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/;
export function newer(next:string, current=VERSION){
  if(!valid.test(next))return false;
  const a=next.split('.').map(Number), b=current.split('.').map(Number);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false;
}
export const BUILD=2026121901;
function cleanNotes(raw:unknown){
  if(!Array.isArray(raw)||!raw.every(n=>typeof n==='string'))throw Error('format');
  return (raw as string[]).slice(0,12).map(n=>n.slice(0,280));
}
export function parseRelease(data:unknown){
  const d=data as {version:string;build?:number;notes:unknown;notesEn?:unknown};
  if(!d||typeof d.version!=='string'||!valid.test(d.version))throw Error('format');
  const build=d.build===undefined?0:d.build;
  if(!Number.isSafeInteger(build)||build<0)throw Error('build');
  return {version:d.version,build,notes:cleanNotes(d.notes),notesEn:d.notesEn===undefined?[]:cleanNotes(d.notesEn)};
}
export type Release=ReturnType<typeof parseRelease>;
export function compareRelease(d:Pick<Release,'version'|'build'>){
  if(newer(d.version))return 1;
  if(d.version!==VERSION)return -1;
  return Math.sign(d.build-BUILD);
}
export function matchesPage(d:Release,version:string,build:string){
  return compareRelease(d)>0&&version===d.version&&String(d.build)===build;
}
