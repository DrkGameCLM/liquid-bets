/* Empires v8 : module isolé (Shadow DOM). Utilise S, save, render, DB, ME, OWN, RO, firstSnap, DEVID du site.

   ÉQUILIBRAGE : TOUT DÉRIVE DE L’ARGENT INVESTI DANS CHAQUE BASE
   Soit x = mise ÷ 1 000 (la mise minimale). Pour une base de mise i :
   · disque de départ : rayon 2 → 4,4 cases (13 → 61 pixels) selon log10(x) ; son pixel central est le centre de la base ;
   · puissance   = x^0,30  (chaque ×10 de mise double la puissance) ;
   · vitesse     = x^0,10  (chaque ×10 de mise : +26 % de pixels par cycle, en expansion comme en assaut) ;
   · pixel libre = i ÷ 250 (le prix d’un pixel est proportionnel à la mise) ;
   · attaque et défense : multiplicateur ×1 → ×4 sur 10 niveaux ; le niveau n → n+1 coûte i × 8 % × 1,6^(n−1)
     (même prix en attaque et en défense ; la défense multiplie le prix des tentatives ennemies, l’attaque le divise) : coûts proportionnels à la mise, premiers niveaux bon marché, derniers niveaux chers ;
   · valeur d’une base = mise + améliorations + pixels payés : elle fixe le prix du centre. Sa part « récupérable » (les améliorations n’y comptent pas :
     c’est une dépense définitive) est celle qui est rendue à la suppression (80 %) et dont l’ennemi gagne la moitié à sa chute.
   Résultat : détruire une base à chances égales coûte ≈ 0,5 × sa valeur pour 0,5 × de gain (seuil de rentabilité à 50 %) ; l’assaut ne devient rentable
   qu’avec un avantage (niveaux, puissance), et ces niveaux sont de vraies dépenses pour les deux camps. Les mêmes proportions valent de 1 000 à plusieurs milliards.

   RÈGLES
   · Relief (fixe, identique pour les deux joueurs, calculé à partir d’une graine : rien n’est enregistré dans Firebase) :
     – MONTAGNES : infranchissables. On n’y construit pas, on ne s’y étend pas, on ne les prend pas. Des cols les traversent.
     – EAU (fleuve, affluent, rivière et lac) : infranchissable, exactement comme une montagne. On n’y construit pas, on ne s’y étend pas,
       on n’attaque pas à travers. On la contourne ou on passe par un gué (interruption de la rivière). L’expansion prend le plus court chemin.
   · Une base posée est un petit disque de pixels dont la taille dépend de la mise. La mise fixe sa vitesse, sa puissance,
     le prix de ses pixels et le coût de ses niveaux. Il n’y a PAS de limite de portée.
     À la pose, le disque doit laisser au moins ECART = 2 cases libres avec tout territoire, ami ou ennemi.
   · Tout passe par le menu : on sélectionne une de ses bases, on appuie sur « Étendre » (ou « Attaquer »), on touche
     la carte, on paie. Toucher le terrain libre ne propose plus de poser une base : « Construire une base » est
     une action du menu, comme « Étendre ».
   · Le territoire ne grandit jamais seul. Une expansion peut viser n’importe quel point libre, aussi loin que l’on veut :
     les pixels apparaissent UN PAR UN, d’abord en chemin depuis la base jusqu’au point touché, puis en zone autour de
     ce point, et nulle part ailleurs. Le chemin est payé comme le reste (un pixel = « coût/pixel » de la base).
   · « Agrandir » : au lieu de viser un point, on fait grandir TOUT LE TERRITOIRE d’une base tout autour d’elle, couche après
     couche (une couche = une case d’épaisseur, terrain libre uniquement, les voisins sont contournés). Le prix est celui
     des pixels réellement ajoutés : (pixels du pourtour) × (mise ÷ 250). Il croît donc avec la taille du territoire
     (pourtour plus long) et avec l’argent investi dans la base (pixel plus cher). Ce qui n’est pas utilisé est rendu.
   · Deux territoires qui se touchent ne se combattent jamais seuls : la frontière est un cessez-le-feu.
     Pour conquérir, on choisit la base qui attaque (elle doit toucher la cible), on touche une zone ennemie et on paie
     un assaut (l’argent devient de la « force »). Les pixels sont pris un par un, vers le point touché uniquement.
   · Chaque tentative d’un pixel consomme de la force. Elle réussit avec la probabilité r/(1+r), où
     r = puissance de la base attaquante / puissance de la base visée.
   · Une base tombe UNIQUEMENT quand un pixel ennemi s’empare de son centre exact (le pixel où elle a été posée) : il gagne la moitié
     de sa valeur, et la base qui a pris le centre annexe 50 % des pixels restants
     (pixels « nuls » : gratuits, sans valeur, ne rapportant rien au retrait ni à la suppression).
     Tenir son disque de départ ou une partie de son territoire ne suffit pas. Chaque tentative sur ce centre coûte
     TCOR × la valeur de la base ; les autres pixels, même ceux du disque de départ, se prennent au prix ordinaire.
   · Niveaux de colère : entre deux bases ennemies qui se touchent, chacune choisit, indépendamment, un niveau de colère de 0 (entente
     pacifique) à 4 (hostilité maximale) envers l’autre. La frontière est coupée en deux moitiés colorées, une par base. Ces niveaux sont
     purement visuels : aucun effet sur les combats, aucun ordre automatique.
   · Paix : une de mes bases et UNE base ennemie précise (où qu’elles soient) peuvent conclure un accord : l’une propose, l’autre accepte,
     chacune peut le rompre à tout moment (effet au bout de BRKS = 60 s). Tant qu’il dure, ces deux bases ne peuvent plus s’attaquer ; leurs relations avec toutes les
     autres bases ne changent pas. Un trait continu relie les deux bases sur la carte.
   · Base principale : chaque joueur peut en désigner UNE (purement visuel : emblème agrandi, couronne et anneau doré visibles de tous).
   · Lien : deux de mes bases peuvent être reliées (coût selon l’argent investi et le nombre de pixels de chacune des deux bases ; 3 liaisons au plus par base, rompues sans remboursement).
     Si l’une tombe (centre pris), chaque base qui lui était reliée reçoit en pixels libres autour de son territoire le quart du territoire que la base tombée tenait encore ;
     ces pixels s’ajoutent à sa valeur comme des pixels achetés (au plus le quart de la valeur de la base tombée).
   · Une base peut être supprimée : 80 % de sa valeur récupérable (mise + pixels payés, sans les améliorations) est rendu, et ses pixels disparaissent progressivement, de l’extérieur vers le centre.
     Les zones coupées encore en sursis ne sont pas remboursées.
   · Pixels coupés : un pixel doit rester relié au centre de sa base par des pixels de la même base. Une zone séparée (par un assaut ou un retrait) ne meurt plus aussitôt :
     elle a CUTS = 30 secondes pour être raccordée (expansion, reprise du passage à l’ennemi…), sinon ses pixels meurent sans remboursement ;
     la valeur de la base baisse alors du prix payé pour eux. Pendant le délai, la zone reste un territoire ordinaire (elle peut être attaquée, elle sert de point d’appui).
   · Retrait de pixels : on choisit précisément des pixels du territoire d’une de ses bases (jamais le centre) ; les pixels payés (expansions, agrandissements)
     sont remboursés à 80 % de leur prix, les autres sont retirés sans remboursement ; la valeur de la base baisse du prix payé.
   · Réinitialisation de la partie : réservée au propriétaire du site (OWN). Elle efface toutes les bases et tous les ordres des deux joueurs ;
     la valeur de chaque base et la force des ordres en cours sont rendues à leur propriétaire.
   · Assaut automatique : une de mes bases au contact d’une base ennemie l’attaque sans viser de zone : on ne choisit que la base ennemie et la somme.
     La conquête avance couche après couche depuis la frontière de contact ; le centre ennemi n’est jamais attaqué ; la force restante est rendue.
   · Création de pixels : on choisit un par un des cases libres qui touchent le territoire d’une base ; même prix qu’une expansion, apparition immédiate.
   · Pixels renforcés : on choisit précisément des pixels de son territoire (jamais le centre) et on paie RFC × le prix d’un pixel de la base par pixel
     (non remboursé). Une tentative ennemie sur un pixel renforcé coûte RFX = 2 fois plus. Un pixel renforcé qui change de main ou disparaît perd son renforcement. */
(()=>{'use strict';

/* ═════════ RÈGLES (sans interface) ═════════ */
const W=384,H=224,N=W*H,MIN=1000,MAX=10,MAXQ=3,LVL=10,TAU=Math.PI*2,
VER=9,       // version des règles : une partie enregistrée avec d’anciennes règles est remise à zéro (tout est remboursé), sauf v7 (voir assecher) et v8 (conservée telle quelle)
DMIN=12,     // distance minimale entre deux bases (cases)
ECART=2,     // cases libres exigées entre le disque d’une nouvelle base et tout territoire (le mien compris)
QPX=250,     // prix d’un pixel de terrain libre = mise de la base ÷ QPX (250 pixels de terrain = la mise de la base)
KP=1.2,      // une tentative sur un pixel ordinaire coûte KP × le prix du pixel de la base visée
TCOR=.5,    // une tentative sur le CENTRE d’une base coûte TCOR × sa valeur (valeur hors améliorations ; à chances égales : 2 tentatives, soit ≈ la valeur, pour un gain de la moitié)
FMIN=12,     // force minimale d’un assaut = FMIN tentatives sur la cible
CWAIT=3,     // le centre ne reçoit une tentative qu’après CWAIT cycles d’effort (≈ 11 s entre deux) : le défenseur a le temps de réagir
CMIN=3,      // force minimale d’un assaut visant un centre = CMIN tentatives sur ce centre
NANG=5,      // niveaux de colère : 0 = entente pacifique … 4 = hostilité maximale (purement visuel)
MM=4,        // multiplicateur maximal d’attaque / de défense (niveau 10)
UP0=.08,     // passer du niveau 1 au niveau 2 coûte 8 % de la mise de la base…
UPG=1.6,     // …puis chaque niveau coûte 1,6 fois le précédent
UDEF=1,    // la défense et l’attaque coûtent le même prix
SCRAPREF=.8, // une base supprimée rend SCRAPREF (80 %) de sa valeur récupérable
LIFE=960,    // durée maximale d’un ordre, en cycles de calcul
VASS=3,      // assaut : tentatives de base par cycle (plus petit = combats plus longs)
VASB=7,      // assaut : bonus maximal de tentatives pour une grosse somme engagée
ASLOW=2.5,   // tout ce qui avance pixel par pixel (assauts, expansions, agrandissements, démantèlement) est ASLOW fois plus lent
VEXP=5,      // expansion et agrandissement : pixels de base par cycle
VEXB=9,      // expansion et agrandissement : bonus maximal pour une grosse somme
TICK=1500,   // durée d’un cycle de calcul (ms) : c’est le réglage global de la vitesse des pixels
CUTS=30,     // délai (secondes de jeu) pour raccorder une zone coupée de son centre avant que ses pixels ne meurent
CUTC=Math.max(1,Math.round(CUTS*1000/TICK)),   // ce délai en cycles de calcul (30 s ÷ 1,5 s = 20) : compté en cycles, donc suspendu tant que personne n’est connecté
DMT=Math.round(4*ASLOW),   // un démantèlement dure DMT cycles
RMAXL=60,    // épaisseur maximale (en couches) prise en compte par un agrandissement
BRKS=60,     // préavis de rupture d’une paix (secondes de jeu)
BRKC=Math.round(BRKS*1000/TICK),
RGS=3,       // un agrandissement avance sur tout le pourtour : RGS fois plus de pixels par cycle qu’une expansion ciblée
MAXLK=3,     // une base peut être reliée à 3 autres bases (les siennes) au plus
RMREF=.8,    // retirer un pixel payé rend 80 % de son prix
ANX=.5,      // à la chute d’une base, part de ses pixels restants annexée par la base qui a pris son centre
RFX=2,       // une tentative sur un pixel RENFORCÉ coûte RFX fois plus cher à l’attaquant
RFC=.3,      // renforcer un pixel coûte RFC × le prix d’un pixel de la base (jamais remboursé)
SEED=0x2E1F5A47,   // graine du relief : la changer modifie montagnes et cours d’eau (augmenter alors VER)
IDS='abcdefghijklmnopqrst',
NOMS=['Avant-poste','Bastion','Citadelle','Forteresse','Palais impérial'];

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
gw=b=>xm(b.i)**.1,                        // vitesse (pixels par cycle) : ×10 de mise = ×1,26
pw=b=>xm(b.i)**.3,                        // puissance : ×10 de mise = ×2
ec=b=>Math.max(2,Math.round(b.i/QPX)),    // prix d’un pixel de terrain libre : proportionnel à la mise
aL=b=>(b.a|0)+1,dL=b=>(b.d|0)+1,          // niveaux 1..10 (stockés 0..9)
mul=l=>1+(MM-1)*(l-1)/(LVL-1),ATK=b=>mul(aL(b)),DEF=b=>mul(dL(b)),
up=(b,k)=>Math.ceil(b.i*UP0*UPG**(b[k]|0)*(k==='a'?1:UDEF)),   // coût du niveau suivant : proportionnel à la mise
odds=(a,v)=>{const r=pw(a)/pw(v);return r/(1+r)},   // les chances ne dépendent que de la richesse
/* les niveaux changent le PRIX d’une tentative : la défense le multiplie, l’attaque le divise */
lf=(a,v)=>DEF(v)/(a?ATK(a):1),
/* un pixel payé conquis sort de la valeur de sa base */
perte=(v,j,ac)=>{if(ac[j]==='1'&&paidPx(v)>0)v.s-=ec(v)},   // ac : « 1 » = pixel réellement acheté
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
pcost=v=>KP*ec(v),                        // tentative sur un pixel ordinaire de la base v
/* coût d’une tentative contre le pixel j de la base v : le centre coûte TCOR × la valeur de la base, tout le reste le prix ordinaire */
tc=(v,j,R)=>{const p=pcost(v);return(isCenter(v,j)?Math.max(p,TCOR*worth(v)):p)*(R&&R[j]==='1'?RFX:1)},   // R : les pixels renforcés (d.rn) ; un pixel renforcé coûte RFX fois plus
/* la base v est-elle tombée ? Oui si un pixel ennemi occupe son centre exact : retourne la base ennemie qui le tient (sinon null) */
conq=(B,g,v)=>{const w=B[g[v.y*W+v.x]];return w&&w.o!==v.o?w:null},
minF=(v,j,R,a)=>Math.max(MIN,Math.ceil((isCenter(v,j)?CMIN:FMIN)*tc(v,j,R)*lf(a,v))),
/* assaut automatique : force minimale = FMIN tentatives sur un pixel ordinaire de la base visée (le centre n’est tenté que si la force le permet) */
minA=(v,a)=>Math.max(MIN,Math.ceil(FMIN*pcost(v)*lf(a,v))),
/* renforcement : prix de k pixels dans la base b, et nombre de pixels renforcés que la base id tient encore */
fortCost=(b,k)=>k*Math.max(1,Math.ceil(ec(b)*RFC)),
rnOf=(d,id)=>{let n=0;const R=d.rn||'';for(let i=R.indexOf('1');i>=0;i=R.indexOf('1',i+1))if(d.g[i]===id)n++;return n},
/* nombre de pixels NULS (annexés, sans aucune valeur) que la base id tient */
nlOf=(d,id)=>{let n=0;const L=d.nl||'';for(let i=L.indexOf('1');i>=0;i=L.indexOf('1',i+1))if(d.g[i]===id)n++;return n},
/* mise minimale d’une expansion = chemin jusqu’au point visé + une petite zone */
needG=(b,pl)=>Math.ceil((pl+6)*ec(b)),
/* ordres de croissance (expansion ciblée « g » ou agrandissement tout autour « r ») et ordres d’assaut */
isE=q=>q.k==='g'||q.k==='r',isA=q=>!isE(q),
/* agrandissement : mise minimale = une couche complète ; nombre de couches (fractionnaire) que px pixels permettent */
needR=(b,P)=>Math.ceil(P.cum[1]*ec(b)),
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
 if(!d.eq){for(const id in d.b){const b=d.b[id];for(let l=0;l<(b.d|0);l++)b.s=(b.s||b.i)+up({i:b.i,d:l},'d')-Math.ceil(b.i*UP0*UPG**l*.85)}d.eq=1}
 if(d.v===7&&(d.g||'').length===N)assecher(d);   // partie en cours : elle est conservée, seule l’eau est vidée
 if(d.v===8&&(d.g||'').length===N)d.v=9;   // v9 (pixels nuls) : rien à convertir, la partie est conservée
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
  const r=Math.min(lost[id],paidPx(b))*ec(b);if(r){b.s-=r;d.rf[b.o]=(d.rf[b.o]||0)+r}}
 d.att=d.att.filter(q=>{if(q.k!=='g')return true;d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f);return false});
 d.g=g.join('');d.rn=rn.join('');d.cu=cu.join('');d.v=8;d.maj=1}

