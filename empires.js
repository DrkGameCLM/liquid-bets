/* Empires v11 : module isolé (Shadow DOM). Utilise S, save, render, DB, ME, OWN, RO, firstSnap, DEVID du site.
   L’ARGENT NE SERT QU’À RECRUTER DES SOLDATS (SOL par soldat). Chaque base a sa garnison (b.t) ; tout se paie en soldats :
   expansion (prix du pixel selon le territoire total), attaque, renfort de pixels, niveaux, liens. Une base attaquée se défend seule avec sa garnison. */
(()=>{'use strict';

/* ═════════ RÈGLES (sans interface) ═════════ */
const W=384,H=224,N=W*H,MIN=1000,MAX=10,MAXQ=3,LVL=10,TAU=Math.PI*2,
SOL=10,TMIN=100,NOSOL='Pas assez de soldats dans cette base.',
VER=12,       // version des règles : une partie enregistrée avec d’anciennes règles est remise à zéro (tout est remboursé), sauf v7 (voir assecher) et v8 (conservée telle quelle)
DMIN=12,     // distance minimale entre deux bases (cases)
ECART=2,     // cases libres exigées entre le disque d’une nouvelle base et tout territoire (le mien compris)
TPX=500,     // prix d’un pixel = 1 soldat + 1 par tranche de TPX pixels possédés (toutes les bases du joueur)
CAP=1e8,     // plafond par base (100 M : assez pour l’emblème Ultime) : garnison + soldats partis en ordre depuis elle
BDEF=1.1,    // avantage de la défense (+10 %)
NIV=1.17,    // chaque niveau d’attaque ou de défense multiplie la force par NIV
FMIN=12,     // force minimale d’un assaut = FMIN tentatives sur la cible
CMIN=3,      // force minimale d’un assaut visant un centre = CMIN tentatives sur ce centre
NANG=5,      // niveaux de colère : 0 = entente pacifique … 4 = hostilité maximale (purement visuel)
UP0=.08,     // passer du niveau 1 au niveau 2 coûte 8 % de la mise de la base…
UPG=1.6,     // …puis chaque niveau coûte 1,6 fois le précédent
UDEF=1,    // la défense et l’attaque coûtent le même prix
RETREF=.8,   // retirer des soldats rend 80 % de leur prix
DONMAX=.5,   // une base reliée donne au plus 50 % de sa garnison
DONCD=300000,// puis attend 5 min avant de redonner
SCRAPREF=.8, // une base supprimée rend SCRAPREF (80 %) de sa valeur récupérable
LIFE=960,    // durée maximale d’un ordre, en cycles de calcul
ASLOW=2.5,   // tout ce qui avance pixel par pixel (assauts, expansions, agrandissements, démantèlement) est ASLOW fois plus lent
VIT=4,       // pixels par cycle : la même vitesse pour tous les ordres (un pixel renforcé demande le double)
TICK=1500,   // durée d’un cycle de calcul (ms) : c’est le réglage global de la vitesse des pixels
CUTS=30,     // délai (secondes de jeu) pour raccorder une zone coupée de son centre avant que ses pixels ne meurent
CUTC=Math.max(1,Math.round(CUTS*1000/TICK)),   // ce délai en cycles de calcul (30 s ÷ 1,5 s = 20) : compté en cycles, donc suspendu tant que personne n’est connecté
DMT=Math.round(4*ASLOW),   // un démantèlement dure DMT cycles
RMAXL=60,    // épaisseur maximale (en couches) prise en compte par un agrandissement
BRKS=60,     // préavis de rupture d’une paix (secondes de jeu)
BRKC=Math.round(BRKS*1000/TICK),
MAXLK=3,     // une base peut être reliée à 3 autres bases (les siennes) au plus
RMREF=.8,    // retirer un pixel payé rend 80 % de son prix
ANX=.5,      // à la chute d’une base, part de ses pixels restants annexée par la base qui a pris son centre
RFX=2,       // une tentative sur un pixel RENFORCÉ coûte RFX fois plus cher à l’attaquant
SEED=0x2E1F5A47,   // graine du relief : la changer modifie montagnes et cours d’eau (augmenter alors VER)
IDS='abcdefghijklmnopqrst',
NOMS=['Campement','Avant-poste','Bastion','Citadelle','Forteresse','Château royal','Palais impérial','Haut-Royaume','Empire','Domaine céleste','Trône des titans','Ultime'];

/* ───── LE RELIEF ─────
   T : une case par pixel, 0 = plaine, 1 = montagne, 2 = eau (c’est tout ce que les règles regardent).
   K : l’aspect, pour le dessin seulement : 1 = sommets enneigés, 2 = roche ocre, 3 = collines, 4 = roche sombre, 5 = gué.
   Uniquement des opérations exactes (pas de sin/cos) : les deux joueurs obtiennent exactement la même carte. */
function relief(W,H,SEED){
 const N=W*H,T=new Uint8Array(N),K=new Uint8Array(N),sq=Math.sqrt;
 let a=SEED|0;
 const rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},
 disc=(cx,cy,r,fn)=>{
  for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(H-1,Math.ceil(cy+r));y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(W-1,Math.ceil(cx+r));x++){
   const dx=x+.5-cx,dy=y+.5-cy;if(dx*dx+dy*dy<=r*r)fn(y*W+x)}},
 rock=(x,y,r,k)=>disc(x,y,r,j=>{T[j]=1;K[j]=k}),
 open=(x,y,r)=>disc(x,y,r,j=>{if(T[j]===1){T[j]=0;K[j]=0}}),
 water=(x,y,r)=>disc(x,y,r,j=>{if(!T[j]){T[j]=2;K[j]=0}}),
 trace=(P,wob,fn)=>{let x=P[0][0],y=P[0][1],w=0;
  for(let k=1;k<P.length;k++)for(let n=0;n<3000;n++){let dx=P[k][0]-x,dy=P[k][1]-y;const d=sq(dx*dx+dy*dy);if(d<1.2)break;dx/=d;dy/=d;
   w=w*.88+(rnd()-.5)*wob;let mx=dx-dy*w,my=dy+dx*w;const m=sq(mx*mx+my*my);x+=mx/m;y+=my/m;fn(x,y,mx/m,my/m)}},
 at=(P,j)=>P.map(([fx,fy])=>[fx*W+(rnd()-.5)*(j||0)*W,fy*H+(rnd()-.5)*(j||0)*H]),
 taper=(i,L,e)=>Math.max(.25,Math.min(1,i/e,(L-i)/e)),
 /* chaîne : épaisseur r0, ns éperons, cols aux fractions CL de sa longueur */
 ridge=(P,r0,k,CL,ns)=>{const S=[];let r=1;
  trace(at(P,.02),.5,(x,y,dx,dy)=>{r+=(rnd()-.5)*.3;r=Math.max(.65,Math.min(1.45,r));S.push([x,y,dx,dy,r])});
  const L=S.length;
  S.forEach((q,i)=>{q[4]=r0*q[4]*taper(i,L,16);rock(q[0],q[1],q[4]*(.85+.3*rnd()),k)});
  for(let i=0;i<ns;i++){const q=S[Math.floor(L*(.1+.8*(i+rnd())/ns))],sd=rnd()<.5?-1:1,ln=10+14*rnd(),Z=[];
   trace([[q[0],q[1]],[q[0]-q[3]*sd*ln+q[2]*(rnd()-.5)*10,q[1]+q[2]*sd*ln+q[3]*(rnd()-.5)*10]],.7,(x,y)=>Z.push([x,y]));
   Z.forEach((p,i)=>rock(p[0],p[1],(2+.6*rnd())*taper(i,Z.length,6),k))}
  return{cols:()=>CL.forEach(f=>{const[x,y,dx,dy,w]=S[Math.floor(L*f)];for(let t=-(w+6);t<=w+6;t+=.7)open(x-dy*t,y+dx*t,2.4)})}},
 /* massif compact aux bords découpés */
 massif=(fx,fy,rx,ry,k,n)=>{const cx=fx*W,cy=fy*H,m=Math.min(rx,ry);rock(cx,cy,m*.6,k);
  for(let i=0;i<n;i++){let ox,oy,d;do{ox=rnd()*2-1;oy=rnd()*2-1;d=sq(ox*ox+oy*oy)}while(d>1||d<.3);
   const e=.55+.45*rnd();rock(cx+ox/d*rx*e,cy+oy/d*ry*e,m*(.16+.2*rnd()),k);rock(cx+ox/d*rx*e*.55,cy+oy/d*ry*e*.55,m*.36,k)}},
 /* collines : petites bosses séparées, on passe entre elles */
 hills=(fx,fy,rx,ry,n,k)=>{const P=[];for(let t=0;t<400&&P.length<n;t++){const x=fx*W+(rnd()*2-1)*rx,y=fy*H+(rnd()*2-1)*ry,q=rnd(),r=2.2+4.2*q*q;
   if(P.every(p=>{const dx=p[0]-x,dy=p[1]-y;return sq(dx*dx+dy*dy)>p[2]+r+4.5})){P.push([x,y,r]);rock(x,y,r,k);for(let i=0;i<2;i++)rock(x+r*(rnd()-.5)*2.2,y+r*(rnd()-.5)*1.4,r*(.45+.3*rnd()),k)}}},
 /* cours d’eau : épaisseur de r0 à r1, gués aux fractions F de sa longueur */
 river=(P,r0,r1,F,wob)=>{const S=[];trace(at(P,.02),wob,(x,y)=>S.push([x,y]));
  const L=S.length,ford=i=>F.some(f=>Math.abs(i-Math.floor(L*f))<=3+Math.ceil(r0+(r1-r0)*i/L));
  S.forEach((p,i)=>{if(!ford(i))water(p[0],p[1],r0+(r1-r0)*i/L)});
  S.forEach((p,i)=>{if(ford(i))disc(p[0],p[1],r0+(r1-r0)*i/L,j=>{if(!T[j])K[j]=5})})};

 /* ── les montagnes, toutes différentes ── */
 const A=ridge([[.04,.36],[.15,.21],[.28,.25],[.39,.07]],6.6,1,[.24,.52,.80],4),        // grande chaîne enneigée
 B=ridge([[.16,.56],[.09,.68],[.12,.82],[.23,.89],[.33,.81]],5.3,4,[.30,.72],1),       // croissant de roche sombre
 C=ridge([[.49,1.02],[.52,.80],[.48,.64],[.43,.50]],5.3,4,[.33,.70],2),                // chaîne fourchue
 D=ridge([[.49,.66],[.54,.52],[.53,.40]],3.6,4,[],0);
 A.cols();B.cols();C.cols();D.cols();
 /* cirque : un anneau de roche ocre, deux entrées */
 {const cx=.79*W,cy=.29*H,rx=33,ry=29,h=.707,P=[[1,0],[h,h],[0,1],[-h,h],[-1,0],[-h,-h],[0,-1],[h,-h],[1,0]].map(([x,y])=>[(cx+x*rx)/W,(cy+y*ry)/H]);
  ridge(P,4.8,2,[],0);
  for(let t=-11;t<=11;t+=.7){open(cx,cy+ry+t,3.6);open(cx-rx+t,cy-4,3.6)}}
 massif(.91,.74,22,27,2,18);                                   // plateau
 hills(.43,.22,32,28,12,3);hills(.75,.75,32,28,13,3);          // collines
 massif(.34,.58,8,7,1,7);massif(.95,.07,12,10,1,8);massif(.06,.07,11,9,1,8);massif(.69,.97,10,7,3,6);   // pics isolés

 /* ── l’eau ── */
 river([[.57,-.03],[.63,.17],[.56,.34],[.66,.50],[.60,.70],[.67,.87],[.63,1.03]],1.4,2.4,[.17,.46,.80],.9);   // le fleuve
 river([[1.03,.53],[.88,.49],[.79,.60],[.70,.53],[.665,.52]],1.0,1.3,[.42],1.1);                          // son affluent
 {const cx=.30*W,cy=.45*H;                                     // le lac, son île et sa chaussée
  water(cx,cy,12);for(let i=0;i<12;i++){let ox,oy;do{ox=rnd()*2-1;oy=rnd()*2-1}while(ox*ox+oy*oy>1);water(cx+ox*15,cy+oy*8,4+5*rnd())}
  disc(cx+2,cy,6.5,j=>{if(T[j]===2){T[j]=0;K[j]=0}});
  for(let t=0;t<30;t+=.7)disc(cx+2,cy-t,1.8,j=>{if(T[j]===2){T[j]=0;K[j]=5}});
  river([[.27,.46],[.19,.50],[.11,.44],[-.03,.48]],1.1,1.1,[.55],1.0)}                                        // son émissaire

 /* toute la plaine doit être d’un seul tenant sans avoir à traverser l’eau : les poches isolées sont comblées */
 const C_=new Int32Array(N).fill(-1);let best=-1,bs=0,nc=0;
 for(let s=0;s<N;s++){if(T[s]||C_[s]>=0)continue;const Q=[s];C_[s]=nc;
  for(let h=0;h<Q.length;h++){const j=Q[h],x=j%W;for(const m of[x<W-1?j+1:-1,x?j-1:-1,j<N-W?j+W:-1,j>=W?j-W:-1])if(m>=0&&!T[m]&&C_[m]<0){C_[m]=nc;Q.push(m)}}
  if(Q.length>bs){bs=Q.length;best=nc}nc++}
 for(let j=0;j<N;j++)if(!T[j]&&C_[j]!==best){T[j]=1;K[j]=(j%W&&T[j-1]===1&&K[j-1])||(j>=W&&T[j-W]===1&&K[j-W])||3}
 return{T,K}}
const RELIEF=relief(W,H,SEED),TR=RELIEF.T,KIND=RELIEF.K,
BLANK=Array.from(TR,v=>v?'#':'.').join(''),       // carte vierge : « # » = montagne ou eau (infranchissable, à personne), « . » = plaine libre
LAND=N-BLANK.split('#').length+1;                  // cases qui peuvent être tenues (base du pourcentage affiché)
const f=n=>Math.floor(n).toLocaleString('fr-FR'),
xm=n=>Math.max(1,n/MIN),                  // mise exprimée en multiples de la mise minimale
lv=n=>Math.min(7,Math.max(1,Math.log10(n)-2)),
tier=n=>Math.min(4,Math.floor((lv(n)-1)/1.25)),
rb=n=>2+2.4*Math.min(6,Math.log10(xm(n)))/6,   // rayon du disque de départ : 2 cases (1 000) → 4,4 cases (1 milliard)
gw=()=>1,                        // vitesse (pixels par cycle) : ×10 de mise = ×1,26
pw=()=>1,                        // puissance : ×10 de mise = ×2
tarif=n=>1+Math.floor(n/TPX),                     // prix du pixel suivant quand on en possède n
possede=(B,g,o)=>{let n=0;for(let j=0;j<g.length;j++){const b=B[g[j]];if(b&&!b.dm&&b.o===o)n++}return n},
ec=(d,o,g=d.g)=>tarif(possede(d.b,g,o)),
coutPx=(n,k)=>{let t=0;while(k>0){const m=Math.min(k,TPX-n%TPX);t+=m*tarif(n);n+=m;k-=m}return t},   // k pixels quand on en possède n
pxPour=(n,s)=>{let k=0;for(;;){const p=tarif(n),m=TPX-n%TPX,q=Math.floor(s/p);if(q<m)return k+q;s-=m*p;n+=m;k+=m}},   // pixels payables avec s soldats
effectif=(d,id)=>(d.b[id].t|0)+d.att.reduce((s,q)=>q.s===id?s+Math.floor(q.f):s,0),
marge=(d,id)=>Math.max(0,CAP-effectif(d,id)),
attaquee=(d,id)=>d.att.some(q=>isA(q)&&q.t===id),
aL=b=>(b.a|0)+1,dL=b=>(b.d|0)+1,          // niveaux 1..10 (stockés 0..9)
mul=l=>NIV**(l-1),ATK=b=>mul(aL(b)),DEF=b=>mul(dL(b)),
up=(b,k)=>Math.ceil(50*UPG**(b[k]|0)),
odds=(a,v)=>{const r=pw(a)/pw(v);return r/(1+r)},   // les chances ne dépendent que de la richesse
/* les niveaux changent le PRIX d’une tentative : la défense le multiplie, l’attaque le divise */
lf=(a,v)=>DEF(v)/(a?ATK(a):1),
/* un pixel payé conquis sort de la valeur de sa base */
perte=(d,g,v,j,ac)=>{if(ac[j]==='1')v.s-=Math.min(paidPx(v),ec(d,v.o,g))},   // ac : « 1 » = pixel réellement acheté
/* partie enregistrée sans ce marquage : on suppose achetés les pixels les plus éloignés du centre, hors disque de départ */
devine=d=>{const A=Array(N).fill('0');for(const id in d.b){const b=d.b[id];if(b.dm)continue;const disc=new Set(dcells(b)),L=[];
 for(let j=0;j<N;j++)if(d.g[j]===id&&d.nl[j]!=='1'&&!disc.has(j))L.push(j);
 const loin=j=>Math.hypot(j%W-b.x,(j/W|0)-b.y);L.sort((p,q)=>loin(q)-loin(p)).slice(0,paidPx(b)).forEach(j=>A[j]='1')}return A.join('')},
/* pixels du disque de départ d’une base (il ne grandit jamais avec le territoire ; son centre est le point faible de la base) */
dcells=b=>{const r=rb(b.i),R=Math.ceil(r),L=[];
 for(let y=Math.max(0,b.y-R);y<=Math.min(H-1,b.y+R);y++)for(let x=Math.max(0,b.x-R);x<=Math.min(W-1,b.x+R);x++)
  if(Math.hypot(x-b.x,y-b.y)<=r+1e-9)L.push(y*W+x);
 return L},
isCenter=(v,j)=>j===v.y*W+v.x,            // j est-il le centre exact de la base v ? (son seul point faible)
/* la base v est-elle tombée ? Oui si un pixel ennemi occupe son centre exact : retourne la base ennemie qui le tient (sinon null) */
conq=(B,g,v)=>{const w=B[g[v.y*W+v.x]];return w&&w.o!==v.o?w:null},
minF=()=>10,
/* assaut automatique : force minimale = FMIN tentatives sur un pixel ordinaire de la base visée (le centre n’est tenté que si la force le permet) */
minA=()=>10,
/* renforcement : prix de k pixels dans la base b, et nombre de pixels renforcés que la base id tient encore */
fortCost=(d,o,k)=>k*ec(d,o),   // renforcer un pixel = le même prix qu’en créer un
rnOf=(d,id)=>{let n=0;const R=d.rn||'';for(let i=R.indexOf('1');i>=0;i=R.indexOf('1',i+1))if(d.g[i]===id)n++;return n},
/* nombre de pixels NULS (annexés, sans aucune valeur) que la base id tient */
nlOf=(d,id)=>{let n=0;const L=d.nl||'';for(let i=L.indexOf('1');i>=0;i=L.indexOf('1',i+1))if(d.g[i]===id)n++;return n},
/* mise minimale d’une expansion = chemin jusqu’au point visé + une petite zone */
needG=(n,pl)=>coutPx(n,pl+6),      // n = pixels déjà possédés
/* ordres de croissance (expansion ciblée « g » ou agrandissement tout autour « r ») et ordres d’assaut */
isE=q=>q.k==='g'||q.k==='r',isA=q=>!isE(q),
/* agrandissement : mise minimale = une couche complète ; nombre de couches (fractionnaire) que px pixels permettent */
needR=(n,P)=>coutPx(n,P.cum[1]),
layersFor=(P,px)=>{let k=0;while(k+1<P.cum.length&&P.cum[k+1]<=px)k++;
 return k+1<P.cum.length?k+(px-P.cum[k])/(P.cum[k+1]-P.cum[k]):k},
nb=j=>{const x=j%W,r=[];if(x<W-1)r.push(j+1);if(x)r.push(j-1);if(j<N-W)r.push(j+W);if(j>=W)r.push(j-W);return r},
fresh=()=>({ct:{},g:BLANK,ac:'0'.repeat(N),rn:'0'.repeat(N),nl:'0'.repeat(N),cu:'0'.repeat(N),b:{},w:{},e:{},rf:{},att:[],rel:{},pc:{},mn:{},lk:{},n:0,h:'',v:VER,eq:1}),
/* sauvegarde compacte : les trois grandes grilles sont écrites par plages « caractère + longueur », pour que la grande carte reste légère dans Firebase */
rle=s=>{const o=[];for(let i=0,j;i<s.length;i=j){for(j=i+1;j<s.length&&s[j]===s[i];j++);o.push(s[i]+(j-i).toString(36))}return o.join(' ')},
unrle=s=>s?s.split(' ').map(p=>p[0].repeat(parseInt(p.slice(1),36))).join(''):'',
pack=d=>Object.assign({},d,{g:rle(d.g),rn:rle(d.rn),nl:rle(d.nl),cu:rle(d.cu),ac:rle(d.ac),z:1}),
/* une sauvegarde d’une autre version des règles (autre carte, autres prix) est remplacée par une carte vierge :
   la valeur de chaque base et la force des ordres en cours sont remboursées à leur propriétaire */
norm=d=>{if(d.z){d.g=unrle(d.g);d.rn=unrle(d.rn);d.nl=unrle(d.nl);d.cu=unrle(d.cu);d.ac=unrle(d.ac);delete d.z}
 d.ct=d.ct||{};d.b=d.b||{};d.w=d.w||{};d.e=d.e||{};d.rf=d.rf||{};d.att=d.att||[];d.rel=d.rel||{};d.pc=d.pc||{};d.mn=d.mn||{};d.lk=d.lk||{};
 d.eq=1;
 if(d.v===7&&(d.g||'').length===N)assecher(d);   // partie en cours : elle est conservée, seule l’eau est vidée
 if(d.v===8&&(d.g||'').length===N)d.v=9;   // v9 (pixels nuls) : rien à convertir, la partie est conservée
 if(d.v===10&&(d.g||'').length===N){   // v11 : ordres rappelés, surplus au-dessus du plafond remboursé
  for(const q of d.att)rendre(d,q.s,q.o,q.f);d.att=[];
  for(const id in d.b){const b=d.b[id],trop=(b.t|0)-CAP;if(!b.dm&&trop>0){b.t=CAP;d.e[b.o]=(d.e[b.o]||0)+trop*SOL}}
  d.v=11;d.maj=1}
 if(d.v===11&&(d.g||'').length===N)d.v=12;   // v12 (nouveaux prix, dons) : la partie est conservée
 if(d.v!==VER||(d.g||'').length!==N){
  for(const id in d.b){const b=d.b[id];if(!b.dm)d.e[b.o]=(d.e[b.o]||0)+Math.floor(b.s||b.i||0)}   // une base en démantèlement a déjà été remboursée à sa suppression
  for(const q of d.att)d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f||0);
  d.g=BLANK;d.b={};d.att=[];d.rel={};d.pc={};d.mn={};d.lk={};d.rn='0'.repeat(N);d.nl='0'.repeat(N);d.cu='0'.repeat(N);d.n=0;d.h='';d.v=VER}
 if((d.rn||'').length!==N)d.rn='0'.repeat(N);   // anciennes sauvegardes : aucun pixel renforcé
 if((d.nl||'').length!==N)d.nl='0'.repeat(N);   // anciennes sauvegardes : aucun pixel nul
 if((d.cu||'').length!==N)d.cu='0'.repeat(N);   // anciennes sauvegardes : aucune zone coupée en sursis
 if((d.ac||'').length!==N)d.ac=devine(d);
 return d};

/* Passage de la version 7 à la 8 (l’eau devient infranchissable) sans remettre la partie à zéro :
   les pixels posés sur l’eau, et ceux qui ne tenaient à leur base qu’à travers elle, sont retirés ; les pixels payés parmi eux sont
   remboursés en entier. Les expansions ciblées en cours (tracées avec l’ancienne règle) sont annulées et leur force rendue. */
function assecher(d){
 const g=d.g.split(''),rn=(d.rn&&d.rn.length===N?d.rn:'0'.repeat(N)).split(''),cu=(d.cu&&d.cu.length===N?d.cu:'0'.repeat(N)).split(''),lost={},
 /* pixels reliés au centre de leur base */
 relies=()=>{const seen=new Uint8Array(N);
  for(const id in d.b){const b=d.b[id],c=b.y*W+b.x;if(g[c]!==id)continue;seen[c]=1;const Q=[c];
   for(let h=0;h<Q.length;h++)for(const m of nb(Q[h]))if(!seen[m]&&g[m]===id){seen[m]=1;Q.push(m)}}
  return seen},
 retire=(j,ch)=>{if(d.b[g[j]])lost[g[j]]=(lost[g[j]]|0)+1;g[j]=ch;rn[j]='0';cu[j]='0'},
 avant=relies();
 for(let j=0;j<N;j++)if(TR[j]===2)retire(j,'#');
 const apres=relies();
 for(let j=0;j<N;j++)if(avant[j]&&!apres[j]&&g[j]!=='#')retire(j,'.');
 for(const id in lost){const b=d.b[id];if(b.dm)continue;   // base en démantèlement : déjà remboursée
  const r=Math.min(paidPx(b),lost[id]*ec(d,b.o,g));if(r){b.s-=r;d.rf[b.o]=(d.rf[b.o]||0)+r}}
 d.att=d.att.filter(q=>{if(q.k!=='g')return true;d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f);return false});
 d.g=g.join('');d.rn=rn.join('');d.cu=cu.join('');d.v=8;d.maj=1}

/* Réinitialisation complète de la partie, RÉSERVÉE AU PROPRIÉTAIRE (owner = vrai seulement pour son compte).
   Carte vierge ; la valeur de chaque base et la force des ordres en cours sont rendues à leur propriétaire (comme lors d’un changement de
   version des règles). Les bases déjà en démantèlement ont été remboursées au moment de leur suppression : elles ne le sont pas une seconde fois.
   Les gains et remboursements déjà en attente (d.w, d.e, d.rf) sont conservés : chaque joueur les récupère normalement. */
function resetGame(d,owner){
 if(owner!==true)return'Seul le propriétaire peut réinitialiser la partie.';
 for(const id in d.b){const b=d.b[id];if(!b.dm)d.e[b.o]=(d.e[b.o]||0)+(b.t|0)*SOL}
 for(const q of d.att)d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f||0)*SOL;
 d.g=BLANK;d.b={};d.att=[];d.rel={};d.pc={};d.mn={};d.lk={};d.rn='0'.repeat(N);d.nl='0'.repeat(N);d.cu='0'.repeat(N);d.h='';d.n=(d.n|0)+1;d.rs=(d.rs|0)+1;   // rs : compteur de réinitialisations (prévient l’autre joueur)
 return''}

/* ───── SOLDATS ───── */
/* coût d’une unité de temps : k = soldats perdus par la défense, p = par l’attaquant (sans hasard) */
function cout(f,t,a,v,core){const k=t>0?Math.min(t,Math.ceil(Math.min(f,t)/(core?10:60))):0;return{k,p:1+Math.round(k*t*DEF(v)*BDEF/(Math.max(1,f)*ATK(a)))}}
/* -1 : plus assez de soldats · 0 : centre encore défendu · 1 : pixel pris */
function duel(q,a,v,core,u=1){
 if(q.f<1)return-1;
 const t=v.t|0,c=cout(q.f,t,a,v,core),k=c.k,p=c.p*u;   // u = 2 sur un pixel renforcé : seul l’attaquant paie le double
 if(p>q.f){v.t=t-Math.min(t,Math.ceil(k*q.f/p));q.f=0;return-1}
 q.f-=p;v.t=t-k;
 return core&&v.t>0?0:1}
/* des soldats rentrent à leur base ; si elle est tombée, ils sont perdus avec elle */
function rendre(d,sid,o,n){const b=d.b[sid];n=Math.floor(n);if(!b||b.o!==o)return;if(b.dm)d.e[o]=(d.e[o]||0)+n*SOL;else b.t=(b.t|0)+n}
/* recruter (n > 0, payé par l’appelant) ou retirer (n < 0, remboursé) */
function garnison(d,o,id,n){const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';if(b.dm)return'Cette base est en cours de démantèlement.';
 if(attaquee(d,id))return n<0?'Base attaquée : impossible de retirer des soldats.':'Base attaquée : impossible de recruter.';
 if(n<0){if((b.t|0)<-n)return NOSOL;d.rf[o]=(d.rf[o]||0)+Math.floor(-n*SOL*RETREF)}
 else if(n>marge(d,id))return'Plafond de '+f(CAP)+' soldats par base (ordres en cours compris) : encore '+f(marge(d,id))+' au maximum.';
 b.t=(b.t|0)+n;return''}

/* bases de o (hors démantèlement) qui touchent le territoire de la base t */
function contacts(d,o,t){const B=d.b,s=new Set();
 for(let j=0;j<N;j++)if(d.g[j]===t)for(const m of nb(j)){const a=B[d.g[m]];if(a&&a.o===o&&!a.dm)s.add(d.g[m])}
 return[...s]}


