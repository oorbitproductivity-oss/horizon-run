// STUB (owner: GLM 5.2). Plain text HUD.
export function createHud(root) {
  const el = document.createElement("div");
  el.style.cssText = "position:absolute;top:12px;left:12px;color:#fff;font:20px monospace";
  root.appendChild(el);
  const msg = document.createElement("div");
  msg.style.cssText = "position:absolute;inset:0;display:none;place-items:center;color:#fff;font:32px monospace;pointer-events:auto;background:rgba(0,0,0,.5)";
  root.appendChild(msg);
  let cb = null;
  const go = () => { if (cb) { const f = cb; cb = null; msg.style.display = "none"; f(); } };
  addEventListener("keydown", (e) => { if (e.code === "Space" || e.code === "Enter") go(); });
  msg.addEventListener("click", go);
  return {
    update({ speed, score, distance }) { el.textContent = `${Math.round(speed)} km/h   score ${score}`; },
    showStart(onStart) { cb = onStart; msg.textContent = "HORIZON RUN - press Space"; msg.style.display = "grid"; },
    showGameOver(score, onRestart) { cb = onRestart; msg.textContent = `CRASH! score ${score} - press Space`; msg.style.display = "grid"; },
    hide() { msg.style.display = "none"; },
    engine(v) {}, crash() {},
  };
}