/* Réinitialisation complète de la partie, RÉSERVÉE AU PROPRIÉTAIRE (owner = vrai seulement pour son compte).
   Carte vierge ; la valeur de chaque base et la force des ordres en cours sont rendues à leur propriétaire (comme lors d’un changement de
   version des règles). Les bases déjà en démantèlement ont été remboursées au moment de leur suppression : elles ne le sont pas une seconde fois.
   Les gains et remboursements déjà en attente (d.w, d.e, d.rf) sont conservés : chaque joueur les récupère normalement. */
function resetGame(d,owner){
 if(owner!==true)return'Seul le propriétaire peut réinitialiser la partie.';
 for(const id in d.b){const b=d.b[id];if(!b.dm)d.e[b.o]=(d.e[b.o]||0)+Math.floor(b.s||b.i||0)}
 for(const q of d.att)d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f||0);
 d.g=BLANK;d.b={};d.att=[];d.rel={};d.pc={};d.mn={};d.lk={};d.rn='0'.repeat(N);d.nl='0'.repeat(N);d.cu='0'.repeat(N);d.h='';d.n=(d.n|0)+1;d.rs=(d.rs|0)+1;   // rs : compteur de réinitialisations (prévient l’autre joueur)
 return''}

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
 if(!(n>=MIN))return'Minimum '+f(MIN)+'.';
 if(TR[y*W+x]===1)return'Impossible de construire sur une montagne.';
 if(TR[y*W+x]===2)return'Impossible de construire dans l’eau.';
 if(L.filter(b=>b.o===o).length>=MAX)return MAX+' bases maximum.';
 if(cell&&cell.o!==o)return'Zone ennemie : attaquez-la plutôt.';
 if(L.some(b=>Math.hypot(b.x-x,b.y-y)<DMIN))return'Trop près d’une autre base ('+DMIN+' cases minimum).';
 if(tropPres(d,disque(d.g,x,y,n)))return'Trop près d’un territoire : laissez au moins '+ECART+' pixels libres autour du disque.';
 if(!IDS.split('').some(k=>!B[k]))return'Plus d’emplacement libre.';
 return''}

/* une base démarre avec un petit disque dont la taille dépend de la mise ; ce disque est centré sur le pixel où la base a été posée */
function build(d,o,c,x,y,n){
 const e=buildErr(d,o,x,y,n);if(e)return e;
 const id=IDS.split('').find(k=>!d.b[k]),g=d.g.split(''),cu=d.cu.split(''),nl=d.nl.split(''),ac=d.ac.split('');
 d.b[id]={o,c,x,y,i:n,s:n,a:0,d:0};
 for(const j of disque(d.g,x,y,n)){g[j]=id;cu[j]='0';nl[j]='0';ac[j]='0'}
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
function scrapGain(d,id){const b=d.b[id];return Math.floor(Math.max(0,worth(b)-coupes(d,id).m*ec(b))*SCRAPREF)}

/* suppression d’une base : ordres annulés (force restituée), SCRAPREF (80 %) de sa valeur récupérable rendu (mise + pixels payés, sans les améliorations),
   puis les pixels disparaissent cycle après cycle (la base, en démantèlement, ne peut plus être attaquée) */
function scrap(d,o,id){
 const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Démantèlement déjà en cours.';
 if(d.att.some(q=>isA(q)&&q.t===id))return'Impossible : cette base est attaquée.';
 d.att=d.att.filter(q=>{if(q.s!==id)return true;d.e[o]=(d.e[o]||0)+Math.floor(q.f);return false});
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
 if(!(n>=needG(b,pl)))return'Mise minimale pour ce point : '+f(needG(b,pl))+' (chemin de '+pl+' pixels).';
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
 if(!(n>=needR(b,P)))return'Mise minimale pour une couche : '+f(needR(b,P))+'.';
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
 if(n<minF(v,j,d.rn,a))return'Force minimale contre cette cible : '+f(minF(v,j,d.rn,a))+'.';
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
 if(!(n>=minA(v,a)))return'Force minimale contre cette cible : '+f(minA(v,a))+'.';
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
 const ok=j=>g[j]===q.t,pr=odds(a,v),fr=front(g,q,ok,null),c0=tc(v,q.y*W+q.x,rn);
 if(!fr.F.length)return++q.z<3;
 q.z=0;
 /* effort par cycle, proportionnel à la vitesse de la base attaquante ; le centre de la base visée n’a droit qu’à une tentative tous les CWAIT cycles d’effort */
 const u=Math.round((VASS+Math.min(VASB,Math.floor(q.f/c0/200)))*gw(a)),cc=CWAIT*u;   // cc : effort d’une tentative sur le centre
 q.w=(q.w||0)+u/ASLOW;   // l’effort non utilisé se reporte d’un cycle à l’autre
 while(q.w>=1&&fr.F.length){
  const i=fr.best(),j=fr.F[i];
  if(!ok(j)||!nb(j).some(m=>g[m]===q.s)){fr.take(i);q.w--;continue}
  const c=tc(v,j,rn)*lf(a,v),core=isCenter(v,j);
  if(core&&q.w<cc)break;
  if(q.f<c)return false;
  q.w-=core?cc:1;q.f-=c;
  if(Math.random()<pr){if(!core)perte(v,j,ac);ac[j]='0';g[j]=q.s;rn[j]='0';cu[j]='0';nl[j]='0';fr.take(i);for(const m of nb(j))fr.add(m);   // un pixel conquis perd son renforcement
   if(core)return false}}      // centre pris = base tombée (voir sim) : l’assaut s’arrête et la force restante est rendue
 return++q.n<LIFE*ASLOW&&q.f>=1}

/* Assaut automatique : aucun point visé, aucune direction. Le front est toute la frontière de contact ; on prend d’abord les cases les plus
   entourées par la base attaquante (les creux se comblent, la ligne avance couche après couche). Le CENTRE ennemi n’est jamais attaqué. */
function sweep(d,g,q,rn,cu,nl,ac){
 const v=d.b[q.t],a=d.b[q.s],pr=odds(a,v),core=v.y*W+v.x,F=new Set(),
  ok=j=>g[j]===q.t&&j!==core&&nb(j).some(m=>g[m]===q.s),
  score=j=>{const x=j%W,y=j/W|0;let n=0;
   for(let Y=Math.max(0,y-1);Y<=Math.min(H-1,y+1);Y++)for(let X=Math.max(0,x-1);X<=Math.min(W-1,x+1);X++)if(g[Y*W+X]===q.s)n++;
   return n-(rn[j]==='1'?20:0)+Math.random()};   // renforcés : en dernier
 for(let j=0;j<N;j++)if(g[j]===q.s)for(const m of nb(j))if(ok(m))F.add(m);
 if(!F.size)return++q.z<3;
 q.z=0;
 q.w=(q.w||0)+Math.round((VASS+Math.min(VASB,Math.floor(q.f/pcost(v)/200)))*gw(a))/ASLOW;
 while(q.w>=1&&F.size){q.w--;
  let j=-1,best=-Infinity;for(const k of F){const t=score(k);if(t>best){best=t;j=k}}
  const c=tc(v,j,rn)*lf(a,v);
  if(q.f<c)return false;
  q.f-=c;
  if(Math.random()<pr){perte(v,j,ac);ac[j]='0';g[j]=q.s;rn[j]='0';cu[j]='0';nl[j]='0';F.delete(j);for(const m of nb(j))if(ok(m))F.add(m)}}
 return++q.n<LIFE*ASLOW&&q.f>=1}

/* Une expansion, pixel par pixel : à chaque cycle, la base choisie prend, UNE case à la fois, la case libre du
   front la plus proche du point touché. Sans résistance : chaque pixel coûte « ec » et s’ajoute à la valeur de la base.
   La vitesse dépend de la mise de la base. */
function spread(d,g,q,ac){
 const b=d.b[q.s];if(!b||b.dm)return false;
 const e=ec(b),ok=j=>g[j]==='.',fr=front(g,q,ok,null,true);
 if(!fr.F.length)return++q.z<3;
 q.z=0;
 q.w=(q.w||0)+Math.round((VEXP+Math.min(VEXB,Math.floor(q.f/e/150)))*gw(b))/ASLOW;
 while(q.w>=1&&fr.F.length){q.w--;
  if(q.f<e)return false;
  const j=fr.take(fr.best());
  if(!ok(j))continue;
  q.f-=e;b.s+=e;g[j]=q.s;ac[j]='1';
  for(const m of nb(j))fr.add(m)}
 return++q.n<LIFE*ASLOW&&q.f>=e}

/* Un agrandissement, pixel par pixel : à chaque cycle, la base prend les cases libres les plus proches de son territoire,
   donc couche après couche et tout autour. Mêmes prix que l’expansion ciblée (chaque pixel s’ajoute à la valeur de la base),
   mais le front est plus large : RGS fois plus de pixels par cycle. L’ordre s’arrête quand la force est épuisée ou
   qu’il n’y a plus de terrain libre accessible ; le reste est rendu. */
function swell(d,g,q,ac){
 const b=d.b[q.s];if(!b||b.dm)return false;
 const e=ec(b),P=ringPlan(g,q.s);
 if(!P.cells.length)return false;
 q.w=(q.w||0)+Math.round((VEXP+Math.min(VEXB,Math.floor(q.f/e/150)))*gw(b)*RGS)/ASLOW;
 for(const j of P.cells){
  if(q.w<1||q.f<e)break;
  q.w--;q.f-=e;b.s+=e;g[j]=q.s;ac[j]='1'}
 return++q.n<LIFE*ASLOW&&q.f>=e}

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
 for(const id in dead){const b=B[id],m=Math.min(ach[id]|0,paidPx(b));b.s-=m*ec(b);lost[b.o]=(lost[b.o]|0)+dead[id]}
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
 for(const q of d.att.sort(()=>Math.random()-.5)){if(q.k==='g'?spread(d,g,q,ac):q.k==='r'?swell(d,g,q,ac):raid(d,g,q,rn,cu,nl,ac))run.push(q);else d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f)}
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
  if(v){d.w[v.o]=(d.w[v.o]||0)+Math.floor(worth(b)/2);const lps=linksOf(d,id);let cnt=0;delete B[id];
   let tot=0;for(let j=0;j<N;j++)if(g[j]===id){tot++;if(nl[j]!=='1')cnt++}   // tot : tout le territoire restant ; cnt : sans les pixels nuls (pour les liens)
   annex(g,rn,cu,nl,id,b,g[b.y*W+b.x],tot,ac);
   for(let j=0;j<N;j++)if(g[j]===id){g[j]='.';cu[j]='0';nl[j]='0'}   // le reste redevient terrain libre
   /* liens : chacune des bases reliées (3 au plus) reçoit le quart du territoire que la base tombée tenait encore, en pixels libres autour du sien */
   for(const lp of lps){const L2=B[lp];if(L2&&!L2.dm&&L2.o===b.o){const PL=ringPlan(g,lp),q4=Math.min(PL.cells.length,Math.floor(cnt/4));const np=Math.min(q4,Math.floor(worth(b)/4/ec(L2)));for(let i=0;i<q4;i++){g[PL.cells[i]]=lp;ac[PL.cells[i]]=i<np?'1':'0'}
    /* ces pixels comptent comme achetés au prix de la base qui les reçoit, sans dépasser le quart de la valeur de la base tombée
       (sinon une petite base reliée à une très grosse ferait apparaître de l’argent) */
    L2.s+=np*ec(L2)}}
   d.att=d.att.filter(q=>{if(q.t!==id&&q.s!==id)return true;d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f);return false})}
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
  d.att=d.att.filter(q=>{if(!isA(q)||!((q.s===a&&q.t===b)||(q.s===b&&q.t===a)))return true;d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f);return false});return''}
 return'Action inconnue.'}
/* ───── BASE PRINCIPALE et LIENS entre deux de mes bases ───── */
const LKC=.05,  // un lien coûte 5 % de l’argent investi dans chacune des deux bases (valeur : mise + améliorations + pixels payés)…
LKP=.1;         // …plus 10 % de la valeur de leur territoire (nombre de pixels × prix du pixel de la base) ; au moins la mise minimale
function pxOf(g,id){let n=0;for(const ch of g)if(ch===id)n++;return n}
/* les deux parts du prix : [argent investi, territoire] — elles grandissent avec la richesse ET l’étendue des deux bases */
function linkParts(d,a,b){const A=d.b[a],V=d.b[b];
 return[LKC*((A.s||A.i)+(V.s||V.i)),LKP*((pxOf(d.g,a)-nlOf(d,a))*ec(A)+(pxOf(d.g,b)-nlOf(d,b))*ec(V))]}
function linkCost(d,a,b){const p=linkParts(d,a,b);return Math.max(MIN,Math.ceil(p[0]+p[1]))}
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
paidPx=b=>Math.max(0,Math.round(((b.s||b.i)-b.i-upSpent(b))/ec(b))),            // pixels payés encore comptés dans la valeur de la base
trimRefund=(b,k)=>{const m=Math.min(k,paidPx(b));return{m,gain:Math.round(m*ec(b)*RMREF*10)/10}};   // k pixels retirés : m remboursés (80 % du prix, centimes compris)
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
 b.s-=m*ec(b);
 d.rf=d.rf||{};if(gain)d.rf[o]=(d.rf[o]||0)+gain;
 if(out){out.k=set.length;out.m=m;out.gain=gain}
 d.maj=1;return''}
