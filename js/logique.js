/* Matin clair — LOGIQUE
   Des fonctions de calcul uniquement : aucune ne touche à l'écran ni au stockage,
   ce qui permet de les tester seules (voir tests/logique.test.mjs). */

const JOUR = 864e5;
export const SEUIL_BAS = 3;            // une note « basse » est de 3 ou moins
export const SERIE_SOUTIEN = 4;        // nombre de notes finales basses de suite
export const DELAI_SOUTIEN = 7 * JOUR; // attente avant de remontrer le message
export const SEUIL_OBSERVATION = 5;    // rituels nécessaires pour afficher une observation
export const DELAI_SAUVEGARDE = 30 * JOUR;
export const PAUSE_ABSENCE = 15e3;     // au-delà de 15 s hors de l'écran, le minuteur se met en pause

export const estNote = n => Number.isInteger(n) && n >= 0 && n <= 10;

/* Date locale « AAAA-MM-JJ » d'un instant (heure du téléphone, pas l'heure universelle). */
export function jourLocal(ts) {
  const d = new Date(ts), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function minuitLocal(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
/* Nombre de jours de calendrier entre deux instants (arrondi : insensible au changement d'heure). */
export const ecartJours = (a, b) => Math.round((minuitLocal(b) - minuitLocal(a)) / JOUR);

/* Étape suivante (sens = 1) ou précédente (sens = -1). L'exercice est sauté si aucun n'a été choisi. */
export function etapeVoisine(liste, cle, sens, exercice) {
  let i = liste.indexOf(cle) + sens;
  if (liste[i] === 'exercice' && !exercice) i += sens;
  return liste[Math.max(0, Math.min(liste.length - 1, i))];
}

/* Faut-il montrer le message de soutien à la fin de ce rituel ?
   Oui si ses 4 dernières notes finales (lui compris) sont de 3 ou moins,
   et si le message n'a pas été montré depuis 7 jours.
   Un rituel sans note finale ne compte pas et ne casse pas la série. */
export function soutienAutomatique(rituels, courant, dernierAffichage, maintenant) {
  if (!courant || !estNote(courant.apres) || courant.apres > SEUIL_BAS) return false;
  if (dernierAffichage != null && maintenant - dernierAffichage < DELAI_SOUTIEN) return false;
  const notes = rituels.filter(r => estNote(r.apres)).sort((a, b) => a.debut - b.debut).slice(-SERIE_SOUTIEN);
  return notes.length === SERIE_SOUTIEN && notes.every(r => r.apres <= SEUIL_BAS);
}

/* Écart moyen avant/après par exercice, dès 5 rituels avec les deux notes. */
export function observations(rituels) {
  const par = {};
  for (const r of rituels) {
    if (!r.exercice || !estNote(r.avant) || !estNote(r.apres)) continue;
    (par[r.exercice] ??= []).push(r.apres - r.avant);
  }
  return Object.entries(par).filter(([, l]) => l.length >= SEUIL_OBSERVATION)
    .map(([exercice, l]) => ({ exercice, n: l.length, ecart: l.reduce((a, b) => a + b, 0) / l.length }));
}
export function phraseObservation(nom, ecart, n) {
  const v = Math.round(Math.abs(ecart) * 10) / 10;
  const nombre = v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (v === 0) return `Après ${nom}, ta note est restée la même en moyenne, sur ${n} rituels.`;
  return `Après ${nom}, ta note a ${ecart > 0 ? 'monté' : 'baissé'} de ${nombre} point${v >= 2 ? 's' : ''} en moyenne, sur ${n} rituels.`;
}

/* Où en est-on dans la respiration après t secondes ? */
export function phaseRespiration(t, inspire, expire) {
  const cycle = inspire + expire, c = Math.floor(t / cycle), r = t - c * cycle;
  return r < inspire
    ? { cycle: c, phase: 'inspire', reste: inspire - r, avancement: r / inspire }
    : { cycle: c, phase: 'expire', reste: cycle - r, avancement: (r - inspire) / expire };
}

/* Temps écoulé d'un minuteur, calculé à partir de l'heure réelle.
   m = { ecoule: millisecondes déjà comptées, depuis: instant du dernier départ ou null si en pause } */
export const ecouleMs = (m, maintenant) => m.ecoule + (m.depuis == null ? 0 : Math.max(0, maintenant - m.depuis));
/* Au retour sur l'écran : après une longue absence, on fige le minuteur à l'instant du départ. */
export function apresAbsence(m, cacheA, maintenant) {
  if (m.depuis == null || cacheA == null || maintenant - cacheA <= PAUSE_ABSENCE) return m;
  return { ecoule: ecouleMs(m, cacheA), depuis: null };
}

/* Bornes de la période affichée dans le journal. */
export function plageVue(vue, rituels, maintenant) {
  const fin = minuitLocal(maintenant) + JOUR;
  if (vue === '7' || vue === '30') return { debut: fin - Number(vue) * JOUR, fin };
  const premier = rituels.length ? Math.min(...rituels.map(r => r.debut)) : maintenant;
  return { debut: Math.min(minuitLocal(premier), fin - 7 * JOUR), fin };
}

/* Le rituel dont on peut demander « ta petite chose : faite ? » : le dernier qui a une intention,
   s'il date d'un jour précédent et n'a pas encore reçu de réponse. */
export function retourAttendu(rituels, maintenant) {
  const avec = rituels.filter(r => r.intention).sort((a, b) => a.debut - b.debut).at(-1);
  if (!avec || avec.retour || ecartJours(avec.debut, maintenant) < 1) return null;
  return avec;
}

export function rappelSauvegardeDu(d, maintenant) {
  if (!d.rituels.length) return false;
  const repere = Math.max(d.sauvegardeLe || 0, d.rappelLe || 0, Math.min(...d.rituels.map(r => r.debut)));
  return maintenant - repere > DELAI_SAUVEGARDE;
}

export function nouvelId(rituels, debut) {
  let id = 'r' + debut, n = 1;
  while (rituels.some(r => r.id === id)) id = 'r' + debut + '-' + (++n);
  return id;
}
