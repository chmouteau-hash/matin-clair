/* Tests des règles de calcul et du stockage. Aucun outil à installer :
   depuis le dossier de l'application, lance   node --test   (Node.js 22 ou plus récent). */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logique.js';
import { creerStockage, lireSauvegarde, convertirV1, texteSauvegarde, donneesVides, CLES, FORMAT } from '../js/stockage.js';

const JOUR = 864e5, T0 = new Date(2026, 11, 1, 7, 30).getTime();
const rituel = (jour, apres, plus = {}) => ({ id: 'r' + jour, debut: T0 + jour * JOUR, mode: 'complet', avant: 3, apres, exercice: null, intention: '', reussite: '', retour: null, ...plus });
function fauxStockage(depart = {}) {
  const m = new Map(Object.entries(depart));
  return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); },
    key: i => [...m.keys()][i] ?? null, get length() { return m.size; }, m };
}

test('soutien : absent à la 3e note basse, affiché à la 4e', () => {
  const trois = [0, 1, 2].map(j => rituel(j, 2));
  assert.equal(L.soutienAutomatique(trois, trois[2], null, T0 + 3 * JOUR), false);
  const quatre = [...trois, rituel(3, 3)];
  assert.equal(L.soutienAutomatique(quatre, quatre[3], null, T0 + 3 * JOUR), true);
});
test('soutien : un rituel sans note finale ne compte pas et ne casse pas la série', () => {
  const l = [rituel(0, 2), rituel(1, 1), rituel(2, null), rituel(3, 3), rituel(4, 2)];
  assert.equal(L.soutienAutomatique(l, l[4], null, T0 + 4 * JOUR), true);
  const sansNote = [rituel(0, 2), rituel(1, 1), rituel(2, 3), rituel(3, 2), rituel(4, null)];
  assert.equal(L.soutienAutomatique(sansNote, sansNote[4], null, T0 + 4 * JOUR), false);
});
test('soutien : une note au-dessus de 3 casse la série', () => {
  const l = [rituel(0, 2), rituel(1, 4), rituel(2, 3), rituel(3, 2), rituel(4, 1)];
  assert.equal(L.soutienAutomatique(l, l[4], null, T0 + 4 * JOUR), false);
});
test('soutien : pas de répétition avant 7 jours, de nouveau possible ensuite', () => {
  const l = [0, 1, 2, 3, 4].map(j => rituel(j, 2)), vu = T0 + 3 * JOUR;
  assert.equal(L.soutienAutomatique(l, l[4], vu, vu + 6.9 * JOUR), false);
  assert.equal(L.soutienAutomatique(l, l[4], vu, vu + 7 * JOUR), true);
});

test('respiration : 4 s d\'inspiration, 6 s d\'expiration ; 3 cycles = 30 s, 12 cycles = 2 min', () => {
  assert.equal(L.phaseRespiration(0, 4, 6).phase, 'inspire');
  assert.equal(L.phaseRespiration(3.9, 4, 6).phase, 'inspire');
  assert.equal(L.phaseRespiration(4, 4, 6).phase, 'expire');
  assert.equal(L.phaseRespiration(9.9, 4, 6).cycle, 0);
  assert.equal(L.phaseRespiration(10, 4, 6).cycle, 1);
  assert.equal(3 * 10, 30); assert.equal(12 * 10, 120);
});
test('minuteur : calculé sur l\'heure réelle, figé après une longue absence', () => {
  const m = { ecoule: 5000, depuis: 100000 };
  assert.equal(L.ecouleMs(m, 130000), 35000);                       // 30 s en arrière-plan : le temps a bien avancé
  assert.equal(L.apresAbsence(m, 110000, 120000), m);              // 10 s d'absence : on continue
  assert.deepEqual(L.apresAbsence(m, 110000, 200000), { ecoule: 15000, depuis: null }); // 90 s : en pause à l'instant du départ
});
test('étapes : l\'exercice est sauté si aucun n\'est choisi', () => {
  const p = ['avant', 'eau', 'posture', 'phrase', 'choix', 'exercice', 'intention', 'apres', 'fin'];
  assert.equal(L.etapeVoisine(p, 'choix', 1, null), 'intention');
  assert.equal(L.etapeVoisine(p, 'choix', 1, 'calme'), 'exercice');
  assert.equal(L.etapeVoisine(p, 'intention', -1, null), 'choix');
  assert.equal(L.etapeVoisine(p, 'avant', -1, null), 'avant');
});
test('observations : à partir de 5 rituels avec les deux notes', () => {
  const l = [1, 2, 3, 4].map(j => rituel(j, 5, { exercice: 'calme' }));
  assert.equal(L.observations(l).length, 0);
  l.push(rituel(5, 4, { exercice: 'calme' }), rituel(6, null, { exercice: 'calme' }));
  const [o] = L.observations(l);
  assert.equal(o.n, 5); assert.equal(Math.round(o.ecart * 10), 18);
  assert.equal(L.phraseObservation('Calme', 1.4, 8), 'Après Calme, ta note a monté de 1,4 point en moyenne, sur 8 rituels.');
  assert.match(L.phraseObservation('Calme', -2, 5), /baissé de 2,0 points/);
});
test('dates : jour local du début, y compris juste avant minuit', () => {
  assert.equal(L.jourLocal(new Date(2026, 11, 22, 23, 59).getTime()), '2026-12-22');
  assert.equal(L.jourLocal(new Date(2026, 11, 23, 0, 1).getTime()), '2026-12-23');
  assert.equal(L.ecartJours(new Date(2026, 2, 28, 23).getTime(), new Date(2026, 2, 29, 1).getTime()), 1); // nuit du changement d'heure
});
test('retour sur l\'intention : demandé le lendemain, une seule fois', () => {
  const r = rituel(0, 5, { intention: 'Marcher' });
  assert.equal(L.retourAttendu([r], r.debut + 1000), null);
  assert.equal(L.retourAttendu([r], r.debut + JOUR), r);
  r.retour = 'partie';
  assert.equal(L.retourAttendu([r], r.debut + JOUR), null);
});
test('rappel de sauvegarde : après un mois sans sauvegarde', () => {
  const d = donneesVides();
  assert.equal(L.rappelSauvegardeDu(d, T0), false);
  d.rituels.push(rituel(0, 5));
  assert.equal(L.rappelSauvegardeDu(d, T0 + 29 * JOUR), false);
  assert.equal(L.rappelSauvegardeDu(d, T0 + 31 * JOUR), true);
  d.sauvegardeLe = T0 + 30 * JOUR;
  assert.equal(L.rappelSauvegardeDu(d, T0 + 31 * JOUR), false);
});