/* ───── PIXELS RENFORCÉS ─────
   d.rn : une chaîne de N caractères (« 1 » = pixel renforcé), comme d.g. Une tentative ennemie contre un pixel renforcé coûte RFX fois plus (voir tc).
   Renforcer coûte RFC × le prix d’un pixel de la base, par pixel ; cet argent n’entre ni dans la valeur de la base ni dans un remboursement.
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
 const cost=fortCost(b,set.length);
 if(!(n>=cost))return'Le prix a changé : '+f(cost)+' pour '+f(set.length)+' pixel'+(set.length>1?'s':'')+'.';
 const rn=d.rn.split('');for(const j of set)rn[j]='1';d.rn=rn.join('');
 if(n>cost)d.e[o]=(d.e[o]||0)+Math.floor(n-cost);
 return''}
/* ───── CRÉATION DE PIXELS, UN PAR UN ─────
   linked : parmi les cases de list, celles qui sont libres et touchent (par un côté) le territoire de la base id, directement
   ou par d’autres cases de la liste : jamais de pixel isolé. Prix d’un pixel = celui d’une expansion. */
function linked(g,id,list){
 const P=new Set(list.filter(j=>Number.isInteger(j)&&j>=0&&j<N&&g[j]==='.')),
  Q=[...P].filter(j=>nb(j).some(m=>g[m]===id)),S=new Set(Q);
 for(let h=0;h<Q.length;h++)for(const m of nb(Q[h]))if(P.has(m)&&!S.has(m)){S.add(m);Q.push(m)}
 return Q}
const addCost=(b,L)=>L.length*ec(b);
function addPx(d,o,id,list,n){
 const b=d.b[id];
 if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 const set=Array.isArray(list)?linked(d.g,id,list):[];
 if(!set.length)return'Ces pixels ne sont plus libres ou ne touchent plus votre territoire.';
 const cost=addCost(b,set);
 if(!(n>=cost))return'Le prix a changé : '+f(cost)+'.';
 const g=d.g.split(''),cu=d.cu.split('');
 const ac=d.ac.split('');for(const j of set){g[j]=id;cu[j]='0';ac[j]='1'}d.ac=ac.join('');
 d.g=g.join('');d.cu=cu.join('');b.s+=set.length*ec(b);
 if(n>cost)d.e[o]=(d.e[o]||0)+Math.floor(n-cost);   // case prise entre-temps : la différence est rendue
 d.maj=1;return''}
/* ═════════ FIN DES RÈGLES ═════════ */

/* ═════════ INTERFACE ═════════ */
const PAL=[{m:'#3d8bff',l:'#a9d0ff',d:'#10306f',f:'rgba(61,139,255,.8)',g:'rgba(61,139,255,.13)'},
 {m:'#ff4d5e',l:'#ffadb4',d:'#6b1220',f:'rgba(255,77,94,.8)',g:'rgba(255,77,94,.13)'}],
TIERC=['#aab6cf','#e0a56a','#f2f5ff','#ffd54a','#fff1bd'],ATKC='#ffa94d',DEFC='#d3e2ff',GOLD='#ffd54a',LKCOL='#c49bff',NULCOL='#e6ff3d';
/* niveaux de colère (0 → 4) : nom, courte description, couleur de la moitié de frontière correspondante */
const ANG=[{n:'Entente pacifique',t:'Cessez-le-feu serein',c:'#5fe0a0'},{n:'Méfiance',t:'Prudence et froideur',c:'#d4e45a'},
 {n:'Tension',t:'Les rapports se durcissent',c:'#ffb347'},{n:'Colère',t:'Rancune ouverte',c:'#ff6a3d'},
 {n:'Hostilité maximale',t:'Guerre ouverte',c:'#ff2d4e'}];
const K=n=>new Intl.NumberFormat('fr-FR',{notation:'compact',maximumFractionDigits:1}).format(n),
x1=n=>n.toFixed(1).replace('.',','),
nom=(b,id)=>NOMS[tier(b.i)]+' '+id.toUpperCase(),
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
   <div class="amt" id="amrow" hidden><label id="amlab" for="am">Montant à investir</label>
    <div class="field"><i class="coin"></i><input id="am" type="number" min="1" step="1" value="10000" inputmode="numeric"></div>
    <div class="chips" id="chips"></div></div>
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
    .then(r=>{if(r){const p=pre;pre='';pay(-(r.w+r.e+r.rf));msg(p+[r.w?'Base ennemie détruite : +'+f(r.w):'',r.e?'Force restituée : +'+f(r.e):'',r.rf?'Remboursement : +'+f(r.rf):''].filter(Boolean).join(' / '),'ok')}})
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
chipsHTML=l=>l.map(([t,v])=>`<button data-a="setv" data-v="${v}">${t}</button>`).join(''),
moneyChips=()=>chipsHTML([[K(1e3),1e3],[K(1e4),1e4],[K(1e5),1e5],[K(1e6),1e6],[K(1e7),1e7],['Max','max']]);

