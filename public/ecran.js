/* =========================================================
   L'AVENUE · grand écran de la salle
   - Toutes les 5 secondes, l'écran demande à l'API les numéros
     « en préparation » et « prêts » : GET /api/ready (route publique).
   - C'est l'écran qui vient chercher les données (polling) : le pare-feu
     interdit au serveur d'ouvrir une connexion vers les écrans de la salle.
   - L'API ne renvoie que des numéros et des noms de stands :
     aucun prénom, aucune table, aucun plat (minimisation RGPD).
   ========================================================= */

const API = 'api/index.php';   // adresse relative : marche sur MAMP et sur le serveur
const INTERVALLE = 5000;        // 5 secondes, comme le téléphone et la tablette

// Les numéros déjà affichés dans « C'est prêt ! », pour repérer les nouveaux.
// C'est un objet utilisé comme une liste : dejaPrets['22-5'] = true
let dejaPrets = {};
let premierChargement = true;

/* ---------- Petits outils ---------- */

// Transforme un texte en texte simple (pas de HTML possible) avant de l'afficher
function echapper(texte) {
  const div = document.createElement('div');
  div.textContent = String(texte);
  return div.innerHTML;
}

// 9 → "09"
function deuxChiffres(nombre) {
  if (nombre < 10) {
    return '0' + nombre;
  }
  return String(nombre);
}

// L'heure actuelle, "21:30"
function heureActuelle() {
  const maintenant = new Date();
  return deuxChiffres(maintenant.getHours()) + ':' + deuxChiffres(maintenant.getMinutes());
}

// Met l'horloge du haut à jour
function afficherHorloge() {
  document.getElementById('horloge').textContent = heureActuelle();
}

// Une clé unique pour un ticket : numéro de commande + stand ("22-5")
function cleTicket(ticket) {
  return ticket.numero + '-' + ticket.stand_id;
}

/* ---------- Affichage ---------- */

// L'adresse d'un stand dans la salle : « N°2 Braises », « Bar Fizz ».
// « N° » est réservé aux stands : un numéro de commande s'écrit seul, en grand.
const ADRESSES = { 1: 'N°1 Yoru', 2: 'N°2 Braises', 3: 'N°3 L\'Escale', 4: 'N°4 Spot', 5: 'N°5 Fika', 6: 'Bar Fizz' };

function adresseStand(ticket) {
  if (ADRESSES[ticket.stand_id]) {
    return ADRESSES[ticket.stand_id];
  }
  return ticket.stand;   // stand inconnu de la liste : on affiche le nom de l'API
}

// Le HTML d'une tuile : le gros numéro de commande, puis le stand où aller
function tuile(ticket, nouveau) {
  let classes = 'tuile';
  if (nouveau) {
    classes = classes + ' nouveau';
  }
  // data-stand : la tuile prend la couleur du stand (voir ecran.css)
  return '<li class="' + classes + '" data-stand="' + Number(ticket.stand_id) + '">' +
    '<span class="tuile-numero"><span class="sr-only">Commande </span>' + echapper(ticket.numero) + '</span>' +
    '<span class="tuile-stand"><span aria-hidden="true">→ </span><span class="sr-only">à retirer au </span>' + echapper(adresseStand(ticket)) + '</span>' +
    '</li>';
}

// La colonne « En préparation »
function afficherPreparation(tickets) {
  let html = '';
  for (let i = 0; i < tickets.length; i++) {
    html = html + tuile(tickets[i], false);
  }
  if (tickets.length === 0) {
    html = '<li class="vide">Aucune commande en cours</li>';
  }
  document.getElementById('liste-prepa').innerHTML = html;
}

// La colonne « C'est prêt ! » : les numéros qui n'étaient pas là avant clignotent
function afficherPretes(tickets) {
  let html = '';
  const vusMaintenant = {};

  for (let i = 0; i < tickets.length; i++) {
    const cle = cleTicket(tickets[i]);
    let nouveau = false;
    // Au tout premier chargement, rien ne clignote (sinon tout l'écran clignoterait)
    if (!premierChargement && !dejaPrets[cle]) {
      nouveau = true;
    }
    vusMaintenant[cle] = true;
    html = html + tuile(tickets[i], nouveau);
  }
  if (tickets.length === 0) {
    html = '<li class="vide">Les numéros prêts s\'affichent ici</li>';
  }

  document.getElementById('liste-pretes').innerHTML = html;
  dejaPrets = vusMaintenant;
  premierChargement = false;
}

// La petite ligne en bas à droite : tout va bien, ou la connexion est perdue
function afficherEtat(message, enErreur) {
  const etat = document.getElementById('etat');
  etat.textContent = message;
  if (enErreur) {
    etat.classList.add('erreur');
  } else {
    etat.classList.remove('erreur');
  }
}

/* ---------- Appel de l'API ---------- */

// Lit la réponse JSON ; si le code HTTP n'est pas 2xx, on lance une erreur
function lireReponse(reponse) {
  return reponse.json().then(function (donnees) {
    if (!reponse.ok) {
      let message = 'Erreur ' + reponse.status;
      if (donnees.erreur) {
        message = donnees.erreur;
      }
      throw new Error(message);
    }
    return donnees;
  });
}

// Demande les numéros à l'API et met l'écran à jour
function chargerEcran() {
  fetch(API + '/ready')
    .then(lireReponse)
    .then(function (donnees) {
      afficherPreparation(donnees.en_preparation);
      afficherPretes(donnees.pretes);
      afficherEtat('Mis à jour à ' + heureActuelle() + ' · toutes les 5 s', false);
    })
    .catch(function () {
      // On garde les derniers numéros affichés, et on réessaie au prochain tour
      afficherEtat('Connexion perdue · nouvel essai dans 5 s', true);
    });
}

/* ---------- Démarrage ---------- */
afficherHorloge();
chargerEcran();
setInterval(chargerEcran, INTERVALLE);
setInterval(afficherHorloge, 10000);   // l'horloge : toutes les 10 s suffit
