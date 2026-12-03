import * as THREE from "three";
import { createPickups, createFx, createGates } from "./fable-fx.js";
import { createAudio } from "./fable-audio.js";

const failures = [];
const failedSystems = new Set();
function reportFailure(system, error) {
  if (failedSystems.has(system)) return;
  failedSystems.add(system);
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  failures.push(`${system}: ${message}`);
  console.error(`[Horizon Run] ${system} disabled after an error`, error);
}

async function loadFactory(path, name, fallback) {
  try {
    const module = await import(path);
    if (typeof module[name] !== "function") throw new TypeError(`${name} is not exported`);
    return module[name];
  } catch (error) {
    reportFailure(`${path} import`, error);
    return fallback;
  }
}

function fallbackRoad(scene) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 2400),
    new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.95 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = -1100;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return {
    update() {},
    getInfo() { return { x: 0, y: 0, heading: 0, width: 14 }; },
    laneCount: 3,
    laneWidth: 4.5,
  };
}

function fallbackCar(scene) {
  const object = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.8, 4.4),
    new THREE.MeshStandardMaterial({ color: 0xe22636, roughness: 0.3 }),
  );
  scene.add(object);
  const state = { x: 0, y: 0, z: 0, heading: 0, speed: 0, lateral: 0, crashed: false };
  const reset = () => Object.assign(state, { x: 0, y: 0, z: 0, heading: 0, speed: 0, lateral: 0, crashed: false });
  return {
    object,
    state,
    halfSize: { x: 1, z: 2.2 },
    update(dt, input, road) {
      state.speed = THREE.MathUtils.clamp(state.speed + ((input.up ? 18 : 0) - (input.down ? 30 : 3)) * dt, 0, 50);
      state.lateral = THREE.MathUtils.clamp(state.lateral + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * dt * 10, -8, 8);
      state.z -= state.speed * dt;
      const info = road.getInfo(state.z);
      state.x = info.x + state.lateral;
      state.y = info.y;
      state.heading = info.heading;
      object.position.set(state.x, state.y + 0.45, state.z);
      object.rotation.y = state.heading;
    },
    reset,
  };
}

function fallbackTraffic() {
  return { update() { return { hit: false }; }, reset() {} };
}

function fallbackWorld(scene) {
  scene.background = new THREE.Color(0xd46f68);
  scene.fog = new THREE.Fog(0xd46f68, 80, 650);
  scene.add(new THREE.HemisphereLight(0xffc7a6, 0x302a4d, 2));
  return { update() {} };
}

function fallbackHud(root) {
  const readout = document.createElement("div");
  readout.className = "fallback-readout";
  const panel = document.createElement("button");
  panel.className = "fallback-panel";
  root.append(readout, panel);
  let action = null;
  const activate = () => {
    if (!action) return;
    const callback = action;
    action = null;
    panel.hidden = true;
    callback();
  };
  panel.addEventListener("click", activate);
  addEventListener("keydown", (event) => {
    if (event.code === "Space" || event.code === "Enter") activate();
  });
  return {
    update({ speed, score }) { readout.textContent = `${Math.round(speed)} KM/H  ·  ${score} M`; },
    showStart(onStart) { action = onStart; panel.textContent = "HORIZON RUN\nPress Space to drive"; panel.hidden = false; },
    showGameOver(score, onRestart) { action = onRestart; panel.textContent = `WRECKED\n${score} M\nPress Space to run again`; panel.hidden = false; },
    hide() { panel.hidden = true; action = null; },
    engine() {},
    crash() {},
  };
}

const [
  createRoad,
  createCar,
  createTraffic,
  createWorld,
  createHud,
] = await Promise.all([
  loadFactory("./road.js", "createRoad", fallbackRoad),
  loadFactory("./car.js", "createCar", fallbackCar),
  loadFactory("./traffic.js", "createTraffic", fallbackTraffic),
  loadFactory("./world.js", "createWorld", fallbackWorld),
  loadFactory("./hud.js", "createHud", fallbackHud),
]);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById("game").appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3000);
camera.rotation.order = "YXZ";

function safelyCreate(name, factory, fallback, ...args) {
  try {
    const value = factory(...args);
    if (!value) throw new TypeError("factory returned no value");
    return value;
  } catch (error) {
    reportFailure(`${name} creation`, error);
    return fallback(...args);
  }
}

