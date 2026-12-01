/* ------------------------------------------------------------------
   Thème « Poudlard » : détails et clins d'œil à l'univers des sorciers,
   dessinés à la main au canvas (aucun logo ni personnage officiel).
   Utilisé par magic-bg.js : MagicWorld.build(...) prépare, puis
   les fonctions sky / ground / air dessinent à chaque image.
   - train rouge à vapeur sur un viaduc, fumée ;
   - balle dorée ailée qui file en zigzag ; joueur sur un balai ;
   - buts à trois anneaux au bord du lac ;
   - chouette blanche qui porte une lettre ; phénix et ses braises ;
   - cerf argenté lumineux qui galope sur le lac ;
   - saule qui fouette l'air ; cabane du garde-chasse et sa fumée ;
   - clés ailées ; bannières des quatre maisons ; éclair dans les étoiles ;
   - formules magiques qui s'écrivent quand on clique dans le décor.
------------------------------------------------------------------- */
window.MagicWorld = (function () {
  "use strict";
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const HOUSES = [["#8b0f12", "#e8b13a"], ["#11602a", "#c9ccd1"], ["#13224f", "#a7793a"], ["#e2b23a", "#2b2522"]];
  const SPELLS = ["Lumos", "Wingardium Leviosa", "Expecto Patronum", "Accio", "Alohomora", "Expelliarmus", "Riddikulus", "Nox", "Reparo", "Silencio"];
  let W = 0, H = 0, L = null, small = false;
  let clouds = [], cloudImg = null, keys = [], smoke = [], embers = [], glints = [], spells = [], bolt = null;
  let snitch = null, broom = null, phoenix = null, train = null, stag = null, whomp = 0;
  let next = {};

  /* ---------------- Préparation ---------------- */
  function build(w, h, layout, isSmall, dpr) {
    W = w; H = h; L = layout; small = isSmall;
    const now = performance.now() / 1000;
    next = { snitch: now + rnd(4, 9), broom: now + rnd(10, 18), phoenix: now + rnd(22, 34), train: now + rnd(3, 8), stag: now + rnd(15, 25), whomp: now + rnd(8, 14) };
    snitch = broom = phoenix = train = stag = null; smoke = []; embers = []; glints = []; spells = [];
    /* nuages : une image préparée, déplacée ensuite */
    cloudImg = document.createElement("canvas");
    cloudImg.width = Math.round(360 * dpr); cloudImg.height = Math.round(120 * dpr);
    const cg = cloudImg.getContext("2d"); cg.scale(dpr, dpr);
    for (let i = 0; i < 14; i++) {
      const x = rnd(50, 310), y = rnd(45, 80), r = rnd(22, 46);
      const gr = cg.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(150,160,210,0.32)"); gr.addColorStop(1, "rgba(150,160,210,0)");
      cg.fillStyle = gr; cg.beginPath(); cg.arc(x, y, r, 0, 6.28); cg.fill();
    }
    clouds = Array.from({ length: small ? 3 : 5 }, () => ({ x: rnd(-200, W), y: rnd(H * 0.06, H * 0.34), v: rnd(4, 10), s: rnd(0.7, 1.5), a: rnd(0.5, 0.9) }));
    keys = Array.from({ length: small ? 4 : 7 }, () => ({ x: rnd(W * 0.25, W * 0.75), y: rnd(H * 0.08, H * 0.32), ph: Math.random() * 6.28, sp: rnd(0.3, 0.6), r: rnd(20, 60), s: rnd(0.7, 1.1), rot: rnd(-0.6, 0.6) }));
    /* éclair dessiné par des étoiles */
    const bx = small ? W * 0.18 : W * 0.4, by = H * 0.07, bs = small ? 34 : 46;
    bolt = [[0.55, 0], [0.12, 0.62], [0.5, 0.62], [0.02, 1.3]].map(([x, y]) => [bx + x * bs, by + y * bs]);
  }

  /* Décor fixe ajouté au premier plan (dessiné une fois dans le calque du château) */
  function front(g) {
    const { base, cw, ch, cx } = L;
    g.fillStyle = "#06071a";
    /* viaduc à arches (ordinateur) */
    if (!small) {
      const x0 = -10, x1 = cx - cw * 0.56, deck = base - ch * 0.13, foot = base + 12;
      L.via = { x0: 0, x1, y: deck };
      g.save(); g.shadowColor = "rgba(130,150,255,0.6)"; g.shadowBlur = 10;
      g.fillRect(x0, deck, x1 - x0, 8);
      for (let x = x0; x < x1; x += 9) g.fillRect(x, deck - 4, 4, 4);   /* parapet */
      const span = Math.max(38, (x1 - x0) / 9);
      for (let x = x0; x < x1; x += span) {
        g.fillRect(x, deck + 6, 9, foot - deck - 6);
        g.beginPath(); g.moveTo(x + 9, deck + 7); g.lineTo(x + span, deck + 7); g.lineTo(x + span, deck + 22);
        g.quadraticCurveTo(x + span / 2 + 4, deck + 2 + (foot - deck) * 0.45, x + 9, deck + 22); g.closePath(); g.fill();
      }
      g.restore();
      /* reflet du viaduc */
      g.save(); g.globalAlpha = 0.18;
      for (let x = x0; x < x1; x += span) g.fillRect(x, foot, 9, (foot - deck) * 0.7);
      g.restore();
      /* buts à trois anneaux, à droite au bord du lac */
      const hx = Math.min(W - 40, cx + cw * 0.62), hy = base + (H - base) * 0.2;
      g.lineCap = "round";
      [["rgba(150,165,255,0.45)", 1.6], ["#0b0c26", 0]].forEach(([col, extra]) => {
        g.strokeStyle = col;
        [[0, 1], [24, 1.3], [48, 0.9]].forEach(([dx, k]) => {
          const px = hx + dx, top = hy - ch * 0.4 * k;
          g.lineWidth = 2.6 + extra; g.beginPath(); g.moveTo(px, hy); g.lineTo(px, top); g.stroke();
          g.lineWidth = 3 + extra; g.beginPath(); g.arc(px, top - 10, 10, 0, 6.28); g.stroke();
        });
      });
      L.hoops = { x: hx, y: hy };
    }
    /* cabane du garde-chasse sur la colline de gauche */
    const hx = small ? W * 0.16 : W * 0.24, hy = base + (H - base) * (small ? 0.36 : 0.22);
    g.fillStyle = "#04050f";
    g.save(); g.translate(hx, hy); g.scale(1.45, 1.45); g.translate(-hx, -hy);
    g.beginPath(); g.ellipse(hx, hy, 26, 7, 0, 0, 6.28); g.fill();
    g.fillRect(hx - 16, hy - 20, 32, 20);
    g.beginPath(); g.moveTo(hx - 21, hy - 18); g.lineTo(hx, hy - 38); g.lineTo(hx + 21, hy - 18); g.closePath(); g.fill();
    g.fillRect(hx + 7, hy - 40, 6, 14);   // cheminée
    g.restore();
    const k = 1.45, P = (dx, dy) => [hx + dx * k, hy + dy * k];
    L.hut = { x: hx, y: hy, win: [...P(-10, -14), 7 * k, 7 * k], door: [...P(2, -12), 8 * k, 12 * k], chimney: P(10, -41) };
    /* saule, plus à gauche */
    L.willow = { x: small ? W * 0.04 : W * 0.08, y: base + (H - base) * (small ? 0.42 : 0.32) };
    /* bannières : en haut de quatre tours */
    L.flags = [1, 3, 5, 7].map((ti, i) => {
      const t = L.towers[ti];
      return { x: t[0], y: t[1], c: HOUSES[i], ph: Math.random() * 6 };
    });
  }

  /* ---------------- Ciel ---------------- */
  function sky(g, T, dt) {
    /* éclair d'étoiles */
    const a = 0.1 + 0.08 * Math.sin(T * 0.9);
    g.strokeStyle = `rgba(255,230,160,${a})`; g.lineWidth = 1; g.beginPath();
    bolt.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    bolt.forEach(([x, y], i) => { g.fillStyle = `rgba(255,245,210,${0.6 + 0.4 * Math.sin(T * 2 + i)})`; g.beginPath(); g.arc(x, y, 1.6, 0, 6.28); g.fill(); });
    /* nuages qui passent devant la lune */
    clouds.forEach(c => {
      c.x += c.v * dt; if (c.x > W + 40) { c.x = -380 * c.s; c.y = rnd(H * 0.06, H * 0.34); }
      g.globalAlpha = c.a; g.drawImage(cloudImg, c.x, c.y, 360 * c.s, 120 * c.s);
    });
    g.globalAlpha = 1;
    /* phénix */
    if (!phoenix && T > next.phoenix) phoenix = { x: -60, y: rnd(H * 0.15, H * 0.35), v: rnd(120, 160), ph: Math.random() * 6 };
    if (phoenix) {
      phoenix.x += phoenix.v * dt; phoenix.y += Math.sin(T * 1.5 + phoenix.ph) * 0.6;
      for (let i = 0; i < 3; i++) embers.push({ x: phoenix.x - 10 + rnd(-4, 4), y: phoenix.y + rnd(-3, 3), vx: rnd(-40, -10), vy: rnd(-10, 25), life: 0, max: rnd(0.6, 1.4), r: rnd(0.8, 2.4) });
      drawPhoenix(g, phoenix.x, phoenix.y, Math.sin(T * 8 + phoenix.ph), T);
      if (phoenix.x > W + 80) { phoenix = null; next.phoenix = T + rnd(28, 45); }
    }
    embers = embers.filter(p => (p.life += dt) < p.max);
    g.globalCompositeOperation = "lighter";
    embers.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.life / p.max; g.fillStyle = `rgba(255,${Math.round(120 + 100 * k)},40,${k})`; g.beginPath(); g.arc(p.x, p.y, p.r * k + 0.3, 0, 6.28); g.fill(); });
    g.globalCompositeOperation = "source-over";
    /* joueur sur son balai qui passe devant la lune */
    if (!broom && T > next.broom) broom = { x: W + 60, y: L.moon.y + rnd(-L.moon.r, L.moon.r * 2), v: rnd(140, 190), ph: Math.random() * 6 };
    if (broom) {
      broom.x -= broom.v * dt; broom.y += Math.sin(T * 2 + broom.ph) * 0.5;
      drawBroom(g, broom.x, broom.y, T);
      if (broom.x < -80) { broom = null; next.broom = T + rnd(18, 32); }
    }
    /* balle dorée ailée */
    if (!snitch && T > next.snitch) snitch = { t0: T, cx: rnd(W * 0.2, W * 0.8), cy: rnd(H * 0.15, H * 0.55), ax: rnd(80, 220), ay: rnd(40, 110), f1: rnd(0.6, 1.1), f2: rnd(1.3, 2.4), f3: rnd(0.9, 1.7), life: rnd(10, 15), hist: [] };
    if (snitch) {
      const s = snitch, u = T - s.t0;
      const x = s.cx + Math.sin(u * s.f1) * s.ax + Math.sin(u * s.f2 * 1.7) * s.ax * 0.35;
      const y = s.cy + Math.sin(u * s.f3) * s.ay + Math.cos(u * s.f2) * s.ay * 0.4;
      const fade = Math.min(1, u / 0.8, (s.life - u) / 0.8);
      s.hist.push([x, y]); if (s.hist.length > 14) s.hist.shift();
      g.globalCompositeOperation = "lighter";
      s.hist.forEach(([hx, hy], i) => { g.fillStyle = `rgba(255,210,90,${0.05 * i * fade})`; g.beginPath(); g.arc(hx, hy, 1 + i * 0.12, 0, 6.28); g.fill(); });
      g.globalCompositeOperation = "source-over";
      drawSnitch(g, x, y, T, fade);
      if (u > s.life) { snitch = null; next.snitch = T + rnd(14, 26); }
    }
  }

  /* ---------------- Sol : château, lac, collines ---------------- */
  function ground(g, T, dt) {
    /* bannières qui flottent */
    L.flags.forEach(f => drawFlag(g, f.x, f.y, f.c, T + f.ph));
    /* train à vapeur sur le viaduc */
    if (L.via) {
      if (!train && T > next.train) train = { x: -340, v: rnd(70, 95) };
      if (train) {
        train.x += train.v * dt;
        g.save(); g.beginPath(); g.rect(0, 0, L.via.x1, H); g.clip();
        drawTrain(g, train.x, L.via.y, T);
        g.restore();
        if (Math.random() < 0.5 && train.x + 300 < L.via.x1) smoke.push({ x: train.x + 300, y: L.via.y - 30, vx: rnd(-24, -8), vy: rnd(-22, -12), r: rnd(4, 7), life: 0, max: rnd(2, 3.4) });
        if (train.x > L.via.x1 + 20) { train = null; next.train = T + rnd(25, 45); }
      }
    }
    /* cabane : fenêtre et porte éclairées, fumée */
    const h = L.hut, fl = 0.75 + 0.2 * Math.sin(T * 7) + 0.05 * Math.sin(T * 23);
    g.globalCompositeOperation = "lighter";
    [h.win, h.door].forEach(([x, y, w, hh]) => {
      g.fillStyle = `rgba(255,170,70,${0.8 * fl})`; g.fillRect(x, y, w, hh);
      const gl = g.createRadialGradient(x + w / 2, y + hh / 2, 0, x + w / 2, y + hh / 2, 18);
      gl.addColorStop(0, `rgba(255,150,50,${0.35 * fl})`); gl.addColorStop(1, "rgba(255,150,50,0)");
      g.fillStyle = gl; g.fillRect(x - 18, y - 18, w + 36, hh + 36);
    });
    g.globalCompositeOperation = "source-over";
    if (Math.random() < (small ? 0.12 : 0.25)) smoke.push({ x: h.chimney[0], y: h.chimney[1], vx: rnd(-4, 6), vy: rnd(-14, -8), r: rnd(2, 3.5), life: 0, max: rnd(2.5, 4) });
    smoke = smoke.filter(p => (p.life += dt) < p.max);
    smoke.forEach(p => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += 6 * dt;
      const k = 1 - p.life / p.max;
      g.fillStyle = `rgba(190,195,225,${0.18 * k})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.28); g.fill();
    });
    /* saule qui fouette l'air de temps en temps */
    if (T > next.whomp) { whomp = 1; next.whomp = T + rnd(12, 22); }
    whomp = Math.max(0, whomp - dt * 0.45);
    drawWillow(g, L.willow.x, L.willow.y, T, whomp);
    /* cerf argenté qui galope sur le lac */
    if (!stag && T > next.stag) stag = { x: -80, y: L.base + (H - L.base) * rnd(0.1, 0.18), v: rnd(110, 150) };
    if (stag) {
      stag.x += stag.v * dt;
      for (let i = 0; i < 2; i++) glints.push({ x: stag.x - 18 + rnd(-6, 6), y: stag.y + rnd(-14, 8), vx: rnd(-30, -5), vy: rnd(-18, 4), life: 0, max: rnd(0.8, 1.6), r: rnd(0.6, 1.6) });
      drawStag(g, stag.x, stag.y, T);
      if (stag.x > W + 90) { stag = null; next.stag = T + rnd(30, 50); }
    }
  }

  /* ---------------- Premier plan ---------------- */
  function air(g, T, dt) {
    /* étincelles argentées laissées par le cerf */
    glints = glints.filter(p => (p.life += dt) < p.max);
    g.globalCompositeOperation = "lighter";
    glints.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.life / p.max; g.fillStyle = 'rgba(200,230,255,' + k + ')'; g.beginPath(); g.arc(p.x, p.y, p.r * k + 0.3, 0, 6.28); g.fill(); });
    g.globalCompositeOperation = "source-over";
    keys.forEach(k => drawKey(g, k.x + Math.sin(T * k.sp + k.ph) * k.r, k.y + Math.cos(T * k.sp * 1.4 + k.ph) * k.r * 0.4, k.s, k.rot + Math.sin(T + k.ph) * 0.3, T + k.ph));
    spells = spells.filter(s => (s.life += dt) < s.max);
    spells.forEach(s => {
      const k = s.life / s.max, a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      g.save(); g.globalAlpha = Math.max(0, a);
      g.font = `italic 600 ${s.size}px Georgia, "Palatino Linotype", "Book Antiqua", serif`;
      g.textAlign = "center"; g.shadowColor = "rgba(255,200,90,0.9)"; g.shadowBlur = 14;
      const grd = g.createLinearGradient(s.x - 80, 0, s.x + 80, 0);
      grd.addColorStop(0, "#fff3c4"); grd.addColorStop(0.5, "#ffd36b"); grd.addColorStop(1, "#fff3c4");
      g.fillStyle = grd; g.fillText(s.text, s.x, s.y - k * 40);
      g.restore();
    });
  }

  /* Formule magique écrite là où on clique dans le décor */
  function cast(x, y) {
    if (spells.length > 3) spells.shift();
    spells.push({ text: pick(SPELLS), x, y: y - 10, life: 0, max: 2.2, size: small ? 18 : 22 });
  }

  /* ---------------- Dessins ---------------- */
  function drawSnitch(g, x, y, T, a) {
    g.save(); g.globalAlpha = a; g.translate(x, y);
    const flap = Math.sin(T * 48);
    g.fillStyle = "rgba(250,245,235,0.75)";
    [-1, 1].forEach(sd => { g.save(); g.scale(sd, 1); g.rotate(-0.5 + flap * 0.35); g.beginPath(); g.ellipse(12, -2, 11, 3.2, -0.25, 0, 6.28); g.fill(); g.restore(); });
    const gr = g.createRadialGradient(-1.5, -1.5, 0, 0, 0, 4.5);
    gr.addColorStop(0, "#fff6c8"); gr.addColorStop(0.5, "#f1c34a"); gr.addColorStop(1, "#a8761a");
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 4.5, 0, 6.28); g.fill();
    g.globalCompositeOperation = "lighter";
    const gl = g.createRadialGradient(0, 0, 0, 0, 0, 16);
    gl.addColorStop(0, "rgba(255,210,90,0.45)"); gl.addColorStop(1, "rgba(255,210,90,0)");
    g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 16, 0, 6.28); g.fill();
    g.restore();
  }

  function drawBroom(g, x, y, T) {
    g.save(); g.translate(x, y); g.scale(-1, 1);   // vole vers la gauche
    g.fillStyle = "#060718"; g.strokeStyle = "#060718";
    g.lineWidth = 2; g.beginPath(); g.moveTo(-20, 4); g.lineTo(22, 1); g.stroke();                       // manche
    g.beginPath(); g.moveTo(-20, 4); g.lineTo(-34, -1); g.lineTo(-35, 10); g.closePath(); g.fill();       // brindilles
    const fl = Math.sin(T * 14) * 2;
    g.beginPath(); g.moveTo(-4, 2); g.lineTo(8, 2); g.lineTo(2, -13); g.lineTo(-10, -4 + fl); g.closePath(); g.fill();   // cape
    g.beginPath(); g.arc(4, -15, 3.6, 0, 6.28); g.fill();                                                  // tête
    g.lineWidth = 1.4; g.beginPath(); g.moveTo(2, -4); g.lineTo(12, 1); g.stroke();                        // bras
    /* écharpe rayée qui flotte */
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = i % 2 ? "#e8b13a" : "#a3151a"; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(1 - i * 2.2, -11 + Math.sin(T * 10 + i) * 1.2); g.lineTo(-1.2 - i * 2.2, -11 + Math.sin(T * 10 + i + 1) * 1.2); g.stroke();
    }
    g.restore();
  }

  function drawPhoenix(g, x, y, flap, T) {
    g.save(); g.translate(x, y);
    const wy = flap * 12;
    g.globalCompositeOperation = "lighter";
    const gl = g.createRadialGradient(0, 0, 0, 0, 0, 40);
    gl.addColorStop(0, "rgba(255,140,40,0.4)"); gl.addColorStop(1, "rgba(255,80,20,0)");
    g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 40, 0, 6.28); g.fill();
    g.globalCompositeOperation = "source-over";
    const body = g.createLinearGradient(-30, 0, 20, 0);
    body.addColorStop(0, "#7a1408"); body.addColorStop(0.6, "#d8461a"); body.addColorStop(1, "#ffb43a");
    g.fillStyle = body;
    g.beginPath(); g.moveTo(-4, 0); g.quadraticCurveTo(-12, -14 - wy, -30, -10 - wy * 1.4); g.quadraticCurveTo(-14, -2, 0, 3); g.fill();
    g.beginPath(); g.moveTo(-2, 0); g.quadraticCurveTo(4, -16 - wy, 14, -20 - wy * 1.3); g.quadraticCurveTo(6, -4, 2, 3); g.fill();
    g.beginPath(); g.ellipse(0, 1, 9, 4, 0, 0, 6.28); g.fill();
    g.beginPath(); g.arc(9, -1, 3, 0, 6.28); g.fill();
    g.fillStyle = "#ffd76a"; g.beginPath(); g.moveTo(11.5, -1); g.lineTo(15, 0); g.lineTo(11.5, 1); g.fill();
    for (let i = 0; i < 3; i++) {   // longues plumes de la queue
      g.strokeStyle = ["#ff7a2a", "#ffb43a", "#c62a10"][i]; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(-8, 2); g.quadraticCurveTo(-24, 4 + i * 3 + Math.sin(T * 6 + i) * 3, -40 - i * 6, 2 + i * 4); g.stroke();
    }
    g.restore();
  }

  function drawFlag(g, x, y, [c1, c2], t) {
    const len = small ? 20 : 30, hgt = small ? 9 : 12;
    g.save(); g.translate(x, y);
    g.fillStyle = c1; g.beginPath(); g.moveTo(0, 0);
    for (let i = 0; i <= 8; i++) g.lineTo(i / 8 * len, Math.sin(t * 4 + i * 0.7) * 2 * (i / 8));
    g.lineTo(len, hgt * 0.5 + Math.sin(t * 4 + 5.6) * 2);
    for (let i = 8; i >= 0; i--) g.lineTo(i / 8 * len, hgt + Math.sin(t * 4 + i * 0.7) * 2 * (i / 8));
    g.closePath(); g.fill();
    g.fillStyle = c2; g.fillRect(0, hgt * 0.4, len * 0.55, hgt * 0.2);
    g.restore();
  }

  function drawTrain(g, x, y, T) {
    const cars = 3, carW = 64, locoW = 78;
    g.save(); g.translate(x, y);
    for (let i = 0; i < cars; i++) {
      const cx = i * (carW + 6);
      g.fillStyle = "#7d1416"; g.fillRect(cx, -20, carW, 18);
      g.fillStyle = "#1a0b0b"; g.fillRect(cx - 1, -23, carW + 2, 4);
      g.fillStyle = "#d9a93a"; g.fillRect(cx, -6, carW, 1.5);
      g.globalCompositeOperation = "lighter";
      for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(255,200,100,${0.75 + 0.2 * Math.sin(T * 3 + k + i)})`; g.fillRect(cx + 5 + k * 12, -16, 7, 6); }
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#0b0b12"; [10, carW - 10].forEach(wx => { g.beginPath(); g.arc(cx + wx, -1, 4, 0, 6.28); g.fill(); });
    }
    const lx = cars * (carW + 6);
    g.fillStyle = "#8e1518"; g.fillRect(lx, -22, 26, 20);               // cabine
    g.fillStyle = "#1a0b0b"; g.fillRect(lx - 2, -25, 30, 4);
    g.fillStyle = "#a4191c"; g.beginPath(); g.ellipse(lx + 50, -12, 26, 10, 0, 0, 6.28); g.fill();   // chaudière
    g.fillStyle = "#d9a93a"; g.fillRect(lx + 30, -13, 46, 1.6);
    g.fillStyle = "#121216"; g.fillRect(lx + 62, -32, 7, 12);           // cheminée
    g.fillStyle = "rgba(255,220,140,0.95)"; g.beginPath(); g.arc(lx + locoW - 2, -12, 3, 0, 6.28); g.fill();   // phare
    g.fillStyle = "#0b0b12";
    const rot = T * 10;
    [lx + 10, lx + 36, lx + 58].forEach(wx => { g.beginPath(); g.arc(wx, -1, 6, 0, 6.28); g.fill(); g.strokeStyle = "#d9a93a"; g.lineWidth = 1; g.beginPath(); g.moveTo(wx, -1); g.lineTo(wx + Math.cos(rot) * 5, -1 + Math.sin(rot) * 5); g.stroke(); });
    g.restore();
  }

  function drawWillow(g, x, y, T, hit) {
    g.save(); g.translate(x, y); g.scale(1.6, 1.6); g.translate(-x, -y); g.fillStyle = "#03040c"; g.strokeStyle = "#03040c"; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - 8, y); g.quadraticCurveTo(x - 2, y - 30, x + 4, y - 58); g.lineTo(x + 12, y - 56); g.quadraticCurveTo(x + 6, y - 28, x + 10, y); g.closePath(); g.fill();
    const swing = Math.sin(T * 0.8) * 0.12 + hit * Math.sin(T * 9) * 0.9;
    for (let i = 0; i < 11; i++) {
      const ang = -2.6 + i * 0.42, len = 46 + (i % 3) * 14;
      const bx = x + 8 + Math.cos(ang) * 10, by = y - 58 + Math.sin(ang) * 6;
      const tipx = bx + Math.cos(ang + swing) * len, tipy = by + 34 + Math.sin(T * 1.2 + i) * 4 + Math.abs(swing) * 18;
      g.lineWidth = 2.6 - i * 0.1;
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.cos(ang) * len * 0.5, by - 26, tipx, tipy); g.stroke();
    }
    g.restore();
  }

  function drawStag(g, x, y, T) {
    g.save(); g.translate(x, y);
    g.globalCompositeOperation = "lighter";
    g.shadowColor = "rgba(170,220,255,0.95)"; g.shadowBlur = 16;
    g.strokeStyle = "rgba(205,235,255,0.85)"; g.fillStyle = "rgba(170,215,255,0.35)"; g.lineWidth = 1.6; g.lineCap = "round";
    g.beginPath(); g.ellipse(0, 0, 22, 9, -0.05, 0, 6.28); g.fill(); g.stroke();          // corps
    g.beginPath(); g.moveTo(16, -4); g.lineTo(25, -20); g.lineTo(31, -22); g.stroke();      // cou
    g.beginPath(); g.ellipse(33, -21, 6, 3.2, 0.35, 0, 6.28); g.fill(); g.stroke();      // tête
    g.beginPath();                                                                         // bois
    g.moveTo(29, -24); g.lineTo(24, -38); g.lineTo(18, -44); g.moveTo(24, -38); g.lineTo(28, -46); g.moveTo(21, -41); g.lineTo(15, -40);
    g.moveTo(31, -24); g.lineTo(33, -39); g.lineTo(30, -48); g.moveTo(33, -39); g.lineTo(38, -46);
    g.stroke();
    const gal = T * 9;
    [[-14, 0], [-10, 2.2], [12, 1.1], [16, 3.3]].forEach(([lx, ph]) => {                  // pattes au galop
      const a = Math.sin(gal + ph) * 0.6;
      g.beginPath(); g.moveTo(lx, 6); g.lineTo(lx + Math.sin(a) * 10, 6 + Math.cos(a) * 10); g.lineTo(lx + Math.sin(a * 1.6) * 14, 6 + Math.cos(a) * 18); g.stroke();
    });
    g.beginPath(); g.moveTo(-21, -3); g.lineTo(-27, -7); g.stroke();                        // queue
    g.restore();
    /* reflet dans l'eau */
    g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.25;
    g.fillStyle = "rgba(170,215,255,0.6)"; g.beginPath(); g.ellipse(x + 6, y + 30, 26, 3, 0, 0, 6.28); g.fill();
    g.restore();
  }

  function drawKey(g, x, y, s, rot, t) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    const flap = Math.sin(t * 22);
    g.fillStyle = "rgba(235,240,255,0.55)";
    [-1, 1].forEach(sd => { g.save(); g.scale(1, sd); g.rotate(-0.3 - flap * 0.5); g.beginPath(); g.ellipse(2, -7, 3, 7, 0.4, 0, 6.28); g.fill(); g.restore(); });
    const gr = g.createLinearGradient(-10, 0, 12, 0); gr.addColorStop(0, "#d9b25a"); gr.addColorStop(1, "#8c6a2a");
    g.strokeStyle = gr; g.fillStyle = gr; g.lineWidth = 1.8;
    g.beginPath(); g.arc(-8, 0, 3.6, 0, 6.28); g.stroke();
    g.beginPath(); g.moveTo(-4.5, 0); g.lineTo(12, 0); g.stroke();
    g.fillRect(8, 0, 1.8, 3.5); g.fillRect(11, 0, 1.8, 2.5);
    g.restore();
  }

  /* fait apparaître tout de suite les éléments qui passent de temps en temps (vérification) */
  const summon = () => { Object.keys(next).forEach(k => { next[k] = 0; }); };

  return { build, front, sky, ground, air, cast, summon };
})();
