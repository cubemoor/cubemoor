// Limit backing-store area without changing CSS dimensions or the camera aspect.
export function pixelScale(w:number,h:number,scale:number,limit:number,budget:number){
  const desired=Number.isFinite(scale)?Math.max(.3,scale):1;
  return Math.min(desired,limit/Math.max(w,h,1),Math.sqrt(budget/Math.max(1,w*h)));
}
export function networkDelay(gap:number,jitter:number){
  return Math.max(85,Math.min(1200,gap*1.1+Math.min(150,jitter*1.6)+12));
}
export function positionGap(direct:number,congested:boolean){
  return congested ? .2 : direct>0 && direct<=4 ? 1/15 : .1;
}
