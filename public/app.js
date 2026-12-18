/* =========================================================
   L'AVENUE · maquette branchée sur l'API
   - les menus viennent de GET /api/stands/{id}/menu
   - les filtres veggie, vegan, ≤ 11 € et sans gluten appellent GET /api/menus
   - le paiement envoie POST /api/orders
   - le suivi interroge GET /api/orders/{code} toutes les 5 secondes (polling)
   - la Formule L'Avenue (−2 €) suit la règle de formule.js, chargé avant ce fichier
   - le code de suivi est gardé dans sessionStorage : recharger la page ne perd pas la commande
   Code volontairement simple : fonctions, boucles for, if/else, fetch avec .then().
   ========================================================= */

/* ---------- 1. Réglages et données fixes ---------- */

// Adresse de l'API, relative à la page : marche sur MAMP ET sur le serveur.
// MAMP    : /lavenue/public/api/index.php/stands
// Serveur : /api/index.php/stands (Nginx l'envoie aussi vers api/index.php)
const API = 'api/index.php';

// Le polling : toutes les 5 secondes, le téléphone redemande l'état de sa commande
const INTERVALLE_SUIVI = 5000;

// Numéro de table : lu dans l'adresse (le QR code de la table contient ?table=12),
// puis gardé pour l'onglet. Sans QR code, on demande au client (0 = pas encore choisie).
const NB_TABLES = 100;
const CLE_TABLE = 'lavenue_table';
function tableValide(n) {
  return Number.isInteger(n) && n >= 1 && n <= NB_TABLES;
}
function garderTable(n) {
  try { sessionStorage.setItem(CLE_TABLE, String(n)); } catch (e) { /* navigation privée : tant pis */ }
}
function lireTable() {
  const parametres = new URLSearchParams(window.location.search);
  const table = Number(parametres.get('table'));
  if (tableValide(table)) {
    garderTable(table);
    return table;
  }
  let gardee = 0;
  try { gardee = Number(sessionStorage.getItem(CLE_TABLE)); } catch (e) { gardee = 0; }
  if (tableValide(gardee)) { return gardee; }
  return 0;
}
let TABLE = lireTable();

// Click & collect : le QR de la vitrine ouvre la page avec ?retrait=1 (commande à emporter)
// Le client peut changer de mode dans le panier (Sur place / À emporter) : on le garde pour l'onglet.
const CLE_MODE = 'lavenue_mode';
function lireRetrait() {
  const parametres = new URLSearchParams(window.location.search);
  if (parametres.get('retrait') === '1') { return true; }
  if (parametres.has('table')) { return false; }   // le QR d'une table : sur place
  try { return sessionStorage.getItem(CLE_MODE) === 'emporter'; } catch (e) { return false; }
}
let RETRAIT = lireRetrait();

// La page a-t-elle été ouverte par un QR code (?table= ou ?retrait=) ?
function ouverteParQrCode() {
  const parametres = new URLSearchParams(window.location.search);
  return parametres.has('table') || parametres.has('retrait');
}

// Les créneaux de retrait possibles aujourd'hui : toutes les 15 minutes,
// au plus tôt 20 minutes après maintenant, de 11:30 à 23:45.
// Le serveur refait la même vérification : c'est lui qui a le dernier mot.
function creneauxDuJour() {
  const creneaux = [];
  const auPlusTot = new Date(Date.now() + 20 * 60 * 1000);
  const creneau = new Date();
  creneau.setHours(11, 30, 0, 0);
  const dernier = new Date();
  dernier.setHours(23, 45, 0, 0);

  while (creneau <= dernier) {
    if (creneau >= auPlusTot) {
      // "9" -> "09" : l'API attend toujours 2 chiffres
      const heures = String(creneau.getHours()).padStart(2, '0');
      const minutes = String(creneau.getMinutes()).padStart(2, '0');
      creneaux.push(heures + ':' + minutes);
    }
    creneau.setMinutes(creneau.getMinutes() + 15);
  }
  return creneaux;
}

// L'univers de chaque resto (logo, couleurs, accroche) reste dans la maquette.
// Les plats, eux, sont chargés depuis l'API (plats: [] au départ).
// cat : catégorie (signalétique) ; tag : baseline du menu (libellés validés par le groupe, v3)
const RESTOS = {
  yoru:    { id: 1, num: 'N°1', cat: 'Asie de nuit',    logo: 'YORU',      tag: '6 pays · 12 plats · 3 versions', info: 'Japon, Chine, Corée, Thaïlande, Vietnam, Indonésie', plats: [] },
  braises: { id: 2, num: 'N°2', cat: 'Burgers',         logo: 'BRAISES',   tag: 'Smash & grill', info: 'Smash burgers et bowls',          plats: [] },
  escale:  { id: 3, num: 'N°3', cat: 'Cuisine votée',   logo: 'L\'Escale', tag: 'Lignes gourmandes', info: 'Vol ESC 01 : Mexique',             plats: [] },
  spot:    { id: 4, num: 'N°4', cat: 'Sport',           logo: 'SPOT',      tag: 'Fuel · bowls · shakes', info: 'Partenariat salles de sport : −10 % avec ta carte de salle', plats: [] },
  fika:    { id: 5, num: 'N°5', cat: 'Café & desserts', logo: 'fika',      tag: 'Kaffe & bullar', info: 'Café, bullar et douceurs',         plats: [] },
  fizz:    { id: 6, num: 'Bar', cat: 'Bar central',     logo: 'Fizz',      tag: 'Sans alcool & bubble tea', info: 'Au centre de la halle',            plats: [] }
};
const ORDRE = ['yoru', 'braises', 'escale', 'spot', 'fika', 'fizz'];

// Les 4 statuts de l'API, dans l'ordre. Le client voit les 3 étapes de la charte
// (Reçue, En préparation, Prête) ; « servie » est affiché « Récupérée ».
const STATUTS = ['recue', 'en_preparation', 'prete', 'servie'];
const ETAPES = ['Reçue', 'En préparation', 'Prête', 'Récupérée'];

// Le code de suivi de la commande en cours, gardé tant que l'onglet est ouvert
const CLE_SUIVI = 'lavenue_suivi';
function garderSuivi(code) {
  try { sessionStorage.setItem(CLE_SUIVI, code); } catch (e) { /* navigation privée : tant pis */ }
}
function lireSuivi() {
  try { return sessionStorage.getItem(CLE_SUIVI); } catch (e) { return null; }
}
function oublierSuivi() {
  try { sessionStorage.removeItem(CLE_SUIVI); } catch (e) { /* rien à faire */ }
}

/* ---------- 2. L'état de l'application ---------- */
const etat = {
  standVise: '',      // stand à montrer en arrivant dans l'appli depuis le site ('' = aucun)
  menuCharge: false,  // les 6 cartes sont demandées à l'API la première fois qu'on ouvre l'appli
  standCourant: '',   // stand entouré dans la barre des stands
  numero: 0,          // numéro de la dernière demande de cartes (une réponse trop ancienne est ignorée)
  filtre: 'tout',     // tout, veggie, vegan, sansgluten, petitprix (les mêmes 5 filtres que sur le site)
  panier: [],         // lignes : { platId, resto, nom, regime, kcal, prot, prix, qte }
  commande: null,     // créée au paiement : { id, code, table, retrait, groupes }
  retraitPrenom: '',  // click & collect : le prénom appelé au comptoir
  retraitHeure: '',   // click & collect : le créneau choisi, ex. "12:30"
  erreurPrenom: false, // click & collect : prénom oublié au moment de payer
  erreurTable: false  // sur place : numéro de table oublié au moment de payer
};
let minuteur = null;

/* ---------- 3. Petites fonctions utiles ---------- */
function euros(n) {
  return n.toFixed(2).replace('.', ',') + ' €';
}

// cle : le stand. Yoru dessine ses pictos en feuilles (charte Yoru) ; les autres gardent ■ ○ △.
function picto(regime, cle) {
  if (cle === 'yoru' && regime === 'veggie') {
    return '<img class="pi pi-feuille" src="kit/01-Yoru/yoru-feuille-veggie.svg" alt="" width="14" height="14">';
  }
  if (cle === 'yoru' && regime === 'vegan') {
    return '<img class="pi pi-feuille" src="kit/01-Yoru/yoru-feuille-vegan.svg" alt="" width="20" height="14">';
  }
  if (regime === 'viande') {
    return '<span class="pi pi-viande" aria-hidden="true"></span>';
  }
  if (regime === 'veggie') {
    return '<span class="pi pi-veggie" aria-hidden="true"></span>';
  }
  return '<svg class="pi" viewBox="0 0 12 11" aria-hidden="true"><path d="M6 1 11 10H1z" fill="#F16FAA" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
}

function badge(kcal, prot) {
  return '<span class="badge"><span>' + kcal + ' kcal</span><span>' + prot + ' g prot.</span></span>';
}

