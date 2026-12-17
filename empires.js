/* Empires v3 : module isolé (Shadow DOM). Utilise S, save, render, DB, ME, OWN, RO, firstSnap, DEVID du site.

   RÈGLES
   · Une base posée est toujours un petit disque de pixels (≈ 37), quelle que soit la mise. La mise fixe
     sa portée, sa vitesse d’expansion et sa puissance.
   · Le territoire ne grandit jamais seul. Pour s’étendre sur le terrain gris, on touche un point à portée d’une
     de ses bases, on choisit laquelle et on paie : les pixels n’apparaissent qu’autour du point touché.
   · Deux territoires qui se touchent ne se combattent jamais seuls : la frontière est un cessez-le-feu.
     Pour conquérir, on touche une zone ennemie, on CHOISIT la base qui attaque (elle doit toucher la cible)
     et on paie un assaut (l’argent devient de la « force »). Les pixels visés sont ceux du front proches du point touché.
   · Chaque tentative d’un pixel consomme de la force. Elle réussit avec la probabilité r/(1+r), où
     r = (attaque × puissance de la base attaquante) / (défense × puissance de la base visée).
   · Attaque et défense : niveau 1 → 10, multiplicateur ×1 → ×5. À niveaux égaux, ils s’annulent :
     c’est l’argent investi et le niveau relatif qui font la différence.
   · Une base tombe quand l’ennemi tient plus de la moitié de son cœur (7×7) : il gagne la moitié de sa valeur.
   · Une base peut être supprimée (sans remboursement) : ses pixels disparaissent progressivement, de l’extérieur vers le centre. */