const road = safelyCreate("road", createRoad, fallbackRoad, scene);
globalThis.__road = road;
const car = safelyCreate("car", createCar, fallbackCar, scene);
const traffic = safelyCreate("traffic", createTraffic, fallbackTraffic, scene);
const world = safelyCreate("world", createWorld, fallbackWorld, scene, renderer, camera);
const hud = safelyCreate("HUD", createHud, fallbackHud, document.getElementById("hud"));

const shadowLight = scene.children.find((child) => child.isDirectionalLight);
if (shadowLight) {
  shadowLight.castShadow = true;
  shadowLight.shadow.mapSize.set(1024, 1024);
  shadowLight.shadow.camera.near = 1;
  shadowLight.shadow.camera.far = 260;
  shadowLight.shadow.camera.left = -18;
  shadowLight.shadow.camera.right = 18;
  shadowLight.shadow.camera.top = 18;
  shadowLight.shadow.camera.bottom = -18;
  shadowLight.shadow.bias = -0.0004;
  shadowLight.shadow.normalBias = 0.025;
}
scene.traverse((child) => {
  if (child.isMesh && child.material?.transparent !== true) child.receiveShadow = true;
});
car.object?.traverse?.((child) => {
  if (!child.isMesh) return;
  child.castShadow = true;
  child.receiveShadow = true;
});

addEventListener("resize", () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

const input = { left: false, right: false, up: false, down: false };
const keys = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down" };
function clearInput() {
  input.left = input.right = input.up = input.down = false;
}
addEventListener("keydown", (event) => {
  const action = keys[event.code];
  if (!action) return;
  event.preventDefault();
  input[action] = true;
}, { passive: false });
addEventListener("keyup", (event) => {
  const action = keys[event.code];
  if (!action) return;
  event.preventDefault();
  input[action] = false;
}, { passive: false });
addEventListener("blur", clearInput);
addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (event.code === "Space" || event.code === "ShiftLeft" || event.code === "ShiftRight" || event.code === "KeyN") fireNitro();
  if (event.code === "KeyM") audio.toggleMute();
});

// Touch controls (added after the swarm, so phone players can drive):
// hold anywhere to accelerate; hold the left or right third of the screen to steer.
document.body.style.touchAction = "none";
const touches = new Map();
function applyTouches() {
  if (!touches.size) { clearInput(); return; }
  input.up = true; input.down = false;
  input.left = input.right = false;
  for (const x of touches.values()) {
    if (x < innerWidth / 3) input.left = true;
    else if (x > innerWidth * 2 / 3) input.right = true;
  }
}
// A quick swipe up also fires nitro, so a steering thumb never has to leave the screen.
const swipes = new Map();
addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; touches.set(e.pointerId, e.clientX); swipes.set(e.pointerId, { y: e.clientY, t: performance.now() }); applyTouches(); });
addEventListener("pointermove", (e) => {
  if (!touches.has(e.pointerId)) return;
  touches.set(e.pointerId, e.clientX);
  const sw = swipes.get(e.pointerId);
  if (sw) {
    if (performance.now() - sw.t > 350) { sw.y = e.clientY; sw.t = performance.now(); }
    else if (sw.y - e.clientY > Math.max(70, innerHeight * 0.09)) { sw.y = e.clientY; sw.t = performance.now(); fireNitro(); }
  }
  applyTouches();
});
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => { swipes.delete(e.pointerId); if (touches.delete(e.pointerId)) applyTouches(); });
document.addEventListener("visibilitychange", () => {
  clearInput();
  audio.music(!document.hidden && gameState === "playing");
  lastTime = performance.now();
  accumulator = 0;
});

let gameState = "start";
let score = 0;
let bestDistance = 0;

