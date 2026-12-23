/** Les planches d'EvoBIM : un tableau de { alt, html }. */
const img = (nom, style) => `<div class="image" style="background-image:url(images/${nom}.png);${style}"></div>`;
const plein = (nom) => `<div class="plein" style="background-image:url(images/${nom}.jpg)"></div>`;
const en = (x, y, l, html) => `<div style="left:${x}px;top:${y}px;width:${l}px">${html}</div>`;
const mot = (s) => s[0].toUpperCase() + s.slice(1);

export const planches = ({ MODULES, NOMS, USAGES, VIES, ETAPES, gardes, gens }) => {
  const svg = (boite, traits, rouge = [], style = '') =>
    `<svg viewBox="${boite}" fill="none" stroke-linejoin="round" style="${style}">${[...traits.map((t) => [t, 'currentColor']), ...rouge.map((t) => [t, '#d9300f'])].map(([t, c]) => `<path d="${t.d}" stroke-width="${t.e}" stroke="${t.e ? c : 'none'}" fill="${t.e ? 'none' : c}"/>`).join('')}</svg>`;
  let page = 0;
  const p = (partie, alt, html, classe = '') => {
    page += 1;
    const pied = classe.includes('nu') ? '' : `<div class="pied ${classe.includes('terre') ? 'clair' : ''}"><p>${partie}</p><p>${page}</p></div>`;
    return { alt, html: `<section class="${classe}">${html}${pied}</section>` };
  };
  const surSol = (nom, titre, note) => `${img(nom, 'left:0;top:0;width:1920px;height:770px')}<div class="sol">${en(72, 66, 1160, `<h2>${titre}</h2>`)}${en(1300, 84, 540, note)}</div>`;
  const al = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const vides = new Set([7, 23, 38, 44, 59, 66, 81, 92]);
  const cent = (f, classe = '') => `<div class="cent ${classe}" style="top:90px">${Array.from({ length: 100 }, (_, i) => f(i)).join('')}</div>`;
  const PERSONNES = [
    ['Étudiant', 'Un logement modulable, qui suive ses envies du moment. Et des délais plus courts.', 'debout', 'M7 -61q9 0 9 9v17q0 4 -4 4h-5z'],
    ['Directeur des services techniques d’une collectivité', 'Pas assez de financement, des délais longs, et une loi ZAN qui réduit les terrains à bâtir.', 'debout', 'M8 -36h16v13h-16zM13 -39h6v3h-6z'],
    ['Conductrice de travaux', 'L’existant doit être conservé, et le budget est fixé avant le premier jour.', 'marche', 'M-8 -73.5q0 -8.5 8.5 -8.5q8 0 8 8.5h3v2.2h-19.5z'],
    ['Architecte et maître d’œuvre', 'Une filière morcelée, des envies qui changent en route.', 'debout', 'M9 -60l4 -1.5 8 40 -4 1.5z'],
  ];
  const ACTEURS = [
    ['usagers', 'Usagers et société civile', 'Habitants, associations'],
    ['pouvoirs', 'Pouvoirs publics', 'État, collectivités, urbanisme'],
    ['investisseurs', 'Investisseurs et maîtrise d’ouvrage', 'Promoteurs, bailleurs, banques'],
    ['concepteurs', 'Concepteurs et ingénierie', 'Architectes, bureaux d’études, designers'],
    ['constructeurs', 'Constructeurs', 'Groupes, PME, artisans'],
    ['fournisseurs', 'Fournisseurs et industrie', 'Matériaux, préfabrication, robotique'],
  ];
  const lignes = (l, y, h) => l.map(([t, d], i) => `<div class="ligne" style="top:${y + i * h}px"><h3>${t}</h3><p class="chapo">${d}</p></div>`).join('');

  return [
    p('', 'Couverture : EvoBIM. Un bâtiment dessiné en coupe, habité, avec un grand soleil noir derrière le toit.', `
      ${img('ouverture', 'left:0;top:0;width:1920px;height:770px')}
      <div class="sol">${en(56, 20, 1100, '<h1>EvoBIM</h1>')}${en(1180, 74, 660, '<p class="fort" style="font-size:46px;line-height:1.12;letter-spacing:-.03em">Un bâtiment qui change d’usage, au lieu d’être démoli.</p><p style="margin-top:26px">Earth to Earth, CY école de design, 2025</p>')}</div>`, 'nu'),
    p('Le brief', 'Le brief : quelle organisation industrielle innovante pour optimiser la conception et la réalisation de bâtiments de logements abordables ?', `
      ${en(72, 84, 1700, '<h2 style="font-size:124px">Quelle organisation industrielle innovante pour optimiser la conception et la réalisation de bâtiments de logements abordables&nbsp;?</h2>')}
      ${en(80, 880, 1200, '<p class="chapo">Gaspard Bayle, Matthys Tachon-Panafieu, Améline Guérineau</p>')}`),
    p('Constat', 'Huit logements sur cent sont vides : une façade de cent fenêtres, huit éteintes.', `
      ${cent((i) => `<i class="${vides.has(i) ? 'vide' : ''}"></i>`)}
      ${en(72, 660, 1500, '<h2 style="font-size:150px">Huit logements<br>sur cent sont vides.</h2>')}${en(1400, 960, 440, '<p style="font-size:24px;text-align:right">Insee, 2024</p>')}`, 'noir'),
    p('Constat', 'Près de la moitié des déchets du bâtiment vient de la démolition : la moitié gauche de la façade s’est écroulée.', `
      ${cent((i) => (i % 20 < 10 && i !== 9 ? `<i class="bas" style="transform:translate(${((al(i) - 0.5) * 66).toFixed(0)}px,${((60 + (1 - Math.floor(i / 20) / 4) * 330 + al(i + 400) * 30) * 0.7).toFixed(0)}px) rotate(${((al(i + 9) - 0.5) * 140).toFixed(0)}deg)"></i>` : '<i></i>'), 'tas')}
      ${en(72, 712, 1760, '<h2>Et près de la moitié des déchets du bâtiment vient de la&nbsp;démolition.</h2>')}${en(1400, 960, 440, '<p style="font-size:24px;text-align:right">Ministère de l’Économie, 2024</p>')}`, 'noir'),
    p('Précédents', 'La gare d’Orsay, 1900, devenue musée en 1986 : dans le soleil noir, les trains laissent place aux œuvres.', surSol('gare', 'Une gare, un musée.', '<p class="chapo fort">Orsay, Paris</p><p>1900, puis 1986</p>'), 'terre'),
    p('Précédents', 'La prison de Charles Street, à Boston, 1851, devenue hôtel en 2007 : les barreaux laissent place aux chambres.', surSol('prison', 'Une prison, un hôtel.', '<p class="chapo fort">Charles Street, Boston</p><p>1851, puis 2007. Rien, dans leurs plans, ne le prévoyait.</p>'), 'terre'),
    p('Entretiens', `Quatre entretiens. ${PERSONNES.map(([q, d]) => `${q} : ${d}`).join(' ')}`, `
      <div class="sol" style="height:210px"></div>
      ${en(72, 80, 1500, '<h2>On est allés demander.</h2>')}
      <div class="gens" style="top:276px">${PERSONNES.map(([, d]) => `<p style="font-size:34px;line-height:1.22;color:#0b0b0b">${d}</p>`).join('')}</div>
      <div class="gens" style="top:560px">${PERSONNES.map(([, , pose, o]) => svg('-22 -84 52 84', [{ e: 0, d: gens(0, 0, pose, 1) }], [{ e: 0, d: o }], 'height:310px;display:block;margin-left:-20px')).join('')}</div>
      <div class="gens" style="top:896px">${PERSONNES.map(([q]) => `<p style="font-size:27px;line-height:1.2;color:#fff">${q}</p>`).join('')}</div>`, 'terre nu'),
    p('Entretiens', 'Citation de l’architecte : « Un bon architecte, c’est quelqu’un qui est à l’écoute des besoins. »', `
      ${en(64, 84, 1700, '<h2 class="grand">«&nbsp;Un bon architecte, c’est quelqu’un qui est à l’écoute des&nbsp;besoins.&nbsp;»</h2>')}
      ${en(80, 900, 900, '<p class="chapo">Architecte et maître d’œuvre</p>')}`, 'noir'),
    p('Problématique', 'Problématique : comment industrialiser la conception de bâtiments évolutifs ?', en(64, 84, 1750, '<h2 style="font-size:168px;line-height:.98;letter-spacing:-.06em">Comment industrialiser<br>la conception de<br>bâtiments évolutifs&nbsp;?</h2>')),
    p('Solution', 'La structure reste : des poteaux et aucun mur porteur, la même hauteur à chaque niveau, l’escalier et les réseaux dehors.', `
      ${en(72, 80, 1500, '<h2 class="grand">La structure reste.</h2>')}
      ${[['poteaux', 'Des poteaux, aucun mur porteur.'], ['hauteur', 'La même hauteur à chaque niveau.'], ['escalier', 'L’escalier et les réseaux dehors.']].map(([n, t], i) => img(`os-${n}`, `left:${80 + i * 600}px;top:390px;width:560px;height:330px`) + en(92 + i * 600, 760, 480, `<h3>${t}</h3>`)).join('')}`),
    p('Solution', `Le reste bouge : cinq modules de même taille, ${USAGES.map((u) => NOMS[u][0]).join(', ')}.`, `
      ${en(72, 80, 1500, '<h2 class="grand">Le reste bouge.</h2>')}
      <ul class="trame" style="top:430px;grid-template-columns:repeat(5,1fr);border-bottom:7px solid">${USAGES.map((u) => `<li>${svg('0 -156 200 158', MODULES[u], [], 'border:0')}</li>`).join('')}</ul>
      <div style="left:80px;right:80px;top:745px;display:grid;grid-template-columns:repeat(5,1fr)">${USAGES.map((u) => `<h3 style="font-size:36px">${mot(NOMS[u][0])}</h3>`).join('')}</div>
      ${en(80, 850, 1300, '<p class="chapo">Un seul format, un catalogue commun à toute la filière.</p>')}`),
    p('Solution', 'Le soleil passe, l’usage change : à gauche du soleil des logements, à droite encore des bureaux.', surSol('vies', '<span style="font-size:80px">Le soleil passe, l’usage change.</span>', `<p class="chapo fort">Des bureaux aux logements</p><p>${15 - gardes(VIES[0].plan, VIES[1].plan)} modules changent, ${gardes(VIES[0].plan, VIES[1].plan)} restent.</p>`), 'terre'),
    p('Solution', `Cinq vies pour une même structure : ${VIES.map((v) => v.nom).join(', ')}.`, `
      ${VIES.map((v, i) => { const x = 80 + (i % 3) * 600, y = i < 3 ? 60 : 540; const g = i ? gardes(VIES[i - 1].plan, v.plan) : 0; return img(`vie-${i}`, `left:${x}px;top:${y}px;width:560px;height:330px`) + en(x + 12, y + 346, 540, `<h3>${v.nom}</h3><p style="font-size:26px;margin-top:6px">${i ? `${15 - g} modules changent, ${g} restent` : 'Quinze modules posés'}</p>`); }).join('')}
      ${en(1292, 640, 560, '<h2 style="font-size:92px">Cinq vies, une structure.</h2>')}`),
    p('', 'La maquette en coupe : ossature en bois, quinze modules blancs meublés, silhouettes noires.', `${plein('ouverte')}${en(72, 930, 1700, '<h2 style="font-size:84px">On le dessine, puis on l’assemble.</h2>')}`, 'nu'),
    p('', 'Trois modules sortent entiers de l’ossature.', `${plein('sort')}${en(72, 930, 1700, '<h2 style="font-size:84px">Les pièces sortent entières.</h2>')}`, 'nu'),
    p('', 'La maquette refermée : chaque usage a sa façade, le soleil noir est derrière.', `${plein('finale')}${en(72, 930, 1700, '<h2 style="font-size:84px">Même bâtiment, nouvelle vie.</h2>')}`, 'nu'),
    p('Filière', `La filière en six étapes : ${ETAPES.map((e) => e.nom).join(', ')}.`, `
      <ol class="trame" style="top:50px;grid-template-columns:repeat(3,1fr);left:80px;right:auto;width:1230px">${ETAPES.map((e) => `<li style="height:470px">${svg('0 -152 200 154', e.traits, e.m)}<h3>${e.nom}</h3><p>${e.texte}</p></li>`).join('')}</ol>
      ${en(1370, 50, 480, '<h2 style="font-size:88px">Le module circule. Le&nbsp;bâtiment reste.</h2>')}`),
    p('Plateforme', `La plateforme montre à chacun sa part du même bâtiment : ${ACTEURS.map(([, n]) => n).join(', ')}.`, `
      ${en(72, 50, 1700, '<h2 style="font-size:84px">Six métiers, le même bâtiment.</h2>')}
      ${ACTEURS.map(([id, n, q], i) => { const x = 80 + (i % 3) * 600, y = i < 3 ? 160 : 590; return img(`regard-${id}`, `left:${x}px;top:${y}px;width:530px;height:300px`) + en(x + 8, y + 312, 560, `<h3 style="font-size:33px">${n}</h3><p style="font-size:25px;margin-top:4px">${q}</p>`); }).join('')}`, 'noir'),
    p('Modèle', 'Modèle économique : des modules, des transformations, un abonnement.', `
      ${en(72, 80, 1700, '<h2 style="font-size:136px">Vendre une transformation,<br>éviter une démolition.</h2>')}
      ${lignes([['Des modules', 'Collectivités, bailleurs et promoteurs achètent dans un catalogue commun.'], ['Des transformations', 'Changer l’usage devient une prestation, avec reprise des modules.'], ['Un abonnement', 'La plateforme, le conseil et la maintenance.']], 500, 156)}`),
    p('Cadre', 'Pourquoi maintenant : une loi de juin 2025, une industrie du préfabriqué, des principes de conception réversible.', `
      ${en(72, 80, 1700, '<h2 class="grand">Pourquoi maintenant.</h2>')}
      ${lignes([['La loi', 'Depuis juin 2025, un permis peut autoriser plusieurs usages successifs pendant vingt ans, dans les secteurs que la commune délimite.'], ['L’industrie', 'Energiesprong rénove avec des éléments préfabriqués, BoKlok et Sekisui House fabriquent des logements en usine.'], ['Le métier', 'Poteaux, hauteurs communes, réseaux accessibles : la conception réversible a déjà ses guides.']], 370, 204)}`, 'noir'),
    p('Où en est le projet', 'Réalisé, hypothèses, à vérifier.', `
      ${en(72, 80, 1700, '<h2>Ce qu’il reste à prouver.</h2>')}
      ${[['Réalisé', ['Carte de six familles d’acteurs', 'Quatre entretiens', 'Modèle économique', 'Maquette d’interface']], ['Hypothèses', ['Quinze modules identiques en dimensions', 'Raccords démontables', 'Un catalogue commun à plusieurs industriels']], ['À vérifier', ['Structure, feu et acoustique', 'Coût d’un changement de module', 'Intérêt réel des bailleurs']]].map(([t, l], i) => en(80 + i * 600, 340, 540, `<h3 style="font-size:58px;margin-bottom:22px">${t}</h3>${l.map((x) => `<p style="border-top:2px solid #cfcfcf;padding:18px 0">${x}</p>`).join('')}`)).join('')}`),
  ];
};
