/* Núcleo del tablero Pra2media: estado, base compartida, reglas del juego, automatizaciones, fórmulas y efectos. */
(()=>{
const P=window.P2={};
const H=36e5,D=864e5;P.H=H;P.D=D;
P.STATES=[{k:'todo',n:'Por hacer',c:'#3b3536',ink:'#f4efe9'},{k:'doing',n:'Trabajando',c:'#ff6b00',ink:'#140a05'},{k:'review',n:'En revisión',c:'#ffa04d',ink:'#140a05'},{k:'changes',n:'Cambios',c:'#F61919',ink:'#fff'},{k:'client',n:'Esperando cliente',c:'#b9a594',ink:'#140a05'},{k:'approved',n:'Listo',c:'#ffead6',ink:'#140a05'},{k:'hold',n:'Detenido',c:'#7a5560',ink:'#fff'},{k:'none',n:'Sin estado',c:'#55504f',ink:'#f4efe9'}];
P.ST=Object.fromEntries(P.STATES.map(s=>[s.k,s]));
/* Los únicos estados que una persona elige a mano, en este orden. Los demás los pone el flujo (pedir cambios, esperar al cliente…) */
P.PICK=['approved','doing','review'];
P.PRIOS=[{k:'Alta',c:'#F61919',ink:'#fff'},{k:'Media',c:'#ff8f4d',ink:'#140a05'},{k:'Baja',c:'#4d4647',ink:'#f4efe9'}];
P.PR=Object.fromEntries(P.PRIOS.map(p=>[p.k,p]));
/* paletas de día y de noche */
const NIGHT={todo:['#3b3536','#f4efe9'],approved:['#ffead6','#140a05'],Baja:['#4d4647','#f4efe9'],ACOL:{'Comercial':'#d2bea6','Creativos':'#93a7b2','Digital':'#a5b8a3','AI Lab':'#b3a6c9'},PAL:['#c4b5c9','#b9ad98','#9fb0bd','#c8a99a','#a9b5a4','#bdbdbd'],GCOL:['#6e6a67','#6e6a67','#6e6a67','#6e6a67','#6e6a67','#6e6a67'],WARN:['#ff6b6b','#ffb27a']};
const DAY={todo:['#4a4446','#ffffff'],approved:['#ffd9bd','#140a05'],Baja:['#e4dfdd','#3a3536'],ACOL:{'Comercial':'#9c8366','Creativos':'#5f7784','Digital':'#6d8569','AI Lab':'#7a6a94'},PAL:['#86708d','#8a7c63','#61788a','#94705f','#6e7f68','#7a7a7a'],GCOL:['#c9c6c3','#c9c6c3','#c9c6c3','#c9c6c3','#c9c6c3','#c9c6c3'],WARN:['#e0151a','#e07a1f']};
P.isDay=()=>document.documentElement.dataset.mode==='day';
P.applyMode=()=>{const m=P.isDay()?DAY:NIGHT;[P.ST.todo.c,P.ST.todo.ink]=m.todo;[P.ST.approved.c,P.ST.approved.ink]=m.approved;[P.PR.Baja.c,P.PR.Baja.ink]=m.Baja;P.ACOLS=m.ACOL;P.PALS=m.PAL;P.GCOL=m.GCOL;P.WARN=m.WARN};
P.TIPOS=[{k:'Estrategia',c:'#6c5ce7'},{k:'Contenido',c:'#00a3a3'},{k:'Diseño',c:'#e84393'},{k:'Video',c:'#d35400'},{k:'Pauta',c:'#2d8cff'},{k:'Reporte',c:'#5a7d2a'},{k:'Propuesta',c:'#b8860b'},{k:'Reunión',c:'#7f8c8d'}];
P.tipoCol=k=>(P.TIPOS.find(x=>x.k===k)||{c:'#6b6f73'}).c;
/* Etiquetas editables (como en monday): nombre y color de Estado, Tipo y Prioridad, compartidos por todo el equipo.
   Las tareas guardan el id de la etiqueta, así renombrar no rompe nada. */
const inkOf=hex=>{const m=/^#?([0-9a-f]{6})$/i.exec(hex||'');if(!m)return '#fff';const n=parseInt(m[1],16),r=n>>16,g=n>>8&255,b=n&255;return (r*299+g*587+b*114)/1000>150?'#140a05':'#fff'};
P.inkOf=inkOf;
const ST0=P.STATES.map(s=>({...s})),PR0=P.PRIOS.map(p=>({...p}));
P.TIPO_DEF=[{k:'Ocasional',c:'#3f9b6b'},{k:'Recurrente',c:'#2f6fdb'}];
P.applyLabels=()=>{const L=(P.S.boards.config||{}).labels||{};
  const st=L.st||{};P.STATES.forEach((s,i)=>{const o=st[s.k]||{},d=ST0[i];s.n=o.n&&o.n!=='Sin nombre'?o.n:d.n;s.c=o.c||d.c;s.ink=o.c?inkOf(o.c):d.ink});
  const pr=L.prio||PR0.map(p=>({k:p.k,n:p.k,c:p.c}));P.PRIOS=pr.map(p=>({k:p.k,n:p.n||p.k,c:p.c,ink:inkOf(p.c)}));P.PR=Object.fromEntries(P.PRIOS.map(p=>[p.k,p]));
  const tp=L.tipo||P.TIPO_DEF.map(t=>({k:t.k,n:t.k,c:t.c}));P.TIPOS=tp.map(t=>({k:t.k,n:t.n||t.k,c:t.c,ink:inkOf(t.c)}));P.TP=Object.fromEntries(P.TIPOS.map(t=>[t.k,t]))};
P.prioN=k=>P.PR[k]?.n||k||'';P.tipoN=k=>P.TP?.[k]?.n||k||'';
P.TP=Object.fromEntries(P.TIPO_DEF.map(t=>[t.k,{...t,n:t.k,ink:'#fff'}]));P.TIPOS=P.TIPO_DEF.map(t=>({...t,n:t.k,ink:'#fff'}));
/* Semanas de lunes a domingo, para agrupar como en monday */
P.weekStart=d=>{const x=P.pd(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return P.ymd(x)};
P.SIZE={S:1,M:3,L:5};
/* Puntos: las cantidades las fija el sistema; nadie las elige ni las escribe. */
P.PTS={ok:3,antes:1,limpia:1,rev:1,ayuda:2,equipo:5};P.LEN={S:1,M:3,L:6};P.EST={S:3,M:8,L:20};
P.applyMode();
P.areaCol=a=>P.ACOLS[a]||P.PALS.at([...(a||'x')].reduce((s,c)=>s+c.charCodeAt(0),0)%P.PALS.length);
P.esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
P.$=s=>document.querySelector(s);P.$$=s=>[...document.querySelectorAll(s)];
P.uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-5);
P.ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
P.today=()=>P.ymd(new Date());
P.pd=s=>{const [y,m,d]=(s||P.today()).split('-').map(Number);return new Date(y,m-1,d)};
P.addD=(s,n)=>{const d=P.pd(s);d.setDate(d.getDate()+n);return P.ymd(d)};
P.diffD=(a,b)=>Math.round((P.pd(b)-P.pd(a))/D);
/* Horas hábiles (lunes a viernes) entre dos momentos. Antes recorría día por día en cada llamada (cientos de veces por repintado);
   ahora guarda el acumulado de cada medianoche local y solo resta. Da exactamente el mismo resultado. */
const bizLento=(a,b)=>{let t=a,s=0;while(t<b){const d=new Date(t);const nx=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();const e=Math.min(nx,b);const w=d.getDay();if(w>0&&w<6)s+=e-t;t=e}return s/H};
let BZ0=null,BZM=[],BZC=[];
const bizEn=t=>{const d=new Date(t),m=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();if(BZ0===null||m<BZ0){BZ0=m;BZM=[m];BZC=[0]}
  const i=Math.round((m-BZ0)/864e5);if(i>60000)return NaN;
  while(BZM.length<=i){const k=BZM.length-1,x=new Date(BZM[k]),nx=new Date(x.getFullYear(),x.getMonth(),x.getDate()+1).getTime(),w=x.getDay();BZM.push(nx);BZC.push(BZC[k]+(w>0&&w<6?nx-BZM[k]:0))}
  if(BZM[i]!==m)return NaN;const w=d.getDay();return BZC[i]+(w>0&&w<6?t-m:0)};
P.bizH=(a,b)=>{if(!(a<b))return 0;if(!Number.isFinite(a)||!Number.isFinite(b))return bizLento(a,b);const x=bizEn(a),y=bizEn(b),r=(y-x)/H;return Number.isNaN(r)?bizLento(a,b):r};P.bizLento=bizLento;
P.fmtDur=ms=>{const m=Math.floor(ms/6e4);const h=Math.floor(m/60);return h+':'+String(m%60).padStart(2,'0')};
P.fmtDate=s=>s?P.pd(s).toLocaleDateString('es',{day:'numeric',month:'short'}):'';
P.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLS=['team','cards','events','updates','acts','autos','boards','notes','clients','checkins'];
P.S=Object.fromEntries(COLS.map(c=>[c,{}]));
P.db=null;P.live=false;P.me='';P.sound=true;
try{P.me=localStorage.getItem('p2m-me')||'';P.sound=localStorage.getItem('p2m-snd')==='1'}catch(e){}

/* ---------- tableros y departamentos ----------
   Los tableros son de todos. El departamento es un dato de cada persona (Creativos, Digital…), no un apartado.
   P.TAB es el nombre interno con el que se guardan las tareas de los tableros.
   Las tareas del antiguo apartado Digital van en el mismo pool: se guardan con dept «Digital» y no tienen elemento en Planificación General PM.
   Lo que se ponga en P.OCULTOS sigue guardado, pero no se muestra. */
P.TAB='Creativos';P.TAREAS='semana';P.OCULTO='b8319815708';   // el tablero de planificación guarda las tareas, pero no se muestra: se trabajan en la Semana
P.OCULTOS=[];
P.oculto=a=>P.OCULTOS.includes(a);
const quitarOcultos=()=>{for(const id in P.S.cards)if(P.oculto(P.S.cards[id].dept))delete P.S.cards[id]};
/* Departamento de una tarea: el de su responsable; si no tiene, el que se le puso o el del apartado de donde viene. */
P.areaOf=c=>P.mem(c.owner)?.area||(c.owner?'':c.area||(c.dept&&c.dept!==P.TAB?c.dept:''));

/* ---------- normalización de tareas antiguas ---------- */
P.norm=c=>{const n={...c};
  if(n.st==='done')n.st='approved';n.size=n.size||'M';n.dept=n.dept||P.S.team[n.owner]?.area||'';n.prio=n.prio||'';
  /* Una tarea puede no tener fecha: queda sin fecha, no se le inventa una. */
  if(!n.due){n.due='';n.start=''}else if(!n.start)n.start=P.addD(n.due,-P.LEN[n.size]);
  n.co=Array.isArray(n.co)?n.co.filter(x=>x&&x!==n.owner):[];
  n.est=P.EST[n.size];n.rounds=+n.rounds||(n.chg?1:0);n.brief=n.brief||{};
  n.time=n.time||{ms:0};n.deps=Array.isArray(n.deps)?n.deps:[];n.fired=n.fired||{};return n};
P.cards=()=>Object.values(P.S.cards);
/* Personas de una tarea: responsable principal (owner) y las demás (co). */
P.people=c=>[c.owner,...(c.co||[])].filter(Boolean);
P.isOf=(c,id)=>!!id&&(c.owner===id||(c.co||[]).includes(id));
P.names=c=>P.people(c).map(P.nm).join(', ');
P.avs=(c,cls='')=>{const l=P.people(c);return l.length<2?P.av(c.owner,cls):`<span class="stack">${l.slice(0,3).map(id=>P.av(id,cls)).join('')}${l.length>3?`<span class="av ${cls} more">+${l.length-3}</span>`:''}</span>`};
P.byDue=(a,b)=>(a.due||'9').localeCompare(b.due||'9');
P.dueL=c=>{if(!c.due)return '';const y=c.due.slice(0,4);return P.fmtDate(c.due)+(y!==P.today().slice(0,4)?' '+y:'')+(c.hr?' · '+c.hr:'')};
/* Grupos fijos (traídos de monday): reúnen tareas por grupo y no por fecha. */
P.fixed=()=>{const f=(P.S.boards.config||{}).fixed;return Array.isArray(f)?f:[]};
/* Pasar a la semana siguiente: sale del grupo fijo y, si no tenía fecha, toma la del viernes próximo. */
P.nextWk=c=>{if(!c.due){const d=P.groupDue('next');return {due:d,start:d,grp:''}}return {due:P.addD(c.due<P.weekStart(P.today())?P.today():c.due,7),start:P.addD(c.start,7),grp:''}};

/* ---------- clientes ---------- */
P.CLI=[{k:'rojo',n:'En riesgo',c:'#F61919'},{k:'amarillo',n:'Atención',c:'#f5b800'},{k:'verde',n:'Al día',c:'#2fbf71'},{k:'',n:'Sin estado',c:'#6b6f73'}];
P.CHANNELS=['Meta','TikTok','Google Ads','LinkedIn','YouTube','SEO','Web','Email'];
const normC=c=>({st:'',lead:[],kam:'',lc:'',cm:'',ficha:null,looker:null,ch:[],...c,lead:Array.isArray(c.lead)?c.lead:[],ch:Array.isArray(c.ch)?c.ch:[]});
P.clientList=()=>{const recs=Object.values(P.S.clients).map(normC);const names=new Set(recs.map(c=>c.name.toLowerCase()));
  const extra=[...new Set(P.cards().map(c=>(c.client||'').trim()).filter(Boolean))].filter(n=>!names.has(n.toLowerCase())).map(n=>normC({id:'name:'+n,name:n,derived:true}));
  return [...recs,...extra]};
P.clientById=id=>{if(id.startsWith('name:'))return P.clientList().find(c=>c.id===id);const c=P.S.clients[id];return c?normC(c):null};
P.clientTasks=name=>P.cards().filter(c=>(c.client||'').trim().toLowerCase()===String(name).trim().toLowerCase());
P.saveClient=(cl,patch)=>{const base={...cl};if(base.derived){base.id=P.uid();delete base.derived}const n={...base,...patch};P.put('clients',n);return n};

/* ---------- personas y departamentos ---------- */
P.mem=id=>P.S.team[id];
P.nm=id=>P.mem(id)?.name||'Alguien';
P.first=id=>P.nm(id).split(' ')[0];
P.ini=id=>P.nm(id).split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
P.av=(id,cls='')=>id?(()=>{const f=P.focusOf(id);return `<span class="av ${cls}${f?' infocus':''}"${window.Fotos?Fotos.attr(id,P.mem(id)):''} title=""${P.esc(P.nm(id))}${f?' · En foco hasta las '+P.hm(f.until):''}" style="--a:${P.areaCol(P.mem(id)?.area)}">${P.esc(P.ini(id))}</span>`})():`<span class="av empty ${cls}" title="Sin asignar"></span>`;
const DORDER=['Creativos','Digital','AI Lab'];P.DEPTS0=DORDER;
P.areaN=a=>a||'Sin departamento';
/* ---------- foco ---------- */
P.focusOf=id=>{const f=P.mem(id)?.focus;return f&&f.until>Date.now()?f:null};
P.hm=ts=>new Date(ts).toLocaleTimeString('es-EC',{hour:'numeric',minute:'2-digit'});
/* Checklist antes de revisión: por departamento; el jefe la ajusta. */
P.CHECK_DEF={Creativos:['Ortografía y textos revisados','Medidas y formatos correctos para cada red','Logo, colores y tipografías de la marca','Legales y condiciones incluidos','Archivos fuente guardados en la carpeta del cliente'],Digital:['Enlaces y UTM probados','Segmentación y público revisados','Presupuesto y fechas correctos','Copys revisados','Píxel y conversiones funcionando'],Comercial:['Montos y condiciones revisados','Datos del cliente correctos','Alcance y entregables claros','Fechas comprometidas realistas','Ortografía y formato revisados']};
P.checklist=a=>{const b=P.S.boards[a];return Array.isArray(b?.checklist)?b.checklist:(P.CHECK_DEF[a]||[])};
P.depts=()=>[...new Set(Object.values(P.S.team).map(m=>m.area).filter(Boolean))].sort((x,y)=>{const i=DORDER.indexOf(x),j=DORDER.indexOf(y);return (i<0?99:i)-(j<0?99:j)||x.localeCompare(y)});
/* Marca y tarea de una tarjeta, iguales en la Semana, el Resumen y Mi día. La marca es el cliente de la tarea;
   si no lo tiene y el nombre empieza por «MARCA - …» o «Marca_…», se toma de ahí. Solo cambia lo que se muestra: el nombre guardado no se toca. */
P.partes=c=>{const ll=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase(),t=String(c.t||'').trim(),cl=String(c.client||'').trim();
  const m=t.match(/^(.{2,24}?)\s*(?:\s[-–—]\s|:\s|_)\s*(\S.*)$/),pre=m&&m[1].trim().split(/\s+/).length<=3&&!(m[0].includes('_')&&/\s/.test(m[1]))?m:null;
  if(cl)return{marca:cl,tarea:pre&&ll(pre[1])===ll(cl)?pre[2]:t};
  return pre?{marca:pre[1].trim(),tarea:pre[2]}:{marca:'',tarea:t}};
P.slug=a=>String(a).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'tablero';
P.boss=a=>Object.values(P.S.team).find(m=>m.area===a&&m.role==='jefe');
P.members=a=>Object.values(P.S.team).filter(m=>!a||m.area===a).sort((x,y)=>x.name.localeCompare(y.name));
P.handOf=c=>{
  if(c.st==='todo'){const j=P.boss(P.areaOf(c));return j?j.name:'jefe de área'}
  if(c.st==='review')return c.rev?P.nm(c.rev):'sin aprobador';
  if(c.st==='client'){const k=P.kamOf(c);return k?P.nm(k)+' (KAM)':'el KAM del cliente'}
  if(c.st==='done')return '';
  return c.owner?P.nm(c.owner):'sin responsable'};
P.board=a=>P.S.boards[a]||{id:a,formulas:[],cap:40};

/* ---------- tiempo ---------- */
P.tracked=c=>(c.time?.ms||0)+(c.time?.run?Date.now()-c.time.run.at:0);

/* ---------- fórmulas: tokens {Campo}, números, + - * / ( ) ---------- */
P.FIELDS={'Estimado':c=>+c.est||0,'Tiempo':c=>P.tracked(c)/H,'Tamaño':c=>P.SIZE[c.size]||0,'Días restantes':c=>c.due?P.diffD(P.today(),c.due):0,'Duración':c=>c.due?P.diffD(c.start,c.due)+1:0,'Prioridad':c=>({Alta:3,Media:2,Baja:1})[c.prio]||0,'Dependencias':c=>c.deps.length};
P.formula=(expr,c)=>{
  const toks=[];const s=String(expr);let i=0;
  while(i<s.length){const ch=s[i];
    if(/\s/.test(ch)){i++;continue}
    if('+-*/()'.includes(ch)){toks.push(ch);i++;continue}
    if(/[0-9.]/.test(ch)){let j=i;while(j<s.length&&/[0-9.]/.test(s[j]))j++;toks.push(parseFloat(s.slice(i,j)));i=j;continue}
    if(ch==='{'){const j=s.indexOf('}',i);if(j<0)throw Error('Falta }');const k=s.slice(i+1,j).trim();const f=P.FIELDS[k];if(!f)throw Error('Campo desconocido: '+k);toks.push(f(c));i=j+1;continue}
    throw Error('Carácter no válido: '+ch)}
  let p=0;
  const prim=()=>{const t=toks[p++];if(t==='('){const v=add();if(toks[p++]!==')')throw Error('Falta )');return v}if(t==='-')return -prim();if(typeof t==='number')return t;throw Error('Fórmula incompleta')};
  const mul=()=>{let v=prim();while(toks[p]==='*'||toks[p]==='/'){const o=toks[p++],r=prim();v=o==='*'?v*r:(r===0?NaN:v/r)}return v};
  const add=()=>{let v=mul();while(toks[p]==='+'||toks[p]==='-'){const o=toks[p++],r=mul();v=o==='+'?v+r:v-r}return v};
  const v=add();if(p<toks.length)throw Error('Sobra algo en la fórmula');return v};
P.fmtNum=v=>Number.isFinite(v)?(Math.round(v*10)/10).toLocaleString('es'):'—';

/* ---------- guardado ---------- */
let rq=null;P.onChange=()=>{};
const sched=()=>{if(!rq)rq=requestAnimationFrame(()=>{rq=null;P.onChange()})};
P.status=(on,t)=>{const d=P.$('#dot'),s=P.$('#stTxt');if(d)d.className='dot'+(on?' on':'');if(s){s.textContent=t;s.parentElement.classList.toggle('err',!on&&/No se|Sin conex/.test(t));s.parentElement.title=t}};
const report=e=>{console.warn(e);P.status(false,'No se pudo guardar el último cambio')};
P.put=(col,o)=>{P.S[col][o.id]=o;if(P.db){const {id,...rest}=o;P.db.doc(col+'/'+id).set(JSON.parse(JSON.stringify(rest))).catch(report)}sched()};
P.del=(col,id)=>{delete P.S[col][id];if(P.db)P.db.doc(col+'/'+id).delete().catch(report);sched()};
P.log=(c,txt)=>P.put('acts',{id:P.uid(),card:c.id,who:P.me||'',at:Date.now(),txt});
/* Aviso en la campana de una persona. El servidor lo manda también a su correo.
   «by» dice quién lo causó (no se le escribe a sí mismo); los avisos automáticos (vencimientos, recordatorios) no lo llevan. */
P.notify=(to,txt,c,o)=>{if(!to)return;P.put('notes',{id:P.uid(),to,txt:String(txt).slice(0,300),card:c?.id||'',at:Date.now(),read:false,...(o&&o.auto?{}:{by:P.me||''})})};
/* Menciones con @: avisa a cada persona nombrada en un texto, menos a quien escribe. «antes» es el texto anterior, para avisar solo de las nuevas. */
P.mn=h=>window.Menciones?Menciones.html(h):h;
P.mencionar=(texto,antes,donde,c,menos)=>{if(!window.Menciones)return[];const ids=Menciones.nuevas(antes||'',texto||'').filter(to=>to!==P.me&&P.mem(to)&&!(menos||[]).includes(to)),t=String(texto).replace(/\s+/g,' ').trim();
  ids.forEach(to=>P.notify(to,`${P.me?P.first(P.me):'Alguien'} te mencionó ${donde}: ${t.length>140?t.slice(0,139)+'…':t}`,c));return ids};
/* Un comentario avisa a quienes llevan la tarea y a quienes ya comentaron en ella, menos a quien escribe. A quien se menciona le llega el aviso de la mención. */
P.comment=(c,text)=>{const a=new Set([c.owner,...(c.co||[]),c.rev,...Object.values(P.S.updates).filter(u=>u.card===c.id).map(u=>u.who)]);
  const u=P.put('updates',{id:P.uid(),card:c.id,who:P.me||'',at:Date.now(),text}),t=String(text).replace(/\s+/g,' ').trim();
  const men=P.mencionar(text,'',`en «${c.t}»`,c);
  a.forEach(to=>{if(to&&to!==P.me&&P.mem(to)&&!men.includes(to))P.notify(to,`${P.me?P.first(P.me):'Alguien'} comentó en «${c.t}»: ${t.length>140?t.slice(0,139)+'…':t}`,c)});return u};

/* ---------- juego ---------- */
P.monthStart=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1).getTime()};
P.totals=()=>{const m=P.monthStart(),t={};for(const e of Object.values(P.S.events))if(e.at>=m)t[e.who]=(t[e.who]||0)+e.pts;return t};
P.WIP=3;P.CWAIT=72;
P.kamOf=c=>{const cl=P.clientList().find(x=>x.name.toLowerCase()===(c.client||'').trim().toLowerCase());return (cl&&P.mem(cl.kam)&&cl.kam)||''};
P.wipOf=id=>P.cards().filter(c=>c.owner===id&&c.st==='doing'&&!P.enPool(c)).length;
P.waitH=c=>c.st==='client'?P.bizH(c.since,Date.now()):0;
/* Bono de equipo: si el departamento entrega a tiempo el 80% (con al menos 3 entregas), cada integrante suma +5. */
P.teamBonus=a=>{const o=a&&P.onTime(c=>P.areaOf(c)===a);return o&&o.n>=3&&o.r>=.8?P.PTS.equipo:0};
P.score=id=>{const m=P.mem(id);return (P.totals()[id]||0)+(m&&m.role!=='jefe'?P.teamBonus(m.area):0)};
/* Puntos por ayudar: los da quien está en la tarea, a un compañero, una sola vez por persona y tarea. La cantidad es fija. */
P.helpId=(c,h)=>('ay-'+c.id+'-'+h).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,64);
P.canHelp=c=>!!c&&!!P.me&&P.isOf(c,P.me);
P.helped=(c,h)=>!!P.S.events[P.helpId(c,h)];
P.giveHelp=(c,h)=>{if(!P.canHelp(c)||!h||h===P.me||!P.mem(h)||P.helped(c,h))return null;const e={id:P.helpId(c,h),at:Date.now(),who:h,pts:P.PTS.ayuda,why:'Ayudó a '+P.first(P.me),card:c.t};P.put('events',e);return e};
P.stolenWeek=who=>Object.values(P.S.events).filter(e=>e.who===who&&e.at>Date.now()-7*24*H&&e.why.startsWith('Le robaron')).reduce((s,e)=>s+e.pts,0);
P.onTime=f=>{const m=P.monthStart();const cs=P.cards().filter(c=>c.scored&&c.okAt>=m&&f(c));return cs.length?{r:cs.filter(c=>c.ok).length/cs.length,n:cs.length}:null};
P.ranked=()=>{const t=P.totals();return Object.values(P.S.team).filter(m=>m.role!=='jefe').map(m=>{const bo=P.teamBonus(m.area);return {m,p:(t[m.id]||0)+bo,bo,ot:P.onTime(c=>c.owner===m.id)}}).sort((a,b)=>b.p-a.p||a.m.name.localeCompare(b.m.name))};
/* Venció hace más de P.VIEJA días y sigue abierta: casi siempre es trabajo hecho al que nadie marcó como listo.
   No es un atraso de hoy: sale de «Vencida» y de «Sin movimiento», y el resumen la lista aparte para cerrarla. */