// ---------------------------------------------------------------------------
// Fable 5.2 gameplay layer: combo, nitro, coins, missions, zones, juice.
// ---------------------------------------------------------------------------
const audio = createAudio();
const pickups = createPickups(scene);
const fx = createFx(scene, camera);
const gates = createGates(scene);
function loadBestDistance() { try { return parseFloat(localStorage.getItem("hr2-bestdist") || "0") || 0; } catch (e) { return 0; } }
let savedBestDistance = loadBestDistance();
let runsPlayed = 0;
try { runsPlayed = parseInt(localStorage.getItem("hr2-runs") || "0", 10) || 0; } catch (e) {}
const NITRO_TIME = 3.6;      // seconds a full bar lasts
const NITRO_MIN = 0.3;       // bar needed to fire
const COMBO_TIME = 4.5;
const ZONE_LENGTH = 1500;
const DISTRICTS = ["Sunset Sound", "Redrock Pass", "Midnight Mile", "Alpine Dawn"]; // Astra's four districts, one per zone
const run = {
  points: 0, lastDist: 0, combo: 1, comboT: 0, bestCombo: 1, nitro: 0, nitroOn: false, coins: 0, coinStreak: 0, coinStreakT: 0,
  nearMisses: 0, smashed: 0, missions: 0, zone: 1, time: 0, shake: 0, fov: 62, fastT: 0, crashT: 0, hintT: 0, missionIndex: 0, graceT: 0, draftT: 0, beatBest: false, flameT: 0, slowT: 0, hint: 0, spin: 0, scrapeT: 0, scrapes: 0, autoUsed: false, gravelT: 0,
  mission: null, missionValue: 0, missionDoneT: 0,
};
const MISSIONS = [
  { key: "near", text: (n) => `Near-miss ${n} cars`, goal: (lv) => 2 + lv },
  { key: "coins", text: (n) => `Grab ${n} coins`, goal: (lv) => 12 + lv * 6 },
  { key: "smash", text: (n) => `Smash ${n} car${n > 1 ? "s" : ""} with nitro`, goal: (lv) => 1 + lv },
  { key: "combo", text: (n) => `Reach a x${n} combo`, goal: (lv) => Math.min(10, 3 + lv) },
  { key: "fast", text: (n) => `Hold top speed for ${n} s`, goal: (lv) => 5 + lv * 3 },
];
function nextMission() {
  const def = MISSIONS[run.missionIndex % MISSIONS.length];
  const level = Math.floor(run.missionIndex / MISSIONS.length);
  const goal = def.goal(level);
  run.mission = { key: def.key, goal, text: def.text(goal) };
  run.missionValue = 0;
  run.missionIndex++;
}
function missionProgress(key, amount, absolute) {
  const m = run.mission;
  if (!m || m.key !== key || run.missionDoneT > 0) return;
  run.missionValue = absolute ? Math.max(run.missionValue, amount) : run.missionValue + amount;
  if (run.missionValue >= m.goal) {
    const bonus = 500 + run.missions * 250;
    run.missions++;
    run.points += bonus;
    if (!run.nitroOn) run.nitro = Math.min(1, run.nitro + 0.25);
    run.missionDoneT = 1.6;
    call("HUD mission", hud, "setMission", [`Done! +${bonus}`, 1, true]);
    call("HUD popup", hud, "popup", ["MISSION DONE", `+${bonus} and nitro`, "#3aff8a", 0]);
    audio.reward();
  }
}
function addCombo(n) {
  const was = run.combo;
  run.combo = Math.min(10, run.combo + n);
  run.comboT = COMBO_TIME;
  if (run.combo === 10 && was < 10) {
    run.points += 2500;
    call("HUD toast", hud, "toast", ["MAX COMBO", "x10 on everything  +2500"]);
    audio.reward();
  }
  if (run.combo > run.bestCombo) run.bestCombo = run.combo;
  missionProgress("combo", run.combo, true);
}
function fireNitro() {
  if (gameState !== "playing" || run.nitroOn || run.nitro < NITRO_MIN || run.time < 0.35) return;
  run.nitroOn = true;
  run.shake = Math.max(run.shake, 0.5);
  audio.nitro(true);
  call("HUD flash", hud, "flash", [0.35, "#8fefff"]);
  call("HUD popup", hud, "popup", ["NITRO!", "smash through traffic", "#4fe8ff", 0]);
}
function resetRunState() {
  Object.assign(run, { points: 0, lastDist: 0, combo: 1, comboT: 0, bestCombo: 1, nitro: 0.75, nitroOn: false, coins: 0, coinStreak: 0,
    coinStreakT: 0, nearMisses: 0, smashed: 0, missions: 0, zone: 1, time: 0, shake: 0, fastT: 0, crashT: 0, hintT: 0, missionIndex: 0, missionDoneT: 0, graceT: 0, draftT: 0, beatBest: false, flameT: 0, slowT: 0, hint: 0, spin: 0, scrapeT: 0, scrapes: 0, autoUsed: false, gravelT: 0 });
  gates.setBest(road, savedBestDistance);
  nextMission();
  pickups.reset();
  audio.zone(1);
  audio.nitro(false);
}
// Garage: paint colours unlock as you bank coins across runs.
const COLORS = [
  { name: "Horizon red", hex: 0xe31b2d, cost: 0 },
  { name: "Sunset orange", hex: 0xff7a1a, cost: 30 },
  { name: "Ocean blue", hex: 0x1c7dff, cost: 80 },
  { name: "Lime", hex: 0x7be01f, cost: 160 },
  { name: "Ultraviolet", hex: 0x8a3cff, cost: 300 },
  { name: "Pearl white", hex: 0xf2f4f8, cost: 500 },
  { name: "Midnight", hex: 0x14161f, cost: 800 },
  { name: "Solid gold", hex: 0xffc61a, cost: 1200 },
];
for (const c of COLORS) c.css = "#" + c.hex.toString(16).padStart(6, "0");
const store = {
  get(key, fallback) { try { const v = parseInt(localStorage.getItem(key) || "", 10); return Number.isFinite(v) ? v : fallback; } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, String(value)); } catch (e) {} },
};
const garage = { bank: store.get("hr2-bank", 0), selected: store.get("hr2-color", 0), fresh: [] };
// Find the car's paint materials once (the ones using the stock red), then tint them.
const paintMats = [];
car.object?.traverse?.((child) => {
  const m = child.material;
  if (m?.color && !paintMats.some((p) => p.mat === m) && m.color.r > 0.45 && m.color.g < 0.12 && m.color.b < 0.2 && !(m.emissiveIntensity > 0.5 && m.emissive?.r > 0.3)) {
    paintMats.push({ mat: m, base: m.color.clone() });
  }
});
const stockPaint = new THREE.Color(COLORS[0].hex);
function applyColor(index) {
  const c = COLORS[index] || COLORS[0];
  if (typeof car.setColor === "function") { try { car.setColor(c.hex); return; } catch (e) {} }
  for (const p of paintMats) {
    // Keep each material's own shade relative to the stock red (darker trim stays darker).
    const shade = Math.min(1.2, p.base.r / stockPaint.r);
    p.mat.color.setHex(c.hex).multiplyScalar(index === 0 ? 1 : shade);
    if (index === 0) p.mat.color.copy(p.base);
  }
}
if (!(COLORS[garage.selected] && COLORS[garage.selected].cost <= garage.bank)) garage.selected = 0;
applyColor(garage.selected);
call("HUD garage", hud, "setGarage", [{
  get: () => ({ colors: COLORS, bank: garage.bank, selected: garage.selected, fresh: garage.fresh }),
  pick(i) { garage.selected = i; store.set("hr2-color", i); applyColor(i); garage.fresh = garage.fresh.filter((n) => n !== i); },
}]);
function bankCoins(n) {
  const before = garage.bank;
  garage.bank += n;
  store.set("hr2-bank", garage.bank);
  garage.fresh = COLORS.map((c, i) => (c.cost > before && c.cost <= garage.bank ? i : -1)).filter((i) => i >= 0);
}
const trafficOpts = { smash: false };
globalThis.__hr = { run, car, traffic, fireNitro, get state() { return gameState; } };
function gameplayStep(dt, result) {
  run.time += dt;
  const state = car.state;
  const dist = Math.max(0, -(state.z || 0));
  const gained = Math.max(0, dist - run.lastDist);
  run.lastDist = Math.max(run.lastDist, dist);
  run.points += gained * run.combo * (run.nitroOn ? 2 : 1);

  if (result.nearMiss > 0) {
    for (let i = 0; i < result.nearMiss; i++) {
      addCombo(1);
      run.nearMisses++;
      const pts = (result.nearClose ? 200 : 100) * run.combo;
      run.points += pts;
      if (!run.nitroOn) run.nitro = Math.min(1, run.nitro + (result.nearClose ? 0.24 : 0.16));
      call("HUD popup", hud, "popup", [result.nearClose ? "INSANE!" : "NEAR MISS", `+${pts}`, result.nearClose ? "#ff5a3c" : "#ffd23a", result.nearSide]);
      missionProgress("near", 1);
    }
    audio.near(run.combo);
    try { navigator.vibrate?.(25); } catch (e) {}
    run.shake = Math.max(run.shake, result.nearClose ? 0.45 : 0.25);
    if (result.nearClose) run.slowT = 0.22;
    fx.burst(result.fxX, result.fxY, state.z, 0xffd23a, 14, 7, -state.speed * 0.8);
  }
  if (run.scrapeT > 0) run.scrapeT -= dt;
  if (result.scrape) {
    // Paint-swap: shove the car clear, lose some speed and the combo, but keep driving.
    state.lateral += result.scrape * (result.scrapeDepth + 0.14);
    fx.burst(state.x - result.scrape * 0.9, state.y + 0.6, state.z, 0xffb347, 5, 6, -state.speed * 0.85, 0.5);
    if (run.scrapeT <= 0) {
      run.scrapeT = 0.6;
      run.scrapes++;
      state.speed *= 0.88;
      run.shake = Math.max(run.shake, 0.7);
      call("HUD popup", hud, "popup", ["SCRAPE!", run.combo > 1 ? "combo lost" : "too close", "#ff5a3c", -result.scrape]);
      if (run.combo > 1) { run.combo = 1; run.comboT = 0; }
      audio.scrape();
      try { navigator.vibrate?.(60); } catch (e) {}
    }
  }
  if (result.smashed > 0) {
    for (let i = 0; i < result.smashed; i++) {
      addCombo(1);
      run.smashed++;
      const pts = 300 * run.combo;
      run.points += pts;
      call("HUD popup", hud, "popup", ["SMASH!", `+${pts}`, "#ff5a3c", 0]);
      missionProgress("smash", 1);
    }
    audio.smash();
    run.shake = Math.max(run.shake, 0.9);
    call("HUD flash", hud, "flash", [0.3, "#ffd9a0"]);
    fx.burst(result.fxX, result.fxY, result.fxZ, 0xff7a2a, 46, 15, -state.speed * 0.9);
    fx.burst(result.fxX, result.fxY, result.fxZ, 0xffffff, 16, 9, -state.speed * 0.9);
  }

  const got = pickups.update(dt, state, road, run.nitroOn);
  if (got.coins > 0) {
    run.coins += got.coins;
    run.coinStreak = run.coinStreakT > 0 ? run.coinStreak + got.coins : 1;
    run.coinStreakT = 0.9;
    run.points += 25 * run.combo * got.coins;
    if (!run.nitroOn) run.nitro = Math.min(1, run.nitro + 0.02 * got.coins);
    if (run.combo > 1) run.comboT = Math.min(COMBO_TIME, run.comboT + 0.25);
    audio.coin(run.coinStreak);
    fx.burst(got.x, got.y, got.z, 0xffd23a, 8, 5, -state.speed);
    missionProgress("coins", got.coins);
  }
  if (got.cans > 0) {
    run.nitro = Math.min(1, run.nitro + 0.4);
    run.points += 150 * run.combo;
    audio.reward();
    call("HUD popup", hud, "popup", ["NITRO +40%", "", "#4fe8ff", 0]);
    fx.burst(got.x, got.y, got.z, 0x4fe8ff, 26, 9, -state.speed);
  }
  if (run.coinStreakT > 0) run.coinStreakT -= dt;

  if (run.combo > 1) {
    run.comboT -= dt * (run.nitroOn ? 0.6 : 1);
    if (run.comboT <= 0) { run.combo = 1; audio.comboLost(); }
  }
  if (run.nitroOn) {
    run.nitro -= dt / NITRO_TIME;
    if (run.nitro <= 0) { run.nitro = 0; run.nitroOn = false; run.graceT = 1.0; audio.nitro(false); }
    // Blue flame out of the back of the car.
    run.flameT -= dt;
    if (run.flameT <= 0) {
      run.flameT = 0.03;
      const sin = Math.sin(state.heading || 0), cos = Math.cos(state.heading || 0);
      fx.burst(state.x + sin * 2.3, state.y + 0.45, state.z + cos * 2.3, Math.random() < 0.6 ? 0x4fe8ff : 0xffffff, 2, 1.8, -state.speed * 0.7, 0.22);
    }
  }
  if (run.graceT > 0) run.graceT -= dt;
  // Astra's car.js raises state.gravel when the car is deep in the shoulder and about to bog down.
  if (run.gravelT > 0) run.gravelT -= dt;
  if (state.gravel > 0.1 && run.gravelT <= 0) {
    run.gravelT = 2.5;
    call("HUD popup", hud, "popup", ["OFF ROAD", "steer back onto the road", "#ff5a3c", 0]);
  }

  // Very first run only: if a new player is about to rear-end a car, fire nitro for them once.
  // Everyone gets the smash in their first few seconds and learns what the button does.
  if (runsPlayed === 0 && !run.autoUsed && result.draft && !run.nitroOn && run.nitro >= NITRO_MIN && run.smashed === 0) {
    run.autoUsed = true;
    fireNitro();
  }

  // Slipstream: sit right behind a car to charge nitro, then pull out late for the near miss.
  if (result.draft && !run.nitroOn) {
    run.draftT += dt;
    run.nitro = Math.min(1, run.nitro + 0.11 * dt);
    run.points += 80 * run.combo * dt;
    if (run.combo > 1) run.comboT = Math.min(COMBO_TIME, run.comboT + dt);
    if (run.draftT > 0.35 && run.draftT - dt <= 0.35) { call("HUD popup", hud, "popup", ["SLIPSTREAM", "charging nitro", "#4fe8ff", 0]); audio.draft(); }
  } else if (run.draftT > 0) run.draftT = Math.max(0, run.draftT - dt * 3);

  if (!run.beatBest && savedBestDistance > 150 && dist > savedBestDistance) {
    run.beatBest = true;
    run.points += 2000;
    gates.hideBest();
    call("HUD toast", hud, "toast", ["NEW RECORD", "your furthest drive +2000"]);
    call("HUD flash", hud, "flash", [0.3, "#ffd23a"]);
    audio.reward();
  }
  if (state.speed > 52) { run.fastT += dt; missionProgress("fast", run.fastT, true); } else run.fastT = 0;
  if (run.missionDoneT > 0) { run.missionDoneT -= dt; if (run.missionDoneT <= 0) nextMission(); }

  // Coaching for new players: one tip at a time during the first runs.
  if (runsPlayed < 3) {
    if (run.hint === 0 && run.time > 0.8) { run.hint = 1; if (!run.nitroOn) call("HUD popup", hud, "popup", [hud.isTouch ? "SWIPE UP FOR NITRO" : "PRESS SPACE FOR NITRO", "smash straight through that car", "#4fe8ff", 0]); }
    else if (run.hint === 1 && run.time > 7 && !run.nitroOn) { run.hint = 2; call("HUD popup", hud, "popup", ["SQUEEZE PAST CARS", "close passes build your combo", "#fff", 0]); }
    else if (run.hint === 2 && run.time > 14 && !run.nitroOn) { run.hint = 3; call("HUD popup", hud, "popup", ["TUCK IN BEHIND A CAR", "slipstream charges nitro", "#4fe8ff", 0]); }
  }

  const zone = 1 + Math.floor(dist / ZONE_LENGTH);
  if (zone > run.zone) {
    run.zone = zone;
    audio.zone(zone);
    const bonus = 1000 * (zone - 1);
    run.points += bonus;
    if (!run.nitroOn) run.nitro = Math.min(1, run.nitro + 0.25);
    call("HUD toast", hud, "toast", [DISTRICTS[(zone - 1) % DISTRICTS.length].toUpperCase(), `Zone ${zone}  +${bonus} bonus`]);
    audio.reward();
  }
  score = Math.floor(run.points);
}
const MEDALS = [[150000, "Legend of the horizon"], [70000, "Road ace"], [25000, "Lane splitter"], [8000, "Sunday driver"], [0, "Learner plates"]];
function medalFor(points) { return MEDALS.find((m) => points >= m[0])[1]; }
function nextGoal(points) {
  const next = MEDALS.slice().reverse().find((m) => m[0] > points);
  return next ? `Next rank: ${next[1]} at ${next[0].toLocaleString("en-US")}` : "Top rank reached";
}
let lastTime = performance.now();
let accumulator = 0;
const FIXED_STEP = 1 / 120;
const MAX_FRAME = 0.1;

