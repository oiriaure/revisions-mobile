/* ------------------------------------------------------------------
   Thème « Poudlard » (direction « Poudlard académique ») :
   - lueur Lumos très discrète qui suit la souris (derrière les cartes) ;
   - formule magique écrite en lettres dorées quand on clique dans le
     décor (pas sur un bouton ni une carte), avec une gerbe d'étincelles.
   Le reste du thème est en CSS (styles.css, :root[data-theme="poudlard"]).
   Respecte « réduire les animations » du système.
------------------------------------------------------------------- */
window.Poudlard = (function () {
  "use strict";
  const SPELLS = ["Lumos", "Wingardium Leviosa", "Expecto Patronum", "Accio", "Alohomora", "Expelliarmus", "Riddikulus", "Nox", "Reparo", "Silencio", "Revelio", "Finite Incantatem"];
  const reduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const IGNORE = "button, a, input, select, textarea, label, summary, [role=button], [data-href], .card-box, .dash-card, .tile, .step, .list, .rp, .face, .qcm-card, .opt, .modal, .dialog, #sidebar, #titlebar, .mb-tabs, .pop, #palette, .note-editor, .chat";
  let on = false, glow = null, raf = 0, mx = -999, my = -999, last = "";

  function setup() {
    if (glow) return;
    glow = document.createElement("div");
    glow.id = "lumos-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.prepend(glow);
    addEventListener("pointermove", e => {
      if (!on || e.pointerType === "touch") return;
      mx = e.clientX; my = e.clientY;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; glow.style.setProperty("--lx", mx + "px"); glow.style.setProperty("--ly", my + "px"); });
    }, { passive: true });
    addEventListener("pointerdown", e => {
      if (!on || reduce.matches || e.button > 0 || e.target.closest(IGNORE)) return;
      cast(e.clientX, e.clientY);
    }, { passive: true });
  }

  /* Formule magique + étincelles */
  function cast(x, y) {
    let text = SPELLS[Math.floor(Math.random() * SPELLS.length)];
    if (text === last) text = SPELLS[(SPELLS.indexOf(text) + 1) % SPELLS.length];
    last = text;
    const s = document.createElement("div");
    s.className = "spell";
    s.textContent = text;
    s.style.left = x + "px"; s.style.top = y + "px";
    document.body.appendChild(s);
    for (let i = 0; i < 12; i++) {
      const p = document.createElement("i");
      p.className = "spell-spark";
      const a = Math.random() * 6.28, d = 30 + Math.random() * 60;
      p.style.left = x + "px"; p.style.top = y + "px";
      p.style.setProperty("--dx", Math.cos(a) * d + "px");
      p.style.setProperty("--dy", Math.sin(a) * d - 20 + "px");
      p.style.animationDelay = Math.random() * 0.12 + "s";
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
    setTimeout(() => s.remove(), 2300);
  }

  function set(enable) {
    on = !!enable;
    if (on) setup();
    if (glow) glow.hidden = !on;
  }

  return { set, cast, active: () => on };
})();
