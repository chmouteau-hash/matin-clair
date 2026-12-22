/* Matin clair — AFFICHAGE
   Les outils communs à tous les écrans : fabrication des éléments, décor (ciel et soleil),
   sons, dessin des mouvements, échelle de 0 à 10. Aucune règle du rituel ici. */

export const $ = s => document.querySelector(s);
const SVG = 'http://www.w3.org/2000/svg';

/* Fabrique un élément. Les textes passent toujours par des nœuds de texte :
   ce que tu écris s'affiche tel quel et ne peut jamais être interprété comme du code HTML. */
export function h(balise, props, ...enfants) {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'value') e.value = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...enfants.flat(Infinity).filter(x => x != null && x !== false));
  return e;
}
/* Dessin vectoriel à partir d'un texte interne à l'application (jamais d'un texte saisi). */
export function svg(attributs, contenu) {
  const e = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
  e.innerHTML = contenu;
  return e;
}

/* ---------- Navigation entre écrans ---------- */
export const ecrans = {};
export const etat = { ecran: '', donnees: null, stockage: null, majPrete: null, alerte: null, versionSW: '' };
let quitter = null; // nettoyage de l'écran en cours (arrêt d'un minuteur, par exemple)
export function aller(nom, ...args) {
  quitter?.(); quitter = null;
  etat.ecran = nom;
  ecrans[nom](...args);
}
export const aLaSortie = f => { quitter = f; };

const vue = () => $('#vue');
export function poser(...noeuds) {
  vue().replaceChildren(...noeuds.flat(Infinity).filter(Boolean));
  $('main').scrollTop = 0;
  const t = vue().querySelector('h1');
  if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
}
export const bouton = (texte, action, classe = '', props = {}) => h('button', { type: 'button', class: classe, onclick: action, ...props }, texte);
export const rang = (...e) => h('div', { class: 'rang' }, ...e);

/* ---------- Décor : le ciel s'éclaire et le soleil monte au fil du rituel ---------- */
export const animationsReduites = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function decor(p, bras = false, taille = 'grand') {
  document.body.dataset.scene = taille;
  $('#aube').style.opacity = Math.min(1, p * 2.2);
  $('#etoiles').style.opacity = 1 - Math.min(1, p * 2.5);
  $('#jour').style.opacity = Math.max(0, p * 1.7 - .7);
  $('#soleil').style.transform = `translate(272px,${215 - p * 125}px)`;
  $('#bras-g').style.transform = `rotate(${bras ? 112 : 8}deg)`;
  $('#bras-d').style.transform = `rotate(${bras ? -112 : -8}deg)`;
}
/* Taille du soleil pendant la respiration (1 = taille normale). */
export function soleil(echelle) {
  for (const id of ['#disque', '#halo']) $(id).style.transform = `scale(${animationsReduites() ? 1 : echelle})`;
}
export function pas(i, n) {
  $('#pas').replaceChildren(...Array.from({ length: n }, (_, k) => h('i', { class: k <= i ? 'ok' : '' })));
}

/* ---------- Thème clair ou sombre ---------- */
export function appliquerTheme(choix) {
  const sombre = choix === 'sombre' || (choix !== 'clair' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = sombre ? 'sombre' : 'clair';
  $('meta[name=theme-color]').content = sombre ? '#12323f' : '#f5eee4';
}

/* ---------- Sons doux, fabriqués par le navigateur : aucun fichier audio ---------- */
let audio = null;
export function reveilAudio() {
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.().catch(() => {}); } catch { audio = null; }
}
export function tinter(notes, force = .14) {
  if (!etat.donnees.reglages.son || !audio) return;
  try {
    notes.forEach((hz, k) => {
      const t = audio.currentTime + .03 + k * .45, o = audio.createOscillator(), v = audio.createGain();
      o.frequency.value = hz;
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(force, t + .03); v.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
      o.connect(v).connect(audio.destination); o.start(t); o.stop(t + 1.7);
    });
  } catch { /* pas de son : le guidage reste entièrement lisible à l'écran */ }
}
export const SON_CHANGEMENT = [523], SON_FIN = [523, 659, 784];

