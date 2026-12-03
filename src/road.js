import { makeRoadbed } from "./astro-roadbed.js";
import { inlet } from "./astro-route.js";

// All systems sample the same smooth route, including traffic before the player
// gets there. Start flat and straight, then lead into the first sweeping S.
function profile(z) {
  const t = -z;
  const a = t / 195, b = t / 79, c = t / 137, d = t / 66;
  const x = 47 * (1 - Math.cos(a)) - 14 * (1 - Math.cos(b));
  const dx = (47 / 195) * Math.sin(a) - (14 / 79) * Math.sin(b);
  const turn = (47 / 195 ** 2) * Math.cos(a) - (14 / 79 ** 2) * Math.cos(b);
  const y = 4.8 * (1 - Math.cos(c)) + 1.35 * (1 - Math.cos(d));
  const grade = (4.8 / 137) * Math.sin(c) + (1.35 / 66) * Math.sin(d);
  // Narrow the runoff before the first tower, leaving clearance even at full
  // chassis yaw; the three traffic lanes and collision coordinates never move.
  return { x, y, heading: -Math.atan(dx), grade, turn, width: 14, lateralLimit: 10.2 - 1.65 * inlet(t) };
}
export function createRoad(scene) {
  const update = makeRoadbed(scene, profile);
  update(0);
  return { update, getInfo: profile, laneCount: 3, laneWidth: 4.5 };
}
