import * as THREE from "three";

// Traffic for Horizon Run. Cars and trucks share geometry, drive the same
// direction as the player (toward -Z), and stay slower so they can be caught.
// Lanes come from road.laneWidth. A slice of road always keeps a free lane.

const PLAYER_HALF_X = 1.0;
const PLAYER_HALF_Z = 2.2;
const MAX_ACTIVE = 12;
const POOL_CARS = 10;
const POOL_TRUCKS = 6;

const GEO = {
  carBody: new THREE.BoxGeometry(1.72, 0.44, 3.85),
  carCabin: new THREE.BoxGeometry(1.46, 0.38, 1.58),
  carGlass: new THREE.BoxGeometry(1.3, 0.24, 1.32),
  carBumper: new THREE.BoxGeometry(1.76, 0.16, 0.18),
  truckCab: new THREE.BoxGeometry(1.92, 1.08, 1.78),
  truckBox: new THREE.BoxGeometry(2.02, 1.46, 4.95),
  truckGlass: new THREE.BoxGeometry(1.68, 0.4, 0.08),
  wheel: new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12),
  hub: new THREE.CylinderGeometry(0.15, 0.15, 0.28, 8),
  head: new THREE.BoxGeometry(0.3, 0.12, 0.08),
  tail: new THREE.BoxGeometry(0.34, 0.16, 0.08),
  blink: new THREE.BoxGeometry(0.14, 0.1, 0.08),
  shadow: new THREE.PlaneGeometry(2.05, 4.3),
};

const PAINTS = [0xc5363a, 0x2c62c4, 0xf3f0e8, 0x1b1e26, 0xe0a02e, 0x2f8b68, 0x6d3eab, 0xd06a32].map(
  (color) => new THREE.MeshStandardMaterial({ color, metalness: 0.48, roughness: 0.36 })
);
const MAT = {
  glass: new THREE.MeshStandardMaterial({ color: 0x152033, metalness: 0.85, roughness: 0.12 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x14161c, metalness: 0.3, roughness: 0.6 }),
  cab: new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.4, roughness: 0.48 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.9, metalness: 0.05 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xd5dde6, metalness: 0.85, roughness: 0.22 }),
  head: new THREE.MeshStandardMaterial({
    color: 0xfff6df,
    emissive: 0xffe7b0,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  }),
  tail: new THREE.MeshStandardMaterial({
    color: 0xff2430,
    emissive: 0xff1a22,
    emissiveIntensity: 1.35,
    roughness: 0.3,
  }),
  amber: new THREE.MeshStandardMaterial({
    color: 0xffb02e,
    emissive: 0xff9a00,
    emissiveIntensity: 1.8,
    roughness: 0.35,
  }),
  shadow: new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  }),
};

const FALLBACK = { x: 0, y: 0, heading: 0, width: 14 };
const result = { hit: false, nearMiss: 0, nearClose: false, nearSide: 0, smashed: 0, draft: false, scrape: 0, scrapeDepth: 0, fxX: 0, fxY: 0, fxZ: 0 };

function mesh(parent, geometry, material, x, y, z) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addWheel(parent, x, y, z) {
  const axle = new THREE.Group();
  axle.position.set(x, y, z);
  axle.rotation.z = Math.PI / 2;
  const tire = new THREE.Mesh(GEO.wheel, MAT.tire);
  axle.add(tire);
  axle.add(new THREE.Mesh(GEO.hub, MAT.chrome));
  parent.add(axle);
  return tire;
}

