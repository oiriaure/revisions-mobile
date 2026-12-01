/* ------------------------------------------------------------------
   Fond animé « Nuit magique » (thème choisi dans Réglages › Apparence)
   Décor original dessiné au canvas : ciel étoilé et aurores, lune,
   château aux fenêtres qui vacillent au bord d'un lac, bougies qui
   flottent, étoiles filantes, chouette, brume, poussière dorée qui
   suit la souris ou le doigt.
   - s'arrête quand la fenêtre est cachée ou le thème changé ;
   - image fixe si « réduire les animations » est demandé au système ;
   - moins d'éléments et moins d'images par seconde sur téléphone.
------------------------------------------------------------------- */
window.MagicBG = (function () {
  "use strict";
  let cv = null, ctx = null, W = 0, H = 0, DPR = 1, on = false, raf = 0, lastDraw = 0, T = 0;
  let back = null, front = null, layout = null;
  let flies = [], stars = [], candles = [], dust = [], trail = [], shooting = [], windows = [], owl = null;
  let nextShoot = 0, nextOwl = 0;
  const reduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const small = () => !!window.MOBILE || W < 700;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function setup() {
    if (cv) return;
    cv = document.createElement("canvas");
    cv.id = "magic-bg";
    cv.setAttribute("aria-hidden", "true");
    document.body.prepend(cv);
    ctx = cv.getContext("2d");
    addEventListener("resize", () => { if (on) { resize(); if (reduce.matches) frame(performance.now()); } });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else if (on) start(); });
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", e => {
      burst(e.clientX, e.clientY);
      /* clic dans le décor (pas sur un bouton ni une carte) : une formule magique s'écrit */
      if (on && !reduce.matches && window.MagicWorld && !e.target.closest("button, a, input, select, textarea, label, summary, [role=button], .card-box, .dash-card, .tile, .step, .list, .rp, .face, .qcm-card, .modal, #sidebar, #titlebar, .mb-tabs")) MagicWorld.cast(e.clientX, e.clientY);
    }, { passive: true });
  }

  /* ---------------- Mise en place du décor ---------------- */
  function resize() {
    DPR = Math.min(small() ? 1.5 : 2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    build();
  }

  function layer() {
    const c = document.createElement("canvas");
    c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    const g = c.getContext("2d");
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    return [c, g];
  }

  function build() {
    const sm = small();
    /* Château : à droite sur ordinateur (la barre latérale est à gauche), centré sur téléphone */
    const cw = Math.min(sm ? W * 0.95 : W * 0.5, 820);
    const ch = cw * 0.52;
    const base = H * (sm ? 0.84 : 0.8);
    const cx = sm ? W * 0.5 : W * 0.64;
    layout = { cw, ch, base, cx, moon: { x: sm ? W * 0.8 : W * 0.84, y: H * (sm ? 0.12 : 0.17), r: Math.max(26, Math.min(W, H) * 0.055) } };

    stars = Array.from({ length: sm ? 120 : 260 }, () => ({
      x: Math.random() * W, y: Math.pow(Math.random(), 1.4) * base * 0.95, r: Math.random() < 0.08 ? rnd(1.3, 2.1) : rnd(0.35, 1.1),
      ph: Math.random() * 6.28, sp: rnd(0.6, 2.4), c: pick(["#ffffff", "#ffffff", "#ffffff", "#ffe9b0", "#cfe0ff", "#e6d4ff"])
    }));
    const nC = sm ? 7 : 16;
    candles = Array.from({ length: nC }, (v, i) => {
      const s = rnd(0.55, 1.1);
      return { x: (i + rnd(0.15, 0.85)) / nC * W, y0: rnd(H * 0.08, H * (sm ? 0.5 : 0.58)), amp: rnd(6, 16), ph: Math.random() * 6.28,
        sp: rnd(0.35, 0.8), s, len: rnd(26, 42), flick: Math.random() * 100, a: 0.55 + s * 0.4 };
    }).sort((a, b) => a.s - b.s);
    dust = Array.from({ length: sm ? 40 : 90 }, () => newDust(true));
    flies = Array.from({ length: sm ? 8 : 18 }, () => ({ x: Math.random() * W, y: layout.base + rnd(-layout.ch * 0.1, (H - layout.base) * 0.6), ph: Math.random() * 6.28, sp: rnd(0.3, 0.8), r: rnd(1, 1.8) }));
    trail = []; shooting = []; owl = null;
    const now = performance.now() / 1000;
    nextShoot = now + rnd(1.5, 4); nextOwl = now + rnd(6, 12);
    if (window.MagicWorld) MagicWorld.build(W, H, layout, sm, DPR);
    drawBack();
    drawFront();
  }

  function newDust(anywhere) {
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 10, vy: rnd(6, 22), r: rnd(0.6, 1.8), ph: Math.random() * 6.28,
      c: pick(["255,214,120", "255,236,170", "190,220,255", "236,200,255"]), a: rnd(0.25, 0.8) };
  }

  /* Ciel, lune, montagnes lointaines (fixe) */
  function drawBack() {
    const [c, g] = layer();
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#050716");
    sky.addColorStop(0.38, "#0d0b2e");
    sky.addColorStop(0.7, "#1d1446");
    sky.addColorStop(0.86, "#123049");
    sky.addColorStop(1, "#0a1a2a");
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    /* Voie lactée : grande traînée douce */
    g.save(); g.translate(W * 0.15, H * 0.05); g.rotate(0.42);
    const mw = g.createRadialGradient(W * 0.45, 0, 10, W * 0.45, 0, W * 0.6);
    mw.addColorStop(0, "rgba(150,130,255,0.16)"); mw.addColorStop(0.5, "rgba(90,110,220,0.07)"); mw.addColorStop(1, "rgba(0,0,0,0)");
    g.scale(1, 0.22); g.fillStyle = mw; g.beginPath(); g.arc(W * 0.45, 0, W * 0.6, 0, 6.28); g.fill();
    g.restore();
    for (let i = 0; i < (small() ? 300 : 700); i++) {   // poussière d'étoiles très fines
      g.fillStyle = `rgba(255,255,255,${rnd(0.05, 0.28)})`;
      g.fillRect(Math.random() * W, Math.random() * layout.base, 0.7, 0.7);
    }
    /* Lune : halo + croissant + reflet terne du reste du disque */
    const m = layout.moon;
    const halo = g.createRadialGradient(m.x, m.y, m.r * 0.6, m.x, m.y, m.r * 6);
    halo.addColorStop(0, "rgba(255,240,200,0.30)"); halo.addColorStop(0.25, "rgba(200,190,255,0.10)"); halo.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = halo; g.beginPath(); g.arc(m.x, m.y, m.r * 6, 0, 6.28); g.fill();
    g.fillStyle = "rgba(210,210,240,0.10)"; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 6.28); g.fill();
    const mc = document.createElement("canvas"), sz = Math.ceil(m.r * 2.4 * DPR);
    mc.width = mc.height = sz;
    const mg = mc.getContext("2d"); mg.scale(DPR, DPR);
    const o = m.r * 1.2;
    const disk = mg.createRadialGradient(o - m.r * 0.3, o - m.r * 0.3, m.r * 0.2, o, o, m.r);
    disk.addColorStop(0, "#fffaf0"); disk.addColorStop(1, "#efdcaa");
    mg.fillStyle = disk; mg.beginPath(); mg.arc(o, o, m.r, 0, 6.28); mg.fill();
    mg.fillStyle = "rgba(170,150,110,0.25)";
    [[-0.3, -0.2, 0.18], [0.2, 0.25, 0.12], [-0.05, 0.4, 0.09], [0.35, -0.3, 0.08]].forEach(([dx, dy, r]) => { mg.beginPath(); mg.arc(o + dx * m.r, o + dy * m.r, r * m.r, 0, 6.28); mg.fill(); });
    mg.globalCompositeOperation = "destination-out";
    mg.beginPath(); mg.arc(o + m.r * 0.55, o - m.r * 0.2, m.r * 0.92, 0, 6.28); mg.fill();
    g.drawImage(mc, m.x - o, m.y - o, sz / DPR, sz / DPR);
    /* Montagnes lointaines bleutées */
    ridge(g, layout.base - layout.ch * 0.18, layout.ch * 0.35, "#1a2350", 0.9, 3);
    ridge(g, layout.base - layout.ch * 0.06, layout.ch * 0.22, "#121a3c", 1, 7);
    back = c;
  }

  function ridge(g, y, amp, color, alpha, seed) {
    g.save(); g.globalAlpha = alpha; g.fillStyle = color; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      const k = x / W;
      g.lineTo(x, y - amp * (0.5 + 0.3 * Math.sin(k * 7 + seed) + 0.2 * Math.sin(k * 17 + seed * 2.3)));
    }
    g.lineTo(W, H); g.closePath(); g.fill(); g.restore();
  }

  /* Château, collines, lac (fixe) ; les fenêtres sont rallumées à chaque image */
  function drawFront() {
    const [c, g] = layer();
    const { cw, ch, base, cx } = layout;
    windows = []; layout.towers = [];
    const silhouette = (gg, withWindows) => {
      gg.fillStyle = "#06071a";
      const X = f => cx + f * cw, Y = f => base - f * ch;
      /* rocher sous le château */
      gg.beginPath(); gg.moveTo(X(-0.62), base + 4);
      gg.quadraticCurveTo(X(-0.45), Y(0.14), X(-0.2), Y(0.1)); gg.quadraticCurveTo(X(0.15), Y(0.16), X(0.48), Y(0.09));
      gg.quadraticCurveTo(X(0.62), Y(0.03), X(0.7), base + 4); gg.closePath(); gg.fill();
      /* remparts crénelés */
      const wallY = Y(0.3), wl = X(-0.52), wr = X(0.5);
      gg.fillRect(wl, wallY, wr - wl, Y(0.08) - wallY);
      const cren = Math.max(5, cw * 0.012);
      for (let x = wl; x < wr; x += cren * 2) gg.fillRect(x, wallY - cren, cren, cren);
      /* grande salle */
      gg.fillRect(X(-0.14), Y(0.46), cw * 0.34, ch * 0.2);
      gg.beginPath(); gg.moveTo(X(-0.16), Y(0.46)); gg.lineTo(X(0.03), Y(0.6)); gg.lineTo(X(0.22), Y(0.46)); gg.closePath(); gg.fill();
      /* tours */
      const towers = [[-0.49, 0.06, 0.42, 0.15], [-0.37, 0.085, 0.58, 0.2], [-0.24, 0.055, 0.47, 0.14], [-0.12, 0.1, 0.78, 0.28],
        [0.03, 0.07, 0.55, 0.18], [0.15, 0.095, 0.68, 0.24], [0.3, 0.055, 0.44, 0.15], [0.41, 0.08, 0.52, 0.18]];
      towers.forEach(([fx, fw, fh, fr], i) => {
        const x = X(fx), w = fw * cw, top = Y(fh), rh = fr * ch;
        gg.fillRect(x, top, w, base - top);
        gg.beginPath(); gg.moveTo(x - w * 0.12, top + 1);
        gg.quadraticCurveTo(x + w * 0.2, top - rh * 0.45, x + w / 2, top - rh);
        gg.quadraticCurveTo(x + w * 0.8, top - rh * 0.45, x + w * 1.12, top + 1);
        gg.closePath(); gg.fill();
        gg.fillRect(x + w / 2 - 0.8, top - rh - ch * 0.05, 1.6, ch * 0.05);   // flèche
        if (i === 3) { gg.beginPath(); gg.moveTo(x + w / 2 + 0.8, top - rh - ch * 0.05); gg.lineTo(x + w / 2 + ch * 0.05, top - rh - ch * 0.04); gg.lineTo(x + w / 2 + 0.8, top - rh - ch * 0.03); gg.fill(); }
        if (!withWindows) return;
        layout.towers[i] = [x + w / 2 + 0.8, top - rh - ch * 0.05];
        const n = Math.max(1, Math.round(fh * 6));
        for (let k = 0; k < n; k++) {
          if (Math.random() < 0.25) continue;
          const wy = top + (k + 0.6) * (base - top - ch * 0.12) / n;
          windows.push({ x: x + w * rnd(0.3, 0.55), y: wy, w: Math.max(2.2, w * 0.16), h: Math.max(4, w * 0.3), ph: Math.random() * 6.28, sp: rnd(1.5, 5), lit: Math.random() < 0.88 });
        }
      });
      if (withWindows) for (let k = 0; k < 7; k++) windows.push({ x: X(-0.12) + k * cw * 0.045, y: Y(0.4), w: Math.max(2.2, cw * 0.008), h: Math.max(5, cw * 0.016), ph: Math.random() * 6.28, sp: rnd(1, 3), lit: true });
    };
    /* liseré bleu de lune sur la silhouette */
    g.save(); g.shadowColor = "rgba(120,140,255,0.55)"; g.shadowBlur = 14; silhouette(g, true); g.restore();
    silhouette(g, false);
    /* lac et reflet */
    const lake = g.createLinearGradient(0, base, 0, H);
    lake.addColorStop(0, "#0b1736"); lake.addColorStop(1, "#04060f");
    g.fillStyle = lake; g.fillRect(0, base, W, H - base);
    g.save(); g.globalAlpha = 0.22; g.translate(0, base * 2 + 6); g.scale(1, -1); silhouette(g, false); g.restore();
    /* collines au premier plan */
    g.fillStyle = "#03040c";
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, base + (H - base) * 0.35);
    g.quadraticCurveTo(W * 0.18, base + (H - base) * 0.05, W * 0.38, base + (H - base) * 0.55);
    g.quadraticCurveTo(W * 0.5, H, W * 0.5, H); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W, H); g.lineTo(W, base + (H - base) * 0.45);
    g.quadraticCurveTo(W * 0.9, base + (H - base) * 0.2, W * 0.78, base + (H - base) * 0.75);
    g.lineTo(W * 0.74, H); g.closePath(); g.fill();
    /* sapins sur la colline de gauche */
    for (let i = 0; i < (small() ? 6 : 12); i++) {
      const tx = rnd(0, W * 0.34), ty = base + (H - base) * rnd(0.25, 0.6), th = rnd(14, 34);
      g.beginPath(); g.moveTo(tx, ty - th); g.lineTo(tx - th * 0.3, ty); g.lineTo(tx + th * 0.3, ty); g.closePath(); g.fill();
    }
    if (window.MagicWorld) MagicWorld.front(g);
    front = c;
  }

  /* ---------------- Animation ---------------- */
  function frame(now) {
    raf = on && !reduce.matches ? requestAnimationFrame(frame) : 0;
    const minGap = small() ? 32 : 16;              // ~30 images/s sur téléphone
    if (raf && now - lastDraw < minGap) return;
    const dt = Math.min(0.1, (now - (lastDraw || now)) / 1000);
    lastDraw = now; T = now / 1000;
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(back, 0, 0);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    /* étoiles qui scintillent */
    stars.forEach(s => {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(T * s.sp + s.ph));
      g.globalAlpha = a; g.fillStyle = s.c;
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.28); g.fill();
      if (s.r > 1.25) {
        g.globalAlpha = a * 0.5; g.fillRect(s.x - s.r * 4, s.y - 0.4, s.r * 8, 0.8); g.fillRect(s.x - 0.4, s.y - s.r * 4, 0.8, s.r * 8);
      }
    });
    g.globalAlpha = 1;

    /* aurores */
    g.globalCompositeOperation = "screen";
    [["rgba(70,230,190,", 0.13, 0.2, 0.0035, 0.25, 0], ["rgba(170,110,255,", 0.08, 0.13, 0.0026, -0.18, 2], ["rgba(90,170,255,", 0.07, 0.27, 0.005, 0.12, 4]].forEach(([col, alpha, yf, f, s, ph]) => {
      const y0 = H * yf, amp = H * 0.035, hgt = H * 0.09;
      const top = []; for (let x = -20; x <= W + 20; x += 24) top.push([x, y0 + Math.sin(x * f + T * s + ph) * amp + Math.sin(x * f * 2.3 - T * s * 1.7) * amp * 0.4]);
      const grd = g.createLinearGradient(0, y0 - amp, 0, y0 + hgt);
      grd.addColorStop(0, col + "0)"); grd.addColorStop(0.25, col + alpha * (0.75 + 0.25 * Math.sin(T * 0.7 + ph)) + ")"); grd.addColorStop(1, col + "0)");
      g.fillStyle = grd; g.beginPath(); g.moveTo(top[0][0], top[0][1]);
      top.forEach(p => g.lineTo(p[0], p[1]));
      for (let i = top.length - 1; i >= 0; i--) g.lineTo(top[i][0], top[i][1] + hgt * (0.7 + 0.3 * Math.sin(i * 0.5 + T)));
      g.closePath(); g.fill();
    });
    g.globalCompositeOperation = "source-over";

    /* étoiles filantes */
    if (T > nextShoot) {
      shooting.push({ x: rnd(W * 0.2, W), y: rnd(0, H * 0.3), vx: -rnd(380, 620), vy: rnd(140, 260), life: 0, max: rnd(0.8, 1.3) });
      nextShoot = T + rnd(2.5, 7);
    }
    shooting = shooting.filter(s => (s.life += dt) < s.max);
    shooting.forEach(s => {
      s.x += s.vx * dt; s.y += s.vy * dt;
      const k = 1 - s.life / s.max, len = 0.22;
      const grd = g.createLinearGradient(s.x, s.y, s.x - s.vx * len, s.y - s.vy * len);
      grd.addColorStop(0, `rgba(255,255,255,${k})`); grd.addColorStop(0.3, `rgba(255,220,150,${k * 0.5})`); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.strokeStyle = grd; g.lineWidth = 2; g.lineCap = "round";
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * len, s.y - s.vy * len); g.stroke();
      g.fillStyle = `rgba(255,255,255,${k})`; g.beginPath(); g.arc(s.x, s.y, 1.8, 0, 6.28); g.fill();
    });

    /* nuages, éclair, phénix, joueur sur son balai, balle dorée */
    if (window.MagicWorld) MagicWorld.sky(g, T, dt);

    /* chouette blanche qui porte une lettre */
    if (!owl && T > nextOwl) owl = { x: W + 40, y: rnd(H * 0.12, H * 0.38), v: rnd(70, 110), s: rnd(0.8, 1.3), ph: Math.random() * 6 };
    if (owl) {
      owl.x -= owl.v * dt; owl.y += Math.sin(T * 1.3 + owl.ph) * 0.3;
      drawOwl(g, owl.x, owl.y, owl.s, Math.sin(T * 9 + owl.ph));
      if (owl.x < -60) { owl = null; nextOwl = T + rnd(14, 26); }
    }

    /* château, lac, collines */
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(front, 0, 0);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    /* fenêtres éclairées qui vacillent + reflet dans le lac */
    g.globalCompositeOperation = "lighter";
    windows.forEach(w => {
      if (!w.lit) return;
      const f = 0.65 + 0.25 * Math.sin(T * w.sp + w.ph) + 0.1 * Math.sin(T * w.sp * 3.1);
      g.fillStyle = `rgba(255,196,92,${0.85 * f})`;
      g.fillRect(w.x, w.y, w.w, w.h);
      const glow = g.createRadialGradient(w.x + w.w / 2, w.y + w.h / 2, 0, w.x + w.w / 2, w.y + w.h / 2, w.h * 2.2);
      glow.addColorStop(0, `rgba(255,170,60,${0.35 * f})`); glow.addColorStop(1, "rgba(255,170,60,0)");
      g.fillStyle = glow; g.fillRect(w.x - w.h * 2, w.y - w.h * 2, w.h * 4 + w.w, w.h * 4 + w.h);
      const ry = layout.base * 2 - w.y + 4;
      g.fillStyle = `rgba(255,190,90,${0.18 * f})`;
      g.fillRect(w.x - 2 + Math.sin(T * 2 + w.ph) * 1.5, ry, w.w + 4, 1.4);
    });
    /* bannières, train, cabane, saule, cerf argenté */
    if (window.MagicWorld) MagicWorld.ground(g, T, dt);

    /* scintillement de la lune sur l'eau */
    const m = layout.moon;
    for (let i = 0; i < 14; i++) {
      const yy = layout.base + 8 + i * (H - layout.base) / 16, ww = (14 - i) * 3 + 10;
      g.fillStyle = `rgba(230,225,255,${0.06 + 0.06 * Math.sin(T * 2 + i)})`;
      g.fillRect(m.x - ww / 2 + Math.sin(T * 1.5 + i * 1.7) * 6, yy, ww, 1.2);
    }
    g.globalCompositeOperation = "source-over";

    /* brume qui glisse au pied du château */
    for (let i = 0; i < 3; i++) {
      const mx = ((T * (8 + i * 5) + i * W / 3) % (W + 600)) - 300, my = layout.base - layout.ch * (0.05 + i * 0.06);
      g.save(); g.scale(1, 0.28);
      const grd = g.createRadialGradient(mx, my / 0.28, 0, mx, my / 0.28, 300);
      grd.addColorStop(0, "rgba(180,190,255,0.09)"); grd.addColorStop(1, "rgba(180,190,255,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(mx, my / 0.28, 300, 0, 6.28); g.fill(); g.restore();
    }

    /* lucioles au bord du lac */
    g.globalCompositeOperation = "lighter";
    flies.forEach(f => {
      const x = f.x + Math.sin(T * f.sp + f.ph) * 30, y = f.y + Math.cos(T * f.sp * 1.3 + f.ph) * 12;
      const a = Math.max(0, Math.sin(T * 1.6 + f.ph * 3)) ** 2;
      const gl = g.createRadialGradient(x, y, 0, x, y, 10 * f.r);
      gl.addColorStop(0, `rgba(210,255,140,${0.8 * a})`); gl.addColorStop(1, "rgba(210,255,140,0)");
      g.fillStyle = gl; g.beginPath(); g.arc(x, y, 10 * f.r, 0, 6.28); g.fill();
    });
    g.globalCompositeOperation = "source-over";

    /* bougies qui flottent */
    candles.forEach(c => drawCandle(g, c));

    /* poussière dorée qui monte */
    g.globalCompositeOperation = "lighter";
    dust.forEach((d, i) => {
      d.y -= d.vy * dt; d.x += Math.sin(T * 0.8 + d.ph) * 0.25;
      if (d.y < -10) dust[i] = newDust(false);
      const a = d.a * (0.6 + 0.4 * Math.sin(T * 3 + d.ph));
      g.fillStyle = `rgba(${d.c},${a})`; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.28); g.fill();
    });
    /* traînée magique de la souris / du doigt */
    trail = trail.filter(p => (p.life += dt) < p.max);
    trail.forEach(p => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt;
      const k = 1 - p.life / p.max;
      g.fillStyle = `rgba(${p.c},${k})`; g.beginPath(); g.arc(p.x, p.y, p.r * (0.4 + k), 0, 6.28); g.fill();
      if (p.star) { g.fillRect(p.x - p.r * 3 * k, p.y - 0.4, p.r * 6 * k, 0.8); g.fillRect(p.x - 0.4, p.y - p.r * 3 * k, 0.8, p.r * 6 * k); }
    });
    g.globalCompositeOperation = "source-over";
    /* clés ailées, formules magiques */
    if (window.MagicWorld) MagicWorld.air(g, T, dt);
  }

  function drawCandle(g, c) {
    const y = c.y0 + Math.sin(T * c.sp + c.ph) * c.amp, x = c.x + Math.sin(T * c.sp * 0.6 + c.ph) * 4;
    const s = c.s, w = 7 * s, h = c.len * s;
    g.save(); g.globalAlpha = c.a;
    /* halo */
    g.globalCompositeOperation = "lighter";
    const fl = 1 + 0.12 * Math.sin(T * 14 + c.flick) + 0.08 * Math.sin(T * 23 + c.flick * 2);
    const halo = g.createRadialGradient(x, y - 6 * s, 0, x, y - 6 * s, 46 * s * fl);
    halo.addColorStop(0, "rgba(255,190,90,0.38)"); halo.addColorStop(0.4, "rgba(255,150,60,0.12)"); halo.addColorStop(1, "rgba(255,150,60,0)");
    g.fillStyle = halo; g.beginPath(); g.arc(x, y - 6 * s, 46 * s * fl, 0, 6.28); g.fill();
    g.globalCompositeOperation = "source-over";
    /* cire */
    const wax = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    wax.addColorStop(0, "#c9b78f"); wax.addColorStop(0.45, "#fbf3dd"); wax.addColorStop(1, "#b9a57c");
    g.fillStyle = wax; g.beginPath();
    g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y + h); g.lineTo(x + w / 2, y + h); g.lineTo(x + w / 2, y);
    g.quadraticCurveTo(x, y + 3 * s, x - w / 2, y); g.fill();
    g.fillStyle = "#fff6e2"; g.beginPath(); g.ellipse(x + w * 0.22, y + h * 0.25, w * 0.12, h * 0.18, 0, 0, 6.28); g.fill();   // coulure
    g.fillStyle = "rgba(255,190,120,0.35)"; g.fillRect(x - w / 2, y + 1, w, 2 * s);   // lumière sur le haut
    /* mèche et flamme */
    g.strokeStyle = "#3a2a1a"; g.lineWidth = 1.2 * s; g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x, y - 3 * s); g.stroke();
    const fh = 13 * s * fl, sway = Math.sin(T * 6 + c.flick) * 1.2 * s;
    const flame = g.createRadialGradient(x, y - 4 * s, 0, x, y - fh * 0.5, fh);
    flame.addColorStop(0, "#ffffff"); flame.addColorStop(0.25, "#fff2a8"); flame.addColorStop(0.6, "#ffb347"); flame.addColorStop(1, "rgba(255,120,40,0)");
    g.fillStyle = flame; g.beginPath();
    g.moveTo(x, y - 2 * s);
    g.bezierCurveTo(x - 4 * s, y - 4 * s, x - 3 * s + sway, y - fh * 0.7, x + sway, y - fh);
    g.bezierCurveTo(x + 3 * s + sway, y - fh * 0.7, x + 4 * s, y - 4 * s, x, y - 2 * s);
    g.fill();
    g.restore();
  }

  /* Chouette blanche (harfang) qui porte une lettre cachetée */
  function drawOwl(g, x, y, s, flap) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.globalCompositeOperation = "lighter";
    const gl = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    gl.addColorStop(0, "rgba(220,230,255,0.18)"); gl.addColorStop(1, "rgba(220,230,255,0)");
    g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 30, 0, 6.28); g.fill();
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#eef0f7"; g.strokeStyle = "rgba(150,160,200,0.7)"; g.lineWidth = 0.6;
    const wy = flap * 9;
    g.beginPath();   // ailes
    g.moveTo(-2, 0); g.quadraticCurveTo(-14, -6 - wy, -26, -2 - wy * 1.2); g.quadraticCurveTo(-16, 2, -4, 5);
    g.moveTo(2, 0); g.quadraticCurveTo(14, -6 - wy, 26, -2 - wy * 1.2); g.quadraticCurveTo(16, 2, 4, 5);
    g.fill(); g.stroke();
    g.fillStyle = "rgba(90,95,120,0.5)";   // mouchetures
    [[-14, -3 - wy * 0.6], [-20, -2 - wy * 0.9], [14, -3 - wy * 0.6], [20, -2 - wy * 0.9], [-2, 4], [2, 8]].forEach(([dx, dy]) => g.fillRect(dx, dy, 1.6, 1));
    g.fillStyle = "#f4f5fa";
    g.beginPath(); g.ellipse(0, 3, 5.5, 8, 0, 0, 6.28); g.fill(); g.stroke();   // corps
    g.beginPath(); g.arc(-1, -5, 4.5, 0, 6.28); g.fill(); g.stroke();             // tête ronde, sans aigrettes
    g.fillStyle = "#e6a21a"; g.beginPath(); g.arc(-2.9, -5.6, 1.1, 0, 6.28); g.arc(0.9, -5.6, 1.1, 0, 6.28); g.fill();   // yeux dorés
    g.fillStyle = "#1a1a1a"; g.beginPath(); g.arc(-2.9, -5.6, 0.45, 0, 6.28); g.arc(0.9, -5.6, 0.45, 0, 6.28); g.fill();
    /* lettre */
    g.save(); g.translate(0, 13); g.rotate(Math.sin(flap * 2) * 0.12);
    g.fillStyle = "#efe2bd"; g.fillRect(-6, 0, 12, 8);
    g.strokeStyle = "rgba(120,95,50,0.8)"; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-6, 0); g.lineTo(0, 4.5); g.lineTo(6, 0); g.stroke();
    g.fillStyle = "#a3151a"; g.beginPath(); g.arc(0, 4.5, 1.6, 0, 6.28); g.fill();   // cachet de cire
    g.restore();
    g.restore();
  }

  /* ---------------- Souris / doigt ---------------- */
  let lastMove = 0;
  function onMove(e) {
    if (!on || reduce.matches) return;
    const now = performance.now();
    if (now - lastMove < 24 || trail.length > 140) return;
    lastMove = now;
    for (let i = 0; i < 2; i++) trail.push(spark(e.clientX, e.clientY, 40));
  }
  function burst(x, y) {
    if (!on || reduce.matches) return;
    for (let i = 0; i < 14; i++) trail.push(spark(x, y, 160));
  }
  const spark = (x, y, v) => ({ x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(-v, v), vy: rnd(-v, v * 0.4), r: rnd(0.8, 2.2), life: 0, max: rnd(0.5, 1.1),
    c: pick(["255,215,120", "255,240,190", "180,210,255", "230,190,255"]), star: Math.random() < 0.35 });

  /* ---------------- Marche / arrêt ---------------- */
  function start() {
    if (raf || !on || document.hidden) return;
    lastDraw = 0;
    if (reduce.matches) { frame(performance.now()); return; }
    raf = requestAnimationFrame(frame);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function set(enable) {
    enable = !!enable;
    if (enable === on) return;
    on = enable;
    if (on) { setup(); cv.style.display = "block"; resize(); start(); }
    else { stop(); if (cv) cv.style.display = "none"; trail = []; }
  }

  /* durée moyenne d'une image en ms (vérification des performances) */
  function bench(n = 30) {
    if (!on) return null;
    stop(); on = false;                      // pas de nouvelle image programmée pendant la mesure
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { lastDraw = 0; frame(t0 + i * 33); }
    const ms = (performance.now() - t0) / n;
    on = true; start();
    return +ms.toFixed(2);
  }

  const summon = () => { nextOwl = 0; nextShoot = 0; if (window.MagicWorld) MagicWorld.summon(); };

  return { set, active: () => on, bench, summon };
})();