(()=>{'use strict';

/* ═════════ RÈGLES (sans interface) ═════════ */
const W=96,H=56,N=W*H,MIN=1000,MAX=10,MAXQ=3,LVL=10,TAU=Math.PI*2,KC=.32,
EK=.35,      // prix d’un pixel de terrain libre = EK × prix d’un pixel de la base (remplir toute la zone ≈ 35 % de la mise)
R0=3.5,      // rayon du disque de départ d’une base
LIFE=240,    // durée maximale d’un ordre, en cycles de calcul
TICK=1500,   // durée d’un cycle de calcul (ms) : c’est le réglage global de la vitesse des pixels
DMT=4,       // un démantèlement dure DMT cycles
IDS='abcdefghijklmnopqrst',
NOMS=['Avant-poste','Bastion','Citadelle','Forteresse','Palais impérial'];
const f=n=>Math.floor(n).toLocaleString('fr-FR'),
lv=n=>Math.min(7,Math.max(1,Math.log10(n)-2)),
tier=n=>Math.min(4,Math.floor((lv(n)-1)/1.25)),
rad=b=>6+4*lv(b.i),                       // portée : rayon d’influence
gw=b=>1+.55*(lv(b.i)-1),                  // vitesse d’expansion : ×1 (1 000) → ×4,3 (1 milliard)
pw=b=>1+.3*lv(b.i),                       // puissance liée à l’investissement
aL=b=>(b.a|0)+1,dL=b=>(b.d|0)+1,          // niveaux 1..10 (stockés 0..9)
mul=l=>1+4*(l-1)/(LVL-1),ATK=b=>mul(aL(b)),DEF=b=>mul(dL(b)),
up=(b,k)=>Math.ceil(b.i*(k==='a'?.3:.25)*((b[k]|0)+1)),   // coût du niveau suivant
odds=(a,v)=>{const r=ATK(a)*pw(a)/(DEF(v)*pw(v));return r/(1+r)},
/* coût d’une tentative contre le pixel j de la base v : le cœur résiste jusqu’à 3× plus que la périphérie */
tc=(v,j)=>Math.max(1,v.i*KC/rad(v)**2*(1+2*Math.max(0,1-Math.hypot(j%W-v.x,(j/W|0)-v.y)/rad(v)))),
minF=(v,j)=>Math.max(MIN,Math.ceil(25*tc(v,j))),
/* prix d’un pixel de terrain libre autour de la base b, et mise minimale d’une expansion */
ec=b=>Math.max(1,b.i*KC/rad(b)**2*EK),
minG=b=>Math.max(MIN,Math.ceil(20*ec(b))),
nb=j=>{const x=j%W,r=[];if(x<W-1)r.push(j+1);if(x)r.push(j-1);if(j<N-W)r.push(j+W);if(j>=W)r.push(j-W);return r},
fresh=()=>({g:'.'.repeat(N),b:{},w:{},e:{},att:[],n:0,h:''}),
norm=d=>{d.b=d.b||{};d.w=d.w||{};d.e=d.e||{};d.att=d.att||[];return d};

/* bases de o (hors démantèlement) qui touchent le territoire de la base t */
function contacts(d,o,t){const B=d.b,s=new Set();
 for(let j=0;j<N;j++)if(d.g[j]===t)for(const m of nb(j)){const a=B[d.g[m]];if(a&&a.o===o&&!a.dm)s.add(d.g[m])}
 return[...s]}

/* bases de o dont la portée couvre le point (x,y), de la plus proche à la plus lointaine */
const growers=(d,o,x,y)=>Object.keys(d.b).filter(id=>{const b=d.b[id];return b.o===o&&!b.dm&&Math.hypot(b.x-x,b.y-y)<=rad(b)})
 .sort((p,q)=>Math.hypot(d.b[p].x-x,d.b[p].y-y)-Math.hypot(d.b[q].x-x,d.b[q].y-y));

/* cases libres collées au territoire de la base id et à portée de celle-ci */
const fron=(g,id,b)=>{const r=[],R=rad(b);
 for(let j=0;j<N;j++)if(g[j]==='.'&&Math.hypot(j%W-b.x,(j/W|0)-b.y)<=R&&nb(j).some(m=>g[m]===id))r.push(j);
 return r};

function buildErr(d,o,x,y,n){
 const B=d.b,L=Object.values(B),cell=B[d.g[y*W+x]];
 if(!(n>=MIN))return'Minimum '+f(MIN)+'.';
 if(L.filter(b=>b.o===o).length>=MAX)return MAX+' bases maximum.';
 if(cell&&cell.o!==o)return'Zone ennemie : attaquez-la plutôt.';
 if(L.some(b=>Math.hypot(b.x-x,b.y-y)<9))return'Trop près d’une autre base (9 cases minimum).';
 for(let yy=Math.max(0,y-5);yy<=Math.min(H-1,y+5);yy++)for(let xx=Math.max(0,x-5);xx<=Math.min(W-1,x+5);xx++){
  const v=B[d.g[yy*W+xx]];if(v&&v.o!==o&&Math.hypot(xx-x,yy-y)<=4.5)return'Territoire ennemi trop proche.'}
 if(!IDS.split('').some(k=>!B[k]))return'Plus d’emplacement libre.';
 return''}

/* une base démarre toujours avec le même petit disque, quelle que soit la mise */
function build(d,o,c,x,y,n){
 const e=buildErr(d,o,x,y,n);if(e)return e;
 const id=IDS.split('').find(k=>!d.b[k]),g=d.g.split('');
 d.b[id]={o,c,x,y,i:n,s:n,a:0,d:0};
 for(let j=0;j<N;j++)if(Math.hypot(j%W-x,(j/W|0)-y)<=R0&&(g[j]==='.'||(d.b[g[j]]||{}).o===o))g[j]=id;
 d.g=g.join('');return''}

function upgrade(d,o,id,k,lvl){
 const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 if((b[k]|0)>=LVL-1)return'Niveau maximum atteint.';
 if((b[k]|0)!==lvl)return'Le niveau a déjà changé, réessayez.';
 b.s+=up(b,k);b[k]=lvl+1;return''}

/* suppression d’une base : ordres annulés (force restituée), puis les pixels disparaissent cycle après cycle */
function scrap(d,o,id){
 const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';
 if(b.dm)return'Démantèlement déjà en cours.';
 if(d.att.some(q=>q.k!=='g'&&q.t===id))return'Impossible : cette base est attaquée.';
 d.att=d.att.filter(q=>{if(q.s!==id)return true;d.e[o]=(d.e[o]||0)+Math.floor(q.f);return false});
 b.dm=1;return''}

/* expansion sur le terrain libre : la base s choisie, le point (x,y) visé, n = force payée */
function expandErr(d,o,s,x,y,n){
 const b=d.b[s];
 if(!b||b.o!==o)return'Choisissez la base qui s’étend.';
 if(b.dm)return'Cette base est en cours de démantèlement.';
 if(d.g[y*W+x]!=='.')return'Touchez une zone grise libre.';
 if(Math.hypot(b.x-x,b.y-y)>rad(b))return'Hors de portée de cette base (portée '+Math.round(rad(b))+').';
 if(d.att.filter(q=>q.o===o&&q.k==='g').length>=MAXQ)return MAXQ+' expansions maximum en même temps.';
 if(n<minG(b))return'Mise minimale pour cette base : '+f(minG(b))+'.';
 if(!fron(d.g,s,b).length)return'Aucune case libre à étendre autour de cette base.';
 return''}
function expand(d,o,c,s,x,y,n){
 const e=expandErr(d,o,s,x,y,n);if(e)return e;
 d.att.push({u:Math.random().toString(36).slice(2,8),o,c,k:'g',t:'',s,x,y,f:n,m:n,z:0,n:0});return''}

/* assaut : la base s (obligatoirement choisie) attaque la base du pixel (x,y) */
function assaultErr(d,o,s,x,y,n){
 const j=y*W+x,t=d.g[j],v=d.b[t],a=d.b[s];
 if(!v||v.o===o)return'Touchez une zone ennemie.';
 if(v.dm)return'Cette base est en cours de démantèlement.';
 if(!a||a.o!==o)return'Choisissez la base qui attaque.';
 if(a.dm)return'La base attaquante est en cours de démantèlement.';
 if(d.att.filter(q=>q.o===o&&q.k!=='g').length>=MAXQ)return MAXQ+' assauts maximum en même temps.';
 if(!contacts(d,o,t).includes(s))return'Cette base ne touche pas la cible : choisissez-en une autre.';
 if(n<minF(v,j))return'Force minimale contre cette cible : '+f(minF(v,j))+'.';
 return''}
function assault(d,o,c,s,x,y,n){
 const e=assaultErr(d,o,s,x,y,n);if(e)return e;
 d.att.push({u:Math.random().toString(36).slice(2,8),o,c,t:d.g[y*W+x],s,x,y,f:n,m:n,z:0,n:0});return''}

/* Les tentatives se concentrent sur les cases candidates les plus proches du point touché : on garde celles
   situées à moins de « largeur » de la plus proche, puis on en tire deux au hasard et la plus proche gagne. */
const band=(fr,dist,q,cost)=>{let near=1e9;for(const j of fr)near=Math.min(near,dist(j));
 const lim=near+Math.min(7,2.5+Math.sqrt(q.m/cost)/12);return{lim,L:fr.filter(j=>dist(j)<=lim)}};
const pick=(L,dist)=>{let ix=0,bd=1e9;for(let r=0;r<2;r++){const i=Math.random()*L.length|0,dd=dist(L[i]);if(dd<bd){ix=i;bd=dd}}return ix};

/* Un assaut : à chaque cycle, des pixels du front de la base attaquante tentent de prendre des pixels de la base visée.
   Retourne false quand l’assaut est terminé. */
function raid(d,g,q){
 const B=d.b,v=B[q.t],a=B[q.s];if(!v||!a)return false;
 const dist=j=>Math.hypot(j%W-q.x,(j/W|0)-q.y),edge=j=>g[j]===q.t&&nb(j).some(m=>g[m]===q.s),
 c0=tc(v,q.y*W+q.x),pr=odds(a,v),fr=[];
 for(let j=0;j<N;j++)if(edge(j))fr.push(j);
 if(!fr.length)return++q.z<3;
 q.z=0;
 const{lim,L}=band(fr,dist,q,c0);
 let n=15+Math.min(70,Math.floor(q.f/c0/40));
 while(n-->0&&L.length){
  const ix=pick(L,dist),j=L[ix];
  if(!edge(j)){L[ix]=L[L.length-1];L.pop();continue}
  const c=tc(v,j);
  if(q.f<c)return false;
  q.f-=c;
  if(Math.random()<pr){g[j]=q.s;L[ix]=L[L.length-1];L.pop();
   for(const m of nb(j))if(edge(m)&&dist(m)<=lim&&!L.includes(m))L.push(m)}
 }
 return++q.n<LIFE&&q.f>=1}

/* Une expansion : à chaque cycle, des cases libres proches du point touché passent à la base choisie (sans résistance). */
function spread(d,g,q){
 const b=d.b[q.s];if(!b||b.dm)return false;
 const e=ec(b),R=rad(b),dist=j=>Math.hypot(j%W-q.x,(j/W|0)-q.y),
 free=j=>g[j]==='.'&&Math.hypot(j%W-b.x,(j/W|0)-b.y)<=R&&nb(j).some(m=>g[m]===q.s),fr=[];
 for(let j=0;j<N;j++)if(free(j))fr.push(j);
 if(!fr.length)return++q.z<3;
 q.z=0;
 const{lim,L}=band(fr,dist,q,e);
 let n=Math.round((12+Math.min(40,Math.floor(q.f/e/40)))*gw(b));
 while(n-->0&&L.length){
  const ix=pick(L,dist),j=L[ix];L[ix]=L[L.length-1];L.pop();
  if(!free(j))continue;
  if(q.f<e)return false;
  q.f-=e;g[j]=q.s;
  for(const m of nb(j))if(free(m)&&dist(m)<=lim&&!L.includes(m))L.push(m)}
 return++q.n<LIFE&&q.f>=e}

function sim(d){
 const g=d.g.split(''),B=d.b;
 /* ordres en cours (assauts et expansions), dans un ordre aléatoire pour ne favoriser personne ; la force restante est restituée */
 const run=[];
 for(const q of d.att.sort(()=>Math.random()-.5)){if(q.k==='g'?spread(d,g,q):raid(d,g,q))run.push(q);else d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f)}
 d.att=run;
 /* démantèlement : les pixels les plus éloignés du centre disparaissent d’abord */
 for(const id in B){const b=B[id];if(!b.dm)continue;
  const T=[];for(let j=0;j<N;j++)if(g[j]===id)T.push([Math.hypot(j%W-b.x,(j/W|0)-b.y)+Math.random()*2.5,j]);
  T.sort((p,q)=>q[0]-p[0]);
  const k=Math.ceil(T.length/(DMT+1-b.dm));   // quatre cycles, un quart des pixels à chaque fois
  for(let i=0;i<k&&i<T.length;i++)g[T[i][1]]='.';
  if(k>=T.length)delete B[id];else b.dm++}
 /* base détruite si l’ennemi tient plus de la moitié de son cœur */
 for(const id in B){const b=B[id];if(b.dm)continue;let foe=0,all=0,who;
  for(let y=b.y-3;y<=b.y+3;y++)for(let x=b.x-3;x<=b.x+3;x++){if(x<0||y<0||x>=W||y>=H)continue;all++;const v=B[g[y*W+x]];if(v&&v.o!==b.o){foe++;who=v.o}}
  if(foe>all/2){d.w[who]=(d.w[who]||0)+Math.floor(b.s/2);delete B[id];
   for(let j=0;j<N;j++)if(g[j]===id)g[j]='.';
   d.att=d.att.filter(q=>{if(q.t!==id&&q.s!==id)return true;d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f);return false})}
 }
 d.g=g.join('');
}
/* ═════════ FIN DES RÈGLES ═════════ */

const PAL=[{m:'#3d8bff',l:'#a9d0ff',d:'#10306f',f:'rgba(61,139,255,.8)',g:'rgba(61,139,255,.13)'},
 {m:'#ff4d5e',l:'#ffadb4',d:'#6b1220',f:'rgba(255,77,94,.8)',g:'rgba(255,77,94,.13)'}],
TIERC=['#cfd8ea','#cfd8ea','#ffd972','#ffd972','#fff1bd'],ATKC='#ffa94d',DEFC='#d3e2ff',GOLD='#ffd54a';
const K=n=>new Intl.NumberFormat('fr-FR',{notation:'compact',maximumFractionDigits:1}).format(n),
x1=n=>n.toFixed(1).replace('.',','),
nom=(b,id)=>NOMS[tier(b.i)]+' '+id.toUpperCase(),
ME_=()=>typeof ME!=='undefined'?ME:null,mine=()=>typeof OWN!=='undefined'&&OWN?0:1;

