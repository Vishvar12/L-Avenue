/* =========================================================
   L'AVENUE · maquette branchée sur l'API
   - les menus viennent de GET /api/stands/{id}/menu
   - les filtres veggie, vegan, ≤ 10 € et sans gluten appellent GET /api/menus
   - le paiement envoie POST /api/orders
   - le suivi interroge GET /api/orders/{code} toutes les 5 secondes (polling)
   Code volontairement simple : fonctions, boucles for, if/else, fetch avec .then().
   ========================================================= */

/* ---------- 1. Réglages et données fixes ---------- */

// Adresse de l'API, relative à la page : marche sur MAMP ET sur le serveur.
// MAMP    : /lavenue/public/api/index.php/stands
// Serveur : /api/index.php/stands (Nginx l'envoie aussi vers api/index.php)
const API = 'api/index.php';

// Le polling : toutes les 5 secondes, le téléphone redemande l'état de sa commande
const INTERVALLE_SUIVI = 5000;

// Numéro de table : lu dans l'adresse (le QR code de la table contient ?table=12).
// Sans paramètre, on prend la table 24 de la maquette.
function lireTable() {
  const parametres = new URLSearchParams(window.location.search);
  const table = Number(parametres.get('table'));
  if (Number.isInteger(table) && table >= 1 && table <= 100) {
    return table;
  }
  return 24;
}
const TABLE = lireTable();

// Click & collect : le QR de la vitrine ouvre la page avec ?retrait=1 (commande à emporter)
function lireRetrait() {
  const parametres = new URLSearchParams(window.location.search);
  return parametres.get('retrait') === '1';
}
const RETRAIT = lireRetrait();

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
const RESTOS = {
  yoru:    { id: 1, num: 'N°1', cat: 'Asie',          logo: 'YORU',     tag: 'Tokyo night',           attente: 12, info: '6 pays d\'Asie, tous les jours', plats: [] },
  braises: { id: 2, num: 'N°2', cat: 'Burgers',       logo: 'BRAISES',  tag: 'Smash & grill',         attente: 8,  info: 'Smash burgers et bowls',          plats: [] },
  escale:  { id: 3, num: 'N°3', cat: 'Cuisine votée', logo: 'L\'Escale', tag: 'Vol du mois',          attente: 10, info: 'Ce mois-ci : Mexique',             plats: [] },
  spot:    { id: 4, num: 'N°4', cat: 'Sport',         logo: 'SPOT',     tag: 'Fuel · bowls · shakes', attente: 6,  info: '−10 % avec ta carte de salle',     plats: [] },
  fika:    { id: 5, num: 'N°5', cat: 'Café dessert',  logo: 'fika',     tag: 'Kaffe & bullar',        attente: 3,  info: 'Café, bullar et douceurs',         plats: [] }
};
const ORDRE = ['yoru', 'braises', 'escale', 'spot', 'fika'];

// Les 4 statuts de l'API, dans l'ordre, et leur libellé à l'écran
const STATUTS = ['recue', 'en_preparation', 'prete', 'servie'];
const ETAPES = ['Reçue', 'En prépa', 'Prête', 'Récupérée'];

/* ---------- 2. L'état de l'application ---------- */
const etat = {
  resto: 'braises',   // resto affiché dans le menu
  filtre: 'tout',     // tout, veggie, vegan, petitprix, viande, prot, sansgluten, sanslait
  chargement: false,  // true pendant un appel à l'API
  erreurMenu: '',     // message si l'API ne répond pas
  panier: [],         // lignes : { platId, resto, nom, regime, kcal, prot, prix, qte }
  commande: null,     // créée au paiement : { id, code, table, retrait, groupes }
  retraitPrenom: '',  // click & collect : le prénom appelé au comptoir
  retraitHeure: ''    // click & collect : le créneau choisi, ex. "12:30"
};
let minuteur = null;

/* ---------- 3. Petites fonctions utiles ---------- */
function euros(n) {
  return n.toFixed(2).replace('.', ',') + ' €';
}

