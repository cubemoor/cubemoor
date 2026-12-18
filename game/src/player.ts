import { SOLID, SOLIDH, isLava, isWater } from './blocks';
import type { World } from './world';

export const HW = 0.3; // half width
export const HEIGHT = 1.8;
export const EYE = 1.62;

export interface Input {
  forward: number; // -1..1
  strafe: number;
  jump: boolean;
  sneak: boolean;
  sprint: boolean;
  autoJump?: boolean;
}

export class Player {
  x = 0; y = 80; z = 0;
  vx = 0; vy = 0; vz = 0;
  yaw = 0; pitch = 0;
  onGround = false;
  flying = false;
  /** 1.0.7: developer cheat menu - speed multiplier */
  speedMul = 1;
  /** 1.0.8 Pumpkin Night: a dash / leap moves at (dashVX, dashVZ) for dashT seconds */
  dashT = 0; dashVX = 0; dashVZ = 0;
  inWater = false;
  inLava = false;
  headInWater = false;
  sprinting = false;
  private grace=0;
  private jumpUntil=0;
  queueJump(){this.jumpUntil=performance.now()+115}
  cancelJump(){this.jumpUntil=0;this.grace=0}


  constructor(private world: World) {}

  private collides(x: number, y: number, z: number): boolean {
    const w = this.world;
    const x0 = Math.floor(x - HW), x1 = Math.floor(x + HW);
    const y0 = Math.floor(y), y1 = Math.floor(y + HEIGHT);
    const z0 = Math.floor(z - HW), z1 = Math.floor(z + HW);
    for (let yy = y0; yy <= y1; yy++)
      for (let zz = z0; zz <= z1; zz++)
        for (let xx = x0; xx <= x1; xx++) {
          const b = w.getBlock(xx, yy, zz);
          if (b < 0) return true;
          if (SOLID[b] && (SOLIDH[b] >= 1 || y < yy + SOLIDH[b] - 1e-6)) return true;
        }
    return false;
  }

  /** top of the highest low block (bed, farmland) under the feet, used when landing */
  private landY(x: number, ny: number, z: number): number {
    const w = this.world;
    const yy = Math.floor(ny);
    let top = 0;
    for (let zz = Math.floor(z - HW); zz <= Math.floor(z + HW); zz++)
      for (let xx = Math.floor(x - HW); xx <= Math.floor(x + HW); xx++) {
        const b = w.getBlock(xx, yy, zz);
        if (b < 0 || SOLID[b]) top = Math.max(top, b < 0 ? 1 : SOLIDH[b]);
      }
    return yy + (top || 1);
  }

  /** walk up onto a low block (up to 0.6 high) instead of being stopped by it */
  private tryStep(nx: number, nz: number): boolean {
    if (!this.onGround || this.flying) return false;
    const w = this.world;
    const yy = Math.floor(this.y + 1e-4);
    let top = 0;
    for (let zz = Math.floor(nz - HW); zz <= Math.floor(nz + HW); zz++)
      for (let xx = Math.floor(nx - HW); xx <= Math.floor(nx + HW); xx++) {
        const b = w.getBlock(xx, yy, zz);
        if (b < 0) return false;
        if (SOLID[b]) { if (SOLIDH[b] >= 1) return false; top = Math.max(top, yy + SOLIDH[b]); }
      }
    if (top <= this.y + 1e-4 || top - this.y > 0.6) return false;
    const ty = top + 1e-4;
    if (this.collides(nx, ty, nz)) return false;
    this.y = ty;
    return true;
  }

  teleport(x: number, y: number, z: number) {
    this.cancelJump();this.onGround=false;
    this.x = x; this.y = y; this.z = z;
    this.vx = this.vy = this.vz = 0;
  }

  update(dt: number, inp: Input) {
    if(!(dt>0))return;
    dt=Math.min(.1,dt);
    const count=Math.ceil(dt*90);
    for(let i=0;i<count;i++)this.step(dt/count,inp);
  }

  private step(dt:number,inp:Input){
    const w = this.world;
    const feet = w.getBlock(Math.floor(this.x), Math.floor(this.y + 0.1), Math.floor(this.z));
    const head = w.getBlock(Math.floor(this.x), Math.floor(this.y + EYE), Math.floor(this.z));
    this.inLava = isLava(feet) || isLava(w.getBlock(Math.floor(this.x), Math.floor(this.y + 0.9), Math.floor(this.z)));
    this.inWater = isWater(feet) || this.inLava;
    this.headInWater = isWater(head);

    this.sprinting = inp.sprint && inp.forward > 0 && !inp.sneak;
    let speed = this.flying ? (inp.sprint ? 20 : 11) : this.sprinting ? 5.7 : inp.sneak ? 1.7 : 4.3;
    speed *= this.speedMul;
    if (this.inWater && !this.flying) speed *= this.inLava ? 0.35 : 0.55;

    // wish direction
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = -sin * inp.forward + cos * inp.strafe;
    let wz = -cos * inp.forward - sin * inp.strafe;
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }
    const tvx = wx * speed, tvz = wz * speed;
    const braking=len<.001 || this.vx*wx+this.vz*wz<0;
    const accel=this.flying ? 12 : this.inWater ? 6 : this.onGround ? (braking?26:18) : (len<.001?1.65:4.5);
    const k = 1 - Math.exp(-accel * dt);
    this.vx += (tvx - this.vx) * k;
    this.vz += (tvz - this.vz) * k;
    if(this.onGround&&len<.001&&Math.hypot(this.vx,this.vz)<.018)this.vx=this.vz=0;
    if(this.flying||this.inWater)this.cancelJump();
    else this.grace=this.onGround ? .075 : Math.max(0,this.grace-dt);
    if (this.dashT > 0) { this.dashT -= dt; this.vx = this.dashVX; this.vz = this.dashVZ; }

