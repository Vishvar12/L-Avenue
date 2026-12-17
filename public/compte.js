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

// Le code de suivi d'une commande passée sans compte (?suivi=32 caractères hexadécimaux).
// L'appli l'envoie dans un lien après le paiement. Vide si absent ou invalide.
function lireSuivi() {
  const code = new URLSearchParams(window.location.search).get('suivi');
  if (code && /^[a-f0-9]{32}$/i.test(code)) {
    return code.toLowerCase();
  }
  return '';
}


/* ---------- Contrôle des champs avant l'envoi ---------- */

// Montre un message sous le champ, le marque aria-invalid et renvoie le champ
function erreurChamp(idChamp, texte) {
  const champ = document.getElementById(idChamp);
  const zone = document.getElementById('erreur-' + idChamp);
  zone.textContent = texte;
  zone.hidden = false;
  champ.setAttribute('aria-invalid', 'true');
  return champ;
}

// Efface le message d'un champ
function effacerErreurChamp(idChamp) {
  const champ = document.getElementById(idChamp);
  const zone = document.getElementById('erreur-' + idChamp);
  zone.textContent = '';
  zone.hidden = true;
  champ.removeAttribute('aria-invalid');
}

function adresseComplete(email) {
  // quelque chose, un @, quelque chose, un point, quelque chose
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Vérifie l'e-mail (id du champ) ; renvoie le champ en erreur, ou null si tout va bien
function verifierEmail(idChamp) {
  const valeur = document.getElementById(idChamp).value.trim();
  if (valeur === '') {
    return erreurChamp(idChamp, 'Indique ton e-mail.');
  }
  if (!adresseComplete(valeur)) {
    return erreurChamp(idChamp, 'Cet e-mail n\'a pas l\'air complet.');
  }
  effacerErreurChamp(idChamp);
  return null;
}

// Vérifie un mot de passe ; minimum = 0 pour la connexion (on laisse l'API juger)
function verifierMdp(idChamp, minimum) {
  const valeur = document.getElementById(idChamp).value;
  if (valeur === '') {
    return erreurChamp(idChamp, 'Indique ton mot de passe.');
  }
  if (minimum > 0 && valeur.length < minimum) {
    return erreurChamp(idChamp, 'Ton mot de passe doit faire ' + minimum + ' caractères minimum.');
  }
  effacerErreurChamp(idChamp);
  return null;
}

// Un champ en erreur est corrigé : son message disparaît dès qu'on retape
function surSaisie(evenement) {
  const champ = evenement.target;
  if (champ.getAttribute('aria-invalid') === 'true') {
    effacerErreurChamp(champ.id);
  }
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

// Pour ne pas appeler l'API « qui es-tu ? » (et voir une erreur 401 en console) chez quelqu'un qui n'a jamais
// ouvert de session, on retient dans le navigateur qu'une connexion a eu lieu : '1' = connecté.
const CLE_CONNECTE = 'lavenue_connecte';

// GET /api/clients/moi : 200 = connecté, 401 = pas connecté
// forcer = true : on demande à l'API même si le navigateur ne se souvient de rien (connexion qui vient d'avoir lieu)
function chargerCompte(forcer) {
  if (!forcer && localStorage.getItem(CLE_CONNECTE) !== '1') {
    afficherInvite();
    return;
  }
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
  localStorage.removeItem(CLE_CONNECTE);
  document.getElementById('bloc-client').hidden = true;
  document.getElementById('bloc-invite').hidden = false;
  document.getElementById('note-suivi').hidden = (CODE_SUIVI === '');
}

// Remplit « Mes données » et « Mes commandes »
function afficherClient(donnees) {
  const client = donnees.client;
  localStorage.setItem(CLE_CONNECTE, '1');
  document.getElementById('bloc-invite').hidden = true;
  document.getElementById('bloc-client').hidden = false;

  // textContent : le prénom s'affiche comme du texte, jamais comme du HTML
  document.getElementById('bonjour').textContent = 'Bonjour ' + client.prenom + ' !';
  document.getElementById('donnee-prenom').textContent = client.prenom;
  document.getElementById('donnee-email').textContent = client.email;
  document.getElementById('donnee-cree').textContent = dateFr(client.cree_le);
  document.getElementById('donnee-consentement').textContent = dateFr(client.consentement_le);
  document.getElementById('nb-commandes').textContent = donnees.nombre_commandes;

  afficherPasseport(donnees.passeport);

  let html = '';
  for (let i = 0; i < donnees.commandes.length; i++) {
    const c = donnees.commandes[i];
    html = html + '<li class="commande">' +
      '<span class="commande-num">Commande ' + c.commande_id + '</span>' +
      '<span>Table ' + c.table + ' · ' + echapper(dateFr(c.cree_le)) + '</span>' +
      '<b>' + euros(c.total) + '</b>' +
      '<a class="commande-relance" href="' + lienCommander() + '">Commander à nouveau</a>' +
    '</li>';
  }
  if (html === '') {
    html = '<p class="vide">Pas encore de commande avec ce compte.</p>';
  } else {
    html = '<ul class="commandes">' + html + '</ul>';
  }
  document.getElementById('liste-commandes').innerHTML = html;

  // Une commande passée sans compte attendait d'être rattachée ?
  rattacherCommande();
}

// Le lien « Commander à nouveau » : le menu de l'accueil (on garde le numéro de table)
function lienCommander() {
  if (TABLE !== '') {
    return 'index.html?table=' + TABLE + '#order';
  }
  return 'index.html#order';
}

// Le Passeport L'Avenue : 6 cases, une tamponnée par commande. Rien si l'API ne l'envoie pas.
function afficherPasseport(passeport) {
  const carte = document.getElementById('carte-passeport');
  if (!passeport || typeof passeport.tampons !== 'number') {
    carte.hidden = true;
    return;
  }
  let sur = 6;
  if (typeof passeport.sur === 'number' && passeport.sur > 0) {
    sur = passeport.sur;
  }

  let html = '';
  for (let i = 1; i <= sur; i++) {
    if (i <= passeport.tampons) {
      html = html + '<li class="tampon tampon-pris"><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="sr-only">Tampon ' + i + ' : obtenu</span></li>';
    } else {
      html = html + '<li class="tampon"><span aria-hidden="true">' + i + '</span><span class="sr-only">Tampon ' + i + ' : à gagner</span></li>';
    }
  }
  document.getElementById('tampons').innerHTML = html;

  const offerts = document.getElementById('passeport-offerts');
  if (passeport.plats_offerts > 0) {
    offerts.textContent = 'Plats offerts gagnés : ' + passeport.plats_offerts;
    offerts.hidden = false;
  } else {
    offerts.hidden = true;
  }
  carte.hidden = false;
}

// POST /api/clients/moi/commandes : rattache au compte la commande du lien ?suivi=
function rattacherCommande() {
  if (CODE_SUIVI === '') {
    return;
  }
  const code = CODE_SUIVI;
  CODE_SUIVI = '';   // une seule tentative
  // On retire le code de l'adresse (il ne doit pas rester dans l'historique ni être partagé)
  const adresse = new URLSearchParams(window.location.search);
  adresse.delete('suivi');
  let reste = adresse.toString();
  if (reste !== '') {
    reste = '?' + reste;
  }
  window.history.replaceState(null, '', window.location.pathname + reste + window.location.hash);

  appelerApi('POST', '/clients/moi/commandes', { code_suivi: code })
    .then(function (donnees) {
      montrerMessage('Commande ajoutée à ton passeport', false);
      chargerCompte(true);   // on relit le compte : passeport et historique à jour
    })
    .catch(function (erreur) {
      if (erreur.code === 409) {
        // Déjà rattachée : ce n'est pas grave, on affiche le message de l'API
        montrerMessage(erreur.message, false);
      } else {
        afficherErreur(erreur);
      }
    });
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

  // Chaque champ est vérifié avant l'envoi : le message s'affiche sous le champ concerné
  let premier = verifierEmail('connexion-email');
  const erreurMdp = verifierMdp('connexion-mdp', 0);
  if (premier === null) {
    premier = erreurMdp;
  }
  if (premier !== null) {
    cacherMessage();
    premier.focus();
    return;
  }

  const corps = {
    email: document.getElementById('connexion-email').value.trim(),
    mot_de_passe: champMdp.value
  };

  appelerApi('POST', '/clients/connexion', corps)
    .then(function (donnees) {
      champMdp.value = '';   // on ne garde pas le mot de passe dans la page
      montrerMessage(donnees.message, false);
      chargerCompte(true);
    })
    .catch(afficherErreur);
}

// POST /api/clients (la case de consentement doit être cochée)
function creerCompte(evenement) {
  evenement.preventDefault();
  const champMdp = document.getElementById('inscription-mdp');
  const consentement = document.getElementById('inscription-consentement').checked;

  // Contrôle rapide dans la page (l'API refait TOUS les contrôles de son côté)
  let premier = null;
  if (document.getElementById('inscription-prenom').value.trim() === '') {
    premier = erreurChamp('inscription-prenom', 'Indique ton prénom.');
  } else {
    effacerErreurChamp('inscription-prenom');
  }
  const erreurEmail = verifierEmail('inscription-email');
  if (premier === null) {
    premier = erreurEmail;
  }
  const erreurMdp = verifierMdp('inscription-mdp', 8);
  if (premier === null) {
    premier = erreurMdp;
  }
  const zoneConsentement = document.getElementById('erreur-inscription-consentement');
  const caseConsentement = document.getElementById('inscription-consentement');
  if (!consentement) {
    zoneConsentement.textContent = 'Coche la case pour créer un compte. Sinon, tu peux commander sans compte.';
    zoneConsentement.hidden = false;
    caseConsentement.setAttribute('aria-invalid', 'true');
    if (premier === null) {
      premier = caseConsentement;
    }
  } else {
    zoneConsentement.hidden = true;
    caseConsentement.removeAttribute('aria-invalid');
  }
  if (premier !== null) {
    cacherMessage();
    premier.focus();
    return;
  }

  const corps = {
    prenom: document.getElementById('inscription-prenom').value.trim(),
    email: document.getElementById('inscription-email').value.trim(),
    mot_de_passe: champMdp.value,
    consentement: consentement
  };

  appelerApi('POST', '/clients', corps)
    .then(function (donnees) {
      champMdp.value = '';
      montrerMessage(donnees.message, false);
      chargerCompte(true);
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
// Code de suivi d'une commande passée sans compte (voir rattacherCommande)
let CODE_SUIVI = lireSuivi();
if (TABLE !== '') {
  document.getElementById('lien-retour').href = 'index.html?table=' + TABLE;
}
document.getElementById('lien-commander').href = lienCommander();

// Corriger un champ en erreur efface son message
const champsASurveiller = ['connexion-email', 'connexion-mdp', 'inscription-prenom', 'inscription-email', 'inscription-mdp', 'inscription-consentement'];
for (let i = 0; i < champsASurveiller.length; i++) {
  document.getElementById(champsASurveiller[i]).addEventListener('input', surSaisie);
}

document.getElementById('onglet-connexion').addEventListener('click', function () { choisirOnglet(false); });
document.getElementById('onglet-inscription').addEventListener('click', function () { choisirOnglet(true); });
document.getElementById('form-connexion').addEventListener('submit', seConnecter);
document.getElementById('form-inscription').addEventListener('submit', creerCompte);
document.getElementById('btn-deconnexion').addEventListener('click', seDeconnecter);
document.getElementById('btn-supprimer').addEventListener('click', supprimerCompte);

// Si on arrive depuis une commande (?suivi=), on vérifie toujours auprès de l'API
chargerCompte(CODE_SUIVI !== '');
