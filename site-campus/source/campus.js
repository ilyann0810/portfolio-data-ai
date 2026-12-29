/*
  Maquette 3D du campus. Après modification : npm install, puis npm run construire.
  Repère : x vers la droite, z vers la caméra, y vers le haut. Un étage fait H unités.
*/
import * as THREE from "three";
import { lumiereA } from "./lumiere.js";
import { creerVie } from "./vie.js";

const H = 1.05;
const DALLE = 0.16;
const C = {
  ciel: 0xd3e0ea, sol: 0xcfd5d3, pave: 0xd9dad3, herbe: 0x9db08c, route: 0xaab4bc,
  blanc: 0xf7f7f4, rose: 0xb98f83, verre: 0x33485a, verreClair: 0x6f8b9e, store: 0xe4e9ea,
  sombre: 0x2b3742, pin: 0x4f6b52, feuille: 0x7d9a68, tronc: 0x7a5b4d,
  bleu: 0x0050aa, jaune: 0xfff000, rouge: 0xe60a14
};

let graine = 7;
const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646;
const v2 = (x, z) => new THREE.Vector2(x, z);
const mat = (color, plus) => new THREE.MeshLambertMaterial({ color, ...plus });

/* ---------- Géométrie ---------- */

// Contour d'une aile de bâtiment autour d'un axe brisé
function bande(axe, largeur, marge = 0) {
  const d = largeur / 2 + marge;
  const p = axe.map(([x, z]) => v2(x, z));
  const n = p.length;
  const dir = p.slice(1).map((q, i) => q.clone().sub(p[i]).normalize());
  p[0].addScaledVector(dir[0], -marge);
  p[n - 1].addScaledVector(dir[n - 2], marge);
  const gauche = [], droite = [];
  p.forEach((q, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 2, i)];
    const na = v2(-a.y, a.x), nb = v2(-b.y, b.x);
    const m = na.clone().add(nb).normalize();
    const e = d / m.dot(na);
    gauche.push(q.clone().addScaledVector(m, e));
    droite.push(q.clone().addScaledVector(m, -e));
  });
  return gauche.concat(droite.reverse());
}

// Agrandit un polygone convexe depuis son centre
function elargir(poly, marge) {
  const c = poly.reduce((s, p) => s.add(p), v2(0, 0)).divideScalar(poly.length);
  return poly.map((p) => p.clone().add(v2(Math.sign(p.x - c.x) * marge, Math.sign(p.y - c.y) * marge)));
}

function extruder(poly, hauteur, rayon) {
  const s = new THREE.Shape();
  poly.forEach((p, i) => {
    const av = poly[(i + poly.length - 1) % poly.length], ap = poly[(i + 1) % poly.length];
    const e = p.clone().addScaledVector(av.clone().sub(p).normalize(), rayon);
    const o = p.clone().addScaledVector(ap.clone().sub(p).normalize(), rayon);
    if (i) s.lineTo(e.x, -e.y); else s.moveTo(e.x, -e.y);
    s.quadraticCurveTo(p.x, -p.y, o.x, -o.y);
  });
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: hauteur, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  g.userData.contour = s.getPoints(8).map((q) => new THREE.Vector3(q.x, 0, -q.y));
  return g;
}

function boite(l, h, p, materiau, x, y, z, ombre = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), materiau);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = ombre;
  return m;
}

function poutre(a, b, epaisseur, materiau) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(epaisseur, epaisseur * 1.6, a.distanceTo(b)), materiau);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  m.castShadow = true;
  return m;
}

function dedans(poly, x, z) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}

// Panneaux réguliers le long d'un contour (vitres, stores, fenêtres percées)
function panneaux(poly, { pas, largeur, hauteur, y, epaisseur, retrait, teintes, materiau }) {
  const poses = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const d = q.clone().sub(p), long = d.length() - retrait * 2;
    const nb = Math.floor(long / pas);
    if (nb < 1) return;
    d.normalize();
    for (let k = 0; k < nb; k++) {
      const t = retrait + (long - nb * pas) / 2 + pas * (k + 0.5);
      poses.push([p.x + d.x * t, p.y + d.y * t, -Math.atan2(d.y, d.x)]);
    }
  });
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(largeur, hauteur, epaisseur), materiau, poses.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  poses.forEach(([x, z, r], i) => {
    o.position.set(x, y, z); o.rotation.y = r; o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.set(teintes[Math.floor(hasard() * teintes.length)]));
  });
  return m;
}

