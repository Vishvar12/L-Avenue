/* =========================================================
   L'AVENUE · le site (tout ce qui est sous l'accueil)
   - les cartes complètes des 5 stands, chargées depuis l'API (GET /stands, GET /menus)
   - « Ajouter » met le plat dans le MÊME panier que l'appli de commande (etat.panier)
   - les animations au défilement : bandeau, manifeste, téléphone, compteurs
   Chargé APRÈS app.js et hero.js : on réutilise API, etat, RESTOS, ORDRE,
   lireReponse, euros, picto, texteAllergenes, contient, cleDuStand,
   majPanier, toast, annoncer, changerVue et allerA.
   Code volontairement simple : fonctions, boucles for, if/else, fetch avec .then().
   ========================================================= */

const mouvementCalme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 1. La barre du haut ---------- */
const topbar = document.getElementById('topbar');
const accueil = document.getElementById('accueil');
let dernierScroll = 0;

// Sur l'accueil : transparente. Plus bas : blanche. On la cache quand on descend, on la montre quand on remonte.
function majTopbar() {
  const y = window.scrollY;
  if (y > accueil.clientHeight - 80) {
    topbar.classList.add('tb-solide');
  } else {
    topbar.classList.remove('tb-solide');
  }
  if (y > accueil.clientHeight && y > dernierScroll + 4 && !document.body.classList.contains('menu-ouvert')) {
    topbar.classList.add('tb-cache');
  }
  if (y < dernierScroll - 4 || y < accueil.clientHeight) {
    topbar.classList.remove('tb-cache');
  }
  dernierScroll = y;
}

// Le menu mobile se referme quand on choisit un lien
document.getElementById('nav').addEventListener('click', function (e) {
  if (e.target.closest('a')) {
    document.getElementById('nav').classList.remove('open');
    document.body.classList.remove('menu-ouvert');
    document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
  }
});

// Le bouton panier de la barre ouvre le panier de l'appli
document.getElementById('avCart').addEventListener('click', function () {
  changerVue('order');
  allerA('cart');
});

/* ---------- 2. Le bandeau qui défile ---------- */
// La piste est dupliquée pour boucler sans trou. La vitesse augmente quand on fait défiler la page.
const piste = document.getElementById('bandeau');
piste.innerHTML = piste.innerHTML + piste.innerHTML;
let positionBandeau = 0;
let vitesseScroll = 0;
let scrollPrecedent = window.scrollY;

function animerBandeau() {
  const y = window.scrollY;
  const delta = y - scrollPrecedent;
  scrollPrecedent = y;
  // La vitesse du défilement s'ajoute, puis retombe doucement
  vitesseScroll = vitesseScroll * 0.9 + delta * 0.1;
  positionBandeau -= 0.6 + Math.abs(vitesseScroll) * 0.35;
  const moitie = piste.scrollWidth / 2;
  if (-positionBandeau > moitie) { positionBandeau += moitie; }
  let penche = vitesseScroll * 0.4;
  if (penche > 8) { penche = 8; }
  if (penche < -8) { penche = -8; }
  piste.style.transform = 'translateX(' + positionBandeau.toFixed(1) + 'px) skewX(' + (-penche).toFixed(2) + 'deg)';
  requestAnimationFrame(animerBandeau);
}

/* ---------- 3. Le manifeste : les mots s'allument au fil du défilement ---------- */
const manifeste = document.getElementById('manifeste');
const motsManifeste = [];
function preparerManifeste() {
  const mots = manifeste.textContent.trim().split(' ');
  let html = '';
  for (let i = 0; i < mots.length; i++) {
    html += '<span class="mot">' + mots[i] + '</span> ';
  }
  manifeste.innerHTML = html;
  const spans = manifeste.querySelectorAll('.mot');
  for (let i = 0; i < spans.length; i++) {
    motsManifeste.push(spans[i]);
  }
}
function majManifeste() {
  const boite = manifeste.getBoundingClientRect();
  const h = window.innerHeight;
  // 0 quand le haut du texte arrive aux 3/4 de l'écran, 1 quand le bas passe au tiers
  let avance = (h * 0.8 - boite.top) / (boite.height + h * 0.35);
  if (avance < 0) { avance = 0; }
  if (avance > 1) { avance = 1; }
  const allumes = Math.round(avance * motsManifeste.length);
  for (let i = 0; i < motsManifeste.length; i++) {
    if (i < allumes) {
      motsManifeste[i].classList.add('allume');
    } else {
      motsManifeste[i].classList.remove('allume');
    }
  }
}

