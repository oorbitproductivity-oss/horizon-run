import * as THREE from "three";
// STUB (owner: Claude Sonnet 5.5). Basic light and sky colour.
export function createWorld(scene, renderer, camera) {
  scene.background = new THREE.Color(0x88aacc);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(30, 50, 10); scene.add(sun);
  return { update(dt, carState) {} };
}
