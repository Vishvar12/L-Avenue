-- =========================================================
-- L'AVENUE · données des menus (une ligne = une version d'un plat)
-- Source : les menus des 5 stands (Yoru.png, Braises, L'Escale, SPOT, Fika)
-- Local (MAMP)  : importer APRÈS schema.sql dans phpMyAdmin
-- Serveur       : sudo mariadb lavenue < donnees.sql
--
-- Identifiants : le chiffre des centaines = le numéro du stand
--   101-199 Yoru · 201-299 Braises · 301-399 L'Escale · 401-499 SPOT · 501-599 Fika
-- Relançable : ON DUPLICATE KEY UPDATE met à jour au lieu de créer un doublon.
--
-- ⚠️ À VALIDER PAR ROMAIN (ne figure pas sur les menus) :
--   allergenes, sans_gluten, produit_local → déduits des ingrédients.
--   Prix des Semlor absent du menu → 3,50 provisoire.
-- Pas encore dans la base : Bar Fizz (menu pas fini) et les formules
--   (Yoru 15,90 · Braises 14,90 · Fika 5,90) qui dépendent du bar.
--
-- Allergènes (liste UE) : gluten, crustaces, oeuf, poisson, arachide, soja,
--   lait, fruits_a_coque, celeri, moutarde, sesame, sulfites, lupin, mollusques
-- =========================================================

USE lavenue;

-- ---------------------------------------------------------
-- N°1 YORU · 6 pays, 12 plats, 3 versions + petites assiettes
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, disponible) VALUES
-- Japon
(101, 1, 'Japon', 'Ramen tonkotsu', 'Chashu de porc',       'Bouillon 12 h, nouilles fraîches, œuf mariné, nori', 12.50, 'viande', 720, 38, 'gluten,oeuf,soja,sesame', 0, 0, 1),
(102, 1, 'Japon', 'Ramen tonkotsu', 'Œuf & champignons',    'Bouillon 12 h, nouilles fraîches, œuf mariné, nori', 12.50, 'veggie', 620, 24, 'gluten,oeuf,soja',        0, 0, 1),
(103, 1, 'Japon', 'Ramen tonkotsu', 'Miso-sésame & tofu',   'Bouillon 12 h, nouilles fraîches, nori',             12.50, 'vegan',  590, 24, 'gluten,soja,sesame',      0, 0, 1),
(104, 1, 'Japon', 'Karaage don',    'Poulet',               'Riz, friture croustillante, chou, mayo au yuzu',     11.90, 'viande', 760, 40, 'gluten,oeuf,soja',        0, 0, 1),
(105, 1, 'Japon', 'Karaage don',    'Tamago',               'Riz, friture croustillante, chou, mayo au yuzu',     11.90, 'veggie', 640, 22, 'gluten,oeuf,soja',        0, 0, 1),
(106, 1, 'Japon', 'Karaage don',    'Tofu karaage',         'Riz, friture croustillante, chou, mayo vegan au yuzu', 11.90, 'vegan', 620, 24, 'gluten,soja',          0, 0, 1),
-- Chine
(107, 1, 'Chine', 'Bao ×3',           'Porc laqué',         'Pain vapeur, pickles, cacahuètes, coriandre',        10.90, 'viande', 620, 30, 'gluten,arachide,soja',      0, 0, 1),
(108, 1, 'Chine', 'Bao ×3',           'Œuf & shiitake',     'Pain vapeur, pickles, cacahuètes, coriandre',        10.90, 'veggie', 540, 20, 'gluten,arachide,soja,oeuf', 0, 0, 1),
(109, 1, 'Chine', 'Bao ×3',           'Tofu hoisin',        'Pain vapeur, pickles, cacahuètes, coriandre',        10.90, 'vegan',  520, 20, 'gluten,arachide,soja',      0, 0, 1),
(110, 1, 'Chine', 'Nouilles dan dan', 'Porc haché',         'Sauce sésame, piment du Sichuan, pak choï',          11.50, 'viande', 690, 32, 'gluten,sesame,soja',        0, 0, 1),
(111, 1, 'Chine', 'Nouilles dan dan', 'Œuf mollet',         'Sauce sésame, piment du Sichuan, pak choï',          11.50, 'veggie', 620, 22, 'gluten,sesame,soja,oeuf',   0, 0, 1),
(112, 1, 'Chine', 'Nouilles dan dan', 'Tofu émietté',       'Sauce sésame, piment du Sichuan, pak choï',          11.50, 'vegan',  600, 24, 'gluten,sesame,soja',        0, 0, 1),
-- Corée
(113, 1, 'Corée', 'Bibimbap',           'Bœuf bulgogi',     'Riz, légumes sautés, kimchi, gochujang',             11.90, 'viande', 650, 35, 'gluten,soja,sesame',      0, 0, 1),
(114, 1, 'Corée', 'Bibimbap',           'Œuf mollet',       'Riz, légumes sautés, kimchi, gochujang',             11.90, 'veggie', 560, 22, 'gluten,soja,sesame,oeuf', 0, 0, 1),
(115, 1, 'Corée', 'Bibimbap',           'Tofu grillé',      'Riz, légumes sautés, kimchi, gochujang',             11.90, 'vegan',  540, 24, 'gluten,soja,sesame',      0, 0, 1),
(116, 1, 'Corée', 'Fried chicken & riz', 'Poulet',          'Croustillant, sauce yangnyeom, radis mariné',        12.50, 'viande', 780, 42, 'gluten,soja,sesame',      0, 0, 1),
(117, 1, 'Corée', 'Fried chicken & riz', 'Pleurotes & œuf', 'Croustillant, sauce yangnyeom, radis mariné',        12.50, 'veggie', 640, 18, 'gluten,soja,sesame,oeuf', 0, 0, 1),
(118, 1, 'Corée', 'Fried chicken & riz', 'Chou-fleur',      'Croustillant, sauce yangnyeom, radis mariné',        12.50, 'vegan',  590, 14, 'gluten,soja,sesame',      0, 0, 1),
-- Thaïlande
(119, 1, 'Thaïlande', 'Pad thaï',        'Poulet',          'Nouilles de riz, tamarin, cacahuètes, citron vert',  11.50, 'viande', 690, 38, 'arachide,oeuf,poisson,soja', 1, 0, 1),
(120, 1, 'Thaïlande', 'Pad thaï',        'Œuf',             'Nouilles de riz, tamarin, cacahuètes, citron vert',  11.50, 'veggie', 620, 22, 'arachide,oeuf,soja',         1, 0, 1),
(121, 1, 'Thaïlande', 'Pad thaï',        'Tofu',            'Nouilles de riz, tamarin, cacahuètes, citron vert',  11.50, 'vegan',  600, 22, 'arachide,soja',              1, 0, 1),
(122, 1, 'Thaïlande', 'Curry vert & riz', 'Poulet',         'Lait de coco, basilic thaï, aubergine',              11.90, 'viande', 680, 34, 'poisson', 1, 0, 1),
(123, 1, 'Thaïlande', 'Curry vert & riz', 'Œuf & légumes',  'Lait de coco, basilic thaï, aubergine',              11.90, 'veggie', 590, 16, 'oeuf',    1, 0, 1),
(124, 1, 'Thaïlande', 'Curry vert & riz', 'Tofu & aubergine', 'Lait de coco, basilic thaï, aubergine',            11.90, 'vegan',  570, 18, 'soja',    1, 0, 1),
-- Vietnam
(125, 1, 'Vietnam', 'Bò bún',  'Bœuf citronnelle',  'Vermicelles, herbes fraîches, nem, nuoc-mâm',  11.50, 'viande', 560, 32, 'poisson,arachide', 1, 0, 1),
(126, 1, 'Vietnam', 'Bò bún',  'Œuf',               'Vermicelles, herbes fraîches, nem, nuoc-mâm',  11.50, 'veggie', 500, 20, 'oeuf,arachide',    1, 0, 1),
(127, 1, 'Vietnam', 'Bò bún',  'Tofu citronnelle',  'Vermicelles, herbes fraîches, nem, sauce vegan', 11.50, 'vegan', 480, 20, 'arachide,soja',   1, 0, 1),
(128, 1, 'Vietnam', 'Bánh mì', 'Porc grillé',       'Baguette croustillante, pickles, coriandre, piment', 8.90, 'viande', 540, 28, 'gluten,oeuf,soja', 0, 0, 1),
(129, 1, 'Vietnam', 'Bánh mì', 'Omelette',          'Baguette croustillante, pickles, coriandre, piment', 8.90, 'veggie', 470, 20, 'gluten,oeuf',      0, 0, 1),
(130, 1, 'Vietnam', 'Bánh mì', 'Tofu mariné',       'Baguette croustillante, pickles, coriandre, piment', 8.90, 'vegan',  450, 18, 'gluten,soja',      0, 0, 1),
-- Indonésie
(131, 1, 'Indonésie', 'Nasi goreng', 'Poulet',      'Riz sauté, kecap manis, œuf au plat, kroepoek', 11.50, 'viande', 710, 38, 'gluten,soja,oeuf,crustaces', 0, 0, 1),
(132, 1, 'Indonésie', 'Nasi goreng', 'Œuf au plat', 'Riz sauté, kecap manis, œuf au plat',           11.50, 'veggie', 640, 22, 'gluten,soja,oeuf',           0, 0, 1),
(133, 1, 'Indonésie', 'Nasi goreng', 'Tempeh',      'Riz sauté, kecap manis',                        11.50, 'vegan',  620, 28, 'gluten,soja',                0, 0, 1),
(134, 1, 'Indonésie', 'Satay ×4 & riz', 'Poulet',      'Brochettes grillées, sauce cacahuète, concombre', 11.90, 'viande', 650, 42, 'arachide,soja',      0, 0, 1),
(135, 1, 'Indonésie', 'Satay ×4 & riz', 'Tofu & œuf',  'Brochettes grillées, sauce cacahuète, concombre', 11.90, 'veggie', 590, 28, 'arachide,soja,oeuf', 0, 0, 1),
(136, 1, 'Indonésie', 'Satay ×4 & riz', 'Tempeh',      'Brochettes grillées, sauce cacahuète, concombre', 11.90, 'vegan',  600, 30, 'arachide,soja',      0, 0, 1),
-- Petites assiettes
(137, 1, 'Petites assiettes', 'Gyoza ×5',      'Poulet',  'Grillés d''un côté, fondants de l''autre', 4.50, 'viande', 280, 16, 'gluten,soja,sesame', 0, 0, 1),
(138, 1, 'Petites assiettes', 'Gyoza ×5',      'Légumes', 'Grillés d''un côté, fondants de l''autre', 4.50, 'vegan',  230,  7, 'gluten,soja,sesame', 0, 0, 1),
(139, 1, 'Petites assiettes', 'Edamame',       '',        'Sel et piment',                             3.50, 'vegan',  190, 17, 'soja', 1, 0, 1),
(140, 1, 'Petites assiettes', 'Kimchi maison', '',        'Chou fermenté, piment',                     2.50, 'vegan',   40,  2, '',     1, 0, 1),
(141, 1, 'Petites assiettes', 'Soupe miso',    '',        'Tofu, wakamé',                              2.50, 'vegan',   60,  4, 'soja', 0, 0, 1)
ON DUPLICATE KEY UPDATE nom = VALUES(nom), version = VALUES(version), prix = VALUES(prix), regime = VALUES(regime),
    kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes),
    sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°2 BRAISES · smash & grill
