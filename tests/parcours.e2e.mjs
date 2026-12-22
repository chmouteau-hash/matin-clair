/* Parcours complet dans un vrai navigateur (facultatif). Demande Playwright : npm install playwright
   Lance d'abord un petit serveur local depuis le dossier PARENT de l'application, par exemple :
     python3 -m http.server 8765
   puis :  node matin-clair/tests/parcours.e2e.mjs http://localhost:8765/matin-clair/ [dossier-de-l-application]
   Le second paramètre (facultatif) permet de tester aussi la mise à jour : le script y modifie sw.js puis le rétablit. */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const URL_APP = process.argv[2] || 'http://localhost:8765/matin-clair/';
const DOSSIER = process.argv[3] || '';
const PHOTOS = process.env.PHOTOS || '';
const SECRET = 'SECRET-TETE-LIBRE-42';
const JOUR = 864e5;
let reussis = 0; const echecs = [];
const ok = (cond, nom) => { if (cond) { reussis++; console.log('  ok  ' + nom); } else { echecs.push(nom); console.log('  ÉCHEC  ' + nom); } };

const navigateur = await chromium.launch({ channel: process.env.CANAL || undefined, executablePath: process.env.CHROME || undefined });
async function ouvrir(options = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true, colorScheme: 'dark', ...options });
  await contexte.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await contexte.newPage();
  const erreurs = [], externes = [];
  page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
  page.on('pageerror', e => erreurs.push(String(e)));
  page.on('request', r => { if (!r.url().startsWith(new URL(URL_APP).origin) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) externes.push(r.url()); });
  await contexte.clock.install({ time: new Date('2026-12-22T07:30:00+01:00') });
  await page.goto(URL_APP);
  await page.waitForSelector('#commencer, #reprendre');
  return { contexte, page, erreurs, externes };
}
const photo = async (page, nom) => { if (PHOTOS) { mkdirSync(PHOTOS, { recursive: true }); await page.screenshot({ path: `${PHOTOS}/${nom}.png` }); } };
const clic = (page, texte) => page.getByRole('button', { name: texte, exact: true }).click();
const noter = (page, n) => page.locator(`.note button[data-n="${n}"]`).first().click();
const titre = page => page.locator('#vue h1').innerText();
const stock = page => page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
const donnees = page => page.evaluate(() => JSON.parse(localStorage.getItem('matin-clair:donnees')));
const avancer = async (page, s) => { await page.clock.fastForward(s * 1000); await page.waitForTimeout(60); };
/* Aucune zone tactile visible sous 44 px, aucun débordement horizontal. */
async function mesurer(page, nom) {
  const r = await page.evaluate(() => {
    const petits = [...document.querySelectorAll('button, a[href], input, textarea')].filter(e => e.offsetParent !== null).map(e => ({ t: (e.innerText || e.id || e.type).slice(0, 30), r: e.getBoundingClientRect() }))
      .filter(x => x.r.height < 43.5 || (x.r.width < 43.5)).map(x => `${x.t} ${Math.round(x.r.width)}x${Math.round(x.r.height)}`);
    return { petits, deborde: document.documentElement.scrollWidth > innerWidth || document.querySelector('main').scrollWidth > document.querySelector('main').clientWidth };
  });
  ok(r.petits.length === 0, `zones tactiles ≥ 44 px (${nom})` + (r.petits.length ? ' → ' + r.petits.join(' | ') : ''));
  ok(!r.deborde, `pas de débordement horizontal à 375 px (${nom})`);
}
async function rituelCourtRapide(page, noteFinale) {
  await page.locator('#difficile').click();
  await noter(page, 3); await clic(page, 'Continuer');
  for (let i = 0; i < 3; i++) await clic(page, 'Passer');
  if (noteFinale == null) await clic(page, 'Passer'); else { await noter(page, noteFinale); await clic(page, 'Terminer'); }
  const soutien = await page.locator('#soutien-auto').count();
  await clic(page, 'Terminer');
  return soutien > 0;
}

