import * as THREE from "three";
import { createTyreMarks } from "./astro-tyres.js";
import { addRearDetail, batchRigidParts } from "./astro-coachwork.js";

// Hero sports car model (pure Three.js geometry + canvas textures) and arcade driving physics.

const MAX_SPEED = 56.0;          // ~201.6 km/h (m/s)
const BOOST_SPEED = 78;
const OFFROAD_MAX_SPEED = 26.5;  // ~95 km/h on grass
const BASE_ACCEL = 22.0;         // Punchy off-the-line launch
const BRAKE_DECEL = 42.0;        // Strong arcade brakes
const COAST_DRAG = 2.6;          // Gentle coasting deceleration
const AERO_DRAG = 0.0011;        // Quadratic air resistance
const OFFROAD_DRAG = 18.0;       // Extra drag when tyres hit grass
const WHEEL_RADIUS_FRONT = 0.34;
const WHEEL_RADIUS_REAR = 0.36;

/**
 * Generates a soft radial-gradient texture on an offscreen canvas (used for
 * undercar contact shadow and headlight/tail-light bloom glows).
 */
function createRadialTexture(innerColor, midColor, outerColor, size = 128) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1.0, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft feathered directional beam texture for headlight road pools.
 */
function createBeamTexture(size = 128) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  // Soft elliptical cone gradient so there are never hard rectangular edges
  ctx.save();
  ctx.translate(size * 0.5, size * 0.78);
  ctx.scale(0.55, 1.0);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, -size * 0.18, size * 0.78);
  grad.addColorStop(0.0, "rgba(255, 244, 210, 0.30)");
  grad.addColorStop(0.4, "rgba(255, 236, 190, 0.12)");
  grad.addColorStop(1.0, "rgba(255, 228, 175, 0.0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -size * 0.18, size * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the 3D sports car hierarchy.
 * Local space: -Z is forward, +Y is up, y = 0 is the road surface.
 * Dimensions fit halfSize { x: 1.0, z: 2.2 }.
 */
function buildCarModel() {
  const root = new THREE.Group();
  root.rotation.order = "YXZ";

  // Chassis group sits on suspension and handles roll, pitch squat/dive, and rumble.
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // --- Shared Materials (reused across meshes for 60 fps performance) ---
  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xe31b2d,
    metalness: 0.42,
    roughness: 0.28,
  });

  const accentPaintMat = new THREE.MeshStandardMaterial({
    color: 0xb81020,
    metalness: 0.6,
    roughness: 0.28,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x171920,
    metalness: 0.35,
    roughness: 0.52,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x151b2c,
    metalness: 0.88,
    roughness: 0.12,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0ea,
    metalness: 0.92,
    roughness: 0.15,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    metalness: 0.08,
    roughness: 0.85,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xff2211,
    metalness: 0.4,
    roughness: 0.35,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    emissive: 0xfff0cc,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.1,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xcc0014,
    emissive: 0xff1122,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.1,
  });

  const thirdBrakeMat = new THREE.MeshStandardMaterial({
    color: 0x550008,
    emissive: 0xff1a10,
    emissiveIntensity: 0.15,
    roughness: 0.25,
    metalness: 0.1,
  });

  // --- 1. Sculpted Lower Body Beltline (ExtrudeGeometry along X) ---
  // Shape X maps to local +Z (front = -2.16, rear = +2.14), Shape Y maps to local +Y.
  // Keeping lower body below the beltline lets the tapered cabin glass & pillars pop cleanly.
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.16, 0.24);        // Low front nose tip
  bodyShape.lineTo(-2.06, 0.48);        // Front bumper top
  bodyShape.quadraticCurveTo(-1.58, 0.68, -0.94, 0.74); // Sleek hood slope
  bodyShape.lineTo(0.85, 0.78);         // Clean door beltline
  bodyShape.lineTo(1.52, 0.84);         // Muscular rear deck rise
  bodyShape.lineTo(2.10, 0.80);         // Kammback rear edge
  bodyShape.lineTo(2.14, 0.34);         // Rear fascia drop
  bodyShape.lineTo(1.94, 0.22);         // Rear diffuser kickup
  bodyShape.lineTo(-1.95, 0.20);        // Flat underbody
  bodyShape.closePath();

  const bodyExtrudeWidth = 1.68;
  const mainBodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: bodyExtrudeWidth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  mainBodyGeo.translate(0, 0, -bodyExtrudeWidth * 0.5);
  mainBodyGeo.rotateY(-Math.PI * 0.5);

  const mainBody = new THREE.Mesh(mainBodyGeo, paintMat);
  bodyGroup.add(mainBody);

  // --- 2. Widebody Flared Front & Rear Haunches / Fenders ---
  const fenderGeo = new THREE.BoxGeometry(0.16, 0.32, 1.15);
  const rearHaunchGeo = new THREE.BoxGeometry(0.18, 0.38, 1.42);

  for (const side of [-1, 1]) {
    // Front fender flare
    const fFender = new THREE.Mesh(fenderGeo, paintMat);
    fFender.position.set(side * 0.90, 0.50, -1.28);
    bodyGroup.add(fFender);

    // Rear muscular haunch
    const rHaunch = new THREE.Mesh(rearHaunchGeo, paintMat);
    rHaunch.position.set(side * 0.92, 0.58, 1.24);
    bodyGroup.add(rHaunch);

    // Side air intake scoop (dark recess ahead of rear haunch)
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.52), carbonMat);
    intake.position.set(side * 0.90, 0.50, 0.46);
    bodyGroup.add(intake);

    // Lower carbon side skirt
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 2.25), carbonMat);
    skirt.position.set(side * 0.93, 0.21, 0.0);
    bodyGroup.add(skirt);

    // Aerodynamic side mirror
    const mirrorStalk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.06), carbonMat);
    mirrorStalk.position.set(side * 0.90, 0.80, -0.58);
    bodyGroup.add(mirrorStalk);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.14), paintMat);
    mirrorCap.position.set(side * 0.99, 0.83, -0.56);
    bodyGroup.add(mirrorCap);
  }

  // --- 3. Tapered Cabin Greenhouse, Glass & Pillars ---
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.92, 0.72);
  cabinShape.lineTo(-0.34, 1.16);
  cabinShape.quadraticCurveTo(0.20, 1.22, 0.72, 1.13);
  cabinShape.lineTo(1.54, 0.82);
  cabinShape.lineTo(1.54, 0.72);
  cabinShape.closePath();

  const cabinWidth = 1.38;
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinWidth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  cabinGeo.translate(0, 0, -cabinWidth * 0.5);
  cabinGeo.rotateY(-Math.PI * 0.5);
  const cabinGlass = new THREE.Mesh(cabinGeo, glassMat);
  bodyGroup.add(cabinGlass);

  // Sleek painted roof panel sitting cleanly on top of the greenhouse
  const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.06, 0.98), paintMat);
  roofPanel.position.set(0, 1.20, 0.18);
  bodyGroup.add(roofPanel);

  // Painted C-pillar flying buttresses framing the rear fastback window (exotic GT look)
  const cPillarGeo = new THREE.BoxGeometry(0.14, 0.08, 0.92);
  for (const side of [-1, 1]) {
    const buttress = new THREE.Mesh(cPillarGeo, paintMat);
    buttress.position.set(side * 0.67, 1.01, 1.10);
    buttress.rotation.x = 0.34;
    buttress.rotation.z = side * -0.14;
    bodyGroup.add(buttress);
  }

  addRearDetail(bodyGroup);

  // Center hood crease accent
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 1.08), accentPaintMat);
  hoodStripe.position.set(0, 0.67, -1.48);
  hoodStripe.rotation.x = 0.14;
  bodyGroup.add(hoodStripe);

  // --- 4. Front Splitter, Grille & Headlights ---
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.07, 0.42), carbonMat);
  frontSplitter.position.set(0, 0.19, -2.06);
  bodyGroup.add(frontSplitter);

  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.19, 0.12), carbonMat);
  frontGrille.position.set(0, 0.34, -2.16);
  bodyGroup.add(frontGrille);

  // Angular LED Headlights (left & right)
  const headlightGeo = new THREE.BoxGeometry(0.42, 0.10, 0.16);
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(headlightGeo, headlightMat);
    hl.position.set(side * 0.67, 0.47, -2.11);
    hl.rotation.y = side * -0.18;
    hl.rotation.x = 0.12;
    bodyGroup.add(hl);
  }

  // Subtle additive headlight road-beam pools (parented to root so they stay on the road)
  const beamTex = createBeamTexture(128);
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beamGeo = new THREE.PlaneGeometry(2.6, 13.5);
  beamGeo.rotateX(-Math.PI * 0.5);
  for (const side of [-1, 1]) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * 0.72, 0.04, -8.8);
    root.add(beam);
  }

  // --- 5. Rear Fascia, Diffuser, Quad Exhausts, Tail Lights & Wing ---
  // Rear dark mesh fascia panel
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.28, 0.08), carbonMat);
  rearPanel.position.set(0, 0.61, 2.15);
  bodyGroup.add(rearPanel);

  // Aggressive Rear Diffuser with 4 vertical fins
  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 0.24), carbonMat);
  diffuserBase.position.set(0, 0.27, 2.09);
  bodyGroup.add(diffuserBase);

  const finGeo = new THREE.BoxGeometry(0.04, 0.18, 0.28);
  for (const xPos of [-0.46, -0.16, 0.16, 0.46]) {
    const fin = new THREE.Mesh(finGeo, carbonMat);
    fin.position.set(xPos, 0.25, 2.11);
    bodyGroup.add(fin);
  }

  // Quad Chrome Exhaust Tips
  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12);
  exhaustGeo.rotateX(Math.PI * 0.5);
  const exhaustInnerGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.19, 10);
  exhaustInnerGeo.rotateX(Math.PI * 0.5);
  for (const xPos of [-0.74, -0.60, 0.60, 0.74]) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(xPos, 0.28, 2.15);
    bodyGroup.add(pipe);
    const bore = new THREE.Mesh(exhaustInnerGeo, carbonMat);
    bore.position.set(xPos, 0.28, 2.16);
    bodyGroup.add(bore);
  }

  // Two nested cones per exhaust bank: a narrow white-hot core inside a blue jet.
  const jets = new THREE.Group();
  const nozzle = new THREE.ConeGeometry(1, 1, 8, 1, true)
    .translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const heat = new Float32Array(nozzle.attributes.position.count * 4);
  for (let i = 0; i < nozzle.attributes.position.count; i++) {
    const tip = nozzle.attributes.position.getZ(i);
    heat.set([1 - .93 * tip, 1 - .76 * tip, 1 - .36 * tip, 1 - tip], i * 4);
  }
  nozzle.setAttribute("color", new THREE.BufferAttribute(heat, 4));
  const flame = (color) => new THREE.MeshBasicMaterial({
    color, vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false, toneMapped: false,
    blending: THREE.AdditiveBlending,
  });
  const blue = flame(0x24adff), hot = flame(0xc9ffff);
  for (const side of [-1, 1]) {
    for (const core of [false, true]) {
      const jet = new THREE.Mesh(nozzle, core ? hot : blue);
      jet.position.x = side * 0.67;
      jet.scale.set(core ? 0.12 : 0.18, core ? 0.08 : 0.14, core ? 0.85 : 1.65);
      jets.add(jet);
    }
  }
  jets.visible = false;
  jets.position.set(0, 0.28, 2.24);
  bodyGroup.add(jets);

  // Full-width LED Tail Light Bar + Outer Twin Pods
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.055, 0.07), tailLightMat);
  tailBar.position.set(0, 0.65, 2.18);
  bodyGroup.add(tailBar);

  const tailPodGeo = new THREE.BoxGeometry(0.36, 0.11, 0.08);
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(tailPodGeo, tailLightMat);
    pod.position.set(side * 0.69, 0.62, 2.18);
    bodyGroup.add(pod);
  }

  // Center High-Mount 3rd Brake Light (under rear spoiler edge)
  const thirdBrake = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.06), thirdBrakeMat);
  thirdBrake.position.set(0, 0.85, 2.10);
  bodyGroup.add(thirdBrake);

  // Additive Tail/Brake Light Glow Halos (super visible from chase cam when braking)
  const brakeGlowTex = createRadialTexture(
    "rgba(255, 70, 40, 0.95)",
    "rgba(255, 15, 20, 0.40)",
    "rgba(255, 0, 10, 0.0)",
    128
  );
  const brakeGlowMat = new THREE.MeshBasicMaterial({
    map: brakeGlowTex,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const brakeGlowGeo = new THREE.PlaneGeometry(0.75, 0.45);
  const brakeGlows = [];
  for (const side of [-1, 1]) {
    const glow = new THREE.Mesh(brakeGlowGeo, brakeGlowMat);
    glow.position.set(side * 0.68, 0.63, 2.24);
    bodyGroup.add(glow);
    brakeGlows.push(glow);
  }

  // Sculpted Rear Spoiler / Wing on Dual Struts
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.055, 0.28), paintMat);
  wingBlade.position.set(0, 1.04, 2.02);
  wingBlade.rotation.x = 0.08; // Slight downforce angle
  bodyGroup.add(wingBlade);

  const wingEndplateGeo = new THREE.BoxGeometry(0.04, 0.16, 0.34);
  const wingStrutGeo = new THREE.BoxGeometry(0.05, 0.24, 0.14);
  for (const side of [-1, 1]) {
    const endplate = new THREE.Mesh(wingEndplateGeo, carbonMat);
    endplate.position.set(side * 0.94, 1.03, 2.02);
    bodyGroup.add(endplate);

    const strut = new THREE.Mesh(wingStrutGeo, carbonMat);
    strut.position.set(side * 0.48, 0.91, 1.98);
    strut.rotation.x = -0.15;
    bodyGroup.add(strut);
  }

  // --- 6. Wheels (with spinning 5-spoke alloys & steerable front pivots) ---
  const wheels = [];
  const frontSteerPivots = [];

  function createWheelMesh(radius, width, side) {
    const wheelGroup = new THREE.Group();

    // Tire
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 22);
    tireGeo.rotateZ(Math.PI * 0.5);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    wheelGroup.add(tire);

    // Alloy Rim Barrel
    const rimRadius = radius * 0.64;
    const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.015, 16);
    rimGeo.rotateZ(Math.PI * 0.5);
    const rim = new THREE.Mesh(rimGeo, carbonMat);
    wheelGroup.add(rim);

    // Outer metallic lip ring
    const lipGeo = new THREE.TorusGeometry(rimRadius, 0.022, 8, 20);
    lipGeo.rotateY(Math.PI * 0.5);
    const lip = new THREE.Mesh(lipGeo, chromeMat);
    lip.position.x = side * (width * 0.5);
    wheelGroup.add(lip);

    // 5-Spoke Star Alloy (makes wheel spin clearly visible!)
    const spokeGeo = new THREE.BoxGeometry(0.03, rimRadius * 1.88, 0.055);
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, chromeMat);
      spoke.position.x = side * (width * 0.48);
      spoke.rotation.x = (s / 5) * Math.PI;
      wheelGroup.add(spoke);
    }

    // Center hub cap
    const hubGeo = new THREE.CylinderGeometry(0.065, 0.065, width + 0.03, 10);
    hubGeo.rotateZ(Math.PI * 0.5);
    const hub = new THREE.Mesh(hubGeo, accentPaintMat);
    wheelGroup.add(hub);

    batchRigidParts(wheelGroup);
    return wheelGroup;
  }

  const wheelConfigs = [
    { x: -0.90, y: WHEEL_RADIUS_FRONT, z: -1.32, r: WHEEL_RADIUS_FRONT, w: 0.28, front: true, side: -1 },
    { x:  0.90, y: WHEEL_RADIUS_FRONT, z: -1.32, r: WHEEL_RADIUS_FRONT, w: 0.28, front: true, side:  1 },
    { x: -0.92, y: WHEEL_RADIUS_REAR,  z:  1.28, r: WHEEL_RADIUS_REAR,  w: 0.33, front: false, side: -1 },
    { x:  0.92, y: WHEEL_RADIUS_REAR,  z:  1.28, r: WHEEL_RADIUS_REAR,  w: 0.33, front: false, side:  1 },
  ];

  const caliperGeo = new THREE.BoxGeometry(0.08, 0.16, 0.12);
  for (const cfg of wheelConfigs) {
    const pivot = new THREE.Group();
    pivot.position.set(cfg.x, cfg.y, cfg.z);
    root.add(pivot);

    // Non-spinning brake caliper mounted to the steering knuckle/pivot
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(cfg.side * 0.04, 0.04, cfg.front ? 0.11 : -0.11);
    pivot.add(caliper);

    const spinGroup = createWheelMesh(cfg.r, cfg.w, cfg.side);
    pivot.add(spinGroup);

    wheels.push({ mesh: spinGroup, radius: cfg.r });
    if (cfg.front) {
      frontSteerPivots.push(pivot);
    }
  }

  // --- 7. Undercar Ground Contact Shadow (grounds the car on the road at zero shadow-map cost) ---
  const shadowTex = createRadialTexture(
    "rgba(0, 0, 0, 0.72)",
    "rgba(0, 0, 0, 0.42)",
    "rgba(0, 0, 0, 0.0)",
    128
  );
  const shadowGeo = new THREE.PlaneGeometry(2.65, 5.15);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);
  batchRigidParts(bodyGroup);

  return {
    root,
    jets,
    paintMat, accentPaintMat,
    bodyGroup,
    wheels,
    frontSteerPivots,
    tailLightMat,
    thirdBrakeMat,
    brakeGlowMat,
    brakeGlows,
  };
}

