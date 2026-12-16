/* =========================================================
   L'AVENUE · tablette du stand
   - le stand se connecte une fois avec son jeton (gardé dans sessionStorage)
   - GET /api/stands/{id}/orders toutes les 5 secondes (polling) : les tickets
   - PATCH /api/orders/{id}/status : faire avancer un ticket d'une étape
   Le serveur ne peut pas ouvrir de connexion vers les tablettes (pare-feu) :
   c'est donc la tablette qui vient chercher ses tickets.
   Code volontairement simple : fonctions, boucles for, if/else, fetch avec .then().
   ========================================================= */

/* ---------- 1. Réglages ---------- */

// Adresse de l'API, relative à la page : marche sur MAMP ET sur le serveur
const API = 'api/index.php';

// Polling : la tablette redemande ses tickets toutes les 5 secondes
const INTERVALLE = 5000;

// Clés utilisées dans sessionStorage (effacé quand on ferme l'onglet)
const CLE_JETON = 'lavenue_jeton_stand';
const CLE_STAND = 'lavenue_id_stand';

// Les noms des stands, pour l'affichage
const NOMS_STANDS = { 1: 'N°1 · Yoru', 2: 'N°2 · Braises', 3: 'N°3 · L\'Escale', 4: 'N°4 · Spot', 5: 'N°5 · Fika', 6: 'Bar Fizz' };

// L'ordre des statuts (le même que dans l'API) et les 3 colonnes affichées
const ORDRE = ['recue', 'en_preparation', 'prete', 'servie'];
const COLONNES = ['recue', 'en_preparation', 'prete'];

// Le texte du bouton selon le statut actuel du ticket
const BOUTONS = {
  recue: 'Commencer la préparation',
  en_preparation: 'C\'est prêt !',
  prete: 'Remis au client'
};

let minuteur = null;          // le setInterval du polling
let nombreRecuesAvant = -1;   // pour repérer un nouveau ticket (-1 = premier chargement)


/* ---------- 2. Petites fonctions utiles ---------- */

// Empêche d'injecter du HTML : on transforme < > & en texte simple
function echapper(texte) {
  const div = document.createElement('div');
  div.textContent = String(texte);
  return div.innerHTML;
}

// "2026-12-18 10:42:07" → "10:42"
function heure(dateTexte) {
  return String(dateTexte).substring(11, 16);
}

// Message pour les lecteurs d'écran
function annoncer(texte) {
  document.getElementById('live').textContent = texte;
}

// L'id du stand connecté (nombre) ou 0 si personne n'est connecté
function standConnecte() {
  const id = Number(sessionStorage.getItem(CLE_STAND));
  if (sessionStorage.getItem(CLE_JETON) && id >= 1) {
    return id;
  }
  return 0;
}


/* ---------- 3. Appeler l'API ---------- */

// Envoie une requête avec le jeton Bearer, affiche la réponse dans le panneau,
// et lance une erreur si le code HTTP n'est pas 2xx.
function appelerApi(methode, chemin, corps) {
  const options = {
    method: methode,
    headers: { 'Authorization': 'Bearer ' + sessionStorage.getItem(CLE_JETON) }
  };
  if (corps) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(corps);
  }

  return fetch(API + chemin, options).then(function (reponse) {
    return reponse.json().then(function (donnees) {
      montrerReponse(methode, chemin, reponse.status, donnees, corps);
      if (!reponse.ok) {
        let message = 'Erreur ' + reponse.status;
        if (donnees.erreur) { message = donnees.erreur; }
        const erreur = new Error(message);
        erreur.code = reponse.status;   // on garde le code pour savoir quoi faire (401, 403…)
        throw erreur;
      }
      return donnees;
    });
  });
}

// Le panneau « Dernière réponse de l'API » : méthode, route, code HTTP et JSON.
// On n'y met jamais les en-têtes : le jeton ne peut donc pas s'afficher.
function montrerReponse(methode, chemin, code, donnees, corps) {
  const ligne = document.getElementById('api-requete');
  let texte = methode + ' /api' + chemin;
  if (corps) {
    texte = texte + '  ' + JSON.stringify(corps);
  }
  ligne.textContent = texte + '  →  ' + code;
  if (code >= 200 && code < 300) {
    ligne.className = 'api-requete api-ok';
  } else {
    ligne.className = 'api-requete api-erreur';
  }
  document.getElementById('api-json').textContent = JSON.stringify(donnees, null, 2);
}

// Que faire quand un appel échoue ?
function gererErreur(erreur) {
  if (erreur.code === 401) {
    // Jeton faux ou regénéré sur le serveur : on revient à l'écran de connexion
    deconnecter('Jeton refusé. Demande le bon jeton au responsable du stand.');
  } else if (erreur.code === 403) {
    // Le jeton est valide, mais c'est celui d'un autre stand
    deconnecter('Ce jeton n\'est pas celui de ce stand.');
  } else if (erreur.code) {
    // Autre erreur renvoyée par l'API (400, 404…) : on l'affiche, la tablette continue
    montrerBandeau(erreur.message);
  } else {
    // Pas de code HTTP : le serveur ne répond pas (VM éteinte, réseau…)
    montrerBandeau('Serveur injoignable. Nouvel essai dans 5 secondes.');
  }
}

