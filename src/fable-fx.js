import * as THREE from "three";

// Fable 5.2: pickups (coins + nitro cans), spark particles and speed streaks.
// Everything is pooled: nothing is allocated while driving.

const COIN_POOL = 48;
const PARTICLES = 260;
const STREAKS = 70;

export function createPickups(scene) {
  const root = new THREE.Group();
  root.name = "fable-pickups";
  scene.add(root);

  const coinGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 18);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xff9a00, emissiveIntensity: 1.1, metalness: 0.9, roughness: 0.25 });
  const canGeo = new THREE.OctahedronGeometry(0.95, 0);
  const canMat = new THREE.MeshStandardMaterial({ color: 0x4fe8ff, emissive: 0x19b8ff, emissiveIntensity: 2.2, metalness: 0.4, roughness: 0.2 });
  const haloGeo = new THREE.RingGeometry(1.15, 1.4, 24);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });

  const items = [];
  for (let i = 0; i < COIN_POOL; i++) {
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.visible = false;
    root.add(mesh);
    items.push({ mesh, live: false, z: 0, lateral: 0, can: false });
  }
  const cans = [];
  for (let i = 0; i < 3; i++) {
    const mesh = new THREE.Mesh(canGeo, canMat);
    mesh.add(new THREE.Mesh(haloGeo, haloMat));
    mesh.visible = false;
    root.add(mesh);
    cans.push({ mesh, live: false, z: 0, lateral: 0, can: true });
  }

  let nextZ = -45;
  let time = 0;
  let sinceCan = 0;
  const out = { coins: 0, cans: 0, x: 0, y: 0, z: 0 };

  function free(list) {
    for (let i = 0; i < list.length; i++) if (!list[i].live) return list[i];
    return null;
  }

  function spawnGroup(laneWidth) {
    const lane = (Math.random() * 3) | 0;
    const pattern = Math.random();
    const count = 5 + ((Math.random() * 4) | 0);
    let toLane = lane;
    if (pattern > 0.55) toLane = Math.max(0, Math.min(2, lane + (Math.random() < 0.5 ? -1 : 1)));
    for (let i = 0; i < count; i++) {
      const c = free(items);
      if (!c) break;
      const u = count > 1 ? i / (count - 1) : 0;
      const eased = u * u * (3 - 2 * u);
      c.live = true;
      c.z = nextZ - i * 6.5;
      c.lateral = ((lane - 1) + (toLane - lane) * eased) * laneWidth;
      c.mesh.visible = true;
    }
    sinceCan++;
    if (sinceCan >= 4 && Math.random() < 0.55) {
      const can = free(cans);
      if (can) {
        sinceCan = 0;
        can.live = true;
        can.z = nextZ - count * 6.5 - 14;
        can.lateral = (((Math.random() * 3) | 0) - 1) * laneWidth;
        can.mesh.visible = true;
      }
    }
    nextZ -= count * 6.5 + 55 + Math.random() * 70;
  }

  function step(list, carState, road, reach, pull, dt) {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c.live) continue;
      const dz = c.z - carState.z;
      if (dz > 14) { c.live = false; c.mesh.visible = false; continue; }
      const dl = c.lateral - carState.lateral;
      // Magnet: coins slide toward the car when close (stronger during nitro).
      if (pull > 0 && dz > -22 && dz < 4 && Math.abs(dl) < pull) c.lateral -= Math.sign(dl) * Math.min(Math.abs(dl), 16 * dt);
      if (Math.abs(dz) < 2.9 && Math.abs(dl) < reach) {
        c.live = false;
        c.mesh.visible = false;
        out.x = c.mesh.position.x; out.y = c.mesh.position.y; out.z = c.mesh.position.z;
        if (c.can) out.cans++; else out.coins++;
        continue;
      }
      const info = road.getInfo(c.z);
      const bob = Math.sin(time * 3 + c.z * 0.3) * 0.12;
      c.mesh.position.set(info.x + c.lateral, info.y + (c.can ? 1.35 : 1.0) + bob, c.z);
      c.mesh.rotation.y = time * (c.can ? 2.2 : 3.4) + c.z * 0.2;
    }
  }

  return {
    update(dt, carState, road, magnet) {
      time += dt;
      out.coins = 0; out.cans = 0;
      const laneWidth = road.laneWidth || 4.5;
      let guard = 0;
      while (nextZ > carState.z - 260 && guard++ < 4) spawnGroup(laneWidth);
      step(items, carState, road, magnet ? 2.6 : 1.9, magnet ? 6 : 2.6, dt);
      step(cans, carState, road, 2.3, 0, dt);
      return out;
    },
    reset() {
      for (const c of items) { c.live = false; c.mesh.visible = false; }
      for (const c of cans) { c.live = false; c.mesh.visible = false; }
      nextZ = -45;
      sinceCan = 0;
    },
  };
}