/* ---------- 4. Les cartes des 5 stands (depuis l'API) ---------- */
const site = {
  filtre: 'tout',
  stands: {},       // par clé : { attente, plats: [{ rubrique, nom, desc, prix, versions: [...] }] }
  choix: {},        // version choisie de chaque plat : choix['yoru-3'] = 1
  ouvert: {}        // carte dépliée ou non : ouvert['yoru'] = true
};

// Nombre de plats montrés par stand avant « Voir les N plats » (loi de Hick : moins de choix d'un coup)
const PLATS_VISIBLES = 6;

// Une ligne par version dans l'API → un plat avec ses versions (comme regrouperPlats de app.js,
// mais on garde aussi les labels pour le filtre « sans gluten »)
function regrouperPourLeSite(lignes) {
  const plats = [];
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];
    let plat = null;
    for (let j = 0; j < plats.length; j++) {
      if (plats[j].rubrique === l.rubrique && plats[j].nom === l.nom) { plat = plats[j]; }
    }
    if (plat === null) {
      plat = { rubrique: l.rubrique, nom: l.nom, desc: l.description, prix: l.prix, versions: [] };
      plats.push(plat);
    }
    let nomVersion = l.version;
    if (nomVersion === '') { nomVersion = l.nom; }
    plat.versions.push({
      id: l.id, nom: nomVersion, regime: l.regime, kcal: l.kcal, prot: l.proteines,
      prix: l.prix, allergenes: l.allergenes, labels: l.labels, dispo: l.disponible
    });
  }
  return plats;
}

// Une version passe-t-elle le filtre choisi en haut des cartes ?
function versionVisible(v) {
  if (site.filtre === 'veggie') { return v.regime === 'veggie' || v.regime === 'vegan'; }
  if (site.filtre === 'vegan') { return v.regime === 'vegan'; }
  if (site.filtre === 'sansgluten') { return contient(v.labels, 'sans_gluten'); }
  if (site.filtre === 'petitprix') { return v.prix <= 10; }
  return true;
}

function chargerCartes() {
  Promise.all([
    fetch(API + '/stands').then(lireReponse),
    fetch(API + '/menus').then(lireReponse)
  ]).then(function (reponses) {
    const stands = reponses[0].stands;
    const lignes = reponses[1].plats;
    for (let i = 0; i < stands.length; i++) {
      const cle = cleDuStand(stands[i].id);
      const siennes = [];
      for (let j = 0; j < lignes.length; j++) {
        if (lignes[j].stand_id === stands[i].id) { siennes.push(lignes[j]); }
      }
      site.stands[cle] = { attente: stands[i].attente_min, plats: regrouperPourLeSite(siennes) };
    }
    construireStands();
  }).catch(function (erreur) {
    document.getElementById('standsSite').innerHTML = '<p class="chargement-site">Les cartes n\'ont pas pu être chargées (' + erreur.message + '). Le serveur est-il allumé ?</p>';
  });
}

