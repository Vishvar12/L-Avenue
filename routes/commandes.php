<?php
// =========================================================
// L'AVENUE · routes des commandes
//   POST /api/orders          : passer une commande (publique, sans compte : RGPD)
//   GET  /api/orders/{code}   : suivre sa commande (le téléphone interroge toutes les X secondes)
// =========================================================

// Limites de bon sens (évitent les commandes absurdes ou malveillantes)
const TABLE_MAX    = 100;   // numéros de table de 1 à 100
const QUANTITE_MAX = 20;    // 20 fois le même plat au maximum
const LIGNES_MAX   = 30;    // 30 lignes au maximum dans un panier

// Click & collect (commande à emporter) : créneaux de 15 minutes, le jour même
const RETRAIT_DELAI_MIN  = 20;        // au plus tôt 20 minutes après la commande (le temps de préparer)
const RETRAIT_PREMIER    = '11:30';   // ouverture
const RETRAIT_DERNIER    = '23:45';   // dernier créneau avant la fermeture à minuit
const FUSEAU             = 'Europe/Paris';

// Les 4 statuts, dans l'ordre, avec leur libellé pour l'affichage
const STATUTS = [
    'recue'          => 'Reçue',
    'en_preparation' => 'En préparation',
    'prete'          => 'Prête',
    'servie'         => 'Servie',
];

// Formule L'Avenue : une fois par commande, 2,00 € de remise
const FORMULE_NOM          = 'Formule L\'Avenue';
const FORMULE_REMISE_CENTS = 200;

// « Le Classique » + « Halloumi » -> « Le Classique – Halloumi »
function nomComplet($nom, $version)
{
    if ($version === '') {
        return $nom;
    }
    return $nom . ' – ' . $version;
}

// Vérifie la partie « retrait » d'une commande à emporter.
// Attendu : { "prenom": "Karim", "heure": "12:30" }
// Renvoie [ prénom nettoyé, date et heure complètes "2026-12-18 12:30:00" ], ou s'arrête avec une erreur 400.
function verifierRetrait($retrait)
{
    if (!is_array($retrait)) {
        erreur(400, 'retrait doit être un objet, ex. "retrait": { "prenom": "Karim", "heure": "12:30" }');
    }

    // 1. Le prénom (appelé au comptoir) : 1 à 40 caractères. Rien d'autre : ni téléphone, ni e-mail.
    if (!isset($retrait['prenom']) || !is_string($retrait['prenom'])) {
        erreur(400, 'retrait.prenom est obligatoire (le prénom appelé au comptoir)');
    }
    $prenom = trim($retrait['prenom']);
    if (mb_strlen($prenom) < 1 || mb_strlen($prenom) > 40) {
        erreur(400, 'retrait.prenom doit faire entre 1 et 40 caractères');
    }

    // 2. L'heure : un créneau de 15 minutes, au format HH:MM (00, 15, 30 ou 45)
    if (!isset($retrait['heure']) || !is_string($retrait['heure'])
        || !preg_match('#^([01][0-9]|2[0-3]):(00|15|30|45)$#', $retrait['heure'])) {
        erreur(400, 'retrait.heure doit être un créneau de 15 minutes, ex. "12:30" ou "12:45"');
    }
    if ($retrait['heure'] < RETRAIT_PREMIER || $retrait['heure'] > RETRAIT_DERNIER) {
        erreur(400, 'Créneaux possibles : de ' . RETRAIT_PREMIER . ' à ' . RETRAIT_DERNIER);
    }

    // 3. Le créneau est aujourd'hui, et au moins 20 minutes après maintenant.
    //    C'est l'heure du SERVEUR qui compte, pas celle du téléphone (qui peut être fausse).
    $fuseau = new DateTimeZone(FUSEAU);
    $creneau = new DateTime('today ' . $retrait['heure'], $fuseau);
    $auPlusTot = new DateTime('now', $fuseau);
    $auPlusTot->modify('+' . RETRAIT_DELAI_MIN . ' minutes');
    if ($creneau < $auPlusTot) {
        erreur(400, 'Ce créneau est trop proche : choisis une heure après ' . $auPlusTot->format('H:i'));
    }

    return [$prenom, $creneau->format('Y-m-d H:i:s')];
}