P.VIEJA=30;
P.sinCerrar=(c,now=Date.now())=>!!c.due&&c.st!=='approved'&&c.st!=='done'&&!c.off&&c.due<P.ymd(new Date(now-P.VIEJA*864e5));
P.issue=(c,now=Date.now())=>{if(c.st==='approved'||c.st==='done'||c.off)return null;const idle=P.bizH(c.since,now),vieja=P.sinCerrar(c,now);
  if(c.st==='review'&&idle>24)return {s:4,why:`revisión atrasada ${Math.ceil((idle-24)/24)} día(s)`,who:c.rev?P.nm(c.rev):'sin aprobador'};
  if(c.blk)return {s:3,why:'bloqueada: '+(c.blkBy||'sin detalle'),who:P.handOf(c)};
  if(c.st==='client'&&idle>P.CWAIT)return {s:2.5,why:`${Math.floor(idle/24)} días hábiles sin respuesta`,who:P.handOf(c)};
  if(!vieja&&c.due&&c.due<P.today())return {s:2,why:c.st==='client'?'vencida, esperando al cliente':'vencida',who:P.handOf(c)};
  if(!vieja&&idle>=72&&!['client','hold','none'].includes(c.st))return {s:1,why:`quieta ${Math.floor(idle/24)} días hábiles`,who:P.handOf(c)};
  return null};

