/* =========================================================
   L'AVENUE · accueil en plein écran (slider des 6 univers)
   - 6 diapos : L'Avenue, puis les 5 stands, chacune dans sa charte
   - au centre : la devanture du stand ; autour : ses pictos qui flottent
   - changement de diapo : la diapo actuelle se fait « recouvrir » de droite
     à gauche (clip-path), la suivante arrive avec un effet de profondeur
   - les petites infos (attente, nombre de plats, prix) viennent de l'API
   Chargé APRÈS app.js : on réutilise API, etat, lireReponse, euros,
   changerVue, allerA et ouvrirResto.
   ========================================================= */

/* ---------- 1. Les 6 diapos ---------- */

// Raccourci : un élément qui flotte.
// src : fichier SVG du kit ; ratio : hauteur / largeur du SVG
// x, y, w : position et largeur dans le cadre de 1440 x 900
// r : rotation en degrés ; tint : couleur pour recolorer le picto ('' = couleurs d'origine)
// calque : 'fruit' (net) ou 'corner' (grand et flou, dans les coins)
function piece(src, ratio, x, y, w, r, tint, calque, miroir) {
  return { src: src, ratio: ratio, x: x, y: y, w: w, r: r, tint: tint, calque: calque, miroir: miroir };
}

// Les fichiers du kit et leur ratio hauteur / largeur
const K = {
  devAvenue:  ['kit/00-LAvenue/devanture-0-lavenue.svg', 200 / 170],
  devYoru:    ['kit/00-LAvenue/devanture-1-yoru.svg', 200 / 170],
  devBraises: ['kit/00-LAvenue/devanture-2-braises.svg', 200 / 170],
  devEscale:  ['kit/00-LAvenue/devanture-3-lescale.svg', 200 / 170],
  devSpot:    ['kit/00-LAvenue/devanture-4-spot.svg', 200 / 170],
  devFika:    ['kit/00-LAvenue/devanture-5-fika.svg', 200 / 170],
  veggie:     ['kit/00-LAvenue/picto-veggie.svg', 1],
  vegan:      ['kit/00-LAvenue/picto-vegan.svg', 1],
  dragon:     ['kit/01-Yoru/yoru-dragon.svg', 1],
  medaillon:  ['kit/01-Yoru/yoru-medaillon.svg', 1],
  feuille:    ['kit/01-Yoru/yoru-feuille-veggie.svg', 1],
  feuilles:   ['kit/01-Yoru/yoru-feuille-vegan.svg', 18 / 26],
  tamponFeu:  ['kit/02-Braises/braises-tampon-saisi-a-feu-vif.svg', 1],
  tamponQr:   ['kit/02-Braises/braises-tampon-scanne-choisis-paie.svg', 1],
  trame:      ['kit/02-Braises/braises-trame.svg', 1],
  burger:     ['kit/02-Braises/braises-burger-eclate.svg', 720 / 440],
  globe:      ['kit/03-LEscale/lescale-embleme.svg', 1],
  bowl:       ['kit/04-Spot/spot-picto-bowl.svg', 90 / 110],
  haltere:    ['kit/04-Spot/spot-picto-haltere.svg', 68 / 104],
  shaker:     ['kit/04-Spot/spot-picto-shaker.svg', 104 / 56],
  etoile:     ['kit/05-Fika/fika-etoile.svg', 1],
  bulle:      ['kit/05-Fika/fika-kanelbulle.svg', 1],
  tasse:      ['kit/05-Fika/fika-tasse.svg', 76 / 64],
  nouveau:    ['kit/05-Fika/fika-sticker-nouveau.svg', 44 / 140],
  lune:       ['kit/99-formes/lune.svg', 1],
  avion:      ['kit/99-formes/avion.svg', 80 / 120],
  nuage:      ['kit/99-formes/nuage.svg', 80 / 160],
  soleil:     ['kit/99-formes/soleil.svg', 1],
  flamme:     ['kit/99-formes/flamme.svg', 110 / 80]
};

function p(cle, x, y, w, r, tint, calque, miroir) {
  return piece(K[cle][0], K[cle][1], x, y, w, r, tint, calque, miroir === true);
}

