<?php
// =========================================================
// L'AVENUE · point d'entrée unique de l'API (le « routeur »)
// Toutes les requêtes /api/... arrivent ici. On regarde la méthode HTTP
// et le chemin, puis on appelle la bonne fonction.
// =========================================================

// Les fichiers PHP du projet sont HORS de public/ (deux dossiers au-dessus)
require __DIR__ . '/../../fonctions.php';
require __DIR__ . '/../../routes/stands.php';
require __DIR__ . '/../../routes/menus.php';
require __DIR__ . '/../../routes/commandes.php';
require __DIR__ . '/../../routes/clients.php';

$methode = $_SERVER['REQUEST_METHOD'];   // GET, POST, PATCH...
$chemin  = cheminDemande();              // ex. /stands/2/menu

try {
    // GET /api/stands
    if ($methode === 'GET' && $chemin === '/stands') {
        listerStands();
    }

    // GET /api/stands/{id}/menu
    // L'expression régulière #^/stands/(\d+)/menu$# accepte /stands/ + des chiffres + /menu.
    // Les chiffres capturés par (\d+) arrivent dans $morceaux[1].
    if ($methode === 'GET' && preg_match('#^/stands/(\d+)/menu$#', $chemin, $morceaux)) {
        menuDuStand((int) $morceaux[1]);
    }

    // GET /api/menus?label=vegan&max_price=10
    if ($methode === 'GET' && $chemin === '/menus') {
        rechercherPlats();
    }

    // POST /api/orders : passer une commande
    if ($methode === 'POST' && $chemin === '/orders') {
        passerCommande();
    }

    // GET /api/orders/{code_suivi} : suivre sa commande
    // Le code de suivi fait exactement 32 caractères hexadécimaux (0-9 et a-f)
    if ($methode === 'GET' && preg_match('#^/orders/([a-f0-9]{32})$#', $chemin, $morceaux)) {
        suivreCommande($morceaux[1]);
    }

    // GET /api/ready : grand écran de la salle (numéros en préparation et prêts)
    if ($methode === 'GET' && $chemin === '/ready') {
        ecranSalle();
    }

    // ---------- Routes privées des stands (jeton Bearer) ----------

    // GET /api/stands/{id}/orders : les tickets à préparer d'un stand
    if ($methode === 'GET' && preg_match('#^/stands/(\d+)/orders$#', $chemin, $morceaux)) {
        commandesDuStand((int) $morceaux[1]);
    }

    // PATCH /api/orders/{id}/status : le stand change le statut de son ticket
    if ($methode === 'PATCH' && preg_match('#^/orders/(\d+)/status$#', $chemin, $morceaux)) {
        changerStatut((int) $morceaux[1]);
    }

    // ---------- Compte client FACULTATIF (bonus RGPD, session PHP) ----------

    // POST /api/clients : créer son compte
    if ($methode === 'POST' && $chemin === '/clients') {
        inscrireClient();
    }

    // POST /api/clients/connexion et /api/clients/deconnexion
    if ($methode === 'POST' && $chemin === '/clients/connexion') {
        connecterClient();
    }
    if ($methode === 'POST' && $chemin === '/clients/deconnexion') {
        deconnecterClient();
    }

    // GET /api/clients/moi : voir ses données ; DELETE : supprimer son compte
    if ($methode === 'GET' && $chemin === '/clients/moi') {
        monCompte();
    }
    if ($methode === 'DELETE' && $chemin === '/clients/moi') {
        supprimerCompte();
    }

    // POST /api/clients/moi/commandes : rattacher une commande passée sans compte
    if ($methode === 'POST' && $chemin === '/clients/moi/commandes') {
        rattacherCommande();
    }

    // Aucune route ne correspond : 404
    erreur(404, 'Route inconnue : ' . $methode . ' ' . $chemin);
} catch (Throwable $e) {
    // Erreur imprévue (ex. requête SQL fausse) : 500, sans détail technique pour le client
    // Throwable attrape toutes les erreurs PHP (exceptions PDO comprises)
    erreur(500, 'Erreur interne du serveur');
}