function picto(regime) {
  if (regime === 'viande') {
    return '<span class="pi pi-viande" aria-hidden="true"></span>';
  }
  if (regime === 'veggie') {
    return '<span class="pi pi-veggie" aria-hidden="true"></span>';
  }
  return '<svg class="pi" viewBox="0 0 12 11" aria-hidden="true"><path d="M6 1 11 10H1z" style="fill:var(--pink);stroke:currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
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

// La ligne « Allergènes : gluten, lait » affichée sur chaque plat
function texteAllergenes(liste) {
  if (liste.length === 0) {
    return '<b>Allergènes :</b> aucun des 14 allergènes majeurs';
  }
  let noms = '';
  for (let i = 0; i < liste.length; i++) {
    let nom = liste[i];
    if (NOMS_ALLERGENES[nom]) { nom = NOMS_ALLERGENES[nom]; }
    if (i > 0) { noms = noms + ', '; }
    noms = noms + nom;
  }
  return '<b>Allergènes :</b> ' + noms;
}

// Les filtres veggie, vegan, ≤ 10 € et sans gluten sont faits par l'API.
// « Viande », « +30 g prot. » et « Sans lait » n'existent pas dans l'API : on les fait ici, dans le navigateur.
function passeLeFiltre(v) {
  if (etat.filtre === 'viande') { return v.regime === 'viande'; }
  if (etat.filtre === 'prot') { return v.prot >= 30; }
  // Sans lait : on cache les versions dont la liste d'allergènes contient « lait »
  if (etat.filtre === 'sanslait') { return !contient(v.allergenes, 'lait'); }
  return true;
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

function toast(texte) {
  const t = document.getElementById('toast');
  t.innerHTML = '<span class="ok" aria-hidden="true">✓</span>' + texte;
  t.hidden = false;
  setTimeout(function () { t.hidden = true; }, 3200);
}

function devanture(cle, classe) {
  const r = RESTOS[cle];
  return '<div class="' + classe + ' brand b-' + cle + '"><div class="awning"></div><div class="store-body">' +
    '<span class="brand-name">' + r.logo + '</span><span class="brand-tag">' + r.tag + '</span></div></div>';
}

// Lit la réponse de l'API. Si le code HTTP n'est pas 2xx, on lance une erreur
// avec le message renvoyé par l'API ({ "erreur": "..." }).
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

/* ---------- 4. Le site : grille des enseignes ---------- */
function afficherEnseignes() {
  let html = '';
  for (let i = 0; i < ORDRE.length; i++) {
    const cle = ORDRE[i];
    html += '<button type="button" class="store" data-resto="' + cle + '">' + devanture(cle, 'store-front') +
      '<span class="store-cap">' + RESTOS[cle].num + ' · ' + RESTOS[cle].cat + '</span></button>';
  }
  html += '<div class="store"><div class="store-front brand b-fizz"><div class="awning"></div><div class="store-body">' +
    '<span class="brand-name">FIZZ</span><span class="brand-tag">Bar central</span></div></div>' +
    '<span class="store-cap">Bar · sans alcool</span></div>';
  document.getElementById('brandGrid').innerHTML = html;
}

/* ---------- 5. Commande : liste des restos ---------- */
function afficherRestos() {
  let html = '';
  for (let i = 0; i < ORDRE.length; i++) {
    const cle = ORDRE[i];
    const r = RESTOS[cle];
    let actif = 'false';
    if (cle === etat.resto) { actif = 'true'; }
    html += '<button type="button" class="resto-row" data-resto="' + cle + '" aria-current="' + actif + '">' +
      '<div class="mini brand b-' + cle + '"><div class="awning"></div><div class="store-body"><span class="brand-name">' + r.logo + '</span></div></div>' +
      '<div class="r-info"><span class="kicker">' + r.num + ' · ' + r.cat + '</span>' +
      '<span class="r-name">' + r.logo + '</span><span>' + r.info + '</span>' +
      '<span class="r-meta">≈ ' + r.attente + ' min</span></div></button>';
  }
  document.getElementById('restoList').innerHTML = html;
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
      plat = { cle: 'p' + l.id, rubrique: l.rubrique, nom: l.nom, desc: l.description, prix: l.prix, versions: [] };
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
  return plats;
}

// Choisit la bonne route selon le filtre, puis affiche le menu reçu
function chargerMenu() {
  const r = RESTOS[etat.resto];
  let adresse = API + '/stands/' + r.id + '/menu';
  if (etat.filtre === 'veggie') {
    adresse = API + '/menus?stand=' + r.id + '&label=vegetarien';
  }
  if (etat.filtre === 'vegan') {
    adresse = API + '/menus?stand=' + r.id + '&label=vegan';
  }
  if (etat.filtre === 'petitprix') {
    adresse = API + '/menus?stand=' + r.id + '&max_price=10';
  }
  // Sans gluten : on utilise le label calculé par l'API (case « sans gluten » de la base).
  // Il est plus prudent que la liste d'allergènes : la sauce soja ou le miso peuvent contenir des traces.
  if (etat.filtre === 'sansgluten') {
    adresse = API + '/menus?stand=' + r.id + '&label=sans_gluten';
  }

  etat.chargement = true;
  etat.erreurMenu = '';
  afficherMenu();

  fetch(adresse)
    .then(lireReponse)
    .then(function (donnees) {
      r.plats = regrouperPlats(donnees.plats);
      etat.chargement = false;
      afficherMenu();
    })
    .catch(function (erreur) {
      etat.chargement = false;
      etat.erreurMenu = 'Le menu n\'a pas pu être chargé (' + erreur.message + '). Vérifie ta connexion au Wi-Fi de L\'Avenue.';
      afficherMenu();
    });
}

/* ---------- 7. Commande : afficher le menu d'un resto ---------- */
function afficherMenu() {
  const cle = etat.resto;
  const r = RESTOS[cle];
  let html = '<div class="menu-banner brand b-' + cle + '"><div class="awning"></div><div class="menu-banner-in">' +
    '<span class="brand-name">' + r.logo + '</span><span class="brand-tag">' + r.num + ' · ' + r.tag + '</span>' +
    '<span class="meta">≈ ' + r.attente + ' min · valeurs indicatives par portion</span></div></div>';

  if (cle === 'yoru') {
    html += '<p class="daily"><b>Tous les jours :</b> Japon, Corée, Vietnam, Thaïlande, Chine et Indonésie.</p>';
  }

  if (etat.chargement) {
    document.getElementById('menu').innerHTML = html + '<p class="empty">Chargement du menu…</p>';
    return;
  }
  if (etat.erreurMenu !== '') {
    document.getElementById('menu').innerHTML = html + '<p class="empty">' + etat.erreurMenu + '</p>';
    return;
  }

  html += '<div class="items">';
  let nbAffiches = 0;
  let rubriqueAffichee = '';
  for (let p = 0; p < r.plats.length; p++) {
    const plat = r.plats[p];

    // On garde seulement les versions qui passent le filtre
    const visibles = [];
    for (let v = 0; v < plat.versions.length; v++) {
      if (passeLeFiltre(plat.versions[v])) { visibles.push(v); }
    }
    if (visibles.length === 0) { continue; }
    nbAffiches++;

    // Un titre à chaque nouvelle rubrique (Japon, Vietnam, Burgers, Kaffe...)
    if (plat.rubrique !== rubriqueAffichee) {
      html += '<p class="kicker">' + plat.rubrique + '</p>';
      rubriqueAffichee = plat.rubrique;
    }

    const premiere = plat.versions[visibles[0]];
    html += '<article class="item" data-plat="' + p + '">' +
      '<div class="item-head"><h3 class="title">' + plat.nom + '</h3><span class="price">' + euros(plat.prix) + '</span></div>';
    if (plat.desc !== '') { html += '<p class="item-desc">' + plat.desc + '</p>'; }

    if (plat.versions.length > 1) {
      html += '<fieldset class="versions"><legend>Choisis ta version</legend>';
      for (let k = 0; k < visibles.length; k++) {
        const v = plat.versions[visibles[k]];
        let coche = '';
        if (k === 0) { coche = ' checked'; }
        html += '<label class="version"><input type="radio" name="v-' + plat.cle + '" value="' + visibles[k] + '"' + coche + '>' +
          picto(v.regime) + '<span class="v-label">' + v.nom + '</span><span class="v-num">' + v.kcal + ' kcal · ' + v.prot + ' g</span></label>';
      }
      html += '</fieldset>';
    } else {
      html += '<input type="hidden" value="' + visibles[0] + '">';
    }

    html += '<p class="item-error" role="alert" hidden></p>' +
      '<p class="item-allergenes">' + texteAllergenes(premiere.allergenes) + '</p>' +
      '<div class="item-foot"><span class="item-badge">' + badge(premiere.kcal, premiere.prot) + '</span>' +
      '<button type="button" class="btn btn-pink add">+ Ajouter · ' + euros(plat.prix) + '</button></div></article>';
  }
  html += '</div>';

  if (nbAffiches === 0) {
    html += '<p class="empty">Rien ici avec ce filtre. Essaie « Tout » ou un autre resto.</p>';
  }
  document.getElementById('menu').innerHTML = html;
}

// Quelle version est choisie dans une carte plat ?
function versionChoisie(carte) {
  const radio = carte.querySelector('input[type="radio"]:checked');
  if (radio) { return Number(radio.value); }
  return Number(carte.querySelector('input[type="hidden"]').value);
}

/* ---------- 8. Ajouter au panier (micro-interactions : ajout et erreur) ---------- */
function ajouter(carte, bouton) {
  const p = Number(carte.dataset.plat);
  const v = versionChoisie(carte);
  const plat = RESTOS[etat.resto].plats[p];
  const ver = plat.versions[v];
  const erreur = carte.querySelector('.item-error');

  // Plat en rupture (disponible = 0 dans la base) : message d'erreur, pas d'ajout
  if (ver.dispo === false) {
    erreur.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.5v.2"/></svg>' +
      '<span>' + plat.nom + ' · ' + ver.nom + ' n\'est plus dispo chez ' + RESTOS[etat.resto].logo + '. Choisis une autre version ?</span>';
    erreur.hidden = false;
    carte.classList.remove('shake');
    void carte.offsetWidth; // relance l'animation
    carte.classList.add('shake');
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
    etat.panier.push({ platId: ver.id, resto: etat.resto, nom: nom, regime: ver.regime, kcal: ver.kcal, prot: ver.prot, prix: ver.prix, qte: 1 });
  }

  const texteAvant = bouton.textContent;
  bouton.textContent = '✓ Ajouté';
  bouton.classList.add('added');
  setTimeout(function () {
    bouton.textContent = texteAvant;
    bouton.classList.remove('added');
  }, 1000);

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
  return { total: total, nb: nb };
}

function majPanier(animer) {
  const t = totalPanier();
  const btn = document.getElementById('cartBtn');
  document.getElementById('cartCount').textContent = t.nb;
  if (t.nb > 0) { btn.classList.add('has'); } else { btn.classList.remove('has'); }
  if (animer) {
    btn.classList.remove('bump');
    void btn.offsetWidth;
    btn.classList.add('bump');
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
    zone.innerHTML = '<h2 class="title cart-title">Ton panier</h2><p class="empty">Ton panier est vide. Choisis un resto et ajoute un plat.</p>';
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
      lignes += '<div class="line">' + picto(l.regime) + '<span class="line-name">' + l.nom + '</span><b class="price">' + euros(l.prix * l.qte) + '</b>' +
        '<span class="line-num">' + l.kcal + ' kcal · ' + l.prot + ' g prot.</span>' +
        '<span class="stepper"><button type="button" data-moins="' + j + '" aria-label="Retirer un">−</button><span>' + l.qte + '</span><button type="button" data-plus="' + j + '" aria-label="Ajouter un">+</button></span></div>';
    }
    if (lignes !== '') {
      nbRestos++;
      html += '<div class="cart-group"><div class="cart-group-head brand b-' + cle + '"><span>' + RESTOS[cle].num + ' · ' + RESTOS[cle].logo.toUpperCase() + '</span><span>≈ ' + RESTOS[cle].attente + ' min</span></div>' + lignes + '</div>';
    }
  }

  let titre = '1 resto, 1 paiement.';
  if (nbRestos > 1) { titre = nbRestos + ' restos, 1 seul paiement.'; }

  let erreur = '';
  if (message !== '') {
    erreur = '<p class="item-error" role="alert"><span>' + message + '</span></p>';
  }

  zone.innerHTML = '<h2 class="title cart-title">' + titre + '</h2>' + html +
    '<p class="note"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.5v.2"/></svg>' +
    '<span>Un allergène ? Chaque plat affiche les 14 allergènes réglementaires sur sa fiche.</span></p>' +
    blocRetrait() +
    '<div class="total"><span class="title">TOTAL</span><b>' + euros(t.total) + '</b></div>' + erreur +
    '<div class="pay"><button type="button" class="btn btn-dark" data-payer="apple">Payer avec Apple Pay</button>' +
    '<button type="button" class="btn btn-pink" data-payer="carte">Payer par carte · ' + euros(t.total) + '</button></div>' +
    '<p class="secure">Pas de compte à créer · paiement simulé</p>';
}

// Click & collect : le prénom et le créneau, affichés dans le panier (rien en mode « table »)
function blocRetrait() {
  if (!RETRAIT) {
    return '';
  }
  const creneaux = creneauxDuJour();
  if (creneaux.length === 0) {
    return '<div class="retrait"><p class="item-error"><span>Plus de créneau de retrait aujourd\'hui : on ferme à minuit. À demain !</span></p></div>';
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

  return '<div class="retrait">' +
    '<p class="title retrait-titre">À emporter</p>' +
    '<label for="retraitPrenom">Ton prénom <small>(on t\'appelle au comptoir)</small></label>' +
    '<input type="text" id="retraitPrenom" maxlength="40" autocomplete="given-name" value="' + prenom.innerHTML.replace(/"/g, '&quot;') + '">' +
    '<label for="retraitHeure">Heure de retrait</label>' +
    '<select id="retraitHeure">' + options + '</select>' +
    '<p class="muted">Ta commande est préparée pour cette heure-là, et payée en ligne.</p>' +
  '</div>';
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

  // Sur place : la table du QR code. À emporter : le prénom et le créneau.
  let corps = { table: TABLE, lignes: lignes };
  if (RETRAIT) {
    if (etat.retraitPrenom.trim() === '') {
      afficherPanier('Indique ton prénom : c\'est lui qu\'on appellera au comptoir.');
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
      etat.commande = { id: donnees.commande_id, code: donnees.code_suivi, table: donnees.table, retrait: donnees.retrait, groupes: [] };
      majGroupes(donnees.sous_commandes);
      etat.panier = [];

      let mot = ' restos.';
      if (etat.commande.groupes.length === 1) { mot = ' resto.'; }
      toast('Paiement validé. Commande envoyée à ' + etat.commande.groupes.length + mot);
      annoncer('Paiement validé');

      allerA('cart');
      majPanier(false);
      demarrerSuivi();
    })
    .catch(function (erreur) {
      // 400 (plat en rupture...) ou serveur injoignable : on reste sur le panier avec le message
      afficherPanier('Commande refusée : ' + erreur.message);
    });
}

/* ---------- 11. Suivi : GET /api/orders/{code} toutes les 5 secondes ---------- */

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
      groupe = { sousCommandeId: sc.id, resto: cleDuStand(sc.stand_id), plats: noms, etape: etape, recupere: false };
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
      if (toutServi) { clearInterval(minuteur); }
      afficherSuivi();
    })
    .catch(function () {
      // Réseau coupé un instant : on ne fait rien, le prochain appel réessaiera
    });
}