/* ================= 1. Premier lancement, rituel court ================= */
console.log('\n1. Premier lancement et rituel « Matin difficile »');
let { contexte, page, erreurs, externes } = await ouvrir();
ok(await page.locator('#commencer').isVisible() && await page.locator('#difficile').isVisible(), 'accueil : « Commencer » et « Matin difficile » visibles');
ok(await page.locator('#aide').isVisible(), '« Besoin de soutien » visible sur l\'accueil');
await mesurer(page, 'accueil'); await photo(page, '01-accueil');
await clic(page, 'Mon journal');
ok((await page.locator('#vue').innerText()).includes('après ton premier rituel'), 'journal vide : message simple');
await clic(page, '← Accueil');
await page.locator('#difficile').click();
ok(await titre(page) === 'Comment tu te sens ?', 'un seul appui depuis l\'accueil démarre le rituel');
await mesurer(page, 'note'); await photo(page, '02-note');
await noter(page, 5); await clic(page, 'Continuer');
ok(await titre(page) === "Un verre d'eau", 'étape verre d\'eau');
await clic(page, "C'est bu");
ok(await titre(page) === 'Trois respirations', 'étape trois respirations');
await mesurer(page, 'respiration');
await clic(page, 'Commencer');
await page.waitForTimeout(150);
ok((await page.locator('.souffle').innerText()).startsWith('Inspire'), 'guidage écrit : « Inspire »');
await photo(page, '03-respiration');
await avancer(page, 5);
ok((await page.locator('.souffle').innerText()).startsWith('Souffle'), 'guidage écrit : « Souffle » après 4 s, sans toucher l\'écran');
ok(await page.locator('#aide').isVisible(), '« Besoin de soutien » visible pendant un exercice');
await avancer(page, 26);
ok((await page.locator('.souffle').innerText()) === "C'est fait", 'trois cycles = 30 s');
await clic(page, 'Continuer');
ok(await titre(page) === 'Dis-le à voix haute', 'étape phrase');
await photo(page, '04-phrase'); await clic(page, "C'est dit");
await noter(page, 6); await clic(page, 'Terminer');
ok((await page.locator('#vue').innerText()).includes('De 5 à 6 sur 10'), 'fin : notes rappelées sans jugement');
await photo(page, '05-fin'); await clic(page, 'Terminer');
ok(await titre(page) === "C'est fait pour aujourd'hui", 'retour à l\'accueil');
let d = await donnees(page);
ok(d.rituels.length === 1 && d.rituels[0].mode === 'court' && d.rituels[0].avant === 5 && d.rituels[0].apres === 6 && d.rituels[0].jour === '2026-12-22', 'rituel enregistré avec sa date locale');
await clic(page, 'Mon journal');
ok(await page.locator('#courbe .point').count() === 2, 'journal avec une seule entrée : deux points');
await photo(page, '06-journal-1'); await clic(page, '← Accueil');

