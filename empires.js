/* Empires : module isolé (Shadow DOM). Utilise S, save, render, DB, ME, OWN, RO, firstSnap, DEVID du site. */
(()=>{'use strict';
const W=96,H=56,MIN=1000,MAX=10,COL=['#3d8bff','#ff4d5e'],
NOMS=['Avant-poste','Bastion','Citadelle','Forteresse','Palais impérial'];
const lv=n=>Math.min(7,Math.max(1,Math.log10(n)-2)),tier=n=>Math.min(4,Math.floor((lv(n)-1)/1.25)),
rad=b=>6+4*lv(b.i),pw=b=>1+.3*lv(b.i),cost=b=>Math.ceil(b.i*.25*(b.d+1)),f=n=>Math.floor(n).toLocaleString('fr-FR');
const fresh=()=>({g:'.'.repeat(W*H),b:{},w:{},n:0,h:''});

const host=document.createElement('div'),R=host.attachShadow({mode:'open'});
R.innerHTML=`<style>
.o{position:fixed;inset:0;z-index:90;display:none;flex-direction:column;background:var(--bg,#070b1c);padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
.o.on{display:flex}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 12px;background:var(--mb,rgba(20,25,50,.8));border:1px solid var(--bd,#fff2)}
button,input{font:inherit;color:inherit;background:#8882;border:1px solid var(--bd,#fff3);border-radius:14px;padding:7px 14px}
button{cursor:pointer}button:disabled{opacity:.4;cursor:default}input{width:130px}
canvas{flex:1;min-height:0;width:100%;cursor:crosshair}
</style><div class="o"><div class="bar"><b>Empires</b><span id="sc"></span><span style="flex:1"></span><span id="bal"></span><button id="x">Quitter</button></div>
<canvas></canvas><div class="bar"><input id="am" type="number" min="${MIN}" value="10000" aria-label="Investissement"><span id="info"></span><button id="df" hidden></button><span id="msg" role="status"></span></div></div>`;
document.body.append(host);
const $=s=>R.querySelector(s),box=$('.o'),cv=$('canvas'),c=cv.getContext('2d');
let G=fresh(),sel=null,seen=Date.now(),busy=0,sub=null,claim=0;

const ready=()=>typeof DB!=='undefined'&&DB&&ME&&!firstSnap&&!RO;
const ref=()=>DB.doc('empire/partie');
const msg=t=>$('#msg').textContent=t;
const pay=n=>{S.bal-=n;S.max=Math.max(S.max,S.bal);save();render()};
/* Toute modification passe par une transaction : aucun conflit entre les deux joueurs */
const tx=fn=>DB.runTransaction(async t=>{const s=await t.get(ref()),d=s.exists?s.data():fresh(),r=fn(d);if(r===false)return false;t.set(ref(),d);return r??true});
const fail=e=>{msg(e&&e.code=='permission-denied'?'Accès refusé : ajoutez la règle Firebase « empire ».':'Connexion impossible, réessayez.');return false};

function sim(d){
 const g=d.g.split(''),B=d.b;
 for(let k=0;k<2600;k++){
  const i=Math.random()*g.length|0,a=B[g[i]];if(!a)continue;
  const q=Math.random()*4|0,x=i%W+[1,-1,0,0][q],y=(i/W|0)+[0,0,1,-1][q];
  if(x<0||y<0||x>=W||y>=H||Math.hypot(x-a.x,y-a.y)>rad(a))continue;
  const j=y*W+x,v=B[g[j]];
  if(!v){if(Math.random()<.2*pw(a))g[j]=g[i]}
  else if(v.o!==a.o&&Math.random()<.14*pw(a)/pw(v)/(1+.6*v.d))g[j]=g[i];
 }
 /* Base détruite si l’ennemi tient plus de la moitié de son cœur */
 for(const id in B){const b=B[id];let foe=0,all=0,who;
  for(let y=b.y-3;y<=b.y+3;y++)for(let x=b.x-3;x<=b.x+3;x++){if(x<0||y<0||x>=W||y>=H)continue;all++;const v=B[g[y*W+x]];if(v&&v.o!==b.o){foe++;who=v.o}}
  if(foe>all/2){d.w[who]=(d.w[who]||0)+Math.floor(b.s/2);delete B[id];g.forEach((v,j)=>{if(v===id)g[j]='.'})}
 }
 d.g=g.join('');
}

/* Un seul appareil calcule à la fois ; un autre prend le relais après 7 s de silence */
setInterval(()=>{
 if(!sub||!ready()||!(G.h===DEVID||Date.now()-seen>7000))return;
 if(!Object.keys(G.b).length)return;
 tx(d=>{if(d.h!==DEVID&&d.n!==G.n)return false;sim(d);d.h=DEVID;d.n++}).catch(fail);
},2000);

function listen(){
 if(sub||!ready())return;
 sub=ref().onSnapshot(s=>{
  const d=s.exists?s.data():fresh();if(d.n!==G.n)seen=Date.now();G=d;
  if(d.w[ME]>0&&!claim&&ready()){claim=1;
   tx(x=>{const n=x.w[ME];if(!n)return false;x.w[ME]=0;return n}).then(n=>{if(n){pay(-n);msg('Base ennemie détruite : +'+f(n))}}).catch(fail).finally(()=>claim=0)}
  hud();
 },e=>{sub=null;fail(e)});
}

function hud(){
 const n=[0,0];for(const k of G.g){const b=G.b[k];if(b)n[b.c]++}
 const mine=Object.values(G.b).filter(b=>b.o===ME).length;
 $('#sc').innerHTML=n.map((v,i)=>`<b style="color:${COL[i]}">${(v*100/W/H).toFixed(1)} %</b>`).join(' / ')+` · ${mine}/${MAX} bases`;
 $('#bal').textContent='Solde : '+f(S.bal);
 const b=G.b[sel],df=$('#df'),v=+$('#am').value;
 df.hidden=!b||b.o!==ME;
 if(!df.hidden){df.disabled=b.d>=5||S.bal<cost(b);df.textContent=b.d>=5?'Défense maximale':`Défense ${b.d+1} : ${f(cost(b))}`}
 $('#info').textContent=b?`${NOMS[tier(b.i)]} · ${f(b.s)} investis · défense ${b.d}`:v>=MIN?`${NOMS[tier(v)]} : touchez la carte pour construire`:`Minimum ${f(MIN)}`;
}

async function act(n,fn){
 if(busy||!ready())return msg(ready()?'Patientez…':'Connectez-vous pour jouer.');
 if(!(n<=S.bal))return msg('Solde insuffisant.');
 busy=1;msg('');pay(n);
 if(!await tx(fn).catch(fail))pay(-n);
 busy=0;hud();
}

cv.onclick=e=>{
 const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W|0,y=(e.clientY-r.top)/r.height*H|0;
 const hit=Object.keys(G.b).find(k=>Math.hypot(G.b[k].x-x,G.b[k].y-y)<4);
 if(hit){sel=hit;return hud()}
 if(sel){sel=null;return hud()}
 const n=Math.floor(+$('#am').value);if(!(n>=MIN))return msg('Minimum '+f(MIN));
 act(n,d=>{
  const L=Object.values(d.b),o=d.b[d.g[y*W+x]];
  if(L.filter(b=>b.o===ME).length>=MAX){msg('10 bases maximum.');return false}
  if((o&&o.o!==ME)||L.some(b=>Math.hypot(b.x-x,b.y-y)<9)){msg('Trop près d’une base ou en zone ennemie.');return false}
  const id=[...'abcdefghijklmnopqrst'].find(k=>!d.b[k]),g=d.g.split('');
  d.b[id]={o:ME,c:OWN?0:1,x,y,i:n,s:n,d:0};
  for(let j=0;j<g.length;j++)if(Math.hypot(j%W-x,(j/W|0)-y)<=3.5)g[j]=id;
  d.g=g.join('');
 });
};
$('#df').onclick=()=>{const b=G.b[sel];if(!b)return;const p=cost(b),lvl=b.d,id=sel;
 act(p,d=>{const t=d.b[id];if(!t||t.o!==ME||t.d!==lvl||lvl>=5)return false;t.d++;t.s+=p})};
$('#am').oninput=()=>{sel=null;hud()};

function draw(){
 if(!box.classList.contains('on'))return;
 const w=cv.width=cv.clientWidth,h=cv.height=cv.clientHeight,cw=w/W,ch=h/H,t=Date.now()/450;
 c.fillStyle='#63666d';c.fillRect(0,0,w,h);
 for(let i=0;i<G.g.length;i++){const b=G.b[G.g[i]];if(!b)continue;
  c.globalAlpha=.68+.3*Math.sin(t+i*1.7);c.fillStyle=COL[b.c];c.fillRect(i%W*cw,(i/W|0)*ch,cw-1,ch-1)}
 c.globalAlpha=1;
 for(const id in G.b){const b=G.b[id],k=tier(b.i),x=(b.x+.5)*cw,y=(b.y+.5)*ch,r=Math.max(7,cw)*(1+k*.35),p=[4,6,8,16,24][k];
  c.beginPath();for(let i=0;i<p;i++){const a=i/p*6.283-1.571,q=k>2&&i%2?r*.65:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();
  c.shadowColor=k>2?'#ffd972':COL[b.c];c.shadowBlur=4+k*6;c.fillStyle=COL[b.c];c.fill();c.shadowBlur=0;
  c.lineWidth=1.5+k*.5;c.strokeStyle=k>2?'#ffe39a':'#fff';c.stroke();
  c.beginPath();c.arc(x,y,r*.3,0,7);c.fillStyle=k>3?'#ffe39a':'#fff';c.fill();
  if(b.d){c.beginPath();c.arc(x,y,r+4+b.d,0,7);c.lineWidth=b.d;c.strokeStyle='#e8ecf2';c.stroke()}
  if(id===sel){c.beginPath();c.arc(x,y,r+13,0,7);c.setLineDash([4,4]);c.lineWidth=2;c.strokeStyle='#fff';c.stroke();c.setLineDash([])}
 }
}
setInterval(draw,100);

const open=e=>{e.stopPropagation();box.classList.add('on');document.documentElement.style.overflow='hidden';seen=Date.now();listen();hud();if(!ready())msg('Connectez-vous pour jouer.')};
$('#x').onclick=()=>{box.classList.remove('on');document.documentElement.style.overflow=''};
setInterval(listen,3000); /* la partie reprend dès qu’un joueur est connecté au site */
for(const id of ['nav','bnav']){const nav=document.getElementById(id);if(!nav)continue;
 const b=document.createElement('button');b.type='button';b.className='tab';b.innerHTML='<span>⚔️</span> Empires';b.onclick=open;nav.append(b)}
})();
