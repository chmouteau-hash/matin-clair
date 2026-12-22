/* Matin clair — STOCKAGE
   Lecture, écriture, migration et sauvegarde des données. Tout reste dans le navigateur du téléphone
   (localStorage : un petit espace de stockage propre à chaque site).
   Toutes les clés commencent par « matin-clair: » pour ne jamais toucher aux données de Palier,
   qui partage le même espace sur GitHub Pages. */
import { PHRASES_DEFAUT, EXERCICES } from './contenu.js';
import { estNote, jourLocal } from './logique.js';

export const FORMAT = 2; // numéro du format des données ; à augmenter si leur structure change
export const PREFIXE = 'matin-clair:';
export const CLES = {
  donnees: PREFIXE + 'donnees',
  enCours: PREFIXE + 'en-cours',                       // rituel commencé, pour pouvoir le reprendre
  avantMigration: PREFIXE + 'copie-avant-migration',
  avantRestauration: PREFIXE + 'copie-avant-restauration',
  illisible: PREFIXE + 'copie-illisible',
  v1: PREFIXE + 'v1'                                    // clé de la version 1, lue mais jamais modifiée
};

const texte = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const instant = v => Number.isFinite(v) && v > 0 ? v : null;
const liste = (v, defaut) => {
  const l = Array.isArray(v) ? v.map(x => texte(x, 200)).filter(Boolean).slice(0, 30) : [];
  return l.length ? l : [...defaut];
};

export function donneesVides() {
  return {
    format: FORMAT,
    reglages: { son: true, theme: 'auto', assis: false, phrases: [...PHRASES_DEFAUT.phrases], douces: [...PHRASES_DEFAUT.douces] },
    rituels: [],
    proche: { prenom: '', numero: '' },
    dernierExercice: null,
    soutienVuLe: null,
    sauvegardeLe: null,
    rappelLe: null
  };
}

function rituelValide(r, vus) {
  if (!r || typeof r !== 'object' || !instant(r.debut)) return null;
  const avant = estNote(r.avant) ? r.avant : null, apres = estNote(r.apres) ? r.apres : null;
  let id = texte(r.id, 40) || 'r' + r.debut, n = 1;
  while (vus.has(id)) id = 'r' + r.debut + '-' + (++n);
  vus.add(id);
  return {
    id, debut: r.debut, jour: jourLocal(r.debut),
    mode: r.mode === 'court' ? 'court' : 'complet',
    avant, apres,
    exercice: Object.hasOwn(EXERCICES, r.exercice) ? r.exercice : null,
    intention: texte(r.intention, 140), reussite: texte(r.reussite, 300),
    retour: ['faite', 'partie', 'non', 'ignore'].includes(r.retour) ? r.retour : null
  };
}

/* Remet n'importe quel objet au format 2, en écartant ce qui n'est pas valide.
   Renvoie aussi le nombre d'entrées écartées. */
export function normaliser(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.rituels)) throw new Error('structure');
  const d = donneesVides(), g = o.reglages || {}, vus = new Set();
  d.reglages = {
    son: g.son !== false, theme: ['auto', 'clair', 'sombre'].includes(g.theme) ? g.theme : 'auto', assis: g.assis === true,
    phrases: liste(g.phrases, PHRASES_DEFAUT.phrases), douces: liste(g.douces, PHRASES_DEFAUT.douces)
  };
  d.rituels = o.rituels.slice(0, 5000).map(r => rituelValide(r, vus)).filter(Boolean).sort((a, b) => a.debut - b.debut);
  d.proche = { prenom: texte(o.proche?.prenom, 40), numero: texte(o.proche?.numero, 25).replace(/[^\d+ .()-]/g, '') };
  d.dernierExercice = Object.hasOwn(EXERCICES, o.dernierExercice) ? o.dernierExercice : null;
  d.soutienVuLe = instant(o.soutienVuLe); d.sauvegardeLe = instant(o.sauvegardeLe); d.rappelLe = instant(o.rappelLe);
  return { donnees: d, ecartes: o.rituels.length - d.rituels.length };
}

/* Format de la version 1 : { phrases, douces, son, jours: [{ t, mode, avant, apres, besoin, intention, reussite }] } */
export function convertirV1(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.jours)) throw new Error('structure');
  return normaliser({
    reglages: { son: o.son, phrases: o.phrases, douces: o.douces },
    rituels: o.jours.map(j => j && ({ debut: j.t, mode: j.mode === 'court' ? 'court' : 'complet', avant: j.avant, apres: j.apres,
      exercice: j.besoin, intention: j.intention, reussite: j.reussite }))
  });
}

