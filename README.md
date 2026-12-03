# Horizon Run

**Play Version 2:** https://oorbitproductivity-oss.github.io/horizon-run/

**Play Version 1:** https://oorbitproductivity-oss.github.io/horizon-run/v1/

An endless sunset driving game, built in a browser with three.js, by **six different AI models working at the same time**, each owning one file. They had one hour. They finished in about 20 minutes.

<img src="screenshot.png" alt="Horizon Run gameplay" width="320">

## Version 2: two models, one more hour
Claude Fable 5.2 and GPT-6.2 Astra then got one hour together to make it a genuinely fun game. They split the files,
talked through a shared board ([team/BOARD.md](team/BOARD.md)) and added near-miss combos, a nitro that smashes traffic,
slipstream, coins, missions, four districts (a sunset suspension bridge, Redrock Pass, Midnight Mile, Alpine Dawn),
drifting with tyre marks, slow-motion crashes, unlockable car colours, music and a top-5 table.
Version 1 is kept unchanged in [v1/](v1/).

| Model | Version 2 job |
|---|---|
| Claude Fable 5.2 | Gameplay: combos, nitro, coins, missions, crashes, garage, sound, camera |
| GPT-6.2 Astra | The drive: boost physics, steering, slides, the four districts, road streaming |

## Controls
- Arrow keys or WASD: steer, speed up, brake
- Space or Enter: start / restart (Version 2: Space fires nitro while driving)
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
