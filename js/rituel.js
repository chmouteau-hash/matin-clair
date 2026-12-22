/* Matin clair — RITUEL
   Le déroulé des deux rituels, étape par étape, et le minuteur des exercices. */
import { PARCOURS, RESPIRATION, RAPPEL_RESPIRATION, POSTURE, EXERCICES, MOUVEMENTS, DUREE_MOUVEMENT, RAPPEL_ENERGIE, IDEES_INTENTION } from './contenu.js';
import { jourLocal, etapeVoisine, soutienAutomatique, phaseRespiration, ecouleMs, apresAbsence, nouvelId, SEUIL_BAS } from './logique.js';
import { h, bouton, rang, poser, decor, soleil, pas, etat, ecrans, aller, aLaSortie, echelle, figure, reveilAudio, tinter, SON_CHANGEMENT, SON_FIN, garderEcranAllume } from './affichage.js';
import { blocSoutien } from './soutien.js';

let S = null; // le rituel en cours. Il est recopié dans le stockage à chaque étape, pour pouvoir le reprendre.
const D = () => etat.donnees;
const garder = () => etat.stockage.enregistrer(D());
const memoriser = () => { if (S && S.etape !== 'fin') etat.stockage.ecrireEnCours(S); };
const hasard = (l, sauf) => { const r = l.filter(x => x !== sauf); const c = r.length ? r : l; return c[Math.floor(Math.random() * c.length)]; };

/* Le rituel interrompu, s'il date d'aujourd'hui. Un rituel interrompu un autre jour est oublié sans bruit. */
export function enCoursDuJour() {
  const s = etat.stockage.lireEnCours();
  if (!s) return null;
  const valide = PARCOURS[s.mode]?.includes(s.etape) && s.etape !== 'fin' && Number.isFinite(s.debut);
  if (valide && jourLocal(s.debut) === jourLocal(Date.now())) return s;
  etat.stockage.effacerEnCours();
  return null;
}

ecrans.rituel = (mode, reprise) => {
  S = reprise || { mode, etape: 'avant', debut: Date.now(), avant: null, apres: null, phrase: null, exercice: null,
    intention: '', reussite: '', passerelleVue: false, minuteur: null };
  aller('etape');
};
ecrans.etape = () => {
  const liste = PARCOURS[S.mode], i = liste.indexOf(S.etape);
  memoriser();
  pas(i, liste.length - 1);
  // Les exercices qui demandent de la place (mouvements, saisie) réduisent le décor à un bandeau.
  const bandeau = S.etape === 'exercice' && S.exercice !== 'calme';
  decor((i + .6) / (liste.length - .4), ['posture', 'phrase', 'fin'].includes(S.etape), bandeau ? 'petit' : 'grand');
  ETAPES[S.etape]();
};
function vers(sens) {
  S.minuteur = null;
  S.etape = etapeVoisine(PARCOURS[S.mode], S.etape, sens, S.exercice);
  aller('etape');
}

/* Liens discrets en bas de chaque étape. */
function pied({ passer, retour = true, avant = [] } = {}) {
  return h('div', { class: 'rang liens' }, avant,
    passer && bouton('Passer', passer, 'lien'),
    retour && S.etape !== PARCOURS[S.mode][0] && bouton('Retour', () => vers(-1), 'lien'),
    bouton('Arrêter', () => aller('accueil'), 'lien'));
}
const titre = t => h('h1', {}, t);
const doux = t => h('p', { class: 'doux' }, t);

/* ---------- Minuteur des exercices ----------
   Le temps est calculé à partir de l'heure réelle : il reste juste si le téléphone met la page en veille.
   Une fois lancé, l'exercice se suit sans toucher l'écran, et tout est écrit : le son n'est pas nécessaire. */
