-- =========================================================
-- L'AVENUE · données des menus (une ligne = une version d'un plat)
-- Source : menus v3 validée par le groupe (menus.js du site : noms, versions, prix,
--          kcal, protéines, allergènes PAR VERSION, sans gluten, fait maison, régime).
-- Local (MAMP)  : importer APRÈS schema.sql (ou migration-v3.sql) dans phpMyAdmin
-- Serveur       : sudo mariadb lavenue < donnees.sql
--
-- Identifiants : le chiffre des centaines = le numéro du stand
--   101-199 Yoru · 201-299 Braises · 301-399 L'Escale · 401-499 Spot · 501-599 Fika · 601-699 Fizz
-- Relançable : ON DUPLICATE KEY UPDATE met à jour toutes les colonnes au lieu de créer un doublon.
-- On ne supprime jamais un plat (des commandes y font référence) : un plat qui n'est plus
-- sur la carte passe à disponible = 0.
--
-- Les sauces incluses de Braises (sans prix) ne sont pas des produits commandables : absentes ici.
-- produit_local : repris tel quel de l'ancienne base (0 pour les nouveaux plats).
-- Le Double Halloumi (205) reste en rupture (disponible = 0) : il sert à tester l'erreur 400.
--
-- type : plat, accompagnement, dessert ou boisson (sert à la Formule L'Avenue : −2 €).
-- Allergènes (liste UE) : gluten, crustaces, oeuf, poisson, arachide, soja,
--   lait, fruits_a_coque, celeri, moutarde, sesame, sulfites, lupin, mollusques
-- =========================================================

USE lavenue;

-- ---------------------------------------------------------
-- N°1 YORU · Asie de nuit : 6 pays + Indonésie, plats en 3 versions, petites assiettes
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, type, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, fait_maison, disponible) VALUES
(101, 1, 'Japon', 'plat', 'Ramen tonkotsu', 'Chashu de porc', 'Bouillon 12 h, nouilles, œuf mariné', 12.50, 'viande', 720, 38, 'gluten,oeuf,soja,sesame', 0, 0, 1, 1),
(102, 1, 'Japon', 'plat', 'Ramen tonkotsu', 'Œuf & champignons', 'Bouillon 12 h, nouilles, œuf mariné', 12.50, 'veggie', 620, 24, 'gluten,oeuf,soja,sesame', 0, 0, 1, 1),
(103, 1, 'Japon', 'plat', 'Ramen tonkotsu', 'Miso-sésame & tofu', 'Bouillon 12 h, nouilles, œuf mariné', 12.50, 'vegan', 590, 24, 'gluten,soja,sesame', 0, 0, 1, 1),
(104, 1, 'Japon', 'plat', 'Karaage don', 'Poulet', 'Riz, chou, mayo au yuzu', 11.90, 'viande', 760, 40, 'gluten,oeuf,soja', 0, 0, 0, 1),
(105, 1, 'Japon', 'plat', 'Karaage don', 'Tamago', 'Riz, chou, mayo au yuzu', 11.90, 'veggie', 640, 22, 'gluten,oeuf,soja', 0, 0, 0, 1),
(106, 1, 'Japon', 'plat', 'Karaage don', 'Tofu karaage', 'Riz, chou, mayo au yuzu', 11.90, 'vegan', 620, 24, 'gluten,soja', 0, 0, 0, 1),
(107, 1, 'Chine', 'plat', 'Bao ×3', 'Porc laqué', 'Pain vapeur, pickles, cacahuètes', 10.90, 'viande', 620, 30, 'gluten,arachide,soja', 0, 0, 0, 1),
(108, 1, 'Chine', 'plat', 'Bao ×3', 'Œuf & shiitake', 'Pain vapeur, pickles, cacahuètes', 10.90, 'veggie', 540, 20, 'gluten,oeuf,arachide,soja', 0, 0, 0, 1),
(109, 1, 'Chine', 'plat', 'Bao ×3', 'Tofu hoisin', 'Pain vapeur, pickles, cacahuètes', 10.90, 'vegan', 520, 20, 'gluten,arachide,soja', 0, 0, 0, 1),
(110, 1, 'Chine', 'plat', 'Nouilles dan dan', 'Porc haché', 'Sésame, piment du Sichuan, pak choï', 11.50, 'viande', 690, 32, 'gluten,oeuf,soja,sesame', 0, 0, 0, 1),
(111, 1, 'Chine', 'plat', 'Nouilles dan dan', 'Œuf mollet', 'Sésame, piment du Sichuan, pak choï', 11.50, 'veggie', 620, 22, 'gluten,oeuf,soja,sesame', 0, 0, 0, 1),
(112, 1, 'Chine', 'plat', 'Nouilles dan dan', 'Tofu émietté', 'Sésame, piment du Sichuan, pak choï', 11.50, 'vegan', 600, 24, 'gluten,soja,sesame', 0, 0, 0, 1),
(113, 1, 'Corée', 'plat', 'Bibimbap', 'Bœuf bulgogi', 'Riz, légumes sautés, gochujang', 11.90, 'viande', 650, 35, 'gluten,oeuf,soja,sesame', 0, 0, 0, 1),
(114, 1, 'Corée', 'plat', 'Bibimbap', 'Œuf mollet', 'Riz, légumes sautés, gochujang', 11.90, 'veggie', 560, 22, 'gluten,oeuf,soja,sesame', 0, 0, 0, 1),
(115, 1, 'Corée', 'plat', 'Bibimbap', 'Tofu grillé', 'Riz, légumes sautés, gochujang', 11.90, 'vegan', 540, 24, 'gluten,soja,sesame', 0, 0, 0, 1),
(116, 1, 'Corée', 'plat', 'Fried chicken & riz', 'Poulet', 'Croustillant, sauce yangnyeom, radis mariné', 12.50, 'viande', 780, 42, 'gluten,soja,sesame', 0, 0, 0, 0),
(117, 1, 'Corée', 'plat', 'Fried chicken & riz', 'Pleurotes & œuf', 'Croustillant, sauce yangnyeom, radis mariné', 12.50, 'veggie', 640, 18, 'gluten,soja,sesame,oeuf', 0, 0, 0, 0),
(118, 1, 'Corée', 'plat', 'Fried chicken & riz', 'Chou-fleur', 'Croustillant, sauce yangnyeom, radis mariné', 12.50, 'vegan', 590, 14, 'gluten,soja,sesame', 0, 0, 0, 0),
(119, 1, 'Thaïlande', 'plat', 'Pad thaï', 'Poulet', 'Nouilles de riz, tamarin', 11.50, 'viande', 690, 38, 'oeuf,poisson,arachide,soja', 1, 0, 0, 1),
(120, 1, 'Thaïlande', 'plat', 'Pad thaï', 'Œuf', 'Nouilles de riz, tamarin', 11.50, 'veggie', 620, 22, 'oeuf,arachide,soja', 1, 0, 0, 1),
(121, 1, 'Thaïlande', 'plat', 'Pad thaï', 'Tofu', 'Nouilles de riz, tamarin', 11.50, 'vegan', 600, 22, 'arachide,soja', 1, 0, 0, 1),
(122, 1, 'Thaïlande', 'plat', 'Curry vert & riz', 'Poulet', 'Coco, basilic thaï, aubergine', 11.90, 'viande', 680, 34, 'crustaces,poisson', 1, 0, 0, 1),
(123, 1, 'Thaïlande', 'plat', 'Curry vert & riz', 'Œuf & légumes', 'Coco, basilic thaï, aubergine', 11.90, 'veggie', 590, 16, 'oeuf,soja', 1, 0, 0, 1),
(124, 1, 'Thaïlande', 'plat', 'Curry vert & riz', 'Tofu & aubergine', 'Coco, basilic thaï, aubergine', 11.90, 'vegan', 570, 18, 'soja', 1, 0, 0, 1),
(125, 1, 'Vietnam', 'plat', 'Bò bún', 'Bœuf citronnelle', 'Vermicelles, herbes, nuoc-mâm', 11.50, 'viande', 560, 32, 'poisson', 1, 0, 0, 1),
(126, 1, 'Vietnam', 'plat', 'Bò bún', 'Œuf', 'Vermicelles, herbes, nuoc-mâm', 11.50, 'veggie', 500, 20, 'oeuf,soja', 1, 0, 0, 1),
(127, 1, 'Vietnam', 'plat', 'Bò bún', 'Tofu citronnelle', 'Vermicelles, herbes, nuoc-mâm', 11.50, 'vegan', 480, 20, 'soja', 1, 0, 0, 1),
(128, 1, 'Vietnam', 'plat', 'Bánh mì', 'Porc grillé', 'Baguette, pickles, coriandre', 8.90, 'viande', 540, 28, 'gluten,oeuf,soja', 0, 0, 0, 1),
(129, 1, 'Vietnam', 'plat', 'Bánh mì', 'Omelette', 'Baguette, pickles, coriandre', 8.90, 'veggie', 470, 20, 'gluten,oeuf,soja', 0, 0, 0, 1),
(130, 1, 'Vietnam', 'plat', 'Bánh mì', 'Tofu mariné', 'Baguette, pickles, coriandre', 8.90, 'vegan', 450, 18, 'gluten,soja', 0, 0, 0, 1),
(131, 1, 'Indonésie', 'plat', 'Nasi goreng', 'Poulet', 'Riz sauté, kecap manis, kerupuk', 11.50, 'viande', 710, 38, 'gluten,crustaces,oeuf,soja', 0, 0, 0, 1),
(132, 1, 'Indonésie', 'plat', 'Nasi goreng', 'Œuf au plat', 'Riz sauté, kecap manis, kerupuk', 11.50, 'veggie', 640, 22, 'gluten,oeuf,soja', 0, 0, 0, 1),
(133, 1, 'Indonésie', 'plat', 'Nasi goreng', 'Tempeh', 'Riz sauté, kecap manis, kerupuk', 11.50, 'vegan', 620, 28, 'gluten,soja', 0, 0, 0, 1),
(134, 1, 'Indonésie', 'plat', 'Satay ×4 & riz', 'Poulet', 'Sauce cacahuète, concombre', 11.90, 'viande', 650, 42, 'arachide,soja', 0, 0, 0, 1),
(135, 1, 'Indonésie', 'plat', 'Satay ×4 & riz', 'Tofu & œuf', 'Sauce cacahuète, concombre', 11.90, 'veggie', 590, 28, 'oeuf,arachide,soja', 0, 0, 0, 1),
(136, 1, 'Indonésie', 'plat', 'Satay ×4 & riz', 'Tempeh', 'Sauce cacahuète, concombre', 11.90, 'vegan', 600, 30, 'arachide,soja', 0, 0, 0, 1),
(137, 1, 'Petites assiettes', 'accompagnement', 'Gyoza ×5', 'Viande', '', 4.50, 'viande', 280, 16, 'gluten,soja,sesame', 0, 0, 1, 1),
(138, 1, 'Petites assiettes', 'accompagnement', 'Gyoza ×5', 'Vegan', '', 4.50, 'vegan', 230, 7, 'gluten,soja,sesame', 0, 0, 1, 1),
(139, 1, 'Petites assiettes', 'accompagnement', 'Edamame', '', '', 3.50, 'vegan', 190, 17, 'soja', 1, 0, 0, 1),
(140, 1, 'Petites assiettes', 'accompagnement', 'Kimchi maison', '', '', 2.50, 'vegan', 40, 2, '', 1, 0, 1, 1),
(141, 1, 'Petites assiettes', 'accompagnement', 'Soupe miso', '', '', 2.50, 'vegan', 60, 4, 'soja', 0, 0, 0, 1),
(142, 1, 'Corée', 'plat', 'Japchae', '', 'Nouilles de patate douce, légumes, sésame', 11.50, 'vegan', 540, 18, 'soja,sesame', 1, 0, 0, 1)
ON DUPLICATE KEY UPDATE resto_id = VALUES(resto_id), rubrique = VALUES(rubrique), type = VALUES(type), nom = VALUES(nom), version = VALUES(version), description = VALUES(description), prix = VALUES(prix), regime = VALUES(regime), kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes), sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), fait_maison = VALUES(fait_maison), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°2 BRAISES · burgers, bowls et à-côtés
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, type, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, fait_maison, disponible) VALUES
(201, 2, 'Burgers · bowls', 'plat', 'Le Classique', 'Bœuf', 'Un smash, cheddar, pickles, oignons, sauce Braise.', 10.90, 'viande', 620, 34, 'gluten,oeuf,lait,moutarde', 0, 1, 1, 1),
(202, 2, 'Burgers · bowls', 'plat', 'Le Classique', 'Halloumi', 'Un smash, cheddar, pickles, oignons, sauce Braise.', 10.90, 'veggie', 640, 28, 'gluten,oeuf,lait,moutarde', 0, 0, 1, 1),
(203, 2, 'Burgers · bowls', 'plat', 'Le Classique', 'Pois chiches-betterave', 'Un smash, cheddar, pickles, oignons, sauce Braise.', 10.90, 'vegan', 540, 18, 'gluten,moutarde', 0, 0, 1, 1),
(204, 2, 'Burgers · bowls', 'plat', 'Le Double', 'Bœuf', 'Deux smashs, double cheddar. Pour les grosses faims.', 13.90, 'viande', 850, 52, 'gluten,oeuf,lait,moutarde', 0, 1, 1, 1),
(205, 2, 'Burgers · bowls', 'plat', 'Le Double', 'Halloumi', 'Deux smashs, double cheddar. Pour les grosses faims.', 13.90, 'veggie', 880, 40, 'gluten,oeuf,lait,moutarde', 0, 0, 1, 0),
(206, 2, 'Burgers · bowls', 'plat', 'Le Double', 'Double végétal', 'Deux smashs, double cheddar. Pour les grosses faims.', 13.90, 'vegan', 720, 26, 'gluten,moutarde', 0, 0, 1, 1),
(207, 2, 'Burgers · bowls', 'plat', 'Le Bowl', 'Bœuf', 'Sans pain : smash coupé sur salade, riz et pickles.', 10.90, 'viande', 480, 34, 'lait,moutarde', 1, 1, 1, 1),
(208, 2, 'Burgers · bowls', 'plat', 'Le Bowl', 'Halloumi', 'Sans pain : smash coupé sur salade, riz et pickles.', 10.90, 'veggie', 500, 26, 'lait,moutarde', 1, 0, 1, 1),
(209, 2, 'Burgers · bowls', 'plat', 'Le Bowl', 'Pois chiches-betterave', 'Sans pain : smash coupé sur salade, riz et pickles.', 10.90, 'vegan', 420, 16, 'moutarde', 1, 0, 1, 1),
(210, 2, 'À côté', 'accompagnement', 'Frites de patate douce', '', '', 3.90, 'vegan', 290, 3, '', 1, 0, 1, 1),
(211, 2, 'À côté', 'accompagnement', 'Coleslaw croquant', '', '', 2.90, 'veggie', 150, 2, 'oeuf,moutarde', 1, 1, 1, 1),
(212, 2, 'À côté', 'accompagnement', 'Maïs grillé, huile fumée', '', '', 3.50, 'vegan', 180, 5, '', 1, 0, 0, 1)
ON DUPLICATE KEY UPDATE resto_id = VALUES(resto_id), rubrique = VALUES(rubrique), type = VALUES(type), nom = VALUES(nom), version = VALUES(version), description = VALUES(description), prix = VALUES(prix), regime = VALUES(regime), kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes), sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), fait_maison = VALUES(fait_maison), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°3 L'ESCALE · cuisine votée (ce mois-ci : Mexique)
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, type, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, fait_maison, disponible) VALUES
(301, 3, 'Plats principaux', 'plat', 'Burrito bowl', 'Poulet tinga', 'Riz, haricots noirs, pico de gallo, avocat, salsa verde', 11.90, 'viande', 690, 40, 'lait', 1, 0, 0, 1),
(302, 3, 'Plats principaux', 'plat', 'Burrito bowl', 'Haricots & feta', 'Riz, haricots noirs, pico de gallo, avocat, salsa verde', 11.90, 'veggie', 640, 26, 'lait', 1, 0, 0, 1),
(303, 3, 'Plats principaux', 'plat', 'Burrito bowl', 'Jacquier chipotle', 'Riz, haricots noirs, pico de gallo, avocat, salsa verde', 11.90, 'vegan', 590, 18, '', 1, 0, 0, 1),
(304, 3, 'Plats principaux', 'plat', 'Tacos de maíz ×3', 'Poulet tinga', 'Tortillas de maïs, oignon, coriandre, citron vert', 10.90, 'viande', 560, 32, '', 1, 0, 0, 0),
(305, 3, 'Plats principaux', 'plat', 'Tacos de maíz ×3', 'Haricots & feta', 'Tortillas de maïs, oignon, coriandre, citron vert', 10.90, 'veggie', 520, 20, 'lait', 1, 0, 0, 0),
(306, 3, 'Plats principaux', 'plat', 'Tacos de maíz ×3', 'Jacquier chipotle', 'Tortillas de maïs, oignon, coriandre, citron vert', 10.90, 'vegan', 490, 14, '', 1, 0, 0, 0),
(307, 3, 'Escales gourmandes', 'accompagnement', 'Elote (maïs grillé)', '', '', 3.50, 'veggie', 220, 7, 'oeuf,lait', 1, 0, 0, 1),
(308, 3, 'Escales gourmandes', 'accompagnement', 'Guacamole & chips', '', '', 3.90, 'vegan', 320, 5, '', 1, 0, 1, 1),
(309, 3, 'Escales gourmandes', 'boisson', 'Agua fresca hibiscus', '', '', 2.90, 'vegan', 90, 0, '', 1, 0, 1, 1),
(310, 3, 'Plats principaux', 'plat', 'Tacos de hongos ×3', '', 'Champignons al pastor, ananas, coriandre', 10.90, 'vegan', 480, 14, '', 1, 0, 0, 1)
ON DUPLICATE KEY UPDATE resto_id = VALUES(resto_id), rubrique = VALUES(rubrique), type = VALUES(type), nom = VALUES(nom), version = VALUES(version), description = VALUES(description), prix = VALUES(prix), regime = VALUES(regime), kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes), sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), fait_maison = VALUES(fait_maison), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°4 SPOT · bowls, shakes, en-cas
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, type, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, fait_maison, disponible) VALUES
(401, 4, 'Bowls', 'plat', 'Bulk', 'Poulet grillé', 'Riz complet, patate douce, avocat', 12.90, 'viande', 820, 55, 'lait', 0, 0, 0, 1),
(402, 4, 'Bowls', 'plat', 'Bulk', 'Œufs & skyr', 'Riz complet, patate douce, avocat', 12.90, 'veggie', 760, 42, 'oeuf,lait', 0, 0, 0, 1),
(403, 4, 'Bowls', 'plat', 'Bulk', 'Seitan', 'Riz complet, patate douce, avocat', 12.90, 'vegan', 740, 48, 'gluten', 0, 0, 0, 1),
(404, 4, 'Bowls', 'plat', 'Balance', 'Poulet grillé', 'Quinoa, brocolis, edamame', 11.90, 'viande', 480, 42, 'soja', 1, 0, 0, 1),
(405, 4, 'Bowls', 'plat', 'Balance', 'Œufs & feta', 'Quinoa, brocolis, edamame', 11.90, 'veggie', 440, 30, 'oeuf,soja,lait', 1, 0, 0, 1),
(406, 4, 'Bowls', 'plat', 'Balance', 'Tempeh', 'Quinoa, brocolis, edamame', 11.90, 'vegan', 450, 30, 'soja', 1, 0, 0, 1),
(407, 4, 'Bowls', 'plat', 'Recovery', 'Bœuf grillé', 'Patate douce, épinards, graines', 11.90, 'viande', 640, 40, 'sesame', 1, 0, 0, 1),
(408, 4, 'Bowls', 'plat', 'Recovery', 'Halloumi', 'Patate douce, épinards, graines', 11.90, 'veggie', 620, 28, 'lait,sesame', 1, 0, 0, 1),
(409, 4, 'Bowls', 'plat', 'Recovery', 'Tofu fumé', 'Patate douce, épinards, graines', 11.90, 'vegan', 560, 28, 'soja,sesame', 1, 0, 0, 1),
(410, 4, 'Shakes 400 ml', 'boisson', 'Whey choco', '', '', 4.90, 'veggie', 220, 30, 'lait', 1, 0, 0, 1),
(411, 4, 'Shakes 400 ml', 'boisson', 'Whey vanille-banane', '', '', 4.90, 'veggie', 260, 28, 'lait', 1, 0, 0, 1),
(412, 4, 'Shakes 400 ml', 'boisson', 'Pois-riz fruits rouges', '', '', 4.90, 'vegan', 200, 24, '', 1, 0, 0, 1),
(413, 4, 'Shakes 400 ml', 'boisson', 'Pois-riz cacahuète', '', '', 4.90, 'vegan', 290, 27, 'arachide', 1, 0, 0, 1),
(414, 4, 'En-cas', 'accompagnement', 'Skyr, granola & fruits', '', '', 3.90, 'veggie', 250, 20, 'gluten,lait,fruits_a_coque', 0, 0, 0, 1),
(415, 4, 'En-cas', 'accompagnement', 'Barre protéinée maison', '', '', 2.90, 'veggie', 210, 15, 'fruits_a_coque', 0, 0, 1, 1),
(416, 4, 'En-cas', 'accompagnement', 'Œufs durs ×2', '', '', 1.90, 'veggie', 150, 12, 'oeuf', 1, 0, 0, 1)
ON DUPLICATE KEY UPDATE resto_id = VALUES(resto_id), rubrique = VALUES(rubrique), type = VALUES(type), nom = VALUES(nom), version = VALUES(version), description = VALUES(description), prix = VALUES(prix), regime = VALUES(regime), kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes), sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), fait_maison = VALUES(fait_maison), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°5 FIKA · café & desserts
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, type, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, fait_maison, disponible) VALUES
(501, 5, 'Kaffe', 'boisson', 'Espresso', '', '', 1.80, 'vegan', 2, 0, '', 1, 0, 0, 1),
(502, 5, 'Kaffe', 'boisson', 'Latte', 'Lait', '', 3.50, 'veggie', 130, 8, 'lait', 0, 0, 0, 1),
(503, 5, 'Kaffe', 'boisson', 'Latte', 'Avoine', '', 3.50, 'vegan', 120, 2, 'gluten', 0, 0, 0, 1),
(504, 5, 'Kaffe', 'boisson', 'Cappuccino', 'Lait', '', 3.20, 'veggie', 90, 5, 'lait', 0, 0, 0, 1),
(505, 5, 'Kaffe', 'boisson', 'Cappuccino', 'Avoine', '', 3.20, 'vegan', 85, 1, 'gluten', 0, 0, 0, 1),
(506, 5, 'Kaffe', 'boisson', 'Matcha latte', 'Lait', '', 4.20, 'veggie', 150, 7, 'lait', 0, 0, 0, 1),
(507, 5, 'Kaffe', 'boisson', 'Matcha latte', 'Avoine', '', 4.20, 'vegan', 140, 2, 'gluten', 0, 0, 0, 1),
(508, 5, 'Kaffe', 'boisson', 'Chocolat chaud', 'Lait', '', 3.80, 'veggie', 220, 8, 'lait', 0, 0, 0, 1),
(509, 5, 'Kaffe', 'boisson', 'Chocolat chaud', 'Avoine', '', 3.80, 'vegan', 200, 3, 'gluten', 0, 0, 0, 1),
(510, 5, 'Bullar', 'dessert', 'Le Roulé à la cannelle', '', '', 3.20, 'veggie', 320, 6, 'gluten,oeuf,lait', 0, 0, 1, 1),
(511, 5, 'Bullar', 'dessert', 'Semlor brioche à la crème', '', '', 3.90, 'veggie', 440, 9, 'gluten,oeuf,lait,fruits_a_coque', 0, 0, 1, 1),
(512, 5, 'Bullar', 'dessert', 'Brioche à la cardamome', '', '', 3.20, 'veggie', 300, 5, 'gluten', 0, 0, 1, 1),
(513, 5, 'Något sött', 'dessert', 'Cookie choco-noisette', '', '', 2.90, 'veggie', 380, 5, 'gluten,oeuf,lait,fruits_a_coque', 0, 0, 1, 1),
(514, 5, 'Något sött', 'dessert', 'Banana bread', '', '', 3.20, 'veggie', 290, 5, 'gluten', 0, 0, 1, 1),
(515, 5, 'Något sött', 'dessert', 'Bowl açaí & granola', '', '', 5.50, 'veggie', 340, 6, 'gluten,fruits_a_coque', 0, 0, 0, 1),
(516, 5, 'Något sött', 'dessert', 'Fromage blanc, granola, fruits', '', '', 4.20, 'veggie', 260, 16, 'gluten,lait,fruits_a_coque', 0, 0, 0, 1),
(517, 5, 'Något sött', 'dessert', 'Gaufre & fruits frais', '', '', 3.90, 'veggie', 330, 7, 'gluten,oeuf,lait', 0, 0, 1, 1),
(518, 5, 'Kaffe', 'boisson', 'Latte', 'Soja', '', 3.50, 'vegan', 110, 7, 'soja', 0, 0, 0, 1),
(519, 5, 'Kaffe', 'boisson', 'Cappuccino', 'Soja', '', 3.20, 'vegan', 75, 4, 'soja', 0, 0, 0, 1),
(520, 5, 'Kaffe', 'boisson', 'Matcha latte', 'Soja', '', 4.20, 'vegan', 130, 6, 'soja', 0, 0, 0, 1),
(521, 5, 'Kaffe', 'boisson', 'Chocolat chaud', 'Soja', '', 3.80, 'vegan', 190, 7, 'soja', 0, 0, 0, 1)
ON DUPLICATE KEY UPDATE resto_id = VALUES(resto_id), rubrique = VALUES(rubrique), type = VALUES(type), nom = VALUES(nom), version = VALUES(version), description = VALUES(description), prix = VALUES(prix), regime = VALUES(regime), kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes), sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), fait_maison = VALUES(fait_maison), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°6 FIZZ · bar central (sans alcool, bubble tea)
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, type, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, fait_maison, disponible) VALUES
(601, 6, 'Sans alcool', 'boisson', 'Citronnade gingembre', '', '', 3.50, 'vegan', 90, 0, '', 1, 0, 1, 1),
(602, 6, 'Sans alcool', 'boisson', 'Virgin mojito', '', '', 4.90, 'vegan', 110, 0, '', 1, 0, 0, 1),
(603, 6, 'Sans alcool', 'boisson', 'Spritz sans alcool', '', '', 5.50, 'vegan', 95, 0, 'sulfites', 1, 0, 0, 1),
(604, 6, 'Bubble tea', 'boisson', 'Thé noir au lait', 'Lait', '', 4.90, 'veggie', 320, 5, 'lait', 1, 0, 0, 1),
(605, 6, 'Bubble tea', 'boisson', 'Thé noir au lait', 'Soja', '', 4.90, 'vegan', 290, 5, 'soja', 1, 0, 0, 1),
(606, 6, 'Bubble tea', 'boisson', 'Matcha', 'Lait', '', 5.20, 'veggie', 280, 6, 'lait', 1, 0, 0, 1),
(607, 6, 'Bubble tea', 'boisson', 'Matcha', 'Soja', '', 5.20, 'vegan', 250, 6, 'soja', 1, 0, 0, 1),
(608, 6, 'Bubble tea', 'boisson', 'Mangue-passion', '', '', 4.90, 'vegan', 210, 0, '', 1, 0, 0, 1)
ON DUPLICATE KEY UPDATE resto_id = VALUES(resto_id), rubrique = VALUES(rubrique), type = VALUES(type), nom = VALUES(nom), version = VALUES(version), description = VALUES(description), prix = VALUES(prix), regime = VALUES(regime), kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes), sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), fait_maison = VALUES(fait_maison), disponible = VALUES(disponible);