/* ================= 2. Rituel complet, passerelle, Tête libre, interruption ================= */
console.log('\n2. Rituel complet : passerelle, Tête libre, interruption');
await page.locator('#commencer').click();
await noter(page, 2); await clic(page, 'Continuer');
ok(await page.locator('#vers-court').isVisible(), 'note de 3 ou moins : la version courte est proposée');
await photo(page, '07-passerelle');
await page.locator('#rester-complet').click();
await clic(page, 'Retour'); await clic(page, 'Continuer');
ok(await titre(page) === "Un verre d'eau", 'la passerelle n\'est proposée qu\'une fois');
await clic(page, "C'est bu");
ok(await titre(page) === 'Bras ouverts', 'étape posture');
await clic(page, 'Passer en variante assise');
ok((await page.locator('.consigne').innerText()).startsWith('Assis'), 'posture : variante assise');
await clic(page, 'Passer en variante debout');
await clic(page, 'Commencer'); await avancer(page, 20);
ok((await page.locator('.consigne').innerText()).includes('Écarte les bras'), 'posture : les consignes défilent seules');
await photo(page, '08-posture');
await clic(page, 'Pause'); await avancer(page, 300);
ok((await page.locator('.reste').innerText()) === '0:40', 'pause : le temps ne s\'écoule plus');
await clic(page, 'Reprendre'); await avancer(page, 41);
await clic(page, 'Continuer'); await clic(page, "C'est dit");
ok(await titre(page) === 'De quoi as-tu besoin ?', 'choix de l\'exercice');
await mesurer(page, 'choix'); await photo(page, '09-choix');
await page.locator('[data-exo=tete]').click();
ok((await page.locator('.avis').first().innerText()).includes("n'est enregistré nulle part"), 'Tête libre : l\'effacement est annoncé avant la saisie');
await page.locator('#vrac').fill(SECRET); await page.locator('#action').fill('Ranger le bureau');
await mesurer(page, 'tête libre'); await photo(page, '10-tete-libre');
ok(!(await stock(page)).includes(SECRET), 'Tête libre : rien dans le stockage pendant la saisie');
await page.reload(); await page.waitForSelector('#reprendre');   // interruption : l'application est fermée puis rouverte
ok((await page.locator('#vue').innerText()).includes("cette étape : l'exercice"), 'accueil : reprise proposée, avec l\'étape');
await photo(page, '11-reprise');
ok(await page.locator('#recommencer').isVisible(), '« Recommencer » proposé aussi');
await page.locator('#reprendre').click();
ok(await titre(page) === 'Déposer ce qui préoccupe' && await page.locator('#vrac').inputValue() === '', 'reprise au début de Tête libre, sans le texte');
await page.locator('#vrac').fill(SECRET); await page.locator('#action').fill('Ranger le bureau');
await clic(page, 'Je dépose');
ok(await page.locator('#intention').inputValue() === 'Ranger le bureau', 'seule la petite action est gardée');
await clic(page, 'Retour');
ok(await page.locator('#vrac').inputValue() === '', 'le texte est effacé à la sortie de l\'exercice');
await clic(page, "Pas aujourd'hui"); await clic(page, 'Continuer');
await clic(page, 'Passer');                                        // note finale facultative
ok((await page.locator('#vue').innerText()).includes('Note de départ : 2'), 'fin sans note finale');
await clic(page, 'Terminer');
d = await donnees(page);
ok(d.rituels.length === 2 && d.rituels[1].apres === null && d.rituels[1].intention === 'Ranger le bureau' && d.rituels[1].exercice === 'tete', 'second rituel du même jour enregistré, sans note finale');
ok(!(await stock(page)).includes(SECRET), 'Tête libre : rien dans le stockage après le rituel');

