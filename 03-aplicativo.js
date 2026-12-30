{
'use strict';
const SES=window.SESSOES,CON=window.CONTEUDO||[],INI=SES[0].data,FIM=SES[SES.length-1].data;
const LIMITE=900,NOVOS=10,CHAVE='estudos-bb-alepe',ARQ='estudos-bb-alepe.json';
const app=document.getElementById('app'),$=(s,e=document)=>e.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const neg=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
/* datas locais, sempre AAAA-MM-DD */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dt=s=>{const[a,m,d]=s.split('-').map(Number);return new Date(a,m-1,d,12)};
const hoje=()=>iso(new Date()),mais=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return iso(d)};
const dif=(a,b)=>Math.round((dt(b)-dt(a))/864e5);
const longa=s=>{const t=dt(s).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});return t[0].toUpperCase()+t.slice(1)};
const curta=s=>s.slice(8)+'/'+s.slice(5,7);
const plural=(n,a,b)=>n+' '+(n===1?a:b);

/* ---------- dados salvos ----------
 ses[id]={k:1 feita,o:onde parei,t:dia em que concluiu,u}
 car[id]={i:intervalo,e:facilidade,d:volta em,s:começou em,n:revisões,x:erros,u}
 que[id]={a:respostas,c:acertos,er:1 está no caderno,w:motivo,u}
 dia['data_aparelho']={s:segundos de cartões,u}
 u = momento da mudança; ao juntar dois aparelhos vence o mais novo. */
const PARTES=['ses','car','que','dia'];
const vazio=()=>({ses:{},car:{},que:{},dia:{}});
const ler=(k,p)=>{try{return JSON.parse(localStorage.getItem(k))??p}catch{return p}};
let guardaOk=true;
const guardar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{guardaOk=false;return false}};
let st=Object.assign(vazio(),ler(CHAVE,{}));
let ap=ler(CHAVE+'-aparelho',null);if(!ap){ap=Math.random().toString(36).slice(2,8);guardar(CHAVE+'-aparelho',ap)}
let sinc=ler(CHAVE+'-sinc',null),sincMsg='',mudou=false;
function juntar(o){let novo=0;for(const p of PARTES)for(const[k,v]of Object.entries(o?.[p]||{}))
  if(v&&typeof v==='object'&&(!st[p][k]||(v.u||0)>(st[p][k].u||0))){st[p][k]=v;novo++}return novo}
function por(p,k,v){st[p][k]={...st[p][k],...v,u:Date.now()};
  juntar(ler(CHAVE,{}));guardar(CHAVE,st);mudou=true;agendar()}
addEventListener('storage',e=>{if(e.key===CHAVE&&juntar(ler(CHAVE,{})))redesenhar()});

/* ---------- sincronizar pela conta do GitHub (gist secreto) ---------- */
let tSinc,ocup=false;
const agendar=()=>{if(sinc){clearTimeout(tSinc);tSinc=setTimeout(sincronizar,4000)}};
async function gh(cam,op={}){const r=await fetch('https://api.github.com'+cam,{...op,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+sinc.token}});
  if(!r.ok)throw Object.assign(new Error(r.status),{status:r.status});return r.json()}
async function sincronizar(){
  if(!sinc||ocup)return;ocup=true;mudou=false;
  try{
    if(!sinc.gist){const l=await gh('/gists?per_page=100');const g=l.find(x=>x.files?.[ARQ]);
      sinc.gist=g?g.id:(await gh('/gists',{method:'POST',body:JSON.stringify({description:'Progresso dos estudos BB e ALEPE',public:false,files:{[ARQ]:{content:JSON.stringify(st)}}})})).id;
      guardar(CHAVE+'-sinc',sinc)}
    const f=(await gh('/gists/'+sinc.gist)).files[ARQ];
    const la=f?JSON.parse(f.truncated?await(await fetch(f.raw_url)).text():f.content):vazio();
    const novo=juntar(la);guardar(CHAVE,st);
    const falta=PARTES.some(p=>Object.entries(st[p]).some(([k,v])=>(v.u||0)>(la[p]?.[k]?.u||0)));
    if(falta)await gh('/gists/'+sinc.gist,{method:'PATCH',body:JSON.stringify({files:{[ARQ]:{content:JSON.stringify(st)}}})});
    sincMsg='Sincronizado às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.';
    if(novo)redesenhar();
  }catch(e){
    if(e.status===404){sinc.gist=null;guardar(CHAVE+'-sinc',sinc)}
    sincMsg=e.status===401?'O GitHub recusou a chave. Ela pode ter vencido: desligue e ligue de novo com uma chave nova.'
     :e.status===403||e.status===404?'A chave não tem permissão para “gist”. Crie outra marcando essa opção.'
     :'Sem conexão com o GitHub agora. Seu progresso está salvo neste aparelho.';
  }
  ocup=false;const m=$('#sincmsg');if(m)m.textContent=sincMsg;if(mudou)agendar()}
document.addEventListener('visibilitychange',()=>{if(sinc)sincronizar();if(!document.hidden)redesenhar()});
addEventListener('online',()=>sincronizar());

/* ---------- conteúdo ---------- */
const TOP=Object.fromEntries(CON.map(t=>[t.id,t])),chT=(m,t)=>m+'|'+t,PORNOME=Object.fromEntries(CON.map(t=>[chT(t.materia,t.topico),t]));
const CAR={},QUE={};
for(const t of CON){const s=SES.filter(s=>s.materia===t.materia&&s.topico===t.topico);t.ini=s[0].data;t.sem=s[0].semana;t.conc=s[0].concurso;t.ids=s.map(x=>x.id);
  for(const c of t.cartoes)CAR[c.id]={...c,t};
  for(const q of t.questoes){QUE[q.id]={...q,t};CAR['e_'+q.id]={id:'e_'+q.id,f:q.e,v:q.o[0][0]+'. '+q.o[0][1],t,erro:1}}}
const feita=s=>st.ses[s.id]?.k===1,aberto=t=>t.ini<=hoje()||t.ids.some(i=>st.ses[i]?.k===1);

