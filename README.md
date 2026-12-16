# L'Avenue · API de commande

API REST en **PHP natif** (PDO + JSON) pour le food court **L'Avenue** (Melun, 5 stands).
Projet du partiel B2 « La Cantoch », thème *Healthy et veggie friendly*.

Elle sert à :

- afficher les stands et leurs menus, avec des filtres (veggie, vegan, sans gluten, petit prix) ;
- passer une commande **sans compte** : un seul panier, plusieurs stands, un seul paiement (simulé), avec le numéro de table ;
- découper la commande en **un ticket par stand** : chaque stand ne voit que ses plats ;
- faire avancer le statut d'un ticket côté stand : `recue → en_preparation → prete → servie` ;
- suivre sa commande depuis le téléphone (l'état « prête » déclenche l'alerte client).

---

## 1. Choix techniques

| Choix | Pourquoi |
|---|---|
| PHP natif, sans framework | Le sujet révisé le permet. Le code reprend ce qu'on a vu en cours (PDO, `json_encode`) et chaque ligne peut être expliquée. |
| Un seul point d'entrée `public/api/index.php` | Toutes les requêtes passent par le même fichier, qui lit la méthode et l'adresse puis appelle la bonne fonction (routeur avec `if` et `preg_match`). |
| `config.php`, `fonctions.php`, `routes/` hors de `public/` | Le navigateur ne peut pas les ouvrir. Le mot de passe de la base n'est jamais accessible depuis le web. |
| Requêtes préparées partout | Les valeurs envoyées par le client ne sont jamais collées dans le SQL : pas d'injection SQL. |
| Prix lus en base, total calculé en centimes | Le client ne peut pas choisir son prix, et on évite les erreurs d'arrondi des nombres à virgule. |
| Transaction pour une commande | La commande, ses tickets et ses lignes sont enregistrés ensemble, ou pas du tout. |
| Code de suivi aléatoire (32 caractères) | Le client suit sa commande sans compte et sans donnée personnelle (RGPD). Le code est impossible à deviner. |
| Jeton Bearer par stand (bonus) | Seul un stand peut changer le statut de **ses** tickets. La base garde seulement l'empreinte SHA-256 du jeton. |
| Polling (le client rappelle l'API toutes les X secondes) | Le pare-feu interdit au serveur d'ouvrir une connexion vers les tablettes et les téléphones. Ce sont eux qui viennent chercher les nouveautés. |
| Aucune suppression (`DELETE`) | Un plat épuisé passe à `disponible = 0`. Le compte MariaDB de l'API n'a que `SELECT`, `INSERT` et `UPDATE`. |

---

## 2. Arborescence

```
lavenue/
├── config.php.exemple      modèle de configuration (copier en config.php)
├── config.php              VRAIE configuration, jamais versionnée (.gitignore)
├── fonctions.php           repondre(), erreur(), connexion(), lireJson(), cheminDemande(), standAuthentifie()
├── routes/
│   ├── stands.php          liste des stands, tickets d'un stand
│   ├── menus.php           menu d'un stand, recherche avec filtres
│   ├── commandes.php       passer, suivre, changer le statut
│   └── clients.php         compte client facultatif (bonus RGPD)
├── public/
│   ├── index.html, style.css, app.js   maquette branchée sur l'API
│   └── api/
│       ├── index.php       point d'entrée unique (routeur)
│       └── .htaccess       MAMP seulement : transmet l'en-tête Authorization à PHP
├── outils/
│   └── creer-jeton.php     crée le jeton d'un stand (en ligne de commande seulement)
├── sql/
│   ├── schema.sql          base + 7 tables (installation neuve)
│   ├── migration-v3.sql    à lancer UNE fois sur une base existante (colonnes type, fait_maison, remise + Fizz)
│   └── donnees.sql         109 lignes de plats (menus v3, 6 stands) dont 6 anciennes en indisponible
└── tests/
    └── lavenue-api.postman_collection.json   38 requêtes, remise et Passeport compris
```

---

## 3. Base de données

7 tables (`sql/schema.sql`) :

| Table | Contenu |
|---|---|
| `restos` | les 5 stands (Yoru, Braises, L'Escale, Spot, Fika) et le bar Fizz (id 6) |
| `plats` | nom, version, **type** (`plat` / `accompagnement` / `dessert` / `boisson`), prix (`DECIMAL`), régime (`viande` / `veggie` / `vegan`), kcal, protéines, allergènes, sans gluten, local, **fait maison**, disponible |
| `commandes` | code de suivi, numéro de table (1 à 100) ou retrait, total, **remise** (Formule L'Avenue), paiement simulé, client (vide si pas de compte) |
| `sous_commandes` | un ticket par stand et par commande, avec son statut |
| `lignes_commande` | plat, quantité, prix au moment de la commande |
| `jetons_stands` | empreinte SHA-256 du jeton de chaque stand |
| `clients` | compte facultatif (prévu pour le bonus RGPD) |

Les données des plats viennent des menus **v3 validés par le groupe** : noms, versions, prix, kcal, protéines, allergènes **par version**, sans gluten, fait maison, régime. Le champ « local » est repris de l'ancienne base (0 pour les nouveaux plats). Un plat qui n'est plus sur la carte reste dans la base avec `disponible = 0` (des commandes y font référence) : Fried chicken & riz (Yoru, 116 à 118) et Tacos de maíz ×3 (L'Escale, 304 à 306). Spot « Lean » est devenu « Balance » (mêmes ids 404 à 406). Les sauces incluses de Braises (sans prix) ne sont pas des produits commandables : elles ne sont pas dans la base. Le Double Halloumi (205) reste en rupture exprès : il sert à tester l'erreur 400.

### Nouveautés de la v3

- **Type** : chaque plat est un `plat`, un `accompagnement` (petites assiettes, à-côtés, en-cas), un `dessert` (Fika) ou une `boisson` (Kaffe, shakes, agua fresca, tout Fizz).
- **Fizz** : le bar central est le stand 6, avec ses 6 boissons (8 lignes avec les versions lait / soja), ids 601 à 608. Sa tablette et l'écran de la salle marchent comme pour les autres stands.
- **Formule L'Avenue** : −2,00 € **une fois par commande** quand elle contient au moins un `plat` d'un stand A **et** au moins un `dessert` ou une `boisson` d'un stand B différent de A. Le serveur calcule la remise (le client ne l'envoie jamais), l'enregistre dans `commandes.remise` et fait `total = somme des lignes − remise`.
- **Passeport L'Avenue** : 1 commande = 1 tampon, dans n'importe quel stand ; 6 tampons = 1 plat offert. Il est calculé à partir des commandes du compte (rien de plus à stocker).

---

## 4. Installation

### En local (MAMP)

1. Copier le dossier dans `/Applications/MAMP/htdocs/lavenue`.
2. Dans phpMyAdmin : **Importer** `sql/schema.sql`, puis `sql/donnees.sql`.
   Base MAMP déjà installée avant la v3 : lancer d'abord `sql/migration-v3.sql` (onglet SQL, base `lavenue`, **une seule fois**), puis réimporter `sql/donnees.sql`.
3. Créer la configuration et y mettre l'utilisateur et le mot de passe MySQL de MAMP :
   ```bash
   cp config.php.exemple config.php
   ```
4. Créer le jeton d'un stand (exemple : Fika = 5). Le jeton s'affiche **une seule fois** :
   ```bash
   /Applications/MAMP/bin/php/php8.3.14/bin/php outils/creer-jeton.php 5
   ```
5. Adresse de base de l'API :
   `http://localhost:8888/lavenue/public/api/index.php`
   (la réécriture d'URL est désactivée dans MAMP, d'où le `index.php` dans l'adresse).

### Sur le serveur (Debian 12, Nginx, PHP 8.2-FPM, MariaDB)

1. Copier les fichiers dans `/var/www/lavenue` (propriétaire `deploy:www-data`).
2. Créer les tables avec un compte qui a le droit `CREATE` :
   ```bash
   sudo mariadb < sql/schema.sql
   sudo mariadb < sql/donnees.sql
   ```
   **Base déjà installée avant la v3** : ne pas relancer `schema.sql` (il ne modifie pas les tables existantes). Lancer, dans cet ordre :
   ```bash
   sudo mariadb lavenue < sql/migration-v3.sql   # UNE seule fois : colonnes type, fait_maison, remise + stands (dont Fizz)
   sudo mariadb lavenue < sql/donnees.sql        # met à jour les 109 lignes de plats (relançable)
   php outils/creer-jeton.php 6                  # jeton de la tablette Fizz, affiché une seule fois
   ```
3. Remplir `/var/www/lavenue/config.php` (compte `lavenue_api`, port 3306).
4. Nginx : ajouter un bloc qui envoie `/api/...` vers `public/api/index.php`, sans toucher à la maquette servie à la racine.
5. Créer les jetons des stands avec `php outils/creer-jeton.php <numéro>`.
6. Adresse de base de l'API : `https://app.lavenue.lan/api`
   (certificat autosigné : `curl -k`, et dans Postman désactiver *SSL certificate verification*).

---

## 5. Les routes

Dans les exemples, `$API` est l'adresse de base de l'API (voir ci-dessus). Toutes les réponses sont en JSON (`Content-Type: application/json; charset=utf-8`).

| Méthode | Route | Accès | Codes |
|---|---|---|---|
| GET | `/stands` | public | 200 |
| GET | `/stands/{id}/menu` | public | 200, 404 |
| GET | `/menus?label=…&max_price=…&stand=…` | public | 200, 400 |
| POST | `/orders` | public (sans compte) | 201, 400 |
| GET | `/orders/{code_suivi}` | public (code secret) | 200, 404 |
| GET | `/ready` | public (écran de la salle) | 200 |
| GET | `/stands/{id}/orders` | stand (Bearer) | 200, 400, 401, 403 |
| PATCH | `/orders/{id}/status` | stand (Bearer) | 200, 400, 401, 404 |
| POST | `/clients` | public (bonus RGPD) | 201, 400, 409 |
| POST | `/clients/connexion` | public | 200, 400, 401 |
| POST | `/clients/deconnexion` | client | 200 |
| GET | `/clients/moi` | client (session) | 200, 401 |
| POST | `/clients/moi/commandes` | client (session) | 200, 400, 401, 404, 409 |
| DELETE | `/clients/moi` | client (session) | 200, 401 |

En cas d'erreur, la réponse a toujours la même forme :

```json
{ "erreur": "message lisible" }
```

### 5.1 Liste des stands

```bash
curl -i "$API/stands"
```

```json
{
    "nombre": 6,
    "stands": [
        { "id": 1, "numero": "N°1", "nom": "Yoru", "categorie": "Asie de nuit", "attente_min": 12 },
        { "id": 6, "numero": "Bar", "nom": "Fizz", "categorie": "Bar central", "attente_min": 3 }
    ]
}
```

(réponse raccourcie : 6 stands au total, Fizz est le dernier)

### 5.2 Menu d'un stand

```bash
curl -i "$API/stands/2/menu"
```

Réponse 200 : le stand et la liste de ses plats (même format qu'en 5.3).
Stand inconnu (`/stands/9/menu`) → **404** `{ "erreur": "Stand introuvable : 9" }`.

### 5.3 Rechercher des plats (filtres)

Paramètres, tous facultatifs et combinables :

| Paramètre | Valeurs | Exemple |
|---|---|---|
| `label` | `vegetarien` (ou `veggie`), `vegan`, `sans_gluten`, `local` | `label=vegan` |
| `max_price` | nombre positif (le point ou la virgule sont acceptés) | `max_price=10` |
| `stand` | numéro du stand | `stand=1` |

Seuls les plats disponibles sont renvoyés, du moins cher au plus cher.

```bash
curl -i "$API/menus?label=vegan&max_price=5&stand=1"
```

```json
{
    "filtres": { "label": "vegan", "max_price": "5", "stand": "1" },
    "nombre": 4,
    "plats": [
        {
            "id": 140,
            "stand_id": 1,
            "stand": "Yoru",
            "rubrique": "Petites assiettes",
            "type": "accompagnement",
            "nom": "Kimchi maison",
            "version": "",
            "description": "",
            "prix": 2.5,
            "regime": "vegan",
            "kcal": 40,
            "proteines": 2,
            "allergenes": [],
            "labels": ["vegetarien", "vegan", "sans_gluten"],
            "fait_maison": true,
            "disponible": true
        }
    ]
}
```

(réponse raccourcie)

Les **labels** sont calculés : un plat vegan est aussi végétarien ; `sans_gluten` et `local` viennent des colonnes de la table `plats`. `type` vaut `plat`, `accompagnement`, `dessert` ou `boisson` ; `fait_maison` est un booléen.

Erreurs **400** :

- `label=pizza` → `label invalide. Valeurs possibles : vegetarien (ou veggie), vegan, sans_gluten, local`
- `max_price=abc` → `max_price doit être un nombre positif, ex. max_price=10`
- `stand=x` → `stand doit être un numéro, ex. stand=2`

Dans la maquette, le filtre **Sans gluten** appelle `?label=sans_gluten` : il s'appuie sur la case « sans gluten » de la base, plus prudente que la liste d'allergènes (sauce soja, miso…). Le filtre **Sans lait** est fait dans le navigateur, avec la liste `allergenes` de chaque plat. Chaque plat affiche aussi la ligne « Allergènes : … » de la version choisie. Ces informations sont **indicatives** : elles restent à valider par l'équipe des menus.

### 5.4 Passer une commande

Pas de compte, pas de donnée personnelle : seulement le numéro de table et le panier. Les prix sont lus dans la base, pas envoyés par le client.

```bash
curl -i -X POST "$API/orders" \
  -H "Content-Type: application/json" \
  --data '{"table": 12, "lignes": [{"plat_id": 129, "quantite": 1}, {"plat_id": 503, "quantite": 2}]}'
```

Réponse **201 Created** :

```json
{
    "message": "Paiement accepté (simulé). Commande envoyée à 2 stand(s).",
    "commande_id": 3,
    "code_suivi": "3f1c…(32 caractères)",
    "suivi": "/api/orders/3f1c…",
    "table": 12,
    "remise": 2,
    "formule": "Formule L'Avenue",
    "total": 13.9,
    "paiement": "simule",
    "sous_commandes": [
        {
            "id": 7, "stand_id": 1, "stand": "Yoru", "statut": "recue", "libelle": "Reçue",
            "lignes": [ { "plat_id": 129, "nom": "Bánh mì – Omelette", "quantite": 1, "prix_unitaire": 8.9 } ]
        },
        {
            "id": 8, "stand_id": 5, "stand": "Fika", "statut": "recue", "libelle": "Reçue",
            "lignes": [ { "plat_id": 503, "nom": "Latte – Avoine", "quantite": 2, "prix_unitaire": 3.5 } ]
        }
    ]
}
```

Ici, un plat de Yoru (8,90) et deux boissons de Fika (2 × 3,50) font 15,90 ; la Formule L'Avenue retire 2,00 : `total` = 13,90. Sans formule, `remise` vaut `0` et `formule` vaut `null`.

Règles vérifiées (sinon **400** avec un message précis) :

- le corps est un JSON valide ;
- `table` est un entier entre 1 et 100 ;
- `lignes` est une liste non vide de 30 lignes au plus ;
- chaque `plat_id` existe et le plat est disponible (exemple : plat 205 en rupture) ;
- chaque `quantite` est un entier entre 1 et 20.

#### Commande à emporter (click & collect)

Le QR code de la vitrine ouvre la page avec `?retrait=1`. À la place de `table`, on envoie `retrait` : le **prénom** appelé au comptoir et un **créneau de 15 minutes** (`HH:00`, `HH:15`, `HH:30` ou `HH:45`), le jour même, au moins 20 minutes après la commande, de 11:30 à 23:45. C'est l'heure du **serveur** qui compte (fuseau Europe/Paris).

```bash
curl -i -X POST "$API/orders" -H "Content-Type: application/json" \
  --data '{"retrait": {"prenom": "Karim", "heure": "12:30"}, "lignes": [{"plat_id": 503, "quantite": 1}]}'
```

La réponse 201 contient `"mode": "retrait"`, `"table": null` et `"retrait": {"prenom": "Karim", "heure": "12:30"}`. Pour une commande à table, `"mode": "table"` et `"retrait": null` : les anciennes requêtes marchent sans changement.

| Erreur 400 | Cas |
|---|---|
| `Choisis "table" (sur place) OU "retrait" (à emporter), pas les deux` | les deux champs sont envoyés |
| `retrait.heure doit être un créneau de 15 minutes…` | ex. `12:10` |
| `Ce créneau est trop proche…` | moins de 20 minutes, ou heure déjà passée |
| `Créneaux possibles : de 11:30 à 23:45` | en dehors des heures d'ouverture |

Base : migration `sql/migration-click-collect.sql` (colonnes `mode`, `prenom_retrait`, `heure_retrait`, `numero_table` peut être vide). À lancer **avant** de déployer le nouveau code. Minimisation RGPD : on ne demande que le prénom (ni téléphone, ni e-mail).

La tablette du stand reçoit aussi `mode` et `retrait` : elle affiche « À emporter · 12:30 » et le prénom. Les tickets sont triés par urgence (`COALESCE(heure_retrait, cree_le)`).

**Accès depuis l'extérieur (limite assumée)** : aujourd'hui, `app.lavenue.lan` n'est joignable que dans le réseau de L'Avenue. En production, il faudrait un nom de domaine public (ex. `lavenue.fr`), un reverse proxy en DMZ qui ne laisse passer que le 443, un certificat Let's Encrypt et une limite du nombre de commandes par adresse IP. La démo simule la commande à distance avec `?retrait=1`.

### QR codes des tables

`node outils/generer-qr.js` (sur le Mac) fabrique `outils/qr-tables.html` : 100 chevalets « Table N » (`/?table=N`) et un QR « À emporter » (`/?retrait=1`), à imprimer (A4, 6 par page). Bibliothèque QR de Kazuhiko Arase (MIT) dans `outils/qrcode/`. Le fichier est hors de `public/` : il n'est jamais servi.

### 5.5 Suivre sa commande (client)

Le téléphone appelle cette route toutes les X secondes (polling).

```bash
curl -i "$API/orders/<code_suivi>"
```

```json
{
    "commande_id": 3,
    "table": 12,
    "remise": 2,
    "formule": "Formule L'Avenue",
    "total": 13.9,
    "paiement": "simule",
    "cree_le": "2026-12-15 17:11:16",
    "nombre_pretes": 1,
    "sous_commandes": [
        { "id": 7, "stand_id": 1, "stand": "Yoru", "statut": "en_preparation", "libelle": "En préparation", "prete": false, "maj_le": "…", "lignes": [] },
        { "id": 8, "stand_id": 5, "stand": "Fika", "statut": "prete", "libelle": "Prête", "prete": true, "maj_le": "…", "lignes": [] }
    ]
}
```

(lignes raccourcies)

Quand un ticket passe à `"prete": true`, l'application affiche l'alerte « Votre commande est prête ».
Code inconnu → **404** `{ "erreur": "Commande introuvable" }`.

### 5.6 Authentification des stands (Bearer)

Les deux routes suivantes demandent l'en-tête :

```
Authorization: Bearer <jeton du stand>
```

- Le jeton fait 64 caractères hexadécimaux. Il est créé par `outils/creer-jeton.php` et affiché une seule fois.
- La base ne garde que son **empreinte SHA-256** : si la base fuite, les jetons restent inutilisables.
- Un jeton perdu ou exposé se **révoque** en relançant `creer-jeton.php` : l'ancien est aussitôt refusé.

| Cas | Code |
|---|---|
| En-tête absent ou mal formé | 401 (+ en-tête `WWW-Authenticate: Bearer`) |
| Jeton inconnu | 401 |
| Jeton d'un autre stand | 403 |

### 5.7 Tickets d'un stand (tablette)

La tablette du stand appelle cette route toutes les X secondes. Par défaut, elle renvoie les tickets non servis, du plus ancien au plus récent. Le filtre `?statut=recue` (ou `en_preparation`, `prete`, `servie`) est facultatif.

```bash
curl -i "$API/stands/5/orders" -H "Authorization: Bearer $JETON"
```

```json
{
    "stand_id": 5,
    "nombre": 1,
    "tickets": [
        {
            "sous_commande_id": 8,
            "commande_id": 3,
            "table": 12,
            "prenom_client": "Inès",
            "statut": "recue",
            "libelle": "Reçue",
            "cree_le": "2026-12-15 17:11:16",
            "maj_le": "2026-12-15 17:11:16",
            "lignes": [ { "plat_id": 503, "nom": "Latte – Avoine", "quantite": 2, "prix_unitaire": 3.5 } ]
        }
    ]
}
```

`prenom_client` vaut `null` si la commande a été passée **sans compte** (ou si le compte a été supprimé). Le stand reçoit seulement le **prénom**, pour appeler le client au comptoir : jamais l'e-mail (RGPD, minimisation des données).

L'écran de la tablette est `public/stand.html` : le stand choisit son numéro, colle son jeton (champ masqué, gardé dans `sessionStorage`), puis voit ses tickets en 3 colonnes et les fait avancer d'un clic.

### 5.8 Changer le statut d'un ticket (stand)

Le stand fait avancer **son** ticket dans la commande `{id}`, d'une seule étape à la fois :
`recue → en_preparation → prete → servie`.

```bash
curl -i -X PATCH "$API/orders/3/status" \
  -H "Authorization: Bearer $JETON" \
  -H "Content-Type: application/json" \
  --data '{"statut": "prete"}'
```

```json
{
    "commande_id": 3,
    "sous_commande_id": 8,
    "stand_id": 5,
    "ancien_statut": "en_preparation",
    "statut": "prete",
    "libelle": "Prête",
    "alerte_client": true
}
```

`alerte_client` vaut `true` seulement au passage à « prête ». Le téléphone du client le voit à son prochain appel de suivi (5.5).

Erreurs :

- **400** : statut inconnu, corps absent, ou saut d'étape (exemple : `recue` → `servie`) ;
- **401** : jeton absent ou invalide ;
- **404** : ce stand n'a pas de ticket dans cette commande.

### 5.9 Compte client facultatif (bonus RGPD)

On peut **toujours** commander sans compte. Le compte sert seulement à garder l'historique de ses commandes.

| Règle RGPD | Comment l'API l'applique |
|---|---|
| Minimisation | seulement e-mail, prénom et mot de passe (ni téléphone, ni adresse) |
| Consentement | `"consentement": true` obligatoire ; la date est enregistrée (`consentement_le`) |
| Sécurité | mot de passe stocké avec `password_hash()`, vérifié avec `password_verify()` |
| Droit d'accès (art. 15) | `GET /clients/moi` renvoie toutes les données gardées sur le client |
| Droit à l'effacement (art. 17) | `DELETE /clients/moi` efface e-mail, prénom et mot de passe (anonymisation par `UPDATE`) ; les commandes restent pour la comptabilité, sans nom |

La connexion utilise une **session PHP** (cookie `LAVENUE_CLIENT`, `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS). Un client sans compte ne reçoit aucun cookie.

Créer un compte (le client est connecté tout de suite) :

```bash
curl -i -c cookies.txt -X POST "$API/clients" \
  -H "Content-Type: application/json" \
  --data '{"email": "ines@exemple.fr", "prenom": "Inès", "mot_de_passe": "CHANGE_MOI_MOT_DE_PASSE", "consentement": true}'
```

```json
{
    "message": "Compte créé. Tes prochaines commandes seront dans ton historique.",
    "client": { "id": 1, "email": "ines@exemple.fr", "prenom": "Inès" }
}
```

Voir ses données (avec le cookie de session) :

```bash
curl -i -b cookies.txt "$API/clients/moi"
```

```json
{
    "client": {
        "id": 1,
        "email": "ines@exemple.fr",
        "prenom": "Inès",
        "consentement_le": "2026-12-15 18:14:31",
        "cree_le": "2026-12-15 18:14:31"
    },
    "passeport": { "tampons": 1, "sur": 6, "commandes": 1, "plats_offerts": 0 },
    "nombre_commandes": 1,
    "commandes": [
        { "commande_id": 5, "table": 7, "total": 1.8, "cree_le": "2026-12-15 18:14:31" }
    ]
}
```

`passeport` : `tampons` = nombre de commandes du compte modulo 6, `sur` = 6, `commandes` = nombre total, `plats_offerts` = nombre de commandes divisé par 6 (arrondi vers le bas).

Rattacher une commande passée **sans compte** (le client s'inscrit après avoir payé). Le code de suivi prouve que la commande est la sienne :

```bash
curl -i -b cookies.txt -X POST "$API/clients/moi/commandes" \
  -H "Content-Type: application/json" \
  --data '{"code_suivi": "3f1c…(32 caractères)"}'
```

Réponse **200** : `{ "message": "…", "passeport": { … } }`. Code inconnu → **404** ; commande qui a déjà un compte → **409** ; pas connecté → **401** ; code qui n'a pas 32 caractères hexadécimaux → **400**. Une commande passée en étant connecté est déjà rattachée.

Se connecter : `POST /clients/connexion` avec `{"email": "...", "mot_de_passe": "..."}`. Se déconnecter : `POST /clients/deconnexion`. Supprimer son compte : `DELETE /clients/moi`.

Erreurs :

- **400** : e-mail invalide, prénom vide, mot de passe hors 8 à 72 caractères, consentement absent ;
- **401** : pas connecté, ou e-mail / mot de passe incorrect (même message dans les deux cas, pour ne pas révéler quels e-mails ont un compte) ;
- **409** : un compte existe déjà avec cet e-mail.

### 5.10 Écran de la salle (grand écran)

Une télé au-dessus des stands affiche les numéros **en préparation** et **prêts**. La page `public/ecran.html` appelle cette route toutes les 5 secondes (polling, comme le téléphone et la tablette).

```bash
curl -i "$API/ready"
```

```json
{
    "en_preparation": [ { "numero": 23, "stand_id": 1, "stand": "Yoru" } ],
    "pretes": [
        { "numero": 22, "stand_id": 2, "stand": "Braises" },
        { "numero": 22, "stand_id": 5, "stand": "Fika" }
    ]
}
```

- Route **publique**, sans jeton : elle ne renvoie que le **numéro de commande** et le **stand**. Jamais de prénom, de table ni de plat (minimisation RGPD).
- Seulement les commandes **du jour** (`cree_le >= CURDATE()`), 60 tickets au maximum, les plus récents d'abord.
- La colonne `en_preparation` regroupe les tickets **reçus** et **en préparation** : dès qu'il a payé, le client voit son numéro à l'écran.
- Une commande avec 2 stands apparaît 2 fois (un ticket par stand) : le client sait à quels comptoirs aller.
- Sur l'écran, un numéro qui vient de passer à « prêt » clignote 3 fois (pas d'animation si le système demande de réduire les animations).

---

## 6. Codes HTTP utilisés

| Code | Sens dans l'API |
|---|---|
| 200 OK | lecture ou mise à jour réussie |
| 201 Created | commande ou compte client créé |
| 400 Bad Request | données envoyées invalides (filtre, JSON, table, plat, statut) |
| 401 Unauthorized | jeton du stand absent ou invalide, client non connecté ou identifiants incorrects |
| 403 Forbidden | jeton valide, mais pour un autre stand |
| 404 Not Found | route, stand, commande ou ticket introuvable |
| 409 Conflict | un compte existe déjà avec cet e-mail, ou la commande est déjà rattachée à un compte |
| 500 Internal Server Error | erreur côté serveur. Le message ne donne aucun détail technique. |

---

## 7. Tests

### Postman

1. **Import** → `tests/lavenue-api.postman_collection.json`.
2. Onglet **Variables** de la collection :
   - `base` : l'adresse de l'API (MAMP ou serveur) ;
   - `jeton_stand` : le jeton du stand 5 (Fika), **dans la valeur courante seulement**, jamais dans la valeur initiale (qui est exportée).
3. **Run collection**, dans l'ordre : la requête 3.1 crée la commande et enregistre `code_suivi` et `commande_id` pour les suivantes.

Résultats des anciennes versions de la collection (avant la v3 : la v3 ajoute 4 requêtes et change le total du test 3.1, à relancer), obtenus le 15/12/2026, en local puis sur le serveur : **19 requêtes, 47 tests réussis, 0 échec** (dossiers 1 à 4).

Avec le dossier 5, sur le serveur le 15/12/2026 : **30 requêtes, 63 tests réussis, 0 échec**.

Avec le click & collect et l'écran de la salle (test 4.8), sur le serveur le 16/12/2026 : **34 requêtes, 74 tests réussis, 0 échec**.

Le dossier **5. Compte client** (11 requêtes) crée un compte de test jetable : son e-mail et son mot de passe sont tirés au hasard au lancement, puis effacés des variables à la fin. Il ne contient aucun vrai mot de passe.

Les tests vérifient les codes HTTP et les règles métier :

- le filtre vegan ≤ 10 € ne renvoie que des plats vegan à 10 € au plus ;
- la commande est découpée en 2 tickets ; la Formule L'Avenue retire 2 € (8,90 + 2 × 3,50 − 2,00 = 13,90 €), et deux plats de deux stands ne la déclenchent pas ;
- une commande Fizz seule passe (stand 6) ;
- le Passeport affiche 1 tampon, et une commande sans compte se rattache au compte une seule fois (200, puis 409) ;
- un saut d'étape est refusé ;
- le passage à « prête » renvoie `alerte_client: true` ;
- le client voit son ticket « prête » ;
- l'écran de la salle affiche le numéro dans « prêtes », sans aucune donnée personnelle.

### curl (terminal)

```bash
API="http://localhost:8888/lavenue/public/api/index.php"
curl -i "$API/stands"
curl -i "$API/menus?label=vegan&max_price=10"
curl -i "$API/menus?label=pizza"            # 400
curl -i "$API/stands/9/menu"                # 404
curl -i "$API/stands/5/orders"              # 401 (sans jeton)
```

Pour utiliser un jeton sans qu'il apparaisse à l'écran ni dans l'historique, taper `read -s "JETON?Jeton : "`, puis le coller quand le terminal le demande.

---

## 8. Limites et suites prévues

- Paiement **simulé** : aucune donnée bancaire n'est demandée ni stockée.
- Les formules propres à chaque stand (ex. « Formule nuit » de Yoru) ne sont pas dans la base : seule la Formule L'Avenue (−2 €) est calculée par l'API.
- Compte client : écran `public/compte.html` (connexion, inscription avec consentement, « mes données », « mes commandes », suppression). Lien « Mon compte » dans la maquette.
- Tablette du stand : écran `public/stand.html` (remplace Postman pour la démo).
- Maquette branchée sur l'API (`public/app.js`) : menus et filtres, envoi de la commande, suivi par polling toutes les 5 secondes.
