/*
  Campus en hologramme. Après modification : npm install, puis npm run construire.
  Repère : x vers la droite, z vers la caméra, y vers le haut. Un étage fait H unités.
*/
import * as THREE from "three";
import { contourDe, contourArrondi, mur, dedans, v2 } from "./formes.js";
import { FOND, sol, verre, lumiere, points, trainee, U } from "./matieres.js";

THREE.ColorManagement.enabled = false;

const H = 1.05;
const DALLE = 0.16;
const C = { bleu: 0x0050aa, glace: 0xbfe6ff, azur: 0x4fb0ff, jaune: 0xfff000, rouge: 0xff3b45, menthe: 0x9ff0dc };

let graine = 7;
const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646;

/* ---------- Bâtiments ---------- */

// p : caméra, c : point visé, d : décalage horizontal de l'image (place pour le texte)
const FORMES = {
  forum: {
    axe: [[-11, 8], [-4, -2.5], [8, -2.5]], largeur: 4, balcons: true, ordre: 6,
    vue: { p: [7, 11, 26], c: [-2.2, 2.7, 0.5], d: 0.1 },
    coupe: { p: [4, 17, 13.5], c: [1.3, 3, 0], d: 0.1 },
    postes: [[4.9, -2.5, 0], [0.3, -2.5, 0], [-8, 3.5, 0.983]]
  },
  laplace: {
    poly: [[12.6, -7], [17.4, -7], [16.6, 8], [14.2, 8]], ordre: 5,
    vue: { p: [-1, 11, 25], c: [12, 2.2, 0.5], d: 0.1 },
    coupe: { p: [12, 16, 13], c: [14, 3, 1], d: 0.1 },
    postes: [[15, 4.5, 1.571], [15, 0.5, 1.571], [15, -3.8, 1.571]]
  },
  fond: { poly: [[-7, -13.5], [10, -13.5], [10, -9.5], [-7, -9.5]], niveaux: 5, ordre: 3, discret: true },
  ouest: { poly: [[-22, -12], [-15, -12], [-15.5, 2], [-20.5, 2]], niveaux: 4, ordre: 3, discret: true }
};

function construireBatiment(id, f, niveaux) {
  const racine = new THREE.Group(), etages = [];
  const force = f.discret ? 0.5 : 1;
  for (let k = 0; k <= niveaux + 1; k++) {
    const toit = k === niveaux + 1;
    const g = new THREE.Group();
    g.position.y = k * H;
    const marge = !f.balcons ? 0.03 : toit ? -0.4 : k === 0 ? 0.1 : 0.55;
    const bord = contourArrondi(contourDe(f, marge), f.balcons ? 0.9 : 0.05);
    const m = {
      plat: verre({ couleur: C.azur, alpha: (toit ? 0.34 : 0.2) * force, bord: 0.1 }),
      tranche: verre({ couleur: C.glace, alpha: 0.85 * force, bord: 0.1 }),
      paroi: toit ? null : verre({ couleur: C.azur, alpha: 0.3 * force, bord: 0.35 * force, fenetres: f.balcons || k === 0 ? 0.5 : 0.92, graine: k * 13 + niveaux })
    };
    const plat = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(bord.map((p) => v2(p.x, -p.y)))).rotateX(-Math.PI / 2), m.plat);
    plat.position.y = DALLE;
    const tranche = new THREE.Mesh(mur(bord, DALLE * 0.55), m.tranche);
    tranche.position.y = DALLE * 0.45;
    const e = { g, m, base: k * H, voile: m.plat.uniforms.uAlpha.value, paroi: null, plateau: null };
    g.add(plat, tranche);
    if (!toit) {
      const recul = f.balcons && k === niveaux ? -0.7 : 0;
      e.paroi = new THREE.Mesh(mur(contourArrondi(contourDe(f, recul), f.balcons ? 0.6 : 0.02), H - DALLE), m.paroi);
      e.paroi.position.y = DALLE;
      g.add(e.paroi);
    }
    g.children.forEach((o) => { o.userData.choix = { bat: id, etage: Math.min(k, niveaux) }; o.renderOrder = f.ordre; });
    racine.add(g);
    etages.push(e);
  }
  return { id, f, racine, etages, niveaux, habillage: new THREE.Group() };
}