/* ---------- repetição espaçada ---------- */
function proximo(c,g){const h=hoje(),i=c?.i||0,e=c?.e||2.3,n=c?.n||0;let ni,ne=e;
  if(g===0){ni=0;ne=Math.max(1.4,e-.2)}
  else if(g===1){ni=i?Math.max(i+1,Math.round(i*1.3)):1;ne=Math.max(1.4,e-.1)}
  else{ni=i?Math.max(i+2,Math.round(i*e)):(n?2:3);ne=Math.min(2.8,e+.05)}
  const resta=dif(h,FIM);if(ni>1)ni=Math.min(ni,45,resta>4?Math.floor(resta/2):1);
  return{i:ni,e:+ne.toFixed(2),d:mais(h,ni),n:n+1,x:(c?.x||0)+(g===0?1:0),s:c?.s||h}}
const usados=()=>Object.entries(st.dia).reduce((a,[k,v])=>a+(k.startsWith(hoje()+'_')?v.s||0:0),0);
function filaGeral(){const h=hoje();
  const dev=Object.keys(st.car).filter(k=>CAR[k]&&st.car[k].d<=h).sort((a,b)=>st.car[a].d<st.car[b].d?-1:1);
  const ja=Object.entries(st.car).filter(([k,c])=>c.s===h&&!k.startsWith('e_')).length;
  const nov=CON.filter(aberto).flatMap(t=>t.cartoes.map(c=>c.id)).filter(k=>!st.car[k]).slice(0,Math.max(0,NOVOS-ja));
  return{dev,nov,todos:[...dev,...nov]}}
const filaTopico=t=>{const h=hoje();return Object.keys(CAR).filter(k=>CAR[k].t===t&&(st.car[k]?st.car[k].d<=h:!CAR[k].erro))};

/* ---------- telas ---------- */
let D=null,abertos={},R=null,Q=null,M=null,mostraPend=false,lista=false;
const rota=()=>{const h=location.hash.slice(1);return['hoje','cartoes','mapas','questoes','progresso'].includes(h)?h:'hoje'};
function desenhar(topo){const r=rota();for(const a of document.querySelectorAll('#nav a'))a.hash.slice(1)===r?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
  app.innerHTML={hoje:telaHoje,cartoes:telaCartoes,mapas:telaMapas,questoes:telaQuestoes,progresso:telaProgresso}[r]();
  linhas();pintaCrono();if(topo){scrollTo(0,0);app.focus({preventScroll:true})}}
/* não redesenha enquanto a pessoa digita ou está no meio de um cartão ou questão */
function redesenhar(){const f=document.activeElement;if(/INPUT|TEXTAREA/.test(f?.tagName)||(rota()==='cartoes'&&R)||(rota()==='questoes'&&Q)||(rota()==='mapas'&&M))return;desenhar()}
let tt;const avisar=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3500)};
const barra=p=>`<div class="bar"><i style="width:${p}%"></i></div>`;
const DIAS=[...new Set(SES.map(s=>s.data))],doDia=d=>SES.filter(s=>s.data===d),carga=d=>doDia(d).reduce((a,s)=>a+s.min,0);
/* além das sessões: cartões, mapas e questões do aplicativo. Concluído fica em ses['x'+dia] */
const EX=window.EXTRAS||{dias:{},dentro:{}},exDe=d=>EX.dias[d],exQ=d=>exDe(d).filter(x=>x[1]).length*10,exMin=d=>exDe(d)?EX.cartoes+exDe(d).length*EX.mapa+exQ(d)*EX.questao:0;
const exOk=d=>st.ses['x'+d]?.k===1,exTxt=d=>['cartões',...(exDe(d).length?[plural(exDe(d).length,'mapa','mapas')]:[]),...(exQ(d)?[exQ(d)+' questões']:[])].join(', ').replace(/, ([^,]*)$/,' e $1');
const respondidas=t=>t.questoes.filter(q=>st.que[q.id]?.a).length;
const tempo=m=>m%60?Math.floor(m/60)+'h'+String(m%60).padStart(2,'0'):m/60+'h';

function sessao(s,n,ab){const e=st.ses[s.id]||{},ok=e.k===1,t=PORNOME[chT(s.materia,s.topico)];
  const ant=SES.filter(x=>x.id<s.id&&x.materia===s.materia&&x.topico===s.topico&&st.ses[x.id]?.o).pop();
  const rev=s.materia==='Revisão espaçada',tx=s.fazer.replace(/em OBSERVAÇÕES/g,'em “Onde parei”');
  return`<article class="ses ${ok?'ok':''}"><button class="hd" data-a="abrir" data-id="${s.id}" aria-expanded="${ab}"><span class="num">${ok?'✓':n}</span><span><h3>${esc(s.materia)}</h3><span class="soft">${esc(s.topico)}</span></span><span class="min">${tempo(s.min)}</span></button>
  ${ab?`<div class="corpo"><p><b>O que fazer:</b> ${esc(tx)}</p>
  <p class="soft sm">${esc(s.concurso)}${s.fonte&&s.fonte!=='—'?' · '+esc(s.fonte):''} · ${esc(s.etapa.toLowerCase())}</p>
  ${s.link?`<p><a href="${esc(s.link)}" target="_blank" rel="noopener">Abrir o material: ${esc(s.fonte)}</a></p>`:''}
  ${s.planoB?`<p class="sm">Plano B: ${s.linkB?`<a href="${esc(s.linkB)}" target="_blank" rel="noopener">${esc(s.planoB)}</a>`:esc(s.planoB)}</p>`:''}
  ${ant?`<p class="sm"><b>Da última vez você parou em:</b> ${esc(st.ses[ant.id].o)}</p>`:''}
  <div class="crono"><b data-crono="${s.id}">00:00</b><button data-a="crono" data-id="${s.id}" data-cb="${s.id}">Começar</button></div>
  <label for="o${s.id}">Onde parei</label><input id="o${s.id}" data-onde="${s.id}" value="${esc(e.o)}" placeholder="Ex.: pág. 42" autocomplete="off">
  <div class="row" style="margin-top:14px"><button class="${ok?'':'main'}" data-a="feito" data-id="${s.id}">${ok?'Desfazer “Concluí”':'Concluí'}</button>
  ${t?`<button data-a="mapa" data-id="${t.id}">Mapa</button><button data-a="qt" data-id="${t.id}">Questões</button>`:''}
  ${rev?`<button data-a="mist" data-id="${s.semana}">15 questões misturadas</button>`:''}</div></div>`:''}</article>`}