/* Cambia el estado de una tarea: puntos, registro, automatizaciones y efectos. */
P.setStatus=(c,to,pt,depth=0,opt={})=>{
  if(!c||c.st===to)return;
  if(depth===0&&to==='review'&&!opt.checked&&P.checklist(c.dept).length&&P.openCheck){P.openCheck(c,pt);return}
  const now=Date.now(),out=[],n={...c,st:to,since:now};if(opt.checked)n.check={at:now,by:P.me||''};
  const lead0=P.ranked()[0]?.m.id;
  const add=(who,pts,why)=>{if(who&&pts)out.push({id:P.uid(),at:now,who,pts,why,card:c.t})};
  if(c.st==='review'&&c.rev&&to!=='review'){const h=P.bizH(c.since,now);
    if(h<=24)add(c.rev,P.PTS.rev,'Revisó a tiempo')}
  if(to==='review')n.revd=true;
  if(to==='changes'){n.chg=true;n.rounds=(+c.rounds||0)+1;n.check=null}
  if(to==='approved'&&!c.scored){n.scored=true;n.okAt=now;n.ok=!c.due||P.today()<=c.due;
    /* Entrega a tiempo: puntos fijos. Bonos que calcula el sistema: entregar al menos un día antes de la fecha
       y pasar por revisión sin que pidan cambios (cuenta solo si la aprueba otra persona). */
    if(n.ok){add(c.owner,P.PTS.ok,'Entrega a tiempo');
      if(c.due&&P.today()<c.due)add(c.owner,P.PTS.antes,'Entregó antes de la fecha');
      if((c.revd||c.st==='review')&&!(+c.rounds)&&P.me&&P.me!==c.owner)add(c.owner,P.PTS.limpia,'Aprobada sin cambios')}}
  if(n.time?.run&&(to==='approved'||to==='done'||to==='client')){n.time={ms:P.tracked(c)}}
  P.put('cards',n);out.forEach(e=>P.put('events',e));
  P.log(n,'cambió el estado a '+P.ST[to].n);
  const volver=()=>{P.put('cards',c);out.forEach(e=>P.del('events',e.id))};
  if(depth===0){if(!(out.length&&P.ranked()[0]?.m.id!==lead0))P.fx(out,pt);
    const wip=to==='doing'&&c.owner&&P.cards().filter(x=>x.owner===c.owner&&x.st==='doing'&&x.id!==c.id&&!P.enPool(x)).length>=P.WIP;
    const lead1=out.length?P.ranked()[0]:null,top=lead1&&lead1.m.id!==lead0&&out.some(e=>e.who===lead1.m.id&&e.pts>0)?lead1.m:null;
    if(top){P.fx([],pt,true);setTimeout(()=>{P.fx(out.filter(e=>e.who===top.id),pt,true);P.toast(`${P.first(top.id)} pasó al primer lugar del mes`,volver)},20)}
    if(wip){P.toast(`${P.first(c.owner)} ya tiene ${P.WIP} tareas en curso. Mejor terminar una antes de empezar otra.`,()=>P.put('cards',c))}else if(!top)
    P.toast(out.length?out.map(e=>`${e.pts>0?'+':''}${e.pts} ${P.first(e.who)}`).join(' · '):`${c.t}: ${P.ST[to].n}`,volver);
    if(out.some(e=>e.pts<0))P.thud();else if(out.length)P.ding()}
  P.runAutos('status',n,{to},depth);
  if(to==='approved')P.cards().filter(x=>x.deps.includes(n.id)&&x.st!=='done'&&x.st!=='approved').forEach(x=>{if(x.deps.every(d=>{const y=P.S.cards[d];return !y||y.st==='approved'||y.st==='done'}))P.runAutos('depdone',x,{},depth)});
};
/* Edición general de una tarea con registro de actividad. */
/* En el pool y sin programar: no tiene fecha de entrega, sea cual sea su estado. Se decide al vuelo con la fecha, así que vale
   también para las tareas que ya existían. Para quien la tiene todavía no es una tarea oficial: se le muestra aparte. */
