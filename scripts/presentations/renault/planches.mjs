/** Les planches de Main levée : un tableau de { alt, html }. `signe(nom, taille, style)` dessine un signe à deux traits. */
const img = (nom, style = '', ext = 'jpg') => `<div class="image" style="background-image:url(images/${nom}.${ext});${style}"></div>`;
const plein = (nom, style = '') => `<div class="plein" style="background-image:url(images/${nom}.jpg);${style}"></div>`;
const face = (nom, x, y, l) => img(`f-${nom}`, `left:${x}px;top:${y}px;width:${l}px;height:${Math.round((l * 104) / 82)}px`, 'png');
const en = (x, y, l, html, balise = 'div') => `<${balise} style="left:${x}px;top:${y}px;width:${l}px">${html}</${balise}>`;

export const planches = (signe) => {
  let page = 0;
  const p = (partie, alt, html, classe = '') => {
    // Sur une image claire en bas, pas de pied de page.
    page += 1;
    return { alt, html: `<section class="${classe}">${html}${classe.includes('nu') ? '' : `<div class="pied"><p>${partie}</p><p>${page}</p></div>`}</section>` };
  };
  // Sommet de chaque pièce sur l'éclaté (copilote.py, vue eclatel, ecarte=1), en pixels pour 1920 de large.
  const PIECES = [['Coque', 668, 104], ['Carte et micros', 908, 198], ['Cadre', 1180, 205], ['Dalle', 1342, 264], ['Verre fumé', 1520, 282], ['Charnière à ressort', 790, 716, 1], ['Logement', 450, 902, 1]].map(([nom, x, y, bas]) => ({ nom, bas, x: Math.round(150 + x * 0.94), y: Math.round(90 + y * 0.94) }));
  /** Trois lignes : l'idée en grand, sa précision en regard. */
  const lignes = (l, y = 330, h = 210) => l.map(([t, d], i) => `<svg class="trait" viewBox="0 0 1920 1080"><path d="M90 ${y + i * h}H1830"/></svg>${en(90, y + 44 + i * h, 960, `<h3 style="font-size:76px;letter-spacing:-0.04em">${t}</h3>`)}${en(1130, y + 50 + i * h, 660, `<p>${d}</p>`)}`).join('');
  const mur = [['Trois messages', 1], ['« Un trajet plus tranquille »', 0], ['Pneus 2,4 bar', 1], ['Camille a appelé', 2], ['Mise à jour disponible', 1], ['Zone encombrée à 2 km', 0], ['Batterie 18 %', 2], ['Nouvel épisode', 1], ['Pluie dans 10 min', 2], ['Bluetooth connecté', 1], ['Par les quais, +3 min', 0], ['Révision dans 900 km', 2], ['Parking à −20 %', 1], ['Ligne droite', 0], ['Longue route demain', 2], ['Habitacle 21°', 1]];
  const usages = [['Navigation', 43.5], ['Musique', 26.1], ['Communication', 17.4], ['Info-trafic', 8.7], ['Autre', 4.3]];
  const nb = (n) => String(n).replace('.', ',');

  return [
    p('', 'Couverture : « Main levée ». Le tableau de bord vu du siège du conducteur, le losange debout sur la planche de bord.', `
      ${plein('tableau')}
      <h1 style="left:78px;top:96px">Main levée</h1>
      <p class="chapo fort" style="left:92px;top:374px;width:620px">Un copilote qui propose. Le&nbsp;dernier mot reste au&nbsp;volant.</p>
      <p style="left:1310px;top:112px;width:520px;text-align:right">Projet d’entreprise pour Renault<br>CY École de Design, 2024</p>`, 'noir nu'),
    p('Problématique', '« Comment créer le Fosbury de l’interaction de la mobilité ? » Le losange passe la barre de dos, instant par instant.', `
      ${plein('saut', 'inset:-84px 0 auto;height:1080px')}
      <h2 class="grand" style="left:86px;top:84px;width:900px;font-size:90px">Comment créer le Fosbury de l’interaction de la mobilité&nbsp;?</h2>`),
    p('Problématique', 'Mexico, 1968 : Dick Fosbury passe la barre de dos. Ici, on tourne le dos à l’écran.', `
      ${en(90, 96, 760, '<h2>Mexico, 1968.</h2>')}
      ${en(90, 250, 700, '<p class="chapo">Dick Fosbury passe la barre de&nbsp;dos. 2,24&nbsp;m, record olympique. Douze ans plus tard, 13&nbsp;finalistes sur&nbsp;16 sautent comme&nbsp;lui.</p>')}
      ${en(1000, 96, 830, '<h2>Ici, on tourne le dos à&nbsp;l’écran.</h2>')}
      ${en(1000, 360, 760, '<p class="chapo">L’information vient au regard. La main ne quitte plus le&nbsp;volant.</p>')}
      <svg class="trait" viewBox="0 0 1920 1080"><path d="M0 900H1920M420 900V640M428 900V640"/><path d="M396 636H452" stroke-width="8"/></svg>
      ${face('veille', 1290, 566, 262)}`),
    p('Recherche', 'Deux relevés de l’habitacle : ce qu’on touche le plus, le volant et le levier ; ce qu’on regarde le plus, l’écran et le compteur.', `
      ${en(90, 90, 1100, '<h2>Où vont la main et&nbsp;l’œil.</h2>')}
      ${img('toucher', 'left:90px;top:330px;width:850px;height:560px;background-size:cover')}
      ${img('regarder', 'left:980px;top:330px;width:850px;height:560px;background-size:cover')}
      ${en(90, 916, 850, '<h3>Ce qu’on touche</h3>')}${en(980, 916, 850, '<h3>Ce qu’on regarde</h3>')}`),
    p('Recherche', 'Cinq phrases d’entretien sur l’habitacle.', `
      ${en(90, 90, 900, '<h2>Ce qu’on nous a&nbsp;dit.</h2>')}
      ${en(90, 310, 1700, '<p class="citation">« J’utilise juste le GPS et Spotify. »</p>')}
      ${en(640, 436, 1200, '<p class="citation">« L’interface est trop chargée. »</p>')}
      ${en(90, 562, 1700, '<p class="citation">« Certains boutons sont peu utiles. »</p>')}
      ${en(640, 688, 1200, '<p class="citation">« Je ne sais pas à quoi ça sert. »</p>')}
      ${en(90, 814, 1700, '<p class="citation">« L’écran n’est pas assez utilisé. »</p>')}`),
    p('Recherche', '87 % des usages tiennent en trois applications : navigation 43,5 %, musique 26,1 %, communication 17,4 %. Info-trafic 8,7 %, autre 4,3 %.', `
      <h2 style="left:74px;top:90px;font-size:400px;line-height:0.8;letter-spacing:-0.06em">87&nbsp;%</h2>
      ${en(1080, 176, 700, '<p class="chapo fort">des usages en voiture tiennent en trois&nbsp;applications.</p>')}
      <div class="barres" style="top:560px">${usages.map(([, v], i) => `<i class="${i > 2 ? 'reste' : ''}" style="flex:${v}"></i>`).join('')}</div>
      ${(() => { let x = 90; return usages.map(([nom, v]) => { const l = (v / 100) * 1708; const h = en(Math.round(x), 836, Math.max(Math.round(l) - 12, 128), `<h3 style="font-size:${v > 10 ? 46 : 32}px">${nb(v)}&nbsp;%</h3><p class="note" style="font-size:${v > 10 ? 28 : 24}px;margin-top:8px">${nom}</p>`); x += l + 8; return h; }).join(''); })()}`),
    p('Recherche', 'Trois problèmes : surinformation, distraction visuelle, interface pas assez intuitive.', `
      ${en(90, 90, 1500, '<h2 class="grand">Surinformation.<br>Distraction visuelle.<br>Interface peu&nbsp;intuitive.</h2>')}
      ${en(90, 740, 1300, '<p class="chapo">Comment épurer l’interface et transformer l’interaction afin de rendre la conduite plus agréable, adaptée et&nbsp;sécuritaire&nbsp;?</p>')}`, 'noir'),
    p('Objectifs', 'Nos objectifs : une nouvelle expérience, une vue centralisée, une interface simplifiée.', `
      ${en(90, 90, 900, '<h2>Nos objectifs</h2>')}
      ${lignes([['Une nouvelle expérience', 'Intuitive et&nbsp;agréable.'], ['Une vue centralisée', 'Pas d’information parasite, l’essentiel au même&nbsp;endroit.'], ['Une interface simplifiée', 'Partir des usages clés, et rien de&nbsp;plus.']])}`),
    p('Solution', 'Vue du conducteur : par-dessus le volant, le losange propose un détour, trois minutes de plus.', `
      ${plein('siege')}
      ${en(90, 90, 900, '<h2>Un losange, dans l’axe du&nbsp;regard.</h2>')}`, 'noir'),
    p('Solution', 'Trois supports, trois rôles : le losange signale, l’écran explique, le volant décide.', `
      ${plein('tableau')}
      ${en(90, 90, 900, '<h2>Trois supports, trois&nbsp;rôles.</h2>')}
      <svg class="trait" viewBox="0 0 1920 1080"><path d="M1123 480V330M1520 610V330M330 640V560"/></svg>
      ${en(930, 214, 400, '<h3 style="text-align:center">Le losange signale.</h3>')}
      ${en(1370, 214, 400, '<h3 style="text-align:center">L’écran explique.</h3>')}
      ${en(150, 490, 400, '<h3>Le volant décide.</h3>')}`, 'noir nu'),
    p('Le losange', 'Gros plan du losange : verre fumé, cadre de métal, 82 par 104 millimètres, 20 millimètres d’épaisseur.', `
      ${plein('macro')}
      ${en(90, 90, 700, '<h2>Il tient dans la&nbsp;paume.</h2>')}
      ${en(90, 830, 420, '<p>82 × 104&nbsp;mm<br>20&nbsp;mm d’épaisseur</p>')}`, 'noir'),
    p('Le losange', 'Éclaté du losange : verre fumé, dalle lumineuse, cadre, carte et ses deux micros, coque, charnière à ressort, logement.', `
      <div class="plein" style="background-image:url(images/eclate.jpg);inset:auto;left:150px;top:90px;width:1805px;height:1015px;background-size:contain;background-repeat:no-repeat"></div>
      ${en(90, 84, 660, '<h2 style="font-size:72px">Vingt millimètres, sept&nbsp;pièces.</h2>')}
      <svg class="trait" viewBox="0 0 1920 1080">${PIECES.map((q) => `<path d="M${q.x} ${q.bas ? `${q.y + 10}V${q.y + 44}` : `${q.y - 12}V150`}"/>`).join('')}</svg>
      ${PIECES.map((q) => `<p class="fort" style="left:${q.x - 4}px;top:${q.bas ? q.y + 48 : 104}px;font-size:28px;white-space:nowrap">${q.nom}</p>`).join('')}`, 'noir'),
    p('Le losange', 'Le mécanisme en trois positions : couché, une pression, debout.', `
      ${en(90, 90, 1100, '<h2>Une pression suffit.</h2>')}
      ${['couche', 'leve', 'debout'].map((n, i) => img(`geste-${n}`, `left:${i * 641}px;top:270px;width:638px;height:480px;background-size:cover`)).join('')}
      ${en(90, 790, 500, '<h3>Couché</h3><p style="margin-top:12px">Il affleure. Les micros sont&nbsp;coupés.</p>')}
      ${en(731, 790, 500, '<h3>Une pression</h3><p style="margin-top:12px">Le ressort le&nbsp;relève.</p>')}
      ${en(1372, 790, 460, '<h3>Debout</h3><p style="margin-top:12px">Il écoute, et on le&nbsp;voit.</p>')}`, 'noir'),
    p('Le losange', 'Onze écrans du losange : veille, écoute, direction, détour, appel, arrivée, recharge, musique, pluie, validé, refusé.', `
      ${en(90, 90, 560, '<h2>Un signe, un chiffre au&nbsp;plus.</h2>')}
      ${en(90, 780, 480, '<p>Pour un coup d’œil de moins de deux secondes, le repère de la sécurité routière&nbsp;américaine.</p>')}
      ${['veille', 'ecoute', 'direction', 'detour', 'appel', 'arrivee', 'recharge', 'musique', 'pluie', 'oui', 'non'].map((n, i) => {
        // Quatre, trois, quatre : les rangs s'emboîtent.
        const [r, c] = i < 4 ? [0, i] : i < 7 ? [1, i - 4 + 0.5] : [2, i - 7];
        return face(n, 620 + c * 303, 110 + r * 194, 290);
      }).join('')}`),
    p('L’IA', 'Seize informations que la voiture connaît ; sept sont écartées, cinq attendront, quatre restent : la demande, la zone encombrée, la route par les quais, la ligne droite.', `
      ${en(90, 80, 1300, '<h2>De tout ce qu’il sait, il ne dit qu’une&nbsp;chose.</h2>')}
      <ul class="mur" style="top:420px">${mur.map(([t, n]) => `<li class="${['', 'non', 'tard'][n]}">${t}</li>`).join('')}</ul>`, 'noir'),
    p('L’IA', 'De la phrase au signe : il entend une préférence, il la relie au trafic, il attend une ligne droite, il propose trois minutes de plus, le conducteur valide ou refuse.', `
      ${en(90, 80, 1300, '<h2>De la phrase au&nbsp;signe.</h2>')}
      <svg class="trait" viewBox="0 0 1920 1080"><path d="M90 640H1830M90 648H1830"/></svg>
      ${en(90, 330, 330, '<h3>Il entend</h3><p style="margin-top:14px">« Je préfère un trajet plus&nbsp;tranquille. »</p>')}
      ${en(450, 330, 310, '<h3>Il relie</h3><p style="margin-top:14px">Une zone encombrée à 2&nbsp;km, une route par les&nbsp;quais.</p>')}
      ${en(810, 330, 310, '<h3>Il attend</h3><p style="margin-top:14px">La fin du virage, puis la ligne&nbsp;droite.</p>')}
      ${en(1170, 330, 310, '<h3>Il propose</h3><p style="margin-top:14px">Une seule question, et ce qu’elle&nbsp;coûte.</p>')}
      ${en(1530, 330, 310, '<h3>On décide</h3><p style="margin-top:14px">Sans réponse, rien ne&nbsp;change.</p>')}
      ${face('ecoute', 90, 700, 210)}${face('detourseul', 450, 700, 210)}${face('direction50', 810, 700, 210)}${face('detour', 1170, 700, 210)}
      ${signe('oui', 120, 'left:1540px;top:772px')}${signe('non', 104, 'left:1710px;top:780px')}`),
    p('L’IA', 'Trois moments, trois réponses : un détour en ligne droite, la direction au carrefour, la recharge à l’arrivée.', `
      ${en(90, 80, 1300, '<h2>Le même savoir, trois&nbsp;moments.</h2>')}
      ${[['detour', 'En ligne droite', 'La route est simple. Une question est&nbsp;possible.'], ['direction50', 'Au carrefour', 'La manœuvre prend toute l’attention. Aucune&nbsp;question.'], ['recharge', 'À l’arrivée', 'La voiture est arrêtée. Ce qui attendait peut&nbsp;sortir.']].map(([f, t, d], i) => face(f, 90 + i * 640, 330, 330) + en(90 + i * 640, 790, 480, `<h3>${t}</h3><p style="margin-top:12px">${d}</p>`)).join('')}`, 'noir'),
    p('L’IA', 'Ce que fait l’IA, ce que font les règles, ce que fait le conducteur.', `
      ${en(90, 80, 1500, '<h2>Qui fait&nbsp;quoi.</h2>')}
      ${lignes([['L’IA comprend', 'La phrase, l’intention, le lien entre deux&nbsp;informations.'], ['Des règles fixes la retiennent', 'Pas de question en manœuvre. Une seule à la fois. Un silence n’est pas un&nbsp;oui.'], ['Le conducteur décide', 'Une coche ou une croix, sous le pouce. Couché, les micros sont&nbsp;coupés.']])}`),
    p('Le volant', 'Le volant de face : flèches et réglages à gauche, Parole au centre, valider et refuser à droite.', `
      ${en(90, 80, 1100, '<h2>Le dernier mot, sous le&nbsp;pouce.</h2>')}
      ${img('volant', 'left:480px;top:300px;width:960px;height:663px', 'png')}
      ${signe('gauche', 40, 'left:641px;top:612px')}${signe('droite', 40, 'left:730px;top:612px')}
      <svg class="signe" style="left:695px;top:578px;width:22px;height:22px" viewBox="-1 -1 2 2" stroke-width=".3"><path d="M-1 0H1M0-1V1"/></svg>
      <svg class="signe" style="left:695px;top:667px;width:22px;height:22px" viewBox="-1 -1 2 2" stroke-width=".3"><path d="M-1 0H1"/></svg>
      ${signe('parole', 60, 'left:930px;top:602px')}
      ${signe('oui', 52, 'left:1190px;top:563px')}${signe('non', 52, 'left:1190px;top:648px')}
      ${en(90, 560, 330, '<h3>Choisir</h3><p style="margin-top:12px">Flèches, plus et moins, selon le&nbsp;sujet.</p>')}
      ${en(1510, 560, 330, '<h3>Répondre</h3><p style="margin-top:12px">Valider ou refuser. Rien d’autre ne fait&nbsp;accord.</p>')}`, 'noir'),
    p('Le volant', 'Le losange donne un sens aux touches : pour une musique, un détour, un appel et une recharge, seules les touches utiles s’allument.', `
      ${en(90, 80, 1300, '<h2>Le losange donne un sens aux&nbsp;touches.</h2>')}
      ${[['volume', 'Une musique', ['plus', 'moins', 'gauche', 'droite']], ['detourseul', 'Un détour', ['gauche', 'droite', 'oui', 'non']], ['appel', 'Un appel', ['oui', 'non']], ['recharge', 'Une recharge', ['plus', 'moins', 'oui', 'non']]].map(([f, t, k], i) => {
        const x = 90 + i * 450;
        return face(f, x, 350, 270) + en(x, 730, 400, `<h3>${t}</h3>`) + k.map((n, j) => signe(n, 50, `left:${x + 4 + j * 88}px;top:826px`)).join('');
      }).join('')}`),
    p('Le volant', 'Le dessin des signes : valider, refuser, précédent, suivant, toujours deux traits parallèles.', `
      ${en(90, 80, 1300, '<h2>Deux traits, comme le nouveau&nbsp;losange.</h2>')}
      ${signe('oui', 300, 'left:130px;top:520px')}${signe('non', 290, 'left:610px;top:520px')}${signe('gauche', 280, 'left:1090px;top:520px')}${signe('droite', 280, 'left:1510px;top:520px')}`, 'noir'),
    p('Un trajet', 'Un trajet en six moments, de 17 h 58 à 18 h 46 : écoute, direction, appel, détour, arrivée, recharge.', `
      ${en(90, 80, 1300, '<h2>Un trajet, six&nbsp;apparitions.</h2>')}
      <svg class="trait" viewBox="0 0 1920 1080"><path d="M0 760H1920M0 768H1920"/></svg>
      ${[['ecoute', '17:58', 'Une préférence, dite à voix haute.'], ['direction', '18:04', 'Le prochain geste.'], ['appel', '18:12', 'Rappeler Camille à l’arrivée&nbsp;?'], ['detour', '18:21', 'Éviter la zone encombrée&nbsp;?'], ['arrivee', '18:42', 'Arrivée.'], ['recharge', '18:46', 'Brancher ce soir&nbsp;?']].map(([f, h, t], i) => face(f, 90 + i * 298, 380, 250) + en(90 + i * 298, 800, 260, `<h3>${h}</h3><p class="note" style="margin-top:10px">${t}</p>`)).join('')}`),
    p('Limites', 'Ce qui est réalisé, ce qui reste une hypothèse, ce qu’il faut tester.', `
      ${en(90, 80, 1500, '<h2>Ce qui reste à&nbsp;prouver.</h2>')}
      <ol class="colonnes" style="top:330px;grid-template-columns:repeat(3,1fr)">
        <li class="regle"><h3>Réalisé</h3><p>Analyse de l’habitacle et enquête d’usage</p><p>Volant, écran et losange modélisés en&nbsp;3D</p><p>Écrans dessinés et&nbsp;animés</p></li>
        <li class="regle"><h3>Hypothèses</h3><p>Lisibilité en plein soleil</p><p>Charnière, tenue aux&nbsp;chocs</p><p>Retour des touches sous le&nbsp;pouce</p></li>
        <li class="regle"><h3>À tester</h3><p>Comprend-on chaque écran sans&nbsp;explication&nbsp;?</p><p>Le remarque-t-on sans le&nbsp;fixer&nbsp;?</p></li>
      </ol>
      ${en(90, 900, 1500, '<p class="note">Aucun test utilisateur n’a été mené. Le trajet et ses valeurs sont un&nbsp;scénario.</p>')}`),
    p('Main levée', 'Les touches du volant en gros plan. « Le dernier mot reste au volant. »', `
      ${plein('touches')}
      ${en(90, 770, 760, '<h2>Le dernier mot reste au&nbsp;volant.</h2>')}`, 'noir nu'),
  ];
};