function extra(d,ab){
  if(!exDe(d))return`<p class="dica" style="margin-top:18px"><b>Cartões: opcional hoje.</b> Se sobrarem uns minutos, faça alguns. Se não, tudo bem.</p>`;
  const ok=exOk(d),den=EX.dentro[d]||[],bt=(t,q)=>`<div class="row"><button data-a="mapa" data-id="${t.id}">Mapa</button>${q?`<button data-a="qt" data-id="${t.id}">Questões</button>`:''}</div>`;
  return`<article class="ses ${ok?'ok':''}"><button class="hd" data-a="abrir" data-id="x${d}" aria-expanded="${ab}"><span class="num">${ok?'✓':'+'}</span><span><h3>No aplicativo</h3><span class="soft">${exTxt(d)}</span></span><span class="min">${tempo(exMin(d))}</span></button>
  ${ab?`<div class="corpo"><p><b>Cartões do dia</b> <span class="soft">· até ${EX.cartoes} min</span></p><div class="row"><button data-a="ircartoes">Abrir cartões</button></div>
  ${exDe(d).map(([id,q])=>{const t=TOP[id];return`<p style="margin-top:18px"><b>${esc(t.materia)}:</b> ${esc(t.topico)}<br><span class="soft sm">${q?`mapa e 10 questões · ${EX.mapa+10*EX.questao} min · ${respondidas(t)} de ${t.questoes.length} respondidas`:`só o mapa · ${EX.mapa} min`}</span></p>${bt(t,q)}`}).join('')}
  <div class="row" style="margin-top:18px"><button class="${ok?'':'main'}" data-a="exfeito" data-id="${d}">${ok?'Desfazer “Concluí”':'Concluí'}</button></div></div>`:''}</article>`}

function telaTotal(){const h=hoje(),sa=doDia(DIAS.find(d=>d>=h)||FIM)[0].semana,som=l=>l.reduce((a,d)=>a+carga(d)+exMin(d),0),ses=DIAS.reduce((a,d)=>a+carga(d),0),tt=som(DIAS);
  let x=`<div class="wrap"><button class="link" data-a="total">‹ Voltar</button><h1>Cronograma total</h1><p><span class="gr">${Math.round(tt/60)}h</span><br>até ${curta(FIM)}: ${tempo(ses)} de sessões e ${tempo(tt-ses)} de cartões, mapas e questões do aplicativo.</p><p class="soft">Do 1º ao 9º dia útil são 2h. Depois, de 3h15 a 4h15. Toque em um dia para abrir.</p>`;
  for(const w of[...new Set(SES.map(s=>s.semana))]){const l=DIAS.filter(d=>doDia(d)[0].semana===w);
    x+=`<details ${w===sa?'open':''}><summary>Semana ${w} · ${curta(l[0])} a ${curta(l[l.length-1])} · ${tempo(som(l))}</summary>`+l.map(d=>{const s=doDia(d),ok=s.every(feita)&&(!exDe(d)||exOk(d));
      return`<button class="lin" data-a="dia" data-id="${d}"><b class="${ok?'verde':'soft'}">${ok?'✓':'○'}</b><span><b>${esc(s[0].dia)}, ${curta(d)} · ${tempo(carga(d)+exMin(d))}</b><br>${s.map(y=>esc(y.materia)).join(' · ')}<br><span class="soft">${exDe(d)?'No aplicativo: '+exTxt(d):'Cartões opcionais'}</span></span></button>`}).join('')+'</details>'}
  return x+'</div>'}

function telaHoje(){
  if(lista)return lista==='total'?telaTotal():telaLista();
  const h=hoje(),d=D||(h<INI?INI:h),ss=doDia(d),fe=ss.filter(feita).length,ehHoje=d===h;
  const antes=DIAS.filter(x=>x<d).pop(),dep=DIAS.find(x=>x>d),pr=ss.find(s=>!feita(s));
  const tit=ehHoje?'Hoje':longa(d);
  let x=`<div class="band"><div class="wrap"><div class="top"><button data-a="dia" data-id="${antes||''}" ${antes?'':'disabled style="visibility:hidden"'} aria-label="Dia de estudo anterior">‹</button><h1>${tit}</h1><button data-a="dia" data-id="${dep||''}" ${dep?'':'disabled style="visibility:hidden"'} aria-label="Próximo dia de estudo">›</button></div>
  ${ss.length?barra(fe/ss.length*100):''}<p style="text-align:center">${ehHoje?longa(d)+' · ':''}${ss.length?`${fe} de ${plural(ss.length,'sessão feita','sessões feitas')} · ${tempo(carga(d)+exMin(d))} no total`:'dia de folga'}</p></div></div><div class="wrap">`;
  if(h<INI&&d===INI)x+=`<p class="dica">Os estudos começam em ${longa(INI).toLowerCase()}: ${dif(h,INI)===1?'falta 1 dia':'faltam '+dif(h,INI)+' dias'}. Este é o seu primeiro dia. Pode olhar tudo com calma.</p>`;
  if(!ehHoje&&!(h<INI&&d===INI))x+=`<p><button class="link" data-a="dia" data-id="">Voltar para hoje</button></p>`;
  if(!ss.length)x+=h>FIM&&ehHoje?`<h2>O cronograma terminou.</h2><p>Veja em Progresso o quanto você avançou.</p>`:`<h2>Folga. Descanse sem culpa.</h2><p>${dep?'O próximo dia de estudo é '+longa(dep).toLowerCase()+'.':''}</p>`;
  else if(fe===ss.length&&(!exDe(d)||exOk(d)))x+=`<h2 class="verde">Tudo feito neste dia.</h2>`;
  ss.forEach((s,i)=>x+=sessao(s,i+1,abertos[s.id]??(s===pr)));
  if(ss.length)x+=extra(d,abertos['x'+d]??(!pr&&!exOk(d)));
  if(ehHoje)x+=pendencias(d);
  return x+`<div class="row" style="margin-top:24px"><button data-a="total">Ver o cronograma total</button><button data-a="lista">Ver as ${SES.length} sessões</button></div>${guardaOk?'':'<p class="verm">Este navegador não está deixando salvar. Saia do modo anônimo.</p>'}</div>`}