P.enPool=c=>!!c&&!c.due&&!c.req&&!c.off&&c.st!=='approved';
const asignada=n=>P.enPool(n)?`Tienes «${n.t}» en el pool, todavía sin fecha`:`Te asignaron «${n.t}»`;
P.edit=(c,patch,why)=>{const n={...c,...patch};P.put('cards',n);if(why)P.log(n,why);
  if(patch.brief&&(patch.brief.obj||'')!==((c.brief||{}).obj||''))P.mencionar(patch.brief.obj,(c.brief||{}).obj,`en la descripción de «${n.t}»`,n);
  (patch.co||[]).filter(x=>!P.isOf(c,x)&&x!==P.me).forEach(x=>P.notify(x,`Te sumaron a «${n.t}»`,n));
  if(patch.owner&&patch.owner!==c.owner&&!(c.co||[]).includes(patch.owner)){P.notify(patch.owner,asignada(n),n);P.runAutos('assigned',n,{})}
  /* A quien ya la tenía en el pool se le avisa cuando por fin tiene día, o si se lo quitan */
  else if(patch.due!==undefined&&!!patch.due!==!!c.due&&n.owner&&n.owner!==P.me)P.notify(n.owner,n.due?`«${n.t}» ya tiene fecha: ${P.fmtDate(n.due)}`:`«${n.t}» volvió al pool, sin fecha`,n);
  return n};