/* bases ennemies dont le territoire touche celui de la base s (celles qu’elle peut attaquer) */
function touching(d,o,s){const B=d.b,r=new Set();
 for(let j=0;j<N;j++)if(d.g[j]===s)for(const m of nb(j)){const v=B[d.g[m]];if(v&&v.o!==o&&!v.dm)r.add(d.g[m])}
 return[...r]}

/* ───── PROGRESSION CONCENTRÉE (expansion et assaut) ─────
   On ne conquiert JAMAIS « autour de la base » : à chaque pas, on prend l’unique case du front la plus proche
   du point visé. Résultat : un chemin d’un pixel de large qui part de la base et file vers le point, puis une
   zone qui se remplit en cercle AUTOUR du point, et nulle part ailleurs.
   Les obstacles (territoires, bords) sont contournés grâce à une distance calculée à travers les cases permises
   et à travers le territoire de la base elle-même (le point visé finit par lui appartenir). */
const field=(tx,ty,ok,w)=>{const D=new Int16Array(N).fill(-1),t=ty*W+tx;
 if(!w){const Q=[t];D[t]=0;
  for(let h=0;h<Q.length;h++){const j=Q[h];for(const m of nb(j))if(D[m]<0&&ok(m)){D[m]=D[j]+1;Q.push(m)}}
  return D}
 /* avec des poids (w = prix de la case en pixels : 0 ou 1) : D = prix restant à payer jusqu’au point, case comprise */
 const L=[];D[t]=w(t);L[D[t]]=[t];
 for(let c=0;c<L.length;c++){const Q=L[c];if(!Q)continue;
  for(let h=0;h<Q.length;h++){const j=Q[h];if(D[j]!==c)continue;
   for(const m of nb(j)){if(!ok(m))continue;const k=c+w(m);if(D[m]<0||k<D[m]){D[m]=k;(L[k]||(L[k]=[])).push(m)}}}}
 return D};

/* front d’un ordre q : cases « ok » collées au territoire de la base q.s et reliées au point visé.
   path (expansion) : tant que le point n’est pas atteint, on suit le chemin le MOINS CHER (autour des montagnes et de l’eau, par les cols et les gués) ; ensuite la zone se remplit en cercle. */
function front(g,q,ok,pen,path){
 const tx=q.x,ty=q.y,t=ty*W+tx,thru=j=>ok(j)||g[j]===q.s,D=field(tx,ty,thru),F=[],S=[],A=[],mk=new Uint8Array(N),
 C=path?field(tx,ty,thru,j=>g[j]===q.s?0:1):null,
 /* score = distance au point visé (+ détour imposé par les obstacles) + un soupçon de hasard pour des bords naturels */
 sc=j=>{const dx=Math.abs(j%W-tx),dy=Math.abs((j/W|0)-ty);return Math.hypot(dx,dy)+(D[j]-dx-dy)+(pen?pen(j):0)+Math.random()*.45},
 add=j=>{if(mk[j]||D[j]<0||!ok(j))return;mk[j]=1;F.push(j);S.push(sc(j));
  if(C)A.push(C[j]+Math.hypot(j%W-tx,(j/W|0)-ty)*.002+Math.random()*.001)};
 for(let j=0;j<N;j++)if(D[j]>=0&&ok(j)&&nb(j).some(m=>g[m]===q.s))add(j);
 return{F,add,
  best(){const K=C&&g[t]!==q.s?A:S;let b=0;for(let i=1;i<K.length;i++)if(K[i]<K[b])b=i;return b},
  take(i){const j=F[i],l=F.length-1;F[i]=F[l];S[i]=S[l];F.pop();S.pop();if(C){A[i]=A[l];A.pop()}return j}}}

/* longueur (en pixels) du plus court chemin qui relie la base s au point (x,y), en contournant montagnes, eau et territoires (Infinity si c’est impossible) */
/* (k = le terrain traversé : '.' = terrain libre ; l’identifiant d’une base ennemie pour estimer un chemin d’assaut dans son territoire) */
function pathLen(d,s,x,y,k='.'){
 const g=d.g,t=y*W+x;if(g[t]!==k)return Infinity;
 const D=new Int32Array(N).fill(-1),Q=[t];D[t]=1;
 for(let h=0;h<Q.length;h++){const j=Q[h];
  if(nb(j).some(m=>g[m]===s))return D[j];
  for(const m of nb(j))if(D[m]<0&&g[m]===k){D[m]=D[j]+1;Q.push(m)}}
 return Infinity}

/* ───── AGRANDISSEMENT : le territoire d’une base grandit tout autour, couche après couche ─────
   On calcule la distance (en cases, une diagonale compte 1,41) de chaque case libre au territoire de la base s, en ne
   passant QUE par de la plaine libre : un territoire voisin, une montagne, une rivière ou un bord bloque la croissance, on le contourne.
   Une case libre à la distance d appartient à la couche max(1, ⌈d − ½⌉) : couche 1 = les 8 cases qui touchent le territoire.
   Retourne : cells = les cases libres atteignables, de la plus proche à la plus lointaine (un peu de hasard pour des
   bords naturels, jamais assez pour qu’une case passe avant celle dont elle dépend) ;
   cum[k] = nombre de cases libres comprises dans les k premières couches (cum[0]=0). */
function ringPlan(g,s){
 const D=new Float64Array(N).fill(Infinity),h=[],
 closed=j=>g[j]!==s&&g[j]!=='.',
 push=(d,j)=>{let i=h.length;h.push(0);while(i){const p=(i-1)>>1;if(h[p][0]<=d)break;h[i]=h[p];i=p}h[i]=[d,j]},
 pop=()=>{const t=h[0],l=h.pop();
  if(h.length){let i=0;for(;;){let c=2*i+1;if(c>=h.length)break;if(c+1<h.length&&h[c+1][0]<h[c][0])c++;if(h[c][0]>=l[0])break;h[i]=h[c];i=c}h[i]=l}
  return t},
 out=[];
 for(let j=0;j<N;j++)if(g[j]===s){D[j]=0;push(0,j)}
 while(h.length){const[d,j]=pop();if(d>D[j])continue;if(d>RMAXL+.5)break;
  if(g[j]==='.')out.push(j);
  const x=j%W,y=j/W|0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;
   const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=H)continue;
   const m=Y*W+X;if(g[m]!=='.')continue;
   if(dx&&dy&&(closed(y*W+X)||closed(Y*W+x)))continue;   /* pas de passage en biais entre deux obstacles */
   const nd=d+(dx&&dy?1.4142:1);if(nd<D[m]){D[m]=nd;push(nd,m)}}}
 const cnt=[0];
 for(const j of out){const l=Math.max(1,Math.ceil(D[j]-.5));while(cnt.length<=l)cnt.push(0);cnt[l]++}
 const cum=[0];for(let k=1;k<cnt.length;k++)cum.push(cum[k-1]+cnt[k]);
 const cells=out.map(j=>[D[j]+Math.random()*.3,j]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
 return{cells,cum}}

/* cases visées par le disque d’une base posée en (x,y) avec la mise n : il s’étend depuis le centre ; une montagne ou l’eau l’arrête,
   un territoire aussi (sa case est gardée dans la liste pour que la pose soit refusée) */
function disque(g,x,y,n){
 const disc=new Set(dcells({x,y,i:n})),Q=[y*W+x],L=[];disc.delete(Q[0]);
 for(let h=0;h<Q.length;h++){const j=Q[h];if(g[j]==='#')continue;L.push(j);if(g[j]!=='.')continue;
  for(const m of nb(j))if(disc.delete(m))Q.push(m)}
 return L}
/* y a-t-il un territoire à ECART cases ou moins (diagonales comprises) d’une des cases de la liste L ? */
function tropPres(d,L){
 return L.some(j=>{const x=j%W,y=j/W|0;
  for(let yy=Math.max(0,y-ECART);yy<=Math.min(H-1,y+ECART);yy++)for(let xx=Math.max(0,x-ECART);xx<=Math.min(W-1,x+ECART);xx++)if(d.b[d.g[yy*W+xx]])return true;
  return false})}

function buildErr(d,o,x,y,n){
 const B=d.b,L=Object.values(B),cell=B[d.g[y*W+x]];
 if(!(n>=TMIN))return'Minimum '+TMIN+' soldats.';
 if(n>CAP)return'Maximum '+f(CAP)+' soldats par base.';
 if(TR[y*W+x]===1)return'Impossible de construire sur une montagne.';
 if(TR[y*W+x]===2)return'Impossible de construire dans l’eau.';
 if(L.filter(b=>b.o===o).length>=MAX)return MAX+' bases maximum.';
 if(cell&&cell.o!==o)return'Zone ennemie : attaquez-la plutôt.';
 if(L.some(b=>Math.hypot(b.x-x,b.y-y)<DMIN))return'Trop près d’une autre base ('+DMIN+' cases minimum).';
 if(tropPres(d,disque(d.g,x,y,n*SOL)))return'Trop près d’un territoire : laissez au moins '+ECART+' pixels libres autour du disque.';
 if(!IDS.split('').some(k=>!B[k]))return'Plus d’emplacement libre.';
 return''}

/* une base démarre avec un petit disque dont la taille dépend de la mise ; ce disque est centré sur le pixel où la base a été posée */
function build(d,o,c,x,y,n){
 const e=buildErr(d,o,x,y,n);if(e)return e;
 const id=IDS.split('').find(k=>!d.b[k]),g=d.g.split(''),cu=d.cu.split(''),nl=d.nl.split(''),ac=d.ac.split('');
 d.b[id]={o,c,x,y,i:n*SOL,s:n*SOL,t:n,a:0,d:0};
 for(const j of disque(d.g,x,y,n*SOL)){g[j]=id;cu[j]='0';nl[j]='0';ac[j]='0'}
 d.g=g.join('');d.cu=cu.join('');d.nl=nl.join('');d.ac=ac.join('');d.maj=1;return''}

function upgrade(d,o,id,k,lvl){
 const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 if((b[k]|0)>=LVL-1)return'Niveau maximum atteint.';
 if((b[k]|0)!==lvl)return'Le niveau a déjà changé, réessayez.';
 b.s+=up(b,k);b[k]=lvl+1;return''}

/* pixels d’une base coupés de son centre (en sursis) : n = leur nombre, m = ceux qui comptent comme payés dans sa valeur.
   La liaison est recalculée sur-le-champ : une zone coupée juste avant le prochain cycle de calcul est vue aussi. */
function coupes(d,id){
 const b=d.b[id],g=d.g,c=b.y*W+b.x;if(g[c]!==id)return{n:0,m:0};
 const seen=new Uint8Array(N),Q=[c];seen[c]=1;
 for(let h=0;h<Q.length;h++)for(const m of nb(Q[h]))if(!seen[m]&&g[m]===id){seen[m]=1;Q.push(m)}
 let n=0,a=0;for(let j=0;j<N;j++)if(g[j]===id&&!seen[j]){n++;if(d.ac[j]==='1')a++}
 return{n,m:Math.min(a,paidPx(b))}}
/* somme rendue à la suppression : les zones coupées sont déduites, exactement comme si elles étaient déjà mortes */
function scrapGain(d,id){return Math.floor((d.b[id].t|0)*SOL*SCRAPREF)}

/* suppression d’une base : ordres annulés (force restituée), SCRAPREF (80 %) de sa valeur récupérable rendu (mise + pixels payés, sans les améliorations),
   puis les pixels disparaissent cycle après cycle (la base, en démantèlement, ne peut plus être attaquée) */
function scrap(d,o,id){
 const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Démantèlement déjà en cours.';
 if(d.att.some(q=>isA(q)&&q.t===id))return'Impossible : cette base est attaquée.';
 d.att=d.att.filter(q=>{if(q.s!==id)return true;d.e[o]=(d.e[o]||0)+Math.floor(Math.floor(q.f)*SOL*SCRAPREF);return false});
 d.rf=d.rf||{};d.rf[o]=(d.rf[o]||0)+scrapGain(d,id);
 b.dm=1;for(const k in d.pc)if(k.split('-').includes(id))delete d.pc[k];for(const k in d.lk)if(k.split('-').includes(id))delete d.lk[k];if(d.mn[o]===id)delete d.mn[o];return''}

/* expansion sur le terrain libre : la base s choisie, le point (x,y) visé, n = force payée.
   AUCUNE limite de portée : un chemin de pixels est créé de la base jusqu’au point. */
function expandErr(d,o,s,x,y,n){
 const b=d.b[s];
 if(!b||b.o!==o)return'Choisissez la base qui s’étend.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 if(TR[y*W+x]===1)return'Montagne infranchissable : touchez un terrain libre.';
 if(TR[y*W+x]===2)return'Eau infranchissable : touchez un terrain libre.';
 if(d.g[y*W+x]!=='.')return'Touchez une zone grise libre.';
 if(d.att.filter(q=>q.o===o&&isE(q)).length>=MAXQ)return MAXQ+' expansions maximum en même temps.';
 const pl=pathLen(d,s,x,y);
 if(pl===Infinity)return'Point inaccessible depuis cette base : un obstacle bloque le passage.';
 const mp=possede(d.b,d.g,o);
 if(!(n>=needG(mp,pl)))return'Minimum de soldats pour ce point : '+f(needG(mp,pl))+' (chemin de '+pl+' pixels).';
 return''}
function expand(d,o,c,s,x,y,n){
 const e=expandErr(d,o,s,x,y,n);if(e)return e;
 d.att.push({u:Math.random().toString(36).slice(2,8),o,c,k:'g',t:'',s,x,y,f:n,m:n,z:0,n:0});return''}

/* agrandissement : la base s grandit tout autour d’elle. Le prix est celui des pixels réellement ajoutés :
   (pixels du pourtour) × (coût/pixel de la base) → il croît avec la taille du territoire ET avec la mise de la base. */
function ringErr(d,o,s,n,P){
 const b=d.b[s];
 if(!b||b.o!==o)return'Choisissez la base qui s’agrandit.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 if(d.att.filter(q=>q.o===o&&isE(q)).length>=MAXQ)return MAXQ+' expansions maximum en même temps.';
 P=P||ringPlan(d.g,s);
 if(!P.cells.length)return'Plus de terrain libre autour de cette base.';
 const mp=possede(d.b,d.g,o);
 if(!(n>=needR(mp,P)))return'Minimum de soldats pour une couche : '+f(needR(mp,P))+'.';
 return''}
function enlarge(d,o,c,s,n){
 const e=ringErr(d,o,s,n);if(e)return e;
 const b=d.b[s];   /* x,y : la base elle-même (l’ordre n’a pas de point visé) */
 d.att.push({u:Math.random().toString(36).slice(2,8),o,c,k:'r',t:'',s,x:b.x,y:b.y,f:n,m:n,z:0,n:0});return''}

/* assaut : la base s (obligatoirement choisie) attaque la base du pixel (x,y) */
function assaultErr(d,o,s,x,y,n){
 const j=y*W+x,t=d.g[j],v=d.b[t],a=d.b[s];
 if(!v||v.o===o)return'Touchez une zone ennemie.';
 if(v.dm)return'Cette base est en cours de démantèlement.';
 if(!a||a.o!==o)return'Choisissez la base qui attaque.';
 if(a.dm)return'La base attaquante est en cours de démantèlement.';
 if(pact(d,s,t))return'Paix en vigueur avec cette base : elle ne peut pas être attaquée.';
 if(d.att.filter(q=>q.o===o&&isA(q)).length>=MAXQ)return MAXQ+' assauts maximum en même temps.';
 if(!contacts(d,o,t).includes(s))return'Cette base ne touche pas la cible : choisissez-en une autre.';
 if(!(n>=10))return'Minimum 10 soldats.';
 return''}
function assault(d,o,c,s,x,y,n){
 const e=assaultErr(d,o,s,x,y,n);if(e)return e;
 d.att.push({u:Math.random().toString(36).slice(2,8),o,c,t:d.g[y*W+x],s,x,y,f:n,m:n,z:0,n:0});return''}

/* assaut automatique : la base s (au contact de la base ennemie t) attaque sans qu’on vise quoi que ce soit ; seul le montant se choisit.
   L’ordre est un assaut ordinaire (même probabilité, mêmes prix de tentative), mais c’est lui qui choisit où avancer (voir raid). */
function autoErr(d,o,s,t,n){
 const a=d.b[s],v=d.b[t];
 if(!a||a.o!==o)return'Choisissez la base qui attaque.';
 if(a.dm)return'La base attaquante est en cours de démantèlement.';
 if(!v||v.o===o)return'Choisissez une base ennemie à attaquer.';
 if(v.dm)return'Cette base est en cours de démantèlement.';
 if(pact(d,s,t))return'Paix en vigueur avec cette base : elle ne peut pas être attaquée.';
 if(d.att.filter(q=>q.o===o&&isA(q)).length>=MAXQ)return MAXQ+' assauts maximum en même temps.';
 if(!contacts(d,o,t).includes(s))return'Cette base ne touche pas la cible : choisissez-en une autre.';
 if(!(n>=10))return'Minimum 10 soldats.';
 return''}
function autoAssault(d,o,c,s,t,n){
 const e=autoErr(d,o,s,t,n);if(e)return e;
 const v=d.b[t];   /* x,y : le centre de la base visée, vers lequel le front s’enfonce tout seul */
 d.att.push({u:Math.random().toString(36).slice(2,8),o,c,k:'a',t,s,x:v.x,y:v.y,f:n,m:n,z:0,n:0});return''}

/* Un assaut, pixel par pixel : à chaque cycle, la base attaquante tente de prendre, UNE case à la fois, la case
   ennemie du front la plus proche du point touché (chemin à travers le territoire visé, puis zone autour du point).
   Chaque tentative coûte de la force ; en cas d’échec la même case est retentée. Retourne false quand l’assaut est terminé. */
function raid(d,g,q,rn,cu,nl,ac){
 const B=d.b,v=B[q.t],a=B[q.s];if(!v||!a)return false;
 if(pact(d,q.s,q.t))return false;   // paix conclue entre ces deux bases : l’assaut s’arrête, la force restante est rendue
 if(q.k==='a')return sweep(d,g,q,rn,cu,nl,ac);
 const ok=j=>g[j]===q.t,fr=front(g,q,ok,null);
 if(!fr.F.length)return false;
 q.w=(q.w||0)+VIT;
 while(q.w>=1&&fr.F.length){
  const i=fr.best(),j=fr.F[i];
  if(!ok(j)||!nb(j).some(m=>g[m]===q.s)){fr.take(i);continue}
  const core=isCenter(v,j),u=rn[j]==='1'?RFX:1,need=core?VIT:u;   // renforcé : deux fois plus de temps et de soldats
  if(q.w<need)break;
  q.w-=need;
  const r=duel(q,a,v,core,u);if(r<0)return false;
  if(r){if(!core)perte(d,g,v,j,ac);ac[j]='0';g[j]=q.s;rn[j]='0';cu[j]='0';nl[j]='0';fr.take(i);for(const m of nb(j))fr.add(m);   // un pixel conquis perd son renforcement
   if(core)return false}}      // centre pris = base tombée (voir sim) : l’assaut s’arrête et la force restante est rendue
 return fr.F.length>0&&++q.n<LIFE*ASLOW&&q.f>=1}

/* Assaut automatique : aucun point visé, aucune direction. Le front est toute la frontière de contact ; on prend d’abord les cases les plus
   entourées par la base attaquante (les creux se comblent, la ligne avance couche après couche). Le CENTRE ennemi n’est jamais attaqué. */
function sweep(d,g,q,rn,cu,nl,ac){
 const v=d.b[q.t],a=d.b[q.s],core=v.y*W+v.x,F=new Set(),
  ok=j=>g[j]===q.t&&j!==core&&nb(j).some(m=>g[m]===q.s),
  score=j=>{const x=j%W,y=j/W|0;let n=0;
   for(let Y=Math.max(0,y-1);Y<=Math.min(H-1,y+1);Y++)for(let X=Math.max(0,x-1);X<=Math.min(W-1,x+1);X++)if(g[Y*W+X]===q.s)n++;
   return n-(rn[j]==='1'?20:0)+Math.random()};   // renforcés : en dernier
 for(let j=0;j<N;j++)if(g[j]===q.s)for(const m of nb(j))if(ok(m))F.add(m);
 if(!F.size)return false;
 q.w=(q.w||0)+VIT;
 while(q.w>=1&&F.size){
  let j=-1,best=-Infinity;for(const k of F){const t=score(k);if(t>best){best=t;j=k}}
  const u=rn[j]==='1'?RFX:1;if(q.w<u)break;q.w-=u;
  if(duel(q,a,v,false,u)<0)return false;
  {perte(d,g,v,j,ac);ac[j]='0';g[j]=q.s;rn[j]='0';cu[j]='0';nl[j]='0';F.delete(j);for(const m of nb(j))if(ok(m))F.add(m)}}
 return F.size>0&&++q.n<LIFE*ASLOW&&q.f>=1}

/* Une expansion, pixel par pixel : à chaque cycle, la base choisie prend, UNE case à la fois, la case libre du
   front la plus proche du point touché. Sans résistance : chaque pixel coûte « ec » et s’ajoute à la valeur de la base.
   La vitesse dépend de la mise de la base. */
function spread(d,g,q,ac){
 const b=d.b[q.s];if(!b||b.dm)return false;
 let mp=possede(d.b,g,b.o);const ok=j=>g[j]==='.',fr=front(g,q,ok,null,true);
 if(!fr.F.length)return++q.z<3;
 q.z=0;
 q.w=(q.w||0)+VIT;
 while(q.w>=1&&fr.F.length){q.w--;
  const e=tarif(mp);if(q.f<e)return false;
  const j=fr.take(fr.best());
  if(!ok(j))continue;
  q.f-=e;b.s+=e;g[j]=q.s;ac[j]='1';mp++;
  for(const m of nb(j))fr.add(m)}
 return++q.n<LIFE*ASLOW&&q.f>=tarif(mp)}

/* Un agrandissement, pixel par pixel : à chaque cycle, la base prend les cases libres les plus proches de son territoire,
   donc couche après couche et tout autour. Mêmes prix que l’expansion ciblée (chaque pixel s’ajoute à la valeur de la base),
   mais le front est plus large : RGS fois plus de pixels par cycle. L’ordre s’arrête quand la force est épuisée ou
   qu’il n’y a plus de terrain libre accessible ; le reste est rendu. */
function swell(d,g,q,ac){
 const b=d.b[q.s];if(!b||b.dm)return false;
 let mp=possede(d.b,g,b.o);const P=ringPlan(g,q.s);
 if(!P.cells.length)return false;
 q.w=(q.w||0)+VIT;
 for(const j of P.cells){
  const e=tarif(mp);if(q.w<1||q.f<e)break;
  q.w--;q.f-=e;b.s+=e;g[j]=q.s;ac[j]='1';mp++}
 return++q.n<LIFE*ASLOW&&q.f>=tarif(mp)}

/* PIXELS COUPÉS : un pixel doit rester relié (par des pixels de la même base, de case voisine en case voisine) au centre de sa base.
   Une zone séparée du centre n’est plus tuée aussitôt : elle a CUTC cycles (CUTS = 30 s) pour être raccordée. cu : une chaîne de N caractères,
   comme d.g ; « 0 » = pixel relié (aucun sursis), sinon le caractère de code 48 + r donne le nombre r de cycles restants. Le compte à rebours est celui de
   la ZONE (ensemble de pixels voisins d’une même base, tous coupés du centre), pas du pixel : on retient le plus petit r de la zone, si bien que des pixels
   ajoutés à une zone en sursis ne rallongent jamais son délai, et que deux zones qui se rejoignent gardent le délai le plus court.
   Une zone qui retrouve le centre (expansion, reprise d’un pixel) est sauvée : son sursis s’efface. Une zone dont le délai est écoulé meurt :
   ses pixels redeviennent terrain libre et ne sont PAS remboursés ; la valeur de la base baisse du prix payé pour eux (comme pour un retrait),
   dans la limite des pixels payés qu’elle compte encore. Les bases en démantèlement sont ignorées.
   Retourne le nombre de pixels morts par joueur. */
function cutOff(g,B,cu,nl,ac){
 const d={b:B};
 const seen=new Uint8Array(N),dead={},ach={},lost={};
 for(const id in B){const b=B[id];if(b.dm)continue;const c=b.y*W+b.x;if(g[c]!==id||seen[c])continue;
  seen[c]=1;const Q=[c];
  for(let h=0;h<Q.length;h++)for(const m of nb(Q[h]))if(!seen[m]&&g[m]===id){seen[m]=1;Q.push(m)}}
 /* pixels reliés ou terrain libre : aucun sursis */
 for(let j=0;j<N;j++)if(g[j]==='.'||seen[j])cu[j]='0';
 /* pixels séparés d’un centre tenu : on les regroupe par zone (même base, cases voisines) */
 const zone=new Uint8Array(N),qual=j=>{const id=g[j];if(id==='.'||seen[j])return false;const b=B[id];return!!b&&!b.dm&&g[b.y*W+b.x]===id};   // pas de centre tenu : on ne touche à rien
 for(let j=0;j<N;j++){
  if(zone[j]||!qual(j)){if(!qual(j))cu[j]='0';continue}
  const id=g[j],Q=[j];zone[j]=1;let r=Infinity;
  for(let h=0;h<Q.length;h++){const k=Q[h];if(cu[k]!=='0')r=Math.min(r,cu[k].charCodeAt(0)-48);
   for(const m of nb(k))if(!zone[m]&&g[m]===id&&qual(m)){zone[m]=1;Q.push(m)}}
  /* zone nouvellement coupée : délai complet ; zone déjà en sursis : un cycle de moins */
  r=r===Infinity?CUTC:r-1;
  if(r>0){const ch=String.fromCharCode(48+r);for(const k of Q)cu[k]=ch}
  else for(const k of Q){if(ac[k]==='1')ach[id]=(ach[id]|0)+1;g[k]='.';cu[k]='0';dead[id]=(dead[id]|0)+1}}
 for(const id in dead){const b=B[id],m=Math.min(ach[id]|0,paidPx(b));b.s-=Math.min(paidPx(b),m*ec(d,b.o,g));lost[b.o]=(lost[b.o]|0)+dead[id]}
 return lost}

/* ANNEXION à la chute d’une base : la base gagnante (identifiant gid) prend ANX (50 %) des total pixels que la base tombée v
   (identifiant id) tenait encore. On avance de proche en proche depuis le territoire gagnant (jamais de pixel isolé) ; dans la dernière
   couche, les cases les plus proches du centre pris passent en premier.
   Ces pixels sont gratuits et NULS (d.nl = « 1 ») : ils n’ajoutent rien à la valeur de la base, ne rapportent rien au retrait ni à la suppression,
   ne comptent pas dans le prix d’un lien. Un pixel nul repris par l’ennemi ou redevenu libre perd cette marque. */
function annex(g,rn,cu,nl,id,v,gid,total,ac){
 const max=Math.floor(total*ANX),dist=j=>Math.hypot(j%W-v.x,(j/W|0)-v.y);
 let F=[],n=0;
 for(let j=0;j<N;j++)if(g[j]===gid)F.push(j);
 while(F.length&&n<max){
  F=[...new Set(F.flatMap(nb))].filter(j=>g[j]===id).sort((p,q)=>dist(p)-dist(q)).slice(0,max-n);
  for(const j of F){g[j]=gid;rn[j]='0';cu[j]='0';nl[j]='1';ac[j]='0'}
  n+=F.length}}

