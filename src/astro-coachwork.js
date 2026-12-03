import * as THREE from "three";

// Keep the wheel pivots, brake lights, exhaust and garage paint independently
// animatable; batch only rigid, opaque parts that use the exact same material.
export function batchRigidParts(group) {
  const sets = new Map();
  for (const piece of group.children) {
    if (!piece.isMesh || piece.material.transparent || Array.isArray(piece.material)) continue;
    const material = piece.material;
    if (!sets.has(material)) sets.set(material, []);
    sets.get(material).push(piece);
  }
  for (const [material, pieces] of sets) {
    if (pieces.length < 2) continue;
    const vertices = [], normals = [], uvs = [];
    for (const piece of pieces) {
      piece.updateMatrix();
      const source = piece.geometry;
      const g = source.index ? source.toNonIndexed() : source.clone();
      g.applyMatrix4(piece.matrix);
      vertices.push(...g.attributes.position.array);
      normals.push(...g.attributes.normal.array);
      if (g.attributes.uv) uvs.push(...g.attributes.uv.array);
      group.remove(piece);
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    if (uvs.length === vertices.length / 3 * 2) merged.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    group.add(new THREE.Mesh(merged, material));
  }
}

export function addRearDetail(body) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 72;
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#191d29"; pen.fillRect(0, 0, 256, 72);
  pen.strokeStyle = "#9e927c"; pen.lineWidth = 3; pen.strokeRect(3, 3, 250, 66);
  pen.fillStyle = "#e9c580"; pen.font = "bold 12px monospace"; pen.textAlign = "center";
  pen.fillText("S U N S E T   S O U N D", 128, 18);
  pen.fillStyle = "#fff6da"; pen.font = "bold 41px monospace"; pen.fillText("HR   02", 128, 57);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.61, .172), new THREE.MeshBasicMaterial({ map: texture }));
  plate.position.set(0, .435, 2.218);
  body.add(plate);

  // Thin louvers follow the upper glass surface, visible from the chase view.
  const trim = new THREE.MeshStandardMaterial({ color: 0x383c4c, roughness: .48, metalness: .34 });
  const blade = new THREE.BoxGeometry(1.13, .022, .042);
  for (let i = 0; i < 4; i++) {
    const louver = new THREE.Mesh(blade, trim);
    louver.position.set(0, 1.174 - i * .0515, .82 + i * .135);
    louver.rotation.x = .33;
    body.add(louver);
  }
}