// Vrai si la liste contient la valeur (ex. contient(['gluten', 'lait'], 'lait') → true)
function contient(liste, valeur) {
  for (let i = 0; i < liste.length; i++) {
    if (liste[i] === valeur) { return true; }
  }
  return false;
}

// Les noms des allergènes tels qu'on les affiche (la base les stocke sans accent)
const NOMS_ALLERGENES = {
  gluten: 'gluten', lait: 'lait', oeuf: 'œuf', soja: 'soja', arachide: 'arachide',
  fruits_a_coque: 'fruits à coque', sesame: 'sésame', moutarde: 'moutarde',
  poisson: 'poisson', crustaces: 'crustacés', mollusques: 'mollusques',
  celeri: 'céleri', lupin: 'lupin', sulfites: 'sulfites'
};

// Le numéro réglementaire de chaque allergène (1 à 14), comme sur les menus imprimés
const NUMEROS_ALLERGENES = {
  gluten: 1, crustaces: 2, oeuf: 3, poisson: 4, arachide: 5, soja: 6, lait: 7,
  fruits_a_coque: 8, celeri: 9, moutarde: 10, sesame: 11, sulfites: 12, lupin: 13, mollusques: 14
};

// « gluten (1), œuf (3) » : le nom en clair, puis le numéro des menus
function listeAllergenes(liste) {
  let noms = '';
  for (let i = 0; i < liste.length; i++) {
    let nom = liste[i];
    if (NOMS_ALLERGENES[nom]) { nom = NOMS_ALLERGENES[nom]; }
    if (NUMEROS_ALLERGENES[liste[i]]) { nom = nom + ' (' + NUMEROS_ALLERGENES[liste[i]] + ')'; }
    if (i > 0) { noms = noms + ', '; }
    noms = noms + nom;
  }
  return noms;
}

// La ligne « Allergènes : gluten (1), lait (7) » affichée sur chaque version d'un plat
function texteAllergenes(liste) {
  if (liste.length === 0) {
    return '<b>Allergènes :</b> aucun des 14 allergènes réglementaires';
  }
  return '<b>Allergènes :</b> ' + listeAllergenes(liste);
}

// Les pictos « sans gluten » et « fait maison » à côté du nom d'un plat
function pictosPlat(plat) {
  let html = '';
  if (plat.sansGluten) {
    html += '<span class="pi-masque" style="--src:url(kit/00-LAvenue/picto-sans-gluten.svg)" role="img" aria-label="Sans gluten" title="Sans gluten"></span>';
  }
  if (plat.faitMaison) {
    html += '<span class="pi-masque" style="--src:url(kit/00-LAvenue/picto-fait-maison.svg)" role="img" aria-label="Fait maison" title="Fait maison"></span>';
  }
  if (html === '') { return ''; }
  return '<span class="pictos-plat">' + html + '</span>';
}

// Retrouve la clé d'un resto ('fika') à partir de son numéro dans l'API (5)
function cleDuStand(id) {
  for (let i = 0; i < ORDRE.length; i++) {
    if (RESTOS[ORDRE[i]].id === id) {
      return ORDRE[i];
    }
  }
  return '';
}

function annoncer(texte) {
  document.getElementById('live').textContent = texte;
}

// La coche (même dessin que sur le bouton « + » des plats)
const ICONE_COCHE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// sansCoche : pour un message qui n'est pas une réussite (pas de ✓ devant)
function toast(texte, sansCoche) {
  const t = document.getElementById('toast');
  t.innerHTML = '<span class="ok">' + ICONE_COCHE + '</span>' + texte;
  if (sansCoche) { t.textContent = texte; }
  t.hidden = false;
  setTimeout(function () { t.hidden = true; }, 3200);
}

// La devanture du stand (dessin SVG du kit : kit/00-LAvenue/devanture-N-nom.svg).
const DEVANTURES = { yoru: 1, braises: 2, escale: 3, spot: 4, fika: 5, fizz: 6 };
const FICHIERS_DEVANTURES = { yoru: 'yoru', braises: 'braises', escale: 'lescale', spot: 'spot', fika: 'fika', fizz: 'fizz' };
function devanture(cle, classe) {
  return '<img class="' + classe + '" src="kit/00-LAvenue/devanture-' + DEVANTURES[cle] + '-' + FICHIERS_DEVANTURES[cle] + '.svg" alt="" width="170" height="200">';
}

// Le logo du stand (kit des chartes), lisible sur fond blanc.
const LOGOS = {
  yoru: 'kit/01-Yoru/yoru-logo-horizontal.svg',
  braises: 'kit/02-Braises/braises-wordmark.svg',
  escale: 'kit/03-LEscale/lescale-logo.svg',
  spot: 'kit/04-Spot/spot-logo.svg',
  fika: 'kit/05-Fika/fika-wordmark.svg',
  fizz: 'kit/06-Fizz/fizz-logo.svg'
};
function logoStand(cle) {
  return '<img class="logo-stand logo-' + cle + '" src="' + LOGOS[cle] + '" alt="' + RESTOS[cle].logo + '">';
}

// Lit la réponse de l'API. Si le code HTTP n'est pas 2xx, on lance une erreur
// avec le message renvoyé par l'API ({ "erreur": "..." }).
// Message pour le client quand fetch échoue sans réponse (réseau coupé, serveur éteint)
function messageReseau(erreur) {
  if (erreur instanceof TypeError) {
    console.warn(erreur);
    return 'Le serveur ne répond pas. Vérifie ta connexion au Wi-Fi de L\'Avenue, puis réessaie.';
  }
  return erreur.message;
}

function lireReponse(reponse) {
  return reponse.json().then(function (donnees) {
    if (!reponse.ok) {
      let message = 'Erreur ' + reponse.status;
      if (donnees.erreur) { message = donnees.erreur; }
      throw new Error(message);
    }
    return donnees;
  });
}

/* ---------- 5. Commande : la barre des stands (un raccourci vers chaque carte) ---------- */
function barreStands() {
  let html = '<nav class="barre-stands" aria-label="Aller à un stand">';
  for (let i = 0; i < ORDRE.length; i++) {
    const cle = ORDRE[i];
    html += '<button type="button" class="resto-row t-' + cle + '" data-resto="' + cle + '">' +
      devanture(cle, 'resto-dev') + '<span class="r-name nom-stand">' + RESTOS[cle].logo + '</span></button>';
  }
  return html + '</nav>';
}

/* ---------- 6. Charger un menu depuis l'API ---------- */

// L'API renvoie UNE LIGNE PAR VERSION (Le Classique – Bœuf, Le Classique – Halloumi...).
// La maquette affiche UN PLAT avec ses versions : on regroupe par rubrique + nom.
function regrouperPlats(lignes) {
  const plats = [];
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];

    // Ce plat existe-t-il déjà dans la liste ?
    let plat = null;
    for (let j = 0; j < plats.length; j++) {
      if (plats[j].rubrique === l.rubrique && plats[j].nom === l.nom) {
        plat = plats[j];
      }
    }
    if (plat === null) {
      plat = {
        cle: 'p' + l.id, rubrique: l.rubrique, nom: l.nom, desc: l.description, prix: l.prix, versions: [],
        type: l.type || 'plat',                          // plat, accompagnement, dessert ou boisson (Formule L'Avenue)
        sansGluten: contient(l.labels, 'sans_gluten'),
        faitMaison: l.fait_maison === true
      };
      plats.push(plat);
    }

    // Le nom de la version : « Halloumi », ou le nom du plat s'il n'a qu'une version
    let nomVersion = l.version;
    if (nomVersion === '') { nomVersion = l.nom; }

    plat.versions.push({
      id: l.id,                 // l'identifiant du plat dans l'API : c'est lui qu'on envoie à la commande
      regime: l.regime,
      nom: nomVersion,
      kcal: l.kcal,
      prot: l.proteines,
      prix: l.prix,
      allergenes: l.allergenes,
      dispo: l.disponible
    });
  }
  return rangerParRubrique(plats);
}

// Les plats d'une même rubrique côte à côte (sinon « Plats principaux » apparaît deux fois
// quand l'API envoie un plat de cette rubrique après une autre). L'ordre des rubriques et des plats est gardé.
function rangerParRubrique(plats) {
  const ranges = [];
  const vues = [];
  for (let i = 0; i < plats.length; i++) {
    if (vues.indexOf(plats[i].rubrique) !== -1) { continue; }
    vues.push(plats[i].rubrique);
    for (let j = i; j < plats.length; j++) {
      if (plats[j].rubrique === plats[i].rubrique) { ranges.push(plats[j]); }
    }
  }
  return ranges;
}

