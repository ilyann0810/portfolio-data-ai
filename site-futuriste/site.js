(() => {
  const $ = (id) => document.getElementById(id);
  const texte = (t) => String(t ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
    // Espaces insécables à la française : pas de « : » seul en début de ligne
    .replace(/ (?=[:;?!»%€])/g, "\u00a0").replace(/« /g, "«\u00a0");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const pause = (ms) => new Promise((r) => setTimeout(r, calme.matches ? 0 : ms));
  const { campus, projets, resultats, equipe, etapes, email } = CONTENU;

  const nomEtage = (n) => (+n === 0 ? "Rez-de-chaussée" : +n === 1 ? "1er étage" : `${n}e étage`);
  const batiment = (id) => campus.batiments.find((b) => b.id === id);
  const ouvert = (b) => Object.keys(b.etages || {}).length > 0;

  // Où se trouve l'équipe qui possède le site
  let adresse = { bat: campus.batiments[0].id, etage: 0, poste: 0 };
  campus.batiments.forEach((b) => Object.entries(b.etages || {}).forEach(([n, e]) =>
    (e.equipes || []).forEach((q, i) => { if (q.site) adresse = { bat: b.id, etage: +n, poste: i }; })));

  let vue = { vue: "logo" }, scene = null, reperes = [];

  /* ---------- Contenu ---------- */

  const exemple = (x) => (x.exemple ? '<span class="exemple">Exemple</span>' : "");
  $("brouillon").hidden = ![...projets, ...equipe, ...resultats.lignes, resultats.total].some((x) => x.exemple);

  const icone = (p) => `<span class="icone" style="--vitre:${texte(p.couleur)}"><span>${dessinerMotif(p)}</span></span>`;
  // La première tuile est grande, et deux autres s'élargissent si besoin pour finir la dernière rangée
  const manque = (4 - ((projets.length + 4) % 4)) % 4;
  const larges = [5, 3, 1].slice(0, manque);
  $("tuiles").innerHTML = projets.map((p, i) => `
    <li class="tuile${i === 0 ? " grande" : larges.includes(i) ? " large" : ""}" data-metier="${texte(p.metier)}">
      <a href="#projet/${texte(p.id)}">
        ${icone(p)}
        <span class="tuile-nom">${texte(p.nom)}</span>
        <span class="tuile-resume">${texte(p.resume)}</span>
        <span class="tuile-pied">${texte(p.statut)} ${exemple(p)}</span>
      </a>
    </li>`).join("") + `
    <li class="tuile libre">
      <a href="#proposer">
        <span class="tuile-nom">Et votre sujet ?</span>
        <span class="tuile-resume">Décrivez-nous un problème, nous regardons ce que les données peuvent apporter.</span>
      </a>
    </li>`;

  // La lueur suit la souris sur toutes les tuiles proches, la tuile visée s'incline
  {
    const tuiles = [...document.querySelectorAll(".tuile")];
    let dernier = null, prevu = 0;
    const eclairer = () => {
      prevu = 0;
      const mesures = tuiles.map((t) => t.getBoundingClientRect());
      tuiles.forEach((t, i) => {
        const r = mesures[i], x = dernier.clientX - r.left, y = dernier.clientY - r.top;
        const ecart = Math.hypot(Math.max(-x, 0, x - r.width), Math.max(-y, 0, y - r.height));
        const dessus = ecart === 0;
        t.style.setProperty("--x", `${x.toFixed(0)}px`);
        t.style.setProperty("--y", `${y.toFixed(0)}px`);
        t.style.setProperty("--lueur", Math.max(0, 1 - ecart / 170).toFixed(2));
        t.style.setProperty("--tx", dessus ? ((x / r.width) * 2 - 1).toFixed(2) : 0);
        t.style.setProperty("--ty", dessus ? ((y / r.height) * 2 - 1).toFixed(2) : 0);
      });
    };
    $("tuiles").addEventListener("pointermove", (ev) => {
      if (ev.pointerType !== "mouse") return;
      dernier = ev;
      prevu ||= requestAnimationFrame(eclairer);
    });
    $("tuiles").addEventListener("pointerleave", () => {
      cancelAnimationFrame(prevu); prevu = 0;
      tuiles.forEach((t) => ["--lueur", "--tx", "--ty"].forEach((v) => t.style.setProperty(v, 0)));
    });
  }

  const metiers = ["Tous", ...new Set(projets.map((p) => p.metier))];
  const abrege = (m) => m.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  let filtre = null;
  $("filtres").innerHTML = metiers.map((m, i) =>
    `<button type="button" aria-pressed="${i === 0}" data-metier="${texte(m)}">${texte(m)}</button>`).join("");

  // Le filtre vit dans l'adresse (#projets/logistique) : il survit au rechargement et se partage
  function filtrer(cle) {
    const metier = metiers.slice(1).find((m) => abrege(m) === cle);
    filtre = metier ? cle : null;
    $("filtres").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.metier === (metier || "Tous")));
    let nb = 0;
    document.querySelectorAll(".tuile[data-metier]").forEach((f) => {
      const ferme = Boolean(metier) && f.dataset.metier !== metier;
      f.classList.toggle("fermee", ferme);
      f.inert = ferme;
      if (!ferme) nb++;
    });
    $("compte").textContent = `${nb} projet${nb > 1 ? "s" : ""}`;
  }
  $("filtres").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    filtrer(b.dataset.metier === "Tous" ? null : abrege(b.dataset.metier));
    history.replaceState(null, "", filtre ? `#projets/${filtre}` : "#projets");
    vue = lire();
  });

  $("membres").innerHTML = equipe.map((m, i) => {
    const initiales = m.nom.split(/\s+/).map((s) => s[0]).join("").slice(0, 2);
    return `<li data-personne="${i}">
      <span class="portrait">${m.photo ? `<img src="${texte(m.photo)}" alt="" loading="lazy">` : texte(initiales)}</span>
      <span class="membre-nom"><strong>${texte(m.nom)}</strong> ${texte(m.role)} ${exemple(m)}</span>
      <span class="membre-pour">À voir pour : ${texte(m.pour.charAt(0).toLowerCase() + m.pour.slice(1))}</span>
    </li>`;
  }).join("");
  // La personne survolée dans la liste s'allume dans l'hologramme
  $("membres").addEventListener("pointerover", (ev) => {
    const l = ev.target.closest("li");
    survoler(l ? { bat: adresse.bat, etage: adresse.etage, personne: +l.dataset.personne } : null);
  });
  $("membres").addEventListener("pointerleave", () => survoler(null));

  $("etapes").innerHTML = etapes.map((e) => `<li><h3>${texte(e.titre)}</h3><p>${texte(e.texte)}</p></li>`).join("");

  $("formulaire").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const d = new FormData(ev.target);
    const corps = [
      ["Le problème", d.get("probleme")], ["Qui est concerné", d.get("qui")],
      ["Données existantes", d.get("donnees")], ["Échéance", d.get("quand")]
    ].map(([t, v]) => `${t} : ${v || "à préciser"}`).join("\r\n\r\n");
    location.href = `mailto:${email}?subject=${encodeURIComponent("Sujet pour l'équipe Data & AI")}&body=${encodeURIComponent(corps)}`;
    $("aide").textContent = `Message préparé. Si rien ne s'ouvre, écrivez directement à ${email}.`;
  });

  /* ---------- Barre de navigation ---------- */

  {
    const fleche = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 12 12 2M4 2h8v8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
    const b = batiment(adresse.bat);
    const cartes = [
      ["Projets", "Ce que nous construisons, métier par métier.", metiers.slice(1).map((m) => [m, `#projets/${abrege(m)}`])],
      ["L'équipe", "Qui fait quoi, et ce que ça change.", [["Résultats", "#resultats"], ["Les personnes", "#equipe"], ["Proposer un sujet", "#proposer"]]],
      ["Campus", "Revenir sur place, dans l'hologramme.", [[campus.nom, "#campus"], [b.nom, `#${b.id}`], [`${nomEtage(adresse.etage)}, ${b.etages[adresse.etage]?.nom.toLowerCase()}`, `#${b.id}/${adresse.etage}`]]]
    ];
    $("cartes").innerHTML = cartes.map(([titre, aide, liens], i) => `
      <div class="carte" style="--rang:${i}"><h2>${texte(titre)}</h2><p>${texte(aide)}</p>
        <ul>${liens.map(([n, h]) => `<li><a href="${texte(h)}">${texte(n)}${fleche}</a></li>`).join("")}</ul></div>`).join("");
    const bouton = $("menu-bouton"), barre = $("barre");
    const basculer = (oui) => {
      bouton.setAttribute("aria-expanded", oui);
      barre.classList.toggle("ouverte", oui);
      $("menu-cartes").inert = !oui;
    };
    const deplie = () => bouton.getAttribute("aria-expanded") === "true";
    bouton.addEventListener("click", () => basculer(!deplie()));
    barre.addEventListener("click", (ev) => { if (ev.target.closest("a")) basculer(false); });
    addEventListener("pointerdown", (ev) => { if (deplie() && !barre.contains(ev.target)) basculer(false); });
    addEventListener("keydown", (ev) => { if (ev.key === "Escape" && deplie()) { basculer(false); bouton.focus(); } });
    barre.addEventListener("focusout", (ev) => { if (ev.relatedTarget && !barre.contains(ev.relatedTarget)) basculer(false); });
  }

  /* ---------- Chiffres clés ---------- */

  const nombre = (n, decimales = 0) => n.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
    .replace(/\u202f/g, "\u00a0");
  const decimalesDe = (n) => (String(n).split(".")[1] || "").length;

  // Fait défiler un nombre jusqu'à sa valeur (d'après « Count Up », reactbits.dev)
  function compter(el, fin, decimales, duree) {
    if (calme.matches) { el.textContent = nombre(fin, decimales); return; }
    const debut = performance.now();
    (function pas(t) {
      if (!el.isConnected) return;
      const k = Math.min(1, Math.max(0, (t - debut) / duree));
      el.textContent = nombre(k === 1 ? fin : fin * (1 - Math.pow(2, -9 * k)), decimales);
      if (k < 1) requestAnimationFrame(pas);
    })(debut);
  }

  {
    const auto = {
      projets: () => projets.length,
      production: () => projets.filter((p) => p.statut === "En production").length
    };
    const ligne = (l, classe) => {
      const calculee = auto[l.valeur];
      const valeur = calculee ? calculee() : Number(l.valeur) || 0;
      const fictif = l.exemple || (calculee && projets.some((p) => p.exemple));
      const unite = l.unite ? `\u00a0<span class="unite">${texte(l.unite)}</span>` : "";
      return `<div class="${classe}">
        <dt>${texte(l.libelle)} ${exemple({ exemple: fictif })}</dt>
        <dd><span class="hors-ecran">${nombre(valeur, decimalesDe(valeur))}</span><span class="compteur" aria-hidden="true" data-fin="${valeur}">0</span>${unite}</dd>
      </div>`;
    };
    $("calcul").innerHTML = texte(resultats.calcul);
    $("releve").innerHTML = resultats.lignes.map((l) => ligne(l, "ligne")).join("") + ligne(resultats.total, "total");
    new IntersectionObserver(([vu], guet) => {
      if (!vu.isIntersecting) return;
      guet.disconnect();
      $("releve").querySelectorAll(".compteur").forEach(async (el, i, tous) => {
        await pause(i * 220);
        compter(el, +el.dataset.fin, decimalesDe(el.dataset.fin), i === tous.length - 1 ? 2200 : 1000);
      });
    }, { threshold: 0.45 }).observe($("releve"));
  }

  /* ---------- Titre sensible à la souris (d'après « Variable Proximity ») ---------- */

  {
    const GRAS = 800, FIN = 220;
    const titre = $("titre-site"), mot = titre.textContent.trim();
    titre.setAttribute("aria-label", mot);
    titre.innerHTML = [...mot].map((c) => (c.trim() ? `<span class="lettre" aria-hidden="true">${texte(c)}</span>` : " ")).join("");
    const lettres = [...titre.children].map((el) => ({ el, graisse: GRAS, cible: GRAS }));
    let pret = false, boucle = 0;
    // Chaque lettre garde la place qu'elle occupe en gras : rien ne bouge autour
    function figer() {
      const corps = parseFloat(getComputedStyle(titre).fontSize);
      const largeurs = lettres.map(({ el }) => el.getBoundingClientRect().width / corps);
      lettres.forEach(({ el }, i) => { el.style.width = `${largeurs[i].toFixed(4)}em`; });
      titre.classList.add("sensible");
      pret = true;
    }
    function viser(x, y) {
      const r = titre.getBoundingClientRect();
      const ecart = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      const force = Math.max(0, 1 - ecart / 160);
      lettres.forEach((l) => {
        const b = l.el.getBoundingClientRect();
        const loin = Math.min(1, Math.hypot(x - b.left - b.width / 2, (y - b.top - b.height / 2) * 0.6) / (r.width * 0.42));
        l.cible = GRAS - (GRAS - FIN) * force * loin * loin * (3 - 2 * loin);
      });
      if (!boucle) boucle = requestAnimationFrame(avancer);
    }
    function avancer() {
      boucle = 0;
      let encore = false;
      lettres.forEach((l) => {
        const reste = l.cible - l.graisse;
        if (!reste) return;
        l.graisse = Math.abs(reste) < 2 ? l.cible : l.graisse + reste * 0.16;
        l.el.style.fontWeight = Math.round(l.graisse);
        encore = true;
      });
      if (encore) boucle = requestAnimationFrame(avancer);
    }
    addEventListener("pointermove", (ev) => {
      if (ev.pointerType !== "mouse" || calme.matches || $("site").hidden || document.fonts.status !== "loaded") return;
      if (!pret) { if ($("site").classList.contains("fondu")) return; figer(); }
      viser(ev.clientX, ev.clientY);
    });
    document.documentElement.addEventListener("pointerleave", () => { if (pret) viser(-9999, -9999); });
  }

  /* ---------- Fiche projet ---------- */

  const fiche = $("fiche");
  function ouvrirFiche(p) {
    const lignes = [["Le problème", p.probleme], ["Ce que nous avons fait", p.solution], ["Pour qui", p.utilisateurs],
      ["Depuis", p.depuis], ["Réalisé par", p.equipe]].filter(([, v]) => v);
    fiche.innerHTML = `
      <div class="fiche-tete">${icone(p)}<div>
        <h2 id="fiche-titre">${texte(p.nom)}</h2>
        <p class="fiche-statut">${texte(p.statut)}, ${texte(p.metier.toLowerCase())} ${exemple(p)}</p></div>
        <button type="button" class="fermer">Fermer</button></div>
      <div class="fiche-corps">
        ${p.chiffre ? `<p class="fiche-chiffre"><strong>${texte(p.chiffre)}</strong> ${texte(p.legende)}</p>` : ""}
        <dl>${lignes.map(([t, v]) => `<div><dt>${t}</dt><dd>${texte(v)}</dd></div>`).join("")}
          <div><dt>Données et outils</dt><dd>${p.technologies.map(texte).join(", ")}</dd></div></dl>
      </div>`;
    // « −12 % », « 1 200 h » : la partie numérique défile, le reste ne bouge pas
    const fort = fiche.querySelector(".fiche-chiffre strong");
    const trouve = fort && /^(\D*)(\d[\d\s]*(?:[.,]\d+)?)([^\d]*)$/.exec(p.chiffre);
    if (trouve) {
      const net = trouve[2].replace(/\s/g, "").replace(",", ".");
      const espace = /\s$/.test(trouve[2]) ? "\u00a0" : "";
      fort.innerHTML = `<span class="hors-ecran">${texte(p.chiffre)}</span><span aria-hidden="true">${texte(trouve[1])}<span class="compteur"></span>${espace}${texte(trouve[3])}</span>`;
      compter(fort.querySelector(".compteur"), +net, decimalesDe(net), 1100);
    }
    fiche.querySelector(".fermer").addEventListener("click", () => fiche.close());
    if (!fiche.open) fiche.showModal();
    fiche.scrollTop = 0;
  }
  fiche.addEventListener("click", (ev) => { if (ev.target === fiche) fiche.close(); });
  fiche.addEventListener("close", () => {
    if (!location.hash.startsWith("#projet/")) return;
    history.replaceState(null, "", filtre ? `#projets/${filtre}` : "#data-ai");
    vue = lire();
    titrer();
  });

  /* ---------- Hologramme ---------- */

  try {
    scene = Campus.creer($("toile"), CONTENU, {
      onSurvol(c) {
        $("toile").style.cursor = cliquable(c) ? "pointer" : "";
        survoler(cliquable(c) ? { bat: vue.bat, etage: vue.etage, ...c } : null);
        $("panneau").querySelectorAll("[data-etage]").forEach((l) => l.classList.toggle("vise", Boolean(c) && +l.dataset.etage === c.etage));
      },
      onChoix(c) {
        if (!cliquable(c)) return;
        location.hash = vue.vue === "campus" ? c.bat : vue.vue === "batiment" ? `${c.bat}/${c.etage}` : "data-ai";
      },
      onImage: placerReperes,
      onLent: () => document.body.classList.add("leger")
    });
  } catch (e) {
    // Pas de 3D sur ce poste : la visite continue sous forme de listes
    console.warn("Hologramme indisponible", e);
    document.body.classList.add("sans-3d");
  }

  function cliquable(c) {
    if (!c) return false;
    if (vue.vue === "campus") return ouvert(batiment(c.bat));
    const b = batiment(vue.bat);
    if (vue.vue === "batiment") return Boolean(b.etages[c.etage]);
    return vue.vue === "etage" && Boolean(b.etages[vue.etage].equipes[c.equipe]?.site);
  }

  // Met en avant un bâtiment, un étage ou une personne, sans répéter le même survol
  let vise = "";
  function survoler(c) {
    const cle = c ? [c.bat, c.etage, c.equipe, c.personne].join() : "";
    if (cle === vise || !scene) return;
    vise = cle;
    scene.survoler(c);
    reperes.forEach(({ el, ancre }) => el.classList.toggle("vise", Boolean(c) && ancre.bat === c.bat && ancre.equipe === c.equipe));
    const qui = c && vue.vue === "etage" && c.personne !== undefined ? equipe[c.personne] : null;
    const bulle = $("bulle");
    bulle.hidden = !qui;
    bulle.ancre = qui ? c : null;
    if (qui) {
      bulle.innerHTML = `<strong>${texte(qui.nom)}</strong>${texte(qui.role)}`;
      bulle.taille = [bulle.offsetWidth, bulle.offsetHeight];
      placerReperes();
    }
  }

  // La caméra suit la lecture : une position par section
  const sections = ["accueil", "projets", "resultats", "equipe", "proposer"].map($);
  let ancres = [], prevuDefilement = 0;
  const mesurerSections = () => { ancres = sections.map((s) => s.getBoundingClientRect().top + scrollY); };
  function suivre() {
    prevuDefilement = 0;
    if (!scene || vue.vue !== "site" || $("site").hidden) return;
    const y = scrollY + innerHeight * 0.25;
    let i = 0;
    while (i < ancres.length - 1 && y >= ancres[i + 1]) i++;
    if (i === ancres.length - 1) return scene.defiler(i);
    // Le plan tient pendant la lecture, puis change à l'approche de la section suivante
    const trajet = Math.min(ancres[i + 1] - ancres[i], innerHeight * 0.75);
    scene.defiler(i + Math.max(0, 1 - (ancres[i + 1] - y) / trajet));
  }
  addEventListener("scroll", () => { prevuDefilement ||= requestAnimationFrame(suivre); }, { passive: true });

  // Garde une étiquette dans l'écran et hors du panneau
  let cadre = null;
  function mesurer() {
    const p = $("panneau").getBoundingClientRect();
    cadre = { l: innerWidth, h: innerHeight, droite: p.width ? p.right + 10 : 0, bas: p.width ? p.bottom + 10 : 0, gauche: p.left, haut: p.top };
    reperes.forEach((r) => { r.el.hidden = false; r.taille = [r.el.offsetWidth, r.el.offsetHeight]; });
  }
  function placer(el, p, [l, h], poses = []) {
    const borner = (v, min, max) => Math.max(min, Math.min(max - 8, v));
    let x = borner(p.x - l / 2, 8, cadre.l - l), y = borner(p.y - h, 88, cadre.h - h);
    if (x < cadre.droite && x + l > cadre.gauche - 10 && y < cadre.bas && y + h > cadre.haut - 10) {
      if (cadre.droite - x < cadre.bas - y && cadre.droite + l < cadre.l) x = cadre.droite;
      else y = cadre.bas;
    }
    // Deux étiquettes ne se chevauchent jamais : la suivante passe dessous
    poses.forEach((q) => { if (x < q.x + q.l + 6 && x + l + 6 > q.x && y < q.y + q.h + 6 && y + h + 6 > q.y) y = q.y + q.h + 6; });
    poses.push({ x, y, l, h });
    el.style.transform = `translate(${x}px, ${y}px)`;
  }
  function placerReperes() {
    if (!cadre || !scene) return;
    const poses = [];
    reperes.forEach(({ el, ancre, taille }) => {
      const p = scene.projeter(ancre);
      el.hidden = !p || !p.visible;
      if (!el.hidden) placer(el, p, taille, poses);
    });
    const bulle = $("bulle");
    if (bulle.ancre) placer(bulle, scene.projeter(bulle.ancre), bulle.taille);
  }
  addEventListener("resize", () => {
    if (vue.vue === "site") { mesurerSections(); suivre(); } else if (scene) { mesurer(); placerReperes(); }
  });

  function poserReperes() {
    let liste = [];
    if (vue.vue === "campus") liste = campus.batiments.map((b) => ({ nom: b.nom, href: ouvert(b) ? `#${b.id}` : null, ancre: { bat: b.id } }));
    if (vue.vue === "etage") liste = batiment(vue.bat).etages[vue.etage].equipes.map((q, i) =>
      ({ nom: q.nom, href: q.site ? "#data-ai" : null, ancre: { bat: vue.bat, etage: vue.etage, equipe: i } }));
    $("reperes").innerHTML = liste.map((r) => r.href
      ? `<a class="repere" href="${r.href}">${texte(r.nom)}</a>` : `<span class="repere muet">${texte(r.nom)}</span>`).join("");
    reperes = liste.map((r, i) => ({ el: $("reperes").children[i], ancre: r.ancre }));
    reperes.forEach(({ el, ancre }) => {
      if (vue.vue !== "campus" || !el.href) return;
      ["pointerenter", "focus"].forEach((n) => el.addEventListener(n, () => survoler(ancre)));
      ["pointerleave", "blur"].forEach((n) => el.addEventListener(n, () => survoler(null)));
    });
    if (scene) { mesurer(); placerReperes(); }
  }

  // L'étage s'éclaire aussi quand on parcourt la liste
  const etageDe = (ev) => ev.target.closest?.("[data-etage] a")?.parentElement.dataset.etage;
  ["pointerover", "focusin"].forEach((n) => $("panneau").addEventListener(n, (ev) => {
    const e = etageDe(ev);
    survoler(e === undefined ? null : { bat: vue.bat, etage: +e });
  }));
  ["pointerleave", "focusout"].forEach((n) => $("panneau").addEventListener(n, () => survoler(null)));

  function titrer() {
    const b = vue.bat && batiment(vue.bat);
    document.title = {
      logo: "Équipe Data & AI, siège de Lidl",
      campus: `Campus de ${campus.nom}`,
      batiment: `${b?.nom}, campus de ${campus.nom}`,
      etage: `${b?.etages[vue.etage]?.nom}, ${b?.nom}`,
      site: vue.projet ? `${vue.projet.nom}, équipe Data & AI` : "Projets de l'équipe Data & AI"
    }[vue.vue];
  }

  // Le nom apparaît codé puis se déchiffre de gauche à droite (d'après « Decrypted Text »)
  function dechiffrer(titre, nom) {
    titre.setAttribute("aria-label", nom);
    if (calme.matches) return;
    titre.classList.add("chiffre");
    titre.innerHTML = nom.split(/\s+/).map((m) => `<span class="mot" aria-hidden="true">${[...m].map((c) => `<span class="lettre brouillee">${texte(c)}</span>`).join("")}</span>`).join(" ");
    const lettres = [...titre.querySelectorAll(".lettre")], signes = "0123456789<>/=+%&#";
    const debut = performance.now();
    let tour = -1;
    (function pas(t) {
      if (!titre.isConnected) return;
      const ici = Math.floor((t - debut) / 55);
      if (ici !== tour) {
        tour = ici;
        lettres.forEach((l, i) => {
          if (ici > 6 + i * 0.9) l.classList.remove("brouillee");
          else l.dataset.code = signes[Math.floor(Math.random() * signes.length)];
        });
      }
      if (ici <= 7 + lettres.length * 0.9) requestAnimationFrame(pas);
    })(debut);
  }

  function remplirPanneau() {
    const p = $("panneau");
    if (vue.vue === "campus") {
      // Sans 3D, les étiquettes n'ont pas de carte où se poser : la liste les remplace
      const liste = scene ? "" : `<ul class="etages">${campus.batiments.map((b) => (ouvert(b) ? `<li><a href="#${b.id}">${texte(b.nom)}</a></li>` : `<li>${texte(b.nom)}</li>`)).join("")}</ul>`;
      p.innerHTML = `<h1>${texte(campus.nom)}</h1><p>Choisissez un bâtiment.</p>${liste}`;
    } else if (vue.vue === "batiment") {
      const b = batiment(vue.bat);
      let lignes = "";
      for (let n = b.niveaux; n >= 0; n--) {
        const e = b.etages[n];
        lignes += e
          ? `<li data-etage="${n}"><a href="#${b.id}/${n}"><span>${nomEtage(n)}</span> ${texte(e.nom)}</a></li>`
          : `<li data-etage="${n}">${nomEtage(n)}</li>`;
      }
      p.innerHTML = `<a class="retour" href="#campus">Retour au campus</a><h1>${texte(b.nom)}</h1>
        <p>${ouvert(b) ? "Choisissez un étage." : "Aucune équipe n'est encore présentée dans ce bâtiment."}</p><ul class="etages">${lignes}</ul>`;
    } else if (vue.vue === "etage") {
      const b = batiment(vue.bat), e = b.etages[vue.etage];
      const liste = scene ? "" : `<ul class="etages">${e.equipes.map((q) => (q.site ? `<li><a href="#data-ai">${texte(q.nom)}</a></li>` : `<li>${texte(q.nom)}</li>`)).join("")}</ul>`;
      p.innerHTML = `<a class="retour" href="#${b.id}">Retour au bâtiment ${texte(b.nom)}</a>
        <h1>${texte(e.nom)}</h1><p>${texte(b.nom)}, ${nomEtage(vue.etage).toLowerCase()}. Choisissez une équipe.</p>${liste}`;
      dechiffrer(p.querySelector("h1"), e.nom);
    } else p.innerHTML = "";
  }

  /* ---------- Parcours ---------- */

  function lire() {
    const h = decodeURIComponent(location.hash.slice(1));
    const [a, b] = h.split("/");
    if (!h) return { vue: "logo" };
    if (a === "campus") return { vue: "campus" };
    const bat = batiment(a);
    if (bat && b !== undefined && bat.etages[b]) return { vue: "etage", bat: a, etage: +b };
    if (bat) return { vue: "batiment", bat: a };
    return { vue: "site", ...adresse, section: ["projets", "resultats", "equipe", "proposer"].includes(a) ? a : null,
      filtre: a === "projets" ? b : null,
      projet: a === "projet" ? projets.find((p) => p.id === b) : null };
  }

  let passage = 0;
  async function naviguer(premier) {
    const avant = vue, moi = ++passage;
    vue = lire();
    const duSite = avant.vue === "site", auSite = vue.vue === "site";
    if (fiche.open && !vue.projet) fiche.close();
    survoler(null);
    titrer();

    if (auSite) {
      if (vue.section === "projets") filtrer(vue.filtre);
      if (!duSite || premier) {
        remplirPanneau(); poserReperes();
        $("visite").inert = true;
        document.body.classList.remove("ouverture");
        const plongee = scene && avant.vue === "etage" && !premier && !calme.matches;
        if (plongee) {
          await scene.aller({ ...adresse, vue: "ecran" }, 1700);
          if (moi !== passage) return;
          // L'écran bleu remplit l'image : le site prend le relais et l'hologramme se reconstruit derrière
          $("voile").classList.remove("leve");
          void $("voile").offsetWidth;
          $("voile").classList.add("leve");
          scene.installer(2300);
        } else if (scene) {
          scene.aller({ vue: "site" }, premier || calme.matches ? 0 : 1600);
          scene.affiner();
        }
        document.body.dataset.vue = "site";
        const site = $("site");
        site.classList.remove("part");
        site.classList.toggle("fondu", !premier);
        site.inert = false;
        site.hidden = false;
        scrollTo(0, 0);
        mesurerSections();
        pause(1300).then(() => { if (moi === passage) site.classList.remove("fondu"); });
        if (!premier && !vue.section && !vue.projet) $("titre-site").focus({ preventScroll: true });
      } else $("site").classList.remove("fondu");
      if (vue.section && !avant.projet) $(vue.section).scrollIntoView({ behavior: duSite && !calme.matches ? "smooth" : "auto" });
      else if (duSite && !premier && !vue.projet && !avant.projet) scrollTo({ top: 0, behavior: calme.matches ? "auto" : "smooth" });
      if (vue.projet) ouvrirFiche(vue.projet);
      return;
    }

    const site = $("site");
    site.classList.remove("fondu");
    if (duSite && !site.hidden) {
      site.classList.add("part");
      site.inert = true;
      pause(450).then(() => {
        if (vue.vue === "site") return;
        site.hidden = true;
        site.classList.remove("part");
      });
    } else site.hidden = true;
    $("visite").inert = false;
    const duLogo = avant.vue === "logo" && vue.vue !== "logo" && !premier;
    document.body.dataset.vue = vue.vue;
    document.body.classList.toggle("ouverture", duLogo);
    $("reperes").innerHTML = ""; reperes = [];
    $("panneau").innerHTML = "";
    $("logo").inert = $("raccourci").inert = vue.vue !== "logo";
    if (scene) {
      const vol = scene.aller(vue, premier || calme.matches ? 0 : duLogo ? 2600 : 1500);
      if (duSite) scene.affiner();
      await vol;
    } else await pause(duLogo ? 1200 : 0);
    if (moi !== passage) return;
    document.body.classList.remove("ouverture");
    remplirPanneau();
    poserReperes();
    // Au clavier ou au lecteur d'écran, on repart du titre de l'étape
    if (premier) return;
    const cible = vue.vue === "logo" ? $("logo") : $("panneau").querySelector("h1");
    if (vue.vue !== "logo") cible.tabIndex = -1;
    cible.focus({ preventScroll: true });
  }

  // Le logo se tourne vers la souris, et ses couches s'écartent quand elle approche
  addEventListener("pointermove", (ev) => {
    if (vue.vue !== "logo" || ev.pointerType !== "mouse" || calme.matches) return;
    const r = $("logo").getBoundingClientRect(), style = $("logo").style;
    const x = (ev.clientX - r.x - r.width / 2) / innerWidth, y = (ev.clientY - r.y - r.height / 2) / innerHeight;
    style.setProperty("--ry", Math.max(-1, Math.min(1, x * 2)).toFixed(3));
    style.setProperty("--rx", Math.max(-1, Math.min(1, y * 2)).toFixed(3));
    style.setProperty("--ecart", (1 + 1.1 * Math.max(0, 1 - Math.hypot(x, y) * 2.2)).toFixed(2));
  });
  $("logo").addEventListener("click", () => { location.hash = "campus"; });
  addEventListener("hashchange", () => naviguer(false));
  document.fonts.ready.then(() => { if (vue.vue === "site") { mesurerSections(); suivre(); } });
  naviguer(true);
})();