function sim(d){
 const g=d.g.split(''),rn=d.rn.split(''),cu=d.cu.split(''),nl=d.nl.split(''),B=d.b,ac=d.ac.split('');
 /* ordres en cours (assauts et expansions), dans un ordre aléatoire pour ne favoriser personne ; la force restante est restituée */
 const run=[];
 for(const q of d.att.sort(()=>Math.random()-.5)){if(q.k==='g'?spread(d,g,q,ac):q.k==='r'?swell(d,g,q,ac):raid(d,g,q,rn,cu,nl,ac))run.push(q);else rendre(d,q.s,q.o,q.f)}
 d.att=run;
 /* démantèlement : les pixels les plus éloignés du centre disparaissent d’abord */
 for(const id in B){const b=B[id];if(!b.dm)continue;
  const T=[];for(let j=0;j<N;j++)if(g[j]===id)T.push([Math.hypot(j%W-b.x,(j/W|0)-b.y)+Math.random()*2.5,j]);
  T.sort((p,q)=>q[0]-p[0]);
  const k=Math.ceil(T.length/(DMT+1-b.dm));   // quatre cycles, un quart des pixels à chaque fois
  for(let i=0;i<k&&i<T.length;i++){g[T[i][1]]='.';cu[T[i][1]]='0';nl[T[i][1]]='0'}
  if(k>=T.length)delete B[id];else b.dm++}
 /* base détruite si un pixel ennemi occupe son centre exact : l’ennemi gagne la moitié de sa valeur et annexe la moitié de ses pixels restants */
 for(const id in B){const b=B[id];if(b.dm)continue;const v=conq(B,g,b);
  if(v){const lps=linksOf(d,id);let cnt=0;delete B[id];
   let tot=0;for(let j=0;j<N;j++)if(g[j]===id){tot++;if(nl[j]!=='1')cnt++}   // tot : tout le territoire restant ; cnt : sans les pixels nuls (pour les liens)
   annex(g,rn,cu,nl,id,b,g[b.y*W+b.x],tot,ac);
   for(let j=0;j<N;j++)if(g[j]===id){g[j]='.';cu[j]='0';nl[j]='0'}   // le reste redevient terrain libre
   /* liens : chacune des bases reliées (3 au plus) reçoit le quart du territoire que la base tombée tenait encore, en pixels libres autour du sien */
   for(const lp of lps){const L2=B[lp];if(L2&&!L2.dm&&L2.o===b.o){const PL=ringPlan(g,lp),q4=Math.min(PL.cells.length,Math.floor(cnt/4));const pr=ec(d,L2.o,g),np=Math.min(q4,Math.floor(worth(b)/4/pr));for(let i=0;i<q4;i++){g[PL.cells[i]]=lp;ac[PL.cells[i]]=i<np?'1':'0'}
    /* ces pixels comptent comme achetés au prix de la base qui les reçoit, sans dépasser le quart de la valeur de la base tombée
       (sinon une petite base reliée à une très grosse ferait apparaître de l’argent) */
    L2.s+=np*pr}}
   d.att=d.att.filter(q=>{if(q.t!==id&&q.s!==id)return true;rendre(d,q.s,q.o,q.f);return false})}
 }
 const lost=cutOff(g,B,cu,nl,ac);d.ac=ac.join('');for(const o in lost)d.ct[o]=(d.ct[o]|0)+lost[o];   // zones coupées de leur centre dont le délai (CUTS) est écoulé : mortes, sans remboursement
 d.cu=cu.join('');
 d.g=g.join('');
 for(let j=0;j<N;j++)if(g[j]==='.')nl[j]='0';
 d.nl=nl.join('');
 /* pixels renforcés : un pixel redevenu libre (base tombée, démantèlement…) perd son renforcement ; un pixel conquis l’a déjà perdu (voir raid) */
 for(let j=rn.indexOf('1');j>=0;j=rn.indexOf('1',j+1))if(g[j]==='.')rn[j]='0';
 d.rn=rn.join('');
 /* relations : celles dont les deux bases ne se touchent plus sont effacées (un identifiant de base peut être réutilisé plus tard) */
 const A=adjacent(g,B);for(const k in d.rel)if(!A.has(k))delete d.rel[k];
 /* paix : effacée dès que l’une des deux bases disparaît ou est démantelée */
 for(const k in d.pc){const[x,y]=k.split('-'),a=B[x],v=B[y];if(!a||!v||a.dm||v.dm||a.o===v.o||(d.pc[k].fin&&--d.pc[k].fin<=0))delete d.pc[k]}
 for(const k in d.lk){const[x,y]=k.split('-'),a=B[x],v=B[y];if(!a||!v||a.dm||v.dm||a.o!==v.o)delete d.lk[k]}
 for(const o in d.mn){const b=B[d.mn[o]];if(!b||b.dm||b.o!==o)delete d.mn[o]}
 d.maj=0;
}
/* y a-t-il quelque chose à calculer ? ordres, démantèlement, zone coupée en sursis, ou carte modifiée à vérifier (maj) */
const aCalculer=d=>!!(d.att.length||d.maj||/[^0]/.test(d.cu)||Object.values(d.b).some(b=>b.dm)||Object.values(d.pc||{}).some(p=>p.fin));

/* paires « a-b » de bases ennemies dont les territoires se touchent (dans les deux sens) */
function adjacent(g,B){const S=new Set();
 for(let j=0;j<N;j++){const a=B[g[j]];if(!a||a.dm)continue;
  for(const m of[j%W<W-1?j+1:-1,j<N-W?j+W:-1]){if(m<0||g[m]===g[j])continue;
   const v=B[g[m]];if(v&&!v.dm&&v.o!==a.o){S.add(g[j]+'-'+g[m]);S.add(g[m]+'-'+g[j])}}}
 return S}

/* niveau de colère de la base a (à moi) envers la base b (ennemie au contact) : 0 = entente pacifique … NANG-1 = hostilité maximale.
   Chaque camp ne règle que sa propre moitié ; aucun effet sur les règles du jeu. */
function setRel(d,o,a,b,l){
 const A=d.b[a],V=d.b[b];
 if(!A||A.o!==o)return'Base introuvable.';
 if(!V||V.o===o)return'Base adverse introuvable.';
 if(A.dm||V.dm)return'Cette base est en cours de démantèlement.';
 if(!touching(d,o,a).includes(b))return'Ces deux bases ne se touchent plus.';
 if(!(l>=0&&l<NANG&&l%1===0))return'Niveau de colère inconnu.';
 const k=a+'-'+b;if(l)d.rel[k]=l;else delete d.rel[k];return''}
/* ───── PAIX entre deux bases précises ─────
   d.pc : « a-b » (identifiants triés) → {f : base qui a proposé, ok : 1 quand l’autre a accepté}. Seules ces deux bases sont liées. */
function pk(a,b){return a<b?a+'-'+b:b+'-'+a}
function pact(d,a,b){const p=(d.pc||{})[pk(a,b)];return!!(p&&p.ok)}   // paix en vigueur entre ces deux bases ?
/* op : 'p' proposer · 'y' accepter (l’autre base a proposé) · 'n' refuser, retirer ou rompre */
function peaceSet(d,o,a,b,op){
 const A=d.b[a],V=d.b[b];
 if(!A||A.o!==o)return'Base introuvable.';
 if(!V||V.o===o)return'Base adverse introuvable.';
 if(A.dm||V.dm)return'Cette base est en cours de démantèlement.';
 d.pc=d.pc||{};const k=pk(a,b),p=d.pc[k];
 if(op==='n'){if(!p)return'Aucun accord avec cette base.';
  if(!p.ok){delete d.pc[k];return''}          // simple proposition : retirée ou refusée tout de suite
  if(p.fin)return'La rupture est déjà annoncée.';
  p.fin=BRKC;p.by=o;return''}                 // paix conclue : elle reste en vigueur pendant le préavis
 if(op==='p'){if(p)return p.ok?'La paix est déjà conclue.':'Une proposition existe déjà.';d.pc[k]={f:a,ok:0};return''}
 if(op==='y'){if(!p||p.ok||p.f===a)return'Aucune proposition à accepter.';p.ok=1;
  /* les assauts déjà en cours entre ces deux bases s’arrêtent : la force restante est rendue */
  d.att=d.att.filter(q=>{if(!isA(q)||!((q.s===a&&q.t===b)||(q.s===b&&q.t===a)))return true;rendre(d,q.s,q.o,q.f);return false});return''}
 return'Action inconnue.'}
/* ───── BASE PRINCIPALE et LIENS entre deux de mes bases ───── */
const LKC=.05,  // un lien coûte 5 % de l’argent investi dans chacune des deux bases (valeur : mise + améliorations + pixels payés)…
LKP=.1;         // …plus 10 % de la valeur de leur territoire (nombre de pixels × prix du pixel de la base) ; au moins la mise minimale
function pxOf(g,id){let n=0;for(const ch of g)if(ch===id)n++;return n}
/* les deux parts du prix : [argent investi, territoire] — elles grandissent avec la richesse ET l’étendue des deux bases */
function linkParts(d,a,b){const A=d.b[a],V=d.b[b];
 return[0,LKP*(pxOf(d.g,a)+pxOf(d.g,b))]}
function linkCost(d,a,b){const p=linkParts(d,a,b);return Math.max(20,Math.ceil(p[0]+p[1]))}
/* les bases (3 au plus) auxquelles la base id est reliée */
function linksOf(d,id){const r=[];for(const k in d.lk||{}){const[x,y]=k.split('-');if(x===id)r.push(y);else if(y===id)r.push(x)}return r}
/* base principale : une seule par joueur ; la redésigner la retire */
function setMain(d,o,id){const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';if(b.dm)return'Cette base est en cours de démantèlement.';
 d.mn=d.mn||{};if(d.mn[o]===id)delete d.mn[o];else d.mn[o]=id;return''}
/* op : 'p' relier (n = somme payée) · 'n' rompre */
function linkSet(d,o,a,b,op,n){
 const A=d.b[a],V=d.b[b];
 if(a===b)return'Choisissez deux bases différentes.';
 if(!A||A.o!==o||!V||V.o!==o)return'Choisissez deux de vos bases.';
 if(A.dm||V.dm)return'Cette base est en cours de démantèlement.';
 d.lk=d.lk||{};const k=pk(a,b);
 if(op==='n'){if(!d.lk[k])return'Ces deux bases ne sont pas reliées.';delete d.lk[k];return''}
 if(d.lk[k])return'Ces deux bases sont déjà reliées.';
 if(linksOf(d,a).length>=MAXLK||linksOf(d,b).length>=MAXLK)return'Une base ne peut avoir que '+MAXLK+' liens au maximum : rompez-en un d’abord.';
 if(!(n>=linkCost(d,a,b)))return'Coût du lien : '+f(linkCost(d,a,b))+'.';
 d.lk[k]=1;return''}
/* ───── DON DE SOLDATS entre deux bases reliées ───── */
const attente=b=>Math.max(0,Math.min(DONCD,(b.gv||0)+DONCD-Date.now())),
mmss=ms=>{const t=Math.ceil(ms/1000);return Math.floor(t/60)+' min '+String(t%60).padStart(2,'0')+' s'};
function give(d,o,from,to,n){const a=d.b[from],v=d.b[to];
 if(!a||a.o!==o||!v||v.o!==o||from===to)return'Choisissez deux de vos bases.';
 if(a.dm||v.dm)return'Cette base est en cours de démantèlement.';
 if(!(d.lk||{})[pk(from,to)])return'Ces deux bases ne sont pas reliées.';
 if(attente(a))return'Cette base a déjà donné : encore '+mmss(attente(a))+'.';
 const max=Math.floor((a.t|0)*DONMAX);
 if(!(n>=1&&n<=max&&n%1===0))return'Don possible : '+f(max)+' soldats au maximum.';
 if(n>marge(d,to))return'La base qui reçoit est pleine.';
 a.t-=n;v.t=(v.t|0)+n;a.gv=Date.now();return''}
/* ───── RETRAIT DE PIXELS ─────
   Le joueur choisit précisément les pixels de sa base à rendre au terrain libre ; le centre reste (c’est lui qui fait la base).
   Remboursement : 80 % du prix des pixels PAYÉS. Les pixels payés (expansions, agrandissements) sont ceux qui figurent encore dans la valeur de la base :
   valeur − mise − améliorations = pixels payés × prix du pixel. Ce décompte n’exige aucun champ de plus : il vaut aussi pour les parties déjà enregistrées.
   Les pixels retirés au-delà (disque de départ, pixels conquis) ne rapportent rien : sans cela, conquérir des pixels bon marché
   chez l’ennemi pour les « revendre » au prix de la base attaquante serait une machine à argent. La valeur de la base baisse du prix payé pour ces pixels
   (les 20 % non remboursés sont perdus) : elle ne sera donc pas remboursée une seconde fois à la suppression de la base. */
const upSpent=b=>{let t=0;for(const k of['a','d'])for(let l=0;l<(b[k]|0);l++)t+=up({i:b.i,[k]:l},k);return t},
/* valeur récupérable : la valeur de la base (b.s : mise + améliorations + pixels payés) moins TOUT ce qui a été dépensé en niveaux d’attaque et de défense.
   C’est elle que la suppression rembourse (× SCRAPREF) et dont l’ennemi gagne la moitié ; b.s, elle, continue de fixer le prix du centre. */
worth=b=>Math.max(0,Math.floor((b.s||b.i||0)-upSpent(b))),
paidPx=b=>Math.max(0,Math.round((b.s||b.i)-b.i-upSpent(b))),                    // part de la valeur due aux pixels payés (en soldats)
trimRefund=()=>({m:0,gain:0});
function trim(d,o,id,list,out){
 const b=d.b[id];
 if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 if(d.att.some(q=>isA(q)&&q.t===id))return'Impossible : cette base est attaquée.';
 if(!Array.isArray(list))return'Sélectionnez au moins un pixel.';
 /* seuls comptent les pixels que la base tient toujours (l’ennemi a pu en prendre depuis la sélection) ; jamais le centre */
 const set=[...new Set(list)].filter(j=>Number.isInteger(j)&&j>=0&&j<N&&d.g[j]===id&&!isCenter(b,j)&&d.cu[j]==='0');   // pas de pixel en sursis : retirer une zone coupée serait un remboursement que la mort ne donne pas
 if(!set.length)return'Aucun de ces pixels ne peut être retiré (le centre reste, la base doit encore les tenir, et une zone coupée de sa base ne se retire pas).';
 const{m,gain}=trimRefund(b,set.filter(j=>d.ac[j]==='1').length),g=d.g.split(''),rn=d.rn.split(''),nl=d.nl.split('');   // les pixels nuls ne comptent pas
 for(const j of set){g[j]='.';rn[j]='0';nl[j]='0'}
 d.g=g.join('');d.rn=rn.join('');d.nl=nl.join('');   // d.cu n’a rien à effacer : les pixels retirés étaient reliés (cu = « 0 »)
 b.s-=m*ec(d,o);
 d.rf=d.rf||{};if(gain)d.rf[o]=(d.rf[o]||0)+gain;
 if(out){out.k=set.length;out.m=m;out.gain=gain}
 d.maj=1;return''}
/* ───── PIXELS RENFORCÉS ─────
   d.rn : une chaîne de N caractères (« 1 » = pixel renforcé), comme d.g. Une tentative ennemie contre un pixel renforcé coûte RFX fois plus (voir tc).
   Renforcer coûte, par pixel, le même prix qu’en créer un ; cet argent n’entre ni dans la valeur de la base ni dans un remboursement.
   Un pixel renforcé qui change de main (raid) ou redevient libre (retrait, démantèlement, chute de la base) perd son renforcement.
   Le centre ne se renforce pas (il est déjà le point le plus résistant).
   n = somme payée par le joueur : ce qui dépasse le prix réel (pixels perdus depuis la sélection) est rendu. */
function fortify(d,o,id,list,n){
 const b=d.b[id];
 if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 if(!Array.isArray(list))return'Sélectionnez au moins un pixel.';
 /* seuls comptent les pixels que la base tient toujours et qui ne sont pas déjà renforcés ; jamais le centre */
 const set=[...new Set(list)].filter(j=>Number.isInteger(j)&&j>=0&&j<N&&d.g[j]===id&&!isCenter(b,j)&&d.rn[j]!=='1');
 if(!set.length)return'Aucun de ces pixels ne peut être renforcé (déjà renforcés, perdus ou centre de la base).';
 const cost=fortCost(d,o,set.length);
 if(!(n>=cost))return'Le prix a changé : '+f(cost)+' pour '+f(set.length)+' pixel'+(set.length>1?'s':'')+'.';
 const rn=d.rn.split('');for(const j of set)rn[j]='1';d.rn=rn.join('');
 if(n>cost)b.t+=Math.floor(n-cost);
 return''}
/* ───── CRÉATION DE PIXELS, UN PAR UN ─────
   linked : parmi les cases de list, celles qui sont libres et touchent (par un côté) le territoire de la base id, directement
   ou par d’autres cases de la liste : jamais de pixel isolé. Prix d’un pixel = celui d’une expansion. */
function linked(g,id,list){
 const P=new Set(list.filter(j=>Number.isInteger(j)&&j>=0&&j<N&&g[j]==='.')),
  Q=[...P].filter(j=>nb(j).some(m=>g[m]===id)),S=new Set(Q);
 for(let h=0;h<Q.length;h++)for(const m of nb(Q[h]))if(P.has(m)&&!S.has(m)){S.add(m);Q.push(m)}
 return Q}
const addCost=(d,o,L)=>coutPx(possede(d.b,d.g,o),L.length);
function addPx(d,o,id,list,n){
 const b=d.b[id];
 if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 const set=Array.isArray(list)?linked(d.g,id,list):[];
 if(!set.length)return'Ces pixels ne sont plus libres ou ne touchent plus votre territoire.';
 const cost=addCost(d,o,set);
 if(!(n>=cost))return'Le prix a changé : '+f(cost)+'.';
 const g=d.g.split(''),cu=d.cu.split('');
 const ac=d.ac.split('');for(const j of set){g[j]=id;cu[j]='0';ac[j]='1'}d.ac=ac.join('');
 d.g=g.join('');d.cu=cu.join('');b.s+=cost;
 if(n>cost)b.t+=Math.floor(n-cost);   // case prise entre-temps : la différence est rendue
 d.maj=1;return''}
/* ═════════ FIN DES RÈGLES ═════════ */

/* ═════════ INTERFACE ═════════ */
const PAL=[{m:'#3d8bff',l:'#a9d0ff',d:'#10306f',f:'rgba(61,139,255,.8)',g:'rgba(61,139,255,.13)'},
 {m:'#ff4d5e',l:'#ffadb4',d:'#6b1220',f:'rgba(255,77,94,.8)',g:'rgba(255,77,94,.13)'}],
TIERC=['#a58a6a','#cd8b4f','#eab072','#aab6cf','#eef3ff','#e8b83a','#ffd54a','#ffe27a','#c9f3ff','#ffc14d','#ff9a2e','#fff3b0'],
RAY=[8,9,10.5,12,13.5,15,16.5,18,19.5,21,22.5,24],   // taille de chaque emblème
SEUILS=[1e3,5e3,2e4,5e4,1e5,2e5,5e5,1e6,2e6,5e6,1e7],ATKC='#ffa94d',DEFC='#d3e2ff',GOLD='#ffd54a',LKCOL='#c49bff',NULCOL='#e6ff3d';
/* niveaux de colère (0 → 4) : nom, courte description, couleur de la moitié de frontière correspondante */
const ANG=[{n:'Entente pacifique',t:'Cessez-le-feu serein',c:'#5fe0a0'},{n:'Méfiance',t:'Prudence et froideur',c:'#d4e45a'},
 {n:'Tension',t:'Les rapports se durcissent',c:'#ffb347'},{n:'Colère',t:'Rancune ouverte',c:'#ff6a3d'},
 {n:'Hostilité maximale',t:'Guerre ouverte',c:'#ff2d4e'}];
const K=n=>new Intl.NumberFormat('fr-FR',{notation:'compact',maximumFractionDigits:1}).format(n),
x1=n=>n.toFixed(1).replace('.',','),
rang=t=>SEUILS.filter(x=>(t|0)>=x).length,
nom=(b,id)=>NOMS[rang(b.t)]+' '+id.toUpperCase(),
ME_=()=>typeof ME!=='undefined'?ME:null,mine=()=>typeof OWN!=='undefined'&&OWN?0:1,
isOwner=()=>typeof OWN!=='undefined'&&!!OWN;   // seul le propriétaire du site (OWN vrai, comme pour mine()) peut réinitialiser la partie ; renvoie toujours un booléen