function hud(){
 dirty=1;if(tgt)rsAsk=0;
 const B=G.b,me=ME_(),m=mine(),e=1-m,cn=[0,0],pxc={};
 for(const k of G.g){const b=B[k];if(b){cn[b.c]++;pxc[k]=(pxc[k]|0)+1}}
 const L=Object.values(B),nm=L.filter(b=>b.o===me).length,ne=L.length-nm,pm=cn[m]*100/LAND,pe=cn[e]*100/LAND;
 put($('#sc'),`<div class="sb"><i style="width:${pm}%;background:${PAL[m].m};box-shadow:0 0 12px ${PAL[m].m}"></i><s></s><i style="width:${pe}%;background:${PAL[e].m}"></i></div>
  <div class="sl"><span><b style="color:${PAL[m].l}">${x1(pm)} %</b><small>Vous · ${nm}/${MAX} bases</small></span>
  <span><small>Adversaire · ${ne} base${ne>1?'s':''}</small><b style="color:${PAL[e].l}">${x1(pe)} %</b></span></div>`);
 $('#bal').textContent=f(S.bal);
 $('.o').style.setProperty('--me',PAL[m].m);

 /* ordres en cours : assauts et expansions */
 const olab=q=>q.k==='g'?'🌱 Expansion '+(B[q.s]?nom(B[q.s],q.s):''):q.k==='r'?'◎ Agrandissement '+(B[q.s]?nom(B[q.s],q.s):''):q.k==='a'?'⚔ Auto · '+(B[q.t]?nom(B[q.t],q.t):'Cible'):'⚔ '+(B[q.t]?nom(B[q.t],q.t):'Cible');
 put(ops,G.att.filter(q=>q.o===me).map(q=>`<span class="pill">${olab(q)} ${Math.round(100*q.f/q.m)} %<button data-a="rc" data-u="${q.u}" aria-label="Rappeler l’ordre">✕</button></span>`).join('')
  +G.att.filter(q=>isA(q)&&q.o!==me&&B[q.t]&&B[q.t].o===me).map(q=>`<span class="pill bad">⚠ ${nom(B[q.t],q.t)} est attaquée</span>`).join(''));

 /* la sélection doit rester valide */
 const alive=id=>!!(B[id]&&B[id].o===me&&!B[id].dm);
 if(tgt&&tgt.k==='link'){if(tgt.a&&!alive(tgt.a))tgt.a=null;if(tgt.b&&!alive(tgt.b))tgt.b=null}
 if(tgt&&tgt.k==='peace'){if(tgt.a&&!alive(tgt.a))tgt.a=null;const e0=B[tgt.b];if(tgt.b&&!(e0&&e0.o!==me&&!e0.dm))tgt.b=null}
 if(tgt){const k=tgt.k;
  if((k==='own'&&!(B[tgt.id]&&B[tgt.id].o===me))||(k==='aim'&&!alive(tgt.id))||(k==='grow'&&!alive(tgt.src))||(k==='ring'&&!alive(tgt.src))||(k==='foe'&&!(B[tgt.id]&&B[tgt.id].o!==me))
  ||((k==='trim'||k==='fort'||k==='add'||k==='auto')&&!alive(tgt.src))
  ||(k==='rel'&&!(alive(tgt.a)&&B[tgt.b]&&B[tgt.b].o!==me&&!B[tgt.b].dm&&touching(G,me,tgt.a).includes(tgt.b))))tgt=null}
 /* retrait de pixels : un pixel que la base n’a plus (pris par l’ennemi, par exemple) sort de la sélection */
 if(tgt&&(tgt.k==='trim'||tgt.k==='fort'))for(const j of[...tgt.sel])if(G.g[j]!==tgt.src||(tgt.k==='fort'&&G.rn[j]==='1')||(tgt.k==='trim'&&G.cu[j]!=='0'))tgt.sel.delete(j);
 if(tgt&&tgt.k==='add')tgt.sel=new Set(linked(G.g,tgt.src,[...tgt.sel]));
 /* assaut automatique : la cible choisie doit toujours toucher la base qui attaque */
 if(tgt&&tgt.k==='auto'&&tgt.dst&&!touching(G,me,tgt.src).includes(tgt.dst))tgt.dst=null;
 const ownIds=Object.keys(B).filter(alive).sort(),n=amt(),k=tgt?tgt.k:'',
 xb=`<button class="ico sm" data-a="x" aria-label="Annuler">${I.x}</button>`,
 lvl=b=>'Att. '+aL(b)+' · Déf. '+dL(b),
 pickb=(id,sel,a,info,dis)=>{const b=B[id];return`<button class="pick${sel?' on':''}" data-a="${a}" data-id="${id}"${dis?' disabled':''}><i class="dot" style="background:${PAL[b.c].m}"></i><b>${nom(b,id)}</b><small>${info}</small></button>`},
 ringInfo=id=>{const P=ringView(id);return P.cells.length?'1 couche : '+f(needR(B[id],P)):'bloquée'},
 /* ligne « relation » entre ma base a et la base ennemie b : mon niveau en texte, puis les deux moitiés (moi | lui) */
 relRow=(a,b,full)=>{const l1=RL(a,b);
  return`<button class="pick" data-a="rel" data-src="${a}" data-id="${b}"><i class="dot" style="background:${PAL[B[b].c].m}"></i><b>${full?nom(B[a],a)+' ↔ ':''}${nom(B[b],b)}</b><small>${ANG[l1].n}</small><span class="rp" title="Moitié de gauche : votre colère · moitié de droite : la sienne"><i style="background:${ANG[l1].c}"></i><i style="background:${ANG[RL(b,a)].c}"></i></span></button>`};
 let head='',body='',cta='',am=null,hint='';

 if(k==='own'){
  const b=B[tgt.id],dying=!!b.dm,hit=G.att.some(q=>isA(q)&&q.t===tgt.id),foes=touching(G,me,tgt.id),nl=linksOf(G,tgt.id).length,
   rend=dying?0:scrapGain(G,tgt.id),mort=dying?0:coupes(G,tgt.id).n;
  const line=(key,ico,name,col,lv_,cur)=>{const mx=lv_>=LVL,p=up(b,key);
   return`<div class="row"><div class="rh"><span style="color:${col}">${ico} ${name}</span><b>Niv. ${lv_}<small>/${LVL}</small></b><em>×${x1(cur)}${mx?'':' puis ×'+x1(mul(lv_+1))}</em></div>${pips(lv_,col)}
   <button class="up" data-a="${key}"${mx||dying||S.bal<p?' disabled':''}>${mx?'Niveau max':'Améliorer<br>'+f(p)}</button></div>`};
  const del=dying?`<div class="warn">Démantèlement en cours : les pixels disparaissent…</div>`
   :tgt.del?`<div class="warn">Supprimer définitivement cette base ? Vous récupérez <b>${Math.round(SCRAPREF*100)} %</b> de la valeur de la base : <b>${f(rend)}</b> (mise et pixels payés ; les améliorations d’attaque et de défense ne sont pas remboursées).${mort?` <b>Les ${f(mort)} px coupés de la base ne sont pas remboursés.</b>`:''} Ses pixels disparaîtront et ses ordres en cours seront annulés (force restituée).</div>
    <div class="two"><button class="dng" data-a="del2">Oui, supprimer</button><button data-a="del0">Annuler</button></div>`
   :`<button class="dng" data-a="del1"${hit?' disabled':''}>${I.bin} Supprimer cette base · récupérer ${f(rend)}</button>${hit?'<small>Impossible tant que la base est attaquée.</small>':''}`;
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>${nom(b,tgt.id)}<small>${f(b.s)} investis · ${f(pxc[tgt.id]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`<div class="tiles">
    <button class="tile exp" data-a="go" data-v="grow"${dying?' disabled':''}><span class="tic">${I.exp}</span><b>Étendre</b><small>Choisir une zone sur la carte, sans limite de portée</small></button>
    <button class="tile rng" data-a="go" data-v="ring"${dying?' disabled':''}><span class="tic">${I.rng}</span><b>Agrandir</b><small>Tout autour de la base, couche par couche</small></button>
    <button class="tile atk wide" data-a="go" data-v="atk"${dying||!foes.length?' disabled':''}><span class="tic">${I.atk}</span><span><b>Attaquer</b><br><small>${foes.length?foes.length+' base'+(foes.length>1?'s':'')+' ennemie'+(foes.length>1?'s':'')+' au contact':'Aucun contact ennemi'}</small></span></button>
    <button class="tile atk wide" data-a="go" data-v="auto"${dying||!foes.length?' disabled':''}><span class="tic">${I.aut}</span><span><b>Attaque automatique</b><br><small>${foes.length?'Choisir la base ennemie : les pixels avancent seuls':'Aucun contact ennemi'}</small></span></button>
    <button class="tile frt wide" data-a="go" data-v="fort"${dying?' disabled':''}><span class="tic">${I.frt}</span><span><b>Renforcer des pixels</b><br><small>Vous choisissez lesquels · ×${RFX} de résistance aux attaques</small></span></button>
    <button class="tile exp wide" data-a="go" data-v="add"${dying?' disabled':''}><span class="tic">${I.add}</span><span><b>Créer des pixels</b><br><small>Un par un, collés à votre territoire</small></span></button>
    <button class="tile trm wide" data-a="go" data-v="trim"${dying||hit?' disabled':''}><span class="tic">${I.ers}</span><span><b>Retirer des pixels</b><br><small>${hit?'Impossible tant que la base est attaquée':'Vous choisissez lesquels · 80 % du prix des pixels payés remboursés'}</small></span></button></div>
   <div class="st"><span>Expansion <b>×${x1(gw(b))}</b></span><span>Puissance <b>×${x1(pw(b))}</b></span><span>Pixel <b>${f(ec(b))}</b></span><span>Cœur <b>${dcells(b).length} px</b></span><span>Pixels payés <b>${f(paidPx(b))}</b></span><span>Renforcés <b>${f(rnOf(G,tgt.id))}</b></span><span>Nuls <b>${f(nlOf(G,tgt.id))}</b></span></div>
   <div class="sec"><span class="lab">Améliorations</span>${line('a',I.sw,'Attaque',ATKC,aL(b),ATK(b))}${line('d',I.sh,'Défense',DEFC,dL(b),DEF(b))}</div>
   ${foes.length?`<div class="sec"><span class="lab">Relations aux frontières</span><div class="picks">${foes.map(id=>relRow(tgt.id,id,0)).join('')}</div><small>Niveau de colère, côté gauche : vous · côté droit : l’adversaire. Purement visuel.</small></div>`:''}
   <button class="pick" data-a="peace" data-id="${tgt.id}"${dying?' disabled':''}>🕊 <b>Paix</b><small>avec une base ennemie</small></button>
   <button class="pick" data-a="link" data-id="${tgt.id}"${dying||ownIds.length<2?' disabled':''}>🔗 <b>Lien</b><small>${nl?nl+'/'+MAXLK+' lien'+(nl>1?'s':'')+' · gérer':'relier à une autre de vos bases'}</small></button>
   <button class="pick${(G.mn||{})[me]===tgt.id?' on':''}" data-a="main" data-id="${tgt.id}"${dying?' disabled':''}>👑 <b>${(G.mn||{})[me]===tgt.id?'Retirer le rang de base principale':'Désigner comme base principale'}</b></button>
   ${del}`;
 }else if(k==='pick'){
  const atk=tgt.act==='atk'||tgt.act==='auto',rg=tgt.act==='ring';
  head=`<div class="ch"><h3>${atk?'Quelle base attaque ?':rg?'Quelle base s’agrandit ?':'Quelle base s’étend ?'}<small>Sélectionnez une de vos bases</small></h3>${xb}</div>`;
  body=`${steps(atk?['Base','Cible','Force']:rg?['Base','Montant']:['Base','Zone','Montant'],0)}
   <p class="lead">Touchez <b>une de vos bases</b> sur la carte, ou choisissez-la ici.</p>
   <div class="picks">${ownIds.length?ownIds.map(id=>{const t=atk?touching(G,me,id).length:0;
    return pickb(id,0,'pickb',atk?(t?t+' ennemi'+(t>1?'s':'')+' au contact':'aucun contact'):rg?ringInfo(id):lvl(B[id]),atk?!t:rg&&!ringView(id).cells.length)}).join(''):'<div class="note">Vous n’avez aucune base.</div>'}</div>`;
  hint=atk?'Touchez la base qui attaque':rg?'Touchez la base qui doit s’agrandir':'Touchez la base qui doit s’étendre';
 }else if(k==='aim'){
  const b=B[tgt.id],atk=tgt.act==='atk',foes=tgt.foes=atk?touching(G,me,tgt.id):[];
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>${atk?'Attaquer':'Étendre'} depuis ${nom(b,tgt.id)}<small>${f(pxc[tgt.id]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(atk?['Base','Cible','Force']:['Base','Zone','Montant'],1)}
   ${atk?`<p class="lead">Touchez sur la carte la <b>zone ennemie</b> à conquérir : vos pixels avanceront un par un jusqu’à ce point. Pour <b>détruire</b> une base, il faut prendre son <b>centre exact</b> : touchez son emblème.</p>
    ${foes.length?`<div class="sec"><span class="lab">Bases ennemies au contact</span><div class="picks">${foes.map(id=>`<button class="pick" data-a="foe" data-id="${id}"><i class="dot" style="background:${PAL[B[id].c].m}"></i><b>${nom(B[id],id)}</b><small>Viser le centre</small></button>`).join('')}</div></div>`:'<div class="warn">Cette base ne touche aucune base ennemie.</div>'}`
   :`<p class="lead">Touchez sur la carte <b>l’endroit où vous voulez vous étendre</b>. Aucune limite de portée : un chemin est créé pixel par pixel jusqu’à ce point, puis la zone se remplit autour de lui.</p>`}
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base ${atk?'qui attaque':'qui s’étend'}</span><div class="picks">${ownIds.map(id=>pickb(id,tgt.id===id,'src',lvl(B[id]))).join('')}</div></div>`:''}`;
  hint=atk?'Touchez la zone ennemie à attaquer':'Touchez la carte où vous voulez vous étendre';
 }else if(k==='grow'){
  const b=B[tgt.src],pl=pathLen(G,tgt.src,tgt.x,tgt.y),e_=ec(b),need=pl<Infinity?needG(b,pl):0,
   err=expandErr(G,me,tgt.src,tgt.x,tgt.y,n)||(n>S.bal?'Solde insuffisant.':''),
   zone=pl<Infinity?Math.max(0,Math.floor(n/e_)-pl):0,dist=Math.round(Math.hypot(b.x-tgt.x,b.y-tgt.y));
  tgt.pl=pl;tgt.zone=zone;
  const fix=err.startsWith('Mise minimale')?`<button class="lnk" data-a="setv" data-v="${need}">Utiliser ${f(need)}</button>`:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Étendre le territoire<small>depuis ${nom(b,tgt.src)}</small></h3>${xb}</div>`;
  body=`${steps(['Base','Zone','Montant'],2)}
   <div class="kv"><div><small>Distance</small><b>${dist} cases</b></div><div><small>Chemin</small><b>${pl<Infinity?pl+' px':'—'}</b></div><div><small>Zone obtenue</small><b>≈ ${f(zone)} px</b></div></div>
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base qui s’étend</span><div class="picks">${ownIds.map(id=>{const p=pathLen(G,id,tgt.x,tgt.y);
     return pickb(id,tgt.src===id,'src',p<Infinity?'chemin '+p+' px':'bloqué',p===Infinity)}).join('')}</div></div>`:''}
   <small>Le chemin contourne les montagnes et l’eau en passant par les cols et les gués.</small>
   <small>Le territoire avance <b>un pixel à la fois</b> depuis la base jusqu’au point choisi, puis remplit la zone autour de lui (rayon ≈ ${x1(Math.sqrt(zone/Math.PI))} cases). Chaque pixel coûte <b>${f(e_)}</b> ; ce qui n’est pas utilisé vous est rendu.</small>`;
  am={lab:'Montant à investir',chips:pl<Infinity?chipsHTML([...[10,25,60,150].map(z=>['≈ '+z+' px',Math.ceil((pl+z)*e_)]),['Max','max']]):chipsHTML([['Max','max']])};
  cta=`${err?`<div class="warn">${err}${fix}</div>`:''}<button class="go" data-a="exp"${err?' disabled':''}>Étendre pour ${f(n)}</button>`;
  hint='Zone choisie · touchez ailleurs pour la déplacer';
 }else if(k==='ring'){
  const b=B[tgt.src],e_=ec(b),P=ringView(tgt.src),has=P.cells.length>0,mn=has?needR(b,P):0,
   err=ringErr(G,me,tgt.src,n,P)||(n>S.bal?'Solde insuffisant.':''),
   px=Math.min(P.cells.length,Math.floor(n/e_)),lay=layersFor(P,px);
  tgt.prev=px>0?P.cells.slice(0,px):[];                         /* aperçu sur la carte : les pixels que ce montant permet */
  const fix=err.startsWith('Mise minimale')?`<button class="lnk" data-a="setv" data-v="${mn}">Utiliser ${f(mn)}</button>`:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Agrandir le territoire<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px aujourd’hui</small></h3>${xb}</div>`;
  body=`${steps(['Base','Montant'],1)}
   <div class="kv"><div><small>Couches</small><b>≈ ${x1(lay)}</b></div><div><small>Pixels gagnés</small><b>≈ ${f(px)}</b></div><div><small>1ʳᵉ couche</small><b>${has?f(mn):'—'}</b></div></div>
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base qui s’agrandit</span><div class="picks">${ownIds.map(id=>pickb(id,tgt.src===id,'src',ringInfo(id),!ringView(id).cells.length)).join('')}</div></div>`:''}
   <small>Le territoire grandit <b>tout autour</b> de la base, une <b>couche</b> (1 case d’épaisseur) après l’autre, pixel par pixel. Chaque pixel coûte <b>${f(e_)}</b>, comme une expansion. Une couche touche tout le pourtour : elle coûte donc ${has?'<b>'+f(P.cum[1])+' px</b> aujourd’hui':'autant de pixels que le pourtour'} et <b>plus le territoire est grand, plus chaque couche coûte cher</b> (la suivante : ${P.cum[2]?f(P.cum[2]-P.cum[1])+' px':'—'}). Les territoires voisins, les montagnes et l’eau sont contournés ; ce qui n’est pas utilisé vous est rendu.</small>`;
  am={lab:'Montant à investir',chips:has?chipsHTML([...[1,2,3,5,10].filter(z=>z<P.cum.length).map(z=>['+'+z+' couche'+(z>1?'s':''),Math.ceil(P.cum[z]*e_)]),['Max','max']]):chipsHTML([['Max','max']])};
  cta=`${err?`<div class="warn">${err}${fix}</div>`:''}<button class="go" data-a="rng"${err?' disabled':''}>Agrandir pour ${f(n)}</button>`;
  hint='Agrandissement autour de la base · réglez le montant';
 }else if(k==='foe'){
  const v=B[tgt.id],ids=tgt.cand=contacts(G,me,tgt.id).filter(alive),j=tgt.y*W+tgt.x;
  if(!ids.includes(tgt.src))tgt.src=ids.length===1?ids[0]:null;
  const a=tgt.src?B[tgt.src]:null,pr=a?odds(a,v):0,L=lf(a,v),cst=tc(v,j,G.rn)*L,mn=minF(v,j,G.rn,a),
   /* viser le centre : chemin à ouvrir à travers le territoire ennemi, puis tentatives sur le centre ; coût moyen = coût ÷ chance de succès */
   ctr=isCenter(v,j),pl=a?pathLen(G,tgt.src,tgt.x,tgt.y,tgt.id):Infinity,
   hp=ctr&&isFinite(pl)?Math.ceil(((pl-1)*pcost(v)*L+cst)/Math.max(.02,pr)):0;
  let err='';
  if(!ids.length)err='Aucune de vos bases ne touche cette zone : étendez-vous jusqu’à elle.';
  else if(a)err=assaultErr(G,me,tgt.src,tgt.x,tgt.y,n)||(n>S.bal?'Solde insuffisant.':'');
  const fix=n<mn&&err.startsWith('Force minimale')?`<button class="lnk" data-a="setv" data-v="${mn}">Utiliser ${f(mn)}</button>`:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[v.c].m}"></i><h3>Zone ennemie<small>${nom(v,tgt.id)}</small></h3>${xb}</div>`;
  body=`${steps(['Base','Cible','Force'],a?2:0)}
   ${G.rn[j]==='1'?'<div class="note">🛡 Ce pixel est <b>renforcé</b> : chaque tentative coûte ×'+RFX+'.</div>':''}
   ${ids.length?`<div class="sec"><span class="lab">Base qui attaque</span><div class="picks">${ids.map(id=>pickb(id,tgt.src===id,'src','Att. ×'+x1(ATK(B[id]))+' · '+Math.round(odds(B[id],v)*100)+' %')).join('')}</div></div>`:''}
   ${a?`<div class="vs"><div><small>Puissance de votre base</small><b style="color:${ATKC}">×${x1(pw(a))}</b></div><div><small>Puissance de la cible</small><b style="color:${DEFC}">×${x1(pw(v))}</b></div></div>
   <small>Prix des tentatives <b>×${lf(a,v).toFixed(2).replace('.',',')}</b> (défense ×${x1(DEF(v))} ÷ attaque ×${x1(ATK(a))})</small>
   <div><div class="mh"><small>Chance de capture par pixel</small><b>${Math.round(pr*100)} %</b></div><div class="meter"><i style="width:${pr*100}%"></i></div></div>
   ${ctr?`<small>Vous visez le <b>centre</b> de la base : s’il est pris, elle tombe, vous gagnez <b>${f(worth(v)/2)}</b> et votre base annexe <b>${Math.round(ANX*100)} %</b> de ses pixels restants. Chaque tentative sur le centre coûte <b>${f(cst)}</b>${isFinite(pl)&&pl>1?', après un chemin de '+(pl-1)+' pixel'+(pl>2?'s':'')+' à ouvrir':''}. Coût moyen estimé : <b>≈ ${f(hp)}</b>${hp>n?' (supérieur à votre mise)':''}.</small>`
    :`<small>Avec ${f(n)} : environ <b>${f(n*pr/cst)} pixels</b> conquis, un par un, en partant de votre front vers le point touché. Ce n’est <b>pas le centre</b> de la base : prendre ses pixels ne la fait pas tomber. Pour la détruire, visez son centre exact (touchez son emblème). Le centre coûte ${x1(tc(v,v.y*W+v.x)/pcost(v))} fois plus qu’un pixel ordinaire et ne reçoit qu’une tentative toutes les ${Math.round(CWAIT*ASLOW*TICK/1000)} s environ.</small>`}`:''}`;
  am=ids.length?{lab:'Force de l’assaut',chips:moneyChips()}:null;
  cta=`${err?`<div class="warn">${err}${fix}</div>`:''}<button class="go atk" data-a="atk"${a&&!err?'':' disabled'}>${a?'Lancer l’assaut pour '+f(n):'Choisissez la base qui attaque'}</button>`;
  hint='Cible choisie · touchez ailleurs pour la déplacer';
 }else if(k==='auto'){
  const a=B[tgt.src],foes=touching(G,me,tgt.src),v=tgt.dst?B[tgt.dst]:null,
   pr=v?odds(a,v):0,pc=v?pcost(v)*lf(a,v):0,mn=v?minA(v,a):0,px=v?n*pr/pc:0,
   err=v?(autoErr(G,me,tgt.src,tgt.dst,n)||(n>S.bal?'Solde insuffisant.':'')):'',
   fix=err.startsWith('Force minimale')?`<button class="lnk" data-a="setv" data-v="${mn}">Utiliser ${f(mn)}</button>`:'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[a.c].m}"></i><h3>Assaut automatique<small>depuis ${nom(a,tgt.src)}</small></h3>${xb}</div>`;
  body=`${steps(['Base','Cible','Montant'],v?2:1)}
   <p class="lead">Choisissez la <b>base ennemie</b> à attaquer et la somme à engager : vos pixels avancent ensuite <b>seuls</b>, sans que vous ayez à viser quoi que ce soit.</p>
   ${ownIds.length>1?`<div class="sec"><span class="lab">Base qui attaque</span><div class="picks">${ownIds.map(id=>{const t=touching(G,me,id).length;
     return pickb(id,tgt.src===id,'asrc',t?t+' ennemi'+(t>1?'s':'')+' au contact':'aucun contact',!t)}).join('')}</div></div>`:''}
   <div class="sec"><span class="lab">Base ennemie à attaquer</span>${foes.length?`<div class="picks">${foes.map(id=>{const pz=pact(G,tgt.src,id);
     return pickb(id,tgt.dst===id,'adst',pz?'🕊 paix en vigueur':Math.round(odds(a,B[id])*100)+' % par pixel',pz)}).join('')}</div>`:'<div class="warn">Cette base ne touche aucune base ennemie.</div>'}</div>
   ${v?`<div class="vs"><div><small>Puissance de votre base</small><b style="color:${ATKC}">×${x1(pw(a))}</b></div><div><small>Puissance de la cible</small><b style="color:${DEFC}">×${x1(pw(v))}</b></div></div>
   <small>Prix des tentatives <b>×${lf(a,v).toFixed(2).replace('.',',')}</b> (défense ×${x1(DEF(v))} ÷ attaque ×${x1(ATK(a))})</small>
   <div><div class="mh"><small>Chance de capture par pixel</small><b>${Math.round(pr*100)} %</b></div><div class="meter"><i style="width:${pr*100}%"></i></div></div>
   <div class="kv"><div><small>Pixels conquis</small><b>≈ ${f(px)}</b></div><div><small>Prix / tentative</small><b>${f(pc)}</b></div><div><small>Force minimale</small><b>${f(mn)}</b></div></div>
   <small>Vos pixels conquièrent le territoire ennemi <b>progressivement</b>, couche après couche, le long de toute la frontière de contact, sans se diriger vers son centre (qui n’est <b>jamais attaqué</b>). Les pixels renforcés sont pris en dernier. Chaque tentative coûte <b>${f(pc)}</b>, réussie ou non ; le reste éventuel vous est rendu.</small>`:''}`;
  am=v?{lab:'Force de l’assaut',chips:chipsHTML([...[10,25,60,150,400].map(z=>['≈ '+z+' px',Math.max(mn,Math.ceil(z*pc/Math.max(.05,pr)))]),['Max','max']])}:null;
  cta=v?`${err?`<div class="warn">${err}${fix}</div>`:''}<button class="go atk" data-a="autogo"${err?' disabled':''}>Lancer l’assaut automatique pour ${f(n)}</button>`:'';
  hint=v?'Cible choisie · réglez le montant':'Touchez la base ennemie à attaquer';
 }else if(k==='fort'){
  const b=B[tgt.src],kk=tgt.sel.size,unit=fortCost(b,1),cost=fortCost(b,kk),have=rnOf(G,tgt.src),err=kk&&cost>S.bal?'Solde insuffisant.':'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Renforcer des pixels<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(['Base','Pixels'],1)}
   <p class="lead">Touchez sur la carte les <b>pixels de cette base</b> (surlignés) à renforcer : ils passent en bleu clair. Retouchez un pixel choisi pour le désélectionner. Un pixel renforcé est <b>${RFX} fois plus résistant</b> : l’ennemi dépense ${RFX} fois plus pour le conquérir. Le <b>centre</b> ne peut pas être renforcé.</p>
   <div class="sec"><span class="lab">Pinceau · pixels choisis à chaque toucher</span><div class="chips">${BR.map(r=>`<button class="${(tgt.brush|0)===r?'on':''}" data-a="brush" data-v="${r}">${brushCells(50,50,r).length} px</button>`).join('')}<button data-a="tclr"${kk?'':' disabled'}>Tout désélectionner</button></div></div>
   <div class="sec"><span class="lab">Périmètre en un toucher</span><div class="chips"><button data-a="perim" data-v="contour">Tout le contour</button><button data-a="perim" data-v="front">Côté ennemi</button><button class="${tgt.brush===-1?'on':''}" data-a="brush" data-v="-1">◯ Cercle au choix</button></div>
    <small>${tgt.brush===-1?'Touchez la carte : le cercle autour du centre qui passe par ce point est sélectionné. Touchez plusieurs distances pour l’épaissir.':'Tout le bord du territoire, ou seulement la partie proche de l’ennemi.'}</small></div>
   <div class="kv"><div><small>Sélection</small><b>${f(kk)} px</b></div><div><small>Prix / pixel</small><b>${f(unit)}</b></div><div><small>Coût total</small><b>${f(cost)}</b></div></div>
   <small>Cette base compte déjà <b>${f(have)}</b> pixel${have>1?'s':''} renforcé${have>1?'s':''}. Renforcer un pixel coûte ${Math.round(RFC*100)} % du prix d’un pixel de la base ; cet argent n’est <b>pas remboursé</b> (ni si le pixel est retiré ou conquis, ni à la suppression de la base). Un pixel pris par l’ennemi perd son renforcement. Les pixels renforcés sont visibles des deux camps (petit point clair).</small>`;
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="fortgo"${kk&&!err?'':' disabled'}>${kk?'Renforcer '+f(kk)+' pixel'+(kk>1?'s':'')+' · '+f(cost):'Touchez des pixels de la base'}</button>`;
  hint='Touchez les pixels à renforcer · '+f(kk)+' choisi'+(kk>1?'s':'');
 }else if(k==='add'){
  const b=B[tgt.src],kk=tgt.sel.size,cost=addCost(b,[...tgt.sel]),err=kk&&cost>S.bal?'Solde insuffisant.':'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Créer des pixels<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(['Base','Pixels'],1)}
   <p class="lead">Touchez une <b>case libre collée à votre territoire</b> (cases éclairées) : <b>un toucher = un pixel</b>. Vous pouvez enchaîner à partir d’un pixel déjà choisi. Retouchez-le pour l’enlever. Zoomez pour viser juste.</p>
   <div class="kv"><div><small>Pixels choisis</small><b>${f(kk)}</b></div><div><small>Prix / pixel</small><b>${f(ec(b))}</b></div><div><small>Total</small><b>${f(cost)}</b></div></div>
   <small>Les pixels apparaissent dès le paiement.</small>
   ${kk?'<div class="chips"><button data-a="tclr">Tout désélectionner</button></div>':''}`;
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="addgo"${kk&&!err?'':' disabled'}>${kk?'Créer '+f(kk)+' pixel'+(kk>1?'s':'')+' · '+f(cost):'Touchez une case éclairée'}</button>`;
  hint='Un toucher = un pixel · '+f(kk)+' choisi'+(kk>1?'s':'');
 }else if(k==='trim'){
  const b=B[tgt.src],kk=tgt.sel.size,rf=trimRefund(b,[...tgt.sel].filter(j=>G.ac[j]==='1').length),paid=paidPx(b),hit=G.att.some(q=>isA(q)&&q.t===tgt.src),err=hit?'Impossible tant que cette base est attaquée.':'';
  head=`<div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>Retirer des pixels<small>${nom(b,tgt.src)} · ${f(pxc[tgt.src]|0)} px de territoire</small></h3>${xb}</div>`;
  body=`${steps(['Base','Pixels'],1)}
   <p class="lead">Touchez sur la carte les <b>pixels de cette base</b> (surlignés) à retirer : ils passent en rouge. Retouchez un pixel choisi pour le désélectionner. Le <b>centre</b> de la base ne peut pas être retiré.</p>
   <div class="sec"><span class="lab">Pinceau · pixels choisis à chaque toucher</span><div class="chips">${BR.map(r=>`<button class="${(tgt.brush|0)===r?'on':''}" data-a="brush" data-v="${r}">${brushCells(50,50,r).length} px</button>`).join('')}<button data-a="tclr"${kk?'':' disabled'}>Tout désélectionner</button></div></div>
   <div class="kv"><div><small>Sélection</small><b>${f(kk)} px</b></div><div><small>Pixels payés</small><b>${f(rf.m)} / ${f(paid)}</b></div><div><small>Remboursement</small><b>+${f(rf.gain)}</b></div></div>
   <small>Retirer un pixel <b>payé</b> (expansion ou agrandissement) rend <b>${Math.round(RMREF*100)} %</b> de son prix, soit ${(ec(b)*RMREF).toLocaleString('fr-FR')} par pixel pour cette base. Cette base compte ${f(paid)} pixels payés : ils sont remboursés en retirant n’importe quel pixel non nul. Le disque de départ et les pixels conquis se retirent sans remboursement s’il n’y a plus de pixels payés. Les pixels <b>nuls</b> ne rapportent <b>jamais rien</b>. Les pixels retirés redeviennent du terrain libre, et la valeur de la base baisse du prix payé.</small>`;
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="trimgo"${kk&&!err?'':' disabled'}>${kk?'Retirer '+f(kk)+' pixel'+(kk>1?'s':'')+(rf.gain?' · +'+f(rf.gain):''):'Touchez des pixels de la base'}</button>`;
  hint='Touchez les pixels à retirer · '+f(kk)+' choisi'+(kk>1?'s':'');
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
   err=!ok2?'':bz?(la>=MAXLK?nom(a,tgt.a):nom(v,tgt.b))+' a déjà '+MAXLK+' liens (maximum) : rompez-en un d’abord.':cost>S.bal?'Solde insuffisant.':'',
   inf=(id,o2)=>{const n=linksOf(G,id).length;return o2&&(G.lk||{})[pk(o2,id)]?'🔗 déjà reliées':'🔗 '+n+'/'+MAXLK+' · '+lvl(B[id])};
  head=`<div class="ch"><h3>Relier deux de vos bases<small>Un lien protège vos bases l’une par l’autre</small></h3>${xb}</div>`;
  body=`<p class="lead">Reliez <b>deux de vos bases</b> : un trait violet les unit sur la carte. Si l’une <b>tombe</b> (son centre est pris), chaque base qui lui était reliée reçoit <b>le quart</b> des pixels que la base tombée tenait encore (hors pixels nuls), et ils s’ajoutent à sa valeur. Chaque base peut avoir jusqu’à <b>${MAXLK} liens</b>, pas un de plus. Le prix dépend de <b>l’argent investi</b> et du <b>nombre de pixels</b> de chacune des deux bases.</p>
   <div class="sec"><span class="lab">Première base</span><div class="picks">${ownIds.length?ownIds.map(id=>pickb(id,tgt.a===id,'lsrc',inf(id,tgt.b),id===tgt.b)).join(''):'<div class="note">Vous n’avez aucune base.</div>'}</div></div>
   <div class="sec"><span class="lab">Deuxième base</span><div class="picks">${ownIds.map(id=>pickb(id,tgt.b===id,'ldst',inf(id,tgt.a),id===tgt.a)).join('')}</div></div>
   ${ok2?`<div class="kv"><div><small>Argent investi</small><b>${f(lpart[0])}</b></div><div><small>Territoire</small><b>${f(lpart[1])}</b></div><div><small>Coût du lien</small><b>${f(cost)}</b></div></div>`:''}`;
  cta=ok2?(lk?`<div class="note">🔗 Ces deux bases sont reliées.</div><button class="dng" data-a="lz0">Rompre le lien (sans remboursement)</button>`
   :`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="lz1"${err?' disabled':''}>Relier pour ${f(cost)}</button>`):'';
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
  const placed=k==='new',fb={i:Math.max(n,MIN)},dn=dcells({x:60,y:60,i:fb.i}).length,err=placed?(buildErr(G,me,tgt.x,tgt.y,n)||(n>S.bal?'Solde insuffisant.':'')):'';
  if(placed)tgt.err=err;
  head=`<div class="ch"><i class="dot" style="background:${PAL[m].m}"></i><h3>Construire une base<small>${NOMS[tier(fb.i)]}</small></h3>${xb}</div>`;
  body=`${steps(['Lieu','Montant'],placed?1:0)}
   ${placed?'':'<p class="lead">Touchez la carte à l’endroit où vous voulez <b>poser votre base</b>.</p>'}
   <div class="kv"><div><small>Expansion</small><b>×${x1(gw(fb))}</b></div><div><small>Puissance</small><b>×${x1(pw(fb))}</b></div><div><small>Pixel</small><b>${f(ec(fb))}</b></div></div>
   <small>La base apparaît comme un petit disque de <b>${dn} pixels</b> (${dcells({x:60,y:60,i:MIN}).length} pour ${f(MIN)}, ${dcells({x:60,y:60,i:1e9}).length} pour 1 milliard). Son <b>centre</b> est son point faible : si l’ennemi s’en empare, la base tombe. L’investissement fixe sa <b>vitesse</b>, sa <b>puissance</b>, le <b>prix de ses pixels</b> et le coût de ses améliorations. ${nm}/${MAX} bases · ${DMIN} cases minimum entre deux bases.</small>`;
  am={lab:'Investissement de la base',chips:moneyChips()};
  cta=`${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="build"${placed&&!err?'':' disabled'}>${placed?'Construire pour '+f(n):'Choisissez un emplacement'}</button>`;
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
    <button class="tile bld" data-a="bpick"><span class="tic">${I.bld}</span><span><b>Construire une base</b><br><small>Dès ${f(MIN)} · vous choisissez l’emplacement</small></span></button>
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
 put(card,head+body);put(ctaEl,cta);
 $('#amrow').hidden=!am;if(am){$('#amlab').textContent=am.lab;put($('#chips'),am.chips)}
 const hb=$('#hint');hb.hidden=!hint;if(hint)$('#ht').textContent=hint;
}

async function act(n,fn,ok){
 if(busy||!ready())return msg(ready()?'Patientez…':'Connectez-vous pour jouer.','err');
 if(!(n<=S.bal))return msg('Solde insuffisant.','err');
 busy=1;msg('');pay(n);
 const r=await tx(fn).catch(fail);
 if(!r)pay(-n);else if(ok)ok();
 busy=0;hud();
}

/* montant proposé quand on choisit une zone : le chemin + une zone de 16 pixels (modeste, ajustable) */
const defGrow=(s,x,y)=>{const b=G.b[s],pl=pathLen(G,s,x,y);if(!b||pl===Infinity)return;
 let v=Math.ceil((pl+16)*ec(b));if(v>S.bal&&S.bal>=needG(b,pl))v=Math.floor(S.bal);$('#am').value=v};

/* montant proposé pour un agrandissement : deux couches (ou ce que permet le solde, s’il couvre au moins une couche) */
const defRing=s=>{const b=G.b[s],P=ringView(s);if(!b||!P.cells.length)return;
 let v=Math.ceil(P.cum[Math.min(2,P.cum.length-1)]*ec(b));if(v>S.bal&&S.bal>=needR(b,P))v=Math.floor(S.bal);$('#am').value=v};

/* assaut automatique : montant proposé = environ 30 pixels conquis (ou ce que permet le solde, s’il couvre au moins le minimum) */
const defAuto=(s,t)=>{const a=G.b[s],v=G.b[t];if(!a||!v)return;
 let x=Math.max(minA(v,a),Math.ceil(30*pcost(v)*lf(a,v)/Math.max(.05,odds(a,v))));if(x>S.bal&&S.bal>=minA(v,a))x=Math.floor(S.bal);$('#am').value=x};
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
 let hit=null,hd=Math.max(12,16*u);
 for(const id in B){const b=B[id],d=Math.hypot(ox+(b.x+.5)*s-px,oy+(b.y+.5)*s-py);if(d<=hd){hd=d;hit=id}}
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
 if(a==='setv'){$('#am').value=v==='max'?Math.max(1,Math.floor(S.bal)):v;return hud()}
 if(a==='rc'){const u=el.dataset.u;
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  return tx(d=>{const i=d.att.findIndex(q=>q.u===u&&q.o===me);if(i<0)return false;const q=d.att.splice(i,1)[0];d.e[me]=(d.e[me]||0)+Math.floor(q.f)})
   .then(r=>{if(r)msg('Ordre rappelé : la force restante vous est rendue.','ok')}).catch(fail)}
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
 if(a==='bpick'){if(amt()<MIN)$('#am').value=10000;tgt={k:'bpick'};return hud()}
 if(!tgt)return;
 if(tgt.k==='link'){
  if(a==='lsrc'){tgt.a=id;return hud()}
  if(a==='ldst'){tgt.b=id;return hud()}
  const x=tgt.a,y=tgt.b;
  if(a==='lz0'){if(!ready())return msg('Connectez-vous pour jouer.','err');
   return tx(d=>{const er=linkSet(d,me,x,y,'n',0);if(er){msg(er,'err');return false}}).then(r=>{if(r)msg('Lien rompu.','ok')}).catch(fail)}
  if(a==='lz1'){const A_=G.b[x],V_=G.b[y];if(!A_||!V_)return;const cost=linkCost(G,x,y);
   return act(cost,d=>{const er=linkSet(d,me,x,y,'p',cost);if(er){msg(er,'err');return false}},()=>msg('Bases reliées : si l’une tombe, l’autre reçoit le quart de son territoire.','ok'))}}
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
   return act(n,d=>{const er=autoAssault(d,me,m,src,dst,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Assaut automatique lancé : vos pixels avancent seuls vers la base ennemie.','ok')})}}
 if(tgt.k==='fort'&&a==='fortgo'){
  const bid=tgt.src,list=[...tgt.sel],b=G.b[bid];if(!b||!list.length)return;
  const cost=fortCost(b,list.length),k_=list.length;
  return act(cost,d=>{const er=fortify(d,me,bid,list,cost);if(er){msg(er,'err');return false}},()=>{tgt={k:'own',id:bid};msg(f(k_)+' pixel'+(k_>1?'s':'')+' renforcé'+(k_>1?'s':'')+' : '+(k_>1?'ils coûtent':'il coûte')+' '+RFX+' fois plus cher à l’ennemi.','ok')})}
 if(tgt.k==='add'){
  if(a==='tclr'){tgt.sel=new Set();return hud()}
  if(a==='addgo'){const bid=tgt.src,b=G.b[bid],list=[...tgt.sel];if(!b||!list.length)return;
   const cost=addCost(b,list);
   return act(cost,d=>{const er=addPx(d,me,bid,list,cost);if(er){msg(er,'err');return false}},()=>{tgt={k:'add',src:bid,sel:new Set()};msg(list.length>1?'Pixels créés.':'Pixel créé.','ok')})}}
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
  return act(up(b,a),d=>{const er=upgrade(d,me,bid,a,lvl);if(er){msg(er,'err');return false}},()=>msg(a==='a'?'Attaque améliorée.':'Défense améliorée.','ok'))}
 if(a==='build'){
  const n=amt(),{x,y}=tgt;
  return act(n,d=>{const er=build(d,me,m,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Base construite.','ok')})}
 if(a==='exp'){
  const n=amt(),{x,y,src}=tgt;
  return act(n,d=>{const er=expand(d,me,m,src,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Expansion lancée : vos pixels avancent un par un.','ok')})}
 if(a==='rng'){
  const n=amt(),src=tgt.src;
  return act(n,d=>{const er=enlarge(d,me,m,src,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Agrandissement lancé : le territoire grandit tout autour de la base.','ok')})}
 if(a==='atk'){
  const n=amt(),{x,y,src}=tgt;if(!src)return msg('Choisissez la base qui attaque.','err');
  return act(n,d=>{const er=assault(d,me,m,src,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Assaut lancé : vos pixels avancent un par un.','ok')})}
};
R.querySelector('.sheet').onclick=onAct;$('#hint').onclick=onAct;
$('#am').oninput=()=>hud();

/* ═════════ PAGE D’AIDE ═════════ */
const helpHTML=()=>{
 const rows=[1e3,1e4,1e5,1e6,1e7,1e8,1e9].map(v=>{const b={i:v};
  return`<tr><td>${f(v)}</td><td>${NOMS[tier(v)]}</td><td>${dcells({x:60,y:60,i:v}).length}</td><td>×${x1(gw(b))}</td><td>×${x1(pw(b))}</td><td>${f(ec(b))}</td></tr>`}).join('');
 const lrows=Array.from({length:LVL-1},(_,i)=>{const c=UP0*UPG**i;
  return`<tr><td>${i+1} → ${i+2}</td><td>×${x1(mul(i+2))}</td><td>${x1(c*100)} %</td><td>${x1(c*UDEF*100)} %</td></tr>`}).join('');
 const tot=Array.from({length:LVL-1},(_,i)=>UP0*UPG**i).reduce((a,b)=>a+b,0);
 return`
<h3>Le principe</h3>
<p>Deux joueurs (bleu et rouge) se disputent une carte de ${W} × ${H} pixels. Vous dépensez votre <b>solde</b> pour poser des bases, agrandir votre territoire, améliorer vos bases et conquérir celles de l’adversaire. La barre du haut donne la part des terres (hors montagnes et eau) tenue par chacun ; votre couleur est celle du pourcentage de gauche. Tout est en temps réel et chaque action est visible par les deux joueurs.</p>
<p>Tout est payé <b>d’avance</b>. L’argent d’une attaque ou d’une expansion devient de la « force » : ce qui n’est pas utilisé vous est <b>restitué</b> automatiquement (message « Force restituée »).</p>

<h3>Tout dépend de l’argent investi dans chaque base</h3>
<p>Chaque base a sa propre <b>mise</b>. Tout ce qu’elle peut faire en découle par des formules fixes : chaque investissement a donc un effet prévisible. Quand on <b>multiplie la mise par 10</b> :</p>
<ul>
<li>la <b>puissance</b> est multipliée par ${x1(10**.3)} ;</li>
<li>la <b>vitesse</b> (pixels par cycle) augmente de ${Math.round((10**.1-1)*100)} % ;</li>
<li>le <b>prix d’un pixel</b> est multiplié par 10 (un pixel coûte 1/${QPX} de la mise) ;</li>
<li>le <b>coût de chaque niveau d’amélioration</b> est multiplié par 10 (il est proportionnel à la mise).</li>
</ul>
<p>Les petites bases étendent le territoire à bas prix, mais leurs pixels sont fragiles. Les grosses bases sont puissantes et rapides, mais chaque pixel coûte cher.</p>

<h3>Lire la carte</h3>
<ul>
<li><b>Gris</b> : terrain libre. <b>Bleu / rouge</b> : territoires des joueurs.</li>
<li><b>Reliefs ombrés</b> (neige, ocre, violet, collines vertes) : montagnes. <b>Turquoise</b> : eau. <b>Petites pierres claires</b> : gués (voir « Le relief »).</li>
<li><b>Zoom</b> : molette, pincement à deux doigts ou boutons + / − en bas à droite de la carte ; glissez pour déplacer la vue, ⤢ pour revoir toute la carte. Seule la carte zoome, pas le menu.</li>
<li><b>Trait clair de 2 px</b> : bord d’un territoire. <b>Trait bicolore épais</b> : front entre les deux camps, coupé en deux moitiés qui montrent le niveau de colère de chaque base (voir « 10. Niveaux de colère »). <b>Trait jaune</b> : limite entre deux de vos bases.</li>
<li><b>Pastille ronde sur une frontière</b> : la moitié tournée vers votre base montre votre colère, l’autre celle de l’adversaire. Touchez-la pour régler la vôtre.</li>
<li><b>Emblème d’une base</b> : sa forme indique son palier (${NOMS.join(', ')}). Les <b>pointes orange</b> sont les niveaux d’attaque, les <b>arcs clairs</b> les niveaux de défense. Les deux pastilles du bas affichent ces niveaux en chiffres.</li>
<li><b>Viseur avec anneau</b> : un ordre en cours (assaut ou expansion ciblée). L’anneau se vide à mesure que la force est consommée. Pour un <b>agrandissement</b>, il n’y a pas de viseur : l’anneau entoure la base elle-même.</li>
</ul>

<h3>Utiliser le menu</h3>
<p>Toutes les actions passent par le menu. Toucher le terrain libre de la carte ne pose rien par accident.</p>
<ul>
<li><b>Étendre</b> : (1) sélectionnez une de vos bases, sur la carte ou dans le menu ; (2) appuyez sur « Étendre » ; (3) touchez sur la carte l’endroit où vous voulez vous étendre ; (4) choisissez le montant et validez.</li>
<li><b>Agrandir</b> : sélectionnez une de vos bases, appuyez sur « Agrandir », réglez le montant (ou une puce « +1 couche », « +2 couches »…) et validez. Pas de point à toucher : tout le territoire de la base grandit autour d’elle. Les pixels que le montant permet de prendre sont affichés en clair sur la carte avant de valider.</li>
<li><b>Attaquer</b> : même principe. Sélectionnez la base qui attaque, appuyez sur « Attaquer », touchez la zone ennemie visée. Vous pouvez aussi toucher directement une zone ennemie.</li>
<li><b>Attaque automatique</b> : sélectionnez une de vos bases au contact d’une base ennemie, appuyez sur « Attaque automatique », choisissez la <b>base ennemie</b> (liste ou toucher sur la carte), réglez la somme et lancez : vos pixels avancent seuls (voir « 16. Assaut automatique »).</li>
<li><b>Renforcer des pixels</b> : dans le menu d’une de vos bases, « Renforcer des pixels », puis touchez les pixels à renforcer sur la carte (voir « 17. Pixels renforcés »).</li>
<li><b>Construire une base</b> : appuyez sur « Construire une base », touchez l’emplacement sur la carte, fixez la mise et validez.</li>
<li>Touchez <b>une de vos bases</b> (ou sa ligne dans « Mes bases ») pour l’améliorer, retirer des pixels ou la supprimer.</li>
<li>Touchez la <b>pastille d’une frontière</b>, ou une ligne de « Relations aux frontières », pour régler votre niveau de colère envers une base voisine.</li>
<li>Le champ <b>Montant</b> fixe la somme engagée. Les puces la remplissent d’un coup, <b>Max</b> utilise tout votre solde.</li>
<li>Les pastilles en haut du menu listent vos ordres en cours ; le ✕ d’une pastille <b>rappelle</b> l’ordre et vous rend la force restante. Une pastille rouge signale une de vos bases attaquée.</li>
</ul>

<h3>Le relief : montagnes et eau</h3>
<p>Le relief est le même pour les deux joueurs et ne change jamais.</p>
<ul>
<li><b>Montagnes</b> : quel que soit leur aspect, elles sont infranchissables. Impossible d’y construire, de s’y étendre ou de les prendre.</li>
<li><b>Formes</b> : une grande chaîne enneigée, un <b>cirque</b> ocre qui n’a que deux entrées (une forteresse naturelle), un croissant et une chaîne fourchue de roche sombre, un plateau, des <b>collines</b> entre lesquelles on se faufile et quelques pics isolés.</li>
<li><b>Cols</b> : d’étroits passages à travers les chaînes. Celui qui tient un col bloque la route à l’autre.</li>
<li><b>Eau</b> (le fleuve, son affluent, le lac et sa rivière) : infranchissable, comme la montagne. Impossible d’y construire, de s’y étendre ou d’attaquer à travers.</li>
<li><b>Gués</b> (petites pierres) : les passages à travers l’eau. Celui qui tient un gué bloque la route à l’autre. Au milieu du lac, une <b>île</b> reliée par une seule chaussée.</li>
<li>« Étendre » prend le chemin le plus court, donc le moins cher : il contourne les montagnes et l’eau en passant par les cols et les gués. « Agrandir » ne franchit ni les montagnes ni l’eau.</li>
<li>Aucune base ne peut être posée sur une montagne ou dans l’eau.</li>
</ul>

<h3>1. Poser une base</h3>
<p>Payez au moins <b>${f(MIN)}</b>. La base apparaît comme un <b>petit disque de pixels dont la taille dépend de la mise</b> (colonne « Cœur » du tableau) ; elle ne grandit pas toute seule. Le pixel situé au <b>centre</b> de ce disque est le point faible de la base : c’est lui qu’il faut conquérir pour la faire tomber (voir « 7. La chute d’une base »). La mise fixe ses qualités permanentes :</p>
<table><tr><th>Mise</th><th>Palier</th><th>Cœur (px)</th><th>Vitesse</th><th>Puissance</th><th>Coût/pixel</th></tr>${rows}</table>
<ul>
<li><b>Vitesse</b> : rapidité des expansions et des assauts.</li>
<li><b>Puissance</b> : multiplie la force d’attaque et de défense de la base.</li>
<li><b>Coût/pixel</b> : prix d’un pixel de terrain libre quand cette base s’étend ; c’est aussi la référence du prix pour lui prendre ses pixels.</li>
</ul>
<p>Conditions : ${MAX} bases maximum par joueur (${IDS.length} sur la carte), au moins <b>${DMIN} cases</b> entre deux bases. Le disque de la nouvelle base doit laisser au moins <b>${ECART} pixels libres</b> avec tout territoire, le vôtre comme celui de l’ennemi.</p>

<h3>2. Étendre son territoire</h3>
<p>Il n’y a <b>aucune limite de portée</b> : vous pouvez vous étendre n’importe où sur le terrain libre, aussi loin que vous voulez de la base choisie, tant qu’aucun territoire ne bloque le chemin.</p>
<ul>
<li>L’expansion avance <b>un pixel à la fois</b>. Elle ne s’occupe <b>que de la zone que vous avez choisie</b> : d’abord un chemin d’un pixel de large qui part de la base et file jusqu’au point touché, puis la zone se remplit en cercle autour de ce point. Rien ne pousse ailleurs.</li>
<li>Chaque pixel coûte le « coût/pixel » du tableau, <b>chemin compris</b> : 100 pixels représentent ${Math.round(100/QPX*100)} % de la mise de la base. Plus le point est loin, plus le chemin coûte. Le menu affiche la distance, la longueur du chemin et la taille de la zone obtenue pour la somme saisie.</li>
<li>Les pixels payés s’ajoutent à la <b>valeur</b> de la base : un grand territoire rend sa base plus chère à détruire (et plus rentable pour celui qui y parvient).</li>
<li>La mise minimale est celle qui permet d’atteindre le point plus une petite zone. Les puces proposent des zones de 10, 25, 60 ou 150 pixels. Plus vous investissez, plus la zone autour du point est grande.</li>
<li>Plusieurs bases peuvent atteindre le même point : le menu indique la longueur du chemin de chacune, choisissez la plus proche. Une base dont le chemin est bloqué est grisée.</li>
<li>Le chemin contourne les territoires ennemis et les autres obstacles, mais ne les traverse jamais.</li>
<li>${MAXQ} expansions maximum en même temps (agrandissements compris). Un ordre s’arrête quand la force est épuisée, quand il n’y a plus de place, ou au bout de ${Math.round(LIFE*ASLOW*TICK/60000)} minutes environ ; le reste est rendu. Une base plus rapide avance plus vite.</li>
</ul>

<h3>3. Agrandir tout autour d’une base</h3>
<p>Plutôt que de viser un point, vous pouvez faire grandir <b>tout le territoire d’une base</b> d’un seul coup, dans toutes les directions. Il progresse par <b>couches</b> : une couche est une bande d’une case d’épaisseur qui longe tout le pourtour du territoire, terrain libre uniquement.</p>
<ul>
<li><b>Prix</b> = nombre de pixels ajoutés × coût/pixel de la base. Il dépend donc de deux choses : la <b>taille du territoire</b> (plus il est grand, plus son pourtour est long, donc plus chaque couche contient de pixels : environ 2 × √(π × surface), soit ≈ ${Math.round(2*Math.sqrt(Math.PI*50))} px de pourtour pour un territoire de 50 px, ≈ ${Math.round(2*Math.sqrt(Math.PI*400))} px pour 400 px, ≈ ${Math.round(2*Math.sqrt(Math.PI*3000))} px pour 3 000 px) et l’<b>argent investi dans la base</b> (le coût/pixel vaut 1/${QPX} de la mise : une base dix fois plus investie paie chaque pixel dix fois plus cher).</li>
<li>Les couches successives coûtent de plus en plus : chacune est plus longue que la précédente. Le menu affiche le prix de la 1ʳᵉ couche, le nombre de couches et de pixels que votre montant permet. Les puces proposent +1, +2, +3, +5 et +10 couches ; la dernière couche peut rester partielle.</li>
<li>La mise minimale est une couche complète. Les pixels avancent un par un, du pourtour du territoire vers l’extérieur, <b>${RGS} fois plus vite</b> qu’une expansion ciblée (le front est plus large).</li>
<li>La croissance <b>contourne</b> les montagnes, l’eau, les territoires ennemis, vos autres bases et les bords de la carte, sans jamais les traverser ni les prendre. Elle s’arrête s’il n’y a plus de place ; le reste de la force est rendu.</li>
<li>Comme pour l’expansion ciblée, les pixels payés s’ajoutent à la <b>valeur</b> de la base. Le centre, lui, reste le seul point faible : agrandir ne protège pas la base, il la rend seulement plus chère à détruire.</li>
<li>Les agrandissements comptent dans la limite de ${MAXQ} expansions simultanées (avec les expansions ciblées).</li>
</ul>

<h3>4. Frontières et cessez-le-feu</h3>
<p>Deux territoires qui se touchent <b>ne se combattent jamais seuls</b> : la frontière est un cessez-le-feu permanent. Seul un assaut payant fait avancer le front. Un <b>accord de paix</b> (section 12) peut en plus interdire toute attaque entre deux bases précises.</p>

<h3>5. Attaquer</h3>
<p>Choisissez la <b>base qui attaque</b> (son territoire doit toucher la base visée : sa mise, sa puissance et ses niveaux décident du combat), puis touchez la zone ennemie à conquérir. Fixez la force engagée (minimum affiché : ${FMIN} tentatives sur la cible, ${CMIN} si vous visez un centre, et au moins ${f(MIN)}) et lancez l’assaut.</p>
<ul>
<li>L’assaut avance <b>un pixel à la fois</b> et <b>uniquement vers le point touché</b> : un chemin à travers le territoire ennemi, puis la zone autour du point. Visez donc l’endroit à conquérir. Pour <b>détruire</b> une base, visez son <b>centre exact</b> : touchez son emblème (ou « Viser le centre »).</li>
<li>Chaque tentative consomme de la force, que l’on réussisse ou non (en cas d’échec la même case est retentée). Un pixel ordinaire coûte ${KP} fois le coût/pixel de la base visée. Le <b>centre</b> de la base coûte beaucoup plus (le menu l’indique) : ${Math.round(TCOR*100)} % de la valeur de la base (hors améliorations) par tentative, avec une tentative toutes les ${Math.round(CWAIT*ASLOW*TICK/1000)} s environ. La défense de la cible multiplie le prix de chaque tentative, l’attaque de votre base le divise. Seul un pixel réellement acheté fait baisser la valeur de sa base quand il est pris.</li>
<li>Une tentative réussit avec la probabilité <b>r / (1 + r)</b>, où <b>r = puissance de la base attaquante ÷ puissance de la base visée</b>. À mises égales, c’est une chance sur deux, quels que soient les niveaux.</li>
<li>Faire tomber une base à mises et niveaux égaux coûte environ ${x1(2*TCOR)} fois sa valeur et ne rapporte que la moitié. L’avantage vient d’une mise plus forte (meilleures chances) ou de vos niveaux d’attaque (tentatives moins chères).</li>
<li>Les pixels capturés deviennent des pixels de la base attaquante. L’assaut s’arrête dès que le centre est pris (la base tombe).</li>
<li>${MAXQ} assauts maximum en même temps. Le reste de la force est rendu à la fin ou au rappel de l’assaut.</li>
</ul>

<h3>6. Attaque, défense et puissance</h3>
<p>Dans le menu d’une de vos bases, vous pouvez améliorer l’<b>attaque</b> et la <b>défense</b> du niveau 1 au niveau ${LVL}. Le multiplicateur monte de ×1 à ×${MM}. Chaque niveau coûte un pourcentage de la <b>mise de la base</b> (donc proportionnel à son investissement), ${x1(UPG)} fois plus que le précédent :</p>
<table><tr><th>Niveau</th><th>Multiplicateur</th><th>Coût attaque</th><th>Coût défense</th></tr>${lrows}</table>
<ul>
<li>Monter une piste au niveau ${LVL} coûte <b>${x1(tot*100)} %</b> de la mise en attaque comme en défense. Les premiers niveaux sont très rentables ; au-delà du niveau 7, la même somme investie dans une base plus grosse rapporterait davantage : les derniers niveaux sont réservés aux bases de première ligne.</li>
<li>Attaque et défense de niveaux égaux s’annulent : ce sont la mise et les niveaux relatifs qui font la différence. À niveaux égaux, une base dix fois plus investie gagne ${Math.round(100*10**.3/(1+10**.3))} % des tentatives.</li>
<li>Chaque amélioration augmente la <b>valeur</b> de la base : le centre devient plus cher à prendre. Mais le prix d’un niveau est une <b>dépense définitive</b> : il n’est jamais rendu à la suppression et ne rapporte rien à l’ennemi qui détruit la base.</li>
</ul>

<h3>7. La chute d’une base</h3>
<p>Une base tombe quand un pixel ennemi s’empare de son <b>centre exact</b> : le pixel où elle a été posée. Tenir son disque de départ, ou une grande partie de son territoire, ne suffit pas : tant que le centre résiste, la base tient. Elle disparaît alors et l’attaquant gagne <b>la moitié de sa valeur récupérable</b> : mise et pixels payés, sans les améliorations d’attaque et de défense. La base qui a pris le centre <b>annexe aussi ${Math.round(ANX*100)} % des pixels restants</b>, les plus proches de son territoire ; les autres redeviennent libres. Les pixels annexés sont des <b>pixels nuls</b> : gratuits, <b>sans aucune valeur</b>, ils ne rapportent rien au retrait ni à la suppression. Le bouton « Voir mes pixels nuls » du menu les affiche en jaune-vert. Les ordres qui la concernaient sont annulés et leur force est rendue.</p>
<ul>
<li>Pour atteindre le centre, un assaut ouvre d’abord un chemin à travers le territoire de la base (pixels ordinaires), puis tente de prendre le centre lui-même. Touchez l’emblème de la base (ou « Viser le centre ») pour que l’assaut y file directement.</li>
<li>Le centre est le seul pixel « fort » de la base : chaque tentative coûte ${Math.round(TCOR*100)} % de sa valeur (hors améliorations), une tentative toutes les ${Math.round(CWAIT*ASLOW*TICK/1000)} s environ. La force minimale d’un assaut sur un centre est de ${CMIN} tentatives.</li>
<li><b>Pixels coupés de leur base</b> : chaque pixel doit rester relié au centre de sa base par des pixels de cette même base, case voisine après case voisine. Si un assaut (ou un retrait) coupe un morceau de territoire du centre, la zone séparée ne meurt pas aussitôt : elle <b>clignote</b> et affiche un <b>compte à rebours de ${CUTS} secondes</b>. Pendant ce délai, vous pouvez la <b>raccorder</b> au reste de la base (une expansion ou un agrandissement qui comble le passage, la reprise à l’ennemi d’un pixel du passage). Une zone raccordée à temps est sauvée. Sinon, <b>tous ses pixels meurent</b> : ils redeviennent terrain libre, <b>sans aucun remboursement</b>, et la valeur de la base baisse du prix payé pour eux. Le délai court pour la zone entière (y ajouter des pixels ne le prolonge pas) et ne s’écoule que lorsque le jeu tourne. Pendant le délai, la zone reste un territoire ordinaire : l’ennemi peut l’attaquer, et elle ne peut pas être retirée (pas de remboursement). Un territoire étiré (un long chemin d’expansion, par exemple) se coupe donc en un seul pixel. Le propriétaire est prévenu par un message au moment de la coupure, puis à la mort de la zone.</li>
</ul>

<h3>8. Supprimer une base</h3>
<p>Dans le menu d’une de vos bases, « Supprimer cette base » (avec confirmation) lance un <b>démantèlement</b> : les pixels disparaissent progressivement, de l’extérieur vers le centre, puis la base s’efface. Le terrain redevient libre.</p>
<ul>
<li><b>Remboursement de ${Math.round(SCRAPREF*100)} %</b> de la valeur récupérable de la base : mise et pixels payés. Les améliorations d’attaque et de défense ne sont pas remboursées. Les zones coupées de la base et encore en sursis ne sont pas remboursées. Le montant exact est écrit sur le bouton « Supprimer ». La somme est créditée tout de suite.</li>
<li>Les assauts et expansions lancés depuis cette base sont annulés et leur force vous est rendue.</li>
<li>Impossible tant que la base est attaquée. Une base en démantèlement ne peut plus ni agir ni être attaquée.</li>
<li>Cela libère un emplacement (limite de ${MAX} bases) et de la place pour reconstruire ailleurs.</li>
</ul>

<h3>9. Temps réel et vitesse</h3>
<p>Le jeu avance par cycles d’environ ${x1(TICK/1000)} seconde. Un seul appareil calcule à la fois (un autre prend le relais s’il se tait) : la partie reprend dès qu’un joueur est connecté au site. Si la connexion est coupée, les actions sont refusées et l’argent vous est rendu.</p>

<h3>10. Niveaux de colère entre bases voisines</h3>
<p>Quand le territoire d’une de vos bases touche celui d’une base ennemie, la frontière qui les sépare est <b>coupée en deux moitiés</b> dans sa largeur : celle qui borde votre base montre <b>votre colère</b> envers la base ennemie, celle qui borde la base ennemie montre <b>sa colère</b> envers la vôtre. Chaque camp règle sa moitié, <b>indépendamment</b>, parmi ${NANG} niveaux :</p>
<ul>${ANG.map((q,i)=>`<li><b style="color:${q.c}">${i+1}. ${q.n}</b> : ${q.t}.</li>`).join('')}</ul>
<ul>
<li>Pour régler votre niveau : touchez la <b>pastille ronde</b> posée sur la frontière, ou ouvrez une de vos bases puis « Relations aux frontières », ou utilisez la liste « Relations aux frontières » du menu principal.</li>
<li>Vous ne choisissez que <b>votre</b> moitié ; celle de l’adversaire s’affiche en lecture seule.</li>
<li>Par défaut, chaque moitié est à « ${ANG[0].n} » (vert).</li>
<li>Ces niveaux ne servent qu’à <b>représenter l’état des relations</b> : ils ne changent aucun prix, aucune probabilité, ne déclenchent aucune attaque et ne bloquent rien.</li>
<li>Un niveau est conservé tant que les deux bases se touchent ; si le contact disparaît (base détruite ou supprimée), il repart de « ${ANG[0].n} » à la prochaine rencontre.</li>
</ul>

<h3>11. Réinitialiser la partie</h3>
<p>Seul le <b>propriétaire du site</b> peut remettre la partie à zéro : le bouton « Réinitialiser la partie » (avec confirmation) n’apparaît que dans son menu principal.</p>
<ul>
<li>Toutes les bases et tous les ordres des <b>deux joueurs</b> sont supprimés, et la carte repart vierge.</li>
<li>La <b>valeur de chaque base</b> (mise, améliorations, pixels payés) et la <b>force des ordres en cours</b> sont rendues à leur propriétaire, dès qu’il est connecté. Les gains déjà en attente sont conservés.</li>
<li>Les niveaux de colère sont remis à « ${ANG[0].n} ». L’autre joueur est prévenu par un message.</li>
</ul>

<h3>12. Paix entre deux bases</h3>
<p>Une de vos bases et une base ennemie, <b>où qu’elles soient sur la carte</b>, peuvent conclure un accord de paix. L’accord ne lie que <b>ces deux bases</b> : vos autres bases attaquent et sont attaquées comme avant.</p>
<ul>
<li>Ouvrez le bouton « Paix » du menu principal (ou « Paix » dans le menu d’une de vos bases), choisissez votre base et la base ennemie dans les listes ou en les touchant sur la carte, puis « Proposer la paix ».</li>
<li>L’adversaire doit <b>accepter</b> (liste « Accords de paix » du menu). Tant qu’il n’a pas répondu, rien ne change ; il peut refuser, et vous pouvez retirer votre proposition.</li>
<li>Tant que la paix est en vigueur, ces deux bases <b>ne peuvent plus s’attaquer</b>, dans aucun sens. Un assaut déjà en cours entre elles s’arrête et sa force restante est rendue.</li>
<li>Un <b>trait continu</b> relie les deux bases sur la carte ; touchez la pastille au milieu pour gérer l’accord.</li>
<li>L’un ou l’autre peut <b>rompre la paix à tout moment</b>, mais la rupture ne prend effet qu’au bout de <b>${BRKS} secondes</b> (le trait passe en pointillés et l’adversaire est prévenu). Elle prend fin aussi si l’une des deux bases tombe ou est supprimée.</li>
<li>La paix ne change ni les niveaux de colère, ni les prix, ni les relations avec les autres bases.</li>
</ul>

<h3>13. Base principale</h3>
<p>Vous pouvez désigner <b>une</b> de vos bases comme <b>base principale</b> (menu de la base, « Désigner comme base principale »). C’est purement visuel : son emblème est agrandi et porte une <b>couronne</b> et un <b>anneau doré</b>, pour que chacun la repère d’un coup d’œil. Redésignez-la pour retirer le rang ; une seule base principale par joueur.</p>

<h3>14. Lier deux de vos bases</h3>
<p>Un <b>lien</b> (« Relier deux bases » du menu, ou « Lien » dans le menu d’une base) unit deux de vos bases par un trait violet en pointillés. Son prix dépend de <b>chacune des deux bases</b> : ${Math.round(LKC*100)} % de l’argent investi (mise, améliorations, pixels payés) <b>plus</b> ${Math.round(LKP*100)} % de la valeur du territoire (nombre de pixels non nuls × prix du pixel de la base), additionnés pour les deux. Plus les bases sont riches et étendues, plus le lien coûte cher (au moins ${f(MIN)}). Chaque base peut avoir jusqu’à <b>${MAXLK} liens</b> (avec ${MAXLK} autres de vos bases au plus), pas un de plus.</p>
<ul>
<li>Si l’une des bases reliées <b>tombe</b> (son centre est pris), <b>chacune</b> des bases qui lui étaient reliées reçoit <b>le quart</b> des pixels que la base tombée tenait encore à ce moment-là (pixels nuls non comptés), en terrain libre autour de son territoire (moins s’il n’y a pas assez de place). Ces pixels <b>s’ajoutent à la valeur</b> de la base comme si elle les avait achetés, au plus à hauteur du quart de la valeur de la base tombée.</li>
<li>Rompre un lien ne rembourse rien. Supprimer une base rompt ses liens et rembourse la base, pas ses liens.</li>
</ul>

<h3>15. Retirer des pixels</h3>
<p>Dans le menu d’une de vos bases, « Retirer des pixels » vous laisse <b>choisir précisément</b> quels pixels de son territoire rendre au terrain libre, donc aussi <b>combien</b>.</p>
<ul>
<li>Touchez les pixels de la base sur la carte : ils passent en rouge. Le <b>pinceau</b> (${BR.map(r=>brushCells(50,50,r).length).join(', ')} px) règle le nombre de pixels choisis à chaque toucher ; retoucher un pixel choisi le désélectionne. Zoomez pour viser juste.</li>
<li>Le <b>centre</b> de la base ne peut jamais être retiré.</li>
<li><b>Remboursement : ${Math.round(RMREF*100)} %</b> du prix payé. Le prix d’un pixel est le « coût/pixel » de la base ; retirer un pixel <b>payé</b> en rend ${Math.round(RMREF*100)} %. Sont « payés » les pixels obtenus par expansion ou agrandissement et encore comptés dans la valeur de la base (le menu de la base en donne le nombre). Les autres pixels (disque de départ, pixels conquis) se retirent sans remboursement s’il n’y a plus de pixels payés. Retirer un pixel <b>nul</b> (annexé) ne rapporte jamais rien et ne change pas la valeur de la base.</li>
<li>La valeur de la base baisse du prix payé pour ces pixels : ils ne seront pas remboursés une seconde fois à la suppression de la base.</li>
<li>Attention : les pixels qui se retrouvent <b>coupés du centre</b> par ce retrait meurent sans remboursement (voir « La chute d’une base »).</li>
<li>Impossible tant que la base est attaquée ou en démantèlement.</li>
</ul>

<h3>16. Assaut automatique</h3>
<p>Plutôt que de viser vous-même une zone, vous pouvez laisser le jeu mener l’attaque. Choisissez <b>une de vos bases qui touche une base ennemie</b>, puis la <b>base ennemie à attaquer</b>, fixez la somme engagée et lancez : il n’y a plus rien à faire ensuite.</p>
<ul>
<li>Menu : « Attaque automatique » (menu principal ou menu d’une de vos bases). Trois étapes : base qui attaque, base ennemie, montant. Vous pouvez aussi toucher directement les deux bases sur la carte. Les puces proposent la somme pour ≈ 10, 25, 60, 150 ou 400 pixels conquis ; le menu affiche la chance de capture par pixel et le nombre moyen de pixels que votre somme permet de prendre.</li>
<li>L’ordre avance <b>tout seul</b>, pixel par pixel, comme un assaut ordinaire : mêmes probabilités (<b>r / (1 + r)</b>), mêmes prix de tentative, même limite de ${MAXQ} assauts simultanés, même rappel possible (✕ de la pastille « Auto »). Seul le choix de la direction est automatique.</li>
<li>La conquête est <b>progressive</b>, couche après couche, le long de toute la frontière de contact : aucune direction vers le centre. Les pixels renforcés sont pris en dernier.</li>
<li>Force minimale : ${FMIN} tentatives sur un pixel ordinaire de la cible (et au moins ${f(MIN)}).</li>
<li>Le <b>centre n’est jamais attaqué</b> : pour faire tomber une base, utilisez « Attaquer » et visez son centre. La force non utilisée vous est rendue.</li>
<li>L’assaut s’arrête aussi si la cible n’est plus accessible ou si une <b>paix</b> est conclue entre les deux bases. Pour viser une zone précise, utilisez toujours « Attaquer ».</li>
</ul>

<h3>17. Pixels renforcés</h3>
<p>Dans le menu d’une de vos bases, « Renforcer des pixels » vous laisse <b>choisir précisément</b> des pixels de son territoire qui deviennent <b>${RFX} fois plus résistants</b> : l’ennemi dépense <b>${RFX} fois plus de force</b> à chaque tentative sur un pixel renforcé, donc ${RFX} fois plus pour le conquérir qu’un pixel normal.</p>
<ul>
<li>Touchez les pixels de la base sur la carte : ils passent en bleu clair. Le <b>pinceau</b> (${BR.map(r=>brushCells(50,50,r).length).join(', ')} px) règle le nombre de pixels choisis à chaque toucher ; retoucher un pixel choisi le désélectionne. Validez avec le bouton du menu.</li>
<li><b>Prix</b> : ${Math.round(RFC*100)} % du prix d’un pixel de la base, par pixel renforcé (il dépend donc de l’argent investi dans la base). Cet argent n’est <b>jamais remboursé</b>, et il n’entre pas dans la valeur de la base.</li>
<li>Le <b>centre</b> ne se renforce pas : il est déjà le point le plus résistant de la base. Un pixel déjà renforcé ne se renforce pas deux fois.</li>
<li>Un pixel renforcé qui est <b>pris par l’ennemi</b> ou qui redevient libre (retrait de pixels, démantèlement, chute de la base) perd son renforcement.</li>
<li><b>Périmètre en un toucher</b> : « Tout le contour » du territoire, « Côté ennemi » (le contour à 4 cases ou moins d’un pixel adverse) ou « Cercle au choix » (touchez la carte : l’anneau autour du centre qui passe par ce point). Ajustez ensuite au pinceau, puis validez.</li>
<li>Les pixels renforcés sont <b>visibles des deux camps</b> (petit point clair). Le menu d’un assaut ordinaire signale un pixel visé renforcé. Renforcer reste possible pendant une attaque : c’est le bon moment pour réagir.</li>
</ul>

<h3>18. Créer des pixels un par un</h3>
<p>Dans le menu d’une de vos bases, « Créer des pixels » : chaque toucher choisit <b>un</b> pixel libre, qui doit toucher par un côté le territoire de la base (ou un pixel déjà choisi). Aucun pixel isolé. Chaque pixel coûte le « coût/pixel » de la base, s’ajoute à sa valeur et apparaît dès le paiement.</p>

<h3>Récapitulatif des limites</h3>
<ul>
<li>${MAX} bases par joueur, ${DMIN} cases minimum entre deux bases, ${ECART} pixels libres entre une nouvelle base et tout territoire, mise minimale ${f(MIN)}.</li>
<li>${MAXQ} assauts et ${MAXQ} expansions simultanés (expansions ciblées et agrandissements confondus).</li>
<li>Aucune limite de distance pour s’étendre, mais le chemin doit être libre.</li>
<li>${MAXLK} liens au maximum par base.</li>
<li>Assaut automatique : base attaquante au contact de la cible, au moins ${FMIN} tentatives sur un pixel ordinaire ; compte dans les ${MAXQ} assauts simultanés.</li>
<li>Pixels renforcés : jamais le centre, ${Math.round(RFC*100)} % du prix d’un pixel par pixel, ×${RFX} pour l’attaquant, non remboursé.</li>
<li>Une base en démantèlement ne peut plus être améliorée.</li>
</ul>

<div class="tip"><b>Conseils.</b> Les petites bases étendent à bas prix, mais leurs pixels sont faciles à prendre ; une grosse mise donne une base puissante, rapide et chère à détruire. Montez l’attaque des bases de première ligne et choisissez-les pour vos assauts : sans net avantage, attaquer coûte plus que cela ne rapporte. Pour détruire une base ennemie, visez son centre exact (touchez son emblème) : conquérir ses autres pixels ne la fait pas tomber. Pour atteindre un point lointain, partez de la base la plus proche : le chemin est la partie la plus chère. Rappelez un assaut qui s’enlise pour récupérer la force restante, et gardez toujours un peu de solde pour réagir à une attaque.</div>`};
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

/* Silhouettes : chaque palier a sa propre forme, de plus en plus imposante
   0 triangle (tente de garde) · 1 pentagone · 2 remparts crénelés · 3 étoile à 8 pointes · 4 soleil à 12 rayons */
const EXT=[1.1,1.04,1.04,1.14,1.2];
function silhouette(k,x,y,r){const pt=(a,q)=>c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q),up=-1.5708;c.beginPath();
 if(k===0)for(let j=0;j<3;j++)pt(up+j/3*TAU,r*1.1);
 else if(k===1)for(let j=0;j<5;j++)pt(up+j/5*TAU,r*1.04);
 else if(k===2)for(let j=0;j<8;j++){const a=up+j/8*TAU;pt(a-.2,r*.8);pt(a-.2,r*1.04);pt(a+.2,r*1.04);pt(a+.2,r*.8)}
 else if(k===3)for(let j=0;j<16;j++)pt(up+j/16*TAU,j%2?r*.7:r*1.14);
 else for(let j=0;j<24;j++)pt(up+j/24*TAU,j%2?r*.84:r*1.2);
 c.closePath()}

/* Emblème : la silhouette dépend du palier (donc de l’argent investi au départ), les pointes montrent l’attaque, les arcs la défense.
   La base principale du joueur est agrandie, avec aura, anneau doré et couronne. */
function emblem(b,o){
 const{s,ox,oy,u}=geo,k=tier(b.i),A=b.a|0,D=b.d|0,P=PAL[b.c],M=!!o.main,U=u*(M?1.3:1),x=ox+(b.x+.5)*s,y=oy+(b.y+.5)*s,
 r=(8+k*2.4+(A+D)*.25)*U,R2=r*EXT[k]+4.2*U,R3=R2+3*U,gold=A>=9,full=D>=9,len=(4+A*.75)*U,RO=R3+len;
 c.save();c.globalAlpha=o.ghost?.8:o.dying?.5:1;
 const gl=M?.4:k>=3?.2:0;
 if(gl){const g0=c.createRadialGradient(x,y,R2*.6,x,y,RO+(M?16:9)*U);g0.addColorStop(0,'rgba(255,224,130,'+gl+')');g0.addColorStop(1,'rgba(255,224,130,0)');
  c.beginPath();c.arc(x,y,RO+(M?16:9)*U,0,TAU);c.fillStyle=g0;c.fill()}
 c.beginPath();c.arc(x,y,R2+2.5*U,0,TAU);c.fillStyle='rgba(6,10,22,.5)';c.fill();
 c.lineCap='round';c.lineWidth=2.6*U;
 for(let j=0;j<9;j++){c.beginPath();c.arc(x,y,R2,j/9*TAU-1.5708+.09,(j+1)/9*TAU-1.5708-.09);
  c.strokeStyle=j<D?(full?'#ffe39a':'#e6edff'):'rgba(255,255,255,.14)';c.stroke()}
 c.lineCap='butt';
 const slot=[0,3,6,1,4,7,2,5,8];
 for(let j=0;j<A;j++){const a=(slot[j]+.5)/9*TAU-1.5708,ca=Math.cos(a),sa=Math.sin(a),w=(2.1+A*.12)*U,r0=R3-.5*U;
  c.beginPath();c.moveTo(x+ca*r0-sa*w,y+sa*r0+ca*w);c.lineTo(x+ca*(r0+len),y+sa*(r0+len));c.lineTo(x+ca*r0+sa*w,y+sa*r0-ca*w);c.closePath();
  c.fillStyle=gold?'#ffd972':P.l;c.fill();c.lineWidth=1;c.strokeStyle=P.d;c.stroke()}
 silhouette(k,x,y,r);
 const gr=c.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r*1.1);gr.addColorStop(0,P.l);gr.addColorStop(.55,P.m);gr.addColorStop(1,P.d);
 c.fillStyle=gr;c.fill();c.lineJoin='round';c.lineWidth=(1.4+k*.5)*U;c.strokeStyle=TIERC[k];
 if(k>=3){c.shadowColor=TIERC[k];c.shadowBlur=7*U}
 c.stroke();c.shadowBlur=0;c.shadowColor='transparent';
 if(k===4){silhouette(k,x,y,r*.8);c.lineWidth=1*U;c.strokeStyle='rgba(255,241,189,.55)';c.stroke()}
 c.beginPath();c.arc(x,y,r*.5,0,TAU);c.fillStyle='rgba(6,10,22,.55)';c.fill();
 if(k===0){c.beginPath();c.arc(x,y,r*.2,0,TAU);c.fillStyle='#fff';c.fill()}
 else if(k===4)crown(x,y+r*.04,r*.34,r*.26,'#ffd972');
 else{star(x,y,r*.4,r*.17,k+4);c.fillStyle=k>2?'#ffd972':'#fff';c.fill()}
 const bd=(dx,col,t)=>{const bx=x+dx*r*.82,by=y+r*.82,br=Math.max(5.6,5.8*U);
  c.beginPath();c.arc(bx,by,br,0,TAU);c.fillStyle=col;c.fill();c.lineWidth=1;c.strokeStyle='#0b1020';c.stroke();
  c.fillStyle='#0b1020';c.font=`700 ${Math.max(8,br*(t>9?1:1.2))}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(t,bx,by+.5)};
 bd(-1,ATKC,A+1);bd(1,DEFC,D+1);
 if(M){const Rm=RO+3*U;
  c.beginPath();c.arc(x,y,Rm,0,TAU);c.lineWidth=2.4*U;c.strokeStyle=GOLD;c.stroke();
  c.beginPath();c.arc(x,y,Rm+3*U,0,TAU);c.lineWidth=1.2*U;c.strokeStyle=P.l;c.stroke();
  crown(x,y-Rm-8*U,10*U,8*U,GOLD)}
 const RS=RO+(M?10:5)*U;
 if(o.sel){c.beginPath();c.arc(x,y,RS,0,TAU);c.setLineDash([5,4]);c.lineWidth=2;c.strokeStyle='#fff';c.stroke();c.setLineDash([])}
 else if(o.cand){c.beginPath();c.arc(x,y,RS,0,TAU);c.setLineDash([2,4]);c.lineWidth=2;c.strokeStyle=GOLD;c.stroke();c.setLineDash([])}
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
   const k=tier(sb.i),A=sb.a|0,D=sb.d|0,rg=(8+k*1.8+(A+D)*.25)*u+7.2*u+(4+A*.75)*u+(q.k==='a'?16:9)*u;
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
 if(tgt&&tgt.k==='new'){const n=Math.max(amt(),MIN),ok=!tgt.err,x=X(tgt.x+.5),y=Y(tgt.y+.5);
  c.beginPath();c.arc(x,y,rb(n)*s,0,TAU);c.fillStyle=ok?PAL[m].g:'rgba(255,107,107,.14)';c.fill();
  c.setLineDash([6,5]);c.lineWidth=1.5;c.strokeStyle=ok?PAL[m].l:'#ff6b6b';c.stroke();c.setLineDash([]);
  emblem({o:me,c:m,x:tgt.x,y:tgt.y,i:n,a:0,d:0},{ghost:1})}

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
  if(tgt.k==='bpick'||tgt.k==='new'){c.beginPath();c.arc(x,y,rb(Math.max(amt(),MIN))*s,0,TAU);c.fillStyle='rgba(255,255,255,.07)';c.fill();c.setLineDash([4,4]);c.lineWidth=1.2;c.strokeStyle='rgba(255,255,255,.5)';c.stroke();c.setLineDash([])}
  else{c.beginPath();c.arc(x,y,5*u,0,TAU);c.lineWidth=1.5;c.strokeStyle='rgba(255,255,255,.6)';c.stroke()}}

 /* pastilles de relation sur les frontières : un disque coupé en deux, la moitié tournée vers ma base = ma colère, l’autre = la sienne */
 if(!tgt||tgt.k==='own'||tgt.k==='rel')for(const q of BD){const bm=B[q.m],be=B[q.e];if(!bm||!be)continue;
  const x=X(q.x),y=Y(q.y),r=Math.max(5,6.5*u),th=Math.atan2(be.y-bm.y,be.x-bm.x),on=!!tgt&&tgt.k==='rel'&&tgt.a===q.m&&tgt.b===q.e;
  c.beginPath();c.arc(x,y,r+2*u,0,TAU);c.fillStyle='rgba(6,10,22,.78)';c.fill();
  c.beginPath();c.arc(x,y,r,th+Math.PI/2,th+Math.PI*1.5);c.closePath();c.fillStyle=ANG[RL(q.m,q.e)].c;c.fill();
  c.beginPath();c.arc(x,y,r,th-Math.PI/2,th+Math.PI/2);c.closePath();c.fillStyle=ANG[RL(q.e,q.m)].c;c.fill();
  c.beginPath();c.arc(x,y,r,0,TAU);c.lineWidth=on?2.4:1.2;c.strokeStyle=on?'#fff':'rgba(255,255,255,.75)';c.stroke()}
 for(const id in B)emblem(B[id],{sel:sel.has(id),cand:cand.has(id),dying:!!B[id].dm,main:(G.mn||{})[B[id].o]===id});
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