// bg : fond ; mot : couleur du grand mot ; ui : couleur des textes (contraste AA vérifié)
// logo : version du logo L'Avenue dans la barre ('nuit' ou 'blanc')
// cle : stand vers lequel mène le bouton ('' = L'Avenue : le bouton ouvre la commande)
// ctaTxt : couleur du texte du bouton (le fond du bouton est la couleur ui)
const DIAPOS = [
  {
    cle: '', onglet: 'L\'Avenue', mot: 'L\'AVENUE', police: 'avenue',
    bg: '#F16FAA', couleurMot: '#1F2937', ui: '#1F2937', puce: '#F16FAA', logo: 'nuit',
    cta: 'Commander', ctaTxt: '#F16FAA', devanture: 'devAvenue',
    pieces: [
      p('devYoru',    380, 160, 112, -8, '', 'fruit'),
      p('devBraises', 962, 214, 118, 10, '', 'fruit'),
      p('devEscale',  290, 452, 124, -6, '', 'fruit'),
      p('devSpot',   1236, 430, 116, 12, '', 'fruit'),
      p('devFika',    966, 560, 110, -10, '', 'fruit'),
      p('veggie',     -30, 590, 250, 0, '#1F2937', 'corner'),
      p('vegan',     1280, 30, 210, 18, '', 'corner')
    ]
  },
  {
    cle: 'yoru', onglet: 'Yoru', mot: 'YORU', police: 'yoru',
    bg: '#7A5AB8', couleurMot: '#EAE2D3', ui: '#FFFFFF', puce: '#7A5AB8', logo: 'blanc',
    cta: 'Voir la carte', ctaTxt: '#7A5AB8', devanture: 'devYoru',
    pieces: [
      p('feuille',  392, 176, 100, 0, '#171615', 'fruit'),
      p('lune',     972, 226, 104, -12, '#EAE2D3', 'fruit'),
      p('dragon',   290, 470, 142, -8, '#171615', 'fruit'),
      p('feuilles', 1236, 560, 140, 15, '#171615', 'fruit'),
      p('etoile',   990, 606, 72, 0, '#EAE2D3', 'fruit'),
      p('medaillon', -20, 585, 260, 0, '', 'corner'),
      p('lune',     1286, 34, 200, 20, '#EAE2D3', 'corner')
    ]
  },
  {
    cle: 'braises', onglet: 'Braises', mot: 'BRAISES', police: 'braises',
    bg: '#E5462F', couleurMot: '#F7E9D8', ui: '#FFFFFF', puce: '#E5462F', logo: 'blanc',
    cta: 'Voir la carte', ctaTxt: '#BF3220', devanture: 'devBraises',
    pieces: [
      p('tamponFeu', 380, 170, 120, -10, '#2A2523', 'fruit'),
      p('flamme',    975, 222, 92, 8, '#F7E9D8', 'fruit'),
      p('trame',     290, 470, 140, 0, '#2A2523', 'fruit'),
      p('tamponQr', 1236, 448, 132, 12, '#2A2523', 'fruit'),
      p('flamme',    980, 588, 84, -14, '#F7E9D8', 'fruit'),
      p('burger',     10, 520, 200, -12, '', 'corner'),
      p('tamponFeu', 1282, 34, 200, 20, '#2A2523', 'corner')
    ]
  },
  {
    cle: 'escale', onglet: 'L\'Escale', mot: 'L\'Escale', police: 'escale',
    bg: '#0F5A66', couleurMot: '#F2ECDF', ui: '#F2ECDF', puce: '#0F5A66', logo: 'blanc',
    cta: 'Voir la carte', ctaTxt: '#0F5A66', devanture: 'devEscale',
    pieces: [
      p('soleil',  388, 170, 104, 0, '', 'fruit'),
      p('avion',   958, 228, 150, -14, '#E2B13C', 'fruit'),
      p('globe',   296, 470, 132, -8, '', 'fruit'),
      p('nuage',  1226, 578, 150, 0, '#F2ECDF', 'fruit'),
      p('avion',   968, 600, 112, 18, '#C85A3F', 'fruit', true),
      p('globe',   -16, 586, 255, 0, '', 'corner'),
      p('nuage',  1262, 60, 230, 0, '#F2ECDF', 'corner')
    ]
  },
  {
    cle: 'spot', onglet: 'Spot', mot: 'SPOT', police: 'spot',
    bg: '#63C4F5', couleurMot: '#FFFFFF', ui: '#1A365D', puce: '#63C4F5', logo: 'nuit',
    cta: 'Voir la carte', ctaTxt: '#63C4F5', devanture: 'devSpot',
    pieces: [
      p('shaker',   410, 160, 64, -10, '', 'fruit'),
      p('haltere',  962, 236, 140, 12, '', 'fruit'),
      p('bowl',     288, 476, 150, -8, '', 'fruit'),
      p('shaker',  1262, 430, 74, 15, '', 'fruit'),
      p('haltere',  966, 600, 128, -18, '', 'fruit'),
      p('bowl',     -16, 600, 260, 0, '', 'corner'),
      p('haltere', 1272, 50, 210, 20, '', 'corner')
    ]
  },
  {
    cle: 'fika', onglet: 'Fika', mot: 'fika', police: 'fika',
    bg: '#F6D365', couleurMot: '#FFF7E8', ui: '#5A3825', puce: '#F6D365', logo: 'nuit',
    cta: 'Voir la carte', ctaTxt: '#F6D365', devanture: 'devFika',
    pieces: [
      p('etoile',   400, 180, 72, 0, '', 'fruit'),
      p('bulle',    972, 226, 118, 10, '', 'fruit'),
      p('tasse',    300, 462, 118, -8, '', 'fruit'),
      p('nouveau', 1212, 478, 170, 12, '', 'fruit'),
      p('bulle',    976, 596, 104, -15, '', 'fruit'),
      p('bulle',     -6, 590, 245, 0, '', 'corner'),
      p('etoile',  1290, 40, 180, 20, '', 'corner')
    ]
  }
];

