<?php
// =========================================================
// L'AVENUE · routes des stands
// =========================================================

// GET /api/stands : la liste des stands (route publique)
function listerStands()
{
    $pdo = connexion();

    // Pas de donnée venant du client ici : query() suffit (pas besoin de prepare)
    $requete = $pdo->query('SELECT id, numero, nom, categorie, attente_min FROM restos ORDER BY id');
    $stands = $requete->fetchAll();

    repondre(200, [
        'nombre' => count($stands),
        'stands' => $stands,
    ]);
}

// GET /api/stands/{id}/orders : les tickets à préparer d'un stand (route privée, jeton Bearer).
// La tablette du stand appelle cette route toutes les X secondes (polling).
// Par défaut : les tickets pas encore servis. Filtre facultatif : ?statut=prete
function commandesDuStand($id)
{
    // 1. Qui appelle ? (401 si pas de jeton valide)
    $standId = standAuthentifie();

    // 2. Le jeton du stand 2 ne permet de lire que les commandes du stand 2
    //    401 = on ne sait pas qui vous êtes ; 403 = on sait qui vous êtes, mais c'est interdit
    if ($standId !== $id) {
        erreur(403, 'Ce jeton ne donne accès qu\'aux commandes du stand ' . $standId);
    }

    // 3. Les conditions de la requête
    $conditions = ['sc.resto_id = ?'];
    $valeurs = [$id];
    if (isset($_GET['statut'])) {
        if (!isset(STATUTS[$_GET['statut']])) {
            erreur(400, 'statut invalide. Valeurs possibles : recue, en_preparation, prete, servie');
        }
        $conditions[] = 'sc.statut = ?';
        $valeurs[] = $_GET['statut'];
    } else {
        $conditions[] = "sc.statut <> 'servie'";
    }

    // 4. Les plus urgentes d'abord : l'heure de retrait pour une commande à emporter,
    //    sinon l'heure de la commande (premier arrivé, premier servi).
    //    COALESCE(a, b) = a s'il n'est pas vide, sinon b.
    $pdo = connexion();
    // LEFT JOIN clients : on garde aussi les commandes SANS compte (client_id vide → prénom NULL).
    // RGPD (minimisation) : le stand reçoit seulement le PRÉNOM, pour appeler le client.
    // Jamais l'e-mail : le stand n'en a pas besoin pour préparer un plat.
    $requete = $pdo->prepare('SELECT sc.id, sc.commande_id, c.mode, c.numero_table, c.prenom_retrait, c.heure_retrait,
            sc.statut, c.cree_le, sc.maj_le, cl.prenom AS prenom_client
        FROM sous_commandes sc
        JOIN commandes c ON c.id = sc.commande_id
        LEFT JOIN clients cl ON cl.id = c.client_id
        WHERE ' . implode(' AND ', $conditions) . '
        ORDER BY COALESCE(c.heure_retrait, c.cree_le), sc.id');
    $requete->execute($valeurs);

    $tickets = [];
    foreach ($requete->fetchAll() as $sc) {
        $tickets[] = [
            'sous_commande_id' => (int) $sc['id'],
            'commande_id'      => (int) $sc['commande_id'],
            'mode'             => $sc['mode'],                    // 'table' ou 'retrait' (click & collect)
            'table'            => numeroTable($sc['numero_table']),   // null pour une commande à emporter
            'retrait'          => formaterRetrait($sc['prenom_retrait'], $sc['heure_retrait']),
            'prenom_client'    => $sc['prenom_client'],   // null si commande sans compte (ou compte supprimé)
            'statut'           => $sc['statut'],
            'libelle'          => STATUTS[$sc['statut']],
            'cree_le'          => $sc['cree_le'],
            'maj_le'           => $sc['maj_le'],
            'lignes'           => lignesDeSousCommande($pdo, $sc['id']),
        ];
    }

    repondre(200, [
        'stand_id' => $id,
        'nombre'   => count($tickets),
        'tickets'  => $tickets,
    ]);
}