// La route de la carte d'un stand, selon le filtre choisi
function adresseMenu(r) {
  let adresse = API + '/stands/' + r.id + '/menu';
  if (etat.filtre === 'veggie') {
    adresse = API + '/menus?stand=' + r.id + '&label=vegetarien';
  }
  if (etat.filtre === 'vegan') {
    adresse = API + '/menus?stand=' + r.id + '&label=vegan';
  }
  if (etat.filtre === 'petitprix') {
    adresse = API + '/menus?stand=' + r.id + '&max_price=11';
  }
  // Sans gluten : on utilise le label calculé par l'API (case « sans gluten » de la base).
  // Il est plus prudent que la liste d'allergènes : la sauce soja ou le miso peuvent contenir des traces.
  if (etat.filtre === 'sansgluten') {
    adresse = API + '/menus?stand=' + r.id + '&label=sans_gluten';
  }
  return adresse;
}

// Demande les 6 cartes à l'API : chaque stand s'affiche dès que sa carte arrive
function chargerMenu() {
  etat.numero++;
  for (let i = 0; i < ORDRE.length; i++) {
    RESTOS[ORDRE[i]].etat = 'chargement';
  }
  afficherMenu();
  for (let i = 0; i < ORDRE.length; i++) {
    chargerUnStand(ORDRE[i], etat.numero);
  }
}

function chargerUnStand(cle, numero) {
  const r = RESTOS[cle];
  fetch(adresseMenu(r))
    .then(lireReponse)
    .then(function (donnees) {
      if (numero !== etat.numero) { return; }   // le filtre a changé entre-temps : cette réponse est périmée
      r.plats = regrouperPlats(donnees.plats);
      r.etat = 'ok';
      afficherStand(cle);
    })
    .catch(function (erreur) {
      if (numero !== etat.numero) { return; }
      console.warn(erreur);
      r.etat = 'erreur';
      afficherStand(cle);
    });
}

/* ---------- 7. Commande : afficher les cartes de tous les stands ---------- */
function afficherMenu() {
  let html = barreStands();
  for (let i = 0; i < ORDRE.length; i++) {
    const cle = ORDRE[i];
    html += '<section class="menu-stand t-' + cle + '" id="appcarte-' + cle + '" data-stand="' + cle + '" aria-label="Carte ' + RESTOS[cle].logo + '">' +
      contenuStand(cle) + '</section>';
  }
  document.getElementById('menu').innerHTML = html;
  etat.standCourant = '';
  suivreStandVisible();
}

// La barre des stands suit la lecture : le stand à l'écran est entouré et la barre défile jusqu'à lui
let suiviPrevu = false;
function suivreStandVisible() {
  suiviPrevu = false;
  const barre = document.querySelector('.barre-stands');
  if (!barre || document.getElementById('order').hidden) { return; }
  let courant = ORDRE[0];
  for (let i = 0; i < ORDRE.length; i++) {
    const carte = document.getElementById('appcarte-' + ORDRE[i]);
    if (carte && carte.getBoundingClientRect().top <= 140) { courant = ORDRE[i]; }
  }
  if (courant === etat.standCourant) { return; }
  etat.standCourant = courant;
  const boutons = barre.querySelectorAll('.resto-row');
  for (let i = 0; i < boutons.length; i++) {
    const actif = boutons[i].dataset.resto === courant;
    boutons[i].setAttribute('aria-current', String(actif));
    if (actif) {
      barre.scrollTo({ left: boutons[i].offsetLeft - (barre.clientWidth - boutons[i].offsetWidth) / 2, behavior: 'smooth' });
    }
  }
}
window.addEventListener('scroll', function () {
  if (!suiviPrevu) {
    suiviPrevu = true;
    requestAnimationFrame(suivreStandVisible);
  }
});

// Redessine un seul stand (sa carte vient d'arriver)
function afficherStand(cle) {
  document.getElementById('appcarte-' + cle).innerHTML = contenuStand(cle);
}

function contenuStand(cle) {
  const r = RESTOS[cle];
  let html = '<div class="menu-banner">' + devanture(cle, 'menu-dev') +
    '<div class="menu-banner-in"><span class="etiquette">' + r.num + ' · ' + r.tag + '</span>' +
    '<span class="nom-stand menu-nom">' + r.logo + '</span>' +
    '<span class="meta">Valeurs indicatives par portion</span></div></div>';

  if (cle === 'yoru') {
    html += '<p class="daily"><b>Tous les jours :</b> Japon, Corée, Vietnam, Thaïlande, Chine et Indonésie.</p>';
  }

  if (r.etat === 'chargement') {
    return html + '<div class="items"><div class="item item-fantome"></div><div class="item item-fantome"></div><div class="item item-fantome"></div></div>';
  }
  if (r.etat === 'erreur') {
    return html + '<div class="empty"><p>La carte ne se charge pas. Vérifie ta connexion au Wi-Fi de L\'Avenue, puis réessaie.</p>' +
      '<button type="button" class="bouton bouton-petit" data-reessayer="' + cle + '">Réessayer</button></div>';
  }

  html += '<div class="items">';
  let nbAffiches = 0;
  let rubriqueAffichee = '';
  for (let p = 0; p < r.plats.length; p++) {
    const plat = r.plats[p];

    // Les versions affichées (le filtre a déjà été fait par l'API)
    const visibles = [];
    for (let v = 0; v < plat.versions.length; v++) {
      visibles.push(v);
    }
    if (visibles.length === 0) { continue; }
    nbAffiches++;

    // Un titre à chaque nouvelle rubrique (Japon, Vietnam, Burgers, Kaffe...)
    if (plat.rubrique !== rubriqueAffichee) {
      html += '<p class="rubrique nom-stand">' + plat.rubrique + '</p>';
      rubriqueAffichee = plat.rubrique;
    }

    const premiere = plat.versions[visibles[0]];
    html += '<article class="item" data-plat="' + p + '" style="--i:' + nbAffiches + '">' +
      '<div class="item-head"><h3 class="item-nom">' + plat.nom + ' ' + pictosPlat(plat) + '</h3><span class="price">' + euros(plat.prix) + '</span></div>';
    if (plat.desc !== '') { html += '<p class="item-desc">' + plat.desc + '</p>'; }

    if (plat.versions.length > 1) {
      html += '<fieldset class="versions"><legend class="sr-only">Choisis ta version</legend>';
      for (let k = 0; k < visibles.length; k++) {
        const v = plat.versions[visibles[k]];
        let coche = '';
        if (k === 0) { coche = ' checked'; }
        html += '<label class="version"><input type="radio" name="v-' + plat.cle + '" value="' + visibles[k] + '"' + coche + '>' +
          picto(v.regime, cle) + '<span class="v-label">' + v.nom + '</span><span class="v-num">' + v.kcal + ' kcal · ' + v.prot + ' g</span></label>';
      }
      html += '</fieldset>';
    } else {
      html += '<input type="hidden" value="' + visibles[0] + '">';
    }

    html += '<p class="item-error" role="alert" hidden></p>' +
      '<p class="item-allergenes">' + texteAllergenes(premiere.allergenes) + '</p>' +
      '<div class="item-foot"><span class="item-badge">' + badge(premiere.kcal, premiere.prot) + '</span>' +
      '<button type="button" class="add plat-ajout" aria-label="Ajouter ' + plat.nom + ' au panier">' +
        '<svg class="i-plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>' +
        '<svg class="i-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' +
      '</button></div></article>';
  }
  html += '</div>';

  if (nbAffiches === 0) {
    html += '<p class="empty">Rien ici avec ce filtre. Essaie « Tout » ou un autre stand.</p>';
  }
  return html;
}

// Quelle version est choisie dans une carte plat ?
function versionChoisie(carte) {
  const radio = carte.querySelector('input[type="radio"]:checked');
  if (radio) { return Number(radio.value); }
  return Number(carte.querySelector('input[type="hidden"]').value);
}

/* ---------- 8. Ajouter au panier (micro-interactions : ajout et erreur) ---------- */

// Une commande est « terminée » quand chaque stand l'a servie (ou que le client l'a récupérée)
function commandeTerminee() {
  for (let i = 0; i < etat.commande.groupes.length; i++) {
    const g = etat.commande.groupes[i];
    if (g.etape < 3 && !g.recupere) { return false; }
  }
  return true;
}

// Avant chaque ajout : pas de nouvelle commande tant que la précédente est en cours
function peutAjouter() {
  if (etat.commande === null) { return true; }
  if (commandeTerminee()) {
    // La commande précédente est finie : on repart d'un panier neuf
    clearInterval(minuteur);
    oublierSuivi();
    etat.commande = null;
    return true;
  }
  toast('Ta commande est en cours. Tu pourras recommander quand tout sera récupéré.', true);
  return false;
}