function boite(l, h, p, materiau, x, y, z, ordre = 8) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), materiau);
  m.position.set(x, y, z);
  m.renderOrder = ordre;
  return m;
}

// Grandes poutres inclinées devant l'aile ouest du Forum
function poutres(b) {
  const a = new THREE.Vector3(-9.1, 0, 9), z = new THREE.Vector3(-3.1, 0, 0.1);
  const long = z.clone().sub(a).normalize();
  const dehors = new THREE.Vector3(-long.z, 0, long.x);
  if (dehors.x < 0) dehors.negate();
  const matiere = verre({ couleur: C.glace, alpha: 0.6, bord: 0.3 });
  for (let i = 0; i < 8; i++) {
    const pied = a.clone().lerp(z, i / 8).addScaledVector(dehors, 1.7);
    const tete = pied.clone().addScaledVector(dehors, -1.25).addScaledVector(long, 1.9).setY(H * 5.5);
    const m = boite(0.09, 0.09, pied.distanceTo(tete), matiere, 0, 0, 0, 7);
    m.position.copy(pied).add(tete).multiplyScalar(0.5);
    m.lookAt(tete);
    b.habillage.add(m);
  }
  b.racine.add(b.habillage);
}

/* ---------- Plateau de bureaux ---------- */

function amenager(b, numero, equipes, effectif) {
  const e = b.etages[numero];
  const plateau = new THREE.Group(), zones = [], personnes = [];
  plateau.position.y = DALLE;
  plateau.visible = false;
  equipes.slice(0, b.f.postes.length).forEach((equipe, i) => {
    const [x, z, rot] = b.f.postes[i];
    const site = Boolean(equipe.site);
    const zone = new THREE.Group();
    zone.position.set(x, 0.02, z);
    zone.rotation.y = rot;
    const teinte = site ? C.jaune : C.azur;
    const tapis = boite(4, 0.04, 3.2, verre({ couleur: teinte, alpha: site ? 0.94 : 0.22, bord: 0.3 }), 0, 0, 0);
    tapis.userData.equipe = i;
    zone.add(tapis);
    const cadre = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
      [[-2, -1.6], [2, -1.6], [2, 1.6], [-2, 1.6]].map(([px, pz]) => new THREE.Vector3(px, 0.03, pz))), lumiere(teinte, site ? 1 : 0.5, THREE.LineBasicMaterial));
    cadre.renderOrder = 9;
    zone.add(cadre);

    const table = verre({ couleur: C.glace, alpha: site ? 0.5 : 0.25, bord: 0.4 });
    const ecran = lumiere(site ? C.glace : C.azur, site ? 0.95 : 0.4);
    [-0.95, 0.95].forEach((dx) => {
      zone.add(boite(1.5, 0.05, 1.1, table, dx, 0.34, 0.25, 9));
      [-0.36, 0.36].forEach((px) => zone.add(boite(0.44, 0.25, 0.02, ecran, dx + px, 0.54, 0.25, 10)));
    });
    const places = [];
    [-0.95, 0.95].forEach((dx) => [-0.36, 0.36].forEach((px) => [-0.62, 1.12].forEach((pz) => places.push([dx + px, pz]))));
    places.sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, site ? Math.min(effectif, 8) : 4).forEach(([px, pz]) => {
      const m = site ? lumiere(C.bleu, 1) : lumiere(C.azur, 0.55);
      const personne = new THREE.Group();
      const corps = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 4, 10), m);
      const tete = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), m);
      corps.position.y = 0.36; tete.position.y = 0.72;
      corps.renderOrder = tete.renderOrder = 11;
      personne.position.set(px, 0, pz);
      personne.add(corps, tete);
      personne.userData.matiere = m;
      zone.add(personne);
      if (site) { personne.userData.personne = personnes.length; personnes.push(personne); }
    });
    // Écran mural : la caméra y plonge pour ouvrir le site
    if (site) zone.add(boite(1.9, 1.05, 0.04, lumiere(C.glace, 0.9), 0, 0.72, -1.42, 9), boite(1.8, 0.95, 0.01, lumiere(C.bleu, 1), 0, 0.72, -1.38, 10));
    plateau.add(zone);
    zones.push(zone);
  });
  e.g.add(plateau);
  Object.assign(e, { plateau, zones, personnes });
}

