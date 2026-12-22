# Matin clair (version 2)

Un rituel du matin guidé, avec un journal du ressenti. L'application s'installe sur le téléphone, fonctionne sans réseau après la première ouverture, et **aucune donnée ne quitte le téléphone**.

Matin clair est un coup de pouce du matin. Elle ne pose aucun diagnostic et ne remplace pas un professionnel de santé.

## Fonctionnement

- **Commencer** lance « Mon rituel » (environ 5 minutes) : note de 0 à 10, verre d'eau, posture bras ouverts (1 min), phrase à dire à voix haute, un exercice au choix, une petite chose pour toi, note finale.
- **Matin difficile** lance la version courte (environ 2 minutes) : note, verre d'eau, trois respirations (30 s), phrase douce, note finale.
- Si la première note du rituel complet est de 3 ou moins, la version courte est proposée une fois. Tu choisis, la note est gardée.
- Chaque étape peut être passée, mise en pause ou reprise. La note finale est facultative.
- Un rituel interrompu (appel, écran verrouillé, application fermée) est proposé à la reprise, à la même étape, tant qu'on est le même jour.
- **Exercices** : Calme (12 respirations, 4 s d'inspiration et 6 s d'expiration), Énergie (8 mouvements de 15 s, avec variante assise), Tête libre (le texte des préoccupations n'est jamais enregistré), Confiance (une réussite à noter).
- **Journal** : courbe avant/après sur 7 jours, 30 jours ou tout, observations personnelles par exercice (à partir de 5 rituels), correction et suppression d'une entrée.
- **Mes réussites** : toutes les réussites notées, à relire un matin difficile.
- **Besoin de soutien** : toujours visible en haut à droite. Le message apparaît aussi de lui-même après quatre rituels de suite terminés avec une note de 3 ou moins, puis pas avant 7 jours.

Il n'y a ni série à maintenir, ni badge, ni notification. Pour y penser chaque matin, programme une alarme quotidienne dans l'horloge du téléphone.

## Organisation des fichiers

Pas de framework (bibliothèque qui impose sa structure) et pas d'étape de compilation : les fichiers publiés sont ceux que tu lis.

| Fichier | Rôle |
|---|---|
| `index.html` | La page unique : le décor (ciel, soleil, collines) et la zone où s'affichent les écrans |
| `css/style.css` | L'apparence : couleurs des deux thèmes, tailles, mise en page |
| `js/contenu.js` | **Le contenu** : phrases, étapes, exercices, mouvements, numéros de soutien |
| `js/logique.js` | **Les règles** : dates, minuteur, déclenchement du soutien, observations (calculs seuls, testables) |
| `js/stockage.js` | **Les données** : lecture, écriture, format numéroté, migration, sauvegarde et restauration |
| `js/affichage.js` | Outils d'affichage communs : décor, sons, dessin des mouvements, échelle de 0 à 10 |
| `js/rituel.js` | Le déroulé des rituels et le minuteur des exercices |
| `js/ecrans.js` | Accueil, journal, réussites, réglages |
| `js/soutien.js` | Le message de soutien et les boutons d'appel |
| `js/app.js` | Le démarrage et la gestion des mises à jour |
| `sw.js` | Le « service worker » : le composant du navigateur qui garde une copie de l'application pour le hors-ligne |
| `manifest.webmanifest`, `icons/` | Ce qui permet l'installation sur l'écran d'accueil (nom, couleurs, icônes) |
| `tests/` | Les vérifications automatiques (facultatives, voir plus bas) |
| `.nojekyll` | Fichier vide qui demande à GitHub Pages de publier les fichiers tels quels |

## Modifier les phrases et les exercices

**Tes phrases** se changent directement dans l'application : Réglages → Mes phrases (une par ligne). Elles restent sur ton téléphone.

**Les phrases proposées par défaut et les exercices** sont dans `js/contenu.js` :

- `PHRASES_DEFAUT` : les phrases de départ (rituel complet et matins difficiles) ;
- `POSTURE` : les consignes de la posture, debout et assis ;
- `RESPIRATION` : les durées (4 s et 6 s) et le nombre de cycles ;
- `MOUVEMENTS` : les 8 mouvements d'Énergie. Pour chacun : `nom`, consigne `debout`, consigne `assis`, et `pose` (le dessin : position des bras, flèches). Tu peux changer les textes sans toucher au dessin ;
- `IDEES_INTENTION` : les idées proposées pour « Une petite chose pour toi » ;
- `SOUTIEN` : le message et les numéros.

Garde les guillemets et les virgules en place. Après une modification, change le numéro de `VERSION` dans `sw.js` (voir « Publier une mise à jour ») : sans cela, les téléphones gardent l'ancienne copie.

Ne mets jamais de donnée personnelle dans ces fichiers : le dépôt GitHub est public.

## Tes données

Elles sont rangées dans le stockage local du navigateur (`localStorage`), sous des noms qui commencent tous par `matin-clair:`.

- **Sauvegarder** : Réglages → Sauvegarde → « Copier le texte » (à coller dans une note privée) ou « Exporter un fichier ». La sauvegarde contient tes notes, tes réussites et le numéro de ton proche, **en clair, sans chiffrement** : garde-la dans un endroit privé. L'application te le rappelle discrètement une fois par mois.
- **Restaurer** : Réglages → Restaurer. Colle le texte ou choisis le fichier, puis « Vérifier la sauvegarde ». L'application contrôle le contenu, affiche un résumé et demande confirmation avant de remplacer. Une copie de l'état précédent est gardée sur le téléphone (lien « Retrouver l'état d'avant la dernière restauration »).
- **Tout effacer** : Réglages → Effacer. Seules les données de Matin clair sont supprimées.
- Le texte écrit dans **Tête libre** n'existe que dans la case à l'écran : il n'est jamais écrit dans le stockage ni dans la sauvegarde.
- Le format des données est numéroté (`format: 2`). Si la structure change un jour, `js/stockage.js` convertit les anciennes données après en avoir gardé une copie.

### Reprendre les données de la version 1

La version 1 était un artifact (une page hébergée sur claude.ai). Un navigateur sépare les données de chaque site : la version 2, publiée sur GitHub Pages, ne peut donc pas lire seule les données de la version 1.

1. Ouvre la version 1, sur le même appareil qu'avant → « Mes phrases et réglages » → « Copier mes données ».
2. Ouvre la version 2 → Réglages → Restaurer → colle le texte → « Vérifier la sauvegarde » → « Remplacer mes données ».

Le format de la version 1 est reconnu et converti (notes, exercice, intention, réussite, phrases, réglage du son). Si la version 1 a un jour été publiée à la même adresse que la version 2, la reprise est automatique au premier lancement.

## Mise en ligne sur GitHub Pages

1. Sur github.com, crée un dépôt nommé `matin-clair` (public, sans fichier de départ).
2. Dans le dépôt : « Add file » → « Upload files », dépose **le contenu** du dossier `matin-clair` (avec les dossiers `css`, `js`, `icons`, `tests` et le fichier `.nojekyll`), puis « Commit changes ».
3. « Settings » → « Pages » → Source : « Deploy from a branch » → Branch : `main`, dossier `/ (root)` → « Save ».
4. Après une ou deux minutes, l'application est à l'adresse `https://TON-COMPTE.github.io/matin-clair/`.

Tous les chemins sont relatifs : l'application fonctionne dans n'importe quel sous-dossier.

### Publier une mise à jour

1. Modifie les fichiers et envoie-les sur GitHub.
2. Dans `sw.js`, change la ligne `const VERSION = '2.0.0';` (par exemple `'2.0.1'`).

À l'ouverture suivante avec du réseau, l'accueil affiche « Une nouvelle version de Matin clair est prête » avec un bouton « Mettre à jour ». L'application ne se recharge jamais d'elle-même, donc jamais pendant un rituel.

### Cohabitation avec Palier

Les deux applications sont à la même adresse de base (`TON-COMPTE.github.io`), donc dans le même espace de stockage du navigateur. Matin clair s'en protège ainsi :

- ses données commencent par `matin-clair:` et ses caches par `matin-clair-` ;
- son service worker est limité au dossier `/matin-clair/` et ne supprime que ses propres caches ;
- « Tout effacer » ne touche qu'à ses propres données.

**Un point à corriger du côté de Palier** : son fichier `sw.js` supprime, à chacune de ses mises à jour, tous les caches qui ne sont pas le sien, donc aussi la copie hors ligne de Matin clair. Matin clair refait sa copie à l'ouverture suivante avec du réseau, mais entre-temps elle ne s'ouvre pas hors ligne. La correction tient en une ligne dans `palier/sw.js` : remplacer `noms.filter(n => n !== CACHE)` par `noms.filter(n => n.startsWith('palier-') && n !== CACHE)`. Les données du journal ne sont pas concernées.

## Installation sur le téléphone

**iPhone (Safari)** : ouvre l'adresse dans Safari → bouton Partager → « Sur l'écran d'accueil » → « Ajouter ». Sur iPhone, l'application installée a son propre stockage, séparé de celui de Safari : installe d'abord, puis restaure ta sauvegarde dans l'application installée.

**Android (Chrome)** : ouvre l'adresse dans Chrome → menu ⋮ → « Installer l'application » ou « Ajouter à l'écran d'accueil ».

Ouvre l'application une première fois avec du réseau : elle fonctionne ensuite sans.

## Vie privée et sécurité

- Aucun compte, aucune publicité, aucun traceur, aucune police ni bibliothèque chargée depuis un autre site.
- Une règle de sécurité dans `index.html` (`Content-Security-Policy`) interdit à la page de charger ou de contacter autre chose que ses propres fichiers.
- Les textes saisis sont toujours affichés comme du texte brut, jamais interprétés comme du code HTML.

## Numéros de soutien (France)

Vérifiés le 22 décembre 2026 sur les sites officiels :

- **3114**, numéro national de prévention du suicide, gratuit, 24 h/24 et 7 j/7 : [ministère de la Santé](https://sante.gouv.fr/que-faire-et-qui-sadresser-face-une-crise-suicidaire) et [3114.fr](https://3114.fr) ;
- **15** (SAMU) et **112** (numéro d'urgence européen) : [Service Public](https://www.service-public.gouv.fr/particuliers/vosdroits/F33954).

Ils sont dans `SOUTIEN`, dans `js/contenu.js`. Revérifie-les de temps en temps.

## Vérifications automatiques (facultatif)

- `node --test` (Node.js 22 ou plus récent, rien à installer) vérifie les règles : soutien, minuteur, dates, migration, sauvegarde.
- `tests/parcours.e2e.mjs` rejoue les parcours dans un vrai navigateur avec Playwright (mode d'emploi en tête du fichier).

Les données utilisées par les tests sont fictives.

## Limites connues

- Les sons et le maintien de l'écran allumé dépendent du navigateur. Sans eux, tout le guidage reste lisible à l'écran, et un exercice interrompu par la mise en veille attend en pause.
- Après plus de 15 secondes hors de l'écran, un exercice se met en pause là où tu l'as laissé. En dessous, le minuteur continue sur l'heure réelle.
- Un rituel abandonné et non repris le jour même n'entre pas dans le journal.
- Si le navigateur efface ses données (nettoyage, changement de téléphone), seul ton fichier de sauvegarde permet de les retrouver.