function pendencias(h){
  const p=SES.filter(s=>s.data<h&&!feita(s));if(!p.length)return'';
  const rec=SES.filter(s=>s.data<h&&feita(s)&&st.ses[s.id].t===h),esp=180-carga(h),cabe=esp<180&&p.find(s=>s.min<=esp);
  const px=DIAS.find(x=>x>h&&180-carga(x)>=60),n=plural(p.length,'sessão pendente','sessões pendentes');
  let x=`<section class="pend"><h2>${n}</h2>`,s=null;
  if(rec.length&&!mostraPend)x+=`<p>Você já recuperou ${plural(rec.length,'sessão','sessões')} hoje. As outras ficam para os próximos dias, uma por vez.</p>`;
  else if(cabe||mostraPend){s=cabe||p[0];x+=`<p>Hoje cabe só mais esta. ${p.length>1?'As outras '+(p.length-1)+' esperam a vez delas.':'Depois dela, você está em dia.'}</p>`;
    if(mostraPend&&!cabe)x=`<section class="pend"><h2>${n}</h2><p>Só se sobrar tempo e disposição:</p>`}
  else x+=`<p>${esp<180?'Hoje já está cheio':'Hoje é folga'}, então nada de juntar tudo. ${px?'A próxima vaga é em '+longa(px).toLowerCase()+'.':''}</p>`;
  x+=s?sessao(s,'!',abertos[s.id]??!doDia(h).some(y=>!feita(y))):`<button data-a="pend">Quero fazer uma agora</button>`;
  return x+'</section>'}

function telaLista(){const h=hoje();let x=`<div class="wrap"><button class="link" data-a="lista">‹ Voltar</button><h1>As ${SES.length} sessões</h1><p class="soft">Toque em uma sessão para abrir o dia dela.</p>`;
  const at=(DIAS.find(d=>d>=h)||FIM),sa=doDia(at)[0].semana;
  for(const w of[...new Set(SES.map(s=>s.semana))]){const l=SES.filter(s=>s.semana===w);
    x+=`<details ${w===sa?'open':''}><summary>Semana ${w} · ${curta(l[0].data)} a ${curta(l[l.length-1].data)} · ${l.filter(feita).length}/${l.length}</summary>`+l.map(s=>`<button class="lin" data-a="dia" data-id="${s.data}"><b class="${feita(s)?'verde':'soft'}">${feita(s)?'✓':'○'}</b><span><b>${s.id}. ${esc(s.materia)}</b> <span class="soft">${curta(s.data)} · ${esc(s.etapa.toLowerCase())} · ${tempo(s.min)}</span><br>${esc(s.topico)}</span></button>`).join('')+'</details>'}
  return x+'</div>'}

/* semana atual e anteriores primeiro; as que ainda vão chegar ficam recolhidas */
const topicos=(ac,f)=>{const g={},at=doDia(DIAS.find(d=>d>=hoje())||FIM)[0].semana;for(const t of CON)(g[t.sem]??=[]).push(t);
  const sem=w=>`<h2>Semana ${w}</h2><div class="top1">`+g[w].map(t=>`<button class="tp" data-a="${ac}" data-id="${t.id}"><b>${esc(t.materia)}</b><span>${esc(t.topico)}</span><span class="fim">${f(t)}</span></button>`).join('')+'</div>';
  const ws=Object.keys(g).map(Number),ja=ws.filter(w=>w<=at).sort((a,b)=>b-a),vem=ws.filter(w=>w>at).sort((a,b)=>a-b);
  return ja.map(sem).join('')+(vem.length?`<details style="margin-top:26px"><summary>${vem.length>1?`Próximas semanas (${vem[0]} a ${vem[vem.length-1]})`:`Próxima semana (${vem[0]})`}</summary>${vem.map(sem).join('')}</details>`:'')};

function telaCartoes(){
  if(R)return telaRevisao();
  const f=filaGeral(),u=usados(),re=Math.max(0,Math.ceil((LIMITE-u)/60));let x='<div class="wrap"><h1>Cartões</h1>';
  if(u>=LIMITE)x+=`<div class="caixa"><h2 style="margin-top:0">Pronto por hoje.</h2><p>Você completou os 15 minutos. O que sobrou volta amanhã.</p></div>`;
  else if(f.todos.length)x+=`<div class="caixa"><h2 style="margin-top:0">${plural(f.todos.length,'cartão para hoje','cartões para hoje')}</h2><p>${f.dev.length} para rever e ${plural(f.nov.length,'novo','novos')}. ${re===1?'Resta 1 minuto':'Restam '+re+' minutos'} dos 15 de hoje.</p><button class="main" data-a="rev">Começar revisão</button></div>`;
  else x+=`<div class="caixa"><h2 style="margin-top:0">Nada para rever agora.</h2><p>${hoje()<INI?'Os cartões entram na revisão a partir de '+curta(INI)+'. Para adiantar, escolha um tópico.':'O app avisa aqui quando um cartão precisar voltar.'}</p></div>`;
  return x+topicos('revt',t=>{const n=filaTopico(t).length;return n?plural(n,'cartão','cartões')+' para ver':'Em dia'})+'</div>'}