P.create=(data)=>{const now=Date.now();const n=P.norm({id:P.uid(),st:'todo',since:now,created:now,chg:false,scored:false,warn:false,blk:false,blkBy:'',client:'',rev:'',rounds:0,brief:{},...data});
  P.put('cards',n);P.log(n,'creó la tarea');if(n.owner&&n.owner!==P.me)P.notify(n.owner,asignada(n),n);if((n.brief||{}).obj)P.mencionar(n.brief.obj,'',`en la descripción de «${n.t}»`,n);P.runAutos('created',n,{});return n};

/* Fecha por defecto según el grupo de semana: el viernes de esa semana (o hoy, si ese viernes ya pasó). */
P.groupDue=g=>{const t=P.today(),w0=P.weekStart(t);const f=g==='next'?P.addD(w0,11):g==='later'?P.addD(w0,18):P.addD(w0,4);return P.diffD(t,f)<0?(g==='cur'||!g?P.addD(t,1):f):f};
/* Crear como en monday: el nombre y Enter. Las columnas quedan vacías; solo hereda lo que define el grupo donde la escribes. Pegar varias líneas crea varias. */
P.quickAdd=(raw,ctx)=>{const lines=String(raw||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,100);
  const fx=P.fixed().find(x=>x.k===ctx.g);
  return lines.map((t,i)=>{if(fx)return P.create({t,dept:fx.dept||ctx.dept,client:ctx.client||'',owner:ctx.owner||'',due:'',grp:fx.k,prio:'',tipo:'',pos:Date.now()+i});const due=ctx.due||P.groupDue(ctx.g);const d={t,dept:ctx.dept,client:ctx.client||'',owner:ctx.owner||'',due,start:P.diffD(P.today(),due)>=0?P.today():due,prio:ctx.prio||'',tipo:''};
    if(ctx.st&&ctx.st!=='approved')d.st=ctx.st;if(typeof ctx.pos==='number')d.pos=ctx.pos+i*.001;return P.create(d)})};