/* Lit un texte de sauvegarde (version 2 ou version 1) sans rien enregistrer. */
export function lireSauvegarde(brut) {
  let o;
  try { o = JSON.parse(brut); } catch { return { ok: false, erreur: "Ce texte n'est pas une sauvegarde lisible : il est peut-être incomplet." }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, erreur: "Ce contenu n'est pas une sauvegarde de Matin clair." };
  if (o.app !== undefined && o.app !== 'matin-clair') return { ok: false, erreur: "Cette sauvegarde vient d'une autre application." };
  const interne = o.app === 'matin-clair' && o.donnees ? o.donnees : o;
  try {
    if (Number(interne?.format) > FORMAT) return { ok: false, erreur: "Cette sauvegarde vient d'une version plus récente de Matin clair. Mets d'abord l'application à jour." };
    const version1 = !Array.isArray(interne?.rituels) && Array.isArray(interne?.jours);
    const { donnees, ecartes } = version1 ? convertirV1(interne) : normaliser(interne);
    return { ok: true, donnees, ecartes, version1 };
  } catch { return { ok: false, erreur: "Ce contenu n'est pas une sauvegarde de Matin clair." }; }
}

export function resumer(d) {
  const r = d.rituels, date = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    rituels: r.length,
    periode: r.length ? (r.length > 1 ? `du ${date(r[0].debut)} au ${date(r.at(-1).debut)}` : `le ${date(r[0].debut)}`) : '',
    reussites: r.filter(x => x.reussite).length,
    phrases: d.reglages.phrases.length + d.reglages.douces.length,
    proche: !!(d.proche.prenom || d.proche.numero)
  };
}

export function texteSauvegarde(d, maintenant) {
  return JSON.stringify({ app: 'matin-clair', format: FORMAT, exporteLe: new Date(maintenant).toISOString(), donnees: d });
}

/* ls : l'espace de stockage (localStorage par défaut ; les tests en fournissent un faux). */
export function creerStockage(ls) {
  const lire = k => { try { return ls.getItem(k); } catch { return null; } };
  const ecrire = (k, v) => { try { ls.setItem(k, v); return true; } catch { return false; } };
  const oter = k => { try { ls.removeItem(k); } catch { /* rien */ } };

  function enregistrer(d) { return ecrire(CLES.donnees, JSON.stringify(d)); }

  /* Charge les données ; reprend celles de la version 1 si c'est la première ouverture de la version 2. */
  function charger() {
    const brut = lire(CLES.donnees);
    if (brut != null) {
      try {
        const o = JSON.parse(brut);
        const donnees = normaliser(o).donnees;
        if (Number(o.format) > FORMAT) return { donnees, alerte: 'recent' };
        if (o.format !== FORMAT) { ecrire(CLES.avantMigration, brut); enregistrer(donnees); } // copie de l'état précédent, puis migration
        return { donnees, alerte: null };
      } catch {
        ecrire(CLES.illisible, brut);
        return { donnees: donneesVides(), alerte: 'illisible' };
      }
    }
    const v1 = lire(CLES.v1);
    if (v1 != null) {
      try {
        const { donnees } = convertirV1(JSON.parse(v1));
        ecrire(CLES.avantMigration, v1);
        enregistrer(donnees);
        return { donnees, alerte: null, migre: donnees.rituels.length };
      } catch { /* données v1 illisibles : on démarre à vide, la clé v1 reste intacte */ }
    }
    return { donnees: donneesVides(), alerte: null };
  }

  /* Remplace les données, après avoir gardé une copie de l'état actuel. */
  function restaurer(nouvelles) {
    const actuel = lire(CLES.donnees);
    if (actuel != null && !ecrire(CLES.avantRestauration, actuel)) return false;
    oter(CLES.enCours);
    return enregistrer(nouvelles);
  }

  function lireEnCours() { try { const o = JSON.parse(lire(CLES.enCours)); return o && typeof o === 'object' ? o : null; } catch { return null; } }

  /* Efface uniquement les clés de Matin clair. */
  function toutEffacer() {
    const cles = [];
    try { for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(PREFIXE)) cles.push(k); } } catch { /* rien */ }
    cles.forEach(oter);
    return cles.length;
  }

  return {
    charger, enregistrer, restaurer, toutEffacer, lireEnCours,
    ecrireEnCours: s => ecrire(CLES.enCours, JSON.stringify(s)),
    effacerEnCours: () => oter(CLES.enCours),
    copiePrecedente: () => lire(CLES.avantRestauration)
  };
}
