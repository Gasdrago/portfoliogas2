/**
 * Les planches de la présentation Sun Scan : un tableau de { alt, html }.
 * Le propos vient du dossier de projet ; la solution est celle de la page.
 */
const tel = (nom, style = '') => `<div class="tel" style="background-image:url(images/tel-${nom}.jpg);${style}"></div>`;
const img = (nom, style = '') => `<div class="img" style="background-image:url(images/${nom}.jpg);${style}"></div>`;
const obj = (nom, fond, style = '') => `<i class="obj" style="background-image:url(images/obj-${nom}-${fond}.jpg);${style}"></i>`;
const ORANGE = 'ff4d12', JAUNE = 'ffc21a', EAU = '35c9cb', CIEL = 'd5f3f4', SABLE = 'ffe3a6';

export const planches = () => [
  {
    alt: 'Couverture : « Sun Scan ». Un maître-nageur sur sa chaise haute, à côté d’une bouée orange percée d’un objectif.',
    html: `<section class="plein voile-b">${img('film-089')}
      <h1 class="enorme" style="left:84px;bottom:176px">Sun Scan</h1>
      <p class="corps" style="left:100px;bottom:76px"><b>Mobotix</b>, projet d’entreprise, 2023</p>
    </section>`,
  },
  {
    alt: 'La question : « Comment faire de la caméra un outil pour l’utilisateur ? », sur une image grise de vidéosurveillance.',
    html: `<section class="plein voile-b">${img('film-gris')}<i class="coin" style="left:60px;top:60px"></i><i class="coin" style="right:60px;top:60px;rotate:90deg"></i>
      <h2 class="grand" style="left:100px;bottom:110px;width:1500px">Comment faire de la caméra un outil pour l’utilisateur&nbsp;?</h2>
    </section>`,
  },
  {
    alt: 'De la surveillance, à gauche en gris, à la bienveillance, à droite en couleurs.',
    html: `<section class="plein">${img('film-gris', 'width:960px')}${img('film-076', 'left:960px;width:960px;background-position:46% 50%')}
      <i class="ombre" style="left:0"></i><i class="ombre" style="left:960px"></i>
      <h2 class="grand" style="left:90px;bottom:100px;width:800px">De la surveillance</h2>
      <h2 class="grand" style="left:1050px;bottom:100px;width:800px">à la bienveillance.</h2>
    </section>`,
  },
  {
    alt: 'Trois objectifs : changer l’image de la caméra, rendre service aux usagers, changer le design du produit.',
    html: `<section class="blanc">
      <h2 class="titre" style="left:100px;top:90px;width:1500px">Changer la relation entre l’humain et la&nbsp;caméra.</h2>
      <div class="cases">
        <div style="background:#${CIEL}">${obj('camouflage', CIEL)}<h3>Changer son image</h3><p>Une caméra de bienveillance, pas de&nbsp;surveillance.</p></div>
        <div style="background:#${JAUNE}">${obj('vigile', JAUNE)}<h3>Rendre service</h3><p>Une caméra pour vous, utile à ses&nbsp;usagers.</p></div>
        <div style="background:#${EAU}">${obj('034', EAU)}<h3>Changer sa forme</h3><p>Une apparence adaptée à l’endroit où elle&nbsp;travaille.</p></div>
      </div>
    </section>`,
  },
  {
    alt: 'Trois pistes de départ : un habillage de caméra, un mini-vigile assistant, un gadget pour téléphone.',
    html: `<section style="background:#${JAUNE}">
      <h2 class="titre" style="left:100px;top:90px;width:1500px">Trois pistes de&nbsp;départ.</h2>
      <div class="trio">
        <div>${obj('camouflage', JAUNE)}<h3>Un habillage</h3><p>Rendre la caméra plus&nbsp;discrète.</p></div>
        <div>${obj('vigile', JAUNE)}<h3>Un mini-vigile</h3><p>L’intelligence du robot au service de&nbsp;l’humain.</p></div>
        <div>${obj('telephone', JAUNE)}<h3>Un gadget</h3><p>Relier le téléphone et la&nbsp;caméra.</p></div>
      </div>
    </section>`,
  },
  {
    alt: 'La fusion : l’habillage devient la bouée, le mini-vigile devient l’alerte, le gadget devient l’application.',
    html: `<section class="nuit">
      <h2 class="titre" style="left:100px;top:90px;width:1300px">Aucune abandonnée.</h2>
      <div class="fusion">
        ${[['Un habillage', 'La bouée', 'Un objet de secours, à sa place sur la&nbsp;plage.'], ['Un mini-vigile', 'L’alerte', 'La caméra repère, le maître-nageur&nbsp;décide.'], ['Un gadget', 'L’application', 'Elle fait la jonction entre les deux&nbsp;autres.']].map(([a, b, c]) => `<div><p>${a}</p><svg viewBox="0 0 160 40"><path d="M4 20h146M134 6l16 14-16 14"/></svg><h3>${b}</h3><p>${c}</p></div>`).join('')}
      </div>
    </section>`,
  },
  {
    alt: 'L’idée : un œil augmenté pour les professionnels de la gestion de foule.',
    html: `<section style="background:#${EAU}">${obj('004', EAU, 'right:70px;top:130px;width:820px;height:820px')}
      <h2 class="geant" style="left:96px;top:130px;width:800px">Un œil<br>augmenté</h2>
      <p class="corps" style="left:104px;bottom:110px;width:820px">Pour les professionnels de la gestion de foule&nbsp;: des mesures plus simples et plus rapides, pour l’ordre, la sécurité et le bien-être de&nbsp;tous.</p>
    </section>`,
  },
  {
    alt: 'La stratégie : choisir un professionnel, habiller la caméra, relier une application.',
    html: `<section class="blanc">
      <h2 class="titre" style="left:100px;top:90px;width:1700px">Quelqu’un, un objet, une&nbsp;application.</h2>
      <div class="cases photos">
        <div>${img('vignette', 'background-position:8% 30%;background-size:190%')}<h3>Choisir quelqu’un</h3><p>Un professionnel qui a besoin de mieux voir&nbsp;: le&nbsp;maître-nageur.</p></div>
        <div>${img('vignette', 'background-position:66% 40%;background-size:215%')}<h3>Habiller la caméra</h3><p>L’intégrer à sa zone d’activité, sous une forme&nbsp;adaptée.</p></div>
        <div>${img('tel-alerte', 'background-position:50% 90%;background-size:114%')}<h3>Relier l’application</h3><p>Renvoyer les données en temps réel à qui en a&nbsp;besoin.</p></div>
      </div>
    </section>`,
  },
  {
    alt: 'Le test à la piscine Suzanne Berlioux : une affiche « Prenez un bracelet pour votre sécurité », un QR code et une boîte de bracelets.',
    html: `<section class="nuit">
      <h2 class="titre" style="left:100px;top:90px;width:760px">Un test, à la porte d’une&nbsp;piscine.</h2>
      <p class="corps" style="left:104px;bottom:100px;width:700px">Piscine Suzanne Berlioux, à Paris. Une affiche, un QR code, une boîte de bracelets. Comment réagit-on à une caméra présentée comme une&nbsp;protection&nbsp;?</p>
      <div class="affiche"><p>Prenez un bracelet pour votre&nbsp;sécurité</p></div>
      ${img('piscine', 'right:0;top:0;width:605px;height:1080px')}
    </section>`,
  },
  {
    alt: 'La question posée pendant le test : « Si le maître-nageur avait des yeux augmentés, que pourrait-il faire ? »',
    html: `<section style="background:#${ORANGE}">
      <h2 class="geant" style="left:96px;top:120px;width:1700px">«&nbsp;Si le maître-nageur avait des yeux augmentés, que pourrait-il&nbsp;faire&nbsp;?&nbsp;»</h2>
      <p class="corps" style="left:104px;bottom:90px">La question posée pendant le&nbsp;test</p>
    </section>`,
  },
  {
    alt: 'Louis, maître-nageur sur une plage : « Je trouverais utile de pouvoir bénéficier d’une aide pouvant élargir mon champ de vision, et donc réduire mon temps de réaction et d’action. »',
    html: `<section style="background:#${JAUNE}">${img('louis', 'right:0;top:0;width:800px;height:1080px;background-position:50% 30%')}
      <blockquote style="left:96px;top:110px;width:1000px">«&nbsp;Je trouverais utile de pouvoir bénéficier d’une aide pouvant élargir mon champ de vision, et donc réduire mon temps de réaction et&nbsp;d’action.&nbsp;»</blockquote>
      <p class="corps" style="left:102px;bottom:90px;width:900px"><b>Louis</b>, maître-nageur sur une plage. Le profil&nbsp;cible.</p>
    </section>`,
  },
  {
    alt: 'Une mer calme et une vingtaine de baigneurs : une personne a besoin d’aide, la voyez-vous ?',
    html: `<section class="plein voile-h">${img('garde-sans')}
      <h2 class="titre" style="left:96px;top:64px;width:1760px">Une personne a besoin d’aide. La&nbsp;voyez-vous&nbsp;?</h2>
    </section>`,
  },
  {
    alt: 'La même scène avec Sun Scan : chaque nageur est repéré, la personne en difficulté est encadrée en orange.',
    html: `<section class="plein voile-h">${img('garde-avec')}
      <h2 class="titre" style="left:96px;top:64px;width:1700px">Sun Scan vous la&nbsp;montre.</h2>
      <p class="corps pastille" style="left:96px;bottom:70px">Scène de démonstration</p>
    </section>`,
  },
  {
    alt: 'L’objet : une caméra logée dans une bouée de sauvetage orange, tenue par un bras articulé.',
    html: `<section style="background:#${EAU}">${obj('059', EAU, 'right:40px;top:60px;width:960px;height:960px')}
      <h2 class="geant" style="left:96px;top:130px;width:960px">Une caméra qui a l’air de ce qu’elle&nbsp;fait.</h2>
    </section>`,
  },
  {
    alt: 'Trois pièces : le module caméra, la bouée de sauvetage, le bras à deux rotules et sa pince.',
    html: `<section class="blanc">
      <h2 class="titre" style="left:100px;top:90px;width:1500px">Trois pièces, un seul&nbsp;objet.</h2>
      <div class="cases">
        <div style="background:#${CIEL}">${obj('006', CIEL)}<h3>La caméra</h3><p>Une caméra Mobotix, et tout ce qu’on projette sur&nbsp;elle.</p></div>
        <div style="background:#${EAU}">${obj('034', EAU)}<h3>La bouée</h3><p>L’objet que chacun associe déjà au&nbsp;secours.</p></div>
        <div style="background:#${SABLE}">${obj('046', SABLE)}<h3>Le bras</h3><p>Deux rotules et une pince, pour se tourner vers&nbsp;l’eau.</p></div>
      </div>
    </section>`,
  },
  {
    alt: 'La bouée-caméra fixée au garde-corps de la chaise, tournée vers la mer.',
    html: `<section class="plein voile-h">${img('film-060')}
      <h2 class="grand" style="left:auto;right:90px;top:80px;width:600px;text-align:right">Au poste, tournée vers&nbsp;l’eau.</h2>
    </section>`,
  },
  {
    alt: 'Les quatre écrans de l’application : démarrage, accueil, statistiques, alerte.',
    html: `<section style="background:#${CIEL}">
      <h2 class="titre" style="left:100px;top:80px;width:1700px">Peu d’écrans, l’essentiel à&nbsp;l’œil.</h2>
      ${['demarrage', 'accueil', 'chiffres', 'alerte'].map((e, i) => tel(e, `left:${118 + i * 434}px;top:262px;--l:382px`)).join('')}
    </section>`,
  },
  {
    alt: 'L’accueil : l’image en direct, le niveau de risque et les derniers événements.',
    html: `<section class="plein voile-g">${img('direct')}
      <h2 class="grand" style="left:96px;top:250px;width:900px">L’essentiel d’un&nbsp;regard.</h2>
      <p class="corps" style="left:100px;top:520px;width:720px">L’image en direct, le niveau de risque, les derniers événements. Le reste peut&nbsp;attendre.</p>
      ${tel('accueil', 'left:1180px;top:50px;--l:490px')}
    </section>`,
  },
  {
    alt: 'Les statistiques : la baignade vue du ciel, le nombre de personnes, leur âge et le risque d’hypothermie.',
    html: `<section class="plein voile-g">${img('carte', 'background-position:50% 30%')}
      <h2 class="grand" style="left:96px;top:250px;width:900px">Compter, sans quitter l’eau des&nbsp;yeux.</h2>
      <p class="corps" style="left:100px;top:520px;width:720px">Combien de personnes, de quel âge, à quel endroit. Pas d’information&nbsp;parasite.</p>
      ${tel('chiffres', 'left:1180px;top:50px;--l:490px')}
    </section>`,
  },
  {
    alt: 'L’alerte : le mot « Noyade », l’image encadrée, et deux gestes, appeler ou localiser sur la carte.',
    html: `<section style="background:#${ORANGE}">
      <h2 class="grand" style="left:96px;top:130px;width:700px;font-size:140px">Un mot. Deux&nbsp;gestes.</h2>
      <p class="corps" style="left:104px;bottom:110px;width:640px">Appeler, ou localiser. La caméra montre, le maître-nageur&nbsp;décide.</p>
      ${tel('alerte', 'left:850px;top:70px;--l:470px')}${tel('localiser', 'left:1360px;top:70px;--l:470px')}
    </section>`,
  },
  {
    alt: 'Et à la montagne : la même application devient Snow Scan, pour les pistes.',
    html: `<section class="plein voile-g">${img('neige-l')}
      <h2 class="geant" style="left:96px;top:130px;width:1000px">Et à la montagne&nbsp;?</h2>
      <p class="corps" style="left:104px;bottom:110px;width:700px">Sun Scan devient Snow Scan. Le même système se décline sur les&nbsp;pistes.</p>
      ${tel('neige', 'left:1180px;top:50px;--l:490px')}
    </section>`,
  },
  {
    alt: 'Le langage visuel : quatre couleurs prises à la plage, et la typographie Instrument Sans.',
    html: `<section class="couleurs">
      <div style="background:#${ORANGE}"><h3>Bouée</h3></div><div style="background:#${JAUNE}"><h3>Maillot</h3></div><div style="background:#${EAU}"><h3>Eau</h3></div><div style="background:#06182c;color:#fff"><h3>Large</h3></div>
      <h2 class="geant" style="left:96px;top:110px;width:1500px">Quatre couleurs prises à la&nbsp;plage.</h2>
      <p class="corps" style="left:104px;top:540px;width:1100px">L’orange de la bouée porte l’alerte et les gestes qui comptent. Instrument Sans, resserrée, se lit de&nbsp;loin.</p>
    </section>`,
  },
  {
    alt: 'Fin : « Un œil de plus au poste. » La bouée-caméra tournée vers les baigneurs. Contact : gaspard.bayle.pro@gmail.com.',
    html: `<section class="plein voile-b">${img('film-036')}
      <h2 class="geant" style="left:760px;bottom:200px;width:1100px">Un œil de plus au&nbsp;poste.</h2>
      <p class="corps" style="left:768px;bottom:90px"><b>Gaspard Bayle</b>, gaspard.bayle.pro@gmail.com</p>
    </section>`,
  },
];