/* ================= 3. Calme et Énergie : minuteur, reprise, mouvements ================= */
console.log('\n3. Exercices minutés');
await page.locator('#commencer').click();
await noter(page, 6); await clic(page, 'Continuer'); await clic(page, 'Passer'); await clic(page, 'Passer'); await clic(page, 'Passer');
ok((await page.locator('[data-exo=tete]').innerText()).includes('Ton dernier choix'), 'le dernier exercice choisi est rappelé');
await page.locator('[data-exo=calme]').click();
await clic(page, 'Commencer'); await avancer(page, 40);
ok((await page.locator('.suivi').innerText()).includes('Respiration 5 sur 12'), 'Calme : douze cycles de 10 s');
await page.reload(); await page.waitForSelector('#reprendre'); await page.locator('#reprendre').click();
ok(await titre(page) === 'Long souffle' && ['1:20', '1:21', '1:22'].includes(await page.locator('.reste').innerText()), 'application fermée en plein exercice : reprise à la même étape, au même temps');
await clic(page, 'Reprendre');
// passage en arrière-plan de courte durée : le temps réel continue de compter
await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await avancer(page, 10);
await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await page.waitForTimeout(150);
ok(['1:10', '1:11', '1:12'].includes(await page.locator('.reste').innerText()), 'arrière-plan court (10 s) : le minuteur reste juste');
// longue absence (appel) : au retour, l'exercice attend en pause là où on l'a laissé
await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await avancer(page, 600);
await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await page.waitForTimeout(150);
ok(['1:10', '1:11', '1:12'].includes(await page.locator('.reste').innerText()) && await page.getByRole('button', { name: 'Reprendre', exact: true }).isVisible(), 'longue interruption (10 min) : exercice en pause au même endroit');
await page.locator('#aide').click();
ok(await page.locator('#soutien a[href="tel:3114"]').isVisible() && await page.locator('#soutien a[href="tel:15"]').isVisible() && await page.locator('#soutien a[href="tel:112"]').isVisible(), 'soutien : boutons d\'appel 3114, 15 et 112');
ok((await page.locator('#soutien').innerText()).includes("Tu n'as pas à porter ça seul") && (await page.locator('#soutien').innerText()).includes('ne remplace pas un professionnel de santé'), 'soutien : invitation à parler à un proche ou à un médecin, sans diagnostic');
await mesurer(page, 'soutien'); await photo(page, '12-soutien');
await page.locator('#soutien').getByRole('button', { name: 'Fermer' }).click();
ok(await titre(page) === 'Long souffle', 'fermer le soutien ramène à l\'exercice');
await clic(page, 'Reprendre'); await avancer(page, 75); await clic(page, 'Continuer');
await clic(page, 'Retour'); await clic(page, 'Retour');             // revenir au choix pour essayer Énergie
await page.locator('[data-exo=energie]').click();
ok((await page.locator('#vue').innerText()).includes('amplitude confortable'), 'Énergie : rappel de prudence au début');
ok(await page.locator('.cadre-figure svg').count() === 1, 'Énergie : illustration du mouvement');
await mesurer(page, 'énergie'); await photo(page, '13-energie-debut');
await clic(page, 'Commencer');
const noms = [];
for (let i = 0; i < 8; i++) { noms.push(await page.locator('.souffle').innerText()); if (i === 4) await photo(page, '14-energie-dos'); if (i < 7) await avancer(page, 15); }
ok(new Set(noms).size === 8, 'Énergie : 8 mouvements de 15 s s\'enchaînent sans toucher l\'écran → ' + noms.join(', '));
const debout = await page.locator('.consigne').innerText();
await clic(page, 'Passer en variante assise');
ok((await page.locator('.consigne').innerText()) !== debout && (await page.locator('.consigne').innerText()).startsWith('Assis'), 'Énergie : variante assise');
await photo(page, '15-energie-assis');
await avancer(page, 16);
ok((await page.locator('.souffle').innerText()) === "C'est fait", 'Énergie : 2 minutes au total');
await clic(page, 'Continuer');
await page.locator('#intention').fill('<b>Marcher</b> 10 minutes'); await clic(page, 'Continuer');
await noter(page, 4); await clic(page, 'Terminer');
ok((await page.locator('#vue').innerText()).includes("C'est noté. Tu as pris ce moment pour toi."), 'note finale plus basse : accueil sans jugement');
ok(await page.locator('blockquote b').count() === 0 && (await page.locator('blockquote').innerText()).includes('<b>Marcher</b>'), 'texte saisi affiché tel quel, jamais comme du HTML');
await clic(page, 'Terminer');
// Confiance + « Choisis pour moi »
await page.locator('#commencer').click(); await clic(page, 'Passer'); await clic(page, 'Passer'); await clic(page, 'Passer'); await clic(page, 'Passer');
await page.locator('#au-hasard').click();
ok(!(await titre(page)).includes('De quoi'), '« Choisis pour moi » lance un exercice');
await clic(page, 'Retour'); await page.locator('[data-exo=confiance]').click();
await page.locator('#reussite').fill('J\'ai terminé un dossier en retard'); await clic(page, 'Continuer'); await clic(page, 'Continuer');
await noter(page, 7); await clic(page, 'Terminer'); await clic(page, 'Terminer');
await clic(page, 'Mes réussites');
ok((await page.locator('#vue').innerText()).includes('terminé un dossier'), '« Mes réussites » rassemble les réussites notées');
await photo(page, '16-reussites'); await clic(page, '← Accueil');