const V1 = { phrases: ['Ma phrase'], douces: ['Ma douce'], son: false,
  jours: [{ t: T0, mode: 'long', avant: 4, apres: 6, besoin: 'confiance', intention: 'Marcher', reussite: 'Rangé le garage' }, { t: T0 + JOUR, mode: 'court', avant: 2, apres: 3, besoin: null, intention: '', reussite: '' }] };
test('version 1 : les données sont reprises au premier lancement, la clé d\'origine reste intacte', () => {
  const ls = fauxStockage({ [CLES.v1]: JSON.stringify(V1), 'palier.v1': '{"a":1}' });
  const { donnees, migre } = creerStockage(ls).charger();
  assert.equal(migre, 2); assert.equal(donnees.format, FORMAT);
  assert.deepEqual(donnees.reglages.phrases, ['Ma phrase']); assert.equal(donnees.reglages.son, false);
  assert.deepEqual([donnees.rituels[0].mode, donnees.rituels[0].exercice, donnees.rituels[0].reussite, donnees.rituels[1].mode], ['complet', 'confiance', 'Rangé le garage', 'court']);
  assert.equal(ls.getItem(CLES.v1), JSON.stringify(V1));
  assert.equal(ls.getItem(CLES.avantMigration), JSON.stringify(V1));
  assert.equal(creerStockage(ls).charger().migre, undefined); // pas de seconde migration
});
test('sauvegarde : aller-retour, format version 1 accepté, contenus invalides refusés', () => {
  const d = convertirV1(V1).donnees;
  const relu = lireSauvegarde(texteSauvegarde(d, T0));
  assert.equal(relu.ok, true); assert.deepEqual(relu.donnees, d);
  assert.equal(lireSauvegarde(JSON.stringify(V1)).version1, true);
  for (const mauvais of ['', 'bonjour', '[]', '{"a":1}', '{"app":"palier","donnees":{"rituels":[]}}', '{"format":99,"rituels":[]}', '{"rituels":"non"}'])
    assert.equal(lireSauvegarde(mauvais).ok, false, mauvais);
  const partiel = lireSauvegarde(JSON.stringify({ format: 2, rituels: [{ debut: T0, avant: 99, apres: 4 }, { debut: 'hier' }, null] }));
  assert.equal(partiel.ok, true); assert.equal(partiel.donnees.rituels.length, 1); assert.equal(partiel.ecartes, 2);
  assert.equal(partiel.donnees.rituels[0].avant, null);
});
test('restauration : une copie de l\'état précédent est gardée ; « tout effacer » ne touche que Matin clair', () => {
  const ls = fauxStockage({ 'palier.v1': '{"a":1}' }), s = creerStockage(ls);
  const ancien = convertirV1(V1).donnees; s.enregistrer(ancien);
  s.ecrireEnCours({ mode: 'court', etape: 'eau', debut: T0 });
  assert.equal(s.restaurer(donneesVides()), true);
  assert.equal(s.copiePrecedente(), JSON.stringify(ancien));
  assert.equal(s.lireEnCours(), null);
  s.toutEffacer();
  assert.deepEqual([...ls.m.keys()], ['palier.v1']);
});
test('données illisibles : mises de côté, l\'application repart à vide', () => {
  const ls = fauxStockage({ [CLES.donnees]: '{cassé' });
  const r = creerStockage(ls).charger();
  assert.equal(r.alerte, 'illisible'); assert.equal(ls.getItem(CLES.illisible), '{cassé');
});