export function createCar(scene) {
  const model = buildCarModel();
  const marks = createTyreMarks(scene);
  const object = new THREE.Group();
  object.rotation.order = "YXZ";
  object.add(model.root);
  scene.add(object);

  const state = {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    speed: 0,
    lateral: 0,
    boost: false,
    slip: 0,
    gravel: 0,
    crashed: false,
  };

  // Internal smoothed driving dynamics (no per-frame allocations)
  let steerAngle = 0;       // -1 (left) to +1 (right)
  let latVel = 0;           // m/s across road
  let visualYaw = 0;        // Extra yaw into turns (radians)
  let bodyRoll = 0;         // Chassis lean into turns (radians)
  let bodyPitch = 0;        // Acceleration squat / braking dive (radians)
  let roadPitch = 0;        // Smoothed slope pitch from road hills
  let brakeIntensity = 0;   // 0..1 brake light flare
  let rumblePhase = 0;      // Suspension vibration clock
  let timeInRunoff = 0;

  function syncVisuals(dt, roadYaw, targetRoadPitch, accelNorm, offRoadAmount, braking) {
    // Smooth hill pitch so transitions over crests/dips feel plush
    const pitchLerp = 1 - Math.exp(-14 * dt);
    roadPitch += (targetRoadPitch - roadPitch) * pitchLerp;

    // Speed factor (0 when parked, 1 at cruise)
    const speed01 = Math.min(1, state.speed / MAX_SPEED);
    const lowSpeedFactor = Math.min(1, state.speed / 7.5);

    // Car yaws into turns (-Z nose turns right when steerAngle > 0 -> negative rotation.y)
    const targetTurnYaw = -steerAngle * (0.13 + 0.055 * speed01 + 0.19 * state.slip) * lowSpeedFactor;
    const yawLerp = 1 - Math.exp(-12 * dt);
    visualYaw += (targetTurnYaw - visualYaw) * yawLerp;

    // Combine road tangent yaw + player turn yaw
    // The camera follows heading. Keep it pointed down the route during a
    // countersteer; only the chassis exposes the full angle of the slide.
    state.heading = roadYaw + visualYaw * 0.48;
    object.position.set(state.x, state.y, state.z);
    object.rotation.y = state.heading;
    model.root.rotation.y = visualYaw * 0.52;
    object.rotation.x = roadPitch;

    // Chassis roll (body leans into lateral G-force)
    const targetRoll = steerAngle * (0.048 + 0.032 * speed01) * lowSpeedFactor;
    const rollLerp = 1 - Math.exp(-10 * dt);
    bodyRoll += (targetRoll - bodyRoll) * rollLerp;

    // Chassis pitch (nose lifts on hard acceleration, dives on hard braking)
    const targetBodyPitch = braking ? -0.052 * lowSpeedFactor : accelNorm * 0.032;
    const bodyPitchLerp = 1 - Math.exp(-9 * dt);
    bodyPitch += (targetBodyPitch - bodyPitch) * bodyPitchLerp;

    // Subtle suspension rumble (stronger on grass or at very high speed)
    rumblePhase += dt * (18 + state.speed * 0.85);
    const grassJitter = offRoadAmount * (0.022 * Math.sin(rumblePhase * 1.9));
    const speedHum = speed01 * 0.005 * Math.sin(rumblePhase);
    model.bodyGroup.position.y = grassJitter + speedHum;
    model.bodyGroup.rotation.z = bodyRoll + offRoadAmount * 0.018 * Math.cos(rumblePhase * 1.4);
    model.bodyGroup.rotation.x = bodyPitch;
    model.jets.visible = state.boost && !braking && !state.crashed;
    model.jets.scale.z = 0.98 + 0.17 * Math.sin(rumblePhase * 1.6);

    // Front wheel steering angle
    const wheelSteerRad = -steerAngle * 0.42;
    for (let i = 0; i < model.frontSteerPivots.length; i++) {
      model.frontSteerPivots[i].rotation.y = wheelSteerRad;
    }

    // Spin all 4 wheels forward (negative X rotation rolls top toward -Z)
    const dist = state.speed * dt;
    for (let i = 0; i < model.wheels.length; i++) {
      const w = model.wheels[i];
      w.mesh.rotation.x -= dist / w.radius;
    }

    // Brake lights & rear glow flare
    const targetBrake = braking ? 1.0 : 0.0;
    const brakeLerp = 1 - Math.exp(-(braking ? 26 : 12) * dt);
    brakeIntensity += (targetBrake - brakeIntensity) * brakeLerp;

    model.tailLightMat.emissiveIntensity = 1.4 + brakeIntensity * 3.6;
    model.thirdBrakeMat.emissiveIntensity = 0.15 + brakeIntensity * 4.4;
    model.brakeGlowMat.opacity = 0.28 + brakeIntensity * 0.67;

    const glowScale = 1.0 + brakeIntensity * 0.72;
    for (let i = 0; i < model.brakeGlows.length; i++) {
      model.brakeGlows[i].scale.set(glowScale, glowScale, 1);
    }
  }

  function update(dt, input, road) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const step = Math.min(0.05, dt);
    const inp = input || { left: false, right: false, up: false, down: false };

    // Sample road at car center and ahead/behind axles
    const rCenter = road ? road.getInfo(state.z) : { x: 0, y: 0, heading: 0, width: 14 };
    const roadWidth = rCenter.width || 14;
    const roadHalf = roadWidth * 0.5;
    const asphaltLimit = Math.max(1.5, roadHalf - 0.85);
    const maxLateral = rCenter.lateralLimit ?? roadHalf + 3.2;

    // Detect off-road (grass) fraction: 0 = on asphalt, 1 = fully on grass
    const absLat = Math.abs(state.lateral);
    const offRoadAmount = Math.max(0, Math.min(1, (absLat - asphaltLimit) / 1.35));
    // Let a scrape use the shoulder to recover, but don't make it a permanent
    // fourth lane outside traffic. Steering back in still works at zero speed.
    const deep = absLat > roadHalf + 0.4;
    timeInRunoff = deep ? Math.min(4, timeInRunoff + step) : 0;
    state.gravel = THREE.MathUtils.smoothstep(timeInRunoff, 1.1, 3.8);

    // --- Longitudinal Physics (Acceleration Curve, Braking, Grass Drag) ---
    const braking = Boolean(inp.down);
    const accelerating = (inp.up || state.boost) && !braking;
    const speed01 = Math.min(1, state.speed / MAX_SPEED);
    let accelNorm = 0;

    if (accelerating) {
      const top = state.boost ? BOOST_SPEED : MAX_SPEED;
      const effectiveMax = (top - offRoadAmount * (top - OFFROAD_MAX_SPEED)) * (1 - state.gravel);
      // Punchy low-end torque that tapers smoothly near top speed
      const torqueCurve = Math.max(0.18, 1.0 - 0.72 * speed01 * speed01);
      const accel = (BASE_ACCEL * torqueCurve + (state.boost ? 49 : 0)) * (1 - 0.42 * offRoadAmount);
      if (state.speed < effectiveMax) {
        state.speed = Math.min(effectiveMax, state.speed + accel * step);
        accelNorm = torqueCurve;
      } else {
        // Above off-road speed cap on grass -> drag pulls speed back down
        state.speed = Math.max(effectiveMax, state.speed - (12 + OFFROAD_DRAG * offRoadAmount) * step);
      }
    } else if (braking) {
      state.speed = Math.max(0, state.speed - BRAKE_DECEL * step);
    } else {
      // Natural coasting + aerodynamic drag + grass rolling resistance
      const drag = COAST_DRAG + AERO_DRAG * state.speed * state.speed + OFFROAD_DRAG * 0.85 * offRoadAmount;
      state.speed = Math.max(0, state.speed - drag * step);
    }

    // --- Steering & Speed-Sensitive Lateral Physics ---
    const rawSteer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const steerRate = rawSteer !== 0 ? 15.0 : 22.0;
    steerAngle += (rawSteer - steerAngle) * (1 - Math.exp(-steerRate * step));

    // Compute road tangent & curvature before advancing so cornering feels connected
    const centrifugalPush = THREE.MathUtils.clamp(-(rCenter.turn || 0) * state.speed ** 2 * 0.065, -1.15, 1.15);

    const steeringBack = accelerating && absLat > asphaltLimit && rawSteer * state.lateral < 0;
    const lowSpeedFactor = Math.max(steeringBack ? 0.57 : 0, Math.min(1, state.speed / 7.5));
    const gripFactor = 1.0 - 0.32 * offRoadAmount;
    const flick = rawSteer * latVel < -3.2;
    const slide = (flick || (braking && rawSteer)) && state.speed > 26 && offRoadAmount < 0.35;
    state.slip = slide ? Math.min(1, state.slip + step * 9.5) : state.slip * Math.exp(-4.5 * step);
    const maxLatSpeed = (10.8 + 4.4 * speed01) * lowSpeedFactor * gripFactor;
    const targetLatVel = steerAngle * maxLatSpeed + centrifugalPush * lowSpeedFactor;

    // Release catches a lane quickly; the tail still swings when reversing direction.
    const latGrip = (rawSteer === 0 ? 22 : 14 - 3.2 * state.slip) * gripFactor;
    latVel += (targetLatVel - latVel) * (1 - Math.exp(-latGrip * step));

    // Advance car forward along -Z and laterally across road
    state.z -= state.speed * step;
    state.lateral += latVel * step;

    // Soft-clamp at outer off-road boundary
    if (state.lateral > maxLateral) {
      state.lateral = maxLateral;
      if (latVel > 0) latVel = 0;
    } else if (state.lateral < -maxLateral) {
      state.lateral = -maxLateral;
      if (latVel < 0) latVel = 0;
    }

    // Re-sample road at new Z for exact surface placement
    const rNow = road ? road.getInfo(state.z) : rCenter;

    state.x = rNow.x + state.lateral;
    state.y = rNow.y;

    // Derive exact geometric yaw & hill pitch from road surface points
    const roadYaw = rNow.heading || 0;
    const grade = rNow.grade ?? (road ? (road.getInfo(state.z - 2).y - rNow.y) / 2 : 0);
    const targetRoadPitch = Math.atan(grade * Math.cos(roadYaw));

    syncVisuals(step, roadYaw, targetRoadPitch, accelNorm, offRoadAmount, braking);
    marks.update(state, road);
  }

  function reset() {
    state.x = 0;
    state.y = 0;
    state.z = 0;
    state.heading = 0;
    state.speed = 0;
    state.lateral = 0;
    state.boost = false;
    state.slip = 0;
    state.gravel = timeInRunoff = 0;
    marks.reset();
    model.jets.visible = false;
    state.crashed = false;

    steerAngle = 0;
    latVel = 0;
    visualYaw = 0;
    bodyRoll = 0;
    bodyPitch = 0;
    roadPitch = 0;
    brakeIntensity = 0;
    rumblePhase = 0;

    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    model.root.rotation.y = 0;
    model.bodyGroup.position.set(0, 0, 0);
    model.bodyGroup.rotation.set(0, 0, 0);
    for (let i = 0; i < model.frontSteerPivots.length; i++) {
      model.frontSteerPivots[i].rotation.y = 0;
    }
    model.tailLightMat.emissiveIntensity = 1.4;
    model.thirdBrakeMat.emissiveIntensity = 0.15;
    model.brakeGlowMat.opacity = 0.28;
    for (let i = 0; i < model.brakeGlows.length; i++) {
      model.brakeGlows[i].scale.set(1, 1, 1);
    }
  }

  return {
    object,
    state,
    update,
    reset,
    setColor(hex) {
      model.paintMat.color.setHex(hex);
      if (hex === 0xe31b2d) model.accentPaintMat.color.setHex(0xb81020);
      else model.accentPaintMat.color.setHex(hex).multiplyScalar(0.66);
    },
    halfSize: { x: 1.0, z: 2.2 },
  };
}