// Fenêtres éclairées la nuit : un calque lumineux sur une partie des panneaux
function fenetresAllumees(vitres, etage) {
  const choisies = [];
  for (let i = 0; i < vitres.count; i++) if ((i * 7 + etage * 5 + (i >> 2)) % 5 < 2) choisies.push(i);
  const m = new THREE.InstancedMesh(vitres.geometry.clone().scale(0.94, 0.94, 1.35),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }), choisies.length);
  const pose = new THREE.Matrix4();
  choisies.forEach((i, j) => {
    vitres.getMatrixAt(i, pose);
    m.setMatrixAt(j, pose);
    m.setColorAt(j, new THREE.Color(j % 3 ? 0xffd98c : 0xffebc2));
  });
  m.position.copy(vitres.position);
  m.visible = false;
  return m;
}

/* ---------- Bâtiments ---------- */

const FORMES = {
  forum: {
    axe: [[-11, 8], [-4, -2.5], [8, -2.5]], largeur: 4, style: "balcons",
    vue: { p: [7, 11, 26], c: [-2.2, 2.7, 0.5] },
    coupe: { p: [4, 17, 13.5], c: [1.3, 3, 0] },
    postes: [[4.9, -2.5, 0], [0.3, -2.5, 0], [-8, 3.5, 0.983], [-10.4, 7.1, 0.983]]
  },
  laplace: {
    poly: [[12.6, -7], [17.4, -7], [16.6, 8], [14.2, 8]], style: "perce",
    vue: { p: [-1, 11, 25], c: [12, 2.2, 0.5] },
    coupe: { p: [12, 16, 13], c: [14, 3, 1] },
    postes: [[15, 4.5, 1.571], [15, 0.5, 1.571], [15, -3.8, 1.571]]
  },
  fond: { poly: [[-7, -13.5], [10, -13.5], [10, -9.5], [-7, -9.5]], style: "perce", niveaux: 5 },
  ouest: { poly: [[-22, -12], [-15, -12], [-15.5, 2], [-20.5, 2]], style: "perce", niveaux: 4 }
};

function contourDe(f, marge = 0) {
  return f.axe ? bande(f.axe, f.largeur, marge) : elargir(f.poly.map(([x, z]) => v2(x, z)), marge);
}

function construireBatiment(id, f, niveaux) {
  const racine = new THREE.Group();
  const etages = [];
  const balcons = f.style === "balcons";

  for (let k = 0; k <= niveaux + 1; k++) {
    const toit = k === niveaux + 1;
    const g = new THREE.Group();
    g.position.y = k * H;
    const m = {
      dalle: mat(C.blanc), noyau: mat(balcons || k === 0 ? C.verre : C.blanc),
      panneau: mat(0xffffff), ligne: new THREE.LineBasicMaterial({ color: C.sombre })
    };
    const recul = balcons && k === niveaux ? -0.7 : 0;
    const marge = !balcons ? 0.03 : toit ? -0.4 : k === 0 ? 0.1 : 0.55;

    const geoDalle = extruder(contourDe(f, marge), DALLE, balcons ? 0.9 : 0.05);
    const dalle = new THREE.Mesh(geoDalle, m.dalle);
    dalle.castShadow = dalle.receiveShadow = true;
    dalle.userData.choix = { bat: id, etage: Math.min(k, niveaux) };
    g.add(dalle);

    if (toit || (balcons && k > 0)) {
      [0.2, 0.36].forEach((y) => {
        const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(geoDalle.userData.contour), m.ligne);
        l.position.y = DALLE + y;
        g.add(l);
      });
    }

    const e = { g, m, dalle, base: k * H, noyau: null, vitres: null, plateau: null };
    if (!toit) {
      const contour = contourDe(f, recul);
      e.noyau = new THREE.Mesh(extruder(contour, H - DALLE, balcons ? 0.6 : 0.02), m.noyau);
      e.noyau.position.y = DALLE;
      e.noyau.castShadow = e.noyau.receiveShadow = true;
      e.noyau.userData.choix = { bat: id, etage: k };
      const vitre = balcons || k === 0;
      e.vitres = panneaux(contour, vitre
        ? { pas: 0.5, largeur: 0.45, hauteur: H - DALLE - 0.06, y: 0, epaisseur: 0.08, retrait: balcons ? 0.6 : 0.1, materiau: m.panneau,
            teintes: k === 0 ? [C.verre, C.verreClair, C.verreClair, C.store] : [C.verre, C.verre, C.verreClair, C.store, C.rose] }
        : { pas: 0.92, largeur: 0.5, hauteur: 0.62, y: 0, epaisseur: 0.08, retrait: 0.2, materiau: m.panneau,
            teintes: [C.verre, C.verre, C.verreClair] });
      e.vitres.position.y = DALLE + (H - DALLE) / 2;
      e.lumieres = fenetresAllumees(e.vitres, k);
      g.add(e.noyau, e.vitres, e.lumieres);
    }
    racine.add(g);
    etages.push(e);
  }
  return { id, f, racine, etages, niveaux, habillage: new THREE.Group() };
}