function afficherSuivi() {
  const c = etat.commande;
  // Sur place : le numéro de table. À emporter : le créneau et le prénom.
  let ou = 'table ' + c.table;
  if (c.retrait) {
    const prenom = document.createElement('span');
    prenom.textContent = c.retrait.prenom;
    ou = 'à emporter · retrait à ' + c.retrait.heure + ' au nom de ' + prenom.innerHTML;
  }
  let html = '<h2 class="title cart-title">C\'est parti !</h2>' +
    '<p class="muted">Commande n°' + c.id + ' · ' + ou + '. Garde cette page ouverte : on te prévient pour chaque resto.</p><br>';

  for (let i = 0; i < c.groupes.length; i++) {
    const g = c.groupes[i];
    const r = RESTOS[g.resto];

    // « C'est récupéré » est seulement un affichage côté client : c'est le stand qui passe le ticket à « servie »
    let etape = g.etape;
    if (g.recupere) { etape = 3; }

    let classe = 'track-card';
    if (etape === 2) { classe += ' ready-card'; }

    let etapes = '';
    for (let e = 0; e < ETAPES.length; e++) {
      let cl = '';
      if (e < etape) { cl = 'done'; }
      if (e === etape) { cl = 'now'; }
      etapes += '<li class="' + cl + '">' + ETAPES[e] + '</li>';
    }

    let message = 'Encore ≈ ' + r.attente + ' min';
    if (etape === 0) { message = 'Le resto a bien reçu ta commande'; }
    if (etape === 2) { message = 'Prête ! Viens la chercher au ' + r.num; }
    if (etape === 3) { message = 'Récupérée. Bon appétit !'; }

    html += '<div class="' + classe + '"><div class="track-head"><span>' + r.num + ' · ' + r.logo.toUpperCase() + '</span><span class="pill">' + ETAPES[etape] + '</span></div>' +
      '<p class="track-items">' + g.plats.join(', ') + '</p><ol class="steps">' + etapes + '</ol><p class="track-msg">' + message + '</p>';
    if (etape === 2) {
      html += '<button type="button" class="btn btn-dark" data-recupere="' + i + '">C\'est récupéré</button>';
    }
    html += '</div>';
  }
  html += '<div class="signs"><span class="sign-pill">← N°1 – N°3</span><span class="sign-pill">N°4 – N°5 →</span></div>' +
    '<br><button type="button" class="btn btn-block" id="nouvelle">Nouvelle commande</button>';
  document.getElementById('cart').innerHTML = html;
}