/* ---------- Alentours ---------- */

const JARDINS = [
  [[-5.6, 6.6], [-2.6, 2.6], [-0.6, 3.6], [-1.6, 8.6], [-6.8, 9.6]],
  [[0.6, 4.4], [6.4, 1.2], [11.4, 1.2], [11.6, 5.6], [2, 9.4]],
  [[-3.2, 10.6], [12.2, 7.4], [12.2, 12], [-3.4, 12]],
  [[-14.8, -8.6], [-8.6, -8.6], [-8.6, -4.4], [-14.4, 2]],
  [[-6.6, -8.4], [9, -8.4], [9, -5.8], [-5, -5.8]],
  [[-24.4, 4], [-15.6, 4], [-15.8, 12], [-24.4, 12]]
];

function alentours(scene, batiments) {
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), sol());
  plan.renderOrder = 1;
  scene.add(plan);

  const ligne = (liste, y, matiere) => {
    const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(liste.map((p) => new THREE.Vector3(p.x, y, p.y))), matiere);
    l.renderOrder = 2;
    scene.add(l);
  };
  const trait = verreLigne(0.45), traitFin = verreLigne(0.22);
  JARDINS.forEach((j) => ligne(contourArrondi(j.map(([x, z]) => v2(x, z)), 0.7), 0.03, trait));
  [[[-120, 16], [120, 16], [120, 20], [-120, 20]], [[23, -120], [27, -120], [27, 16], [23, 16]]].forEach((r) => ligne(r.map(([x, z]) => v2(x, z)), 0.03, traitFin));

  const voisin = verre({ couleur: C.azur, alpha: 0.07, bord: 0.16 });
  [[-38, -14, 10, 6, 16], [-36, 8, 9, 5, 12], [-22, -28, 14, 6, 8], [-3, -27, 12, 7, 8], [14, -28, 12, 5, 9], [36, -20, 9, 6, 14],
   [36, 0, 9, 5, 12], [32, -38, 14, 7, 9], [-42, -36, 14, 7, 10], [2, -44, 22, 8, 8]].forEach(([x, z, l, h, p]) => {
    const m = boite(l, h, p, voisin, x, h / 2, z, 2);
    const aretes = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), traitFin);
    aretes.position.copy(m.position);
    aretes.renderOrder = 2;
    scene.add(m, aretes);
  });

  // Arbres en nuage de points, comme un relevé laser
  const obstacles = batiments.map((b) => contourDe(b.f, 0.9));
  const arbres = [];
  [5, 7, 9, 9, 7, 8].forEach((nb, i) => {
    const p = JARDINS[i].map(([x, z]) => v2(x, z)), xs = p.map((q) => q.x), zs = p.map((q) => q.y);
    for (let n = 0, t = 0; n < nb && t < 400; t++) {
      const x = Math.min(...xs) + hasard() * (Math.max(...xs) - Math.min(...xs));
      const z = Math.min(...zs) + hasard() * (Math.max(...zs) - Math.min(...zs));
      if (!dedans(p, x, z) || obstacles.some((o) => dedans(o, x, z)) || arbres.some(([a, b]) => Math.hypot(a - x, b - z) < 1.1)) continue;
      arbres.push([x, z, 0.75 + hasard() * 0.6]); n++;
    }
  });
  for (let x = -40; x < 42; x += 3.4) if (Math.abs(x - 5.5) > 3) arbres.push([x, 14.8, 0.9 + hasard() * 0.3]);
  for (let z = -30; z < 12; z += 3.6) arbres.push([21.6, z, 0.9 + hasard() * 0.3]);
  const pos = [];
  arbres.forEach(([x, z, t]) => {
    for (let i = 0; i < 46; i++) {
      const a = hasard() * 6.283, h = hasard() * 2 - 1, r = Math.sqrt(1 - h * h) * (0.82 + 0.18 * hasard());
      pos.push(x + Math.cos(a) * r * 0.55 * t, (1.35 + h * 0.72) * t, z + Math.sin(a) * r * 0.55 * t);
    }
    for (let i = 0; i < 5; i++) pos.push(x, i * 0.13 * t, z);
  });
  const nuage = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)), points(C.menthe, 0.75, 0.075));
  nuage.renderOrder = 4;
  scene.add(nuage);
}
const verreLigne = (alpha) => verre({ couleur: C.glace, alpha, bord: 0 });

