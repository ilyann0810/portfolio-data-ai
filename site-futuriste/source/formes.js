/* Géométrie : contours de bâtiments et murs. */
import * as THREE from "three";

export const v2 = (x, z) => new THREE.Vector2(x, z);

// Contour d'une aile de bâtiment autour d'un axe brisé
function bande(axe, largeur, marge) {
  const d = largeur / 2 + marge;
  const p = axe.map(([x, z]) => v2(x, z)), n = p.length;
  const dir = p.slice(1).map((q, i) => q.clone().sub(p[i]).normalize());
  p[0].addScaledVector(dir[0], -marge);
  p[n - 1].addScaledVector(dir[n - 2], marge);
  const gauche = [], droite = [];
  p.forEach((q, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(n - 2, i)];
    const na = v2(-a.y, a.x), m = na.clone().add(v2(-b.y, b.x)).normalize(), e = d / m.dot(na);
    gauche.push(q.clone().addScaledVector(m, e));
    droite.push(q.clone().addScaledVector(m, -e));
  });
  return gauche.concat(droite.reverse());
}

export function contourDe(f, marge = 0) {
  if (f.axe) return bande(f.axe, f.largeur, marge);
  const p = f.poly.map(([x, z]) => v2(x, z));
  const c = p.reduce((s, q) => s.add(q), v2(0, 0)).divideScalar(p.length);
  return p.map((q) => v2(q.x + Math.sign(q.x - c.x) * marge, q.y + Math.sign(q.y - c.y) * marge));
}

export function contourArrondi(poly, rayon) {
  return poly.flatMap((p, i) => {
    const vers = (q) => p.clone().addScaledVector(q.clone().sub(p).normalize(), rayon);
    return new THREE.QuadraticBezierCurve(vers(poly[(i + poly.length - 1) % poly.length]), p, vers(poly[(i + 1) % poly.length])).getPoints(6);
  });
}

// Ruban vertical le long d'un contour. u suit la longueur du mur, v sa hauteur.
export function mur(contour, hauteur) {
  const aire = contour.reduce((s, p, i) => { const q = contour[(i + 1) % contour.length]; return s + p.x * q.y - q.x * p.y; }, 0);
  const sens = aire > 0 ? 1 : -1;
  const pos = [], nor = [], uv = [], idx = [];
  let u = 0;
  contour.forEach((p, i) => {
    const q = contour[(i + 1) % contour.length], l = p.distanceTo(q);
    if (l < 1e-4) return;
    const nx = (sens * (q.y - p.y)) / l, nz = (-sens * (q.x - p.x)) / l, b = pos.length / 3;
    pos.push(p.x, 0, p.y, q.x, 0, q.y, q.x, hauteur, q.y, p.x, hauteur, p.y);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    uv.push(u, 0, u + l, 0, u + l, 1, u, 1);
    idx.push(...(sens > 0 ? [b, b + 2, b + 1, b, b + 3, b + 2] : [b, b + 1, b + 2, b, b + 2, b + 3]));
    u += l;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export function dedans(poly, x, z) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}
