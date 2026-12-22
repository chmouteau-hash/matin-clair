/* Matin clair — ÉCRANS hors rituel : accueil, journal, réussites, réglages. */
import { EXERCICES, NOMS_ETAPES, A_SAVOIR } from './contenu.js';
import { jourLocal, ecartJours, estNote, observations, phraseObservation, plageVue, retourAttendu, rappelSauvegardeDu } from './logique.js';
import { donneesVides, lireSauvegarde, resumer, texteSauvegarde } from './stockage.js';
import { $, h, svg, bouton, rang, poser, decor, pas, etat, ecrans, aller, echelle, appliquerTheme, dateLongue, heure } from './affichage.js';
import { enCoursDuJour } from './rituel.js';

const D = () => etat.donnees;
const garder = () => etat.stockage.enregistrer(D());
const titre = t => h('h1', {}, t);
const doux = (t, c = '') => h('p', { class: 'doux ' + c }, t);
const versAccueil = () => bouton('← Accueil', () => aller('accueil'), 'lien retour');
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/* ---------- Accueil ---------- */
ecrans.accueil = () => {
  const now = Date.now(), enCours = enCoursDuJour(), dernier = D().rituels.at(-1), fait = dernier && dernier.jour === jourLocal(now);
  pas(-1, 0); decor(fait ? .9 : .12, !!fait);
  let t, sous, actions;
  if (enCours) {
    t = 'Ton rituel t\'attend'; sous = `Tu en étais à cette étape : ${NOMS_ETAPES[enCours.etape]}.`;
    actions = [
      h('button', { type: 'button', class: 'plein', id: 'reprendre', onclick: () => aller('rituel', enCours.mode, enCours) }, h('b', {}, 'Reprendre'), h('small', {}, 'Là où tu en étais')),
      h('button', { type: 'button', id: 'recommencer', onclick: () => { etat.stockage.effacerEnCours(); aller('rituel', enCours.mode); } }, h('b', {}, 'Recommencer'), h('small', {}, 'Depuis le début'))];
  } else {
    if (fait) { t = "C'est fait pour aujourd'hui"; sous = dernier.intention ? 'Ta petite chose du jour : ' + dernier.intention : "Tu peux refaire un rituel si tu en as envie."; }
    else if (dernier && ecartJours(dernier.debut, now) >= 3) { t = 'Content de te retrouver'; sous = 'On commence ?'; }
    else { t = new Date(now).getHours() < 18 ? 'Bonjour' : 'Bonsoir'; sous = 'Le soleil se lève à ton rythme.'; }
    actions = [
      h('button', { type: 'button', class: 'plein', id: 'commencer', onclick: () => aller('rituel', 'complet') }, h('b', {}, 'Commencer'), h('small', {}, 'Mon rituel, environ 5 minutes')),
      h('button', { type: 'button', id: 'difficile', onclick: () => aller('rituel', 'court') }, h('b', {}, 'Matin difficile'), h('small', {}, 'Environ 2 minutes, tout en douceur'))];
  }
  poser(titre(t), doux(sous), h('div', { class: 'gros' }, actions), message(now),
    h('div', { class: 'rang liens' }, bouton('Mon journal', () => aller('journal'), 'lien'), bouton('Mes réussites', () => aller('reussites'), 'lien'), bouton('Réglages', () => aller('reglages'), 'lien')));
};