-- Le Double Halloumi est en rupture (disponible = 0) : sert à tester l'erreur 400.
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, disponible) VALUES
(201, 2, 'Burgers', 'Le Classique', 'Bœuf',                   'Un smash, cheddar, pickles, oignons, sauce Braise', 10.90, 'viande', 620, 34, 'gluten,lait,oeuf,moutarde', 0, 1, 1),
(202, 2, 'Burgers', 'Le Classique', 'Halloumi',               'Un smash, cheddar, pickles, oignons, sauce Braise', 10.90, 'veggie', 640, 28, 'gluten,lait,oeuf,moutarde', 0, 0, 1),
(203, 2, 'Burgers', 'Le Classique', 'Pois chiches-betterave', 'Pain vegan, pickles, oignons, sauce Braise',        10.90, 'vegan',  540, 18, 'gluten,moutarde',           0, 0, 1),
(204, 2, 'Burgers', 'Le Double',    'Bœuf',                   'Deux smashs, double cheddar. Pour les grosses faims', 13.90, 'viande', 850, 52, 'gluten,lait,oeuf,moutarde', 0, 1, 1),
(205, 2, 'Burgers', 'Le Double',    'Halloumi',               'Deux smashs, double cheddar. Pour les grosses faims', 13.90, 'veggie', 880, 40, 'gluten,lait,oeuf,moutarde', 0, 0, 0),
(206, 2, 'Burgers', 'Le Double',    'Double végétal',         'Deux galettes végétales. Pour les grosses faims',     13.90, 'vegan',  720, 26, 'gluten,moutarde',           0, 0, 1),
(207, 2, 'Burgers', 'Le Bowl',      'Bœuf',                   'Sans pain : smash coupé sur salade, riz et pickles', 10.90, 'viande', 480, 34, 'moutarde',      1, 1, 1),
(208, 2, 'Burgers', 'Le Bowl',      'Halloumi',               'Sans pain : smash coupé sur salade, riz et pickles', 10.90, 'veggie', 500, 26, 'lait,moutarde', 1, 0, 1),
(209, 2, 'Burgers', 'Le Bowl',      'Pois chiches-betterave', 'Sans pain : galette coupée sur salade, riz et pickles', 10.90, 'vegan', 420, 16, 'moutarde',    1, 0, 1),
(210, 2, 'À côté',  'Frites patate douce', '', 'Au four',                  3.90, 'vegan',  290, 3, '',             1, 0, 1),
(211, 2, 'À côté',  'Coleslaw croquant',   '', 'Chou, carotte, mayonnaise', 2.90, 'veggie', 150, 2, 'oeuf,moutarde', 1, 1, 1),
(212, 2, 'À côté',  'Maïs grillé',         '', 'Huile fumée',              3.50, 'vegan',  180, 5, '',             1, 0, 1)
ON DUPLICATE KEY UPDATE nom = VALUES(nom), version = VALUES(version), prix = VALUES(prix), regime = VALUES(regime),
    kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes),
    sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°3 L'ESCALE · ce mois-ci : Mexique (avril 2027)