function minuterie({ cle, nom, intro, total, respiration = false, consignes, mouvements = false, variante = false }) {
  const m = { ecoule: S.minuteur?.cle === cle ? S.minuteur.ecoule : 0, depuis: null };
  let fini = false, tic = null, cacheA = null, index = -1, phase = '', dernierMemo = 0;
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const cycle = RESPIRATION.inspire + RESPIRATION.expire;
  const assis = () => D().reglages.assis;
  const textes = () => typeof consignes === 'function' ? consignes(assis()) : consignes;

  const elIntro = doux(intro), elCadre = h('div', { class: 'cadre-figure' }), elPhase = h('p', { class: 'souffle' });
  const elConsigne = h('p', { class: 'consigne', 'aria-live': 'polite' }), elSerie = h('span', {}), elReste = h('span', { class: 'reste', role: 'timer' });
  const barre = h('progress', { max: total, value: 0, 'aria-label': "Progression de l'exercice" });
  const bJouer = bouton(m.ecoule ? 'Reprendre' : 'Commencer', basculer, 'plein'), bPasser = bouton('Passer', () => vers(1));
  const bSon = bouton('', () => { D().reglages.son = !D().reglages.son; garder(); libelles(); if (D().reglages.son) { reveilAudio(); tinter(SON_CHANGEMENT); } }, 'lien');
  const bVar = variante && bouton('', () => { D().reglages.assis = !assis(); garder(); libelles(); index = -1; rendre(); }, 'lien');
  function libelles() {
    bSon.textContent = D().reglages.son ? 'Son activé' : 'Son coupé';
    if (bVar) bVar.textContent = assis() ? 'Passer en variante debout' : 'Passer en variante assise';
  }

  function rendre() {
    if (cacheA != null) figerSiAbsence();
    const t = Math.min(total, ecouleMs(m, Date.now()) / 1000);
    if (t >= total) { if (!fini) terminer(); return; }
    const marche = m.depuis != null;
    elReste.textContent = fmt(Math.ceil(total - t));
    barre.value = Math.floor(t);
    if (respiration) {
      const r = phaseRespiration(t, RESPIRATION.inspire, RESPIRATION.expire), doucement = (1 - Math.cos(Math.PI * r.avancement)) / 2;
      elPhase.textContent = `${r.phase === 'inspire' ? 'Inspire' : 'Souffle'} · ${Math.ceil(r.reste)}`;
      elSerie.textContent = `Respiration ${r.cycle + 1} sur ${total / cycle}`;
      soleil(r.phase === 'inspire' ? .85 + .5 * doucement : 1.35 - .5 * doucement);
      const cleP = r.cycle + r.phase;
      if (cleP !== phase) { if (marche && phase) tinter([r.phase === 'inspire' ? 523 : 392], .07); phase = cleP; }
    }
    const l = textes(), i = Math.min(l.length - 1, Math.floor(t / total * l.length));
    if (i !== index) {
      if (marche && index >= 0 && !respiration) tinter(SON_CHANGEMENT);
      index = i;
      elConsigne.textContent = l[i];
      if (mouvements) { elPhase.textContent = MOUVEMENTS[i].nom; elCadre.replaceChildren(figure(MOUVEMENTS[i].pose, assis())); }
    }
    if (mouvements) elSerie.textContent = `Mouvement ${index + 1} sur ${l.length} · encore ${Math.ceil(total / l.length * (index + 1) - t)} s`;
    if (marche && Date.now() - dernierMemo > 2000) noter();
  }
  function noter() { dernierMemo = Date.now(); S.minuteur = { cle, ecoule: Math.round(ecouleMs(m, Date.now())) }; memoriser(); }
  function arreterTic() { clearInterval(tic); tic = null; garderEcranAllume(false); }
  function pause() {
    if (m.depuis == null) return;
    m.ecoule = ecouleMs(m, Date.now()); m.depuis = null;
    arreterTic(); bJouer.textContent = 'Reprendre'; noter(); rendre();
  }
  function basculer() {
    reveilAudio();
    if (m.depuis != null) return pause();
    m.depuis = Date.now(); elIntro.hidden = true; bJouer.textContent = 'Pause';
    garderEcranAllume(true); tic = setInterval(rendre, 100); rendre();
  }
  function terminer() {
    fini = true; m.ecoule = total * 1000; m.depuis = null; arreterTic(); soleil(1);
    S.minuteur = { cle, ecoule: m.ecoule }; memoriser();
    tinter(SON_FIN, .3);
    try { if (D().reglages.son) navigator.vibrate?.([200, 120, 200]); } catch { /* rien */ }
    elPhase.textContent = "C'est fait"; elConsigne.textContent = 'Prends une seconde pour sentir comment tu es.';
    elSerie.textContent = ''; elReste.textContent = ''; barre.value = total; elIntro.hidden = true;
    if (mouvements) elCadre.replaceChildren();
    bJouer.hidden = true; bPasser.textContent = 'Continuer'; bPasser.className = 'plein';
  }
  /* Page masquée (appel, écran verrouillé) : après plus de 15 s d'absence, l'exercice se fige à l'instant du départ
     et attend en pause. Une absence plus courte ne change rien : le temps réel continue de compter. */
  function figerSiAbsence() {
    const apres = apresAbsence(m, cacheA, Date.now());
    if (apres === m) return;
    m.ecoule = apres.ecoule; m.depuis = null; arreterTic(); bJouer.textContent = 'Reprendre'; noter();
  }
  const surVisibilite = () => {
    if (document.visibilityState === 'hidden') { cacheA = Date.now(); if (m.depuis != null) noter(); return; }
    figerSiAbsence(); cacheA = null; rendre();
  };
  document.addEventListener('visibilitychange', surVisibilite);
  document.addEventListener('matin-clair:pause', pause);
  aLaSortie(() => {
    arreterTic(); soleil(1);
    document.removeEventListener('visibilitychange', surVisibilite);
    document.removeEventListener('matin-clair:pause', pause);
  });

  libelles();
  poser(titre(nom), elIntro, mouvements && elCadre, elPhase, elConsigne,
    h('p', { class: 'doux suivi' }, elSerie, elReste), barre,
    rang(bJouer, bPasser),
    pied({ avant: [bVar, bSon] }));
  rendre();
}