/* Un seul message à la fois sur l'accueil, du plus important au plus accessoire. */
function message(now) {
  const boite = (...e) => h('div', { class: 'avis', id: 'message' }, ...e);
  if (etat.alerte) {
    const t = etat.alerte; etat.alerte = null;
    return boite(h('p', { role: 'alert' }, t));
  }
  const r = retourAttendu(D().rituels, now);
  if (r) {
    const b = boite(), repondre = v => { r.retour = v; garder(); if (v === 'ignore') b.remove(); else b.replaceChildren(h('p', { role: 'status' }, "C'est noté.")); };
    b.append(h('p', {}, `Ta petite chose ${ecartJours(r.debut, now) === 1 ? "d'hier" : 'de la dernière fois'} : faite, en partie, pas cette fois ?`),
      h('p', { class: 'doux' }, '« ' + r.intention + ' »'),
      rang(bouton('Faite', () => repondre('faite')), bouton('En partie', () => repondre('partie')), bouton('Pas cette fois', () => repondre('non'))),
      bouton('Ne pas répondre', () => repondre('ignore'), 'lien'));
    return b;
  }
  if (etat.majPrete) return boite(h('p', {}, 'Une nouvelle version de Matin clair est prête.'), rang(bouton('Mettre à jour', etat.majPrete, '', { id: 'maj' })));
  if (rappelSauvegardeDu(D(), now)) {
    const b = boite(h('p', {}, "Pense à sauvegarder tes données : ça fait plus d'un mois."));
    b.append(rang(bouton('Sauvegarder', () => aller('reglages', 'sauvegarde')), bouton('Plus tard', () => { D().rappelLe = Date.now(); garder(); b.remove(); }, 'lien')));
    return b;
  }
  return null;
}

/* ---------- Journal ---------- */
const libelleRetour = { faite: 'faite', partie: 'faite en partie', non: 'pas cette fois' };
function notesEnMots(r) {
  if (r.avant != null && r.apres != null) return `De ${r.avant} à ${r.apres}`;
  if (r.avant != null) return `Avant : ${r.avant}, pas de note après`;
  if (r.apres != null) return `Après : ${r.apres}, pas de note avant`;
  return 'Sans note';
}

/* La courbe. Les deux séries se distinguent par la forme, pas seulement par la couleur :
   « avant » en pointillés avec des ronds creux, « après » en trait plein avec des carrés pleins. */
function courbe(liste, plage, largeur) {
  const W = Math.max(260, Math.round(largeur)), H = 210, g = 26, d = 12, haut = 12, bas = H - 30;
  const x = t => (g + (t - plage.debut) / (plage.fin - plage.debut) * (W - g - d)).toFixed(1), y = v => (haut + (10 - v) * (bas - haut) / 10).toFixed(1);
  const court = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  let s = [0, 5, 10].map(v => `<path class="grille" d="M${g} ${y(v)}H${W - d}"/><text class="axe" x="0" y="${+y(v) + 5}">${v}</text>`).join('');
  s += `<text class="axe" x="${g}" y="${H - 6}">${court(plage.debut)}</text><text class="axe" text-anchor="end" x="${W - d}" y="${H - 6}">${court(plage.fin - 1)}</text>`;
  for (const cle of ['avant', 'apres']) {
    const pts = liste.filter(r => estNote(r[cle]));
    let trait = '';
    pts.forEach((r, i) => { trait += (i && ecartJours(pts[i - 1].debut, r.debut) <= 1 ? 'L' : 'M') + x(r.debut) + ' ' + y(r[cle]); }); // un jour sans rituel laisse un vide
    s += `<path class="serie ${cle}" d="${trait}"/>` + pts.map(r => cle === 'avant'
      ? `<circle class="point avant" cx="${x(r.debut)}" cy="${y(r.avant)}" r="4"/>`
      : `<rect class="point apres" x="${x(r.debut) - 3.5}" y="${y(r.apres) - 3.5}" width="7" height="7"/>`).join('');
  }
  return svg({ viewBox: `0 0 ${W} ${H}`, id: 'courbe', role: 'img',
    'aria-label': `Notes avant et après, ${pluriel(liste.length, 'rituel')} sur la période. Le détail est dans la liste qui suit.` }, s);
}
const legende = () => h('p', { class: 'legende' },
  svg({ viewBox: '0 0 34 12', 'aria-hidden': 'true' }, '<path class="serie avant" d="M0 6H34"/><circle class="point avant" cx="17" cy="6" r="4"/>'), 'Avant ',
  svg({ viewBox: '0 0 34 12', 'aria-hidden': 'true' }, '<path class="serie apres" d="M0 6H34"/><rect class="point apres" x="13.5" y="2.5" width="7" height="7"/>'), 'Après');