// Le squelette des 5 sections (une par stand) et les raccourcis
function construireStands() {
  let html = '';
  let raccourcis = '';
  for (let i = 0; i < ORDRE.length; i++) {
    const cle = ORDRE[i];
    const r = RESTOS[cle];
    const s = site.stands[cle];
    if (!s) { continue; }

    // Prix le plus bas et nombre de plats
    let prixMin = 0;
    for (let p = 0; p < s.plats.length; p++) {
      if (prixMin === 0 || s.plats[p].prix < prixMin) { prixMin = s.plats[p].prix; }
    }

    raccourcis += '<a href="#stand-' + cle + '" class="saut t-' + cle + '" data-saut="' + cle + '"><span class="nom-stand">' + r.logo + '</span></a>';

    html += '<section class="stand t-' + cle + '" id="stand-' + cle + '" aria-labelledby="nom-' + cle + '">' +
      '<div class="stand-gauche">' +
        '<div class="stand-gauche-in">' +
          devanture(cle, 'stand-dev') +
          '<h3 class="nom-stand stand-nom" id="nom-' + cle + '">' + r.logo + '</h3>' +
          '<p class="stand-tag">' + r.tag + ' · ' + r.info + '</p>' +
          '<ul class="stand-stats">' +
            '<li><b>≈ ' + s.attente + ' min</b><span>d\'attente</span></li>' +
            '<li><b>' + s.plats.length + '</b><span>plats</span></li>' +
            '<li><b>' + euros(prixMin) + '</b><span>le moins cher</span></li>' +
          '</ul>' +
          '<button type="button" class="bouton bouton-stand" data-resto="' + cle + '">Commander chez ' + r.logo + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="stand-droite" id="carte-' + cle + '"></div>' +
    '</section>';
  }
  document.getElementById('standsSite').innerHTML = html;
  document.getElementById('sautStands').innerHTML = raccourcis;
  for (let i = 0; i < ORDRE.length; i++) {
    afficherCarte(ORDRE[i]);
  }
  observerStands();
}

// La carte d'un stand : les plats rangés par rubrique, filtrés
function afficherCarte(cle) {
  const s = site.stands[cle];
  const zone = document.getElementById('carte-' + cle);
  if (!s || !zone) { return; }
  let html = '';
  let rubrique = '';
  let nb = 0;
  for (let p = 0; p < s.plats.length; p++) {
    const plat = s.plats[p];
    const visibles = [];
    for (let v = 0; v < plat.versions.length; v++) {
      if (versionVisible(plat.versions[v])) { visibles.push(v); }
    }
    if (visibles.length === 0) { continue; }

    // La version choisie doit rester visible avec le filtre
    const cleChoix = cle + '-' + p;
    if (site.choix[cleChoix] === undefined || visibles.indexOf(site.choix[cleChoix]) === -1) {
      site.choix[cleChoix] = visibles[0];
    }

    nb++;
    // Carte repliée : on compte les plats mais on n'affiche que les premiers
    if (!site.ouvert[cle] && nb > PLATS_VISIBLES) { continue; }

    if (plat.rubrique !== rubrique) {
      if (rubrique !== '') { html += '</div>'; }
      html += '<h4 class="rubrique nom-stand">' + plat.rubrique + '</h4><div class="plats-grille">';
      rubrique = plat.rubrique;
    }
    html += htmlPlat(cle, p, visibles);
  }
  if (rubrique !== '') { html += '</div>'; }
  if (nb === 0) {
    html = '<p class="carte-vide">Rien ici avec ce filtre. Essaie « Tout ».</p>';
  }
  if (nb > PLATS_VISIBLES) {
    let texte = 'Voir les ' + nb + ' plats';
    let ouvert = 'false';
    if (site.ouvert[cle]) {
      texte = 'Réduire la carte';
      ouvert = 'true';
    }
    html += '<button type="button" class="voir-tout" data-voir="' + cle + '" aria-expanded="' + ouvert + '">' + texte +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>';
  }
  zone.innerHTML = html;
  revelerDans(zone);
}

// Le HTML d'un plat
function htmlPlat(cle, p, visibles) {
  const plat = site.stands[cle].plats[p];
  const choisie = site.choix[cle + '-' + p];
  const v = plat.versions[choisie];

  let versions = '';
  if (plat.versions.length > 1) {
    versions = '<div class="plat-versions" role="radiogroup" aria-label="Version de ' + plat.nom + '">';
    for (let k = 0; k < visibles.length; k++) {
      const ver = plat.versions[visibles[k]];
      let coche = 'false';
      if (visibles[k] === choisie) { coche = 'true'; }
      let classe = 'version-btn';
      if (ver.dispo === false) { classe += ' epuise'; }
      versions += '<button type="button" class="' + classe + '" role="radio" aria-checked="' + coche + '" data-version="' + visibles[k] + '">' +
        picto(ver.regime) + '<span>' + ver.nom + '</span></button>';
    }
    versions += '</div>';
  }

  let desc = '';
  if (plat.desc !== '') { desc = '<p class="plat-desc">' + plat.desc + '</p>'; }

  return '<article class="plat" data-stand="' + cle + '" data-plat="' + p + '">' +
    '<div class="plat-texte">' +
      '<h5 class="plat-nom">' + plat.nom + '</h5>' +
      desc + versions +
      '<p class="plat-infos"><span class="plat-nutri">' + texteNutri(v) + '</span> · <span class="plat-allergenes">' + texteAllergenes(v.allergenes) + '</span></p>' +
      '<p class="plat-erreur" role="alert" hidden></p>' +
    '</div>' +
    '<div class="plat-cote">' +
      '<span class="plat-prix">' + euros(v.prix) + '</span>' +
      '<button type="button" class="plat-ajout" aria-label="Ajouter ' + plat.nom + ' au panier">' +
        '<svg class="i-plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>' +
        '<svg class="i-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' +
      '</button>' +
    '</div>' +
  '</article>';
}

