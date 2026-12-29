/* Pictogrammes des projets, dans un cadre de 100 x 60. e = encre, f = fond. */
const MOTIFS = {
  courbe: (e) => `
    <path d="M4 52C18 50 22 30 34 32S52 46 62 26" fill="none" stroke="${e}" stroke-width="5" stroke-linecap="round"/>
    <path d="M62 26C70 10 82 14 95 6" fill="none" stroke="${e}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/>
    <circle cx="62" cy="26" r="7" fill="${e}"/>`,
  cadres: (e) => `
    <g fill="${e}"><rect x="10" y="22" width="18" height="30"/><circle cx="52.500" cy="40" r="7"/></g>
    <g fill="none" stroke="${e}" stroke-width="3">
      <rect x="3" y="14" width="32" height="44"/><rect x="41" y="25" width="23" height="33"/>
      <rect x="70" y="14" width="26" height="44" stroke-dasharray="6 5"/></g>`,
  bulle: (e, f) => `
    <path d="M12 2h76a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H46L30 58V44H12a8 8 0 0 1-8-8V10a8 8 0 0 1 8-8z" fill="${e}"/>
    <g fill="${f}"><circle cx="30" cy="23" r="5"/><circle cx="50" cy="23" r="5"/><circle cx="70" cy="23" r="5"/></g>`,
  document: (e) => `
    <path d="M28 2h32l14 14v42H28z" fill="none" stroke="${e}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M38 22h16M38 33h26" stroke="${e}" stroke-width="4"/><rect x="48" y="42" width="17" height="8" fill="${e}"/>`,
  trajet: (e) => `
    <path d="M12 50 30 14 54 40 88 12" fill="none" stroke="${e}" stroke-width="4" stroke-linejoin="round"/>
    <g fill="${e}"><rect x="3" y="41" width="18" height="17"/><circle cx="30" cy="14" r="8"/><circle cx="54" cy="40" r="8"/><circle cx="88" cy="12" r="8"/></g>`,
  barres: (e) => `
    <g fill="${e}"><rect x="6" y="6" width="16" height="52"/><rect x="30" y="18" width="16" height="40"/><rect x="54" y="32" width="16" height="26"/></g>
    <rect x="79.500" y="33.500" width="13" height="23" fill="none" stroke="${e}" stroke-width="3" stroke-dasharray="5 4"/>`,
  etoiles: (e) => [18, 50, 82].map((x, i) => `
    <path transform="translate(${x} 30)" d="M0-15 4.400-5 15-4 7 3.400 9.400 14 0 8.400-9.400 14-7 3.400-15-4-4.400-5z"
      fill="${i < 2 ? e : "none"}" stroke="${e}" stroke-width="3" stroke-linejoin="round"/>`).join("")
};

function encreSur(couleur) {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * v + 0.114 * b > 150 ? "#00356F" : "#FFFFFF";
}

function dessinerMotif(projet) {
  const motif = MOTIFS[projet.motif] || MOTIFS.barres;
  return `<svg viewBox="-2 -2 104 64" aria-hidden="true" focusable="false">${motif(encreSur(projet.couleur), projet.couleur)}</svg>`;
}
