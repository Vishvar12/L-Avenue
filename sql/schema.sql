-- =========================================================
-- L'AVENUE · schéma de la base de l'API
-- Local (MAMP)  : importer ce fichier dans phpMyAdmin
-- Serveur       : sudo mariadb < schema.sql
-- Le fichier peut être relancé sans erreur (IF NOT EXISTS).
-- Aucun mot de passe dans ce fichier.
-- =========================================================

CREATE DATABASE IF NOT EXISTS lavenue CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lavenue;

-- ---------------------------------------------------------
-- 1. Les stands : 5 stands + le bar Fizz (table déjà créée sur le serveur par init.sql)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS restos (
    id          TINYINT UNSIGNED PRIMARY KEY,
    numero      VARCHAR(4)  NOT NULL,
    nom         VARCHAR(40) NOT NULL,
    categorie   VARCHAR(40) NOT NULL,
    attente_min TINYINT UNSIGNED NOT NULL
) ENGINE=InnoDB;

INSERT INTO restos (id, numero, nom, categorie, attente_min) VALUES
    (1, 'N°1', 'Yoru',      'Asie de nuit',  12),
    (2, 'N°2', 'Braises',   'Burgers',        8),
    (3, 'N°3', 'L''Escale', 'Cuisine votée', 10),
    (4, 'N°4', 'Spot',      'Sport',          6),
    (5, 'N°5', 'Fika',      'Café & desserts', 3),
    (6, 'Bar', 'Fizz',      'Bar central',    3)
ON DUPLICATE KEY UPDATE numero = VALUES(numero), nom = VALUES(nom), categorie = VALUES(categorie), attente_min = VALUES(attente_min);

