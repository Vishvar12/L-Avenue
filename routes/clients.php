<?php
// =========================================================
// L'AVENUE · compte client FACULTATIF (bonus RGPD)
//   POST   /api/clients              : créer son compte (consentement obligatoire)
//   POST   /api/clients/connexion    : se connecter
//   POST   /api/clients/deconnexion  : se déconnecter
//   GET    /api/clients/moi          : voir TOUTES ses données (droit d'accès) + son Passeport
//   POST   /api/clients/moi/commandes : rattacher à son compte une commande passée sans compte
//   DELETE /api/clients/moi          : supprimer son compte (droit à l'effacement)
//
// Règles RGPD appliquées :
//   - on peut toujours commander SANS compte ;
//   - minimisation : e-mail, prénom, mot de passe. Rien d'autre (ni téléphone, ni adresse) ;
//   - le mot de passe est stocké avec password_hash(), jamais en clair ;
//   - la date du consentement est enregistrée (preuve) ;
//   - suppression = anonymisation (UPDATE) : les commandes restent pour la comptabilité,
//     mais plus rien ne permet de savoir qui les a passées.
//
// La connexion utilise une SESSION PHP (cookie), comme dans le TP « page protégée par mot de passe ».
// =========================================================

const NOM_SESSION = 'LAVENUE_CLIENT';
const MOT_DE_PASSE_MIN = 8;
const MOT_DE_PASSE_MAX = 72;   // password_hash (bcrypt) ne lit que les 72 premiers caractères
const PASSEPORT_TAMPONS = 6;   // Passeport L'Avenue : 6 tampons = 1 plat offert

// Démarre la session avec un cookie protégé
function demarrerSession()
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    // Cookie « Secure » (envoyé seulement en HTTPS) quand la page est en HTTPS (le serveur)
    $https = false;
    if (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
        $https = true;
    }

    session_name(NOM_SESSION);
    session_set_cookie_params([
        'lifetime' => 0,          // le cookie disparaît à la fermeture du navigateur
        'path'     => '/',
        'secure'   => $https,
        'httponly' => true,       // JavaScript ne peut pas lire le cookie (protège contre le vol par XSS)
        'samesite' => 'Strict',   // un autre site ne peut pas envoyer de requête avec ce cookie (CSRF)
    ]);
    session_start();
}

// Renvoie l'id du client connecté, ou null s'il n'y a pas de compte connecté.
// Si le navigateur n'a pas de cookie de session, on ne démarre PAS de session :
// un client sans compte ne reçoit donc aucun cookie.
function clientConnecte()
{
    if (!isset($_COOKIE[NOM_SESSION])) {
        return null;
    }
    demarrerSession();
    if (!isset($_SESSION['client_id'])) {
        return null;
    }
    return (int) $_SESSION['client_id'];
}

// Pour les routes « moi » : 401 si personne n'est connecté
function clientObligatoire()
{
    $clientId = clientConnecte();
    if ($clientId === null) {
        erreur(401, 'Connecte-toi d\'abord : POST /api/clients/connexion');
    }
    return $clientId;
}

// Ouvre la session du client (après inscription ou connexion)
function ouvrirSession($clientId)
{
    demarrerSession();
    session_regenerate_id(true);   // nouvel identifiant de session : empêche la « fixation de session »
    $_SESSION['client_id'] = $clientId;
}

// Ferme la session et efface le cookie
function fermerSession()
{
    demarrerSession();
    $_SESSION = [];
    session_destroy();
    setcookie(NOM_SESSION, '', time() - 3600, '/');
}