// « 650 kcal · 35 g prot. »
function texteNutri(v) {
  return v.kcal + ' kcal · ' + v.prot + ' g prot.';
}

// Changer de version : on met à jour le prix, les chiffres et les allergènes du plat
function choisirVersion(carte, index) {
  const cle = carte.dataset.stand;
  const p = Number(carte.dataset.plat);
  const plat = site.stands[cle].plats[p];
  const v = plat.versions[index];
  site.choix[cle + '-' + p] = index;
  const boutons = carte.querySelectorAll('.version-btn');
  for (let i = 0; i < boutons.length; i++) {
    boutons[i].setAttribute('aria-checked', String(Number(boutons[i].dataset.version) === index));
  }
  carte.querySelector('.plat-prix').textContent = euros(v.prix);
  carte.querySelector('.plat-nutri').textContent = texteNutri(v);
  carte.querySelector('.plat-allergenes').innerHTML = texteAllergenes(v.allergenes);
  carte.querySelector('.plat-erreur').hidden = true;
}

// Ajouter au panier partagé (même structure que ajouter() dans app.js)
function ajouterDepuisLeSite(carte, bouton) {
  const cle = carte.dataset.stand;
  const p = Number(carte.dataset.plat);
  const plat = site.stands[cle].plats[p];
  const ver = plat.versions[site.choix[cle + '-' + p]];
  const erreur = carte.querySelector('.plat-erreur');

  // Plat épuisé (disponible = 0 dans la base) : message et petite secousse
  if (ver.dispo === false) {
    erreur.textContent = plat.nom + ' · ' + ver.nom + ' n\'est plus dispo. Choisis une autre version ?';
    erreur.hidden = false;
    carte.classList.remove('secoue');
    void carte.offsetWidth;
    carte.classList.add('secoue');
    return;
  }
  erreur.hidden = true;

  let trouvee = false;
  for (let i = 0; i < etat.panier.length; i++) {
    if (etat.panier[i].platId === ver.id) {
      etat.panier[i].qte++;
      trouvee = true;
    }
  }
  if (!trouvee) {
    let nom = plat.nom;
    if (plat.versions.length > 1) { nom = plat.nom + ' · ' + ver.nom; }
    etat.panier.push({ platId: ver.id, resto: cle, nom: nom, regime: ver.regime, kcal: ver.kcal, prot: ver.prot, prix: ver.prix, qte: 1 });
  }

  // Le bouton confirme, une pastille s'envole vers le panier
  bouton.classList.add('ajoute');
  setTimeout(function () {
    bouton.classList.remove('ajoute');
  }, 1200);
  envolerVersLePanier(bouton);
  topbar.classList.remove('tb-cache');
  annoncer(plat.nom + ' ajouté au panier');
  majPanier(true);
}