function buildCar(paint) {
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  mesh(group, GEO.carBody, paint, 0, 0.56, 0.02);
  mesh(group, GEO.carCabin, paint, 0, 0.94, 0.32);
  mesh(group, GEO.carGlass, MAT.glass, 0, 0.98, 0.22);
  mesh(group, GEO.carBumper, MAT.trim, 0, 0.36, -1.96);
  mesh(group, GEO.carBumper, MAT.trim, 0, 0.38, 1.96);
  mesh(group, GEO.head, MAT.head, -0.58, 0.58, -1.96);
  mesh(group, GEO.head, MAT.head, 0.58, 0.58, -1.96);
  mesh(group, GEO.tail, MAT.tail, -0.62, 0.62, 1.98);
  mesh(group, GEO.tail, MAT.tail, 0.62, 0.62, 1.98);
  const blinkL = [
    mesh(group, GEO.blink, MAT.amber, -0.8, 0.46, -1.96),
    mesh(group, GEO.blink, MAT.amber, -0.8, 0.56, 1.98),
  ];
  const blinkR = [
    mesh(group, GEO.blink, MAT.amber, 0.8, 0.46, -1.96),
    mesh(group, GEO.blink, MAT.amber, 0.8, 0.56, 1.98),
  ];
  const wheels = [
    addWheel(group, -0.82, 0.34, -1.22),
    addWheel(group, 0.82, 0.34, -1.22),
    addWheel(group, -0.82, 0.34, 1.22),
    addWheel(group, 0.82, 0.34, 1.22),
  ];
  const shadow = mesh(group, GEO.shadow, MAT.shadow, 0, 0.03, 0.05);
  shadow.rotation.x = -Math.PI / 2;
  return { group, wheels, blinkL, blinkR, halfX: 0.9, halfZ: 2.08, kind: "car" };
}

function buildTruck(paint) {
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  mesh(group, GEO.truckCab, MAT.cab, 0, 0.96, -2.52);
  mesh(group, GEO.truckGlass, MAT.glass, 0, 1.14, -3.4);
  mesh(group, GEO.truckBox, paint, 0, 1.2, 0.82);
  mesh(group, GEO.carBumper, MAT.trim, 0, 0.4, -3.42);
  mesh(group, GEO.head, MAT.head, -0.64, 0.55, -3.44);
  mesh(group, GEO.head, MAT.head, 0.64, 0.55, -3.44);
  mesh(group, GEO.tail, MAT.tail, -0.72, 0.72, 3.32);
  mesh(group, GEO.tail, MAT.tail, 0.72, 0.72, 3.32);
  const blinkL = [
    mesh(group, GEO.blink, MAT.amber, -0.9, 0.48, -3.44),
    mesh(group, GEO.blink, MAT.amber, -0.92, 0.58, 3.32),
  ];
  const blinkR = [
    mesh(group, GEO.blink, MAT.amber, 0.9, 0.48, -3.44),
    mesh(group, GEO.blink, MAT.amber, 0.92, 0.58, 3.32),
  ];
  const wheels = [
    addWheel(group, -0.9, 0.34, -2.35),
    addWheel(group, 0.9, 0.34, -2.35),
    addWheel(group, -0.9, 0.34, 0.2),
    addWheel(group, 0.9, 0.34, 0.2),
    addWheel(group, -0.9, 0.34, 1.45),
    addWheel(group, 0.9, 0.34, 1.45),
  ];
  const shadow = mesh(group, GEO.shadow, MAT.shadow, 0, 0.03, 0.2);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.12, 1.65, 1);
  return { group, wheels, blinkL, blinkR, halfX: 1.06, halfZ: 3.45, kind: "truck" };
}

function hideBlinkers(v) {
  v.blinkL[0].visible = false;
  v.blinkL[1].visible = false;
  v.blinkR[0].visible = false;
  v.blinkR[1].visible = false;
}

