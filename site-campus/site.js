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

  // Où se trouve l'équipe qui possède le site
  let adresse = { bat: campus.batiments[0].id, etage: 0, poste: 0 };
  campus.batiments.forEach((b) => Object.entries(b.etages || {}).forEach(([n, e]) =>
    (e.equipes || []).forEach((q, i) => { if (q.site) adresse = { bat: b.id, etage: +n, poste: i }; })));

  /* ---------- Site ---------- */

  const exemple = (x) => (x.exemple ? '<span class="exemple">Exemple</span>' : "");
  $("brouillon").hidden = ![...projets, ...equipe, ...resultats.lignes, resultats.total].some((x) => x.exemple);

  $("chemin").innerHTML = `
    <a href="#campus">${texte(campus.nom)}</a>
    <a href="#${adresse.bat}">${texte(batiment(adresse.bat).nom)}</a>
    <a href="#${adresse.bat}/${adresse.etage}">${nomEtage(adresse.etage)}</a>`;

  $("facade").innerHTML = projets.map((p, i) => `
    <li class="fenetre" data-metier="${texte(p.metier)}" style="--vitre:${texte(p.couleur)};--rang:${i}">
      <a href="#projet/${texte(p.id)}">
        <span class="vitre"><span class="carreau">${dessinerMotif(p)}<span class="reflet"></span></span><span class="store"></span></span>
        <span class="balcon">
          <span class="balcon-nom">${texte(p.nom)}</span>
          <span class="balcon-resume">${texte(p.resume)}</span>
          <span class="balcon-pied"><span>${texte(p.statut)}</span>${exemple(p)}</span>
        </span>
      </a>
    </li>`).join("") + `
    <li class="fenetre libre" style="--rang:${projets.length}">
      <a href="#proposer">
        <span class="vitre"><span class="carreau"><span class="libre-texte">Et votre sujet ?</span><span class="reflet"></span></span></span>
        <span class="balcon">
          <span class="balcon-nom">Fenêtre libre</span>
          <span class="balcon-resume">Décrivez-nous un problème, nous regardons ce que les données peuvent apporter.</span>
        </span>
      </a>
    </li>`;

  // La vitre pivote vers la souris et ses reflets la suivent (idée : « Holo Card », reactbits.dev)
  $("facade").addEventListener("pointermove", (ev) => {
    const lien = ev.pointerType === "mouse" && ev.target.closest(".fenetre > a");
    if (!lien) return;
    const r = lien.querySelector(".vitre").getBoundingClientRect();
    const part = (v) => Math.max(0, Math.min(1, v)).toFixed(3);
    lien.style.setProperty("--mx", part((ev.clientX - r.left) / r.width));
    lien.style.setProperty("--my", part((ev.clientY - r.top) / r.height));
  });

  // Complète la dernière rangée pour que la façade reste continue
  function completer() {
    const f = $("facade");
    f.querySelectorAll(".vide").forEach((v) => v.remove());
    const cols = getComputedStyle(f).gridTemplateColumns.split(" ").length;
    const reste = (cols - (f.children.length % cols)) % cols;
    for (let i = 0; i < reste && cols > 1; i++) {
      f.insertAdjacentHTML("beforeend", '<li class="fenetre vide" aria-hidden="true"><span class="vitre"></span><span class="balcon"></span></li>');
    }
  }
  addEventListener("resize", () => { if (!$("site").hidden) completer(); });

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
    document.querySelectorAll(".fenetre[data-metier]").forEach((f) => {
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

  $("membres").innerHTML = equipe.map((m) => {
    const initiales = m.nom.split(/\s+/).map((s) => s[0]).join("").slice(0, 2);
    return `<li>
      <span class="portrait">${m.photo ? `<img src="${texte(m.photo)}" alt="" loading="lazy">` : texte(initiales)}</span>
      <span class="membre-nom">${texte(m.nom)} ${exemple(m)}</span>
      <span class="membre-role">${texte(m.role)}</span>
      <span class="membre-pour"><span>À voir pour</span> ${texte(m.pour)}</span>
    </li>`;
  }).join("");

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

  /* ---------- Chiffres clés ---------- */

  const nombre = (n, decimales = 0) =>
    n.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  const decimalesDe = (n) => (String(n).split(".")[1] || "").length;

  // Fait défiler un nombre jusqu'à sa valeur (idée : « Count Up », reactbits.dev)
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
    $("ticket").innerHTML = resultats.lignes.map((l) => ligne(l, "ligne")).join("") + ligne(resultats.total, "total");

    // Les lignes s'additionnent une à une, le total arrive en dernier
    new IntersectionObserver(([vu], guet) => {
      if (!vu.isIntersecting) return;
      guet.disconnect();
      $("ticket").querySelectorAll(".compteur").forEach(async (el, i, tous) => {
        const total = i === tous.length - 1;
        await pause(i * 220);
        compter(el, +el.dataset.fin, decimalesDe(el.dataset.fin), total ? 2200 : 1000);
      });
    }, { threshold: 0.45 }).observe($("ticket"));
  }

  /* ---------- Titre sensible à la souris ---------- */

  // Effet inspiré de « Variable Proximity » (reactbits.dev), réécrit pour ce site.
  // Au repos le titre est gras. À l'approche, seules les lettres proches le restent, les autres s'affinent.
  {
    const GRAS = 900, FIN = 260;
    const titre = $("titre-site");
    const mot = titre.textContent.trim();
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
      if (!pret) {
        if ($("site").classList.contains("arrive")) return;
        figer();
      }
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
      <div class="fiche-vitre" style="background:${texte(p.couleur)}">${dessinerMotif(p)}</div>
      <div class="fiche-corps">
        <button type="button" class="fermer">Fermer</button>
        <h2 id="fiche-titre">${texte(p.nom)}</h2>
        <p class="fiche-statut">${texte(p.statut)}, ${texte(p.metier.toLowerCase())} ${exemple(p)}</p>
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

  /* ---------- Visite ---------- */

  let vue = { vue: "logo" }, scene = null, reperes = [];

  try {
    scene = Campus.creer($("toile"), CONTENU, {
      onSurvol(c) {
        $("toile").style.cursor = cliquable(c) ? "pointer" : "";
        survoler(cliquable(c) ? { bat: vue.bat, etage: vue.etage, ...c } : null);
        $("panneau").querySelectorAll("[data-etage]").forEach((l) => l.classList.toggle("vise", c && +l.dataset.etage === c.etage));
      },
      onChoix(c) {
        if (!cliquable(c)) return;
        if (vue.vue === "campus") location.hash = c.bat;
        else if (vue.vue === "batiment") location.hash = `${c.bat}/${c.etage}`;
        else location.hash = "data-ai";
      },
      onImage: placerReperes
    });
  } catch (e) {
    // Pas de 3D sur ce poste : la visite continue sous forme de listes
    console.warn("Maquette 3D indisponible", e);
    document.body.classList.add("sans-3d");
  }

  function cliquable(c) {
    if (!c) return false;
    if (vue.vue === "campus") return ouvert(batiment(c.bat));
    const b = batiment(vue.bat);
    if (vue.vue === "batiment") return Boolean(b.etages[c.etage]);
    if (vue.vue === "etage") return Boolean(b.etages[vue.etage].equipes[c.equipe]?.site);
    return false;
  }

  function ouvert(b) { return Object.keys(b.etages || {}).length > 0; }

  // Met en avant un bâtiment, un étage ou une personne, sans répéter le même survol
  let vise = "";
  function survoler(c) {
    const cle = c ? [c.bat, c.etage, c.equipe, c.personne].join() : "";
    if (cle === vise || !scene) return;
    vise = cle;
    scene.survoler(c);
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

  // Garde une étiquette dans l'écran et hors du panneau
  let cadre = null;
  function mesurer() {
    const p = $("panneau").getBoundingClientRect();
    cadre = { l: innerWidth, h: innerHeight, droite: p.width ? p.right + 10 : 0, bas: p.width ? p.bottom + 10 : 0, gauche: p.left, haut: p.top };
    reperes.forEach((r) => { r.el.hidden = false; r.taille = [r.el.offsetWidth, r.el.offsetHeight]; });
  }
  function placer(el, p, [l, h]) {
    const borner = (v, max) => Math.max(8, Math.min(max - 8, v));
    let x = borner(p.x - l / 2, cadre.l - l), y = borner(p.y - h, cadre.h - h);
    if (x < cadre.droite && x + l > cadre.gauche - 10 && y < cadre.bas && y + h > cadre.haut - 10) {
      if (cadre.droite - x < cadre.bas - y && cadre.droite + l < cadre.l) x = cadre.droite;
      else y = cadre.bas;
    }
    el.style.transform = `translate(${x}px, ${y}px)`;
  }
  function placerReperes() {
    if (!cadre) return;
    reperes.forEach(({ el, ancre, taille }) => {
      const p = scene.projeter(ancre);
      el.hidden = !p || !p.visible;
      if (!el.hidden) placer(el, p, taille);
    });
    const bulle = $("bulle");
    if (bulle.ancre) placer(bulle, scene.projeter(bulle.ancre), bulle.taille);
  }
  addEventListener("resize", () => { if (scene && vue.vue !== "site") { mesurer(); placerReperes(); } });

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

  // Affiche un nom comme sur un panneau de gare (idée : « Split Flap Text », reactbits.dev)
  function afficherVolets(titre, nom) {
    const mots = nom.toLocaleUpperCase("fr").split(/\s+/);
    const faces = '<i class="haut"></i><i class="bas"></i><i class="haut volet"></i><i class="bas volet"></i>';
    titre.setAttribute("aria-label", nom);
    titre.classList.add("volets");
    titre.style.setProperty("--tuile", `${Math.min(26, Math.floor(280 / Math.max(...mots.map((m) => m.length)))) }px`);
    titre.innerHTML = mots.map((m) => `<span class="mot" aria-hidden="true">${`<span class="tuile">${faces}</span>`.repeat(m.length)}</span>`).join("");
    const lettres = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    [...titre.querySelectorAll(".tuile")].forEach(async (tuile, i) => {
      const [haut, bas, voletHaut, voletBas] = tuile.children;
      const fin = mots.join("")[i];
      if (calme.matches) { haut.textContent = bas.textContent = fin; return; }
      const suite = Array.from({ length: 5 + (i % 3) }, () => lettres[Math.floor(Math.random() * 26)]).concat(fin);
      const tourner = (el, de, a, ms, allure) => el.animate(
        [{ transform: `perspective(160px) rotateX(${de}deg)`, visibility: "visible" }, { transform: `perspective(160px) rotateX(${a}deg)`, visibility: "visible" }],
        { duration: ms, easing: allure }).finished;
      await pause(i * 45);
      for (const [k, c] of suite.entries()) {
        if (!tuile.isConnected) return;
        const ms = k === suite.length - 1 ? 110 : 52;
        voletHaut.textContent = haut.textContent;
        voletBas.textContent = haut.textContent = c;
        await tourner(voletHaut, 0, -90, ms, "ease-in");
        await tourner(voletBas, 90, 0, ms, "ease-out");
        bas.textContent = c;
      }
    });
  }

  function remplirPanneau() {
    const p = $("panneau");
    if (vue.vue === "campus") {
      p.innerHTML = `<h1>${texte(campus.nom)}</h1><p>Choisissez un bâtiment.</p>`;
    } else if (vue.vue === "batiment") {
      const b = batiment(vue.bat);
      const nommes = ouvert(b);
      let lignes = "";
      for (let n = b.niveaux; n >= 0; n--) {
        const e = b.etages[n];
        lignes += e
          ? `<li data-etage="${n}"><a href="#${b.id}/${n}"><span>${nomEtage(n)}</span> ${texte(e.nom)}</a></li>`
          : `<li data-etage="${n}"><span>${nomEtage(n)}</span></li>`;
      }
      p.innerHTML = `<a class="retour" href="#campus">Retour au campus</a><h1>${texte(b.nom)}</h1>
        <p>${nommes ? "Choisissez un étage." : "Aucune équipe n'est encore présentée dans ce bâtiment."}</p><ul class="etages">${lignes}</ul>`;
    } else if (vue.vue === "etage") {
      const b = batiment(vue.bat);
      p.innerHTML = `<a class="retour" href="#${b.id}">Retour au bâtiment ${texte(b.nom)}</a>
        <h1>${texte(b.etages[vue.etage].nom)}</h1><p>${texte(b.nom)}, ${nomEtage(vue.etage).toLowerCase()}. Choisissez une équipe.</p>`;
      afficherVolets(p.querySelector("h1"), b.etages[vue.etage].nom);
    } else p.innerHTML = "";
  }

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
        document.body.dataset.vue = "site";
        // Le site prend le relais avant la fin de la plongée : le bleu de l'écran devient son fond
        const plongee = scene && avant.vue === "etage" && !premier && !calme.matches;
        if (plongee) {
          scene.aller(vue, 2000);
          await pause(1500);
          if (moi !== passage) return;
        }
        const site = $("site");
        site.classList.remove("part");
        site.classList.toggle("arrive", !vue.section);
        site.classList.toggle("fondu", !premier);
        site.inert = false;
        site.hidden = false;
        $("visite").inert = true;
        completer();
        scrollTo(0, 0);
        // La maquette rejoint l'écran une fois cachée par le site
        if (scene && !plongee) pause(premier ? 0 : 600).then(() => { if (moi === passage) scene.aller(vue, 0); });
        pause(3200).then(() => { if (moi === passage) site.classList.remove("arrive", "fondu"); });
        if (!premier && !vue.section && !vue.projet) $("titre-site").focus({ preventScroll: true });
      }
      // Un clic pendant l'arrivée la termine tout de suite, sinon la position visée serait fausse
      if (duSite && !premier) $("site").classList.remove("arrive", "fondu");
      if (vue.section && !avant.projet) $(vue.section).scrollIntoView({ behavior: duSite && !calme.matches ? "smooth" : "auto" });
      if (vue.projet) ouvrirFiche(vue.projet);
      return;
    }

    const site = $("site");
    site.classList.remove("arrive", "fondu");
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
    $("logo").inert = vue.vue !== "logo";
    if (scene) await scene.aller(vue, premier || calme.matches ? 0 : duLogo ? 3000 : 1500);
    else await pause(duLogo ? 1200 : 0);
    if (moi !== passage) return;
    document.body.classList.remove("ouverture");
    approcher(0);
    remplirPanneau();
    poserReperes();
    // Au clavier ou au lecteur d'écran, on repart du titre de l'étape
    if (premier) return;
    const cible = vue.vue === "logo" ? $("logo") : $("panneau").querySelector("h1");
    cible.tabIndex = vue.vue === "logo" ? 0 : -1;
    cible.focus({ preventScroll: true });
  }

  // Plus la souris approche du logo, plus le hublot s'entrouvre
  function approcher(proche) {
    $("visite").style.setProperty("--proche", proche.toFixed(2));
    scene?.apercevoir(proche > 0);
  }
  addEventListener("pointermove", (ev) => {
    if (vue.vue !== "logo" || ev.pointerType !== "mouse") return;
    const r = $("logo").getBoundingClientRect();
    const loin = Math.hypot(ev.clientX - r.x - r.width / 2, ev.clientY - r.y - r.height / 2) / (r.width / 2);
    approcher(Math.max(0, Math.min(1, (2.8 - loin) / 1.8)));
  });
  document.documentElement.addEventListener("pointerleave", () => approcher(0));
  $("logo").addEventListener("focus", () => { if ($("logo").matches(":focus-visible")) approcher(1); });
  $("logo").addEventListener("blur", () => { if (vue.vue === "logo") approcher(0); });
  $("logo").addEventListener("click", () => { location.hash = "campus"; });
  addEventListener("hashchange", () => naviguer(false));
  naviguer(true);
})();
