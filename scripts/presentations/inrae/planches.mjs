/**
 * Les planches de la présentation INRAE : un tableau de { alt, html }.
 * Paroles, profils et constats viennent des entretiens et du dossier de projet ;
 * la solution est celle de la page (écrans photographiés par captures.mjs).
 */
const tel = (nom, style = '') => `<div class="tel" style="background-image:url(images/tel-${nom}.jpg);${style}"></div>`;
const img = (nom, style = '') => `<div class="img" style="background-image:url(images/${nom}.jpg);${style}"></div>`;
const rang = (n) => `<div class="rang" style="background-image:url(images/rang-${n}.jpg)"></div>`;
/** Pictogramme en volume, posé sur la couleur de sa case (generer.mjs prépare l'image). */
const pic = (nom, fond) => `<i class="pic" style="background-color:#${fond};background-image:url(images/pic-${nom}-${fond}.jpg)"></i>`;
const BLEU = 'cfe0f7', JAUNE = 'ffc629', VERT = 'bfdf7a', CORAIL = 'ffd2c4', CLAIR = 'eef3ef';
const etapes = ['Recherche', 'Objectif', 'Solution'];
/** Ouverture d'une partie : un mot, une phrase, un objet. */
const partie = (n, fond, objet, phrase) => ({
  alt: `Partie « ${etapes[n]} » : ${phrase.replaceAll('&nbsp;', ' ')}`,
  html: `<section class="partie" style="background:#${fond}">${pic(objet, fond)}
        <h2 class="geant">${etapes[n]}</h2>
        <p class="corps">${phrase}</p>
        <ol class="fil">${etapes.map((e, i) => `<li${i === n ? ' class="ici"' : ''}>${e}</li>`).join('')}</ol>
      </section>`,
});
const cote = (p) => (p * 0.75).toFixed(2);