function montrerBandeau(texte) {
  const bandeau = document.getElementById('bandeau-erreur');
  bandeau.textContent = texte;
  bandeau.hidden = false;
  annoncer(texte);
}

function cacherBandeau() {
  document.getElementById('bandeau-erreur').hidden = true;
}


/* ---------- 4. Connexion et déconnexion du stand ---------- */

function connecter(evenement) {
  evenement.preventDefault();   // pas de rechargement de la page
  const champ = document.getElementById('champ-jeton');
  const jeton = champ.value.trim();
  const id = Number(document.getElementById('choix-stand').value);

  // Même contrôle que l'API : 64 caractères hexadécimaux (0-9, a-f)
  const message = document.getElementById('message-connexion');
  const select = document.getElementById('choix-stand');

  // Aucun stand n'est présélectionné : il faut en choisir un
  if (!NOMS_STANDS[id]) {
    message.textContent = 'Choisis ton stand dans la liste.';
    select.setAttribute('aria-invalid', 'true');
    select.focus();
    return;
  }
  select.removeAttribute('aria-invalid');

  if (!/^[a-f0-9]{64}$/.test(jeton)) {
    message.textContent = 'Le jeton doit faire 64 caractères (chiffres et lettres de a à f).';
    champ.focus();
    return;
  }

  // On garde le jeton pour cet onglet seulement, puis on vide le champ
  sessionStorage.setItem(CLE_JETON, jeton);
  sessionStorage.setItem(CLE_STAND, String(id));
  champ.value = '';
  document.getElementById('message-connexion').textContent = '';

  ouvrirTablette();
}

function deconnecter(message) {
  sessionStorage.removeItem(CLE_JETON);
  sessionStorage.removeItem(CLE_STAND);
  arreterPolling();

  document.getElementById('ecran-tickets').hidden = true;
  document.getElementById('ecran-connexion').hidden = false;
  document.getElementById('btn-deconnexion').hidden = true;
  document.getElementById('etat-connexion').textContent = 'Non connecté';
  delete document.body.dataset.stand;

  if (typeof message === 'string') {
    document.getElementById('message-connexion').textContent = message;
    annoncer(message);
  } else {
    document.getElementById('message-connexion').textContent = '';
  }
}

// Affiche l'écran des tickets et lance le polling
function ouvrirTablette() {
  const id = standConnecte();
  document.getElementById('ecran-connexion').hidden = true;
  document.getElementById('ecran-tickets').hidden = false;
  document.getElementById('btn-deconnexion').hidden = false;
  document.getElementById('titre-stand').textContent = NOMS_STANDS[id];
  document.body.dataset.stand = id;   // la tablette prend les couleurs du stand (voir stand.css)
  document.getElementById('etat-connexion').textContent = 'Connecté : ' + NOMS_STANDS[id];
  nombreRecuesAvant = -1;

  chargerTickets();
  demarrerPolling();
}


/* ---------- 5. Le polling ---------- */

function demarrerPolling() {
  arreterPolling();   // jamais deux minuteurs en même temps
  minuteur = setInterval(chargerTickets, INTERVALLE);
}

function arreterPolling() {
  if (minuteur !== null) {
    clearInterval(minuteur);
    minuteur = null;
  }
}

// GET /api/stands/{id}/orders : les tickets pas encore servis
function chargerTickets() {
  const id = standConnecte();
  if (id === 0) { return; }

  appelerApi('GET', '/stands/' + id + '/orders')
    .then(function (donnees) {
      cacherBandeau();
      afficherTickets(donnees.tickets);
    })
    .catch(gererErreur);
}


/* ---------- 6. Afficher les tickets ---------- */

// Le prénom du client, s'il y en a un (compte ou retrait à emporter). Sinon rien à afficher.
// L'API n'envoie jamais l'e-mail au stand : il n'en a pas besoin (RGPD, minimisation).
function ligneClient(ticket) {
  // À emporter : le prénom donné pour le retrait (même sans compte)
  if (ticket.retrait) {
    return '<p class="ticket-client">Pour <b>' + echapper(ticket.retrait.prenom) + '</b></p>';
  }
  if (ticket.prenom_client) {
    return '<p class="ticket-client">Pour <b>' + echapper(ticket.prenom_client) + '</b></p>';
  }
  return '';
}

// Sur place : « Table 12 ». À emporter : « À emporter · 12:30 » (en rose, bien visible).
function etiquetteOu(ticket) {
  if (ticket.retrait) {
    return '<span class="ticket-table ticket-emporter">À emporter · ' + echapper(ticket.retrait.heure) + '</span>';
  }
  return '<span class="ticket-table">Table ' + ticket.table + '</span>';
}