/* ---------- Les étapes ---------- */
function etapeNote(cle, question, aide, libelle, suite) {
  const b = bouton(libelle, suite, 'plein', { disabled: S[cle] == null });
  poser(titre(question), doux(aide),
    echelle(S[cle], n => { S[cle] = n; memoriser(); b.disabled = false; }),
    rang(b), pied({ passer: () => { S[cle] = null; suite(); } }));
}

const ETAPES = {
  avant() {
    etapeNote('avant', 'Comment tu te sens ?', 'Le premier chiffre qui vient est le bon.', 'Continuer', () => {
      if (S.mode === 'complet' && S.avant != null && S.avant <= SEUIL_BAS && !S.passerelleVue) passerelle(); else vers(1);
    });
  },
  eau() {
    poser(titre("Un verre d'eau"), h('p', {}, "Va te servir un verre d'eau et bois-le tranquillement."), doux("Rien d'autre à faire pendant ce temps."),
      rang(bouton("C'est bu", () => vers(1), 'plein')), pied({ passer: () => vers(1) }));
  },
  posture() {
    minuterie({ cle: 'posture', nom: 'Bras ouverts', total: POSTURE.duree, variante: true,
      intro: 'Une minute, debout ou assis. Si possible face à une fenêtre.',
      consignes: assis => assis ? POSTURE.assis : POSTURE.debout });
  },
  souffle() {
    minuterie({ cle: 'souffle', nom: 'Trois respirations', total: RESPIRATION.cyclesCourt * (RESPIRATION.inspire + RESPIRATION.expire), respiration: true,
      intro: `Assis ou debout, comme tu veux. Inspire ${RESPIRATION.inspire} secondes, souffle ${RESPIRATION.expire} secondes, sans bloquer. ${RAPPEL_RESPIRATION}`,
      consignes: ['Laisse tomber les épaules.', 'Desserre la mâchoire.', 'Encore une, tout doucement.'] });
  },
  phrase() {
    const l = S.mode === 'court' || (S.avant != null && S.avant <= SEUIL_BAS) ? D().reglages.douces : D().reglages.phrases;
    if (!l.includes(S.phrase)) S.phrase = hasard(l);
    const q = h('blockquote', {}, S.phrase);
    poser(titre('Dis-le à voix haute'), q,
      rang(bouton("C'est dit", () => vers(1), 'plein'), l.length > 1 && bouton('Une autre phrase', () => { S.phrase = hasard(l, S.phrase); q.textContent = S.phrase; memoriser(); })),
      pied({ passer: () => vers(1) }));
  },
  choix() {
    const dernier = D().dernierExercice, cles = Object.keys(EXERCICES);
    const choisir = k => { S.exercice = k; D().dernierExercice = k; garder(); vers(1); };
    poser(titre('De quoi as-tu besoin ?'), doux('Un seul exercice pour ce matin.'),
      h('div', { class: 'deux' }, cles.map(k => h('button', { type: 'button', 'data-exo': k, onclick: () => choisir(k) },
        h('b', {}, EXERCICES[k].nom), h('small', {}, EXERCICES[k].resume), dernier === k && h('small', { class: 'marque' }, 'Ton dernier choix')))),
      rang(bouton('Choisis pour moi', () => choisir(hasard(cles)), '', { id: 'au-hasard' })),
      pied({ passer: () => { S.exercice = null; vers(1); } }));
  },
  exercice() { EXOS[S.exercice](); },
  intention() {
    const c = h('input', { id: 'intention', maxlength: 140, autocomplete: 'off', value: S.intention, oninput: () => { S.intention = c.value; memoriser(); } });
    poser(titre('Une petite chose pour toi'), h('label', { for: 'intention' }, "Qu'est-ce qui te ferait du bien aujourd'hui ?"), c,
      h('div', { class: 'rang idees' }, IDEES_INTENTION.map(t => bouton(t, () => { c.value = S.intention = t; memoriser(); }, 'idee'))),
      h('p', { class: 'doux petit' }, 'Tu peux aussi laisser vide.'),
      rang(bouton('Continuer', () => vers(1), 'plein')), pied());
  },
  apres() {
    etapeNote('apres', 'Et maintenant ?', 'Pareil ou plus bas, ça compte aussi. Note ce qui est vrai.', 'Terminer', terminer);
  },
  fin() {
    const r = S.rituel, a = r.avant, b = r.apres;
    const notes = a != null && b != null ? `De ${a} à ${b} sur 10.` : a != null ? `Note de départ : ${a} sur 10.` : b != null ? `Note de fin : ${b} sur 10.` : '';
    poser(titre(r.mode === 'court' ? "C'est fait, même ce matin" : 'Bonne journée'),
      notes && h('p', {}, notes),
      doux(a != null && b != null && b < a ? "C'est noté. Tu as pris ce moment pour toi." : 'Tu as pris ce moment pour toi.'),
      r.intention && [doux('Ta petite chose du jour :'), h('blockquote', {}, r.intention)],
      !S.enregistre && h('div', { class: 'avis', role: 'alert' }, h('p', {}, "Ce navigateur a refusé d'enregistrer ce rituel. Il disparaîtra à la fermeture.")),
      S.soutien && blocSoutien(),
      rang(bouton('Terminer', () => aller('accueil'), 'plein'), bouton('Voir mon journal', () => aller('journal'), 'lien')));
    aLaSortie(() => { S = null; });
  }
};

