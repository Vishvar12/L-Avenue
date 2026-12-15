/* =========================================================
   L'AVENUE · espace client (compte FACULTATIF, bonus RGPD)
   - POST   /api/clients              : créer son compte (consentement obligatoire)
   - POST   /api/clients/connexion    : se connecter
   - POST   /api/clients/deconnexion  : se déconnecter
   - GET    /api/clients/moi          : voir ses données et ses commandes (droit d'accès)
   - DELETE /api/clients/moi          : supprimer son compte (droit à l'effacement)
   La connexion repose sur un cookie de session HttpOnly : le JavaScript ne le voit jamais,
   le navigateur l'envoie tout seul à l'API (même adresse que la page).
   Code volontairement simple : fonctions, boucles for, if/else, fetch avec .then().
   ========================================================= */

/* ---------- 1. Réglages ---------- */
const API = 'api/index.php';


/* ---------- 2. Petites fonctions utiles ---------- */

// Empêche d'injecter du HTML : on transforme < > & en texte simple
function echapper(texte) {
  const div = document.createElement('div');
  div.textContent = String(texte);
  return div.innerHTML;
}

function euros(n) {
  return Number(n).toFixed(2).replace('.', ',') + ' €';
}

// "2026-12-15 19:33:02" → "15/12/2026 à 19:33"
function dateFr(texte) {
  const t = String(texte);
  return t.substring(8, 10) + '/' + t.substring(5, 7) + '/' + t.substring(0, 4) + ' à ' + t.substring(11, 16);
}

// Garde le numéro de table de l'adresse (?table=12) pour les liens vers la commande
function lireTable() {
  const table = new URLSearchParams(window.location.search).get('table');
  if (table && /^\d{1,3}$/.test(table)) {
    return table;
  }
  return '';
}

function montrerMessage(texte, estErreur) {
  const message = document.getElementById('message');
  message.textContent = texte;
  if (estErreur) {
    message.className = 'message message-erreur';
  } else {
    message.className = 'message message-ok';
  }
  message.hidden = false;
  // Sur téléphone, le message est en haut de la page : on fait défiler jusqu'à lui
  message.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cacherMessage() {
  document.getElementById('message').hidden = true;
}


/* ---------- 3. Appeler l'API ---------- */

// Envoie une requête JSON. Lance une erreur (avec le code HTTP) si la réponse n'est pas 2xx.
function appelerApi(methode, chemin, corps) {
  const options = { method: methode, headers: {} };
  if (corps) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(corps);
  }

  return fetch(API + chemin, options).then(function (reponse) {
    return reponse.json().then(function (donnees) {
      if (!reponse.ok) {
        let texte = 'Erreur ' + reponse.status;
        if (donnees.erreur) { texte = donnees.erreur; }
        const erreur = new Error(texte);
        erreur.code = reponse.status;
        throw erreur;
      }
      return donnees;
    });
  });
}

function afficherErreur(erreur) {
  if (erreur.code) {
    montrerMessage(erreur.message, true);
  } else {
    montrerMessage('Le serveur ne répond pas. Réessaie dans un instant.', true);
  }
}


/* ---------- 4. Afficher le bon écran ---------- */

// GET /api/clients/moi : 200 = connecté, 401 = pas connecté
function chargerCompte() {
  appelerApi('GET', '/clients/moi')
    .then(afficherClient)
    .catch(function (erreur) {
      if (erreur.code === 401) {
        afficherInvite();
      } else {
        afficherErreur(erreur);
      }
    });
}

function afficherInvite() {
  document.getElementById('bloc-client').hidden = true;
  document.getElementById('bloc-invite').hidden = false;
}

