/* Ce qui bouge sur le campus : piétons, véhicules, lampadaires. */
import * as THREE from "three";

const borner = (x) => Math.min(1, Math.max(0, x));

export function creerVie(scene, { mat, boite, C, H }) {
  const groupe = new THREE.Group();
  scene.add(groupe);
  const muet = (o) => { o.traverse((m) => { m.raycast = () => {}; m.castShadow = false; }); return o; };
  const ombre = new THREE.MeshBasicMaterial({ color: 0x1b2a3a, transparent: true, opacity: 0.2, depthWrite: false });

  /* Piétons. y : hauteur du sol, boucle : trajet fermé */
  const TRAJETS = [
    { boucle: true, y: 0.03, nb: 7, points: [[-4.6, 12.7], [-4.2, 10.7], [-2.7, 9.9], [-0.1, 8.7], [0, 5.5], [0.7, 3.3], [5.8, 0.6], [11.8, 0.3], [12.4, 3], [12.9, 7], [12.9, 12.6], [4, 12.7]] },
    { boucle: false, y: 0.03, nb: 6, points: [[-44, 13.5], [-15, 13.5], [15, 13.5], [44, 13.5]] },
    { boucle: false, y: 2 * H + 0.2, nb: 2, points: [[7.2, -2.6], [10.5, -2.6], [13.8, -2.6]] }
  ];
  const HABITS = [C.bleu, 0x5c6f7e, C.rouge, 0xf2f2ee, C.pin, 0xc9a24a, 0x2f3b4a];
  const PEAUX = [0xe8b998, 0xa9745a, 0xf0cdb0, 0x6f4a3a];
  const pietons = [];
  TRAJETS.forEach((t) => {
    const courbe = new THREE.CatmullRomCurve3(t.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), t.boucle, "catmullrom", 0.25);
    const long = courbe.getLength();
    for (let i = 0; i < t.nb; i++) {
      pietons.push({
        ...t, courbe, depart: (i + 0.37 * (i % 3)) / t.nb, sens: i % 2 ? 1 : -1,
        vitesse: (0.42 + 0.06 * (i % 4)) / long, cote: 0.16 * (i % 2 ? 1 : -1), phase: i * 1.7
      });
    }
  });
  const instances = (geo, materiau, couleurs) => {
    const m = new THREE.InstancedMesh(geo, materiau, pietons.length);
    if (couleurs) pietons.forEach((_, i) => m.setColorAt(i, new THREE.Color(couleurs[(i * 3 + 1) % couleurs.length])));
    m.frustumCulled = false;
    groupe.add(muet(m));
    return m;
  };
  const corps = instances(new THREE.CapsuleGeometry(0.11, 0.28, 4, 10), mat(0xffffff), HABITS);
  const tetes = instances(new THREE.SphereGeometry(0.095, 12, 8), mat(0xffffff), PEAUX);
  const taches = instances(new THREE.CircleGeometry(0.17, 14).rotateX(-Math.PI / 2), ombre);
  const o = new THREE.Object3D(), p = new THREE.Vector3(), d = new THREE.Vector3();
  const poser = (mesh, i, x, y, z, echelle) => {
    o.position.set(x, y, z); o.scale.setScalar(echelle); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
  };

  /* Véhicules. La voie proche de la caméra va vers la droite. */
  const verre = mat(C.verre), noir = mat(0x27313b), phare = new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), feu = new THREE.MeshBasicMaterial({ color: 0xd1232b });
  const roues = (g, xs, l) => xs.forEach((x) => [-l, l].forEach((z) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 14).rotateX(Math.PI / 2), noir);
    r.position.set(x, 0.17, z);
    g.add(r);
  }));
  const optiques = (g, avant, arriere, y, l) => [-l, l].forEach((z) =>
    g.add(boite(0.04, 0.1, 0.16, phare, avant, y, z), boite(0.04, 0.1, 0.16, feu, arriere, y, z)));
  const tache = (g, l, p2) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, p2).rotateX(-Math.PI / 2), ombre);
    m.position.y = 0.02;
    g.add(m);
  };
  const voiture = (couleur) => {
    const g = new THREE.Group(), tole = mat(couleur);
    g.add(boite(1.9, 0.32, 0.8, tole, 0, 0.34, 0), boite(1.05, 0.28, 0.7, verre, -0.08, 0.63, 0), boite(0.95, 0.05, 0.68, tole, -0.08, 0.79, 0));
    roues(g, [-0.58, 0.58], 0.38); optiques(g, 0.95, -0.95, 0.38, 0.27); tache(g, 2.1, 1.05);
    return g;
  };
  const camion = () => {
    const g = new THREE.Group();
    g.add(boite(3.3, 1.3, 1, mat(C.bleu), -0.55, 0.98, 0), boite(0.85, 1, 0.96, mat(0xf4f4f0), 1.62, 0.78, 0), boite(0.04, 0.4, 0.82, verre, 2.05, 0.98, 0));
    [1, -1].forEach((s) => {
      const disque = new THREE.Mesh(new THREE.CircleGeometry(0.46, 32), new THREE.MeshLambertMaterial({ color: C.jaune, side: THREE.DoubleSide }));
      const anneau = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 32), new THREE.MeshLambertMaterial({ color: C.rouge, side: THREE.DoubleSide }));
      disque.position.set(-0.55, 1, 0.505 * s); anneau.position.set(-0.55, 1, 0.51 * s);
      g.add(disque, anneau);
    });
    roues(g, [-1.75, -1.35, 1.55], 0.46); optiques(g, 2.05, -2.2, 0.42, 0.36); tache(g, 4.5, 1.25);
    return g;
  };
  const vehicules = [
    { g: camion(), z: 19, sens: 1, vitesse: 2.6, depart: 48 },
    { g: voiture(0xf0f1ee), z: 19, sens: 1, vitesse: 2.6, depart: 88 },
    { g: voiture(0x5f7d93), z: 17, sens: -1, vitesse: 3, depart: 20 },
    { g: voiture(C.rouge), z: 17, sens: -1, vitesse: 3, depart: 74 }
  ];
  vehicules.forEach((v) => { v.g.rotation.y = v.sens > 0 ? 0 : Math.PI; groupe.add(muet(v.g)); });

  /* Lampadaires */
  const globe = new THREE.MeshBasicMaterial({ color: 0xe8eef1 });
  for (let x = -22; x <= 20; x += 7) {
    groupe.add(muet(boite(0.06, 1.5, 0.06, noir, x, 0.75, 14.2)));
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), globe);
    s.position.set(x, 1.55, 14.2);
    groupe.add(muet(s));
  }

  return {
    avancer(t) {
      pietons.forEach((q, i) => {
        const u = (((q.depart + q.sens * q.vitesse * t) % 1) + 1) % 1;
        q.courbe.getPointAt(u, p);
        q.courbe.getTangentAt(u, d);
        const x = p.x - d.z * q.cote, z = p.z + d.x * q.cote;
        const e = q.boucle ? 1 : borner(Math.min(u, 1 - u) * 14);
        const pas = Math.abs(Math.sin(t * 5 + q.phase)) * 0.035;
        poser(corps, i, x, q.y + (0.27 + pas) * e, z, e);
        poser(tetes, i, x, q.y + (0.62 + pas) * e, z, e);
        poser(taches, i, x, q.y + 0.035, z, e);
      });
      [corps, tetes, taches].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
      vehicules.forEach((v) => {
        const s = (v.depart + v.vitesse * t) % 110;
        v.g.position.set(v.sens * (s - 55), 0.03, v.z);
        v.g.scale.setScalar(Math.max(0.001, borner(Math.min(s, 110 - s) / 6)));
      });
    },
    eclairer(nuit) {
      globe.color.set(0xe8eef1).lerp(new THREE.Color(0xffdf9a), nuit);
      ombre.opacity = 0.2 * (1 - 0.6 * nuit);
    }
  };
}
