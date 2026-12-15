<?php
// =========================================================
// L'AVENUE · crée (ou remplace) le jeton Bearer d'un stand
// Usage, dans le Terminal :   php outils/creer-jeton.php 2
//
// - Le jeton est affiché UNE SEULE FOIS à l'écran : on le donne à la tablette du stand.
// - La base ne garde que son empreinte SHA-256 (comme un mot de passe haché).
// - Relancer le script pour un stand remplace l'ancien jeton (en cas de fuite).
// - Ce fichier est HORS de public/ : impossible de l'appeler depuis un navigateur.
// =========================================================

require __DIR__ . '/../fonctions.php';

// Sécurité supplémentaire : refuser si ce n'est pas lancé dans un Terminal
if (php_sapi_name() !== 'cli') {
    exit('À lancer uniquement dans le Terminal.');
}

// $argv contient les mots tapés après « php » : [0] = le script, [1] = le numéro du stand
if (!isset($argv[1]) || !ctype_digit($argv[1])) {
    echo "Usage : php outils/creer-jeton.php NUMERO_DU_STAND (ex. 2)\n";
    exit(1);
}
$standId = (int) $argv[1];

$pdo = connexion();

// Le stand existe-t-il ?
$requete = $pdo->prepare('SELECT nom FROM restos WHERE id = ?');
$requete->execute([$standId]);
$stand = $requete->fetch();
if ($stand === false) {
    echo "Stand " . $standId . " introuvable.\n";
    exit(1);
}

// 32 octets aléatoires = 64 caractères hexadécimaux, impossibles à deviner
$jeton = bin2hex(random_bytes(32));

// On enregistre l'empreinte ; si le stand avait déjà un jeton, on le remplace
$requete = $pdo->prepare('INSERT INTO jetons_stands (resto_id, jeton_hash) VALUES (?, ?)
    ON DUPLICATE KEY UPDATE jeton_hash = VALUES(jeton_hash), cree_le = NOW()');
$requete->execute([$standId, hash('sha256', $jeton)]);

echo "Jeton du stand " . $standId . " (" . $stand['nom'] . ") :\n";
echo $jeton . "\n";
echo "À copier maintenant : il ne sera plus jamais affiché. Ne pas l'écrire dans un fichier du projet.\n";
