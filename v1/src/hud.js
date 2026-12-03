// HUD for "Horizon Run" (owner: GLM 5.2). DOM + CSS injected from this module.
// Speedometer dial, score/distance counters, start + game-over screens, Web Audio engine + crash.
// Keeps the exact interface from CONTRACT.md.
export function createHud(root) {
  const style = document.createElement("style");
  style.textContent = `
    .hr-hud,.hr-hud *{box-sizing:border-box;margin:0;padding:0}
    .hr-hud{position:absolute;inset:0;pointer-events:none;
      font-family:ui-monospace,"SF Mono","Roboto Mono",Menlo,Consolas,monospace;
      color:#fff;user-select:none;-webkit-user-select:none;
      --accent:#ff5a3c;--accent2:#ffb347;
      --glow:0 0 12px rgba(255,90,60,.55),0 0 28px rgba(255,90,60,.25)}
    .hr-hud .hr-top{position:absolute;top:0;left:0;right:0;display:flex;
      justify-content:space-between;align-items:flex-start;
      padding:clamp(10px,2.4vw,22px) clamp(12px,3vw,28px);gap:12px}
    .hr-hud .hr-label{font-size:clamp(9px,1.7vw,12px);letter-spacing:.22em;
      text-transform:uppercase;color:rgba(255,255,255,.6);margin-bottom:2px}
    .hr-hud .hr-value{font-size:clamp(20px,4.6vw,34px);font-weight:700;letter-spacing:.04em;
      text-shadow:0 2px 10px rgba(0,0,0,.6);font-variant-numeric:tabular-nums}
    .hr-hud .hr-value.accent{color:var(--accent2)}
    .hr-hud .hr-dist{text-align:right}
    .hr-hud .hr-speed{position:absolute;bottom:clamp(14px,3.2vw,30px);left:50%;
      transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px;
      width:clamp(150px,30vw,230px)}
    .hr-hud .hr-dial{width:100%;height:auto;overflow:visible}
    .hr-hud .hr-needle{transition:transform .08s linear;transform-origin:110px 110px}
    .hr-hud .hr-kmh{font-size:clamp(11px,2.2vw,16px);letter-spacing:.18em;opacity:.85;
      font-variant-numeric:tabular-nums}
    .hr-hud .hr-kmh b{color:var(--accent);font-weight:700}
    .hr-hud .hr-screen{position:absolute;inset:0;display:none;align-items:center;
      justify-content:center;pointer-events:auto;
      background:radial-gradient(ellipse at center,rgba(20,8,30,.55),rgba(0,0,0,.78));
      backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);text-align:center;padding:20px}
    .hr-hud .hr-screen.show{display:flex}
    .hr-hud .hr-card{max-width:min(92vw,520px);display:flex;flex-direction:column;
      align-items:center;gap:clamp(10px,2.4vw,18px);animation:hr-rise .5s cubic-bezier(.2,.8,.2,1) both}
    @keyframes hr-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
    .hr-hud .hr-title{font-size:clamp(34px,9vw,64px);font-weight:800;letter-spacing:.14em;
      background:linear-gradient(180deg,#fff 0%,var(--accent2) 55%,var(--accent) 100%);
      -webkit-background-clip:text;background-clip:text;color:transparent;
      filter:drop-shadow(0 4px 18px rgba(255,90,60,.45));line-height:1}
    .hr-hud .hr-sub{font-size:clamp(13px,2.8vw,18px);letter-spacing:.14em;
      text-transform:uppercase;color:rgba(255,255,255,.78)}
    .hr-hud .hr-cta{margin-top:6px;font-size:clamp(12px,2.4vw,16px);letter-spacing:.2em;
      text-transform:uppercase;color:var(--accent2);animation:hr-pulse 1.4s ease-in-out infinite}
    @keyframes hr-pulse{0%,100%{opacity:.55}50%{opacity:1}}
    .hr-hud .hr-over{font-size:clamp(28px,7vw,50px);font-weight:800;letter-spacing:.12em;
      color:var(--accent);text-shadow:var(--glow)}
    .hr-hud .hr-stat{display:flex;flex-direction:column;align-items:center;gap:2px}
    .hr-hud .hr-stat .hr-num{font-size:clamp(22px,5vw,34px);font-weight:700;
      font-variant-numeric:tabular-nums}
    .hr-hud .hr-stat .hr-num.best{color:var(--accent2)}
    .hr-hud .hr-newbest{color:var(--accent2);font-weight:700;letter-spacing:.2em;
      text-transform:uppercase;font-size:clamp(11px,2.2vw,14px);animation:hr-pulse 1s ease-in-out infinite}
    .hr-hud .hr-rows{display:flex;gap:clamp(18px,5vw,40px)}
    @media (orientation:portrait){
      .hr-hud .hr-speed{width:clamp(130px,42vw,200px);bottom:clamp(12px,4vh,26px)}
      .hr-hud .hr-top{padding:clamp(8px,2.6vw,18px) clamp(10px,3.4vw,22px)}
    }
  `;
  root.appendChild(style);

  const hud = document.createElement("div");
  hud.className = "hr-hud";
  root.appendChild(hud);

  // top counters
  const top = document.createElement("div");
  top.className = "hr-top";
  top.innerHTML = `<div><div class="hr-label">Score</div><div class="hr-value" data-score>0</div></div>
    <div class="hr-dist"><div class="hr-label">Distance</div><div class="hr-value accent" data-dist>0 m</div></div>`;
  hud.appendChild(top);
  const scoreEl = top.querySelector("[data-score]");
  const distEl = top.querySelector("[data-dist]");

  // speedometer dial
  const speed = document.createElement("div");
  speed.className = "hr-speed";
  speed.innerHTML = `
    <svg class="hr-dial" viewBox="0 0 220 140" aria-hidden="true">
      <defs>
        <linearGradient id="hr-arc" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#3aff8a"/>
          <stop offset="55%" stop-color="#ffd23a"/>
          <stop offset="100%" stop-color="#ff5a3c"/>
        </linearGradient>
        <filter id="hr-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <path d="M 22 110 A 88 88 0 0 1 198 110" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="10" stroke-linecap="round"/>
      <path id="hr-arcval" d="M 22 110 A 88 88 0 0 1 198 110" fill="none" stroke="url(#hr-arc)" stroke-width="10" stroke-linecap="round" stroke-dasharray="277" stroke-dashoffset="277" filter="url(#hr-glow)"/>
      <g class="hr-ticks" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-linecap="round"></g>
      <g class="hr-needle" data-needle>
        <line x1="110" y1="110" x2="110" y2="36" stroke="#fff" stroke-width="3" stroke-linecap="round" filter="url(#hr-glow)"/>
        <circle cx="110" cy="110" r="7" fill="#fff"/>
        <circle cx="110" cy="110" r="3" fill="#ff5a3c"/>
      </g>
    </svg>
    <div class="hr-kmh"><b data-kmh>0</b> km/h</div>`;
  hud.appendChild(speed);
  const arcVal = speed.querySelector("#hr-arcval");
  const needle = speed.querySelector("[data-needle]");
  const kmhEl = speed.querySelector("[data-kmh]");
  const tickGroup = speed.querySelector(".hr-ticks");
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    const ang = Math.PI * (1 - t);
    const cx = 110, cy = 110, r1 = 96, r2 = 104;
    const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
    ln.setAttribute("x1", cx + Math.cos(ang) * r1);
    ln.setAttribute("y1", cy - Math.sin(ang) * r1);
    ln.setAttribute("x2", cx + Math.cos(ang) * r2);
    ln.setAttribute("y2", cy - Math.sin(ang) * r2);
    tickGroup.appendChild(ln);
  });

  // center overlay screen
  const screen = document.createElement("div");
  screen.className = "hr-screen";
  hud.appendChild(screen);
  const card = document.createElement("div");
  card.className = "hr-card";
  screen.appendChild(card);

  let cb = null;
  const trigger = () => { if (cb) { const f = cb; cb = null; screen.classList.remove("show"); f(); } };
  addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); trigger(); }
  });
  screen.addEventListener("click", trigger);
  screen.addEventListener("touchend", (e) => { e.preventDefault(); trigger(); }, { passive: false });

  // ---- Web Audio ----
  let actx = null, engineOsc = null, engineOsc2 = null, engineGain = null, masterGain = null;
  let started = false;
  function ensureAudio() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      masterGain = actx.createGain();
      masterGain.gain.value = 0.6;
      masterGain.connect(actx.destination);
      engineOsc = actx.createOscillator();
      engineOsc.type = "sawtooth";
      engineOsc.frequency.value = 60;
      engineOsc2 = actx.createOscillator();
      engineOsc2.type = "sawtooth";
      engineOsc2.frequency.value = 60 * 1.01;
      const lp = actx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 600;
      lp.Q.value = 6;
      engineGain = actx.createGain();
      engineGain.gain.value = 0.0;
      engineOsc.connect(lp);
      engineOsc2.connect(lp);
      lp.connect(engineGain);
      engineGain.connect(masterGain);
      engineOsc.start();
      engineOsc2.start();
    } catch (e) { actx = null; }
  }
  // start audio on first user gesture anywhere
  const startOnce = () => { ensureAudio(); removeEventListener("keydown", startOnce); removeEventListener("pointerdown", startOnce); removeEventListener("touchstart", startOnce); };
  addEventListener("keydown", startOnce);
  addEventListener("pointerdown", startOnce);
  addEventListener("touchstart", startOnce);

  function engine(speed01) {
    if (!actx) return;
    const f = 55 + speed01 * 275;
    const t = actx.currentTime;
    engineOsc.frequency.setTargetAtTime(f, t, 0.06);
    engineOsc2.frequency.setTargetAtTime(f * 1.01, t, 0.06);
    engineGain.gain.setTargetAtTime(0.05 + speed01 * 0.22, t, 0.1);
  }
  function crash() {
    if (!actx) return;
    try {
      const t = actx.currentTime;
      const dur = 0.5;
      const buf = actx.createBuffer(1, actx.sampleRate * dur, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = actx.createBufferSource();
      src.buffer = buf;
      const bp = actx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 800;
      bp.Q.value = 0.7;
      const g = actx.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(masterGain);
      src.start(t); src.stop(t + dur);
      const thump = actx.createOscillator();
      thump.type = "sine";
      thump.frequency.setValueAtTime(160, t);
      thump.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      const tg = actx.createGain();
      tg.gain.setValueAtTime(0.6, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      thump.connect(tg); tg.connect(masterGain);
      thump.start(t); thump.stop(t + 0.3);
      // silence the engine hum
      engineGain.gain.setTargetAtTime(0.0, t, 0.05);
    } catch (e) {}
  }

  // ---- best score (localStorage, try/catch) ----
  function getBest() {
    try { return parseInt(localStorage.getItem("hr-best") || "0", 10) || 0; } catch (e) { return 0; }
  }
  function setBest(v) {
    try { localStorage.setItem("hr-best", String(v)); } catch (e) {}
  }

  // ---- update loop ----
  let lastScore = 0, lastDist = 0, lastKmh = 0;
  function update({ speed: kmh, score, distance }) {
    const s = Math.max(0, Math.round(kmh));
    const d = Math.max(0, Math.floor(distance));
    if (s !== lastKmh) { kmhEl.textContent = s; lastKmh = s; }
    if (score !== lastScore) { scoreEl.textContent = score; lastScore = score; }
    if (d !== lastDist) { distEl.textContent = d + " m"; lastDist = d; }
    // dial: 0..~260 km/h mapped to 0..1
    const speed01 = Math.min(1, Math.max(0, kmh / 260));
    arcVal.style.strokeDashoffset = String(277 * (1 - speed01));
    // needle: 0% -> -90deg, 100% -> +90deg
    const deg = -90 + speed01 * 180;
    needle.style.transform = `rotate(${deg}deg)`;
    engine(speed01);
  }

  function showStart(onStart) {
    cb = onStart;
    card.innerHTML = `<div class="hr-title">HORIZON RUN</div>
      <div class="hr-sub">An endless sunset drive</div>
      <div class="hr-cta">Press Space to drive</div>`;
    screen.classList.add("show");
  }
  function showGameOver(score, onRestart) {
    cb = onRestart;
    const best = getBest();
    let newBest = false;
    if (score > best) { setBest(score); newBest = true; }
    const bestNow = newBest ? score : best;
    card.innerHTML = `
      <div class="hr-over">CRASH</div>
      <div class="hr-rows">
        <div class="hr-stat"><div class="hr-label">Score</div><div class="hr-num">${score}</div></div>
        <div class="hr-stat"><div class="hr-label">Best</div><div class="hr-num best">${bestNow}</div></div>
      </div>
      ${newBest ? `<div class="hr-newbest">New best!</div>` : ``}
      <div class="hr-cta">Press Space to restart</div>`;
    screen.classList.add("show");
  }
  function hide() { screen.classList.remove("show"); }

  return { update, showStart, showGameOver, hide, engine, crash };
}