// Une petite pastille de la couleur du stand vole du bouton jusqu'à l'icône du panier
function envolerVersLePanier(bouton) {
  if (mouvementCalme || !document.body.animate) { return; }
  const depart = bouton.getBoundingClientRect();
  const arrivee = document.getElementById('avCart').getBoundingClientRect();
  const pastille = document.createElement('span');
  pastille.className = 'pastille-vol';
  pastille.style.background = getComputedStyle(bouton).backgroundColor;
  pastille.style.left = (depart.left + depart.width / 2 - 10) + 'px';
  pastille.style.top = (depart.top + depart.height / 2 - 10) + 'px';
  document.body.appendChild(pastille);
  const dx = arrivee.left + arrivee.width / 2 - (depart.left + depart.width / 2);
  const dy = arrivee.top + arrivee.height / 2 - (depart.top + depart.height / 2);
  // Trajectoire en cloche : elle monte d'abord un peu, puis file vers le panier
  const vol = pastille.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: 'translate(' + (dx * 0.35) + 'px, ' + (dy * 0.35 - 80) + 'px) scale(1.3)', opacity: 1, offset: 0.4 },
    { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.3)', opacity: .6 }
  ], { duration: 750, easing: 'cubic-bezier(.5, 0, .3, 1)' });
  vol.onfinish = function () { pastille.remove(); };
}

// Les filtres en haut des cartes
document.getElementById('filtresSite').addEventListener('click', function (e) {
  const bouton = e.target.closest('[data-filtre-site]');
  if (!bouton) { return; }
  site.filtre = bouton.dataset.filtreSite;
  const tous = this.querySelectorAll('[data-filtre-site]');
  for (let i = 0; i < tous.length; i++) {
    tous[i].setAttribute('aria-pressed', String(tous[i] === bouton));
  }
  for (let i = 0; i < ORDRE.length; i++) {
    afficherCarte(ORDRE[i]);
  }
});

// Clics dans les cartes : choisir une version, ajouter
document.getElementById('standsSite').addEventListener('click', function (e) {
  const version = e.target.closest('.version-btn');
  if (version) {
    choisirVersion(version.closest('.plat'), Number(version.dataset.version));
    return;
  }
  const ajout = e.target.closest('.plat-ajout');
  if (ajout) {
    ajouterDepuisLeSite(ajout.closest('.plat'), ajout);
    return;
  }
  // Déplier / replier la carte d'un stand
  const voir = e.target.closest('[data-voir]');
  if (voir) {
    const cle = voir.dataset.voir;
    site.ouvert[cle] = !site.ouvert[cle];
    afficherCarte(cle);
    if (site.ouvert[cle]) {
      annoncer('Carte complète affichée');
    } else {
      // En repliant, on revient au début du stand pour ne pas se perdre plus bas
      let comment = 'smooth';
      if (mouvementCalme) { comment = 'auto'; }
      document.getElementById('stand-' + cle).scrollIntoView({ behavior: comment });
    }
    document.querySelector('[data-voir="' + cle + '"]').focus({ preventScroll: true });
  }
});