const host=document.createElement('div'),R=host.attachShadow({mode:'open'});
R.innerHTML=`<style>
*{box-sizing:border-box;margin:0}
[hidden]{display:none!important}
.o{--ink:#eaeefb;--mute:#8f9bb8;--line:rgba(255,255,255,.1);--gold:#f3c969;--me:#3d8bff;
 position:fixed;inset:0;z-index:90;display:none;flex-direction:column;color:var(--ink);
 background:radial-gradient(110% 70% at 50% -10%,#1a2542 0,#0a0f1f 62%);
 font-size:14px;line-height:1.4;font-family:inherit;font-variant-numeric:tabular-nums;
 padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.o.on{display:flex}
button,input{font:inherit;color:inherit}
button{cursor:pointer;border:1px solid var(--line);background:rgba(255,255,255,.06);border-radius:10px;padding:8px 12px;transition:background .15s,transform .06s}
button:hover:not(:disabled){background:rgba(255,255,255,.13)}button:active:not(:disabled){transform:scale(.97)}
button:disabled{opacity:.38;cursor:default}button:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
small{color:var(--mute);font-size:12px}
.top{display:flex;align-items:center;gap:10px;padding:10px 14px 6px}
.brand{display:flex;align-items:center;gap:10px;flex:1;min-width:0}
.brand b{display:block;font-size:17px;line-height:1.1}.brand small{display:block}
.logo{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;font-style:normal;background:linear-gradient(145deg,var(--me),#0d1530);box-shadow:0 4px 14px -4px var(--me)}
.bal{text-align:right}.bal small{display:block}.bal b{font-size:16px;color:var(--gold)}
.ico{width:36px;height:36px;padding:0}.sm{width:30px;height:30px;border-radius:9px}
.score{padding:2px 14px 8px}
.sb{display:flex;height:8px;border-radius:5px;background:rgba(255,255,255,.08);overflow:hidden}.sb i{display:block;height:100%;transition:width .6s}.sb s{flex:1}
.sl{display:flex;justify-content:space-between;gap:8px;margin-top:5px}.sl span{display:flex;gap:6px;align-items:baseline}.sl b{font-size:15px}
.mid{flex:1;min-height:0;display:flex;flex-direction:column}
.stage{position:relative;flex:1;min-height:150px;margin:0 8px}
canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:manipulation;cursor:crosshair}
#toast{position:absolute;left:50%;bottom:10px;transform:translate(-50%,8px);max-width:92%;padding:9px 16px;border-radius:12px;background:rgba(10,14,28,.95);border:1px solid var(--line);box-shadow:0 8px 24px #0008;opacity:0;pointer-events:none;transition:.2s;text-align:center}
#toast.on{opacity:1;transform:translate(-50%,0)}#toast.err{border-color:#ff6b7a99}#toast.ok{border-color:#5fe0a099}
.sheet{padding:10px 12px 12px;max-height:50%;overflow:auto;display:flex;flex-direction:column;gap:12px}
@media(min-width:900px){.mid{flex-direction:row}.sheet{width:390px;max-height:none;border-left:1px solid var(--line);margin-right:8px}}
#ops{display:flex;flex-wrap:wrap;gap:6px}#ops:empty{display:none}
.pill{display:inline-flex;gap:6px;align-items:center;padding:4px 5px 4px 11px;border-radius:99px;background:rgba(255,255,255,.07);border:1px solid var(--line);font-size:12.5px}
.pill.bad{padding-right:11px;background:rgba(255,77,94,.14);border-color:rgba(255,77,94,.4)}.pill button{padding:0 7px;border-radius:99px;height:22px}
.cd{display:flex;flex-direction:column;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--line)}
.ch{display:flex;align-items:center;gap:10px}.ch h3{font-size:16px;flex:1;min-width:0}.ch h3 small{font-weight:400}
.dot{width:10px;height:10px;border-radius:50%;flex:none}
.st{display:flex;flex-wrap:wrap;gap:6px}.st span{background:rgba(255,255,255,.06);border-radius:8px;padding:4px 9px;font-size:12.5px;color:var(--mute)}.st b{color:var(--ink)}
.row{display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center}
.rh{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.rh b{font-size:15px}.rh em{font-style:normal;color:var(--mute);font-size:12.5px}
.pips{display:flex;gap:3px}.pips i{flex:1;height:7px;border-radius:4px;background:rgba(255,255,255,.1)}.pips i.on{background:var(--c)}
.row>button{grid-column:2;grid-row:1/3}
.up{min-width:122px;border:0;font-weight:700;line-height:1.25;background:linear-gradient(135deg,#ffe08a,#f0b13a);color:#2a1d00}.up:hover:not(:disabled){background:linear-gradient(135deg,#ffe9a8,#f5be55)}
.go{width:100%;border:0;padding:13px;border-radius:12px;font-weight:700;font-size:15px;color:#fff;background:linear-gradient(135deg,var(--me),#2a3fb0);box-shadow:0 8px 20px -8px var(--me)}
.go.atk{background:linear-gradient(135deg,#ff6a3d,#e0243f);box-shadow:0 8px 20px -8px #ff4d5e}
.warn{color:#ffbcc2;background:rgba(255,77,94,.1);border:1px solid rgba(255,77,94,.28);border-radius:10px;padding:7px 10px;font-size:13px}
.lnk{border:0;background:none;padding:0 0 0 6px;color:var(--gold);text-decoration:underline;font-size:13px}
.vs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.vs div{background:rgba(255,255,255,.05);border-radius:10px;padding:8px 10px}.vs small{display:block}.vs b{font-size:17px}
.meter{height:8px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden}.meter i{display:block;height:100%;background:linear-gradient(90deg,#ff9f43,#ffd972)}
.mh{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px}.mh b{font-size:18px}
.lg{display:flex;align-items:center;gap:10px}.lg i{width:12px;height:12px;border-radius:4px;flex:none}
.amt{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.amt label{width:100%;color:var(--mute);font-size:12.5px}
.amt input{flex:1;min-width:120px;font-size:16px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid var(--line)}
.chips{display:flex;gap:6px;flex-wrap:wrap}.chips button{padding:6px 10px;font-size:12.5px}
.seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;border-radius:12px;background:rgba(255,255,255,.06)}
.seg button{border:0;background:none;padding:8px}.seg button.on{background:rgba(255,255,255,.17);font-weight:700}
.picks{display:flex;flex-direction:column;gap:6px;margin-top:5px}
.pick{display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:8px 10px}
.pick b{font-size:13.5px}.pick small{margin-left:auto;text-align:right}
.pick.on{border-color:var(--gold);background:rgba(243,201,105,.15)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dng{border-color:rgba(255,77,94,.5);color:#ffbcc2}.dng:hover:not(:disabled){background:rgba(255,77,94,.18)}
.help{position:absolute;inset:0;z-index:5;display:flex;justify-content:center;padding:10px;background:rgba(5,8,18,.86);backdrop-filter:blur(5px)}
.hp{width:min(780px,100%);display:flex;flex-direction:column;border:1px solid var(--line);border-radius:16px;background:#0e1530;overflow:hidden}
.hp header{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line)}.hp header h2{flex:1;font-size:18px}
.hp article{overflow:auto;padding:2px 18px 26px;line-height:1.55}
.hp h3{margin:22px 0 6px;font-size:15.5px;color:var(--gold)}
.hp p,.hp li{color:#cfd7ee}.hp p{margin:6px 0}.hp ul{margin:6px 0;padding-left:20px}.hp li{margin:3px 0}
.hp b{color:var(--ink)}
.hp table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12.5px}
.hp th,.hp td{padding:5px 6px;text-align:right;border-bottom:1px solid var(--line)}.hp th:first-child,.hp td:first-child{text-align:left}
.hp th{color:var(--mute);font-weight:600}
.hp .tip{background:rgba(243,201,105,.1);border:1px solid rgba(243,201,105,.3);border-radius:10px;padding:8px 12px;margin:10px 0}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
<div class="o">
 <header class="top"><div class="brand"><i class="logo">⚔</i><div><b>Empires</b><small>Conquête en temps réel</small></div></div>
  <div class="bal"><small>Solde</small><b id="bal">0</b></div>
  <button id="hq" class="ico" aria-label="Comment jouer">?</button><button id="x" class="ico" aria-label="Quitter le jeu">✕</button></header>
 <div class="score" id="sc"></div>
 <div class="mid"><div class="stage"><canvas></canvas><div id="toast" role="status"></div></div>
  <aside class="sheet"><div id="ops"></div><div id="card"></div>
   <div class="amt" id="amrow"><label id="amlab" for="am">Montant à investir</label>
    <input id="am" type="number" min="${MIN}" step="${MIN}" value="10000" inputmode="numeric">
    <div class="chips">${[1e3,1e4,1e5,1e6].map(v=>`<button data-a="setv" data-v="${v}">${K(v)}</button>`).join('')}<button data-a="setv" data-v="max">Max</button></div></div>
  </aside></div>
 <div class="help" id="help" hidden role="dialog" aria-label="Comment jouer"><div class="hp">
  <header><h2>Comment jouer à Empires</h2><button id="hx" class="ico sm" aria-label="Fermer l’aide">✕</button></header>
  <article id="hb"></article></div></div>
</div>`;
document.body.append(host);
const $=s=>R.querySelector(s),box=$('.o'),cv=$('canvas'),c=cv.getContext('2d'),card=$('#card'),ops=$('#ops');
let G=fresh(),tgt=null,seen=Date.now(),busy=0,sub=null,claim=0,dirty=1,mt=0,geo={s:1,ox:0,oy:0,u:1},gh=[];

