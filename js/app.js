/* Matin clair — DÉMARRAGE
   Charge les données, applique le thème, installe le mode sans réseau et ouvre l'accueil. */
import { creerStockage } from './stockage.js';
import { etat, aller, appliquerTheme } from './affichage.js';
import { brancherSoutien } from './soutien.js';
import './rituel.js';
import './ecrans.js';

etat.stockage = creerStockage(window.localStorage);
const depart = etat.stockage.charger();
etat.donnees = depart.donnees;
if (depart.alerte === 'illisible') etat.alerte = "Tes données n'ont pas pu être lues. Une copie a été mise de côté sur ce téléphone, et l'application repart à vide.";
else if (depart.alerte === 'recent') etat.alerte = "Tes données viennent d'une version plus récente. Ferme puis rouvre l'application pour la mettre à jour.";
else if (depart.migre) etat.alerte = `Bienvenue dans la version 2. Tes ${depart.migre} rituels de la version 1 sont repris dans le journal.`;

appliquerTheme(etat.donnees.reglages.theme);
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => appliquerTheme(etat.donnees.reglages.theme));
brancherSoutien();
aller('accueil');

/* ---------- Mode sans réseau et mises à jour ----------
   Le « service worker » est un petit programme du navigateur qui garde une copie de l'application.
   Une nouvelle version n'est jamais installée de force : elle est signalée sur l'accueil,
   et l'application ne se recharge que si tu appuies sur « Mettre à jour ». */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  let rechargeDemandee = false;
  const signaler = reg => {
    etat.majPrete = () => { rechargeDemandee = true; reg.waiting?.postMessage('activer'); };
    if (etat.ecran === 'accueil') aller('accueil');
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (rechargeDemandee) location.reload(); });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.version) etat.versionSW = e.data.version; });
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) signaler(reg);
    reg.addEventListener('updatefound', () => {
      const nouveau = reg.installing;
      nouveau?.addEventListener('statechange', () => { if (nouveau.state === 'installed' && navigator.serviceWorker.controller) signaler(reg); });
    });
    // Demande la version, et fait recompléter la copie hors ligne si une partie a disparu.
    navigator.serviceWorker.ready.then(r => r.active?.postMessage('verifier'));
  }).catch(() => { /* pas de mode sans réseau dans ce navigateur : l'application fonctionne quand même en ligne */ });
}