/* ================= 4. Retour sur l'intention, le lendemain ================= */
console.log('\n4. Le lendemain');
await page.locator('#difficile').click(); await noter(page, 5); await clic(page, 'Continuer'); await clic(page, 'Arrêter');   // rituel laissé en plan la veille
ok(await page.locator('#reprendre').isVisible(), 'rituel arrêté : reprise proposée le jour même');
await avancer(page, 24 * 3600); await page.reload(); await page.waitForSelector('#commencer, #reprendre');
ok(await page.locator('#commencer').isVisible() && await page.evaluate(() => localStorage.getItem('matin-clair:en-cours')) === null, 'un rituel interrompu la veille n\'est plus proposé');
ok((await page.locator('#message').innerText()).includes("Ta petite chose d'hier"), 'question facultative sur la petite chose d\'hier');
await photo(page, '17-lendemain');
await clic(page, 'En partie');
ok((await page.locator('#message').innerText()).trim() === "C'est noté.", 'réponse accueillie simplement');
await page.reload(); await page.waitForSelector('#commencer');
ok(await page.locator('#message').count() === 0, 'la question n\'est pas reposée');

/* ================= 5. Sauvegarde, effacement, restauration ================= */
console.log('\n5. Sauvegarde et restauration');
await page.evaluate(() => localStorage.setItem('palier.v1', '{"temoin":1}'));
await clic(page, 'Réglages');
await page.locator('#prenom').fill('Camille'); await page.locator('#numero').fill('06 00 00 00 00'); await page.locator('#garder-proche').click();
await page.locator('#copier').click(); await page.waitForTimeout(100);
const copie = await page.evaluate(() => navigator.clipboard.readText());
const [telechargement] = await Promise.all([page.waitForEvent('download'), page.locator('#exporter').click()]);
const fichier = readFileSync(await telechargement.path(), 'utf8');
ok(JSON.parse(copie).app === 'matin-clair' && JSON.parse(copie).donnees.rituels.length === 4, 'copie du texte de sauvegarde');
ok(/^matin-clair-sauvegarde-\d{4}-\d\d-\d\d\.json$/.test(telechargement.suggestedFilename()) && JSON.parse(fichier).donnees.rituels.length === 4, 'export d\'un fichier de sauvegarde');
ok(!copie.includes(SECRET) && !fichier.includes(SECRET), 'Tête libre : rien dans la sauvegarde');
ok((await page.locator('#vue').innerText()).includes('sans chiffrement'), 'avertissement : sauvegarde intime et non chiffrée');
await mesurer(page, 'réglages'); await photo(page, '18-reglages');
await page.locator('#effacer').click(); await page.locator('#oui-effacer').click();
ok(await page.evaluate(() => Object.keys(localStorage).join()) === 'palier.v1', '« Tout effacer » : seules les données de Matin clair disparaissent');
await clic(page, 'Réglages');
for (const mauvais of ['pas une sauvegarde', '{"app":"autre","donnees":{}}', copie.slice(0, 80)]) {
  await page.locator('#imp').fill(mauvais); await page.locator('#verifier').click();
  ok(await page.locator('#resume .erreur').count() === 1 && await page.locator('#remplacer').count() === 0, 'restauration refusée : ' + mauvais.slice(0, 24));
}
await page.locator('#imp').fill(copie); await page.locator('#verifier').click();
ok((await page.locator('#resume').innerText()).includes('4 rituels') && (await page.locator('#resume').innerText()).includes('numéro d\'un proche'), 'restauration : résumé avant confirmation');
await photo(page, '19-restauration');
ok((await donnees(page)) === null, 'rien n\'est remplacé avant la confirmation');
await page.locator('#remplacer').click();
d = await donnees(page);
ok(d.rituels.length === 4 && d.proche.prenom === 'Camille', 'restauration : données retrouvées');
await page.locator('#aide').click();
ok((await page.locator('#soutien .appel').first().innerText()).includes('Appeler Camille'), 'soutien : le proche enregistré apparaît en premier');
await page.locator('#soutien').getByRole('button', { name: 'Fermer' }).click();