function ajouter(carte, bouton) {
  if (!peutAjouter()) { return; }
  const cle = carte.closest('.menu-stand').dataset.stand;
  const p = Number(carte.dataset.plat);
  const v = versionChoisie(carte);
  const plat = RESTOS[cle].plats[p];
  const ver = plat.versions[v];
  const erreur = carte.querySelector('.item-error');

  // Plat en rupture (disponible = 0 dans la base) : message d'erreur, pas d'ajout
  if (ver.dispo === false) {
    erreur.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.5v.2"/></svg>' +
      '<span>' + plat.nom + ' · ' + ver.nom + ' n\'est plus dispo chez ' + RESTOS[cle].logo + '. Choisis une autre version ?</span>';
    erreur.hidden = false;
    carte.classList.remove('secoue');
    void carte.offsetWidth; // relance l'animation
    carte.classList.add('secoue');
    const label = carte.querySelector('input[value="' + v + '"]').closest('.version');
    if (label) { label.classList.add('off'); }
    return;
  }
  erreur.hidden = true;

  // Si ce plat (même identifiant API) est déjà dans le panier, on augmente la quantité
  let trouvee = false;
  for (let i = 0; i < etat.panier.length; i++) {
    if (etat.panier[i].platId === ver.id) {
      etat.panier[i].qte++;
      trouvee = true;
    }
  }
  if (!trouvee) {
    // On recopie ce qu'il faut afficher : le panier ne dépend plus du menu affiché (qui change avec les filtres)
    let nom = plat.nom;
    if (plat.versions.length > 1) { nom = plat.nom + ' · ' + ver.nom; }
    etat.panier.push({ platId: ver.id, resto: cle, nom: nom, regime: ver.regime, kcal: ver.kcal, prot: ver.prot, prix: ver.prix, qte: 1, type: plat.type, allergenes: ver.allergenes });
  }

  // Le + devient ✓ un instant (même effet que sur le site)
  bouton.classList.add('ajoute');
  setTimeout(function () { bouton.classList.remove('ajoute'); }, 1200);

  annoncer(plat.nom + ' ' + ver.nom + ' ajouté au panier');
  majPanier(true);
}

/* ---------- 9. Panier ---------- */
// Total affiché à titre indicatif : le vrai total est recalculé par le serveur avec les prix de la base
function totalPanier() {
  let total = 0;
  let nb = 0;
  for (let i = 0; i < etat.panier.length; i++) {
    total += etat.panier[i].prix * etat.panier[i].qte;
    nb += etat.panier[i].qte;
  }
  let remise = 0;
  if (formuleAvenue(etat.panier)) { remise = REMISE_FORMULE; }
  return { total: total - remise, nb: nb, remise: remise, sousTotal: total };
}

function majPanier(animer) {
  const t = totalPanier();
  const btn = document.getElementById('cartBtn');
  document.getElementById('cartCount').textContent = t.nb;
  if (t.nb > 0) { btn.classList.add('has'); } else { btn.classList.remove('has'); }
  // Le compteur de la barre du site (en haut de l'accueil)
  const compteSite = document.getElementById('avCount');
  compteSite.textContent = t.nb;
  if (t.nb > 0) { compteSite.classList.add('plein'); } else { compteSite.classList.remove('plein'); }
  if (animer) {
    btn.classList.remove('rebond');
    compteSite.classList.remove('rebond');
    void btn.offsetWidth;
    btn.classList.add('rebond');
    compteSite.classList.add('rebond');
  }

  const barre = document.getElementById('cartBar');
  const etape = document.getElementById('order').dataset.step;
  if (t.nb > 0 && etape !== 'cart' && etat.commande === null) {
    barre.hidden = false;
    let mot = ' articles';
    if (t.nb === 1) { mot = ' article'; }
    document.getElementById('cartBarLabel').textContent = 'Voir le panier · ' + t.nb + mot;
    document.getElementById('cartBarTotal').textContent = euros(t.total);
  } else {
    barre.hidden = true;
  }
  afficherColonneDroite();
}

function afficherColonneDroite() {
  if (etat.commande !== null) {
    afficherSuivi();
  } else {
    afficherPanier('');
  }
}

// message : texte d'erreur à afficher au-dessus du bouton de paiement ('' = aucun)
function afficherPanier(message) {
  const zone = document.getElementById('cart');
  const t = totalPanier();
  if (t.nb === 0) {
    zone.innerHTML = '<h2 class="titre-av cart-title">Ton panier</h2><div class="panier-vide"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14l-1.4 11.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></svg><p>Ton panier est vide. Choisis un resto et ajoute un plat.</p></div>';
    return;
  }

  let nbRestos = 0;
  let html = '';
  for (let i = 0; i < ORDRE.length; i++) {
    const cle = ORDRE[i];
    let lignes = '';
    for (let j = 0; j < etat.panier.length; j++) {
      const l = etat.panier[j];
      if (l.resto !== cle) { continue; }
      let allergenes = 'Allergènes : aucun';
      if (l.allergenes && l.allergenes.length > 0) { allergenes = 'Allergènes : ' + listeAllergenes(l.allergenes); }
      lignes += '<div class="line">' + picto(l.regime, l.resto) + '<span class="line-name">' + l.nom + '</span><b class="price">' + euros(l.prix * l.qte) + '</b>' +
        '<span class="line-num">' + l.kcal + ' kcal · ' + l.prot + ' g prot.</span>' +
        '<span class="line-allergenes">' + allergenes + '</span>' +
        '<span class="stepper"><button type="button" data-moins="' + j + '" aria-label="Retirer un ' + l.nom + '">−</button><span>' + l.qte + '</span><button type="button" data-plus="' + j + '" aria-label="Ajouter un ' + l.nom + '">+</button></span></div>';
    }
    if (lignes !== '') {
      nbRestos++;
      html += '<div class="cart-group t-' + cle + '"><div class="cart-group-head">' + logoStand(cle) + '<span class="etiquette">Retrait ' + RESTOS[cle].num + '</span></div>' + lignes + '</div>';
    }
  }

  let titre = '1 stand, 1 paiement.';
  if (nbRestos > 1) { titre = nbRestos + ' stands, 1 seul paiement.'; }

  // Formule L'Avenue : la remise, ou l'astuce pour l'obtenir
  let formule = '';
  if (t.remise > 0) {
    formule = '<div class="formule"><span>Formule L\'Avenue</span><b>−' + euros(t.remise) + '</b></div>';
  } else if (formuleProche(etat.panier)) {
    formule = '<p class="formule-astuce">Ajoute une boisson ou un dessert d\'un autre stand (Fika, bar Fizz…) : −2 € avec la Formule L\'Avenue.</p>';
  }

  let erreur = '';
  if (message !== '') {
    erreur = '<p class="item-error" role="alert"><span>' + message + '</span></p>';
  }

  // Où récupérer sa commande : toujours au comptoir de chaque stand (pas de service à table)
  let retrait = 'Retrait au comptoir de chaque stand, pas de service à table. On te prévient pour chacun.';
  if (RETRAIT) { retrait = 'Retrait au comptoir de chaque stand, à l\'heure choisie. On te prévient pour chacun.'; }

  zone.innerHTML = '<h2 class="titre-av cart-title">' + titre + '</h2>' + html + formule +
    '<p class="note"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.5v.2"/></svg>' +
    '<span>Vérifie les allergènes : ils sont indiqués sous chaque plat, pour la version choisie (n° 1 à 14 du règlement).</span></p>' +
    blocRetrait() +
    '<p class="retrait-info"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h16l-1 10H5zM8 10V7a4 4 0 0 1 8 0v3"/></svg><span>' + retrait + '</span></p>' +
    '<div class="total"><span class="titre-av">Total</span><b>' + euros(t.total) + '</b></div>' + erreur +
    '<div class="pay"><button type="button" class="bouton bouton-rose" data-payer="carte">Payer ' + euros(t.total) + '</button></div>' +
    '<p class="secure">Paiement simulé · pas besoin de compte, le passeport se propose après le paiement</p>';
}

// Le choix « Sur place » ou « À emporter », puis ce qu'il faut pour chaque cas :
// le numéro de la table, ou le prénom et le créneau (click & collect)
function blocRetrait() {
  let sur = ' checked';
  let emporter = '';
  if (RETRAIT) { sur = ''; emporter = ' checked'; }
  let html = '<div class="retrait">' +
    '<p class="titre-av retrait-titre">Comment tu commandes ?</p>' +
    '<div class="mode-choix" role="radiogroup" aria-label="Sur place ou à emporter">' +
      '<label class="mode-opt"><input type="radio" name="mode" value="place"' + sur + '><span>Sur place<small>à une table</small></span></label>' +
      '<label class="mode-opt"><input type="radio" name="mode" value="emporter"' + emporter + '><span>À emporter<small>click &amp; collect</small></span></label>' +
    '</div>';
  if (RETRAIT) {
    html += champsEmporter();
  } else {
    html += champTable();
  }
  return html + '</div>';
}