function habillerForum(b) {
  const bois = mat(C.rose);
  // Grandes poutres inclinées devant l'aile ouest, côté cour
  const a = new THREE.Vector3(-9.1, 0, 9.0), z = new THREE.Vector3(-3.1, 0, 0.1);
  const long = z.clone().sub(a).normalize();
  const dehors = new THREE.Vector3(-long.z, 0, long.x);
  if (dehors.x < 0) dehors.negate();
  for (let i = 0; i < 8; i++) {
    const pied = a.clone().lerp(z, i / 8).addScaledVector(dehors, 1.7);
    const tete = pied.clone().addScaledVector(dehors, -1.25).addScaledVector(long, 1.9).setY(H * 5.5);
    b.habillage.add(poutre(pied, tete, 0.15, bois));
  }
  b.racine.add(b.habillage);
  // Auvent de l'entrée, au creux des deux ailes
  const auvent = new THREE.Group();
  for (let i = 0; i < 6; i++) auvent.add(boite(5.2, 0.12, 0.16, bois, 0.8, H + 0.02, 0.4 + i * 0.5));
  [[-1.4, 2.8], [3, 2.8]].forEach(([x, zz]) => auvent.add(boite(0.12, H, 0.12, bois, x, H / 2, zz)));
  b.racine.add(auvent);
}

function habillerLaplace(b) {
  // Brise-soleil sur la proue vitrée
  const bois = mat(C.rose), verre = mat(C.verre);
  b.habillage.add(boite(2.2, H * (b.niveaux + 1) - 0.2, 0.1, verre, 15.4, (H * (b.niveaux + 1)) / 2, 8.02));
  for (let i = 1; i < (b.niveaux + 1) * 3; i++) b.habillage.add(boite(2.7, 0.05, 0.26, bois, 15.4, (i * H) / 3, 8.1, false));
  b.racine.add(b.habillage);
}

function passerelle() {
  const g = new THREE.Group(), blanc = mat(C.blanc), bois = mat(C.rose);
  const x0 = 8, x1 = 13, y = 2 * H, z = -2.6;
  const m = (x0 + x1) / 2, l = x1 - x0;
  g.add(boite(l, 0.22, 1.5, blanc, m, y + 0.08, z), boite(l, 0.22, 1.5, blanc, m, y + H + 0.1, z));
  g.add(boite(l, H - 0.2, 1.2, mat(C.verreClair, { transparent: true, opacity: 0.45 }), m, y + H / 2 + 0.08, z, false));
  const nb = 6;
  for (let i = 0; i < nb; i++) {
    const a = x0 + (l * i) / nb, b = a + l / nb;
    [z - 0.68, z + 0.68].forEach((zz) =>
      g.add(poutre(new THREE.Vector3(a, y + (i % 2 ? H : 0.15), zz), new THREE.Vector3(b, y + (i % 2 ? 0.15 : H), zz), 0.08, bois)));
  }
  return g;
}

/* ---------- Plateau de bureaux ---------- */

