/* Junta o progresso do aplicativo com a planilha .xlsx, nos dois sentidos.
   Só mexe em FEITO, ONDE PAREI e APLICATIVO FEITO. O resto da planilha fica como está. */
window.PLANILHA=(()=>{
'use strict';
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const Z=()=>window.fflate;
const tags=(n,t)=>[...n.getElementsByTagNameNS('*',t)];
const letras=r=>r.replace(/\d+/g,''),num=c=>[...c].reduce((a,x)=>a*26+x.charCodeAt(0)-64,0);
function juntar(bytes,ap){
  const zip=Z().unzipSync(bytes),ler=f=>{const d=new DOMParser().parseFromString(Z().strFromU8(zip[f]),'application/xml');if(d.getElementsByTagName('parsererror').length)throw new Error('xml');return d};
  const gravar=(f,d)=>{zip[f]=Z().strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+new XMLSerializer().serializeToString(d.documentElement))};
  if(!zip['xl/workbook.xml'])throw new Error('formato');
  const wb=ler('xl/workbook.xml'),rels=Object.fromEntries(tags(ler('xl/_rels/workbook.xml.rels'),'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
  const texto=n=>tags(n,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
  const ss=zip['xl/sharedStrings.xml']?tags(ler('xl/sharedStrings.xml'),'si').map(texto):[];
  const valor=c=>{if(!c)return'';const t=c.getAttribute('t');if(t==='inlineStr')return texto(c);const v=tags(c,'v')[0]?.textContent??'';return t==='s'?ss[+v]??'':v};
  const aba=(nome,chave,cols)=>{
    const s=tags(wb,'sheet').find(x=>x.getAttribute('name')===nome);if(!s)return null;
    const alvo=rels[s.getAttributeNS(REL,'id')],f=alvo[0]==='/'?alvo.slice(1):'xl/'+alvo,d=ler(f);
    const linhas=tags(d,'row').map(row=>({row,n:row.getAttribute('r'),c:Object.fromEntries(tags(row,'c').map(c=>[letras(c.getAttribute('r')),c]))}));
    let cab=null,ini=0;
    for(const[i,l]of linhas.slice(0,30).entries()){const m={};for(const[k,c]of Object.entries(l.c))m[valor(c).trim()]=k;if([chave,...cols].every(x=>m[x])){cab=m;ini=i+1;break}}
    if(!cab)return null;
    const por=(l,col,v)=>{const k=cab[col];let c=l.c[k];if(!c){if(!v)return;c=d.createElementNS(NS,'c');c.setAttribute('r',k+l.n);
        const dep=Object.keys(l.c).filter(x=>num(x)>num(k)).sort((a,b)=>num(a)-num(b))[0];l.row.insertBefore(c,dep?l.c[dep]:null);l.c[k]=c}
      while(c.firstChild)c.removeChild(c.firstChild);c.removeAttribute('t');
      if(v){c.setAttribute('t','inlineStr');const is=d.createElementNS(NS,'is'),t=d.createElementNS(NS,'t');t.setAttribute('xml:space','preserve');t.textContent=v;is.appendChild(t);c.appendChild(is)}};
    return{linhas:linhas.slice(ini),val:(l,col)=>valor(l.c[cab[col]]).trim(),por,fim:()=>gravar(f,d)}};
  let daqui=0,dela=0,achou=0;
  /* no X: vale o aplicativo se a sessão já foi marcada ou desmarcada nele; senão, vale a planilha */
  const marca=(a,l,col,id)=>{const e=ap.ler(id),x=a.val(l,col).toUpperCase()==='X';
    if(e.k===1){if(!x){a.por(l,col,'X');daqui++}}
    else if(x){if(e.k===0){a.por(l,col,'');daqui++}else{ap.marcar(id);dela++}}};
  const c=aba('CRONOGRAMA','ID',['FEITO','ONDE PAREI']);if(!c)throw new Error('aba');
  for(const l of c.linhas){const id=parseInt(c.val(l,'ID'),10);if(!ap.existe(id))continue;achou++;marca(c,l,'FEITO',id);
    const o=(ap.ler(id).o||'').trim(),p=c.val(l,'ONDE PAREI');
    if(o){if(o!==p){c.por(l,'ONDE PAREI',o);daqui++}}else if(p){ap.anotar(id,p);dela++}}
  if(!achou)throw new Error('aba');c.fim();
  const t=aba('CRONOGRAMA TOTAL','DATA',['APLICATIVO FEITO']);
  if(t){for(const l of t.linhas){const n=+t.val(l,'DATA');if(!(n>4e4))continue;const dia=new Date(Math.round((n-25569)*864e5)).toISOString().slice(0,10);if(ap.existe('x'+dia))marca(t,l,'APLICATIVO FEITO','x'+dia)}t.fim()}
  /* manda o Excel refazer as contas ao abrir */
  let k=tags(wb,'calcPr')[0];if(!k){k=wb.createElementNS(NS,'calcPr');const a=tags(wb,'definedNames')[0]||tags(wb,'sheets')[0];a.parentNode.insertBefore(k,a.nextSibling)}
  k.setAttribute('fullCalcOnLoad','1');gravar('xl/workbook.xml',wb);
  return{arquivo:Z().zipSync(zip),daqui,dela,total:!!t}}
return{juntar}})();