// Sur place : le numéro de la table (déjà rempli si le QR code de la table a été scanné)
function champTable() {
  let valeur = '';
  if (TABLE > 0) { valeur = ' value="' + TABLE + '"'; }
  let invalide = '';
  let message = '';
  if (etat.erreurTable) {
    invalide = ' aria-invalid="true" aria-describedby="erreurTableCart"';
    message = '<p class="champ-erreur" id="erreurTableCart">Indique ton numéro de table (de 1 à ' + NB_TABLES + ').</p>';
  }
  return '<label class="champ-label" for="modeTable">Numéro de ta table <small>(il est sur le QR code de ta table)</small></label>' +
    '<input type="number" class="saisie" id="modeTable" inputmode="numeric" min="1" max="' + NB_TABLES + '" placeholder="12" autocomplete="off"' + valeur + invalide + '>' +
    message +
    '<p class="muted">On ne t\'apporte rien : tu retires chaque plat au comptoir du stand, on te prévient quand c\'est prêt.</p>';
}

// Click & collect : le prénom et le créneau
function champsEmporter() {
  const creneaux = creneauxDuJour();
  if (creneaux.length === 0) {
    return '<p class="item-error"><span>Plus de créneau de retrait aujourd\'hui : on ferme à minuit. À demain !</span></p>';
  }

  // Si le créneau gardé n'est plus possible (l'heure a passé), on prend le premier
  if (creneaux.indexOf(etat.retraitHeure) === -1) {
    etat.retraitHeure = creneaux[0];
  }

  let options = '';
  for (let i = 0; i < creneaux.length; i++) {
    let choisi = '';
    if (creneaux[i] === etat.retraitHeure) { choisi = ' selected'; }
    options += '<option value="' + creneaux[i] + '"' + choisi + '>' + creneaux[i] + '</option>';
  }

  // Le prénom est remis dans le champ avec la même protection que le reste (pas de HTML)
  const prenom = document.createElement('span');
  prenom.textContent = etat.retraitPrenom;

  let invalide = '';
  let messagePrenom = '';
  if (etat.erreurPrenom) {
    invalide = ' aria-invalid="true" aria-describedby="erreurPrenom"';
    messagePrenom = '<p class="champ-erreur" id="erreurPrenom">Indique ton prénom : c\'est lui qu\'on appellera au comptoir.</p>';
  }

  return '<label class="champ-label" for="retraitPrenom">Ton prénom <small>(on t\'appelle au comptoir)</small></label>' +
    '<input type="text" class="saisie" id="retraitPrenom" maxlength="40" autocomplete="given-name" value="' + prenom.innerHTML.replace(/"/g, '&quot;') + '"' + invalide + '>' +
    messagePrenom +
    '<label class="champ-label" for="retraitHeure">Heure de retrait</label>' +
    '<select class="saisie" id="retraitHeure">' + options + '</select>' +
    '<p class="muted">Ta commande est préparée pour cette heure-là, et payée en ligne.</p>';
}

// Le client change de mode dans le panier
function choisirMode(emporter) {
  RETRAIT = emporter;
  try { sessionStorage.setItem(CLE_MODE, emporter ? 'emporter' : 'place'); } catch (e) { /* navigation privée : tant pis */ }
  etat.erreurPrenom = false;
  etat.erreurTable = false;
  majTexteTable();
  afficherPanier('');
}

function changerQuantite(index, delta) {
  etat.panier[index].qte += delta;
  if (etat.panier[index].qte <= 0) {
    etat.panier.splice(index, 1);
  }
  majPanier(false);
}

/* ---------- 10. Paiement : POST /api/orders ---------- */
function payer() {
  // Le corps de la requête : la table et, pour chaque ligne, l'identifiant du plat et la quantité.
  // On n'envoie PAS les prix : c'est le serveur qui les lit dans la base.
  const lignes = [];
  for (let i = 0; i < etat.panier.length; i++) {
    lignes.push({ plat_id: etat.panier[i].platId, quantite: etat.panier[i].qte });
  }

  // Sur place : la table du QR code (ou tapée par le client). À emporter : le prénom et le créneau.
  if (!RETRAIT && TABLE === 0) {
    etat.erreurTable = true;
    afficherPanier('');
    document.getElementById('modeTable').focus();
    return;
  }
  let corps = { table: TABLE, lignes: lignes };
  if (RETRAIT) {
    if (etat.retraitPrenom.trim() === '') {
      etat.erreurPrenom = true;
      afficherPanier('');
      document.getElementById('retraitPrenom').focus();
      return;
    }
    corps = { retrait: { prenom: etat.retraitPrenom.trim(), heure: etat.retraitHeure }, lignes: lignes };
  }

  // On bloque les boutons pendant l'envoi (évite de payer deux fois)
  const boutons = document.querySelectorAll('[data-payer]');
  for (let i = 0; i < boutons.length; i++) {
    boutons[i].disabled = true;
  }

  fetch(API + '/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps)
  })
    .then(lireReponse)
    .then(function (donnees) {
      // 201 : la commande est créée et découpée en une sous-commande par resto
      etat.commande = creerCommande(donnees, donnees.code_suivi);
      majGroupes(donnees.sous_commandes);
      etat.panier = [];
      garderSuivi(donnees.code_suivi);

      let mot = ' stands.';
      if (etat.commande.groupes.length === 1) { mot = ' stand.'; }
      toast('Paiement validé. Commande envoyée à ' + etat.commande.groupes.length + mot);
      annoncer('Paiement validé');

      allerA('cart');
      majPanier(false);
      demarrerSuivi();
      verifierPasseport();
    })
    .catch(function (erreur) {
      // 400 (plat en rupture...) ou serveur injoignable : on reste sur le panier avec le message
      if (erreur instanceof TypeError) {
        afficherPanier(messageReseau(erreur));
      } else {
        afficherPanier('Commande refusée : ' + erreur.message);
      }
      const boutonsApres = document.querySelectorAll('[data-payer]');
      for (let i = 0; i < boutonsApres.length; i++) {
        boutonsApres[i].disabled = false;
      }
    });
}

/* ---------- 11. Suivi : GET /api/orders/{code} toutes les 5 secondes ---------- */

// La commande en cours, à partir de la réponse de POST /orders ou de GET /orders/{code}
function creerCommande(donnees, code) {
  return {
    id: donnees.commande_id, code: code, table: donnees.table, retrait: donnees.retrait,
    remise: donnees.remise || 0, total: donnees.total, groupes: [],
    creeLe: donnees.cree_le || '',
    passeport: null,      // { tampons, sur, commandes, plats_offerts } si le client est connecté
    connecte: false,
    passeportFerme: false // « Plus tard » : on ne propose plus le passeport pour cette commande
  };
}

// Le client est-il connecté ? Si oui, la commande est déjà sur son passeport (GET /clients/moi).
// 401 = pas connecté : on lui proposera d'ajouter la commande à son passeport.
function verifierPasseport() {
  // Le navigateur retient la connexion faite sur compte.html : sinon on évite l'appel (et l'erreur 401 en console)
  if (localStorage.getItem('lavenue_connecte') !== '1') {
    afficherSuivi();
    return;
  }
  fetch(API + '/clients/moi', { credentials: 'same-origin' })
    .then(function (reponse) {
      if (!reponse.ok) { return null; }
      return reponse.json();
    })
    .then(function (donnees) {
      if (etat.commande === null) { return; }
      if (donnees && donnees.passeport) {
        etat.commande.connecte = true;
        etat.commande.passeport = donnees.passeport;
      }
      afficherSuivi();
    })
    .catch(function () {
      // Pas de réseau : le bloc passeport propose simplement de se connecter
    });
}

// Recharger la page ne fait plus perdre la commande : on la retrouve avec son code de suivi
function reprendreSuivi() {
  const code = lireSuivi();
  if (!code) { return; }
  fetch(API + '/orders/' + code)
    .then(lireReponse)
    .then(function (donnees) {
      etat.commande = creerCommande(donnees, code);
      majGroupes(donnees.sous_commandes);
      if (!document.getElementById('order').hidden) { allerA('cart'); } else { majPanier(false); }
      demarrerSuivi();
      verifierPasseport();
    })
    .catch(function () {
      // Code inconnu ou trop ancien : on l'oublie
      oublierSuivi();
    });
}

