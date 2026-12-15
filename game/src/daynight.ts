import { t } from './i18n';
import * as THREE from 'three';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function pixelTexture(draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 16;
  const g = cv.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** 24000-tick Minecraft-style day: 0 = morning, 6000 noon, 12000 sunset, 18000 midnight. */
export class DayNight {
  /** fraction of the day, 0..1 */
  t = 1000 / 24000;
  daylight = 1;
  elev = 1;
  readonly sky = new THREE.Color();
  readonly bright = new THREE.Color(1, 1, 1);
  private sun: THREE.Mesh;
  readonly moon: THREE.Mesh;
  private stars: THREE.Points;
  private starMat: THREE.PointsMaterial;
  static readonly DAY_SECONDS = 1200; // 20 real minutes, same as the original

  private static DAY = new THREE.Color(0.6, 0.77, 1.0);
  private static NIGHT = new THREE.Color(0.02, 0.03, 0.09);
  private static DUSK = new THREE.Color(1.0, 0.5, 0.22);
  private static NIGHT_LIGHT = new THREE.Color(0.3, 0.33, 0.56);
  private static HW_NIGHT = new THREE.Color(0.12, 0.03, 0.17);
  /** 1.0.8: Halloween - a purple night sky and a big orange moon */
  hw = false;
  private moonMat!: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    const sunTex = pixelTexture((g) => {
      g.fillStyle = '#ffe36b'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#fff6b8'; g.fillRect(3, 3, 10, 10);
      g.fillStyle = '#ffffff'; g.fillRect(5, 5, 6, 6);
    });
    const moonTex = pixelTexture((g) => {
      g.fillStyle = '#d8dde8'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#aeb4c4';
      for (const [x, y, w, h] of [[3, 3, 3, 2], [9, 2, 2, 3], [10, 9, 3, 3], [2, 10, 2, 2], [6, 7, 2, 2]]) g.fillRect(x, y, w, h);
    });
    const mk = (tex: THREE.Texture, size: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({ map: tex, fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.renderOrder = -5;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    this.sun = mk(sunTex, 64);
    this.moon = mk(moonTex, 44);

    const N = 900;
    const pos = new Float32Array(N * 3);
    let s = 987654321;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < N; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos[i * 3] = r * Math.cos(a) * 380; pos[i * 3 + 1] = u * 380; pos[i * 3 + 2] = r * Math.sin(a) * 380;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false, opacity: 0 });
    this.stars = new THREE.Points(g, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -6;
    scene.add(this.stars);
    this.compute();
  }

  get ticks() { return Math.floor(this.t * 24000); }

  set(ticks: number) { this.t = ((ticks % 24000) + 24000) % 24000 / 24000; this.compute(); }

  phaseName(): string {
    const k = this.ticks;
    if (k < 12000) return t('time.day');
    if (k < 13000) return t('time.sunset');
    if (k < 23000) return t('time.night');
    return t('time.sunrise');
  }

  clock(): string {
    const mins = ((this.ticks / 1000 + 6) % 24) * 60;
    const h = Math.floor(mins / 60), m = Math.floor(mins % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  private compute() {
    const a = this.t * Math.PI * 2;
    this.elev = Math.sin(a);
    const d = smooth(-0.26, 0.12, this.elev);
    this.daylight = d;
    this.sky.copy(DayNight.NIGHT).lerp(DayNight.DAY, smooth(-0.3, 0.02, this.elev));
    const glow = Math.max(0, 1 - Math.abs(this.elev + 0.02) / 0.3);
    this.sky.lerp(DayNight.DUSK, glow * 0.8);
    this.bright.copy(DayNight.NIGHT_LIGHT).lerp(new THREE.Color(1, 1, 1), d);
    this.bright.lerp(new THREE.Color(1, 0.86, 0.74), glow * 0.35);
    if (this.hw) this.sky.lerp(DayNight.HW_NIGHT, (1 - d) * 0.75);
  }

  update(dt: number, cam: THREE.Vector3) {
    this.t = (this.t + dt / DayNight.DAY_SECONDS) % 1;
    this.compute();
    const a = this.t * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.22).normalize();
    this.sun.position.copy(cam).addScaledVector(dir, 350);
    this.sun.lookAt(cam);
    this.sun.visible = this.elev > -0.1;
    this.moon.position.copy(cam).addScaledVector(dir, -350);
    this.moon.lookAt(cam);
    this.moon.visible = this.elev < 0.1;
    this.moonMat ??= this.moon.material as THREE.MeshBasicMaterial;
    if (this.hw) { this.moonMat.color.setRGB(1, 0.62, 0.3); this.moon.scale.setScalar(1.6); } else { this.moonMat.color.setRGB(1, 1, 1); this.moon.scale.setScalar(1); }
    this.stars.position.copy(cam);
    this.stars.rotation.z = a;
    this.starMat.opacity = Math.pow(1 - this.daylight, 1.6);
    this.stars.visible = this.starMat.opacity > 0.02;
  }
}
