// Vocabulaire du formulaire et liste positive du service. Pas de nom, coordonnées, pièce jointe ou capsule.
export const moments = {
  decide: 'À définir', ceremony: 'Cérémonie', cocktail: 'Vin d’honneur', dance: 'Soirée avec DJ',
  duo: 'Vin d’honneur et soirée', other: 'Un autre saxophoniste', none: 'Dossier seul, sans prestation musicale',
};
export const replies = {
  written: 'Une réponse écrite dans Ma capsule', priorities: 'Un avis sur les priorités',
  options: 'Une comparaison des options', missing: 'La liste des éléments à compléter',
};
// Deux choix fermés seulement : aucun texte libre, identifiant, montant, photo ou lieu.
export function assistantPreview({music,reply}) {
  return `Musique : ${moments[music]}. Réponse souhaitée : ${replies[reply]}.`;
}
export const labels = {
  day: 'Date envisagée', place: 'Lieu', music: 'Accompagnement musical', reply: 'Réponse souhaitée',
  guests: 'Nombre d’invités', budget: 'Enveloppe prévisionnelle', commitments: 'Montant engagé, acomptes compris',
  planning: 'Planning', providers: 'Prestations envisagées', decisions: 'Décisions', backup: 'Plan B',
};
export const states = {
  waiting: 'En attente de la présidence', more: 'Complément demandé', refused: 'Demande refusée',
  authorized: 'Génération autorisée', preparing: 'Préparation engagée · actualisez pour vérifier la suite',
  review: 'Brouillon en relecture', released: 'Dossier remis',
  withdrawn: 'Demande retirée', outdated: 'Projet modifié · nouvelle version nécessaire',
};
export const actions = {
  submit: 'Transmettre ma demande', amend: 'Transmettre la nouvelle version', more: 'Demander un complément',
  refuse: 'Refuser avec motif', authorize: 'Autoriser la génération', generate: 'Préparer le brouillon autorisé',
  prepared: 'Brouillon préparé pour relecture', release: 'Valider la remise', withdraw: 'Retirer ma demande', erase: 'Supprimer ma demande',
};
export function display(key, val) {
  if (key === 'music') return moments[val];
  if (key === 'reply') return replies[val];
  if (key === 'day') return String(val).split('-').reverse().join('/');
  if (key === 'budget' || key === 'commitments') return Number(val).toLocaleString('fr-FR') + ' €';
  return String(val);
}