// Met à jour les groupes (un par resto) à partir des sous-commandes renvoyées par l'API.
// Si un groupe passe à « prête », on affiche l'alerte.
function majGroupes(sousCommandes) {
  for (let i = 0; i < sousCommandes.length; i++) {
    const sc = sousCommandes[i];

    // Les plats de ce resto : « 2 × Latte – Avoine »
    const noms = [];
    for (let j = 0; j < sc.lignes.length; j++) {
      let nom = sc.lignes[j].nom;
      if (sc.lignes[j].quantite > 1) { nom = sc.lignes[j].quantite + ' × ' + nom; }
      noms.push(nom);
    }

    // Position du statut dans la liste : recue = 0, en_preparation = 1, prete = 2, servie = 3
    const etape = STATUTS.indexOf(sc.statut);

    // Ce groupe existe-t-il déjà ?
    let groupe = null;
    for (let k = 0; k < etat.commande.groupes.length; k++) {
      if (etat.commande.groupes[k].sousCommandeId === sc.id) {
        groupe = etat.commande.groupes[k];
      }
    }
    if (groupe === null) {
      groupe = { sousCommandeId: sc.id, resto: cleDuStand(sc.stand_id), plats: noms, lignes: sc.lignes, etape: etape, recupere: false };
      etat.commande.groupes.push(groupe);
    } else {
      // Le passage à « prête » déclenche l'alerte client (une seule fois)
      if (etape === 2 && groupe.etape < 2) {
        groupe.etape = etape;
        montrerPret(groupe);
      }
      groupe.etape = etape;
    }
  }
}

function demarrerSuivi() {
  clearInterval(minuteur);
  minuteur = setInterval(suivre, INTERVALLE_SUIVI);
}

// Un appel de polling : on redemande l'état, on met à jour l'écran
function suivre() {
  fetch(API + '/orders/' + etat.commande.code)
    .then(lireReponse)
    .then(function (donnees) {
      majGroupes(donnees.sous_commandes);

      // On arrête de demander quand tous les restos ont servi
      let toutServi = true;
      for (let i = 0; i < etat.commande.groupes.length; i++) {
        if (etat.commande.groupes[i].etape < 3) { toutServi = false; }
      }
      if (toutServi) { clearInterval(minuteur); oublierSuivi(); }
      afficherSuivi();
    })
    .catch(function () {
      // Réseau coupé un instant : on ne fait rien, le prochain appel réessaiera
    });
}

// « 2026-12-16 18:58:10 » -> « 16/12/2026 · 18:58 » (sans date de l'API : l'heure du téléphone)
function dateDuBon(texte) {
  if (texte && texte.length >= 16) {
    return texte.slice(8, 10) + '/' + texte.slice(5, 7) + '/' + texte.slice(0, 4) + ' · ' + texte.slice(11, 16);
  }
  const d = new Date();
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() +
    ' · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// Le bon de commande : un ticket, avec un bloc par stand (logo, plats, prix, avancement)
function afficherSuivi() {
  const c = etat.commande;

  // Sur place : le numéro de table. À emporter : le créneau et le prénom.
  let ou = '<b>Table ' + c.table + '</b><span>Sur place · retrait au comptoir</span>';
  if (c.retrait) {
    const prenom = document.createElement('span');
    prenom.textContent = c.retrait.prenom;
    ou = '<b>À emporter · ' + c.retrait.heure + '</b><span>Au nom de ' + prenom.innerHTML + '</span>';
  }

  // L'état général, en une phrase
  let nbPrets = 0;
  let nbFinis = 0;
  for (let i = 0; i < c.groupes.length; i++) {
    let e = c.groupes[i].etape;
    if (c.groupes[i].recupere) { e = 3; }
    if (e >= 2) { nbPrets++; }
    if (e === 3) { nbFinis++; }
  }
  let titre = 'C\'est parti !';
  if (nbPrets > 0) { titre = 'Ça arrive !'; }
  if (nbFinis === c.groupes.length) { titre = 'Bon appétit !'; }

  let blocs = '';
  let sousTotal = 0;
  for (let i = 0; i < c.groupes.length; i++) {
    const g = c.groupes[i];
    const r = RESTOS[g.resto];

    // « C'est récupéré » est seulement un affichage côté client : c'est le stand qui passe le ticket à « servie »
    let etape = g.etape;
    if (g.recupere) { etape = 3; }

    // Les plats du stand, avec quantité et prix
    let lignes = '';
    const liste = g.lignes || [];
    for (let j = 0; j < liste.length; j++) {
      const l = liste[j];
      let prix = '';
      if (l.prix_unitaire !== undefined) {
        prix = euros(l.prix_unitaire * l.quantite);
        sousTotal += l.prix_unitaire * l.quantite;
      }
      lignes += '<li><span class="bon-q">' + l.quantite + '×</span><span class="bon-nom">' + l.nom + '</span><b>' + prix + '</b></li>';
    }

    // Les 3 étapes de la charte : Reçue, En préparation, Prête
    let etapes = '';
    for (let e = 0; e < 3; e++) {
      let cl = '';
      if (e < etape) { cl = 'done'; }
      if (e === etape) { cl = 'now'; }
      etapes += '<li class="' + cl + '">' + ETAPES[e] + '</li>';
    }

    let comptoir = 'au ' + r.num;
    if (g.resto === 'fizz') { comptoir = 'au bar Fizz'; }
    let message = 'En cuisine';
    if (etape === 0) { message = 'Le stand a bien reçu ta commande'; }
    if (etape === 2) { message = 'Prête ! Viens la chercher ' + comptoir; }
    if (etape === 3) { message = 'Récupérée. Bon appétit !'; }

    let classe = 'bon-stand t-' + g.resto;
    if (etape === 2) { classe += ' bon-pret'; }
    if (etape === 3) { classe += ' bon-fini'; }

    blocs += '<section class="' + classe + '">' +
      '<div class="bon-stand-tete">' + logoStand(g.resto) + '<span class="bon-statut">' + ETAPES[etape] + '</span></div>' +
      '<ul class="bon-lignes">' + lignes + '</ul>' +
      '<ol class="steps">' + etapes + '</ol>' +
      '<p class="bon-msg">' + message + '</p>';
    if (etape === 2) {
      blocs += '<button type="button" class="bouton bouton-rose bouton-plein" data-recupere="' + i + '">C\'est récupéré</button>';
    }
    blocs += '</section>';
  }

  // Les totaux : sous-total, Formule L'Avenue, total payé
  let totaux = '';
  if (c.remise > 0) {
    totaux += '<p><span>Sous-total</span><span>' + euros(sousTotal) + '</span></p>' +
      '<p class="bon-remise"><span>Formule L\'Avenue</span><span>−' + euros(c.remise) + '</span></p>';
  }
  totaux += '<p class="bon-total"><span>Total payé</span><b>' + euros(c.total) + '</b></p>';

  // Nouvelle commande : seulement quand tout est récupéré
  let fin = '<p class="bon-attente">Tu pourras passer une nouvelle commande quand tous les stands t\'auront servi.</p>';
  if (commandeTerminee()) {
    fin = '<button type="button" class="bouton bouton-rose bouton-plein" id="nouvelle">Nouvelle commande</button>';
  }

  const html = '<h2 class="titre-av cart-title">' + titre + '</h2>' +
    '<article class="bon" aria-label="Bon de commande ' + c.id + '">' +
      '<header class="bon-tete">' +
        '<img src="kit/00-LAvenue/lavenue-logo-nuit-compact.svg" alt="L\'Avenue" class="bon-logo" width="56" height="42">' +
        '<div class="bon-titre"><span>Bon de commande</span><span class="bon-date">' + dateDuBon(c.creeLe) + '</span></div>' +
        '<div class="bon-num"><span>Commande</span><b>' + c.id + '</b></div>' +
      '</header>' +
      '<div class="bon-ou">' + ou + '</div>' +
      blocs +
      '<div class="bon-totaux">' + totaux + '</div>' +
      '<footer class="bon-pied"><span class="bon-code" aria-hidden="true"></span>' +
        '<span>Suivi ' + String(c.code).slice(0, 8).toUpperCase() + ' · paiement simulé</span></footer>' +
    '</article>' +
    '<div class="signs"><span class="sign-pill">← N°1 – N°3</span><span class="sign-pill">N°4 – N°5 →</span></div>' +
    blocPasseport() + fin;
  document.getElementById('cart').innerHTML = html;
}

// Passeport L'Avenue : 1 commande = 1 tampon, 6 tampons = 1 plat offert.
// Connecté : la commande est déjà tamponnée. Sans compte : on propose de l'ajouter.
function blocPasseport() {
  const c = etat.commande;
  if (c.passeportFerme) { return ''; }
  let tampons = '';
  let n = 0;
  if (c.passeport) { n = c.passeport.tampons; }
  for (let i = 0; i < 6; i++) {
    let classe = 'tampon';
    if (i < n) { classe += ' tamponne'; }
    tampons += '<span class="' + classe + '" aria-hidden="true"></span>';
  }
  if (c.connecte) {
    let texte = n + ' tampon';
    if (n > 1) { texte = n + ' tampons'; }
    return '<div class="passeport-bloc"><p class="etiquette">Passeport L\'Avenue</p>' +
      '<p class="passeport-titre">Commande ajoutée à ton passeport · ' + texte + ' sur 6</p>' +
      '<div class="tampons">' + tampons + '</div>' +
      '<p class="muted">6 tampons = 1 plat offert, dans n\'importe quel stand.</p></div>';
  }
  return '<div class="passeport-bloc"><p class="etiquette">Passeport L\'Avenue</p>' +
    '<p class="passeport-titre">Ajoute ta commande à ton passeport</p>' +
    '<p class="muted">1 commande = 1 tampon, dans n\'importe quel stand. 6 tampons = 1 plat offert. Il suffit d\'un compte léger.</p>' +
    '<div class="passeport-actions"><a class="bouton bouton-petit" href="compte.html?suivi=' + c.code + '&' + parametreRetour + '">Ajouter</a>' +
    '<button type="button" class="bouton bouton-petit bouton-contour" id="passeportPlusTard">Plus tard</button></div></div>';
}

/* ---------- 12. Écran « Commande prête » ---------- */
// Le numéro de commande n'a jamais « N° » : « N° » est réservé aux adresses des stands
let focusAvantPret = null;
function montrerPret(g) {
  const r = RESTOS[g.resto];
  let ou = 'au ' + r.num + ' · ' + r.logo;
  if (g.resto === 'fizz') { ou = 'au bar Fizz, au centre de la halle'; }
  document.getElementById('readyText').textContent = 'Ta commande ' + r.logo + ' est prête : ' + g.plats.join(', ') + '. Viens la chercher ' + ou + '.';
  document.getElementById('readyNum').textContent = String(etat.commande.id);
  let panneau = '← N°1 – N°3';
  if (g.resto === 'spot' || g.resto === 'fika') { panneau = 'N°4 – N°5 →'; }
  if (g.resto === 'fizz') { panneau = 'Bar Fizz · au centre'; }
  document.getElementById('readySign').textContent = panneau;
  focusAvantPret = document.activeElement;
  document.getElementById('ready').hidden = false;
  document.getElementById('readyBtn').focus();
  if (navigator.vibrate) { navigator.vibrate([200, 100, 200]); }
  jouerSonPret();
}

/* Le son « commande prête » : un petit carillon fabriqué ici en fichier WAV (rien à charger).
   Sur téléphone, le son ne part que si le client a touché l'écran avant : on « débloque » donc le son
   au premier toucher. On utilise un lecteur audio (comme une musique) et non le Web Audio, que le
   bouton silencieux de l'iPhone coupe. */
let sonPret = null;
let sonDebloque = false;

function fabriquerCarillon() {
  const taux = 22050;
  const nb = Math.floor(taux * 2.4);
  const octets = new Uint8Array(44 + nb * 2);
  const vue = new DataView(octets.buffer);
  function ecrire(position, texte) {
    for (let i = 0; i < texte.length; i++) { vue.setUint8(position + i, texte.charCodeAt(i)); }
  }
  // L'en-tête d'un fichier WAV : mono, 16 bits
  ecrire(0, 'RIFF'); vue.setUint32(4, 36 + nb * 2, true); ecrire(8, 'WAVE'); ecrire(12, 'fmt ');
  vue.setUint32(16, 16, true); vue.setUint16(20, 1, true); vue.setUint16(22, 1, true);
  vue.setUint32(24, taux, true); vue.setUint32(28, taux * 2, true); vue.setUint16(32, 2, true); vue.setUint16(34, 16, true);
  ecrire(36, 'data'); vue.setUint32(40, nb * 2, true);

  const notes = [1046.5, 1318.5, 1568, 2093];   // do, mi, sol, do : un accord qui monte, joué deux fois
  for (let i = 0; i < nb; i++) {
    const t = i / taux;
    let valeur = 0;
    for (let fois = 0; fois < 2; fois++) {
      for (let k = 0; k < notes.length; k++) {
        const d = t - (0.1 + fois * 0.9 + k * 0.12);   // les 0,1 premières secondes restent muettes
        if (d >= 0 && d < 0.7) {
          // Attaque rapide puis extinction douce, comme une clochette
          valeur += Math.sin(2 * Math.PI * notes[k] * d) * Math.exp(-6 * d) * Math.min(1, d / 0.01);
        }
      }
    }
    valeur = valeur * 0.3;
    if (valeur > 1) { valeur = 1; }
    if (valeur < -1) { valeur = -1; }
    vue.setInt16(44 + i * 2, Math.round(valeur * 32767), true);
  }
  return URL.createObjectURL(new Blob([octets], { type: 'audio/wav' }));
}

// À chaque toucher de l'écran tant que le son n'est pas débloqué (le premier suffit en général)
function preparerSon() {
  if (sonDebloque) { return; }
  if (sonPret === null) {
    sonPret = new Audio(fabriquerCarillon());
    sonPret.preload = 'auto';
  }
  const essai = sonPret.play();
  if (essai) {
    essai.then(function () {
      sonPret.pause();
      sonPret.currentTime = 0;
      sonDebloque = true;
    }).catch(function () { /* pas encore autorisé : le prochain toucher réessaiera */ });
  }
}
const GESTES_SON = ['click', 'touchend', 'keydown'];
for (let i = 0; i < GESTES_SON.length; i++) {
  document.addEventListener(GESTES_SON[i], preparerSon);
}

function jouerSonPret() {
  if (sonPret === null) { return; }
  sonPret.currentTime = 0;
  const essai = sonPret.play();
  if (essai) { essai.catch(function () { /* le navigateur refuse : l'écran et la vibration restent */ }); }
}

function fermerPret() {
  document.getElementById('ready').hidden = true;
  if (focusAvantPret && document.body.contains(focusAvantPret)) {
    focusAvantPret.focus();
  }
}

/* ---------- 13. Navigation ---------- */
function allerA(etape) {
  // Il n'y a plus d'étape « liste des stands » : les 6 cartes sont sur la même page
  if (etape === 'restos') { etape = 'menu'; }
  document.getElementById('order').dataset.step = etape;
  window.scrollTo({ top: 0, behavior: 'instant' });
  majPanier(false);
}

function changerVue(vue) {
  // Le navigateur sait animer le passage d'une vue à l'autre : on lui demande
  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.dataset.versVue = vue;
    const transition = document.startViewTransition(function () { appliquerVue(vue); });
    // Deux changements de vue très rapprochés : le navigateur saute le premier, ce n'est pas une erreur
    transition.ready.catch(function () {});
  } else {
    appliquerVue(vue);
  }
}

