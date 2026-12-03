import * as THREE from "three";
import { createRoad } from "./road.js";
import { createCar } from "./car.js";
import { createTraffic } from "./traffic.js";
import { createWorld } from "./world.js";
import { createHud } from "./hud.js";
// STUB (owner: Claude Opus 5.5). Minimal loop.
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 3000);
addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
const road = createRoad(scene), car = createCar(scene), traffic = createTraffic(scene);
const world = createWorld(scene, renderer, camera), hud = createHud(document.getElementById("hud"));
const input = { left: false, right: false, up: false, down: false };
const keys = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down" };
addEventListener("keydown", (e) => { if (keys[e.code]) input[keys[e.code]] = true; });
addEventListener("keyup", (e) => { if (keys[e.code]) input[keys[e.code]] = false; });
let playing = false;
hud.showStart(() => { playing = true; });
let last = performance.now();
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (playing) {
    car.update(dt, input, road);
    if (traffic.update(dt, car.state, road).hit) { playing = false; hud.crash(); hud.showGameOver(Math.floor(-car.state.z), () => { car.reset(); traffic.reset(); playing = true; }); }
  }
  road.update(car.state.z); world.update(dt, car.state);
  hud.update({ speed: car.state.speed * 3.6, score: Math.floor(-car.state.z), distance: -car.state.z });
  camera.position.set(car.state.x, car.state.y + 4, car.state.z + 10); camera.lookAt(car.state.x, car.state.y + 1, car.state.z - 10);
  renderer.render(scene, camera);
});