// Position de la devanture au centre (x, y, largeur) et des 4 ombres au sol
const DEVANTURE = { x: 520, y: 228, w: 400 };
const OMBRES = [
  [345, 650, 170, 24],
  [720, 712, 380, 34],
  [1318, 638, 160, 22],
  [1045, 760, 150, 22]
];

// Les calques d'une diapo, du fond vers l'avant, et leur effet de profondeur
// (plus le chiffre est grand, plus le calque arrive de loin pendant la transition)
const CALQUES = ['word', 'shadow', 'bottle', 'infos', 'fruit', 'corner'];
const PROFONDEUR = { word: 0.40, shadow: 0.30, bottle: 0.15, infos: 0.35, fruit: 0.55, corner: 0.75 };

// Courbe de recouvrement mesurée sur la vidéo : départ lent, rush au milieu, fin douce
const COUVRE_T = [0, 0.031, 0.134, 0.206, 0.278, 0.34, 0.412, 0.485, 0.546, 0.583, 0.62, 0.69, 0.79, 0.85, 0.93, 1];
const COUVRE_C = [0, 0.006, 0.012, 0.023, 0.047, 0.07, 0.105, 0.158, 0.246, 0.55, 0.825, 0.9, 0.94, 0.956, 0.975, 1];
const DUREE = 970;          // durée du recouvrement (ms)
const AUTO = 4200;          // défilement automatique (ms) : le temps de lire les infos
const PAUSE = 6000;         // pause du défilement après une action de l'utilisateur (ms)

/* ---------- 2. L'état du slider ---------- */
const hero = document.getElementById('accueil');
const scene = {
  actuelle: 0,
  enCours: false,         // vrai pendant une transition : les clics sont ignorés
  prochain: Date.now() + 60000, // heure du prochain passage automatique (fixée au démarrage)
  u: 1,                   // taille d'une unité du cadre, en pixels
  mobile: false,
  diapos: [],             // les éléments <section> des diapos
  infos: {}               // les infos de l'API, par stand
};
const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 3. Construire le HTML des diapos ---------- */
function htmlPiece(pc, classe) {
  let html = '<div class="av-piece' + classe;
  if (pc.miroir) { html += ' mirror'; }
  const hauteur = pc.w * pc.ratio;
  html += '" style="left:calc(' + pc.x + ' * var(--u));top:calc(' + pc.y + ' * var(--u));' +
    'width:calc(' + pc.w + ' * var(--u));height:calc(' + hauteur.toFixed(1) + ' * var(--u))">';
  // Chaque élément flotte à son rythme : durée de 3,2 à 5 s, départ décalé
  const duree = (3.2 + Math.random() * 1.8).toFixed(2);
  const decalage = (-Math.random() * 4).toFixed(2);
  let style = '--r:' + pc.r + 'deg;--d:' + duree + 's;--dl:' + decalage + 's;';
  if (pc.tint) {
    style += '--tint:' + pc.tint + ';--src:url(' + pc.src + ')';
    html += '<i class="tint" style="' + style + '"></i></div>';
  } else {
    style += 'background-image:url(' + pc.src + ')';
    html += '<i style="' + style + '"></i></div>';
  }
  return html;
}

