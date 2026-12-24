/** Une colonne de bulles monte de chaque œil : de loin, on sait où aller ; de près, elle s'efface. */
import * as THREE from 'three';
import { BRUIT, EAU } from './glsl';
import type { Monde } from './monde';
import { fondDe } from './plan';

const N = 90;

export const signaler = (monde: Monde, oeils: THREE.Vector3[]) => {
  // Seulement sous l'eau : à Pétra, l'œil est à l'air.
  oeils = oeils.filter((o) => o.y < 0);
  const n = oeils.length * N;
  const pos = new Float32Array(n * 3), al = new Float32Array(n * 4);
  let s = 77;
  const h = () => (s = (s * 48271) % 2147483647) / 2147483647;
  oeils.forEach((o, i) => {
    for (let k = 0; k < N; k++) {
      pos.set([o.x, fondDe(o.x, o.z), o.z], (i * N + k) * 3);
      al.set([h(), h(), h(), h()], (i * N + k) * 4);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('alea', new THREE.BufferAttribute(al, 4));
  const hauteur = { value: 1 }, force = { value: 1 };
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...monde.eau, uDemi: hauteur, uForce: force },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
in vec4 alea; uniform float uTemps, uDemi, uForce; out vec3 vP; out float vA;
void main(){
  float t = fract(alea.x + uTemps * (.034 + .02 * alea.y));
  float y = t * -position.y;
  float r = .12 + 1.1 * t;
  float a = alea.z * 6.2832 + uTemps * (.5 + alea.w) + y * .35;
  vec3 p = position + vec3(cos(a) * r * alea.w, y, sin(a) * r * alea.w);
  p.x += sin(uTemps * 1.7 + alea.y * 40. + y) * .07;
  vP = p;
  vA = uForce * smoothstep(4., 15., distance(cameraPosition.xz, position.xz)) * smoothstep(0., .04, t) * smoothstep(1., .93, t);
  vec4 v = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * v;
  float d = (.035 + .11 * alea.y * alea.y) * (1. + t);
  gl_PointSize = clamp(uDemi * projectionMatrix[1][1] * d / -v.z, 0., 90.);
}`,
    fragmentShader: /* glsl */ `
precision highp float; precision highp int; in vec3 vP; in float vA; out vec4 sortie;
${BRUIT}
${EAU}
void main(){
  vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q);
  if (r > 1. || vA < .01) discard;
  float bord = smoothstep(.35, 1., r);
  float eclat = smoothstep(.12, .0, length(q - vec2(-.35, -.42))) + .45 * smoothstep(.16, 0., length(q - vec2(.38, .4)));
  vec3 c = soleilA(vP) * (.22 + .5 * bord + 2.2 * eclat);
  float a = (.1 + .62 * bord + .8 * eclat) * vA * smoothstep(1., .86, r);
  sortie = vec4(voile(c, vP, 1.), min(a, 1.));
}`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 5;
  monde.scene.add(p);
  monde.vies.push(() => { hauteur.value = monde.image.scene.height / 2; });
  return force;
};
