// Test de la règle de la Formule L'Avenue (public/formule.js).
// Lancer : node tests/formule.test.js   (aucune dépendance)
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const code = fs.readFileSync(__dirname + '/../public/formule.js', 'utf8');
const bac = {};
vm.createContext(bac);
vm.runInContext(code + '\nthis.formuleAvenue = formuleAvenue; this.formuleProche = formuleProche;', bac);

function ligne(resto, type) {
  return { resto: resto, type: type };
}

// Un plat Yoru + une boisson Fika : formule
assert.strictEqual(bac.formuleAvenue([ligne('yoru', 'plat'), ligne('fika', 'boisson')]), true);
// Un plat Braises + un dessert Fika : formule
assert.strictEqual(bac.formuleAvenue([ligne('braises', 'plat'), ligne('fika', 'dessert')]), true);
// Un plat Spot + une boisson du bar Fizz : formule
assert.strictEqual(bac.formuleAvenue([ligne('spot', 'plat'), ligne('fizz', 'boisson')]), true);
// Plat et boisson du MÊME stand (bowl Spot + shake Spot) : pas de formule
assert.strictEqual(bac.formuleAvenue([ligne('spot', 'plat'), ligne('spot', 'boisson')]), false);
// Deux plats de deux stands : pas de formule
assert.strictEqual(bac.formuleAvenue([ligne('yoru', 'plat'), ligne('braises', 'plat')]), false);
// Un accompagnement ne compte pas comme dessert
assert.strictEqual(bac.formuleAvenue([ligne('yoru', 'plat'), ligne('braises', 'accompagnement')]), false);
// Boisson seule ou panier vide : pas de formule
assert.strictEqual(bac.formuleAvenue([ligne('fizz', 'boisson')]), false);
assert.strictEqual(bac.formuleAvenue([]), false);
// Plat Spot + shake Spot + latte Fika : la formule s'applique grâce au latte
assert.strictEqual(bac.formuleAvenue([ligne('spot', 'plat'), ligne('spot', 'boisson'), ligne('fika', 'boisson')]), true);

// L'astuce s'affiche quand il y a un plat sans la formule, et plus après
assert.strictEqual(bac.formuleProche([ligne('yoru', 'plat')]), true);
assert.strictEqual(bac.formuleProche([ligne('yoru', 'plat'), ligne('fika', 'boisson')]), false);
assert.strictEqual(bac.formuleProche([ligne('fika', 'boisson')]), false);

console.log('Formule L\'Avenue : 12 tests OK');
