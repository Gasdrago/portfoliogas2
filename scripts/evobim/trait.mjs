// Direction A : la coupe au trait. Exporte dessin(plan, rouge) → SVG.
const W=200,H=152,NX=5,NZ=3;
const t=(d,w=1.6,x='')=>`<path d="${d}" stroke-width="${w}" ${x}/>`;
const r=(x,y,w,h,s=1.6,x2='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" stroke-width="${s}" ${x2}/>`;
const c=(x,y,q,s=1.6,x2='')=>`<circle cx="${x}" cy="${y}" r="${q}" stroke-width="${s}" ${x2}/>`;
export const gens=(x,y,k=1,p=0)=>{const poses=[
 'M-6 -62 q6 -5 12 0 l3 26 -4 1 -1 -14 1 22 1 27 h-5 l-2 -26 -2 26 h-5 l1 -27 1 -22 -1 14 -4 -1z',
 'M-5 -62 q6 -5 11 0 l6 20 -4 2 -6 -12 0 20 9 30 -5 2 -11 -26 -8 27 -5 -2 8 -30 0 -20 -5 14 -4 -1z',
 'M-7 -40 q5 -6 11 -2 l3 18 12 1 0 5 -14 1 14 1 1 16 -5 0 -1 -11 -20 1z'];
 const t=[-72,-72,-51][p];return `<g transform="translate(${x} ${y}) scale(${k})" fill="var(--e)" stroke="none"><circle cx="${p==2?-1:0}" cy="${t}" r="6.2"/><path d="${poses[p]}"/></g>`};
const vitre=(x,y,w,h)=>t(`M${x+w*.2} ${y+h*.62}L${x+w*.55} ${y+h*.2}M${x+w*.34} ${y+h*.7}L${x+w*.74} ${y+h*.22}`,1);
const M={
 logement:(g)=>{const y=H;return r(118,44,58,74)+t('M147 44V118')+vitre(118,44,28,74)+vitre(148,44,28,74)+ // fenêtre
  t(`M14 ${y}v-26q0-5 5-5h62q5 0 5 5v26M14 ${y-14}h72M20 ${y-31}v-9q0-4 4-4h14q4 0 4 4v9M14 ${y-46}v46`)+ // lit
  t(`M50 0v22M38 34q12-22 24 0z`)+gens(103,y,.92,0)+t('M100 58h-26v20h26z',1.2)},
 bureau:(g)=>{const y=H;let s='';for(let i=0;i<5;i++)s+=r(10+i*36,14,36,66,1.1)+vitre(10+i*36,14,36,66);
  for(const x of [16,108])s+=t(`M${x} ${y-36}h72M${x+5} ${y-36}V${y}M${x+67} ${y-36}V${y}`)+r(x+30,y-62,30,20)+t(`M${x+45} ${y-42}v6M${x+38} ${y-36}h14`)+gens(x+12,y,.92,2);return s},
 lieu:(g)=>{const y=H;return t('M0 20H200',1)+[30,70,110,150].map(x=>t(`M${x} 0v28`,1)+c(x,34,6)).join('')+t(`M26 ${y-40}h148M34 ${y-40}V${y}M166 ${y-40}V${y}M100 ${y-40}V${y}`,2)+gens(16,y,.92,1)+gens(88,y-0,.92,0)+gens(186,y,.92,0)+t(`M52 ${y-40}v-14h26v14M120 ${y-40}l6-18h20l6 18`)},
 etudiant:(g)=>{const y=H;return t('M100 0V152',2.4)+[0,100].map(d=>t(`M${d+8} ${y}V34M${d+62} ${y}V34M${d+8} 66h54M${d+8} 56h54M${d+8} 58q0-9 9-9h6`)+t(`M${d+12} ${y-34}h46`)+r(d+30,y-54,18,14)+gens(d+22,y,.84,2)+r(d+70,28,22,40,1.1)+vitre(d+70,28,22,40)).join('')}};
export const dessin=(plan,neuf={},tire=0)=>{const w=W*NX,h=H*NZ;let s='';
 plan.forEach((l,k)=>l.forEach((m,i)=>{const n=neuf[`${i},${k}`];s+=`<g transform="translate(${i*W} ${(NZ-1-k)*H})" ${n?'style="--e:var(--n)"':''} stroke="var(--e)" fill="none">${n?`<rect width="${W}" height="${H}" fill="var(--f)" stroke="none"/>`:''}${M[m]()}</g>`}));
 // Ossature : ce qui reste, en gras
 let o='';for(let i=0;i<=NX;i++)o+=`M${i*W} -34V${h}`;let d='';for(let k=0;k<=NZ;k++)d+=r(-14,k*H-5,w+28,10,2.2,'fill="var(--p)"');
 const toit=`<path d="M-60 -178L${w+66} -40v14L-60 -164z" fill="var(--p)" stroke-width="2.6"/>`+[0,1,2,3,4,5].map(i=>t(`M${i*W} ${-171+i*W*138/(w+126)+20}V0`,4)).join('')+Array.from({length:49},(_,i)=>t(`M${i*20+10} ${-160+(i*20+70)*138/(w+126)+2}V-5`,.8)).join('');
 let esc='';for(let k=0;k<NZ;k++){const a=k%2?w+116:w+24,b=k%2?w+24:w+116,y=h-k*H;let q=`M${a} ${y}`;for(let e=0;e<9;e++)q+=`v${-H/9}h${(b-a)/9}`;esc+=t(q,1.6)+t(`M${a} ${y-34}L${b} ${y-H-34}`,1)}esc+=t(`M${w+130} ${h}V-34`,4)+[1,2,3].map(k=>r(w+12,h-k*H-3,118,6,1.6,'fill="var(--p)"')).join('');
 return `<g stroke="var(--t)" fill="none">${toit}${esc}</g>${s}<g stroke="var(--t)" fill="none">${t(o,5)}${d}</g>`};
export const arbre=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})" stroke="var(--t)" fill="none">${t('M0 0V-150M0 -60q-26 -4 -26 -34M0 -92q24 -4 24 -30M0 -40q30 -2 34 -24',2)}${c(0,-176,26,1.8,'fill="var(--p)"')}${c(-28,-112,18,1.8,'fill="var(--p)"')}${c(28,-136,16,1.8,'fill="var(--p)"')}${c(36,-76,13,1.8,'fill="var(--p)"')}</g>`;
