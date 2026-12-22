/* Matin clair — SOUTIEN
   Le message de soutien et ses boutons d'appel, accessibles depuis tous les écrans. */
import { SOUTIEN, A_SAVOIR } from './contenu.js';
import { $, h, bouton, etat, aller } from './affichage.js';

const pourAppel = n => n.replace(/[^\d+]/g, '');

/* Les boutons d'appel : le proche enregistré d'abord, puis les numéros nationaux. */
export function boutonsAppel() {
  const p = etat.donnees.proche, liste = [];
  if (pourAppel(p.numero)) liste.push({ tel: pourAppel(p.numero), titre: 'Appeler ' + (p.prenom || 'mon proche'), detail: p.numero });
  liste.push(...SOUTIEN.numeros);
  return h('div', { class: 'appels' }, liste.map(n =>
    h('a', { class: 'appel', href: 'tel:' + n.tel }, h('b', {}, n.titre), h('small', {}, n.detail))));
}

/* Bloc affiché en fin de rituel, après quatre notes finales basses de suite. */
export function blocSoutien() {
  return h('div', { class: 'avis', id: 'soutien-auto' },
    h('p', {}, SOUTIEN.automatique), SOUTIEN.message.map(t => h('p', {}, t)), boutonsAppel());
}

export function ouvrirSoutien() {
  const d = $('#soutien');
  document.dispatchEvent(new Event('matin-clair:pause')); // met en pause un exercice en cours
  const fermer = () => { d.close ? d.close() : d.removeAttribute('open'); };
  d.replaceChildren(...[
    h('h2', { id: 'soutien-titre', tabindex: '-1' }, 'Besoin de soutien'),
    ...SOUTIEN.message.map(t => h('p', {}, t)),
    boutonsAppel(),
    etat.donnees.proche.numero ? null : bouton("Enregistrer le numéro d'un proche", () => { fermer(); aller('reglages', 'proche'); }, 'lien'),
    h('p', { class: 'doux petit' }, A_SAVOIR),
    h('div', { class: 'rang' }, bouton('Fermer', fermer))
  ].filter(Boolean));
  if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  d.querySelector('h2').focus();
}

export function brancherSoutien() { $('#aide').addEventListener('click', ouvrirSoutien); }