// Piétons et circulation : des points et des traînées de lumière
function creerVie(scene) {
  const TRAJETS = [
    { boucle: true, y: 0.03, nb: 8, points: [[-4.6, 12.7], [-4.2, 10.7], [-2.7, 9.9], [-0.1, 8.7], [0, 5.5], [0.7, 3.3], [5.8, 0.6], [11.8, 0.3], [12.4, 3], [12.9, 7], [12.9, 12.6], [4, 12.7]] },
    { boucle: false, y: 0.03, nb: 7, points: [[-44, 13.5], [-15, 13.5], [15, 13.5], [44, 13.5]] }
  ];
  const pietons = TRAJETS.flatMap((t) => {
    const courbe = new THREE.CatmullRomCurve3(t.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), t.boucle, "catmullrom", 0.25);
    return Array.from({ length: t.nb }, (_, i) => ({ y: t.y, courbe, depart: (i + 0.37 * (i % 3)) / t.nb, vitesse: ((i % 2 ? 1 : -1) * (0.42 + 0.06 * (i % 4))) / courbe.getLength() }));
  });
  const blanc = lumiere(0xffffff, 0.9);
  const corps = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.095, 0.26, 4, 8), blanc, pietons.length);
  const tetes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), blanc, pietons.length);
  const bolides = Array.from({ length: 14 }, (_, i) => ({ nord: i % 7 > 4, aller: i % 2 === 0, vitesse: 6 + (i % 4) * 1.4, depart: i * 23 }));
  const feux = new THREE.InstancedMesh(new THREE.PlaneGeometry(5, 0.16).rotateX(-Math.PI / 2), trainee(), bolides.length);
  bolides.forEach((b, i) => feux.setColorAt(i, new THREE.Color(b.aller ? C.jaune : C.rouge)));
  [corps, tetes, feux].forEach((m) => { m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 4; scene.add(m); });
  const o = new THREE.Object3D(), p = new THREE.Vector3();
  return (t) => {
    corps.visible = tetes.visible = U.uMont.value > 0.4;
    pietons.forEach((q, i) => {
      q.courbe.getPointAt((((q.depart + q.vitesse * t) % 1) + 1) % 1, p);
      o.position.set(p.x, q.y + 0.24, p.z); o.rotation.y = 0; o.updateMatrix();
      corps.setMatrixAt(i, o.matrix);
      o.position.y += 0.35; o.updateMatrix();
      tetes.setMatrixAt(i, o.matrix);
    });
    bolides.forEach((b, i) => {
      const s = ((b.depart + b.vitesse * t) % 180) - 90, sens = b.aller ? 1 : -1;
      if (b.nord) { o.position.set(b.aller ? 26 : 24, 0.12, Math.min(16, sens * s - 40)); o.rotation.y = (sens * -Math.PI) / 2; }
      else { o.position.set(sens * s, 0.12, b.aller ? 19 : 17); o.rotation.y = b.aller ? 0 : Math.PI; }
      o.updateMatrix();
      feux.setMatrixAt(i, o.matrix);
    });
    corps.instanceMatrix.needsUpdate = tetes.instanceMatrix.needsUpdate = feux.instanceMatrix.needsUpdate = true;
  };
}

/* ---------- Mise en scène ---------- */

const VUES = {
  logo: { p: [16, 30, 52], c: [2, 1, 0], d: 0 },
  campus: { p: [9, 20.5, 38], c: [3.3, 1, 0.4], d: 0.1 }
};
// Un plan par section du site. v : ouverture de l'étage de l'équipe.
const PLANS = [
  { p: [19, 8.5, 27], c: [0.4, 2.6, 0], d: 0.24, v: 0 },
  { p: [3, 27, 30], c: [1, 0, 1], d: 0, v: 0 },
  { p: [-24, 11, 24], c: [-1, 2.2, 1], d: 0.25, v: 0 },
  { p: [9.6, 11.5, 9.5], c: [3.4, 3.1, -1.6], d: 0.24, v: 1 },
  { p: [26, 7, 24], c: [7, 2.4, 0], d: 0, v: 0 }
];
const doux = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const adoucir = (e) => e * e * (3 - 2 * e);
const borner = (x) => Math.min(1, Math.max(0, x));