function call(system, target, method, args = [], fallback) {
  if (failedSystems.has(system)) return fallback;
  try {
    const fn = target?.[method];
    if (typeof fn !== "function") throw new TypeError(`${method}() is missing`);
    return fn.apply(target, args);
  } catch (error) {
    reportFailure(system, error);
    return fallback;
  }
}

function startRun() {
  clearInput();
  if (!run.mission) resetRunState();
  audio.music(true);
  gameState = "playing";
  call("HUD hide", hud, "hide");
  lastTime = performance.now();
  accumulator = 0;
}

function resetRun() {
  call("car reset", car, "reset");
  call("traffic reset", traffic, "reset");
  score = 0;
  bestDistance = 0;
  resetRunState();
  snapCamera();
  startRun();
}

function crash() {
  if (gameState !== "playing") return;
  gameState = "crashing";
  run.crashT = 1.15;
  run.shake = 1.4;
  run.spin = (car.state.speed || 0) * (Math.random() < 0.5 ? -1 : 1);
  if (run.nitroOn) { run.nitroOn = false; audio.nitro(false); }
  clearInput();
  car.state.crashed = true;
  call("HUD crash sound", hud, "crash");
  audio.crash();
  audio.music(false);
  call("HUD flash", hud, "flash", [0.85, "#fff"]);
  const s = car.state;
  fx.burst(s.x, s.y + 0.8, s.z - 2, 0xff7a2a, 70, 16, -s.speed * 0.5);
  fx.burst(s.x, s.y + 0.8, s.z - 2, 0xffffff, 30, 10, -s.speed * 0.5);
  try { navigator.vibrate?.(180); } catch (e) {}
}
function finishCrash() {
  gameState = "crashed";
  runsPlayed++;
  try { localStorage.setItem("hr2-runs", String(runsPlayed)); } catch (e) {}
  bankCoins(run.coins);
  if (bestDistance > savedBestDistance) {
    savedBestDistance = bestDistance;
    try { localStorage.setItem("hr2-bestdist", String(Math.floor(bestDistance))); } catch (e) {}
  }
  call("HUD game over", hud, "showGameOver", [score, resetRun, {
    distance: bestDistance, nearMisses: run.nearMisses, bestCombo: run.bestCombo, coins: run.coins,
    smashed: run.smashed, missions: run.missions, medal: medalFor(score), goal: nextGoal(score),
  }]);
}
call("HUD handlers", hud, "setHandlers", [{ nitro: fireNitro, mute: () => audio.toggleMute(), muted: audio.muted }]);

