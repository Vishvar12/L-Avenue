-- =========================================================
-- L'AVENUE · migration « click & collect » (commande à emporter)
-- Une commande est maintenant :
--   - soit « table »   : numéro de table de 1 à 100 (comme avant) ;
--   - soit « retrait » : pas de table, un prénom à appeler et une heure de retrait.
-- À lancer UNE SEULE FOIS :
--   serveur : sudo mariadb lavenue < migration-click-collect.sql
--   MAMP    : phpMyAdmin, base lavenue, onglet SQL
-- Les commandes déjà enregistrées deviennent automatiquement mode = 'table'.
-- =========================================================

-- 1. Le mode de la commande (par défaut « table » : rien ne change pour les anciennes commandes)
ALTER TABLE commandes
    ADD COLUMN mode ENUM('table', 'retrait') NOT NULL DEFAULT 'table' AFTER code_suivi;

-- 2. Le numéro de table peut être vide (commande à emporter)
ALTER TABLE commandes
    MODIFY numero_table TINYINT UNSIGNED NULL;

-- 3. Le prénom à appeler au comptoir et l'heure de retrait choisie
--    (prénom seulement : pas de téléphone ni d'e-mail, minimisation RGPD)
ALTER TABLE commandes
    ADD COLUMN prenom_retrait VARCHAR(40) NULL AFTER numero_table,
    ADD COLUMN heure_retrait DATETIME NULL AFTER prenom_retrait;

-- 4. La règle de cohérence remplace l'ancienne (table entre 1 et 100)
--    « table »   : une table, pas d'heure de retrait ;
--    « retrait » : pas de table, une heure de retrait.
--    Le prénom n'est pas forcé ici : on pourra l'effacer plus tard (anonymisation) sans casser la règle.
ALTER TABLE commandes DROP CONSTRAINT chk_commandes_table;
ALTER TABLE commandes ADD CONSTRAINT chk_commandes_mode CHECK (
    (mode = 'table'   AND numero_table BETWEEN 1 AND 100 AND heure_retrait IS NULL)
 OR (mode = 'retrait' AND numero_table IS NULL AND heure_retrait IS NOT NULL)
);

-- 5. Vérification : doit afficher les nouvelles colonnes
SHOW COLUMNS FROM commandes;