function telaRevisao(){const u=usados(),k=R.fila[0];
  if(!k||u>=LIMITE&&!R.vira){const lim=k&&u>=LIMITE;return`<div class="wrap"><h1>${lim?'15 minutos completos':'Revisão terminada'}</h1><p>Você respondeu ${plural(R.n,'cartão','cartões')}. ${lim?'Os que faltam ficam para amanhã.':'O app já marcou quando cada um volta.'}</p><button class="main" data-a="fimrev">Concluir</button></div>`}
  const c=CAR[k],a=st.car[k],dias=g=>{const i=proximo(a,g).i;return g===0?'volta já':i===1?'amanhã':'em '+i+' dias'};
  return`<div class="wrap"><div class="row" style="justify-content:space-between"><button class="link" data-a="fimrev">‹ Parar</button><span class="soft"><span id="resta">${Math.max(0,Math.ceil((LIMITE-u)/60))}</span> min · ${plural(R.fila.length,'cartão','cartões')}</span></div>
  <div class="carta"><span class="soft">${esc(c.t.materia)}${c.erro?' · do caderno de erros':''}</span><p class="f">${esc(c.f)}</p>${R.vira?`<p class="v">${esc(c.v)}</p>`:''}</div>
  ${R.vira?`<div class="notas"><button class="err" data-a="nota" data-id="0">Errei<small>${dias(0)}</small></button><button data-a="nota" data-id="1">Difícil<small>${dias(1)}</small></button><button class="fac" data-a="nota" data-id="2">Fácil<small>${dias(2)}</small></button></div>`:`<button class="main" style="width:100%" data-a="virar">Ver resposta</button>`}</div>`}

function telaMapas(){
  if(!M)return`<div class="wrap"><h1>Mapas mentais</h1>${topicos('mapa',t=>t.mapa.length+' ramos')}</div>`;
  const t=TOP[M.id],tot=t.mapa.reduce((a,r)=>a+r.i.length,0),vis=[...M.ver].filter(k=>k.includes('.')).length,me=Math.ceil(t.mapa.length/2);
  const ramo=(r,i)=>{const ab=M.ab.has(i),esq=M.teste&&!M.ver.has(''+i);
    return`<section class="ramo r${i%6}" data-r="${i}"><button data-a="ramo" data-id="${i}" aria-expanded="${ab}">${esq?`Ramo ${i+1}: do que ele trata?`:esc(r.t)}</button>${ab?'<ul>'+r.i.map((p,j)=>`<li>${M.teste&&!M.ver.has(i+'.'+j)?`<button data-a="item" data-id="${i}.${j}">Lembrou? Toque para conferir</button>`:neg(p)}</li>`).join('')+'</ul>':''}</section>`};
  return`<div class="wrap larga"><button class="link" data-a="fimmapa">‹ Todos os mapas</button><h1>${esc(t.materia)}</h1><p>${esc(t.resumo)}</p>
  <div class="row"><button class="${M.teste?'':'main'}" data-a="testar">${M.teste?'Sair do teste':'Testar memória'}</button>${M.teste?`<b>${vis} de ${tot} conferidos</b>`:`<button data-a="todos">${M.ab.size===t.mapa.length?'Fechar tudo':'Abrir tudo'}</button>`}</div>
  <div class="mm"><svg aria-hidden="true"></svg><div class="cen">${esc(t.topico)}</div><div class="lado e">${t.mapa.slice(0,me).map(ramo).join('')}</div><div class="lado d">${t.mapa.slice(me).map((r,i)=>ramo(r,i+me)).join('')}</div></div></div>`}
function linhas(){const mm=$('.mm');if(!mm||innerWidth<900)return;const b=mm.getBoundingClientRect(),c=$('.cen',mm).getBoundingClientRect(),y0=c.top+c.height/2-b.top;
  $('svg',mm).innerHTML=[...mm.querySelectorAll('.ramo')].map(r=>{const q=$('button',r).getBoundingClientRect(),e=r.parentNode.classList.contains('e'),x0=(e?c.left:c.right)-b.left,x1=(e?q.right:q.left)-b.left,y1=q.top+q.height/2-b.top,m=(x0+x1)/2;
    return`<path class="${r.classList[1]}" style="stroke:var(--c)" d="M${x0} ${y0}C${m} ${y0} ${m} ${y1} ${x1} ${y1}"/>`}).join('')}
new ResizeObserver(linhas).observe(app);

const erros=()=>Object.keys(st.que).filter(k=>QUE[k]&&st.que[k].er);
const mistura=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function abrirQ(tit,ids){Q={tit,ids,i:0,certas:0,ord:ids.map(()=>mistura([0,1,2,3,4])),r:null}}
function telaQuestoes(){
  if(Q)return telaQ();const er=erros();
  let x=`<div class="wrap"><h1>Questões</h1><div class="caixa"><h2 style="margin-top:0">Caderno de erros: ${er.length}</h2>`;
  x+=er.length?`<p>Acertou ao refazer? A questão sai daqui, mas o cartão continua na revisão.</p><button class="main" data-a="erros">Refazer meus erros</button><details style="border:0"><summary>Ver a lista</summary>${er.map(k=>`<div style="padding:12px 0;border-top:1px solid var(--line)"><b>${esc(QUE[k].e)}</b><p class="verde" style="margin:6px 0">${esc(QUE[k].o[0][0])}</p>${st.que[k].w?`<p class="sm">Por que errei: ${esc(st.que[k].w)}</p>`:''}</div>`).join('')}</details>`:'<p>Vazio por enquanto. O que você errar aparece aqui e vira cartão.</p>';
  return x+'</div>'+topicos('qt',t=>{const f=t.questoes.filter(q=>st.que[q.id]?.a);const a=f.reduce((s,q)=>s+st.que[q.id].a,0),c=f.reduce((s,q)=>s+st.que[q.id].c,0);return f.length?`${f.length} de ${t.questoes.length} respondidas · ${Math.round(c/a*100)}% de acerto`:t.questoes.length+' questões'})+'</div>'}
