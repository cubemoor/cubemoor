import * as THREE from 'three';
import { I, hoeTier, toolInfo } from './items';

// CubeMoor meshes are centred and one unit wide. Model offsets use sixteenths.
// Keep model display orientation separate from the animated camera/arm frame.
const rad = Math.PI / 180;
const frame = new THREE.Quaternion();
const angles = new THREE.Euler();
const offset = new THREE.Vector3();
const local = new THREE.Quaternion();
const correction = new THREE.Quaternion();
const axisY = new THREE.Vector3(0,1,0);
function rotation(q:THREE.Quaternion,x:number,y:number,z:number) {
  return q.setFromEuler(angles.set(x*rad,y*rad,z*rad,'XYZ'));
}
export function cameraItem(mesh:THREE.Object3D,sprite:boolean,aspect:number,progress:number,equip:number,
  motion:THREE.Vector3, draw:number, sip:number, food:number) {
  const p=Math.min(1,Math.max(0,progress)), phase=Math.PI*Math.sqrt(p);
  const hit=Math.sin(phase), follow=Math.sin(p*p*Math.PI), push=Math.sin(p*Math.PI);
  const narrow=Math.min(1,aspect/1.48);
  // Move the whole camera-space rig inward on portrait screens. Counter-rotate
  // a little on narrow screens so the edge-on sprite retains a visible face.
  rotation(frame,0,45-20*follow,0);
  frame.multiply(rotation(correction,-74*hit,0,-18*hit)).multiply(correction.setFromAxisAngle(axisY,-45*rad));
  if(sprite && narrow<1) frame.multiply(correction.setFromAxisAngle(axisY,-13*(1-narrow)*rad));
  if(draw) frame.multiply(rotation(correction,-8*draw, -32*draw, -23*draw));
  if(sip || food) frame.multiply(rotation(correction,12*food+24*sip,-24*(sip+food),-10*sip));
  const fit=0.65+0.35*narrow;
  mesh.position.set((0.50-0.36*hit)*narrow, -0.47+0.18*Math.sin(2*phase)-0.75*(1-equip),-0.82-0.20*push);
  mesh.position.add(motion);
  if(sprite){
    offset.set(1.13,3.2,1.13).multiplyScalar(fit/16).applyQuaternion(frame);
    mesh.position.add(offset);
    rotation(local,0,-90,25);
    // CubeMoor extrudes icons facing +Z, which is already towards the camera:
    // keep the front face so the held tool is not mirrored (the axe head was on the wrong side).
  } else rotation(local,0,45,0);
  mesh.quaternion.copy(frame).multiply(local);
  mesh.scale.setScalar((sprite?0.68:0.4)*fit);
}

export function avatarItem(mesh:THREE.Object3D,id:number,sprite:boolean) {
  // Convert the item's display frame to a hanging arm facing +Z, in model pixels.
  rotation(frame,90,0,0);
  let scale:number;
  if(!sprite){
    offset.set(0,2.5,0); rotation(local,75,45,0); scale=0.375;
  } else if(id===I.BOW){
    offset.set(-1,-2,2.5); rotation(local,-80,260,-40); scale=0.9;
  } else if(toolInfo(id)||hoeTier(id)>=0||id===I.STICK){
    offset.set(0,4,0.5); rotation(local,0,-90,55); scale=0.85;
  } else {
    offset.set(0,3,1); rotation(local,0,0,0); scale=0.55;
  }
  mesh.position.copy(offset).applyQuaternion(frame);
  mesh.quaternion.copy(frame).multiply(local);
  mesh.scale.setScalar(16*scale);
}