// Le HTML d'un ticket
function carteTicket(ticket) {
  let lignes = '';
  for (let i = 0; i < ticket.lignes.length; i++) {
    const ligne = ticket.lignes[i];
    lignes = lignes + '<li><b>' + ligne.quantite + ' ×</b> ' + echapper(ligne.nom) + '</li>';
  }

  return '<article class="ticket ticket-' + ticket.statut + '">' +
    '<div class="ticket-haut">' +
      '<span class="ticket-num"><small>Commande</small> ' + ticket.commande_id + '</span>' +
      etiquetteOu(ticket) +
    '</div>' +
    ligneClient(ticket) +
    '<p class="ticket-heure">Reçue à ' + heure(ticket.cree_le) + '</p>' +
    '<ul class="ticket-lignes">' + lignes + '</ul>' +
    '<button type="button" class="btn btn-avancer" data-commande="' + ticket.commande_id +
      '" data-statut="' + ticket.statut + '">' + BOUTONS[ticket.statut] + '</button>' +
  '</article>';
}

// Range chaque ticket dans la colonne de son statut
function afficherTickets(tickets) {
  const html = { recue: '', en_preparation: '', prete: '' };
  const nombres = { recue: 0, en_preparation: 0, prete: 0 };

  for (let i = 0; i < tickets.length; i++) {
    const ticket = tickets[i];
    if (html[ticket.statut] !== undefined) {
      html[ticket.statut] = html[ticket.statut] + carteTicket(ticket);
      nombres[ticket.statut] = nombres[ticket.statut] + 1;
    }
  }

  for (let i = 0; i < COLONNES.length; i++) {
    const statut = COLONNES[i];
    let contenu = html[statut];
    if (contenu === '') {
      contenu = '<p class="vide">Aucun ticket</p>';
    }
    document.getElementById('col-' + statut).innerHTML = contenu;
    document.getElementById('nb-' + statut).textContent = nombres[statut];
  }

  // Un nouveau ticket est arrivé depuis le dernier appel ? On fait clignoter la colonne.
  if (nombreRecuesAvant >= 0 && nombres.recue > nombreRecuesAvant) {
    signalerNouveau();
  }
  nombreRecuesAvant = nombres.recue;

  const maintenant = new Date().toLocaleTimeString('fr-FR');
  document.getElementById('info-maj').textContent =
    'Mis à jour à ' + maintenant + ' · nouvelle vérification toutes les 5 s';
}

function signalerNouveau() {
  const colonne = document.getElementById('col-recue');
  colonne.classList.remove('flash');
  void colonne.offsetWidth;   // astuce : relance l'animation CSS même si elle vient de jouer
  colonne.classList.add('flash');
  annoncer('Nouveau ticket reçu');
}


/* ---------- 7. Faire avancer un ticket ---------- */

// PATCH /api/orders/{id}/status avec le statut suivant (une étape à la fois)
function avancer(bouton) {
  const commandeId = bouton.dataset.commande;
  const position = ORDRE.indexOf(bouton.dataset.statut);
  const suivant = ORDRE[position + 1];

  // Action sans retour possible (l'API n'avance que d'une étape, jamais en arrière) : on confirme
  let question = '';
  if (bouton.dataset.statut === 'en_preparation') {
    question = 'La commande ' + commandeId + ' est prête ? Le client sera prévenu et tu ne pourras plus revenir en arrière.';
  } else if (bouton.dataset.statut === 'prete') {
    question = 'La commande ' + commandeId + ' a été remise au client ? Elle disparaîtra de la tablette.';
  }
  if (question !== '' && !window.confirm(question)) {
    return;
  }

  bouton.disabled = true;   // évite un double clic
  appelerApi('PATCH', '/orders/' + commandeId + '/status', { statut: suivant })
    .then(function (donnees) {
      if (donnees.alerte_client) {
        annoncer('Commande ' + commandeId + ' prête : le client est prévenu.');
      }
      chargerTickets();   // on recharge tout de suite, sans attendre les 5 s
    })
    .catch(function (erreur) {
      bouton.disabled = false;
      gererErreur(erreur);
    });
}


/* ---------- 8. Démarrage ---------- */

document.getElementById('form-connexion').addEventListener('submit', connecter);
document.getElementById('btn-deconnexion').addEventListener('click', deconnecter);

// Un seul écouteur pour tous les boutons des tickets (même ceux créés plus tard)
document.querySelector('.colonnes').addEventListener('click', function (evenement) {
  const bouton = evenement.target.closest('.btn-avancer');
  if (bouton) {
    avancer(bouton);
  }
});

// Si la page est rechargée et que le stand était connecté, on rouvre directement
if (standConnecte() !== 0) {
  ouvrirTablette();
}
