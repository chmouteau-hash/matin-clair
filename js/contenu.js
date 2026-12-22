/* Matin clair — CONTENU
   Tout ce qui se lit ou se pratique est ici : phrases, étapes, exercices, numéros de soutien.
   Pour changer un texte ou un exercice, c'est le seul fichier à ouvrir (voir README.md). */

/* Phrases proposées tant que tu n'as pas écrit les tiennes dans les réglages. */
export const PHRASES_DEFAUT = {
  phrases: [
    "Aujourd'hui, j'avance à mon rythme, et c'est déjà bien.",
    "Je me lève, je respire, et j'avance.",
    "Aujourd'hui, je prends ce qui est bon à prendre."
  ],
  douces: [
    "Ce matin est lourd. Je peux y aller doucement.",
    "Aujourd'hui, je fais un pas, et ça suffit.",
    "Je n'ai rien à prouver aujourd'hui."
  ]
};

/* Ordre des étapes de chaque rituel. « fin » est l'écran de clôture. */
export const PARCOURS = {
  complet: ['avant', 'eau', 'posture', 'phrase', 'choix', 'exercice', 'intention', 'apres', 'fin'],
  court: ['avant', 'eau', 'souffle', 'phrase', 'apres', 'fin']
};

/* Nom de chaque étape, utilisé dans « Tu t'étais arrêté à… ». */
export const NOMS_ETAPES = {
  avant: 'la première note', eau: "le verre d'eau", posture: 'la posture bras ouverts',
  souffle: 'les trois respirations', phrase: 'la phrase à dire', choix: "le choix de l'exercice",
  exercice: "l'exercice", intention: 'la petite chose pour toi', apres: 'la note finale'
};

/* Respiration : durées en secondes. Pas de blocage du souffle. */
export const RESPIRATION = { inspire: 4, expire: 6, cyclesCourt: 3, cyclesCalme: 12 };
export const RAPPEL_RESPIRATION = "Si tu sens une gêne ou que la tête tourne, reviens à ta respiration naturelle.";

export const POSTURE = {
  duree: 60,
  debout: [
    "Debout, pieds un peu écartés, épaules relâchées.",
    "Écarte les bras, paumes ouvertes, à la hauteur qui te convient.",
    "Porte ton regard au loin, le plus loin possible.",
    "Laisse venir un léger sourire, si l'envie est là."
  ],
  assis: [
    "Assis au bord de la chaise, pieds à plat, épaules relâchées.",
    "Écarte les bras, paumes ouvertes, à la hauteur qui te convient.",
    "Porte ton regard au loin, le plus loin possible.",
    "Laisse venir un léger sourire, si l'envie est là."
  ]
};

/* Les quatre exercices au choix. */
export const EXERCICES = {
  calme: { nom: 'Calme', resume: 'Respirer avec un long souffle, 2 min' },
  energie: { nom: 'Énergie', resume: '8 mouvements pour tout le corps, 2 min' },
  tete: { nom: 'Tête libre', resume: 'Déposer ce qui préoccupe' },
  confiance: { nom: 'Confiance', resume: 'Noter une chose réussie' }
};

/* Énergie : 8 mouvements de 15 secondes.
   « pose » décrit le dessin : bras gauche et droit (coude puis main, en x,y),
   tete (décalage), jambes ('droites', 'pointes' ou 'marche'), appui (une chaise à côté), fleches (tracés). */
export const DUREE_MOUVEMENT = 15;
export const RAPPEL_ENERGIE = "Reste dans une amplitude confortable. Si un mouvement fait mal, arrête-le et passe au suivant.";
export const MOUVEMENTS = [
  { nom: 'Les bras', debout: "Étire les bras vers le haut, puis relâche, doucement.",
    assis: "Assis, étire les bras vers le haut, puis relâche, doucement.",
    pose: { g: [[43, 24], [40, 5]], d: [[77, 24], [80, 5]], fleches: ['M30 22V6', 'M90 22V6'] } },
  { nom: 'La tête', debout: "Tourne lentement la tête à droite, puis à gauche.",
    assis: "Assis, tourne lentement la tête à droite, puis à gauche.",
    pose: { tete: 3, fleches: ['M44 7Q60 -3 76 7'], double: true } },
  { nom: 'Les épaules', debout: "Fais de grands cercles lents avec les épaules, vers l'arrière.",
    assis: "Assis, fais de grands cercles lents avec les épaules, vers l'arrière.",
    pose: { fleches: ['M38 48A10 10 0 0 1 38 29', 'M82 48A10 10 0 0 0 82 29'] } },
  { nom: 'Les mains', debout: "Ouvre et ferme les mains, puis fais tourner les poignets.",
    assis: "Assis, ouvre et ferme les mains, puis fais tourner les poignets.",
    pose: { g: [[44, 56], [34, 44]], d: [[76, 56], [86, 44]], mains: true } },
  { nom: 'Le dos', debout: "Tourne le buste d'un côté puis de l'autre, bras souples.",
    assis: "Assis, mains sur les cuisses, tourne le buste d'un côté puis de l'autre.",
    pose: { g: [[42, 52], [52, 62]], d: [[78, 52], [68, 62]], fleches: ['M36 70Q60 80 84 70'], double: true } },
  { nom: 'Le bassin', debout: "Mains sur les hanches, fais de petits cercles avec le bassin.",
    assis: "Assis, bascule doucement le bassin vers l'avant, puis vers l'arrière.",
    pose: { g: [[40, 58], [54, 74]], d: [[80, 58], [66, 74]], fleches: ['M42 86A18 6 0 1 0 78 86'] } },
  { nom: 'Les pieds', debout: "Une main sur un appui, monte sur la pointe des pieds, puis redescends.",
    assis: "Assis, lève les talons, puis les pointes de pieds, en alternance.",
    pose: { d: [[80, 50], [96, 54]], jambes: 'pointes', appui: true, fleches: ['M28 130V114'] } },
  { nom: 'Les jambes', debout: "Marche sur place, à ton rythme.",
    assis: "Assis, lève un genou, puis l'autre, à ton rythme.",
    pose: { g: [[45, 54], [40, 68]], d: [[75, 56], [80, 70]], jambes: 'marche' } }
];

/* Idées proposées pour « Une petite chose pour toi ». */
export const IDEES_INTENTION = ["Appeler quelqu'un", "Marcher 10 minutes", "Écouter un morceau que j'aime", "Prendre l'air"];

/* Message et numéros de soutien (France). Vérifiés le 22 décembre 2026 : voir les sources dans README.md. */
export const SOUTIEN = {
  automatique: "Tes dernières notes de fin de rituel sont basses. Cette période a l'air difficile.",
  message: [
    "Tu n'as pas à porter ça seul. En parler à un proche ou à ton médecin peut aider.",
    "Si des idées noires sont là, des professionnels répondent jour et nuit."
  ],
  numeros: [
    { tel: '3114', titre: 'Appeler le 3114', detail: 'Numéro national de prévention du suicide. Gratuit, 24 h/24 et 7 j/7.' },
    { tel: '15', titre: 'Appeler le 15', detail: 'SAMU, en cas d\'urgence médicale.' },
    { tel: '112', titre: 'Appeler le 112', detail: 'Numéro d\'urgence européen.' }
  ]
};

export const A_SAVOIR = "Matin clair est un coup de pouce du matin. Elle ne pose aucun diagnostic et ne remplace pas un professionnel de santé. Si tu vas mal, parles-en à ton médecin.";
