-- =========================================================
-- L'AVENUE · migration « v3 » (menus validés, Fizz, Formule L'Avenue)
-- Ce qui change dans la base :
--   - plats.type       : plat, accompagnement, dessert ou boisson (sert à la Formule L'Avenue) ;
--   - plats.fait_maison : 1 = fait maison ;
--   - commandes.remise : la remise de la Formule L'Avenue (2,00 ou 0) ;
--   - restos : Spot (au lieu de SPOT), catégories à jour, et le nouveau bar Fizz (id 6).
-- À lancer UNE SEULE FOIS, AVANT d'importer donnees.sql :
--   serveur : sudo mariadb lavenue < migration-v3.sql
--   MAMP    : phpMyAdmin, base lavenue, onglet SQL
-- Une base neuve n'en a pas besoin : schema.sql contient déjà tout.
-- Les anciens plats ont type = 'plat' en attendant donnees.sql, qui met chaque ligne à jour.
-- Les anciennes commandes ont remise = 0 : leur total ne change pas.
-- =========================================================

USE lavenue;

-- 1. Le type et le « fait maison » de chaque plat
ALTER TABLE plats
    ADD COLUMN type ENUM('plat', 'accompagnement', 'dessert', 'boisson') NOT NULL DEFAULT 'plat' AFTER rubrique,
    ADD COLUMN fait_maison TINYINT(1) NOT NULL DEFAULT 0 AFTER produit_local;

-- 2. La remise de la Formule L'Avenue sur chaque commande
ALTER TABLE commandes
    ADD COLUMN remise DECIMAL(5,2) NOT NULL DEFAULT 0 AFTER total;

-- 3. Les stands : noms et catégories à jour, et Fizz
--    (les jetons des tablettes ne changent pas ; pour Fizz : php outils/creer-jeton.php 6)
INSERT INTO restos (id, numero, nom, categorie, attente_min) VALUES
    (1, 'N°1', 'Yoru',      'Asie de nuit',   12),
    (2, 'N°2', 'Braises',   'Burgers',         8),
    (3, 'N°3', 'L''Escale', 'Cuisine votée',  10),
    (4, 'N°4', 'Spot',      'Sport',           6),
    (5, 'N°5', 'Fika',      'Café & desserts', 3),
    (6, 'Bar', 'Fizz',      'Bar central',     3)
ON DUPLICATE KEY UPDATE numero = VALUES(numero), nom = VALUES(nom), categorie = VALUES(categorie), attente_min = VALUES(attente_min);

-- 4. Vérification : les 3 nouvelles colonnes et les 6 stands
SHOW COLUMNS FROM plats;
SHOW COLUMNS FROM commandes;
SELECT id, numero, nom, categorie, attente_min FROM restos ORDER BY id;