call("HUD start", hud, "showStart", [startRun]);

const desiredCamera = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
const roadUp = new THREE.Vector3(0, 1, 0);
let cameraReady = false;

function updateCamera(dt, instant = false) {
  const state = car.state;
  const speed01 = THREE.MathUtils.clamp((state.speed || 0) / 56, 0, 1) + (run.nitroOn ? 0.12 : 0);
  const heading = Number.isFinite(state.heading) ? state.heading : 0;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const sideInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const portraitBoost = THREE.MathUtils.clamp((0.9 - camera.aspect) * 1.5, 0, 0.45);
  const followDistance = 6.5 + speed01 * 1.9 - portraitBoost;
  const height = 2.75 + speed01 * 0.75 + portraitBoost * 2.2; // taller on phones so the car clears the dial

  desiredCamera.set(
    state.x + sin * followDistance - cos * sideInput * speed01 * 0.35,
    state.y + height,
    state.z + cos * followDistance + sin * sideInput * speed01 * 0.35,
  );
  desiredTarget.set(
    state.x - sin * (10 + speed01 * 11),
    state.y + 1.0 + speed01 * 0.4 - portraitBoost * 2.4,
    state.z - cos * (10 + speed01 * 11),
  );

  // The eased camera trails a moving car by speed / rate metres; lead the goal so the car stays big on phones.
  const followRate = 5.8 - Math.min(1, speed01) * 1.4;
  const lead = instant ? 0 : ((state.speed || 0) / followRate) * 0.62;
  desiredCamera.x -= sin * lead;
  desiredCamera.z -= cos * lead;
  const positionBlend = instant ? 1 : 1 - Math.exp(-dt * followRate);
  const targetBlend = instant ? 1 : 1 - Math.exp(-dt * 7.5);
  camera.position.lerp(desiredCamera, positionBlend);
  cameraTarget.lerp(desiredTarget, targetBlend);
  const lean = sideInput * speed01 * 0.055;
  camera.up.lerp(roadUp.set(-cos * lean, 1, sin * lean), instant ? 1 : 1 - Math.exp(-dt * 4.5)).normalize();
  camera.lookAt(cameraTarget);
  // Juice: field of view opens up with speed and nitro, and the camera shakes on impacts.
  const fovTarget = 62 + Math.min(1, speed01) * 6 + (run.nitroOn ? 9 : 0);
  run.fov += (fovTarget - run.fov) * (instant ? 1 : 1 - Math.exp(-dt * 5));
  if (Math.abs(camera.fov - run.fov) > 0.02) { camera.fov = run.fov; camera.updateProjectionMatrix(); }
  if (run.shake > 0.001 && !instant) {
    const k = run.shake * 0.22;
    camera.position.x += (Math.random() - 0.5) * k;
    camera.position.y += (Math.random() - 0.5) * k;
    camera.rotation.z += (Math.random() - 0.5) * run.shake * 0.03;
    run.shake *= Math.exp(-dt * 6);
  }
  cameraReady = true;
}

