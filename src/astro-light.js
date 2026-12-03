import * as THREE from "three";
import { ZONE } from "./astro-route.js";

// Horizon, high sky, clouds and key/fill lights move together; leave the car
// and traffic brightly rim-lit even at the darkest point of the night section.
const skies = [
  [0x231e50, 0x744885, 0xdd7187, 0xffaa73, 0xde887a, 0xffc7ba, 0xffb065, 0xffeedf],
  [0x33396d, 0xa45576, 0xe88a73, 0xffc16d, 0xce856c, 0xffdabd, 0xffc28e, 0xf6d0b4],
  [0x111939, 0x243766, 0x685480, 0x826980, 0x4c5376, 0xb8c9ff, 0xaeaeff, 0x7780ac],
  [0x294e73, 0x6593a3, 0xdfb2b2, 0xffdca5, 0xb4a6a7, 0xffe6d5, 0xffce98, 0xe6e1d6],
].map((row) => row.map((hex) => new THREE.Color(hex)));
const night = [0, 0.13, 1, 0.06];

export function updateSky(distance, sky, fog, background, hemi, sun, ridges) {
  const u = Math.max(0, distance) / ZONE, index = Math.floor(u) % 4, next = (index + 1) % 4;
  const phase = THREE.MathUtils.smoothstep(u % 1, 0.72, 1);
  const a = skies[index], b = skies[next], p = sky.material.uniforms;
  p.cTop.value.lerpColors(a[0], b[0], phase);
  p.cHigh.value.lerpColors(a[1], b[1], phase);
  p.cMid.value.lerpColors(a[2], b[2], phase);
  p.cLow.value.lerpColors(a[3], b[3], phase);
  fog.color.lerpColors(a[4], b[4], phase);
  background.copy(fog.color);
  p.cHaze.value.copy(fog.color);
  hemi.color.lerpColors(a[5], b[5], phase);
  sun.color.lerpColors(a[6], b[6], phase);
  for (const ridge of ridges.children) ridge.material.color.lerpColors(a[7], b[7], phase);
  p.night.value = THREE.MathUtils.lerp(night[index], night[next], phase);
}

export function createInletWater(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, haze: { value: scene.fog.color } },
    vertexShader: `varying vec3 worldPos;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.);
        worldPos = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `varying vec3 worldPos;
      uniform float time;
      uniform vec3 haze;
      void main() {
        vec3 view = worldPos - cameraPosition;
        float distanceXZ = length(view.xz);
        float ripple = sin(worldPos.z * 1.65 + sin(worldPos.x * .16) * 1.8 + time * 1.1)
                     + .54 * sin(worldPos.z * .8 + worldPos.x * .09 + time * .8);
        float path = exp(-pow((view.x / max(30., distanceXZ) + .09) * 3.4, 2.));
        float glint = smoothstep(.62, 1.44, ripple) * path * (1. - smoothstep(90., 280., distanceXZ));
        vec3 color = mix(vec3(.065,.19,.23), vec3(.32,.23,.27), path);
        color += glint * vec3(.8,.37,.13);
        gl_FragColor = vec4(mix(color, haze, smoothstep(110., 470., distanceXZ)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1250, 420).rotateX(-Math.PI / 2), mat);
  scene.add(water);
  return (distance, time) => {
    const cycle = Math.floor((distance + 620) / (ZONE * 4)) * (ZONE * 4);
    const local = distance - cycle;
    water.visible = local > -500 && local < 440;
    if (!water.visible) return;
    water.position.set(0, -4.5, -(cycle + 232));
    mat.uniforms.time.value = time;
  };
}
