// World: sunset sky, sun, lights, fog, mountains, roadside scenery, speed effects.
// Everything is made in code, no external assets.
import * as THREE from "three";
import { createLandmarks, districtAt, inlet } from "./astro-route.js";
import { createInletWater, updateSky } from "./astro-light.js";
import { mesa, cactus, tower, bendMarker, frostPine } from "./astro-biomes.js";

const SUN_DIR = new THREE.Vector3(-0.07, 0.085, -1).normalize();
const FOG_COLOR = 0xd9766a;
const SKY_RADIUS = 1000;
const BEHIND = 40; // metres of scenery kept behind the car

// Small seeded random so the same stretch of road always looks the same.
function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- sky ----------
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      sunDir: { value: SUN_DIR },
      time: { value: 0 },
      night: { value: 0 },
      cTop: { value: new THREE.Color(0x141446) },
      cHigh: { value: new THREE.Color(0x433079) },
      cMid: { value: new THREE.Color(0xb04c80) },
      cLow: { value: new THREE.Color(0xff8d55) },
      cHaze: { value: new THREE.Color(FOG_COLOR) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sunDir, cTop, cHigh, cMid, cLow, cHaze;
      uniform float time, night;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        return noise(p) * 0.55 + noise(p * 2.1) * 0.28 + noise(p * 4.3) * 0.17;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(cHaze, cLow, smoothstep(0.0, 0.07, h));
        col = mix(col, cMid, smoothstep(0.06, 0.22, h));
        col = mix(col, cHigh, smoothstep(0.18, 0.42, h));
        col = mix(col, cTop, smoothstep(0.38, 0.85, h));

        float s = max(dot(d, sunDir), 0.0);
        // wide warm glow around the sun
        col += mix(vec3(1.0, 0.36, 0.10), vec3(.08,.14,.32), night) * pow(s, 10.0) * 0.45;
        col += mix(vec3(1.0, 0.55, 0.20), vec3(.26,.35,.55), night) * pow(s, 90.0) * 0.55;

        // sun disc with soft retro bands near its bottom
        float ang = acos(min(dot(d, sunDir), 1.0));
        float R = mix(0.098, 0.042, night);
        float disc = 1.0 - smoothstep(R - 0.0025, R + 0.0015, ang);
        float rel = (d.y - sunDir.y) / R;
        float band = step(0.5, fract(rel * 5.5 - time * 0.12));
        float cut = mix(1.0, band, (1.0 - smoothstep(-0.35, -0.05, rel)) * (1.0 - night));
        vec3 sunCol = mix(vec3(1.0, 0.18, 0.12), vec3(1.0, 0.92, 0.50), smoothstep(-0.9, 0.8, rel));
        col = mix(col, mix(sunCol, vec3(.82,.88,1.0), night), disc * cut);

        // streaky clouds, lit pink and orange from below
        if (h > 0.02 && h < 0.55) {
          vec2 uv = vec2(atan(d.x, -d.z) * 3.0 + time * 0.006, h * 26.0);
          float c = fbm(uv + vec2(fbm(uv * 0.7) * 1.4, 0.0));
          c = smoothstep(0.52, 0.80, c) * smoothstep(0.02, 0.09, h) * (1.0 - smoothstep(0.28, 0.55, h));
          vec3 cloudCol = mix(vec3(0.20, 0.07, 0.20), vec3(1.0, 0.45, 0.28), pow(s, 4.0) * 0.9 + 0.12);
          col = mix(col, mix(cloudCol, cHigh, night * .91), c * 0.8 * (1.0 - disc * 0.65));
        }

        // first stars high up
        float starLine = mix(.3,.08,night);
        if (h > starLine) {
          vec2 sp = vec2(atan(d.x, -d.z), h) * 170.0;
          float r = hash(floor(sp));
          float dotShape = 1.0 - smoothstep(0.05, 0.32, length(fract(sp) - 0.5));
          float tw = 0.7 + 0.3 * sin(time * 2.0 + r * 400.0);
          col += step(0.986, r) * dotShape * tw * smoothstep(starLine, starLine + .22, h) * 0.9;
        }

        // below the horizon: sink into dusky ground
        col = mix(col, vec3(0.07, 0.025, 0.06), 1.0 - smoothstep(-0.12, 0.0, h));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 40, 24), mat);
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------- mountains ----------
// A ring-shaped silhouette. Lower towards -Z so the sun sits in a valley.
function makeRidge({ radius, height, seed, top, base, order, dip }) {
  const SEG = 360;
  const r = rng(seed);
  const waves = [[3, 0.35], [7, 0.28], [17, 0.2], [37, 0.1], [83, 0.05]].map(([f, a]) => [f, a, r() * 6.28]);
  const pos = [], col = [], idx = [];
  const cTop = new THREE.Color(top), cBase = new THREE.Color(base);
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2; // 0 = straight ahead (-Z)
    let n = 0;
    for (const [f, amp, ph] of waves) n += amp * (1 - Math.abs(Math.sin(a * f * 0.5 + ph))) * 1.5;
    const front = Math.atan2(Math.sin(a), Math.cos(a));
    const valley = 1 - dip * Math.exp(-((front + 0.07) ** 2) / 0.06);
    const h = height * (0.2 + n * 0.85) * valley;
    const x = Math.sin(a) * radius, z = -Math.cos(a) * radius;
    pos.push(x, -140, z, x, 0, z, x, h, z);
    col.push(cBase.r, cBase.g, cBase.b, cBase.r, cBase.g, cBase.b, cTop.r, cTop.g, cTop.b);
    if (i < SEG) {
      const k = i * 3;
      idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, fog: false, toneMapped: false, side: THREE.DoubleSide, depthWrite: false, depthTest: false,
  }));
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------- geometry helpers ----------
// Merge several coloured shapes into one geometry so each scenery type is a single draw call.
function merge(parts) {
  const pos = [], nor = [], col = [];
  for (const [g0, color] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.computeVertexNormals();
    const c = new THREE.Color(color);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const cyl = (rt, rb, h, y, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, y, 0);
const cone = (r, h, y, seg = 7) => new THREE.ConeGeometry(r, h, seg).translate(0, y, 0);
const blob = (r, x, y, z, sy = 1) => new THREE.IcosahedronGeometry(r, 0).scale(1, sy, 1).translate(x, y, z);

function pineGeo() {
  return merge([
    [cyl(0.25, 0.35, 2, 0.6), 0x4a2c22],
    [cone(2.1, 3.2, 2.8), 0x1f4a3a],
    [cone(1.65, 2.8, 4.3), 0x2a5a42],
    [cone(1.15, 2.5, 5.8), 0x34684a],
  ]);
}
function oakGeo() {
  return merge([
    [cyl(0.22, 0.4, 3, 1.2), 0x52301f],
    [blob(1.9, 0, 3.9, 0), 0xb8542f],
    [blob(1.35, 1.2, 3.3, 0.3), 0x93402f],
    [blob(1.25, -1.15, 3.5, -0.2), 0xd0763a],
    [blob(1.1, 0.1, 5.2, 0.1), 0xe08a42],
  ]);
}
function rockGeo() {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + Math.sin(x * 7.1 + y * 3.3 + z * 5.7) * 0.25;
    p.setXYZ(i, x * k * 1.2, y * k * 0.75, z * k);
  }
  return merge([[g, 0x8a6672]]);
}
function grassGeo() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    const g = new THREE.ConeGeometry(0.1, 0.8 + (i % 3) * 0.2, 3).translate(0, 0.4, 0);
    g.rotateZ(Math.sin(a) * 0.45).rotateX(Math.cos(a) * 0.45).translate(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22);
    parts.push([g, i % 2 ? 0xc99a48 : 0x8f8a45]);
  }
  return merge(parts);
}
// Lamp built with its arm reaching towards -X (flipped for the left side of the road).
function lampGeo() {
  return merge([
    [cyl(0.1, 0.17, 7, 3.5), 0x2c2638],
    [new THREE.BoxGeometry(2.1, 0.12, 0.14).translate(-1.0, 6.95, 0), 0x2c2638],
    [new THREE.BoxGeometry(0.75, 0.22, 0.4).translate(-2.0, 6.9, 0), 0x2c2638],
    [cyl(0.28, 0.32, 0.35, 0.15), 0x2c2638],
  ]);
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.18, "rgba(255,225,170,0.85)");
  grd.addColorStop(0.5, "rgba(255,150,70,0.22)");
  grd.addColorStop(1, "rgba(255,120,50,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWorld(scene, renderer, camera) {
  scene.background = new THREE.Color(FOG_COLOR);
  scene.fog = new THREE.Fog(FOG_COLOR, 70, 520);
  if (camera.far < 2000) { camera.far = 2000; camera.updateProjectionMatrix(); }

  // ----- lights -----
  const hemi = new THREE.HemisphereLight(0xffc2ae, 0x5a4478, 1.85);
  const sun = new THREE.DirectionalLight(0xffa05a, 2.4);
  const fill = new THREE.DirectionalLight(0x9a8cff, 0.85); // cool light from behind so the car's back isn't black
  scene.add(hemi, sun, sun.target, fill, fill.target);

  // ----- sky + mountains -----
  const sky = makeSky();
  scene.add(sky);
  const ridges = new THREE.Group();
  ridges.add(
    makeRidge({ radius: 920, height: 125, seed: 11, top: 0x8a4a82, base: 0xd4736c, order: -19, dip: 0.82 }),
    makeRidge({ radius: 820, height: 78, seed: 23, top: 0x5c3269, base: 0xb85f6a, order: -18, dip: 0.8 }),
    makeRidge({ radius: 720, height: 40, seed: 47, top: 0x35204c, base: 0x824560, order: -17, dip: 0.72 }),
  );
  scene.add(ridges);

  // Backstop ground far below the road, so there is never a hole under the scenery.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(680, 32).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x4a2c3e }),
  );
  floor.frustumCulled = false;
  scene.add(floor);

  // Everything that lives beside the road. Without window.__road the whole group slides
  // with the road centre at the car, so nothing nearby ever ends up on the asphalt.
  const roadside = new THREE.Group();
  scene.add(roadside);

  // ----- land beside the road: a ribbon that bends and rolls with it -----
  const OFFS = [-330, -150, -95, -45, -18, -8, 0, 8, 18, 45, 95, 150, 330];
  const ROWS = 84, ROW_GAP = 8;
  const tPos = new Float32Array(ROWS * OFFS.length * 3);
  const tCol = new Float32Array(ROWS * OFFS.length * 3);
  const tIdx = [];
  for (let j = 0; j < ROWS - 1; j++) {
    for (let k = 0; k < OFFS.length - 1; k++) {
      const a = j * OFFS.length + k, b = a + 1, c = a + OFFS.length, d = c + 1;
      tIdx.push(a, b, c, b, d, c);
    }
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage));
  tGeo.setAttribute("color", new THREE.BufferAttribute(tCol, 3).setUsage(THREE.DynamicDrawUsage));
  tGeo.setIndex(tIdx);
  const normals = new Float32Array(tPos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  tGeo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  const terrain = new THREE.Mesh(tGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrain.frustumCulled = false;
  roadside.add(terrain);
  const grassA = new THREE.Color(0x6f5a3a), grassB = new THREE.Color(0x8d6240), verge = new THREE.Color(0x9a6a55);
  const land = [
    [0x807044, 0xa48956, 0xa57e62], [0xb47758, 0xcd9470, 0xb88575],
    [0x45495f, 0x58596b, 0x777885], [0x668171, 0x81956f, 0xa79c83],
  ].map(row => row.map(color => new THREE.Color(color)));
  let terrainFirst = null;
  function updateTerrain(carZ) {
    const first = Math.floor((-carZ - BEHIND - 16) / ROW_GAP);
    if (first === terrainFirst) return;
    terrainFirst = first;
    const real = !!globalThis.__road;
    for (let j = 0; j < ROWS; j++) {
      const n = first + j, z = -n * ROW_GAP;
      const road = roadAt(z);
      // without the real road we can't know the hills ahead, so stay well underneath
      const base = road.y - (real ? 0.075 : 9);
      const channel = inlet(-z);
      const palette = land[districtAt(-z)];
      grassA.copy(palette[0]); grassB.copy(palette[1]); verge.copy(palette[2]);
      for (let k = 0; k < OFFS.length; k++) {
        const o = OFFS[k], v = (j * OFFS.length + k) * 3;
        const far = Math.abs(o) > 100;
        tPos[v] = road.x + o;
        tPos[v + 1] = base - channel * (base + 13) - (far ? (Math.abs(o) > 200 ? 20 : 6) : 0);
        tPos[v + 2] = z;
        if (Math.abs(o) <= 8) tint.copy(verge);
        else {
          const hash = Math.imul(n * 97 + k, 0x45d9f3b);
          tint.copy(grassA).lerp(grassB, ((hash ^ (hash >>> 16)) >>> 0) / 4294967296);
        }
        tCol[v] = tint.r; tCol[v + 1] = tint.g; tCol[v + 2] = tint.b;
      }
    }
    tGeo.attributes.position.needsUpdate = true;
    tGeo.attributes.color.needsUpdate = true;
  }

  // ----- roadside scenery (instanced and recycled) -----
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const layers = [];

  function addLayer(geo, count, spacing, place, districts = 15) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tint.setScalar(1));
    roadside.add(mesh);
    layers.push({ mesh, count, spacing, place, districts, first: null });
    return mesh;
  }

  // Road centre at z. Uses window.__road when main.js shares it, otherwise guesses from the car.
  const info = { x: 0, y: 0, heading: 0, width: 14, turn: 0 };
  function roadAt(z) {
    const road = globalThis.__road;
    if (road && road.getInfo) {
      const r = road.getInfo(z);
      info.x = r.x; info.y = r.y; info.heading = r.heading || 0; info.width = r.width || 14; info.turn = r.turn || 0;
    } else {
      info.x = 0; info.y = 0; info.heading = 0; info.width = 14; info.turn = 0;
    }
    return info;
  }

  const updateLandmarks = createLandmarks(scene, roadAt);
  const updateWater = createInletWater(scene);

  // Scatter beside the road: dist = metres from road centre.
  function scatter(mesh, i, n, spacing, seed, minDist, spread, minS, maxS, sink, districts) {
    const r = rng(n * 31 + seed);
    const side = r() < 0.5 ? -1 : 1;
    const z = -n * spacing + (r() - 0.5) * spacing;
    const dist = minDist + r() ** 1.6 * spread;
    const s = minS + r() * (maxS - minS);
    const road = roadAt(z);
    const hidden = inlet(-z) > 0.15 || (districts & (1 << districtAt(-z))) === 0;
    dummy.position.set(road.x + side * dist, road.y - sink * s - (hidden ? 160 : 0), z);
    dummy.rotation.set(0, r() * 6.28, 0);
    dummy.scale.set(s, s * (0.85 + r() * 0.35), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, tint.setScalar(0.8 + r() * 0.4));
  }

  const scatterLayer = (geo, count, spacing, seed, minDist, spread, minS, maxS, sink, districts = 15) =>
    addLayer(geo, count, spacing, (mesh, i, n) => scatter(mesh, i, n, spacing, seed, minDist, spread, minS, maxS, sink, districts), districts);

  scatterLayer(pineGeo(), 140, 4.3, 101, 14, 75, 0.7, 1.7, 0.15, 1);
  scatterLayer(frostPine(merge), 110, 5.5, 561, 14, 78, 0.8, 1.7, 0.1, 8);
  scatterLayer(oakGeo(), 64, 9, 202, 14, 60, 0.7, 1.35, 0.15, 1);
  scatterLayer(rockGeo(), 90, 6.2, 303, 13.5, 40, 0.35, 1.9, 0.25, 11);
  scatterLayer(grassGeo(), 240, 2.4, 404, 12.2, 22, 0.6, 1.4, 0.05, 11);
  scatterLayer(mesa(merge), 26, 23, 510, 34, 86, 0.85, 2, 0.01, 2);
  scatterLayer(cactus(merge), 56, 10.8, 602, 14.5, 29, 0.7, 1.5, 0.07, 2);
  scatterLayer(tower(merge), 48, 12.5, 703, 26, 72, 0.78, 2.2, 0.02, 4);

  // Only sign the stronger bends. Three successive markers make the bend
  // legible from far back without turning every straight into a picket fence.
  addLayer(bendMarker(merge), 26, 23, (mesh, i, n) => {
    const z = -n * 23, road = roadAt(z);
    const sign = road.turn >= 0 ? 1 : -1;
    const show = Math.abs(road.turn) > 0.00245 && inlet(-z) < .1;
    dummy.position.set(road.x - sign * 11.6, road.y - (show ? 0 : 140), z);
    dummy.rotation.set(0, road.heading + (sign < 0 ? Math.PI : 0), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });

  // street lamps, alternating sides
  const LAMPS = 18, LAMP_GAP = 34;
  const glowPos = new Float32Array(LAMPS * 3);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPos, 3).setUsage(THREE.DynamicDrawUsage));
  const poolMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(9, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: glowTexture(), color: 0xff9c4a, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }),
    LAMPS,
  );
  poolMesh.frustumCulled = false;
  roadside.add(poolMesh);
  addLayer(lampGeo(), LAMPS, LAMP_GAP, (mesh, i, n) => {
    const side = n & 1 ? -1 : 1;
    const z = -n * LAMP_GAP;
    const road = roadAt(z);
    const off = Math.max(12.1, road.width / 2 + 5.1);
    const x = road.x + side * off;
    dummy.position.set(x, road.y, z);
    dummy.rotation.set(0, side > 0 ? 0 : Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const hx = x - side * 2.0;
    glowPos[i * 3] = hx; glowPos[i * 3 + 1] = road.y + 6.75; glowPos[i * 3 + 2] = z;
    glowGeo.attributes.position.needsUpdate = true;
    dummy.position.set(hx - side * 0.8, road.y + 0.06, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poolMesh.setMatrixAt(i, dummy.matrix);
    poolMesh.instanceMatrix.needsUpdate = true;
  });
  layers[layers.length - 1].mesh.castShadow = true;
  const glows = new THREE.Points(glowGeo, new THREE.PointsMaterial({
    map: glowTexture(), color: 0xffd9a0, size: 4.2, sizeAttenuation: true,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glows.frustumCulled = false;
  roadside.add(glows);

  function updateScenery(carZ) {
    for (const L of layers) {
      const first = Math.floor((-carZ - BEHIND) / L.spacing);
      if (first === L.first) continue;
      const last = first + L.count;
      // The window is shorter than one district. If neither endpoint belongs
      // to this layer, skip the entire draw (especially the city windows).
      const districts = (1 << districtAt((first - .5) * L.spacing)) | (1 << districtAt((last + .5) * L.spacing));
      L.mesh.visible = Boolean(L.districts & districts);
      if (!L.mesh.visible) { L.first = null; continue; }
      const previous = L.first;
      L.first = first;
      const start = previous !== null && first > previous ? Math.max(first, previous + L.count) : first;
      const stop = previous !== null && first < previous ? Math.min(last, previous) : last;
      for (let n = start; n < stop; n++) {
        const i = ((n % L.count) + L.count) % L.count;
        L.place(L.mesh, i, n);
      }
      L.mesh.instanceMatrix.needsUpdate = true;
      if (L.mesh.instanceColor) L.mesh.instanceColor.needsUpdate = true;
    }
  }
  function resetScenery() {
    for (const L of layers) L.first = null;
    terrainFirst = null;
  }

  // ----- wind streaks -----
  const STREAKS = 90;
  const sPos = new Float32Array(STREAKS * 6);
  const sCol = new Float32Array(STREAKS * 6);
  const streak = [];
  const sr = rng(999);
  for (let i = 0; i < STREAKS; i++) {
    const a = sr() * Math.PI * 2, rad = 5.5 + sr() * 9;
    streak.push({ x: Math.cos(a) * rad, y: Math.abs(Math.sin(a)) * rad * 0.65 + 0.4, z: -sr() * 70, len: 0.35 + sr() * 0.6 });
    sCol.set([1.0, 0.82, 0.66, 0, 0, 0], i * 6); // bright head, fading tail
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
  sGeo.setAttribute("color", new THREE.BufferAttribute(sCol, 3));
  const sMat = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const streaks = new THREE.LineSegments(sGeo, sMat);
  streaks.frustumCulled = false;
  streaks.visible = false;
  scene.add(streaks);

  let time = 0, lastZ = null, hadRoad = false, rush = 0;

  function update(dt, carState) {
    time += dt;
    const { x = 0, y = 0, z = 0, speed = 0, lateral = 0 } = carState;

    // rebuild scenery after a restart, or once the real road becomes available
    const hasRoad = !!globalThis.__road;
    if ((lastZ !== null && z > lastZ + 30) || hasRoad !== hadRoad) resetScenery();
    lastZ = z; hadRoad = hasRoad;
    if (hasRoad) roadside.position.set(0, 0, 0);
    else roadside.position.set(x - lateral, y, 0);
    updateTerrain(z);
    updateScenery(z);
    updateLandmarks(-z);
    updateWater(-z, time);
    updateSky(-z, sky, scene.fog, scene.background, hemi, sun, ridges);

    sky.material.uniforms.time.value = time;
    sky.position.copy(camera.position);
    ridges.position.set(camera.position.x, y - 6, camera.position.z);
    floor.position.set(x, y - 22, z);

    sun.position.set(x + SUN_DIR.x * 100 - 25, y + 35, z + SUN_DIR.z * 100);
    sun.target.position.set(x, y, z);
    fill.position.set(x + 30, y + 45, z + 70);
    fill.target.position.set(x, y, z);

    // FOV belongs to the chase camera. The world supplies only peripheral wind.
    const target = THREE.MathUtils.clamp((speed - 22) / 38, 0, 1);
    rush += (target - rush) * Math.min(1, dt * 4);
    streaks.visible = rush > 0.02;
    if (streaks.visible) {
      sMat.opacity = rush * rush * 0.38;
      streaks.position.set(x, y, z);
      const move = (speed * 1.7 + 10) * dt;
      for (let i = 0; i < STREAKS; i++) {
        const s = streak[i];
        s.z += move;
        if (s.z > 14) s.z -= 84;
        const k = i * 6;
        sPos[k] = sPos[k + 3] = s.x;
        sPos[k + 1] = sPos[k + 4] = s.y;
        sPos[k + 2] = s.z;
        sPos[k + 5] = s.z - s.len * (1 + rush * 3);
      }
      sGeo.attributes.position.needsUpdate = true;
    }

  }

  return { update };
}
