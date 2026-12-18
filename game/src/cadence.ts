import quickselect from './vendor/quickselect.js';
// Keep arrival order in the ring. Only the scratch copy is partitioned.
export class Cadence {
  private ring:number[]=[];
  private scratch:number[]=[];
  private cursor=0;
  private floor=0;
  reset(){this.ring.length=0;this.cursor=this.floor=0}
  observe(ms:number){
    if(!Number.isFinite(ms)||ms<4)return;
    if(ms>=1300){this.reset();return}
    this.ring[this.cursor]=ms;
    this.cursor=(this.cursor+1)%24;
    const n=this.ring.length;
    if(n<10||this.cursor%3!==0)return;
    for(let i=0;i<n;i++)this.scratch[i]=this.ring[i];
    this.scratch.length=n;
    const k=Math.ceil(.9*n)-1;
    quickselect(this.scratch,k);
    const target=Math.min(500,this.scratch[k]+8);
    this.floor+=(target-this.floor)*(target>this.floor ? .65 : .22);
  }
  delay(base:number){return Math.max(base,Math.min(base+95,this.floor))}
}
