/* ------------------------------------------------------------------
   Thème « Poudlard » : fond « Carte du Maraudeur ».
   Plan du château tracé à l'encre dorée (salles à double trait, couloirs,
   tours rondes, escaliers hachurés, lieux nommés à la plume), et des
   empreintes de pas qui se promènent dans les couloirs avec le nom de
   chaque profil sur une petite banderole. Au premier affichage, la carte
   « s'encre » progressivement et une phrase apparaît puis s'efface.
   - plan dessiné une fois (calque fixe), seules les empreintes bougent ;
   - environ 20 images/s, pause quand la fenêtre est cachée ;
   - image fixe si « réduire les animations ».
------------------------------------------------------------------- */
window.PoudlardMap = (function () {
  "use strict";
  const PLACES = ["Grande Salle", "Bibliothèque", "Volière", "Tour d'Astronomie", "Cachots", "Serre n° 3", "Salle commune", "Infirmerie",
    "Cuisines", "Salle des trophées", "Salle sur Demande", "Bureau du directeur", "Escalier mouvant", "Toilettes de Mimi", "Couloir du 3e étage",
    "Réserve", "Cour de l'horloge", "Hall d'entrée", "Tour de Divination", "Salle de Potions"];
  const reduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const INK = "214,178,112";
  let cv = null, ctx = null, W = 0, H = 0, DPR = 1, on = false, raf = 0, last = 0, T0 = 0;
  let plan = null, nodes = [], walkers = [], prints = [], step = 0, inked = false;

  /* Générateur pseudo-aléatoire stable : même carte pour une même taille d'écran */
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const R = (a, b) => a + rnd() * (b - a);

  function setup() {
    if (cv) return;
    cv = document.createElement("canvas");
    cv.id = "maraudeur";
    cv.setAttribute("aria-hidden", "true");
    document.body.prepend(cv);
    ctx = cv.getContext("2d");
    addEventListener("resize", () => { if (on) { resize(); if (reduce.matches) draw(performance.now()); } });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else if (on) start(); });
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    build();
  }

  /* ---------------- Plan du château ---------------- */
  function build() {
    seed = 7 + Math.round(W / 50) * 31 + Math.round(H / 50);
    const cell = W < 700 ? 120 : 170;
    const cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
    const ox = -cell * 0.3, oy = -cell * 0.25;
    /* nœuds de la grille des couloirs (légèrement décalés : les couloirs du château ne sont pas droits) */
    nodes = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      nodes.push({ i, j, x: ox + i * cell + R(-14, 14), y: oy + j * cell + R(-14, 14), nb: [] });
    }
    const at = (i, j) => (i >= 0 && j >= 0 && i < cols && j < rows) ? nodes[j * cols + i] : null;
    const edges = [];
    nodes.forEach(n => {
      [[1, 0], [0, 1]].forEach(([di, dj]) => {
        const m = at(n.i + di, n.j + dj);
        if (m && rnd() < 0.78) { n.nb.push(m); m.nb.push(n); edges.push([n, m]); }
      });
    });

    const c = document.createElement("canvas");
    c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    const g = c.getContext("2d");
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.lineCap = "round"; g.lineJoin = "round";
    const ink = a => `rgba(${INK},${a})`;
    /* trait à la plume : légèrement tremblé, parfois repassé */
    const sketch = (pts, a, w) => {
      for (let pass = 0; pass < 2; pass++) {
        g.strokeStyle = ink(pass ? a * 0.45 : a); g.lineWidth = pass ? w * 0.6 : w;
        g.beginPath();
        pts.forEach(([x1, y1], k) => {
          if (!k) { g.moveTo(x1 + R(-0.6, 0.6), y1 + R(-0.6, 0.6)); return; }
          const [x0, y0] = pts[k - 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 14));
          for (let i = 1; i <= n; i++) g.lineTo(x0 + (x1 - x0) * i / n + R(-0.9, 0.9), y0 + (y1 - y0) * i / n + R(-0.9, 0.9));
        });
        g.stroke();
      }
    };
    const box = (x, y, w, h, a, lw) => sketch([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], a, lw);
    const ring = (x, y, r, a, lw, n = 36) => sketch(Array.from({ length: n + 1 }, (v, k) => [x + Math.cos(k / n * 6.283) * r, y + Math.sin(k / n * 6.283) * r]), a, lw);
    const write = (t, x, y, fs, a, rot) => {
      g.save(); g.translate(x, y); if (rot) g.rotate(rot);
      g.font = `italic ${fs}px "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif`;
      g.fillStyle = ink(a); g.textAlign = "center"; g.fillText(t, 0, 0); g.restore();
    };

    /* couloirs : deux traits parallèles tremblés */
    const cw = 10;
    edges.forEach(([a, b]) => {
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), nx = -dy / L * cw / 2, ny = dx / L * cw / 2;
      [1, -1].forEach(s2 => sketch([[a.x + nx * s2, a.y + ny * s2], [b.x + nx * s2, b.y + ny * s2]], 0.2, 1));
    });
    /* salles de formes variées */
    const labels = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      if (rnd() < 0.28) continue;
      const A = at(i, j), D = at(i + 1, j + 1);
      const x = A.x + 18 + R(0, 10), y = A.y + 18 + R(0, 10), w = D.x - A.x - 36 - R(0, 30), h = D.y - A.y - 36 - R(0, 30);
      if (w < 44 || h < 34) continue;
      const shape = rnd();
      if (shape < 0.55) {
        box(x, y, w, h, 0.26, 1.2); box(x + 4, y + 4, w - 8, h - 8, 0.1, 0.8);
      } else if (shape < 0.72) {               /* salle en L */
        const cx2 = w * R(0.45, 0.65), cy2 = h * R(0.4, 0.6);
        sketch([[x, y], [x + w, y], [x + w, y + cy2], [x + cx2, y + cy2], [x + cx2, y + h], [x, y + h], [x, y]], 0.26, 1.2);
      } else if (shape < 0.88) {               /* salle octogonale */
        const k = Math.min(w, h) * 0.25;
        sketch([[x + k, y], [x + w - k, y], [x + w, y + k], [x + w, y + h - k], [x + w - k, y + h], [x + k, y + h], [x, y + h - k], [x, y + k], [x + k, y]], 0.26, 1.2);
      } else {                                  /* salle ronde */
        const r = Math.min(w, h) / 2;
        ring(x + w / 2, y + h / 2, r, 0.26, 1.2); ring(x + w / 2, y + h / 2, r - 5, 0.1, 0.8);
      }
      const kind = rnd();
      if (kind < 0.25) {                       /* escalier hachuré */
        const sw = Math.min(50, w * 0.5), sh = Math.min(24, h * 0.45), sx = x + w * 0.12, sy = y + h - sh - 8;
        box(sx, sy, sw, sh, 0.2, 0.8);
        for (let k = 1; k < 8; k++) sketch([[sx + k * sw / 8, sy], [sx + k * sw / 8, sy + sh]], 0.16, 0.7);
      } else if (kind < 0.45) {                /* colonnes */
        g.fillStyle = ink(0.22);
        for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(x + k * w / 4, y + h * 0.28, 2.2, 0, 6.28); g.arc(x + k * w / 4, y + h * 0.72, 2.2, 0, 6.28); g.fill(); }
      } else if (kind < 0.55) {                /* table de la Grande Salle */
        box(x + w * 0.2, y + h * 0.45, w * 0.6, 6, 0.16, 0.7);
      }
      if (rnd() < 0.6 && w > 80) labels.push([x + w / 2, y + h / 2 + 4, w]);
    }
    /* tours rondes aux croisements */
    nodes.forEach(n => {
      if (rnd() > 0.12) return;
      const r = R(18, 30);
      ring(n.x, n.y, r, 0.26, 1.2); ring(n.x, n.y, r - 6, 0.12, 0.8);
      for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3; sketch([[n.x + Math.cos(an) * 5, n.y + Math.sin(an) * 5], [n.x + Math.cos(an) * (r - 7), n.y + Math.sin(an) * (r - 7)]], 0.12, 0.7); }
    });
    /* noms des lieux */
    const pool = PLACES.slice();
    labels.forEach(([x, y, w]) => {
      if (!pool.length) return;
      const name = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      write(name, x, y, Math.max(11, Math.min(16, w / name.length * 1.8)), 0.42);
    });
    /* notes manuscrites le long des couloirs : passages secrets */
    const notes = ["passage secret", "statue de la sorcière borgne", "tapisserie", "ne pas entrer", "mot de passe ?", "escalier qui bouge le vendredi", "fantôme", "porte qui fait semblant"];
    edges.filter(([a, b2]) => Math.hypot(b2.x - a.x, b2.y - a.y) > 140).slice(0, 40).forEach(([a, b2], k) => {
      if (rnd() > 0.22) return;
      const ang = Math.atan2(b2.y - a.y, b2.x - a.x), rot = Math.abs(ang) > Math.PI / 2 ? ang + Math.PI : ang;
      write(notes[k % notes.length], (a.x + b2.x) / 2, (a.y + b2.y) / 2 - 9, 10, 0.3, rot);
    });
    /* rose des vents */
    const rx = W - 74, ry = H - 74;
    ring(rx, ry, 32, 0.3, 1); ring(rx, ry, 26, 0.18, 0.8);
    for (let k = 0; k < 8; k++) {
      const an = k * Math.PI / 4 - Math.PI / 2, L = k % 2 ? 18 : 38;
      sketch([[rx, ry], [rx + Math.cos(an) * L, ry + Math.sin(an) * L]], 0.3, 1);
    }
    write("N", rx, ry - 44, 12, 0.5);
    /* cartouche du titre, en haut à droite */
    const tx = W - 190, ty = 70;
    if (W > 700) {
      g.fillStyle = "#13100c"; g.fillRect(tx - 124, ty - 32, 248, 58);
      box(tx - 120, ty - 28, 240, 50, 0.3, 1); box(tx - 115, ty - 23, 230, 40, 0.12, 0.7);
      write("Messieurs Lunard, Queudver, Patmol et Cornedrue", tx, ty - 6, 11, 0.5);
      write("présentent la carte du Maraudeur", tx, ty + 10, 11, 0.45);
    }
    plan = c;

    /* promeneurs : un par profil */
    const names = (window.PROFILES || []).map(p => p.name).concat(["Prof Susuzouzou"]);
    walkers = names.map((name, k) => {
      const inside = nodes.filter(n => n.x > 50 && n.y > 60 && n.x < W - 50 && n.y < H - 40 && n.nb.length);
      const n = inside.length ? inside[Math.floor(rnd() * inside.length)] : nodes[Math.floor(rnd() * nodes.length)];
      return { name, from: n, to: n, t: 1, speed: R(22, 32), side: k % 2, k, x: n.x, y: n.y };
    }).filter(w => w.from.nb.length);
    prints = []; step = 0;
  }

  /* ---------------- Animation ---------------- */
  function advance(w, dt) {
    if (w.t >= 1) {
      const ok = n => n.x > 50 && n.y > 60 && n.x < W - 50 && n.y < H - 40;   /* reste à l'écran */
      let opts = w.to.nb.filter(n => n !== w.from && ok(n));
      if (!opts.length) opts = w.to.nb.filter(ok);
      if (!opts.length) opts = w.to.nb.filter(n => n !== w.from);
      w.from = w.to; w.to = opts.length ? opts[Math.floor(Math.random() * opts.length)] : w.from.nb[0]; w.t = 0;
      w.len = Math.hypot(w.to.x - w.from.x, w.to.y - w.from.y) || 1; w.acc = 0;
    }
    const d = w.speed * dt;
    w.t = Math.min(1, w.t + d / w.len);
    w.acc = (w.acc || 0) + d;
    const x = w.from.x + (w.to.x - w.from.x) * w.t, y = w.from.y + (w.to.y - w.from.y) * w.t;
    const ang = Math.atan2(w.to.y - w.from.y, w.to.x - w.from.x);
    if (w.acc > 16) {           // un pas toutes les 16 px, pied gauche puis pied droit
      w.acc = 0; w.side = 1 - w.side;
      const off = (w.side ? 1 : -1) * 4.2;
      prints.push({ x: x - Math.sin(ang) * off, y: y + Math.cos(ang) * off, a: ang, born: performance.now() });
    }
    w.x = x; w.y = y;
  }

  function draw(now) {
    raf = on && !reduce.matches ? requestAnimationFrame(draw) : 0;
    if (raf && now - last < 50) return;     // ~20 images/s
    const dt = Math.min(0.2, (now - (last || now)) / 1000);
    last = now;
    const g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    /* la carte « s'encre » au premier affichage */
    const reveal = inked || reduce.matches ? 1 : Math.min(1, (now - T0) / 2200);
    if (reveal >= 1) inked = true;
    g.globalAlpha = reveal;
    g.drawImage(plan, 0, 0);
    g.globalAlpha = 1;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!reduce.matches) walkers.forEach(w => advance(w, dt));
    /* empreintes qui s'effacent doucement */
    prints = prints.filter(p => now - p.born < 5200);
    prints.forEach(p => {
      const k = 1 - (now - p.born) / 5200;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a + Math.PI / 2);
      g.fillStyle = `rgba(${INK},${0.75 * k})`;
      g.beginPath(); g.ellipse(0, 1.6, 2.3, 3.6, 0, 0, 6.28); g.fill();
      g.beginPath(); g.ellipse(0, -4.4, 1.8, 1.9, 0, 0, 6.28); g.fill();
      g.restore();
    });
    /* banderole avec le nom */
    g.font = `italic 600 11px "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    walkers.forEach(w => {
      if (w.x == null) return;
      const tw = g.measureText(w.name).width + 14, bx = w.x, by = w.y - 14;
      g.fillStyle = "rgba(226,201,150,0.92)"; g.strokeStyle = "rgba(90,60,25,0.9)"; g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(bx - tw / 2, by - 7); g.lineTo(bx + tw / 2, by - 7); g.lineTo(bx + tw / 2 - 4, by); g.lineTo(bx + tw / 2, by + 7);
      g.lineTo(bx - tw / 2, by + 7); g.lineTo(bx - tw / 2 + 4, by); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#3a2510"; g.fillText(w.name, bx, by + 0.5);
    });
    g.textBaseline = "alphabetic";
  }

  function start() {
    if (raf || !on || document.hidden) return;
    last = 0;
    if (reduce.matches) { draw(performance.now()); return; }
    raf = requestAnimationFrame(draw);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function set(enable) {
    enable = !!enable;
    if (enable === on) return;
    on = enable;
    if (on) {
      setup(); cv.style.display = "block"; resize();
      if (!inked) { T0 = performance.now(); oath(); }
      start();
    } else { stop(); if (cv) cv.style.display = "none"; }
  }

  /* Phrase d'ouverture de la carte, écrite puis effacée (une fois par lancement) */
  function oath() {
    if (reduce.matches) return;
    const d = document.createElement("div");
    d.className = "map-oath";
    d.textContent = "Je jure solennellement que mes intentions sont mauvaises";
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 5200);
  }

  function bench(n = 30) {
    if (!on) return null;
    stop(); on = false;
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { last = 0; draw(t0 + i * 50); }
    const ms = (performance.now() - t0) / n;
    on = true; start();
    return +ms.toFixed(2);
  }

  return { set, active: () => on, bench };
})();