function telaQ(){
  if(Q.i>=Q.ids.length){const p=Math.round(Q.certas/Q.ids.length*100);return`<div class="wrap"><h1>Você acertou ${Q.certas} de ${Q.ids.length}</h1><p>${p>=80?'Muito bom. Esse assunto está firme.':p>=50?'Bom caminho. Releia o mapa e refaça os erros amanhã.':'Faz parte. Volte ao mapa mental antes de tentar de novo.'}</p><button class="main" data-a="fimq">Concluir</button></div>`}
  const k=Q.ids[Q.i],q=QUE[k],o=Q.ord[Q.i],r=Q.r;
  return`<div class="wrap"><button class="link" data-a="fimq">‹ Parar</button><p class="soft">${esc(Q.tit)} · ${Q.i+1} de ${Q.ids.length}</p><p class="enun">${esc(q.e)}</p>
  <ul class="opc">${o.map((n,i)=>`<li class="${r===null?'':n===0?'certa':n===r?'errada':''}"><button data-a="resp" data-id="${n}" ${r===null?'':'disabled'}><span class="let">${'ABCDE'[i]}</span><span>${esc(q.o[n][0])}</span></button>${r===null?'':`<p><b>${n===0?'Certa.':'Errada.'}</b> ${esc(q.o[n][1])}</p>`}</li>`).join('')}</ul>
  ${r===null?'':`<p class="res ${r===0?'verde':'verm'}" id="res" tabindex="-1">${r===0?'Você acertou.':'Não foi dessa vez.'}</p>${q.d?`<p class="dica"><b>Macete:</b> ${esc(q.d)}</p>`:''}${r===0?'':`<p>Foi para o caderno de erros e virou cartão.</p><label for="pq">Por que errei? (se quiser)</label><input id="pq" data-pq="${k}" value="${esc(st.que[k]?.w)}" placeholder="Ex.: confundi Mesa com Plenário" autocomplete="off">`}<p style="margin-top:16px"><button class="main" data-a="prox">${Q.i+1<Q.ids.length?'Próxima':'Ver resultado'}</button></p>`}</div>`}

function telaProgresso(){
  const tot=SES.length,f=SES.filter(feita),pct=l=>Math.round(l.filter(feita).length/l.length*100),h=f.reduce((a,s)=>a+s.min,0)/60;
  const conc=c=>SES.filter(s=>s.concurso.includes(c)),mats=[...new Set(SES.map(s=>s.materia))];
  const fr=mats.map(m=>{let a=0,c=0;for(const[k,v]of Object.entries(st.que))if(QUE[k]?.t.materia===m){a+=v.a||0;c+=v.c||0}
    for(const[k,v]of Object.entries(st.car))if(CAR[k]?.t.materia===m&&!CAR[k].erro){a+=v.n||0;c+=(v.n||0)-(v.x||0)}return{m,a,p:a?Math.round(c/a*100):0}}).filter(x=>x.a>=5).sort((a,b)=>a.p-b.p);
  const li=(n,l)=>`<div class="mat"><b>${esc(n)}</b><span>${pct(l)}% <span class="soft">(${l.filter(feita).length}/${l.length})</span></span>${barra(pct(l))}</div>`;
  return`<div class="wrap"><h1>Progresso</h1><p><span class="gr">${pct(SES)}%</span><br>${f.length} de ${tot} sessões · ${h.toLocaleString('pt-BR')} h de ${(SES.reduce((a,s)=>a+s.min,0)/60).toLocaleString('pt-BR')} h de sessões<br><span class="soft">Com cartões, mapas e questões do aplicativo: ${(Math.round((h*60+DIAS.filter(exOk).reduce((a,d)=>a+exMin(d),0))/6)/10).toLocaleString('pt-BR')} h de ${Math.round(DIAS.reduce((a,d)=>a+carga(d)+exMin(d),0)/60)} h</span></p>
  <h2>Por concurso</h2>${li('Banco do Brasil',conc('BB'))}${li('ALEPE',conc('ALEPE'))}<p class="soft sm">As sessões que servem para os dois contam nos dois.</p>
  <h2>Onde você está mais fraca</h2>${fr.length?fr.slice(0,3).map(x=>`<div class="mat"><b>${esc(x.m)}</b><span class="${x.p<70?'verm':''}">${x.p}% de acerto</span>${barra(x.p)}</div>`).join('')+'<p class="soft sm">Conta questões e cartões, a partir de 5 respostas por matéria.</p>':'<p>Responda pelo menos 5 questões ou cartões de uma matéria para ela aparecer aqui.</p>'}
  <h2>Por matéria</h2><div class="dois" style="gap:0 34px">${mats.map(m=>li(m,SES.filter(s=>s.materia===m))).join('')}</div>
  <h2>Seu progresso está salvo</h2><div class="caixa"><h3>Backup</h3><p>Tudo fica guardado neste aparelho. Uma vez por semana, salve uma cópia.</p><div class="row"><button class="main" data-a="backup">Salvar backup</button><button data-a="restaurar">Restaurar backup</button></div><input type="file" id="arq" accept=".json,application/json" hidden><div id="copia"></div></div>
  <div class="caixa"><h3>Aplicativo e planilha juntos</h3><p>O que você concluiu aqui vira X na planilha. O que você marcou na planilha entra aqui. Páginas lidas e observações não mudam.</p><ol><li>Salve e feche a planilha.</li><li>Toque no botão e escolha o arquivo.</li><li>Guarde a planilha que baixar no lugar da antiga.</li></ol><div class="row"><button class="main" data-a="planilha">Juntar com a minha planilha</button><button data-a="modelo">Não tenho a planilha: baixar uma preenchida</button></div><input type="file" id="xls" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden><p id="xlsmsg" role="status" style="margin:12px 0 0">${esc(xlsMsg)}</p></div>
  <div class="caixa"><h3>Celular e computador juntos</h3>${sinc?`<p>Ligado. O progresso passa pela sua conta do GitHub.</p><p id="sincmsg" class="soft">${esc(sincMsg||'Sincronizando…')}</p><div class="row"><button data-a="sincja">Sincronizar agora</button><button class="link" data-a="desligar">Desligar neste aparelho</button></div>`
  :`<p>Faça uma vez em cada aparelho, já no site do GitHub (na prévia do Claude não funciona).</p><ol><li><a href="https://github.com/settings/tokens/new?scopes=gist&amp;description=Meus%20estudos" target="_blank" rel="noopener">Crie uma chave no GitHub</a>. Em “Expiration”, escolha uma data depois de 22/06/2027. Deixe marcada só a opção <b>gist</b>.</li><li>Copie a chave e cole aqui embaixo.</li></ol><label for="tk">Chave do GitHub</label><input id="tk" type="password" autocomplete="off" placeholder="ghp_…"><p id="sincmsg" class="verm" style="margin:10px 0">${esc(sincMsg)}</p><button data-a="ligar">Ligar</button><p class="soft sm" style="margin-top:12px">A chave fica só neste navegador. Não use em computador de outras pessoas nem mande a chave para ninguém. O arquivo do progresso não aparece no seu perfil, mas quem tiver o endereço dele consegue ler: não escreva senhas em “Onde parei”.</p>`}</div></div>`}

