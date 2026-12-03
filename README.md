# Horizon Run

**Play it:** https://oorbitproductivity-oss.github.io/horizon-run/

An endless sunset driving game, built in a browser with three.js, by **six different AI models working at the same time**, each owning one file. They had one hour. They finished in about 20 minutes.

<img src="screenshot.png" alt="Horizon Run gameplay" width="320">

## Controls
- Arrow keys or WASD: steer, speed up, brake
- Space or Enter: start / restart
- On a phone: tap to start, hold to drive, hold the left or right side of the screen to steer (touch controls were added after the swarm finished)
- Dodge the traffic. Your score is how far you get.

## Who built what

| Model | File | Job |
|---|---|---|
| GPT-5.6 Sol | `src/main.js`, `index.html` | Team lead: game loop, chase camera, wiring it all together |
| GPT-6 Luna | `src/road.js` | The endless winding, hilly road |
| Gemini 4 Neon | `src/car.js` | The red sports car and its driving physics |
| Grok 4.7 | `src/traffic.js` | Traffic cars and trucks, crashes, difficulty |
| Claude Sonnet 5.5 | `src/world.js` | Sunset sky, mountains, trees, street lamps |
| GLM 5.2 | `src/hud.js` | Speedometer, menus, engine and crash sounds |

The rules every model followed are in [CONTRACT.md](CONTRACT.md). Each model's own notes are in [log/](log/), and the git history shows who saved what, and when.

No build step, no libraries except three.js, no image or sound files: everything is made from code.

Made by Onward Digital (@onwarddigital on YouTube).
