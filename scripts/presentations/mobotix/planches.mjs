/**
 * Les planches de la présentation Sun Scan : un tableau de { alt, html }.
 * Recherche et objectifs en illustrations et schémas à plat ; les rendus 3D
 * n'arrivent qu'avec la solution, sur les écrans photographiés par captures.mjs.
 */
import { readFileSync } from 'node:fs';

/** Image de l'éclaté montrée à plat (src/assets/mobotix/eclate.webp), et position de chaque pièce sur cette image. */
const ECLATE = 50;
const reperes = JSON.parse(readFileSync(new URL('../../../public/media/mobotix/eclate/reperes-l.json', import.meta.url), 'utf8'))[ECLATE];
const PIECES = [['bague', 'Bague inox', 1], ['joint', 'Joint étanche', 0], ['vitre', 'Vitre de protection', 1], ['fut', 'Fût', 0], ['l1', 'Lentille frontale', 1], ['l2', 'Lentille centrale', 0], ['iris', 'Diaphragme', 1], ['l3', 'Lentille arrière', 0], ['capteur', 'Capteur d’image', 1], ['boitier', 'Boîtier', 0]];
const eclate = (x0, y0, l) => {
  const h = l / 1.6;
  const pts = PIECES.map(([id, nom, haut]) => {
    const [u, v] = reperes[`${id}-${haut ? 'h' : 'b'}`];
    const [x, y] = [x0 + u * l, y0 + v * h + (haut ? -14 : 14)];
    return { nom, haut, x, y, y1: y + (haut ? -74 : 74) };
  });
  return `<div class="dessin" style="background-image:url(images/eclate.png);left:${x0}px;top:${y0}px;width:${l}px;height:${h}px"></div>
    <svg class="trait fin" viewBox="0 0 1920 1080">${pts.map((p) => `<path d="M${p.x} ${p.y}V${p.y1}"/>`).join('')}</svg>
    ${pts.map((p) => `<p class="piece" style="left:${p.x}px;top:${p.haut ? p.y1 - 44 : p.y1 + 8}px">${p.nom}</p>`).join('')}`;
};

const fond = (nom, style = '', ext = 'jpg') => `<div class="img" style="background-image:url(images/${nom}.${ext});${style}"></div>`;
const tel = (nom, style = '') => `<div class="tel" style="background-image:url(images/tel-${nom}.jpg);${style}"></div>`;
const dessin = (nom, style = '') => `<div class="dessin" style="background-image:url(images/${nom});${style}"></div>`;

const TEL = `<svg class="dessin" viewBox="0 0 200 392"><rect x="4" y="4" width="192" height="384" rx="34" fill="#14234b"/><rect x="15" y="15" width="170" height="362" rx="24" fill="#eef3ff"/><rect x="66" y="24" width="68" height="17" rx="8.500" fill="#14234b"/><rect x="34" y="70" width="132" height="86" rx="12" fill="#4a6cf0"/><rect x="34" y="170" width="132" height="22" rx="8" fill="#a9d3f5"/><rect x="34" y="204" width="92" height="22" rx="8" fill="#a9d3f5"/><rect x="34" y="316" width="132" height="36" rx="18" fill="#14234b"/></svg>`;
const BOITE = `<svg class="dessin" viewBox="0 0 420 380"><path d="M60 190 210 250v116L60 306Z" fill="#4a6cf0"/><path d="M210 250 360 190v116L210 366Z" fill="#3451c4"/><path d="M60 190 210 130l150 60-150 60Z" fill="#14234b"/><path d="M210 130 360 190 390 90 240 30Z" fill="#6f8bf5"/><path d="M60 190 210 130 240 30 90 90Z" fill="#8ea4f8" opacity="0"/><g fill="none" stroke-width="13"><ellipse cx="170" cy="184" rx="40" ry="17" stroke="#5aaeff"/><ellipse cx="236" cy="200" rx="40" ry="17" stroke="#fff"/><ellipse cx="232" cy="168" rx="40" ry="17" stroke="#ff4d12"/></g></svg>`;