const CLE_VUE = 'lavenue_vue';
function appliquerVue(vue) {
  try { sessionStorage.setItem(CLE_VUE, vue); } catch (e) { /* navigation privée : tant pis */ }
  const site = document.getElementById('site');
  const commande = document.getElementById('order');
  if (vue === 'order') {
    site.hidden = true;
    commande.hidden = false;
    // Le focus va sur le titre de l'appli (sinon il resterait sur la page cachée)
    document.getElementById('titreTable').focus({ preventScroll: true });
  } else {
    site.hidden = false;
    commande.hidden = true;
    // L'accueil était caché (taille 0) : on lui fait recalculer sa mise à l'échelle
    window.dispatchEvent(new Event('resize'));
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  // Les cartes sont demandées à l'API la première fois qu'on ouvre l'appli
  if (vue === 'order' && !etat.menuCharge) {
    etat.menuCharge = true;
    chargerMenu();
  }
  // Arrivée depuis un stand du site : on descend directement à sa carte
  if (vue === 'order' && etat.standVise !== '') {
    allerAuStand(etat.standVise, false);
    etat.standVise = '';
  }
}

// Fait défiler la page jusqu'à la carte d'un stand (le CSS laisse la place sous les barres collées en haut)
function allerAuStand(cle, doucement) {
  const carte = document.getElementById('appcarte-' + cle);
  if (!carte) { return; }
  let comportement = 'instant';
  if (doucement && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { comportement = 'smooth'; }
  carte.scrollIntoView({ behavior: comportement, block: 'start' });
}

function ouvrirResto(cle) {
  // Déjà dans l'appli (clic sur la barre des stands) : on glisse jusqu'à la carte
  if (!document.getElementById('order').hidden) {
    allerAuStand(cle, true);
    return;
  }
  etat.standVise = cle;
  changerVue('order');
  allerA('menu');
}

/* ---------- 14. Les événements ---------- */
document.addEventListener('click', function (e) {
  const cible = e.target;

  // Boutons « Commander »
  if (cible.closest('[data-goto="order"]')) { changerVue('order'); allerA('restos'); return; }

  // Une enseigne du site ou une ligne de la liste
  const resto = cible.closest('[data-resto]');
  if (resto) { ouvrirResto(resto.dataset.resto); return; }

  // Filtres : on redemande le menu à l'API avec le bon filtre
  const filtre = cible.closest('[data-filter]');
  if (filtre) {
    etat.filtre = filtre.dataset.filter;
    const chips = document.querySelectorAll('[data-filter]');
    for (let i = 0; i < chips.length; i++) {
      chips[i].setAttribute('aria-pressed', String(chips[i] === filtre));
    }
    chargerMenu();
    return;
  }

  // Ajouter un plat
  const ajout = cible.closest('.add');
  if (ajout) { ajouter(ajout.closest('.item'), ajout); return; }

  // Quantités
  const moins = cible.closest('[data-moins]');
  if (moins) { changerQuantite(Number(moins.dataset.moins), -1); return; }
  const plus = cible.closest('[data-plus]');
  if (plus) { changerQuantite(Number(plus.dataset.plus), 1); return; }

  // Paiement
  if (cible.closest('[data-payer]')) { payer(); return; }

  // La carte ne s'est pas chargée : on réessaie
  const reessayer = cible.closest('[data-reessayer]');
  if (reessayer) {
    const cle = reessayer.dataset.reessayer;
    RESTOS[cle].etat = 'chargement';
    afficherStand(cle);
    chargerUnStand(cle, etat.numero);
    return;
  }

  // Suivi
  const recup = cible.closest('[data-recupere]');
  if (recup) { etat.commande.groupes[Number(recup.dataset.recupere)].recupere = true; afficherSuivi(); return; }
  if (cible.closest('#passeportPlusTard')) { etat.commande.passeportFerme = true; afficherSuivi(); return; }
  if (cible.closest('#nouvelle')) { nouvelleCommande(); return; }
});

// « Nouvelle commande » : le bouton n'apparaît que quand tous les stands ont servi
function nouvelleCommande() {
  clearInterval(minuteur);
  oublierSuivi();
  etat.commande = null;
  allerA('restos');
}

// Le badge nutrition et les allergènes suivent la version choisie
document.getElementById('menu').addEventListener('change', function (e) {
  const carte = e.target.closest('.item');
  if (!carte) { return; }
  const plat = RESTOS[carte.closest('.menu-stand').dataset.stand].plats[Number(carte.dataset.plat)];
  const v = plat.versions[Number(e.target.value)];
  carte.querySelector('.item-badge').innerHTML = badge(v.kcal, v.prot);
  carte.querySelector('.item-allergenes').innerHTML = texteAllergenes(v.allergenes);
  carte.querySelector('.item-error').hidden = true;
});

document.getElementById('backBtn').addEventListener('click', function () {
  const etape = document.getElementById('order').dataset.step;
  const telephone = window.matchMedia('(max-width: 899px)').matches;
  if (telephone && etape === 'cart') { allerA('menu'); return; }
  changerVue('site');
});
// Le logo de l'appli ramène au site sans recharger la page (la commande en cours reste suivie)
document.querySelector('.appbar-logo').addEventListener('click', function (e) {
  e.preventDefault();
  changerVue('site');
});

/* ---------- La table : « Vous êtes sur quelle table ? » ---------- */
let focusAvantTable = null;
function ouvrirChoixTable() {
  focusAvantTable = document.activeElement;
  const fenetre = document.getElementById('choixTable');
  const champ = document.getElementById('numTable');
  fenetre.hidden = false;
  document.getElementById('erreurTable').hidden = true;
  champ.removeAttribute('aria-invalid');
  if (TABLE > 0) { champ.value = TABLE; } else { champ.value = ''; }
  champ.focus();
}
function fermerChoixTable() {
  document.getElementById('choixTable').hidden = true;
  if (focusAvantTable && document.body.contains(focusAvantTable)) { focusAvantTable.focus(); }
}
document.getElementById('formTable').addEventListener('submit', function (e) {
  e.preventDefault();
  const champ = document.getElementById('numTable');
  const n = Number(champ.value);
  if (!tableValide(n)) {
    document.getElementById('erreurTable').hidden = false;
    champ.setAttribute('aria-invalid', 'true');
    champ.focus();
    return;
  }
  TABLE = n;
  garderTable(n);
  majTexteTable();
  fermerChoixTable();
  toast('Table ' + n + ' : c\'est noté.');
});
document.getElementById('choixTableRetour').addEventListener('click', function () {
  fermerChoixTable();
  changerVue('site');
});
document.getElementById('choixTable').addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { fermerChoixTable(); changerVue('site'); }
});
// Changer de table : un clic sur la pastille « Table 12 »
document.getElementById('pastilleTable').addEventListener('click', function () {
  allerA('cart');   // le mode (sur place / à emporter) et la table se choisissent dans le panier
});
document.getElementById('cartBtn').addEventListener('click', function () { allerA('cart'); });
document.getElementById('cartBar').addEventListener('click', function () { allerA('cart'); });
document.getElementById('readyBtn').addEventListener('click', fermerPret);
// Écran « prête » : Échap ferme ; Tab reste sur le seul bouton de l'écran (focus piégé)
document.getElementById('ready').addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { fermerPret(); return; }
  if (e.key === 'Tab') {
    e.preventDefault();
    document.getElementById('readyBtn').focus();
  }
});
document.getElementById('menuBtn').addEventListener('click', function () {
  const nav = document.getElementById('nav');
  const ouvert = nav.classList.toggle('open');
  document.body.classList.toggle('menu-ouvert', ouvert);
  this.setAttribute('aria-expanded', String(ouvert));
});
// Échap ferme le menu mobile et rend le focus au bouton (accessibilité clavier)
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && document.body.classList.contains('menu-ouvert')) {
    document.getElementById('nav').classList.remove('open');
    document.body.classList.remove('menu-ouvert');
    document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
    document.getElementById('menuBtn').focus();
  }
});

