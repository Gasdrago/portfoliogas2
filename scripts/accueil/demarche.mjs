/**
 * Les 24 vignettes de la démarche (six projets, quatre temps), composées à partir des
 * visuels et des planches des projets. Cadre 900 × 1100.
 *   node scripts/accueil/demarche.mjs            (les images de `rendu/` viennent des présentations)
 *   node scripts/accueil/demarche.mjs pli-1 …    (seulement celles-ci)
 * pli-1 est photographiée sur la page du projet : lancer d'abord `npm run build && npm run preview`.
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import sharp from 'sharp';

const { chromium } = createRequire('/')('playwright');
const racine = new URL('../../', import.meta.url).pathname;
const choix = process.argv.slice(2);
const PAGE = process.env.URL ?? 'http://localhost:4321/projets/la-poste/';
const types = { svg: 'image/svg+xml', woff2: 'font/woff2', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
const serveur = createServer((q, r) => {
  const f = racine + decodeURIComponent(q.url.slice(1));
  if (q.url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><body>');
  if (!existsSync(f)) return console.log('absent', f), r.writeHead(404).end();
  r.writeHead(200, { 'content-type': types[f.split('.').pop()] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
}).listen(0);
await new Promise((ok) => serveur.on('listening', ok));
const base = `http://localhost:${serveur.address().port}/`;

const P = (d, n) => `scripts/presentations/${d}/rendu/images/${n}`;
const A = (n) => `src/assets/${n}`;
/** Une image posée dans le cadre : position et largeur en pixels, le reste déborde. */
const im = (src, x, y, l, plus = '') => `<img src="${src}" style="left:${x}px;top:${y}px;width:${l}px;${plus}">`;
const fond = (c, dedans) => `<div class="v" style="background:${c}">${dedans}</div>`;
const fonte = (nom, f) => `@font-face{font-family:${nom};src:url(node_modules/@fontsource-variable/${f});font-weight:100 1000;font-stretch:62% 125%}`;

const V = {
  // Renault
  'renault-1': fond('#1a1a1a', im(A('renault/toucher.webp'), -250, 0, 1617, 'filter:brightness(1.7) contrast(1.1)')),
  'renault-2': fond('#000', `<b class="rh" style="left:186px;top:370px;font-size:262px;letter-spacing:-.06em;font-weight:400;color:#fff">87 %</b>
    <i style="left:200px;top:680px;width:245px;height:84px;background:#fff"></i><i style="left:455px;top:680px;width:140px;height:84px;background:#fff"></i><i style="left:605px;top:680px;width:95px;height:84px;background:#fff"></i>`),
  'renault-3': fond('#d8d8db', im('src/assets/projects/renault/planches/14.jpg', -1010, 40, 1920, 'mix-blend-mode:multiply') + '<i style="left:700px;top:1040px;width:200px;height:60px;background:#d8d8db"></i>'),
  'renault-4': fond('#000', im(A('renault/siege.webp'), -1190, -60, 2200)),
  // La Poste
  'pli-2': fond('#ffcc00', `<i style="left:190px;top:0;width:8px;height:1100px;background:#0c2f8f"></i>${['Envoi standard', 'Envoi recommandé', 'Envoi rapide', 'Envoi urgent', 'Envoi international', 'Timbres'].map((t, k) => `<i style="left:190px;top:${257 + k * 130}px;width:70px;height:8px;background:#0c2f8f"></i><b class="ar" style="left:250px;top:${212 + k * 130}px">${t}</b>`).join('')}<b class="ar" style="left:150px;top:60px;width:600px;background:#c8340b">Le courrier</b>`),
  'pli-3': fond('#ffcc00', im(A('projects/la-poste/visuels/oiseau.webp'), 150, 90, 760)),
  'pli-4': fond('#ffcc00', im(A('projects/la-poste/visuels/centre-de-tri.webp'), -350, 20, 1640)),
  // EvoBIM
  'evobim-1': fond('#fff', `<i style="left:0;top:880px;width:900px;height:220px;background:#0b0b0b"></i>${[136, 620, 1053, 1518].map((x, k) => `<i style="left:${110 + k * 160}px;top:${880 - 860 * 0.62 - 0}px;width:230px;height:${860 * 0.62}px;mix-blend-mode:multiply;background:url(src/assets/projects/earth-to-earth/planches/07.jpg) ${-(x * 1.8 - 115)}px ${-(864 * 1.8 - 860 * 0.62)}px/3456px auto"></i>`).join('')}`),
  'evobim-2': fond('#0b0b0b', im('src/assets/projects/earth-to-earth/planches/03.jpg', -170, -90, 3650)),
  'evobim-3': fond('#fff', im(P('evobim', 'vies.png'), -690, 60, 2300) + '<i style="left:0;top:982px;width:900px;height:118px;background:#0b0b0b"></i>'),
  'evobim-4': fond('#dedad4', im(P('evobim', 'sort.jpg'), -560, 0, 1960)),
  // Mobotix
  'sunscan-1': fond('#e4edfd', im(P('mobotix', 'vigie.png'), 190, 20, 700)),
  'sunscan-2': fond('#14234b', '<i class="o" style="--d:820px;background:#ffc21a"></i><i class="o" style="--d:590px;background:#14234b"></i><i class="o" style="--d:430px;background:#3d5ce6"></i><i class="o" style="--d:220px;background:#14234b"></i><i class="o" style="--d:76px;margin:-74px 0 0 74px;background:#fff"></i>'),
  'sunscan-3': fond('#ffc21a', `<i class="p" style="top:-30px"></i><i class="p" style="top:360px"></i><i class="p" style="top:750px"></i>
    ${im(P('mobotix', 'obj-telephone-ffc21a.jpg'), 0, 0, 1, 'display:none')}${im(P('mobotix', 'robot.png'), 455, 410, 300)}${im(P('mobotix', 'camo.svg'), 480, 815, 250)}<i style="left:530px;top:30px;width:150px;height:256px;border-radius:26px;border:12px solid #14234b;background:#fff"></i><i style="left:556px;top:66px;width:98px;height:60px;border-radius:10px;background:#a9d3f5"></i><i style="left:556px;top:140px;width:98px;height:22px;border-radius:11px;background:#3d5ce6"></i><i style="left:556px;top:176px;width:66px;height:22px;border-radius:11px;background:#ffc21a"></i>`),
  'sunscan-4': fond('#a9d3f5', im('src/assets/projects/mobotix/planches/10.jpg', -30, -330, 2400) + im(A('mobotix/piscine.jpg'), 615, -10, 625) + '<i style="left:0;top:900px;width:615px;height:200px;background:#a9d3f5"></i><i style="left:0;top:0;width:615px;height:90px;background:#a9d3f5"></i>'),
  // Comp-AI-gnons
  'idf-1': fond('#fdfdff', `<div class="seyes"></div>${[['solitude', 325, 262, 74, '#1b1f4a', 2], ['fatigue', 275, 372, 108, '#26309b', -4], ['stress', 310, 520, 128, '#c2182f', 3], ['réussite', 285, 690, 92, '#26309b', -2], ['sacs lourds', 365, 805, 70, '#1b1f4a', 2]].map(([m, x, y, t, c, r]) => `<b class="pw" style="left:${x}px;top:${y}px;font-size:${t}px;color:${c};rotate:${r}deg">${m}</b>`).join('')}`),
  'idf-2': fond('#ffe27a', im(A('idf/calme.webp'), -40, 120, 860)),
  'idf-3': fond('#fdfdff', `<div class="seyes"></div>${im(A('idf/croquis-3.webp'), 150, 210, 720)}`),
  'idf-4': fond('#222', im(A('idf/presentoir.jpg'), 0, -60, 900)),
  // INRAE
  'inrae-1': fond('#7f9a58', im(P('inrae', 'photo-mustafa-plant.jpg'), -271, 0, 1171)),
  'inrae-2': fond('#cfe0f7', im(P('inrae', 'pic-question-cfe0f7.jpg'), -80, 90, 920)),
  'inrae-3': fond('#ffc629', [1, 2, 3, 4, 5, 6].map((n) => im(P('inrae', `story-${n + 1}.jpg`), n % 2 ? 0 : 455, [0, 0, 1, 1, 2, 2][n - 1] * 372, 445)).join('')),
  'inrae-4': fond('#31521e', im('src/assets/projects/inrae/visuels/vignette.jpg', -120, -40, 1000)),
};