const ready=()=>{try{return!!(DB&&ME&&!firstSnap&&!RO)}catch(e){return false}};
const ref=()=>DB.doc('empire/partie');
const amt=()=>Math.floor(+$('#am').value)||0;
const msg=(t,k)=>{const e=$('#toast');e.textContent=t||'';e.className=t?'on '+(k||''):'';clearTimeout(mt);if(t)mt=setTimeout(()=>msg(''),4500)};
const put=(el,h)=>{if(el._h!==h){el._h=h;el.innerHTML=h}};
const pay=n=>{S.bal-=n;S.max=Math.max(S.max,S.bal);save();render()};
/* Toute modification passe par une transaction : aucun conflit entre les deux joueurs */
const tx=fn=>DB.runTransaction(async t=>{const s=await t.get(ref()),d=norm(s.exists?s.data():fresh()),r=fn(d);if(r===false)return false;t.set(ref(),d);return r??true});
const fail=e=>{msg(e&&e.code=='permission-denied'?'Accès refusé : ajoutez la règle Firebase « empire ».':'Connexion impossible, réessayez.','err');return false};

/* Un seul appareil calcule à la fois ; un autre prend le relais après 7 s de silence */
setInterval(()=>{
 if(!sub||!ready()||!(G.h===DEVID||Date.now()-seen>7000))return;
 if(!Object.keys(G.b).length)return;
 tx(d=>{if(d.h!==DEVID&&d.n!==G.n)return false;sim(d);d.h=DEVID;d.n++}).catch(fail);
},TICK);

function listen(){
 if(sub||!ready())return;
 sub=ref().onSnapshot(s=>{
  const d=norm(s.exists?s.data():fresh()),old=G;if(d.n!==G.n)seen=Date.now();G=d;
  /* animation : chaque pixel qui disparaît s’efface en se rétrécissant, avec un léger décalage aléatoire */
  if(old.g!==d.g){const now=performance.now();
   for(let i=0;i<N;i++){const a=old.g[i];if(a!=='.'&&d.g[i]==='.'&&old.b[a])gh.push({i,c:old.b[a].c,t:now+Math.random()*450,d:650})}
   if(gh.length>4000)gh=gh.slice(-4000)}
  const me=ME_();
  if((d.w[me]>0||d.e[me]>0)&&!claim&&ready()){claim=1;
   tx(x=>{const w=x.w[me]|0,e=x.e[me]|0;if(!w&&!e)return false;x.w[me]=0;x.e[me]=0;return{w,e}})
    .then(r=>{if(r){pay(-(r.w+r.e));msg([r.w?'Base ennemie détruite : +'+f(r.w):'',r.e?'Force restituée : +'+f(r.e):''].filter(Boolean).join(' / '),'ok')}})
    .catch(fail).finally(()=>claim=0)}
  hud();
 },e=>{sub=null;fail(e)});
}

const pips=(n,col)=>`<div class="pips" style="--c:${col}">${Array.from({length:LVL},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div>`;