-- ---------------------------------------------------------
-- 2. Les plats : UNE LIGNE PAR VERSION
--    ex. « Le Classique » existe en 3 lignes : Bœuf / Halloumi / Pois chiches
--    Les 3 versions ont le même prix : c'est notre argument « le veggie, jamais plus cher ».
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS plats (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    resto_id    TINYINT UNSIGNED NOT NULL,
    rubrique    VARCHAR(40)  NOT NULL,              -- ex. 'Japon', 'À côté', 'Kaffe'
    type        ENUM('plat', 'accompagnement', 'dessert', 'boisson') NOT NULL DEFAULT 'plat',  -- sert à la Formule L'Avenue (−2 €)
    nom         VARCHAR(60)  NOT NULL,              -- ex. 'Le Classique'
    version     VARCHAR(60)  NOT NULL DEFAULT '',   -- ex. 'Halloumi' (vide si une seule version)
    description VARCHAR(160) NOT NULL DEFAULT '',
    prix        DECIMAL(5,2) NOT NULL,              -- DECIMAL et pas FLOAT : pas d'erreur d'arrondi sur l'argent
    regime      ENUM('viande', 'veggie', 'vegan') NOT NULL,  -- la légende commune ■ ○ △
    kcal        SMALLINT UNSIGNED NOT NULL,
    proteines   TINYINT UNSIGNED NOT NULL,          -- en grammes
    allergenes  VARCHAR(120) NOT NULL DEFAULT '',   -- liste séparée par des virgules : 'gluten,lait,oeuf'
    sans_gluten TINYINT(1) NOT NULL DEFAULT 0,      -- 1 = oui, 0 = non
    produit_local TINYINT(1) NOT NULL DEFAULT 0,      -- 1 = produit du 77
    fait_maison TINYINT(1) NOT NULL DEFAULT 0,      -- 1 = fait maison
    disponible  TINYINT(1) NOT NULL DEFAULT 1,      -- 0 = rupture (on ne supprime jamais un plat)
    CONSTRAINT fk_plats_resto FOREIGN KEY (resto_id) REFERENCES restos(id),
    CONSTRAINT chk_plats_prix CHECK (prix > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- 3. Les clients : compte FACULTATIF (bonus RGPD)
--    Minimisation : e-mail, prénom, mot de passe haché. Rien d'autre.
--    Droit à l'effacement : on vide email/prenom/mot_de_passe (UPDATE) et anonymise = 1.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS clients (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email           VARCHAR(120) NULL UNIQUE,       -- NULL une fois le compte anonymisé
    prenom          VARCHAR(40)  NULL,
    mot_de_passe    VARCHAR(255) NULL,              -- résultat de password_hash(), jamais en clair
    consentement_le DATETIME NOT NULL,              -- preuve du consentement (date et heure)
    anonymise       TINYINT(1) NOT NULL DEFAULT 0,
    cree_le         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- 4. Les commandes : UN panier, UN paiement (simulé), UNE table
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS commandes (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code_suivi   CHAR(32) NOT NULL UNIQUE,          -- code aléatoire pour suivre sa commande sans compte
    mode         ENUM('table', 'retrait') NOT NULL DEFAULT 'table',   -- à table OU à emporter (click & collect)
    numero_table TINYINT UNSIGNED NULL,             -- NULL pour une commande à emporter
    prenom_retrait VARCHAR(40) NULL,                -- prénom appelé au comptoir (à emporter)
    heure_retrait  DATETIME NULL,                   -- créneau de retrait choisi (à emporter)
    total        DECIMAL(7,2) NOT NULL,             -- somme des lignes − remise
    remise       DECIMAL(5,2) NOT NULL DEFAULT 0,   -- Formule L'Avenue : 2,00 si la règle est remplie, sinon 0
    paiement     VARCHAR(20) NOT NULL DEFAULT 'simule',
    client_id    INT UNSIGNED NULL,                 -- NULL = commande sans compte
    cree_le      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_commandes_client FOREIGN KEY (client_id) REFERENCES clients(id),
    CONSTRAINT chk_commandes_mode CHECK (
        (mode = 'table'   AND numero_table BETWEEN 1 AND 100 AND heure_retrait IS NULL)
     OR (mode = 'retrait' AND numero_table IS NULL AND heure_retrait IS NOT NULL))
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- 5. Les sous-commandes : une par stand dans une commande
--    Chaque stand ne voit que SES sous-commandes.
--    Statuts : recue -> en_preparation -> prete -> servie
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS sous_commandes (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    commande_id INT UNSIGNED NOT NULL,
    resto_id    TINYINT UNSIGNED NOT NULL,
    statut      ENUM('recue', 'en_preparation', 'prete', 'servie') NOT NULL DEFAULT 'recue',
    maj_le      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_sc_commande FOREIGN KEY (commande_id) REFERENCES commandes(id),
    CONSTRAINT fk_sc_resto    FOREIGN KEY (resto_id)    REFERENCES restos(id),
    CONSTRAINT uq_sc_commande_resto UNIQUE (commande_id, resto_id)  -- un seul ticket par stand et par commande
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- 6. Les lignes : les plats d'une sous-commande
--    On recopie le prix au moment de la commande : si le prix change demain,
--    l'ancienne commande garde le prix réellement payé.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS lignes_commande (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sous_commande_id INT UNSIGNED NOT NULL,
    plat_id          INT UNSIGNED NOT NULL,
    quantite         TINYINT UNSIGNED NOT NULL,
    prix_unitaire    DECIMAL(5,2) NOT NULL,
    CONSTRAINT fk_lignes_sc   FOREIGN KEY (sous_commande_id) REFERENCES sous_commandes(id),
    CONSTRAINT fk_lignes_plat FOREIGN KEY (plat_id)          REFERENCES plats(id),
    CONSTRAINT chk_lignes_qte CHECK (quantite BETWEEN 1 AND 20)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- 7. Les jetons des stands (Authorization: Bearer ...)
--    On stocke seulement l'empreinte SHA-256 du jeton, jamais le jeton lui-même :
--    si la base fuite, les jetons ne sont pas utilisables.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS jetons_stands (
    resto_id   TINYINT UNSIGNED PRIMARY KEY,        -- un jeton par stand
    jeton_hash CHAR(64) NOT NULL UNIQUE,
    cree_le    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_jetons_resto FOREIGN KEY (resto_id) REFERENCES restos(id)
) ENGINE=InnoDB;