/* ---------- Écran allumé pendant les exercices (si le navigateur le permet) ---------- */
let verrou = null, verrouVoulu = false;
export async function garderEcranAllume(oui) {
  verrouVoulu = oui;
  try {
    if (oui && !verrou && document.visibilityState === 'visible') {
      const v = await navigator.wakeLock?.request('screen');
      if (!v) return;
      if (!verrouVoulu) { v.release(); return; }
      verrou = v; v.addEventListener('release', () => { if (verrou === v) verrou = null; });
    } else if (!oui && verrou) { const v = verrou; verrou = null; await v.release(); }
  } catch { /* refusé ou non disponible : l'exercice continue, l'écran suivra le réglage du téléphone */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && verrouVoulu) garderEcranAllume(true); });

/* ---------- Échelle de 0 à 10 ---------- */
export function echelle(valeur, surChoix, { label = 'Note de 0 à 10', vide = false } = {}) {
  const groupe = h('div', { class: 'note', role: 'group', 'aria-label': label });
  const marquer = v => groupe.querySelectorAll('button').forEach(b => {
    const sel = (b.dataset.n === '' ? null : Number(b.dataset.n)) === v;
    b.classList.toggle('sel', sel); b.setAttribute('aria-pressed', sel);
  });
  for (let n = 0; n <= 10; n++) groupe.append(h('button', { type: 'button', 'data-n': n, onclick: () => { marquer(n); surChoix(n); } }, String(n)));
  if (vide) groupe.append(h('button', { type: 'button', 'data-n': '', 'aria-label': 'Pas de note', onclick: () => { marquer(null); surChoix(null); } }, '–'));
  marquer(valeur ?? null);
  return h('div', {}, groupe, h('div', { class: 'bornes' }, h('span', {}, '0 : très mal'), h('span', {}, '10 : très bien')));
}

/* ---------- Dessin d'un mouvement : un bonhomme en traits simples ---------- */
export function figure(pose, assis) {
  const p = pose || {}, hanche = assis ? 84 : 80, dx = p.tete || 0;
  const bras = (pts, cote) => {
    const ep = [60 + cote * 9, 39], l = pts || [[60 + cote * 14, 57], [60 + cote * 15, 74]];
    return `<polyline points="${[ep, ...l].map(q => q.join(',')).join(' ')}"/>` + (p.mains ? `<circle cx="${l[1][0]}" cy="${l[1][1]}" r="4.5" class="vide"/>` : '');
  };
  let jambes;
  if (assis) {
    const g = p.jambes === 'marche' ? '60,84 45,80 45,108' : '60,84 46,92 46,128';
    jambes = `<path class="siege" d="M34 91H86M36 91V128M84 91V128"/><polyline points="${g}"/><polyline points="60,84 74,92 74,128"/>`
      + (p.jambes === 'pointes' ? '<path d="M40 124l6-4M68 124l6-4" class="fin"/>' : '');
  } else if (p.jambes === 'marche') jambes = '<polyline points="60,80 47,98 51,114"/><polyline points="60,80 68,128"/>';
  else if (p.jambes === 'pointes') jambes = '<polyline points="60,80 53,122"/><polyline points="60,80 67,122"/><path d="M48 128h24" class="fin"/>';
  else jambes = '<polyline points="60,80 52,128"/><polyline points="60,80 68,128"/>';
  const appui = p.appui && !assis ? '<path class="siege" d="M98 54V128M90 128h16"/>' : '';
  const fleches = (p.fleches || []).filter(() => !(assis && p.jambes === 'pointes'))
    .map(d => `<path class="fleche" d="${d}" marker-end="url(#pointe)"${p.double ? ' marker-start="url(#pointe)"' : ''}/>`).join('');
  return svg({ viewBox: '0 -6 120 140', class: 'figure', 'aria-hidden': 'true', focusable: 'false' },
    `<defs><marker id="pointe" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="pointe"/></marker></defs>
     ${appui}${jambes}<line x1="${60 + dx / 2}" y1="31" x2="60" y2="${hanche}" class="tronc"/>${bras(p.g, -1)}${bras(p.d, 1)}
     <circle cx="${60 + dx}" cy="20" r="9" class="tetef"/>${fleches}`);
}

export const dateLongue = t => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
export const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
