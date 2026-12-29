/* Matières de l'hologramme. Toutes partagent le temps et la hauteur de construction. */
import * as THREE from "three";

export const U = { uTemps: { value: 0 }, uMont: { value: 0 }, uEchelle: { value: 900 } };
const couleurDe = (c) => ({ value: new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255) });

const COMMUN = `
  uniform float uTemps, uMont;
  varying vec3 vMonde, vNorm; varying vec2 vUv; varying vec3 vTeinte;
  float brouille(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float loin() { return 1.0 - smoothstep(48.0, 96.0, distance(cameraPosition, vMonde)); }
  // Hauteur atteinte par la construction
  float front() { return uMont >= 1.0 ? 999.0 : mix(-0.5, 8.5, uMont); }`;

const SOMMET = `
  varying vec3 vMonde, vNorm; varying vec2 vUv; varying vec3 vTeinte;
  void main() {
    vec4 p = vec4(position, 1.0); vec3 n = normal; vTeinte = vec3(1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vTeinte = instanceColor;
    #endif
    p = modelMatrix * p;
    vMonde = p.xyz; vNorm = mat3(modelMatrix) * n; vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const matiere = (uniforms, fragmentShader, plus) => new THREE.ShaderMaterial({
  uniforms: { ...U, ...uniforms }, vertexShader: SOMMET, fragmentShader: COMMUN + fragmentShader, transparent: true, ...plus });

// Verre : pâle de face, brillant sur les bords. fenetres : pas des vitres, 0 pour un verre uni.
export const verre = ({ couleur, alpha, bord, fenetres = 0, graine = 0 }) => matiere(
  { uCouleur: couleurDe(couleur), uAlpha: { value: alpha }, uBord: { value: bord }, uFenetres: { value: fenetres }, uGraine: { value: graine },
    uOpacite: { value: 1 }, uLueur: { value: 0 } }, `
  uniform vec3 uCouleur; uniform float uAlpha, uBord, uFenetres, uGraine, uOpacite, uLueur;
  void main() {
    float reste = front() - vMonde.y;
    if (reste < 0.0) discard;
    vec3 c = uCouleur; float a = uAlpha;
    if (uBord > 0.0) a += pow(1.0 - abs(dot(normalize(cameraPosition - vMonde), normalize(vNorm))), 2.5) * uBord;
    if (uFenetres > 0.0) {
      float u = vUv.x / uFenetres, i = floor(u), f = fract(u), fin = fwidth(u);
      float h = brouille(vec2(i, uGraine));
      // Chaque fenêtre s'allume et s'éteint à son rythme
      float allumee = step(0.6, brouille(vec2(i, uGraine + floor(uTemps / 9.0 + h * 9.0))));
      float montant = 1.0 - smoothstep(0.05, 0.05 + fin, min(f, 1.0 - f));
      float net = clamp(1.4 - fin * 2.0, 0.0, 1.0);
      c = mix(mix(vec3(0.02, 0.26, 0.62), uCouleur, h * 0.45), vec3(0.88, 0.97, 1.0), allumee * 0.72);
      a = uAlpha * 1.9 + allumee * uAlpha * 0.9 + (a - uAlpha);
      c = mix(c, vec3(0.75, 0.91, 1.0), montant * net * 0.7);
      a = max(a, montant * net * uAlpha * 2.2);
    }
    // Lumière de balayage qui remonte les façades
    float s = exp(-pow((vMonde.y - mod(uTemps * 1.3, 18.0)) * 4.0, 2.0)) * step(uMont, 1.0);
    float e = smoothstep(0.55, 0.0, reste);
    c = mix(c, vec3(0.9, 0.98, 1.0), max(e, s * 0.7));
    a = max(a, max(e * 0.95, s * uAlpha * 1.6));
    c = mix(c, mix(vec3(1.0, 0.94, 0.0), vec3(1.0, 1.0, 0.78), smoothstep(0.45, 1.0, dot(c, vec3(0.333))) * 0.75), uLueur);
    a = mix(a, min(0.97, 0.62 + a), uLueur);
    gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * uOpacite * loin());
  }`);

// Lumière pleine : personnes, écrans, lignes
export const lumiere = (couleur, alpha, Type = THREE.MeshBasicMaterial) => new Type({ color: couleur, transparent: true, opacity: alpha });

// Sol : trame de points et onde de radar partie du Forum
export const sol = () => matiere({}, `
  void main() {
    vec2 p = vMonde.xz; float d = length(p - vec2(-2.0, 0.0));
    if (d > uMont * 110.0) discard;
    vec2 g = abs(fract(p + 0.5) - 0.5); float fin = fwidth(p.x) + fwidth(p.y);
    float trame = (1.0 - smoothstep(0.05, 0.05 + fin, length(g))) * clamp(1.3 - fin * 2.2, 0.0, 1.0);
    vec2 q = abs(fract(p / 8.0 + 0.5) - 0.5) * 8.0;
    float carte = 1.0 - smoothstep(0.02, 0.02 + fin, min(q.x, q.y));
    float r = mod(uTemps * 6.0, 90.0), onde = d < r ? exp((d - r) * 0.35) : 0.0;
    float bordure = uMont < 1.0 ? smoothstep(6.0, 0.0, uMont * 110.0 - d) : 0.0;
    float a = trame * (0.34 + onde * 0.6) + carte * 0.1 + onde * 0.13 * exp(-d * 0.02) + bordure * 0.35;
    gl_FragColor = vec4(mix(vec3(0.45, 0.74, 1.0), vec3(0.9, 0.98, 1.0), onde), a * loin());
  }`, { depthWrite: false });

export const points = (couleur, alpha, taille) => new THREE.ShaderMaterial({
  uniforms: { ...U, uCouleur: couleurDe(couleur), uAlpha: { value: alpha }, uTaille: { value: taille } },
  vertexShader: `
    uniform float uEchelle, uTaille; varying vec3 vMonde;
    void main() {
      vMonde = position;
      vec4 p = viewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(uTaille * uEchelle / -p.z, 1.0, 9.0);
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform vec3 uCouleur; uniform float uAlpha, uMont; varying vec3 vMonde;
    void main() {
      if (uMont < 1.0 && vMonde.y > mix(-0.5, 8.5, uMont)) discard;
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      gl_FragColor = vec4(uCouleur, uAlpha * (1.0 - smoothstep(48.0, 96.0, distance(cameraPosition, vMonde))));
    }`,
  transparent: true, depthWrite: false
});

export const trainee = () => matiere({}, `
  void main() { gl_FragColor = vec4(mix(vTeinte, vec3(1.0), pow(vUv.x, 12.0)), pow(vUv.x, 2.2) * loin() * smoothstep(0.5, 1.0, uMont)); }`,
  { depthWrite: false, side: THREE.DoubleSide });

// Fond : bleu Lidl éclairé par deux lampes froides
export const FOND = new THREE.ShaderMaterial({
  uniforms: U, depthTest: false, depthWrite: false,
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
  fragmentShader: `
    uniform float uTemps; varying vec2 vUv;
    float halo(vec2 c, float r) { return exp(-dot(vUv - c, vUv - c) / (r * r)); }
    void main() {
      vec3 c = mix(vec3(0.0, 0.09, 0.27), vec3(0.0, 0.24, 0.55), smoothstep(-0.1, 1.0, vUv.y));
      float t = uTemps * 0.12;
      c += vec3(0.0, 0.17, 0.30) * halo(vec2(0.62 + 0.10 * sin(t), 0.92 + 0.05 * cos(t * 1.3)), 0.44);
      c += vec3(0.05, 0.22, 0.22) * halo(vec2(0.98 + 0.05 * cos(t), 0.70 + 0.05 * sin(t * 0.8)), 0.26);
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
      gl_FragColor = vec4(c, 1.0);
    }`
});