function creer(toile, contenu, { onSurvol, onChoix, onImage, onLent }) {
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: "high-performance" });
  rendu.outputColorSpace = THREE.LinearSRGBColorSpace;
  let finesse = 1.5;

  const scene = new THREE.Scene();
  const fond = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), FOND);
  fond.frustumCulled = false; fond.renderOrder = 0; fond.raycast = () => {};
  scene.add(fond);

  const batiments = {};
  let adresse = null;
  contenu.campus.batiments.forEach((d) => {
    if (!FORMES[d.id]) return;
    const b = (batiments[d.id] = construireBatiment(d.id, FORMES[d.id], d.niveaux));
    Object.entries(d.etages || {}).forEach(([n, e]) => {
      amenager(b, +n, e.equipes || [], contenu.equipe.length);
      if ((e.equipes || []).some((q) => q.site)) adresse = { bat: d.id, etage: +n };
    });
  });
  if (batiments.forum) poutres(batiments.forum);
  if (batiments.forum && batiments.laplace) scene.add(boite(5, H, 1.4, verre({ couleur: C.glace, alpha: 0.3, bord: 0.4 }), 10.5, 2.5 * H + 0.1, -2.6, 6));
  const decor = ["fond", "ouest"].map((id) => construireBatiment(null, FORMES[id], FORMES[id].niveaux));
  const tous = [...Object.values(batiments), ...decor];
  tous.forEach((b) => scene.add(b.racine));
  alentours(scene, tous);
  const avancerVie = creerVie(scene);
  avancerVie(0);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 260);
  const etat = { vue: "logo", bat: null, etage: null };
  const cur = { p: new THREE.Vector3(...VUES.logo.p), c: new THREE.Vector3(...VUES.logo.c), d: 0, mont: 0, leve: {} };
  Object.keys(batiments).forEach((id) => (cur.leve[id] = { v: 0, n: null, h: 0, hn: null }));
  let anim = null, montee = null, sale = true, survol = null, defile = 0, suivi = 0;
  const souris = v2(0, 0), derive = v2(0, 0);
  const calme = matchMedia("(prefers-reduced-motion: reduce)");

  // v : ouverture de l'étage n. h : soulèvement des étages au-dessus de hn, au survol
  function ouvrir(b, { v, n, h, hn }) {
    b.etages.forEach((e, k) => {
      const dessus = n !== null && k > n, coupe = k === n;
      const o = dessus ? borner(1 - v * 1.25) : 1;
      e.g.position.y = e.base + (dessus ? v * v * (5 + (k - n) * 1.6) : 0) + (hn !== null && k > hn ? h * 0.42 : 0);
      e.g.visible = o > 0.02;
      const lueur = Math.max(k === hn ? h : 0, balise(b, k) * (coupe ? 1 - v : 1));
      Object.values(e.m).forEach((m) => { if (m) { m.uniforms.uOpacite.value = o; m.uniforms.uLueur.value = lueur; } });
      // Le plancher de l'étage ouvert devient presque opaque : on ne voit plus les arbres à travers
      e.m.plat.uniforms.uAlpha.value = coupe ? 0.2 + 0.7 * v : e.voile;
      e.m.plat.uniforms.uCouleur.value.set(...(coupe ? [0.31 - 0.29 * v, 0.69 - 0.37 * v, 1 - 0.32 * v] : [0.31, 0.69, 1]));
      if (e.paroi) {
        e.paroi.scale.y = coupe ? 1 - 0.8 * v : 1;
        // Rien ne doit masquer l'intérieur une fois l'étage ouvert
        e.m.paroi.depthWrite = !(coupe && v > 0);
      }
      if (e.plateau) e.plateau.visible = coupe && v > 0.02;
    });
    b.habillage.visible = v < 0.05;
  }
  // Les étages qu'on peut visiter restent allumés en jaune
  function balise(b, k) {
    const ouvrable = contenu.campus.batiments.find((x) => x.id === b.id)?.etages?.[k];
    if (!ouvrable) return 0;
    if (etat.vue === "campus") return survol?.bat === b.id ? 0.95 : 0.6;
    return etat.vue === "batiment" || etat.vue === "site" ? 0.75 : 0;
  }
  const rafraichir = () => { Object.entries(batiments).forEach(([id, b]) => ouvrir(b, cur.leve[id])); sale = true; };

  function vueDe(e) {
    if (VUES[e.vue]) return VUES[e.vue];
    if (e.vue === "site") return PLANS[0];
    const f = FORMES[e.bat];
    if (e.vue === "batiment") return f.vue;
    if (e.vue === "etage") return f.coupe;
    const [x, z, r] = f.postes[e.poste || 0], y = e.etage * H + DALLE + 0.74, n = [Math.sin(r), Math.cos(r)];
    return { p: [x - n[0] * 0.95, y, z - n[1] * 0.95], c: [x - n[0] * 1.38, y, z - n[1] * 1.38], d: 0 };
  }

  // L'hologramme se construit du sol au toit, ou s'efface
  function materialiser(vers, duree) {
    montee = duree ? { de: cur.mont, vers, debut: performance.now(), duree } : null;
    if (!duree) { cur.mont = vers; U.uMont.value = vers; }
    reveiller();
  }

  function aller(cible, duree) {
    Object.assign(etat, { bat: null, etage: null, poste: 0 }, cible);
    const v = vueDe(etat), plongee = etat.vue === "ecran";
    const ouvert = etat.vue === "etage" || plongee;
    defile = suivi = 0;
    const vers = {}, de = { p: cur.p.clone(), c: cur.c.clone(), d: cur.d, leve: {} };
    Object.entries(cur.leve).forEach(([id, l]) => {
      de.leve[id] = l.v;
      vers[id] = ouvert && id === etat.bat ? 1 : 0;
      if (vers[id]) l.n = etat.etage;
    });
    materialiser(etat.vue === "logo" ? 0 : 1, duree && (etat.vue === "logo" ? duree * 0.6 : duree * 0.95));
    const p1 = new THREE.Vector3(...v.p), c1 = new THREE.Vector3(...v.c);
    // Près de l'écran, la distance varie de façon géométrique : le zoom garde une vitesse régulière
    const d0 = de.p.distanceTo(c1), d1 = p1.distanceTo(c1);
    const avance = (t) => (plongee && Math.abs(d1 - d0) > 0.01 ? (d0 * Math.pow(d1 / d0, adoucir(t)) - d0) / (d1 - d0) : doux(t));
    const regard = (t) => (plongee ? adoucir(Math.min(1, t / 0.45)) : doux(t));
    survol = null;
    rafraichir();
    return new Promise((fini) => {
      if (anim) anim.fini();
      anim = {
        debut: performance.now(), duree, fini,
        pas(t) {
          cur.p.lerpVectors(de.p, p1, avance(t));
          cur.c.lerpVectors(de.c, c1, regard(t));
          cur.d = de.d + (v.d - de.d) * regard(t);
          Object.entries(cur.leve).forEach(([id, l]) => {
            const avant = l.v;
            l.v = de.leve[id] + (vers[id] - de.leve[id]) * doux(t);
            if (l.v !== avant || t === 1) ouvrir(batiments[id], l);
          });
        }
      };
      if (!duree) { anim.pas(1); anim = null; dessiner(); fini(); }
      reveiller();
    });
  }

  // Arrivée sur le site : la caméra change de place derrière l'écran bleu, puis l'hologramme se reconstruit
  function installer(duree) {
    aller({ vue: "site" }, 0);
    dimensionner();
    materialiser(0, 0);
    materialiser(1, duree);
  }

  // Le plan suit la section affichée
  function cadrer(x) {
    const i = Math.min(PLANS.length - 2, Math.floor(x)), k = adoucir(x - i), a = PLANS[i], b = PLANS[i + 1];
    const m = (u, w) => u + (w - u) * k;
    cur.p.set(...a.p.map((u, j) => m(u, b.p[j])));
    cur.c.set(...a.c.map((u, j) => m(u, b.c[j])));
    cur.d = m(a.d, b.d);
    const l = adresse && cur.leve[adresse.bat];
    if (l) { l.n = adresse.etage; l.v = adoucir(borner((m(a.v, b.v) - 0.35) / 0.6)); ouvrir(batiments[adresse.bat], l); }
  }

  function dessiner() {
    const libre = etat.vue === "ecran" ? 0 : 1;
    camera.position.copy(cur.p);
    camera.position.x += derive.x * 1.6 * libre;
    camera.position.y -= derive.y * 0.8 * libre;
    camera.lookAt(cur.c);
    const l = toile.clientWidth, h = toile.clientHeight;
    if (l > 900) camera.setViewOffset(l, h, -cur.d * l, 0, l, h);
    else camera.setViewOffset(l, h, 0, -0.1 * h * libre, l, h);
    camera.updateMatrixWorld();
    rendu.render(scene, camera);
    onImage();
  }

  let boucle = 0, dernier = 0, precedent = 0, temps = 0, vivant = !calme.matches;

  // Si le poste peine : image moins fine, puis verre simplifié, puis décor figé
  const mesure = { nb: 0, total: 0, palier: 0 };
  function surveiller(ecart) {
    if (ecart > 2000) return;
    mesure.nb++; mesure.total += ecart;
    if (mesure.nb < 45 && (mesure.nb < 5 || mesure.total < 2000)) return;
    const moyenne = mesure.total / mesure.nb;
    mesure.nb = mesure.total = 0;
    if (moyenne < 40) return;
    mesure.palier++;
    if (mesure.palier === 1) { finesse = 0.75; dimensionner(); }
    else if (mesure.palier === 2) onLent();
    else vivant = false;
  }

  function animer(dt) {
    let encore = false;
    const vers = (a, b, vitesse) => (Math.abs(b - a) < 0.004 ? b : a + (b - a) * (1 - Math.exp(-vitesse * dt)));
    Object.entries(cur.leve).forEach(([id, l]) => {
      const vise = etat.vue === "batiment" && survol?.bat === id && survol.etage !== undefined;
      if (vise) l.hn = survol.etage;
      const h = vers(l.h, vise ? 1 : 0, 9);
      if (h === l.h) return;
      l.h = h; ouvrir(batiments[id], l); encore = true;
    });
    const a = etat.vue === "site" || !etat.bat ? adresse : etat;
    const e = a && a.etage !== null && batiments[a.bat]?.etages[a.etage];
    if (e?.personnes) e.personnes.forEach((p, j) => {
      const vise = survol?.personne === j;
      const s = vers(p.scale.x, vise ? 1.45 : 1, 12);
      if (s !== p.scale.x) { p.scale.setScalar(s); encore = true; }
      p.userData.matiere.color.set(vise ? C.rouge : C.bleu);
    });
    if (etat.vue === "site" && !anim && defile !== suivi) { suivi = vers(suivi, defile, 5); cadrer(suivi); encore = true; }
    return encore;
  }

  function image(t) {
    boucle = 0;
    const actif = vivant && etat.vue !== "ecran";
    if (actif) surveiller(t - precedent);
    precedent = t;
    // Au repos, une trentaine d'images par seconde suffit
    if (actif && !anim && !montee && !sale && defile === suivi && t - dernier < 28) { reveiller(); return; }
    const dt = Math.min(100, Math.max(0, t - dernier)) / 1000;
    dernier = t;
    if (actif) { temps += dt; U.uTemps.value = temps; avancerVie(temps); sale = true; }
    if (animer(dt)) sale = true;
    if (montee) {
      const m = montee, k = borner((t - m.debut) / m.duree);
      cur.mont = U.uMont.value = m.de + (m.vers - m.de) * adoucir(k);
      if (k === 1) montee = null;
      sale = true;
    }
    if (anim) {
      const a = anim, k = borner((t - a.debut) / a.duree);
      a.pas(k);
      sale = true;
      if (k === 1) { anim = null; a.fini(); }
    }
    if (derive.distanceTo(souris) > 0.002) { derive.lerp(souris, 1 - Math.exp(-4 * dt)); sale = true; }
    if (sale) { sale = false; dessiner(); reveiller(); } else if (actif) reveiller();
  }
  function reveiller() { if (!boucle) boucle = requestAnimationFrame(image); }

  function dimensionner() {
    const l = toile.clientWidth || innerWidth, h = toile.clientHeight || innerHeight;
    // Derrière le verre du site, une image plus légère suffit
    rendu.setPixelRatio(Math.min(devicePixelRatio, etat.vue === "site" ? Math.min(1, finesse) : finesse));
    rendu.setSize(l, h, false);
    camera.aspect = l / h;
    camera.fov = Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) * Math.max(1, (camera.aspect < 1 ? 1.75 : 1.5) / camera.aspect))));
    U.uEchelle.value = (h * rendu.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    sale = true;
    reveiller();
  }

  /* Pointeur */
  const rayon = new THREE.Raycaster();
  function viser(ev) {
    const r = toile.getBoundingClientRect();
    rayon.setFromCamera(v2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
    for (const { object } of rayon.intersectObjects(Object.values(batiments).map((b) => b.racine), true)) {
      const vis = (o) => !o || (o.visible && vis(o.parent));
      if (!object.isMesh || !vis(object)) continue;
      if (etat.vue === "etage") {
        const zones = batiments[etat.bat].etages[etat.etage].zones || [];
        let o = object, personne;
        while (o) {
          if (o.userData.personne !== undefined) personne = o.userData.personne;
          const i = zones.indexOf(o);
          if (i >= 0) return { equipe: i, personne };
          o = o.parent;
        }
        continue;
      }
      const ch = object.userData.choix;
      if (ch?.bat && (etat.vue === "campus" || ch.bat === etat.bat)) return ch;
    }
    return null;
  }
  addEventListener("pointermove", (ev) => {
    if (ev.pointerType !== "mouse") return;
    if (!calme.matches) souris.set((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1);
    reveiller();
  });
  toile.addEventListener("pointermove", (ev) => { if (ev.pointerType === "mouse" && !anim && etat.vue !== "site") onSurvol(viser(ev)); });
  toile.addEventListener("click", (ev) => { if (!anim && etat.vue !== "site") { const c = viser(ev); if (c) onChoix(c); } });
  toile.addEventListener("pointerleave", () => { if (etat.vue !== "site") onSurvol(null); });
  addEventListener("resize", dimensionner);
  dimensionner();
  rafraichir();
  // Prépare toutes les matières d'avance, même celles encore cachées : pas d'à-coup à la première ouverture
  rendu.compile(scene, camera);

  const point = new THREE.Vector3();
  const centres = Object.fromEntries(Object.entries(batiments).map(([id, b]) => {
    const p = contourDe(b.f);
    return [id, p.reduce((s, q) => s.add(q), v2(0, 0)).divideScalar(p.length)];
  }));
  return {
    aller, installer,
    affiner: dimensionner,
    // Position dans le site : 0 pour l'accueil, puis 1 par section
    defiler(x) { if (calme.matches || !vivant) return; defile = Math.max(0, Math.min(PLANS.length - 1, x)); reveiller(); },
    survoler(s) { survol = s; rafraichir(); reveiller(); },
    // Position à l'écran d'un bâtiment, d'une équipe ou d'une personne
    projeter({ bat, etage, equipe, personne }) {
      const b = batiments[bat];
      if (!b) return null;
      if (personne !== undefined) {
        const p = b.etages[etage].personnes[personne];
        if (!p) return null;
        p.getWorldPosition(point);
        point.y += 1.15;
      } else if (equipe !== undefined) {
        const [x, z] = b.f.postes[equipe] || [];
        if (x === undefined) return null;
        point.set(x, etage * H + DALLE + 1.5, z);
      } else point.set(centres[bat].x, (b.niveaux + 1) * H + 0.9, centres[bat].y);
      point.project(camera);
      return { x: ((point.x + 1) / 2) * toile.clientWidth, y: ((1 - point.y) / 2) * toile.clientHeight, visible: point.z < 1 };
    }
  };
}

window.Campus = { creer };