function hud(){
 dirty=1;
 const B=G.b,me=ME_(),m=mine(),e=1-m,cn=[0,0];
 for(const k of G.g){const b=B[k];if(b)cn[b.c]++}
 const L=Object.values(B),nm=L.filter(b=>b.o===me).length,ne=L.length-nm,pm=cn[m]*100/N,pe=cn[e]*100/N;
 put($('#sc'),`<div class="sb"><i style="width:${pm}%;background:${PAL[m].m}"></i><s></s><i style="width:${pe}%;background:${PAL[e].m}"></i></div>
  <div class="sl"><span><b style="color:${PAL[m].l}">${x1(pm)} %</b><small>Vous, ${nm}/${MAX} bases</small></span>
  <span><small>Adversaire, ${ne} base${ne>1?'s':''}</small><b style="color:${PAL[e].l}">${x1(pe)} %</b></span></div>`);
 $('#bal').textContent=f(S.bal);
 $('.o').style.setProperty('--me',PAL[m].m);

 /* ordres en cours : assauts et expansions */
 const olab=q=>q.k==='g'?'🌱 Expansion '+(B[q.s]?nom(B[q.s],q.s):''):'⚔ '+(B[q.t]?nom(B[q.t],q.t):'Cible');
 put(ops,G.att.filter(q=>q.o===me).map(q=>`<span class="pill">${olab(q)} ${Math.round(100*q.f/q.m)} %<button data-a="rc" data-u="${q.u}" aria-label="Rappeler l’ordre">✕</button></span>`).join('')
  +G.att.filter(q=>q.k!=='g'&&q.o!==me&&B[q.t]&&B[q.t].o===me).map(q=>`<span class="pill bad">⚠ ${nom(B[q.t],q.t)} est attaquée</span>`).join(''));

 if(tgt&&tgt.k==='own'&&!(B[tgt.id]&&B[tgt.id].o===me))tgt=null;
 if(tgt&&tgt.k==='foe'&&!(B[tgt.id]&&B[tgt.id].o!==me))tgt=null;
 if(tgt&&(tgt.k==='grow'||tgt.k==='new')){
  const gr=G.g[tgt.y*W+tgt.x]==='.'?growers(G,me,tgt.x,tgt.y):[];
  tgt.gr=gr;if(!gr.length&&tgt.k==='grow')tgt.k='new';
  if(tgt.k==='grow'&&!gr.includes(tgt.src))tgt.src=gr[0]}
 const n=amt(),close=`<button class="ico sm" data-a="x" aria-label="Fermer">✕</button>`;
 let h,showAm=true,lab='Montant à investir';
 const seg=cur=>`<div class="seg"><button data-a="mode" data-v="grow" class="${cur==='grow'?'on':''}">Étendre mon territoire</button><button data-a="mode" data-v="new" class="${cur==='new'?'on':''}">Nouvelle base</button></div>`,
 picks=(ids,info)=>`<div class="picks">${ids.map(id=>{const b=B[id];
  return`<button class="pick${tgt.src===id?' on':''}" data-a="src" data-id="${id}"><i class="dot" style="background:${PAL[b.c].m}"></i><b>${nom(b,id)}</b><small>${info(b)}</small></button>`}).join('')}</div>`;

 if(tgt&&tgt.k==='own'){
  showAm=false;
  const b=B[tgt.id],dying=!!b.dm,hit=G.att.some(q=>q.k!=='g'&&q.t===tgt.id);let px=0;for(const ch of G.g)if(ch===tgt.id)px++;
  const line=(key,ico,name,col,lvl,cur)=>{const mx=lvl>=LVL,p=up(b,key);
   return`<div class="row"><div class="rh"><span style="color:${col}">${ico} ${name}</span><b>Niv. ${lvl}<small>/${LVL}</small></b><em>×${x1(cur)}${mx?'':' puis ×'+x1(mul(lvl+1))}</em></div>${pips(lvl,col)}
   <button class="up" data-a="${key}"${mx||dying||S.bal<p?' disabled':''}>${mx?'Niveau max':'Améliorer<br>'+f(p)}</button></div>`};
  const del=dying?`<div class="warn">Démantèlement en cours : les pixels disparaissent…</div>`
   :tgt.del?`<div class="warn">Supprimer définitivement cette base ? Aucun remboursement : ses pixels disparaîtront et ses ordres en cours seront annulés (force restituée).</div>
    <div class="two"><button class="dng" data-a="del2">Oui, supprimer</button><button data-a="del0">Annuler</button></div>`
   :`<button class="dng" data-a="del1"${hit?' disabled':''}>🗑 Supprimer cette base</button>${hit?'<small>Impossible tant que la base est attaquée.</small>':''}`;
  h=`<div class="cd"><div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>${nom(b,tgt.id)} <small>${f(b.s)} investis</small></h3>${close}</div>
   <div class="st"><span>Territoire <b>${f(px)} px</b></span><span>Portée <b>${Math.round(rad(b))}</b></span><span>Expansion <b>×${x1(gw(b))}</b></span><span>Puissance <b>×${x1(pw(b))}</b></span></div>
   ${line('a','⚔','Attaque',ATKC,aL(b),ATK(b))}${line('d','🛡','Défense',DEFC,dL(b),DEF(b))}
   <small>Pour agrandir cette base, touchez une zone grise à sa portée. Chaque niveau se voit sur l’emblème : une pointe par niveau d’attaque, un arc par niveau de défense.</small>
   ${del}</div>`;
 }else if(tgt&&tgt.k==='foe'){
  lab='Force de l’assaut';
  const v=B[tgt.id],ids=tgt.cand=contacts(G,me,tgt.id),j=tgt.y*W+tgt.x,cst=tc(v,j),mn=minF(v,j);
  if(!ids.includes(tgt.src))tgt.src=null;
  const a=tgt.src?B[tgt.src]:null,pr=a?odds(a,v):0;
  let err='';
  if(!ids.length)err='Aucune de vos bases ne touche cette zone : étendez-vous jusqu’à elle.';
  else if(a)err=assaultErr(G,me,tgt.src,tgt.x,tgt.y,n)||(n>S.bal?'Solde insuffisant.':'');
  const fix=n<mn&&err.startsWith('Force minimale')?`<button class="lnk" data-a="setv" data-v="${mn}">Utiliser ${f(mn)}</button>`:'';
  h=`<div class="cd"><div class="ch"><i class="dot" style="background:${PAL[v.c].m}"></i><h3>Zone ennemie <small>${nom(v,tgt.id)}</small></h3>${close}</div>
   ${ids.length?`<div><small>Base qui attaque, <b>à choisir</b></small>${picks(ids,b=>'Att. ×'+x1(ATK(b))+' · '+Math.round(odds(b,v)*100)+' %')}</div>`:''}
   ${a?`<div class="vs"><div><small>Force de votre base</small><b style="color:${ATKC}">×${x1(ATK(a)*pw(a))}</b></div><div><small>Force de la cible</small><b style="color:${DEFC}">×${x1(DEF(v)*pw(v))}</b></div></div>
   <div><div class="mh"><small>Chance de capture par pixel</small><b>${Math.round(pr*100)} %</b></div><div class="meter"><i style="width:${pr*100}%"></i></div></div>
   <small>Force = niveau × puissance. Avec ${f(n)} : environ ${f(n*pr/cst)} pixels conquis, autour du point touché. Le cœur de la base résiste jusqu’à 3 fois plus que ses bords.</small>`:''}
   ${err?`<div class="warn">${err}${fix}</div>`:''}
   <button class="go atk" data-a="atk"${a&&!err?'':' disabled'}>${a?'Lancer l’assaut pour '+f(n):'Choisissez la base qui attaque'}</button></div>`;
 }else if(tgt&&tgt.k==='grow'){
  lab='Montant à investir dans l’expansion';
  const b=B[tgt.src],mn=minG(b),err=expandErr(G,me,tgt.src,tgt.x,tgt.y,n)||(n>S.bal?'Solde insuffisant.':'');
  tgt.err=err;tgt.cand=tgt.gr;
  let room=0;for(let j=0;j<N;j++)if(G.g[j]==='.'&&Math.hypot(j%W-b.x,(j/W|0)-b.y)<=rad(b))room++;
  const fix=n<mn&&err.startsWith('Mise minimale')?`<button class="lnk" data-a="setv" data-v="${mn}">Utiliser ${f(mn)}</button>`:'';
  h=`<div class="cd"><div class="ch"><i class="dot" style="background:${PAL[m].m}"></i><h3>Étendre le territoire <small>terrain libre</small></h3>${close}</div>
   ${seg('grow')}
   <div><small>Base qui s’étend, la plus proche est présélectionnée</small>${picks(tgt.gr,b=>f(ec(b))+' / pixel')}</div>
   <div class="st"><span>Coût <b>${f(ec(b))} / px</b></span><span>Vitesse <b>×${x1(gw(b))}</b></span><span>Portée <b>${Math.round(rad(b))}</b></span></div>
   <small>Avec ${f(n)} : environ ${f(Math.min(n/ec(b),room))} pixels, qui apparaissent autour du point touché en partant de cette base. Ce qui n’est pas utilisé vous est rendu.</small>
   ${err?`<div class="warn">${err}${fix}</div>`:''}<button class="go" data-a="exp"${err?' disabled':''}>Étendre pour ${f(n)}</button></div>`;
 }else if(tgt&&tgt.k==='new'){
  const err=buildErr(G,me,tgt.x,tgt.y,n)||(n>S.bal?'Solde insuffisant.':''),fb={i:Math.max(n,MIN)};tgt.err=err;tgt.cand=[];
  h=`<div class="cd"><div class="ch"><i class="dot" style="background:${PAL[m].m}"></i><h3>Nouvelle base <small>${NOMS[tier(fb.i)]}</small></h3>${close}</div>
   ${tgt.gr&&tgt.gr.length?seg('new'):''}
   <div class="st"><span>Portée <b>${Math.round(rad(fb))}</b></span><span>Expansion <b>×${x1(gw(fb))}</b></span><span>Puissance <b>×${x1(pw(fb))}</b></span></div>
   <small>La base apparaît toujours comme un petit disque, quelle que soit la mise. L’investissement fixe sa portée (cercle pointillé), sa vitesse d’expansion et sa puissance. Pour la faire grandir, payez ensuite des expansions.</small>
   ${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="build"${err?' disabled':''}>Construire pour ${f(n)}</button></div>`;
 }else{
  h=`<div class="cd"><h3>Prêt à conquérir</h3>
   <div class="lg"><i style="background:#9aa6c4"></i><span>Terrain libre : étendre votre territoire (à portée d’une base) ou construire une base</span></div>
   <div class="lg"><i style="background:${PAL[e].m}"></i><span>Zone ennemie : choisir une base et payer un assaut</span></div>
   <div class="lg"><i style="background:${PAL[m].m}"></i><span>Votre base : améliorer attaque et défense, ou la supprimer</span></div>
   <div class="lg"><i style="background:${GOLD}"></i><span>Trait jaune : limite entre vos bases</span></div>
   <small>Deux territoires qui se touchent ne se battent pas seuls. Seul un assaut payant fait avancer le front.</small>
   <button class="lnk" data-a="help" style="text-align:left;padding:0">📖 Comment jouer : toutes les règles</button></div>`;
 }
 put(card,h);
 $('#amrow').hidden=!showAm;$('#amlab').textContent=lab;
}

async function act(n,fn,ok){
 if(busy||!ready())return msg(ready()?'Patientez…':'Connectez-vous pour jouer.','err');
 if(!(n<=S.bal))return msg('Solde insuffisant.','err');
 busy=1;msg('');pay(n);
 const r=await tx(fn).catch(fail);
 if(!r)pay(-n);else if(ok)ok();
 busy=0;hud();
}

cv.onclick=ev=>{
 const r=cv.getBoundingClientRect(),px=ev.clientX-r.left,py=ev.clientY-r.top,{s,ox,oy,u}=geo,me=ME_();
 const x=Math.floor((px-ox)/s),y=Math.floor((py-oy)/s);
 let hit=null,hd=Math.max(20,22*u);
 for(const id in G.b){const b=G.b[id],d=Math.hypot(ox+(b.x+.5)*s-px,oy+(b.y+.5)*s-py);if(d<=hd){hd=d;hit=id}}
 if(hit){const b=G.b[hit];tgt=b.o===me?{k:'own',id:hit}:{k:'foe',id:hit,x:b.x,y:b.y}}
 else if(x<0||y<0||x>=W||y>=H)tgt=null;
 else{const id=G.g[y*W+x],b=G.b[id];
  if(b&&b.o!==me)tgt={k:'foe',id,x,y};
  else{const gr=id==='.'?growers(G,me,x,y):[];tgt=gr.length?{k:'grow',x,y,src:gr[0]}:{k:'new',x,y}}}
 hud();
};

