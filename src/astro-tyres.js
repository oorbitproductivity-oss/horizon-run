import * as THREE from "three";

// Two short ribbons under the rear tyres. The ring has a fixed GPU allocation;
// gaps really break the stroke rather than joining separate corners together.
export function createTyreMarks(scene) {
  const slots = 74, pos = new Float32Array(slots * 8 * 3);
  const alpha = new Float32Array(slots * 8), born = new Float32Array(slots * 8);
  const index = [];
  for (let k = 0; k < slots * 8; k += 4) index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  const geo = new THREE.BufferGeometry();
  const attr = (data, size) => new THREE.BufferAttribute(data, size).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", attr(pos, 3));
  geo.setAttribute("strength", attr(alpha, 1));
  geo.setAttribute("born", attr(born, 1));
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    uniforms: { travelled: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `attribute float strength, born; uniform float travelled; varying float opacity;
      void main() {
        opacity = strength * (1. - smoothstep(25., 70., travelled - born));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying float opacity; void main() { gl_FragColor = vec4(.015,.013,.024,opacity); }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "Rear tyre marks";
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const old = new Float32Array(2 * 3);
  let slot = 0, count = 0, lastZ = Infinity, end = -Infinity;
  function reset() {
    count = slot = 0; lastZ = Infinity; end = -Infinity;
    mesh.visible = false; geo.setDrawRange(0, 0);
  }
  function update(s, road) {
    const distance = -s.z;
    mat.uniforms.travelled.value = distance;
    mesh.visible = distance < end + 70;
    if (s.slip < 0.14 || s.speed < 12 || Math.abs(s.lateral) > 6.85) { lastZ = Infinity; return; }
    if (lastZ - s.z < 0.8) return;
    const join = lastZ - s.z < 4, sin = Math.sin(s.heading), cos = Math.cos(s.heading);
    for (let i = 0; i < 2; i++) {
      const offset = (i ? 1 : -1) * 0.86;
      const x = s.x + sin * 1.24 + cos * offset;
      const z = s.z + cos * 1.24 - sin * offset;
      const y = (road?.getInfo(z).y ?? s.y) + 0.027;
      const j = i * 3, k = slot * 8 + i * 4;
      if (join) {
        const w = 0.105;
        geo.attributes.position.setXYZ(k, old[j] - w, old[j + 1], old[j + 2]);
        geo.attributes.position.setXYZ(k + 1, old[j] + w, old[j + 1], old[j + 2]);
        geo.attributes.position.setXYZ(k + 2, x - w, y, z);
        geo.attributes.position.setXYZ(k + 3, x + w, y, z);
        alpha.fill(Math.min(0.65, s.slip * 0.74), k, k + 4);
        born.fill(distance, k, k + 4);
      }
      old[j] = x; old[j + 1] = y; old[j + 2] = z;
    }
    lastZ = s.z;
    if (!join) return;
    slot = (slot + 1) % slots; count = Math.min(slots, count + 1); end = distance;
    geo.setDrawRange(0, count * 12);
    for (const key of ["position", "strength", "born"]) geo.attributes[key].needsUpdate = true;
    mesh.visible = true;
  }
  reset();
  return { update, reset };
}
