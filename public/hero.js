/* =========================================================
   L'AVENUE · accueil en plein écran (slider des 6 univers)
   - 6 diapos : L'Avenue, puis les 5 stands, chacune dans sa charte
   - au centre : le grand nom du stand ; autour : ses pictos qui flottent
   - changement de diapo : la diapo actuelle se fait « recouvrir » de droite
     à gauche (clip-path), la suivante arrive avec un effet de profondeur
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
  flamme:     ['kit/99-formes/flamme.svg', 110 / 80],
  // Les aliments de chaque stand : photos détourées (images IA Canva), une par case carrée
  phRamen:     ['kit/aliments/photo/ramen.webp', 1],
  phBao:       ['kit/aliments/photo/bao.webp', 1],
  phGyoza:     ['kit/aliments/photo/gyoza.webp', 1],
  phOnigiri:   ['kit/aliments/photo/onigiri.webp', 1],
  phBurger:    ['kit/aliments/photo/burger.webp', 1],
  phFrites:    ['kit/aliments/photo/frites.webp', 1],
  phTacos:     ['kit/aliments/photo/tacos.webp', 1],
  phAvocat:    ['kit/aliments/photo/avocat.webp', 1],
  phPiment:    ['kit/aliments/photo/piment.webp', 1],
  phCitron:    ['kit/aliments/photo/citron.webp', 1],
  phBanane:    ['kit/aliments/photo/banane.webp', 1],
  phPoke:      ['kit/aliments/photo/poke.webp', 1],
  phKanelbulle: ['kit/aliments/photo/kanelbulle.webp', 1],
  phLatte:     ['kit/aliments/photo/latte.webp', 1],
  phCookie:    ['kit/aliments/photo/cookie.webp', 1],
  phBubbletea: ['kit/aliments/photo/bubble-tea.webp', 1]
};

function p(cle, x, y, w, r, tint, calque, miroir) {
  return piece(K[cle][0], K[cle][1], x, y, w, r, tint, calque, miroir === true);
}

// bg : fond ; mot : couleur du grand mot ; ui : couleur des textes (contraste AA vérifié)
// logo : version du logo L'Avenue dans la barre ('nuit' ou 'blanc')
// cle : stand vers lequel mène le bouton ('' = L'Avenue : le bouton ouvre la commande)
// ctaTxt : couleur du texte du bouton (le fond du bouton est la couleur ui)
// barre : fond de la barre du haut si la couleur de la diapo ne donne pas 4,5:1 avec le texte (Braises)
const DIAPOS = [
  {
    cle: '', onglet: 'L\'Avenue', mot: 'L\'AVENUE', police: 'avenue',
    bg: '#F16FAA', couleurMot: '#1F2937', ui: '#1F2937', puce: '#F16FAA', logo: 'nuit',
    cta: 'Commander', ctaTxt: '#F16FAA',
    pieces: [
      p('phRamen',       350, 120, 190,  -8, '', 'fruit'),
      p('phBurger',      930, 180, 190,   8, '', 'fruit'),
      p('phTacos',       250, 440, 220,  -6, '', 'fruit'),
      p('phBubbletea',  1230, 380, 170,  10, '', 'fruit'),
      p('phCookie',      950, 560, 160, -10, '', 'fruit'),
      p('phAvocat',      -40, 540, 300, -14, '', 'corner'),
      p('phCitron',     1260,   0, 250,  18, '', 'corner')
    ]
  },
  {
    cle: 'yoru', onglet: 'Yoru', mot: 'YORU', police: 'yoru',
    bg: '#7A5AB8', couleurMot: '#EAE2D3', ui: '#FFFFFF', puce: '#7A5AB8', logo: 'blanc',
    cta: 'Voir la carte', ctaTxt: '#7A5AB8',
    pieces: [
      p('phOnigiri',     360, 130, 170,  -8, '', 'fruit'),
      p('phGyoza',       930, 190, 200,   8, '', 'fruit'),
      p('phRamen',       240, 420, 230,  -6, '', 'fruit'),
      p('phBao',        1210, 410, 190,  10, '', 'fruit'),
      p('phOnigiri',     980, 570, 150,  12, '', 'fruit'),
      p('phRamen',       -50, 550, 320,   0, '', 'corner'),
      p('phGyoza',      1260,   0, 260,  20, '', 'corner')
    ]
  },
  {
    cle: 'braises', onglet: 'Braises', mot: 'BRAISES', police: 'braises',
    bg: '#E5462F', couleurMot: '#F7E9D8', ui: '#FFFFFF', puce: '#E5462F', logo: 'blanc', barre: '#BF3220',
    cta: 'Voir la carte', ctaTxt: '#BF3220',
    pieces: [
      p('phFrites',      360, 120, 170, -10, '', 'fruit'),
      p('phPiment',      950, 200, 170,   8, '', 'fruit'),
      p('phBurger',      240, 430, 230,  -6, '', 'fruit'),
      p('phFrites',     1230, 400, 170,  12, '', 'fruit'),
      p('phPiment',      950, 580, 160, -14, '', 'fruit'),
      p('phBurger',      -40, 550, 310, -10, '', 'corner'),
      p('phFrites',     1270,   0, 240,  18, '', 'corner')
    ]
  },
  {
    cle: 'escale', onglet: 'L\'Escale', mot: 'L\'Escale', police: 'escale',
    bg: '#0F5A66', couleurMot: '#F2ECDF', ui: '#F2ECDF', puce: '#0F5A66', logo: 'blanc',
    cta: 'Voir la carte', ctaTxt: '#0F5A66',
    pieces: [
      p('phCitron',      370, 140, 150,   0, '', 'fruit'),
      p('phPiment',      930, 200, 190, -12, '', 'fruit'),
      p('phTacos',       240, 440, 240,  -8, '', 'fruit'),
      p('phAvocat',     1230, 390, 170,  12, '', 'fruit'),
      p('phCitron',      960, 580, 140,  18, '', 'fruit'),
      p('phAvocat',      -40, 540, 300, -10, '', 'corner'),
      p('phTacos',      1260,   0, 260,   0, '', 'corner')
    ]
  },
  {
    cle: 'spot', onglet: 'Spot', mot: 'SPOT', police: 'spot',
    bg: '#63C4F5', couleurMot: '#1A365D', ui: '#1A365D', puce: '#63C4F5', logo: 'nuit',
    cta: 'Voir la carte', ctaTxt: '#63C4F5',
    pieces: [
      p('phBanane',      350, 140, 190, -10, '', 'fruit'),
      p('phAvocat',      950, 190, 170,  10, '', 'fruit'),
      p('phPoke',        250, 440, 230,  -6, '', 'fruit'),
      p('phBanane',     1220, 400, 180,  14, '', 'fruit', true),
      p('phAvocat',      960, 580, 150, -16, '', 'fruit'),
      p('phPoke',        -50, 560, 320,   0, '', 'corner'),
      p('phBanane',     1260,   0, 250,  20, '', 'corner')
    ]
  },
  {
    cle: 'fika', onglet: 'Fika', mot: 'fika', police: 'fika',
    bg: '#F6D365', couleurMot: '#5A3825', ui: '#5A3825', puce: '#F6D365', logo: 'nuit',
    cta: 'Voir la carte', ctaTxt: '#F6D365',
    pieces: [
      p('phLatte',       370, 140, 160,   0, '', 'fruit'),
      p('phKanelbulle',  940, 190, 180,  10, '', 'fruit'),
      p('phCookie',      250, 440, 210,  -8, '', 'fruit'),
      p('phLatte',      1230, 410, 170,  10, '', 'fruit'),
      p('phKanelbulle',  960, 580, 160, -14, '', 'fruit'),
      p('phCookie',      -40, 560, 300,   0, '', 'corner'),
      p('phKanelbulle', 1270,   0, 250,  20, '', 'corner')
    ]
  },
  {
    cle: 'fizz', onglet: 'Fizz', mot: 'FIZZ', police: 'fizz',
    bg: '#B6E03C', couleurMot: '#1F2937', ui: '#1F2937', puce: '#B6E03C', logo: 'nuit',
    cta: 'Voir la carte', ctaTxt: '#B6E03C',
    pieces: [
      p('phCitron',      370, 130, 160,  -8, '', 'fruit'),
      p('phBubbletea',   930, 180, 190,   8, '', 'fruit'),
      p('phBubbletea',   250, 440, 220,  -6, '', 'fruit'),
      p('phCitron',     1230, 400, 170,  12, '', 'fruit'),
      p('phBubbletea',   960, 570, 150,  12, '', 'fruit'),
      p('phCitron',      -50, 550, 300, -14, '', 'corner'),
      p('phBubbletea',  1260,   0, 250,  18, '', 'corner')
    ]
  }
];

// Les ombres au sol, sous les pictos (x, y, largeur, hauteur)
const OMBRES = [
  [345, 650, 170, 24],
  [1318, 638, 160, 22],
  [1045, 760, 150, 22]
];

// Les calques d'une diapo, du fond vers l'avant, et leur effet de profondeur
// (plus le chiffre est grand, plus le calque arrive de loin pendant la transition)
const CALQUES = ['word', 'shadow', 'infos', 'fruit', 'corner'];
const PROFONDEUR = { word: 0.40, shadow: 0.30, infos: 0.35, fruit: 0.55, corner: 0.75 };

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
  survol: false,          // souris sur l'accueil ou focus dedans : le défilement automatique attend
  pauseManuelle: false,   // bouton pause (WCAG 2.2.2 : on peut arrêter ce qui bouge tout seul)
  enCours: false,         // vrai pendant une transition : un clic sur une flèche attend la fin (scene.suite)
  prochain: Date.now() + 60000, // heure du prochain passage automatique (fixée au démarrage)
  u: 1,                   // taille d'une unité du cadre, en pixels
  suite: null,            // flèche cliquée pendant une transition : jouée juste après
  mobile: false,
  diapos: [],             // les éléments <section> des diapos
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
    html += '<section class="av-slide" data-cle="' + (d.cle || 'avenue') + '" style="background:' + d.bg + '" aria-roledescription="diapositive" ' +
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

    // Calque 3 : l'accroche (seulement sur la diapo L'Avenue)
    let accroche = '';
    if (d.cle === '') {
      accroche = '<p class="av-accroche">Le food court healthy &amp; veggie à Melun. Ouverture le samedi 3 avril 2027.</p>';
    }
    html += '<div class="av-layer" data-calque="infos"><div class="av-infos" style="color:' + d.ui + '">' + accroche + '</div></div>';

    // Calques 4 et 5 : les pictos nets, puis les grands flous dans les coins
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
  if (d.police === 'avenue' || d.police === 'fizz') { canvas.fontStretch = 'expanded'; }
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
  // Sur téléphone la rangée d'onglets défile : l'onglet actif reste visible, centré
  const rangee = document.getElementById('avTabs');
  if (rangee.scrollWidth > rangee.clientWidth) {
    rangee.scrollLeft = actif.offsetLeft - (rangee.clientWidth - actif.offsetWidth) / 2;
  }
  ligne.style.width = actif.offsetWidth + 'px';
  ligne.style.transform = 'translateX(' + actif.offsetLeft + 'px)';
  for (let i = 0; i < onglets.length; i++) {
    if (i === scene.actuelle) {
      onglets[i].setAttribute('aria-current', 'true');
      // Sur téléphone la rangée défile : l'onglet actif (Fizz...) vient se placer au milieu
      const rangee = document.getElementById('avTabs');
      if (rangee.scrollWidth > rangee.clientWidth) {
        rangee.scrollTo({ left: onglets[i].offsetLeft - (rangee.clientWidth - onglets[i].offsetWidth) / 2, behavior: 'smooth' });
      }
    } else {
      onglets[i].removeAttribute('aria-current');
    }
  }
}

// Fond de la barre du haut pour une diapo : sa couleur, ou la version plus foncée si le contraste l'exige
function couleurBarre(d) {
  if (d.barre) { return d.barre; }
  return d.bg;
}

function appliquerCouleurs(i) {
  const d = DIAPOS[i];
  hero.dataset.univers = d.police;   // sert au CSS (ex. fond plus foncé sous les onglets de Braises)
  hero.style.backgroundColor = d.bg;
  hero.style.setProperty('--ui', d.ui);
  // La barre du haut (dans site.js / style.css) prend les mêmes couleurs que la diapo
  document.documentElement.style.setProperty('--hero-ui', d.ui);
  document.documentElement.style.setProperty('--hero-bg', d.bg);
  // Fond de la barre du haut : la couleur de la diapo, ou une version plus foncée si le contraste l'exige
  document.documentElement.style.setProperty('--hero-barre', couleurBarre(d));
  // Texte du bouton « Commander » de la barre : même couleur que le bouton de la diapo (AA vérifié)
  document.documentElement.style.setProperty('--hero-cta-txt', d.ctaTxt);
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
  const indexAvant = scene.actuelle;
  scene.actuelle = cible;
  scene.prochain = Date.now() + AUTO;
  placerSoulignement(true);

  // Sans animation : on change tout de suite
  if (mouvementReduit) {
    appliquerCouleurs(cible);
    avant.classList.remove('is-current');
    apres.classList.add('is-current');
    return;
  }

  scene.enCours = true;
  apres.classList.add('is-next');
  const largeur = 1440 * scene.u;
  const debut = performance.now();
  // La barre du haut change de couleur avec le rideau (même coupure que la diapo), pas avant
  const barreAvant = couleurBarre(DIAPOS[indexAvant]);
  const barreApres = couleurBarre(DIAPOS[cible]);
  let couleursFaites = false;

  function image(maintenant) {
    const t = (maintenant - debut) / DUREE;
    const c = recouvrement(t);

    // Les couleurs de l'interface (barre, onglets, flèches) passent quand le rideau est à la moitié
    if (!couleursFaites && c >= 0.5) {
      appliquerCouleurs(cible);
      couleursFaites = true;
    }
    // Fond de la barre du haut : l'ancienne couleur d'un côté de la coupure, la nouvelle de l'autre
    const racine = document.documentElement.style;
    if (t < 1) {
      let coupe = (1 - c) * 100;     // en avançant, le rideau arrive par la droite
      let degrade = 'linear-gradient(90deg, ' + barreAvant + ' ' + coupe.toFixed(2) + '%, ' + barreApres + ' ' + coupe.toFixed(2) + '%)';
      if (sens < 0) {
        coupe = c * 100;             // en reculant, il arrive par la gauche
        degrade = 'linear-gradient(90deg, ' + barreApres + ' ' + coupe.toFixed(2) + '%, ' + barreAvant + ' ' + coupe.toFixed(2) + '%)';
      }
      racine.setProperty('--hero-degrade', degrade);
    } else {
      racine.removeProperty('--hero-degrade');
    }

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
      // Un clic sur une flèche pendant le mouvement est gardé et joué à la fin
      if (scene.suite) {
        const suite = scene.suite;
        scene.suite = null;
        suite();
      }
    }
  }
  requestAnimationFrame(image);
}

function suivante() {
  if (scene.enCours) { scene.suite = suivante; return; }
  let i = scene.actuelle + 1;
  if (i >= DIAPOS.length) { i = 0; }
  allerDiapo(i, 1);
}
function precedente() {
  if (scene.enCours) { scene.suite = precedente; return; }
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

/* ---------- 10. Les événements ---------- */
hero.addEventListener('click', function (e) {
  const onglet = e.target.closest('#avTabs [data-diapo]');
  if (onglet) {
    actionUtilisateur();
    const i = Number(onglet.dataset.diapo);
    if (i > scene.actuelle) { allerDiapo(i, 1); }
    if (i < scene.actuelle) { allerDiapo(i, -1); }
    return;
  }
  if (e.target.closest('#avNext')) { actionUtilisateur(); suivante(); return; }
  if (e.target.closest('#avPrev')) { actionUtilisateur(); precedente(); return; }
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

// Pause : le défilement automatique s'arrête quand la souris est sur l'accueil, quand le focus
// y est (clavier), ou avec le bouton pause. Avec « mouvement réduit », il démarre en pause.
const boutonPause = document.getElementById('avPause');
function majPause() {
  boutonPause.setAttribute('aria-pressed', String(scene.pauseManuelle));
  if (scene.pauseManuelle) {
    boutonPause.setAttribute('aria-label', 'Relancer le défilement des univers');
  } else {
    boutonPause.setAttribute('aria-label', 'Mettre en pause le défilement des univers');
  }
}
boutonPause.addEventListener('click', function () {
  scene.pauseManuelle = !scene.pauseManuelle;
  majPause();
});
hero.addEventListener('pointerenter', function (e) {
  if (e.pointerType === 'mouse') { scene.survol = true; }
});
hero.addEventListener('pointerleave', function () { scene.survol = false; });
hero.addEventListener('focusin', function () { scene.survol = true; });
hero.addEventListener('focusout', function (e) {
  if (!hero.contains(e.relatedTarget)) { scene.survol = false; }
});
if (mouvementReduit) {
  scene.pauseManuelle = true;
}
majPause();

// Défilement automatique : seulement si l'accueil est visible et que personne n'y touche.
// La petite barre du bas se remplit pendant l'attente.
const barreAuto = document.getElementById('avProgress');
setInterval(function () {
  const maintenant = Date.now();
  if (scene.pauseManuelle || scene.survol || document.hidden || hero.offsetParent === null || window.scrollY > hero.clientHeight / 2) {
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