function amenager(b, numero, equipes, effectif) {
  const e = b.etages[numero];
  const plateau = new THREE.Group();
  plateau.position.y = DALLE;
  plateau.visible = false;
  const clair = mat(0xffffff), sombre = mat(C.sombre), peau = [0xe8b998, 0xa9745a, 0xf0cdb0, 0x6f4a3a].map((c) => mat(c));
  const solMat = mat(0xe3e6e6);
  const sol = new THREE.Mesh(extruder(contourDe(b.f, -0.05), 0.02, 0.6), solMat);
  sol.receiveShadow = true;
  plateau.add(sol);

  const zones = [], personnes = [];
  equipes.slice(0, b.f.postes.length).forEach((equipe, i) => {
    const [x, z, rot] = b.f.postes[i];
    const zone = new THREE.Group();
    zone.position.set(x, 0.02, z);
    zone.rotation.y = rot;
    const tapis = new THREE.Mesh(new THREE.BoxGeometry(4, 0.03, 3.2), mat(equipe.site ? C.jaune : 0xc9d2d6));
    tapis.receiveShadow = true;
    tapis.userData.equipe = i;
    zone.add(tapis);

    const ecran = new THREE.MeshBasicMaterial({ color: equipe.site ? C.bleu : 0x7c8a94 });
    [-0.95, 0.95].forEach((dx) => {
      zone.add(boite(1.5, 0.05, 1.1, clair, dx, 0.34, 0.25));
      [[-0.65, -0.2], [0.65, -0.2], [-0.65, 0.7], [0.65, 0.7]].forEach(([px, pz]) => zone.add(boite(0.05, 0.32, 0.05, sombre, dx + px, 0.17, pz)));
      [-0.36, 0.36].forEach((px) => {
        zone.add(boite(0.46, 0.27, 0.03, sombre, dx + px, 0.54, 0.25));
        [0.018, -0.018].forEach((pz) => zone.add(boite(0.42, 0.23, 0.005, ecran, dx + px, 0.54, 0.25 + pz, false)));
      });
    });

    const places = [];
    [-0.95, 0.95].forEach((dx) => [-0.36, 0.36].forEach((px) => [-0.62, 1.12].forEach((pz) => places.push([dx + px, pz]))));
    const nb = equipe.site ? Math.min(effectif, 8) : 4;
    places.sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, nb).forEach(([px, pz], j) => {
      const habit = mat(equipe.site ? [C.bleu, C.rouge, 0xffffff, C.pin][j % 4] : 0x98a5ad);
      const corps = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 4, 10), habit);
      corps.position.y = 0.36;
      const tete = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), equipe.site ? peau[j % 4] : mat(0xb4bec4));
      tete.position.y = 0.7;
      corps.castShadow = tete.castShadow = true;
      const personne = new THREE.Group();
      personne.position.set(px, 0, pz);
      personne.add(corps, tete);
      zone.add(personne);
      if (equipe.site) { personne.userData.personne = j; personnes.push(personne); }
    });

    if (equipe.site) {
      // Écran mural : la caméra y plonge pour ouvrir le site
      zone.add(boite(1.9, 1.05, 0.06, sombre, 0, 0.72, -1.42));
      zone.add(boite(1.8, 0.95, 0.01, new THREE.MeshBasicMaterial({ color: C.bleu, fog: false }), 0, 0.72, -1.382, false));
    }
    plateau.add(zone);
    zones.push(zone);
  });
  // Deux collègues qui passent dans l'allée
  const passants = b.f.axe ? [0, 1].map((i) => {
    const g = new THREE.Group(), gris = mat(i ? 0x7f8f9a : 0xa9b6be);
    const corps = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.24, 4, 10), gris);
    const tete = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), mat(0xb4bec4));
    corps.position.y = 0.3; tete.position.y = 0.64;
    g.add(corps, tete);
    g.position.set(-2 + i * 4, 0.02, -0.74);
    plateau.add(g);
    return g;
  }) : [];
  e.g.add(plateau);
  Object.assign(e, { plateau, zones, personnes, passants });
}

/* ---------- Jardin et quartier ---------- */