-- Quand le pays change (le 1er du mois), on passe les anciens plats à disponible = 0.
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, disponible) VALUES
(301, 3, 'Plats principaux', 'Burrito bowl', 'Poulet tinga',      'Riz, haricots noirs, pico de gallo, avocat, salsa verde', 11.90, 'viande', 690, 40, '',     1, 0, 1),
(302, 3, 'Plats principaux', 'Burrito bowl', 'Haricots & feta',   'Riz, haricots noirs, pico de gallo, avocat, salsa verde', 11.90, 'veggie', 640, 26, 'lait', 1, 0, 1),
(303, 3, 'Plats principaux', 'Burrito bowl', 'Jacquier chipotle', 'Riz, haricots noirs, pico de gallo, avocat, salsa verde', 11.90, 'vegan',  590, 18, '',     1, 0, 1),
(304, 3, 'Plats principaux', 'Tacos de maíz ×3', 'Poulet tinga',      'Tortillas de maïs, oignon, coriandre, citron vert', 10.90, 'viande', 560, 32, '',     1, 0, 1),
(305, 3, 'Plats principaux', 'Tacos de maíz ×3', 'Haricots & feta',   'Tortillas de maïs, oignon, coriandre, citron vert', 10.90, 'veggie', 520, 20, 'lait', 1, 0, 1),
(306, 3, 'Plats principaux', 'Tacos de maíz ×3', 'Jacquier chipotle', 'Tortillas de maïs, oignon, coriandre, citron vert', 10.90, 'vegan',  490, 14, '',     1, 0, 1),
(307, 3, 'Escales gourmandes', 'Elote (maïs grillé)',  '', 'Maïs grillé, crème, fromage, piment', 3.50, 'veggie', 220, 7, 'lait,oeuf', 1, 0, 1),
(308, 3, 'Escales gourmandes', 'Guacamole & chips',    '', 'Chips de maïs',                       3.90, 'vegan',  320, 5, '',          1, 0, 1),
(309, 3, 'Escales gourmandes', 'Agua fresca hibiscus', '', 'Boisson fraîche à l''hibiscus',       2.90, 'vegan',   90, 0, '',          1, 0, 1)
ON DUPLICATE KEY UPDATE nom = VALUES(nom), version = VALUES(version), prix = VALUES(prix), regime = VALUES(regime),
    kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes),
    sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°4 SPOT · fuel, bowls, shakes (−10 % carte de salle : géré plus tard)
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, disponible) VALUES
(401, 4, 'Bowls', 'Bulk',     'Poulet grillé', 'Riz complet, patate douce, avocat', 12.90, 'viande', 820, 55, '',            1, 0, 1),
(402, 4, 'Bowls', 'Bulk',     'Œufs & skyr',   'Riz complet, patate douce, avocat', 12.90, 'veggie', 760, 42, 'oeuf,lait',   1, 0, 1),
(403, 4, 'Bowls', 'Bulk',     'Seitan',        'Riz complet, patate douce, avocat', 12.90, 'vegan',  740, 48, 'gluten,soja', 0, 0, 1),
(404, 4, 'Bowls', 'Lean',     'Poulet grillé', 'Quinoa, brocolis, edamame',         11.90, 'viande', 480, 42, 'soja',           1, 0, 1),
(405, 4, 'Bowls', 'Lean',     'Œufs & feta',   'Quinoa, brocolis, edamame',         11.90, 'veggie', 440, 30, 'soja,oeuf,lait', 1, 0, 1),
(406, 4, 'Bowls', 'Lean',     'Tempeh',        'Quinoa, brocolis, edamame',         11.90, 'vegan',  450, 30, 'soja',           1, 0, 1),
(407, 4, 'Bowls', 'Recovery', 'Bœuf grillé',   'Patate douce, épinards, graines',   11.90, 'viande', 640, 40, 'sesame',      1, 0, 1),
(408, 4, 'Bowls', 'Recovery', 'Halloumi',      'Patate douce, épinards, graines',   11.90, 'veggie', 620, 28, 'sesame,lait', 1, 0, 1),
(409, 4, 'Bowls', 'Recovery', 'Tofu fumé',     'Patate douce, épinards, graines',   11.90, 'vegan',  560, 28, 'sesame,soja', 1, 0, 1),
(410, 4, 'Shakes 400 ml', 'Shake', 'Whey choco',            '', 4.90, 'veggie', 220, 30, 'lait',     1, 0, 1),
(411, 4, 'Shakes 400 ml', 'Shake', 'Whey vanille-banane',   '', 4.90, 'veggie', 260, 28, 'lait',     1, 0, 1),
(412, 4, 'Shakes 400 ml', 'Shake', 'Pois-riz fruits rouges', '', 4.90, 'vegan', 200, 24, '',         1, 0, 1),
(413, 4, 'Shakes 400 ml', 'Shake', 'Pois-riz cacahuète',    '', 4.90, 'vegan',  290, 27, 'arachide', 1, 0, 1),
(414, 4, 'En-cas', 'Skyr, granola & fruits', '', '',          3.90, 'veggie', 250, 20, 'lait,gluten',         0, 0, 1),
(415, 4, 'En-cas', 'Barre protéinée maison', '', '',          2.90, 'vegan',  210, 15, 'fruits_a_coque,soja', 0, 0, 1),
(416, 4, 'En-cas', 'Œufs durs ×2',           '', '',          1.90, 'veggie', 150, 12, 'oeuf',                1, 0, 1)
ON DUPLICATE KEY UPDATE nom = VALUES(nom), version = VALUES(version), prix = VALUES(prix), regime = VALUES(regime),
    kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes),
    sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), disponible = VALUES(disponible);

