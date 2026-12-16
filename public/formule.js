/* =========================================================
   L'AVENUE · la Formule L'Avenue (−2 € sur la commande)
   Un plat d'un stand + un dessert ou une boisson d'un AUTRE stand (Fika, bar Fizz…).
   Le panier l'affiche tout de suite ; le serveur applique la même règle
   (routes/commandes.php) et c'est lui qui fixe le total payé.
   Testé par tests/formule.test.js (node tests/formule.test.js).
   ========================================================= */

const REMISE_FORMULE = 2;

// lignes : [{ resto: 'yoru', type: 'plat' }, { resto: 'fika', type: 'boisson' }, ...]
// type : 'plat', 'accompagnement', 'dessert' ou 'boisson' (colonne type de la base)
function formuleAvenue(lignes) {
  for (let i = 0; i < lignes.length; i++) {
    if (lignes[i].type !== 'plat') { continue; }
    for (let j = 0; j < lignes.length; j++) {
      const type = lignes[j].type;
      const autreStand = lignes[j].resto !== lignes[i].resto;
      if (autreStand && (type === 'dessert' || type === 'boisson')) {
        return true;
      }
    }
  }
  return false;
}

// Vrai si le panier contient un plat, mais pas encore de quoi déclencher la formule :
// on affiche alors l'astuce « ajoute une boisson ou un dessert d'un autre stand ».
function formuleProche(lignes) {
  if (formuleAvenue(lignes)) { return false; }
  for (let i = 0; i < lignes.length; i++) {
    if (lignes[i].type === 'plat') { return true; }
  }
  return false;
}