/* icônes (traits fins, héritent la couleur du texte) */
const ic=(p,s=18)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`,
I={x:ic('<path d="M18 6 6 18M6 6l12 12"/>'),
 exp:ic('<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',22),
 atk:ic('<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/>',22),
 bld:ic('<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',22),
 sw:ic('<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/>',16),
 sh:ic('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',16),
 bin:ic('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',16),
 rng:ic('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5" stroke-dasharray="2.5 2.5"/><path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2"/>',22),
 tgt:ic('<circle cx="12" cy="12" r="9"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',16),
 ers:ic('<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',22),
 aut:ic('<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',22),
 add:ic('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',22),
 frt:ic('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8.5v6M9 11.5h6"/>',22)};

const host=document.createElement('div'),R=host.attachShadow({mode:'open'});
R.innerHTML=`<style>
*{box-sizing:border-box;margin:0}
[hidden]{display:none!important}
.o{--ink:#eef2ff;--mute:#8d99b9;--line:rgba(255,255,255,.09);--gold:#f3c969;--me:#3d8bff;
 position:fixed;inset:0;z-index:90;display:none;flex-direction:column;color:var(--ink);
 background:radial-gradient(120% 70% at 50% -15%,#1e2d5c 0,#0b1226 52%,#060911 100%);
 font-size:14px;line-height:1.4;font-family:inherit;font-variant-numeric:tabular-nums;
 padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.o.on{display:flex}
button,input{font:inherit;color:inherit}
button{cursor:pointer;border:1px solid var(--line);background:rgba(255,255,255,.06);border-radius:12px;padding:9px 13px;transition:background .15s,transform .06s,border-color .15s}
button:hover:not(:disabled){background:rgba(255,255,255,.12)}button:active:not(:disabled){transform:scale(.97)}
button:disabled{opacity:.4;cursor:default}button:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
svg{flex:none;display:block}small{color:var(--mute);font-size:12px}small b{color:var(--ink)}
/* en-tête */
.top{display:flex;align-items:center;gap:10px;padding:12px 16px 8px}
.brand{display:flex;align-items:center;gap:11px;flex:1;min-width:0}
.logo{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;font-style:normal;font-size:19px;background:linear-gradient(145deg,var(--me),#0b1330);box-shadow:0 6px 18px -6px var(--me),inset 0 0 0 1px rgba(255,255,255,.18)}
.brand b{display:block;font-size:18px;line-height:1.1}.brand small{display:block;letter-spacing:.14em;text-transform:uppercase;font-size:10px}
.bal{display:flex;align-items:center;gap:9px;padding:5px 15px 5px 6px;border-radius:99px;background:linear-gradient(180deg,rgba(243,201,105,.2),rgba(243,201,105,.07));border:1px solid rgba(243,201,105,.4);box-shadow:0 6px 20px -10px var(--gold)}
.coin{display:block;width:26px;height:26px;border-radius:50%;flex:none;background:radial-gradient(circle at 35% 30%,#fff4c4,#f3c969 48%,#a9771a);box-shadow:inset 0 0 0 2px rgba(80,50,0,.25)}
.bal small{display:block;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;line-height:1.1;color:#cdb376}.bal b{display:block;font-size:17px;line-height:1.15;color:#ffe49a}
.ico{width:38px;height:38px;padding:0;display:grid;place-items:center;border-radius:12px}.sm{width:32px;height:32px;border-radius:10px}
/* score */
.score{padding:2px 16px 10px}
.sb{display:flex;height:10px;gap:2px;border-radius:6px;background:rgba(255,255,255,.07);overflow:hidden;box-shadow:inset 0 1px 2px #0006}
.sb i{display:block;height:100%;border-radius:6px;transition:width .6s}.sb s{flex:1}
.sl{display:flex;justify-content:space-between;gap:8px;margin-top:6px}.sl span{display:flex;gap:7px;align-items:baseline}.sl b{font-size:16px}
/* carte */
.mid{flex:1;min-height:0;display:flex;flex-direction:column}
.stage{position:relative;flex:1;min-height:150px;margin:0 10px 10px}
canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair}
.zc{position:absolute;right:8px;bottom:8px;z-index:3;display:flex;flex-direction:column;gap:6px}
.zc button{font-size:18px;font-weight:700;line-height:1;background:rgba(9,14,30,.85);backdrop-filter:blur(6px)}
#hint{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:3;display:flex;align-items:center;gap:10px;max-width:calc(100% - 16px);padding:6px 6px 6px 14px;border-radius:99px;background:rgba(9,14,30,.92);border:1px solid rgba(243,201,105,.55);box-shadow:0 10px 30px -8px #000c;backdrop-filter:blur(8px);font-weight:600;font-size:13px}
.pulse{width:9px;height:9px;border-radius:50%;flex:none;background:var(--gold);box-shadow:0 0 0 0 rgba(243,201,105,.7);animation:pl 1.6s infinite}
@keyframes pl{70%{box-shadow:0 0 0 9px rgba(243,201,105,0)}100%{box-shadow:0 0 0 0 rgba(243,201,105,0)}}
#toast{position:absolute;left:50%;bottom:10px;transform:translate(-50%,8px);max-width:92%;padding:10px 16px;border-radius:14px;background:rgba(9,14,30,.96);border:1px solid var(--line);box-shadow:0 8px 24px #000a;opacity:0;pointer-events:none;transition:.2s;text-align:center}
#toast.on{opacity:1;transform:translate(-50%,0)}#toast.err{border-color:#ff6b7a99}#toast.ok{border-color:#5fe0a099}
/* menu */
.sheet{position:relative;display:flex;flex-direction:column;gap:14px;padding:16px 14px 0;max-height:54%;overflow:auto;background:linear-gradient(180deg,rgba(25,36,68,.94),rgba(11,17,35,.97));border:1px solid var(--line);border-bottom:0;border-radius:22px 22px 0 0;box-shadow:0 -14px 40px -18px #000}
@media(min-width:900px){.mid{flex-direction:row}.sheet{width:430px;max-height:none;margin:0 10px 10px 0;border-bottom:1px solid var(--line);border-radius:22px}}
#ops{display:flex;flex-wrap:wrap;gap:6px}#ops:empty{display:none}
.pill{display:inline-flex;gap:6px;align-items:center;padding:4px 5px 4px 11px;border-radius:99px;background:rgba(255,255,255,.07);border:1px solid var(--line);font-size:12.5px}
.pill.bad{padding-right:11px;background:rgba(255,77,94,.14);border-color:rgba(255,77,94,.4)}.pill button{padding:0 7px;border-radius:99px;height:22px}
.cd{display:flex;flex-direction:column;gap:14px}
.ch{display:flex;align-items:center;gap:10px}.ch h3{flex:1;min-width:0;font-size:18px;line-height:1.2}.ch h3 small{display:block;font-weight:500;margin-top:2px}
.dot{width:11px;height:11px;border-radius:50%;flex:none;box-shadow:0 0 0 3px rgba(255,255,255,.08)}
.lead{color:#cbd5f0;font-size:14px;line-height:1.5}.lead b{color:var(--ink)}
.sec{display:flex;flex-direction:column;gap:8px}.lab{font-size:11px;letter-spacing:.11em;text-transform:uppercase;color:var(--mute);font-weight:700}
.steps{display:flex;gap:6px;list-style:none;padding:0}
.steps li{flex:1;display:flex;align-items:center;gap:7px;min-width:0;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.04);color:var(--mute);font-size:12px;white-space:nowrap}
.steps i{display:grid;place-items:center;width:18px;height:18px;flex:none;border-radius:50%;font-style:normal;font-size:10.5px;font-weight:800;background:rgba(255,255,255,.1)}
.steps li.now{color:var(--ink);background:rgba(243,201,105,.14);box-shadow:inset 0 0 0 1px rgba(243,201,105,.5)}.steps li.now i{background:var(--gold);color:#2a1d00}
.steps li.done{color:#9fe8c4}.steps li.done i{background:#4fd39a;color:#06281a}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tile{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:13px;text-align:left;border-radius:16px;border:1px solid var(--bd,var(--line));background:linear-gradient(160deg,var(--bg,rgba(255,255,255,.09)),rgba(255,255,255,.025))}
.tile b{font-size:15px}.tile small{line-height:1.3}
.tile .tic{display:grid;place-items:center;width:38px;height:38px;margin-bottom:6px;border-radius:11px;color:var(--t);background:var(--tb)}
.tile.exp{--t:#6aa8ff;--tb:rgba(61,139,255,.2);--bd:rgba(61,139,255,.35);--bg:rgba(61,139,255,.16)}
.tile.atk{--t:#ff8a63;--tb:rgba(255,106,61,.2);--bd:rgba(255,106,61,.35);--bg:rgba(255,106,61,.14)}
.tile.bld{--t:#f3c969;--tb:rgba(243,201,105,.2);--bd:rgba(243,201,105,.38);--bg:rgba(243,201,105,.13);grid-column:1/-1;flex-direction:row;align-items:center;gap:12px}
.tile.bld .tic{margin:0;flex:none}
.tile.rng{--t:#5fe0a0;--tb:rgba(95,224,160,.2);--bd:rgba(95,224,160,.35);--bg:rgba(95,224,160,.12)}
.tile.trm{--t:#ff8fa0;--tb:rgba(255,77,94,.2);--bd:rgba(255,77,94,.35);--bg:rgba(255,77,94,.12)}
.tile.frt{--t:#7fe3ff;--tb:rgba(110,226,255,.2);--bd:rgba(110,226,255,.35);--bg:rgba(110,226,255,.12)}
.tile.wide{grid-column:1/-1;flex-direction:row;align-items:center;gap:12px}.tile.wide .tic{margin:0;flex:none}
.tile:hover:not(:disabled){border-color:var(--t)}
.st{display:flex;flex-wrap:wrap;gap:6px}.st span{background:rgba(255,255,255,.06);border-radius:9px;padding:5px 10px;font-size:12.5px;color:var(--mute)}.st b{color:var(--ink)}
.kv{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.kv div{background:rgba(255,255,255,.05);border:1px solid var(--line);border-radius:12px;padding:8px 10px;min-width:0}.kv small{display:block}.kv b{font-size:16px}
.row{display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.045);border:1px solid var(--line)}
.rh{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.rh span{display:inline-flex;gap:6px;align-items:center;font-weight:600}.rh b{font-size:15px}.rh em{font-style:normal;color:var(--mute);font-size:12.5px}
.pips{display:flex;gap:3px}.pips i{flex:1;height:7px;border-radius:4px;background:rgba(255,255,255,.1)}.pips i.on{background:var(--c)}
.row>button{grid-column:2;grid-row:1/3}
.up{min-width:112px;border:0;font-weight:700;line-height:1.25;background:linear-gradient(135deg,#ffe08a,#f0b13a);color:#2a1d00}.up:hover:not(:disabled){background:linear-gradient(135deg,#ffe9a8,#f5be55)}
.go{width:100%;border:0;padding:14px;border-radius:14px;font-weight:800;font-size:15.5px;color:#fff;background:linear-gradient(135deg,var(--me),#2a3fb0);box-shadow:0 10px 24px -10px var(--me)}
.go.atk{background:linear-gradient(135deg,#ff6a3d,#e0243f);box-shadow:0 10px 24px -10px #ff4d5e}
.go:hover:not(:disabled){filter:brightness(1.12);background:linear-gradient(135deg,var(--me),#2a3fb0)}.go.atk:hover:not(:disabled){background:linear-gradient(135deg,#ff6a3d,#e0243f)}
.warn{color:#ffbcc2;background:rgba(255,77,94,.1);border:1px solid rgba(255,77,94,.28);border-radius:12px;padding:8px 11px;font-size:13px}
.note{color:#cbd5f0;background:rgba(255,255,255,.05);border:1px solid var(--line);border-radius:12px;padding:9px 12px;font-size:13px}
.lnk{border:0;background:none;padding:0 0 0 6px;color:var(--gold);text-decoration:underline;font-size:13px}
.vs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.vs div{background:rgba(255,255,255,.05);border-radius:12px;padding:8px 10px}.vs small{display:block}.vs b{font-size:17px}
.meter{height:8px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden}.meter i{display:block;height:100%;background:linear-gradient(90deg,#ff9f43,#ffd972)}
.mh{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px}.mh b{font-size:18px}
.lg{display:flex;flex-wrap:wrap;gap:6px 14px}.lg span{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mute)}.lg i{width:11px;height:11px;border-radius:4px;flex:none}
.picks{display:flex;flex-direction:column;gap:6px}
.pick{display:flex;align-items:center;gap:9px;width:100%;text-align:left;padding:10px 12px;border-radius:13px}
.pick b{font-size:13.5px}.pick small{margin-left:auto;text-align:right}
.pick.on{border-color:var(--gold);background:rgba(243,201,105,.15)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rp{display:inline-flex;width:34px;height:14px;flex:none;margin-left:8px;border-radius:7px;overflow:hidden;border:1px solid rgba(255,255,255,.4)}.rp i{flex:1;display:block}
.dng{border-color:rgba(255,77,94,.5);color:#ffbcc2;display:flex;gap:8px;align-items:center;justify-content:center}.dng:hover:not(:disabled){background:rgba(255,77,94,.18)}
/* montant */
.amt{display:flex;flex-direction:column;gap:8px}.amt label{color:var(--mute);font-size:11px;letter-spacing:.11em;text-transform:uppercase;font-weight:700}
.field{display:flex;align-items:center;gap:10px;padding:4px 14px 4px 10px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid var(--line)}
.field:focus-within{border-color:var(--gold)}.field .coin{width:22px;height:22px}
.field input{flex:1;min-width:0;border:0;background:none;font-size:20px;font-weight:700;padding:9px 0;outline:none}
.chips{display:flex;gap:6px;flex-wrap:wrap}.chips button{padding:6px 11px;font-size:12.5px;border-radius:99px}.chips button.on{border-color:var(--gold);background:rgba(243,201,105,.15)}
#cta{position:sticky;bottom:0;z-index:2;display:flex;flex-direction:column;gap:8px;margin:0 -14px;padding:14px 14px calc(14px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(11,17,35,0),rgba(11,17,35,.97) 24%)}#cta:empty{display:none}
.amt{display:grid;grid-template-columns:1fr 64px;gap:8px 12px;align-content:center}.amt>label,.amt>.field,.amt>small,.amt>.note{grid-column:1}
.vbar{grid-column:2;grid-row:1/span 3;display:flex;flex-direction:column;align-items:center;gap:4px}
.vbar input{writing-mode:vertical-lr;direction:rtl;width:44px;height:150px;accent-color:var(--gold);touch-action:none;cursor:ns-resize}
/* aide */
.help{position:absolute;inset:0;z-index:5;display:flex;justify-content:center;padding:10px;background:rgba(5,8,18,.86);backdrop-filter:blur(5px)}
.hp{width:min(780px,100%);display:flex;flex-direction:column;border:1px solid var(--line);border-radius:18px;background:#0e1530;overflow:hidden}
.hp header{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}.hp header h2{flex:1;font-size:18px}
.hp article{overflow:auto;padding:2px 18px 26px;line-height:1.55}
.hp h3{margin:22px 0 6px;font-size:15.5px;color:var(--gold)}
.hp p,.hp li{color:#cfd7ee}.hp p{margin:6px 0}.hp ul{margin:6px 0;padding-left:20px}.hp li{margin:3px 0}.hp b{color:var(--ink)}
.hp table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12.5px}
.hp th,.hp td{padding:5px 6px;text-align:right;border-bottom:1px solid var(--line)}.hp th:first-child,.hp td:first-child{text-align:left}.hp th{color:var(--mute);font-weight:600}
.hp .tip{background:rgba(243,201,105,.1);border:1px solid rgba(243,201,105,.3);border-radius:10px;padding:8px 12px;margin:10px 0}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>
<div class="o">
 <header class="top"><div class="brand"><i class="logo">⚔</i><div><b>Empires</b><small>Conquête en temps réel</small></div></div>
  <div class="bal"><i class="coin"></i><div><small>Solde</small><b id="bal">0</b></div></div>
  <button id="hq" class="ico" aria-label="Comment jouer">?</button><button id="x" class="ico" aria-label="Quitter le jeu">${I.x}</button></header>
 <div class="score" id="sc"></div>
 <div class="mid"><div class="stage"><canvas></canvas>
   <div class="zc"><button class="ico sm" data-z="1" aria-label="Zoom avant">+</button><button class="ico sm" data-z="-1" aria-label="Zoom arrière">−</button><button class="ico sm" data-z="0" aria-label="Voir toute la carte">⤢</button></div>
   <div id="hint" hidden><i class="pulse"></i><span id="ht"></span><button class="ico sm" data-a="x" aria-label="Annuler">${I.x}</button></div>
   <div id="toast" role="status"></div></div>
  <aside class="sheet"><div id="ops"></div><div id="card" class="cd"></div>
   <div class="amt" id="brow" hidden><label for="br">Pinceau</label><div class="note" id="brtxt"></div>
    <div class="vbar"><input id="br" type="range" min="0" max="4" step="1" aria-label="Taille du pinceau"></div></div>
   <div class="amt" id="amrow" hidden><label id="amlab" for="am">Montant à investir</label>
    <div class="field"><i class="coin"></i><input id="am" type="number" min="1" step="1" value="100" inputmode="numeric"></div>
    <small id="spc"></small>
    <div class="vbar"><b id="smax"></b><input id="sl" type="range" step="1" aria-label="Quantité"><b id="smin"></b></div></div>
   <div id="cta"></div>
  </aside></div>
 <div class="help" id="help" hidden role="dialog" aria-label="Comment jouer"><div class="hp">
  <header><h2>Comment jouer à Empires</h2><button id="hx" class="ico sm" aria-label="Fermer l’aide">${I.x}</button></header>
  <article id="hb"></article></div></div>
</div>`;
document.body.append(host);
const $=s=>R.querySelector(s),box=$('.o'),cv=$('canvas'),c=cv.getContext('2d'),card=$('#card'),ops=$('#ops'),ctaEl=$('#cta');
let G=fresh(),tgt=null,rsAsk=0,showNul=0,seen=Date.now(),busy=0,sub=null,claim=0,dirty=1,mt=0,geo={s:1,ox:0,oy:0,u:1},gh=[],hv=null,rc={g:null,m:{}},BD=[],PB=[],LB=[],ZM={z:1,cx:W/2,cy:H/2},dragged=false;
/* niveau de colère de la base a envers la base b (0 = entente pacifique) ; BD = pastilles de frontière affichées (cliquables) */
const RL=(a,b)=>Math.max(0,Math.min(NANG-1,((G.rel||{})[a+'-'+b])|0)),
PC=(a,b)=>(G.pc||{})[pk(a,b)]||null;   /* accord (ou proposition) de paix entre deux bases */
/* pinceau du retrait de pixels : les cases à r cases ou moins du point touché (r = 0 : une seule case) */
const brushCells=(x,y,r)=>{const L=[];for(let yy=Math.max(0,y-r);yy<=Math.min(H-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(W-1,x+r);xx++)if(Math.hypot(xx-x,yy-y)<=r+1e-9)L.push(yy*W+xx);return L},
BR=[0,1,2,3,5];
/* périmètres prêts à renforcer : pixels de la base id (jamais le centre ni les pixels déjà renforcés).
   'contour' : le bord du territoire · 'front' : le bord à 4 cases ou moins d’un pixel adverse · 'cercle' : anneau de rayon r autour du centre */
const perim=(id,mode,r)=>{const b=G.b[id],g=G.g,L=[];
 for(let j=0;j<N;j++){if(g[j]!==id||isCenter(b,j)||G.rn[j]==='1')continue;
  const x=j%W,y=j/W|0;
  if(mode==='cercle'){if(Math.round(Math.hypot(x-b.x,y-b.y))===r)L.push(j);continue}
  if(!nb(j).some(m=>g[m]!==id&&!TR[m]))continue;
  if(mode==='contour'||brushCells(x,y,4).some(m=>{const v=G.b[g[m]];return v&&v.o!==b.o}))L.push(j)}
 return L};
/* début du prochain message de remboursement (après une réinitialisation) : sans lui, « Force restituée » masquerait la raison */
let pre='',pret=0;const preset=s=>{pre=s;clearTimeout(pret);pret=setTimeout(()=>{pre=''},8000)};
/* plan d’agrandissement d’une base : recalculé seulement quand la carte change (le hasard des bords reste stable à l’écran) */
const ringView=s=>{if(rc.g!==G.g)rc={g:G.g,m:{}};return rc.m[s]||(rc.m[s]=ringPlan(G.g,s))};
/* apparition des pixels un par un (côté écran) : date d’apparition de chaque case, et ce qu’on y voyait avant */
const PD=600;let pt=new Float64Array(N),po=new Array(N).fill('.'),ani=0,aniEnd=0;
/* zones coupées de leur base (sursis de CUTS secondes) : orph = il y en a (l’écran reste animé), snapAt = instant du dernier cycle de calcul reçu (compte à rebours fluide) */
let orph=0,snapAt=0,oz={cu:null,g:null,L:[]};
const orphZones=()=>{
 if(oz.cu===G.cu&&oz.g===G.g)return oz.L;
 const L=[],cu=G.cu,g=G.g,seen=new Uint8Array(N);
 for(let j=0;j<N;j++){if(seen[j]||cu[j]==='0'||g[j]==='.')continue;
  const id=g[j],Q=[j];seen[j]=1;let r=Infinity,sx=0,sy=0;
  for(let h=0;h<Q.length;h++){const k=Q[h];sx+=k%W;sy+=k/W|0;r=Math.min(r,cu.charCodeAt(k)-48);
   for(const m of nb(k))if(!seen[m]&&g[m]===id&&cu[m]!=='0'){seen[m]=1;Q.push(m)}}
  sx/=Q.length;sy/=Q.length;let lab=Q[0],bd=Infinity;   // libellé : la case de la zone la plus proche de son centre de gravité
  for(const k of Q){const dd=Math.hypot(k%W-sx,(k/W|0)-sy);if(dd<bd){bd=dd;lab=k}}
  L.push({id,cells:Q,r,lab})}
 oz={cu:G.cu,g:G.g,L};return L};

const ready=()=>{try{return!!(DB&&ME&&!firstSnap&&!RO)}catch(e){return false}};
const ref=()=>DB.doc('empire/partie');
const amt=()=>Math.floor(+$('#am').value)||0;
const msg=(t,k)=>{const e=$('#toast');e.textContent=t||'';e.className=t?'on '+(k||''):'';clearTimeout(mt);if(t)mt=setTimeout(()=>msg(''),4500)};
const put=(el,h)=>{if(el._h!==h){el._h=h;el.innerHTML=h}};
/* Chaque paiement ou gain porte un numéro : si le compte est rechargé depuis le serveur avant de l’avoir reçu, il est réappliqué, une seule fois */
const opsCle=()=>'emp-ops@'+ME,
 opsLire=()=>{try{return JSON.parse(localStorage.getItem(opsCle()))||[]}catch(e){return[]}},
 opsEcrire=a=>{try{localStorage.setItem(opsCle(),JSON.stringify(a.slice(-100)))}catch(e){}},
 opsAppliquer=p=>{S.bal-=p.n;S.max=Math.max(S.max,S.bal);S.ops=[...(S.ops||[]),p.id].slice(-200);save();p.ts=S.ts;render()};
const pay=n=>{const p={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),n};opsAppliquer(p);opsEcrire([...opsLire(),p])};
setInterval(()=>{if(!ready())return;const a=opsLire();if(!a.length)return;
 opsEcrire(a.filter(p=>{if(!(S.ops||[]).includes(p.id)){opsAppliquer(p);return true}
  return !(S.base>=p.ts)}))},1000); /* retiré de la liste une fois confirmé en ligne */
/* Toute modification passe par une transaction : aucun conflit entre les deux joueurs */
/* une page restée sur une ancienne version du jeu ne doit plus rien écrire : elle effacerait la partie */
let vieux=0;
const perime=s=>{if(!(s.exists&&s.data().v>VER))return false;vieux=1;msg('Le jeu a été mis à jour : rechargez la page.','err');return true};
const tx=fn=>DB.runTransaction(async t=>{const s=await t.get(ref());
 if(perime(s))return false;
 const d=norm(s.exists?s.data():fresh()),dort=!aCalculer(d),r=fn(d);
 if(r===false)return false;
 if(dort&&aCalculer(d))d.h=DEVID;   // l’appareil qui relance la partie fait les calculs
 t.set(ref(),pack(d));return r??true});
const fail=e=>{msg(e&&e.code=='permission-denied'?'Accès refusé : ajoutez la règle Firebase « empire ».':'Connexion impossible, réessayez.','err');return false};

/* Un seul appareil calcule à la fois ; un autre prend le relais après 7 s de silence */
setInterval(()=>{
 if(vieux||!sub||!ready())return;
 if(!aCalculer(G)){encaisser();if(box.classList.contains('on'))hud();return}   // rien ne bouge : aucune écriture
 if(!(G.h===DEVID||Date.now()-seen>7000)||!Object.keys(G.b).length)return;
 tx(d=>{if(d.h!==DEVID&&d.n!==G.n)return false;sim(d);d.h=DEVID;d.n++}).catch(fail);
},TICK);

/* Les pixels gagnés apparaissent un par un : dans l’ordre où le territoire avance (de ce qui existait déjà vers l’extérieur) */
function stagger(og,ng,ch){
 const now=performance.now(),B=G.b,set=new Set(ch),own=i=>(B[ng[i]]||{}).o,lay=new Map(),q=[];let mx=0;
 for(const i of ch){const o=own(i);if(nb(i).some(m=>!set.has(m)&&ng[m]!=='.'&&own(m)===o)){lay.set(i,0);q.push(i)}}
 for(let h=0;h<q.length;h++){const i=q[h],l=lay.get(i);for(const m of nb(i))if(set.has(m)&&!lay.has(m)&&own(m)===own(i)){lay.set(m,l+1);if(l+1>mx)mx=l+1;q.push(m)}}
 /* pixels répartis à intervalles réguliers sur tout le cycle, dans l’ordre où le front avance : pas d’à-coups */
 ch.map(i=>[lay.has(i)?lay.get(i)+Math.random()*.6:Math.random()*(mx+1),i]).sort((a,b)=>a[0]-b[0])
  .forEach(([,i],k)=>{const t=now+k/ch.length*TICK;pt[i]=t;po[i]=og[i];if(t+PD>aniEnd)aniEnd=t+PD});
 ani=1}

/* verse au joueur ce que la partie lui doit : gains, forces restituées, remboursements */
function encaisser(){
 const me=ME_();
 if(!((G.w[me]>0||G.e[me]>0||G.rf[me]>=1)&&!claim&&ready()))return;
 claim=1;
   tx(x=>{const w=Math.floor(x.w[me]||0),e=Math.floor(x.e[me]||0),rf=Math.floor((x.rf[me]||0)+1e-9);if(!w&&!e&&!rf)return false;x.w[me]=0;x.e[me]=0;x.rf[me]=Math.max(0,Math.round(((x.rf[me]||0)-rf)*10)/10);return{w,e,rf}})
    .then(r=>{if(r){const p=pre;pre='';pay(-(r.w+r.e+r.rf));msg(p+[r.w?'Base ennemie détruite : +'+f(r.w):'',r.e?'Soldats remboursés : +'+f(r.e):'',r.rf?'Remboursement : +'+f(r.rf):''].filter(Boolean).join(' / '),'ok')}})
    .catch(fail).finally(()=>claim=0)}

function listen(){
 if(sub||!ready())return;
 let first=1;
 sub=ref().onSnapshot(s=>{
  if(perime(s))return;
  const d=norm(s.exists?s.data():fresh()),old=G;if(d.n!==G.n||(aCalculer(d)&&!aCalculer(G)))seen=Date.now();G=d;
  if(old.g!==d.g){const now=performance.now(),ch=[];
   for(let i=0;i<N;i++){const a=old.g[i],b=d.g[i];if(a===b)continue;
    /* pixel qui disparaît : il s’efface en se rétrécissant ; pixel gagné : il apparaît en s’allumant */
    if(b==='.'){if(old.b[a])gh.push({i,c:old.b[a].c,t:now+Math.random()*450,d:650})}else ch.push(i)}
   if(gh.length>4000)gh=gh.slice(-4000);
   if(!first&&ch.length&&ch.length<1200)stagger(old.g,d.g,ch)}
  /* l’autre joueur est prévenu quand le propriétaire réinitialise la partie */
  if(!first&&(d.rs|0)>(old.rs|0)&&!isOwner()){msg('Le propriétaire a réinitialisé la partie : la carte est vierge, vos bases vous sont remboursées.','ok');preset('Le propriétaire a réinitialisé la partie · ')}
  const f0=first;first=0;
  const me=ME_();
  if(d.n!==old.n)snapAt=performance.now();
  orph=/[^0]/.test(d.cu)?1:0;
  /* zone qui vient d’être coupée de sa base (délai complet) : son propriétaire est prévenu */
  if(!f0&&me&&d.n!==old.n){const F=String.fromCharCode(48+CUTC);let fz=0;
   for(let i=0;i<N;i++)if(d.cu[i]===F&&(d.b[d.g[i]]||{}).o===me)fz++;
   if(fz)msg('⏳ Zone coupée de sa base : '+f(fz)+' pixel'+(fz>1?'s':'')+'. Raccordez-la en '+CUTS+' s (expansion, ou reprise du passage à l’ennemi), sinon elle disparaît.','err')}
  if(!f0&&me&&((d.ct||{})[me]|0)>((old.ct||{})[me]|0))msg('Pixels coupés de leur base : '+f(d.ct[me]-((old.ct||{})[me]|0))+' pixel'+(d.ct[me]-((old.ct||{})[me]|0)>1?'s':'')+' perdu'+(d.ct[me]-((old.ct||{})[me]|0)>1?'s':'')+', sans remboursement.','err');
  if(!f0&&me&&d.n!==old.n&&old.att.some(q=>q.o===me&&isA(q)&&!d.att.some(x=>x.u===q.u)))msg('⚔ Attaque terminée : les soldats restants sont rentrés.','ok');
  if(!f0&&me)for(const k in d.pc){const p=d.pc[k],o_=(old.pc||{})[k],x=d.b[p.f];if(!x)continue;
   if(!p.ok&&!o_&&x.o!==me)msg('🕊 '+nom(x,p.f)+' vous propose la paix : voir « Accords de paix » dans le menu.','ok');
   else if(p.ok&&o_&&!o_.ok&&x.o===me)msg('🕊 Paix conclue : ces deux bases ne peuvent plus s’attaquer.','ok');
   else if(p.fin&&o_&&!o_.fin&&p.by!==me)msg('⚠ L’adversaire rompt la paix : elle prend fin dans '+BRKS+' s.','err')}
  if(!f0&&me)for(const k in old.pc){const[x_,y_]=k.split('-');if(old.pc[k].fin&&!d.pc[k]&&d.b[x_]&&d.b[y_])msg('La paix est terminée : ces deux bases peuvent de nouveau s’attaquer.','err')}
  encaisser();
  hud();
 },e=>{sub=null;fail(e)});
}

const pips=(n,col)=>`<div class="pips" style="--c:${col}">${Array.from({length:LVL},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div>`,
steps=(L,cur)=>`<ol class="steps">${L.map((t,i)=>`<li class="${i<cur?'done':i===cur?'now':''}"><i>${i<cur?'✓':i+1}</i>${t}</li>`).join('')}</ol>`,
vsHTML=(a,v,n)=>{const{p}=cout(n,v.t|0,a,v);return`<div class="vs"><div><small>Vos soldats envoyés</small><b style="color:${ATKC}">${f(n)}</b></div><div><small>Garnison adverse</small><b style="color:${DEFC}">${f(v.t|0)}</b></div></div><small>Au départ, chaque pixel vous coûte <b>${f(p)} soldat${p>1?'s':''}</b> (le double s’il est renforcé).</small>${p>n?'<div class="warn">Trop peu de soldats : aucun pixel ne sera pris.</div>':''}`};

function hud(){
 dirty=1;if(tgt)rsAsk=0;
 const B=G.b,me=ME_(),m=mine(),e=1-m,cn=[0,0],pxc={},mp=possede(B,G.g,me);
 for(const k of G.g){const b=B[k];if(b){cn[b.c]++;pxc[k]=(pxc[k]|0)+1}}
 const L=Object.values(B),nm=L.filter(b=>b.o===me).length,ne=L.length-nm,pm=cn[m]*100/LAND,pe=cn[e]*100/LAND;
 put($('#sc'),`<div class="sb"><i style="width:${pm}%;background:${PAL[m].m};box-shadow:0 0 12px ${PAL[m].m}"></i><s></s><i style="width:${pe}%;background:${PAL[e].m}"></i></div>
  <div class="sl"><span><b style="color:${PAL[m].l}">${x1(pm)} %</b><small>Vous · ${nm}/${MAX} bases</small></span>
  <span><small>Adversaire · ${ne} base${ne>1?'s':''}</small><b style="color:${PAL[e].l}">${x1(pe)} %</b></span></div>`);
 $('#bal').textContent=f(S.bal);
 $('.o').style.setProperty('--me',PAL[m].m);

 /* ordres en cours : assauts et expansions */
 const olab=q=>q.k==='g'?'🌱 Expansion '+(B[q.s]?nom(B[q.s],q.s):''):q.k==='r'?'◎ Agrandissement '+(B[q.s]?nom(B[q.s],q.s):''):q.k==='a'?'⚔ Auto · '+(B[q.t]?nom(B[q.t],q.t):'Cible'):'⚔ '+(B[q.t]?nom(B[q.t],q.t):'Cible');
 put(ops,G.att.filter(q=>q.o===me).map(q=>`<span class="pill">${olab(q)} ${f(q.f)} 🪖<button data-a="rc" data-u="${q.u}" aria-label="Rappeler l’ordre">✕</button></span>`).join('')
  +G.att.filter(q=>isA(q)&&q.o!==me&&B[q.t]&&B[q.t].o===me).map(q=>`<span class="pill bad">⚠ ${nom(B[q.t],q.t)} est attaquée · défense ${f(B[q.t].t|0)} 🪖</span>`).join(''));

 /* la sélection doit rester valide */
 const alive=id=>!!(B[id]&&B[id].o===me&&!B[id].dm);
 if(tgt&&tgt.k==='link'){if(tgt.a&&!alive(tgt.a))tgt.a=null;if(tgt.b&&!alive(tgt.b))tgt.b=null}
 if(tgt&&tgt.k==='peace'){if(tgt.a&&!alive(tgt.a))tgt.a=null;const e0=B[tgt.b];if(tgt.b&&!(e0&&e0.o!==me&&!e0.dm))tgt.b=null}
 if(tgt){const k=tgt.k;
  if((k==='own'&&!(B[tgt.id]&&B[tgt.id].o===me))||(k==='aim'&&!alive(tgt.id))||(k==='grow'&&!alive(tgt.src))||(k==='ring'&&!alive(tgt.src))||(k==='foe'&&!(B[tgt.id]&&B[tgt.id].o!==me))
  ||((k==='trim'||k==='fort'||k==='add'||k==='auto'||k==='sol'||k==='give')&&!alive(tgt.src))
  ||(k==='rel'&&!(alive(tgt.a)&&B[tgt.b]&&B[tgt.b].o!==me&&!B[tgt.b].dm&&touching(G,me,tgt.a).includes(tgt.b))))tgt=null}
 /* retrait de pixels : un pixel que la base n’a plus (pris par l’ennemi, par exemple) sort de la sélection */
 if(tgt&&(tgt.k==='trim'||tgt.k==='fort'))for(const j of[...tgt.sel])if(G.g[j]!==tgt.src||(tgt.k==='fort'&&G.rn[j]==='1')||(tgt.k==='trim'&&G.cu[j]!=='0'))tgt.sel.delete(j);
 if(tgt&&tgt.k==='add')tgt.sel=new Set(linked(G.g,tgt.src,[...tgt.sel]));
 /* assaut automatique : la cible choisie doit toujours toucher la base qui attaque */
 if(tgt&&tgt.k==='auto'&&tgt.dst&&!touching(G,me,tgt.src).includes(tgt.dst))tgt.dst=null;
 const ownIds=Object.keys(B).filter(alive).sort(),n=amt(),k=tgt?tgt.k:'',
 xb=`<button class="ico sm" data-a="x" aria-label="Annuler">${I.x}</button>`,
 lvl=b=>'🪖 '+f(b.t|0)+' · Att. '+aL(b)+' · Déf. '+dL(b),
 pickb=(id,sel,a,info,dis)=>{const b=B[id];return`<button class="pick${sel?' on':''}" data-a="${a}" data-id="${id}"${dis?' disabled':''}><i class="dot" style="background:${PAL[b.c].m}"></i><b>${nom(b,id)}</b><small>${info}</small></button>`},
 ringInfo=id=>{const P=ringView(id);return P.cells.length?'1 couche : '+f(needR(mp,P)):'bloquée'},
 /* ligne « relation » entre ma base a et la base ennemie b : mon niveau en texte, puis les deux moitiés (moi | lui) */
 relRow=(a,b,full)=>{const l1=RL(a,b);
  return`<button class="pick" data-a="rel" data-src="${a}" data-id="${b}"><i class="dot" style="background:${PAL[B[b].c].m}"></i><b>${full?nom(B[a],a)+' ↔ ':''}${nom(B[b],b)}</b><small>${ANG[l1].n}</small><span class="rp" title="Moitié de gauche : votre colère · moitié de droite : la sienne"><i style="background:${ANG[l1].c}"></i><i style="background:${ANG[RL(b,a)].c}"></i></span></button>`};
 let head='',body='',cta='',am=null,hint='';

 if(k==='own'){
  const b=B[tgt.id],dying=!!b.dm,hit=G.att.some(q=>isA(q)&&q.t===tgt.id),foes=touching(G,me,tgt.id),nl=linksOf(G,tgt.id).length,
   rend=dying?0:scrapGain(G,tgt.id),mort=dying?0:coupes(G,tgt.id).n;
  const line=(key,ico,name,col,lv_,cur)=>{const mx=lv_>=LVL,p=up(b,key);
   return`<div class="row"><div class="rh"><span style="color:${col}">${ico} ${name}</span><b>Niv. ${lv_}<small>/${LVL}</small></b><em>×${x1(cur)}${mx?'':' puis ×'+x1(mul(lv_+1))}</em></div>${pips(lv_,col)}
   <button class="up" data-a="${key}"${mx||dying||(b.t|0)<p?' disabled':''}>${mx?'Niveau max':'Améliorer<br>'+f(p)+' 🪖'}</button></div>`};
  const del=dying?`<div class="warn">Démantèlement en cours : les pixels disparaissent…</div>`
   :tgt.del?`<div class="warn">Supprimer cette base ? Ses ${f(b.t|0)} soldats sont remboursés à 80 % : <b>+${f(rend)}</b>.</div>
    <div class="two"><button class="dng" data-a="del2">Oui, supprimer</button><button data-a="del0">Annuler</button></div>`
   :`<button class="dng" data-a="del1"${hit?' disabled':''}>${I.bin} Supprimer cette base · récupérer ${f(rend)}</button>${hit?'<small>Impossible tant que la base est attaquée.</small>':''}`;
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>${nom(b,tgt.id)}<small>🪖 ${f(b.t|0)} soldats · ${f(pxc[tgt.id]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`<div class="tiles">
    <button class="tile bld" data-a="go" data-v="sol"${dying?' disabled':''}><span class="tic">🪖</span><span><b>Soldats : ${f(b.t|0)}</b><br><small>Recruter ou retirer</small></span></button>
    <button class="tile rng wide" data-a="give"${dying||!nl?' disabled':''}><span class="tic">🎁</span><span><b>Donner des soldats</b><br><small>${!nl?'Reliez d’abord cette base à une autre':attente(b)?'Disponible dans '+mmss(attente(b)):'À une base reliée · 50 % au plus'}</small></span></button>
    <button class="tile exp" data-a="go" data-v="grow"${dying?' disabled':''}><span class="tic">${I.exp}</span><b>Étendre</b><small>Choisir une zone sur la carte, sans limite de portée</small></button>
    <button class="tile rng" data-a="go" data-v="ring"${dying?' disabled':''}><span class="tic">${I.rng}</span><b>Agrandir</b><small>Tout autour de la base, couche par couche</small></button>
    <button class="tile atk wide" data-a="go" data-v="atk"${dying||!foes.length?' disabled':''}><span class="tic">${I.atk}</span><span><b>Attaquer</b><br><small>${foes.length?foes.length+' base'+(foes.length>1?'s':'')+' ennemie'+(foes.length>1?'s':'')+' au contact':'Aucun contact ennemi'}</small></span></button>
    <button class="tile atk wide" data-a="go" data-v="auto"${dying||!foes.length?' disabled':''}><span class="tic">${I.aut}</span><span><b>Attaque automatique</b><br><small>${foes.length?'Choisir la base ennemie : les pixels avancent seuls':'Aucun contact ennemi'}</small></span></button>
    <button class="tile frt wide" data-a="go" data-v="fort"${dying?' disabled':''}><span class="tic">${I.frt}</span><span><b>Renforcer des pixels</b><br><small>Vous choisissez lesquels · deux fois plus longs à prendre</small></span></button>
    <button class="tile exp wide" data-a="go" data-v="add"${dying?' disabled':''}><span class="tic">${I.add}</span><span><b>Créer des pixels</b><br><small>Un par un, collés à votre territoire</small></span></button>
    <button class="tile trm wide" data-a="go" data-v="trim"${dying||hit?' disabled':''}><span class="tic">${I.ers}</span><span><b>Retirer des pixels</b><br><small>${hit?'Impossible tant que la base est attaquée':'Vous choisissez lesquels · sans remboursement'}</small></span></button></div>
   <div class="st"><span>Soldats <b>${f(b.t|0)}</b></span><span>Renforcés <b>${f(rnOf(G,tgt.id))}</b></span></div>
   <div class="sec"><span class="lab">Améliorations</span>${line('a',I.sw,'Attaque',ATKC,aL(b),ATK(b))}${line('d',I.sh,'Défense',DEFC,dL(b),DEF(b))}</div>
   ${foes.length?`<div class="sec"><span class="lab">Relations aux frontières</span><div class="picks">${foes.map(id=>relRow(tgt.id,id,0)).join('')}</div><small>Niveau de colère, côté gauche : vous · côté droit : l’adversaire. Purement visuel.</small></div>`:''}
   <button class="pick" data-a="peace" data-id="${tgt.id}"${dying?' disabled':''}>🕊 <b>Paix</b><small>avec une base ennemie</small></button>
   <button class="pick" data-a="link" data-id="${tgt.id}"${dying||ownIds.length<2?' disabled':''}>🔗 <b>Lien</b><small>${nl?nl+'/'+MAXLK+' lien'+(nl>1?'s':'')+' · gérer':'relier à une autre de vos bases'}</small></button>
   <button class="pick${(G.mn||{})[me]===tgt.id?' on':''}" data-a="main" data-id="${tgt.id}"${dying?' disabled':''}>👑 <b>${(G.mn||{})[me]===tgt.id?'Retirer le rang de base principale':'Désigner comme base principale'}</b></button>
   ${del}`;
 }else if(k==='pick'){
  const atk=tgt.act==='atk'||tgt.act==='auto',rg=tgt.act==='ring';
  head=`<div class="ch"><h3>${atk?'Quelle base attaque ?':rg?'Quelle base s’agrandit ?':'Quelle base s’étend ?'}<small>Sélectionnez une de vos bases</small></h3>${xb}</div>`;
  body=`${steps(atk?['Base','Cible','Force']:rg?['Base','Soldats']:['Base','Zone','Soldats'],0)}
   <p class="lead">Touchez <b>une de vos bases</b> sur la carte, ou choisissez-la ici.</p>
   <div class="picks">${ownIds.length?ownIds.map(id=>{const t=atk?touching(G,me,id).length:0;
    return pickb(id,0,'pickb',atk?(t?t+' ennemi'+(t>1?'s':'')+' au contact':'aucun contact'):rg?ringInfo(id):lvl(B[id]),atk?!t:rg&&!ringView(id).cells.length)}).join(''):'<div class="note">Vous n’avez aucune base.</div>'}</div>`;
  hint=atk?'Touchez la base qui attaque':rg?'Touchez la base qui doit s’agrandir':'Touchez la base qui doit s’étendre';
 }else if(k==='aim'){
  const b=B[tgt.id],atk=tgt.act==='atk',foes=tgt.foes=atk?touching(G,me,tgt.id):[];
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>${atk?'Attaquer':'Étendre'} depuis ${nom(b,tgt.id)}<small>${f(pxc[tgt.id]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(atk?['Base','Cible','Force']:['Base','Zone','Soldats'],1)}
   ${atk?`<p class="lead">Touchez sur la carte la <b>zone ennemie</b> à conquérir : vos pixels avanceront un par un jusqu’à ce point. Pour <b>détruire</b> une base, il faut prendre son <b>centre exact</b> : touchez son emblème.</p>
    ${foes.length?`<div class="sec"><span class="lab">Bases ennemies au contact</span><div class="picks">${foes.map(id=>`<button class="pick" data-a="foe" data-id="${id}"><i class="dot" style="background:${PAL[B[id].c].m}"></i><b>${nom(B[id],id)}</b><small>Viser le centre</small></button>`).join('')}</div></div>`:'<div class="warn">Cette base ne touche aucune base ennemie.</div>'}`
   :`<p class="lead">Touchez sur la carte <b>l’endroit où vous voulez vous étendre</b>. Aucune limite de portée : un chemin est créé pixel par pixel jusqu’à ce point, puis la zone se remplit autour de lui.</p>`}
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base ${atk?'qui attaque':'qui s’étend'}</span><div class="picks">${ownIds.map(id=>pickb(id,tgt.id===id,'src',lvl(B[id]))).join('')}</div></div>`:''}`;
  hint=atk?'Touchez la zone ennemie à attaquer':'Touchez la carte où vous voulez vous étendre';
 }else if(k==='grow'){
  const b=B[tgt.src],pl=pathLen(G,tgt.src,tgt.x,tgt.y),e_=tarif(mp),need=pl<Infinity?needG(mp,pl):0,
   err=expandErr(G,me,tgt.src,tgt.x,tgt.y,n)||(n>(b.t|0)?NOSOL:''),
   zone=pl<Infinity?Math.max(0,pxPour(mp,n)-pl):0,dist=Math.round(Math.hypot(b.x-tgt.x,b.y-tgt.y));
  tgt.pl=pl;tgt.zone=zone;
  const fix=err.startsWith('Minimum')?`<button class="lnk" data-a="setv" data-v="${need}">Utiliser ${f(need)}</button>`:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Étendre le territoire<small>depuis ${nom(b,tgt.src)}</small></h3>${xb}</div>`;
  body=`${steps(['Base','Zone','Soldats'],2)}
   <div class="kv"><div><small>Distance</small><b>${dist} cases</b></div><div><small>Chemin</small><b>${pl<Infinity?pl+' px':'—'}</b></div><div><small>Zone obtenue</small><b>≈ ${f(zone)} px</b></div></div>
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base qui s’étend</span><div class="picks">${ownIds.map(id=>{const p=pathLen(G,id,tgt.x,tgt.y);
     return pickb(id,tgt.src===id,'src',p<Infinity?'chemin '+p+' px':'bloqué',p===Infinity)}).join('')}</div></div>`:''}
   <small>Le chemin contourne les montagnes et l’eau en passant par les cols et les gués.</small>
   <small>Le territoire avance <b>un pixel à la fois</b> depuis la base jusqu’au point choisi, puis remplit la zone autour de lui (rayon ≈ ${x1(Math.sqrt(zone/Math.PI))} cases). Le prochain pixel coûte <b>${f(e_)} soldat${e_>1?'s':''}</b> (+1 tous les ${f(TPX)} pixels possédés, toutes bases confondues) ; ce qui n’est pas utilisé vous est rendu.</small>`;
  am={lab:'Soldats utilisés',min:need<=(b.t|0)?need:1,max:b.t|0};
  cta=`${err?`<div class="warn">${err}${fix}</div>`:''}<button class="go" data-a="exp"${err?' disabled':''}>Étendre avec ${f(n)} soldats</button>`;
  hint='Zone choisie · touchez ailleurs pour la déplacer';
 }else if(k==='ring'){
  const b=B[tgt.src],e_=tarif(mp),P=ringView(tgt.src),has=P.cells.length>0,mn=has?needR(mp,P):0,
   err=ringErr(G,me,tgt.src,n,P)||(n>(b.t|0)?NOSOL:''),
   px=Math.min(P.cells.length,pxPour(mp,n)),lay=layersFor(P,px);
  tgt.prev=px>0?P.cells.slice(0,px):[];                         /* aperçu sur la carte : les pixels que ce montant permet */
  const fix=err.startsWith('Minimum')?`<button class="lnk" data-a="setv" data-v="${mn}">Utiliser ${f(mn)}</button>`:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Agrandir le territoire<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px aujourd’hui</small></h3>${xb}</div>`;
  body=`${steps(['Base','Soldats'],1)}
   <div class="kv"><div><small>Couches</small><b>≈ ${x1(lay)}</b></div><div><small>Pixels gagnés</small><b>≈ ${f(px)}</b></div><div><small>1ʳᵉ couche</small><b>${has?f(mn):'—'}</b></div></div>
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base qui s’agrandit</span><div class="picks">${ownIds.map(id=>pickb(id,tgt.src===id,'src',ringInfo(id),!ringView(id).cells.length)).join('')}</div></div>`:''}
   <small>Le territoire grandit <b>tout autour</b> de la base, une <b>couche</b> (1 case d’épaisseur) après l’autre, pixel par pixel. Le prochain pixel coûte <b>${f(e_)} soldat${e_>1?'s':''}</b> (+1 tous les ${f(TPX)} pixels possédés). Une couche touche tout le pourtour : elle coûte donc ${has?'<b>'+f(P.cum[1])+' px</b> aujourd’hui':'autant de pixels que le pourtour'} et <b>plus le territoire est grand, plus chaque couche coûte cher</b> (la suivante : ${P.cum[2]?f(P.cum[2]-P.cum[1])+' px':'—'}). Les territoires voisins, les montagnes et l’eau sont contournés ; ce qui n’est pas utilisé vous est rendu.</small>`;
  am={lab:'Soldats utilisés',min:has&&mn<=(b.t|0)?mn:1,max:b.t|0};
  cta=`${err?`<div class="warn">${err}${fix}</div>`:''}<button class="go" data-a="rng"${err?' disabled':''}>Agrandir avec ${f(n)} soldats</button>`;
  hint='Agrandissement autour de la base · réglez le montant';
 }else if(k==='foe'){
  const v=B[tgt.id],ids=tgt.cand=contacts(G,me,tgt.id).filter(alive);
  if(!ids.includes(tgt.src))tgt.src=ids.length===1?ids[0]:null;
  const a=tgt.src?B[tgt.src]:null,err=!ids.length?'Aucune de vos bases ne touche cette zone : étendez-vous jusqu’à elle.':a?assaultErr(G,me,tgt.src,tgt.x,tgt.y,n)||(n>(a.t|0)?NOSOL:''):'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[v.c].m}"></i><h3>Zone ennemie<small>${nom(v,tgt.id)}</small></h3>${xb}</div>`;
  body=`${steps(['Base','Cible','Soldats'],a?2:0)}
   ${ids.length?`<div class="sec"><span class="lab">Base qui attaque</span><div class="picks">${ids.map(id=>pickb(id,tgt.src===id,'src',lvl(B[id]))).join('')}</div></div>`:''}
   ${a?vsHTML(a,v,n):''}
   <small>${isCenter(v,tgt.y*W+tgt.x)?'Vous visez le <b>centre</b> : il ne tombe que lorsque la garnison adverse est à zéro.':'Vos pixels avancent jusqu’au point visé. La base adverse se défend avec sa garnison.'}</small>`;
  am=a?{lab:'Soldats envoyés',min:10,max:a.t|0}:null;
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go atk" data-a="atk"${a&&!err?'':' disabled'}>${a?'Attaquer avec '+f(n)+' soldats':'Choisissez la base qui attaque'}</button>`;
  hint='Cible choisie · touchez ailleurs pour la déplacer';
 }else if(k==='auto'){
  const a=B[tgt.src],foes=touching(G,me,tgt.src),v=tgt.dst?B[tgt.dst]:null,
   err=v?autoErr(G,me,tgt.src,tgt.dst,n)||(n>(a.t|0)?NOSOL:''):'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[a.c].m}"></i><h3>Assaut automatique<small>depuis ${nom(a,tgt.src)} · 🪖 ${f(a.t|0)}</small></h3>${xb}</div>`;
  body=`${steps(['Base','Cible','Soldats'],v?2:1)}
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base qui attaque</span><div class="picks">${ownIds.map(id=>pickb(id,tgt.src===id,'asrc',lvl(B[id]),!touching(G,me,id).length)).join('')}</div></div>`:''}
   <div class="sec"><span class="lab">Base ennemie</span><div class="picks">${foes.map(id=>pickb(id,tgt.dst===id,'adst',pact(G,tgt.src,id)?'🕊 paix':'🪖 '+f(B[id].t|0),pact(G,tgt.src,id))).join('')}</div></div>
   ${v?vsHTML(a,v,n):''}`;
  am=v?{lab:'Soldats envoyés',min:10,max:a.t|0}:null;
  cta=v?`${err?`<div class="warn">${err}</div>`:''}<button class="go atk" data-a="autogo"${err?' disabled':''}>Attaquer avec ${f(n)} soldats</button>`:'';
  hint=v?'Cible choisie':'Touchez la base ennemie à attaquer';
 }else if(k==='fort'){
  const b=B[tgt.src],kk=tgt.sel.size,unit=tarif(mp),cost=kk*unit,have=rnOf(G,tgt.src),err=kk&&cost>(b.t|0)?NOSOL:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Renforcer des pixels<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(['Base','Pixels'],1)}
   <p class="lead">Touchez sur la carte les <b>pixels de cette base</b> (surlignés) à renforcer : ils passent en bleu clair. Retouchez un pixel choisi pour le désélectionner. Un pixel renforcé demande à l’ennemi <b>${RFX} fois plus de temps et de soldats</b>. Le <b>centre</b> ne peut pas être renforcé.</p>
   <div class="chips"><button data-a="tclr"${kk?'':' disabled'}>Tout désélectionner</button></div>
   <div class="sec"><span class="lab">Périmètre en un toucher</span><div class="chips"><button data-a="perim" data-v="contour">Tout le contour</button><button data-a="perim" data-v="front">Côté ennemi</button><button class="${tgt.brush===-1?'on':''}" data-a="brush" data-v="${tgt.brush===-1?0:-1}">◯ Cercle au choix</button></div>
    <small>${tgt.brush===-1?'Touchez la carte : le cercle autour du centre qui passe par ce point est sélectionné. Touchez plusieurs distances pour l’épaissir.':'Tout le bord du territoire, ou seulement la partie proche de l’ennemi.'}</small></div>
   <div class="kv"><div><small>Sélection</small><b>${f(kk)} px</b></div><div><small>Prix / pixel</small><b>${f(unit)}</b></div><div><small>Coût total</small><b>${f(cost)}</b></div></div>
   <small>Cette base compte déjà <b>${f(have)}</b> pixel${have>1?'s':''} renforcé${have>1?'s':''}. Renforcer un pixel coûte le même prix qu’en créer un (<b>${f(unit)} soldat${unit>1?'s':''}</b> actuellement) ; il n’est <b>pas remboursé</b> (ni si le pixel est retiré ou conquis, ni à la suppression de la base). Un pixel pris par l’ennemi perd son renforcement. Les pixels renforcés sont visibles des deux camps (petit point clair).</small>`;
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="fortgo"${kk&&!err?'':' disabled'}>${kk?'Renforcer '+f(kk)+' pixel'+(kk>1?'s':'')+' · '+f(cost)+' soldat'+(cost>1?'s':''):'Touchez des pixels de la base'}</button>`;
  hint='Touchez les pixels à renforcer · '+f(kk)+' choisi'+(kk>1?'s':'');
 }else if(k==='add'){
  const b=B[tgt.src],kk=tgt.sel.size,cost=addCost(G,me,[...tgt.sel]),err=kk&&cost>(b.t|0)?NOSOL:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Créer des pixels<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(['Base','Pixels'],1)}
   <p class="lead">Touchez une <b>case libre collée à votre territoire</b> (cases éclairées) : <b>un toucher = un pixel</b>. Vous pouvez enchaîner à partir d’un pixel déjà choisi. Retouchez-le pour l’enlever. Zoomez pour viser juste.</p>
   <div class="kv"><div><small>Pixels choisis</small><b>${f(kk)}</b></div><div><small>Prochain pixel</small><b>${f(tarif(mp))}</b></div><div><small>Total</small><b>${f(cost)}</b></div></div>
   <small>Les pixels apparaissent dès le paiement.</small>
   ${kk?'<div class="chips"><button data-a="tclr">Tout désélectionner</button></div>':''}`;
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="addgo"${kk&&!err?'':' disabled'}>${kk?'Créer '+f(kk)+' pixel'+(kk>1?'s':'')+' · '+f(cost)+' soldat'+(cost>1?'s':''):'Touchez une case éclairée'}</button>`;
  hint='Un toucher = un pixel · '+f(kk)+' choisi'+(kk>1?'s':'');
 }else if(k==='trim'){
  const b=B[tgt.src],kk=tgt.sel.size,rf=trimRefund(b,[...tgt.sel].filter(j=>G.ac[j]==='1').length),paid=paidPx(b),hit=G.att.some(q=>isA(q)&&q.t===tgt.src),err=hit?'Impossible tant que cette base est attaquée.':'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Retirer des pixels<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(['Base','Pixels'],1)}
   <p class="lead">Touchez sur la carte les <b>pixels de cette base</b> (surlignés) à retirer : ils passent en rouge. Retouchez un pixel choisi pour le désélectionner. Le <b>centre</b> de la base ne peut pas être retiré.</p>
   <div class="chips"><button data-a="tclr"${kk?'':' disabled'}>Tout désélectionner</button></div>
   <div class="kv"><div><small>Sélection</small><b>${f(kk)} px</b></div></div>
   <small>Les pixels retirés ne rendent rien.</small>`;
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="trimgo"${kk&&!err?'':' disabled'}>${kk?'Retirer '+f(kk)+' pixel'+(kk>1?'s':'')+(rf.gain?' · +'+f(rf.gain):''):'Touchez des pixels de la base'}</button>`;
  hint='Touchez les pixels à retirer · '+f(kk)+' choisi'+(kk>1?'s':'');
 }else if(k==='sol'){
  const b=B[tgt.src],t=b.t|0,hit=attaquee(G,tgt.src),libre=marge(G,tgt.src),ret=tgt.mode==='ret',rk=rang(t),
   val=Math.floor(n*SOL*(ret?RETREF:1)),mx=ret?t:Math.min(libre,Math.floor(S.bal/SOL));
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Soldats<small>${nom(b,tgt.src)}</small></h3>${xb}</div>`;
  body=`<div class="two"><button class="pick${ret?'':' on'}" data-a="smode" data-v="rec">Recruter</button><button class="pick${ret?' on':''}" data-a="smode" data-v="ret">Retirer (rend 80 %)</button></div>
   <div class="kv"><div><small>Garnison</small><b>${f(t)}</b></div><div><small>Prix / soldat</small><b>${SOL}</b></div><div><small>${ret?'Rendu':'Coût'}</small><b>${f(val)}</b></div></div>
   <small>Emblème ${rk+1}/12 : <b>${NOMS[rk]}</b>. ${rk<11?'Le suivant à <b>'+f(SEUILS[rk])+'</b> soldats.':'Le rang suprême.'}</small>
   ${hit?'<div class="warn">Base attaquée : impossible de recruter ou de retirer des soldats.</div>':''}`;
  am={lab:ret?'Soldats à retirer':'Soldats à recruter',min:1,max:mx};
  cta=ret?`<button class="dng" data-a="ret"${n>0&&n<=t&&!hit?'':' disabled'}>Retirer ${f(n)} · +${f(val)}</button>`
   :`<button class="go" data-a="rec"${n>0&&n<=mx&&!hit?'':' disabled'}>Recruter ${f(n)} · −${f(val)}</button>`;
  hint='';
 }else if(k==='give'){
  const b=B[tgt.src],ids=linksOf(G,tgt.src).filter(alive);if(!ids.includes(tgt.dst))tgt.dst=ids[0]||null;
  const t=b.t|0,mx=Math.floor(t*DONMAX),w=attente(b),v=tgt.dst?B[tgt.dst]:null;
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Donner des soldats<small>depuis ${nom(b,tgt.src)} · 🪖 ${f(t)}</small></h3>${xb}</div>`;
  body=`<div class="sec"><span class="lab">Base qui reçoit</span><div class="picks">${ids.map(id=>pickb(id,tgt.dst===id,'gdst',lvl(B[id]))).join('')}</div></div>
   <div class="kv"><div><small>Maximum (50 %)</small><b>${f(mx)}</b></div><div><small>Don</small><b>${f(Math.min(n,mx))}</b></div><div><small>Il restera</small><b>${f(t-Math.min(n,mx))}</b></div></div>
   <small>Après un don, cette base doit attendre 5 min avant de redonner.</small>`;
  am=v&&!w?{lab:'Soldats donnés',min:1,max:mx}:null;
  cta=!v?'<div class="warn">Aucune base reliée : créez d’abord un lien.</div>':w?`<div class="warn">⏳ Cette base a déjà donné : encore ${mmss(w)}.</div>`
   :`<button class="go" data-a="givego"${n>=1&&n<=mx?'':' disabled'}>Donner ${f(n)} soldats à ${nom(v,tgt.dst)}</button>`;
  hint='';
 }else if(k==='rel'){
  const A=B[tgt.a],V=B[tgt.b],mine_=RL(tgt.a,tgt.b),their=RL(tgt.b,tgt.a);
  head=`<div class="ch"><i class="dot" style="background:${PAL[V.c].m}"></i><h3>Relation avec ${nom(V,tgt.b)}<small>depuis ${nom(A,tgt.a)}</small></h3>${xb}</div>`;
  body=`<p class="lead">La frontière entre ces deux bases est coupée en deux moitiés : <b>la vôtre</b> montre votre colère, <b>la sienne</b> celle de l’adversaire. Ces niveaux sont <b>purement indicatifs</b> : ils ne modifient ni les combats, ni les prix, et ne déclenchent aucune attaque.</p>
   <div class="sec"><span class="lab">Votre colère envers ${nom(V,tgt.b)}</span><div class="picks">${ANG.map((q,i)=>`<button class="pick${i===mine_?' on':''}" data-a="relset" data-v="${i}"><i class="dot" style="background:${q.c}"></i><b>${q.n}</b><small>${q.t}</small></button>`).join('')}</div></div>
   <div class="sec"><span class="lab">Colère de l’adversaire envers ${nom(A,tgt.a)}</span>
    <div class="note" style="display:flex;gap:9px;align-items:center"><i class="dot" style="background:${ANG[their].c}"></i><b>${ANG[their].n}</b><small style="margin-left:auto">${ANG[their].t}</small></div>
    <div class="pips">${ANG.map((q,i)=>`<i style="background:${i<=their?q.c:''}"></i>`).join('')}</div>
    <small>Seul l’adversaire règle sa moitié.</small></div>`;
  hint='';
 }else if(k==='link'){
  const a=tgt.a?B[tgt.a]:null,v=tgt.b?B[tgt.b]:null,ok2=!!(a&&v&&tgt.a!==tgt.b),lk=ok2&&!!(G.lk||{})[pk(tgt.a,tgt.b)],lpart=ok2?linkParts(G,tgt.a,tgt.b):[0,0],cost=ok2?linkCost(G,tgt.a,tgt.b):0,
   la=ok2?linksOf(G,tgt.a).length:0,lb=ok2?linksOf(G,tgt.b).length:0,
   bz=ok2&&!lk&&(la>=MAXLK||lb>=MAXLK),
   err=!ok2?'':bz?(la>=MAXLK?nom(a,tgt.a):nom(v,tgt.b))+' a déjà '+MAXLK+' liens (maximum) : rompez-en un d’abord.':cost>(a.t|0)?NOSOL:'',
   inf=(id,o2)=>{const n=linksOf(G,id).length;return o2&&(G.lk||{})[pk(o2,id)]?'🔗 déjà reliées':'🔗 '+n+'/'+MAXLK+' · '+lvl(B[id])};
  head=`<div class="ch"><h3>Relier deux de vos bases<small>Un lien protège vos bases l’une par l’autre</small></h3>${xb}</div>`;
  body=`<p class="lead">Reliez <b>deux de vos bases</b> : un trait violet les unit sur la carte. Si l’une <b>tombe</b> (son centre est pris), chaque base qui lui était reliée reçoit <b>le quart</b> des pixels que la base tombée tenait encore (hors pixels nuls), et ils s’ajoutent à sa valeur. Chaque base peut avoir jusqu’à <b>${MAXLK} liens</b>, pas un de plus. Le prix dépend de <b>l’argent investi</b> et du <b>nombre de pixels</b> de chacune des deux bases.</p>
   <div class="sec"><span class="lab">Première base</span><div class="picks">${ownIds.length?ownIds.map(id=>pickb(id,tgt.a===id,'lsrc',inf(id,tgt.b),id===tgt.b)).join(''):'<div class="note">Vous n’avez aucune base.</div>'}</div></div>
   <div class="sec"><span class="lab">Deuxième base</span><div class="picks">${ownIds.map(id=>pickb(id,tgt.b===id,'ldst',inf(id,tgt.a),id===tgt.a)).join('')}</div></div>
   ${ok2?`<div class="note">Coût : <b>${f(cost)}</b> soldats, pris sur la première base.</div>`:''}`;
  cta=ok2?(lk?`<div class="note">🔗 Ces deux bases sont reliées.</div><div class="two"><button data-a="give" data-src="${tgt.a}" data-id="${tgt.b}">🎁 ${tgt.a.toUpperCase()} donne à ${tgt.b.toUpperCase()}</button><button data-a="give" data-src="${tgt.b}" data-id="${tgt.a}">🎁 ${tgt.b.toUpperCase()} donne à ${tgt.a.toUpperCase()}</button></div><button class="dng" data-a="lz0">Rompre le lien (sans remboursement)</button>`
   :`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="lz1"${err?' disabled':''}>Relier · ${f(cost)} soldats</button>`):'';
  hint=!a?'Touchez une de vos bases':!v?'Touchez la seconde base':'';
 }else if(k==='peace'){
  const a=tgt.a?B[tgt.a]:null,v=tgt.b?B[tgt.b]:null,p=a&&v?PC(tgt.a,tgt.b):null,foeIds=Object.keys(B).filter(id=>B[id].o!==me&&!B[id].dm).sort(),
   inf=(x,y)=>{const q=PC(x,y);return q?(q.ok?(q.fin?'⏳ Rupture en cours':'🕊 Paix active'):q.f===x?'Proposition envoyée':'Proposition reçue'):'Aucun accord'};
  head=`<div class="ch"><h3>Paix entre deux bases<small>Choisissez une de vos bases et une base ennemie</small></h3>${xb}</div>`;
  body=`<p class="lead">Une paix lie <b>une de vos bases</b> à <b>une base ennemie</b> : tant qu’elle dure, ces deux bases ne peuvent plus s’attaquer. Vos autres bases ne sont pas concernées.</p>
   <div class="sec"><span class="lab">Votre base</span><div class="picks">${ownIds.length?ownIds.map(id=>pickb(id,tgt.a===id,'psrc',v?inf(id,tgt.b):lvl(B[id]))).join(''):'<div class="note">Vous n’avez aucune base.</div>'}</div></div>
   <div class="sec"><span class="lab">Base ennemie</span><div class="picks">${foeIds.length?foeIds.map(id=>pickb(id,tgt.b===id,'pdst',a?inf(tgt.a,id):'')).join(''):'<div class="note">Aucune base ennemie sur la carte.</div>'}</div></div>`;
  cta=a&&v?(p?(p.ok?(p.fin?`<div class="warn">⏳ Rupture annoncée : la paix prend fin dans <b>${Math.ceil(p.fin*TICK/1000)} s</b>.</div>`:`<div class="note">🕊 Paix en vigueur : ${nom(a,tgt.a)} et ${nom(v,tgt.b)} ne peuvent plus s’attaquer.</div><button class="dng" data-a="pz0">Rompre la paix (effet dans ${BRKS} s)</button>`)
   :p.f===tgt.a?`<div class="note">Proposition envoyée : en attente de la réponse de l’adversaire.</div><button data-a="pz0">Retirer la proposition</button>`
   :`<div class="note">${nom(v,tgt.b)} vous propose la paix.</div><div class="two"><button class="go" data-a="pz2">Accepter la paix</button><button data-a="pz0">Refuser</button></div>`)
   :`<button class="go" data-a="pz1">Proposer la paix</button>`):'';
  hint=!a?'Touchez une de vos bases':!v?'Touchez une base ennemie':'';
 }else if(k==='bpick'||k==='new'){
  const placed=k==='new',fb={i:Math.max(n*SOL,MIN)},dn=dcells({x:60,y:60,i:fb.i}).length,err=placed?(buildErr(G,me,tgt.x,tgt.y,n)||(n*SOL>S.bal?'Solde insuffisant.':'')):'';
  if(placed)tgt.err=err;
  head=`<div class="ch"><i class="dot" style="background:${PAL[m].m}"></i><h3>Construire une base<small>${NOMS[rang(n)]}</small></h3>${xb}</div>`;
  body=`${steps(['Lieu','Soldats'],placed?1:0)}
   ${placed?'':'<p class="lead">Touchez la carte à l’endroit où vous voulez <b>poser votre base</b>.</p>'}
   <div class="kv"><div><small>Soldats</small><b>${f(n)}</b></div><div><small>Prix / soldat</small><b>${SOL}</b></div><div><small>Coût</small><b>${f(n*SOL)}</b></div></div>
   <small>La base est fondée avec sa garnison. Son <b>centre</b> ne tombe que si tous ses soldats sont éliminés.</small>`;
  am={lab:'Soldats de départ',min:TMIN,max:Math.min(CAP,Math.floor(S.bal/SOL))};
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="build"${placed&&!err?'':' disabled'}>${placed?'Recruter '+f(n)+' soldats et construire · '+f(n*SOL):'Choisissez un emplacement'}</button>`;
  hint=placed?'Touchez ailleurs pour déplacer la base':'Touchez la carte pour placer votre base';
 }else{
  const has=ownIds.length>0,rels=[],pcs=[],lks=Object.keys(G.lk||{}).map(kk=>kk.split('-')).filter(p=>B[p[0]]&&B[p[1]]&&B[p[0]].o===me);
  for(const kk in G.pc||{}){const[x_,y_]=kk.split('-'),p_=G.pc[kk],X_=B[x_],Y_=B[y_];if(!X_||!Y_)continue;
   const mi=X_.o===me?x_:y_,en=mi===x_?y_:x_;if(B[mi].o!==me)continue;pcs.push([mi,en,p_.ok?0:p_.f===mi?1:2,p_.fin])}
  pcs.sort((p,q)=>q[2]-p[2]);
  for(const id of ownIds)for(const fid of touching(G,me,id))rels.push([id,fid]);
  head=`<div class="ch"><h3>Que voulez-vous faire ?<small>Choisissez une action, puis touchez la carte</small></h3></div>`;
  body=`<div class="tiles">
    <button class="tile exp" data-a="start" data-v="grow"${has?'':' disabled'}><span class="tic">${I.exp}</span><b>Étendre</b><small>Vers un point précis, où vous voulez</small></button>
    <button class="tile rng" data-a="start" data-v="ring"${has?'':' disabled'}><span class="tic">${I.rng}</span><b>Agrandir</b><small>Tout autour d’une base</small></button>
    <button class="tile atk wide" data-a="start" data-v="atk"${has?'':' disabled'}><span class="tic">${I.atk}</span><span><b>Attaquer</b><br><small>Prendre des pixels à l’adversaire</small></span></button>
    <button class="tile atk wide" data-a="start" data-v="auto"${has?'':' disabled'}><span class="tic">${I.aut}</span><span><b>Attaque automatique</b><br><small>Choisir la base ennemie : vos pixels avancent seuls</small></span></button>
    <button class="tile bld" data-a="bpick"><span class="tic">${I.bld}</span><span><b>Construire une base</b><br><small>Dès ${TMIN} soldats · vous choisissez l’emplacement</small></span></button>
    <button class="tile rng wide" data-a="peace"${has?'':' disabled'}><span class="tic">🕊</span><span><b>Paix</b><br><small>Proposer ou conclure un accord avec une base ennemie</small></span></button>
    <button class="tile exp wide" data-a="link"${ownIds.length>1?'':' disabled'}><span class="tic">🔗</span><span><b>Relier deux bases</b><br><small>Jusqu’à ${MAXLK} liens par base · si l’une tombe, l’autre reçoit ¼ de son territoire</small></span></button>
     <button class="tile frt wide" data-a="nuls"><span class="tic">◩</span><span><b>${showNul?'Masquer':'Voir'} mes pixels nuls</b><br><small>${f(ownIds.reduce((t,id)=>t+nlOf(G,id),0))} px sans valeur · en jaune-vert sur la carte</small></span></button></div>
   ${has?`<div class="sec"><span class="lab">Mes bases · touchez-en une pour la gérer</span><div class="picks">${ownIds.map(id=>pickb(id,0,'sel',((G.mn||{})[me]===id?'👑 ':'')+f(pxc[id]|0)+' px · '+lvl(B[id]))).join('')}</div></div>`
    :'<div class="note">Vous n’avez pas encore de base : construisez-en une pour commencer.</div>'}
   ${lks.length?`<div class="sec"><span class="lab">Liens entre vos bases</span><div class="picks">${lks.map(([a_,b_])=>`<button class="pick" data-a="lpair" data-src="${a_}" data-id="${b_}">🔗 <b>${nom(B[a_],a_)} ↔ ${nom(B[b_],b_)}</b><small>Lien actif</small></button>`).join('')}</div></div>`:''}
   ${pcs.length?`<div class="sec"><span class="lab">Accords de paix</span><div class="picks">${pcs.map(([a_,b_,s_,fin_])=>`<button class="pick" data-a="ppair" data-src="${a_}" data-id="${b_}"><i class="dot" style="background:${PAL[B[b_].c].m}"></i><b>${nom(B[a_],a_)} ↔ ${nom(B[b_],b_)}</b><small>${s_===0?(fin_?'⏳ Rupture dans '+Math.ceil(fin_*TICK/1000)+' s':'🕊 Paix active'):s_===1?'Proposition envoyée':'Proposition reçue'}</small></button>`).join('')}</div></div>`:''}
   ${rels.length?`<div class="sec"><span class="lab">Relations aux frontières · niveaux de colère</span><div class="picks">${rels.map(([a_,b_])=>relRow(a_,b_,1)).join('')}</div></div>`:''}
   ${isOwner()?`<div class="sec"><span class="lab">Propriétaire</span>${rsAsk
    ?`<div class="warn">Réinitialiser toute la partie ? Les bases et les ordres <b>des deux joueurs</b> seront supprimés et la carte repartira vierge. La valeur de chaque base et la force des ordres en cours sont rendues à leur propriétaire.</div>
     <div class="two"><button class="dng" data-a="rs2">Oui, tout réinitialiser</button><button data-a="rs0">Annuler</button></div>`
    :`<button class="dng" data-a="rs1">${I.bin} Réinitialiser la partie</button><small>Réservé au propriétaire : votre frère ne voit pas ce bouton.</small>`}</div>`:''}
   <div class="lg"><span><i style="background:#9aa6c4"></i>Terrain libre</span><span><i style="background:${PAL[m].m}"></i>Vous</span><span><i style="background:${PAL[e].m}"></i>Adversaire</span><span><i style="background:${GOLD}"></i>Limite entre vos bases</span><span><i style="background:${LKCOL}"></i>Lien entre vos bases</span><span>👑 Base principale</span></div>
   <button class="lnk" data-a="help" style="text-align:left;padding:0">📖 Comment jouer : toutes les règles</button>`;
 }
 cta=G.att.filter(q=>q.o===me&&isA(q)).map(q=>`<button class="dng" data-a="rc" data-u="${q.u}">✋ Arrêter l’attaque sur ${B[q.t]?nom(B[q.t],q.t):'la cible'}</button>`).join('')+cta;
 put(card,head+body);put(ctaEl,cta);
 $('#amrow').hidden=!am;if(am){$('#amlab').textContent=am.lab;
  const mx=Math.max(0,Math.floor(am.max)),mi=Math.min(am.min,mx),sl=$('#sl');sl.min=mi;sl.max=mx;sl.value=Math.max(mi,Math.min(mx,n));sl.disabled=mx<=mi;
  $('#smax').textContent=K(mx);$('#smin').textContent=K(mi);$('#spc').textContent=mx?Math.round(Math.min(n,mx)*100/mx)+' % du maximum ('+f(mx)+')':'Aucun soldat disponible'}
 const brsh=k==='trim'||k==='fort';$('#brow').hidden=!brsh;
 if(brsh){const r=tgt.brush|0;$('#br').value=Math.max(0,BR.indexOf(r));$('#brtxt').textContent=r<0?'Mode cercle actif':brushCells(50,50,r).length+' px par toucher'}
 const hb=$('#hint');hb.hidden=!hint;if(hint)$('#ht').textContent=hint;
}

async function act(n,fn,ok){
 if(busy||!ready())return msg(ready()?'Patientez…':'Connectez-vous pour jouer.','err');
 if(!(n<=S.bal))return msg('Solde insuffisant.','err');
 busy=1;msg('');if(n)pay(n);
 const r=await tx(fn).catch(fail);
 if(!r){if(n)pay(-n)}else if(ok)ok();
 busy=0;hud();
}

const spend=(sid,n,fn,ok)=>act(0,d=>{const b=d.b[sid];if(!b||b.o!==ME_()||(b.t|0)<n){msg(NOSOL,'err');return false}if(fn(d)===false)return false;b.t-=n},ok);
const dispo=()=>{const b=tgt&&G.b[tgt.src||tgt.id];return b?b.t|0:Math.floor(S.bal/SOL)};
/* montant proposé quand on choisit une zone : le chemin + une zone de 16 pixels (modeste, ajustable) */
const defGrow=(s,x,y)=>{const b=G.b[s],pl=pathLen(G,s,x,y);if(!b||pl===Infinity)return;
 const mp=possede(G.b,G.g,b.o);let v=coutPx(mp,pl+16);if(v>(b.t|0)&&(b.t|0)>=needG(mp,pl))v=b.t|0;$('#am').value=v};

/* montant proposé pour un agrandissement : deux couches (ou ce que permet le solde, s’il couvre au moins une couche) */
const defRing=s=>{const b=G.b[s],P=ringView(s);if(!b||!P.cells.length)return;
 const mp=possede(G.b,G.g,b.o);let v=coutPx(mp,P.cum[Math.min(2,P.cum.length-1)]);if(v>(b.t|0)&&(b.t|0)>=needR(mp,P))v=b.t|0;$('#am').value=v};

/* assaut automatique : montant proposé = environ 30 pixels conquis (ou ce que permet le solde, s’il couvre au moins le minimum) */
const defAuto=s=>{const a=G.b[s];if(a)$('#am').value=Math.max(10,Math.floor((a.t|0)/2))};

/* ouvre l’assaut automatique depuis la base s ; la cible t est choisie d’office s’il n’y a qu’une seule base ennemie au contact */
const openAuto=(s,t)=>{const foes=touching(G,ME_(),s);if(!t&&foes.length===1)t=foes[0];tgt={k:'auto',src:s,dst:t||null};if(t)defAuto(s,t)};

/* ───── Zoom (uniquement la carte) ─────
   ZM : facteur de zoom (1 = carte entière) et point de la carte (cx,cy) placé au centre de l’écran.
   Molette, pincement à deux doigts ou boutons + / − ; on glisse pour déplacer la vue. Le menu n’est jamais zoomé. */
const ZMAX=12,
clampView=()=>{const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 const s=Math.min(w/W,h/H)*ZM.z,hx=w/2/s,hy=h/2/s;
 ZM.cx=W*s<=w+.5?W/2:Math.max(hx,Math.min(W-hx,ZM.cx));
 ZM.cy=H*s<=h+.5?H/2:Math.max(hy,Math.min(H-hy,ZM.cy))},
/* zoomer d’un facteur f en gardant fixe le point de la carte situé sous (px,py) */
zoomAt=(px,py,f)=>{const w=cv.clientWidth,h=cv.clientHeight,s0=Math.min(w/W,h/H);if(!s0)return;
 const s=s0*ZM.z,mx=ZM.cx+(px-w/2)/s,my=ZM.cy+(py-h/2)/s,z=Math.max(1,Math.min(ZMAX,ZM.z*f)),s2=s0*z;
 ZM.z=z;ZM.cx=mx-(px-w/2)/s2;ZM.cy=my-(py-h/2)/s2;clampView();dirty=1},
panBy=(dx,dy)=>{const s=Math.min(cv.clientWidth/W,cv.clientHeight/H)*ZM.z;ZM.cx-=dx/s;ZM.cy-=dy/s;clampView();dirty=1},
ptrs=new Map(),rel_=ev=>{const r=cv.getBoundingClientRect();return{x:ev.clientX-r.left,y:ev.clientY-r.top}};
let pinch=0;
cv.addEventListener('wheel',ev=>{ev.preventDefault();const p=rel_(ev);zoomAt(p.x,p.y,Math.exp(-ev.deltaY*(ev.deltaMode===1?.05:.0015)))},{passive:false});
cv.addEventListener('pointerdown',ev=>{if(ev.pointerType==='mouse'&&ev.button!==0)return;
 const p=rel_(ev);ptrs.set(ev.pointerId,{x:p.x,y:p.y,sx:p.x,sy:p.y,pan:0});dragged=false;
 if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y)||1}});
cv.addEventListener('pointermove',ev=>{const q=ptrs.get(ev.pointerId);if(!q)return;const p=rel_(ev);
 if(ptrs.size>=2){   /* pincement : zoom autour du milieu des deux doigts, puis déplacement de ce milieu */
  const[a,b]=[...ptrs.values()],ox0=(a.x+b.x)/2,oy0=(a.y+b.y)/2;q.x=p.x;q.y=p.y;
  const d=Math.hypot(a.x-b.x,a.y-b.y)||1,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  zoomAt(ox0,oy0,d/pinch);panBy(mx-ox0,my-oy0);pinch=d;dragged=true;return}
 if(ZM.z>1){   /* un doigt (ou la souris) : on déplace la vue une fois le seuil franchi, pour qu’un simple toucher reste un toucher */
  if(!q.pan&&Math.hypot(p.x-q.sx,p.y-q.sy)>6){q.pan=1;try{cv.setPointerCapture(ev.pointerId)}catch(e){}}
  if(q.pan){panBy(p.x-q.x,p.y-q.y);dragged=true}}
 q.x=p.x;q.y=p.y});
const upPtr=ev=>{ptrs.delete(ev.pointerId);pinch=0;if(ptrs.size===1){const q=[...ptrs.values()][0];q.pan=0;q.sx=q.x;q.sy=q.y}};
cv.addEventListener('pointerup',upPtr);cv.addEventListener('pointercancel',upPtr);
$('.zc').onclick=ev=>{const b=ev.target.closest('[data-z]');if(!b)return;const z=b.dataset.z;
 if(z==='0'){ZM.z=1;ZM.cx=W/2;ZM.cy=H/2;dirty=1}else zoomAt(cv.clientWidth/2,cv.clientHeight/2,z==='1'?1.5:1/1.5)};

/* ───── Toucher la carte ─────
   Le terrain libre ne propose plus de poser une base : tout passe par le menu (Étendre, Attaquer, Construire). */
/* retrait de pixels : un toucher ajoute (ou retire) à la sélection les pixels de la base sous le pinceau ; le centre est protégé */
function trimTap(x,y){
 const id=tgt.src,b=G.b[id];if(!b)return;
 const j=y*W+x;
 if(G.g[j]!==id)return msg('Touchez un pixel de la base choisie (elle est surlignée).');
 if(isCenter(b,j))return msg('Le centre de la base ne peut pas être retiré.','err');
 if(G.cu[j]!=='0')return msg('Cette zone est coupée de sa base : elle ne se retire pas (raccordez-la, sinon elle disparaît d’elle-même).','err');
 const cells=brushCells(x,y,tgt.brush|0).filter(q=>G.g[q]===id&&!isCenter(b,q)&&G.cu[q]==='0'),on=tgt.sel.has(j);
 for(const q of cells){if(on)tgt.sel.delete(q);else tgt.sel.add(q)}
 hud()}
/* renforcement : un toucher ajoute (ou retire) à la sélection les pixels de la base sous le pinceau ; le centre et les pixels déjà renforcés sont ignorés */
function fortTap(x,y){
 const id=tgt.src,b=G.b[id];if(!b)return;
 const j=y*W+x;
 if(tgt.brush===-1){   /* cercle au choix : il passe par le point touché ; le retoucher le désélectionne */
  const L=perim(id,'cercle',Math.round(Math.hypot(x-b.x,y-b.y)));
  if(!L.length)return msg('Aucun pixel à renforcer à cette distance du centre.');
  const on=L.every(q=>tgt.sel.has(q));for(const q of L){if(on)tgt.sel.delete(q);else tgt.sel.add(q)}
  return hud()}
 if(G.g[j]!==id)return msg('Touchez un pixel de la base choisie (elle est surlignée).');
 if(isCenter(b,j))return msg('Le centre de la base ne peut pas être renforcé : il est déjà le plus résistant.','err');
 const cells=brushCells(x,y,tgt.brush|0).filter(q=>G.g[q]===id&&!isCenter(b,q)&&G.rn[q]!=='1'),on=tgt.sel.has(j);
 if(!cells.length)return msg('Ce pixel est déjà renforcé.');
 for(const q of cells){if(on)tgt.sel.delete(q);else tgt.sel.add(q)}
 hud()}
function addTap(x,y){
 const j=y*W+x,id=tgt.src;
 if(tgt.sel.has(j)){tgt.sel.delete(j);return hud()}   // hud retire aussi les pixels qui ne sont plus reliés
 if(TR[j])return msg(TR[j]===1?'⛰ Montagne infranchissable.':'≈ Eau infranchissable.','err');
 if(G.g[j]!=='.')return msg('Touchez une case libre collée à votre territoire.');
 if(!nb(j).some(m=>G.g[m]===id||tgt.sel.has(m)))return msg('Ce pixel doit toucher votre territoire par un côté.','err');
 tgt.sel.add(j);hud()}
cv.onclick=ev=>{
 if(dragged){dragged=false;return}   /* la fin d’un glissement n’est pas un toucher */
 const r=cv.getBoundingClientRect(),px=ev.clientX-r.left,py=ev.clientY-r.top,{s,ox,oy,u}=geo,me=ME_(),B=G.b;
 const x=Math.floor((px-ox)/s),y=Math.floor((py-oy)/s),k=tgt?tgt.k:'',inMap=x>=0&&y>=0&&x<W&&y<H;
 let hit=null,hd=Infinity;
 for(const id in B){const b=B[id],d=Math.hypot(ox+(b.x+.5)*s-px,oy+(b.y+.5)*s-py);if(d<hd&&d<=Math.max(12,RAY[rang(b.t)]*1.2*u)){hd=d;hit=id}}
 /* pastille de relation sur une frontière : seulement au repos ou sur une base (sinon le toucher vise une zone) */
 if(!tgt||tgt.k==='own'||tgt.k==='rel'){let bh=null,bdist=Math.max(13,12*u);
  for(const q of BD){const dd=Math.hypot(ox+q.x*s-px,oy+q.y*s-py);if(dd<=bdist){bdist=dd;bh=q}}
  if(bh&&(!hit||bdist<hd)){tgt={k:'rel',a:bh.m,b:bh.e};return hud()}}   /* la pastille passe avant une base seulement si on la touche de plus près */
 /* pastille au milieu d’un trait de paix : ouvre l’accord entre les deux bases */
 if(!tgt||['own','rel','peace'].includes(tgt.k)){let ph=null,pd=Math.max(13,12*u);
  for(const q of PB){const dd=Math.hypot(q.x-px,q.y-py);if(dd<=pd){pd=dd;ph=q}}
  if(ph&&(!hit||pd<hd)){tgt={k:'peace',a:ph.m,b:ph.e};return hud()}}
 /* pastille au milieu d’un lien : ouvre le lien entre les deux bases */
 if(!tgt||['own','rel','peace','link'].includes(tgt.k)){let lh=null,ld_=Math.max(13,12*u);
  for(const q of LB){const dd=Math.hypot(q.x-px,q.y-py);if(dd<=ld_){ld_=dd;lh=q}}
  if(lh&&(!hit||ld_<hd)){tgt={k:'link',a:lh.a,b:lh.b};return hud()}}
 /* retrait de pixels : le pixel exact sous le doigt (avec son pinceau), jamais l’emblème le plus proche */
 if(k==='trim'){if(!inMap)return;return trimTap(x,y)}
 if(k==='fort'){if(!inMap)return;return fortTap(x,y)}
 if(k==='add'){if(!inMap)return;return addTap(x,y)}
 if(!hit&&!inMap)return;
 const cid=hit||G.g[y*W+x],base=B[cid]||null,X=hit?base.x:x,Y=hit?base.y:y,kind=!base?'free':base.o===me?'own':'foe';

 /* lien : on touche deux de ses bases */
 if(k==='link'){
  if(kind!=='own')return msg('Touchez deux de vos bases.');
  if(base.dm)return msg('Cette base est en cours de démantèlement.','err');
  if(cid===tgt.a||cid===tgt.b)return;
  if(!tgt.a)tgt.a=cid;else tgt.b=cid;
  return hud()}

 /* paix : on touche une de ses bases, puis une base ennemie */
 if(k==='peace'){
  if(!base)return msg('Touchez une de vos bases, puis une base ennemie.');
  if(base.dm)return msg('Cette base est en cours de démantèlement.','err');
  if(kind==='own')tgt.a=cid;else tgt.b=cid;
  return hud()}

 /* placer une base : n’importe quel point de la carte */
 /* assaut automatique : on touche une de ses bases, puis la base ennemie à attaquer */
 if(k==='auto'){
  if(!base)return msg('Touchez une de vos bases, puis la base ennemie à attaquer.');
  if(base.dm)return msg('Cette base est en cours de démantèlement.','err');
  if(kind==='own'){
   if(cid===tgt.src)return;
   if(!touching(G,me,cid).length)return msg('Cette base ne touche aucune base ennemie.','err');
   openAuto(cid,tgt.dst&&touching(G,me,cid).includes(tgt.dst)?tgt.dst:null);return hud()}
  if(touching(G,me,tgt.src).includes(cid)){if(tgt.dst!==cid){tgt.dst=cid;defAuto(tgt.src,cid)}return hud()}
  const cs=contacts(G,me,cid);   /* la base touchée n’est pas au contact de la base choisie : on prend l’une de celles qui la touchent */
  if(!cs.length)return msg('Aucune de vos bases ne touche cette base : étendez-vous jusqu’à elle.','err');
  openAuto(cs[0],cid);return hud()}
 if(k==='give'){if(kind==='own'&&linksOf(G,tgt.src).includes(cid)){tgt.dst=cid;return hud()}return msg('Touchez une base reliée à celle qui donne.')}
 if(k==='bpick'||k==='new'){tgt={k:'new',x:X,y:Y};return hud()}

 if(kind==='own'){
  if(base.dm&&(k==='pick'||k==='aim'||k==='ring'))return msg('Cette base est en cours de démantèlement.','err');
  if(k==='pick'){if(tgt.act==='ring'){tgt={k:'ring',src:cid};defRing(cid)}else if(tgt.act==='auto'){if(!touching(G,me,cid).length)return msg('Cette base ne touche aucune base ennemie.','err');openAuto(cid)}else tgt={k:'aim',act:tgt.act,id:cid}}
  else if(k==='aim'&&cid!==tgt.id)tgt={k:'aim',act:tgt.act,id:cid};          /* changer de base source */
  else if(k==='grow'&&cid!==tgt.src)tgt={k:'grow',src:cid,x:tgt.x,y:tgt.y};
  else if(k==='ring'&&cid!==tgt.src){tgt={k:'ring',src:cid};defRing(cid)}
  else if(k==='aim'||k==='grow')return msg(tgt.act==='atk'?'Touchez une zone ennemie à attaquer.':'Touchez une zone grise libre pour vous étendre.','err');
  else tgt={k:'own',id:cid};
 }else if(kind==='foe'){
  if(k==='aim'&&tgt.act==='atk')tgt={k:'foe',id:cid,x:X,y:Y,src:tgt.id};
  else if(k==='aim'||k==='grow')return msg('Zone ennemie : touchez une zone grise libre pour vous étendre.','err');
  else if(k==='pick')return msg('Choisissez d’abord une de vos bases.','err');
  else tgt={k:'foe',id:cid,x:X,y:Y,src:k==='own'?tgt.id:k==='foe'?tgt.src:null};
  if(tgt.k==='foe'&&k!=='foe'){const v=B[cid];$('#am').value=Math.max(amt(),minF(v,Y*W+X,null,B[tgt.src]))}
 }else{
  const tr=TR[y*W+x];
  if(tr&&(k==='grow'||(k==='aim'&&tgt.act==='grow')))return msg(tr===1?'⛰ Montagne infranchissable : contournez-la ou passez par un col.':'≈ Eau infranchissable : contournez-la ou passez par un gué.','err');
  if(tr&&(!k||k==='own'))return msg(tr===1?'⛰ Montagne : infranchissable, pour vous comme pour l’adversaire.':'≈ Eau : infranchissable, sauf aux gués.');
  if(k==='aim'&&tgt.act==='grow'){const src=tgt.id;tgt={k:'grow',src,x,y};defGrow(src,x,y)}   /* première zone choisie */
  else if(k==='grow'){tgt.x=x;tgt.y=y}                                                     /* zone déplacée */
  else if(k==='aim')return msg('Touchez une zone ennemie à attaquer.','err');
  else if(k==='pick')return msg('Choisissez d’abord une de vos bases.','err');
  else if(k==='foe')tgt=null;
  else if(k==='ring')return msg('L’agrandissement touche tout le pourtour de la base : réglez simplement le montant.');
  else return msg('Pour étendre ou construire, choisissez d’abord une action dans le menu.');
 }
 hud();
};
cv.onmousemove=ev=>{const r=cv.getBoundingClientRect(),{s,ox,oy}=geo,x=Math.floor((ev.clientX-r.left-ox)/s),y=Math.floor((ev.clientY-r.top-oy)/s);
 hv=x>=0&&y>=0&&x<W&&y<H?{x,y}:null;if(tgt&&['aim','grow','bpick','new','trim','fort','add'].includes(tgt.k))dirty=1};
cv.onmouseleave=()=>{hv=null;dirty=1};

/* ───── Boutons du menu ───── */
const onAct=ev=>{
 const el=ev.target.closest('[data-a]');if(!el||el.disabled)return;
 const a=el.dataset.a,v=el.dataset.v,id=el.dataset.id,me=ME_(),m=mine();
 if(a==='x'){tgt=null;return hud()}
 if(a==='help')return showHelp(1);
 if(a==='nuls'){showNul=showNul?0:1;dirty=1;return hud()}
 if(a==='rs1'||a==='rs0'){if(!isOwner())return;rsAsk=a==='rs1'?1:0;return hud()}
 if(a==='rs2'){rsAsk=0;
  if(!isOwner()){hud();return msg('Seul le propriétaire peut réinitialiser la partie.','err')}
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  preset('Partie réinitialisée · ');
  return tx(d=>{const er=resetGame(d,isOwner());if(er){pre='';msg(er,'err');return false}})
   .then(r=>{if(r){tgt=null;msg('Partie réinitialisée : carte vierge, bases remboursées.','ok');hud()}else pre=''}).catch(e=>{pre='';return fail(e)})}
 if(a==='setv'){$('#am').value=v==='max'?dispo():v;return hud()}
 if(a==='rc'){const u=el.dataset.u;
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  return tx(d=>{const i=d.att.findIndex(q=>q.u===u&&q.o===me);if(i<0)return false;const q=d.att.splice(i,1)[0];rendre(d,q.s,me,q.f)})
   .then(r=>{if(r)msg('Ordre rappelé : les soldats restants rentrent à la base.','ok')}).catch(fail)}
 if(a==='sel'){tgt={k:'own',id};return hud()}
 if(a==='rel'){const src=el.dataset.src||(tgt&&tgt.k==='own'?tgt.id:null);if(!src||!id)return;tgt={k:'rel',a:src,b:id};return hud()}
 if(a==='start'){tgt={k:'pick',act:v};return hud()}
 if(a==='peace'){tgt={k:'peace',a:id||null,b:null};return hud()}
 if(a==='ppair'){tgt={k:'peace',a:el.dataset.src,b:id};return hud()}
 if(a==='link'){tgt={k:'link',a:id||null,b:null};return hud()}
 if(a==='lpair'){tgt={k:'link',a:el.dataset.src,b:id};return hud()}
 if(a==='main'){if(!ready())return msg('Connectez-vous pour jouer.','err');const was=(G.mn||{})[me]===id;
  return tx(d=>{const er=setMain(d,me,id);if(er){msg(er,'err');return false}})
   .then(r=>{if(r)msg(was?'Base principale retirée.':'Base principale désignée : son emblème est mis en valeur pour tous.','ok')}).catch(fail)}
 if(a==='bpick'){if(amt()<TMIN)$('#am').value=TMIN;tgt={k:'bpick'};return hud()}
 if(a==='give'){const src=el.dataset.src||(tgt&&tgt.id);if(!src||!G.b[src])return;
  tgt={k:'give',src,dst:id||null};$('#am').value=Math.floor((G.b[src].t|0)/4);return hud()}
 if(!tgt)return;
 if(a==='smode'){tgt.mode=v;return hud()}
 if(tgt.k==='give'){
  if(a==='gdst'){tgt.dst=id;return hud()}
  if(a==='givego'){const n=amt(),{src,dst}=tgt;
   return act(0,d=>{const er=give(d,me,src,dst,n);if(er){msg(er,'err');return false}},()=>{tgt={k:'own',id:src};msg(f(n)+' soldats donnés.','ok')})}}
 if(tgt.k==='link'){
  if(a==='lsrc'){tgt.a=id;return hud()}
  if(a==='ldst'){tgt.b=id;return hud()}
  const x=tgt.a,y=tgt.b;
  if(a==='lz0'){if(!ready())return msg('Connectez-vous pour jouer.','err');
   return tx(d=>{const er=linkSet(d,me,x,y,'n',0);if(er){msg(er,'err');return false}}).then(r=>{if(r)msg('Lien rompu.','ok')}).catch(fail)}
  if(a==='lz1'){const A_=G.b[x],V_=G.b[y];if(!A_||!V_)return;const cost=linkCost(G,x,y);
   return spend(x,cost,d=>{const er=linkSet(d,me,x,y,'p',cost);if(er){msg(er,'err');return false}},()=>msg('Bases reliées : si l’une tombe, l’autre reçoit le quart de son territoire.','ok'))}}
 if(tgt.k==='peace'){
  if(a==='psrc'){tgt.a=id;return hud()}
  if(a==='pdst'){tgt.b=id;return hud()}
  if(a==='pz0'||a==='pz1'||a==='pz2'){const x=tgt.a,y=tgt.b,op=a==='pz1'?'p':a==='pz2'?'y':'n';
   if(!ready())return msg('Connectez-vous pour jouer.','err');
   const was=(PC(x,y)||{}).ok;
   return tx(d=>{const er=peaceSet(d,me,x,y,op);if(er){msg(er,'err');return false}})
    .then(r=>{if(r)msg(op==='p'?'Proposition de paix envoyée.':op==='y'?'Paix conclue : ces deux bases ne peuvent plus s’attaquer.':was?'Rupture annoncée : la paix prendra fin dans '+BRKS+' s.':'Proposition retirée ou refusée.','ok')}).catch(fail)}}
 if(tgt.k==='auto'){
  if(a==='asrc'){openAuto(id,tgt.dst&&touching(G,me,id).includes(tgt.dst)?tgt.dst:null);return hud()}
  if(a==='adst'){if(tgt.dst!==id){tgt.dst=id;defAuto(tgt.src,id)}return hud()}
  if(a==='autogo'){const n=amt(),{src,dst}=tgt;if(!dst)return msg('Choisissez la base ennemie à attaquer.','err');
   return spend(src,n,d=>{const er=autoAssault(d,me,m,src,dst,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Assaut automatique lancé : vos pixels avancent seuls vers la base ennemie.','ok')})}}
 if(tgt.k==='fort'&&a==='fortgo'){
  const bid=tgt.src,list=[...tgt.sel],b=G.b[bid];if(!b||!list.length)return;
  const cost=fortCost(G,me,list.length),k_=list.length;
  return spend(bid,cost,d=>{const er=fortify(d,me,bid,list,cost);if(er){msg(er,'err');return false}},()=>{tgt={k:'own',id:bid};msg(f(k_)+' pixel'+(k_>1?'s':'')+' renforcé'+(k_>1?'s':'')+' : '+'il faut à l’ennemi '+RFX+' fois plus de temps et de soldats.','ok')})}
 if(tgt.k==='add'){
  if(a==='tclr'){tgt.sel=new Set();return hud()}
  if(a==='addgo'){const bid=tgt.src,b=G.b[bid],list=[...tgt.sel];if(!b||!list.length)return;
   const cost=addCost(G,me,list);
   return spend(bid,cost,d=>{const er=addPx(d,me,bid,list,cost);if(er){msg(er,'err');return false}},()=>{tgt={k:'add',src:bid,sel:new Set()};msg(list.length>1?'Pixels créés.':'Pixel créé.','ok')})}}
 if(tgt.k==='trim'||tgt.k==='fort'){
  if(a==='brush'){tgt.brush=+v;return hud()}
  if(a==='tclr'){tgt.sel=new Set();return hud()}
  if(a==='perim'){const L=perim(tgt.src,v);if(!L.length)return msg(v==='front'?'Aucun ennemi à moins de 4 cases du contour de cette base.':'Tout le contour est déjà renforcé.');for(const q of L)tgt.sel.add(q);return hud()}
  if(a==='trimgo'){
   const bid=tgt.src,list=[...tgt.sel],out={};
   if(!list.length)return;
   if(busy||!ready())return msg(ready()?'Patientez…':'Connectez-vous pour jouer.','err');
   const n_=list.length,gain0=trimRefund(G.b[bid],list.filter(j=>G.ac[j]==='1').length).gain;
   if(gain0>0)preset(f(n_)+' pixel'+(n_>1?'s':'')+' retiré'+(n_>1?'s':'')+' · ');   /* le message de remboursement qui suit commence par celui-ci */
   busy=1;
   return tx(d=>{const er=trim(d,me,bid,list,out);if(er){msg(er,'err');return false}})
    .then(r=>{if(r){tgt={k:'own',id:bid};if(!(out.gain>0))msg(f(out.k)+' pixel'+(out.k>1?'s':'')+' retiré'+(out.k>1?'s':'')+' : aucun n’était un pixel payé, donc pas de remboursement.','ok')}else pre=''})
    .catch(e=>{pre='';return fail(e)}).finally(()=>{busy=0;hud()})}}
 if(a==='rec'||a==='ret'){const bid=tgt.src,n=amt();if(n<1)return;
  if(a==='rec')return act(n*SOL,d=>{const er=garnison(d,me,bid,n);if(er){msg(er,'err');return false}},()=>msg('+'+f(n)+' soldats.','ok'));
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  return tx(d=>{const er=garnison(d,me,bid,-n);if(er){msg(er,'err');return false}}).catch(fail)}
 if(a==='go'&&v==='sol'){tgt={k:'sol',src:tgt.id};$('#am').value=100;return hud()}
 if(a==='go'){if(v==='ring'){const s0=tgt.id;tgt={k:'ring',src:s0};defRing(s0)}else if(v==='trim'){tgt={k:'trim',src:tgt.id,sel:new Set(),brush:0}}else if(v==='fort'){tgt={k:'fort',src:tgt.id,sel:new Set(),brush:0}}else if(v==='add'){tgt={k:'add',src:tgt.id,sel:new Set()}}else if(v==='auto'){openAuto(tgt.id)}else tgt={k:'aim',act:v,id:tgt.id};return hud()}
 if(a==='pickb'){if(tgt.act==='ring'){tgt={k:'ring',src:id};defRing(id)}else if(tgt.act==='auto'){openAuto(id)}else tgt={k:'aim',act:tgt.act,id};return hud()}
 if(a==='src'){if(tgt.k==='aim')tgt.id=id;else tgt.src=id;if(tgt.k==='ring')defRing(id);return hud()}
 if(a==='foe'){const b=G.b[id];if(b){tgt={k:'foe',id,x:b.x,y:b.y,src:tgt.id};$('#am').value=Math.max(amt(),minF(b,b.y*W+b.x,null,G.b[tgt.src]))}return hud()}
 if(a==='del1'||a==='del0'){tgt.del=a==='del1';return hud()}
 if(a==='relset'&&tgt.k==='rel'){const from=tgt.a,to=tgt.b,l=+v;
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  return tx(d=>{const er=setRel(d,me,from,to,l);if(er){msg(er,'err');return false}})
   .then(r=>{if(r)msg('Niveau de colère : '+ANG[l].n+'.','ok')}).catch(fail)}
 if(a==='del2'){const bid=tgt.id;
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  preset('Base supprimée · ');   /* le message de remboursement qui suit commence par celui-ci */
  return tx(d=>{const er=scrap(d,me,bid);if(er){msg(er,'err');return false}})
   .then(r=>{if(r){tgt=null;msg('Base supprimée : '+Math.round(SCRAPREF*100)+' % de sa valeur vous est rendu, les pixels disparaissent.','ok');hud()}else pre=''})
   .catch(e=>{pre='';return fail(e)})}
 if(a==='a'||a==='d'){
  const bid=tgt.id,b=G.b[bid];if(!b)return;const lvl=b[a]|0;
  return spend(bid,up(b,a),d=>{const er=upgrade(d,me,bid,a,lvl);if(er){msg(er,'err');return false}},()=>msg(a==='a'?'Attaque améliorée.':'Défense améliorée.','ok'))}
 if(a==='build'){
  const n=amt(),{x,y}=tgt;
  return act(n*SOL,d=>{const er=build(d,me,m,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Base construite.','ok')})}
 if(a==='exp'){
  const n=amt(),{x,y,src}=tgt;
  return spend(src,n,d=>{const er=expand(d,me,m,src,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Expansion lancée : vos pixels avancent un par un.','ok')})}
 if(a==='rng'){
  const n=amt(),src=tgt.src;
  return spend(src,n,d=>{const er=enlarge(d,me,m,src,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Agrandissement lancé : le territoire grandit tout autour de la base.','ok')})}
 if(a==='atk'){
  const n=amt(),{x,y,src}=tgt;if(!src)return msg('Choisissez la base qui attaque.','err');
  return spend(src,n,d=>{const er=assault(d,me,m,src,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Assaut lancé : vos pixels avancent un par un.','ok')})}
};
R.querySelector('.sheet').onclick=onAct;$('#hint').onclick=onAct;
$('#am').oninput=()=>hud();
let slr=0;$('#sl').oninput=()=>{$('#am').value=$('#sl').value;if(!slr)slr=requestAnimationFrame(()=>{slr=0;hud()})};
$('#br').oninput=()=>{if(tgt){tgt.brush=BR[+$('#br').value];hud()}};

/* ═════════ PAGE D’AIDE ═════════ */
const helpHTML=()=>`<h3>Les soldats</h3><p>L’argent ne sert qu’à <b>recruter des soldats</b> (${SOL} par soldat). Chaque base a sa garnison, affichée sur la carte. Une base contient au plus ${f(CAP)} soldats, ordres en cours compris. Sous attaque : ni recrutement ni retrait. Si une base tombe, les soldats partis d’elle sont perdus.</p>
<h3>Ce que coûtent les actions, en soldats</h3><ul><li>Construire : au moins ${TMIN} soldats, qui forment la garnison.</li><li>Étendre, agrandir ou créer un pixel : 1 soldat, +1 par tranche de ${f(TPX)} pixels possédés (toutes bases confondues).</li><li>Retirer des soldats ou supprimer une base rend 80 % de leur prix.</li><li>Renforcer un pixel : le même prix qu’en créer un.</li><li> Liens et niveaux d’attaque ou de défense : en soldats de la base.</li></ul>
<h3>Don de soldats</h3><p>Deux bases reliées peuvent se donner jusqu’à 50 % de la garnison de la base qui donne, puis celle-ci attend 5 min.</p>
<h3>Les 12 emblèmes</h3><ul>${NOMS.map((x,i)=>`<li><b>${x}</b> : dès ${f(i?SEUILS[i-1]:0)} soldats</li>`).join('')}</ul>
<h3>Combats</h3><p>Vos pixels avancent toujours à la même vitesse. La base visée <b>se défend automatiquement</b> : plus sa garnison est grande face aux soldats envoyés, plus chaque pixel vous en coûte. Un pixel renforcé demande deux fois plus de temps et de soldats. La défense a un avantage de 10 % et chaque niveau ajoute 17 %. Le <b>centre</b> ne tombe que garnison à zéro. Vous pouvez <b>arrêter une attaque</b> à tout moment ; elle s’arrête aussi d’elle-même quand il n’y a plus rien à prendre, et les survivants rentrent.</p>`;
$('#hb').innerHTML=helpHTML();
const showHelp=on=>{$('#help').hidden=!on;if(on)$('#hb').scrollTop=0};
$('#hq').onclick=()=>showHelp(1);$('#hx').onclick=()=>showHelp(0);
$('#help').onclick=ev=>{if(ev.target.id==='help')showHelp(0)};
document.addEventListener('keydown',ev=>{if(ev.key!=='Escape'||!box.classList.contains('on'))return;if(!$('#help').hidden)showHelp(0);else if(tgt){tgt=null;hud()}});

/* ═════════ DESSIN ═════════ */
function rr(x,y,w,h,r){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)}
function star(x,y,R0,r0,n){c.beginPath();for(let j=0;j<2*n;j++){const a=-1.5708+j*Math.PI/n,q=j%2?r0:R0;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath()}

/* Couronne : glyphe central du palier le plus haut, et marque de la base principale */
function crown(x,y,w,h,col){
 c.beginPath();c.moveTo(x-w,y+h);c.lineTo(x-w,y-h*.4);c.lineTo(x-w*.5,y+h*.1);c.lineTo(x,y-h);c.lineTo(x+w*.5,y+h*.1);c.lineTo(x+w,y-h*.4);c.lineTo(x+w,y+h);c.closePath();
 c.fillStyle=col;c.fill();c.lineJoin='round';c.lineWidth=Math.max(1,h*.14);c.strokeStyle='#0b1020';c.stroke();
 for(const q of[-w,0,w]){c.beginPath();c.arc(x+q,y-(q?h*.4:h),Math.max(1.2,h*.17),0,TAU);c.fillStyle='#fff';c.fill()}}

/* 12 emblèmes : chaque rang ajoute des ornements (épées, lauriers, couronne, ailes, rayons, joyaux) */
function forme(k,x,y,r){const T=-1.5708,pt=(a,q)=>c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q),
 poly=(n,q)=>{for(let j=0;j<n;j++)pt(T+j/n*TAU,q)},pic=(n,q,i)=>{for(let j=0;j<2*n;j++)pt(T+j*Math.PI/n,j%2?i:q)};
 c.beginPath();
 if(k===0)c.arc(x,y,r,0,TAU);
 else if(k===1||k===4||k===7||k===9){const h=k>1?1.3:.85;c.moveTo(x-r,y-r*.85);c.quadraticCurveTo(x,y-r*h,x+r,y-r*.85);c.lineTo(x+r,y);c.quadraticCurveTo(x+r*.9,y+r*.85,x,y+r*1.25);c.quadraticCurveTo(x-r*.9,y+r*.85,x-r,y)}
 else if(k===2)poly(6,r*1.1);
 else if(k===3)for(let j=0;j<8;j++){const a=T+j/8*TAU;pt(a-.2,r*.88);pt(a-.2,r*1.14);pt(a+.2,r*1.14);pt(a+.2,r*.88)}
 else if(k===5)poly(8,r*1.1);
 else if(k===6)pic(8,r*1.3,r*.94);
 else if(k===8)pic(12,r*1.28,r*.98);
 else if(k===10)pic(10,r*1.36,r*.95);
 else pic(16,r*1.38,r*1.04);
 c.closePath()}
const trait=col=>{c.fillStyle=col;c.fill();c.lineWidth=1;c.strokeStyle='#0b1020';c.stroke()};
function epee(x,y,a,L,col){c.save();c.translate(x,y);c.rotate(a);c.beginPath();
 for(const[px,py]of[[0,-1],[.1,-.8],[.1,.48],[.3,.48],[.3,.62],[.08,.62],[.08,.92],[-.08,.92],[-.08,.62],[-.3,.62],[-.3,.48],[-.1,.48],[-.1,-.8]])c.lineTo(px*L,py*L);
 c.closePath();trait(col);c.restore()}
function ailes(x,y,r,n,col,col2){for(const s of[-1,1])for(let j=n-1;j>=0;j--){const t=j/(n-1),a=-.75+t*1.15,L=r*(2.15-t*.75),ex=x+Math.cos(a)*s*L,ey=y+Math.sin(a)*L;
 c.beginPath();c.moveTo(x+s*r*.5,y-r*.45+t*r*.7);c.quadraticCurveTo(x+s*r*1.3,ey-r*.4,ex,ey);c.quadraticCurveTo(x+s*r*1.2,ey*.35+y*.65+r*.4,x+s*r*.5,y-r*.1+t*r*.7);c.closePath();trait(j%2?col2:col)}}
function joyau(x,y,q,col){c.beginPath();c.moveTo(x,y-q);c.lineTo(x+q*.75,y);c.lineTo(x,y+q);c.lineTo(x-q*.75,y);c.closePath();trait(col);
 c.beginPath();c.moveTo(x,y-q*.65);c.lineTo(x-q*.4,y);c.lineTo(x,y);c.closePath();c.fillStyle='rgba(255,255,255,.65)';c.fill()}
function icone(k,x,y,q){const or='#ffd972',tour=(cx,h,l)=>{c.fillStyle='#fff';c.fillRect(cx-l,y+q*.7-h,2*l,h);for(const d of[-1,0,1])c.fillRect(cx+d*l*.8-l*.25,y+q*.7-h-l*.5,l*.5,l*.6)};
 if(k===0){c.beginPath();c.moveTo(x,y-q*.8);c.lineTo(x+q*.85,y+q*.6);c.lineTo(x-q*.85,y+q*.6);c.closePath();trait('#fff')}
 else if(k===1)epee(x,y,0,q*1.15,'#fff');
 else if(k===2){epee(x,y,.78,q*1.15,'#fff');epee(x,y,-.78,q*1.15,'#fff')}
 else if(k===3)tour(x,q*1.2,q*.4);
 else if(k===4){tour(x,q*1.35,q*.27);tour(x-q*.62,q*.9,q*.2);tour(x+q*.62,q*.9,q*.2)}
 else if(k===5||k===6){star(x,y,q*1.1,q*.46,k===5?5:8);trait(or)}
 else if(k===7)crown(x,y+q*.1,q*.85,q*.65,or);
 else if(k===8)joyau(x,y,q*1.1,'#8fe4ff');
 else if(k===9)joyau(x,y,q*1.15,'#ff3d5e');
 else if(k===10){for(const[h,col]of[[1.15,'#ff6a1f'],[.65,'#ffe066']]){const Y=y+q*.75,p=q*h;c.beginPath();c.moveTo(x,Y-p*1.8);c.bezierCurveTo(x+p*.2,Y-p,x+p,Y-p*.9,x+p*.6,Y-p*.2);c.quadraticCurveTo(x,Y+p*.3,x-p*.6,Y-p*.2);c.bezierCurveTo(x-p,Y-p,x-p*.2,Y-p*.8,x,Y-p*1.8);trait(col)}}
 else{star(x,y,q*1.3,q*.6,12);trait(or);joyau(x,y,q*.7,'#fff')}}

/* Emblème : le rang dépend de la garnison, les pointes montrent l’attaque, les arcs la défense.
   La base principale est agrandie, avec anneau doré et couronne. */
function emblem(b,o){
 const{s,ox,oy,u}=geo,k=rang(b.t),A=b.a|0,D=b.d|0,P=PAL[b.c],M=!!o.main,U=u*(M?1.25:1),x=ox+(b.x+.5)*s,y=oy+(b.y+.5)*s,col=TIERC[k],
 r=(RAY[k]+(A+D)*.2)*U,R2=r*1.35+3*U,R3=R2+3*U,len=(4+A*.75)*U,RO=Math.max(R3+len,r*(k>=7?2.15:1.8));
 c.save();c.globalAlpha=o.ghost?.8:o.dying?.5:1;c.lineJoin='round';
 const gl=M?.45:k>=5?.16+(k-5)*.06:0;
 if(gl){const g0=c.createRadialGradient(x,y,r*.6,x,y,RO+10*U),hex=Math.round(gl*255).toString(16).padStart(2,'0');g0.addColorStop(0,col+hex);g0.addColorStop(1,col+'00');
  c.beginPath();c.arc(x,y,RO+10*U,0,TAU);c.fillStyle=g0;c.fill()}
 if(k>=9){const n=[16,20,28][k-9];for(let j=0;j<n;j++){const a=j/n*TAU-1.5708,L=r*(j%2?1.9:2.4);
  c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a-.07)*L,y+Math.sin(a-.07)*L);c.lineTo(x+Math.cos(a+.07)*L,y+Math.sin(a+.07)*L);c.closePath();
  c.fillStyle=k===11?`hsla(${j*360/n},95%,68%,.8)`:col+'99';c.fill()}}
 if(k>=7)ailes(x,y,r,k-3,col,k>=10?'#3a2350':P.m);
 if(k>=5)for(const a of[-.78,.78])epee(x,y,a,r*1.85,'#dfe6f5');
 c.beginPath();c.arc(x,y,r*1.2,0,TAU);c.fillStyle='rgba(6,10,22,.5)';c.fill();
 if(k>=5)for(const d of[-1,1])for(let j=0;j<6;j++){const a=1.5708-d*(.3+j*.34),q=r*1.45;
  c.beginPath();c.ellipse(x+Math.cos(a)*q,y+Math.sin(a)*q,r*.24,r*.1,a+1.5708+d*.45,0,TAU);trait(k>=8?col:'#7fbf5a')}
 if(D){c.lineCap='round';c.lineWidth=2.6*U;for(let j=0;j<9;j++){c.beginPath();c.arc(x,y,R2,j/9*TAU-1.5708+.09,(j+1)/9*TAU-1.5708-.09);
  c.strokeStyle=j<D?(D>=9?'#ffe39a':'#e6edff'):'rgba(255,255,255,.14)';c.stroke()}c.lineCap='butt'}
 const slot=[0,3,6,1,4,7,2,5,8];
 for(let j=0;j<A;j++){const a=(slot[j]+.5)/9*TAU-1.5708,ca=Math.cos(a),sa=Math.sin(a),w=(2.1+A*.12)*U,r0=R3-.5*U;
  c.beginPath();c.moveTo(x+ca*r0-sa*w,y+sa*r0+ca*w);c.lineTo(x+ca*(r0+len),y+sa*(r0+len));c.lineTo(x+ca*r0+sa*w,y+sa*r0-ca*w);c.closePath();trait(A>=9?'#ffd972':P.l)}
 forme(k,x,y,r);
 const gr=c.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r*1.2);gr.addColorStop(0,P.l);gr.addColorStop(.55,P.m);gr.addColorStop(1,P.d);
 c.fillStyle=gr;c.fill();c.lineWidth=(1.3+k*.28)*U;c.strokeStyle=col;if(k>=4){c.shadowColor=col;c.shadowBlur=(2+k)*U}c.stroke();c.shadowBlur=0;c.shadowColor='transparent';
 if(k>=6){forme(k,x,y,r*.76);c.lineWidth=1.2*U;c.strokeStyle=col;c.stroke()}
 c.beginPath();c.arc(x,y,r*.58,0,TAU);c.fillStyle='rgba(6,10,22,.7)';c.fill();if(k>=2){c.lineWidth=1*U;c.strokeStyle=col;c.stroke()}
 icone(k,x,y,r*.44);
 if(k>=5)crown(x,y-r*1.38,r*(.34+.045*(k-5)),r*(.22+.03*(k-5)),k>=9?'#ffc94d':'#ffd972');
 if(k>=10){const n=k===11?10:6;for(let j=0;j<n;j++){const a=(j+.5)/n*TAU-1.5708;joyau(x+Math.cos(a)*r*1.82,y+Math.sin(a)*r*1.82,r*.17,k===11?`hsl(${j*36},90%,65%)`:'#ff3d5e')}}
 if(k===11){c.beginPath();c.arc(x,y,r*2.45,0,TAU);c.lineWidth=2*U;c.strokeStyle=col;c.stroke()}
 const bd=(dx,fond,t)=>{const bx=x+dx*r*.9,by=y+r*.9,br=Math.max(5.6,5.8*U);
  c.beginPath();c.arc(bx,by,br,0,TAU);trait(fond);
  c.fillStyle='#0b1020';c.font=`700 ${Math.max(8,br*(t>9?1:1.2))}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(t,bx,by+.5)};
 bd(-1,ATKC,A+1);bd(1,DEFC,D+1);
 const Rm=Math.max(RO,k===11?r*2.45:0)+3*U;
 if(M){c.beginPath();c.arc(x,y,Rm,0,TAU);c.lineWidth=2.4*U;c.strokeStyle=GOLD;c.stroke();
  c.beginPath();c.arc(x,y,Rm+3*U,0,TAU);c.lineWidth=1.2*U;c.strokeStyle=P.l;c.stroke();
  crown(x,y-Rm-8*U,10*U,8*U,GOLD)}
 if(o.sel||o.cand){c.beginPath();c.arc(x,y,Rm+(M?7:2)*U,0,TAU);c.setLineDash(o.sel?[5,4]:[2,4]);c.lineWidth=2;c.strokeStyle=o.sel?'#fff':GOLD;c.stroke();c.setLineDash([])}
 c.restore();
}

/* le relief ne change jamais : il est dessiné une seule fois hors écran (TP pixels d’image par case), puis étiré sur la carte.
   relief : montagnes ombrées et rivières ; ripple : les reflets de l’eau */
const TP=5;
let TL=null;
function terrainLayers(){
 if(TL)return TL;
 const mk=()=>{const e=document.createElement('canvas');e.width=W*TP;e.height=H*TP;return e},relief_=mk(),ripple=mk(),a=relief_.getContext('2d'),r=ripple.getContext('2d'),
 /* hauteur d’une montagne (ou profondeur de l’eau) : distance, en cases, au bord */
 hh=new Uint8Array(N),Q=[];
 for(let j=0;j<N;j++)if(TR[j]&&nb(j).some(m=>TR[m]!==TR[j])){hh[j]=1;Q.push(j)}
 for(let i=0;i<Q.length;i++)for(const m of nb(Q[i]))if(TR[m]===TR[Q[i]]&&!hh[m]){hh[m]=Math.min(7,hh[Q[i]]+1);Q.push(m)}
 const at=(x,y)=>x<0||y<0||x>=W||y>=H||TR[y*W+x]!==1?0:hh[y*W+x],
 mix=(p,q,k)=>'rgb('+p.map((v,i)=>Math.round(v+(q[i]-v)*Math.max(0,Math.min(1,k)))).join(',')+')',
 /* [teinte, face éclairée, face à l’ombre] */
 ROCK={1:[[128,134,156],[210,216,234],[62,66,92]],2:[[146,110,76],[212,176,124],[86,58,48]],
       3:[[76,108,72],[146,174,108],[38,60,48]],4:[[98,80,114],[164,142,180],[46,36,62]]};
 for(let j=0;j<N;j++){const t=TR[j],k=KIND[j];if(!t&&k!==5)continue;
  const x=j%W,y=j/W|0,X=x*TP,Y=y*TP,n=((x*73856093^y*19349663)>>>3&15)/15;
  if(!t){   /* gué : des pierres affleurent */
   if((x+y)%2===0){a.fillStyle='rgba(214,198,158,'+(.55+.3*n).toFixed(2)+')';a.fillRect(X+1,Y+1,3,3)}}
  else if(t===1){
   /* lumière venant du haut à gauche : les pentes qui lui font face sont claires, les autres sombres */
   const[base,sun,dark]=ROCK[k]||ROCK[1],cap=k===2?3:7,   // la roche ocre forme des plateaux : sommet aplati
   lit=(Math.min(cap,at(x+1,y+1))-Math.min(cap,at(x-1,y-1)))*.2+Math.min(cap,hh[j])*.06+(n-.5)*(k===3?.45:.24);
   a.fillStyle=lit>=0?mix(base,sun,lit*1.15):mix(base,dark,-lit*1.5);a.fillRect(X,Y,TP,TP);
   if(k===1&&hh[j]>=4&&n>.25){a.fillStyle='rgba(240,244,255,'+(.4+.13*(hh[j]-4)).toFixed(2)+')';a.fillRect(X,Y,TP,TP)}   /* neige */
   if(k===2&&y%4===0){a.fillStyle='rgba(70,40,30,.28)';a.fillRect(X,Y,TP,2)}                                             /* strates */
   if(k===3&&n>.55){a.fillStyle='rgba(30,58,40,.75)';a.fillRect(X+1,Y+1,3,3)}                                            /* arbres */
   /* ombre portée sur la plaine, au pied de la montagne */
   if(x<W-1&&y<H-1&&TR[j+W+1]!==1){a.fillStyle='rgba(2,4,12,.45)';a.fillRect(X+TP,Y+TP,TP,TP)}}
  else{
   const d=hh[j];
   a.fillStyle=d<=1?mix([30,112,128],[40,130,144],n):d<5?mix([42,154,166],[30,112,140],(d-2)/3+n*.15):mix([24,94,128],[20,84,118],n);a.fillRect(X,Y,TP,TP);
   if((x+2*y)%5<2){r.fillStyle='rgba(188,255,244,.8)';r.fillRect(X,Y+TP-2,TP,1)}}}
 return TL={relief:relief_,ripple}}

function draw(){
 const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 const dp=window.devicePixelRatio||1;
 if(cv.width!==Math.round(w*dp)||cv.height!==Math.round(h*dp)){cv.width=Math.round(w*dp);cv.height=Math.round(h*dp)}
 c.setTransform(dp,0,0,dp,0,0);c.clearRect(0,0,w,h);
 const s0=Math.min(w/W,h/H);clampView();const s=s0*ZM.z,ox=w/2-ZM.cx*s,oy=h/2-ZM.cy*s,u=Math.max(.6,Math.min(1.5,s/6));
 geo={s,ox,oy,u,s0};
 const B=G.b,me=ME_(),m=mine(),X=x=>ox+x*s,Y=y=>oy+y*s,now=performance.now();

 /* ce que l’on voit : les pixels qui n’ont pas encore « poussé » montrent encore l’ancien état */
 let g=G.g;
 if(ani){if(now>aniEnd){ani=0;pt.fill(0)}else{const v=g.split('');for(let i=0;i<N;i++)if(pt[i]&&now<pt[i])v[i]=po[i];g=v.join('')}}

 /* sélection courante : bases mises en avant, territoire éclairé */
 const sel=new Set(),cand=new Set();let hl=null;
 if(tgt){const k=tgt.k;
  if(k==='own'||k==='aim'){sel.add(tgt.id);hl=tgt.id}
  if(k==='grow'||k==='ring'||k==='trim'||k==='fort'||k==='add'){sel.add(tgt.src);hl=tgt.src}
  if(k==='auto'){sel.add(tgt.src);if(tgt.dst)hl=tgt.dst;else touching(G,me,tgt.src).forEach(i=>cand.add(i))}
  if(k==='foe'){if(tgt.src)sel.add(tgt.src);hl=tgt.id;(tgt.cand||[]).forEach(i=>cand.add(i))}
  if(k==='rel'){sel.add(tgt.a);hl=tgt.b}
  if(k==='give'){sel.add(tgt.src);hl=tgt.dst}
  if(k==='pick')for(const id in B)if(B[id].o===me&&!B[id].dm)cand.add(id);
  if(k==='link'){if(tgt.a)sel.add(tgt.a);if(tgt.b)sel.add(tgt.b);if(!(tgt.a&&tgt.b))for(const id in B)if(B[id].o===me&&!B[id].dm&&!sel.has(id))cand.add(id)}
  if(k==='peace'){if(tgt.a)sel.add(tgt.a);if(tgt.b)hl=tgt.b;for(const id in B)if(!B[id].dm&&(B[id].o===me?!tgt.a:!tgt.b))cand.add(id)}
  if(k==='aim'&&tgt.act==='atk')(tgt.foes||[]).forEach(i=>cand.add(i))}

 /* terrain et territoires : couleurs fixes */
 c.save();rr(ox,oy,W*s,H*s,Math.min(16,s*2.5));c.clip();
 const bg=c.createLinearGradient(0,oy,0,oy+H*s);bg.addColorStop(0,'#252f4d');bg.addColorStop(1,'#161d33');c.fillStyle=bg;c.fillRect(ox,oy,W*s,H*s);
 const LY=terrainLayers();c.imageSmoothingEnabled=s*dp<TP;c.drawImage(LY.relief,ox,oy,W*s,H*s);
 if(s>=4){c.strokeStyle='rgba(255,255,255,.04)';c.lineWidth=1;c.beginPath();
  for(let x=1;x<W;x++){c.moveTo(X(x),oy);c.lineTo(X(x),oy+H*s)}for(let y=1;y<H;y++){c.moveTo(ox,Y(y));c.lineTo(ox+W*s,Y(y))}c.stroke()}
 const gp=s>7?1:s>3.5?.5:0;let last=-1;
 for(let i=0;i<N;i++){const b=B[g[i]];if(!b)continue;const x=X(i%W),y=Y(i/W|0);
  if(ani&&pt[i]&&now>=pt[i]&&now<pt[i]+PD){
   /* pixel qui apparaît : il s’allume, grossit, puis se stabilise */
   const k=(now-pt[i])/PD,z=(s-gp)*(.35+.65*(1-(1-k)*(1-k))),ob=B[po[i]];
   if(ob&&ob.o!==b.o){c.fillStyle=PAL[ob.c].f;c.fillRect(x+gp/2,y+gp/2,s-gp,s-gp)}
   c.fillStyle=k<.55?PAL[b.c].l:PAL[b.c].f;c.fillRect(x+s/2-z/2,y+s/2-z/2,z,z);last=-1;continue}
  if(b.c!==last){c.fillStyle=PAL[b.c].f;last=b.c}
  c.fillRect(x+gp/2,y+gp/2,s-gp,s-gp)}
 /* les reflets de l’eau restent visibles par-dessus les territoires */
 c.globalAlpha=.55;c.drawImage(LY.ripple,ox,oy,W*s,H*s);c.globalAlpha=1;
 /* pixels renforcés : la case est éclaircie et marquée d’un point blanc au centre (visible des deux camps) */
 {const R_=G.rn;if(R_&&R_.indexOf('1')>=0){const dz=Math.max(1.6,(s-gp)*.46);
  c.fillStyle='rgba(255,255,255,.34)';
  for(let i=R_.indexOf('1');i>=0;i=R_.indexOf('1',i+1)){if(B[g[i]])c.fillRect(X(i%W)+gp/2,Y(i/W|0)+gp/2,s-gp,s-gp)}
  c.fillStyle='rgba(255,255,255,.95)';
  for(let i=R_.indexOf('1');i>=0;i=R_.indexOf('1',i+1)){if(B[g[i]])c.fillRect(X(i%W)+s/2-dz/2,Y(i/W|0)+s/2-dz/2,dz,dz)}}}
  /* pixels nuls de mes bases (sans valeur), quand le bouton du menu demande à les voir */
  if(showNul){const L_=G.nl||'',me_=ME_();c.fillStyle=NULCOL;
   for(let i=L_.indexOf('1');i>=0;i=L_.indexOf('1',i+1)){const b_=B[g[i]];if(b_&&b_.o===me_)c.fillRect(X(i%W)+gp/2,Y(i/W|0)+gp/2,s-gp,s-gp)}}
 /* zones coupées de leur base : assombries et clignotantes, elles disparaissent à la fin du compte à rebours */
 const OZ=orph?orphZones():[];
 if(OZ.length){const pu=.5+.5*Math.sin(now/280);
  for(const z of OZ){if(!B[z.id])continue;
   c.fillStyle='rgba(6,10,22,.5)';for(const k of z.cells)c.fillRect(X(k%W)+gp/2,Y(k/W|0)+gp/2,s-gp,s-gp);
   c.fillStyle='rgba(255,'+(110+Math.round(70*pu))+',40,'+(.1+.22*pu).toFixed(2)+')';for(const k of z.cells)c.fillRect(X(k%W)+gp/2,Y(k/W|0)+gp/2,s-gp,s-gp)}}
 if(hl){c.fillStyle='rgba(255,255,255,.2)';for(let i=0;i<N;i++)if(g[i]===hl)c.fillRect(X(i%W)+gp/2,Y(i/W|0)+gp/2,s-gp,s-gp)}
 /* aperçu d’un agrandissement : les cases libres que le montant saisi permet de prendre, tout autour de la base */
 if(tgt&&tgt.k==='ring'&&tgt.prev&&tgt.prev.length){c.globalAlpha=.42;c.fillStyle=PAL[m].l;
  for(const j of tgt.prev)if(g[j]==='.')c.fillRect(X(j%W)+gp/2,Y(j/W|0)+gp/2,s-gp,s-gp);
  c.globalAlpha=1}

 /* création : cases possibles éclairées, pixels choisis à la couleur du joueur */
 if(tgt&&tgt.k==='add'){const A_=new Set();
  for(let i=0;i<N;i++)if(g[i]===tgt.src||tgt.sel.has(i))for(const j of nb(i))if(g[j]==='.'&&!tgt.sel.has(j))A_.add(j);
  c.fillStyle='rgba(255,255,255,.24)';for(const j of A_)c.fillRect(X(j%W)+gp/2,Y(j/W|0)+gp/2,s-gp,s-gp);
  c.fillStyle=PAL[m].l;for(const j of tgt.sel)c.fillRect(X(j%W)+gp/2,Y(j/W|0)+gp/2,s-gp,s-gp)}

 /* retrait de pixels : les pixels choisis passent en rouge */
 if(tgt&&(tgt.k==='trim'||tgt.k==='fort')&&tgt.sel.size){c.fillStyle=tgt.k==='fort'?'rgba(110,226,255,.88)':'rgba(255,70,90,.82)';
  for(const j of tgt.sel)c.fillRect(X(j%W)+gp/2,Y(j/W|0)+gp/2,s-gp,s-gp)}

 /* pixels qui viennent de disparaître : ils s’éteignent en rétrécissant */
 if(gh.length){gh=gh.filter(q=>now<q.t+q.d);
  for(const q of gh){const k=1-Math.max(0,(now-q.t)/q.d),z=(s-gp)*(.3+.7*k);
   c.globalAlpha=k;c.fillStyle=PAL[q.c].l;c.fillRect(X(q.i%W)+s/2-z/2,Y(q.i/W|0)+s/2-z/2,z,z)}
  c.globalAlpha=1}

 /* lignes : bord de territoire, front entre camps, limite jaune entre deux bases d’un même camp */
 const pR=new Path2D(),pF=new Path2D(),pY=new Path2D(),pL=ANG.map(()=>new Path2D()),hw=Math.max(1.8,s*.28),ed={};
 for(let i=0;i<N;i++){const x=i%W,y=i/W|0,id=g[i],a=B[id];
  for(let t=0;t<2;t++){const j=t?(y<H-1?i+W:-1):(x<W-1?i+1:-1);if(j<0||g[j]===id)continue;
   const v=B[g[j]];if(!a&&!v)continue;
   if(a&&v&&a.o!==v.o){   /* front entre deux camps : deux moitiés dans la largeur, chacune colorée selon la colère de la base de son côté */
    const gj=g[j],ia=RL(id,gj),ib=RL(gj,id);
    if(t===0){const xe=X(x+1),y0=Y(y),y1=Y(y+1);
     pF.moveTo(xe,y0);pF.lineTo(xe,y1);
     pL[ia].moveTo(xe-hw/2,y0);pL[ia].lineTo(xe-hw/2,y1);pL[ib].moveTo(xe+hw/2,y0);pL[ib].lineTo(xe+hw/2,y1)}
    else{const ye=Y(y+1),xl=X(x),xr=X(x+1);
     pF.moveTo(xl,ye);pF.lineTo(xr,ye);
     pL[ia].moveTo(xl,ye-hw/2);pL[ia].lineTo(xr,ye-hw/2);pL[ib].moveTo(xl,ye+hw/2);pL[ib].lineTo(xr,ye+hw/2)}
    if(me&&!a.dm&&!v.dm&&(a.o===me||v.o===me)){const mi=a.o===me?id:gj,en=a.o===me?gj:id,key=mi+en;
     (ed[key]||(ed[key]={m:mi,e:en,p:[]})).p.push(t===0?[x+1,y+.5]:[x+.5,y+1])}
    continue}
   const P=a&&v?pY:pR;
   if(t===0){P.moveTo(X(x+1),Y(y));P.lineTo(X(x+1),Y(y+1))}else{P.moveTo(X(x),Y(y+1));P.lineTo(X(x+1),Y(y+1))}}}
 c.lineWidth=2;c.strokeStyle='rgba(255,255,255,.22)';c.stroke(pR);                       /* bord du territoire (se dessine pendant une expansion) : 2 px */
 BD=[];for(const key in ed){const E=ed[key],T=E.p,bm=B[E.m],be=B[E.e];if(!bm||!be)continue;
  let sx=0,sy=0;for(const p of T){sx+=p[0];sy+=p[1]}sx/=T.length;sy/=T.length;
  /* le point de la frontière le plus central, mais à l’écart des emblèmes des deux bases quand c’est possible */
  const cl=24*u/s;let bp=T[0],bq=Infinity;
  for(const p of T){const dm=Math.hypot(p[0]-bm.x-.5,p[1]-bm.y-.5),de=Math.hypot(p[0]-be.x-.5,p[1]-be.y-.5),
   sc=(p[0]-sx)**2+(p[1]-sy)**2+(dm<cl?(cl-dm)**2*25:0)+(de<cl?(cl-de)**2*25:0);if(sc<bq){bq=sc;bp=p}}
  BD.push({m:E.m,e:E.e,x:bp[0],y:bp[1]})}
 c.lineWidth=2*hw+2.4;c.strokeStyle='rgba(6,10,22,.6)';c.stroke(pF);                 /* fond sombre sous le front */
 c.lineCap='square';
 ANG.forEach((q,l)=>{c.lineWidth=hw;c.strokeStyle=q.c;if(l===NANG-1){c.shadowColor=q.c;c.shadowBlur=7*u}c.stroke(pL[l]);c.shadowBlur=0;c.shadowColor='transparent'});
 c.lineCap='butt';
 c.lineWidth=Math.max(3,s*.34);c.strokeStyle=GOLD;c.lineCap='square';c.stroke(pY);c.lineCap='butt';

 /* aperçu de la zone d’expansion : cercle autour du point choisi (taille = ce que le montant permet) */
 if(tgt&&tgt.k==='grow'&&isFinite(tgt.pl)&&tgt.zone>0){
  c.beginPath();c.arc(X(tgt.x+.5),Y(tgt.y+.5),(Math.sqrt(tgt.zone/Math.PI)+.5)*s,0,TAU);
  c.fillStyle=PAL[m].g;c.fill();c.setLineDash([6,5]);c.lineWidth=1.5;c.strokeStyle=PAL[m].l;c.stroke();c.setLineDash([])}
 c.restore();
 rr(ox,oy,W*s,H*s,Math.min(16,s*2.5));c.lineWidth=1;c.strokeStyle='rgba(255,255,255,.14)';c.stroke();

 /* ordres en cours : trait de la base vers la cible, cible et force restante */
 for(const q of G.att){const x=X(q.x+.5),y=Y(q.y+.5),P=PAL[q.c],r0=(q.o===me?10:8)*u,sb=B[q.s];
  if(q.k==='r'||q.k==='a'){   /* assaut auto et */ /* agrandissement : pas de point visé, un anneau de progression autour de l’emblème de la base */
   if(!sb)continue;
   const rg=(RAY[rang(sb.t)]*1.7+(q.k==='a'?22:16))*u;
   c.beginPath();c.arc(x,y,rg,0,TAU);c.setLineDash([3,4]);c.lineWidth=1.4;c.strokeStyle=P.l;c.stroke();c.setLineDash([]);
   c.beginPath();c.arc(x,y,rg,-1.5708,-1.5708+TAU*Math.max(0,q.f/q.m));c.lineWidth=3*u;c.strokeStyle=P.m;c.stroke();continue}
  if(sb){c.beginPath();c.moveTo(X(sb.x+.5),Y(sb.y+.5));c.lineTo(x,y);c.setLineDash([3,6]);c.lineWidth=1.2;c.strokeStyle=P.l;c.globalAlpha=.35;c.stroke();c.setLineDash([]);c.globalAlpha=1}
  c.beginPath();c.arc(x,y,r0+3*u,0,TAU);c.fillStyle='rgba(6,10,22,.55)';c.fill();
  c.beginPath();c.arc(x,y,r0,0,TAU);c.setLineDash([3,3]);c.lineWidth=1.6;c.strokeStyle=P.l;c.stroke();c.setLineDash([]);
  c.beginPath();c.moveTo(x-r0*.55,y);c.lineTo(x+r0*.55,y);c.moveTo(x,y-r0*.55);c.lineTo(x,y+r0*.55);c.stroke();
  c.beginPath();c.arc(x,y,r0+4.5*u,-1.5708,-1.5708+TAU*Math.max(0,q.f/q.m));c.lineWidth=3*u;c.strokeStyle=P.m;c.stroke()}

 /* liens entre deux de mes bases : fil fin et chaîne de perles violettes, losange au milieu */
 LB=[];
 for(const k in G.lk||{}){const[ia,ib]=k.split('-'),a=B[ia],v=B[ib];if(!a||!v)continue;
  const ax=X(a.x+.5),ay=Y(a.y+.5),bx=X(v.x+.5),by=Y(v.y+.5),mx=(ax+bx)/2,my=(ay+by)/2;
  c.save();c.lineCap='round';c.setLineDash([]);
  c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.lineWidth=5*u;c.strokeStyle='rgba(6,10,22,.55)';c.stroke();
  c.lineWidth=1.2*u;c.strokeStyle=LKCOL;c.globalAlpha=.6;c.stroke();c.globalAlpha=1;
  c.setLineDash([.1,7*u]);c.lineWidth=3.6*u;c.stroke();c.setLineDash([]);
  c.translate(mx,my);c.rotate(Math.PI/4);c.fillStyle='rgba(6,10,22,.9)';c.fillRect(-5.5*u,-5.5*u,11*u,11*u);
  c.lineWidth=1.6;c.strokeStyle=LKCOL;c.strokeRect(-5.5*u,-5.5*u,11*u,11*u);c.fillStyle=LKCOL;c.fillRect(-2*u,-2*u,4*u,4*u);
  c.restore();
  if(a.o===me)LB.push({a:ia,b:ib,x:mx,y:my})}

 /* accords de paix : un trait continu et lisse (tracé vectoriel, jamais aligné sur la grille de pixels) d’une base à l’autre ; la pastille du milieu ouvre l’accord */
 PB=[];
 for(const k in G.pc||{}){const p=G.pc[k];if(!p.ok)continue;const[ia,ib]=k.split('-'),a=B[ia],v=B[ib];if(!a||!v)continue;
  const ax=X(a.x+.5),ay=Y(a.y+.5),bx=X(v.x+.5),by=Y(v.y+.5),gr=c.createLinearGradient(ax,ay,bx,by);
  gr.addColorStop(0,PAL[a.c].l);gr.addColorStop(1,PAL[v.c].l);
  c.save();c.setLineDash([]);c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.lineWidth=5.6*u;c.strokeStyle='rgba(6,10,22,.6)';c.stroke();
  c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.setLineDash(p.fin?[8*u,7*u]:[]);c.lineWidth=2.6*u;c.strokeStyle=gr;c.stroke();c.setLineDash([]);
  const mx=(ax+bx)/2,my=(ay+by)/2;
  c.beginPath();c.arc(mx,my,7*u,0,TAU);c.fillStyle='rgba(6,10,22,.85)';c.fill();c.lineWidth=1.6;c.strokeStyle=ANG[0].c;c.stroke();
  c.beginPath();c.arc(mx,my,2.8*u,0,TAU);c.fillStyle=ANG[0].c;c.fill();
  c.restore();
  if(a.o===me||v.o===me)PB.push({m:a.o===me?ia:ib,e:a.o===me?ib:ia,x:mx,y:my})}

 /* aperçu de construction : le petit disque de départ, tel qu’il apparaîtra */
 if(tgt&&tgt.k==='new'){const n=Math.max(amt()*SOL,MIN),ok=!tgt.err,x=X(tgt.x+.5),y=Y(tgt.y+.5);
  c.beginPath();c.arc(x,y,rb(n)*s,0,TAU);c.fillStyle=ok?PAL[m].g:'rgba(255,107,107,.14)';c.fill();
  c.setLineDash([6,5]);c.lineWidth=1.5;c.strokeStyle=ok?PAL[m].l:'#ff6b6b';c.stroke();c.setLineDash([]);
  emblem({o:me,c:m,x:tgt.x,y:tgt.y,i:n,t:amt(),a:0,d:0},{ghost:1})}

 /* aperçu d’expansion ou d’assaut : lien depuis la base choisie vers le point visé, et viseur */
 if(tgt&&(tgt.k==='foe'||tgt.k==='grow')){const x=X(tgt.x+.5),y=Y(tgt.y+.5),sb=tgt.src&&B[tgt.src];
  if(sb){const bx=X(sb.x+.5),by=Y(sb.y+.5);
   c.beginPath();c.moveTo(bx,by);c.lineTo(x,y);c.setLineDash([4,5]);c.lineWidth=1.5;c.strokeStyle='rgba(255,255,255,.7)';c.stroke();c.setLineDash([])}
  c.beginPath();c.arc(x,y,9*u,0,TAU);c.lineWidth=2;c.strokeStyle='#fff';c.stroke();
  c.beginPath();c.moveTo(x-14*u,y);c.lineTo(x-5*u,y);c.moveTo(x+5*u,y);c.lineTo(x+14*u,y);c.moveTo(x,y-14*u);c.lineTo(x,y-5*u);c.moveTo(x,y+5*u);c.lineTo(x,y+14*u);c.stroke()}

 /* survol (souris) en retrait de pixels : l’empreinte du pinceau */
 if(hv&&tgt&&(tgt.k==='trim'||tgt.k==='fort')){const ft=tgt.k==='fort',x=X(hv.x+.5),y=Y(hv.y+.5);const cb=tgt.brush===-1&&B[tgt.src];
  c.beginPath();if(cb)c.arc(X(cb.x+.5),Y(cb.y+.5),Math.round(Math.hypot(hv.x-cb.x,hv.y-cb.y))*s,0,TAU);else c.arc(x,y,(Math.max(0,tgt.brush|0)+.5)*s,0,TAU);c.fillStyle=ft?'rgba(110,226,255,.14)':'rgba(255,77,94,.12)';c.fill();
  c.setLineDash([4,4]);c.lineWidth=1.2;c.strokeStyle=ft?'rgba(160,236,255,.95)':'rgba(255,150,160,.9)';c.stroke();c.setLineDash([])}
 /* survol (souris) : où vous allez toucher */
 if(hv&&tgt&&((tgt.k==='aim'&&tgt.act==='grow')||tgt.k==='grow'||tgt.k==='bpick'||tgt.k==='new')){
  const x=X(hv.x+.5),y=Y(hv.y+.5);
  if(tgt.k==='bpick'||tgt.k==='new'){c.beginPath();c.arc(x,y,rb(Math.max(amt()*SOL,MIN))*s,0,TAU);c.fillStyle='rgba(255,255,255,.07)';c.fill();c.setLineDash([4,4]);c.lineWidth=1.2;c.strokeStyle='rgba(255,255,255,.5)';c.stroke();c.setLineDash([])}
  else{c.beginPath();c.arc(x,y,5*u,0,TAU);c.lineWidth=1.5;c.strokeStyle='rgba(255,255,255,.6)';c.stroke()}}

 /* pastilles de relation sur les frontières : un disque coupé en deux, la moitié tournée vers ma base = ma colère, l’autre = la sienne */
 if(!tgt||tgt.k==='own'||tgt.k==='rel')for(const q of BD){const bm=B[q.m],be=B[q.e];if(!bm||!be)continue;
  const x=X(q.x),y=Y(q.y),r=Math.max(5,6.5*u),th=Math.atan2(be.y-bm.y,be.x-bm.x),on=!!tgt&&tgt.k==='rel'&&tgt.a===q.m&&tgt.b===q.e;
  c.beginPath();c.arc(x,y,r+2*u,0,TAU);c.fillStyle='rgba(6,10,22,.78)';c.fill();
  c.beginPath();c.arc(x,y,r,th+Math.PI/2,th+Math.PI*1.5);c.closePath();c.fillStyle=ANG[RL(q.m,q.e)].c;c.fill();
  c.beginPath();c.arc(x,y,r,th-Math.PI/2,th+Math.PI/2);c.closePath();c.fillStyle=ANG[RL(q.e,q.m)].c;c.fill();
  c.beginPath();c.arc(x,y,r,0,TAU);c.lineWidth=on?2.4:1.2;c.strokeStyle=on?'#fff':'rgba(255,255,255,.75)';c.stroke()}
 for(const id in B)emblem(B[id],{sel:sel.has(id),cand:cand.has(id),dying:!!B[id].dm,main:(G.mn||{})[B[id].o]===id});
 for(const id in B){const b=B[id];if(b.dm)continue;const hit=G.att.some(q=>isA(q)&&q.t===id),t=(hit?'⚔ ':'🪖 ')+f(b.t|0),x=X(b.x+.5),y=Y(b.y+.5)+(RAY[rang(b.t)]*1.5+9)*u+11;
  c.font='700 12px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';const tw=c.measureText(t).width+12;
  rr(x-tw/2,y-9,tw,18,9);c.fillStyle='rgba(6,10,22,.9)';c.fill();c.lineWidth=1.5;c.strokeStyle=hit?'#ffd972':PAL[b.c].m;c.stroke();c.fillStyle='#fff';c.fillText(t,x,y+.5)}
 /* compte à rebours de chaque zone coupée (visible des deux camps) */
 if(OZ.length&&s>=2.2){const fs=Math.max(9,Math.min(15,s*1.6));c.font=`700 ${fs}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';
  for(const z of OZ){if(!B[z.id])continue;
   const sec=Math.max(0,Math.ceil((z.r*TICK-(now-snapAt))/1000)),t='⏳ '+sec+' s',x=X(z.lab%W+.5),y=Y((z.lab/W|0)+.5),tw=c.measureText(t).width+10;
   rr(x-tw/2,y-fs*.8,tw,fs*1.6,fs*.5);c.fillStyle='rgba(6,10,22,.82)';c.fill();
   c.fillStyle=sec<=8?'#ff8a8a':'#ffd972';c.fillText(t,x,y+.5)}}
}
/* boucle d’affichage : ne dessine que lorsque quelque chose a changé ou s’anime */
const raf=window.requestAnimationFrame?cb=>window.requestAnimationFrame(cb):cb=>setTimeout(()=>cb(performance.now()),16);
let ld=0;
const FPS=1000/60;   // 60 images par seconde au maximum, quel que soit l’écran
const loop=t=>{raf(loop);if(!box.classList.contains('on')||!(dirty||ani||gh.length||(orph&&t-ld>=110))||t-ld<FPS-1)return;ld=t-ld>2*FPS?t:ld+FPS;dirty=0;draw()};
raf(loop);
if(window.ResizeObserver)new ResizeObserver(()=>dirty=1).observe(cv);

const open=e=>{e.stopPropagation();box.classList.add('on');document.documentElement.style.overflow='hidden';seen=Date.now();listen();hud();if(!ready())msg('Connectez-vous pour jouer.','err')};
$('#x').onclick=()=>{showHelp(0);box.classList.remove('on');document.documentElement.style.overflow=''};
setInterval(listen,3000); /* la partie reprend dès qu’un joueur est connecté au site */
for(const id of['nav','bnav']){const nav=document.getElementById(id);if(!nav)continue;
 const b=document.createElement('button');b.type='button';b.className='tab';b.innerHTML='<span>⚔️</span> Empires';b.onclick=open;nav.append(b)}
})();
