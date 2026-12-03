import * as THREE from "three";
// STUB (owner: Gemini 4 Neon). A box that drives.
export function createCar(scene) {
  const object = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4.4), new THREE.MeshStandardMaterial({ color: 0xff3344 }));
  scene.add(object);
  const state = { x: 0, y: 0, z: 0, heading: 0, speed: 0, lateral: 0, crashed: false };
  return {
    object, state, halfSize: { x: 1.0, z: 2.2 },
    update(dt, input, road) {
      state.speed = Math.max(0, Math.min(60, state.speed + ((input.up ? 15 : 0) - (input.down ? 25 : 3)) * dt));
      state.lateral += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 8 * dt;
      state.lateral = Math.max(-6, Math.min(6, state.lateral));
      state.z -= state.speed * dt;
      const r = road.getInfo(state.z);
      state.x = r.x + state.lateral; state.y = r.y;
      object.position.set(state.x, state.y + 0.5, state.z);
    },
    reset() { Object.assign(state, { x: 0, y: 0, z: 0, heading: 0, speed: 0, lateral: 0, crashed: false }); },
  };
}