let page = 0;
/** Une planche courante : trois points et partie en pied, numéro de page à droite. */
const planche = (partie, alt, html, classe = '') => {
  page += 1;
  return { alt, html: `<section class="${classe}">${html}<div class="pied"><i></i><i></i><i></i><p>${partie}</p></div>${classe.includes('plein') ? '' : `<p class="folio">${page}</p>`}</section>` };
};
/** Une légende reliée au bord du téléphone, à la hauteur de ce qu'elle décrit. */
const legende = (y, texte) => `<svg class="trait" viewBox="0 0 1920 1080"><path d="M1330 ${y}H1216"/><circle cx="1212" cy="${y}" r="9"/></svg><p class="legende" style="left:1360px;top:${y - 24}px;width:450px">${texte}</p>`;

export const planches = () => {
  page = 0;
  return [
    planche('CY École de Design', 'Couverture : « Sun Scan ». Un soleil jaune se couche sur une mer bleue ; devant lui, la bouée-caméra.', `
      <div class="soleil" style="left:980px;top:150px;width:800px;height:800px"></div>
      ${dessin('bouee.png', 'left:1180px;top:96px;width:400px;height:960px;background-position:center top')}
      <div class="mer"></div>
      <h1 style="left:98px;top:182px">Sun<br>Scan</h1>
      <p class="chapo" style="left:112px;top:842px;width:800px;color:#fff">Une caméra au bénéfice des&nbsp;usagers, pour&nbsp;Mobotix. Projet d’entreprise,&nbsp;2023.</p>`, 'couv'),
    planche('Problématique', 'La problématique : « Comment faire de la caméra un outil pour l’utilisateur ? »', `
      <h2 class="enorme" style="left:104px;top:170px;width:1700px;font-size:204px">Comment faire de la caméra un outil <b>pour</b> l’utilisateur&nbsp;?</h2>`),
    planche('Problématique', 'Nos objectifs : changer l’image de la caméra, rendre service aux usagers, changer le design du produit.', `
      <h2 style="left:110px;top:96px;width:900px">Nos objectifs</h2>
      <p class="chapo" style="left:1110px;top:104px;width:700px">Changer la relation entre l’humain et la&nbsp;caméra.</p>
      <ol class="disques">
        <li style="background:#3d5ce6;color:#fff"><h3>Changer l’image de la&nbsp;caméra</h3><p>Une caméra de <b>bienveillance</b>, pas de&nbsp;surveillance.</p></li>
        <li><h3>Une caméra pour&nbsp;vous</h3><p>Rendre <b>service</b> aux&nbsp;usagers.</p></li>
        <li style="background:#14234b;color:#fff"><h3>Changer le design du&nbsp;produit</h3><p>Lui donner une <b>apparence</b> plus&nbsp;adaptée.</p></li>
      </ol>`, 'jaune'),
    planche('Pistes', 'Trois pistes : un gadget pour téléphone, un mini-vigile assistant, un habillage de la caméra.', `
      <h2 style="left:110px;top:96px">Les pistes</h2>
      <ul class="disques">
        <li><div class="cadre">${TEL}</div><h3>Gadget pour téléphone</h3><p>Faire le lien entre le téléphone et la&nbsp;caméra.</p></li>
        <li><div class="cadre">${dessin('robot.png')}</div><h3>Mini-vigile assistant</h3><p>Mettre l’intelligence du robot au service de&nbsp;l’humain.</p></li>
        <li><div class="cadre">${dessin('camo.svg')}</div><h3>Habillage de la&nbsp;caméra</h3><p>Rendre la caméra plus&nbsp;discrète.</p></li>
      </ul>`, 'jaune'),
    planche('Pistes', 'Fusion : le mini-vigile et le camouflage se rejoignent dans l’application, qui fait la jonction.', `
      <h2 style="left:110px;top:96px">Fusion</h2>
      <svg class="trait points" viewBox="0 0 1920 1080"><path d="M760 330H1220M750 450 860 610M1230 450 1070 610"/></svg>
      ${dessin('robot.png', 'left:400px;top:200px;width:340px;height:290px')}
      ${dessin('camo.svg', 'left:1270px;top:190px;width:290px;height:290px')}
      <div style="left:845px;top:500px;width:230px;height:440px">${TEL}</div>
      <h3 style="left:410px;top:520px">Mini-vigile</h3><p class="note" style="left:410px;top:582px;width:330px">L’intelligence du robot au service de&nbsp;l’humain.</p>
      <h3 style="left:1270px;top:520px">Camouflage</h3><p class="note" style="left:1270px;top:582px;width:330px">Une caméra plus&nbsp;discrète.</p>
      <h3 style="left:1130px;top:760px">Application</h3><p class="note" style="left:1130px;top:822px;width:380px">La jonction entre les deux&nbsp;axes.</p>`, 'jaune'),
    planche('Pistes', 'Notre idée : VisionPro+, un œil augmenté pour les professionnels.', `
      <p class="chapo" style="left:112px;top:170px">Notre idée</p>
      <h2 class="enorme" style="left:102px;top:270px;font-size:330px">VisionPro+</h2>
      <p class="moyen" style="left:112px;top:690px;width:1300px">Un œil augmenté pour les&nbsp;professionnels.</p>`, 'bleu'),
    planche('Pistes', 'Le but : une caméra au bénéfice des usagers, alliée des professionnels de la gestion de foule.', `
      <h2 style="left:110px;top:150px;width:620px">Le but</h2>
      <p class="chapo" style="left:112px;top:288px;width:540px">Une caméra au bénéfice des&nbsp;usagers.</p>
      <p class="moyen" style="left:760px;top:160px;width:1050px">Faire de la caméra Mobotix un <b>allié</b> pour les professionnels de la gestion de&nbsp;foule.</p>
      <p class="moyen" style="left:760px;top:520px;width:1050px">Prendre des mesures plus simplement et plus vite, pour maintenir <b>l’ordre</b>, <b>la sécurité</b> et <b>le bien-être</b> dans les lieux à forte&nbsp;affluence.</p>`),
    planche('Stratégie', 'La stratégie en trois étapes : choisir un professionnel, habiller la caméra, la relier à une application.', `
      <h2 style="left:110px;top:96px">La stratégie</h2>
      <svg class="trait points" viewBox="0 0 1920 1080"><path d="M150 400H1810"/></svg>
      <ol class="etapes">
        <li><p class="but">Une caméra « pour&nbsp;vous »</p><b>1</b>${dessin('louis.svg')}<h3>Choisir un professionnel</h3><p>Quelqu’un qui a besoin de mieux voir dans son activité, comme un&nbsp;maître-nageur.</p></li>
        <li><p class="but">Le design de la&nbsp;caméra</p><b>2</b>${dessin('camo.svg')}<h3>Habiller la caméra</h3><p>L’intégrer à la zone d’activité avec une apparence plus&nbsp;adaptée.</p></li>
        <li><p class="but">Son image&nbsp;: la&nbsp;bienveillance</p><b>3</b><div class="dessin">${TEL}</div><h3>Relier une application</h3><p>Renvoyer des données analytiques en temps réel au&nbsp;professionnel.</p></li>
      </ol>`),
    planche('Preuve de concept', 'La question du test : l’idée de bienveillance est-elle bien respectée ?', `
      <h2 class="enorme" style="left:104px;top:170px;width:1700px;font-size:204px">L’idée de bienveillance <span style="white-space:nowrap">est-elle</span> bien&nbsp;respectée&nbsp;?</h2>`, 'nuit'),
    planche('Preuve de concept', 'Le test à la piscine Suzanne Berlioux : une affiche, plus une boîte de bracelets, posées devant l’entrée.', `
      <h2 style="left:110px;top:90px;width:900px;font-size:92px">Piscine Suzanne&nbsp;Berlioux</h2>
      <p class="chapo" style="left:1060px;top:92px;width:760px">Comment les gens <span style="white-space:nowrap">réagissent-ils</span> à l’utilisation d’une caméra pour leur&nbsp;sécurité&nbsp;?</p>
      <div class="aplat" style="left:0;width:640px;background:#a9d3f5"></div>
      <div class="aplat" style="left:640px;width:640px;background:#ffc21a"></div>
      ${fond('piscine', 'left:1280px;top:300px;width:640px;height:780px;background-position:50% 12%')}
      <div class="affiche"><p>Prenez un bracelet pour votre&nbsp;sécurité</p>${dessin('qr.svg')}<p>Pour plus d’information, scannez le QR&nbsp;code</p></div>
      <div style="left:740px;top:450px;width:440px;height:400px">${BOITE}</div>
      <p class="signe" style="left:640px;top:660px">+</p><p class="signe" style="left:1280px;top:660px">=</p>`, 'plein'),
    planche('Preuve de concept', 'La question posée pendant le test : « Si le maître-nageur avait des yeux augmentés, que pourrait-il faire ? »', `
      ${dessin('vigie.png', 'left:1214px;top:0;width:706px;height:1080px')}
      <h2 style="left:110px;top:200px;width:1040px;font-size:104px">«&nbsp;Si le maître-nageur avait des yeux augmentés, que pourrait-il&nbsp;faire&nbsp;?&nbsp;»</h2>
      <p class="chapo" style="left:112px;top:790px">Question posée lors du&nbsp;test</p>`, 'brume'),
    planche('Choix du professionnel', 'Louis, maître-nageur sur une plage : il trouverait utile une aide qui élargit son champ de vision et réduit son temps de réaction et d’action.', `
      <svg class="trait" viewBox="0 0 1920 1080"><path d="M455 390 620 0H1920V1080H620Z" style="fill:#ffc21a;stroke:none"/></svg>
      ${dessin('louis.svg', 'left:110px;top:150px;width:480px;height:484px')}
      <h3 style="left:112px;top:676px;font-size:64px">Louis</h3><p class="note" style="left:112px;top:760px;width:420px;color:#fff">Maître-nageur, sur une&nbsp;plage</p>
      <p class="citation" style="left:790px;top:150px;width:1020px;font-size:74px;color:#14234b">«&nbsp;Face au déficit de maîtres-nageurs sauveteurs sur les plages, je trouverais utile de pouvoir bénéficier d’une aide pouvant élargir mon champ de vision, et donc réduire mon temps de réaction et&nbsp;d’action.&nbsp;»</p>`, 'nuit sombre'),
    planche('Solution', 'Le concept Sun Scan : une bouée-caméra et une application.', `
      <h2 style="left:110px;top:150px;width:700px;font-size:150px">Sun Scan</h2>
      <p class="chapo" style="left:112px;top:340px;width:560px">Une bouée qui voit, une application qui&nbsp;prévient.</p>
      ${dessin('bouee-3q.png', 'left:760px;top:70px;width:480px;height:930px')}
      ${tel('demarrage', 'left:1310px;top:62px;--l:440px')}`),
    planche('Solution', 'L’éclaté de la caméra : bague inox, joint, vitre, fût, trois lentilles, diaphragme, capteur et boîtier sur un même axe.', `
      <h2 style="left:110px;top:96px;width:1500px;font-size:88px">Dans la bouée, un œil&nbsp;complet</h2>
      ${eclate(130, 50, 1660)}
      <p class="note" style="left:1010px;top:946px;width:800px;color:#fff;text-align:right">Éclaté de principe&nbsp;: l’agencement intérieur est une&nbsp;hypothèse.</p>`, 'bleu plein'),
    planche('Solution', 'L’habillage : le bras articulé, plus la bouée-caméra, serrés sur le garde-corps d’une chaise haute de surveillance, au bord de la mer.', `
      <h2 style="left:110px;top:96px;width:1500px">Habiller la&nbsp;caméra</h2>
      <div class="aplat" style="left:0;width:420px;background:#a9d3f5"></div>
      <div class="aplat" style="left:420px;width:440px;background:#14234b"></div>
      ${fond('poste', 'left:860px;top:300px;width:1060px;height:780px;background-position:60% 50%')}
      ${dessin('bras.png', 'left:90px;top:410px;width:240px;height:540px')}
      ${dessin('bouee.png', 'left:500px;top:350px;width:280px;height:680px')}
      <p class="signe" style="left:420px;top:660px">+</p><p class="signe" style="left:860px;top:660px">=</p>`, 'plein'),
    planche('Solution', 'Scène de démonstration : chaque nageur est repéré, la personne en difficulté est encadrée en orange.', `
      ${fond('garde-avec', 'left:0;top:0;width:1920px;height:830px;background-position:50% 2%')}
      <h2 style="left:110px;top:872px;font-size:72px">Repérer, puis montrer où&nbsp;regarder.</h2>
      <p class="note" style="left:1290px;top:882px;width:520px">Scène de démonstration&nbsp;: le projet est un&nbsp;concept.</p>`),
    planche('Application', 'Les quatre écrans de l’application : démarrage, accueil, statistiques, alerte.', `
      <h2 style="left:110px;top:96px;width:1000px;font-size:84px">Une application prévoyante</h2>
      <p class="chapo" style="left:1200px;top:88px;width:610px">Très peu d’options, uniquement les plus&nbsp;importantes.</p>
      ${[['demarrage', '#e4edfd'], ['accueil', '#a9d3f5'], ['chiffres', '#ffc21a'], ['alerte', '#ff4d12']].map(([e, c], i) => `<div class="aplat" style="left:${i * 480}px;width:480px;background:${c}"></div>${tel(e, `left:${i * 480 + 97}px;top:326px;--l:286px`)}`).join('')}`, 'plein'),
    planche('Application', 'La page de démarrage : une localisation, la référence de l’appareil, et la connexion est faite.', `
      <h2 style="left:110px;top:150px;width:560px">Page de démarrage</h2>
      ${tel('demarrage', 'left:760px;top:60px;--l:450px')}
      ${legende(188, 'De la plage à la montagne en un&nbsp;geste')}
      ${legende(800, 'Une connexion pratique et&nbsp;rapide')}`, 'brume'),
    planche('Application', 'La page d’accueil : le niveau de risque et les derniers événements.', `
      <h2 style="left:110px;top:150px;width:560px">Page d’accueil</h2>
      ${tel('accueil', 'left:760px;top:60px;--l:450px')}
      ${legende(600, 'Les informations essentielles, faciles à&nbsp;observer')}
      ${legende(780, 'Les derniers événements&nbsp;importants')}`, 'ciel'),
    planche('Application', 'La page de statistiques : nombre de personnes, âge, répartition et risque d’hypothermie, à partir de trois briques Mobotix.', `
      <h2 style="left:110px;top:150px;width:560px">Page de statistiques</h2>
      <dl class="briques"><dt>AI-Bio</dt><dd>Estimer l’âge des&nbsp;personnes</dd><dt>AI-Intrusion PRO</dt><dd>Signaler le passage d’une&nbsp;ligne</dd><dt>MxAnalytics AI</dt><dd>Compter les personnes, détecter les&nbsp;comportements</dd></dl>
      ${tel('chiffres', 'left:760px;top:60px;--l:450px')}
      ${legende(160, 'Un point, une&nbsp;personne')}
      ${legende(307, 'Par âge, ou dans&nbsp;l’espace')}
      ${legende(740, 'Le risque d’hypothermie, sans information&nbsp;parasite')}`, 'jaune'),
    planche('Application', 'La page d’alerte : le mot « Noyade » prend tout l’espace, avec deux gestes, appeler ou localiser.', `
      <h2 style="left:110px;top:150px;width:500px">Page<br>d’alerte</h2>
      <p class="chapo" style="left:112px;top:420px;width:460px">Appeler ou localiser. Le maître-nageur&nbsp;décide.</p>
      ${tel('alerte', 'left:680px;top:60px;--l:450px')}${tel('localiser', 'left:1180px;top:60px;--l:450px')}
      <p class="legende" style="left:112px;top:640px;width:440px">La précision du drame, percutante&nbsp;: elle prend tout&nbsp;l’espace</p>`, 'orange'),
    planche('Application', 'L’alternative : la même application pour la plage, Sun Scan, et pour les pistes, Snow Scan.', `
      <h2 style="left:110px;top:150px;width:620px">L’alternative</h2>
      <p class="chapo" style="left:112px;top:300px;width:480px">Sun Scan sur la plage, Snow&nbsp;Scan sur les pistes&nbsp;: le même&nbsp;système.</p>
      <div style="left:1190px;top:0;width:560px;height:1080px;background:#e4edfd"></div>
      <div style="left:650px;top:0;width:540px;height:1080px;background:#ffc21a"></div>
      ${tel('demarrage', 'left:695px;top:60px;--l:450px')}${tel('neige', 'left:1245px;top:60px;--l:450px')}`),
    planche('Conclusion', 'Une caméra au service des professionnels : deux maîtres-nageurs, une bouée à la main.', `
      ${dessin('duo.png', 'left:1060px;top:130px;width:780px;height:801px')}
      <h2 class="enorme" style="left:106px;top:250px;width:860px;font-size:118px">Une caméra<br>au service des <b>professionnels</b></h2>`),
    planche('Conclusion', 'Pour une sécurité bienveillante de la population : une famille à la plage. Contact : gaspard.bayle.pro@gmail.com.', `
      ${dessin('famille.png', 'left:850px;top:180px;width:1030px;height:690px')}
      <h2 class="enorme" style="left:106px;top:190px;width:760px;font-size:106px">Pour une sécurité <b>bienveillante</b> de la&nbsp;population</h2>
      <p class="petit" style="left:112px;top:820px"><strong>Gaspard Bayle</strong><br>gaspard.bayle.pro@gmail.com</p>`),
  ];
};
