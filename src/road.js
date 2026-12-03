import * as THREE from "three";
// STUB (owner: GPT-6 Luna). Straight flat road.
export function createRoad(scene) {
  const geo = new THREE.PlaneGeometry(14, 4000); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x333333 }));
  mesh.position.z = -1800; scene.add(mesh);
  return {
    update(carZ) { mesh.position.z = carZ - 1800; },
    getInfo(z) { return { x: 0, y: 0, heading: 0, width: 14 }; },
    laneCount: 3, laneWidth: 4.5,
  };
}