export const planches = ({ reperes }) => {
  const oeil = (id) => {
    const r = reperes[id];
    const trait = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const lignes = r.traces.map((t) => 'M' + t.map(([a, b]) => `${a} ${cote(b)}`).join('L'));
    const points = r.points.map((p) => {
      const y = +cote(p.y), k = p.r * 1.3;
      return p.genre === 'plant'
        ? `<circle cx="${p.x}" cy="${y}" r="${p.r * 0.86}" fill="none" stroke="#f5f9ec" stroke-width=".45"/>`
        : trait(`M${p.x - k} ${y - k}L${p.x + k} ${y + k}M${p.x + k} ${y - k}L${p.x - k} ${y + k}`, '#ffc629', 1.1);
    });
    return `<div class="oeil" style="background-image:url(images/oeil-${id}.jpg)"><svg viewBox="0 0 100 75">${lignes.map((d) => trait(d, '#0f2b2c', 1.7) + trait(d, '#ffc629', 0.9)).join('')}${points.join('')}</svg></div>`;
  };

  return [
    {
      alt: 'Couverture : « Technologies à portée de main », sur un champ de salades vu du ciel.',
      html: `<section class="plein voile-g">${img('film-002')}
        <h1 class="geant" style="left:110px;top:120px;width:1300px">Technologies<br>à portée<br>de main</h1>
        <p class="corps" style="left:116px;bottom:104px;width:900px"><b>INRAE</b><br>Projet d’entreprise, CY École de Design, 2025</p>
      </section>`,
    },
    {
      alt: 'Le brief : « Comment accompagner les agriculteurs dans leur prise de décision d’adopter une technologie numérique ? »',
      html: `<section class="plein voile-b">${img('film-020')}
        <h2 class="grand" style="left:110px;bottom:190px;width:1640px">Comment accompagner les agriculteurs dans leur prise de décision d’adopter une technologie numérique&nbsp;?</h2>
        <p class="corps" style="left:114px;bottom:100px">Le brief de départ</p>
      </section>`,
    },
    {
      alt: 'Le projet en une planche. Recherche : quatre rencontres, trois freins. Objectif : faire comprendre et donner envie. Solution : un parcours qui part de la ferme.',
      html: `<section class="clair">
        <h2 class="titre" style="left:110px;top:90px;width:1700px">De la rencontre à la&nbsp;décision.</h2>
        <div class="chemin">
          <div style="background:#${BLEU}">${pic('loupe', BLEU)}<h3>Recherche</h3><p>Quatre rencontres, trois freins&nbsp;relevés.</p></div>
          <div style="background:#${JAUNE}">${pic('cible', JAUNE)}<h3>Objectif</h3><p>Faciliter la compréhension et l’intérêt, pour permettre&nbsp;l’adoption.</p></div>
          <div style="background:#${VERT}">${pic('robot', VERT)}<h3>Solution</h3><p>Un parcours qui part de la ferme, puis propose la&nbsp;machine.</p></div>
        </div>
      </section>`,
    },
    partie(0, BLEU, 'loupe', 'Comprendre le sujet, puis aller voir ceux qui le&nbsp;vivent.'),
    {
      alt: 'Carte du problème : accompagner, agriculteur et technologie numérique, avec leurs ramifications.',
      html: `<section class="clair">
        <h2 class="titre" style="left:110px;top:90px;width:1500px">Trois mots à éclaircir. On commence par celui du milieu.</h2>
        <div class="mots">
          <div style="background:#${BLEU}">${pic('panneau', BLEU)}<h3>Accompagner</h3><ul><li>Numériquement</li><li>Physiquement</li><li>Par l’expérience</li></ul></div>
          <div style="background:#${JAUNE}">${pic('laitue', JAUNE)}<h3>Agriculteur</h3><ul><li>Seul ou en groupe</li><li>Indépendant ou non</li><li>Avec quel budget</li></ul></div>
          <div style="background:#${CORAIL}">${pic('robot', CORAIL)}<h3>Technologie numérique</h3><ul><li>Tracteurs autoguidés</li><li>Robot de traite</li><li>Intelligence artificielle</li></ul></div>
        </div>
      </section>`,
    },
    {
      alt: 'Quatre rencontres : Adel, Bao Anh, Mustafa et Sandra, avec leur métier, chacun sous les traits d’un personnage.',
      html: `<section class="clair">
        <h2 class="titre" style="left:110px;top:90px;width:1700px">Quatre rencontres avant le premier&nbsp;écran.</h2>
        <div class="gens">
          <div>${pic('adel', BLEU)}<h3>Adel</h3><p>Conseiller et ingénieur agronome, 15&nbsp;ans d’expérience. La&nbsp;Chaudronnerie.</p></div>
          <div>${pic('baoanh', VERT)}<h3>Bao Anh</h3><p>Ingénieur et designer. La&nbsp;Chaudronnerie.</p></div>
          <div>${pic('mustafa', JAUNE)}<h3>Mustafa</h3><p>Maraîcher, 57&nbsp;ans. Ancien professeur de sport, dans l’agriculture depuis 7&nbsp;ans.</p></div>
          <div>${pic('sandra', CORAIL)}<h3>Sandra</h3><p>Marchande indépendante, 50&nbsp;ans. Dans le métier depuis toute jeune.</p></div>
        </div>
        ${rang(1)}
      </section>`,
    },
    {
      alt: 'La Chaudronnerie, à Montreuil : paroles d’Adel et de Bao Anh.',
      html: `<section class="clair">
        ${img('photo-chaudronnerie-halle', 'left:0;top:0;width:1060px;height:613px')}
        ${img('photo-chaudronnerie-facade', 'left:760px;top:520px;width:380px;height:357px;border:14px solid #eef3ef')}
        <h2 class="titre" style="left:1200px;top:100px;width:640px">La Chaudronnerie, Montreuil</h2>
        <figure class="mot" style="left:110px;top:668px;width:600px"><blockquote>«&nbsp;Cela dépendrait de son utilisation et de son&nbsp;coût.&nbsp;»</blockquote><figcaption>Bao Anh</figcaption></figure>
        <figure class="mot fort" style="left:1200px;top:440px;width:620px"><blockquote>«&nbsp;C’est un sujet vaste mais, dans l’absolu, ce serait une erreur de dire&nbsp;non.&nbsp;»</blockquote><figcaption>Adel</figcaption></figure>
        ${rang(2)}
      </section>`,
    },
    {
      alt: 'Mustafa, maraîcher, sous sa serre : deux paroles et deux photographies.',
      html: `<section class="clair">
        ${img('photo-mustafa-serre', 'left:860px;top:0;width:1060px;height:616px')}
        ${img('photo-mustafa-plant', 'left:780px;top:520px;width:380px;height:357px;border:14px solid #eef3ef')}
        <h2 class="titre" style="left:110px;top:100px;width:640px">Mustafa, sous&nbsp;sa&nbsp;serre</h2>
        <figure class="mot fort" style="left:110px;top:400px;width:620px"><blockquote>«&nbsp;Être agriculteur, c’est garder le contact physique avec la&nbsp;nature.&nbsp;»</blockquote><figcaption>Mustafa</figcaption></figure>
        <figure class="mot" style="left:1220px;top:668px;width:620px"><blockquote>«&nbsp;Les nouveaux agriculteurs ont une vision différente de ceux qui sont nés dedans et ont grandi avec.&nbsp;»</blockquote></figure>
        ${rang(3)}
      </section>`,
    },
    {
      alt: 'Sandra, marchande indépendante, sur le marché : trois paroles et deux photographies.',
      html: `<section class="clair">
        ${img('photo-sandra-marche', 'left:0;top:0;width:1060px;height:616px')}
        ${img('photo-sandra-etal', 'left:760px;top:520px;width:380px;height:357px;border:14px solid #eef3ef')}
        <h2 class="titre" style="left:1200px;top:100px;width:640px">Sandra, sur&nbsp;le&nbsp;marché</h2>
        <figure class="mot fort" style="left:1200px;top:330px;width:620px"><blockquote>«&nbsp;Ils passent leur vie à rembourser leur&nbsp;dette.&nbsp;»</blockquote></figure>
        <figure class="mot" style="left:1200px;top:640px;width:600px"><blockquote>«&nbsp;Je n’utilise pas du tout de technologie.&nbsp;»</blockquote><figcaption>Sandra</figcaption></figure>
        <figure class="mot" style="left:110px;top:668px;width:600px"><blockquote>«&nbsp;Les agriculteurs ont du mal à s’en&nbsp;sortir.&nbsp;»</blockquote></figure>
        ${rang(4)}
      </section>`,
    },
    {
      alt: 'Deux réponses opposées : « Je ne suis pas pour le numérique » (Mustafa), « ce serait une erreur de dire non » (Adel).',
      html: `<section class="plein voile-b fort-b">${img('film-053')}
        <figure class="duel" style="left:110px;bottom:104px;width:760px"><blockquote>«&nbsp;Je ne suis pas pour le&nbsp;numérique.&nbsp;»</blockquote><figcaption>Mustafa, maraîcher</figcaption></figure>
        <figure class="duel" style="left:1060px;bottom:104px;width:760px"><blockquote>«&nbsp;Dans l’absolu, ce serait une erreur de dire&nbsp;non.&nbsp;»</blockquote><figcaption>Adel, ingénieur agronome</figcaption></figure>
      </section>`,
    },
    {
      alt: 'Trois freins relevés : la réticence, la méconnaissance, l’endettement.',
      html: `<section class="nuit">
        <h2 class="titre" style="left:110px;top:90px;width:1700px">Trois freins. Un sujet de conduite du&nbsp;changement.</h2>
        <div class="cartes">
          <div style="background:#${VERT}">${pic('barriere', VERT)}<h3>La réticence</h3><p>Des réserves face au numérique, qui vont parfois jusqu’au&nbsp;rejet.</p></div>
          <div style="background:#${BLEU}">${pic('question', BLEU)}<h3>La méconnaissance</h3><p>Trop peu d’information sur les outils qui&nbsp;existent.</p></div>
          <div style="background:#${CORAIL}">${pic('pieces', CORAIL)}<h3>L’endettement</h3><p>Une technologie de pointe engage souvent sur le long&nbsp;terme.</p></div>
        </div>
      </section>`,
    },
    partie(1, JAUNE, 'cible', 'Transformer trois freins en une question à laquelle on peut&nbsp;répondre.'),
    {
      alt: 'La question recentrée : « Comment faciliter la compréhension et l’intérêt des technologies numériques, pour permettre leur adoption ? » et trois objectifs.',
      html: `<section class="vert">
        <h2 class="grand" style="left:110px;top:120px;width:1640px">Comment faciliter la compréhension et l’intérêt des technologies numériques, pour permettre leur adoption&nbsp;?</h2>
        <div class="buts">
          <div style="background:#${VERT}">${pic('livre', VERT)}<h3>Rendre l’information accessible</h3></div>
          <div style="background:#${BLEU}">${pic('ampoule', BLEU)}<h3>La rendre facile à&nbsp;comprendre</h3></div>
          <div style="background:#${CORAIL}">${pic('panneau', CORAIL)}<h3>Accompagner du début à la&nbsp;fin</h3></div>
        </div>
      </section>`,
    },
    {
      alt: 'Le postulat : choisir un tracteur comme on choisit un ordinateur, en demandant conseil, en regardant des vidéos et en comparant.',
      html: `<section class="jaune">
        <h2 class="geant" style="left:110px;top:90px;width:1700px;font-size:160px">Choisir un tracteur, comme on choisit un&nbsp;ordinateur.</h2>
        <p class="corps" style="left:114px;top:416px;width:1300px">Un étudiant qui change d’ordinateur a trois réflexes. Un agriculteur peut avoir les mêmes, si quelqu’un traduit la&nbsp;technique.</p>
        <div class="buts">
          <div style="background:#${CLAIR}">${pic('bulle', CLAIR)}<h3>Demander quel produit est fait pour&nbsp;lui</h3></div>
          <div style="background:#${CLAIR}">${pic('lecture', CLAIR)}<h3>Regarder des vidéos qui&nbsp;expliquent</h3></div>
          <div style="background:#${CLAIR}">${pic('balance', CLAIR)}<h3>Comparer pour trouver le plus&nbsp;adapté</h3></div>
        </div>
      </section>`,
    },
    {
      alt: 'Storyboard en huit cases dessinées à la main, des cultures qui souffrent au champ qui se porte mieux.',
      html: `<section class="jaune">
        <h2 class="titre" style="left:40px;top:44px;width:1800px;font-size:76px">De l’inquiétude à la décision, dessiné à la&nbsp;main.</h2>
        <div class="cases">${[
          'Les cultures souffrent.', 'Il s’assoit devant l’écran.', 'Il dit ce qui le préoccupe.', 'On lui pose des questions.',
          'Des machines apparaissent.', 'L’une lui plaît.', 'Il regarde, compte, décide.', 'Le champ se porte mieux.',
        ].map((t, i) => `<div><i style="background-image:url(images/story-${i + 1}.jpg)"></i><p>${t}</p></div>`).join('')}</div>
      </section>`,
    },
    {
      alt: 'Le principe en trois temps : cerner la ferme, simplifier les données, aider la décision, avec l’écran correspondant.',
      html: `<section class="vert">
        <h2 class="titre" style="left:110px;top:100px;width:1000px">Trois temps, trois&nbsp;gestes.</h2>
        <div class="temps">
          <div><h3>Cerner le problème</h3><p>Un questionnaire en images, sur la ferme et ses&nbsp;priorités.</p>${tel('activite')}</div>
          <div><h3>Simplifier les données</h3><p>Le même champ, sans puis avec la&nbsp;technologie.</p>${tel('desherbeur-avec')}</div>
          <div><h3>Aider à décider</h3><p>Essayer, en parler, ou attendre. Trois vraies&nbsp;réponses.</p>${tel('decider')}</div>
        </div>
      </section>`,
    },
    partie(2, VERT, 'robot', 'Un parcours sur téléphone, qui part de la ferme avant de parler&nbsp;machine.'),
    {
      alt: 'Le parti pris : « Ne rien vendre. Aider à décider. », dans l’objectif de la caméra du tracteur.',
      html: `<section class="plein sombre">${img('film-081')}
        <h2 class="geant centre" style="top:360px;font-size:142px">Ne rien vendre.<br>Aider à décider.</h2>
        <p class="corps centre" style="top:650px;width:640px;margin-inline:auto">On peut garder les mains dans la terre et choisir la machine qui&nbsp;aide.</p>
      </section>`,
    },
    {
      alt: 'Le parcours complet en six écrans : accueil, activité, surface, proposition, comprendre, décider.',
      html: `<section class="clair">
        <h2 class="titre" style="left:110px;top:90px;width:1700px">La ferme d’abord, la machine&nbsp;ensuite.</h2>
        <p class="corps" style="left:112px;top:212px;width:1500px">Trois questions, une proposition, une comparaison, une décision. Et une recherche pour qui sait déjà ce qu’il&nbsp;veut.</p>
        <div class="ecrans">${[
          ['accueil', 'Accueil'], ['activite', 'Activité'], ['surface', 'Surface'], ['proposition', 'Proposition'], ['desherbeur-avec', 'Comprendre'], ['decider', 'Décider'],
        ].map(([n, t]) => `<div>${tel(n)}<p>${t}</p></div>`).join('')}</div>
      </section>`,
    },
    {
      alt: 'Quatre activités, quatre champs vus du ciel : céréales, maraîchage, élevage, viticulture, et l’écran du questionnaire.',
      html: `<section class="nuit">
        <div class="bandes">${[['ble', 'Céréales'], ['salade', 'Maraîchage'], ['herbe', 'Élevage'], ['vigne', 'Viticulture']]
          .map(([n, t]) => `<div style="background-image:url(images/champ-${n}.jpg)"><p>${t}</p></div>`).join('')}</div>
        <div class="pave"><h2 class="titre">Touchez une culture, le champ se&nbsp;replante.</h2>
        <p class="corps">La culture choisie s’ouvre, les autres s’effacent. On répond d’un pouce, même&nbsp;dehors.</p></div>
        ${tel('activite', 'left:1110px;top:140px;--l:400px')}
      </section>`,
    },
    {
      alt: 'La surface change le point de vue : le champ à 12 hectares et à 1 000 hectares, avec l’écran du curseur.',
      html: `<section class="nuit">
        ${img('champ-ha-petit', 'left:700px;top:0;width:610px;height:1080px')}
        ${img('champ-ha-grand', 'left:1310px;top:0;width:610px;height:1080px')}
        <p class="etiquette" style="left:732px;bottom:32px">12 ha</p><p class="etiquette" style="right:32px;bottom:32px">1 000 ha</p>
        <div class="pave"><h2 class="titre">Dix hectares ou mille : ce n’est pas la même&nbsp;ferme.</h2>
        <p class="corps">La surface et la priorité décident de ce qui vaut la peine d’être&nbsp;proposé.</p></div>
        ${tel('surface', 'left:1110px;top:140px;--l:400px')}
      </section>`,
    },
    {
      alt: 'La proposition : un robot de désherbage pour 12 hectares de maraîchage, avec ses raisons et son niveau d’investissement.',
      html: `<section class="plein nuit">${img('champ-proposition')}
        <h2 class="titre" style="left:110px;top:330px;width:660px">Un choix, et&nbsp;ses&nbsp;raisons.</h2>
        <p class="corps" style="left:112px;top:560px;width:620px">Chaque proposition dit pourquoi elle est là, et quand elle ne convient pas. L’investissement se lit tout de suite&nbsp;: la dette est le frein le plus durement&nbsp;nommé.</p>
        ${tel('proposition', 'left:855px;top:140px;--l:400px')}
      </section>`,
    },
    {
      alt: 'Comprendre par la comparaison : le guidage optique du tracteur, sans puis avec, sur un champ de céréales.',
      html: `<section class="nuit">${img('champ-ble', 'left:960px;top:0;width:960px;height:1080px')}
        <h2 class="titre" style="left:110px;top:300px;width:740px">Voir ce qu’elle voit. Garder ce qui&nbsp;compte.</h2>
        <p class="corps" style="left:112px;top:540px;width:680px">Un geste montre le même champ, sans, puis avec. Une ligne dit toujours ce qui reste entre les mains de&nbsp;l’agriculteur.</p>
        ${tel('tracteur-sans', 'left:985px;top:125px;--l:415px')}${tel('tracteur-avec', 'left:1440px;top:125px;--l:415px')}
      </section>`,
    },
    {
      alt: 'Trois champs vus par la caméra des machines : le passage dans le blé, les salades et les adventices, le rang de vigne.',
      html: `<section class="nuit">
        <h2 class="titre" style="left:110px;top:100px;width:1500px">Le champ, vu par la&nbsp;machine.</h2>
        <div class="yeux">
          <div>${oeil('tracteur')}<h3>Guidage optique</h3><p>La caméra suit le passage des roues entre les&nbsp;blés.</p></div>
          <div>${oeil('desherbeur')}<h3>Robot de désherbage</h3><p>Les salades sont cerclées, les herbes à retirer&nbsp;barrées.</p></div>
          <div>${oeil('enjambeur')}<h3>Robot enjambeur</h3><p>Le rang de vigne est encadré, le robot passe&nbsp;au-dessus.</p></div>
        </div>
      </section>`,
    },
    {
      alt: 'Ce qui reste entre vos mains, pour huit équipements : du volant du tracteur aux vendanges.',
      html: `<section class="clair">
        <h2 class="titre" style="left:110px;top:64px;width:1700px">Ce qui reste entre vos&nbsp;mains.</h2>
        <div class="mains">${[
          ['tracteur', 'Guidage optique du tracteur', 'Le volant, le pas de travail et le dernier&nbsp;mot.'],
          ['desherbeur', 'Robot de désherbage', 'Planter, goûter, récolter.'],
          ['enjambeur', 'Robot enjambeur', 'La taille, les vendanges, le&nbsp;vin.'],
          ['traite', 'Robot de traite', 'La visite au troupeau, à votre&nbsp;heure.'],
          ['irrigation', 'Irrigation pilotée', 'Le seuil, et la vanne qu’on ferme à la&nbsp;main.'],
          ['collier', 'Colliers de suivi', 'L’approcher, l’examiner, la&nbsp;soigner.'],
          ['capteur', 'Capteurs de sol', 'Y aller, et toucher la terre pour&nbsp;trancher.'],
          ['station', 'Station météo connectée', 'Lire le ciel, et décider de sortir ou&nbsp;non.'],
        ].map(([n, t, r]) => `<div><i style="background-image:url(images/scene-${n}.jpg)"></i><p>${t}</p><h3>${r}</h3></div>`).join('')}</div>
      </section>`,
    },
    {
      alt: 'La décision : essayer d’abord, en parler, ou « pas maintenant ».',
      html: `<section class="plein nuit">${img('champ-decider')}
        <h2 class="titre" style="left:110px;top:330px;width:700px">«&nbsp;Pas maintenant&nbsp;» est une&nbsp;réponse.</h2>
        <p class="corps" style="left:112px;top:560px;width:620px">Accompagner une décision, ce n’est pas pousser à l’achat. La communauté arrive ici, au moment où elle sert&nbsp;: aller voir la machine chez quelqu’un qui&nbsp;l’utilise.</p>
        ${tel('decider', 'left:855px;top:140px;--l:400px')}
      </section>`,
    },
    {
      alt: 'De la recherche à la solution, frein par frein. Réticence : partir de la ferme. Méconnaissance : montrer l’effet dans un champ. Endettement : annoncer l’investissement et accepter « pas maintenant ».',
      html: `<section class="clair">
        <div class="tableau">
          <h2>Recherche</h2><h2>Objectif</h2><h2>Solution</h2>
          ${[
            ['barriere', 'La réticence', '«&nbsp;Je n’utilise pas du tout de technologie.&nbsp;»', 'panneau', 'Accompagner du début à la&nbsp;fin', 'Partir de la ferme, pas de l’outil. Trois questions simples, posées en&nbsp;images.'],
            ['question', 'La méconnaissance', '«&nbsp;Cela dépendrait de son utilisation et de son&nbsp;coût.&nbsp;»', 'ampoule', 'La rendre facile à&nbsp;comprendre', 'Montrer l’effet dans un champ, sans puis avec, au lieu d’une fiche&nbsp;technique.'],
            ['pieces', 'L’endettement', '«&nbsp;Ils passent leur vie à rembourser leur&nbsp;dette.&nbsp;»', 'livre', 'Rendre l’information accessible', 'Annoncer l’investissement d’emblée, et faire de «&nbsp;pas maintenant&nbsp;» une vraie&nbsp;réponse.'],
          ].map(([a, frein, mot, b, but, rep]) => `<div style="background:#${BLEU}">${pic(a, BLEU)}<div><h3>${frein}</h3><p>${mot}</p></div></div><div style="background:#${JAUNE}">${pic(b, JAUNE)}<h3>${but}</h3></div><div style="background:#${VERT}"><p>${rep}</p></div>`).join('\n          ')}
        </div>
      </section>`,
    },
    {
      alt: 'Le langage visuel : l’écran de la surface et la zone que le pouce atteint, les couleurs, la typographie et trois mesures de lisibilité.',
      html: `<section class="pouce">
        <svg class="portee" viewBox="0 0 1920 1080">${[980, 740, 500, 270].map((r, i) => `<circle cx="1190" cy="1010" r="${r}" fill="${['#ffcf47', '#ffd968', '#ffe48e', '#fff0bd'][i]}"/>`).join('')}</svg>
        <h2 class="geant">Lisible dehors, d’un&nbsp;pouce.</h2>
        ${tel('surface', 'left:725px;top:78px;--l:530px')}
        <div class="nuancier">${['0f2b2c', 'f5f9ec', 'dcefb4', 'ffc629'].map((c) => `<i style="background:#${c}"></i>`).join('')}</div>
        <p class="corps police">Instrument Sans, resserrée pour les titres, large pour les&nbsp;textes.</p>
        <div class="mesures">
          <div><b>14:1</b><p>Le contraste du texte, pour lire en plein&nbsp;soleil.</p></div>
          <div><b>60&nbsp;px</b><p>La hauteur du bouton principal, pour ne pas avoir à&nbsp;viser.</p></div>
          <div><b>En bas</b><p>Les réponses et l’action, là où le pouce&nbsp;arrive.</p></div>
        </div>
      </section>`,
    },
    {
      alt: 'Fin : « La machine passe. La main reste. », le tracteur au bout des rangs.',
      html: `<section class="plein voile-b">${img('film-030')}
        <h2 class="geant" style="left:110px;bottom:210px;width:1500px">La machine passe.<br>La main&nbsp;reste.</h2>
        <p class="corps" style="left:116px;bottom:96px;width:1600px">Gaspard Bayle. L’interface se manipule sur <a href="https://gasdrago.github.io/portfoliogas2/projets/inrae/">gasdrago.github.io/portfoliogas2/projets/inrae</a></p>
      </section>`,
    },
  ];
};
