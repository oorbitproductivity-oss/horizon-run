import * as THREE from "three";

export const ZONE = 1500;
const loop = (n, length) => ((n % length) + length) % length;
export const districtAt = (distance) => loop(Math.floor(Math.max(0, distance) / ZONE), 4);
const smooth = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

// Combine two smooth banks into an inlet. The same mask opens the terrain and
// removes trees so that the bridge crosses real water, even on a restart.
export function inlet(distance) {
  if (distance < 0 || districtAt(distance) !== 0) return 0;
  const d = distance % ZONE;
  return smooth((d - 80) / 42) * smooth((386 - d) / 50);
}

const STEEL = 0xff6946, DARK = 0x803944, LINE = 0xffcd94;
function bridge(box, point) {
  const start = 128, end = 344, gap = 72;
  for (let d = 72; d < 392; d += 8) {
    box(point(d, 0, -0.64), point(d + 8, 0, -0.64), 23.6, 1.15, 0x7d6763, true);
  }
  for (const side of [-1, 1]) {
    const sideX = side * 11.55;
    for (let d = start; d < end; d += 8) {
      const rel = ((d - start) % gap) / gap;
      const height = (t) => 6 + 13.5 * (2 * t - 1) ** 2;
      box(point(d, sideX, height(rel)), point(d + 8, sideX, height(rel + 8 / gap)), 0.22, 0.22, LINE);
      box(point(d, sideX, 1.0), point(d, sideX, height(rel)), 0.09, 0.09, DARK);
      box(point(d, sideX, 1.1), point(d + 8, sideX, 1.1), 0.24, 0.20, LINE);
      box(point(d, sideX, -0.5), point(d + 8, sideX, -0.5), 1.05, 0.9, DARK);
    }
    for (let d = start; d <= end; d += gap) {
      box(point(d, sideX, -15), point(d, sideX, 20.25), 1.5, 1.65, STEEL);
    }
  }
  for (let d = start; d <= end; d += gap) {
    box(point(d, -11.55, 19.7), point(d, 11.55, 19.7), 1.0, 1.25, STEEL);
    box(point(d, -11.55, 14.8), point(d, 11.55, 14.8), 0.52, 0.52, STEEL);
    for (let x = -11.55, k = 0; k < 6; x += 3.85, k++) {
      box(point(d, x, k % 2 ? 19.6 : 14.8), point(d, x + 3.85, k % 2 ? 14.8 : 19.6), 0.4, 0.4, STEEL);
    }
  }
}

// An open-sided cut-and-cover gallery. Repeated slashes of roof let the player
// see the exit and road curvature; no blind corner or simulated exposure flash.
function gallery(box, point) {
  for (let d = 236, i = 0; i <= 18; i++, d += 10) {
    for (const s of [-1, 1]) {
      box(point(d, s * 12.3, -1), point(d, s * 10.9, 8.5), 1.1, 1.4, 0x875761);
      if (i < 18) box(point(d, s * 10.9, 8.3), point(d + 10, s * 10.9, 8.3), 0.75, 0.75, 0xf3b772);
    }
    box(point(d, -11, 8.5), point(d, 11, 8.5), 1.1, 1.1, 0xb77a68);
    if (i % 3 === 0) box(point(d - 0.6, -8, 8.0), point(d - 0.6, 8, 8.0), 0.12, 0.12, 0xffdd9d);
  }
}

function nightArcade(box, point) {
  for (let i = 0; i <= 12; i++) {
    const d = 180 + i * 14, tilt = i % 2 ? -2.2 : 2.2;
    for (const s of [-1, 1]) {
      const ink = s < 0 ? 0x27dbec : 0xff85c4;
      box(point(d, s * 12.7, -0.5), point(d, s * 12.7 + tilt, 10.8), 0.52, 0.52, 0x54557a);
      box(point(d - 0.35, s * 12.7, 0.25), point(d - 0.35, s * 12.7 + tilt, 10.8), 0.15, 0.15, ink);
      box(point(d, s * 12.7 + tilt, 10.8), point(d, s * 4.2 + tilt, 12.5), 0.32, 0.38, ink);
    }
  }
}

function aqueduct(box, point) {
  // Walk underneath a diagonal, high stone viaduct. All supports are beyond the verge.
  for (let i = -4; i < 4; i++) {
    const x = i * 28 + 14, d = 270 + x * 0.38;
    box(point(d, x, -1), point(d, x, 18), 2.5, 2.8, 0x8c797a);
    box(point(d, x, 17.7), point(d + 10.64, x + 28, 17.7), 3.4, 2.4, 0xb0a292);
    for (let j = 0; j < 8; j++) {
      const arch = (k) => {
        const u = k / 8;
        return point(d + 10.64 * u, x + 28 * u, 6 + 10 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)));
      };
      box(arch(j), arch(j + 1), 1.45, 1.45, 0xa99988);
    }
  }
}

const builders = [bridge, gallery, nightArcade, aqueduct];
const AXIS = new THREE.Vector3(0, 1, 0);

export function createLandmarks(scene, getRoad) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 360);
  mesh.name = "Route architecture";
  mesh.count = 0;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const transform = new THREE.Object3D(), direction = new THREE.Vector3(), tint = new THREE.Color();
  let base = 0, index = 0, current = null;
  function point(distance, offset, elevation) {
    const z = -(base + distance), road = getRoad(z);
    return new THREE.Vector3(road.x + offset, road.y + elevation, z);
  }
  function box(a, b, w, depth, color, deck = false) {
    direction.subVectors(b, a);
    const len = direction.length();
    transform.position.copy(a).lerp(b, 0.5);
    if (deck) {
      // Follow both the bend and grade while keeping cross-sections horizontal.
      // Merely rotating a broad box rolls its corners through the asphalt.
      transform.matrix.set(w, direction.x, 0, transform.position.x,
                           0, direction.y, depth, transform.position.y,
                           0, direction.z, 0, transform.position.z,
                           0, 0, 0, 1);
    } else {
      transform.quaternion.setFromUnitVectors(AXIS, direction.multiplyScalar(1 / len));
      transform.scale.set(w, len, depth);
      transform.updateMatrix();
    }
    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index++, tint.setHex(color));
  }
  return function update(distance) {
    // At most one structure is within the fog range. Prepare the next one
    // while it is still invisible and never rebuild it during its approach.
    const zone = Math.floor((Math.max(0, distance) + 540) / ZONE);
    if (zone !== current) {
      current = zone; base = zone * ZONE; index = 0;
      builders[zone % builders.length](box, point);
      mesh.count = index;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    mesh.visible = distance >= base - 500 && distance < base + 490;
  };
}
