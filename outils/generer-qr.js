/* =========================================================
   L'AVENUE · fabrique la planche des QR codes à imprimer
   Usage (dans le Terminal du Mac, dossier du projet) :
       node outils/generer-qr.js
       node outils/generer-qr.js https://app.lavenue.lan     (adresse du site, facultatif)
   Résultat : outils/qr-tables.html, à ouvrir dans le navigateur puis Cmd + P.
   - un chevalet par table, de 1 à 100 : le QR contient https://app.lavenue.lan/?table=12
   - un QR « À emporter » pour la vitrine : https://app.lavenue.lan/?retrait=1
   Ce fichier est HORS de public/ : il n'est jamais servi par le serveur web.
   ========================================================= */

const fs = require('fs');
const path = require('path');
const QRCode = require('./qrcode/index.js');
const NIVEAU = require('./qrcode/QRErrorCorrectLevel.js');

// L'adresse du site : celle tapée après le nom du script, sinon celle du serveur
let base = 'https://app.lavenue.lan';
if (process.argv[2]) {
  base = process.argv[2];
}

const NB_TABLES = 100;

// Fabrique le dessin SVG d'un QR code pour un texte (une adresse)
function qrEnSvg(texte) {
  // typeNumber -1 = la taille est choisie automatiquement.
  // Niveau Q : le QR reste lisible même si 25 % est abîmé (sauce, rayure sur la table).
  const qr = new QRCode(-1, NIVEAU.Q);
  qr.addData(texte);
  qr.make();

  const taille = qr.getModuleCount();   // nombre de petits carrés par côté
  const marge = 4;                      // la norme demande 4 carrés blancs autour
  const total = taille + marge * 2;

  // On dessine un rectangle noir de 1 × 1 pour chaque carré foncé
  let carres = '';
  for (let ligne = 0; ligne < taille; ligne++) {
    for (let colonne = 0; colonne < taille; colonne++) {
      if (qr.isDark(ligne, colonne)) {
        carres = carres + '<rect x="' + (colonne + marge) + '" y="' + (ligne + marge) + '" width="1" height="1"/>';
      }
    }
  }

  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" ' +
    'shape-rendering="crispEdges" role="img" aria-label="QR code vers ' + texte + '">' +
    '<rect width="' + total + '" height="' + total + '" fill="#fff"/>' +
    '<g fill="#0E0E0E">' + carres + '</g></svg>';
}

// Un chevalet : le QR + le texte autour
function chevalet(titre, sousTitre, adresse, classe) {
  return '<article class="chevalet ' + classe + '">' +
    '<p class="marque">L\'AVENUE</p>' +
    '<p class="titre">' + titre + '</p>' +
    '<div class="qr">' + qrEnSvg(adresse) + '</div>' +
    '<p class="consigne">' + sousTitre + '</p>' +
    '<p class="adresse">' + adresse + '</p>' +
  '</article>';
}

// 1. Le QR de la vitrine (click & collect), puis un QR par table
let cartes = chevalet('À emporter', 'Commande en avance,<br>récupère au stand', base + '/?retrait=1', 'chevalet-rose');
for (let table = 1; table <= NB_TABLES; table++) {
  cartes = cartes + chevalet('Table ' + table, 'Scanne pour commander<br>depuis ta table', base + '/?table=' + table, '');
}

// 2. La page complète, prête à imprimer (6 chevalets par feuille A4)
const page = '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="UTF-8">\n' +
  '<title>L\'Avenue · QR codes des tables</title>\n' +
  '<style>\n' +
  '  @page { size: A4; margin: 10mm; }\n' +
  '  * { box-sizing: border-box; margin: 0; }\n' +
  '  body { font-family: "Archivo", "Helvetica Neue", Arial, sans-serif; color: #0E0E0E; }\n' +
  '  .aide { padding: 12px; background: #FFE1EE; margin-bottom: 12px; }\n' +
  '  .grille { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }\n' +
  '  .chevalet { border: 2px dashed #999; border-radius: 4mm; padding: 6mm; text-align: center; break-inside: avoid; height: 85mm;\n' +
  '              display: flex; flex-direction: column; align-items: center; justify-content: space-between; }\n' +
  '  .chevalet-rose { background: #FF6FAE; }\n' +
  '  .marque { font-weight: 900; letter-spacing: .1em; font-size: 11pt; }\n' +
  '  .titre { font-weight: 900; font-size: 20pt; }\n' +
  '  .qr { width: 38mm; height: 38mm; }\n' +
  '  .qr svg { width: 100%; height: 100%; }\n' +
  '  .consigne { font-weight: 700; font-size: 10pt; }\n' +
  '  .adresse { font-family: monospace; font-size: 7pt; color: #555; }\n' +
  '  .chevalet-rose .adresse { color: #0E0E0E; }\n' +
  '  @media print { .aide { display: none; } }\n' +
  '</style>\n</head>\n<body>\n' +
  '<p class="aide">Planche générée pour <b>' + base + '</b> : ' + NB_TABLES + ' tables + 1 QR « À emporter ». ' +
  'Imprimer avec Cmd + P (A4, 6 par page), découper le long des pointillés.</p>\n' +
  '<main class="grille">' + cartes + '</main>\n</body>\n</html>\n';

const fichier = path.join(__dirname, 'qr-tables.html');
fs.writeFileSync(fichier, page);
console.log('OK : ' + (NB_TABLES + 1) + ' QR codes écrits dans ' + fichier);
console.log('Exemple table 12 : ' + base + '/?table=12');
