/**
 * Recadrages éditoriaux des planches (génère src/assets/crops/*.jpg).
 * Les planches originales restent intactes ; relancer : `node scripts/crops.mjs`.
 * Coordonnées en pixels sur les planches 1920×1080.
 */
import sharp from 'sharp';

const crops = [
  // Maquettes Sun Scan sans la bulle de légende — format 4:5 et carré.
  { src: 'mobotix/20.png', out: 'mobotix-app-portrait.jpg', left: 372, top: 0, width: 704, height: 880 },
  { src: 'mobotix/20.png', out: 'mobotix-app-square.jpg', left: 330, top: 40, width: 840, height: 840 },
  // Rendu 3D du volant, sans le bloc de texte de la planche.
  { src: 'renault/29.png', out: 'renault-volant.jpg', left: 0, top: 60, width: 1020, height: 1020 },
  // Post-it, la mascotte IA de La Poste (planche « Les principes »).
  { src: 'la-poste/23.png', out: 'laposte-postit.jpg', left: 40, top: 60, width: 696, height: 870 },
  // EvoBIM : logo et illustration, sans le titre de planche.
  { src: 'earth-to-earth/12.png', out: 'earth-evobim.jpg', left: 214, top: 240, width: 1492, height: 840 },
  // Interface BIM 4.0 à l'écran.
  { src: 'earth-to-earth/18.png', out: 'earth-bim.jpg', left: 540, top: 400, width: 840, height: 525 },
  // INRAE : photos de terrain, sorties des planches d'entretien.
  { src: 'inrae/08.png', out: 'inrae-chaudronnerie-halle.jpg', left: 1070, top: 83, width: 769, height: 445 },
  { src: 'inrae/08.png', out: 'inrae-chaudronnerie-facade.jpg', left: 1070, top: 552, width: 474, height: 446 },
  { src: 'inrae/09.png', out: 'inrae-mustafa-serre.jpg', left: 1070, top: 81, width: 769, height: 447 },
  { src: 'inrae/09.png', out: 'inrae-mustafa-plant.jpg', left: 1070, top: 552, width: 474, height: 446 },
  { src: 'inrae/10.png', out: 'inrae-sandra-marche.jpg', left: 1070, top: 81, width: 769, height: 447 },
  { src: 'inrae/10.png', out: 'inrae-sandra-etal.jpg', left: 1070, top: 552, width: 474, height: 446 },
  // INRAE : les huit cases du storyboard.
  { src: 'inrae/22.png', out: 'inrae-story-1.jpg', left: 218, top: 334, width: 346, height: 264 },
  { src: 'inrae/22.png', out: 'inrae-story-2.jpg', left: 582, top: 334, width: 334, height: 264 },
  { src: 'inrae/22.png', out: 'inrae-story-3.jpg', left: 930, top: 324, width: 400, height: 268 },
  { src: 'inrae/22.png', out: 'inrae-story-4.jpg', left: 1341, top: 324, width: 390, height: 266 },
  { src: 'inrae/22.png', out: 'inrae-story-5.jpg', left: 204, top: 609, width: 368, height: 220 },
  { src: 'inrae/22.png', out: 'inrae-story-6.jpg', left: 583, top: 609, width: 336, height: 218 },
  { src: 'inrae/22.png', out: 'inrae-story-7.jpg', left: 932, top: 604, width: 378, height: 246 },
  { src: 'inrae/22.png', out: 'inrae-story-8.jpg', left: 1324, top: 602, width: 344, height: 246 },
];

for (const c of crops) {
  await sharp(`src/assets/projects/${c.src}`)
    .extract({ left: c.left, top: c.top, width: c.width, height: c.height })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(`src/assets/crops/${c.out}`);
  console.log('✓', c.out);
}
