/* Empires v2 : module isolé (Shadow DOM). Utilise S, save, render, DB, ME, OWN, RO, firstSnap, DEVID du site.

   RÈGLES
   · Deux territoires qui se touchent ne se combattent jamais seuls : la frontière est un cessez-le-feu.
     Pour conquérir, on touche une zone ennemie et on paie un assaut (l’argent devient de la « force »).
   · Chaque tentative d’un pixel consomme de la force. Elle réussit avec la probabilité r/(1+r), où
     r = (attaque × puissance de la base du pixel attaquant) / (défense × puissance de la base visée).
   · Attaque et défense : niveau 1 → 10, multiplicateur ×1 → ×5. À niveaux égaux, ils s’annulent :
     c’est l’argent investi et le niveau relatif qui font la différence.
   · Plus l’investissement initial est grand, plus la base s’étend vite et loin, et plus elle est puissante.
   · Une base tombe quand l’ennemi tient plus de la moitié de son cœur (7×7) : il gagne la moitié de sa valeur. */
(()=>{'use strict';

/* ═════════ RÈGLES (sans interface) ═════════ */
const W=96,H=56,N=W*H,MIN=1000,MAX=10,MAXQ=3,LVL=10,TAU=Math.PI*2,KC=.32,IDS='abcdefghijklmnopqrst',
NOMS=['Avant-poste','Bastion','Citadelle','Forteresse','Palais impérial'];
const f=n=>Math.floor(n).toLocaleString('fr-FR'),
lv=n=>Math.min(7,Math.max(1,Math.log10(n)-2)),
tier=n=>Math.min(4,Math.floor((lv(n)-1)/1.25)),
rad=b=>6+4*lv(b.i),                       // rayon d’influence
gw=b=>1+.55*(lv(b.i)-1),                  // vitesse d’expansion : ×1 (1 000) → ×4,3 (1 milliard)
pw=b=>1+.3*lv(b.i),                       // puissance liée à l’investissement
aL=b=>(b.a|0)+1,dL=b=>(b.d|0)+1,          // niveaux 1..10 (stockés 0..9)
mul=l=>1+4*(l-1)/(LVL-1),ATK=b=>mul(aL(b)),DEF=b=>mul(dL(b)),
up=(b,k)=>Math.ceil(b.i*(k==='a'?.3:.25)*((b[k]|0)+1)),   // coût du niveau suivant
odds=(a,v)=>{const r=ATK(a)*pw(a)/(DEF(v)*pw(v));return r/(1+r)},
/* coût d’une tentative contre le pixel j de la base v : le cœur résiste jusqu’à 3× plus que la périphérie */
tc=(v,j)=>Math.max(1,v.i*KC/rad(v)**2*(1+2*Math.max(0,1-Math.hypot(j%W-v.x,(j/W|0)-v.y)/rad(v)))),
minF=(v,j)=>Math.max(MIN,Math.ceil(25*tc(v,j))),
nb=j=>{const x=j%W,r=[];if(x<W-1)r.push(j+1);if(x)r.push(j-1);if(j<N-W)r.push(j+W);if(j>=W)r.push(j-W);return r},
fresh=()=>({g:'.'.repeat(N),b:{},w:{},e:{},att:[],n:0,h:''}),
norm=d=>{d.b=d.b||{};d.w=d.w||{};d.e=d.e||{};d.att=d.att||[];return d};

/* pixel voisin appartenant à o, de la base la plus forte */
const lead=(B,g,j,o)=>{let k=-1,p=0;for(const m of nb(j)){const a=B[g[m]];if(a&&a.o===o){const s=ATK(a)*pw(a);if(s>p){p=s;k=m}}}return k};

/* bases de o qui touchent le territoire de la base t */
function contacts(d,o,t){const B=d.b,s=new Set();
 for(let j=0;j<N;j++)if(d.g[j]===t)for(const m of nb(j)){const a=B[d.g[m]];if(a&&a.o===o)s.add(d.g[m])}
 return[...s]}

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

function build(d,o,c,x,y,n){
 const e=buildErr(d,o,x,y,n);if(e)return e;
 const id=IDS.split('').find(k=>!d.b[k]),g=d.g.split('');
 d.b[id]={o,c,x,y,i:n,s:n,a:0,d:0};
 for(let j=0;j<N;j++)if(Math.hypot(j%W-x,(j/W|0)-y)<=3.5&&(g[j]==='.'||(d.b[g[j]]||{}).o===o))g[j]=id;
 d.g=g.join('');return''}

function upgrade(d,o,id,k,lvl){
 const b=d.b[id];if(!b||b.o!==o)return'Base introuvable.';
 if((b[k]|0)>=LVL-1)return'Niveau maximum atteint.';
 if((b[k]|0)!==lvl)return'Le niveau a déjà changé, réessayez.';
 b.s+=up(b,k);b[k]=lvl+1;return''}

function assault(d,o,c,x,y,n){
 const j=y*W+x,t=d.g[j],v=d.b[t];
 if(!v||v.o===o)return'Touchez une zone ennemie.';
 if(d.att.filter(q=>q.o===o).length>=MAXQ)return MAXQ+' assauts maximum en même temps.';
 if(!contacts(d,o,t).length)return'Aucun de vos pixels ne touche cette base.';
 if(n<minF(v,j))return'Force minimale contre cette cible : '+f(minF(v,j))+'.';
 d.att.push({u:Math.random().toString(36).slice(2,8),o,c,t,x,y,f:n,m:n,z:0,n:0});return''}

/* Un assaut : à chaque tick, des pixels du front tentent de prendre des pixels de la base visée.
   Les tentatives visent en priorité le point touché. Retourne false quand l’assaut est terminé. */
function raid(d,g,q){
 const B=d.b,v=B[q.t];if(!v)return false;
 const fr=[],has=new Set();
 for(let j=0;j<N;j++)if(g[j]===q.t&&lead(B,g,j,q.o)>=0){fr.push(j);has.add(j)}
 if(!fr.length)return++q.z<3;
 q.z=0;
 let n=14+Math.min(66,Math.floor(q.f/tc(v,q.y*W+q.x)/40));
 while(n-->0&&fr.length){
  let j=-1,bd=0;
  for(let r=0;r<3&&fr.length;r++){
   const ix=Math.random()*fr.length|0,p=fr[ix];
   if(g[p]!==q.t||lead(B,g,p,q.o)<0){fr[ix]=fr[fr.length-1];fr.pop();has.delete(p);continue}
   const dd=Math.hypot(p%W-q.x,(p/W|0)-q.y);if(j<0||dd<bd){j=p;bd=dd}
  }
  if(j<0)continue;
  const k=lead(B,g,j,q.o),a=B[g[k]],c=tc(v,j);
  if(q.f<c)return false;
  q.f-=c;
  if(Math.random()<odds(a,v)){g[j]=g[k];for(const m of nb(j))if(g[m]===q.t&&!has.has(m)){has.add(m);fr.push(m)}}
 }
 return++q.n<240&&q.f>=1}

function sim(d){
 const g=d.g.split(''),B=d.b;
 /* expansion pacifique : uniquement vers le terrain libre */
 for(let k=0;k<2600;k++){
  const i=Math.random()*N|0,a=B[g[i]];if(!a)continue;
  const q=Math.random()*4|0,x=i%W+[1,-1,0,0][q],y=(i/W|0)+[0,0,1,-1][q];
  if(x<0||y<0||x>=W||y>=H||Math.hypot(x-a.x,y-a.y)>rad(a))continue;
  const j=y*W+x;if(g[j]==='.'&&Math.random()<.2*gw(a))g[j]=g[i];
 }
 /* assauts en cours, dans un ordre aléatoire pour ne favoriser personne ; la force restante est restituée */
 const run=[];
 for(const q of d.att.sort(()=>Math.random()-.5)){if(raid(d,g,q))run.push(q);else d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f)}
 d.att=run;
 /* base détruite si l’ennemi tient plus de la moitié de son cœur */
 for(const id in B){const b=B[id];let foe=0,all=0,who;
  for(let y=b.y-3;y<=b.y+3;y++)for(let x=b.x-3;x<=b.x+3;x++){if(x<0||y<0||x>=W||y>=H)continue;all++;const v=B[g[y*W+x]];if(v&&v.o!==b.o){foe++;who=v.o}}
  if(foe>all/2){d.w[who]=(d.w[who]||0)+Math.floor(b.s/2);delete B[id];
   for(let j=0;j<N;j++)if(g[j]===id)g[j]='.';
   d.att=d.att.filter(q=>{if(q.t!==id)return true;d.e[q.o]=(d.e[q.o]||0)+Math.floor(q.f);return false})}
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
.top{display:flex;align-items:center;gap:12px;padding:10px 14px 6px}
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
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
<div class="o">
 <header class="top"><div class="brand"><i class="logo">⚔</i><div><b>Empires</b><small>Conquête en temps réel</small></div></div>
  <div class="bal"><small>Solde</small><b id="bal">0</b></div><button id="x" class="ico" aria-label="Quitter le jeu">✕</button></header>
 <div class="score" id="sc"></div>
 <div class="mid"><div class="stage"><canvas></canvas><div id="toast" role="status"></div></div>
  <aside class="sheet"><div id="ops"></div><div id="card"></div>
   <div class="amt" id="amrow"><label id="amlab" for="am">Montant à investir</label>
    <input id="am" type="number" min="${MIN}" step="${MIN}" value="10000" inputmode="numeric">
    <div class="chips">${[1e3,1e4,1e5,1e6].map(v=>`<button data-a="setv" data-v="${v}">${K(v)}</button>`).join('')}<button data-a="setv" data-v="max">Max</button></div></div>
  </aside></div></div>`;
document.body.append(host);
const $=s=>R.querySelector(s),box=$('.o'),cv=$('canvas'),c=cv.getContext('2d'),card=$('#card'),ops=$('#ops');
let G=fresh(),tgt=null,seen=Date.now(),busy=0,sub=null,claim=0,dirty=1,mt=0,geo={s:1,ox:0,oy:0,u:1};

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
},2000);

function listen(){
 if(sub||!ready())return;
 sub=ref().onSnapshot(s=>{
  const d=norm(s.exists?s.data():fresh());if(d.n!==G.n)seen=Date.now();G=d;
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

 /* assauts en cours */
 put(ops,G.att.filter(q=>q.o===me).map(q=>`<span class="pill">⚔ ${B[q.t]?nom(B[q.t],q.t):'Cible'} ${Math.round(100*q.f/q.m)} %<button data-a="rc" data-u="${q.u}" aria-label="Rappeler l’assaut">✕</button></span>`).join('')
  +G.att.filter(q=>q.o!==me&&B[q.t]&&B[q.t].o===me).map(q=>`<span class="pill bad">⚠ ${nom(B[q.t],q.t)} est attaquée</span>`).join(''));

 if(tgt&&tgt.k==='own'&&!(B[tgt.id]&&B[tgt.id].o===me))tgt=null;
 if(tgt&&tgt.k==='foe'&&!(B[tgt.id]&&B[tgt.id].o!==me))tgt=null;
 const n=amt(),close=`<button class="ico sm" data-a="x" aria-label="Fermer">✕</button>`;
 let h,showAm=true,lab='Montant à investir';

 if(tgt&&tgt.k==='own'){
  showAm=false;
  const b=B[tgt.id];let px=0;for(const ch of G.g)if(ch===tgt.id)px++;
  const line=(key,ico,name,col,lvl,cur)=>{const mx=lvl>=LVL,p=up(b,key);
   return`<div class="row"><div class="rh"><span style="color:${col}">${ico} ${name}</span><b>Niv. ${lvl}<small>/${LVL}</small></b><em>×${x1(cur)}${mx?'':' puis ×'+x1(mul(lvl+1))}</em></div>${pips(lvl,col)}
   <button class="up" data-a="${key}"${mx||S.bal<p?' disabled':''}>${mx?'Niveau max':'Améliorer<br>'+f(p)}</button></div>`};
  h=`<div class="cd"><div class="ch"><i class="dot" style="background:${PAL[b.c].m}"></i><h3>${nom(b,tgt.id)} <small>${f(b.s)} investis</small></h3>${close}</div>
   <div class="st"><span>Territoire <b>${f(px)} px</b></span><span>Expansion <b>×${x1(gw(b))}</b></span><span>Rayon <b>${Math.round(rad(b))}</b></span></div>
   ${line('a','⚔','Attaque',ATKC,aL(b),ATK(b))}${line('d','🛡','Défense',DEFC,dL(b),DEF(b))}
   <small>Chaque niveau se voit sur la base : une pointe par niveau d’attaque, un arc par niveau de défense.</small></div>`;
 }else if(tgt&&tgt.k==='foe'){
  lab='Force de l’assaut';
  const v=B[tgt.id],ids=contacts(G,me,tgt.id),j=tgt.y*W+tgt.x,cst=tc(v,j),mn=minF(v,j);
  let err='',lo=0,hi=0,best=null,fix='';
  if(!ids.length)err='Aucun de vos pixels ne touche cette base : étendez-vous jusqu’à elle.';
  else{const ps=ids.map(i=>odds(B[i],v));lo=Math.min(...ps);hi=Math.max(...ps);
   best=B[ids.reduce((s,i)=>ATK(B[i])*pw(B[i])>ATK(B[s])*pw(B[s])?i:s,ids[0])]}
  if(!err&&G.att.filter(q=>q.o===me).length>=MAXQ)err=MAXQ+' assauts maximum en même temps.';
  else if(!err&&n<mn){err='Force minimale contre cette cible : '+f(mn)+'.';fix=`<button class="lnk" data-a="setv" data-v="${mn}">Utiliser ${f(mn)}</button>`}
  else if(!err&&n>S.bal)err='Solde insuffisant.';
  const avg=(lo+hi)/2;
  h=`<div class="cd"><div class="ch"><i class="dot" style="background:${PAL[v.c].m}"></i><h3>Zone ennemie <small>${nom(v,tgt.id)}</small></h3>${close}</div>
   ${ids.length?`<div class="vs"><div><small>Votre attaque</small><b style="color:${ATKC}">×${x1(ATK(best))}</b></div><div><small>Sa défense</small><b style="color:${DEFC}">×${x1(DEF(v))}</b></div></div>
   <div><div class="mh"><small>Chance de capture par pixel</small><b>${lo===hi?Math.round(lo*100):Math.round(lo*100)+' à '+Math.round(hi*100)} %</b></div><div class="meter"><i style="width:${avg*100}%"></i></div></div>
   <small>Avec ${f(n)} : environ ${f(n*avg/cst)} pixels conquis. Le cœur de la base résiste jusqu’à 3 fois plus que ses bords.</small>`:''}
   ${err?`<div class="warn">${err}${fix}</div>`:''}
   <button class="go atk" data-a="atk"${err?' disabled':''}>Lancer l’assaut pour ${f(n)}</button></div>`;
 }else if(tgt&&tgt.k==='new'){
  const err=buildErr(G,me,tgt.x,tgt.y,n)||(n>S.bal?'Solde insuffisant.':''),fb={i:Math.max(n,MIN)};tgt.err=err;
  h=`<div class="cd"><div class="ch"><i class="dot" style="background:${PAL[m].m}"></i><h3>Nouvelle base <small>${NOMS[tier(fb.i)]}</small></h3>${close}</div>
   <div class="st"><span>Expansion <b>×${x1(gw(fb))}</b></span><span>Rayon <b>${Math.round(rad(fb))}</b></span><span>Puissance <b>×${x1(pw(fb))}</b></span></div>
   <small>Plus l’investissement est élevé, plus la base s’étend vite et loin.</small>
   ${err?`<div class="warn">${err}</div>`:''}<button class="go" data-a="build"${err?' disabled':''}>Construire pour ${f(n)}</button></div>`;
 }else{
  h=`<div class="cd"><h3>Prêt à conquérir</h3>
   <div class="lg"><i style="background:#9aa6c4"></i><span>Terrain libre : construire une base</span></div>
   <div class="lg"><i style="background:${PAL[e].m}"></i><span>Zone ennemie : payer un assaut</span></div>
   <div class="lg"><i style="background:${PAL[m].m}"></i><span>Votre base : améliorer attaque et défense</span></div>
   <div class="lg"><i style="background:${GOLD}"></i><span>Trait jaune : limite entre vos bases</span></div>
   <small>Deux territoires qui se touchent ne se battent pas seuls. Seul un assaut payant fait avancer le front.</small></div>`;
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
 else{const id=G.g[y*W+x],b=G.b[id];tgt=b&&b.o!==me?{k:'foe',id,x,y}:{k:'new',x,y}}
 hud();
};

R.querySelector('.sheet').onclick=ev=>{
 const el=ev.target.closest('[data-a]');if(!el||el.disabled)return;
 const a=el.dataset.a,me=ME_(),m=mine();
 if(a==='x'){tgt=null;return hud()}
 if(a==='setv'){const v=el.dataset.v;$('#am').value=v==='max'?Math.max(MIN,Math.floor(S.bal)):v;return hud()}
 if(a==='rc'){const u=el.dataset.u;
  return tx(d=>{const i=d.att.findIndex(q=>q.u===u&&q.o===me);if(i<0)return false;const q=d.att.splice(i,1)[0];d.e[me]=(d.e[me]||0)+Math.floor(q.f)})
   .then(r=>{if(r)msg('Assaut rappelé : la force restante vous est rendue.','ok')}).catch(fail)}
 if(!tgt)return;
 if(a==='a'||a==='d'){
  const id=tgt.id,b=G.b[id];if(!b)return;const lvl=b[a]|0;
  return act(up(b,a),d=>{const er=upgrade(d,me,id,a,lvl);if(er){msg(er,'err');return false}},()=>msg(a==='a'?'Attaque améliorée.':'Défense améliorée.','ok'))}
 if(a==='build'){
  const n=amt(),{x,y}=tgt;
  return act(n,d=>{const er=build(d,me,m,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Base construite.','ok')})}
 if(a==='atk'){
  const n=amt(),{x,y}=tgt;
  return act(n,d=>{const er=assault(d,me,m,x,y,n);if(er){msg(er,'err');return false}},()=>{tgt=null;msg('Assaut lancé : vos pixels avancent.','ok')})}
};
$('#am').oninput=()=>hud();

/* ═════════ DESSIN ═════════ */
function rr(x,y,w,h,r){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)}
function star(x,y,R0,r0,n){c.beginPath();for(let j=0;j<2*n;j++){const a=-1.5708+j*Math.PI/n,q=j%2?r0:R0;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath()}

/* Emblème : la silhouette dépend du palier, les pointes montrent l’attaque, les arcs la défense */
function emblem(b,o){
 const{s,ox,oy,u}=geo,k=tier(b.i),A=b.a|0,D=b.d|0,P=PAL[b.c],x=ox+(b.x+.5)*s,y=oy+(b.y+.5)*s,
 r=(8+k*1.8+(A+D)*.25)*u,R2=r+4.2*u,R3=R2+3*u,gold=A>=9,full=D>=9,len=(4+A*.75)*u;
 c.save();if(o.ghost)c.globalAlpha=.8;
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

 /* terrain et territoires : couleurs fixes, aucun effet animé sur les pixels */
 c.save();rr(ox,oy,W*s,H*s,Math.min(16,s*2.5));c.clip();
 const bg=c.createLinearGradient(0,oy,0,oy+H*s);bg.addColorStop(0,'#232c46');bg.addColorStop(1,'#171e33');c.fillStyle=bg;c.fillRect(ox,oy,W*s,H*s);
 c.strokeStyle='rgba(255,255,255,.035)';c.lineWidth=1;c.beginPath();
 for(let x=1;x<W;x++){c.moveTo(X(x),oy);c.lineTo(X(x),oy+H*s)}for(let y=1;y<H;y++){c.moveTo(ox,Y(y));c.lineTo(ox+W*s,Y(y))}c.stroke();
 const gp=s>5?1:.5;let last=-1;
 for(let i=0;i<N;i++){const b=B[g[i]];if(!b)continue;if(b.c!==last){c.fillStyle=PAL[b.c].f;last=b.c}c.fillRect(X(i%W)+gp/2,Y(i/W|0)+gp/2,s-gp,s-gp)}
 const hl=tgt&&(tgt.k==='own'||tgt.k==='foe')?tgt.id:null;
 if(hl){c.fillStyle='rgba(255,255,255,.2)';for(let i=0;i<N;i++)if(g[i]===hl)c.fillRect(X(i%W)+gp/2,Y(i/W|0)+gp/2,s-gp,s-gp)}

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

 /* assauts en cours : cible et force restante */
 for(const q of G.att){const x=X(q.x+.5),y=Y(q.y+.5),P=PAL[q.c],r0=(q.o===me?10:8)*u;
  c.beginPath();c.arc(x,y,r0+3*u,0,TAU);c.fillStyle='rgba(6,10,22,.55)';c.fill();
  c.beginPath();c.arc(x,y,r0,0,TAU);c.setLineDash([3,3]);c.lineWidth=1.6;c.strokeStyle=P.l;c.stroke();c.setLineDash([]);
  c.beginPath();c.moveTo(x-r0*.55,y);c.lineTo(x+r0*.55,y);c.moveTo(x,y-r0*.55);c.lineTo(x,y+r0*.55);c.stroke();
  c.beginPath();c.arc(x,y,r0+4.5*u,-1.5708,-1.5708+TAU*Math.max(0,q.f/q.m));c.lineWidth=3*u;c.strokeStyle=P.m;c.stroke()}

 /* aperçu de construction */
 if(tgt&&tgt.k==='new'){const n=Math.max(amt(),MIN),ok=!tgt.err,x=X(tgt.x+.5),y=Y(tgt.y+.5);
  c.beginPath();c.arc(x,y,rad({i:n})*s,0,TAU);c.fillStyle=ok?PAL[m].g:'rgba(255,107,107,.1)';c.fill();
  c.setLineDash([6,5]);c.lineWidth=1.5;c.strokeStyle=ok?PAL[m].l:'#ff6b6b';c.stroke();c.setLineDash([]);
  emblem({o:me,c:m,x:tgt.x,y:tgt.y,i:n,a:0,d:0},{ghost:1})}
 if(tgt&&tgt.k==='foe'){const x=X(tgt.x+.5),y=Y(tgt.y+.5);
  c.beginPath();c.arc(x,y,9*u,0,TAU);c.lineWidth=2;c.strokeStyle='#fff';c.stroke();
  c.beginPath();c.moveTo(x-14*u,y);c.lineTo(x-5*u,y);c.moveTo(x+5*u,y);c.lineTo(x+14*u,y);c.moveTo(x,y-14*u);c.lineTo(x,y-5*u);c.moveTo(x,y+5*u);c.lineTo(x,y+14*u);c.stroke()}

 for(const id in B)emblem(B[id],{sel:tgt&&tgt.k==='own'&&tgt.id===id});
}
setInterval(()=>{if(dirty&&box.classList.contains('on')){dirty=0;draw()}},80);
if(window.ResizeObserver)new ResizeObserver(()=>dirty=1).observe(cv);

const open=e=>{e.stopPropagation();box.classList.add('on');document.documentElement.style.overflow='hidden';seen=Date.now();listen();hud();if(!ready())msg('Connectez-vous pour jouer.','err')};
$('#x').onclick=()=>{box.classList.remove('on');document.documentElement.style.overflow=''};
setInterval(listen,3000); /* la partie reprend dès qu’un joueur est connecté au site */
for(const id of['nav','bnav']){const nav=document.getElementById(id);if(!nav)continue;
 const b=document.createElement('button');b.type='button';b.className='tab';b.innerHTML='<span>⚔️</span> Empires';b.onclick=open;nav.append(b)}
})();