-- ---------------------------------------------------------
-- N°5 FIKA · café & desserts, 100 % veggie (laits végétaux sans supplément)
-- ---------------------------------------------------------
INSERT INTO plats (id, resto_id, rubrique, nom, version, description, prix, regime, kcal, proteines, allergenes, sans_gluten, produit_local, disponible) VALUES
(501, 5, 'Kaffe', 'Espresso',        '',       '', 1.80, 'vegan',    2, 0, '',       1, 0, 1),
(502, 5, 'Kaffe', 'Latte',           'Lait',   '', 3.50, 'veggie', 130, 8, 'lait',   1, 0, 1),
(503, 5, 'Kaffe', 'Latte',           'Avoine', '', 3.50, 'vegan',  120, 2, 'gluten', 0, 0, 1),
(504, 5, 'Kaffe', 'Cappuccino',      'Lait',   '', 3.20, 'veggie',  90, 5, 'lait',   1, 0, 1),
(505, 5, 'Kaffe', 'Cappuccino',      'Avoine', '', 3.20, 'vegan',   85, 1, 'gluten', 0, 0, 1),
(506, 5, 'Kaffe', 'Matcha latte',    'Lait',   '', 4.20, 'veggie', 150, 7, 'lait',   1, 0, 1),
(507, 5, 'Kaffe', 'Matcha latte',    'Avoine', '', 4.20, 'vegan',  140, 2, 'gluten', 0, 0, 1),
(508, 5, 'Kaffe', 'Chocolat chaud',  'Lait',   '', 3.80, 'veggie', 220, 8, 'lait',   1, 0, 1),
(509, 5, 'Kaffe', 'Chocolat chaud',  'Avoine', '', 3.80, 'vegan',  200, 3, 'gluten', 0, 0, 1),
(510, 5, 'Bullar', 'Le Roulé à la cannelle',   '', 'La kanelbulle, star suédoise', 3.20, 'veggie', 320, 6, 'gluten,lait,oeuf',                0, 0, 1),
(511, 5, 'Bullar', 'Semlor',                   '', 'Brioche, pâte d''amande, crème', 3.50, 'veggie', 310, 6, 'gluten,lait,oeuf,fruits_a_coque', 0, 0, 1),
(512, 5, 'Bullar', 'Brioche à la cardamome',   '', '',                              3.20, 'vegan',  300, 5, 'gluten',                          0, 0, 1),
(513, 5, 'Något sött', 'Cookie choco-noisette',          '', '', 2.90, 'veggie', 380,  5, 'gluten,lait,oeuf,fruits_a_coque', 0, 0, 1),
(514, 5, 'Något sött', 'Banana bread',                   '', '', 3.20, 'vegan',  290,  5, 'gluten',                          0, 0, 1),
(515, 5, 'Något sött', 'Bowl açaí & granola',            '', '', 5.50, 'vegan',  340,  6, 'gluten',                          0, 0, 1),
(516, 5, 'Något sött', 'Fromage blanc, granola, fruits', '', '', 4.20, 'veggie', 260, 16, 'lait,gluten',                     0, 0, 1),
(517, 5, 'Något sött', 'Gaufre & fruits frais',          '', '', 3.90, 'veggie', 330,  7, 'gluten,lait,oeuf',                0, 0, 1)
ON DUPLICATE KEY UPDATE nom = VALUES(nom), version = VALUES(version), prix = VALUES(prix), regime = VALUES(regime),
    kcal = VALUES(kcal), proteines = VALUES(proteines), allergenes = VALUES(allergenes),
    sans_gluten = VALUES(sans_gluten), produit_local = VALUES(produit_local), disponible = VALUES(disponible);