/* ---------- cronômetro ---------- */
let T=ler(CHAVE+'-crono',null),som=null;
const resta=()=>T?(T.fim?Math.max(0,Math.round((T.fim-Date.now())/1000)):T.r):0,mmss=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
function pintaCrono(){for(const e of document.querySelectorAll('[data-crono]')){const id=+e.dataset.crono,meu=T?.id===id;e.textContent=mmss(meu?resta():SES[id-1].min*60);
  $(`[data-cb="${id}"]`).textContent=meu?(T.fim?'Pausar':T.r?'Continuar':'Recomeçar'):'Começar'}}
function bip(){try{for(const t of[0,.35,.7]){const o=som.createOscillator(),g=som.createGain();o.frequency.value=780;g.gain.value=.2;o.connect(g).connect(som.destination);o.start(som.currentTime+t);o.stop(som.currentTime+t+.2)}}catch{}}
let mexeu=Date.now(),cont=0;for(const e of['pointerdown','keydown'])addEventListener(e,()=>mexeu=Date.now(),true);
function gravaTempo(){if(!cont)return;const k=hoje()+'_'+ap;const n=cont;cont=0;por('dia',k,{s:(st.dia[k]?.s||0)+n})}
let ultimo=hoje();
setInterval(()=>{
  if(T?.fim){if(!resta()){T={id:T.id,fim:null,r:0};guardar(CHAVE+'-crono',T);bip();avisar('Tempo! Marque “Concluí” e anote onde parou.')}pintaCrono()}
  if(R&&R.fila.length&&rota()==='cartoes'&&!document.hidden&&Date.now()-mexeu<6e4&&usados()+cont<LIMITE){if(++cont>=5){gravaTempo();const e=$('#resta');if(e)e.textContent=Math.max(0,Math.ceil((LIMITE-usados())/60))}}
  if(hoje()!==ultimo){ultimo=hoje();D=null;mostraPend=false;redesenhar()}
},1000);
addEventListener('pagehide',gravaTempo);

/* ---------- planilha ---------- */
let xlsMsg='';
function juntarPlanilha(buf,nome){
  const m=[],r=PLANILHA.juntar(new Uint8Array(buf),{existe:id=>typeof id==='string'?!!exDe(id.slice(1)):!!SES[id-1],ler:id=>st.ses[id]||{},
    marcar:id=>m.push([id,{k:1,t:typeof id==='string'?id.slice(1):SES[id-1].data}]),anotar:(id,o)=>m.push([id,{o}])});
  for(const[id,v]of m)por('ses',id,v);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([r.arquivo],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4);
  xlsMsg='Pronto. '+(r.daqui||r.dela?`${plural(r.daqui,'mudança foi','mudanças foram')} para a planilha e ${plural(r.dela,'veio','vieram')} para o aplicativo.`:'Os dois já estavam iguais.')+' A planilha atualizada foi baixada.'+(r.total?'':' Esta é uma versão antiga, sem a aba CRONOGRAMA TOTAL.');desenhar();$('#xlsmsg')?.scrollIntoView({block:'center'})}

