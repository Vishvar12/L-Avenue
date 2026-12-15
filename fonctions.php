<?php
// =========================================================
// L'AVENUE · fonctions communes à toutes les routes de l'API
// Ce fichier est HORS de public/ : il n'est jamais appelé directement.
// =========================================================

// Envoie une réponse JSON avec le code HTTP, puis arrête le script.
// Toutes les routes finissent par cette fonction.
function repondre($code, $donnees)
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    // JSON_UNESCAPED_UNICODE : garde les accents lisibles (« Corée » et pas « Corée »)
    // JSON_UNESCAPED_SLASHES : garde les / lisibles ; JSON_PRETTY_PRINT : JSON indenté
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    exit;
}

// Raccourci pour les erreurs : toujours le même format { "erreur": "..." }
function erreur($code, $message)
{
    repondre($code, ['erreur' => $message]);
}

// Ouvre la connexion PDO à la base, avec les identifiants de config.php
function connexion()
{
    $config = require __DIR__ . '/config.php';

    // Valeurs par défaut (serveur) si config.php ne précise pas l'hôte
    $hote = 'localhost';
    if (isset($config['db_host'])) {
        $hote = $config['db_host'];
    }

    $dsn = 'mysql:host=' . $hote . ';dbname=' . $config['db_name'] . ';charset=utf8mb4';
    if (isset($config['db_port'])) {
        $dsn = $dsn . ';port=' . $config['db_port'];
    }

    try {
        $pdo = new PDO($dsn, $config['db_user'], $config['db_pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION, // une erreur SQL lance une exception
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,       // tableaux avec les noms de colonnes
        ]);
    } catch (PDOException $e) {
        // On ne montre jamais le vrai message au client (il peut contenir des infos sur le serveur)
        erreur(500, 'Connexion à la base impossible');
    }

    return $pdo;
}

// Lit le corps d'une requête POST ou PATCH envoyé en JSON.
// Renvoie un tableau PHP, ou null si le JSON est absent ou invalide.
function lireJson()
{
    $texte = file_get_contents('php://input');
    $donnees = json_decode($texte, true);
    if (!is_array($donnees)) {
        return null;
    }
    return $donnees;
}

// Renvoie la route demandée, sans le début de l'adresse.
//   Serveur : /api/stands/2/menu                         -> /stands/2/menu
//   MAMP    : /lavenue/public/api/index.php/stands/2/menu -> /stands/2/menu
function cheminDemande()
{
    // parse_url enlève la partie ?label=vegan&max_price=10
    $chemin = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $chemin = str_replace('/index.php', '', $chemin);

    // On garde ce qui vient après « /api »
    $position = strpos($chemin, '/api');
    if ($position === false) {
        return '/';
    }
    $chemin = substr($chemin, $position + 4);

    // « /stands/ » et « /stands » doivent donner la même route
    $chemin = rtrim($chemin, '/');
    if ($chemin === '') {
        $chemin = '/';
    }
    return $chemin;
}

// Vérifie le jeton « Authorization: Bearer ... » d'une tablette de stand.
// Renvoie le numéro du stand à qui appartient le jeton, ou répond 401 et s'arrête.
function standAuthentifie()
{
    // Nginx (serveur) donne l'en-tête dans HTTP_AUTHORIZATION ;
    // MAMP le donne dans REDIRECT_HTTP_AUTHORIZATION (grâce au .htaccess de public/api).
    $entete = '';
    if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
        $entete = $_SERVER['HTTP_AUTHORIZATION'];
    } elseif (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $entete = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    }

    // Format attendu : « Bearer » + espace + 64 caractères hexadécimaux
    if (!preg_match('#^Bearer\s+([a-f0-9]{64})$#', $entete, $morceaux)) {
        header('WWW-Authenticate: Bearer');   // indique au client quel type d'authentification est attendu
        erreur(401, 'Jeton manquant ou mal formé. En-tête attendu : Authorization: Bearer <jeton>');
    }

    // On compare des empreintes : la base ne contient jamais le jeton en clair
    $pdo = connexion();
    $requete = $pdo->prepare('SELECT resto_id FROM jetons_stands WHERE jeton_hash = ?');
    $requete->execute([hash('sha256', $morceaux[1])]);
    $ligne = $requete->fetch();
    if ($ligne === false) {
        header('WWW-Authenticate: Bearer');
        erreur(401, 'Jeton invalide');
    }

    return (int) $ligne['resto_id'];
}