/* ---------- 12. Écran « Commande prête » ---------- */
function montrerPret(g) {
  const r = RESTOS[g.resto];
  document.getElementById('readyText').textContent = g.plats.join(', ') + ' t\'attend au ' + r.num + ' · ' + r.logo + '.';
  document.getElementById('readyNum').textContent = 'N°' + etat.commande.id;
  let panneau = '← N°1 – N°3';
  if (g.resto === 'spot' || g.resto === 'fika') { panneau = 'N°4 – N°5 →'; }
  document.getElementById('readySign').textContent = panneau;
  document.getElementById('ready').hidden = false;
  document.getElementById('readyBtn').focus();
  if (navigator.vibrate) { navigator.vibrate([200, 100, 200]); }
}

/* ---------- 13. Navigation ---------- */
function allerA(etape) {
  document.getElementById('order').dataset.step = etape;
  window.scrollTo(0, 0);
  majPanier(false);
}

function changerVue(vue) {
  const site = document.getElementById('site');
  const commande = document.getElementById('order');
  if (vue === 'order') {
    site.hidden = true;
    commande.hidden = false;
  } else {
    site.hidden = false;
    commande.hidden = true;
  }
  const boutons = document.querySelectorAll('[data-view]');
  for (let i = 0; i < boutons.length; i++) {
    boutons[i].setAttribute('aria-pressed', String(boutons[i].dataset.view === vue));
  }
  window.scrollTo(0, 0);
}