let vueJournal = '30';
ecrans.journal = vue => {
  if (vue) vueJournal = vue;
  pas(-1, 0); decor(.75, false, 'petit');
  const tous = D().rituels, plage = plageVue(vueJournal, tous, Date.now()), liste = tous.filter(r => r.debut >= plage.debut && r.debut < plage.fin);
  const zone = h('div', { id: 'zone-courbe' });
  const obs = observations(tous);
  poser(versAccueil(), titre('Mon journal'),
    tous.length ? [
      h('div', { class: 'onglets', role: 'group', 'aria-label': 'Période affichée' }, [['7', '7 jours'], ['30', '30 jours'], ['tout', 'Tout']].map(([k, n]) =>
        bouton(n, () => aller('journal', k), k === vueJournal ? 'sel' : '', { 'aria-pressed': String(k === vueJournal), 'data-vue': k }))),
      liste.length ? [zone, legende()] : doux('Aucun rituel sur cette période.'),
      obs.length ? [h('h2', {}, 'Ce que tu observes'), obs.map(o => h('p', { class: 'observation' }, phraseObservation(EXERCICES[o.exercice].nom, o.ecart, o.n))),
        doux("C'est une observation sur tes propres notes, pas une preuve d'efficacité.", 'petit')] : null,
      liste.length ? h('h2', {}, 'Jour par jour') : null,
      [...liste].reverse().map(r => h('div', { class: 'jour', 'data-id': r.id },
        h('div', {}, h('b', {}, `${dateLongue(r.debut)}, ${heure(r.debut)}`),
          h('p', {}, notesEnMots(r) + (r.mode === 'court' ? ' · matin difficile' : r.exercice ? ' · ' + EXERCICES[r.exercice].nom : '')),
          r.intention && doux(`Pour moi : ${r.intention}${libelleRetour[r.retour] ? ' (' + libelleRetour[r.retour] + ')' : ''}`),
          r.reussite && doux('Réussite : ' + r.reussite)),
        bouton('Modifier', () => aller('modifier', r.id), 'lien petit', { 'aria-label': `Modifier le rituel du ${dateLongue(r.debut)} à ${heure(r.debut)}` })))
    ] : h('p', {}, 'Ta courbe apparaîtra ici après ton premier rituel.'));
  if (liste.length) zone.append(courbe(liste, plage, zone.clientWidth || 320));
};
addEventListener('resize', () => { if (etat.ecran === 'journal' && $('#zone-courbe')) aller('journal'); });

/* Corriger ou supprimer une entrée du journal. */
ecrans.modifier = id => {
  const r = D().rituels.find(x => x.id === id);
  if (!r) return aller('journal');
  pas(-1, 0); decor(.75, false, 'petit');
  const brouillon = { avant: r.avant, apres: r.apres };
  const intention = h('input', { id: 'm-intention', maxlength: 140, autocomplete: 'off', value: r.intention });
  const reussite = h('textarea', { id: 'm-reussite', rows: 3, maxlength: 300 }, r.reussite);
  const bSuppr = bouton('Supprimer ce rituel', () => {
    if (!bSuppr.dataset.sur) { bSuppr.dataset.sur = '1'; bSuppr.textContent = 'Confirmer la suppression'; return; }
    etat.donnees.rituels = D().rituels.filter(x => x !== r); garder(); aller('journal');
  }, 'lien', { id: 'supprimer' });
  poser(titre('Modifier'), doux(`${dateLongue(r.debut)}, ${heure(r.debut)}`),
    h('h2', {}, 'Note avant'), echelle(r.avant, n => { brouillon.avant = n; }, { label: 'Note avant, de 0 à 10', vide: true }),
    h('h2', {}, 'Note après'), echelle(r.apres, n => { brouillon.apres = n; }, { label: 'Note après, de 0 à 10', vide: true }),
    h('label', { for: 'm-intention', class: 'espace' }, 'Petite chose pour moi'), intention,
    h('label', { for: 'm-reussite', class: 'espace' }, 'Réussite'), reussite,
    rang(bouton('Enregistrer', () => {
      Object.assign(r, brouillon, { intention: intention.value.trim(), reussite: reussite.value.trim() });
      garder(); aller('journal');
    }, 'plein'), bouton('Annuler', () => aller('journal'))),
    h('div', { class: 'rang liens' }, bSuppr));
};