export function createTraffic(scene) {
  const root = new THREE.Group();
  root.name = "traffic";
  if (scene) scene.add(root);

  const active = [];
  const flying = [];
  const pool = [];
  const occ = [false, false, false];
  let spawnTimer = 0.2;
  let seeded = false;
  let blinkTime = 0;

  for (let i = 0; i < POOL_CARS; i++) {
    const v = buildCar(PAINTS[i % PAINTS.length]);
    v.group.visible = false;
    hideBlinkers(v);
    root.add(v.group);
    pool.push(v);
  }
  for (let i = 0; i < POOL_TRUCKS; i++) {
    const v = buildTruck(PAINTS[(i + 3) % PAINTS.length]);
    v.group.visible = false;
    hideBlinkers(v);
    root.add(v.group);
    pool.push(v);
  }

  function roadAt(road, z) {
    if (road && typeof road.getInfo === "function") {
      const info = road.getInfo(z);
      if (info) return info;
    }
    return FALLBACK;
  }

  function laneWidthOf(road) {
    const w = road && road.laneWidth;
    return w && w > 0 ? w : 4.5;
  }

  function laneLat(lane, laneWidth) {
    return (lane - 1) * laneWidth;
  }

  function nearestLane(lateral, laneWidth) {
    let lane = Math.round(lateral / laneWidth) + 1;
    if (lane < 0) lane = 0;
    if (lane > 2) lane = 2;
    return lane;
  }

  function acquire(kind) {
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].kind !== kind) continue;
      const v = pool[i];
      pool[i] = pool[pool.length - 1];
      pool.pop();
      return v;
    }
    return null;
  }

  function release(v) {
    v.group.visible = false;
    v.phase = "cruise";
    v.blinkSide = 0;
    hideBlinkers(v);
    pool.push(v);
  }

  function targetCount(distance) {
    const n = 5 + Math.floor(distance / 520);
    return n > MAX_ACTIVE ? MAX_ACTIVE : n;
  }

  function pickSpeed(distance, truck) {
    const ramp = distance > 3000 ? 1 : distance / 3000;
    let speed = 13 + ramp * 9 + Math.random() * 7; // stays well under the player so passes stay fast and risky
    if (truck) speed *= 0.8;
    if (speed > 42) speed = 42;
    return speed;
  }

  // True when another vehicle already owns this lane near z, or moving into it
  // would fill the last open lane (a wall the player cannot pass).
  function blocked(z, lane, laneWidth, self, windowZ) {
    occ[0] = false;
    occ[1] = false;
    occ[2] = false;
    const lat = laneLat(lane, laneWidth);
    for (let i = 0; i < active.length; i++) {
      const o = active[i];
      if (o === self) continue;
      const near = Math.abs(o.z - z) < windowZ + o.halfZ;
      if (!near) continue;
      occ[nearestLane(o.lateral, laneWidth)] = true;
      if (o.phase !== "cruise") occ[o.targetLane] = true;
      if (Math.abs(o.lateral - lat) < laneWidth * 0.48) return true;
    }
    if (occ[lane]) return true;
    let open = 0;
    for (let i = 0; i < 3; i++) if (!occ[i]) open++;
    // Spawning or entering this lane would leave zero gaps.
    if (!self && open <= 1) return true;
    if (self && occ[0] && occ[1] && occ[2]) return true;
    if (self) {
      let other = 0;
      for (let i = 0; i < 3; i++) if (i !== self.lane && occ[i]) other++;
      if (other >= 2) return true;
    }
    return false;
  }

  function launch(road, z, lane, kind, distance) {
    const laneWidth = laneWidthOf(road);
    const v = acquire(kind);
    if (!v) return false;
    v.z = z;
    v.lane = lane;
    v.lateral = laneLat(lane, laneWidth);
    v.speed = pickSpeed(distance, kind === "truck");
    v.phase = "cruise";
    v.phaseT = 0;
    v.cooldown = 1.6 + Math.random() * 3.2;
    v.targetLane = lane;
    v.blinkSide = 0;
    v.passed = false;
    v.fromLat = v.lateral;
    v.group.visible = true;
    hideBlinkers(v);
    place(v, road);
    active.push(v);
    return true;
  }

  function place(v, road) {
    const info = roadAt(road, v.z);
    const ahead = roadAt(road, v.z - 3);
    v.group.position.set(info.x + v.lateral, info.y, v.z);
    v.group.rotation.y = info.heading || 0;
    v.group.rotation.x = Math.atan2((ahead.y || 0) - (info.y || 0), 3);
  }

  function seed(road, carZ, distance) {
    const plan = [
      { kind: "car", lane: 1, ahead: 72 },
      { kind: "truck", lane: 0, ahead: 130 },
      { kind: "car", lane: 2, ahead: 188 },
      { kind: "car", lane: 1, ahead: 250 },
      { kind: "car", lane: 0, ahead: 320 },
    ];
    const laneWidth = laneWidthOf(road);
    for (let i = 0; i < plan.length; i++) {
      const item = plan[i];
      const z = carZ - item.ahead;
      if (!blocked(z, item.lane, laneWidth, null, 20) && launch(road, z, item.lane, item.kind, distance) && i === 0) {
        // The opening car holds the centre lane so a straight-line nitro start always gets its smash.
        active[active.length - 1].cooldown = 30;
      }
    }
  }

  function trySpawn(road, carZ, carSpeed, distance) {
    if (active.length >= targetCount(distance)) return;
    const laneWidth = laneWidthOf(road);
    const lead = 64 + Math.min(110, Math.max(0, carSpeed) * 2);
    for (let attempt = 0; attempt < 4; attempt++) {
      const lane = (Math.random() * 3) | 0;
      const z = carZ - lead - 18 * attempt - Math.random() * 36;
      if (z > carZ - 48) continue;
      if (blocked(z, lane, laneWidth, null, 22)) continue;
      const kind = Math.random() < 0.28 ? "truck" : "car";
      if (launch(road, z, lane, kind, distance)) return;
      if (launch(road, z, lane, kind === "truck" ? "car" : "truck", distance)) return;
    }
  }

  // Different speeds would otherwise let three lanes bunch into a wall.
  // If both other lanes are filled just ahead, this car eases off and trails.
  function holdBack(laneWidth, carZ) {
    for (let i = 0; i < active.length; i++) {
      const v = active[i];
      const mine = nearestLane(v.lateral, laneWidth);
      let seen = 0;
      let anchor = -1e9;
      let cap = v.speed;
      for (let lane = 0; lane < 3; lane++) {
        if (lane === mine) continue;
        let found = false;
        for (let j = 0; j < active.length; j++) {
          if (j === i) continue;
          const o = active[j];
          const there = nearestLane(o.lateral, laneWidth) === lane || (o.phase !== "cruise" && o.targetLane === lane);
          if (!there) continue;
          const dz = v.z - o.z;
          if (dz < -3 || dz > 20) continue;
          found = true;
          const trail = o.z + 16;
          if (trail > anchor) anchor = trail;
          if (o.speed < cap) cap = o.speed;
        }
        if (found) seen++;
      }
      if (seen < 2) continue;
      if (v.speed > cap) v.speed = cap;
      if (v.z >= anchor) continue;
      const limit = carZ - 10;
      const spot = anchor < limit ? anchor : limit;
      if (spot > v.z) v.z = spot;
    }
  }

  function separate(laneWidth) {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < active.length; i++) {
        const v = active[i];
        for (let j = 0; j < active.length; j++) {
          if (i === j) continue;
          const o = active[j];
          const dz = v.z - o.z;
          if (dz <= 0) continue;
          if (Math.abs(v.lateral - o.lateral) > laneWidth * 0.42) continue;
          const minGap = v.halfZ + o.halfZ + 1.8;
          if (dz >= minGap) continue;
          v.z += Math.min(3.5, minGap - dz);
          if (v.speed > o.speed) v.speed = o.speed;
        }
      }
    }
  }

  function pose(v, road) {
    place(v, road);
    if (v.phase === "move") {
      const u = v.phaseT / 1.15;
      const wave = Math.sin((u > 1 ? 1 : u) * Math.PI);
      v.group.rotation.y += v.blinkSide * wave * 0.1;
    }
  }

  function tick(v, step, laneWidth, flashOn, distance) {
    v.z -= v.speed * step;

    if (v.phase === "cruise") {
      v.lateral = laneLat(v.lane, laneWidth);
      v.cooldown -= step;
      if (v.cooldown <= 0) {
        v.cooldown = (distance > 1600 ? 1.3 : 2.4) + Math.random() * 2.2;
        if (Math.random() < 0.62) {
          const dir = v.lane <= 0 ? 1 : v.lane >= 2 ? -1 : Math.random() < 0.5 ? -1 : 1;
          const next = v.lane + dir;
          if (next >= 0 && next <= 2 && !blocked(v.z, next, laneWidth, v, 24)) {
            v.phase = "blink";
            v.phaseT = 0;
            v.targetLane = next;
            v.blinkSide = dir;
          }
        }
      }
    } else if (v.phase === "blink") {
      v.phaseT += step;
      if (v.phaseT >= 0.5) {
        if (blocked(v.z, v.targetLane, laneWidth, v, 22)) {
          v.phase = "cruise";
          v.blinkSide = 0;
          v.cooldown = 1.2;
        } else {
          v.phase = "move";
          v.phaseT = 0;
          v.fromLat = v.lateral;
        }
      }
    } else {
      v.phaseT += step;
      const u = v.phaseT / 1.15;
      const t = u >= 1 ? 1 : u * u * (3 - 2 * u);
      const target = laneLat(v.targetLane, laneWidth);
      v.lateral = v.fromLat + (target - v.fromLat) * t;
      if (u >= 1) {
        v.lane = v.targetLane;
        v.lateral = target;
        v.phase = "cruise";
        v.blinkSide = 0;
        v.cooldown = 2 + Math.random() * 2;
      }
    }

    const showL = v.blinkSide < 0 && flashOn;
    const showR = v.blinkSide > 0 && flashOn;
    v.blinkL[0].visible = showL;
    v.blinkL[1].visible = showL;
    v.blinkR[0].visible = showR;
    v.blinkR[1].visible = showR;

    const spin = v.speed * step * 2.9;
    for (let w = 0; w < v.wheels.length; w++) {
      const wheel = v.wheels[w];
      wheel.rotation.y += spin;
      if (wheel.rotation.y > 6.2832) wheel.rotation.y -= 6.2832;
    }
  }

  function overlaps(v, carZ, playerLat) {
    const dx = playerLat > v.lateral ? playerLat - v.lateral : v.lateral - playerLat;
    const dz = carZ > v.z ? carZ - v.z : v.z - carZ;
    return dx < PLAYER_HALF_X + v.halfX - 0.06 && dz < PLAYER_HALF_Z + v.halfZ - 0.12;
  }

  // Fable 5.2: a vehicle that was hit leaves the traffic logic and tumbles away.
  function fling(v, index, carSpeed, playerLat, power) {
    const last = active.pop();
    if (index < active.length) active[index] = last;
    const side = v.lateral >= playerLat ? 1 : -1;
    v.vz = -(carSpeed * 0.9 + 6 + 10 * power);
    v.vy = 7 + 6 * power;
    v.vx = side * (3 + 5 * power + Math.random() * 3);
    v.spinX = -(3 + Math.random() * 5) * power;
    v.spinZ = -side * (2 + Math.random() * 4);
    v.spinY = side * (1 + Math.random() * 3);
    v.flyT = 0;
    v.flyY = 0;
    hideBlinkers(v);
    flying.push(v);
  }

  function updateFlying(step, road) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const v = flying[i];
      v.flyT += step;
      v.vy -= 22 * step;
      v.flyY += v.vy * step;
      if (v.flyY < 0) { v.flyY = 0; v.vy = v.vy < -3 ? -v.vy * 0.42 : 0; v.vz *= 0.8; v.vx *= 0.7; }
      v.z += v.vz * step;
      v.lateral += v.vx * step;
      const info = roadAt(road, v.z);
      v.group.position.set(info.x + v.lateral, info.y + v.flyY + 0.4, v.z);
      v.group.rotation.x += v.spinX * step;
      v.group.rotation.z += v.spinZ * step;
      v.group.rotation.y += v.spinY * step;
      if (v.flyT > 2.4) {
        v.group.rotation.set(0, 0, 0);
        release(v);
        flying[i] = flying[flying.length - 1];
        flying.pop();
      }
    }
  }

  function update(dt, carState, road, opts) {
    const smash = !!(opts && opts.smash);
    const step = dt > 0.05 ? 0.05 : dt > 0 ? dt : 0;
    blinkTime += step;
    const flashOn = ((blinkTime * 2.5) % 1) < 0.5;

    const carZ = carState && Number.isFinite(carState.z) ? carState.z : 0;
    const carSpeed = carState && Number.isFinite(carState.speed) ? carState.speed : 0;
    const distance = carZ < 0 ? -carZ : 0;
    const laneWidth = laneWidthOf(road);

    let playerLat = 0;
    if (carState && Number.isFinite(carState.lateral)) playerLat = carState.lateral;
    else if (carState && Number.isFinite(carState.x)) playerLat = carState.x - roadAt(road, carZ).x;

    if (!seeded) {
      seeded = true;
      seed(road, carZ, distance);
    }

    for (let i = active.length - 1; i >= 0; i--) {
      const v = active[i];
      tick(v, step, laneWidth, flashOn, distance);
      if (v.z > carZ + 32) {
        release(v);
        const last = active.pop();
        if (i < active.length) active[i] = last;
      }
    }

    separate(laneWidth);
    holdBack(laneWidth, carZ);

    let hit = false;
    result.nearMiss = 0;
    result.nearClose = false;
    result.smashed = 0;
    result.draft = false;
    result.scrape = 0;
    for (let i = active.length - 1; i >= 0; i--) {
      const v = active[i];
      pose(v, road);
      if (overlaps(v, carZ, playerLat)) {
        result.fxX = v.group.position.x; result.fxY = v.group.position.y + 0.8; result.fxZ = v.z;
        // A glancing side touch is survivable: main.js shoves the player off and breaks the combo.
        const depth = PLAYER_HALF_X + v.halfX - 0.06 - Math.abs(playerLat - v.lateral);
        if (smash) { result.smashed++; fling(v, i, carSpeed, playerLat, 1); }
        else if (depth < 0.55 && !hit) {
          result.scrape = playerLat >= v.lateral ? 1 : -1;
          result.scrapeDepth = depth;
          v.passed = true;
        }
        else if (!hit) { hit = true; fling(v, i, carSpeed, playerLat, 0.45); }
        continue;
      }
      // Slipstream: tucked in close behind a vehicle in the same lane.
      const behind = carZ - v.z - PLAYER_HALF_Z - v.halfZ;
      if (behind > 0 && behind < 15 && Math.abs(playerLat - v.lateral) < 1.25 && carSpeed > 14) result.draft = true;
      // Near miss: the player overtakes this vehicle with a thin side gap.
      if (!v.passed && carZ < v.z) {
        v.passed = true;
        const gap = Math.abs(playerLat - v.lateral) - PLAYER_HALF_X - v.halfX;
        if (gap < 2.3 && carSpeed - v.speed > 3) {
          result.nearMiss++;
          if (gap < 0.9) result.nearClose = true;
          result.nearSide = v.lateral >= playerLat ? 1 : -1;
          result.fxX = v.group.position.x; result.fxY = v.group.position.y + 0.8; result.fxZ = v.z;
        }
      }
    }
    updateFlying(step, road);

    if (active.length < targetCount(distance)) {
      spawnTimer -= step;
      if (spawnTimer <= 0) {
        spawnTimer = active.length < 4 ? 0.35 : 0.7;
        trySpawn(road, carZ, carSpeed, distance);
      }
    } else {
      spawnTimer = 0.45;
    }

    result.hit = hit;
    return result;
  }

  function reset() {
    for (let i = active.length - 1; i >= 0; i--) release(active[i]);
    active.length = 0;
    for (let i = flying.length - 1; i >= 0; i--) { flying[i].group.rotation.set(0, 0, 0); release(flying[i]); }
    flying.length = 0;
    result.nearMiss = 0; result.smashed = 0;
    seeded = false;
    spawnTimer = 0.15;
    blinkTime = 0;
    result.hit = false;
  }

  // Keeps wrecks tumbling while the game is in its crash slow-motion.
  function idle(dt, road) { updateFlying(dt > 0.05 ? 0.05 : dt > 0 ? dt : 0, road); }

  return { update, reset, idle, active };
}
