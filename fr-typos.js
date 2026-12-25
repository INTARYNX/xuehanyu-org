// Coquilles et accents perdus dans les définitions françaises amont, corrigés à l'affichage.
const FR_TYPOS = {
  'frêre aîné': 'frère aîné', 'grande competition': 'grande compétition', 'jouer un role': 'jouer un rôle',
  'version electronique; version numerique': 'version électronique; version numérique', 'version electronique': 'version électronique',
  'version numerique': 'version numérique', 'faconner; ': '', 'faconner': 'façonner', 'tranformer': 'transformer',
  "etre dans l'impossibilite de": "être dans l'impossibilité de", 'faire marche arriere': 'faire marche arrière',
};

if (typeof module !== 'undefined') module.exports = { FR_TYPOS };