// Remplit « Mes données » et « Mes commandes »
function afficherClient(donnees) {
  const client = donnees.client;
  document.getElementById('bloc-invite').hidden = true;
  document.getElementById('bloc-client').hidden = false;

  // textContent : le prénom s'affiche comme du texte, jamais comme du HTML
  document.getElementById('bonjour').textContent = 'Bonjour ' + client.prenom + ' !';
  document.getElementById('donnee-prenom').textContent = client.prenom;
  document.getElementById('donnee-email').textContent = client.email;
  document.getElementById('donnee-cree').textContent = dateFr(client.cree_le);
  document.getElementById('donnee-consentement').textContent = dateFr(client.consentement_le);
  document.getElementById('nb-commandes').textContent = donnees.nombre_commandes;

  let html = '';
  for (let i = 0; i < donnees.commandes.length; i++) {
    const c = donnees.commandes[i];
    html = html + '<li class="commande">' +
      '<span class="commande-num">N° ' + c.commande_id + '</span>' +
      '<span>Table ' + c.table + ' · ' + echapper(dateFr(c.cree_le)) + '</span>' +
      '<b>' + euros(c.total) + '</b>' +
    '</li>';
  }
  if (html === '') {
    html = '<p class="vide">Pas encore de commande avec ce compte.</p>';
  } else {
    html = '<ul class="commandes">' + html + '</ul>';
  }
  document.getElementById('liste-commandes').innerHTML = html;
}


/* ---------- 5. Les actions du client ---------- */

function choisirOnglet(inscription) {
  document.getElementById('form-inscription').hidden = !inscription;
  document.getElementById('form-connexion').hidden = inscription;
  document.getElementById('onglet-inscription').setAttribute('aria-pressed', String(inscription));
  document.getElementById('onglet-connexion').setAttribute('aria-pressed', String(!inscription));
  cacherMessage();
}

// POST /api/clients/connexion
function seConnecter(evenement) {
  evenement.preventDefault();
  const champMdp = document.getElementById('connexion-mdp');
  const corps = {
    email: document.getElementById('connexion-email').value,
    mot_de_passe: champMdp.value
  };

  appelerApi('POST', '/clients/connexion', corps)
    .then(function (donnees) {
      champMdp.value = '';   // on ne garde pas le mot de passe dans la page
      montrerMessage(donnees.message, false);
      chargerCompte();
    })
    .catch(afficherErreur);
}

// POST /api/clients (la case de consentement doit être cochée)
function creerCompte(evenement) {
  evenement.preventDefault();
  const champMdp = document.getElementById('inscription-mdp');
  const consentement = document.getElementById('inscription-consentement').checked;

  // Contrôle rapide dans la page (l'API refait TOUS les contrôles de son côté)
  if (!consentement) {
    montrerMessage('Coche la case de consentement pour créer un compte. Sinon, tu peux commander sans compte.', true);
    return;
  }

  const corps = {
    prenom: document.getElementById('inscription-prenom').value,
    email: document.getElementById('inscription-email').value,
    mot_de_passe: champMdp.value,
    consentement: consentement
  };

  appelerApi('POST', '/clients', corps)
    .then(function (donnees) {
      champMdp.value = '';
      montrerMessage(donnees.message, false);
      chargerCompte();
    })
    .catch(afficherErreur);
}

// POST /api/clients/deconnexion
function seDeconnecter() {
  appelerApi('POST', '/clients/deconnexion')
    .then(function () {
      montrerMessage('Tu es déconnecté. Tu peux toujours commander sans compte.', false);
      afficherInvite();
    })
    .catch(afficherErreur);
}

// DELETE /api/clients/moi, après confirmation
function supprimerCompte() {
  const ok = window.confirm('Supprimer ton compte ? Ton e-mail et ton prénom seront effacés définitivement.');
  if (!ok) {
    return;
  }
  appelerApi('DELETE', '/clients/moi')
    .then(function (donnees) {
      montrerMessage(donnees.message, false);
      afficherInvite();
    })
    .catch(afficherErreur);
}


/* ---------- 6. Démarrage ---------- */

// Les liens vers la commande gardent le numéro de table
const TABLE = lireTable();
if (TABLE !== '') {
  document.getElementById('lien-retour').href = 'index.html?table=' + TABLE;
  document.getElementById('lien-commander').href = 'index.html?table=' + TABLE;
}

document.getElementById('onglet-connexion').addEventListener('click', function () { choisirOnglet(false); });
document.getElementById('onglet-inscription').addEventListener('click', function () { choisirOnglet(true); });
document.getElementById('form-connexion').addEventListener('submit', seConnecter);
document.getElementById('form-inscription').addEventListener('submit', creerCompte);
document.getElementById('btn-deconnexion').addEventListener('click', seDeconnecter);
document.getElementById('btn-supprimer').addEventListener('click', supprimerCompte);

chargerCompte();
