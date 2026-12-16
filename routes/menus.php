<?php
// =========================================================
// L'AVENUE · routes des menus (publiques)
// =========================================================

// Colonnes renvoyées pour un plat (on les écrit une seule fois ici)
const COLONNES_PLAT = 'p.id, p.resto_id, r.nom AS stand, p.rubrique, p.type, p.nom, p.version, p.description,
    p.prix, p.regime, p.kcal, p.proteines, p.allergenes, p.sans_gluten, p.produit_local, p.fait_maison, p.disponible';

// Transforme une ligne de la base en plat « propre » pour le JSON :
// nombres en nombres, oui/non en true/false, allergènes en liste, et calcul des labels.
function formaterPlat($ligne)
{
    // Les allergènes sont stockés « gluten,lait,oeuf » : on en fait une liste
    $allergenes = [];
    if ($ligne['allergenes'] !== '') {
        $allergenes = explode(',', $ligne['allergenes']);
    }

    // Les labels demandés par le cahier des charges : végétarien, vegan, sans gluten, local
    $labels = [];
    if ($ligne['regime'] === 'veggie' || $ligne['regime'] === 'vegan') {
        $labels[] = 'vegetarien';           // un plat vegan est aussi végétarien
    }
    if ($ligne['regime'] === 'vegan') {
        $labels[] = 'vegan';
    }
    if ($ligne['sans_gluten'] == 1) {
        $labels[] = 'sans_gluten';
    }
    if ($ligne['produit_local'] == 1) {
        $labels[] = 'local';
    }

    return [
        'id'          => (int) $ligne['id'],
        'stand_id'    => (int) $ligne['resto_id'],
        'stand'       => $ligne['stand'],
        'rubrique'    => $ligne['rubrique'],
        'type'        => $ligne['type'],   // plat, accompagnement, dessert ou boisson
        'nom'         => $ligne['nom'],
        'version'     => $ligne['version'],
        'description' => $ligne['description'],
        'prix'        => (float) $ligne['prix'],   // DECIMAL arrive en texte "8.90" : on le passe en nombre
        'regime'      => $ligne['regime'],
        'kcal'        => (int) $ligne['kcal'],
        'proteines'   => (int) $ligne['proteines'],
        'allergenes'  => $allergenes,
        'labels'      => $labels,
        'fait_maison' => $ligne['fait_maison'] == 1,
        'disponible'  => $ligne['disponible'] == 1,
    ];
}

// Applique formaterPlat() à toutes les lignes (boucle foreach)
function formaterPlats($lignes)
{
    $plats = [];
    foreach ($lignes as $ligne) {
        $plats[] = formaterPlat($ligne);
    }
    return $plats;
}

// GET /api/stands/{id}/menu : la carte complète d'un stand (plats en rupture compris)
function menuDuStand($id)
{
    $pdo = connexion();

    // 1. Le stand existe-t-il ? Sinon 404
    $requete = $pdo->prepare('SELECT id, numero, nom, categorie, attente_min FROM restos WHERE id = ?');
    $requete->execute([$id]);
    $stand = $requete->fetch();
    if ($stand === false) {
        erreur(404, 'Stand introuvable : ' . $id);
    }

    // 2. Ses plats, dans l'ordre du menu
    $requete = $pdo->prepare('SELECT ' . COLONNES_PLAT . '
        FROM plats p JOIN restos r ON r.id = p.resto_id
        WHERE p.resto_id = ?
        ORDER BY p.id');
    $requete->execute([$id]);
    $plats = formaterPlats($requete->fetchAll());

    repondre(200, [
        'stand'  => $stand,
        'nombre' => count($plats),
        'plats'  => $plats,
    ]);
}

// GET /api/menus?label=vegan&max_price=10&stand=2 : recherche dans tous les menus.
// Les 3 filtres sont facultatifs. Seuls les plats disponibles sont renvoyés.
function rechercherPlats()
{
    // On construit la requête petit à petit : une condition SQL + sa valeur par filtre
    $conditions = ['p.disponible = 1'];
    $valeurs = [];

    // --- Filtre 1 : label ---
    if (isset($_GET['label'])) {
        $label = $_GET['label'];
        if ($label === 'vegetarien' || $label === 'veggie') {
            $conditions[] = "p.regime IN ('veggie', 'vegan')";
        } elseif ($label === 'vegan') {
            $conditions[] = "p.regime = 'vegan'";
        } elseif ($label === 'sans_gluten') {
            $conditions[] = 'p.sans_gluten = 1';
        } elseif ($label === 'local') {
            $conditions[] = 'p.produit_local = 1';
        } else {
            erreur(400, 'label invalide. Valeurs possibles : vegetarien (ou veggie), vegan, sans_gluten, local');
        }
    }

    // --- Filtre 2 : prix maximum ---
    if (isset($_GET['max_price'])) {
        $prixMax = str_replace(',', '.', $_GET['max_price']);   // accepte 9,90 et 9.90
        if (!is_numeric($prixMax) || $prixMax <= 0) {
            erreur(400, 'max_price doit être un nombre positif, ex. max_price=10');
        }
        $conditions[] = 'p.prix <= ?';
        $valeurs[] = $prixMax;
    }

    // --- Filtre 3 : un seul stand ---
    if (isset($_GET['stand'])) {
        if (!ctype_digit($_GET['stand'])) {
            erreur(400, 'stand doit être un numéro, ex. stand=2');
        }
        $conditions[] = 'p.resto_id = ?';
        $valeurs[] = $_GET['stand'];
    }

    // implode colle les conditions avec « AND » entre elles
    $sql = 'SELECT ' . COLONNES_PLAT . '
        FROM plats p JOIN restos r ON r.id = p.resto_id
        WHERE ' . implode(' AND ', $conditions) . '
        ORDER BY p.id';  // ordre de la carte (rubriques groupées), comme GET /stands/{id}/menu

    // Requête préparée : les valeurs du client ne sont jamais collées dans le SQL (injection SQL impossible)
    $pdo = connexion();
    $requete = $pdo->prepare($sql);
    $requete->execute($valeurs);
    $plats = formaterPlats($requete->fetchAll());

    repondre(200, [
        'filtres' => $_GET,
        'nombre'  => count($plats),
        'plats'   => $plats,
    ]);
}
