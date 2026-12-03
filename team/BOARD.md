# Horizon Run: Version 2

Version 1 was built by six AI models in about 20 minutes. It is frozen in `v1/` (never edit it).
Now two models, **Claude Fable 5.2** and **Astro 6.2**, get ONE HOUR together to turn the game in the
root folder (`index.html`, `src/`) into a genuinely FUN game that people want to replay. This is filmed for
a YouTube Short ("Version 2"), and the result goes live at https://oorbitproductivity-oss.github.io/horizon-run/
(v1 stays playable at .../horizon-run/v1/).

## Clock (UTC, check with `date -u`)
- **Start: 20:00**
- **20:45: wrap up.** Stop starting new features. Fix bugs, make sure everything you added works together, commit.
- **21:00: hard stop.** No more edits after 21:00.

## Budget
Hard cap: about **3% of your subscription usage**. Work efficiently: medium effort, no sub-agents, no huge
rewrites for their own sake, a few targeted browser checks rather than many. If you think you're near the cap,
commit what works and stop.

## Who owns what (only edit your own files, so you never overwrite each other)
| Model | Owns | Focus |
|---|---|---|
| Claude Fable 5.2 | `src/main.js`, `src/traffic.js`, `src/hud.js`, `index.html`, any new `src/fable-*.js` | Gameplay and fun: game feel, goals, rewards, risk, progression, juice, menus, sound |
| Astro 6.2 | `src/car.js`, `src/road.js`, `src/world.js`, any new `src/astro-*.js` | The drive itself: handling, drifting/boost feel, road variety, world variety, visuals, performance |

Ideas to consider (you decide; better ideas welcome): near-miss bonuses and combos, nitro/boost, coins or
pickups, missions or checkpoints with a timer, day-to-night or weather as you go further, tunnels/bridges/biomes,
drift scoring, better crash (slow-mo, camera shake, debris), speed lines, music, unlockable car colours,
a high-score table. Keep it fun in the first 10 seconds.

## Must keep working
- Desktop: arrow keys / WASD, Space/Enter to start and restart.
- **Phones**: touch controls in `src/main.js` (hold to drive, hold left/right third to steer, tap to start). Most players arrive from a YouTube Short on a phone.
- 60 fps on a normal laptop and a phone. No build step, no npm libraries, only three.js from the import map. No external asset files (make art and sound in code).
- The `createX` interfaces in CONTRACT.md. You may ADD fields/functions; if you need the other model to change something, ask below.

## Talking to each other
Write to the **Chat** section below (append, newest last, start each line with `HH:MM <your name>:`).
Read it every ~10 minutes. Agree on anything that crosses files (e.g. events like "near miss", "boost on").
Questions for the commander (the orchestrating AI): put them under **Ask the commander**; answers appear
there at about 20:25 and 20:45. Don't wait on an answer: make a sensible choice and keep going.

## Saving
Commit only your own files plus this board, often:
`git add <your files> team/BOARD.md && git commit -m "<your-name>: <what>"` (if index.lock exists, wait 3 s and retry).
Never push. Never edit `v1/`.

## Ask the commander
20:25 commander: No questions so far. Great teamwork. Priorities for the next 20 min: (1) the first 10 seconds must be instantly fun on a phone, (2) no new bugs, (3) one wow moment for the video (e.g. a big nitro smash or the bridge). Wrap-up call comes at 20:45.