function snapCamera() {
  cameraReady = false;
  updateCamera(1, true);
}

function physicsStep(dt) {
  if (gameState !== "playing") return;
  // Nitro: car.js reads state.boost and gives real thrust (agreed with Astra on the board).
  car.state.boost = run.nitroOn;
  call("car update", car, "update", [dt, input, road]);
  trafficOpts.smash = run.nitroOn || run.graceT > 0;
  const result = call("traffic update", traffic, "update", [dt, car.state, road, trafficOpts], { hit: false });
  bestDistance = Math.max(bestDistance, Math.max(0, -(car.state.z || 0)));
  try { gameplayStep(dt, result || {}); } catch (error) { reportFailure("gameplay", error); score = Math.floor(bestDistance); }
  if (result?.hit || car.state.crashed) crash();
}

snapCamera();
renderer.setAnimationLoop((time) => {
  const frameDt = Math.min(MAX_FRAME, Math.max(0, (time - lastTime) / 1000));
  lastTime = time;
  if (run.slowT > 0) run.slowT -= frameDt;
  accumulator = Math.min(accumulator + frameDt * (run.slowT > 0 ? 0.35 : 1), MAX_FRAME);
  while (accumulator >= FIXED_STEP) {
    physicsStep(FIXED_STEP);
    accumulator -= FIXED_STEP;
  }

  if (gameState === "crashing") {
    run.crashT -= frameDt;
    call("traffic idle", traffic, "idle", [frameDt * 0.35, road]);
    // The wrecked car slides on and spins out in slow motion.
    if (car.object && Number.isFinite(run.spin)) {
      const slide = Math.abs(run.spin) * frameDt * 0.3;
      const s = car.state;
      s.z -= slide * Math.cos(s.heading || 0);
      const info = road.getInfo(s.z);
      car.object.position.z = s.z;
      car.object.position.x += (info.x + s.lateral - car.object.position.x) * 0.5;
      car.object.position.y = info.y + (car.object.position.y - s.y);
      s.x = info.x + s.lateral; s.y = info.y;
      car.object.rotation.y += run.spin * 0.11 * frameDt;
      run.spin *= Math.exp(-frameDt * 2.2);
    }
    if (run.crashT <= 0) finishCrash();
  }
  const playing = gameState === "playing";
  const kmhScale = 1;
  const drive01 = THREE.MathUtils.clamp((car.state.speed || 0) / 56, 0, 1);
  fx.update(frameDt, (car.state.speed || 0) * kmhScale, playing ? Math.max(0, drive01 - 0.55) / 0.45 : 0, run.nitroOn);
  audio.intensity(playing ? Math.min(1, drive01 * 0.45 + (run.combo - 1) * 0.07 + (run.nitroOn ? 0.4 : 0)) : 0.2);
  gates.update(road, run.zone, ZONE_LENGTH, time / 1000, DISTRICTS);
  call("HUD combo", hud, "setCombo", [run.combo, run.combo > 1 ? Math.max(0, run.comboT / COMBO_TIME) : 0]);
  call("HUD nitro", hud, "setNitro", [run.nitro, run.nitroOn, run.nitro >= NITRO_MIN]);
  if (run.mission && run.missionDoneT <= 0) call("HUD mission", hud, "setMission", [run.mission.text, Math.min(1, run.missionValue / run.mission.goal), false]);

  call("road update", road, "update", [car.state.z]);
  call("world update", world, "update", [frameDt, car.state]);
  call("HUD update", hud, "update", [{
    speed: Math.max(0, car.state.speed || 0) * 3.6 * kmhScale,
    score,
    distance: bestDistance,
  }]);
  call("HUD engine", hud, "engine", [playing ? Math.min(1.25, drive01 * kmhScale) : 0]);

  updateCamera(frameDt || FIXED_STEP, !cameraReady);
  renderer.render(scene, camera);
});