/* Orden de los elementos dentro de un grupo: el de creación, como en monday; «Nueva tarea» los pone arriba. */
P.posOf=c=>typeof c.pos==='number'?c.pos:(c.created||c.since||0);

/* Pedido a otro departamento: crea la tarea en el área que debe hacerla y la deja como dependencia de la tarea que la necesita. */
P.request=(from,{dept,what,due})=>{const boss=P.boss(dept),de=P.areaOf(from)||'El equipo';
  const n=P.create({t:what,client:from.client,dept:P.TAB,owner:boss?.id||'',due,size:'M',req:{from:from.id,by:P.me||from.owner||'',dept:P.areaOf(from),to:dept,at:Date.now()},
    brief:{obj:`Lo necesita ${de} para «${from.t}»`,ent:what,ref:'',fcli:''}});
  P.edit(P.S.cards[from.id],{deps:[...P.S.cards[from.id].deps,n.id]},`pidió a ${dept}: «${what}»`);
  P.members(dept).filter(m=>m.role==='jefe').forEach(j=>P.notify(j.id,`${de} le pide a ${dept}: «${what}» para el ${P.fmtDate(due)}`,n));return n};
P.requests=()=>P.cards().filter(c=>c.req&&c.st!=='approved');
P.reminder=c=>{const d=Math.floor(P.waitH(c)/24);return `Hola, ¿cómo están? Les escribo por «${c.t}», que les enviamos ${d<1?'hace poco':d===1?'hace 1 día hábil':'hace '+d+' días hábiles'} para su aprobación. ¿Nos ayudan con sus comentarios o el visto bueno? Con eso cumplimos la fecha acordada. ¡Gracias!`};