/* ---------- Mes réussites ---------- */
ecrans.reussites = () => {
  pas(-1, 0); decor(.85, true, 'petit');
  const l = D().rituels.filter(r => r.reussite).reverse();
  poser(versAccueil(), titre('Mes réussites'),
    l.length ? [doux('Des choses que tu as faites, notées par toi.'), l.map(r => h('div', { class: 'reussite' }, h('blockquote', {}, r.reussite), doux(dateLongue(r.debut), 'petit')))]
      : h('p', {}, 'Tes réussites apparaîtront ici quand tu en noteras une avec l\'exercice « Confiance ».'));
};

/* ---------- Réglages ---------- */
ecrans.reglages = (section, info) => {
  pas(-1, 0); decor(.5, false, 'petit');
  const R = D().reglages, dire = (el, t) => { el.textContent = t; };
  const statut = () => h('p', { role: 'status', class: 'statut' });

  // Phrases
  const ph = h('textarea', { id: 'ph', rows: 5 }, R.phrases.join('\n')), dc = h('textarea', { id: 'dc', rows: 5 }, R.douces.join('\n')), s1 = statut();
  const lignes = (el, defaut) => { const l = el.value.split('\n').map(x => x.trim().slice(0, 200)).filter(Boolean).slice(0, 30); return l.length ? l : defaut; };

  // Confort
  const choix = (nom, options, valeur, surChoix) => h('div', { class: 'onglets', role: 'group', 'aria-label': nom }, options.map(([k, n]) => {
    const b = bouton(n, () => { surChoix(k); b.parentNode.querySelectorAll('button').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', String(x === b)); }); },
      k === valeur ? 'sel' : '', { 'aria-pressed': String(k === valeur) });
    return b;
  }));

  // Proche
  const prenom = h('input', { id: 'prenom', maxlength: 40, autocomplete: 'off', value: D().proche.prenom });
  const numero = h('input', { id: 'numero', maxlength: 25, type: 'tel', inputmode: 'tel', autocomplete: 'off', value: D().proche.numero }), s2 = statut();

  // Sauvegarde et restauration
  const s3 = statut(), s4 = h('div', { id: 'resume', 'aria-live': 'polite' });
  const imp = h('textarea', { id: 'imp', rows: 3, autocomplete: 'off', spellcheck: 'false' });
  const fichier = h('input', { type: 'file', id: 'fichier', accept: '.json,.txt,application/json,text/plain', onchange: async () => {
    const f = fichier.files?.[0]; if (!f) return;
    try { imp.value = f.size > 5e6 ? '' : await f.text(); } catch { imp.value = ''; }
    verifier();
  } });
  const elDerniere = doux(D().sauvegardeLe ? 'Dernière sauvegarde : ' + dateLongue(D().sauvegardeLe) + '.' : 'Aucune sauvegarde pour le moment.', 'petit');
  const marquerSauvegarde = () => { D().sauvegardeLe = Date.now(); garder(); elDerniere.textContent = "Dernière sauvegarde : aujourd'hui."; };
  const copier = async () => {
    const t = texteSauvegarde(D(), Date.now());
    try { await navigator.clipboard.writeText(t); dire(s3, 'Copié. Colle ce texte dans une note privée.'); marquerSauvegarde(); }
    catch { imp.value = t; imp.focus(); imp.select(); dire(s3, 'Copie automatique impossible : le texte est dans la case « Restaurer » plus bas, copie-le à la main.'); }
  };
  const exporter = () => {
    const url = URL.createObjectURL(new Blob([texteSauvegarde(D(), Date.now())], { type: 'application/json' }));
    const a = h('a', { href: url, download: `matin-clair-sauvegarde-${jourLocal(Date.now())}.json` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    dire(s3, 'Fichier créé. Range-le dans un endroit privé.'); marquerSauvegarde();
  };
  function verifier() {
    const res = lireSauvegarde(imp.value.trim());
    if (!imp.value.trim()) return s4.replaceChildren(h('p', { role: 'alert' }, 'Colle d\'abord une sauvegarde, ou choisis un fichier.'));
    if (!res.ok) return s4.replaceChildren(h('p', { role: 'alert', class: 'erreur' }, res.erreur + ' Rien n\'a été modifié.'));
    const r = resumer(res.donnees), actuel = D().rituels.length;
    s4.replaceChildren(h('div', { class: 'avis' },
      h('p', {}, `Cette sauvegarde contient ${pluriel(r.rituels, 'rituel')}${r.periode ? ' (' + r.periode + ')' : ''}, ${pluriel(r.reussites, 'réussite')}, ${pluriel(r.phrases, 'phrase')}${r.proche ? " et le numéro d'un proche" : ''}.`),
      res.version1 && h('p', {}, 'Elle vient de la version 1 : elle sera convertie.'),
      res.ecartes > 0 && h('p', {}, `${pluriel(res.ecartes, 'entrée')} illisible${res.ecartes > 1 ? 's' : ''} : ${res.ecartes > 1 ? 'elles seront ignorées' : 'elle sera ignorée'}.`),
      h('p', {}, `Elle remplacera tes données actuelles (${pluriel(actuel, 'rituel')}). Une copie de tes données actuelles reste sur ce téléphone.`),
      rang(bouton('Remplacer mes données', () => {
        if (!etat.stockage.restaurer(res.donnees)) return s4.replaceChildren(h('p', { role: 'alert' }, "Ce navigateur a refusé l'enregistrement. Rien n'a été modifié."));
        etat.donnees = res.donnees; appliquerTheme(res.donnees.reglages.theme);
        aller('reglages', 'sauvegarde', `Restauration faite : ${pluriel(r.rituels, 'rituel')}.`);
      }, 'plein', { id: 'remplacer' }), bouton('Annuler', () => s4.replaceChildren()))));
  }
  const copie = etat.stockage.copiePrecedente();

  // Tout effacer
  const zoneEffacer = h('div', {});
  const demanderEffacement = () => zoneEffacer.replaceChildren(h('div', { class: 'avis' },
    h('p', {}, 'Tout effacer supprime tes rituels, tes phrases et le numéro de ton proche sur ce téléphone. Les données de tes autres applications ne sont pas touchées. C\'est définitif.'),
    rang(bouton('Oui, tout effacer', () => { etat.stockage.toutEffacer(); etat.donnees = donneesVides(); appliquerTheme('auto'); etat.alerte = 'Tout est effacé.'; aller('accueil'); }, '', { id: 'oui-effacer' }),
      bouton('Annuler', () => zoneEffacer.replaceChildren(bEffacer), 'plein'))));
  const bEffacer = bouton('Tout effacer', demanderEffacement, '', { id: 'effacer' });
  zoneEffacer.append(bEffacer);

  const sPersist = doux('', 'petit');
  try { navigator.storage?.persisted?.().then(ok => dire(sPersist, ok ? 'Le navigateur protège ces données contre un nettoyage automatique.' : "Le navigateur peut encore effacer ces données s'il manque de place : la sauvegarde reste utile.")).catch(() => {}); } catch { /* rien */ }

  poser(versAccueil(), titre('Réglages'),
    h('h2', { id: 'sec-phrases' }, 'Mes phrases'),
    h('label', { for: 'ph' }, 'Phrases du rituel, une par ligne'), ph,
    h('label', { for: 'dc', class: 'espace' }, 'Phrases douces, pour les matins difficiles'), dc,
    rang(bouton('Enregistrer les phrases', () => { R.phrases = lignes(ph, R.phrases); R.douces = lignes(dc, R.douces); dire(s1, garder() ? 'Phrases enregistrées.' : "Ce navigateur a refusé l'enregistrement."); }, '', { id: 'garder-phrases' })), s1,

    h('h2', {}, 'Confort'),
    h('p', { class: 'etiquette' }, 'Thème'), choix('Thème', [['auto', 'Comme le téléphone'], ['clair', 'Clair'], ['sombre', 'Sombre']], R.theme, k => { R.theme = k; garder(); appliquerTheme(k); }),
    h('p', { class: 'etiquette' }, 'Sons'), choix('Sons', [['oui', 'Activés'], ['non', 'Coupés']], R.son ? 'oui' : 'non', k => { R.son = k === 'oui'; garder(); }),
    h('p', { class: 'etiquette' }, 'Posture et mouvements'), choix('Posture et mouvements', [['debout', 'Debout'], ['assis', 'Variante assise']], R.assis ? 'assis' : 'debout', k => { R.assis = k === 'assis'; garder(); }),
    doux("Pour y penser chaque matin, programme une alarme quotidienne dans l'horloge de ton téléphone : Matin clair n'envoie pas de notification.", 'petit'),

    h('h2', { id: 'sec-proche' }, 'Un proche à appeler'),
    doux('Son prénom et son numéro apparaîtront dans « Besoin de soutien ». Ils restent sur ce téléphone.'),
    h('label', { for: 'prenom' }, 'Prénom'), prenom, h('label', { for: 'numero', class: 'espace' }, 'Numéro de téléphone'), numero,
    rang(bouton('Enregistrer ce proche', () => {
      D().proche = { prenom: prenom.value.trim(), numero: numero.value.replace(/[^\d+ .()-]/g, '').trim() }; numero.value = D().proche.numero;
      dire(s2, garder() ? (D().proche.numero ? 'Proche enregistré.' : 'Proche retiré.') : "Ce navigateur a refusé l'enregistrement.");
    }, '', { id: 'garder-proche' })), s2,

    h('h2', { id: 'sec-sauvegarde' }, 'Sauvegarde'),
    info && h('p', { class: 'avis', role: 'status' }, info),
    doux("Tes données restent sur ce téléphone, rien n'est envoyé. Si tu changes de téléphone ou effaces les données du navigateur, elles sont perdues : fais une sauvegarde de temps en temps."),
    h('p', { class: 'avis' }, 'La sauvegarde contient tes notes, tes réussites et le numéro de ton proche, en clair (sans chiffrement). Garde-la dans un endroit privé.'),
    rang(bouton('Copier le texte', copier, '', { id: 'copier' }), bouton('Exporter un fichier', exporter, '', { id: 'exporter' })), s3,
    elDerniere, sPersist,

    h('h2', {}, 'Restaurer'),
    h('label', { for: 'imp' }, 'Colle ici une sauvegarde'), imp,
    h('label', { for: 'fichier', class: 'espace' }, 'Ou choisis un fichier de sauvegarde'), fichier,
    rang(bouton('Vérifier la sauvegarde', verifier, '', { id: 'verifier' }),
      copie && bouton("Retrouver l'état d'avant la dernière restauration", () => { imp.value = copie; verifier(); }, 'lien', { id: 'etat-precedent' })), s4,

    h('h2', {}, 'Effacer'), zoneEffacer,

    h('h2', {}, 'À savoir'), h('p', {}, A_SAVOIR),
    doux("Aucun compte, aucune publicité, aucun traceur : l'application ne contacte aucun autre site.", 'petit'),
    doux(etat.versionSW ? 'Version ' + etat.versionSW + ', utilisable sans réseau.' : 'Version en cours de préparation pour le mode sans réseau.', 'petit'));
  if (section) $('#sec-' + section)?.scrollIntoView();
};