const nav = await chromium.launch();
const faire = async (nom) => {
  const page = await nav.newPage({ viewport: { width: 900, height: 1100 } });
  await page.goto(base);
  await page.setContent(`<base href="${base}"><style>
    ${fonte('RH', 'red-hat-display/files/red-hat-display-latin-wght-normal.woff2')}${fonte('AR', 'archivo/files/archivo-latin-standard-normal.woff2')}${fonte('PW', 'playwrite-fr-moderne/files/playwrite-fr-moderne-fallback-wght-normal.woff2')}
    body{margin:0}.v{position:relative;width:900px;height:1100px;overflow:hidden}.v>*{position:absolute;max-width:none}
    b{line-height:1;white-space:nowrap}.rh{font-family:RH}.pw{font-family:PW;font-weight:400}
    .o{width:var(--d);height:var(--d);border-radius:50%;left:calc(400px - var(--d)/2);top:calc(550px - var(--d)/2)}
    .p{left:420px;width:370px;height:370px;border-radius:50%;background:#fff}
    .seyes{inset:0;background:linear-gradient(#c9c3ec 2px,transparent 2px) 0 20px/100% 152px,linear-gradient(to right,#c9c3ec 1.5px,transparent 1.5px) 40px 0/152px 100%,linear-gradient(#e6e9f8 1px,transparent 1px) 0 20px/100% 38px}
    .ar{width:660px;padding:30px 34px;background:#0c2f8f;color:#fff;font:750 38px/1 AR}
  </style>${V[nom]}`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]));
  await page.waitForTimeout(150);
  await ecrire(nom, await page.screenshot());
  await page.close();
};
const ecrire = (nom, png) => sharp(png).resize(900, 1100).webp({ quality: 88 }).toFile(`${racine}src/assets/demarche/temps/${nom}.webp`);
/** Les lettres de Pli, photographiées sur la page. */
const lettres = async () => {
  const page = await nav.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(PAGE, { waitUntil: 'load' });
  await page.addStyleTag({ content: '[data-header], .progress { visibility: hidden !important; }' });
  await page.evaluate(() => scrollTo({ top: innerHeight * 0.55, behavior: 'instant' }));
  await page.waitForTimeout(3500);
  await ecrire('pli-1', await sharp(await page.screenshot()).extract({ left: 1400, top: 0, width: 1472, height: 1800 }).toBuffer());
  await page.close();
};
const noms = choix.length ? choix : ['pli-1', ...Object.keys(V)];
for (let i = 0; i < noms.length; i += 4) await Promise.all(noms.slice(i, i + 4).map((n) => (n === 'pli-1' ? lettres() : faire(n))));
await nav.close();
serveur.close();
