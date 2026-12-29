/* Lumière du campus selon la position réelle du soleil à Châtenay-Malabry. */
import { Color } from "three";

const LATITUDE = 48.77, LONGITUDE = 2.27, RAD = Math.PI / 180;

const TEINTES = {
  jour: { ciel: 0xd3e0ea, haut: 0xf2f8ff, bas: 0xb9b4a6, ambiance: 2.1, soleil: 0xfff4e2, force: 2.1, nuit: 0 },
  dore: { ciel: 0xeccfba, haut: 0xffeadc, bas: 0xb0a59c, ambiance: 1.6, soleil: 0xffbf85, force: 2.1, nuit: 0.5 },
  nuit: { ciel: 0x2b4263, haut: 0x9db4e0, bas: 0x56627a, ambiance: 1.25, soleil: 0xb9caff, force: 0.9, nuit: 1 }
};

function soleilA(date) {
  const debut = Date.UTC(date.getUTCFullYear(), 0, 0);
  const jour = Math.floor((date - debut) / 864e5);
  const declinaison = -23.44 * Math.cos((2 * Math.PI * (jour + 10)) / 365) * RAD;
  const heure = date.getUTCHours() + date.getUTCMinutes() / 60 + LONGITUDE / 15;
  const angle = 15 * (heure - 12);
  const sinus = Math.sin(LATITUDE * RAD) * Math.sin(declinaison)
    + Math.cos(LATITUDE * RAD) * Math.cos(declinaison) * Math.cos(angle * RAD);
  return { hauteur: Math.asin(sinus) / RAD, angle };
}

function melanger(a, b, k) {
  const r = {};
  for (const c of ["ciel", "haut", "bas", "soleil"]) r[c] = new Color(a[c]).lerp(new Color(b[c]), k);
  for (const c of ["ambiance", "force", "nuit"]) r[c] = a[c] + (b[c] - a[c]) * k;
  return r;
}

export function lumiereA(date) {
  if (!date) return { ...melanger(TEINTES.jour, TEINTES.jour, 0), position: [20, 30, 24] };
  const { hauteur, angle } = soleilA(date);
  const { jour, dore, nuit } = TEINTES;
  const teinte = hauteur >= 10 ? melanger(jour, jour, 0)
    : hauteur >= 2 ? melanger(dore, jour, (hauteur - 2) / 8)
    : hauteur >= -7 ? melanger(nuit, dore, (hauteur + 7) / 9)
    : melanger(nuit, nuit, 0);
  // Le matin à droite, le soir à gauche ; jamais assez bas pour noyer la cour dans l'ombre
  const x = Math.max(-26, Math.min(26, -angle * 0.55));
  const position = hauteur < -2 ? [12, 32, 24] : [x, 20 + Math.min(14, Math.max(0, hauteur) * 0.6), 24];
  return { ...teinte, position };
}
