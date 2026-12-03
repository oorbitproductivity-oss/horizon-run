import * as THREE from "three";

// Each silhouette is built once, then instanced; even a street full of lit
// windows costs one draw. Keep the brightest colours on signs and collectibles.
export function mesa(merge) {
  const tiers = [];
  const radii = [9.5, 8.2, 6.7, 6.25, 4.65, 4.2];
  const heights = [-2.4, 1.8, 3.2, 6.8, 8.0, 9.0];
  const colors = [0x9e5753, 0xcb765c, 0xae6060, 0xe59a73, 0xcb8368];
  for (let i = 1; i < heights.length; i++) {
    const h = heights[i] - heights[i - 1];
    const band = new THREE.CylinderGeometry(radii[i], radii[i - 1], h, 7)
      .scale(1.22, 1, 0.77).translate(0, heights[i - 1] + h * 0.5, 0);
    tiers.push([band, colors[i - 1]]);
  }
  return merge(tiers);
}

export function cactus(merge) {
  const parts = [];
  const limb = (r, h, x, y, a = 0) => {
    parts.push([new THREE.CylinderGeometry(r * .83, r, h, 7).rotateZ(a).translate(x, y, 0), 0x517968]);
  };
  limb(.34, 4.8, 0, 2.25);
  limb(.22, 1.35, -.55, 1.9, Math.PI / 2.9);
  limb(.21, 1.55, -1.12, 2.95);
  limb(.23, 1.55, .63, 2.55, -Math.PI / 2.9);
  limb(.21, 1.8, 1.27, 3.74);
  return merge(parts);
}

export function tower(merge) {
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const parts = [
    [box(8, 22, 7, 0, 10.6, 0), 0x353853],
    [box(6.7, 3, 5.8, 0, 22.8, 0), 0x454764],
    [box(3.0, 1.2, 3.8, .7, 24.7, 0), 0x59607c],
    [box(.13, 3.8, .13, -1.6, 25.9, 0), 0xb490a5],
  ];
  // Flat quads, not tiny boxes: only two triangles per window.
  for (let face = 0; face < 4; face++) {
    const theta = face * Math.PI / 2, odd = (face & 1) !== 0;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 4; col++) {
        const k = (row * 17 + face * 23 + col * 7) % 13;
        if (k < 3) continue;
        const g = new THREE.PlaneGeometry(odd ? .94 : 1.15, .55)
          .translate((col - 1.5) * (odd ? 1.52 : 1.82), row * 2.6 + 2.5, odd ? 4.02 : 3.52)
          .rotateY(theta);
        parts.push([g, k > 8 ? 0xf3b288 : (k > 5 ? 0xb6b8bf : 0x7299b3)]);
      }
    }
  }
  return merge(parts);
}