/* ================= 6. Message de soutien ================= */
console.log('\n6. Message de soutien');
await page.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('matin-clair:')).forEach(k => localStorage.removeItem(k)); });
await page.reload(); await page.waitForSelector('#commencer');
const vus = [];
for (let i = 0; i < 3; i++) vus.push(await rituelCourtRapide(page, 2));
ok(vus.every(v => !v), 'absent après trois notes finales basses');
ok(!(await rituelCourtRapide(page, null)), 'un rituel sans note finale ne déclenche rien');
await page.locator('#difficile').click(); await noter(page, 3); await clic(page, 'Continuer'); for (let i = 0; i < 3; i++) await clic(page, 'Passer'); await noter(page, 3); await clic(page, 'Terminer');
ok(await page.locator('#soutien-auto').isVisible() && await page.locator('#soutien-auto a[href="tel:3114"]').isVisible(), 'affiché à la quatrième note finale basse, avec les boutons d\'appel');
await photo(page, '20-soutien-auto'); await clic(page, 'Terminer');
ok(!(await rituelCourtRapide(page, 1)), 'non répété le même jour');
await avancer(page, 6 * 24 * 3600); await page.reload(); await page.waitForSelector('#commencer');
ok(!(await rituelCourtRapide(page, 1)), 'non répété 6 jours plus tard');
await avancer(page, 2 * 24 * 3600); await page.reload(); await page.waitForSelector('#commencer');
ok(await rituelCourtRapide(page, 2), 'de nouveau affiché après 7 jours si les notes restent basses');

/* ================= 7. Journal : 60 jours de données fictives ================= */
console.log('\n7. Journal avec 60 jours de données fictives');
await page.evaluate(JOUR => {
  const exos = ['calme', 'energie', 'tete', 'confiance'], fin = Date.now(), rituels = [];
  for (let j = 59; j >= 0; j--) {
    if (j % 9 === 4) continue;                                    // quelques jours sans rituel
    const debut = fin - j * JOUR - 3600e3, avant = 2 + (j * 7) % 6, court = j % 6 === 0;
    rituels.push({ id: 'r' + debut, debut, mode: court ? 'court' : 'complet', avant, apres: j % 11 === 0 ? null : Math.min(10, avant + 1 + (j % 3)),
      exercice: court ? null : exos[j % 4], intention: j % 5 === 0 ? 'Prendre l\'air' : '', reussite: j % 8 === 3 ? 'Réussite fictive n° ' + j : '', retour: null });
  }
  localStorage.setItem('matin-clair:donnees', JSON.stringify({ format: 2, reglages: {}, rituels, proche: {} }));
}, JOUR);
await page.reload(); await page.waitForSelector('#commencer'); await clic(page, 'Mon journal');
const points = async () => page.locator('#courbe .point').count();
const p30 = await points();
await photo(page, '21-journal-30');
await page.locator('[data-vue="7"]').click(); const p7 = await points(); await photo(page, '22-journal-7');
await page.locator('[data-vue=tout]').click(); const pTout = await points(); await photo(page, '23-journal-tout');
ok(p7 > 0 && p7 < p30 && p30 < pTout, `vues 7 jours (${p7} points), 30 jours (${p30}) et tout (${pTout})`);
ok(await page.locator('#courbe circle.point.avant').count() > 0 && await page.locator('#courbe rect.point.apres').count() > 0, 'avant et après distingués par la forme (ronds creux, carrés pleins)');
ok(/Après (Calme|Énergie|Tête libre|Confiance), ta note a (monté|baissé) de \d,\d points? en moyenne, sur \d+ rituels\./.test(await page.locator('.observation').first().innerText()), 'observation personnelle : ' + await page.locator('.observation').first().innerText());
ok((await page.locator('#vue').innerText()).includes("pas une preuve d'efficacité"), 'observation présentée sans conclusion de cause à effet');
await mesurer(page, 'journal');
const avantModif = (await donnees(page)).rituels.length;
await page.locator('.jour button').first().click();
await page.locator('.note').nth(1).locator('button[data-n="9"]').click(); await clic(page, 'Enregistrer');
ok((await donnees(page)).rituels.at(-1).apres === 9, 'correction d\'une entrée');
await page.locator('.jour button').first().click(); await photo(page, '24-modifier');
await page.locator('#supprimer').click(); await page.locator('#supprimer').click();
ok((await donnees(page)).rituels.length === avantModif - 1, 'suppression d\'une entrée, après confirmation');
await clic(page, '← Accueil'); await clic(page, 'Mes réussites'); await photo(page, '25-reussites-60'); await clic(page, '← Accueil');