R.querySelector('.sheet').onclick=ev=>{
 const el=ev.target.closest('[data-a]');if(!el||el.disabled)return;
 const a=el.dataset.a,me=ME_(),m=mine();
 if(a==='x'){tgt=null;return hud()}
 if(a==='help')return showHelp(1);
 if(a==='setv'){const v=el.dataset.v;$('#am').value=v==='max'?Math.max(MIN,Math.floor(S.bal)):v;return hud()}
 if(a==='rc'){const u=el.dataset.u;
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  return tx(d=>{const i=d.att.findIndex(q=>q.u===u&&q.o===me);if(i<0)return false;const q=d.att.splice(i,1)[0];d.e[me]=(d.e[me]||0)+Math.floor(q.f)})
   .then(r=>{if(r)msg('Ordre rappelé : la force restante vous est rendue.','ok')}).catch(fail)}
 if(!tgt)return;
 if(a==='src'){tgt.src=el.dataset.id;return hud()}
 if(a==='mode'){tgt.k=el.dataset.v;return hud()}
 if(a==='del1'||a==='del0'){tgt.del=a==='del1';return hud()}
 if(a==='del2'){const id=tgt.id;
  if(!ready())return msg('Connectez-vous pour jouer.','err');
  return tx(d=>{const er=scrap(d,me,id);if(er){msg(er,'err');return false}})
   .then(r=>{if(r){tgt=null;msg('Démantèlement lancé : les pixels disparaissent.','ok');hud()}}).catch(fail)}
 if(a==='a'||a==='d'){
  const id=tgt.id,b=G.b[id];if(!b)return;const lvl=b[a]|0;
  return act(up(b,a),d=>{const er=upgrade(d,me,id,a,lvl);if(er){msg(er,'err');return false}},()=>msg(a==='a'?'Attaque améliorée.':'Défense améliorée.','ok'))}
 if(a==='build'){
  const n=amt(),{x,y}=tgt;
  return act(n,d=>{const er=build(d,me,m,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Base construite.','ok')})}
 if(a==='exp'){
  const n=amt(),{x,y,src}=tgt;
  return act(n,d=>{const er=expand(d,me,m,src,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Expansion lancée : vos pixels avancent.','ok')})}
 if(a==='atk'){
  const n=amt(),{x,y,src}=tgt;if(!src)return msg('Choisissez la base qui attaque.','err');
  return act(n,d=>{const er=assault(d,me,m,src,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Assaut lancé : vos pixels avancent.','ok')})}
};
$('#am').oninput=()=>hud();

/* ═════════ PAGE D’AIDE ═════════ */
const helpHTML=()=>{
 const rows=[1e3,1e4,1e5,1e6,1e7,1e8,1e9].map(v=>{const b={i:v};
  return`<tr><td>${f(v)}</td><td>${NOMS[tier(v)]}</td><td>${Math.round(rad(b))}</td><td>×${x1(gw(b))}</td><td>×${x1(pw(b))}</td><td>${f(ec(b))}</td></tr>`}).join('');
 const lv_=Array.from({length:LVL},(_,i)=>`${i+1} : ×${x1(mul(i+1))}`).join(' · ');
 return`
<h3>Le principe</h3>
<p>Deux joueurs (bleu et rouge) se disputent une carte de ${W} × ${H} pixels. Vous dépensez votre <b>solde</b> pour poser des bases, agrandir votre territoire, améliorer vos bases et conquérir celles de l’adversaire. La barre du haut donne la part de la carte tenue par chacun ; votre couleur est celle du pourcentage de gauche. Tout est en temps réel et chaque action est visible par les deux joueurs.</p>
<p>Tout est payé <b>d’avance</b>. L’argent d’une attaque ou d’une expansion devient de la « force » : ce qui n’est pas utilisé vous est <b>restitué</b> automatiquement (message « Force restituée »).</p>

<h3>Lire la carte</h3>
<ul>
<li><b>Gris</b> : terrain libre. <b>Bleu / rouge</b> : territoires des joueurs.</li>
<li><b>Trait fin clair</b> : bord d’un territoire. <b>Trait blanc épais</b> : front entre les deux camps. <b>Trait jaune</b> : limite entre deux de vos bases.</li>
<li><b>Emblème d’une base</b> : sa forme indique son palier (${NOMS.join(', ')}). Les <b>pointes orange</b> sont les niveaux d’attaque, les <b>arcs clairs</b> les niveaux de défense. Les deux pastilles du bas affichent ces niveaux en chiffres.</li>
<li><b>Viseur avec anneau</b> : un ordre en cours (assaut ou expansion). L’anneau se vide à mesure que la force est consommée.</li>
</ul>

<h3>Utiliser l’écran</h3>
<ul>
<li>Touchez une <b>zone grise</b> : étendre votre territoire (si elle est à portée d’une de vos bases) ou construire une base. Les deux boutons du haut du panneau permettent de passer de l’un à l’autre.</li>
<li>Touchez une <b>zone ennemie</b> : préparer un assaut.</li>
<li>Touchez <b>l’emblème d’une de vos bases</b> : l’améliorer ou la supprimer.</li>
<li>Le champ <b>Montant</b> fixe la somme engagée. Les puces (1 k, 10 k…) la remplissent d’un coup, <b>Max</b> utilise tout votre solde.</li>
<li>Les pastilles en haut du panneau listent vos ordres en cours ; le ✕ d’une pastille <b>rappelle</b> l’ordre et vous rend la force restante. Une pastille rouge signale une de vos bases attaquée.</li>
</ul>

<h3>1. Poser une base</h3>
<p>Touchez un terrain libre et payez au moins <b>${f(MIN)}</b>. Quelle que soit la somme, la base apparaît comme un <b>petit disque d’environ 37 pixels</b> : elle ne grandit pas toute seule. La somme investie détermine ses qualités permanentes :</p>
<table><tr><th>Mise</th><th>Palier</th><th>Portée</th><th>Vitesse</th><th>Puissance</th><th>Coût/pixel</th></tr>${rows}</table>
<ul>
<li><b>Portée</b> : rayon maximal (en cases) où la base peut s’étendre. C’est le cercle pointillé de l’aperçu.</li>
<li><b>Vitesse</b> : rapidité des expansions.</li>
<li><b>Puissance</b> : multiplie la force d’attaque et de défense de la base.</li>
<li><b>Coût/pixel</b> : prix d’un pixel de terrain libre autour de cette base (voir plus bas).</li>
</ul>
<p>Conditions : ${MAX} bases maximum par joueur (${IDS.length} sur la carte), au moins <b>9 cases</b> entre deux bases, et pas à moins de 4,5 cases d’un territoire ennemi.</p>

<h3>2. Étendre son territoire</h3>
<p>Le terrain gris ne se conquiert pas gratuitement. Touchez un point gris <b>à portée de l’une de vos bases</b>, choisissez la base qui s’étend (la plus proche est présélectionnée) et payez. Les pixels apparaissent <b>uniquement autour du point touché</b>, en partant du territoire de la base choisie : ils forment d’abord un doigt vers le point, puis remplissent la zone autour de lui.</p>
<ul>
<li>Chaque pixel coûte le « coût/pixel » du tableau. Remplir toute la zone d’influence d’une base revient à peu près au tiers de sa mise.</li>
<li>L’aperçu indique le nombre approximatif de pixels obtenus pour la somme saisie. Mise minimale : ${f(MIN)} (plus pour les très grosses bases).</li>
<li>L’expansion est plus rapide avec une base fortement investie. Elle ne peut pas dépasser la portée de la base ni traverser un territoire ennemi.</li>
<li>${MAXQ} expansions maximum en même temps. Un ordre s’arrête quand la force est épuisée, quand il n’y a plus de place, ou au bout de ${Math.round(LIFE*TICK/60000)} minutes environ ; le reste est rendu.</li>
</ul>

<h3>3. Frontières et cessez-le-feu</h3>
<p>Deux territoires qui se touchent <b>ne se combattent jamais seuls</b> : la frontière est un cessez-le-feu permanent. Seul un assaut payant fait avancer le front.</p>

<h3>4. Attaquer</h3>
<p>Touchez une zone ennemie. Le panneau liste <b>les bases à vous dont le territoire touche la base visée</b> : vous devez <b>choisir celle qui attaque</b>, car ses niveaux et sa puissance décident du combat. Pour chaque base, le panneau affiche son attaque et sa chance de capture. Fixez ensuite la force engagée (minimum affiché) et lancez l’assaut.</p>
<ul>
<li>À chaque cycle, des pixels du front de la base choisie tentent de prendre des pixels ennemis, <b>en priorité ceux proches du point touché</b>. Visez donc l’endroit à conquérir.</li>
<li>Chaque tentative consomme de la force, que l’on réussisse ou non. Le <b>cœur</b> d’une base coûte jusqu’à 3 fois plus que sa périphérie.</li>
<li>Une tentative réussit avec la probabilité <b>r / (1 + r)</b>, où <b>r = (attaque × puissance de la base attaquante) ÷ (défense × puissance de la base visée)</b>. À forces égales, c’est une chance sur deux.</li>
<li>Les pixels capturés deviennent des pixels de la base attaquante.</li>
<li>${MAXQ} assauts maximum en même temps. Le reste de la force est rendu à la fin ou au rappel de l’assaut.</li>
</ul>

<h3>5. Attaque, défense et puissance</h3>
<p>Dans le panneau d’une de vos bases, vous pouvez améliorer l’<b>attaque</b> et la <b>défense</b> du niveau 1 au niveau ${LVL}. Multiplicateurs : ${lv_}.</p>
<ul>
<li>Le niveau suivant coûte <b>30 %</b> (attaque) ou <b>25 %</b> (défense) de la mise initiale de la base, multiplié par le niveau actuel : les derniers niveaux sont chers.</li>
<li>Attaque et défense de niveaux égaux s’annulent : ce sont l’argent investi et les niveaux relatifs qui font la différence.</li>
<li>Chaque amélioration augmente la <b>valeur</b> de la base (mise + améliorations), donc ce que l’ennemi gagne s’il la détruit.</li>
</ul>

<h3>6. La chute d’une base</h3>
<p>Une base tombe quand l’ennemi tient <b>plus de la moitié de son cœur</b> (le carré de 7 × 7 pixels autour de son centre). Elle disparaît avec son territoire et l’attaquant gagne <b>la moitié de sa valeur</b>. Les ordres qui la concernaient sont annulés et leur force est rendue.</p>

<h3>7. Supprimer une base</h3>
<p>Dans le panneau d’une de vos bases, « Supprimer cette base » (avec confirmation) lance un <b>démantèlement</b> : les pixels disparaissent progressivement, de l’extérieur vers le centre, puis la base s’efface. Le terrain redevient libre.</p>
<ul>
<li><b>Aucun remboursement</b> de la mise ni des améliorations.</li>
<li>Les assauts et expansions lancés depuis cette base sont annulés et leur force vous est rendue.</li>
<li>Impossible tant que la base est attaquée. Une base en démantèlement ne peut plus ni agir ni être attaquée.</li>
<li>Cela libère un emplacement (limite de ${MAX} bases) et de la place pour reconstruire ailleurs.</li>
</ul>

<h3>8. Temps réel et vitesse</h3>
<p>Le jeu avance par cycles d’environ ${x1(TICK/1000)} seconde. Un seul appareil calcule à la fois (un autre prend le relais s’il se tait) : la partie reprend dès qu’un joueur est connecté au site. Si la connexion est coupée, les actions sont refusées et l’argent vous est rendu.</p>

<h3>Récapitulatif des limites</h3>
<ul>
<li>${MAX} bases par joueur, 9 cases minimum entre deux bases, mise minimale ${f(MIN)}.</li>
<li>${MAXQ} assauts et ${MAXQ} expansions simultanés.</li>
<li>Une base en démantèlement ne peut plus être améliorée.</li>
</ul>

<div class="tip"><b>Conseils.</b> Une grosse mise donne une base large, rapide et puissante : c’est l’investissement le plus rentable pour une base clé. Améliorez l’attaque des bases en première ligne et choisissez-les pour vos assauts. Visez le cœur d’une base ennemie : c’est lui qui décide de sa chute. Rappelez un assaut qui s’enlise pour récupérer la force restante. Gardez toujours un peu de solde pour réagir à une attaque.</div>`};
$('#hb').innerHTML=helpHTML();
const showHelp=on=>{$('#help').hidden=!on;if(on)$('#hb').scrollTop=0};
$('#hq').onclick=()=>showHelp(1);$('#hx').onclick=()=>showHelp(0);
$('#help').onclick=ev=>{if(ev.target.id==='help')showHelp(0)};
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&box.classList.contains('on')&&!$('#help').hidden)showHelp(0)});

/* ═════════ DESSIN ═════════ */
function rr(x,y,w,h,r){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)}
function star(x,y,R0,r0,n){c.beginPath();for(let j=0;j<2*n;j++){const a=-1.5708+j*Math.PI/n,q=j%2?r0:R0;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath()}

/* Emblème : la silhouette dépend du palier, les pointes montrent l’attaque, les arcs la défense */
function emblem(b,o){
 const{s,ox,oy,u}=geo,k=tier(b.i),A=b.a|0,D=b.d|0,P=PAL[b.c],x=ox+(b.x+.5)*s,y=oy+(b.y+.5)*s,
 r=(8+k*1.8+(A+D)*.25)*u,R2=r+4.2*u,R3=R2+3*u,gold=A>=9,full=D>=9,len=(4+A*.75)*u;
 c.save();c.globalAlpha=o.ghost?.8:o.dying?.5:1;
 c.beginPath();c.arc(x,y,R2+2.5*u,0,TAU);c.fillStyle='rgba(6,10,22,.5)';c.fill();
 c.lineCap='round';c.lineWidth=2.6*u;
 for(let j=0;j<9;j++){c.beginPath();c.arc(x,y,R2,j/9*TAU-1.5708+.09,(j+1)/9*TAU-1.5708-.09);
  c.strokeStyle=j<D?(full?'#ffe39a':'#e6edff'):'rgba(255,255,255,.14)';c.stroke()}
 c.lineCap='butt';
 const slot=[0,3,6,1,4,7,2,5,8];
 for(let j=0;j<A;j++){const a=(slot[j]+.5)/9*TAU-1.5708,ca=Math.cos(a),sa=Math.sin(a),w=(2.1+A*.12)*u,r0=R3-.5*u;
  c.beginPath();c.moveTo(x+ca*r0-sa*w,y+sa*r0+ca*w);c.lineTo(x+ca*(r0+len),y+sa*(r0+len));c.lineTo(x+ca*r0+sa*w,y+sa*r0-ca*w);c.closePath();
  c.fillStyle=gold?'#ffd972':P.l;c.fill();c.lineWidth=1;c.strokeStyle=P.d;c.stroke()}
 const sides=[4,6,8,12,16][k],off=-1.5708+(sides===4?.7854:0);
 c.beginPath();for(let j=0;j<sides;j++){const a=off+j/sides*TAU,q=k>2&&j%2?r*.84:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();
 const gr=c.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r*1.05);gr.addColorStop(0,P.l);gr.addColorStop(.55,P.m);gr.addColorStop(1,P.d);
 c.fillStyle=gr;c.fill();c.lineWidth=(1.4+k*.35)*u;c.strokeStyle=TIERC[k];c.stroke();
 c.beginPath();c.arc(x,y,r*.5,0,TAU);c.fillStyle='rgba(6,10,22,.5)';c.fill();
 star(x,y,r*.37,r*.16,k+4);c.fillStyle=k>2?'#ffd972':'#fff';c.fill();
 const bd=(dx,col,t)=>{const bx=x+dx*r*.82,by=y+r*.82,br=Math.max(5.6,5.8*u);
  c.beginPath();c.arc(bx,by,br,0,TAU);c.fillStyle=col;c.fill();c.lineWidth=1;c.strokeStyle='#0b1020';c.stroke();
  c.fillStyle='#0b1020';c.font=`700 ${Math.max(8,br*(t>9?1:1.2))}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(t,bx,by+.5)};
 bd(-1,ATKC,A+1);bd(1,DEFC,D+1);
 if(o.sel){c.beginPath();c.arc(x,y,R3+len+5*u,0,TAU);c.setLineDash([5,4]);c.lineWidth=2;c.strokeStyle='#fff';c.stroke();c.setLineDash([])}
 else if(o.cand){c.beginPath();c.arc(x,y,R3+len+5*u,0,TAU);c.setLineDash([2,4]);c.lineWidth=2;c.strokeStyle=GOLD;c.stroke();c.setLineDash([])}
 c.restore();
}

function draw(){
 const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 const dp=window.devicePixelRatio||1;
 if(cv.width!==Math.round(w*dp)||cv.height!==Math.round(h*dp)){cv.width=Math.round(w*dp);cv.height=Math.round(h*dp)}
 c.setTransform(dp,0,0,dp,0,0);c.clearRect(0,0,w,h);
 const s=Math.min(w/W,h/H),ox=(w-W*s)/2,oy=(h-H*s)/2,u=Math.max(.75,Math.min(1.5,s/6));
 geo={s,ox,oy,u};
 const B=G.b,g=G.g,me=ME_(),m=mine(),X=x=>ox+x*s,Y=y=>oy+y*s;

 /* terrain et territoires : couleurs fixes */
 c.save();rr(ox,oy,W*s,H*s,Math.min(16,s*2.5));c.clip();
 const bg=c.createLinearGradient(0,oy,0,oy+H*s);bg.addColorStop(0,'#232c46');bg.addColorStop(1,'#171e33');c.fillStyle=bg;c.fillRect(ox,oy,W*s,H*s);
 c.strokeStyle='rgba(255,255,255,.035)';c.lineWidth=1;c.beginPath();
 for(let x=1;x<W;x++){c.moveTo(X(x),oy);c.lineTo(X(x),oy+H*s)}for(let y=1;y<H;y++){c.moveTo(ox,Y(y));c.lineTo(ox+W*s,Y(y))}c.stroke();
 const gp=s>5?1:.5;let last=-1;
 for(let i=0;i<N;i++){const b=B[g[i]];if(!b)continue;if(b.c!==last){c.fillStyle=PAL[b.c].f;last=b.c}c.fillRect(X(i%W)+gp/2,Y(i/W|0)+gp/2,s-gp,s-gp)}
 const hl=tgt&&(tgt.k==='own'||tgt.k==='foe')?tgt.id:null;
 if(hl){c.fillStyle='rgba(255,255,255,.2)';for(let i=0;i<N;i++)if(g[i]===hl)c.fillRect(X(i%W)+gp/2,Y(i/W|0)+gp/2,s-gp,s-gp)}

 /* pixels qui viennent de disparaître : ils s’éteignent en rétrécissant */
 if(gh.length){const now=performance.now();gh=gh.filter(q=>now<q.t+q.d);
  for(const q of gh){const k=1-Math.max(0,(now-q.t)/q.d),z=(s-gp)*(.3+.7*k);
   c.globalAlpha=k;c.fillStyle=PAL[q.c].l;c.fillRect(X(q.i%W)+s/2-z/2,Y(q.i/W|0)+s/2-z/2,z,z)}
  c.globalAlpha=1}

 /* lignes : bord de territoire, front entre camps, limite jaune entre deux bases d’un même camp */
 const pR=new Path2D(),pF=new Path2D(),pY=new Path2D();
 for(let i=0;i<N;i++){const x=i%W,y=i/W|0,id=g[i],a=B[id];
  for(let t=0;t<2;t++){const j=t?(y<H-1?i+W:-1):(x<W-1?i+1:-1);if(j<0||g[j]===id)continue;
   const v=B[g[j]];if(!a&&!v)continue;
   const P=a&&v?(a.o===v.o?pY:pF):pR;
   if(t===0){P.moveTo(X(x+1),Y(y));P.lineTo(X(x+1),Y(y+1))}else{P.moveTo(X(x),Y(y+1));P.lineTo(X(x+1),Y(y+1))}}}
 c.lineWidth=1;c.strokeStyle='rgba(255,255,255,.22)';c.stroke(pR);
 c.lineWidth=Math.max(1.4,s*.22);c.strokeStyle='rgba(255,255,255,.75)';c.stroke(pF);
 c.lineWidth=Math.max(1.8,s*.3);c.strokeStyle=GOLD;c.lineCap='square';c.stroke(pY);c.lineCap='butt';
 c.restore();
 rr(ox,oy,W*s,H*s,Math.min(16,s*2.5));c.lineWidth=1;c.strokeStyle='rgba(255,255,255,.14)';c.stroke();

 /* ordres en cours : cible et force restante */
 for(const q of G.att){const x=X(q.x+.5),y=Y(q.y+.5),P=PAL[q.c],r0=(q.o===me?10:8)*u;
  c.beginPath();c.arc(x,y,r0+3*u,0,TAU);c.fillStyle='rgba(6,10,22,.55)';c.fill();
  c.beginPath();c.arc(x,y,r0,0,TAU);c.setLineDash([3,3]);c.lineWidth=1.6;c.strokeStyle=P.l;c.stroke();c.setLineDash([]);
  c.beginPath();c.moveTo(x-r0*.55,y);c.lineTo(x+r0*.55,y);c.moveTo(x,y-r0*.55);c.lineTo(x,y+r0*.55);c.stroke();
  c.beginPath();c.arc(x,y,r0+4.5*u,-1.5708,-1.5708+TAU*Math.max(0,q.f/q.m));c.lineWidth=3*u;c.strokeStyle=P.m;c.stroke()}

 /* aperçu de construction : cercle de portée et petit disque de départ */
 if(tgt&&tgt.k==='new'){const n=Math.max(amt(),MIN),ok=!tgt.err,x=X(tgt.x+.5),y=Y(tgt.y+.5);
  c.beginPath();c.arc(x,y,rad({i:n})*s,0,TAU);c.fillStyle=ok?PAL[m].g:'rgba(255,107,107,.1)';c.fill();
  c.setLineDash([6,5]);c.lineWidth=1.5;c.strokeStyle=ok?PAL[m].l:'#ff6b6b';c.stroke();c.setLineDash([]);
  emblem({o:me,c:m,x:tgt.x,y:tgt.y,i:n,a:0,d:0},{ghost:1})}
 /* aperçu d’expansion ou d’assaut : portée de la base choisie, lien vers le point visé et viseur */
 if(tgt&&(tgt.k==='foe'||tgt.k==='grow')){const x=X(tgt.x+.5),y=Y(tgt.y+.5),sb=tgt.src&&B[tgt.src];
  if(sb){const bx=X(sb.x+.5),by=Y(sb.y+.5);
   if(tgt.k==='grow'){c.beginPath();c.arc(bx,by,rad(sb)*s,0,TAU);c.setLineDash([6,5]);c.lineWidth=1.2;c.strokeStyle=PAL[m].l;c.globalAlpha=.55;c.stroke();c.setLineDash([]);c.globalAlpha=1}
   c.beginPath();c.moveTo(bx,by);c.lineTo(x,y);c.setLineDash([4,5]);c.lineWidth=1.5;c.strokeStyle='rgba(255,255,255,.7)';c.stroke();c.setLineDash([])}
  c.beginPath();c.arc(x,y,9*u,0,TAU);c.lineWidth=2;c.strokeStyle='#fff';c.stroke();
  c.beginPath();c.moveTo(x-14*u,y);c.lineTo(x-5*u,y);c.moveTo(x+5*u,y);c.lineTo(x+14*u,y);c.moveTo(x,y-14*u);c.lineTo(x,y-5*u);c.moveTo(x,y+5*u);c.lineTo(x,y+14*u);c.stroke()}

 const cand=tgt&&(tgt.k==='foe'||tgt.k==='grow')&&tgt.cand||[];
 for(const id in B)emblem(B[id],{sel:(tgt&&tgt.k==='own'&&tgt.id===id)||(tgt&&(tgt.k==='foe'||tgt.k==='grow')&&tgt.src===id),cand:cand.includes(id),dying:!!B[id].dm});
}
setInterval(()=>{if((dirty||gh.length)&&box.classList.contains('on')){dirty=0;draw()}},80);
if(window.ResizeObserver)new ResizeObserver(()=>dirty=1).observe(cv);

const open=e=>{e.stopPropagation();box.classList.add('on');document.documentElement.style.overflow='hidden';seen=Date.now();listen();hud();if(!ready())msg('Connectez-vous pour jouer.','err')};
$('#x').onclick=()=>{showHelp(0);box.classList.remove('on');document.documentElement.style.overflow=''};
setInterval(listen,3000); /* la partie reprend dès qu’un joueur est connecté au site */
for(const id of['nav','bnav']){const nav=document.getElementById(id);if(!nav)continue;
 const b=document.createElement('button');b.type='button';b.className='tab';b.innerHTML='<span>⚔️</span> Empires';b.onclick=open;nav.append(b)}
})();
