import * as THREE from 'three';
import { iconURL } from './icons';

/** items that get the Minecraft "enchanted" glint */
export const hasGlint = (id: number) => id >= 200 && id < 204;

const VS = `
varying vec2 vP;
varying vec2 vUv;
void main() {
  vUv = uv;
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FS = `
uniform sampler2D map;
uniform float uTime;
varying vec2 vP;
varying vec2 vUv;
float h(float n) { return fract(sin(n) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
float layer(vec2 p, float a, float spd, float off) {
  float c = cos(a), s = sin(a);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float x = q.x * 3.2 + uTime * spd + off;
  float v = n1(x * 2.0) * 0.65 + n1(x * 5.3 + q.y * 0.6) * 0.35;
  return smoothstep(0.45, 1.0, v);
}
void main() {
  if (texture2D(map, vUv).a < 0.5) discard;
  float g = layer(vP, 0.17, 0.55, 0.0) + layer(vP, -0.9, -0.38, 7.3) * 0.8;
  gl_FragColor = vec4(vec3(0.5, 0.25, 0.8) * g * 1.25, 1.0);
}`;

const mats: THREE.ShaderMaterial[] = [];
/** additive glint material; `overlay` = first-person hand (drawn without depth test) */
export function glintMaterial(map: THREE.Texture, overlay: boolean): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uTime: { value: 0 } },
    vertexShader: VS, fragmentShader: FS,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    depthTest: !overlay, depthFunc: THREE.LessEqualDepth, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  mats.push(m);
  return m;
}
export function tickGlint(t: number) { for (const m of mats) m.uniforms.uTime.value = t; }

/** animated overlay for inventory / hotbar icons */
export function glintHTML(id: number): string {
  if (!hasGlint(id)) return '';
  const u = iconURL(id);
  return `<i class="glint" style="-webkit-mask-image:url(${u});mask-image:url(${u})"></i>`;
}
