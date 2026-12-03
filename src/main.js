import * as THREE from "three";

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
addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; touches.set(e.pointerId, e.clientX); applyTouches(); });
addEventListener("pointermove", (e) => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, e.clientX); applyTouches(); });
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => { if (touches.delete(e.pointerId)) applyTouches(); });
document.addEventListener("visibilitychange", () => {
  clearInput();
  lastTime = performance.now();
  accumulator = 0;
});

let gameState = "start";
let score = 0;
let bestDistance = 0;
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
  snapCamera();
  startRun();
}

function crash() {
  if (gameState !== "playing") return;
  gameState = "crashed";
  clearInput();
  car.state.crashed = true;
  call("HUD crash sound", hud, "crash");
  call("HUD game over", hud, "showGameOver", [score, resetRun]);
}

call("HUD start", hud, "showStart", [startRun]);

const desiredCamera = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
const roadUp = new THREE.Vector3(0, 1, 0);
let cameraReady = false;

function updateCamera(dt, instant = false) {
  const state = car.state;
  const speed01 = THREE.MathUtils.clamp((state.speed || 0) / 56, 0, 1);
  const heading = Number.isFinite(state.heading) ? state.heading : 0;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const sideInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const portraitBoost = THREE.MathUtils.clamp((0.9 - camera.aspect) * 1.5, 0, 0.45);
  const followDistance = 6.9 + speed01 * 2.2 - portraitBoost;
  const height = 2.75 + speed01 * 0.75;

  desiredCamera.set(
    state.x + sin * followDistance - cos * sideInput * speed01 * 0.35,
    state.y + height,
    state.z + cos * followDistance + sin * sideInput * speed01 * 0.35,
  );
  desiredTarget.set(
    state.x - sin * (10 + speed01 * 11),
    state.y + 1.0 + speed01 * 0.4,
    state.z - cos * (10 + speed01 * 11),
  );

  const positionBlend = instant ? 1 : 1 - Math.exp(-dt * (5.8 - speed01 * 1.4));
  const targetBlend = instant ? 1 : 1 - Math.exp(-dt * 7.5);
  camera.position.lerp(desiredCamera, positionBlend);
  cameraTarget.lerp(desiredTarget, targetBlend);
  const lean = sideInput * speed01 * 0.055;
  camera.up.lerp(roadUp.set(-cos * lean, 1, sin * lean), instant ? 1 : 1 - Math.exp(-dt * 4.5)).normalize();
  camera.lookAt(cameraTarget);
  cameraReady = true;
}

function snapCamera() {
  cameraReady = false;
  updateCamera(1, true);
}

function physicsStep(dt) {
  if (gameState !== "playing") return;
  call("car update", car, "update", [dt, input, road]);
  const result = call("traffic update", traffic, "update", [dt, car.state, road], { hit: false });
  bestDistance = Math.max(bestDistance, Math.max(0, -(car.state.z || 0)));
  score = Math.floor(bestDistance);
  if (result?.hit || car.state.crashed) crash();
}

snapCamera();
renderer.setAnimationLoop((time) => {
  const frameDt = Math.min(MAX_FRAME, Math.max(0, (time - lastTime) / 1000));
  lastTime = time;
  accumulator = Math.min(accumulator + frameDt, MAX_FRAME);
  while (accumulator >= FIXED_STEP) {
    physicsStep(FIXED_STEP);
    accumulator -= FIXED_STEP;
  }

  call("road update", road, "update", [car.state.z]);
  call("world update", world, "update", [frameDt, car.state]);
  call("HUD update", hud, "update", [{
    speed: Math.max(0, car.state.speed || 0) * 3.6,
    score,
    distance: bestDistance,
  }]);
  call("HUD engine", hud, "engine", [gameState === "playing" ? THREE.MathUtils.clamp((car.state.speed || 0) / 56, 0, 1) : 0]);

  updateCamera(frameDt || FIXED_STEP, !cameraReady);
  renderer.render(scene, camera);
});
