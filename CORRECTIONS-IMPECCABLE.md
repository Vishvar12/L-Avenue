# Corrections Impeccable (16/12/2026, branche `corrections-impeccable`)

Faites pour Mattéo à partir de la critique Impeccable du commit `ac6baf7` (51 points : 22/40 en UX, 13/20 en audit technique). Rien n'est déployé. Le ton reste au **tutoiement**.

## Ce que Vish doit lancer (MAMP, puis le serveur avec son accord)

1. `sql/migration-v3.sql` **une seule fois** : 3 colonnes (`plats.type`, `plats.fait_maison`, `commandes.remise`), puis Fizz (stand 6) et les libellés v3 des stands.
2. `sql/donnees.sql` : les cartes de la v3 (les plats retirés passent en `disponible = 0`, on ne supprime rien).
3. `php outils/creer-jeton.php 6` : le jeton de la tablette du bar Fizz (à noter hors du projet).
4. Déployer les fichiers modifiés avec la procédure habituelle. **Nouveau dossier `public/fonts/`**, à déployer aussi.

## Ce qui a changé

**Données et API**
- Les cartes sont alignées sur la v3 du groupe (`menus.js`). Les noms, versions, allergènes par version, sans gluten et fait maison sont repris tels quels :
  - nouveaux plats : japchae, tacos de hongos, laits de soja chez Fika ;
  - Balance remplace Lean ;
  - Fried chicken et Tacos de maíz sont retirés.
- Fizz devient le stand 6 (« Bar central »), avec ses 6 boissons. On peut le commander dans le même panier.
- Formule L'Avenue : un plat d'un stand + un dessert ou une boisson d'un autre stand = −2 €. Le **serveur** calcule cette remise (`commandes.remise`) et la renvoie dans `POST /orders` et `GET /orders/{code}`.
- Passeport : `GET /clients/moi` renvoie `passeport` (1 commande = 1 tampon, 6 = 1 plat offert). La nouvelle route `POST /clients/moi/commandes` rattache après coup une commande passée sans compte.
- `GET /menus` suit maintenant l'ordre de la carte et non plus le prix. Avant, les rubriques se mélangeaient sur le site.

**Appli de commande et site (`index.html`, `app.js`, `site.js`, `hero.*`, `style.css`, `theme.css`, `formule.js`)**
- Le numéro de commande ne s'écrit plus « N° 4 ». « N° » est réservé aux adresses des stands.
- Le suivi de la commande survit au rechargement (`sessionStorage`). « Nouvelle commande » demande une confirmation si une commande est encore en cours.
- Panier :
  - ligne « Formule L'Avenue −2 € », ou une astuce pour l'obtenir ;
  - allergènes de chaque ligne, avec les n° 1 à 14 ;
  - « Retrait au comptoir de chaque stand » ;
  - un seul bouton « Payer » ;
  - l'erreur du prénom (click & collect) s'affiche sous le champ.
- Après le paiement, un bloc Passeport propose « Ajouter » ou « Plus tard ».
- L'écran « C'est prêt » se ferme avec Échap et garde le focus. Après « Commander », le focus va sur le titre de l'appli.
- Carrousel de l'accueil :
  - il se met en pause au survol et au focus ;
  - un bouton pause a été ajouté ;
  - il démarre en pause avec « mouvement réduit ».
- Accueil : une ligne visible dit ce qu'est L'Avenue (healthy & veggie, Melun, ouverture le 3 avril 2027). Les pastilles ne disent plus « en direct ».
- Contrastes corrigés :
  - onglets du héros, et fond #BF3220 sous le blanc de Braises ;
  - grands mots de Spot et de Fika dans les couleurs de leur charte ;
  - anneau de focus en bleu nuit ;
  - bouton « Commander » de la barre.
- Les mêmes 5 filtres sur le site et dans l'appli.
- Pictos « sans gluten » et « fait maison » ajoutés, ainsi que les feuilles de Yoru et le badge kcal | protéines de la charte.
- Moins d'effets au défilement : le bandeau ne penche plus, et la barre de lecture, les compteurs et les cascades ont été retirés.
- Textes :
  - « stands » au lieu de « restos » ;
  - « click & collect » ;
  - vote du 3 au 16 avril, avec le journal de bord ESC 01 et ESC 02, et la mention « démo » ;
  - plus de plat inventé dans le téléphone animé ;
  - « à deux pas de la gare ».
- La devanture de L'Escale affiche **VOL ESC 01**. Seul le glyphe a été redessiné, dans la même police Space Mono.
- Les **polices sont hébergées dans `public/fonts/`** (licence OFL) : le site s'affiche correctement sans Internet.
- Débordements corrigés à 320 px (grand titre, grilles), pied de page « L'AVENUE » entier, toast lisible sur mobile, cibles tactiles de 44 px.

**Tablette, écran de salle, compte**
- Tablette :
  - les tickets affichent « Commande 4 » ;
  - confirmation avant « C'est prêt ! » et « Remis au client » (l'API ne permet pas de revenir en arrière) ;
  - plus de texte de développeur ;
  - aucun stand présélectionné, Fizz ajouté.
- Écran de salle : « 4 → N°2 Braises » ou « → Bar Fizz », et les statuts Reçue / En préparation / Prête.
- Compte :
  - erreurs affichées sous chaque champ ;
  - carte du Passeport (6 tampons) ;
  - rattachement d'une commande avec `?suivi=` ;
  - « Commander à nouveau » ;
  - titre « MON COMPTE » entier.

## Tests

- `node tests/formule.test.js` : la règle de la formule (12 cas).
- Collection Postman : 38 requêtes, 82 vérifications, toutes au vert (lancées avec newman sur une copie SQLite de la base).
- Parcours vérifié dans Chrome à 1440, 1024, 768, 390 et 320 px :
  - commande Yoru + Fizz, avec la remise ;
  - suivi qui survit au rechargement ;
  - écran « prête » ;
  - aucun débordement horizontal.
- JS : toujours sans fonction fléchée, ternaire, `map`, `filter`, `forEach`, `reduce`, `async` ni `await`.

## Reste à savoir

- **Le Double Halloumi** reste en rupture (`disponible = 0`). Le test Postman 3.2 s'en sert pour l'erreur 400.
- La console affiche un **401 attendu** sur `GET /clients/moi` quand on n'est pas connecté : l'appli s'en sert pour savoir s'il faut proposer le Passeport.
- `migration-v3.sql` n'a pas pu être testé sur un vrai MariaDB, seulement sur une copie SQLite.
- Le détecteur Impeccable signale encore des choix de charte qu'on garde volontairement : l'italique de L'Escale, le héros pleine page, le bandeau, les titres serrés, le ressort des boutons et les stores rayés.