/* ---------- toques ---------- */
const ir=r=>{if(rota()===r)desenhar(1);else location.hash=r};
const acoes={
  abrir(id,b){abertos[id]=b.getAttribute('aria-expanded')!=='true';desenhar()},
  dia(id){D=id&&id!==hoje()?id:null;lista=false;abertos={};mostraPend=false;desenhar(1)},
  lista(){lista=!lista;desenhar(1)},total(){lista=lista==='total'?false:'total';desenhar(1)},ircartoes(){ir('cartoes')},
  exfeito(d){const k=exOk(d)?0:1;por('ses','x'+d,{k,t:k?hoje():''});abertos={};desenhar();avisar(k?'Parte do aplicativo concluída.':'Reaberto.')},
  planilha(){$('#xls').click()},
  async modelo(){try{const r=await fetch('10-planilha-modelo.xlsx');if(!r.ok)throw 0;juntarPlanilha(await r.arrayBuffer(),'CRONOGRAMA_BB_e_ALEPE.xlsx')}catch{avisar('Não consegui baixar a planilha. Confira a internet e tente de novo.')}},pend(){mostraPend=true;desenhar()},
  feito(id){const s=SES[id-1],k=feita(s)?0:1;por('ses',id,{k,t:k?hoje():''});if(k&&T?.id===+id){T=null;guardar(CHAVE+'-crono',T)}abertos={};if(k&&s.data<hoje())mostraPend=false;desenhar();avisar(k?'Sessão concluída.':'Sessão reaberta.')},
  crono(id){id=+id;try{som??=new(window.AudioContext||window.webkitAudioContext)();som.resume()}catch{}
    if(T?.id===id&&T.fim)T={id,fim:null,r:resta()};else{const r=T?.id===id&&T.r?T.r:SES[id-1].min*60;T={id,fim:Date.now()+r*1000,r}}guardar(CHAVE+'-crono',T);pintaCrono()},
  rev(){R={fila:filaGeral().todos,n:0,vira:false};desenhar(1)},
  revt(id){const f=filaTopico(TOP[id]);if(usados()>=LIMITE)return avisar('Você já completou os 15 minutos de hoje.');if(!f.length)return avisar('Este tópico está em dia. O app avisa quando voltar.');R={fila:f,n:0,vira:false};desenhar(1)},
  virar(){R.vira=true;desenhar();$('.notas button').focus({preventScroll:true})},
  nota(g){g=+g;const k=R.fila.shift();gravaTempo();por('car',k,proximo(st.car[k],g));if(g===0)R.fila.splice(Math.min(4,R.fila.length),0,k);R.n++;R.vira=false;desenhar(1)},
  fimrev(){gravaTempo();R=null;desenhar(1)},
  mapa(id){M={id,ab:new Set,ver:new Set,teste:false};ir('mapas')},fimmapa(){M=null;desenhar(1)},
  ramo(i){const teste=M.teste&&!M.ver.has(i);if(teste){M.ver.add(i);M.ab.add(+i)}else M.ab.has(+i)?M.ab.delete(+i):M.ab.add(+i);desenhar();$(`[data-a=ramo][data-id="${i}"]`).focus({preventScroll:true})},
  item(k){M.ver.add(k);desenhar()},
  testar(){M.teste=!M.teste;M.ab=new Set;M.ver=new Set;desenhar()},
  todos(){const n=TOP[M.id].mapa.length;M.ab=M.ab.size===n?new Set:new Set([...Array(n).keys()]);desenhar()},
  qt(id){const t=TOP[id];abrirQ(t.materia,mistura(t.questoes.map(q=>q.id)));ir('questoes')},
  erros(){abrirQ('Caderno de erros',mistura(erros()).slice(0,20));desenhar(1)},
  mist(w){const l=CON.filter(t=>t.sem<=+w),p=f=>mistura(l.filter(f).flatMap(t=>t.questoes.map(q=>q.id)));
    abrirQ('Questões misturadas',mistura([...p(t=>t.conc.includes('BB')).slice(0,10),...p(t=>t.conc==='ALEPE').slice(0,5)]));ir('questoes')},
  resp(n){if(Q.r!==null)return;n=+n;Q.r=n;const k=Q.ids[Q.i],v=st.que[k]||{},ok=n===0;if(ok)Q.certas++;
    por('que',k,{a:(v.a||0)+1,c:(v.c||0)+(ok?1:0),er:ok?0:1});
    if(!ok){const c=st.car['e_'+k];por('car','e_'+k,{i:0,e:c?.e||2.3,n:c?.n||0,x:c?.x||0,s:c?.s||hoje(),d:mais(hoje(),1)})}
    desenhar();$('#res').focus({preventScroll:true});$('#res').scrollIntoView({block:'center'})},
  prox(){Q.i++;Q.r=null;desenhar(1)},fimq(){Q=null;desenhar(1)},
  async backup(){gravaTempo();const tx=JSON.stringify(st),nome='backup-estudos-'+hoje()+'.json';
    try{if(window.claude?.use){const d=await window.claude.use('downloads');if(!d)throw 0;await d.save({filename:nome,data:tx})}
      else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([tx],{type:'application/json'}));a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}avisar('Backup pronto. Guarde o arquivo em lugar seguro.')}
    catch{const c=$('#copia');if(c){c.innerHTML='<label for="bk">Copie este texto e guarde</label><textarea id="bk" rows="4" readonly></textarea>';$('#bk').value=tx;$('#bk').select()}}},
  restaurar(){$('#arq').click()},
  ligar(){const v=$('#tk').value.trim();if(!v)return avisar('Cole a chave primeiro.');sinc={token:v,gist:null};guardar(CHAVE+'-sinc',sinc);sincMsg='';desenhar();sincronizar()},
  sincja(){$('#sincmsg').textContent='Sincronizando…';sincronizar()},
  desligar(){sinc=null;sincMsg='';try{localStorage.removeItem(CHAVE+'-sinc')}catch{}desenhar();avisar('Desligado. O progresso continua neste aparelho.')}};
app.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)acoes[b.dataset.a](b.dataset.id,b)});
let tO;app.addEventListener('input',e=>{const i=e.target,s=i.dataset.onde,q=i.dataset.pq;if(!s&&!q)return;clearTimeout(tO);const g=()=>s?por('ses',s,{o:i.value}):por('que',q,{w:i.value});i.onblur=()=>{clearTimeout(tO);g();i.onblur=null};tO=setTimeout(g,400)});
app.addEventListener('change',async e=>{const f=e.target.id==='xls'&&e.target.files[0];if(!f)return;e.target.value='';
  try{juntarPlanilha(await f.arrayBuffer(),f.name)}catch{xlsMsg='Não reconheci este arquivo. Escolha a planilha do cronograma, em .xlsx, com a aba CRONOGRAMA. Nada foi mudado.';desenhar()}});
app.addEventListener('change',async e=>{if(e.target.id!=='arq'||!e.target.files[0])return;
  try{const o=JSON.parse(await e.target.files[0].text());if(!o.ses||!o.car)throw 0;const n=juntar(o);guardar(CHAVE,st);mudou=true;agendar();desenhar();avisar(n?'Backup restaurado.':'O backup já estava todo aqui.')}catch{avisar('Este arquivo não é um backup do aplicativo.')}});
addEventListener('hashchange',()=>{gravaTempo();if(rota()==='hoje')lista=false;desenhar(1)});
document.getElementById('nav').addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;const r=a.hash.slice(1);if(r===rota()){e.preventDefault();if(r==='hoje'){D=null;lista=false}if(r==='cartoes')R=null;if(r==='mapas')M=null;if(r==='questoes')Q=null;desenhar(1)}});
desenhar();if(sinc)sincronizar();
if('serviceWorker'in navigator&&!window.claude&&location.protocol==='https:')navigator.serviceWorker.register('06-sem-internet.js').catch(()=>{});
}