// POST /api/clients : créer un compte
// Corps : { "email": "...", "prenom": "...", "mot_de_passe": "...", "consentement": true }
function inscrireClient()
{
    $donnees = lireJson();
    if ($donnees === null) {
        erreur(400, 'Corps de la requête absent ou JSON invalide');
    }

    // 1. E-mail : obligatoire et au bon format
    if (!isset($donnees['email']) || !is_string($donnees['email'])) {
        erreur(400, 'email est obligatoire');
    }
    $email = strtolower(trim($donnees['email']));
    if (filter_var($email, FILTER_VALIDATE_EMAIL) === false || strlen($email) > 120) {
        erreur(400, 'email invalide, ex. ines@exemple.fr');
    }

    // 2. Prénom : 1 à 40 caractères
    if (!isset($donnees['prenom']) || !is_string($donnees['prenom'])) {
        erreur(400, 'prenom est obligatoire');
    }
    $prenom = trim($donnees['prenom']);
    if (mb_strlen($prenom) < 1 || mb_strlen($prenom) > 40) {
        erreur(400, 'prenom doit faire entre 1 et 40 caractères');
    }

    // 3. Mot de passe : entre 8 et 72 caractères
    if (!isset($donnees['mot_de_passe']) || !is_string($donnees['mot_de_passe'])) {
        erreur(400, 'mot_de_passe est obligatoire');
    }
    $longueur = strlen($donnees['mot_de_passe']);
    if ($longueur < MOT_DE_PASSE_MIN || $longueur > MOT_DE_PASSE_MAX) {
        erreur(400, 'mot_de_passe doit faire entre ' . MOT_DE_PASSE_MIN . ' et ' . MOT_DE_PASSE_MAX . ' caractères');
    }

    // 4. Consentement : la case doit être cochée (true), sinon pas de compte
    if (!isset($donnees['consentement']) || $donnees['consentement'] !== true) {
        erreur(400, 'Le consentement est obligatoire pour créer un compte ("consentement": true)');
    }

    // 5. Un seul compte par e-mail : 409 Conflict si l'e-mail est déjà pris
    $pdo = connexion();
    $requete = $pdo->prepare('SELECT id FROM clients WHERE email = ?');
    $requete->execute([$email]);
    if ($requete->fetch() !== false) {
        erreur(409, 'Un compte existe déjà avec cet e-mail');
    }

    // 6. Enregistrer : le mot de passe est haché, la date du consentement est la date du jour
    $hash = password_hash($donnees['mot_de_passe'], PASSWORD_DEFAULT);
    $requete = $pdo->prepare('INSERT INTO clients (email, prenom, mot_de_passe, consentement_le) VALUES (?, ?, ?, NOW())');
    $requete->execute([$email, $prenom, $hash]);
    $clientId = (int) $pdo->lastInsertId();

    // 7. Le client est connecté tout de suite
    ouvrirSession($clientId);

    repondre(201, [
        'message' => 'Compte créé. Tes prochaines commandes seront dans ton historique.',
        'client'  => ['id' => $clientId, 'email' => $email, 'prenom' => $prenom],
    ]);
}

// POST /api/clients/connexion
// Corps : { "email": "...", "mot_de_passe": "..." }
function connecterClient()
{
    $donnees = lireJson();
    if ($donnees === null || !isset($donnees['email']) || !isset($donnees['mot_de_passe'])
        || !is_string($donnees['email']) || !is_string($donnees['mot_de_passe'])) {
        erreur(400, 'Corps attendu : { "email": "...", "mot_de_passe": "..." }');
    }
    $email = strtolower(trim($donnees['email']));

    $pdo = connexion();
    $requete = $pdo->prepare('SELECT id, prenom, mot_de_passe FROM clients WHERE email = ? AND anonymise = 0');
    $requete->execute([$email]);
    $client = $requete->fetch();

    // Même message si l'e-mail est inconnu OU si le mot de passe est faux :
    // un attaquant ne peut pas savoir quels e-mails ont un compte
    if ($client === false || !password_verify($donnees['mot_de_passe'], $client['mot_de_passe'])) {
        erreur(401, 'E-mail ou mot de passe incorrect');
    }

    ouvrirSession((int) $client['id']);

    repondre(200, [
        'message' => 'Connecté. Bonjour ' . $client['prenom'] . ' !',
        'client'  => ['id' => (int) $client['id'], 'email' => $email, 'prenom' => $client['prenom']],
    ]);
}

// POST /api/clients/deconnexion
function deconnecterClient()
{
    fermerSession();
    repondre(200, ['message' => 'Déconnecté']);
}

// Le Passeport L'Avenue : 1 commande = 1 tampon (dans n'importe quel stand), 6 tampons = 1 plat offert.
// Il se calcule à partir des commandes du client : rien de plus à stocker.
function passeportDuClient($pdo, $clientId)
{
    $requete = $pdo->prepare('SELECT COUNT(*) FROM commandes WHERE client_id = ?');
    $requete->execute([$clientId]);
    $total = (int) $requete->fetchColumn();

    return [
        'tampons'       => $total % PASSEPORT_TAMPONS,
        'sur'           => PASSEPORT_TAMPONS,
        'commandes'     => $total,
        'plats_offerts' => intdiv($total, PASSEPORT_TAMPONS),
    ];
}