/* ---------- 15. Démarrage ---------- */
// Les textes qui dépendent de la table (titre, pastille, liens « Mon compte »)
let parametreRetour = '';
function majTexteTable() {
  if (RETRAIT) {
    parametreRetour = 'retrait=1';
    document.getElementById('titreTable').textContent = 'Salut ! Commande en click & collect.';
    document.getElementById('pastilleTable').textContent = 'Click & collect';
  } else if (TABLE === 0) {
    parametreRetour = '';
    document.getElementById('titreTable').textContent = 'Salut ! On commande ?';
    document.getElementById('pastilleTable').textContent = 'Sur place';
  } else {
    parametreRetour = 'table=' + TABLE;
    document.getElementById('titreTable').textContent = 'Salut ! Tu es à la table ' + TABLE + '.';
    document.getElementById('pastilleTable').textContent = 'Table ' + TABLE;
  }
  let lien = 'compte.html';
  if (parametreRetour !== '') { lien = 'compte.html?' + parametreRetour; }
  document.getElementById('lienCompteSite').href = lien;
  document.getElementById('lienCompteCommande').href = lien;
}
majTexteTable();

// Au chargement : on revient sur la vue où était le client (site ou appli).
// Première visite par un QR code : directement la commande (le client veut commander, pas lire l'accueil).
let vueGardee = null;
try { vueGardee = sessionStorage.getItem(CLE_VUE); } catch (e) { vueGardee = null; }
if (vueGardee === 'order' || (vueGardee === null && ouverteParQrCode())) {
  changerVue('order');
}

// Click & collect : on garde le prénom et le créneau en mémoire quand le client les change
// (le panier est redessiné à chaque modification, les champs seraient sinon vidés)
document.getElementById('cart').addEventListener('input', function (e) {
  if (e.target.id === 'modeTable') {
    // Sur place : le numéro de table tapé est gardé tout de suite (sans redessiner le panier : le curseur reste dans le champ)
    const n = Number(e.target.value);
    if (tableValide(n)) {
      TABLE = n;
      garderTable(n);
      majTexteTable();
      etat.erreurTable = false;
      e.target.removeAttribute('aria-invalid');
      e.target.removeAttribute('aria-describedby');
      const erreurTable = document.getElementById('erreurTableCart');
      if (erreurTable) { erreurTable.remove(); }
    }
  }
  if (e.target.id === 'retraitPrenom') {
    etat.retraitPrenom = e.target.value;
    // Le prénom est tapé : on retire l'erreur sans redessiner le panier (le curseur reste dans le champ)
    if (etat.erreurPrenom && etat.retraitPrenom.trim() !== '') {
      etat.erreurPrenom = false;
      e.target.removeAttribute('aria-invalid');
      e.target.removeAttribute('aria-describedby');
      const message = document.getElementById('erreurPrenom');
      if (message) { message.remove(); }
    }
  }
});
document.getElementById('cart').addEventListener('change', function (e) {
  if (e.target.name === 'mode') { choisirMode(e.target.value === 'emporter'); return; }
  if (e.target.id === 'retraitHeure') { etat.retraitHeure = e.target.value; }
});
majPanier(false);
reprendreSuivi();