function construireDiapos() {
  const stage = document.getElementById('avStage');
  let html = '';
  for (let i = 0; i < DIAPOS.length; i++) {
    const d = DIAPOS[i];
    html += '<section class="av-slide" style="background:' + d.bg + '" aria-roledescription="diapositive" ' +
      'aria-label="' + (i + 1) + ' sur ' + DIAPOS.length + ' : ' + d.onglet + '"><div class="av-frame">';

    // Calque 1 : le grand mot
    html += '<div class="av-layer" data-calque="word"><p class="av-word f-' + d.police + '" style="color:' + d.couleurMot + '" aria-hidden="true">' + d.mot + '</p></div>';

    // Calque 2 : les ombres
    html += '<div class="av-layer" data-calque="shadow">';
    for (let j = 0; j < OMBRES.length; j++) {
      const o = OMBRES[j];
      html += '<span class="av-shadow" style="left:calc(' + (o[0] - o[2] / 2) + ' * var(--u));top:calc(' + (o[1] - o[3] / 2) +
        ' * var(--u));width:calc(' + o[2] + ' * var(--u));height:calc(' + o[3] + ' * var(--u))"></span>';
    }
    html += '</div>';

    // Calque 3 : la devanture du stand
    const dev = piece(K[d.devanture][0], K[d.devanture][1], DEVANTURE.x, DEVANTURE.y, DEVANTURE.w, 0, '', 'bottle', false);
    html += '<div class="av-layer av-bottle" data-calque="bottle"><div class="av-souris" style="--prof:6">' + htmlPiece(dev, '') + '</div></div>';

    // Calque 4 : les infos de l'API (remplies plus tard) et le bouton de la diapo
    let fleche = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
    if (d.cle === '') {
      fleche = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    }
    let label = d.cta + ' de ' + d.onglet;
    if (d.cle === '') { label = 'Commander à ma table'; }
    html += '<div class="av-layer" data-calque="infos"><div class="av-infos" style="color:' + d.ui + '">' +
      '<span class="av-live" style="display:contents"></span>' +
      '<button type="button" class="av-cta" data-cta="' + i + '" aria-label="' + label + '" style="--cta-fond:' + d.ui + ';--cta-txt:' + d.ctaTxt + '">' + d.cta + fleche + '</button>' +
      '</div></div>';

    // Calques 5 et 6 : les pictos nets, puis les grands flous dans les coins
    let nets = '';
    let flous = '';
    for (let j = 0; j < d.pieces.length; j++) {
      if (d.pieces[j].calque === 'corner') {
        flous += htmlPiece(d.pieces[j], '');
      } else {
        nets += htmlPiece(d.pieces[j], '');
      }
    }
    html += '<div class="av-layer" data-calque="fruit"><div class="av-souris" style="--prof:22">' + nets + '</div></div>';
    html += '<div class="av-layer av-corner" data-calque="corner"><div class="av-souris" style="--prof:40">' + flous + '</div></div>';
    html += '</div></section>';
  }
  stage.innerHTML = html;
  scene.diapos = stage.querySelectorAll('.av-slide');

  // Les onglets
  let onglets = '';
  for (let i = 0; i < DIAPOS.length; i++) {
    onglets += '<button type="button" data-diapo="' + i + '">' + DIAPOS[i].onglet + '</button>';
  }
  onglets += '<span class="av-line" aria-hidden="true"></span>';
  document.getElementById('avTabs').innerHTML = onglets;
}

/* ---------- 4. Mise à l'échelle ---------- */