/* ---------- automatizaciones ---------- */
P.TRIG={status:'Cuando el estado cambie a',created:'Cuando se cree una tarea',assigned:'Cuando se asigne un responsable',duetoday:'Cuando llegue la fecha límite',overdue:'Cuando una tarea se venza sin entregarse',depdone:'Cuando se completen sus dependencias'};
P.ACT={notify:'notificar a',owner:'asignar como responsable a',rev:'asignar como aprobador a',prio:'cambiar la prioridad a',status:'cambiar el estado a',update:'publicar el comentario'};
P.WHO={'@owner':'el responsable','@rev':'el aprobador','@boss':'el jefe del departamento','@comercial':'el KAM del cliente'};
P.who=(w,c)=>w==='@owner'?c.owner:w==='@rev'?c.rev:w==='@boss'?P.boss(P.areaOf(c))?.id:w==='@comercial'?P.kamOf(c):w;
P.autoText=r=>{const t=r.trig,a=r.act;
  const tt=P.TRIG[t.t]+(t.t==='status'?` «${P.ST[t.to]?.n||t.to}»`:'');
  const wn=w=>P.WHO[w]||P.nm(w);
  const at=a.t==='notify'||a.t==='owner'||a.t==='rev'?`${P.ACT[a.t]} ${wn(a.who)}`.replace(/ a el /,' al '):a.t==='prio'?`${P.ACT.prio} ${a.v}`:a.t==='status'?`${P.ACT.status} «${P.ST[a.to]?.n||a.to}»`:`${P.ACT.update} «${a.text||''}»`;
  return [tt,at]};
P.runAutos=(type,c,ctx,depth=0)=>{
  if(depth>2)return;
  Object.values(P.S.autos).filter(r=>r.on&&r.trig.t===type&&(r.dept==='*'||r.dept===c.dept)&&(type!=='status'||r.trig.to===ctx.to)).forEach(r=>{
    let cur=P.S.cards[c.id]||c;const a=r.act;const [tt]=P.autoText(r);
    if(a.t==='notify')P.notify(P.who(a.who,cur),{status:`«${cur.t}» pasó a ${P.ST[ctx.to]?.n||''}`,created:`Nueva tarea: «${cur.t}»`,assigned:`«${cur.t}» tiene nuevo responsable: ${P.nm(cur.owner)}`,duetoday:`«${cur.t}» vence hoy`,overdue:`«${cur.t}» está vencida`,depdone:`Ya puedes avanzar con «${cur.t}»: sus dependencias están listas`}[type]||cur.t,cur,{auto:type==='duetoday'||type==='overdue'});
    else if(a.t==='owner'){const w=P.who(a.who,cur);if(w&&w!==cur.owner){cur=P.edit(cur,{owner:w},'automatización: asignó a '+P.nm(w))}}
    else if(a.t==='rev'){const w=P.who(a.who,cur);if(w&&w!==cur.rev)P.edit(cur,{rev:w},'automatización: aprobador '+P.nm(w))}
    else if(a.t==='prio'){if(cur.prio!==a.v)P.edit(cur,{prio:a.v},'automatización: prioridad '+a.v)}
    else if(a.t==='status')P.setStatus(cur,a.to,null,depth+1);
    else if(a.t==='update')P.put('updates',{id:P.uid(),card:cur.id,who:'',at:Date.now(),text:a.text||''});
    P.put('autos',{...r,runs:(r.runs||0)+1});
  })};
/* Disparadores por fecha: se revisan al abrir y cada minuto; cada regla corre una vez por tarea. */
P.sweep=()=>{const t=P.today();
  P.cards().forEach(c=>{if(c.st==='approved')return;
    if(c.st==='client'&&P.waitH(c)>P.CWAIT&&(c.fired||{}).cw!==c.since){const k=P.kamOf(c);P.put('cards',{...c,fired:{...(c.fired||{}),cw:c.since}});if(k)P.notify(k,`«${c.t}» lleva más de 3 días hábiles esperando al cliente. Envía un recordatorio.`,c,{auto:true});c=P.S.cards[c.id]}
    for(const [type,ok] of [['duetoday',c.due===t],['overdue',!!c.due&&c.due<t&&!c.off]]){if(!ok)continue;
      const rs=Object.values(P.S.autos).filter(r=>r.on&&r.trig.t===type&&(r.dept==='*'||r.dept===c.dept)&&!(c.fired||{})[r.id]);
      if(!rs.length)continue;const f={...(c.fired||{})};rs.forEach(r=>f[r.id]=1);P.put('cards',{...c,fired:f});P.runAutos(type,{...c,fired:f},{})}})};