function ouvrirResto(cle) {
  etat.resto = cle;
  afficherRestos();
  chargerMenu();
  changerVue('order');
  allerA('menu');
}

/* ---------- 14. Les événements ---------- */
document.addEventListener('click', function (e) {
  const cible = e.target;

  // Barre de présentation
  const vue = cible.closest('[data-view]');
  if (vue) { changerVue(vue.dataset.view); return; }
  const mode = cible.closest('[data-mode]');
  if (mode) {
    const wire = mode.dataset.mode === 'wire';
    document.body.classList.toggle('wire', wire);
    const modes = document.querySelectorAll('[data-mode]');
    for (let i = 0; i < modes.length; i++) {
      modes[i].setAttribute('aria-pressed', String(modes[i] === mode));
    }
    return;
  }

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

  // Suivi
  const recup = cible.closest('[data-recupere]');
  if (recup) { etat.commande.groupes[Number(recup.dataset.recupere)].recupere = true; afficherSuivi(); return; }
  if (cible.closest('#nouvelle')) { clearInterval(minuteur); etat.commande = null; allerA('restos'); return; }

  // Vote L'Escale
  const vote = cible.closest('#voteList button');
  if (vote) {
    const votes = document.querySelectorAll('#voteList button');
    for (let i = 0; i < votes.length; i++) {
      votes[i].setAttribute('aria-pressed', 'false');
      votes[i].textContent = 'Voter';
    }
    vote.setAttribute('aria-pressed', 'true');
    vote.textContent = '✓ A voté';
    toast('Merci ! Résultat le 24 avril.');
    return;
  }
});

