/* =========================================================
   L'AVENUE · fabrique la planche des QR codes à imprimer
   Usage (dans le Terminal du Mac, dossier du projet) :
       node outils/generer-qr.js
       node outils/generer-qr.js https://app.lavenue.lan     (adresse du site, facultatif)
   Résultat : outils/qr-tables.html, à ouvrir dans le navigateur puis Cmd + P.
   Démo sur MAMP (téléphone sur le même Wi-Fi) : node outils/generer-qr.js http://IP-DU-MAC:8888/lavenue/public/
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

// Ajoute « ?table=12 » à l'adresse du site.
// Une adresse qui finit par un fichier (index.html) reçoit « ?… » directement : « index.html/?… » casserait
// les liens relatifs de la page (l'API serait cherchée dans index.html/api/…).
function adresseAvec(parametre) {
  if (base.endsWith('.html') || base.endsWith('.php')) {
    return base + '?' + parametre;
  }
  let dossier = base;
  if (!dossier.endsWith('/')) { dossier = dossier + '/'; }
  return dossier + '?' + parametre;
}

// L'adresse de la tablette du stand (stand.html, dans le même dossier que le site)
function adresseTablette() {
  if (base.endsWith('.html') || base.endsWith('.php')) {
    return base.substring(0, base.lastIndexOf('/') + 1) + 'stand.html';
  }
  let dossier = base;
  if (!dossier.endsWith('/')) { dossier = dossier + '/'; }
  return dossier + 'stand.html';
}

const NB_TABLES = 100;
// Les logos sont lus dans le kit du site (chemins depuis ce dossier outils/)
const KIT = '../public/kit/';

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

  // On dessine un carré foncé de 1 × 1 pour chaque module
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
    '<g fill="#1F2937">' + carres + '</g></svg>';
}

// La bande des 6 stands, en bas de chaque chevalet
function bandeStands() {
  return '<div class="stands">' +
    '<img src="' + KIT + '01-Yoru/yoru-logo-horizontal.svg" alt="Yoru">' +
    '<img src="' + KIT + '02-Braises/braises-wordmark.svg" alt="Braises">' +
    '<img src="' + KIT + '03-LEscale/lescale-logo.svg" alt="L\'Escale">' +
    '<img src="' + KIT + '04-Spot/spot-logo.svg" alt="Spot">' +
    '<img src="' + KIT + '05-Fika/fika-wordmark.svg" alt="Fika">' +
    '<span class="fizz">Fizz</span>' +
  '</div>';
}

// Un chevalet : logo, numéro, QR, les 3 étapes, les stands
function chevalet(etiquette, grand, consigne, adresse, classe, logo) {
  return '<article class="chevalet ' + classe + '">' +
    '<header class="tete"><img class="logo" src="' + KIT + '00-LAvenue/' + logo + '" alt="L\'Avenue">' +
      '<span class="lieu">Melun</span></header>' +
    '<p class="etiquette">' + etiquette + '</p>' +
    '<p class="grand">' + grand + '</p>' +
    '<div class="cadre"><div class="qr">' + qrEnSvg(adresse) + '</div></div>' +
    '<p class="consigne">' + consigne + '</p>' +
    '<ol class="etapes"><li><b>1</b>Scanne</li><li><b>2</b>Choisis</li><li><b>3</b>Paie</li></ol>' +
    bandeStands() +
  '</article>';
}

// 1. Le QR de la vitrine (click & collect), puis un QR par table
let cartes = chevalet('Click &amp; collect', 'À emporter', 'Commande en avance, récupère au comptoir du stand.',
  adresseAvec('retrait=1'), 'chevalet-rose', 'lavenue-logo-nuit.svg');
for (let table = 1; table <= NB_TABLES; table++) {
  let numero = String(table);
  if (table < 10) { numero = '0' + table; }
  cartes = cartes + chevalet('Table', numero, 'Commande depuis ta table. Sans appli, sans attente.',
    adresseAvec('table=' + table), '', 'lavenue-logo-blanc.svg');
}

// 2. La page complète, prête à imprimer (4 chevalets par feuille A4)
const page = '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="UTF-8">\n' +
  '<title>L\'Avenue · QR codes des tables</title>\n' +
  '<link rel="stylesheet" href="../public/fonts/fonts.css">\n' +
  '<style>\n' +
  '  @page { size: A4; margin: 8mm; }\n' +
  '  * { box-sizing: border-box; margin: 0; padding: 0; }\n' +
  '  body { font-family: "Archivo", "Helvetica Neue", Arial, sans-serif; color: #1F2937; background: #EEF0F3;\n' +
  '         -webkit-print-color-adjust: exact; print-color-adjust: exact; }\n' +
  '  .aide { max-width: 196mm; margin: 16px auto; padding: 14px 18px; border-radius: 14px; background: #FFE1EE; font-size: 14px; line-height: 1.5; }\n' +
  '  .aide a { color: #1F2937; font-weight: 700; }\n' +
  '  .tablette { display: flex; gap: 16px; align-items: center; background: #fff; }\n' +
  '  .tablette .qr { flex: none; width: 34mm; height: 34mm; }\n' +
  '  .grille { display: grid; grid-template-columns: repeat(2, 95mm); gap: 4mm; justify-content: center; padding-bottom: 16px; }\n' +
  '  .chevalet { position: relative; height: 136mm; padding: 7mm 7mm 0; border-radius: 6mm; overflow: hidden; break-inside: avoid;\n' +
  '              background: #1F2937; color: #fff; display: flex; flex-direction: column; align-items: center; text-align: center; }\n' +
  '  .tete { width: 100%; display: flex; justify-content: space-between; align-items: center; }\n' +
  '  .logo { height: 11mm; }\n' +
  '  .lieu { font-family: "IBM Plex Mono", monospace; font-size: 8pt; opacity: .75; }\n' +
  '  .etiquette { margin-top: 3mm; font-family: "IBM Plex Mono", monospace; font-weight: 600; font-size: 9pt; color: #F16FAA; }\n' +
  '  .grand { font-weight: 900; font-stretch: 125%; text-transform: uppercase; font-size: 46pt; line-height: .9; letter-spacing: -.01em; }\n' +
  '  .chevalet-rose .grand { font-size: 27pt; margin: 2mm 0; }\n' +
  '  .cadre { position: relative; margin-top: 4mm; padding: 2.5mm; border-radius: 4mm; background: #fff; }\n' +
  /* Les 4 coins roses du viseur, comme sur l'écran du téléphone du site */
  '  .cadre::before, .cadre::after { content: ""; position: absolute; inset: -2.5mm; border: 1.2mm solid #F16FAA; border-radius: 5.5mm;\n' +
  '              -webkit-mask: conic-gradient(#000 0 0) 0 0 / 9mm 9mm, conic-gradient(#000 0 0) 100% 0 / 9mm 9mm, conic-gradient(#000 0 0) 0 100% / 9mm 9mm, conic-gradient(#000 0 0) 100% 100% / 9mm 9mm;\n' +
  '              -webkit-mask-repeat: no-repeat; mask: conic-gradient(#000 0 0) 0 0 / 9mm 9mm no-repeat, conic-gradient(#000 0 0) 100% 0 / 9mm 9mm no-repeat, conic-gradient(#000 0 0) 0 100% / 9mm 9mm no-repeat, conic-gradient(#000 0 0) 100% 100% / 9mm 9mm no-repeat; }\n' +
  '  .cadre::after { display: none; }\n' +
  '  .qr { width: 40mm; height: 40mm; }\n' +
  '  .qr svg { display: block; width: 100%; height: 100%; }\n' +
  '  .consigne { margin-top: 5mm; max-width: 64mm; font-size: 9pt; font-weight: 600; line-height: 1.35; }\n' +
  '  .etapes { list-style: none; display: flex; gap: 4mm; margin-top: 3mm; font-weight: 800; font-size: 9pt; }\n' +
  '  .etapes li { display: flex; align-items: center; gap: 1.5mm; }\n' +
  '  .etapes b { display: grid; place-items: center; width: 5mm; height: 5mm; border-radius: 50%; background: #F16FAA; color: #1F2937; font-size: 7pt; }\n' +
  '  .stands { position: absolute; left: 0; right: 0; bottom: 0; height: 15mm; padding: 0 5mm; background: #fff;\n' +
  '            display: flex; justify-content: space-between; align-items: center; gap: 2mm; }\n' +
  '  .stands img { height: 6.5mm; max-width: 14mm; object-fit: contain; }\n' +
  '  .fizz { padding: 1mm 2.2mm; border-radius: 99px; background: #B6E03C; color: #1F2937; font-weight: 900; font-size: 7pt; text-transform: uppercase; }\n' +
  '  .chevalet-rose { background: #F16FAA; color: #1F2937; }\n' +
  '  .chevalet-rose .etiquette { color: #1F2937; }\n' +
  '  .chevalet-rose .cadre::before { border-color: #1F2937; }\n' +
  '  .chevalet-rose .etapes b { background: #1F2937; color: #fff; }\n' +
  '  @media print { body { background: none; } .aide { display: none; } .grille { padding: 0; } }\n' +
  '</style>\n</head>\n<body>\n' +
  '<p class="aide">Planche générée pour <b>' + base + '</b> : ' + NB_TABLES + ' tables + 1 QR « À emporter ».<br>' +
  'Teste un lien avant d\'imprimer : <a href="' + adresseAvec('table=1') + '">' + adresseAvec('table=1') + '</a><br>' +
  'Imprimer avec Cmd + P, A4, « Graphiques d\'arrière-plan » coché (4 chevalets par page).</p>\n' +
  '<div class="aide tablette"><div class="qr">' + qrEnSvg(adresseTablette()) + '</div><p><b>Tablette du stand</b> : scanne ce QR avec la tablette ' +
  '(même Wi-Fi que le Mac), ou tape <a href="' + adresseTablette() + '">' + adresseTablette() + '</a>.<br>' +
  'Ne pas ouvrir stand.html comme un fichier : sans le serveur, la tablette ne reçoit rien.</p></div>\n' +
  '<main class="grille">' + cartes + '</main>\n</body>\n</html>\n';

const fichier = path.join(__dirname, 'qr-tables.html');
fs.writeFileSync(fichier, page);
console.log('OK : ' + (NB_TABLES + 1) + ' QR codes écrits dans ' + fichier);
console.log('Exemple table 12 : ' + adresseAvec('table=12'));