// GET /api/clients/moi : toutes les données que L'Avenue garde sur ce client (droit d'accès, article 15)
function monCompte()
{
    $clientId = clientObligatoire();
    $pdo = connexion();

    $requete = $pdo->prepare('SELECT email, prenom, consentement_le, cree_le FROM clients WHERE id = ? AND anonymise = 0');
    $requete->execute([$clientId]);
    $client = $requete->fetch();
    if ($client === false) {
        // Compte supprimé entre-temps : on ferme la session
        fermerSession();
        erreur(401, 'Ce compte n\'existe plus');
    }

    // L'historique des commandes de ce client
    $requete = $pdo->prepare('SELECT id, numero_table, total, cree_le FROM commandes WHERE client_id = ? ORDER BY cree_le DESC, id DESC');
    $requete->execute([$clientId]);
    $commandes = [];
    foreach ($requete->fetchAll() as $c) {
        $commandes[] = [
            'commande_id' => (int) $c['id'],
            'table'       => (int) $c['numero_table'],
            'total'       => (float) $c['total'],
            'cree_le'     => $c['cree_le'],
        ];
    }

    repondre(200, [
        'client' => [
            'id'              => $clientId,
            'email'           => $client['email'],
            'prenom'          => $client['prenom'],
            'consentement_le' => $client['consentement_le'],
            'cree_le'         => $client['cree_le'],
        ],
        'passeport'        => passeportDuClient($pdo, $clientId),
        'nombre_commandes' => count($commandes),
        'commandes'        => $commandes,
    ]);
}

// DELETE /api/clients/moi : droit à l'effacement (article 17).
// Côté HTTP c'est un DELETE ; côté base c'est un UPDATE qui efface les données personnelles :
// le compte lavenue_api n'a pas le droit DELETE, et les commandes doivent rester pour la comptabilité.
function supprimerCompte()
{
    $clientId = clientObligatoire();
    $pdo = connexion();

    $requete = $pdo->prepare('UPDATE clients SET email = NULL, prenom = NULL, mot_de_passe = NULL, anonymise = 1 WHERE id = ?');
    $requete->execute([$clientId]);

    fermerSession();

    repondre(200, [
        'message' => 'Compte supprimé : ton e-mail, ton prénom et ton mot de passe sont effacés. Tes anciennes commandes restent pour la comptabilité, sans aucun nom.',
    ]);
}

// POST /api/clients/moi/commandes : rattache à son compte une commande passée SANS compte
// (le client s'inscrit après avoir payé). Corps : { "code_suivi": "<32 caractères hexadécimaux>" }
// Le code de suivi prouve que la commande est la sienne. Une commande qui a déjà un client ne bouge plus.
function rattacherCommande()
{
    $clientId = clientObligatoire();

    $donnees = lireJson();
    if ($donnees === null || !isset($donnees['code_suivi']) || !is_string($donnees['code_suivi'])
        || !preg_match('#^[a-f0-9]{32}$#', $donnees['code_suivi'])) {
        erreur(400, 'Corps attendu : { "code_suivi": "..." } (32 caractères hexadécimaux)');
    }

    $pdo = connexion();
    $requete = $pdo->prepare('SELECT id, client_id FROM commandes WHERE code_suivi = ?');
    $requete->execute([$donnees['code_suivi']]);
    $commande = $requete->fetch();
    if ($commande === false) {
        erreur(404, 'Commande introuvable');
    }
    if ($commande['client_id'] !== null) {
        erreur(409, 'Cette commande est déjà rattachée à un compte');
    }

    // « AND client_id IS NULL » : si deux comptes essaient en même temps, un seul gagne
    $requete = $pdo->prepare('UPDATE commandes SET client_id = ? WHERE id = ? AND client_id IS NULL');
    $requete->execute([$clientId, $commande['id']]);
    if ($requete->rowCount() === 0) {
        erreur(409, 'Cette commande est déjà rattachée à un compte');
    }

    repondre(200, [
        'message'   => 'Commande ajoutée à ton compte : elle compte pour ton Passeport.',
        'passeport' => passeportDuClient($pdo, $clientId),
    ]);
}