// Mesure un mot avec un canvas (police à 100 px) : largeur d'encre, hauteur des capitales,
// et position de la ligne de base quand line-height vaut 1
const canvas = document.createElement('canvas').getContext('2d');
function mesurer(d) {
  let police = '900 100px Archivo';
  canvas.fontStretch = 'normal';
  if (d.police === 'avenue') { canvas.fontStretch = 'expanded'; }
  if (d.police === 'yoru') { police = '900 100px Unbounded'; }
  if (d.police === 'braises') { police = '900 100px "Big Shoulders Display"'; }
  if (d.police === 'escale') { police = 'italic 400 100px "Instrument Serif"'; }
  if (d.police === 'spot') { police = '900 100px Outfit'; }
  if (d.police === 'fika') { police = '900 100px Fraunces'; }
  canvas.font = police;
  const m = canvas.measureText(d.mot);
  const h = canvas.measureText('H');
  // La largeur est mesurée dans la page (le canvas ne gère pas la largeur 125 % d'Archivo)
  const regle = document.getElementById('avRegle');
  regle.className = 'av-word f-' + d.police;
  regle.textContent = d.mot;
  const encre = regle.getBoundingClientRect().width / 100;
  const capitale = h.actualBoundingBoxAscent / 100;
  const haut = m.fontBoundingBoxAscent / 100;
  const bas = m.fontBoundingBoxDescent / 100;
  // line-height: 1 : la zone du texte (haut + bas) est centrée dans une ligne de 1em
  const ligneDeBase = (1 - (haut + bas)) / 2 + haut;
  return { encre: encre, capitale: capitale, ligneDeBase: ligneDeBase };
}

// Taille du grand mot : 445 px par défaut, plus petit (et plus serré) s'il est trop long
function placerMot(i) {
  const d = DIAPOS[i];
  const el = scene.diapos[i].querySelector('.av-word');
  const m = mesurer(d);
  const lettres = d.mot.length - 1;
  let espacement = 0.005;
  let taille = 445;
  let limite = 1330;
  let cible = 1400;
  if (scene.mobile) {
    let visible = window.innerWidth / scene.u;
    if (visible > 1440) { visible = 1440; }
    limite = visible * 0.92;
    cible = visible * 0.92;
  }
  if (taille * (m.encre + lettres * espacement) > limite) {
    espacement = -0.035;
    taille = cible / (m.encre + lettres * espacement);
    if (taille > 445) { taille = 445; }
  }
  // Tous les mots sont centrés sur la même ligne (y = 403,5 du cadre)
  const base = 403.5 + m.capitale * taille / 2;
  const haut = base - m.ligneDeBase * taille;
  el.style.fontSize = 'calc(' + taille.toFixed(1) + ' * var(--u))';
  el.style.letterSpacing = espacement + 'em';
  el.style.top = 'calc(' + haut.toFixed(1) + ' * var(--u))';
}

function mettreAEchelle() {
  const l = hero.clientWidth;
  const h = hero.clientHeight;
  scene.mobile = l <= 820 || h > l;
  if (scene.mobile) {
    scene.u = Math.min(l / 640, (h - 200) / 620);
    hero.style.setProperty('--fy', '8px');
  } else {
    scene.u = Math.min(l / 1440, h / 900);
    hero.style.setProperty('--fy', '0px');
  }
  hero.style.setProperty('--u', scene.u + 'px');
  for (let i = 0; i < DIAPOS.length; i++) {
    placerMot(i);
  }
  placerSoulignement(false);
}

/* ---------- 5. Onglets, couleurs de l'interface ---------- */
function placerSoulignement(anime) {
  const onglets = document.querySelectorAll('#avTabs [data-diapo]');
  const ligne = document.querySelector('#avTabs .av-line');
  const actif = onglets[scene.actuelle];
  if (!anime || mouvementReduit) {
    ligne.style.transition = 'none';
  } else {
    ligne.style.transition = '';
  }
  ligne.style.width = actif.offsetWidth + 'px';
  ligne.style.transform = 'translateX(' + actif.offsetLeft + 'px)';
  for (let i = 0; i < onglets.length; i++) {
    if (i === scene.actuelle) {
      onglets[i].setAttribute('aria-current', 'true');
    } else {
      onglets[i].removeAttribute('aria-current');
    }
  }
}