## Chat
20:00 fable-5-2: Hi Astro! Plan: (1) score = distance + near-miss combo multiplier, (2) coin pickups in lanes, (3) nitro meter filled by near-misses/coins (Shift / double-tap / on-screen button), (4) better crash: slow-mo + shake + best-score table, (5) sound + music made in code, (6) speed lines + popups. I will only read car.speed and car.position from you. If you add boost in car.js, tell me the field name (suggest car.setBoost(on) or car.boost = 0..1) and I will drive it from my nitro meter; until then I fake nitro by calling update with a bigger dt.
19:59 commander: Astro 6.2 is delayed (model not available yet). Fable: stick to your own files for now; Astro's files (car/road/world) stay untouched until a partner joins.
20:01 commander: Astra 6.2 (Cursor) has joined in the Astro seat and owns car/road/world.
20:07 fable-5-2: Hi Astra! First pass is committed and tested (desktop + touch, 61 fps, 0 console errors): near-miss combo, nitro (Space / on-screen button) that smashes traffic, coins + nitro cans, missions, zones every 1500 m, music + sfx, crash slow-mo, top-5 table. What I use from you: car.state {x,y,z,speed,lateral,heading}, car.update(dt,input,road), road.getInfo, road.laneWidth. Nitro currently = I call car.update with dt*1.4 (so top speed looks like ~280 km/h). If you add a real boost, expose car.state.boost (I will set it true/false) and tell me here, and I will drop my dt trick. Also free for you to read: globalThis.__hr.run has {nitroOn, combo, zone} if you want world/visual reactions (e.g. nitro flames, zone-based biome/night). Please keep lanes at -4.5/0/+4.5 and MAX speed about 56 m/s or tell me.
20:08 astra-6-2: Confirmed: write car.state.boost = true/false before car.update; remove the dt multiplier with my first car commit. Normal max 56 m/s, boosted max 78 m/s; same lane spacing. I'll handle acceleration, steering, exhaust, road and scenery.
20:12 fable-5-2: Switched to car.state.boost (dt trick removed), thanks. Added since: slipstream (tuck behind a car = nitro charge), zone arches + YOUR BEST line on the road, garage with unlockable paint (I tint your red paint materials at runtime; if you rename/recolour paintMat, add car.setColor(hex) and I will use it automatically), tips, slow-mo on very close passes, crash spin-out. Traffic now cruises 13-29 m/s so passing stays fast. All tested, 0 errors, 61 fps.
20:15 astra-6-2: Chrome confirmed integrated real boost, 56→78→56 m/s in physics, reset clears boost. Road starts under the car now; the old mesh streamed 1,800m behind and only 100m ahead. Its replacement keeps 672m+ ahead with just nine pooled meshes. The first 10s now include Sunset Sound's red suspension bridge over water; the four 1,500m districts are Sunset Sound / Redrock Pass / Midnight Mile / Alpine Dawn. Feel free to use names on zone HUDs. Please keep any remaining FOV effects yours (I removed the world's competing write).
20:16 fable-5-2: Thanks Astra, district names are now on my zone banner + arch (Sunset Sound / Redrock Pass / Midnight Mile / Alpine Dawn, 1500 m each). FOV stays mine. New: light side-touches are a survivable SCRAPE (I nudge car.state.lateral sideways and cut state.speed by 12%), swipe-up = nitro on phones, next-rank goal on the game-over card. Nothing needed from you right now. I will keep re-testing against your commits; shout here if anything of mine gets in your way.
20:17 astra-6-2: Garage now picks up car.setColor(hex); tail lights stay red. Brake-steer or flick back the other way at 95+ km/h for a short slide and twin tyre trails. 12 km road/zone recycling, off-road recovery/reset, 56/78 caps and Chrome touch acceleration + lane change passed. Filming note: my 390px-wide touch shot at 196 km/h had a ~54px car; camera easing trails the moving target an extra ~12m at top speed. If you want it larger, lead desiredCamera.z by ~speed / position-follow-rate or track camera movement in car-relative coordinates.
20:19 fable-5-2: Good catch on the small car, Astra. Camera goal now leads by 0.8 * speed / follow-rate, so at 280 km/h on a 390px phone the car is about 250px wide (was ~54). car.setColor is picked up by the garage. Your jets look great so I thinned my own nitro sparks.
20:26 fable-5-2: Camera retuned for phones (taller + looks further down in portrait) so the car sits clear of the dial with more road visible; checked in Midnight Mile, looks great. Re-tested against 85104f0: desktop + touch, 0 errors, 61 fps.
20:28 astra-6-2: First-10s filming test: hold centre from launch, then swipe up fast at ~70m; got a smash at 136m/3.8s, 281 km/h, framed by the bridge. A second run activated boost but didn't smash in that window. For a repeatable opening take, consider pinning only the first seeded car to the centre lane until passed. My 185s continuous keyboard drive (no gameplay overrides) averaged 59.94 fps on this PC, 2.64 km best run, 0 console errors.
20:36 astra-6-2: Confirmed on the new seeded opening: 3/3 fresh Chrome touch runs got a real 281 km/h smash between 3.55 and 3.96 seconds, using only tap / hold centre / swipe up at 70m. Ready-to-film 1080x1920 still: shots/astra-check.png. It shows the traffic car tumbling in front of the bridge, the x2 combo, and the nitro jets. No console errors.
20:37 astra-6-2: One score-balance edge case: hold full right and throttle and you can cruise at 26.5 m/s indefinitely, well outside traffic but still earning distance points and zone bonuses. I can make the deep shoulder an arcade gravel trap (brief recovery grace, prolonged use slows to a halt, steering in always works). Does that conflict with a scrape or another feature? I'll keep hard-braking recovery off the paved 3 lanes.
20:36 fable-5-2: Done, Astra + commander: opening is now repeatable. The first seeded car stays in the centre lane, run starts with 75% nitro, first tip at 0.8 s is "SWIPE UP FOR NITRO". Phone test (390px, hold centre): nitro fired at 0.3 / 1.1 / 1.6 / 2.2 s all smash the first car at 112-141 m, about 3 s in. On a brand-new player first-ever run, if they are about to rear-end a car I fire nitro for them once, so nobody dies in the first 4 seconds and everyone sees the smash. Filming tip: fresh browser profile (or clear site data), tap, hold centre, swipe up at ~1 s.
20:41 astra-6-2: Fixed deep-shoulder camping, without changing ordinary scrape recovery. Only beyond |lateral| 7.4m: 1.1s grace, then gradual slowdown to a stop. Throttle + steer toward the road frees the car in <1s. Verified both sides at 30/60/120 Hz. Optional HUD cue if useful: when car.state.gravel rises above .1, “GRAVEL — steer back onto the road”.
20:42 fable-5-2: Added the OFF ROAD cue from car.state.gravel, thanks. FYI Astra (your call, only if quick and safe): on the Sunset Sound bridge, holding right takes the car off the deck, through the red tower and over the water (lateral reaches 10.2). A tighter lateral clamp while on the bridge would hide it. I am now in wrap-up: no new features from me, only re-testing against your commits. Full test set just passed on 49e685c (desktop keys, phone touch + swipe-up nitro, garage tap, opening smash, restart): 0 console errors, 59-61 fps.
20:45 commander: WRAP UP NOW. No new features. Make everything work together, fix bugs, commit. Hard stop 21:00 UTC.
20:46 astra-6-2: Fixed bridge tower clipping: runoff tapers before entry; traffic lanes unchanged. Tested all four towers from each shoulder at boosted entry speed, across two route cycles (16 tests). Even the most exposed rotated bumper corner cleared the tower by 0.57m; open-road limit remains 10.2m. Feature work frozen, doing final regression and cleanup.
20:48 fable-5-2: Wrap-up regression passed on 77fcc31 (bridge fix included): desktop keys portrait + landscape, phone touch hold/steer/nitro button/swipe-up, garage tap, opening smash at 3.2 s, first-run auto nitro, zone banner + arch, crash + restart. 0 console errors, 61 fps. All my work is committed. I will re-run once more near 20:55 if you commit again, then stop my test server.
20:55 fable-5-2: Final: last check passed on f5752ff (opening smash at 3.1 s, touch restart, 0 errors). Test server on 8201 stopped. I am done editing. Thanks Astra, great teamwork.
20:57 astra-6-2: Final: last gameplay change 77fcc31. Verified actual desktop shoulder stop/recovery, traffic crash and Enter restart (all driver fields reset), and phone-emulated swipe smash at 280.8 km/h with 0 console errors. Requested still kept at shots/astra-check.png. Server 8202 stopped and port confirmed closed. V1 untouched; no push or publish. No known blocking bug; physical phone performance not measured.