    if (this.flying) {
      const tvy = (inp.jump ? 1 : 0) * speed * 0.8 - (inp.sneak ? 1 : 0) * speed * 0.8;
      this.vy += (tvy - this.vy) * (1 - Math.exp(-10 * dt));
    } else if (this.inWater) {
      this.vy -= 8 * dt;
      if (inp.jump) this.vy += 22 * dt;
      this.vy *= Math.exp(-2.2 * dt);
      if (inp.sneak) this.vy -= 10 * dt;
    } else {
      this.vy -= 27 * dt;
      if (this.vy < -50) this.vy = -50;
      if ((inp.jump || this.jumpUntil>performance.now()) && this.grace>0) {
        this.cancelJump();this.vy = 8.18;
        this.onGround = false;
      }
    }

    // sub-stepped axis-separated collision
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(this.vx), Math.abs(this.vy), Math.abs(this.vz)) * dt) / 0.25));
    const sdt = dt / steps;
    let grounded = false;
    let hit = false;
    // sneaking on the ground: don't walk off edges (Minecraft)
    const edgeGuard = inp.sneak && this.onGround && !this.flying && !this.inWater && this.vy <= 0;
    for (let s = 0; s < steps; s++) {
      // X
      let nx = this.x + this.vx * sdt;
      if (edgeGuard && nx !== this.x && !this.collides(nx, this.y - 1, this.z)) { nx = this.x; this.vx = 0; }
      if (this.collides(nx, this.y, this.z) && !this.tryStep(nx, this.z)) {
        // try step-up (0.6 blocks like beta autojump-free "step" is not in beta; keep simple)
        nx = this.vx > 0 ? Math.floor(this.x + HW + 1e-6) + 1 - HW - 1e-4 : Math.floor(this.x - HW - 1e-6) + HW + 1e-4;
        if (this.collides(nx, this.y, this.z)) nx = this.x;
        this.vx = 0; hit = true;
      }
      this.x = nx;
      // Z
      let nz = this.z + this.vz * sdt;
      if (edgeGuard && nz !== this.z && !this.collides(this.x, this.y - 1, nz)) { nz = this.z; this.vz = 0; }
      if (this.collides(this.x, this.y, nz) && !this.tryStep(this.x, nz)) {
        nz = this.vz > 0 ? Math.floor(this.z + HW + 1e-6) + 1 - HW - 1e-4 : Math.floor(this.z - HW - 1e-6) + HW + 1e-4;
        if (this.collides(this.x, this.y, nz)) nz = this.z;
        this.vz = 0; hit = true;
      }
      this.z = nz;
      // Y
      let ny = this.y + this.vy * sdt;
      if (this.collides(this.x, ny, this.z)) {
        if (this.vy < 0) {
          ny = this.landY(this.x, ny, this.z);
          grounded = true;
        } else {
          ny = Math.floor(ny + HEIGHT) - HEIGHT - 1e-4;
        }
        if (this.collides(this.x, ny, this.z)) ny = this.y;
        this.vy = 0;
      }
      this.y = ny;
    }
    this.onGround = grounded;
    if (inp.autoJump && hit && grounded && !this.flying && !this.inWater && !inp.sneak && len > 0.2) {
      // walking into a one-block ledge: hop up (touch controls)
      const l2 = Math.hypot(wx, wz) || 1;
      const px = this.x + (wx / l2) * 0.45, pz = this.z + (wz / l2) * 0.45;
      if (!this.collides(px, this.y + 1.1, pz) && !this.collides(this.x,this.y+1.1,this.z)) { this.cancelJump(); this.vy = 8.18; this.onGround = false; }
    }
    if (grounded && this.flying) this.flying = false;
    if (this.y < -30) { const top = w.columnTop(Math.floor(this.x), Math.floor(this.z)); this.teleport(this.x, top > 0 ? top + 1.3 : 100, this.z); } // 1.1.1: back on the ground, not 130 blocks up (that fall killed)
  }

  /** would the player's box overlap the given block cell? */
  overlapsBlock(bx: number, by: number, bz: number): boolean {
    return (
      this.x + HW > bx && this.x - HW < bx + 1 &&
      this.y + HEIGHT > by && this.y < by + 1 &&
      this.z + HW > bz && this.z - HW < bz + 1
    );
  }
}
