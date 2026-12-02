/* ------------------------------------------------------------------
   Application : profils, navigation, réglages, aide clavier.
   Routes :
     #/                         choix du profil
     #/angele                   espace d'Angèle (liste des matières)
     #/angele/<matiere>         vue d'ensemble de la matière
     #/angele/<matiere>/flash   flashcards (+ onglet rappels de cours)
     #/angele/<matiere>/rappels rappels de cours
     #/angele/<matiere>/qcm     QCM
------------------------------------------------------------------- */
window.App = (function () {
  "use strict";
  const { $, $$, esc, Store, icon } = U;

  const FONTS = {
    system: '"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif',
    georgia: 'Georgia,"Times New Roman",serif',
    trebuchet: '"Trebuchet MS",Tahoma,sans-serif',
    verdana: "Verdana,Geneva,sans-serif",
    mono: '"Courier New",Courier,monospace'
  };
  const HOUSES = { gryffondor: "#8C1D2C", serdaigle: "#1E4470", poufsouffle: "#B88B28", serpentard: "#1D5C43" };
  const DEF = {
    theme: "auto", accentAuto: true, accent: "#c2366e", fs: 18, font: "system",
    speed: 6, dir: "Y", showcat: true, flashbg: true,
    qcmCount: 30, shufq: true, shufo: true, conf: true, cheer: true, kbd: true,
    breakOn: true, breakEvery: 60, goal: 30, remoteNotif: true, planNotif: true, sysNotif: true, house: "gryffondor"
  };
  const MODES = { flash: "Flashcards", rappels: "Fiches de cours", qcm: "QCM", assistant: "Prof Susuzouzou", notes: "Notes", stats: "Statistiques", calendar: "Calendrier", history: "Historique des QCM" };
  const PAGES = ["assistant", "notes", "stats", "calendar", "history"];

  let prefs = Object.assign({}, DEF);
  let cur = { profile: null, subject: null, mode: null };
  let ctrl = null;
  let sidebarFor = null;
  let pendingChapter = null;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");

  const view = () => $("#view");
  const profileById = id => PROFILES.find(p => p.id === id);
  const subjectsOf = pid => SUBJECTS.filter(s => s.profile === pid);
  const isEmpty = S => !S.flash.length && !S.qcm.length && !S.rappels.length;
  const plural = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
  const heart = p => p.heart ? icon("heart", "heart") : "";
  const subjIcon = (s, cls) => s.iconImg ? `<img class="${cls}" src="${esc(s.iconImg)}" alt="">` : "";
  const avatar = (p, cls = "") => `<span class="avatar ${cls}" style="--pc:${p.color}">${
    p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(p.name.charAt(0))}</span>`;

  /* ---------------- Plateforme ---------------- */
  const bridge = window.appWindow || null;
  if (bridge) {
    document.documentElement.classList.add("electron", bridge.platform === "darwin" ? "platform-mac" : "platform-win");
  }

  /* ---------------- Réglages ---------------- */
  const defaultsFor = pid => Object.assign({}, DEF, (profileById(pid) || {}).defaults || {});
  function loadPrefs(pid) { prefs = Object.assign(defaultsFor(pid), pid ? Store.get(`rev:${pid}:prefs`, {}) : {}); }
  function savePrefs() { if (cur.profile) Store.set(`rev:${cur.profile.id}:prefs`, prefs); }

  function applyPrefs() {
    const r = document.documentElement;
    r.dataset.theme = prefs.theme;
    r.dataset.mode = prefs.theme === "auto" ? (mq.matches ? "dark" : "light") : ["magic", "poudlard"].includes(prefs.theme) ? "dark" : prefs.theme;
    r.dataset.house = prefs.house || "gryffondor";
    if (cur.profile) { r.dataset.profile = cur.profile.id; delete r.dataset.screen; }
    else { delete r.dataset.profile; r.dataset.screen = "profiles"; }
    r.style.removeProperty("--accent");
    const auto = cur.subject && cur.subject.color;
    if (prefs.theme === "poudlard") r.style.setProperty("--accent", HOUSES[prefs.house] || HOUSES.gryffondor);   /* couleur de la maison */
    else if (!prefs.accentAuto) r.style.setProperty("--accent", prefs.accent);
    else if (auto) r.style.setProperty("--accent", auto);
    r.style.setProperty("--fs", prefs.fs + "px");
    r.style.setProperty("--speed", (prefs.speed / 10) + "s");
    r.style.setProperty("--font", FONTS[prefs.font] || FONTS.system);
    if (window.MagicBG) MagicBG.set(prefs.theme === "magic" && !!cur.profile);   /* fond animé « Nuit magique » */
    if (window.Poudlard) Poudlard.set(prefs.theme === "poudlard" && !!cur.profile);   /* thème Poudlard : Lumos, formules au clic */
    if (window.PoudlardMap) PoudlardMap.set(prefs.theme === "poudlard" && !!cur.profile);   /* fond « Carte du Maraudeur » */
    syncWindow();
  }

  /* Couleurs des boutons de fenêtre (Windows) */
  function syncWindow() {
    if (!bridge || !bridge.setTheme) return;
    requestAnimationFrame(() => {
      const cs = getComputedStyle(document.documentElement);
      bridge.setTheme({ bg: cs.getPropertyValue("--titlebar").trim(), symbol: (cs.getPropertyValue("--tb-symbol") || cs.getPropertyValue("--ink")).trim() });
    });
  }

  function prefsToUI() {
    const P = $("#settings");
    $$("[data-pref]", P).forEach(el => {
      const v = prefs[el.dataset.pref];
      if (el.type === "checkbox") el.checked = !!v; else el.value = v;
    });
    $$("[data-pref-set]", P).forEach(b => {
      const k = b.dataset.prefSet, v = b.dataset.value;
      const on = k === "accentChoice" ? (v === "auto" ? prefs.accentAuto : !prefs.accentAuto && prefs.accent.toLowerCase() === v)
        : String(prefs[k]) === v;
      b.setAttribute("aria-pressed", on);
    });
    const preset = $$("[data-pref-set=accentChoice]", P).some(b => b.getAttribute("aria-pressed") === "true");
    $(".swatch.custom", P).classList.toggle("on", !preset);
    $(".swatch.custom", P).style.setProperty("--sw", prefs.accent);
    $("#accent-hint").textContent = prefs.accentAuto ? "Chaque matière garde sa propre couleur." : "La même couleur partout dans ton espace.";
    $("#set-fs-v").textContent = prefs.fs + " px";
    $("#set-speed-v").textContent = (prefs.speed / 10).toFixed(1).replace(".", ",") + " s";
    $("#set-cheer-row").hidden = !(cur.profile && cur.profile.cheers);
    $("#set-cheer-row2").hidden = !(cur.profile && cur.profile.cheers);
    $("#prefs-profile").textContent = cur.profile ? "Profil de " + cur.profile.name : "";
    const ss = document.getElementById("sync-state"); if (ss) ss.textContent = syncText();
    const ds = document.getElementById("data-state"); if (ds) ds.textContent = Store.persistent ? "Enregistrées automatiquement dans un fichier sur cet ordinateur (copie de secours chaque jour)." : "Enregistrées dans le navigateur.";
  }

  const PREF_TABS = {
    look: ["Apparence", "Thème, couleurs et lisibilité"],
    study: ["Révision", "Réglages des flashcards"],
    qcm: ["QCM", "Déroulement des évaluations"],
    notif: ["Notifications", "Pauses, objectif du jour et activité"],
    general: ["Général", "Données, raccourcis et réinitialisation"]
  };
  function prefsTab(t) {
    $$("#settings [data-prefs-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.prefsTab === t));
    $$("#settings .prefs-pane").forEach(p => { p.hidden = p.dataset.pane !== t; });
    $("#prefs-title").textContent = PREF_TABS[t][0];
    $("#prefs-sub").textContent = PREF_TABS[t][1];
  }

  /* Installation sur iPhone : lien du site + code d'activation (les clés ne sont jamais sur le site public) */
  function iphoneLink() {
    const k = window.SYNC_KEY || {}, g = (CFG.gemini || {}).key;
    if (!CFG.token || !k.token) return null;
    const json = JSON.stringify({ r: CFG.token, s: k.token, g: g || "" });
    const b = btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return "https://oiriaure.github.io/revisions-mobile/#a=" + b;
  }
  function renderIphone() {
    const box = document.getElementById("iphone-block");
    const link = !window.MOBILE && window.qrcode && iphoneLink();
    if (!box || !link) return;
    const q = qrcode(0, "L"); q.addData(link); q.make();
    document.getElementById("iphone-qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    box.hidden = false;
  }

  function syncText() {
    if (!window.Sync || !Sync.enabled()) return "Pas encore activée : il manque la clé de synchronisation.";
    const s = Sync.status();
    if (s.error) return "Hors ligne ou erreur (" + s.error + "). Nouvel essai automatique.";
    const n = s.others, h = t => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const kinds = {}; (s.devices || []).forEach(d => { kinds[d.platform] = (kinds[d.platform] || 0) + 1; });
    const list = Object.entries(kinds).map(([k, c]) => c > 1 ? c + " " + k : k).join(", ");
    return s.last ? "Activée en direct · à jour à " + h(s.last) + " · " + (n ? "reliée à " + n + (n > 1 ? " autres appareils" : " autre appareil") + " (" + list + ") ces 14 derniers jours" : "aucun autre appareil ces 14 derniers jours") : "Activée · connexion…";
  }

  function onPrefClick(e) {
    const tab = e.target.closest("[data-prefs-tab]");
    if (tab) { prefsTab(tab.dataset.prefsTab); return; }
    const b = e.target.closest("[data-pref-set]");
    if (!b) return;
    const k = b.dataset.prefSet, v = b.dataset.value;
    if (k === "accentChoice") {
      if (v === "auto") prefs.accentAuto = true; else { prefs.accentAuto = false; prefs.accent = v; }
    } else prefs[k] = ["qcmCount", "breakEvery", "goal"].includes(k) ? Number(v) : v;
    savePrefs(); applyPrefs(); prefsToUI();
    if (ctrl && ctrl.refresh) ctrl.refresh();
  }

  function onPrefInput(e) {
    const el = e.target.closest("[data-pref]");
    if (!el) return;
    const k = el.dataset.pref;
    let v = el.type === "checkbox" ? el.checked : el.value;
    if (el.type === "range" || k === "qcmCount") v = Number(v);
    prefs[k] = v;
    if (k === "accent") prefs.accentAuto = false;
    savePrefs(); applyPrefs(); prefsToUI();
    if (ctrl && ctrl.refresh) ctrl.refresh();
  }

  function resetPrefs() {
    prefs = defaultsFor(cur.profile && cur.profile.id);
    savePrefs(); applyPrefs(); prefsToUI();
    if (ctrl && ctrl.refresh) ctrl.refresh();
    toast("Réglages réinitialisés");
  }

  function openSettings(open) {
    const m = $("#settings");
    m.hidden = !open;
    if (open) prefsToUI();
  }
  function toggleHelp(force) {
    const m = $("#help");
    m.hidden = force === undefined ? !m.hidden : !force;
  }

  let toastTimer = null;
  /* Petit message en bas ; o.action + o.label : bouton (ex. « Annuler ») */
  function toast(msg, o) {
    const t = $("#toast");
    t.innerHTML = esc(msg) + (o && o.action ? `<button class="toast-btn">${esc(o.label || "Annuler")}</button>` : "");
    t.classList.toggle("has-btn", !!(o && o.action));
    if (o && o.action) t.querySelector("button").onclick = () => { t.classList.remove("show"); o.action(); };
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), o && o.action ? 6000 : 2400);
  }

  /* Fenêtre de confirmation (remplace la boîte du navigateur) → Promise<boolean> */
  function ask(msg, o = {}) {
    return new Promise(res => {
      const old = document.getElementById("ask-dlg"); if (old) old.remove();
      const m = document.createElement("div");
      m.className = "modal"; m.id = "ask-dlg";
      m.innerHTML = `<div class="dialog ask-dialog" role="alertdialog">
        <div class="ask-body"><span class="ask-ico${o.danger ? " danger" : ""}">${icon(o.icon || (o.danger ? "trash" : "bell"))}</span>
          <div><h3>${esc(o.title || "Confirmer")}</h3><p>${esc(msg)}</p></div></div>
        <div class="dialog-foot"><span class="spacer"></span><button class="btn" data-ask="0">${esc(o.cancel || "Annuler")}</button>
          <button class="btn ${o.danger ? "ko" : "primary"}" data-ask="1">${esc(o.ok || "OK")}</button></div></div>`;
      document.body.appendChild(m);
      const done = v => { m.remove(); document.removeEventListener("keydown", key, true); res(v); };
      const key = e => { if (e.key === "Escape") { e.stopPropagation(); done(false); } else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); done(true); } };
      document.addEventListener("keydown", key, true);
      m.addEventListener("mousedown", e => { if (e.target === m) done(false); });
      m.addEventListener("click", e => { const b = e.target.closest("[data-ask]"); if (b) done(b.dataset.ask === "1"); });
      setTimeout(() => m.querySelector("[data-ask='1']").focus(), 20);
    });
  }

  /* ---------------- Barre de titre ---------------- */
  function setTitlebar(parts) {
    $("#titlebar").innerHTML = `<div class="tb-crumbs">${parts.map((p, i) => {
      const last = i === parts.length - 1;
      const label = `<span class="${last ? "tb-current" : "tb-crumb"}">${esc(p.label)}</span>`;
      return (i ? `<span class="tb-sep">${icon("right")}</span>` : "") + (p.href && !last ? `<a href="${p.href}">${label}</a>` : label);
    }).join("")}</div>${cur.profile ? Social.titlebarHTML(cur.profile.id) : ""}`;
    Social.badge();
  }
  function refreshTitlebar() {
    const r = document.querySelector("#titlebar .tb-right");
    if (r && cur.profile) { r.outerHTML = Social.titlebarHTML(cur.profile.id); Social.badge(); }
  }

  /* ---------------- Barre latérale ---------------- */
  function renderSidebar(profile) {
    const subs = subjectsOf(profile.id);
    $("#sidebar").innerHTML = `
      <div class="sb-top">
        <a class="sb-profile" href="#/" title="Changer de profil">
          ${avatar(profile, "sm")}
          <span class="sb-profile-txt"><b>${esc(profile.name)}${heart(profile)}</b><small>Changer de profil</small></span>
          ${icon("swap", "sb-swap")}
        </a>
        <button class="sb-search" data-app="palette">${icon("search")}<span>Rechercher…</span><kbd>Ctrl K</kbd></button>
      </div>
      <nav class="sb-nav">
        <a class="sb-item" data-nav="home" href="#/${profile.id}">${icon("home")}<span>Accueil</span></a>
        <a class="sb-item" data-nav="calendar" href="#/${profile.id}/calendar">${icon("calendar")}<span>Calendrier</span><span class="sb-count" id="sb-plan"></span></a>
        <a class="sb-item" data-nav="assistant" href="#/${profile.id}/assistant">${icon("sparkle")}<span>Prof Susuzouzou</span><span class="sb-badge">IA</span></a>
        <a class="sb-item" data-nav="notes" href="#/${profile.id}/notes">${icon("note")}<span>Notes</span></a>
        <a class="sb-item" data-nav="stats" href="#/${profile.id}/stats">${icon("chart")}<span>Statistiques</span><span class="sb-time" id="sb-today"></span></a>
        <div class="sb-section">Matières</div>
        ${subs.length ? subs.map(s => `
          <a class="sb-item sb-subject" data-nav="${s.id}" href="#/${profile.id}/${s.id}" style="--sc:${s.color}">
            ${s.iconImg ? subjIcon(s, "sb-icon") : `<span class="sb-dot"></span>`}<span class="sb-label">${esc(s.title)}</span>${examPill(profile.id, s.id)}
          </a>
          <div class="sb-sub" data-sub="${s.id}">
            <a class="sb-item sm" data-nav="${s.id}:home" href="#/${profile.id}/${s.id}">${icon("grid")}<span>Vue d'ensemble</span></a>
            <a class="sb-item sm" data-nav="${s.id}:rappels" href="#/${profile.id}/${s.id}/rappels">${icon("book")}<span>Fiches de cours</span></a>
            <a class="sb-item sm" data-nav="${s.id}:flash" href="#/${profile.id}/${s.id}/flash">${icon("cards")}<span>Flashcards</span></a>
            <a class="sb-item sm" data-nav="${s.id}:qcm" href="#/${profile.id}/${s.id}/qcm">${icon("checklist")}<span>QCM</span></a>
          </div>`).join("") : `<div class="sb-empty">Aucune matière pour l'instant</div>`}
      </nav>
      <div class="sb-foot">
        <button class="sb-item" data-app="tuto">${icon("play")}<span>Tutoriel</span></button>
        <button class="sb-item" data-app="help">${icon("keyboard")}<span>Raccourcis</span><kbd>?</kbd></button>
        <button class="sb-item" data-app="settings">${icon("sliders")}<span>Réglages</span></button>
        ${updateHTML()}
        <div class="sb-credit">created by Clément D.</div>
      </div>`;
    sidebarFor = profile.id;
  }

  /* J-x à côté d'une matière dont le partiel approche (14 jours) */
  function examPill(pid, sid) {
    const d = daysLeft(((Store.get(`rev:${pid}:subjmeta`, {})[sid]) || {}).exam);
    return d != null && d >= 0 && d <= 14 ? `<span class="sb-exam${d <= 3 ? " hot" : ""}" title="${esc(examTag(d))}">${d === 0 ? "J" : "J-" + d}</span>` : "";
  }
  function markSidebar() {
    const sid = cur.subject && cur.subject.id;
    const key = PAGES.includes(cur.mode) ? (cur.mode === "history" ? "stats" : cur.mode) : !sid ? "home" : `${sid}:${cur.mode || "home"}`;
    $$("#sidebar [data-nav]").forEach(a => {
      const n = a.dataset.nav;
      a.classList.toggle("active", n === key);
      if (!n.includes(":") && n !== "home" && !PAGES.includes(n)) a.classList.toggle("open", n === sid);
    });
    $$("#sidebar .sb-sub").forEach(d => d.classList.toggle("open", d.dataset.sub === sid));
  }

  /* ---------------- Vues ---------------- */
  function renderProfiles() {
    $("#app").classList.add("no-sidebar");
    sidebarFor = null;
    const dark = document.documentElement.dataset.mode === "dark";
    /* Le bouton va dans la barre de titre : sous elle, la zone de déplacement de la fenêtre bloquerait les clics */
    $("#titlebar").innerHTML = `
      <div class="launch-theme" role="group" aria-label="Thème">
        <button data-launch-theme="light" aria-pressed="${!dark}" title="Thème clair">${icon("sun")}<span>Clair</span></button>
        <button data-launch-theme="dark" aria-pressed="${dark}" title="Thème sombre">${icon("moon")}<span>Sombre</span></button>
      </div>`;
    view().innerHTML = `
      ${LaunchDecor.html()}
      <section class="profiles">
        <div class="profiles-head">
          <div class="brand-row"><img class="app-logo" src="assets/icon.png" alt=""><span>Révisions</span></div>
          <h1>Choisis ton profil</h1>
          <span class="title-bar"></span>
          <p>Flashcards, fiches de cours, QCM et un prof de révision pour réussir tes partiels.</p>
        </div>
        <div class="profile-grid">
          ${PROFILES.map((p, k) => {
            const n = subjectsOf(p.id).length;
            return `
            <a class="profile-card" href="#/${p.id}" data-p="${p.id}" style="--pc:${p.color}">
              <span class="avatar-ring">${avatar(p, "lg")}</span>
              <span class="pname">${esc(p.name)}${heart(p)}</span>
              <span class="pmeta">${n ? plural(n, "matière") : esc(p.tagline)}</span>
              ${profileStatus(p)}
              <span class="pgo">Accéder ${icon("right")}</span>
              <kbd class="pkey">${k + 1}</kbd>
            </a>`;
          }).join("")}
        </div>
        ${updateHTML()}
      </section>`;
  }

  /* Profil ouvert ailleurs (en ligne) ou dernière activité */
  function profileStatus(p) {
    if (!window.Sync || !Sync.enabled()) return "";
    const s = Sync.presence(p.id);
    if (s.online && !s.here) return `<span class="pstatus on"><i></i>En ligne${s.platform ? " sur " + esc(s.platform) : ""}</span>`;
    return s.at ? `<span class="pstatus"><i></i>Vu${p.id === "angele" ? "e" : ""} ${esc(Social.ago(s.at))}</span>` : "";
  }
  /* Thème de l'écran de lancement (indépendant des profils) */
  function setLaunchTheme(t) {
    Store.set("rev:launch:theme", t);
    prefs.theme = t;
    applyPrefs();
    $$(".launch-theme [data-launch-theme]").forEach(b => b.setAttribute("aria-pressed", b.dataset.launchTheme === t));
  }

  /* ---------------- Mises à jour à distance ---------------- */
  const CFG = window.APP_CONFIG || {};
  let update = null; // { version, url }

  function updateHTML() {
    if (!update) return "";
    return `<button class="update-pill" data-app="update">${icon("arrow")}Nouvelle version ${esc(update.version)} — Installer</button>`;
  }

  /* Fenêtre de mise à jour : barre de progression en direct */
  let downloading = false;
  function updDialog(o) {
    const d = $("#upd");
    d.hidden = false;
    const pct = o.pct == null ? null : Math.max(0, Math.min(100, Math.round(o.pct)));
    d.querySelector(".dialog").innerHTML = `
      <div class="upd-body">
        <span class="upd-ico${o.error ? " err" : ""}">${icon(o.ico || (o.error ? "x" : o.done ? "check" : "download"))}</span>
        <div class="upd-txt">
          <h3>${esc(o.title)}</h3>
          <p>${esc(o.text || "")}</p>
          ${o.error || o.done ? "" : `<div class="upd-bar${pct == null ? " indet" : ""}"><i style="width:${pct == null ? 35 : pct}%"></i></div>
          <div class="upd-meta"><span>${esc(o.meta || "")}</span><b>${pct == null ? "" : pct + " %"}</b></div>`}
        </div>
      </div>
      ${o.error || o.close ? `<div class="dialog-foot"><span class="spacer"></span><button class="btn primary" data-app="upd-close">${o.error ? "Fermer" : "OK"}</button></div>` : ""}`;
  }
  const mb = n => (n / 1048576).toFixed(1).replace(".", ",") + " Mo";
  async function installUpdate() {
    if (!update || downloading || !bridge || !bridge.downloadUpdate) return;
    downloading = true;
    const mac = bridge.platform === "darwin";
    updDialog({ title: `Mise à jour ${update.version}`, text: "Téléchargement de la nouvelle version…", pct: 0, meta: "Connexion…" });
    const res = await bridge.downloadUpdate({ url: update.url, name: update.name, token: CFG.token });
    downloading = false;
    if (!res || !res.ok) {
      updDialog({ title: "Le téléchargement a échoué", text: "Vérifie ta connexion Internet puis réessaie avec le bouton « Installer ».", error: true });
      return;
    }
    if (res.installed) return; // l'application redémarre toute seule
    updDialog(mac
      ? { title: "Nouvelle version téléchargée", text: "Le fichier s'est ouvert : glisse Révisions dans le dossier Applications pour remplacer l'ancienne version.", done: true, close: true }
      : { title: "Nouvelle version téléchargée", text: "Elle est dans ton dossier Téléchargements : ferme l'application et ouvre « Revisions-Windows.exe ».", done: true, close: true });
  }
  if (bridge && bridge.onUpdateProgress) bridge.onUpdateProgress(p => {
    if (!update) return;
    if (p.phase === "download") updDialog({ title: `Mise à jour ${update.version}`, text: "Téléchargement de la nouvelle version…",
      pct: p.total ? p.got / p.total * 100 : null, meta: p.total ? `${mb(p.got)} sur ${mb(p.total)}` : mb(p.got) });
    else if (p.phase === "install") updDialog({ title: `Mise à jour ${update.version}`, text: "Installation en cours…", pct: null, meta: "Remplacement de l'ancienne version" });
    else if (p.phase === "restart") updDialog({ title: "Mise à jour installée", text: "L'application redémarre…", done: true });
  });

  function useContent(c) {
    if (!c || !Array.isArray(c.subjects)) return false;
    window.SUBJECTS = c.subjects.map(normalizeSubject);
    return true;
  }

  /* Cours : version en cache si plus récente que celle livrée, puis vérification en ligne */
  function loadCachedContent() {
    const cached = Store.get("rev:content", null);
    if (cached && cached.version > (window.CONTENT_VERSION || 0)) useContent(cached);
  }

  async function checkRemote() {
    if (!CFG.repo || !CFG.token) return;
    const auth = { Authorization: `Bearer ${CFG.token}`, "X-GitHub-Api-Version": "2022-11-28" };
    const current = Math.max(window.CONTENT_VERSION || 0, (Store.get("rev:content", null) || {}).version || 0);
    try {
      const r = await fetch(`https://api.github.com/repos/${CFG.repo}/contents/content/content.json?ref=${CFG.branch || "main"}&t=${Date.now()}`,
        { cache: "no-store", headers: Object.assign({ Accept: "application/vnd.github.raw+json" }, auth) });
      if (r.ok) {
        const c = await r.json();
        if (c.version > current && useContent(c)) {
          Store.set("rev:content", c);
          refreshView();
          toast("Cours mis à jour");
        }
      }
    } catch (e) { /* hors ligne : on garde la version locale */ }
    try {
      if (!bridge || !bridge.getVersion) return;
      const mine = await bridge.getVersion();
      const r = await fetch(`https://api.github.com/repos/${CFG.repo}/releases/latest`,
        { cache: "no-store", headers: Object.assign({ Accept: "application/vnd.github+json" }, auth) });
      if (!r.ok) return;
      const rel = await r.json();
      const latest = String(rel.tag_name || "").replace(/^v/, "");
      const want = bridge.platform === "darwin" ? "Revisions-Mac.dmg" : "Revisions-Windows.exe";
      const asset = (rel.assets || []).find(a => a.name === want);
      if (latest && asset && newer(latest, mine)) {
        update = { version: latest, url: asset.url, name: asset.name };
        refreshView();
        forceUpdate();
      }
    } catch (e) { /* idem */ }
  }
  /* Rafraîchit l'affichage sans interrompre une révision en cours */
  function refreshView() {
    if (!ctrl) { sidebarFor = null; route(); }
    else if (cur.profile) { renderSidebar(cur.profile); markSidebar(); }
  }
  function newer(a, b) {
    const pa = a.split(".").map(Number), pb = String(b).split(".").map(Number);
    for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
    return false;
  }

  function subjectStats(profile, S) {
    return {
      chapters: U.chaptersOf(S).length,
      missed: Store.get(`rev:${profile.id}:${S.id}:missed`, []).length,
      qcm: Store.get(`rev:${profile.id}:${S.id}:qcm`, null)
    };
  }

  const hello = () => { const h = new Date().getHours(); return h >= 18 || h < 4 ? "Bonsoir" : "Bonjour"; };
  /* ---------- Tableau de bord de l'accueil ---------- */
  const daysLeft = iso => {
    if (!iso) return null;
    const d = new Date(iso + "T00:00:00"), t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 864e5);
  };
  const examTag = n => n == null || n < 0 ? "" : n === 0 ? "Partiel aujourd'hui" : n === 1 ? "Partiel demain" : `Partiel dans ${n} jours`;

  /* Dernière révision interrompue (flashcards ou QCM) */
  function resumeItem(profile) {
    let best = null;
    subjectsOf(profile.id).forEach(S => {
      const f = Store.get(`rev:${profile.id}:${S.id}:fcrun`, null);
      if (f && f.t && !f.done && f.ids && f.ids.length > 1 && (f.i || 0) > 0)
        if (!best || f.t > best.t) best = { t: f.t, S, mode: "flash", ico: "cards", label: `Flashcards · carte ${(f.i || 0) + 1} sur ${f.ids.length}` };
      const q = Store.get(`rev:${profile.id}:${S.id}:qcmrun`, null);
      if (q && q.t && !q.finished && q.deck && q.deck.length)
        if (!best || q.t > best.t) best = { t: q.t, S, mode: "qcm", ico: "checklist", label: `QCM · question ${(q.idx || 0) + 1} sur ${q.deck.length}` };
    });
    return best && Date.now() - best.t < 14 * 864e5 ? best : null;
  }

  function dashboardHTML(profile) {
    const T = Track.totals(profile.id);
    const goal = (prefs.goal || 30) * 60;
    const pct = Math.min(100, Math.round(T.today / goal * 100));
    const streak = Track.streak(profile.id);
    const r = resumeItem(profile);
    const others = PROFILES.filter(p => p.id !== profile.id);
    const feed = [].concat(...PROFILES.map(p => Track.events(p.id).filter(e => e.type === "qcm").map(e => Object.assign({ p }, e))))
      .sort((a, b) => b.t - a.t);
    const nAll = feed.length;
    feed.splice(5);
    const nf = x => (Math.round(x * 10) / 10).toString().replace(".", ",");
    const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
    return `
      <div class="dash">
        <div class="dash-card goal-card">
          <div class="ring" style="--p:${pct}"><span><b>${pct}%</b><small>objectif</small></span></div>
          <div class="hourglass" aria-hidden="true">${hourglassSVG(pct)}</div>
          <div class="goal-txt">
            <small>Aujourd'hui</small>
            <b>${Track.fmt(T.today)} <span>/ ${Track.fmt(goal)}</span></b>
            <span class="streak">${icon("flame")}${streak ? `Série de ${streak} jour${streak > 1 ? "s" : ""}` : "Révise 10 min pour lancer ta série"}</span>
          </div>
        </div>
        ${r ? `<a class="dash-card resume-card" href="#/${profile.id}/${r.S.id}/${r.mode}" style="--sc:${r.S.color}">
          <span class="step-ico">${icon(r.ico)}</span>
          <span><small>Reprendre là où tu t'es arrêté${profile.id === "angele" ? "e" : ""}</small><b>${esc(r.S.title)}</b><em>${esc(r.label)}</em></span>
          ${icon("arrow", "go")}
        </a>` : `<a class="dash-card resume-card" href="#/${profile.id}/assistant">
          <span class="step-ico">${icon("sparkle")}</span>
          <span><small>Une question ?</small><b>Prof Susuzouzou</b><em>Explications, interrogations, méthode</em></span>
          ${icon("arrow", "go")}
        </a>`}
      </div>
      <div class="dash-row">
        ${Plan.todayHTML(profile)}
        <div class="card-box feed-card">
          <div class="card-head"><h3>${icon("award")}Derniers QCM</h3>${window.Sync && Sync.enabled() ? `<span class="sync-dot" title="Synchronisé entre vos appareils"></span>` : ""}
            ${nAll ? `<a class="chip-btn" href="#/${profile.id}/history">Tout afficher${nAll > 5 ? ` <b class="cb-n">${nAll}</b>` : ""}</a>` : ""}</div>
          ${feed.length ? `<div class="feed">${feed.map(e => `
            <div class="feed-item" data-href="#/${profile.id}/history" role="link">
              ${avatar(e.p, "xs")}
              <span><span class="fi-top"><b>${esc(e.p.name)}</b> · ${esc(e.title || "")}</span><small>${ago(e.t)} · ${e.n} questions</small></span>
              <span class="grade-chip ${e.n20 >= 15 ? "ok" : e.n20 >= 10 ? "part" : "ko"}">${nf(e.n20)}<small>/20</small>${U.buseTag(e.n20)}</span>
            </div>`).join("")}</div>` : `<p class="feed-empty">Les QCM terminés par ${others.length ? others.map(p => esc(p.name)).join(" et ") + " et toi" : "toi"} apparaîtront ici${window.Sync && Sync.enabled() ? "" : " (synchronisation à activer dans les Réglages)"}.</p>`}
        </div>
      </div>
      <div class="card-box chart-card">
        <div class="card-head"><h3>${icon("chart")}Temps de révision · 7 jours</h3><a class="chip-btn" href="#/${profile.id}/stats">Détails</a></div>
        ${Stats.profilesChart()}
      </div>`;
  }

  /* Sablier de la maison (thème Poudlard) : les gemmes tombent au fil des minutes révisées */
  function hourglassSVG(p) {
    const f = Math.max(0, Math.min(100, p)) / 100;
    const ty = 12 + 31 * f, by = 78 - 34 * f;
    return `<svg viewBox="0 0 56 86" class="hg"><defs>
      <clipPath id="hg-top"><path d="M10 8 C10 28 26 34 26 43 L30 43 C30 34 46 28 46 8 Z"/></clipPath>
      <clipPath id="hg-bot"><path d="M10 78 C10 58 26 52 26 43 L30 43 C30 52 46 58 46 78 Z"/></clipPath>
      <pattern id="hg-gems" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="2" class="hg-gem"/></pattern></defs>
      <g clip-path="url(#hg-top)"><rect x="0" y="${ty.toFixed(1)}" width="56" height="${(43 - ty).toFixed(1)}" fill="url(#hg-gems)"/></g>
      <g clip-path="url(#hg-bot)"><rect x="0" y="${by.toFixed(1)}" width="56" height="${(78 - by).toFixed(1)}" fill="url(#hg-gems)"/></g>
      ${f < 1 ? `<line x1="28" y1="43" x2="28" y2="${by.toFixed(1)}" class="hg-stream"/>` : ""}
      <path d="M10 8 C10 28 26 34 26 43 C26 52 10 58 10 78 M46 8 C46 28 30 34 30 43 C30 52 46 58 46 78" class="hg-glass"/>
      <rect x="3" y="2" width="50" height="5" rx="1.5" class="hg-cap"/><rect x="3" y="79" width="50" height="5" rx="1.5" class="hg-cap"/>
      <line x1="6" y1="7" x2="6" y2="79" class="hg-post"/><line x1="50" y1="7" x2="50" y2="79" class="hg-post"/></svg>`;
  }

  function renderProfileHome(profile) {
    const subs = subjectsOf(profile.id);
    setTitlebar([{ label: "Accueil" }]);
    if (!subs.length) {
      view().innerHTML = `
        <section class="page">
          <div class="page-head"><div><h1>${hello()} ${esc(profile.name)}</h1><p class="page-sub">Ton espace est prêt.</p></div></div>
          <div class="empty">${icon("stack", "empty-ico")}<h3>Aucune matière pour l'instant</h3><p>Les matières apparaîtront ici dès qu'elles seront ajoutées.</p></div>
          <a class="assist-banner" href="#/${profile.id}/assistant" data-scope="none">
            <span class="step-ico">${icon("sparkle")}</span>
            <span><b>En attendant, Prof Susuzouzou est là</b><small>Méthode de travail, organisation, explications : pose-lui tes questions.</small></span>
            <span class="assist-go">Ouvrir Prof Susuzouzou ${icon("arrow")}</span>
          </a>
        </section>`;
      return;
    }
    const meta = Store.get(`rev:${profile.id}:subjmeta`, {});
    const filter = Store.get(`rev:${profile.id}:homefilter`, "all");
    const STAT = { todo: "Pas fait", doing: "En cours", done: "Fait" };
    const items = subs.map((s, k) => ({ s, k, fav: !!(meta[s.id] || {}).fav, status: (meta[s.id] || {}).status || "todo" }))
      .sort((a, b) => (b.fav - a.fav) || (a.k - b.k));
    const match = (o, v) => v === "all" || (v === "fav" ? o.fav : o.status === v);
    const shown = items.filter(o => match(o, filter));
    const FILTERS = [["all", "Toutes"], ["fav", "Favoris"], ["todo", "Pas fait"], ["doing", "En cours"], ["done", "Fait"]];
    const tile = o => {
      const s = o.s, st = subjectStats(profile, s), empty = isEmpty(s);
      const best = st.qcm && st.qcm.best != null ? st.qcm.best : null;
      return `
      <div class="tile" role="link" tabindex="0" data-href="#/${profile.id}/${s.id}" data-status="${o.status}" style="--sc:${s.color}">
        <div class="tile-top">
          <span class="status-pill ${o.status}">${STAT[o.status]}</span>
          ${examTag(daysLeft((meta[s.id] || {}).exam)) ? `<span class="exam-pill${daysLeft((meta[s.id] || {}).exam) <= 7 ? " soon" : ""}">${icon("calendar")}${examTag(daysLeft((meta[s.id] || {}).exam))}</span>` : ""}
          <button class="star${o.fav ? " on" : ""}" data-fav="${s.id}" title="${o.fav ? "Retirer des favoris" : "Ajouter aux favoris"}">${icon("star")}</button>
        </div>
        <div class="tile-art">${s.iconImg ? subjIcon(s, "tile-icon") : `<span class="subject-badge big">${esc(s.abbr || s.title.charAt(0))}</span>`}</div>
        <div class="tile-title">${esc(s.title)}</div>
        <div class="tile-meta">${empty ? `<span class="tag wait">En attente du cours</span>` :
          `${plural(st.chapters, "chapitre")} · ${plural(s.flash.length, "carte")} · ${plural(s.qcm.length, "question")}`}</div>
        <div class="tile-score">
          <span>${icon("award")}${best != null ? `Meilleur QCM : <b>${best} %</b>` : "QCM pas encore fait"}</span>
          <span>${icon("clock")}<b>${Track.fmt(Track.totals(profile.id).bySubject[s.id] || 0, true)}</b></span>
          ${st.missed ? `<span class="warn">${icon("target")}${st.missed} à revoir</span>` : ""}
        </div>
        <div class="status-seg" role="group" aria-label="Statut">
          ${["todo", "doing", "done"].map(v => `<button data-status-set="${v}" data-id="${s.id}" aria-pressed="${v === o.status}">${STAT[v]}</button>`).join("")}
        </div>
        <kbd class="tile-key">${o.k + 1}</kbd>
      </div>`;
    };
    view().innerHTML = `
      <section class="page">
        <div class="page-head"><div><h1>${hello()} ${esc(profile.name)}${heart(profile)}</h1><p class="page-sub">Choisis une matière pour réviser tes partiels.</p></div></div>
        ${dashboardHTML(profile)}
        <h2 class="section-title">Mes matières</h2>
        <div class="home-filters">
          ${FILTERS.map(([v, l]) => `<button class="filter-chip" data-home-filter="${v}" aria-pressed="${v === filter}">${v === "fav" ? icon("star") : ""}${l}<b>${items.filter(o => match(o, v)).length}</b></button>`).join("")}
        </div>
        <div class="tile-grid">
          ${shown.map(tile).join("")}
          ${!shown.length ? `<div class="tile tile-empty">${icon(filter === "fav" ? "star" : "checklist")}<b>Aucune matière ici</b><small>${filter === "fav" ? "Clique sur l'étoile d'une matière pour l'ajouter à tes favoris." : "Change le statut d'une matière avec les boutons en bas de sa tuile."}</small></div>` : ""}
          ${filter === "all" ? `<div class="tile tile-soon">${icon("stack")}<b>Bientôt d'autres matières</b><small>Tes prochains cours apparaîtront ici.</small></div>` : ""}
        </div>
      </section>`;
  }

  /* Accueil : favoris, statut et filtre des matières */
  function setSubjectMeta(id, patch) {
    const key = `rev:${cur.profile.id}:subjmeta`;
    const meta = Store.get(key, {});
    meta[id] = Object.assign({}, meta[id], patch);
    Store.set(key, meta);
    const y = $("#scroller").scrollTop;
    renderProfileHome(cur.profile);
    $("#scroller").scrollTop = y;
  }

  /* Bandeau de la matière : temps passé, date du partiel, notes */
  function subjectInfoHTML(profile, S) {
    const T = Track.totals(profile.id);
    const meta = (Store.get(`rev:${profile.id}:subjmeta`, {})[S.id]) || {};
    const left = daysLeft(meta.exam);
    const nNotes = window.Notes ? Notes.count(profile.id, S.id) : 0;
    return `
      <div class="subj-info">
        <div class="si-item">${icon("clock")}<span><small>Temps passé sur ce cours</small><b>${Track.fmt(T.bySubject[S.id] || 0)}</b></span></div>
        <div class="si-item">${icon("calendar")}<span><small>Aujourd'hui</small><b>${Track.fmt(T.todayBy[S.id] || 0)}</b></span></div>
        <label class="si-item si-exam${left != null && left >= 0 && left <= 7 ? " soon" : ""}">${icon("target")}<span><small>${left != null && left >= 0 ? esc(examTag(left)) : "Date du partiel"}</small>
          <input type="date" data-exam="${S.id}" value="${esc(meta.exam || "")}"></span></label>
        <a class="si-item si-link" href="#/${profile.id}/notes" data-note-subject="${S.id}">${icon("note")}<span><small>Mes notes</small><b>${nNotes ? plural(nNotes, "note") : "Prendre une note"}</b></span>${icon("right", "go")}</a>
      </div>`;
  }

  function renderSubjectHome(profile, S) {
    const st = subjectStats(profile, S);
    const chapters = U.chaptersOf(S);
    const base = `#/${profile.id}/${S.id}`;
    const empty = isEmpty(S);
    setTitlebar([{ label: S.title }]);
    const best = st.qcm && st.qcm.best != null ? st.qcm.best : null;
    view().innerHTML = `
      <section class="page">
        <div class="page-head">
          ${S.iconImg ? subjIcon(S, "page-icon") : ""}
          <div class="page-head-txt">
            <p class="eyebrow">Matière</p>
            <h1>${esc(S.title)}</h1>
            ${empty ? "" : `<p class="page-sub">${plural(st.chapters, "chapitre")} · ${plural(S.rappels.length, "fiche")} · ${plural(S.flash.length, "flashcard")} · ${plural(S.qcm.length, "question")}</p>`}
          </div>
          ${empty ? `<span class="tag wait big">En attente du cours</span>` : ""}
        </div>

        ${subjectInfoHTML(profile, S)}

        <h2 class="section-title">Par où commencer ?</h2>
        <div class="steps">
          <a class="step" href="${base}/rappels">
            <span class="step-top"><span class="step-n">1</span><span class="step-ico">${icon("book")}</span><kbd>1</kbd></span>
            <b>Lire les fiches de cours</b>
            <small>Le résumé de chaque chapitre : points clés, définitions et ce qu'il faut retenir.</small>
            <span class="step-meta">${plural(S.rappels.length, "fiche")}</span>
          </a>
          <a class="step" href="${base}/flash">
            <span class="step-top"><span class="step-n">2</span><span class="step-ico">${icon("cards")}</span><kbd>2</kbd></span>
            <b>S'entraîner avec les flashcards</b>
            <small>Lis la question, réfléchis, retourne la carte. Celles que tu ne sais pas sont mises de côté pour plus tard.</small>
            <span class="step-meta">${plural(S.flash.length, "carte")}${st.missed ? ` · <em>${st.missed} à revoir</em>` : ""}</span>
          </a>
          <a class="step" href="${base}/qcm">
            <span class="step-top"><span class="step-n">3</span><span class="step-ico">${icon("checklist")}</span><kbd>3</kbd></span>
            <b>S'évaluer avec le QCM</b>
            <small>Des questions tirées au hasard, comme le jour du contrôle, avec une note sur 20 et la correction.</small>
            <span class="step-meta">${best != null ? `Meilleur score : <em>${best} %</em>` : plural(S.qcm.length, "question")}</span>
          </a>
        </div>

        ${empty || !Assistant.available() ? "" : `
        <a class="assist-banner" href="#/${profile.id}/assistant" data-scope="${S.id}">
          <span class="step-ico">${icon("sparkle")}</span>
          <span><b>Une question sur le cours ?</b><small>Prof Susuzouzou t'explique une notion, détaille un calcul ou t'interroge.</small></span>
          <span class="assist-go">Demander à Prof Susuzouzou ${icon("arrow")}</span>
        </a>`}

        ${recentGradesHTML(profile, S)}
        <h2 class="section-title">Réviser un chapitre</h2>
        ${chapters.length ? `
        <div class="list">
          ${chapters.map(c => {
            const r = S.rappels.find(x => x.chap === c);
            const nf = S.flash.filter(x => x[0] === c).length;
            const nq = S.qcm.filter(x => x[0] === c).length;
            return `<div class="list-row chapter-row">
              <span class="ch-name">${esc(c)}</span>
              <span class="ch-title">${r ? U.marks(esc(r.titre)) : ""}</span>
              <span class="ch-actions">
                ${r ? `<a class="chip-btn" href="${base}/rappels" data-chap="${esc(c)}" title="Lire la fiche">${icon("book")}Fiche</a>` : ""}
                ${nf ? `<a class="chip-btn" href="${base}/flash" data-chap="${esc(c)}" title="Flashcards du chapitre">${icon("cards")}${nf}</a>` : ""}
                ${nq ? `<a class="chip-btn" href="${base}/qcm" data-chap="${esc(c)}" title="QCM du chapitre">${icon("checklist")}${nq}</a>` : ""}
              </span>
            </div>`;
          }).join("")}
        </div>` : `
        <div class="empty slim">${icon("doc", "empty-ico")}<h3>Le cours n'a pas encore été ajouté</h3>
          <p>Les chapitres, flashcards, fiches de rappel et questions de QCM apparaîtront ici.</p></div>`}
      </section>`;
  }

  /* Matière : dernières notes de QCM + bouton pour planifier une séance */
  function recentGradesHTML(profile, S) {
    const h = Store.get(`rev:${profile.id}:${S.id}:qcmhist`, []).slice(-6).reverse();
    const nf = x => (Math.round(x * 10) / 10).toString().replace(".", ",");
    return `<div class="subj-actions">
      <div class="sa-grades">${h.length ? `<span class="sa-lbl">${icon("award")}Derniers QCM</span>${h.map(x => `<span class="grade-chip ${x.n20 >= 15 ? "ok" : x.n20 >= 10 ? "part" : "ko"}" title="${new Date(x.t).toLocaleDateString("fr-FR")}">${nf(x.n20)}${U.buseTag(x.n20)}</span>`).join("")}
        <a class="chip-btn" href="#/${profile.id}/history">Historique</a>` : `<span class="sa-lbl">${icon("award")}Pas encore de QCM terminé</span>`}</div>
      <button class="btn" data-plan-subject="${S.id}">${icon("calendar")}Planifier une séance</button>
    </div>`;
  }
  function renderMode(profile, S, mode) {
    const C = { qcm: Qcm, rappels: Rappels, assistant: Assistant, notes: Notes, calendar: Plan, history: QcmHistory }[mode] || Flashcards;
    ctrl = C;
    setTitlebar(S ? [{ label: S.title, href: `#/${profile.id}/${S.id}` }, { label: MODES[mode] }] : [{ label: MODES[mode] }]);
    C.mount(view(), { profile, subject: S });
    if (pendingChapter) {
      const sel = $(".chap-select", view());
      if (sel && Array.from(sel.options).some(o => o.value === pendingChapter)) {
        sel.value = pendingChapter;
        sel.dispatchEvent(new Event("change"));
      }
      pendingChapter = null;
    }
  }

  /* ---------------- Tutoriel ---------------- */
  /* Version du tutoriel : l'augmenter le rouvre une fois pour montrer les nouveautés */
  const TUTO_VERSION = 4;
  const TUTO = [
    { ico: "stack", title: "Bienvenue dans Révisions",
      text: "L'application t'aide à préparer tes partiels, matière par matière. Ce petit tour dure une minute et te montre tout ce qu'il faut savoir." },
    { ico: "grid", title: "Ton accueil en tuiles",
      text: "Chaque matière a sa tuile. Clique dessus pour l'ouvrir et commencer à réviser.",
      tips: ["L'étoile met une matière en favori : elle passe en premier", "En bas de la tuile, indique où tu en es : Pas fait, En cours ou Fait", "Les filtres en haut n'affichent que tes favoris ou un statut"] },
    { ico: "book", title: "1. Lis les fiches de cours",
      text: "Chaque chapitre a sa fiche : un résumé, les points clés, les définitions et ce qu'il faut retenir. C'est le point de départ.",
      tips: ["Choisis un chapitre en haut de la page", "Un bouton t'emmène ensuite vers les flashcards de ce chapitre"] },
    { ico: "cards", title: "2. Entraîne-toi avec les flashcards",
      text: "Lis la question, cherche la réponse dans ta tête, puis retourne la carte. Dis honnêtement si tu savais.",
      tips: ["« Je ne savais pas » : la carte est gardée dans « À revoir »", "À la fin du paquet, tu peux revoir seulement les cartes ratées"] },
    { ico: "checklist", title: "3. Évalue-toi avec le QCM",
      text: "Une évaluation tire des questions au hasard, comme le jour du contrôle. Coche une ou plusieurs réponses, puis valide.",
      tips: ["+1 si tout est juste, +½ si c'est incomplet, 0 en cas d'erreur", "À la fin : ta note sur 20, un petit message et la correction de chaque question", "Toutes les 10 questions, un mot d'encouragement apparaît (désactivable)"] },
    { ico: "sparkle", title: "Prof Susuzouzou",
      text: "Ton prof particulier répond à tes questions à partir de ton cours. Il t'explique, il t'interroge et il te donne des méthodes. Toutes tes conversations sont gardées, comme dans une messagerie.",
      tips: ["« Nouvelle conversation » n'efface rien : les anciennes restent dans la liste à gauche", "Les boutons « Demander à Prof Susuzouzou » des flashcards et du QCM l'ouvrent directement ; « Revenir où j'en étais » te ramène à ta carte", "Il a besoin d'Internet ; une réponse peut prendre quelques secondes"] },
    { ico: "chart", title: "Ton temps et tes progrès",
      text: "Le temps de révision est compté tout seul quand tu travailles une matière. Ton accueil montre ton objectif du jour, ta série de jours et un graphique de chaque profil.",
      tips: ["« Statistiques » : temps par cours, total, notes de QCM", "Indique la date de ton partiel sur la page d'une matière : un compte à rebours s'affiche", "« Reprendre » te ramène à la carte ou à la question où tu t'étais arrêté"] },
    { ico: "note", title: "Notes et pauses",
      text: "Dans « Notes », écris tes idées, questions et points à revoir ; tout est enregistré automatiquement. Après une heure de révision, un petit rappel te propose une pause de 5 à 10 minutes.",
      tips: ["Une note peut être rattachée à une matière", "Le rappel de pause se règle dans Réglages › Notifications", "Tout est sauvegardé sur ton ordinateur : rien n'est perdu en fermant l'application"] },
    { ico: "calendar", title: "Ton calendrier de révision",
      text: "« Organiser mon programme » répartit tes séances jusqu'à tes partiels, matière par matière. Tout se modifie : clique sur une séance, glisse-la sur un autre jour, coche-la quand c'est fait.",
      tips: ["Une séance se coche toute seule quand tu termines le QCM ou les flashcards prévus", "« Tous les profils » affiche aussi le calendrier des autres", "« Exporter » l'ajoute à l'agenda de ton téléphone"] },
    { ico: "users", title: "Notifications et notes partagées",
      text: "La cloche en haut à droite rassemble les QCM des autres profils et les invitations. Dans « Notes », le bouton Partager invite un autre profil : une fois accepté, vous écrivez dans la même note, en direct.",
      tips: ["Une pastille verte indique qu'une personne est en ligne", "Ctrl + K : recherche une page, un chapitre, une question ou une note", "« Tout afficher » sur l'accueil : l'historique complet des QCM"] },
    { ico: "sliders", title: "Quelques astuces",
      text: "Tout se retrouve dans la barre de gauche : l'Assistant, tes matières, puis Fiches, Flashcards et QCM.",
      tips: ["Réglages : thème clair ou sombre, taille du texte, encouragements…", "Touche ? : les raccourcis clavier (Espace, flèches, Entrée)", "Tes cours et l'application se mettent à jour tout seuls", "Ce tutoriel reste disponible dans la barre de gauche"] }
  ];
  let tutoStep = 0;

  function renderTuto() {
    const s = TUTO[tutoStep], last = tutoStep === TUTO.length - 1;
    $("#tuto .dialog").innerHTML = `
      <div class="tuto-art">${icon(s.ico)}</div>
      <div class="tuto-body">
        <h2>${esc(s.title)}</h2>
        <p>${esc(s.text)}</p>
        ${s.tips ? `<ul class="tuto-tips">${s.tips.map(t => `<li>${icon("check")}<span>${esc(t)}</span></li>`).join("")}</ul>` : ""}
      </div>
      <div class="tuto-dots">${TUTO.map((_, i) => `<span class="${i === tutoStep ? "on" : ""}"></span>`).join("")}</div>
      <div class="dialog-foot">
        ${last ? "" : `<button class="btn subtle" data-app="tuto-close">Passer</button>`}
        <span class="spacer"></span>
        ${tutoStep ? `<button class="btn" data-app="tuto-prev">Précédent</button>` : ""}
        <button class="btn primary" data-app="tuto-next">${last ? "C'est parti !" : "Suivant"}${last ? "" : icon("arrow")}</button>
      </div>`;
  }
  function openTuto() { tutoStep = 0; renderTuto(); $("#tuto").hidden = false; }
  function closeTuto() {
    $("#tuto").hidden = true;
    if (cur.profile) Store.set(`rev:${cur.profile.id}:tuto`, TUTO_VERSION);
  }
  function tutoMove(d) {
    if (tutoStep + d >= TUTO.length) { closeTuto(); return; }
    tutoStep = Math.max(0, tutoStep + d); renderTuto();
  }

  /* ---------------- Routeur ---------------- */
  /* ---------- Mise à jour obligatoire (profil d'Angèle) ----------
     Dès qu'une nouvelle version existe, une fenêtre sans bouton « fermer » la propose ;
     en cas d'échec (pas de connexion), « Fermer » permet quand même de réviser. */
  const FORCE_UPDATE = ["angele"];
  function forceUpdate() {
    if (!update || downloading || !cur.profile || !FORCE_UPDATE.includes(cur.profile.id) || !bridge || !bridge.downloadUpdate) return;
    const d = $("#upd");
    if (!d.hidden) return;
    updDialog({ title: `Nouvelle version ${update.version}`, text: "Une mise à jour est prête. Elle s'installe toute seule, puis l'application se rouvre.", done: true, ico: "download" });
    d.querySelector(".dialog").insertAdjacentHTML("beforeend",
      `<div class="dialog-foot"><span class="spacer"></span><button class="btn primary" data-app="update">${icon("download")}Mettre à jour</button></div>`);
  }

  /* ---------- Présentation des deux thèmes (Angèle, à lire jusqu'au bout) ----------
     Mémorisée sur chaque appareil (pas synchronisée) : un test sur un autre ordinateur ne la marque
     pas comme vue chez Angèle, et elle la voit sur son Mac comme sur son iPhone. */
  const INTRO_KEY = "rev-local:angele:themes-intro-2";
  const introSeen = () => { try { return !!localStorage.getItem(INTRO_KEY); } catch (e) { return false; } };
  function themesIntro(profile, tries = 0) {
    if (document.getElementById("themes-intro") || introSeen()) return;
    if (!$("#tuto").hidden || !$("#upd").hidden || update) {            // d'abord le tutoriel ou la mise à jour
      if (tries < 40) setTimeout(() => themesIntro(profile, tries + 1), 1500);
      return;
    }
    const img = f => `assets/${f}`;
    const list = items => `<ul class="ti-list">${items.map((t, k) => `<li style="--d:${0.35 + k * 0.12}s">${t}</li>`).join("")}</ul>`;
    const SLIDES = [
      `<div class="ti-hero"><div class="ti-ken"><img src="${img("intro-domaine.jpg")}" alt=""></div><div class="ti-ken alt"><img src="${img("intro-poudlard.jpg")}" alt=""></div></div>
       <p class="ti-eyebrow">Nouveauté</p><h2>Deux nouveaux thèmes</h2><p class="ti-sub">Pour réviser dans l'univers de Poudlard.</p>`,
      `<div class="ti-pic ti-ken"><img src="${img("intro-domaine.jpg")}" alt=""></div>
       <p class="ti-eyebrow">Thème 1 sur 2</p><h2>Domaine de Poudlard</h2><p class="ti-sub">Un décor vivant derrière tes révisions.</p>
       ${list(["Château, lac et ciel étoilé animés", "Poudlard Express, chouette, phénix et Vif d'or", "Un sortilège apparaît quand tu cliques dans le ciel"])}`,
      `<div class="ti-pic ti-ken alt"><img src="${img("intro-poudlard.jpg")}" alt=""></div>
       <p class="ti-eyebrow">Thème 2 sur 2</p><h2>Poudlard</h2><p class="ti-sub">Sobre et élégant, pensé pour la concentration.</p>
       ${list(["La Carte du Maraudeur, avec ton nom qui s'y promène", "Ta maison, ton sablier et tes notes en B.U.S.E.", "Des fiches de cours en mode Parchemin"])}`,
      `<p class="ti-eyebrow ti-top">À toi de choisir</p><h2>Quel thème veux-tu essayer ?</h2><p class="ti-sub">Tu pourras en changer à tout moment dans Réglages › Apparence.</p>
       <div class="ti-choice">
         <button class="ti-pick" data-ti-theme="magic" style="--d:.3s"><span class="ti-pick-img"><img src="${img("intro-domaine.jpg")}" alt=""></span><span class="ti-pick-name">Domaine de Poudlard</span><span class="ti-pick-sub">Château animé</span></button>
         <button class="ti-pick" data-ti-theme="poudlard" style="--d:.42s"><span class="ti-pick-img"><img src="${img("intro-poudlard.jpg")}" alt=""></span><span class="ti-pick-name">Poudlard</span><span class="ti-pick-sub">Carte du Maraudeur</span></button>
       </div>
       <button class="btn subtle ti-keep" data-ti-theme="">Garder mon thème actuel</button>
       <p class="ti-sign"><span>De la part de ton amoureux</span></p>`
    ];
    const m = document.createElement("div");
    m.id = "themes-intro";
    m.className = "ti-modal";
    m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "Nouveaux thèmes");
    m.innerHTML = `<div class="ti-glow"></div><div class="ti-card"><div class="ti-slide"></div>
      <div class="ti-foot"><span class="ti-count"></span><span class="ti-dots">${SLIDES.map(() => "<i><b></b></i>").join("")}</span>
      <button class="btn ti-prev">Précédent</button><button class="btn primary ti-next"><span>Suivant</span></button></div></div>`;
    document.body.appendChild(m);
    let i = 0, timer = 0, dir = 1;
    const show = () => {
      const box = m.querySelector(".ti-slide");
      box.innerHTML = SLIDES[i];
      box.classList.remove("ti-in", "ti-back"); void box.offsetWidth; box.classList.add(dir > 0 ? "ti-in" : "ti-back");
      m.querySelectorAll(".ti-dots i").forEach((d, k) => { d.classList.toggle("done", k < i); d.classList.toggle("on", k === i); });
      m.querySelector(".ti-count").textContent = `${i + 1} / ${SLIDES.length}`;
      const last = i === SLIDES.length - 1, next = m.querySelector(".ti-next");
      m.querySelector(".ti-prev").hidden = i === 0;
      next.hidden = last;
      /* chaque écran reste au moins 3 secondes avant de pouvoir continuer (la barre du point actif se remplit) */
      next.disabled = true;
      clearTimeout(timer);
      timer = setTimeout(() => { next.disabled = false; }, 3000);
      m.querySelectorAll(".ti-pick, .ti-keep").forEach(b => { b.disabled = true; });
      if (last) setTimeout(() => m.querySelectorAll(".ti-pick, .ti-keep").forEach(b => { b.disabled = false; }), 2500);
    };
    m.addEventListener("click", e => {
      const nx = e.target.closest(".ti-next");
      if (nx && !nx.disabled && i < SLIDES.length - 1) { i++; dir = 1; show(); return; }
      if (e.target.closest(".ti-prev") && i > 0) { i--; dir = -1; show(); return; }
      const pick = e.target.closest("[data-ti-theme]");
      if (pick && !pick.disabled) {
        try { localStorage.setItem(INTRO_KEY, String(Date.now())); } catch (err) { /* stockage indisponible */ }
        if (pick.dataset.tiTheme) { prefs.theme = pick.dataset.tiTheme; savePrefs(); applyPrefs(); refreshView(); }
        m.classList.add("ti-out");
        setTimeout(() => m.remove(), 450);
      }
    });
    /* impossible de fermer avec Échap ou un raccourci tant que ce n'est pas fini */
    m.addEventListener("keydown", e => { if (e.key !== "Tab") { e.stopPropagation(); if (e.key === "Escape") e.preventDefault(); } }, true);
    document.addEventListener("keydown", function block(e) {
      if (!document.getElementById("themes-intro")) { document.removeEventListener("keydown", block, true); return; }
      if (e.key !== "Tab" && !m.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    show();
    setTimeout(() => { const b = m.querySelector(".ti-next"); if (b) b.focus(); }, 50);
  }

  function route() {
    if (ctrl) { ctrl.unmount(); ctrl = null; }
    openSettings(false); toggleHelp(false);
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const profile = profileById(parts[0]);
    const prevProfile = cur.profile && cur.profile.id;
    cur = { profile: profile || null, subject: null, mode: null };

    if (!profile) {
      Track.setContext(null, null, null);
      if (window.Sync) Sync.setActive(null);
      loadPrefs(null); prefs.theme = Store.get("rev:launch:theme", "auto"); applyPrefs(); renderProfiles();
      document.title = "Révisions";
      $("#scroller").scrollTop = 0;
      return;
    }
    if (prevProfile !== profile.id) loadPrefs(profile.id);
    $("#app").classList.remove("no-sidebar");
    if (sidebarFor !== profile.id) renderSidebar(profile);

    const page = PAGES.includes(parts[1]) ? parts[1] : null;
    const general = page === "assistant";
    const S = page ? null : subjectsOf(profile.id).find(s => s.id === parts[1]);
    cur.subject = S || null;
    if (S && parts[2] === "assistant") { pendingScope = S.id; location.replace(`#/${profile.id}/assistant`); return; }
    cur.mode = page || (S && ["flash", "rappels", "qcm"].includes(parts[2]) ? parts[2] : null);
    applyPrefs(); markSidebar();
    Track.setContext(profile.id, S ? S.id : null, cur.mode);
    if (window.Sync) Sync.setActive(profile.id);
    updateToday();

    const seen = Store.get(`rev:${profile.id}:tuto`, 0);
    if ((seen === true ? 1 : +seen || 0) < TUTO_VERSION && $("#tuto").hidden) setTimeout(openTuto, 350);
    if (FORCE_UPDATE.includes(profile.id)) setTimeout(forceUpdate, 400);
    if (profile.id === "angele" && !introSeen()) setTimeout(() => themesIntro(profile), 700);

    if (page === "stats") { setTitlebar([{ label: "Statistiques" }]); Stats.render(view(), profile); document.title = `Statistiques · ${profile.name}`; }
    else if (page) { renderMode(profile, null, page); document.title = `${MODES[page]} · ${profile.name}`; }
    else if (!S) { renderProfileHome(profile); document.title = `Révisions · ${profile.name}`; }
    else if (!cur.mode) { renderSubjectHome(profile, S); document.title = `${S.title} · Révisions`; }
    else { renderMode(profile, S, cur.mode); document.title = `${S.title} · ${MODES[cur.mode]}`; }
    $("#scroller").scrollTop = 0;
    U.replay(view(), "view-in");
    unreadTitle();
    if (window.Plan) Plan.tick();
  }

  /* ---------------- Clavier ---------------- */
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    if (!$("#tuto").hidden) {
      if (e.key === "Escape") closeTuto();
      else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); tutoMove(1); }
      else if (e.key === "ArrowLeft") tutoMove(-1);
      return;
    }
    if (e.key === "Escape") { toggleHelp(false); openSettings(false); return; }
    if (e.key === "?" || e.key === "h" || e.key === "H") { e.preventDefault(); toggleHelp(); return; }
    if (!$("#help").hidden || !$("#settings").hidden) return;
    if (!prefs.kbd) return;

    if (e.key === "Enter" && e.target.matches && e.target.matches(".tile[data-href]")) { location.hash = e.target.dataset.href; return; }
    if (ctrl) { if (ctrl.onKey(e)) e.preventDefault(); return; }

    const n = e.key >= "1" && e.key <= "9" ? +e.key : 0;
    if (!n) return;
    if (!cur.profile) { const p = PROFILES[n - 1]; if (p) location.hash = `#/${p.id}`; }
    else if (!cur.subject) { const s = subjectsOf(cur.profile.id)[n - 1]; if (s) location.hash = `#/${cur.profile.id}/${s.id}`; }
    else if (n >= 1 && n <= 3) location.hash = `#/${cur.profile.id}/${cur.subject.id}/${["rappels", "flash", "qcm"][n - 1]}`;
  }

  /* ---------------- Démarrage ---------------- */
  function init() {
    $("#settings-x").innerHTML = icon("x");
    document.addEventListener("click", e => {
      const a = e.target.closest("[data-app]");
      if (a) {
        const act = a.dataset.app;
        if (act === "help") { openSettings(false); toggleHelp(true); }
        else if (act === "inbox") Social.openInbox(a);
        else if (act === "palette") Palette.open();
        else if (act === "data-export") exportData();
        else if (act === "data-import") importData();
        else if (act === "help-close") toggleHelp(false);
        else if (act === "settings") openSettings(true);
        else if (act === "settings-close") openSettings(false);
        else if (act === "settings-reset") resetPrefs();
        else if (act === "update") installUpdate();
        else if (act === "upd-close") $("#upd").hidden = true;
        else if (act === "data-folder") { if (Store.openFolder) Store.openFolder(); }
        else if (act === "test-break") { openSettings(false); Track.showBreak(); }
        else if (act === "iphone-copy") { const l = iphoneLink(); if (l && navigator.clipboard) navigator.clipboard.writeText(l).then(() => toast("Lien copié")); }
        else if (act === "sync-now") { if (window.Sync) { Sync.soon(true); toast("Synchronisation lancée"); } }
        else if (act === "tuto") { openSettings(false); openTuto(); }
        else if (act === "tuto-close") closeTuto();
        else if (act === "tuto-next") tutoMove(1);
        else if (act === "tuto-prev") tutoMove(-1);
        return;
      }
      const ps = e.target.closest("[data-plan-subject]");
      if (ps && cur.profile) { Plan.planNew(cur.profile.id, { sid: ps.dataset.planSubject, kind: "flash" }); return; }
      const fi = e.target.closest(".feed-item[data-href]");
      if (fi) { location.hash = fi.dataset.href; return; }
      const lt = e.target.closest("[data-launch-theme]");
      if (lt) { setLaunchTheme(lt.dataset.launchTheme); return; }
      const fav = e.target.closest("[data-fav]");
      if (fav && cur.profile) { const m = Store.get(`rev:${cur.profile.id}:subjmeta`, {}); setSubjectMeta(fav.dataset.fav, { fav: !(m[fav.dataset.fav] || {}).fav }); return; }
      const ss = e.target.closest("[data-status-set]");
      if (ss && cur.profile) { setSubjectMeta(ss.dataset.id, { status: ss.dataset.statusSet }); return; }
      const hf = e.target.closest("[data-home-filter]");
      if (hf && cur.profile) { Store.set(`rev:${cur.profile.id}:homefilter`, hf.dataset.homeFilter); renderProfileHome(cur.profile); return; }
      const tl = e.target.closest(".tile[data-href]");
      if (tl) { location.hash = tl.dataset.href; return; }
      const sc = e.target.closest("a[data-scope]");
      if (sc) pendingScope = sc.dataset.scope;
      const ch = e.target.closest("a[data-chap]");
      if (ch) pendingChapter = ch.dataset.chap;
      const ns = e.target.closest("a[data-note-subject]");
      if (ns) pendingNoteSubject = ns.dataset.noteSubject;
    });
    document.addEventListener("change", e => {
      const ex = e.target.closest("input[data-exam]");
      if (ex && cur.profile) {
        const key = `rev:${cur.profile.id}:subjmeta`, meta = Store.get(key, {});
        meta[ex.dataset.exam] = Object.assign({}, meta[ex.dataset.exam], { exam: ex.value || null });
        Store.set(key, meta);
        toast(ex.value ? "Date du partiel enregistrée" : "Date du partiel effacée");
        if (cur.subject && !cur.mode) { const y = $("#scroller").scrollTop; renderSubjectHome(cur.profile, cur.subject); $("#scroller").scrollTop = y; }
      }
    });
    ["#settings", "#help"].forEach(id => $(id).addEventListener("mousedown", e => {
      if (e.target === $(id)) { $(id).hidden = true; }
    }));
    $("#tuto").addEventListener("mousedown", e => { if (e.target.id === "tuto") closeTuto(); });
    $$("[data-ico]").forEach(el => { el.outerHTML = icon(el.dataset.ico); });
    $("#settings").addEventListener("click", onPrefClick);
    if (bridge && bridge.getVersion) bridge.getVersion().then(v => { $("#prefs-ver").textContent = "Version " + v; $("#about-ver").textContent = "Version " + v; });
    $("#settings").addEventListener("input", onPrefInput);
    $("#settings").addEventListener("change", onPrefInput);
    document.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", route);
    window.addEventListener("offline", () => toast("Hors ligne : tout reste enregistré et sera synchronisé au retour d'Internet"));
    window.addEventListener("online", () => toast("De retour en ligne"));
    mq.addEventListener("change", () => { if (prefs.theme === "auto") applyPrefs(); });
    loadCachedContent();
    renderIphone();
    Track.init();
    Track.onTick(updateToday);
    if (window.Sync) {
      Sync.onUpdate(u => {
        if (u.kind === "event" && u.ev.type === "qcm") {
          /* rangé dans les notifications ; bulle seulement si c'est arrivé pendant que l'app est ouverte */
          const p = profileById(u.pid);
          const fresh = Social.qcmItem(u.pid, u.ev);
          if (fresh && p && prefs.remoteNotif && (!cur.profile || cur.profile.id !== u.pid))
            notice({ avatar: avatar(p, "sm"), title: `${p.name} a terminé un QCM : ${String(u.ev.n20).replace(".", ",")} / 20`, text: `${u.ev.title || ""} · ${u.ev.n} questions` });
        }
        if (u.kind === "data" && u.keys && u.keys.some(k => /:snote:|:sresp$/.test(k))) { Social.scan(popup); refreshTitlebar(); }
        if (u.kind === "data" || u.kind === "event" || u.kind === "remote") {
          if (cur.profile && u.pid === cur.profile.id && u.keys && u.keys.some(k => k.endsWith(":prefs"))) { loadPrefs(cur.profile.id); applyPrefs(); }
          if (ctrl && ctrl.remote) ctrl.remote(u.pid, u.keys || []);
          else if (!ctrl) refreshView();
          Social.refreshPeople();
        }
        const st = document.getElementById("sync-state");
        if (st) st.textContent = syncText();
      });
      Sync.init();
    }
    /* Notifications déjà reçues : rangées sans bulle */
    PROFILES.forEach(p => Track.events(p.id).filter(e => e.type === "qcm" && Date.now() - e.t < 14 * 864e5).forEach(e => Social.qcmItem(p.id, e)));
    Social.scan(null);
    Social.setNav((href, open) => {
      if (open) pendingSharedNote = open;
      if (href) { if (location.hash === href && ctrl === Notes) { ctrl.unmount(); route(); } else location.hash = href; }
      else if (ctrl && ctrl.remote) ctrl.remote(cur.profile && cur.profile.id, [":sresp"]);
      refreshTitlebar();
    });
    route();
    checkRemote();
    /* Fin du chargement : on laisse l'animation se jouer au moins ~1,4 s */
    const splash = $("#splash");
    if (splash) {
      const wait = Math.max(0, 1400 - performance.now());
      setTimeout(() => {
        splash.classList.add("hide");
        setTimeout(() => splash.remove(), 600);
      }, wait);
    }
  }

  function setPref(k, v) { prefs[k] = v; savePrefs(); }
  function studyChapter(mode, chap) {
    if (!cur.profile || !cur.subject) return;
    pendingChapter = chap;
    location.hash = `#/${cur.profile.id}/${cur.subject.id}/${mode}`;
  }

  let pendingPrompt = null, pendingScope = null, pendingOpts = null, pendingNoteSubject = null, pendingSharedNote = null;
  function takePendingSharedNote() { const o = pendingSharedNote; pendingSharedNote = null; return o; }
  /* Bulle pour une notification (invitation, réponse…) */
  function popup(o) {
    const p = profileById(o.from);
    notice({ avatar: p ? avatar(p, "sm") : null, title: o.title, text: o.text, onClick: () => { const b = document.querySelector(".tb-bell"); if (b) Social.openInbox(b); } });
  }
  function askAssistant(text, scope, opts) {
    if (!cur.profile) return;
    pendingPrompt = text || null;
    pendingScope = scope || (cur.subject && cur.subject.id) || null;
    pendingOpts = opts || null;
    location.hash = `#/${cur.profile.id}/assistant`;
  }
  function takePendingPrompt() { const p = pendingPrompt; pendingPrompt = null; return p; }
  function takePendingScope() { const s = pendingScope; pendingScope = null; return s; }
  function takePendingOpts() { const o = pendingOpts; pendingOpts = null; return o; }
  function takePendingNoteSubject() { const o = pendingNoteSubject; pendingNoteSubject = null; return o; }

  /* Temps du jour dans la barre latérale */
  function updateToday() {
    const el = document.getElementById("sb-today");
    if (el && cur.profile) { const t = Track.totals(cur.profile.id).today; el.textContent = t >= 60 ? Track.fmt(t, true) : ""; }
  }

  /* Notification en haut à droite (activité des autres profils) */
  function notice(o) {
    const box = $("#notices");
    if (!box) return;
    const n = document.createElement("div");
    n.className = "notice";
    n.innerHTML = `${o.avatar || `<span class="notice-ico">${icon(o.ico || "bell")}</span>`}
      <div class="notice-body"><b>${esc(o.title)}</b><small>${esc(o.text || "")}</small></div>
      <button class="icon-btn" title="Fermer">${icon("x")}</button>`;
    n.querySelector("button").onclick = e => { e.stopPropagation(); n.remove(); };
    n.addEventListener("click", () => { n.remove(); if (o.onClick) o.onClick(); else { const b = document.querySelector(".tb-bell"); if (b) Social.openInbox(b); } });
    /* au plus 3 bulles à la fois */
    while (box.children.length >= 3) box.firstElementChild.remove();
    box.appendChild(n);
    requestAnimationFrame(() => n.classList.add("show"));
    setTimeout(() => { n.classList.remove("show"); setTimeout(() => n.remove(), 400); }, 9000);
    /* Fenêtre en arrière-plan : notification du système (Windows / Mac) */
    if (prefs.sysNotif && !window.MOBILE && window.Notification && (document.hidden || !document.hasFocus())) {
      try {
        const sn = new Notification(o.title, { body: o.text || "", icon: "assets/icon.png", silent: false });
        sn.onclick = () => { window.focus(); if (bridge && bridge.focus) bridge.focus(); if (o.onClick) o.onClick(); };
      } catch (e) { /* notifications indisponibles */ }
    }
    unreadTitle();
  }
  /* Nombre de notifications non lues dans le titre de la fenêtre */
  function unreadTitle() {
    const b = document.getElementById("tb-bell-n");
    const n = b && !b.hidden ? b.textContent : "";
    document.title = document.title.replace(/^\(\S+\) /, "");
    if (n) document.title = `(${n}) ${document.title}`;
    if (bridge && bridge.attention) bridge.attention(n ? parseInt(n, 10) || 10 : 0);
  }
  /* Copie de toutes les données (fichier .json) */
  function exportData() {
    const out = { app: "Révisions", version: 1, date: new Date().toISOString(), data: {} };
    Store.keys("rev:").filter(k => !/^rev:(content|sync:|device|inbox)/.test(k)).forEach(k => { out.data[k] = Store.get(k, null); });
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `Revisions-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast("Copie de tes données enregistrée");
  }
  function importData() {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      f.text().then(async t => {
        let o; try { o = JSON.parse(t); } catch (e) { toast("Ce fichier n'est pas une copie de Révisions"); return; }
        if (!o || o.app !== "Révisions" || !o.data) { toast("Ce fichier n'est pas une copie de Révisions"); return; }
        const n = Object.keys(o.data).length;
        if (!await ask(`${n} données de la copie du ${new Date(o.date).toLocaleDateString("fr-FR")} vont remplacer celles d'aujourd'hui.`, { title: "Reprendre cette copie ?", ok: "Reprendre", danger: true })) return;
        Object.keys(o.data).forEach(k => { if (k.startsWith("rev:")) Store.set(k, o.data[k]); });
        toast("Copie reprise");
        sidebarFor = null; if (ctrl) { ctrl.unmount(); ctrl = null; } route();
      });
    };
    inp.click();
  }
  /* Ouvre une matière / un mode / un chapitre (depuis un rappel du calendrier) */
  function studyChapterAt(pid, sid, mode, chap) {
    pendingChapter = chap || null;
    const h = `#/${pid}/${sid}/${mode}`;
    if (location.hash === h) route(); else location.hash = h;
  }

  return { init, current: () => cur.profile && cur.profile.id, studyChapterAt, unreadTitle, prefs: () => prefs, setPref, toast, ask, notice, studyChapter, askAssistant, takePendingPrompt, takePendingScope, takePendingOpts, takePendingNoteSubject, takePendingSharedNote, refreshTitlebar };
})();

/* Sur téléphone, l'application démarre une fois activée et les cours reçus (mobile-boot.js) */
document.addEventListener("DOMContentLoaded", () => { if (!window.MOBILE || window.MOBILE.ready) App.init(); });