function appliquerCouleurs(i) {
  const d = DIAPOS[i];
  hero.style.backgroundColor = d.bg;
  hero.style.setProperty('--ui', d.ui);
  // La barre du haut (dans site.js / style.css) prend les mêmes couleurs que la diapo
  document.documentElement.style.setProperty('--hero-ui', d.ui);
  document.documentElement.style.setProperty('--hero-bg', d.bg);
  // Deux logos superposés : on montre celui qui se lit sur ce fond
  if (d.logo === 'nuit') {
    document.getElementById('avLogoNuit').style.opacity = '1';
    document.getElementById('avLogoBlanc').style.opacity = '0';
  } else {
    document.getElementById('avLogoNuit').style.opacity = '0';
    document.getElementById('avLogoBlanc').style.opacity = '1';
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) { meta.setAttribute('content', d.bg); }
}

/* ---------- 6. La transition entre deux diapos ---------- */
function lisse(k) { return k * k * (3 - 2 * k); }

// Pourcentage de recouvrement à l'instant t (0 à 1), d'après le tableau mesuré
function recouvrement(t) {
  if (t <= 0) { return 0; }
  if (t >= 1) { return 1; }
  for (let i = 1; i < COUVRE_T.length; i++) {
    if (t <= COUVRE_T[i]) {
      const k = (t - COUVRE_T[i - 1]) / (COUVRE_T[i] - COUVRE_T[i - 1]);
      return COUVRE_C[i - 1] + (COUVRE_C[i] - COUVRE_C[i - 1]) * lisse(k);
    }
  }
  return 1;
}

function calquesDe(slide) {
  return slide.querySelectorAll('[data-calque]');
}

function deplacer(slide, decalage) {
  // decalage(nom du calque) → décalage en pixels
  const calques = calquesDe(slide);
  for (let i = 0; i < calques.length; i++) {
    calques[i].style.transform = 'translateX(' + decalage(calques[i].dataset.calque).toFixed(1) + 'px)';
  }
}

function nettoyer(slide) {
  slide.style.clipPath = '';
  const calques = calquesDe(slide);
  for (let i = 0; i < calques.length; i++) {
    calques[i].style.transform = '';
  }
}

function allerDiapo(cible, sens) {
  if (scene.enCours || cible === scene.actuelle) { return; }
  const avant = scene.diapos[scene.actuelle];
  const apres = scene.diapos[cible];
  scene.actuelle = cible;
  scene.prochain = Date.now() + AUTO;
  placerSoulignement(true);
  appliquerCouleurs(cible);

  // Sans animation : on change tout de suite
  if (mouvementReduit) {
    avant.classList.remove('is-current');
    apres.classList.add('is-current');
    return;
  }

  scene.enCours = true;
  apres.classList.add('is-next');
  const largeur = 1440 * scene.u;
  const debut = performance.now();

  function image(maintenant) {
    const t = (maintenant - debut) / DUREE;
    const c = recouvrement(t);

    // L'ancienne diapo est recouverte (vers la gauche si on avance) et glisse un peu
    if (t < 1) {
      if (sens > 0) {
        avant.style.clipPath = 'inset(0 ' + (c * 100).toFixed(2) + '% 0 0)';
      } else {
        avant.style.clipPath = 'inset(0 0 0 ' + (c * 100).toFixed(2) + '%)';
      }
      deplacer(avant, function () { return -sens * c * 0.14 * largeur; });
    } else {
      avant.classList.remove('is-current');
      nettoyer(avant);
    }

    // La nouvelle arrive à partir de la moitié, chaque calque à sa vitesse
    let k = (t - 0.5) / 0.42;
    if (k < 0) { k = 0; }
    if (k > 1) { k = 1; }
    const reste = (1 - k) * (1 - k); // il reste (1 - k)² du chemin à faire (ralentit à l'arrivée)
    deplacer(apres, function (nom) { return sens * reste * PROFONDEUR[nom] * largeur; });

    if (t < 1 || k < 1) {
      requestAnimationFrame(image);
    } else {
      apres.classList.remove('is-next');
      apres.classList.add('is-current');
      nettoyer(apres);
      scene.enCours = false;
    }
  }
  requestAnimationFrame(image);
}