/* ---------- efectos ---------- */
P.target=who=>{const el=document.querySelector(who===P.me?'#purse':`[data-pod="${CSS.escape(who)}"]`);if(!el)return null;const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight||!r.width)return null;return {x:r.left+r.width/2,y:r.top+r.height/2}};
P.fx=(list,pt,big)=>{const fxl=P.$('#fx');pt=pt||{x:innerWidth/2,y:innerHeight/2};
  list.forEach((e,i)=>setTimeout(()=>{
    P.pop((e.pts>0?'+':'')+e.pts+' '+P.first(e.who),pt,e.pts<0,i);
    if(P.reduce||e.pts<=0)return;
    const tg=P.target(e.who),n=big?18:Math.min(2+e.pts,6);
    for(let j=0;j<n;j++){const c=document.createElement('div');c.className='coin';fxl.appendChild(c);
      const ang=Math.random()*Math.PI*2,rad=50+Math.random()*80,bx=pt.x+Math.cos(ang)*rad-15,by=pt.y+Math.sin(ang)*rad-70-15,z=.6+Math.random()*.9;
      const end=tg?[{transform:`translate(${tg.x-15}px,${tg.y-15}px) scale(.5) rotateY(720deg)`,opacity:1}]:[{transform:`translate(${bx}px,${by-140}px) scale(.5) rotateY(540deg)`,opacity:0}];
      c.animate([{transform:`translate(${pt.x-15}px,${pt.y-15}px) scale(.3)`,opacity:1},{transform:`translate(${bx}px,${by}px) scale(${z}) rotateY(360deg)`,opacity:1,offset:.38},...end],{duration:1000+Math.random()*400,delay:j*30,easing:'cubic-bezier(.3,.7,.4,1)',fill:'both'}).onfinish=()=>c.remove()}
  },i*400))};
P.pop=(t,pt,neg,i)=>{const p=document.createElement('div');p.className='pop'+(neg?' m':'');p.textContent=t;P.$('#fx').appendChild(p);const x=pt.x-40,y=pt.y-30-i*6;
  if(P.reduce){p.style.transform=`translate(${x}px,${y}px)`;setTimeout(()=>p.remove(),1400);return}
  p.animate(neg?[{transform:`translate(${x}px,${y}px)`,opacity:1},{transform:`translate(${x-8}px,${y+4}px)`,offset:.15},{transform:`translate(${x+8}px,${y}px)`,offset:.3},{transform:`translate(${x}px,${y+44}px)`,opacity:0}]:[{transform:`translate(${x}px,${y}px) scale(.6)`,opacity:0},{transform:`translate(${x}px,${y-44}px) scale(1.15)`,opacity:1,offset:.25},{transform:`translate(${x}px,${y-120}px) scale(1)`,opacity:0}],{duration:1600,easing:'ease-out',fill:'forwards'}).onfinish=()=>p.remove()};
let actx=null;
const tone=(fs,type,dur)=>{if(!P.sound)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const t=actx.currentTime;fs.forEach((f,i)=>{const o=actx.createOscillator(),g=actx.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,t+i*.09);g.gain.exponentialRampToValueAtTime(.16,t+i*.09+.01);g.gain.exponentialRampToValueAtTime(.0001,t+i*.09+dur);o.connect(g).connect(actx.destination);o.start(t+i*.09);o.stop(t+i*.09+dur+.02)})}catch(e){}};
P.ding=()=>tone([988,1319,1760],'triangle',.24);P.thud=()=>tone([196,147],'sawtooth',.2);
let tt=null,undoFn=null;
P.toast=(t,u)=>{P.$('#toastT').textContent=t;undoFn=u;P.$('#toastU').hidden=!u;P.$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>P.$('#toast').classList.remove('on'),6500)};
P.undo=()=>{if(undoFn)undoFn();undoFn=null;P.$('#toast').classList.remove('on')};

/* ---------- arranque de datos ---------- */
P.demo=()=>{if(P.live)return;const s=window.p2mSample(Date.now());for(const k of COLS){P.S[k]={};(s[k]||[]).forEach(o=>P.S[k][o.id]=o)}
  for(const id in P.S.cards)P.S.cards[id]=P.norm(P.S.cards[id]);quitarOcultos();P.isDemo=true;P.status(false,'Modo de prueba: no se guarda');sched();P.sweep()};
P.start=async()=>{
  sched();
  if(!window.claude?.use){P.demo();return}
  const t=window.claude.espera?0:setTimeout(P.demo,10000);/* con servidor propio se espera a que la persona ingrese */
  try{P.db=await window.claude.use('db')}catch(e){P.db=null}
  if(!P.db){clearTimeout(t);P.demo();return}
  const got=new Set();let swept=false;
  for(const col of COLS){
    P.db.collection(col).onSnapshot(snap=>{const m={};snap.docs.forEach(x=>{const o={...x.data(),id:x.id};m[x.id]=o});P.S[col]=m;
      if(!snap.metadata?.fromCache)got.add(col);
      if(col==='cards'||col==='team')for(const id in P.S.cards)P.S.cards[id]=P.norm(P.S.cards[id]);
      /* Creativos: sus tareas salen del tablero de planificación (puente.js) */
      if(col==='cards')P.rawCards={...P.S.cards};if(col==='cards')quitarOcultos();if((col==='cards'||col==='team')&&P.bridge)P.bridge();
      if(COLS.every(k=>k==='checkins'||got.has(k))&&!P.live){clearTimeout(t);P.live=true;P.isDemo=false;P.status(true,'En vivo')}
      if(P.live&&!swept){swept=true;setTimeout(P.sweep,1500)}
      sched()},err=>{console.warn(err);P.status(false,'Sin conexión con los datos')});
  }
};
setInterval(()=>{if(P.live||P.isDemo)P.sweep()},60000);
})();