export function createFx(scene, camera) {
  // ---- spark particles (world space) ----
  const pos = new Float32Array(PARTICLES * 3);
  const col = new Float32Array(PARTICLES * 3);
  const vel = new Float32Array(PARTICLES * 3);
  const life = new Float32Array(PARTICLES);
  const base = new Float32Array(PARTICLES * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dctx = dot.getContext("2d");
  const grad = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.35, "rgba(255,255,255,.75)"); grad.addColorStop(1, "rgba(255,255,255,0)");
  dctx.fillStyle = grad; dctx.fillRect(0, 0, 32, 32);
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.42, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  points.frustumCulled = false;
  scene.add(points);
  for (let i = 0; i < PARTICLES; i++) pos[i * 3 + 1] = -9999;
  let cursor = 0;
  const tmp = new THREE.Color();

  function burst(x, y, z, color, count, power, forward, lifeScale) {
    tmp.set(color);
    for (let n = 0; n < count; n++) {
      const i = cursor;
      cursor = (cursor + 1) % PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const up = Math.random();
      const sp = power * (0.35 + Math.random() * 0.65);
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vel[i * 3] = Math.cos(a) * sp;
      vel[i * 3 + 1] = up * sp * 1.1 + 1;
      vel[i * 3 + 2] = Math.sin(a) * sp + (forward || 0);
      base[i * 3] = tmp.r; base[i * 3 + 1] = tmp.g; base[i * 3 + 2] = tmp.b;
      life[i] = (0.45 + Math.random() * 0.55) * (lifeScale || 1);
    }
  }

  // ---- speed streaks (camera space) ----
  scene.add(camera);
  const sPos = new Float32Array(STREAKS * 6);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  const sMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const streaks = new THREE.LineSegments(sGeo, sMat);
  streaks.frustumCulled = false;
  streaks.renderOrder = 5;
  camera.add(streaks);
  const sx = new Float32Array(STREAKS), sy = new Float32Array(STREAKS), sz = new Float32Array(STREAKS);
  function seedStreak(i, far) {
    const a = Math.random() * Math.PI * 2;
    const r = 2.2 + Math.random() * 5.5;
    sx[i] = Math.cos(a) * r * 1.2;
    sy[i] = Math.sin(a) * r;
    sz[i] = far ? -60 - Math.random() * 20 : -Math.random() * 70;
  }
  for (let i = 0; i < STREAKS; i++) seedStreak(i, false);

  return {
    burst,
    update(dt, speed, intensity, nitro) {
      for (let i = 0; i < PARTICLES; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        const k = i * 3;
        if (life[i] <= 0) { pos[k + 1] = -9999; continue; }
        vel[k + 1] -= 16 * dt;
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        const f = Math.min(1, life[i] * 2.2);
        col[k] = base[k] * f; col[k + 1] = base[k + 1] * f; col[k + 2] = base[k + 2] * f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;

      sMat.opacity += (intensity * (nitro ? 0.7 : 0.2) - sMat.opacity) * Math.min(1, dt * 6);
      sMat.color.setHex(nitro ? 0x8fefff : 0xfff1dc);
      streaks.visible = sMat.opacity > 0.01;
      if (streaks.visible) {
        const len = 1.5 + speed * (nitro ? 0.16 : 0.09);
        for (let i = 0; i < STREAKS; i++) {
          sz[i] += speed * dt * 1.25;
          if (sz[i] > 0) seedStreak(i, true);
          const k = i * 6;
          sPos[k] = sx[i]; sPos[k + 1] = sy[i]; sPos[k + 2] = sz[i];
          sPos[k + 3] = sx[i] * 1.02; sPos[k + 4] = sy[i] * 1.02; sPos[k + 5] = sz[i] - len;
        }
        sGeo.attributes.position.needsUpdate = true;
      }
    },
  };
}

// Neon checkpoint arch at every zone line, plus a glowing "YOUR BEST" line on the road.
export function createGates(scene) {
  function label(text, color) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 128;
    const g = c.getContext("2d");
    g.font = "900 italic 60px system-ui,Segoe UI,Arial,sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = color; g.shadowBlur = 24;
    g.fillStyle = "#fff";
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sprite.scale.set(13, 3.25, 1);
    sprite.userData.draw = (t) => { g.clearRect(0, 0, 512, 128); g.fillText(t, 256, 66); g.fillText(t, 256, 66); tex.needsUpdate = true; };
    sprite.userData.draw(text);
    return sprite;
  }
  const neon = new THREE.MeshBasicMaterial({ color: 0x4fe8ff, fog: false });
  const arch = new THREE.Group();
  const pillarGeo = new THREE.BoxGeometry(0.5, 8, 0.5);
  const left = new THREE.Mesh(pillarGeo, neon); left.position.set(-8.6, 4, 0);
  const right = new THREE.Mesh(pillarGeo, neon); right.position.set(8.6, 4, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(17.7, 0.5, 0.5), neon); beam.position.set(0, 8, 0);
  const archLabel = label("ZONE 2", "#19b8ff"); archLabel.position.set(0, 10.2, 0);
  arch.add(left, right, beam, archLabel);
  arch.visible = false;
  scene.add(arch);

  const best = new THREE.Group();
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.6), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
  strip.rotation.x = -Math.PI / 2; strip.position.y = 0.2;
  const bestLabel = label("YOUR BEST", "#ff9a00"); bestLabel.position.set(0, 4.2, 0);
  best.add(strip, bestLabel);
  best.visible = false;
  scene.add(best);

  let archZone = 0, bestDist = 0;
  function put(group, road, z) {
    const info = road.getInfo(z);
    group.position.set(info.x, info.y, z);
    group.rotation.y = info.heading || 0;
  }
  return {
    // zone = the zone the player is in now; the arch stands at the start of the next one.
    update(road, zone, zoneLength, time, names) {
      if (zone !== archZone) {
        archZone = zone;
        archLabel.userData.draw(names ? names[zone % names.length].toUpperCase() : "ZONE " + (zone + 1));
        put(arch, road, -zone * zoneLength);
        arch.visible = true;
      }
      strip.material.opacity = 0.6 + Math.sin(time * 6) * 0.25;
    },
    setBest(road, dist) {
      bestDist = dist;
      best.visible = dist > 150;
      if (best.visible) put(best, road, -dist);
    },
    hideBest() { best.visible = false; },
    get best() { return bestDist; },
  };
}