// Règle de la Formule L'Avenue : la commande contient au moins UN PLAT d'un stand A
// ET au moins un dessert ou une boisson d'un stand B, différent de A.
// $standsPlats et $standsComplements sont des listes de numéros de stand. Renvoie la remise en centimes (0 ou 200).
function remiseFormule($standsPlats, $standsComplements)
{
    foreach ($standsPlats as $standA) {
        foreach ($standsComplements as $standB) {
            if ($standA !== $standB) {
                return FORMULE_REMISE_CENTS;
            }
        }
    }
    return 0;
}

// Le nom de la formule appliquée, ou null s'il n'y a pas de remise
function nomFormule($remise)
{
    if ($remise > 0) {
        return FORMULE_NOM;
    }
    return null;
}

// Les plats d'une sous-commande (utilisée par le suivi client ET par la tablette du stand)
function lignesDeSousCommande($pdo, $sousCommandeId)
{
    $requete = $pdo->prepare('SELECT l.plat_id, p.nom, p.version, l.quantite, l.prix_unitaire
        FROM lignes_commande l JOIN plats p ON p.id = l.plat_id
        WHERE l.sous_commande_id = ?
        ORDER BY l.id');
    $requete->execute([$sousCommandeId]);

    $lignes = [];
    foreach ($requete->fetchAll() as $l) {
        $lignes[] = [
            'plat_id'       => (int) $l['plat_id'],
            'nom'           => nomComplet($l['nom'], $l['version']),
            'quantite'      => (int) $l['quantite'],
            'prix_unitaire' => (float) $l['prix_unitaire'],
        ];
    }
    return $lignes;
}

// POST /api/orders
// Corps attendu : { "table": 24, "lignes": [ { "plat_id": 130, "quantite": 2 }, ... ] }
function passerCommande()
{
    // ---------- 1. Lire le JSON envoyé par le client ----------
    $donnees = lireJson();
    if ($donnees === null) {
        erreur(400, 'Corps de la requête absent ou JSON invalide');
    }

    // ---------- 2. À table OU à emporter (click & collect) ----------
    $mode = 'table';
    $table = null;
    $prenomRetrait = null;
    $heureRetrait = null;

    if (isset($donnees['retrait'])) {
        // Commande à emporter : pas de table, un prénom et un créneau
        if (isset($donnees['table'])) {
            erreur(400, 'Choisis "table" (sur place) OU "retrait" (à emporter), pas les deux');
        }
        $mode = 'retrait';
        $retrait = verifierRetrait($donnees['retrait']);
        $prenomRetrait = $retrait[0];
        $heureRetrait = $retrait[1];
    } else {
        // Commande à table (comme avant) : le numéro vient du QR code de la table
        if (!isset($donnees['table']) || !is_int($donnees['table'])) {
            erreur(400, 'table est obligatoire et doit être un nombre entier, ex. "table": 24 (ou "retrait" pour emporter)');
        }
        $table = $donnees['table'];
        if ($table < 1 || $table > TABLE_MAX) {
            erreur(400, 'table doit être comprise entre 1 et ' . TABLE_MAX);
        }
    }

    // ---------- 3. Vérifier la liste des lignes ----------
    if (!isset($donnees['lignes']) || !is_array($donnees['lignes']) || count($donnees['lignes']) === 0) {
        erreur(400, 'lignes est obligatoire et doit être une liste non vide de plats');
    }
    if (count($donnees['lignes']) > LIGNES_MAX) {
        erreur(400, 'Pas plus de ' . LIGNES_MAX . ' lignes par commande');
    }

    // ---------- 4. Vérifier chaque plat et le ranger dans le ticket de son stand ----------
    $pdo = connexion();
    $requetePlat = $pdo->prepare('SELECT p.id, p.resto_id, r.nom AS stand, p.nom, p.version, p.prix, p.type, p.disponible
        FROM plats p JOIN restos r ON r.id = p.resto_id
        WHERE p.id = ?');

    $parStand = [];        // un « ticket » par stand : [ id du stand => [ 'stand' => nom, 'lignes' => [...] ] ]
    $totalCentimes = 0;    // on compte en centimes (entiers) : pas d'erreur d'arrondi sur l'argent
    $position = 0;         // numéro de la ligne, pour des messages d'erreur clairs
    $standsPlats = [];         // stands qui fournissent au moins un plat (pour la Formule L'Avenue)
    $standsComplements = [];   // stands qui fournissent au moins un dessert ou une boisson

    foreach ($donnees['lignes'] as $ligne) {
        $position++;

        if (!is_array($ligne) || !isset($ligne['plat_id']) || !is_int($ligne['plat_id'])) {
            erreur(400, 'Ligne ' . $position . ' : plat_id est obligatoire et doit être un nombre entier');
        }
        if (!isset($ligne['quantite']) || !is_int($ligne['quantite'])
            || $ligne['quantite'] < 1 || $ligne['quantite'] > QUANTITE_MAX) {
            erreur(400, 'Ligne ' . $position . ' : quantite doit être un entier entre 1 et ' . QUANTITE_MAX);
        }

        // Le plat existe-t-il, et est-il disponible ?
        $requetePlat->execute([$ligne['plat_id']]);
        $plat = $requetePlat->fetch();
        if ($plat === false) {
            erreur(400, 'Ligne ' . $position . ' : le plat ' . $ligne['plat_id'] . ' n\'existe pas');
        }
        $nom = nomComplet($plat['nom'], $plat['version']);
        if ($plat['disponible'] != 1) {
            erreur(400, 'Ligne ' . $position . ' : « ' . $nom . ' » est en rupture');
        }

        // Le prix vient de la BASE, jamais du client (sinon il pourrait payer 0,01 €)
        $prixCentimes = (int) round($plat['prix'] * 100);
        $totalCentimes = $totalCentimes + $prixCentimes * $ligne['quantite'];

        // On range la ligne dans le ticket de son stand (créé s'il n'existe pas encore)
        $standId = (int) $plat['resto_id'];
        if ($plat['type'] === 'plat') {
            $standsPlats[] = $standId;
        } elseif ($plat['type'] === 'dessert' || $plat['type'] === 'boisson') {
            $standsComplements[] = $standId;
        }
        if (!isset($parStand[$standId])) {
            $parStand[$standId] = ['stand' => $plat['stand'], 'lignes' => []];
        }
        $parStand[$standId]['lignes'][] = [
            'plat_id'       => (int) $plat['id'],
            'nom'           => $nom,
            'quantite'      => $ligne['quantite'],
            'prix_unitaire' => $prixCentimes / 100,
        ];
    }

    // ---------- 5. Paiement simulé ----------
    // Un vrai site appellerait ici la banque (ex. Stripe). Pour le projet, le paiement est toujours accepté.
    // Formule L'Avenue : la remise est calculée ICI, jamais par le client
    $remiseCentimes = remiseFormule($standsPlats, $standsComplements);
    $remise = $remiseCentimes / 100;
    $total = ($totalCentimes - $remiseCentimes) / 100;

    // ---------- 6. Enregistrer : commande + sous-commandes + lignes ----------
    // Code de suivi : 32 caractères aléatoires, impossibles à deviner.
    // Il remplace un compte client : celui qui a le code peut suivre SA commande, et rien d'autre.
    $codeSuivi = bin2hex(random_bytes(16));

    try {
        // Transaction : tout est enregistré, ou rien (jamais une commande à moitié enregistrée)
        $pdo->beginTransaction();

        // Si le client est connecté à son compte (facultatif), la commande va dans son historique.
        // Sans compte, client_id reste NULL.
        $clientId = clientConnecte();

        $requete = $pdo->prepare('INSERT INTO commandes (code_suivi, mode, numero_table, prenom_retrait, heure_retrait, total, remise, paiement, client_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $requete->execute([$codeSuivi, $mode, $table, $prenomRetrait, $heureRetrait, $total, $remise, 'simule', $clientId]);
        $commandeId = (int) $pdo->lastInsertId();

        $requeteSousCommande = $pdo->prepare('INSERT INTO sous_commandes (commande_id, resto_id) VALUES (?, ?)');
        $requeteLigne = $pdo->prepare('INSERT INTO lignes_commande (sous_commande_id, plat_id, quantite, prix_unitaire) VALUES (?, ?, ?, ?)');

        $sousCommandes = [];
        foreach ($parStand as $standId => $ticket) {
            // Une sous-commande par stand : chaque stand ne recevra que SES plats
            $requeteSousCommande->execute([$commandeId, $standId]);
            $sousCommandeId = (int) $pdo->lastInsertId();

            foreach ($ticket['lignes'] as $l) {
                $requeteLigne->execute([$sousCommandeId, $l['plat_id'], $l['quantite'], $l['prix_unitaire']]);
            }

            $sousCommandes[] = [
                'id'       => $sousCommandeId,
                'stand_id' => $standId,
                'stand'    => $ticket['stand'],
                'statut'   => 'recue',
                'libelle'  => STATUTS['recue'],
                'lignes'   => $ticket['lignes'],
            ];
        }

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();   // on annule tout ce qui a été écrit depuis beginTransaction()
        erreur(500, 'La commande n\'a pas pu être enregistrée');
    }

    // 201 Created : une nouvelle ressource (la commande) a été créée
    repondre(201, [
        'message'        => 'Paiement accepté (simulé). Commande envoyée à ' . count($sousCommandes) . ' stand(s).',
        'commande_id'    => $commandeId,
        'code_suivi'     => $codeSuivi,
        'suivi'          => '/api/orders/' . $codeSuivi,
        'mode'           => $mode,
        'table'          => $table,
        'retrait'        => formaterRetrait($prenomRetrait, $heureRetrait),
        'remise'         => $remise,
        'formule'        => nomFormule($remiseCentimes),
        'total'          => $total,
        'paiement'       => 'simule',
        'sous_commandes' => $sousCommandes,
    ]);
}

// Le numéro de table en nombre, ou null pour une commande à emporter
function numeroTable($valeur)
{
    if ($valeur === null) {
        return null;
    }
    return (int) $valeur;
}

// La partie « retrait » des réponses : null pour une commande à table
function formaterRetrait($prenom, $heure)
{
    if ($heure === null) {
        return null;
    }
    return [
        'prenom' => $prenom,
        'heure'  => substr($heure, 11, 5),   // "2026-12-18 12:30:00" -> "12:30"
    ];
}

// GET /api/orders/{code_suivi} : l'état de la commande, stand par stand.
// Le téléphone du client appelle cette route toutes les X secondes (polling) :
// le serveur ne peut pas contacter le téléphone lui-même (règles du pare-feu).
function suivreCommande($codeSuivi)
{
    $pdo = connexion();

    // 1. La commande
    $requete = $pdo->prepare('SELECT id, mode, numero_table, prenom_retrait, heure_retrait, total, remise, paiement, cree_le
        FROM commandes WHERE code_suivi = ?');
    $requete->execute([$codeSuivi]);
    $commande = $requete->fetch();
    if ($commande === false) {
        erreur(404, 'Commande introuvable');
    }

    // 2. Ses sous-commandes (une par stand)
    $requete = $pdo->prepare('SELECT sc.id, sc.resto_id, r.nom AS stand, sc.statut, sc.maj_le
        FROM sous_commandes sc JOIN restos r ON r.id = sc.resto_id
        WHERE sc.commande_id = ?
        ORDER BY sc.resto_id');
    $requete->execute([$commande['id']]);
    $lignesSousCommandes = $requete->fetchAll();

    // 3. Les plats de chaque sous-commande
    $sousCommandes = [];
    $nombrePretes = 0;
    foreach ($lignesSousCommandes as $sc) {
        $lignes = lignesDeSousCommande($pdo, $sc['id']);

        // « prête » = c'est le moment d'alerter le client
        $estPrete = ($sc['statut'] === 'prete');
        if ($estPrete) {
            $nombrePretes++;
        }

        $sousCommandes[] = [
            'id'       => (int) $sc['id'],
            'stand_id' => (int) $sc['resto_id'],
            'stand'    => $sc['stand'],
            'statut'   => $sc['statut'],
            'libelle'  => STATUTS[$sc['statut']],
            'prete'    => $estPrete,
            'maj_le'   => $sc['maj_le'],
            'lignes'   => $lignes,
        ];
    }

    repondre(200, [
        'commande_id'    => (int) $commande['id'],
        'mode'           => $commande['mode'],
        'table'          => numeroTable($commande['numero_table']),
        'retrait'        => formaterRetrait($commande['prenom_retrait'], $commande['heure_retrait']),
        'remise'         => (float) $commande['remise'],
        'formule'        => nomFormule((float) $commande['remise']),
        'total'          => (float) $commande['total'],
        'paiement'       => $commande['paiement'],
        'cree_le'        => $commande['cree_le'],
        'nombre_pretes'  => $nombrePretes,
        'sous_commandes' => $sousCommandes,
    ]);
}

// PATCH /api/orders/{id}/status : le stand fait avancer SON ticket dans la commande {id}.
// En-tête : Authorization: Bearer <jeton du stand>    Corps : { "statut": "en_preparation" }
// Règle : on avance d'une seule étape à la fois  recue -> en_preparation -> prete -> servie
function changerStatut($commandeId)
{
    // 1. Qui appelle ? Le jeton donne le stand (sinon 401)
    $standId = standAuthentifie();

    // 2. Le nouveau statut demandé est-il un statut connu ?
    $donnees = lireJson();
    if ($donnees === null || !isset($donnees['statut']) || !is_string($donnees['statut'])) {
        erreur(400, 'Corps attendu : { "statut": "en_preparation" }');
    }
    $nouveau = $donnees['statut'];
    if (!isset(STATUTS[$nouveau])) {
        erreur(400, 'statut invalide. Valeurs possibles : recue, en_preparation, prete, servie');
    }

    // 3. Le ticket de CE stand dans cette commande (un stand ne peut pas toucher au ticket d'un autre)
    $pdo = connexion();
    $requete = $pdo->prepare('SELECT id, statut FROM sous_commandes WHERE commande_id = ? AND resto_id = ?');
    $requete->execute([$commandeId, $standId]);
    $sousCommande = $requete->fetch();
    if ($sousCommande === false) {
        erreur(404, 'Aucun ticket pour votre stand dans la commande ' . $commandeId);
    }

    // 4. On n'avance que d'une étape : la position du nouveau statut = position de l'actuel + 1
    $ordre = array_keys(STATUTS);                               // ['recue', 'en_preparation', 'prete', 'servie']
    $positionActuelle = array_search($sousCommande['statut'], $ordre);
    $positionNouvelle = array_search($nouveau, $ordre);
    if ($positionNouvelle !== $positionActuelle + 1) {
        erreur(400, 'Passage impossible de « ' . $sousCommande['statut'] . ' » à « ' . $nouveau
            . ' ». Les statuts avancent d\'une étape : recue → en_preparation → prete → servie');
    }

    // 5. Enregistrer (maj_le se met à jour tout seul : ON UPDATE CURRENT_TIMESTAMP)
    $requete = $pdo->prepare('UPDATE sous_commandes SET statut = ? WHERE id = ?');
    $requete->execute([$nouveau, $sousCommande['id']]);

    // 6. « prête » déclenche l'alerte client : le téléphone la verra à son prochain appel de suivi
    $alerte = ($nouveau === 'prete');

    repondre(200, [
        'commande_id'      => $commandeId,
        'sous_commande_id' => (int) $sousCommande['id'],
        'stand_id'         => $standId,
        'ancien_statut'    => $sousCommande['statut'],
        'statut'           => $nouveau,
        'libelle'          => STATUTS[$nouveau],
        'alerte_client'    => $alerte,
    ]);
}

// ---------------------------------------------------------
// GET /api/ready : le grand écran de la salle (route publique)
// Il affiche les numéros « en préparation » et « prêts » du jour.
// Côté client, une commande « reçue » est déjà en cours : elle va dans « en préparation »
// (sinon le client ne voit pas son numéro tant que le stand n'a pas cliqué).
// Minimisation des données : SEULEMENT le numéro et le stand,
// jamais le prénom, la table ni les plats.
// ---------------------------------------------------------
function ecranSalle()
{
    $pdo = connexion();

    // Une seule requête : les tickets du jour qui ne sont pas encore servis (reçus, en préparation, prêts).
    // CURDATE() = aujourd'hui à 0 h : les vieux tickets oubliés n'apparaissent pas.
    // Les plus récents d'abord (maj_le = heure du dernier changement de statut).
    $requete = $pdo->prepare("SELECT sc.commande_id, sc.statut, r.id AS stand_id, r.nom AS stand
        FROM sous_commandes sc
        JOIN restos r ON r.id = sc.resto_id
        JOIN commandes c ON c.id = sc.commande_id
        WHERE sc.statut IN ('recue', 'en_preparation', 'prete')
          AND c.cree_le >= CURDATE()
        ORDER BY sc.maj_le DESC
        LIMIT 60");
    $requete->execute();
    $lignes = $requete->fetchAll();

    // On range chaque ticket dans la bonne liste
    $enPreparation = [];
    $pretes = [];
    foreach ($lignes as $ligne) {
        $ticket = [
            'numero'   => (int) $ligne['commande_id'],
            'stand_id' => (int) $ligne['stand_id'],
            'stand'    => $ligne['stand'],
        ];
        if ($ligne['statut'] === 'prete') {
            $pretes[] = $ticket;
        } else {
            $enPreparation[] = $ticket;
        }
    }

    repondre(200, [
        'en_preparation' => $enPreparation,
        'pretes'         => $pretes,
    ]);
}
