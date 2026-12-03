import * as THREE from "three";

const HALF = 8.3, LENGTH = 96, STEP = 4;
const AHEAD = 7, BEHIND = 1, COUNT = AHEAD + BEHIND + 1;

// One tile carries all the paint. Lane markings and rumble strips therefore follow
// the same curve as the asphalt, without decal z-fighting or one draw per stripe.
function makeSurface() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  const unit = c.width / (2 * HALF);
  const paint = (x, w, color, y = 0, h = c.height) => {
    ctx.fillStyle = color;
    ctx.fillRect((HALF + x) * unit, y, w * unit, h);
  };
  paint(-HALF, 2 * HALF, "#393b43");
  let seed = 41;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 14500; i++) {
    ctx.fillStyle = i % 2 ? "#201d3024" : "#c2cfce18";
    ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1 + rand() * 3);
  }
  for (const centre of [-4.5, 0, 4.5]) {
    for (const offset of [-0.8, 0.8]) {
      const x = (HALF + centre + offset) * unit;
      const g = ctx.createLinearGradient(x - 13, 0, x + 13, 0);
      g.addColorStop(0, "#16132300"); g.addColorStop(0.5, "#16132330"); g.addColorStop(1, "#16132300");
      ctx.fillStyle = g; ctx.fillRect(x - 13, 0, 26, 512);
    }
  }
  for (const x of [-2.25, 2.25]) paint(x - 0.075, 0.15, "#ece5c9", 0, 220);
  for (const sign of [-1, 1]) {
    paint(sign < 0 ? -HALF : 7, HALF - 7, "#77635c");
    paint(sign * 6.84 - 0.075, 0.15, "#f7eac5");
    const kerb = sign < 0 ? -7.88 : 7.12;
    for (let i = 0; i < 6; i++) {
      paint(kerb, 0.76, i % 2 ? "#cb5348" : "#e5d8bb", Math.floor(i * 512 / 6), Math.ceil(512 / 6));
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map });
}

export function makeRoadbed(scene, profile) {
  const surface = makeSurface();
  const rows = LENGTH / STEP + 1;
  const index = [], uv = [];
  for (let i = 0; i < rows; i++) {
    uv.push(0, i * STEP / 16, 1, i * STEP / 16);
    if (i + 1 === rows) break;
    const k = i * 2;
    index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const slots = Array.from({ length: COUNT }, () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, surface);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, section: null };
  });
  let last = null;
  return function update(z) {
    const section = Math.floor(-z / LENGTH);
    if (section === last) return;
    last = section;
    for (let n = section - BEHIND; n <= section + AHEAD; n++) {
      const slot = slots[((n % COUNT) + COUNT) % COUNT];
      if (slot.section === n) continue;
      slot.section = n;
      const geom = slot.mesh.geometry, p = geom.attributes.position, norm = geom.attributes.normal;
      slot.mesh.position.z = -n * LENGTH;
      for (let i = 0; i < rows; i++) {
        const dz = -i * STEP;
        const { x, y, grade } = profile(slot.mesh.position.z + dz);
        const ny = 1 / Math.hypot(1, grade);
        p.setXYZ(i * 2, x - HALF, y, dz);
        p.setXYZ(i * 2 + 1, x + HALF, y, dz);
        norm.setXYZ(i * 2, 0, ny, grade * ny);
        norm.setXYZ(i * 2 + 1, 0, ny, grade * ny);
      }
      p.needsUpdate = norm.needsUpdate = true;
      geom.computeBoundingSphere();
    }
  };
}