function suivante() {
  let i = scene.actuelle + 1;
  if (i >= DIAPOS.length) { i = 0; }
  allerDiapo(i, 1);
}
function precedente() {
  let i = scene.actuelle - 1;
  if (i < 0) { i = DIAPOS.length - 1; }
  allerDiapo(i, -1);
}
// Après une action de l'utilisateur, le défilement automatique attend 6 s
function actionUtilisateur() {
  scene.prochain = Date.now() + PAUSE;
}

/* ---------- 7. Entrée de la page ---------- */
function entree() {
  const premiere = scene.diapos[0];
  premiere.classList.add('is-current');
  appliquerCouleurs(0);
  scene.prochain = Date.now() + AUTO;
  mettreAEchelle();
  if (mouvementReduit) {
    hero.classList.remove('is-loading');
    return;
  }
  // Les calques de la 1re diapo arrivent de la droite
  const largeur = 1440 * scene.u;
  deplacer(premiere, function (nom) { return PROFONDEUR[nom] * largeur; });
  const calques = calquesDe(premiere);
  premiere.offsetWidth; // force le navigateur à appliquer la position de départ
  for (let i = 0; i < calques.length; i++) {
    calques[i].style.transition = 'transform 900ms cubic-bezier(.22, .8, .3, 1)';
    calques[i].style.transform = 'translateX(0)';
  }
  setTimeout(function () {
    for (let i = 0; i < calques.length; i++) { calques[i].style.transition = ''; }
    nettoyer(premiere);
  }, 950);

  // L'interface monte, élément par élément (250 ms, puis +80 ms à chaque fois)
  const elements = hero.querySelectorAll('.av-rise');
  for (let i = 0; i < elements.length; i++) {
    elements[i].style.transitionDelay = (250 + i * 80) + 'ms';
  }
  requestAnimationFrame(function () {
    hero.classList.remove('is-loading');
  });
  setTimeout(function () {
    for (let i = 0; i < elements.length; i++) { elements[i].style.transitionDelay = ''; }
  }, 3000);
}

/* ---------- 8. Les infos en direct depuis l'API ---------- */
function pastille(texte, direct) {
  let html = '<span class="av-pill">';
  if (direct) { html += '<span class="av-dot" aria-hidden="true"></span>'; }
  return html + texte + '</span>';
}

function afficherInfos() {
  for (let i = 0; i < DIAPOS.length; i++) {
    const zone = scene.diapos[i].querySelector('.av-live');
    let cle = DIAPOS[i].cle;
    if (cle === '') { cle = 'avenue'; }
    const info = scene.infos[cle];
    if (!info) { continue; }
    zone.innerHTML = info;
  }
}

// GET /stands donne l'attente ; GET /menus donne tous les plats (une ligne par version)
function chargerInfos() {
  Promise.all([
    fetch(API + '/stands').then(lireReponse),
    fetch(API + '/menus').then(lireReponse)
  ]).then(function (reponses) {
    const stands = reponses[0].stands;
    const lignes = reponses[1].plats;
    let totalPlats = 0;
    let totalVegan = 0;

    for (let i = 0; i < stands.length; i++) {
      const s = stands[i];
      const cle = cleDuStand(s.id);
      const noms = [];
      let prixMin = 0;
      for (let j = 0; j < lignes.length; j++) {
        const l = lignes[j];
        if (l.stand_id !== s.id || !l.disponible) { continue; }
        if (!contient(noms, l.nom)) { noms.push(l.nom); }
        if (prixMin === 0 || l.prix < prixMin) { prixMin = l.prix; }
        if (l.regime === 'vegan') { totalVegan++; }
      }
      totalPlats += noms.length;
      scene.infos[cle] = pastille('≈ ' + s.attente_min + ' min d\'attente', true) +
        pastille(noms.length + ' plats') + pastille('dès ' + euros(prixMin));
    }
    scene.infos.avenue = pastille(stands.length + ' stands ouverts', true) +
      pastille(totalPlats + ' plats') + pastille(totalVegan + ' versions vegan');
    afficherInfos();
  }).catch(function () {
    // API injoignable : on n'affiche simplement pas les infos, le reste marche
  });
}