/* Passerelle douce : proposée une seule fois, quand la première note du rituel complet est de 3 ou moins. */
function passerelle() {
  S.passerelleVue = true; memoriser();
  poser(titre('Version courte, ce matin ?'),
    h('p', {}, `Tu as noté ${S.avant}. Si tu préfères, le rituel court dure environ 2 minutes. Ta note est gardée dans les deux cas.`),
    h('div', { class: 'gros' },
      h('button', { type: 'button', id: 'vers-court', onclick: () => { S.mode = 'court'; vers(1); } }, h('b', {}, 'Version courte'), h('small', {}, 'Environ 2 minutes')),
      h('button', { type: 'button', id: 'rester-complet', onclick: () => vers(1) }, h('b', {}, 'Rituel complet'), h('small', {}, 'Environ 5 minutes'))),
    pied({ retour: false }));
}

const EXOS = {
  calme() {
    minuterie({ cle: 'calme', nom: 'Long souffle', total: RESPIRATION.cyclesCalme * (RESPIRATION.inspire + RESPIRATION.expire), respiration: true,
      intro: `Inspire ${RESPIRATION.inspire} secondes, souffle ${RESPIRATION.expire} secondes, sans bloquer. ${RAPPEL_RESPIRATION}`,
      consignes: ['Suis le soleil : il grandit, puis il redescend.', 'Le souffle qui sort est le plus long.', 'Si tu penses à autre chose, reviens au soleil.', 'Laisse tes mains se détendre.'] });
  },
  energie() {
    minuterie({ cle: 'energie', nom: 'Réveiller le corps', total: MOUVEMENTS.length * DUREE_MOUVEMENT, mouvements: true, variante: true,
      intro: `8 mouvements de ${DUREE_MOUVEMENT} secondes, sans matériel. ${RAPPEL_ENERGIE}`,
      consignes: assis => MOUVEMENTS.map(x => assis ? x.assis : x.debout) });
  },
  /* Tête libre : le texte des préoccupations n'existe que dans la case à l'écran (mémoire vive).
     Il n'est copié nulle part, et la case est vidée dès qu'on quitte l'exercice. */
  tete() {
    const vrac = h('textarea', { id: 'vrac', rows: 3, autocomplete: 'off' });
    const action = h('input', { id: 'action', maxlength: 140, autocomplete: 'off' });
    poser(titre('Déposer ce qui préoccupe'),
      h('p', { class: 'avis' }, "Ce que tu écris dans la première case n'est enregistré nulle part : ça s'efface dès que tu quittes cet exercice."),
      h('label', { for: 'vrac' }, "Qu'est-ce qui occupe ta tête ?"), vrac,
      h('label', { for: 'action' }, "Une toute petite action possible aujourd'hui ?"), action,
      h('p', { class: 'doux petit' }, 'Seule cette petite action est gardée : elle devient ta petite chose du jour.'),
      rang(bouton('Je dépose', () => { const a = action.value.trim(); if (a) S.intention = a; vers(1); }, 'plein'),
        bouton("Pas aujourd'hui", () => vers(1), '', { id: 'pas-aujourdhui' })),
      pied());
    aLaSortie(() => { vrac.value = ''; action.value = ''; });
  },
  confiance() {
    const c = h('textarea', { id: 'reussite', rows: 3, maxlength: 300, oninput: () => { S.reussite = c.value; memoriser(); } }, S.reussite);
    poser(titre('Une chose réussie'), h('label', { for: 'reussite' }, "Récemment, même minuscule : qu'as-tu réussi ?"), c,
      doux("Relis-la une fois, lentement. C'est toi qui l'as fait."),
      h('p', { class: 'doux petit' }, 'Elle sera rangée dans « Mes réussites ». Tu peux aussi laisser vide.'),
      rang(bouton('Continuer', () => vers(1), 'plein')), pied());
  }
};

/* Fin du rituel : il entre dans le journal, avec ou sans note finale. */
function terminer() {
  if (!S.rituel) {
    const complet = S.mode === 'complet';
    S.rituel = { id: nouvelId(D().rituels, S.debut), debut: S.debut, jour: jourLocal(S.debut), mode: S.mode, avant: S.avant, apres: S.apres,
      exercice: complet ? S.exercice : null, intention: complet ? (S.intention || '').trim().slice(0, 140) : '',
      reussite: complet && S.exercice === 'confiance' ? (S.reussite || '').trim().slice(0, 300) : '', retour: null };
    D().rituels.push(S.rituel); D().rituels.sort((x, y) => x.debut - y.debut);
    S.soutien = soutienAutomatique(D().rituels, S.rituel, D().soutienVuLe, Date.now());
    if (S.soutien) D().soutienVuLe = Date.now();
    S.enregistre = garder();
    etat.stockage.effacerEnCours();
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* demande de stockage durable : facultative */ }
  }
  S.etape = 'fin';
  aller('etape');
}