/* ================= 8. Reprise des données de la version 1 ================= */
console.log('\n8. Données de la version 1');
const V1 = { phrases: ['Phrase de la version 1'], douces: ['Douce de la version 1'], son: false, jours: [
  { t: Date.parse('2026-12-20T07:10:00+01:00'), mode: 'long', avant: 4, apres: 6, besoin: 'confiance', intention: 'Marcher 10 minutes', reussite: 'Réussite de la version 1' },
  { t: Date.parse('2026-12-21T07:20:00+01:00'), mode: 'court', avant: 2, apres: 3, besoin: null, intention: '', reussite: '' }] };
await page.evaluate(v1 => { Object.keys(localStorage).filter(k => k.startsWith('matin-clair:')).forEach(k => localStorage.removeItem(k)); localStorage.setItem('matin-clair:v1', JSON.stringify(v1)); }, V1);
await page.reload(); await page.waitForSelector('#commencer');
d = await donnees(page);
ok(d.format === 2 && d.rituels.length === 2 && d.rituels[0].exercice === 'confiance' && d.reglages.phrases[0] === 'Phrase de la version 1' && d.reglages.son === false, 'données de la version 1 converties automatiquement');
ok(await page.evaluate(() => !!localStorage.getItem('matin-clair:v1') && !!localStorage.getItem('matin-clair:copie-avant-migration')), 'copie de l\'état précédent gardée avant la migration');
ok((await page.locator('#message').innerText()).includes('version 1'), 'la reprise est annoncée sur l\'accueil');
await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('matin-clair:')).forEach(k => localStorage.removeItem(k)));
await page.reload(); await page.waitForSelector('#commencer'); await clic(page, 'Réglages');
await page.locator('#imp').fill(JSON.stringify(V1)); await page.locator('#verifier').click();
ok((await page.locator('#resume').innerText()).includes('version 1'), 'une sauvegarde copiée depuis la version 1 est reconnue');
await page.locator('#remplacer').click();
ok((await donnees(page)).rituels.length === 2, 'sauvegarde de la version 1 restaurée');

