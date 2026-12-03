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
    /* ---- Fable 5.2: combo, nitro, missions, popups ---- */
    .hr-hud .hr-mission{position:absolute;top:clamp(62px,13vw,96px);left:50%;transform:translateX(-50%);
      min-width:min(78vw,340px);padding:7px 14px 9px;border-radius:14px;background:rgba(12,10,32,.5);
      border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);text-align:center}
    .hr-hud .hr-mission-t{font-size:clamp(11px,2.9vw,14px);letter-spacing:.1em;text-transform:uppercase;font-weight:700}
    .hr-hud .hr-mission-b{height:4px;margin-top:6px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden}
    .hr-hud .hr-mission-b i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3aff8a,#ffd23a);transition:width .2s}
    .hr-hud .hr-mission.done{animation:hr-pop .5s ease-out}
    .hr-hud .hr-combo{position:absolute;top:clamp(120px,27vw,190px);left:50%;transform:translateX(-50%);
      display:flex;flex-direction:column;align-items:center;opacity:0;transition:opacity .25s}
    .hr-hud .hr-combo.on{opacity:1}
    .hr-hud .hr-combo-x{font-size:clamp(40px,12vw,76px);font-weight:900;font-style:italic;line-height:1;
      color:#fff;text-shadow:0 0 18px #ff5a3c,0 0 44px rgba(255,90,60,.7),0 3px 0 #b3261a}
    .hr-hud .hr-combo.max .hr-combo-x{color:#fff3b0;text-shadow:0 0 18px #ffd23a,0 0 50px #ff9a00,0 3px 0 #b3661a}
    .hr-hud .hr-combo-x.bump{animation:hr-pop .28s ease-out}
    .hr-hud .hr-combo-l{font-size:clamp(9px,2.4vw,12px);letter-spacing:.3em;color:rgba(255,255,255,.75);margin-top:2px}
    .hr-hud .hr-combo-b{width:clamp(90px,26vw,150px);height:5px;border-radius:5px;margin-top:6px;background:rgba(255,255,255,.18);overflow:hidden}
    .hr-hud .hr-combo-b i{display:block;height:100%;width:100%;background:#ff5a3c;transform-origin:left}
    @keyframes hr-pop{0%{transform:scale(1.7)}100%{transform:scale(1)}}
    .hr-hud .hr-pops{position:absolute;left:0;right:0;top:38%;height:0}
    .hr-hud .hr-popup{position:absolute;left:50%;top:0;white-space:nowrap;font-weight:900;font-style:italic;
      font-size:clamp(20px,6.4vw,38px);letter-spacing:.04em;text-shadow:0 2px 0 rgba(0,0,0,.55),0 0 22px currentColor;
      animation:hr-float 1.05s cubic-bezier(.15,.8,.3,1) both;will-change:transform,opacity}
    .hr-hud .hr-popup small{display:block;font-size:.5em;letter-spacing:.2em;font-style:normal;text-align:center;color:#fff;text-shadow:0 1px 4px #000}
    @keyframes hr-float{0%{opacity:0;transform:translate(-50%,24px) scale(.5)}16%{opacity:1;transform:translate(-50%,0) scale(1.18)}
      30%{transform:translate(-50%,-6px) scale(1)}100%{opacity:0;transform:translate(-50%,-90px) scale(.95)}}
    .hr-hud .hr-toast{position:absolute;left:0;right:0;top:27%;text-align:center;font-weight:900;letter-spacing:.2em;
      font-size:clamp(22px,7vw,46px);color:#fff;text-shadow:0 0 24px #19b8ff,0 3px 0 rgba(0,0,0,.5);opacity:0;pointer-events:none}
    .hr-hud .hr-toast small{display:block;font-size:.4em;letter-spacing:.14em;color:#ffd23a;margin-top:6px}
    .hr-hud .hr-toast.show{animation:hr-toast 2.2s ease-out both}
    @keyframes hr-toast{0%{opacity:0;transform:scale(1.6);letter-spacing:.6em}14%{opacity:1;transform:scale(1);letter-spacing:.2em}78%{opacity:1}100%{opacity:0;transform:translateY(-20px)}}
    .hr-hud .hr-nitro{position:absolute;left:50%;transform:translateX(-50%);bottom:clamp(128px,36vw,218px);
      width:clamp(170px,50vw,280px);text-align:center}
    .hr-hud .hr-nitro-b{height:12px;border-radius:12px;background:rgba(10,14,40,.6);border:1px solid rgba(140,235,255,.45);overflow:hidden}
    .hr-hud .hr-nitro-b i{display:block;height:100%;width:0;border-radius:12px;background:linear-gradient(90deg,#1c7dff,#4fe8ff,#fff)}
    .hr-hud .hr-nitro-l{font-size:clamp(9px,2.4vw,12px);letter-spacing:.26em;margin-top:5px;color:rgba(190,240,255,.85);font-weight:700}
    .hr-hud .hr-nitro.ready .hr-nitro-b{box-shadow:0 0 16px #4fe8ff}
    .hr-hud .hr-nitro.ready .hr-nitro-l{animation:hr-pulse .7s ease-in-out infinite;color:#fff}
    .hr-hud .hr-nitro.active .hr-nitro-b i{background:linear-gradient(90deg,#ff5a3c,#ffd23a,#fff)}
    .hr-hud .hr-btn{position:absolute;pointer-events:auto;border:0;color:#fff;font:inherit;font-weight:900;cursor:pointer;
      -webkit-tap-highlight-color:transparent;touch-action:none}
    .hr-hud .hr-nbtn{right:clamp(14px,4vw,30px);bottom:clamp(22px,7vw,46px);width:clamp(84px,24vw,128px);height:clamp(84px,24vw,128px);
      border-radius:50%;font-size:clamp(13px,3.6vw,18px);letter-spacing:.1em;
      background:radial-gradient(circle at 35% 30%,#7ff3ff,#1c7dff 62%,#103a9c);border:3px solid rgba(255,255,255,.75);
      box-shadow:0 0 0 0 rgba(79,232,255,.8),0 8px 22px rgba(0,0,0,.45);opacity:.35;filter:grayscale(.8);transition:opacity .2s,filter .2s,transform .1s}
    .hr-hud .hr-nbtn.ready{opacity:1;filter:none;animation:hr-ring 1s ease-out infinite}
    .hr-hud .hr-nbtn.active{opacity:1;filter:none;background:radial-gradient(circle at 35% 30%,#fff3b0,#ff8a2a 62%,#b3261a);transform:scale(.93)}
    @keyframes hr-ring{0%{box-shadow:0 0 0 0 rgba(79,232,255,.8),0 8px 22px rgba(0,0,0,.45)}100%{box-shadow:0 0 0 22px rgba(79,232,255,0),0 8px 22px rgba(0,0,0,.45)}}
    .hr-hud .hr-mute{left:clamp(12px,3.4vw,24px);bottom:clamp(20px,6vw,40px);width:46px;height:46px;border-radius:50%;
      background:rgba(12,10,32,.5);border:1px solid rgba(255,255,255,.25);font-size:19px;z-index:3}
    .hr-hud .hr-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
    .hr-hud .hr-vig{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s;
      background:radial-gradient(ellipse at center,transparent 45%,rgba(40,180,255,.38) 100%)}
    .hr-hud.playing .hr-screen{background:none}
    .hr-hud:not(.playing) .hr-mission,.hr-hud:not(.playing) .hr-nitro,.hr-hud:not(.playing) .hr-nbtn,.hr-hud:not(.playing) .hr-combo{display:none}
    .hr-hud .hr-how{display:grid;gap:8px;font-size:clamp(12px,3.2vw,15px);letter-spacing:.04em;text-align:left;
      padding:14px 16px;border-radius:16px;background:rgba(12,10,32,.55);border:1px solid rgba(255,255,255,.14)}
    .hr-hud .hr-how b{color:var(--accent2)}
    .hr-hud .hr-how .n b{color:#4fe8ff}
    .hr-hud .hr-table{width:min(80vw,320px);font-size:clamp(12px,3.2vw,15px);display:grid;gap:3px}
    .hr-hud .hr-table div{display:flex;justify-content:space-between;padding:4px 12px;border-radius:8px;background:rgba(255,255,255,.07);font-variant-numeric:tabular-nums}
    .hr-hud .hr-table div.me{background:rgba(255,179,71,.28);color:#fff;font-weight:700}
    .hr-hud .hr-medal{font-size:clamp(13px,3.4vw,17px);letter-spacing:.18em;font-weight:800;color:#4fe8ff;text-transform:uppercase}
    .hr-hud .hr-big{font-size:clamp(44px,14vw,84px);font-weight:900;line-height:1;font-variant-numeric:tabular-nums;
      background:linear-gradient(180deg,#fff,var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
    .hr-hud .hr-garage{display:flex;flex-direction:column;align-items:center;gap:7px}
    .hr-hud .hr-swatches{display:flex;gap:clamp(4px,1.4vw,7px);flex-wrap:wrap;justify-content:center;max-width:min(88vw,400px)}
    .hr-hud .hr-sw{width:clamp(28px,8.6vw,40px);height:clamp(28px,8.6vw,40px);border-radius:50%;border:2px solid rgba(255,255,255,.35);
      position:relative;cursor:pointer;padding:0;display:grid;place-items:center;font:700 9px/1 inherit;color:#fff;
      -webkit-tap-highlight-color:transparent;box-shadow:inset 0 -6px 10px rgba(0,0,0,.35),inset 0 5px 8px rgba(255,255,255,.3)}
    .hr-hud .hr-sw.sel{border-color:#fff;box-shadow:0 0 0 3px var(--accent2),inset 0 -6px 10px rgba(0,0,0,.35)}
    .hr-hud .hr-sw.lock{filter:saturate(.35) brightness(.5);cursor:default;text-shadow:0 1px 2px #000}
    .hr-hud .hr-sw.new{animation:hr-pulse .6s ease-in-out infinite}
    .hr-hud .hr-garage .hr-label b{color:var(--accent2)}
    @media (orientation:landscape){
      .hr-hud .hr-speed{left:clamp(84px,9vw,130px);transform:none;width:clamp(130px,17vw,200px)}
      .hr-hud .hr-nitro{bottom:clamp(18px,4vh,34px)}
      .hr-hud .hr-combo{top:clamp(84px,16vh,150px)}
      .hr-hud .hr-mission{top:clamp(14px,3vh,26px)}
      .hr-hud .hr-toast{top:34%}
      .hr-hud .hr-pops{top:46%}
    }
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

  // ---- Fable 5.2 widgets ----
  const extra = document.createElement("div");
  extra.innerHTML = `
    <div class="hr-vig"></div>
    <div class="hr-mission"><div class="hr-mission-t" data-mt></div><div class="hr-mission-b"><i data-mb></i></div></div>
    <div class="hr-combo"><div class="hr-combo-x" data-cx>x2</div><div class="hr-combo-l">COMBO</div><div class="hr-combo-b"><i data-cb></i></div></div>
    <div class="hr-pops"></div>
    <div class="hr-toast"></div>
    <div class="hr-nitro"><div class="hr-nitro-b"><i data-nb></i></div><div class="hr-nitro-l" data-nl>NITRO</div></div>
    <button class="hr-btn hr-nbtn" aria-label="Nitro">NITRO</button>
    <button class="hr-btn hr-mute" aria-label="Sound on or off">♪</button>
    <div class="hr-flash"></div>`;
  while (extra.firstChild) hud.insertBefore(extra.firstChild, screen);
  const q = (sel) => hud.querySelector(sel);
  const vigEl = q(".hr-vig"), missionEl = q(".hr-mission"), missionT = q("[data-mt]"), missionB = q("[data-mb]");
  const comboEl = q(".hr-combo"), comboX = q("[data-cx]"), comboB = q("[data-cb]");
  const popsEl = q(".hr-pops"), toastEl = q(".hr-toast"), nitroEl = q(".hr-nitro"), nitroB = q("[data-nb]"), nitroL = q("[data-nl]");
  const nitroBtn = q(".hr-nbtn"), muteBtn = q(".hr-mute"), flashEl = q(".hr-flash");
  const isTouch = matchMedia("(pointer:coarse)").matches || "ontouchstart" in window;
  let onNitro = null, onMute = null;
  // Stop these presses reaching the steering handler on window.
  nitroBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); if (onNitro) onNitro(); });
  muteBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); if (onMute) muteBtn.style.opacity = onMute() ? ".4" : "1"; });
  for (const b of [nitroBtn, muteBtn]) for (const t of ["touchend", "click"]) b.addEventListener(t, (e) => e.stopPropagation());

  const popPool = [];
  for (let i = 0; i < 6; i++) { const el = document.createElement("div"); el.className = "hr-popup"; el.style.display = "none"; popsEl.appendChild(el); popPool.push(el); }
  let popIndex = 0, lastCombo = 1, lastNitroW = -1, lastNitroState = "", lastMission = "", lastMissionW = -1, lastComboW = -1;
  function popup(text, sub, color, lane) {
    const el = popPool[popIndex];
    popIndex = (popIndex + 1) % popPool.length;
    el.style.display = "none";
    el.innerHTML = sub ? `${text}<small>${sub}</small>` : text;
    el.style.color = color || "#ffd23a";
    el.style.marginLeft = ((lane || 0) * 22) + "vw";
    el.style.top = ((popIndex % 3) * 34 - 20) + "px";
    void el.offsetWidth;
    el.style.display = "block";
  }
  function toast(text, sub) {
    toastEl.innerHTML = sub ? `${text}<small>${sub}</small>` : text;
    toastEl.classList.remove("show");
    void toastEl.offsetWidth;
    toastEl.classList.add("show");
  }
  function setCombo(mult, left01) {
    if (mult !== lastCombo) {
      comboEl.classList.toggle("on", mult > 1);
      comboEl.classList.toggle("max", mult >= 10);
      if (mult > 1) {
        comboX.textContent = "x" + mult;
        if (mult > lastCombo) { comboX.classList.remove("bump"); void comboX.offsetWidth; comboX.classList.add("bump"); }
      }
      lastCombo = mult;
    }
    const w = Math.round(left01 * 50);
    if (w !== lastComboW) { lastComboW = w; comboB.style.transform = `scaleX(${w / 50})`; }
  }
  function setNitro(level01, active, ready) {
    const w = Math.round(level01 * 100);
    if (w !== lastNitroW) { lastNitroW = w; nitroB.style.width = w + "%"; }
    const state = active ? "active" : ready ? "ready" : "";
    if (state !== lastNitroState) {
      lastNitroState = state;
      nitroEl.className = "hr-nitro " + state;
      nitroBtn.className = "hr-btn hr-nbtn " + state;
      nitroL.textContent = active ? "NITRO! SMASH THROUGH!" : ready ? (isTouch ? "NITRO READY - TAP THE BUTTON" : "NITRO READY - PRESS SPACE") : "NITRO";
      vigEl.style.opacity = active ? "1" : "0";
    }
  }
  function setMission(text, progress01, done) {
    if (text !== lastMission) { lastMission = text; missionT.textContent = text; }
    const w = Math.round(progress01 * 100);
    if (w !== lastMissionW) { lastMissionW = w; missionB.style.width = w + "%"; }
    if (done) { missionEl.classList.remove("done"); void missionEl.offsetWidth; missionEl.classList.add("done"); }
  }
  function flash(strength, color) {
    flashEl.style.background = color || "#fff";
    flashEl.style.transition = "none";
    flashEl.style.opacity = String(strength);
    void flashEl.offsetWidth;
    flashEl.style.transition = "opacity .5s ease-out";
    flashEl.style.opacity = "0";
  }
  function setPlaying(on) { hud.classList.toggle("playing", !!on); }
  function setHandlers(h) { onNitro = h.nitro; onMute = h.mute; if (h.muted) muteBtn.style.opacity = ".4"; }

  // Garage: car colours unlocked by total coins collected.
  let garage = null;
  function renderGarage(earned) {
    if (!garage) return;
    const g = garage.get();
    const box = document.createElement("div");
    box.className = "hr-garage";
    const next = g.colors.find((c) => c.cost > g.bank);
    box.innerHTML = `<div class="hr-label">${earned ? `<b>+${earned}</b> coins &middot; ` : ``}<b>${g.bank}</b> coins banked${next ? ` &middot; next colour at ${next.cost}` : ` &middot; all colours unlocked`}</div>
      <div class="hr-swatches">${g.colors.map((c, i) => {
        const locked = c.cost > g.bank;
        return `<button class="hr-sw${i === g.selected ? " sel" : ""}${locked ? " lock" : ""}${g.fresh.includes(i) ? " new" : ""}" data-i="${i}" style="background:${c.css}" aria-label="${c.name}">${locked ? c.cost : ""}</button>`;
      }).join("")}</div>`;
    const pick = (e) => {
      const b = e.target.closest("[data-i]");
      e.stopPropagation();
      if (e.type === "touchend") e.preventDefault();
      if (!b) return;
      const i = +b.dataset.i;
      if (g.colors[i].cost > g.bank) return;
      garage.pick(i);
      box.querySelectorAll(".hr-sw").forEach((el) => el.classList.toggle("sel", +el.dataset.i === i));
    };
    box.addEventListener("click", pick);
    box.addEventListener("touchend", pick, { passive: false });
    card.insertBefore(box, card.lastElementChild);
  }
  function setGarage(api) { garage = api; }

  let cb = null, armAt = 0;
  const trigger = () => { try { ensureAudio(); if (actx && actx.state === "suspended") actx.resume(); } catch (e) {} if (cb && performance.now() >= armAt) { const f = cb; cb = null; screen.classList.remove("show"); f(); } };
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
  }

  function getScores() {
    try { const a = JSON.parse(localStorage.getItem("hr2-scores") || "[]"); return Array.isArray(a) ? a.filter((n) => n > 0).slice(0, 5) : []; } catch (e) { return []; }
  }
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  function showStart(onStart) {
    cb = onStart; armAt = 0;
    setPlaying(false);
    const best = getScores()[0] || 0;
    card.innerHTML = `<div class="hr-title">HORIZON RUN</div>
      <div class="hr-sub">Version 2 &middot; dodge, squeeze, smash</div>
      <div class="hr-how">
        <div>${isTouch ? "<b>Hold</b> the screen to drive. Hold the <b>left / right</b> side to steer." : "<b>Arrows / WASD</b> to drive and steer."}</div>
        <div>Squeeze past traffic for a <b>NEAR MISS</b> and build your <b>COMBO</b>.</div>
        <div class="n">Fill the <b>NITRO</b> bar, then ${isTouch ? "tap <b>NITRO</b> or swipe up" : "press <b>Space</b>"} to <b>smash through</b> everything.</div>
      </div>
      ${best ? `<div class="hr-stat"><div class="hr-label">Your best</div><div class="hr-num best">${fmt(best)}</div></div>` : ``}
      <div class="hr-cta">${isTouch ? "Tap to drive" : "Press Space to drive"}</div>`;
    renderGarage(0);
    screen.classList.add("show");
  }
  function showGameOver(score, onRestart, stats) {
    cb = onRestart; armAt = performance.now() + 550;
    setPlaying(false);
    const before = getScores();
    const best = before[0] || getBest();
    const newBest = score > best && score > 0;
    const list = before.concat([score]).sort((a, b) => b - a).slice(0, 5);
    try { localStorage.setItem("hr2-scores", JSON.stringify(list)); } catch (e) {}
    if (score > getBest()) setBest(score);
    const st = stats || {};
    let mine = false;
    const rows = list.map((n, i) => {
      const me = !mine && n === score; if (me) mine = true;
      return `<div class="${me ? "me" : ""}"><span>${i + 1}.</span><span>${fmt(n)}</span></div>`;
    }).join("");
    const gap = best - score;
    card.innerHTML = `
      <div class="hr-over">WRECKED</div>
      ${st.medal ? `<div class="hr-medal">${st.medal}</div>` : ``}
      <div class="hr-big">${fmt(score)}</div>
      ${newBest ? `<div class="hr-newbest">New best!</div>` : gap > 0 ? `<div class="hr-sub">${fmt(gap)} short of your best</div>` : ``}
      <div class="hr-rows">
        <div class="hr-stat"><div class="hr-label">Distance</div><div class="hr-num">${fmt(st.distance || 0)} m</div></div>
        <div class="hr-stat"><div class="hr-label">Near misses</div><div class="hr-num">${st.nearMisses || 0}</div></div>
        <div class="hr-stat"><div class="hr-label">Best combo</div><div class="hr-num best">x${st.bestCombo || 1}</div></div>
      </div>
      <div class="hr-rows">
        <div class="hr-stat"><div class="hr-label">Coins</div><div class="hr-num">${st.coins || 0}</div></div>
        <div class="hr-stat"><div class="hr-label">Smashed</div><div class="hr-num">${st.smashed || 0}</div></div>
        <div class="hr-stat"><div class="hr-label">Missions</div><div class="hr-num">${st.missions || 0}</div></div>
      </div>
      <div class="hr-table">${rows}</div>
      ${st.goal ? `<div class="hr-label">${st.goal}</div>` : ``}
      <div class="hr-cta">${isTouch ? "Tap to go again" : "Press Space to go again"}</div>`;
    renderGarage(st.coins || 0);
    card.style.animation = "none"; void card.offsetWidth; card.style.animation = "";
    screen.classList.add("show");
  }
  function hide() { screen.classList.remove("show"); setPlaying(true); }

  return { update, showStart, showGameOver, hide, engine, crash,
    popup, toast, setCombo, setNitro, setMission, flash, setPlaying, setHandlers, setGarage, isTouch };
}