/* ---------- 10. Les événements ---------- */
hero.addEventListener('click', function (e) {
  const onglet = e.target.closest('[data-diapo]');
  if (onglet) {
    actionUtilisateur();
    const i = Number(onglet.dataset.diapo);
    if (i > scene.actuelle) { allerDiapo(i, 1); }
    if (i < scene.actuelle) { allerDiapo(i, -1); }
    return;
  }
  if (e.target.closest('#avNext')) { actionUtilisateur(); suivante(); return; }
  if (e.target.closest('#avPrev')) { actionUtilisateur(); precedente(); return; }
  // Le bouton de la diapo : L'Avenue ouvre la commande, un stand fait descendre jusqu'à sa carte
  const cta = e.target.closest('[data-cta]');
  if (cta) {
    const cle = DIAPOS[Number(cta.dataset.cta)].cle;
    if (cle === '') {
      changerVue('order');
      allerA('restos');
    } else {
      const section = document.getElementById('stand-' + cle);
      if (section) { section.scrollIntoView({ behavior: 'smooth' }); }
    }
  }
});

// Effet de profondeur : les calques suivent un peu la souris (--mx et --my vont de -1 à 1)
hero.addEventListener('pointermove', function (e) {
  if (mouvementReduit || e.pointerType !== 'mouse') { return; }
  const mx = (e.clientX / hero.clientWidth - 0.5) * 2;
  const my = (e.clientY / hero.clientHeight - 0.5) * 2;
  hero.style.setProperty('--mx', mx.toFixed(3));
  hero.style.setProperty('--my', my.toFixed(3));
});

// Clavier : flèches gauche / droite quand l'accueil est visible
document.addEventListener('keydown', function (e) {
  if (hero.offsetParent === null || window.scrollY > hero.clientHeight / 2) { return; }
  const balise = document.activeElement.tagName;
  if (balise === 'INPUT' || balise === 'SELECT' || balise === 'TEXTAREA') { return; }
  if (e.key === 'ArrowRight') { actionUtilisateur(); suivante(); }
  if (e.key === 'ArrowLeft') { actionUtilisateur(); precedente(); }
});

// Glisser du doigt (ou de la souris) : vers la gauche = suivante
let depart = null;
document.getElementById('avStage').addEventListener('pointerdown', function (e) {
  depart = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', function (e) {
  if (!depart) { return; }
  const dx = e.clientX - depart.x;
  const dy = e.clientY - depart.y;
  depart = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
    actionUtilisateur();
    if (dx < 0) { suivante(); } else { precedente(); }
  }
});

// Défilement automatique : seulement si l'accueil est visible et que personne n'y touche.
// La petite barre du bas se remplit pendant l'attente.
const barreAuto = document.getElementById('avProgress');
setInterval(function () {
  const maintenant = Date.now();
  if (document.hidden || hero.offsetParent === null || window.scrollY > hero.clientHeight / 2) {
    scene.prochain = maintenant + AUTO;
    return;
  }
  let reste = (scene.prochain - maintenant) / AUTO;
  if (reste > 1) { reste = 1; }
  if (reste < 0) { reste = 0; }
  barreAuto.style.transform = 'scaleX(' + (1 - reste).toFixed(3) + ')';
  if (maintenant >= scene.prochain && !scene.enCours) {
    suivante();
  }
}, 50);

window.addEventListener('resize', mettreAEchelle);

/* ---------- 11. Démarrage ---------- */
construireDiapos();
mettreAEchelle();
chargerInfos();

// On attend les polices (sinon les mots seraient mesurés avec une police de secours)
const polices = [
  '900 100px Archivo', '900 100px Unbounded', '900 100px "Big Shoulders Display"',
  'italic 400 100px "Instrument Serif"', '900 100px Outfit', '900 100px Fraunces'
];
const chargements = [];
for (let i = 0; i < polices.length; i++) {
  chargements.push(document.fonts.load(polices[i]));
}
let demarre = false;
function lancer() {
  if (demarre) { return; }
  demarre = true;
  entree();
}
Promise.all(chargements).then(lancer, lancer);
setTimeout(lancer, 3000); // sécurité : on démarre quand même au bout de 3 s