// Le raccourci du stand affiché est mis en avant
function observerStands() {
  if (!('IntersectionObserver' in window)) { return; }
  const obs = new IntersectionObserver(function (entrees) {
    for (let i = 0; i < entrees.length; i++) {
      if (!entrees[i].isIntersecting) { continue; }
      const cle = entrees[i].target.id.replace('stand-', '');
      const sauts = document.querySelectorAll('[data-saut]');
      for (let j = 0; j < sauts.length; j++) {
        if (sauts[j].dataset.saut === cle) {
          sauts[j].setAttribute('aria-current', 'true');
        } else {
          sauts[j].removeAttribute('aria-current');
        }
      }
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  const sections = document.querySelectorAll('.stand');
  for (let i = 0; i < sections.length; i++) {
    obs.observe(sections[i]);
  }
}

/* ---------- 5. Apparition au défilement ---------- */
let observateur = null;
if ('IntersectionObserver' in window) {
  observateur = new IntersectionObserver(function (entrees) {
    for (let i = 0; i < entrees.length; i++) {
      if (entrees[i].isIntersecting) {
        entrees[i].target.classList.add('vu');
        observateur.unobserve(entrees[i].target);
        if (entrees[i].target.dataset.compte) { compter(entrees[i].target); }
      }
    }
  }, { rootMargin: '0px 0px -12% 0px' });
}

function revelerDans(zone) {
  const elements = zone.querySelectorAll('.plat, .rubrique');
  for (let i = 0; i < elements.length; i++) {
    elements[i].classList.add('apparait');
    // Décalage en cascade dans chaque grille (au plus 0,3 s)
    let delai = (i % 6) * 0.05;
    elements[i].style.setProperty('--delai', delai + 's');
    surveiller(elements[i]);
  }
}

function surveiller(el) {
  if (observateur === null) {
    el.classList.add('vu');
  } else {
    observateur.observe(el);
  }
}

/* ---------- 6. Les compteurs (400 places, 1 000 m²…) ---------- */
function compter(el) {
  const fin = Number(el.dataset.compte);
  if (mouvementCalme) { return; }
  const debut = performance.now();
  function image(maintenant) {
    let t = (maintenant - debut) / 1400;
    if (t > 1) { t = 1; }
    const lisse = 1 - Math.pow(1 - t, 3);
    const n = Math.round(fin * lisse);
    if (el.dataset.espace) {
      el.textContent = n.toLocaleString('fr-FR');
    } else {
      el.textContent = n;
    }
    if (t < 1) { requestAnimationFrame(image); }
  }
  requestAnimationFrame(image);
}

/* ---------- 7. Comment ça marche : le téléphone suit l'étape lue ---------- */
const ecranTel = document.getElementById('telEcran');
function majEtapes() {
  const etapes = document.querySelectorAll('.etape');
  const milieu = window.innerHeight * 0.55;
  let active = 0;
  for (let i = 0; i < etapes.length; i++) {
    if (etapes[i].getBoundingClientRect().top < milieu) { active = i; }
  }
  for (let i = 0; i < etapes.length; i++) {
    if (i === active) {
      etapes[i].classList.add('active');
    } else {
      etapes[i].classList.remove('active');
    }
  }
  ecranTel.dataset.ecran = active;
}

/* ---------- 8. Le vote de L'Escale ---------- */
document.getElementById('voteSite').addEventListener('click', function (e) {
  const choix = e.target.closest('.vote-choix');
  if (!choix) { return; }
  const tous = this.querySelectorAll('.vote-choix');
  for (let i = 0; i < tous.length; i++) {
    const elu = tous[i] === choix;
    tous[i].setAttribute('aria-pressed', String(elu));
    if (elu) {
      tous[i].querySelector('.vote-pc').textContent = 'Ton vote ✓';
    } else {
      tous[i].querySelector('.vote-pc').textContent = '';
    }
  }
  this.classList.add('a-vote');
  toast('Merci ! Résultat le 24 avril.');
});

/* ---------- 9. Le grand mot du pied de page : les lettres montent une à une ---------- */
function preparerPied() {
  const geant = document.getElementById('piedGeant');
  const lettres = geant.textContent;
  let html = '';
  for (let i = 0; i < lettres.length; i++) {
    html += '<span style="--l:' + i + '">' + lettres[i] + '</span>';
  }
  geant.innerHTML = html;
  surveiller(geant);
}

/* ---------- 10. Barre de progression de lecture ---------- */
const progression = document.createElement('div');
progression.className = 'lecture';
progression.setAttribute('aria-hidden', 'true');
document.body.appendChild(progression);

/* ---------- 11. Un seul écouteur de défilement pour tout ---------- */
let enAttente = false;
function auDefilement() {
  if (enAttente) { return; }
  enAttente = true;
  requestAnimationFrame(function () {
    enAttente = false;
    majTopbar();
    majManifeste();
    majEtapes();
    const total = document.documentElement.scrollHeight - window.innerHeight;
    let part = 0;
    if (total > 0) { part = window.scrollY / total; }
    progression.style.transform = 'scaleX(' + part.toFixed(4) + ')';
  });
}
window.addEventListener('scroll', auDefilement, { passive: true });
window.addEventListener('resize', auDefilement);

/* ---------- 12. Démarrage ---------- */
preparerManifeste();
preparerPied();
const aSurveiller = document.querySelectorAll('.apparait, .titre-geant, .titre-section, [data-compte], .pied-appel');
for (let i = 0; i < aSurveiller.length; i++) {
  // Les compteurs partent de 0 (sans animation, ils gardent le vrai chiffre)
  if (aSurveiller[i].dataset.compte && !mouvementCalme && observateur !== null) {
    aSurveiller[i].textContent = '0';
  }
  surveiller(aSurveiller[i]);
}
chargerCartes();
auDefilement();
if (!mouvementCalme) {
  requestAnimationFrame(animerBandeau);
}