function paysage(scene, batiments) {
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat(C.sol));
  sol.rotation.x = -Math.PI / 2;
  sol.receiveShadow = true;
  scene.add(sol);

  const plat = (poly, couleur, y, r = 0.4) => {
    const m = new THREE.Mesh(extruder(poly.map(([x, z]) => v2(x, z)), 0.03, r), mat(couleur));
    m.position.y = y;
    m.receiveShadow = true;
    scene.add(m);
  };
  plat([[-25, -17], [20, -17], [20, 13], [-25, 13]], C.pave, 0.0);
  const jardins = [
    [[-5.6, 6.6], [-2.6, 2.6], [-0.6, 3.6], [-1.6, 8.6], [-6.8, 9.6]],
    [[0.6, 4.4], [6.4, 1.2], [11.4, 1.2], [11.6, 5.6], [2, 9.4]],
    [[-3.2, 10.6], [12.2, 7.4], [12.2, 12], [-3.4, 12]],
    [[-14.8, -8.6], [-8.6, -8.6], [-8.6, -4.4], [-14.4, 2]],
    [[-6.6, -8.4], [9, -8.4], [9, -5.8], [-5, -5.8]],
    [[-24.4, 4], [-15.6, 4], [-15.8, 12], [-24.4, 12]]
  ];
  jardins.forEach((j) => plat(j, C.herbe, 0.02, 0.7));
  plat([[-120, 16], [120, 16], [120, 20], [-120, 20]], C.route, 0.0, 0.01);
  plat([[23, -120], [27, -120], [27, 16.5], [23, 16.5]], C.route, 0.005, 0.01);
  for (let i = 0; i < 6; i++) plat([[4 + i * 0.7, 16.2], [4.35 + i * 0.7, 16.2], [4.35 + i * 0.7, 19.8], [4 + i * 0.7, 19.8]], 0xffffff, 0.02, 0.01);

  // Quartier alentour, volontairement neutre
  const voisin = mat(0xe6ebee);
  [[-38, -14, 10, 6, 16], [-36, 8, 9, 5, 12], [-22, -28, 14, 6, 8], [-3, -27, 12, 7, 8], [14, -28, 12, 5, 9], [36, -20, 9, 6, 14],
   [36, 0, 9, 5, 12], [32, -38, 14, 7, 9], [-42, -36, 14, 7, 10], [2, -44, 22, 8, 8], [54, -14, 10, 7, 20], [-56, -8, 10, 6, 22]
  ].forEach(([x, z, l, h, p]) => scene.add(boite(l, h, p, voisin, x, h / 2, z)));

  // Arbres
  const obstacles = batiments.map((b) => contourDe(b.f, 0.9));
  const libre = (x, z) => !obstacles.some((o) => dedans(o, x, z));
  const pins = [], feuillus = [];
  const semer = (poly, nb, liste) => {
    const p = poly.map(([x, z]) => v2(x, z));
    const xs = p.map((q) => q.x), zs = p.map((q) => q.y);
    for (let i = 0, t = 0; i < nb && t < 400; t++) {
      const x = Math.min(...xs) + hasard() * (Math.max(...xs) - Math.min(...xs));
      const z = Math.min(...zs) + hasard() * (Math.max(...zs) - Math.min(...zs));
      if (!dedans(p, x, z) || !libre(x, z)) continue;
      if (liste.some(([a, b]) => Math.hypot(a - x, b - z) < 1.1)) continue;
      liste.push([x, z, 0.75 + hasard() * 0.6]); i++;
    }
  };
  [5, 7, 9, 9, 7, 8].forEach((nb, i) => semer(jardins[i], nb, i < 3 ? pins : feuillus));
  for (let x = -40; x < 42; x += 3.4) if (Math.abs(x - 5.5) > 3) feuillus.push([x, 14.8, 0.9 + hasard() * 0.3]);
  for (let z = -30; z < 12; z += 3.6) feuillus.push([21.6, z, 0.9 + hasard() * 0.3]);

  const semis = (geo, materiau, poses) => {
    const m = new THREE.InstancedMesh(geo, materiau, poses.length);
    const o = new THREE.Object3D();
    poses.forEach(([x, y, z, sx, sy], i) => {
      o.position.set(x, y, z); o.scale.set(sx, sy, sx); o.rotation.y = hasard() * 6; o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  const boule = new THREE.IcosahedronGeometry(0.5, 1), tronc = new THREE.CylinderGeometry(0.045, 0.07, 1, 6);
  semis(tronc, mat(C.tronc), [...pins, ...feuillus].map(([x, z, t]) => [x, 0.6 * t, z, t, 1.2 * t]));
  semis(boule, mat(C.pin, { flatShading: true }), pins.flatMap(([x, z, t]) => [
    [x - 0.25 * t, 0.95 * t, z + 0.1, 1.15 * t, 0.55 * t], [x + 0.22 * t, 1.3 * t, z - 0.1, 1.1 * t, 0.55 * t], [x, 1.7 * t, z, 0.8 * t, 0.6 * t]]));
  semis(boule, mat(C.feuille, { flatShading: true }), feuillus.flatMap(([x, z, t]) => [
    [x, 1.35 * t, z, 0.95 * t, 1.35 * t], [x + 0.14 * t, 1.05 * t, z + 0.12, 0.75 * t, 0.8 * t]]));
}

/* ---------- Mise en scène ---------- */

const VUES = {
  ciel: { p: [7, 44, 40], c: [1, 0, 1] },
  campus: { p: [9, 20.5, 38], c: [3.3, 1, 0.4] }
};
const doux = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function creer(toile, contenu, { onSurvol, onChoix, onImage }) {
  const rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.ciel);
  scene.fog = new THREE.Fog(C.ciel, 50, 105);
  const ambiance = new THREE.HemisphereLight(0xf2f8ff, 0xb9b4a6, 2.1);
  scene.add(ambiance);
  const soleil = new THREE.DirectionalLight(0xfff4e2, 2.1);
  soleil.position.set(20, 30, 24);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(4096, 4096);
  Object.assign(soleil.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 1, far: 100 });
  soleil.shadow.normalBias = 0.05;
  scene.add(soleil);
  // Éclaire le plateau de l'équipe quand il fait nuit
  const plafonnier = new THREE.PointLight(0xffe2ae, 0, 14);
  scene.add(plafonnier);

  const batiments = {};
  contenu.campus.batiments.forEach((d) => {
    if (!FORMES[d.id]) return;
    const b = (batiments[d.id] = construireBatiment(d.id, FORMES[d.id], d.niveaux));
    Object.entries(d.etages || {}).forEach(([n, e]) => amenager(b, +n, e.equipes || [], contenu.equipe.length));
  });
  if (batiments.forum) habillerForum(batiments.forum);
  if (batiments.laplace) habillerLaplace(batiments.laplace);
  if (batiments.forum && batiments.laplace) scene.add(passerelle());
  const decor = ["fond", "ouest"].map((id) => construireBatiment(null, FORMES[id], FORMES[id].niveaux));
  const tous = [...Object.values(batiments), ...decor];
  tous.forEach((b) => scene.add(b.racine));
  paysage(scene, tous);
  const vie = creerVie(scene, { mat, boite, C, H });
  vie.avancer(0);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.2, 220);
  const etat = { vue: "logo", bat: null, etage: null };
  const cur = { p: new THREE.Vector3(...VUES.ciel.p), c: new THREE.Vector3(...VUES.ciel.c), leve: {} };
  Object.keys(batiments).forEach((id) => (cur.leve[id] = { v: 0, n: null, h: 0, hn: null }));
  let anim = null, sale = true, survol = null;
  const souris = v2(0, 0), derive = v2(0, 0);

  let nuit = 0, apercu = false;

  // v : ouverture de l'étage n. h : soulèvement des étages au-dessus de hn, au survol
  function ouvrir(b, { v, n, h, hn }) {
    b.etages.forEach((e, k) => {
      const dessus = n !== null && k > n, coupe = k === n;
      const o = dessus ? 1 - v : 1;
      e.g.position.y = e.base + (dessus ? v * v * (5 + (k - n) * 1.6) : 0) + (hn !== null && k > hn ? h * 0.42 : 0);
      const lueur = k === hn ? h : 0;
      e.m.noyau.emissive.set(0xffc43a).multiplyScalar(0.55 * lueur);
      e.m.panneau.emissive.set(0xffc43a).multiplyScalar(0.3 * lueur);
      e.g.visible = o > 0.02;
      Object.values(e.m).forEach((m) => {
        if (m.transparent !== o < 1) { m.transparent = o < 1; m.needsUpdate = true; }
        m.opacity = o;
      });
      if (e.noyau) e.noyau.visible = !(coupe && v > 0);
      if (e.vitres) {
        const s = coupe ? 1 - 0.78 * v : 1;
        e.vitres.scale.y = s;
        e.vitres.position.y = DALLE + ((H - DALLE) / 2) * s;
      }
      if (e.lumieres) allumer(e, coupe ? 1 - v : o);
      if (e.plateau) e.plateau.visible = coupe && v > 0;
    });
    b.habillage.visible = v < 0.05;
  }

  function allumer(e, opacite) {
    e.lumieres.material.opacity = nuit * opacite;
    e.lumieres.visible = nuit * opacite > 0.02;
  }

  // Heure réelle, ou ?heure=21:30 dans l'adresse, ou plein jour si contenu.js le demande
  function heure() {
    const m = /^(\d{1,2})[:h](\d{2})?$/.exec(new URLSearchParams(location.search).get("heure") || "");
    if (!m && contenu.campus.lumiere === "jour") return null;
    const d = new Date();
    if (m) d.setHours(+m[1], +(m[2] || 0), 0, 0);
    return d;
  }

  function eclairer() {
    const l = lumiereA(heure());
    nuit = l.nuit;
    scene.background.copy(l.ciel);
    scene.fog.color.copy(l.ciel);
    ambiance.color.copy(l.haut);
    ambiance.groundColor.copy(l.bas);
    ambiance.intensity = l.ambiance;
    soleil.color.copy(l.soleil);
    soleil.intensity = l.force;
    soleil.position.set(...l.position);
    decor.forEach((b) => b.etages.forEach((e) => { if (e.lumieres) allumer(e, 1); }));
    Object.entries(batiments).forEach(([id, b]) => ouvrir(b, cur.leve[id]));
    vie.eclairer(nuit);
    rendu.shadowMap.needsUpdate = true;
    sale = true;
  }

  function teinter() {
    Object.values(batiments).forEach((b) => b.etages.forEach((e, k) => {
      const d = contenu.campus.batiments.find((x) => x.id === b.id);
      const nomme = Boolean(d.etages && d.etages[k]);
      const vise = survol && survol.bat === b.id;
      const allume = etat.vue === "campus" ? vise
        : etat.vue === "batiment" && etat.bat === b.id && nomme;
      e.dalle.material.color.set(allume ? C.jaune : C.blanc);
    }));
    sale = true;
  }

  function vueDe(e) {
    if (e.vue === "logo") return VUES.ciel;
    if (e.vue === "campus") return VUES.campus;
    const f = FORMES[e.bat];
    if (e.vue === "batiment") return f.vue;
    if (e.vue === "etage") return f.coupe;
    const [x, z, r] = f.postes[e.poste || 0];
    const y = e.etage * H + DALLE + 0.74;
    const n = [Math.sin(r), Math.cos(r)];
    return { p: [x - n[0] * 0.95, y, z - n[1] * 0.95], c: [x - n[0] * 1.38, y, z - n[1] * 1.38] };
  }

  function aller(cible, duree) {
    const depuisSite = etat.vue === "site";
    Object.assign(etat, { bat: null, etage: null, poste: 0 }, cible);
    const v = vueDe(etat);
    const ouvert = etat.vue === "etage" || etat.vue === "site";
    const de = { p: cur.p.clone(), c: cur.c.clone(), leve: {} }, vers = {};
    Object.entries(cur.leve).forEach(([id, l]) => {
      de.leve[id] = l.v;
      vers[id] = ouvert && id === etat.bat ? 1 : 0;
      if (vers[id]) l.n = etat.etage;
    });
    const p1 = new THREE.Vector3(...v.p), c1 = new THREE.Vector3(...v.c);
    // Près de l'écran, la distance varie de façon géométrique : le zoom garde une vitesse régulière
    const ecran = depuisSite ? de.c : etat.vue === "site" ? c1 : null;
    const d0 = ecran ? de.p.distanceTo(ecran) : 0, d1 = ecran ? p1.distanceTo(ecran) : 0;
    const avance = (t) => {
      if (!ecran || Math.abs(d1 - d0) < 0.01) return doux(t);
      const e = t * t * (3 - 2 * t);
      return (d0 * Math.pow(d1 / d0, e) - d0) / (d1 - d0);
    };
    // Le regard se pose sur l'écran dès le début de la plongée, et ne le quitte qu'à la fin du retour
    const versEcran = (t) => { const e = Math.min(1, t / 0.45); return e * e * (3 - 2 * e); };
    const regard = (t) => (!ecran ? doux(t) : depuisSite ? 1 - versEcran(1 - t) : versEcran(t));
    survol = null;
    teinter();
    return new Promise((fini) => {
      if (anim) anim.fini();
      anim = {
        debut: performance.now(), duree, fini,
        pas(t) {
          const k = doux(t);
          cur.p.lerpVectors(de.p, p1, avance(t));
          cur.c.lerpVectors(de.c, c1, regard(t));
          Object.entries(cur.leve).forEach(([id, l]) => {
            const avant = l.v;
            l.v = de.leve[id] + (vers[id] - de.leve[id]) * k;
            if (l.v !== avant || t === 1) { ouvrir(batiments[id], l); rendu.shadowMap.needsUpdate = true; }
          });
        }
      };
      if (!duree) { anim.pas(1); anim = null; sale = true; dessiner(); fini(); }
      reveiller();
    });
  }

  function dessiner() {
    const calme = etat.vue === "site" ? 0 : 1;
    camera.position.copy(cur.p).add(new THREE.Vector3(derive.x * 1.6 * calme, -derive.y * 0.8 * calme, 0));
    camera.lookAt(cur.c);
    camera.updateMatrixWorld();
    rendu.render(scene, camera);
    onImage();
  }

  let boucle = 0, dernier = 0, precedent = 0, temps = 0, majLumiere = 0;
  let vivant = !matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Si le poste peine, on baisse la finesse de l'image, puis on fige le décor
  const mesure = { nb: 0, total: 0, palier: 0 };
  function surveiller(ecart) {
    if (ecart > 2000) return;
    mesure.nb++; mesure.total += ecart;
    // Bilan toutes les 45 images, ou dès 2 secondes si elles arrivent au compte-gouttes
    if (mesure.nb < 45 && (mesure.nb < 5 || mesure.total < 2000)) return;
    const moyenne = mesure.total / mesure.nb;
    mesure.nb = mesure.total = 0;
    if (moyenne < 45) return;
    if (mesure.palier++ === 0) { rendu.setPixelRatio(1); dimensionner(); }
    else vivant = false;
  }

  // Étages soulevés, équipe et passants. Renvoie true tant qu'un mouvement n'est pas terminé.
  function animer(dt, actif) {
    let encore = false;
    const vers = (a, b, vitesse) => (Math.abs(b - a) < 0.004 ? b : a + (b - a) * (1 - Math.exp(-vitesse * dt)));
    Object.entries(cur.leve).forEach(([id, l]) => {
      const vise = etat.vue === "batiment" && survol && survol.bat === id && survol.etage !== undefined;
      if (vise) l.hn = survol.etage;
      const h = vers(l.h, vise ? 1 : 0, 9);
      if (h === l.h) return;
      l.h = h;
      ouvrir(batiments[id], l);
      rendu.shadowMap.needsUpdate = encore = true;
    });
    const e = etat.bat && etat.etage !== null && batiments[etat.bat].etages[etat.etage];
    plafonnier.intensity = 0;
    if (e && e.plateau) {
      const [x, z] = batiments[etat.bat].f.postes[0];
      plafonnier.position.set(x - 1.5, e.base + 3, z + 0.6);
      plafonnier.intensity = 16 * nuit * cur.leve[etat.bat].v;
      e.personnes.forEach((p, j) => {
        const vise = etat.vue === "etage" && survol && survol.personne === j;
        const s = vers(p.scale.x, vise ? 1.3 : 1, 12);
        if (s !== p.scale.x) { p.scale.setScalar(s); encore = true; }
        if (actif) p.position.y = Math.max(0, Math.sin(temps * 1.6 + j * 2.1)) * 0.03;
      });
      if (actif) e.passants.forEach((p, i) => {
        p.position.x = 2.4 + Math.sin(temps * 0.13 + i * 2.6) * 4.6;
        p.position.y = 0.02 + Math.abs(Math.sin(temps * 5 + i)) * 0.03;
      });
    }
    return encore;
  }

  function image(t) {
    boucle = 0;
    const actif = vivant && (["campus", "batiment", "etage"].includes(etat.vue) || (etat.vue === "logo" && apercu));
    if (actif) surveiller(t - precedent);
    precedent = t;
    // Au repos, une trentaine d'images par seconde suffit
    if (actif && !anim && !sale && t - dernier < 28) { reveiller(); return; }
    const dt = Math.min(100, Math.max(0, t - dernier)) / 1000;
    dernier = t;
    if (t - majLumiere > 120000) { majLumiere = t; eclairer(); }
    if (actif) { temps += dt; vie.avancer(temps); sale = true; }
    if (animer(dt, actif)) sale = true;
    if (anim) {
      const a = anim, k = Math.min(1, Math.max(0, (t - a.debut) / a.duree));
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
    rendu.setSize(l, h, false);
    camera.aspect = l / h;
    // Garde la même largeur de champ sur un écran vertical
    camera.fov = Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) * Math.max(1, (camera.aspect < 1 ? 1.75 : 1.5) / camera.aspect))));
    // Laisse la place du panneau de gauche sur les écrans larges, du panneau du haut sur mobile
    if (l > 900) camera.setViewOffset(l, h, -0.1 * l, 0, l, h);
    else camera.setViewOffset(l, h, 0, -0.1 * h, l, h);
    camera.updateProjectionMatrix();
    sale = true;
    reveiller();
  }

  /* Pointeur */
  const rayon = new THREE.Raycaster();
  function viser(ev) {
    const r = toile.getBoundingClientRect();
    rayon.setFromCamera(v2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
    for (const { object } of rayon.intersectObjects(scene.children, true)) {
      const vis = (o) => !o || (o.visible && vis(o.parent));
      if (!object.isMesh || !vis(object)) continue;
      if (etat.vue === "etage") {
        if (object.userData.equipe !== undefined) return { equipe: object.userData.equipe };
        let o = object, personne;
        const zones = batiments[etat.bat].etages[etat.etage].zones || [];
        while (o) {
          if (o.userData.personne !== undefined) personne = o.userData.personne;
          const i = zones.indexOf(o);
          if (i >= 0) return { equipe: i, personne };
          o = o.parent;
        }
        return null;
      }
      const ch = object.userData.choix;
      if (ch && ch.bat && (etat.vue === "campus" || ch.bat === etat.bat)) return ch;
      if (!object.isInstancedMesh) return null;
    }
    return null;
  }
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  toile.addEventListener("pointermove", (ev) => {
    if (ev.pointerType !== "mouse") return;
    if (!calme.matches) souris.set((ev.clientX / innerWidth) * 2 - 1, (ev.clientY / innerHeight) * 2 - 1);
    if (!anim) onSurvol(viser(ev), toile);
    reveiller();
  });
  toile.addEventListener("click", (ev) => { if (!anim) { const c = viser(ev); if (c) onChoix(c); } });
  addEventListener("resize", dimensionner);
  toile.addEventListener("pointerleave", () => { souris.set(0, 0); onSurvol(null); reveiller(); });
  dimensionner();
  eclairer();
  majLumiere = performance.now();

  const point = new THREE.Vector3();
  const centres = Object.fromEntries(Object.entries(batiments).map(([id, b]) => {
    const p = contourDe(b.f);
    return [id, p.reduce((s, q) => s.add(q), v2(0, 0)).divideScalar(p.length)];
  }));
  return {
    aller,
    // Anime le campus derrière le logo entrouvert
    apercevoir(oui) { if (oui !== apercu) { apercu = oui; reveiller(); } },
    survoler(s) { survol = s; teinter(); reveiller(); },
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
      } else {
        const c = centres[bat];
        point.set(c.x, (b.niveaux + 1) * H + 0.9, c.y);
      }
      point.project(camera);
      return { x: ((point.x + 1) / 2) * toile.clientWidth, y: ((1 - point.y) / 2) * toile.clientHeight, visible: point.z < 1 };
    }
  };
}

window.Campus = { creer };