// Le badge nutrition et les allergènes suivent la version choisie
document.getElementById('menu').addEventListener('change', function (e) {
  const carte = e.target.closest('.item');
  if (!carte) { return; }
  const plat = RESTOS[etat.resto].plats[Number(carte.dataset.plat)];
  const v = plat.versions[Number(e.target.value)];
  carte.querySelector('.item-badge').innerHTML = badge(v.kcal, v.prot);
  carte.querySelector('.item-allergenes').innerHTML = texteAllergenes(v.allergenes);
  carte.querySelector('.item-error').hidden = true;
});

document.getElementById('backBtn').addEventListener('click', function () {
  const etape = document.getElementById('order').dataset.step;
  if (etape === 'cart') { allerA('menu'); } else { allerA('restos'); }
});
document.getElementById('cartBtn').addEventListener('click', function () { allerA('cart'); });
document.getElementById('cartBar').addEventListener('click', function () { allerA('cart'); });
document.getElementById('readyBtn').addEventListener('click', function () {
  document.getElementById('ready').hidden = true;
});
document.getElementById('menuBtn').addEventListener('click', function () {
  const nav = document.getElementById('nav');
  const ouvert = nav.classList.toggle('open');
  this.setAttribute('aria-expanded', String(ouvert));
});

/* ---------- 15. Démarrage ---------- */
// Les liens « Mon compte » gardent le numéro de table (ou le mode à emporter), pour revenir au bon endroit
let parametreRetour = 'table=' + TABLE;
if (RETRAIT) {
  parametreRetour = 'retrait=1';
  document.getElementById('titreTable').textContent = 'Salut ! Commande à emporter.';
  document.getElementById('pastilleTable').textContent = 'À emporter';
} else {
  document.getElementById('titreTable').textContent = 'Salut ! Tu es à la table ' + TABLE + '.';
  document.getElementById('pastilleTable').textContent = 'Table ' + TABLE;
}
document.getElementById('lienCompteSite').href = 'compte.html?' + parametreRetour;
document.getElementById('lienCompteCommande').href = 'compte.html?' + parametreRetour;

// Ouverte par un QR code : on va directement à la commande (le client veut commander, pas lire l'accueil)
if (ouverteParQrCode()) {
  changerVue('order');
}

// Click & collect : on garde le prénom et le créneau en mémoire quand le client les change
// (le panier est redessiné à chaque modification, les champs seraient sinon vidés)
document.getElementById('cart').addEventListener('input', function (e) {
  if (e.target.id === 'retraitPrenom') { etat.retraitPrenom = e.target.value; }
});
document.getElementById('cart').addEventListener('change', function (e) {
  if (e.target.id === 'retraitHeure') { etat.retraitHeure = e.target.value; }
});
afficherEnseignes();
afficherRestos();
chargerMenu();
majPanier(false);