/* ================= 9. Hors ligne, mise à jour, isolation de Palier ================= */
console.log('\n9. Hors ligne et mise à jour');
await page.evaluate(async () => { await navigator.serviceWorker.ready; const c = await caches.open('palier-v10'); await c.put('/palier/temoin', new Response('ok')); await (await caches.open('matin-clair-ancienne')).put('x', new Response('x')); });
await page.reload(); await page.waitForSelector('#commencer');
ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'service worker actif');
ok(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).scope.endsWith('/matin-clair/')), 'service worker limité au dossier de l\'application');
// si une autre application du site vide tous les caches, Matin clair refait sa copie à l'ouverture suivante avec réseau
await page.evaluate(async () => { for (const n of await caches.keys()) if (n.startsWith('matin-clair-')) await caches.delete(n); });
await page.reload(); await page.waitForSelector('#commencer');
await page.waitForFunction(async () => { const c = await caches.open('matin-clair-2.0.0'); return (await c.keys()).length >= 17; });
ok(true, 'copie hors ligne reconstruite après un effacement du cache');
await contexte.setOffline(true);
await page.reload(); await page.waitForSelector('#commencer');
await page.locator('#difficile').click(); await noter(page, 5); await clic(page, 'Continuer'); await clic(page, "C'est bu"); await clic(page, 'Commencer'); await avancer(page, 31);
ok((await page.locator('.souffle').innerText()) === "C'est fait", 'hors ligne : l\'application s\'ouvre et un exercice se déroule');
await clic(page, 'Arrêter'); await clic(page, 'Mon journal'); ok(await page.locator('#courbe').count() === 1, 'hors ligne : journal disponible');
await clic(page, '← Accueil');
await contexte.setOffline(false);
if (DOSSIER) {
  const sw = readFileSync(DOSSIER + '/sw.js', 'utf8');
  try {
    writeFileSync(DOSSIER + '/sw.js', sw.replace("const VERSION = '2.0.0'", "const VERSION = '2.0.1-test'"));
    await page.locator('#reprendre').click();                       // un rituel est en cours pendant que la mise à jour arrive
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()).waiting);
    await page.waitForTimeout(300);
    ok(await titre(page) === 'Trois respirations', 'mise à jour disponible : aucun rechargement pendant le rituel');
    await clic(page, 'Arrêter');
    if ((await page.locator('#message').innerText()).includes('petite chose')) { await clic(page, 'Ne pas répondre'); await clic(page, 'Mon journal'); await clic(page, '← Accueil'); } // un seul message à la fois
    ok((await page.locator('#message').innerText()).includes('nouvelle version'), 'mise à jour signalée sur l\'accueil');
    await photo(page, '26-mise-a-jour');
    await Promise.all([page.waitForNavigation(), page.locator('#maj').click()]);
    await page.waitForSelector('#reprendre'); await page.waitForTimeout(300);
    const caches_ = await page.evaluate(() => caches.keys());
    ok(caches_.includes('matin-clair-2.0.1-test') && !caches_.includes('matin-clair-2.0.0') && !caches_.includes('matin-clair-ancienne'), 'mise à jour : anciens caches de Matin clair supprimés → ' + caches_.join(', '));
    ok(caches_.includes('palier-v10') && await page.evaluate(() => localStorage.getItem('palier.v1')) === '{"temoin":1}', 'le cache et les données de Palier ne sont pas touchés');
  } finally { writeFileSync(DOSSIER + '/sw.js', sw); }
}
ok(externes.length === 0, 'aucune requête vers un autre site' + (externes.length ? ' → ' + externes.join(', ') : ''));
ok(erreurs.length === 0, 'aucune erreur dans la console' + (erreurs.length ? ' → ' + erreurs.join(' | ') : ''));
await contexte.close();

/* ================= 10. Animations réduites, sans son, thème clair ================= */
console.log('\n10. Animations réduites, sans son, thème clair');
({ contexte, page, erreurs, externes } = await ouvrir({ reducedMotion: 'reduce', colorScheme: 'light' }));
ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'clair', 'thème clair quand le téléphone est en clair');
await photo(page, '27-accueil-clair');
await clic(page, 'Réglages'); await page.getByRole('button', { name: 'Coupés' }).click(); await clic(page, '← Accueil');
await page.locator('#difficile').click(); await noter(page, 4); await photo(page, '28-note-clair'); await clic(page, 'Continuer'); await clic(page, "C'est bu"); await clic(page, 'Commencer'); await avancer(page, 2);
ok(await page.locator('progress').isVisible(), 'animations réduites : une barre de progression simple');
ok(await page.evaluate(() => document.querySelector('#disque').style.transform) === 'scale(1)', 'animations réduites : le soleil ne bouge pas');
ok(/^Inspire · \d$/.test(await page.locator('.souffle').innerText()) && (await page.locator('.suivi').innerText()).includes('Respiration 1 sur 3'), 'guidage entièrement écrit, sans le son : ' + (await page.locator('.souffle').innerText()));
await photo(page, '29-respiration-reduite');
await avancer(page, 29); ok((await page.locator('.souffle').innerText()) === "C'est fait", 'exercice terminé sans son ni animation');
ok(erreurs.length === 0, 'aucune erreur dans la console' + (erreurs.length ? ' → ' + erreurs.join(' | ') : ''));
await contexte.close();
await navigateur.close();

console.log(`\n${reussis} vérifications réussies, ${echecs.length} en échec.`);
if (echecs.length) { console.log(echecs.map(e => ' - ' + e).join('\n')); process.exit(1); }
