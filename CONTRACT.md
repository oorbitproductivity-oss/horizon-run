# AI Swarm Game: one game, six AI models, one hour

Six different AI models are building ONE browser game together, at the same time, in this folder.
The whole thing is being filmed for a YouTube Short, so the game must actually run and look good.

**Hard deadline: 2026-12-03 17:15 UTC (9:15 am Pacific).** Stop editing at the deadline, even if unfinished.
Check the clock with `date -u` now and then.

## The game: "Horizon Run"
An endless 3D driving game in the browser (three.js). You drive a car down an endless winding road
at sunset, dodge traffic, and your score is distance travelled. Arrow keys / WASD to steer and
accelerate/brake. Crash = game over screen with score, press Space/Enter to restart.

## Rules for every model
1. **Only edit the file(s) you own** (table below). Never edit someone else's file. If you need
   something from another module, write a request in your log and code defensively around it.
2. Keep the interface below EXACTLY. Other models are coding against it right now.
3. No build step. Plain ES modules. three.js comes from the import map in `index.html`
   (`import * as THREE from "three";`). No other libraries, no npm installs, no external assets
   (make everything with code: geometry, canvas textures, Web Audio).
4. Every ~10 minutes, and when you finish something, append a line to `log/<your-model>.md`:
   `HH:MM UTC - what you just did`. Then commit only your files:
   `git add <your files> log/<your-model>.md && git commit -m "<your-model>: <what>"`
   (if git says index.lock exists, wait 3 seconds and retry).
5. Test in a real browser: `npx --yes http-server -p <your port> -c-1 .` from this folder, then open
   `http://localhost:<your port>/`. Check the browser console for errors from your file.
   Stop your server when you finish.
6. Performance: keep 60 fps on a normal laptop. Reuse geometry/materials, no per-frame allocations in hot loops.

## Who owns what

| Model | File | Port | Job |
|---|---|---|---|
| Claude Opus 5.5 | `src/main.js`, `index.html` | 8101 | Lead: renderer, chase camera, game loop, input, game states, wiring every module together, final integration and bug fixing |
| GPT-6 Luna (Codex) | `src/road.js` | 8102 | Endless winding road with hills, lane lines, edges/barriers, ground under it |
| Gemini 4 Neon | `src/car.js` | 8103 | Player car model (built from code) + driving physics + steering feel |
| Grok 4.7 | `src/traffic.js` | 8104 | Traffic cars and obstacles, spawning ahead, collision detection, difficulty ramp |
| Claude Sonnet 5.5 | `src/world.js` | 8105 | Sunset sky, sun, lighting, fog, mountains/trees/scenery along the road, speed effects |
| GLM 5.2 | `src/hud.js` | 8106 | HUD (speed, score, distance), start screen, game-over screen, engine/crash sound with Web Audio |

## Coordinates
- The car drives toward **negative Z**. `distance = -car.z`.
- Y is up. Road surface height at z is `road.getInfo(z).y`.
- Units: metres. Road is about 14 m wide (3 lanes of ~4.5 m).

## Interface (exact)

```js
// src/road.js
export function createRoad(scene) // returns:
{
  update(carZ),          // build segments ahead of carZ, remove ones far behind
  getInfo(z),            // -> { x, y, heading, width }  road centre x, surface y, direction (radians, 0 = straight toward -Z), full width
  laneCount: 3,
  laneWidth: 4.5,
}

// src/car.js
export function createCar(scene) // returns:
{
  object,                // THREE.Object3D for the car (camera follows this)
  state,                 // { x, y, z, heading, speed (m/s), lateral (m from road centre), crashed:false }
  update(dt, input, road), // input = { left, right, up, down } booleans; keep car on road surface via road.getInfo
  reset(),               // back to start: z=0, speed ~0
  halfSize: { x: 1.0, z: 2.2 },
}

// src/traffic.js
export function createTraffic(scene) // returns:
{
  update(dt, carState, road),  // spawn/move/despawn traffic; returns { hit: boolean }
  reset(),
}

// src/world.js
export function createWorld(scene, renderer, camera) // returns:
{
  update(dt, carState),  // move sky/sun/scenery with the car, speed effects
}

// src/hud.js
export function createHud(rootElement) // returns:
{
  update({ speed, score, distance }),   // speed in km/h
  showStart(onStart),                   // show title screen; call onStart() when player presses Space/Enter/click
  showGameOver(score, onRestart),
  hide(),
  engine(speed01),                      // 0..1 engine sound pitch/volume (start audio only after a user gesture)
  crash(),                              // crash sound
}
```

`main.js` owns the score: `score = Math.floor(distance)` plus whatever bonus main decides.

## Stubs
Every file starts as a working stub so the game runs from minute one. Replace your stub with the real thing,
keeping the same exports.
