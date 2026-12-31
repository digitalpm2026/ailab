/* Vistas del tablero: resumen general, tabla, kanban, calendario, Gantt, gráficos y carga de trabajo. */
(()=>{
const P=window.P2,{esc,$}=P;
P.V={board:'resumen',view:'table',q:'',person:'',groupBy:'client',hidden:[],zoom:34,crit:false,cal:''};
try{Object.assign(P.V,JSON.parse(localStorage.getItem('p2m-v')||'{}'))}catch(e){}
/* Anchos de columna ajustables: se guardan por persona en este navegador. */
P.colw=(()=>{try{return JSON.parse(localStorage.getItem('p2m-colw'))||{}}catch(e){return {}}})();
P.cw=(k,d)=>{const v=P.colw[k];return typeof v==='number'?v:d};
P.saveColw=()=>{try{localStorage.setItem('p2m-colw',JSON.stringify(P.colw))}catch(e){}};
const RS=(k)=>`<span class="colrs" data-ck="${k}" title="Arrastra para ajustar el ancho · doble clic para restablecer" aria-hidden="true"></span>`;
P.RS=RS;
P.saveV=()=>{try{const {board,view,groupBy,hidden,zoom,crit}=P.V;localStorage.setItem('p2m-v',JSON.stringify({board,view,groupBy,hidden,zoom,crit}))}catch(e){}};
P.views={};
const ICON={chat:'<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  play:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 2.5l9 5.5-9 5.5z" fill="currentColor"/></svg>',
  stop:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor"/></svg>',
  link:'<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M6.5 9.5l3-3M5 8l-1.5 1.5a2.1 2.1 0 003 3L8 11M11 8l1.5-1.5a2.1 2.1 0 00-3-3L8 5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  diamond:'<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 1.5l6.5 6.5L8 14.5 1.5 8z" fill="currentColor"/></svg>'};
P.ICON=ICON;

/* Tareas del tablero actual con búsqueda y filtro de persona. */
P.boardCards=dept=>{const q=P.V.q.trim().toLowerCase();return P.cards().filter(c=>(!dept||c.dept===dept)&&(!P.V.person||P.isOf(c,P.V.person)||c.rev===P.V.person)&&(!q||(c.t+' '+c.client+' '+P.names(c)).toLowerCase().includes(q)))};
const pill=(s,label)=>`<span class="cellfill" style="--c:${s.c};--i:${s.ink}">${esc(label)}</span>`;
const dueTxt=c=>{if(!c.due)return ['',''];const n=P.diffD(P.today(),c.due);
  if(c.st==='done'||c.st==='approved')return [P.fmtDate(c.due),''];
  if(n<0)return ['venció hace '+(-n)+(n===-1?' día':' días'),'late'];if(n===0)return ['vence hoy','soon'];if(n===1)return ['vence mañana','soon'];return ['en '+n+' días','']};
P.dueTxt=dueTxt;
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);if(m<1)return 'ahora';if(m<60)return 'hace '+m+' min';const h=Math.round(m/60);if(h<24)return 'hace '+h+' h';const d=Math.round(h/24);return 'hace '+d+(d===1?' día':' días')};P.ago=ago;
const updCount=id=>Object.values(P.S.updates).filter(u=>u.card===id).length;

/* ===================== RESUMEN GENERAL ===================== */
P.reqSection=()=>{const rq=P.requests().sort((a,b)=>P.byDue(a,b));if(!rq.length)return '';
  return `<div class="ovsec"><h2>Pedidos entre departamentos <span class="cnt3">${rq.length}</span></h2><div class="itable rtable"><div class="irow ihead"><span>De → Para</span><span>Qué se pidió</span><span>Estado</span><span>Para cuándo</span><span>En manos de</span></div>${rq.map(c=>{const [dt,dc]=dueTxt(c),f=P.S.cards[c.req.from];
    return `<div class="irow"><span class="rflow"><span class="ichip" style="--a:${P.areaCol(c.req.dept)}">${esc(P.areaN(c.req.dept))}</span><i>→</i><span class="ichip" style="--a:${P.areaCol(c.req.to||P.areaOf(c))}">${esc(P.areaN(c.req.to||P.areaOf(c)))}</span></span><button class="lnk itask" data-act="open" data-id="${esc(c.id)}"><b>${esc(P.partes(c).tarea)}</b><small>${esc(P.partes(c).marca||'Sin marca')}${f?' · para «'+esc(P.partes(f).tarea)+'»':''}</small></button><span><span class="cellfill sm" style="--c:${P.ST[c.st].c};--i:${P.ST[c.st].ink}">${P.ST[c.st].n}</span></span><span class="idet ${dc}">${esc(P.fmtDate(c.due))} · ${esc(dt)}</span><span class="iwho">${esc(c.owner?P.nm(c.owner):'Sin asignar')}</span></div>`}).join('')}</div></div>`};
P.checkSection=()=>{const t=P.today(),cis=Object.values(P.S.checkins).filter(x=>x.day===t),team=P.members().filter(m=>m.role!=='jefe');if(!team.length)return '';
  const did=new Set(cis.filter(x=>x.at||x.did||x.will||x.block).map(x=>x.who)),bl=cis.filter(x=>String(x.block||'').trim());
  return `<div class="ovsec"><h2>Check-in de hoy <span class="cnt3">${team.filter(m=>did.has(m.id)).length} de ${team.length}</span></h2>
    <div class="cigrid"><div class="ciwho">${team.map(m=>`<span class="cip${did.has(m.id)?' ok':''}" title="${esc(m.name)}${did.has(m.id)?': hizo su check-in':': aún no'}">${P.av(m.id,'sm')}<small>${esc(m.name.split(' ')[0])}</small></span>`).join('')}</div>
    ${bl.length?`<ul class="ciblk">${bl.map(x=>`<li>${P.av(x.who,'sm')}<span><b>${esc(P.nm(x.who))}</b> dice que le frena: ${esc(x.block)}</span></li>`).join('')}</ul>`:'<p class="cap">Nadie reportó algo que le frene hoy.</p>'}</div></div>`};
P.views.resumen=()=>{
  const now=Date.now(),mon=new Date().toLocaleDateString('es',{month:'long'}),all=P.cards();
  const allProbs=[];let tA=0,tW=0;
  all.forEach(c=>{if(c.st!=='approved'&&c.st!=='done')tA++;if(c.st==='review'||c.st==='client')tW++;const i=P.issue(c,now);if(i)allProbs.push({c,i})});
  const KIND={4:['Revisión atrasada','bad'],3:['Bloqueada','bad'],2.5:['Cliente sin responder','mid'],2:['Vencida','mid'],1:['Sin movimiento','mid']};
  allProbs.sort((x,y)=>y.i.s-x.i.s||P.byDue(x.c,y.c));
  const detail=x=>x.i.s===2.5?x.i.why:x.i.s===3?(x.c.blkBy||'sin detalle'):x.i.s===4?x.i.why.replace('revisión atrasada ','')+' de atraso':x.i.s===2?(x.c.st==='client'?'esperando al cliente desde ':'')+'venció el '+P.fmtDate(x.c.due):x.i.why.replace('quieta ','')+' sin cambios';
  const issues=allProbs.slice(0,8).map(x=>`<div class="irow"><span class="st ${KIND[x.i.s][1]}">${KIND[x.i.s][0]}</span><button class="lnk itask" data-act="open" data-id="${esc(x.c.id)}"><b>${esc(P.partes(x.c).tarea)}</b><small>${esc(P.partes(x.c).marca||'Sin marca')}</small></button><span class="idet">${esc(detail(x))}</span><span class="iwho">${esc(x.i.who||'—')}</span></div>`).join('');
  const viejas=all.filter(c=>P.sinCerrar(c,now)&&!P.issue(c,now)).sort(P.byDue),vjOn=!!P.V.viejas;
  const conAnio=s=>P.pd(s).toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'});
  const sinCerrar=viejas.length?`<div class="vjs"><button type="button" class="vjb" data-act="viejas" aria-expanded="${vjOn}" aria-controls="vjList"><i class="vjc" aria-hidden="true"></i><b>Tareas sin cerrar</b><span class="cnt4">${viejas.length}</span><small>Vencieron hace más de ${P.VIEJA} días y nadie las marcó como listas. No cuentan como atraso de hoy.</small></button>
      <div id="vjList"${vjOn?'':' hidden'}><div class="itable itf vjt"><div class="irow ihead"><span>Situación</span><span>Tarea</span><span>Detalle</span><span>En manos de</span></div>${viejas.map(c=>`<div class="irow"><span class="st vj">Sin cerrar</span><button class="lnk itask" data-act="open" data-id="${esc(c.id)}"><b>${esc(P.partes(c).tarea)}</b><small>${esc(P.partes(c).marca||'Sin marca')}</small></button><span class="idet">venció el ${esc(conAnio(c.due))}</span><span class="iwho">${esc(P.handOf(c)||'—')}</span></div>`).join('')}</div>
      <p class="cap">Abre cada una y márcala como lista, o ponle una fecha nueva si sigue pendiente.</p></div></div>`:'';
  const ot0=P.onTime(()=>true);
  const deps=`<section class="ov"><div class="ovh"><h1>Así vamos hoy</h1><p class="cap">${esc(new Date().toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long'}))}</p></div>
    <div class="kpis4"><div><b>${tA}</b><span>tareas activas</span></div><div><b>${tW}</b><span>esperando revisión o cliente</span></div><div><b class="${allProbs.length?'bad':''}">${allProbs.length}</b><span>trabadas</span></div><div><b>${ot0?Math.round(ot0.r*100)+'%':'—'}</b><span>entregas a tiempo en ${esc(mon)}</span></div></div>
    <div class="ovsec"><h2>Lo que frena hoy${allProbs.length?` <span class="cnt2">${allProbs.length}</span>`:''}</h2>
      ${issues?`<div class="itable itf"><div class="irow ihead"><span>Problema</span><span>Tarea</span><span>Detalle</span><span>En manos de</span></div>${issues}</div>${allProbs.length>8?`<p class="cap">Y ${allProbs.length-8} más por resolver.</p>`:''}`:'<p class="okmsg">Nada trabado. Todo fluye.</p>'}${sinCerrar}</div>${P.reqSection()}${P.checkSection()}</section>`;
  const ot=P.onTime(()=>true);
  const r=P.ranked(),max=Math.max(1,...r.map(x=>x.p)),top=r.slice(0,3),order=[1,0,2].filter(i=>top[i]);
  const rank=r.map((x,i)=>{const q=x.ot?(x.ot.r>=.8?`${Math.round(x.ot.r*100)}% a tiempo`:`${Math.round(x.ot.r*100)}% a tiempo · aún no califica`):'sin entregas aprobadas';
    return `<div class="rk${i===0&&x.p>0?' lead':''}" data-m="${esc(x.m.id)}"><span class="pos">${String(i+1).padStart(2,'0')}</span>${P.av(x.m.id)}<span class="nm">${esc(x.m.name)}<small>${esc(P.areaN(x.m.area))} · ${q}${x.bo?' · incluye +'+x.bo+' de bono de equipo':''}</small></span><span class="pts">${x.p}</span><span class="meter"><i style="width:${Math.max(0,x.p)/max*100}%"></i></span></div>`}).join('')||'<p class="cap">Agrega a tu equipo para empezar.</p>';
  const bosses=Object.values(P.S.team).filter(m=>m.role==='jefe'&&m.area).map(m=>({m,o:P.onTime(c=>P.areaOf(c)===m.area)})).sort((a,b)=>(b.o?.r??-1)-(a.o?.r??-1)).map((x,i)=>`<div class="rk"><span class="pos">${String(i+1).padStart(2,'0')}</span>${P.av(x.m.id)}<span class="nm">${esc(x.m.name)}<small>${esc(P.areaN(x.m.area))} · ${x.o?x.o.n+(x.o.n===1?' entrega':' entregas'):'sin entregas aún'}</small></span><span class="pts">${x.o?Math.round(x.o.r*100)+'%':'—'}</span><span class="meter"><i style="width:${x.o?x.o.r*100:0}%"></i></span></div>`).join('');
  const feed=Object.values(P.S.events).sort((a,b)=>b.at-a.at).slice(0,12).map(e=>`<li><span class="v ${e.pts>0?'p':'m'}">${e.pts>0?'+':''}${e.pts}</span><span><b>${esc(P.nm(e.who))}</b> · ${esc(e.why)}<br><small>${esc(e.card)} · ${ago(e.at)}</small></span></li>`).join('')||'<li><span></span><span>Todavía no hay movimientos este mes.</span></li>';
  return `${deps}
  <section class="game"><div><h2 class="gt">El juego del mes</h2><p class="cap">Quien más puntos sume en ${esc(mon)} se lleva un día libre, si entregó a tiempo al menos el 80% de sus tareas. Si todo su departamento llega al 80% a tiempo, cada integrante suma +5.</p></div>
    <div class="podium" aria-label="Podio del mes">${order.map(i=>`<div class="pod p${i+1}" data-pod="${esc(top[i].m.id)}">${P.av(top[i].m.id)}<span class="nm">${esc(top[i].m.name.split(' ')[0])}</span><div class="step">${top[i].p}</div></div>`).join('')}</div></section>
  <section class="lower"><div><h2>Ranking de ${esc(mon)}</h2>${rank}${bosses?`<h3 class="sub">Categoría jefes</h3><p class="cap">Entregas a tiempo de su departamento este mes.</p>${bosses}`:''}</div>
    <div><h2>Lo último</h2><ul class="feed">${feed}</ul>${P.isDemo||P.S.team.m1?'<p class="note">Equipo, clientes y tareas de ejemplo. Cámbialos en «Equipo».</p>':''}</div></section>`};

/* ===================== TABLA ===================== */
P.COLS=()=>{const b=P.board(P.V.board);return [{k:'owner',n:'Responsable',w:120},{k:'st',n:'Estado',w:150},{k:'due',n:'Fecha límite',w:172},{k:'tl',n:'Cronograma',w:170},{k:'size',n:'Tamaño',w:84},{k:'rounds',n:'Rondas de cambios',w:150},{k:'deps',n:'Depende de',w:150},{k:'rev',n:'Aprobador',w:120},...(b.formulas||[]).map(f=>({k:'f:'+f.id,n:f.name,w:130,f}))]};

const groupKey=c=>P.V.groupBy==='st'?c.st:P.V.groupBy==='owner'?c.owner:P.V.groupBy==='prio'?c.prio:(c.client||'Sin cliente');
const groupName=k=>P.V.groupBy==='st'?P.ST[k]?.n:P.V.groupBy==='owner'?P.nm(k):P.V.groupBy==='prio'?(P.prioN(k)||'Sin prioridad'):k;
const groupColor=(k,i)=>P.V.groupBy==='st'?P.ST[k]?.c:P.V.groupBy==='prio'?P.PR[k]?.c:P.V.groupBy==='owner'?P.areaCol(P.mem(k)?.area):P.GCOL[i%P.GCOL.length];
const cell=(col,c)=>{
  switch(col.k){
  case 'owner':return `<button class="cell pick" data-act="pick-owner" data-id="${esc(c.id)}">${P.avs(c,'sm')}<span>${esc(c.owner?P.first(c.owner)+((c.co||[]).length?' +'+c.co.length:''):'—')}</span></button>`;
  case 'rev':return `<button class="cell pick" data-act="pick-rev" data-id="${esc(c.id)}">${P.av(c.rev,'sm')}<span>${esc(c.rev?P.first(c.rev):'—')}</span></button>`;
  case 'st':return `<button class="cell fill" data-act="pick-st" data-id="${esc(c.id)}">${pill(P.ST[c.st],P.ST[c.st].n)}</button>`;
  case 'prio':return `<button class="cell fill" data-act="pick-prio" data-id="${esc(c.id)}">${P.PR[c.prio]?pill(P.PR[c.prio],P.prioN(c.prio)):'<span class="dim">—</span>'}</button>`;
  case 'due':{const [t,k]=dueTxt(c);return `<label class="cell date ${k}"><span>${esc(P.dueL(c)||'—')}</span><small>${esc(t)}</small><input type="date" data-act="set-due" data-id="${esc(c.id)}" value="${esc(c.due)}" aria-label="Fecha límite"></label>`}
  case 'tl':{if(!c.due)return `<button class="cell" data-act="open" data-tab="det" data-id="${esc(c.id)}"><span class="dim">—</span></button>`;const tot=Math.max(1,P.diffD(c.start,c.due)+1),gone=Math.min(tot,Math.max(0,P.diffD(c.start,P.today())+1));const done=c.st==='done'||c.st==='approved';
    return `<button class="cell" data-act="open" data-tab="det" data-id="${esc(c.id)}"><span class="tl" style="--p:${done?100:gone/tot*100}%"><span>${esc(P.fmtDate(c.start))} – ${esc(P.fmtDate(c.due))}</span></span></button>`}
  case 'rounds':{const r=+c.rounds||0;return `<div class="cell mono ${r>=2?'warnc':''}">${r||'—'}</div>`}
  case 'size':return `<button class="cell mono" data-act="pick-size" data-id="${esc(c.id)}">${esc(c.size)}</button>`;
  case 'est':return `<label class="cell num"><input type="number" min="0" step="0.5" data-act="set-est" data-id="${esc(c.id)}" value="${esc(c.est)}" aria-label="Horas estimadas"></label>`;
  case 'time':{const run=!!c.time?.run;return `<div class="cell timecell${run?' run':''}"><button class="tbtn" data-act="timer" data-id="${esc(c.id)}" aria-label="${run?'Detener':'Iniciar'} registro de tiempo">${run?ICON.stop:ICON.play}</button><span class="mono" data-live="${run?esc(c.id):''}">${P.fmtDur(P.tracked(c))}</span></div>`}
  case 'deps':{const ds=c.deps.map(d=>P.S.cards[d]).filter(Boolean);const blocked=ds.some(d=>d.st!=='approved'&&d.st!=='done');
    return `<button class="cell pick deps${blocked?' wait':''}" data-act="open" data-tab="det" data-id="${esc(c.id)}">${ds.length?ICON.link+`<span>${esc(ds[0].t)}${ds.length>1?' +'+(ds.length-1):''}</span>`:'<span class="dim">—</span>'}</button>`}
  default:{let v;try{v=P.fmtNum(P.formula(col.f.expr,c))}catch(e){v='error'}return `<div class="cell num mono">${esc(v)}</div>`}}};
P.views.table=dept=>{
  const cols=P.COLS().filter(x=>!P.V.hidden.includes(x.k));
  const tpl=`${innerWidth<700?Math.min(P.cw('t|first',300),180):P.cw('t|first',300)}px ${cols.map(x=>P.cw('t|'+x.k,x.w)+'px').join(' ')}`;
  const cs=P.boardCards(dept);const keys=[...new Set(cs.map(groupKey))];
  if(P.V.groupBy==='st')keys.sort((a,b)=>P.STATES.findIndex(s=>s.k===a)-P.STATES.findIndex(s=>s.k===b));else if(P.V.groupBy==='prio')keys.sort((a,b)=>P.PRIOS.findIndex(p=>p.k===a)-P.PRIOS.findIndex(p=>p.k===b));else keys.sort((a,b)=>groupName(a).localeCompare(groupName(b)));
  const head=`<div class="trow thead"><div class="cell first">Tarea${RS('t|first')}</div>${cols.map(x=>`<div class="cell">${esc(x.n)}${RS('t|'+x.k)}</div>`).join('')}<button class="cell addcol" data-act="columns" aria-label="Columnas y fórmulas">+</button></div>`;
  const folded=P.V.folded||(P.V.folded=new Set());
  const groups=keys.map((k,i)=>{const list=cs.filter(c=>groupKey(c)===k).sort((a,b)=>P.posOf(a)-P.posOf(b));const col=groupColor(k,i);const f=folded.has(k);
    const bat=P.STATES.map(s=>{const n=list.filter(c=>c.st===s.k).length;return n?`<i style="flex:${n};background:${s.c}" title="${s.n}: ${n}"></i>`:''}).join('');
    const sumEst=list.reduce((s,c)=>s+(+c.est||0),0),sumT=list.reduce((s,c)=>s+P.tracked(c),0);
    const foot=`<div class="trow tfoot"><div class="cell first"></div>${cols.map(x=>x.k==='st'?`<div class="cell"><span class="battery">${bat}</span></div>`:x.k==='est'?`<div class="cell num mono">${P.fmtNum(sumEst)} h</div>`:x.k==='time'?`<div class="cell num mono">${P.fmtDur(sumT)}</div>`:'<div class="cell"></div>').join('')}<div class="cell"></div></div>`;
    return `<section class="grp${f?' fold':''}" style="--g:${col}"><div class="ghead"><button class="gfold" data-act="gfold" data-g="${esc(k)}" aria-expanded="${!f}">${f?'▸':'▾'}</button><h3>${esc(groupName(k)||'—')}</h3><span>${list.length} ${list.length===1?'tarea':'tareas'}</span></div>
      ${f?'':`<div class="tscroll"><div class="tgrid" data-tk="t" style="--tpl:${tpl}">${head}${list.map(c=>`<div class="trow" data-id="${esc(c.id)}"><div class="cell first"><span class="gbar"></span>${c.ms?`<span class="msk" title="Hito">${ICON.diamond}</span>`:''}<input class="cs-nin tnin" data-act="sset-name" data-id="${esc(c.id)}" value="${esc(c.t)}" maxlength="80" aria-label="Nombre de la tarea" title="${esc(c.t)}"><button class="cs-open" data-act="open" data-id="${esc(c.id)}" aria-label="Abrir ${esc(c.t)}"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M6 3.5h6.5V10M12.5 3.5L4 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Abrir</button>${c.blk?'<span class="flag">bloqueada</span>':''}<button class="upd" data-act="open" data-tab="upd" data-id="${esc(c.id)}" aria-label="Comentarios">${ICON.chat}${updCount(c.id)?`<b>${updCount(c.id)}</b>`:''}</button></div>${cols.map(x=>cell(x,c)).join('')}<div class="cell"></div></div>`).join('')}
      <div class="trow addrow"><div class="cell first"><span class="gbar"></span><input data-act="addrow" data-g="${esc(k)}" placeholder="+ Agregar tarea" autocomplete="off" aria-label="Agregar tarea al grupo ${esc(groupName(k))}"></div><div class="cell" style="grid-column:2/-1"></div></div>${foot}</div></div>`}</section>`}).join('');
  return groups||`<div class="emptyv"><p>No hay tareas${P.V.q||P.V.person?' con este filtro':''}.</p><button class="btn main" data-act="new">+ Nueva tarea</button></div>`};

/* ===================== CLIENTES ===================== */
/* Campos de cada área con el cliente. Un departamento nuevo usa «Responsable del área». */
/* Los mismos campos del cliente en todos los tableros, en el orden de monday. */
/* Íconos de departamento (trazo fino, del mismo estilo que el resto del menú). */
P.DEPT_ICONS={
  comercial:'<path d="M2.5 5.5h11v7.5h-11z"/><path d="M6 5.5V4a1 1 0 011-1h2a1 1 0 011 1v1.5"/><path d="M2.5 8.8h11M7 8.8v1.2h2V8.8"/>',
  creativos:'<path d="M8 1.8c3.4 0 6.2 2.5 6.2 5.6 0 1.8-1.4 2.6-2.8 2.6h-1.2c-.8 0-1.3.8-1 1.5.4.9-.2 2.7-1.6 2.7C4.4 14.2 1.8 11.3 1.8 8 1.8 4.6 4.6 1.8 8 1.8z"/><circle cx="5" cy="7.2" r=".9"/><circle cx="7.6" cy="4.8" r=".9"/><circle cx="10.6" cy="5.8" r=".9"/>',
  digital:'<rect x="1.8" y="2.5" width="12.4" height="8.5" rx="1.2"/><path d="M5.5 14h5M8 11v3"/><path d="M5 8.2l2-2 1.6 1.4L11 5"/>',
  _:'<path d="M8 2l6 3.2-6 3.2-6-3.2z"/><path d="M2 8.2l6 3.2 6-3.2M2 11.2l6 3.2 6-3.2"/>'};
P.deptIcon=(a,cls)=>{const k=P.slug(a);const d=P.DEPT_ICONS[k]||P.DEPT_ICONS[Object.keys(P.DEPT_ICONS).find(x=>x!=='_'&&k.startsWith(x.slice(0,4)))]||P.DEPT_ICONS._;return `<svg class="${cls||'ni'}" viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`};
P.CLIENT_FIELDS=[{k:'ficha',n:'Ficha cliente',t:'link',w:230},{k:'lead',n:'Lead digital',t:'people',w:130},{k:'kam',n:'KAM',t:'person',w:90},{k:'lc',n:'Lead creativo',t:'person',w:120},{k:'cm',n:'CM',t:'person',w:90},{k:'looker',n:'Reporte Looker',t:'link',w:250},{k:'ch',n:'Canales / servicios',t:'tags',w:270}];
P.deptFields=()=>P.CLIENT_FIELDS;
const ord={rojo:0,amarillo:1,verde:2,'':3};
P.clientsFiltered=dept=>{const q=P.V.q.trim().toLowerCase(),pf=P.V.person,sf=P.V.cst;
  const key=c=>dept?((c.dst||{})[dept]||''):c.st;
  const has=(c,id)=>c.kam===id||c.lc===id||c.cm===id||c.lead.includes(id)||Object.keys(c).some(k=>k.startsWith('r_')&&c[k]===id);
  return P.clientsSorted(dept).filter(c=>(!!c.archived===!!P.V.showArch)&&(!q||c.name.toLowerCase().includes(q)||c.ch.some(x=>x.toLowerCase().includes(q)))&&(!pf||has(c,pf))&&(sf==null||sf==='all'||key(c)===sf))};
/* Orden manual por vista: cada departamento ordena su lista a su gusto; sin orden guardado, por semáforo y nombre. */
P.clientsSorted=dept=>{const key=c=>dept?((c.dst||{})[dept]||''):c.st,ok=dept||'*',o=c=>{const v=(c.ord||{})[ok];return typeof v==='number'?v:Infinity};
  return P.clientList().sort((a,b)=>o(a)-o(b)||ord[key(a)]-ord[key(b)]||a.name.localeCompare(b.name))};
P.moveClient=(dept,id,toId,after)=>{const ok=dept||'*',list=P.clientsSorted(dept),from=list.findIndex(c=>c.id===id);if(from<0||id===toId)return;
  const [m]=list.splice(from,1);let to=list.findIndex(c=>c.id===toId);if(to<0)return;if(after)to++;list.splice(to,0,m);
  list.forEach((c,i)=>{if((c.ord||{})[ok]!==i*10)P.saveClient(c,{ord:{...(c.ord||{}),[ok]:i*10}})})};
const PEN='<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M10.5 2.5l3 3L6 13H3v-3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
const CC={
  link:(cl,f)=>{const v=cl[f];const ok=v&&/^https?:\/\//i.test(v.url||'');
    return `<div class="cell lnkc">${v?(ok?`<a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(v.label||v.url)}</a>`:`<span class="nolink" title="Falta pegar el enlace">${esc(v.label)}</span>`):''}<button class="edl" data-act="clink" data-c="${esc(cl.id)}" data-f="${f}" aria-label="${v?'Editar':'Agregar'} enlace">${v?PEN:'+'}</button></div>`},
  person:(cl,f,n)=>`<button class="cell ppl" data-act="cpick-p" data-c="${esc(cl.id)}" data-f="${f}" data-n="${esc(n)}" aria-label="${esc(n)}: ${esc(cl[f]?P.nm(cl[f]):'sin asignar')}" title="${esc(cl[f]?P.nm(cl[f]):n+': sin asignar')}">${cl[f]&&P.mem(cl[f])?P.av(cl[f],'sm2'):'<span class="av empty sm2"></span>'}</button>`,
  people:(cl,f,n)=>{const l=(cl[f]||[]).filter(id=>P.mem(id));return `<button class="cell ppl" data-act="cpick-lead" data-c="${esc(cl.id)}" aria-label="${esc(n)}" title="${esc(l.map(P.nm).join(', ')||n+': sin asignar')}">${l.length?`<span class="stack">${l.slice(0,3).map(id=>P.av(id,'sm2')).join('')}${l.length>3?`<span class="av sm2 more">+${l.length-3}</span>`:''}</span>`:'<span class="av empty sm2"></span>'}</button>`},
  tags:(cl,f,n)=>`<button class="cell chs" data-act="cpick-ch" data-c="${esc(cl.id)}" aria-label="${esc(n)}">${cl.ch.map(x=>`<span class="tagc">${esc(x)}</span>`).join('')||'<span class="dim">+</span>'}</button>`,
  light:(cl,d,label)=>{const k=d?((cl.dst||{})[d]||''):cl.st;const s=P.CLI.find(x=>x.k===k)||P.CLI[3];
    return `<button class="cell" data-act="${d?'cpick-dst':'cpick-st'}" data-c="${esc(cl.id)}" ${d?`data-d="${esc(d)}"`:''} title="${esc(label)}: ${s.n}" aria-label="${esc(label)}: ${s.n}"><i class="light" style="--c:${s.c}"></i>${label.length<12?`<span class="lt">${k?s.n:''}</span>`:''}</button>`}};
// Grupos por semana, como en monday: cada grupo lista los clientes y, colgando de cada uno, sus subelementos de esa semana.
P.weekGroups=()=>{const t=P.today(),w0=P.weekStart(t),w1=P.addD(w0,7),w2=P.addD(w0,14),wp=P.addD(w0,-7);
  const mes=d=>P.pd(d).toLocaleDateString('es',{month:'long'}),dd=d=>P.pd(d).getDate();
  const label=(a,b)=>{const e=P.addD(b,-1);return 'Del '+dd(a)+(mes(a)!==mes(e)?' de '+mes(a):'')+' al '+dd(e)+' de '+mes(e)};
  const dp=P.V.board,all=dp!==P.TAB;
  return [
    ...P.fixed().filter(x=>all||x.dept===dp).map(x=>({k:x.k,key:x.k,title:x.title,sub:x.sub||'',color:x.color||'#00a3a3',has:c=>c.grp===x.k,all:!!x.all,open:true})),
    {k:'cur',key:w0,title:label(w0,w1),sub:'Esta semana',color:'#F61919',has:c=>!c.grp&&((c.due>=w0&&c.due<w1)||(c.due<w0&&c.st!=='approved')),all:true,open:true},
    {k:'next',key:w1,title:label(w1,w2),sub:'Próxima semana',color:'#ff6b00',has:c=>!c.grp&&c.due>=w1&&c.due<w2,all:true,open:true},
    {k:'later',key:'later',title:'Más adelante',sub:'Desde el '+dd(w2)+' de '+mes(w2),color:'#8a8f93',has:c=>!c.grp&&c.due>=w2,all:false,open:false},
    {k:'past',key:wp,title:label(wp,w0),sub:'Semana pasada',color:'#6b6f73',has:c=>!c.grp&&c.due>=wp&&c.due<w0&&c.st==='approved',all:false,open:false}]};
const CHAT_PLUS='<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M10 6.8v4.4M7.8 9h4.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
function clientTable({cols,dept,note}){
  const list=P.clientsFiltered(dept),open=P.V.cOpen||(P.V.cOpen=new Set()),gfold=P.V.gFold||(P.V.gFold=new Set()),sel=P.V.sel||(P.V.sel=new Set());
  const mob=innerWidth<700,ck=c=>'c|'+(dept||'*')+'|'+c.n;const tpl=(mob?'36px ':'44px ')+(mob?Math.min(P.cw('c|first',300),180):P.cw('c|first',300))+'px '+cols.map(c=>P.cw(ck(c),c.w)+'px').join(' ');
  const stpl=[mob?'14px':'44px',mob?'36px':'44px',(mob?Math.min(P.cw('s|2',300),170):P.cw('s|2',300))+'px','46px',P.cw('s|4',150)+'px',P.cw('s|5',130)+'px',P.cw('s|6',120)+'px',P.cw('s|7',150)+'px',P.cw('s|8',112)+'px',...(dept?[]:[P.cw('s|9',130)+'px'])].join(' ');
  const FLOW={doing:0,changes:1,review:2,todo:3,client:4,approved:5,hold:6,none:7};
  const ups=id=>Object.values(P.S.updates).filter(u=>u.card===id).length;
  const srow=(c)=>{const [dt,dc]=P.dueTxt(c),u=ups(c.id),done=c.st==='approved',pr=P.PR[c.prio],tp=P.TP[c.tipo]||null;
    return `<div class="cs-row${done?' done':''}${sel.has(c.id)?' sel':''}"><span class="cs-l"></span>
      <label class="cs-ck"><input type="checkbox" data-act="sel" data-id="${esc(c.id)}" ${sel.has(c.id)?'checked':''} aria-label="Seleccionar ${esc(c.t)}"></label>
      <div class="cs-t"><input class="cs-nin" data-act="sset-name" data-id="${esc(c.id)}" value="${esc(c.t)}" maxlength="80" aria-label="Nombre de la tarea" title="${esc(c.t)}">${c.blk?'<span class="cs-flag">bloqueada</span>':''}${c.req?`<span class="cs-flag info">pedido de ${esc(c.req.dept)}</span>`:''}<button class="cs-open" data-act="open" data-id="${esc(c.id)}" aria-label="Abrir ${esc(c.t)}"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M6 3.5h6.5V10M12.5 3.5L4 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Abrir</button></div>
      <button class="cs-up${u?' has':''}" data-act="open" data-tab="upd" data-id="${esc(c.id)}" title="${u?u+' actualizaciones':'Escribir una actualización'}">${CHAT_PLUS}${u?`<b>${u}</b>`:''}</button>
      <button class="cs-fill" data-act="pick-st" data-id="${esc(c.id)}" style="--c:${P.ST[c.st].c};--i:${P.ST[c.st].ink}">${P.ST[c.st].n}</button>
      <button class="cs-fill${tp?'':' empty'}" data-act="pick-tipo" data-id="${esc(c.id)}" style="--c:${tp?tp.c:'transparent'};--i:${tp?tp.ink:'#fff'}">${esc(tp?tp.n:'')}</button>
      <button class="cs-fill${pr?'':' empty'}" data-act="pick-prio" data-id="${esc(c.id)}" style="--c:${pr?pr.c:'transparent'};--i:${pr?pr.ink:'#fff'}">${esc(P.prioN(c.prio))}</button>
      <label class="cs-dl"><span class="dlp ${done?'ok':dc}" title="${esc(dt)}">${esc(P.dueL(c))}</span><input type="date" data-act="set-due" data-id="${esc(c.id)}" value="${esc(c.due)}" aria-label="Deadline de ${esc(c.t)}"></label>
      <button class="cs-own" data-act="pick-owner" data-id="${esc(c.id)}" title="${esc(P.names(c)||'Sin asignar')}">${P.avs(c,'sm2')}</button>
      ${dept?'':`<span class="cs-dep" style="--a:${P.areaCol(c.dept)}">${esc(c.dept)}</span>`}</div>`};
  const gcfg=(P.S.boards.config||{}).groups||{},hideCnt=P.V.hideCnt;
  const group=g0=>{const cf=gcfg[g0.key]||{},g={...g0,title:cf.name||g0.title,color:cf.color||g0.color};const folded=gfold.has(g.k)?true:(gfold.has('!'+g.k)?false:!g.open);
    const per=list.map(cl=>({cl,ts:P.clientTasks(cl.name).filter(c=>(!dept||c.dept===dept)&&g.has(c)&&!(P.V.hideDone&&c.st==='approved')).sort((a,b)=>P.posOf(a)-P.posOf(b))})).filter(x=>g.all||x.ts.length);
    const qq=P.V.q.trim().toLowerCase(),nocl=P.V.showArch||(P.V.cst!=null&&P.V.cst!=='all')?[]:P.cards().filter(c=>!(c.client||'').trim()&&(!dept||c.dept===dept)&&g.has(c)&&!(P.V.hideDone&&c.st==='approved')&&(!P.V.person||P.isOf(c,P.V.person))&&(!qq||(c.t+' '+P.names(c)).toLowerCase().includes(qq))).sort((a,b)=>P.posOf(a)-P.posOf(b));
    const nCl=per.length,nSub=per.reduce((s,x)=>s+x.ts.length,0)+nocl.length;
    if(nocl.length)per.push({cl:{id:'name:',name:'Sin cliente'},ts:nocl,none:true});
    if(!g.all&&!nSub)return '';
    const headG=`<button class="wg-h" data-act="gfold" data-g="${g.k}" aria-expanded="${!folded}" style="--wg:${g.color}"><svg class="wg-ch${folded?'':' on'}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${esc(g.title)}</b>${hideCnt?'':`<span class="wg-c">${nCl} ${nCl===1?'cliente':'clientes'} / ${nSub} ${nSub===1?'subelemento':'subelementos'}</span>`}<span class="wg-s">${esc(cf.name?g0.title:g.sub)}</span></button>`;
    const dots=`<button class="wg-dots" data-act="gmenu" data-g="${g.k}" aria-label="Opciones del grupo ${esc(g.title)}" title="Opciones del grupo"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="3.5" cy="8" r="1.3" fill="currentColor"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="12.5" cy="8" r="1.3" fill="currentColor"/></svg></button>`;
    if(folded)return `<section class="wg folded" style="--wg:${g.color}"><div class="wg-top">${dots}${headG}</div></section>`;
    const allC=nCl&&per.filter(x=>!x.none).every(x=>(P.V.selC||new Set()).has(x.cl.id));
    const head=`<div class="trow thead"><div class="cell ck0"><label class="cs-ck"><input type="checkbox" data-act="selcall" data-g="${g.k}" data-ids="${esc(per.filter(x=>!x.none).map(x=>x.cl.id).join(','))}" ${allC?'checked':''} aria-label="Seleccionar todos los clientes del grupo"></label></div><div class="cell first">Cliente${RS('c|first')}</div>${cols.map(c=>`<div class="cell">${esc(c.n)}${RS(ck(c))}</div>`).join('')}<div class="cell"></div></div>`;
    const rows=per.map(({cl,ts,none})=>{const n=ts.filter(c=>c.st!=='approved').length,key=(dept||'*')+'|'+g.k+'|'+cl.id,o=open.has(key);
      const sk=dept?((cl.dst||{})[dept]||''):cl.st,st=P.CLI.find(s=>s.k===sk)||P.CLI[3],allSel=ts.length&&ts.every(c=>sel.has(c.id));
      const all=P.clientTasks(cl.name).filter(c=>!dept||c.dept===dept);
      const csel=(P.V.selC||new Set()).has(cl.id);
      const row=none?`<div class="trow${o?' open':''}" style="--g:${g.color}"><div class="cell ck0"><span class="gbar" style="background:${g.color}"></span></div><div class="cell first"><button class="chev${o?' on':''}" data-act="cexp" data-k="${esc(key)}" aria-expanded="${!!o}" aria-label="${o?'Ocultar':'Ver'} tareas sin cliente"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="lnk" data-act="cexp" data-k="${esc(key)}" style="color:inherit;text-decoration:none">Sin cliente</button><button class="cnt" data-act="cexp" data-k="${esc(key)}">${ts.length}</button></div><div class="cell" style="grid-column:3/-1"></div></div>`:`<div class="trow crow${o?' open':''}${csel?' csel':''}" data-c="${esc(cl.id)}" data-d="${esc(dept)}" style="--g:${g.color}"><div class="cell ck0"><span class="gbar" style="background:${g.color}"></span><label class="cs-ck"><input type="checkbox" data-act="selcl" data-c="${esc(cl.id)}" data-g="${g.k}" ${csel?'checked':''} aria-label="Seleccionar ${esc(cl.name)}"></label></div><div class="cell first"><span class="grip" title="Mantén presionado y arrastra para reordenar" aria-hidden="true"><svg viewBox="0 0 10 16" width="10" height="16"><g fill="currentColor"><circle cx="3" cy="4" r="1.2"/><circle cx="7" cy="4" r="1.2"/><circle cx="3" cy="8" r="1.2"/><circle cx="7" cy="8" r="1.2"/><circle cx="3" cy="12" r="1.2"/><circle cx="7" cy="12" r="1.2"/></g></svg></span><button class="chev${ts.length?'':' nokids'}${o?' on':''}" data-act="cexp" data-k="${esc(key)}" aria-expanded="${!!o}" aria-label="${o?'Ocultar':'Ver'} subelementos de ${esc(cl.name)}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><input class="cname" data-act="cset-name" data-c="${esc(cl.id)}" value="${esc(cl.name)}" aria-label="Nombre del cliente" maxlength="50">${ts.length&&!hideCnt?`<button class="cnt" data-act="cexp" data-k="${esc(key)}" title="${n} abiertos de ${ts.length} esta semana">${ts.length}</button>`:''}<button class="upd" data-act="ctask" data-c="${esc(cl.id)}" ${dept?`data-d="${esc(dept)}"`:''} data-k="${esc(key)}" aria-label="Nuevo subelemento para ${esc(cl.name)}" title="Nuevo subelemento">${CHAT_PLUS}</button></div>
        ${cols.map(c=>c.r(cl,all)).join('')}<div class="cell"></div></div>`;
      const sub=o?`<div class="csub" style="--g:${g.color}"><div class="cs-in${dept?'':' wdep'}" style="--stpl:${stpl}">
        <div class="cs-row cs-head"><span class="cs-l"></span><label class="cs-ck">${ts.length?`<input type="checkbox" data-act="selsall" data-ids="${esc(ts.map(c=>c.id).join(','))}" ${allSel?'checked':''} aria-label="Seleccionar todos los subelementos de ${esc(cl.name)}">`:''}</label><span>Subelemento${RS('s|2')}</span><span></span><span>Estado${RS('s|4')}</span><span>Tipo${RS('s|5')}</span><span>Prioridad${RS('s|6')}</span><span>Deadline${RS('s|7')}</span><span>Persona${RS('s|8')}</span>${dept?'':`<span>Departamento${RS('s|9')}</span>`}</div>
        ${ts.map(srow).join('')}
        <div class="cs-row cs-add"><span class="cs-l last"></span><span class="cs-ck"></span><input data-act="csubadd" data-c="${esc(cl.id)}" ${dept?`data-d="${esc(dept)}"`:''} data-k="${esc(key)}" data-g="${g.k}" placeholder="+ Agregar subelemento" autocomplete="off" aria-label="Agregar subelemento a ${esc(cl.name)}" maxlength="80"></div>
      </div></div>`:'';
      return row+sub}).join('');
    return `<section class="wg" style="--wg:${g.color}"><div class="wg-top">${dots}${headG}</div><div class="grp"><div class="tscroll"><div class="tgrid ctbl" data-tk="c|${esc(dept||'*')}" style="--tpl:${tpl}">${head}${rows||'<div class="emptyv"><p>No hay clientes con este filtro.</p></div>'}
      ${g.k==='cur'?`<div class="trow addrow"><div class="cell ck0"><span class="gbar" style="background:${g.color};opacity:.4"></span></div><div class="cell first"><input data-act="caddrow" id="cAdd" placeholder="+ Agregar cliente" aria-label="Agregar cliente"></div><div class="cell" style="grid-column:3/-1"></div></div>`:''}</div></div></div></section>`};
  const nArch=P.clientList().filter(c=>c.archived).length;
  return `${P.V.showArch?'<div class="archban">Estás viendo los clientes archivados. Selecciónalos para desarchivarlos. <button class="lnk" data-act="showarch">Volver a los activos</button></div>':''}${P.weekGroups().map(group).join('')}<p class="cap" style="margin-top:12px">${nArch&&!P.V.showArch?`<button class="lnk archlnk" data-act="showarch">Ver ${nArch} ${nArch===1?'cliente archivado':'clientes archivados'}</button> · `:''}${note} Mantén presionado un cliente y arrástralo para cambiar el orden.</p>`}
/* Vista general: todos los clientes, con el semáforo de cada departamento. */
P.views.clients=()=>{const ds=P.depts();
  const cols=[{n:'Estado general',w:124,r:cl=>CC.light(cl,'','Estado general')},...ds.map(d=>({n:d,w:104,r:cl=>CC.light(cl,d,d)})),
    ...P.CLIENT_FIELDS.map(f=>({n:f.n,w:f.w,r:cl=>CC[f.t](cl,f.k,f.n)}))];
  return clientTable({cols,dept:'',note:'Vista consolidada. Cada departamento gestiona su semáforo y sus responsables desde la pestaña «Clientes» de su tablero.'})};
/* Vista de un departamento: su semáforo, sus responsables, sus campos y sus tareas con cada cliente. */
P.views.deptClients=dept=>{
  const fs=P.deptFields(dept).map(f=>({n:f.n,w:f.w,r:cl=>CC[f.t](cl,f.k,f.n)}));
  const cols=[{n:'Estado cliente',w:150,r:cl=>CC.light(cl,dept,'Estado')},...fs];
  return clientTable({cols,dept,note:`Responsabilidades de ${esc(dept)} con cada cliente. Al desplegar un cliente ves solo las tareas de ${esc(dept)}.`})};


/* ===================== ENFOQUE (pestaña propia o ventana aparte) ===================== */
P.views.enfoque=(solo)=>{const me=P.me,m=P.mem(me);
  if(!m)return `<section class="ov ez"><div class="ovh"><h1>Enfoque</h1></div><p class="okmsg" style="color:var(--soft)">${P.uidMe&&P.live?'Tu cuenta aún no está vinculada a nadie del equipo.':'Elige tu nombre arriba para usar tus herramientas de enfoque.'}</p></section>`;
  const t=P.today(),all=P.cards().filter(c=>c.st!=='approved'),mine=all.filter(c=>P.isOf(c,me));
  const byDue=(a,b)=>P.byDue(a,b);
  const review=all.filter(c=>c.st==='review'&&c.rev===me);
  const ci=P.S.checkins[me+'_'+t]||{};
  // Mis 3 de hoy: pocas prioridades claras; sugeridas por lo que vence y lo que frena a otros
  const top=(ci.top3||[]).map(id=>P.S.cards[id]).filter(Boolean);
  const blocksOthers=id=>P.cards().some(x=>x.deps.includes(id)&&x.st!=='approved');
  const score=c=>(!c.due?0:c.due<t?6:c.due===t?5:c.due===P.addD(t,1)?3:0)+(blocksOthers(c.id)?3:0)+(c.st==='review'&&c.rev===me?3:0)+(c.st==='doing'||c.st==='changes'?2:0)+(c.size==='L'?1:0);
  const pool=[...new Set([...mine.filter(c=>c.st!=='client'&&c.st!=='review'&&!P.enPool(c)),...review])].filter(c=>!top.some(x=>x.id===c.id)).sort((a,b)=>score(b)-score(a)||byDue(a,b));
  const why=c=>c.due&&c.due<t?'atrasada':c.due===t?'vence hoy':c.due===P.addD(t,1)?'vence mañana':blocksOthers(c.id)?'otra tarea la espera':c.st==='review'?'te toca revisar':'';
  const slot=(c,i)=>{const done=c.st==='approved'||(c.st==='review'&&c.owner===me)||c.st==='client';return `<div class="t3 ${done?'done':''}"><span class="t3n">${done?'✓':i+1}</span><button class="lnk t3t" data-act="open" data-id="${esc(c.id)}"><b>${esc(P.partes(c).tarea)}</b><small>${esc(P.partes(c).marca||'Sin marca')} · ${P.ST[c.st].n}</small></button>${done?'':`<button class="btn t3f" data-act="focus" data-id="${esc(c.id)}">${P.ICON.play||''} Foco</button>`}<button class="x t3x" data-act="top3-rm" data-id="${esc(c.id)}" aria-label="Quitar de Mis 3">×</button></div>`};
  const top3=`<section class="msec t3sec"><h2>Mis 3 de hoy <span class="cnt3">${top.length} de 3</span></h2><p class="cap">Pocas prioridades claras rinden más que una lista larga.</p>
    <div class="t3list">${top.map(slot).join('')}${top.length<3?`<div class="t3empty"><p>${top.length?'Puedes sumar '+(3-top.length)+' más:':'Elige hasta 3 para hoy. Te sugerimos:'}</p><div class="t3sug">${pool.slice(0,4).map(c=>`<button class="t3s" data-act="top3-add" data-id="${esc(c.id)}"><span>+</span><b>${esc(c.t)}</b>${why(c)?`<small>${why(c)}</small>`:''}</button>`).join('')||'<span class="cap">No tienes tareas abiertas.</span>'}</div></div>`:''}</div></section>`;
  const f=P.focusOf(me),fmin=ci.focusMin||0;
  const w0=P.weekStart(t);let wk=0;for(let i=0;i<7;i++){wk+=(P.S.checkins[me+'_'+P.addD(w0,i)]||{}).focusMin||0}
  const opts=[...new Set([...top.filter(c=>c.st!=='approved'),...pool])];const pick=P.V.ezCard&&opts.some(c=>c.id===P.V.ezCard)?P.V.ezCard:opts[0]?.id;
  let timer;
  if(f){const c=P.S.cards[f.card]||{t:'Tarea'};const left=Math.max(0,f.until-Date.now()),mm=Math.floor(left/6e4),ss=Math.floor(left/1e3)%60;
    timer=`<div class="ez-card ez-on"><p class="ez-k"><i></i>En foco</p><div class="ez-time" data-ftime>${mm}:${String(ss).padStart(2,'0')}</div><div class="ez-bar"><i data-fbar style="width:${(100*(1-left/(f.until-f.start))).toFixed(1)}%"></i></div>
      <p class="ez-t">${esc(c.t)}</p><p class="cap">${esc([c.client,P.areaOf(c)].filter(Boolean).join(' · '))} · hasta las ${esc(P.hm(f.until))}</p>
      <div class="ez-acts"><button class="btn" data-act="fplus">+5 min</button><button class="btn" data-act="fstop">Terminar el bloque</button>${solo?'':`<button class="btn" data-act="open" data-id="${esc(f.card)}">Ver la tarea</button>`}</div></div>`}
  else timer=`<div class="ez-card"><p class="ez-k">Temporizador de foco</p><div class="ez-time ez-idle">25:00</div>
      ${opts.length?`<label class="ez-lbl" for="ezTask">¿En qué te vas a enfocar?</label><select id="ezTask" class="ez-sel">${opts.map(c=>`<option value="${esc(c.id)}" ${c.id===pick?'selected':''}>${esc(c.t)}${c.client?' · '+esc(c.client):''}</option>`).join('')}</select>
      <div class="ez-acts"><button class="btn main" data-act="ezgo" data-m="25">25 min</button><button class="btn" data-act="ezgo" data-m="50">50 min</button><button class="btn" data-act="ezgo" data-m="90">90 min</button></div>
      <p class="cap">Un bloque sin interrupciones en una sola tarea. Tu equipo verá que estás en foco.</p>`:'<p class="cap">No tienes tareas abiertas para enfocarte.</p>'}</div>`;
  const stats=`<div class="ez-stats"><div><b>${fmin}</b><span>min de foco hoy</span></div><div><b>${wk}</b><span>min esta semana</span></div><div><b>${top.filter(c=>c.st==='approved'||c.st==='client'||(c.st==='review'&&c.owner===me)).length} de ${top.length||3}</b><span>de tus 3 listas</span></div></div>`;
  return `<section class="ov ez${solo?' ezsolo':''}"><div class="ovh"><h1>Enfoque</h1>${solo?'':'<button class="btn" data-act="ezpop"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M9 2.5h4.5V7M13.5 2.5L8 8M6.5 3.5h-3v9h9v-3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg> Abrir en ventana aparte</button>'}</div>
    <div class="ez-grid"><div>${timer}${stats}</div><div>${top3}</div></div></section>`};

/* ===================== KANBAN ===================== */
P.views.kanban=dept=>{
  const cs=P.boardCards(dept).sort((a,b)=>P.byDue(a,b));const now=Date.now();
  const counts=Object.fromEntries(P.STATES.map(s=>[s.k,cs.filter(c=>c.st===s.k).length]));
  if(!P.V.kcol||!P.ST[P.V.kcol])P.V.kcol=['doing','review','changes','todo','client','approved'].find(k=>counts[k])||'todo';
  const SS=P.STATES.filter(s=>!['hold','none'].includes(s.k)||counts[s.k]);
  const tabs=`<div class="ktabs" role="tablist" aria-label="Estados">${SS.map(s=>`<button role="tab" aria-selected="${P.V.kcol===s.k}" class="${P.V.kcol===s.k?'on':''}" data-act="kcol" data-k="${s.k}"><i style="background:${s.c}"></i>${s.n}<b>${counts[s.k]}</b></button>`).join('')}</div>`;
  return `${tabs}<div class="boardwrap" id="bw"><div class="board">${SS.map(s=>{const list=cs.filter(c=>c.st===s.k);
    return `<section class="col${s.k==='review'||s.k==='client'?' wait':''}${P.V.kcol===s.k?' kon':''}" data-k="${s.k}" aria-label="${s.n}"><div class="colh"><h3>${s.n}<span class="n">${list.length}</span></h3>${s.k==='doing'?(()=>{const over=[...new Set(list.map(c=>c.owner))].filter(o=>o&&P.wipOf(o)>P.WIP);return `<p class="wipn">Máximo ${P.WIP} por persona</p>${over.map(o=>`<p class="wipw">${esc(P.first(o))} tiene ${P.wipOf(o)} en curso</p>`).join('')}`})():''}</div>${list.map(c=>{
      const [dt,dc]=dueTxt(c),idle=P.bizH(c.since,now),stale=idle>=72&&!['client','approved','done','hold','none'].includes(c.st);let tag='';
      if(c.blk)tag=`<p class="tag bad">Bloqueada: ${esc(c.blkBy||'sin detalle')}</p>`;
      else if(c.st==='review'){const h=Math.floor(idle);tag=h>24?`<p class="tag bad">Revisión atrasada ${Math.ceil((h-24)/24)} día(s)</p>`:`<p class="tag info">En revisión ${h} h de 24</p>`}
      else if(c.st==='client'&&idle>P.CWAIT)tag=`<p class="tag bad">Cliente sin responder ${Math.floor(idle/24)} días</p>`;
      else if(stale)tag=`<p class="tag bad">Quieta ${Math.floor(idle/24)} días hábiles</p>`;
      else if(c.scored)tag=c.ok?'<p class="tag ok">A tiempo</p>':'<p class="tag bad">Entregada tarde</p>';
      const hand=P.handOf(c);
      return `<article class="card${stale?' stale':''}" data-id="${esc(c.id)}" tabindex="0" style="--a:${c.req?P.areaCol(c.req.dept):'#9ea9ae'}" aria-label="${esc(c.t)}">
        <div class="ctop"><span class="ctl">${c.req?`<span class="chip">Pedido de ${esc(c.req.dept)}</span>`:''}${c.rounds?`<span class="rnd${c.rounds>=2?' hi':''}" title="Veces que pasó por Cambios">${c.rounds} ${c.rounds===1?'ronda':'rondas'}</span>`:''}</span><span class="sz">${c.ms?ICON.diamond+' ':''}${esc(c.size)}</span></div>
        <h4>${esc(c.t)}</h4><p class="cli">${[c.client?esc(c.client):'',dt?'<span class="due '+dc+'">'+esc(dt)+'</span>':''].filter(Boolean).join(' · ')}</p>
        <div class="cfoot">${P.avs(c)}<span class="hand">${hand&&hand!==P.nm(c.owner)?'en manos de <b>'+esc(hand)+'</b>':'<b>'+esc(P.names(c)||'Sin responsable')+'</b>'}</span></div>${tag}</article>`}).join('')||'<div class="empty">Nada aquí todavía</div>'}</section>`}).join('')}</div></div>`};

/* ===================== CALENDARIO ===================== */
P.views.calendar=dept=>{
  const base=P.V.cal||P.today().slice(0,7);const [y,m]=base.split('-').map(Number);
  const first=new Date(y,m-1,1),startOff=(first.getDay()+6)%7,days=new Date(y,m,0).getDate();
  const cs=P.boardCards(dept);const t=P.today();
  const title=first.toLocaleDateString('es',{month:'long',year:'numeric'});
  let cells='';const total=Math.ceil((startOff+days)/7)*7;
  for(let i=0;i<total;i++){const d=new Date(y,m-1,1-startOff+i),k=P.ymd(d),inM=d.getMonth()===m-1,wk=d.getDay()===0||d.getDay()===6;
    const list=cs.filter(c=>c.due===k);
    cells+=`<div class="cday${inM?'':' out'}${wk?' wk':''}${k===t?' today':''}" data-day="${k}"><span class="dn">${d.getDate()}</span>${list.slice(0,4).map(c=>`<button class="cchip" draggable="true" data-act="open" data-id="${esc(c.id)}" style="--c:${P.ST[c.st].c}">${c.ms?ICON.diamond:''}<span>${esc(c.t)}</span></button>`).join('')}${list.length>4?`<span class="more">+${list.length-4} más</span>`:''}</div>`}
  return `<div class="calbar"><button class="btn" data-act="cal" data-d="-1" aria-label="Mes anterior">‹</button><h2>${esc(title)}</h2><button class="btn" data-act="cal" data-d="1" aria-label="Mes siguiente">›</button><button class="btn" data-act="cal" data-d="0">Hoy</button><span class="cap">Arrastra una tarea a otro día para cambiar su fecha límite.</span></div>
  <div class="calscroll"><div class="cal"><div class="cwd">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(d=>`<span>${d}</span>`).join('')}</div><div class="cgrid">${cells}</div></div></div>`};

/* ===================== GANTT ===================== */
P.crit=list=>{const by=Object.fromEntries(list.map(c=>[c.id,c])),memo={};
  const dist=id=>{if(memo[id]!=null)return memo[id];memo[id]=0;const c=by[id];const dur=P.diffD(c.start,c.due)+1;const pre=c.deps.filter(d=>by[d]);memo[id]=dur+(pre.length?Math.max(...pre.map(dist)):0);return memo[id]};
  list.forEach(c=>dist(c.id));let end=null;list.forEach(c=>{if(!end||memo[c.id]>memo[end])end=c.id});
  const path=new Set();let cur=end;while(cur){path.add(cur);const pre=by[cur].deps.filter(d=>by[d]&&!path.has(d));cur=pre.length?pre.reduce((a,b)=>memo[a]>=memo[b]?a:b):null}
  return path.size>1?path:new Set()};
P.views.gantt=dept=>{
  const cs=P.boardCards(dept).filter(c=>c.due).sort((a,b)=>(a.client||'').localeCompare(b.client||'')||a.start.localeCompare(b.start));
  if(!cs.length)return '<div class="emptyv"><p>No hay tareas para mostrar.</p></div>';
  const t=P.today();let lo=cs.reduce((m,c)=>c.start<m?c.start:m,t),hi=cs.reduce((m,c)=>c.due>m?c.due:m,t);lo=P.addD(lo,-2);hi=P.addD(hi,6);
  const W=P.V.zoom,n=P.diffD(lo,hi)+1,RH=44,cp=P.V.crit?P.crit(cs):new Set();
  const days=[...Array(n)].map((_,i)=>P.addD(lo,i));
  const months=[];days.forEach((d,i)=>{const k=d.slice(0,7);if(!months.length||months.at(-1).k!==k)months.push({k,i,n:1});else months.at(-1).n++});
  const idx=Object.fromEntries(cs.map((c,i)=>[c.id,i]));
  const bars=cs.map((c,i)=>{const x=P.diffD(lo,c.start)*W,w=(P.diffD(c.start,c.due)+1)*W,s=P.ST[c.st];
    return `<div class="gbarrow" style="top:${i*RH}px">${c.ms?`<button class="gms${cp.has(c.id)?' cp':''}" data-act="open" data-id="${esc(c.id)}" style="left:${P.diffD(lo,c.due)*W+W/2-9}px" title="Hito: ${esc(c.t)}">${ICON.diamond}</button>`:`<div class="gbar2${cp.has(c.id)?' cp':''}" data-gid="${esc(c.id)}" style="left:${x}px;width:${w}px;--c:${s.c};--i:${s.ink}" title="${esc(c.t)} · ${esc(P.fmtDate(c.start))} – ${esc(P.fmtDate(c.due))}"><span>${w>90?esc(c.t):''}</span><i class="gh" aria-hidden="true"></i></div>${w<=90?`<span class="gout" style="left:${x+w+8}px">${esc(c.t)}</span>`:''}`}</div>`}).join('');
  const arrows=cs.flatMap(c=>c.deps.filter(d=>idx[d]!=null).map(d=>{const p=P.S.cards[d];const x1=(P.diffD(lo,p.due)+1)*W,y1=idx[d]*RH+RH/2,x2=P.diffD(lo,c.start)*W,y2=idx[c.id]*RH+RH/2;const on=cp.has(c.id)&&cp.has(d);
    return `<path d="M${x1} ${y1}h8V${y2}H${Math.max(x1+8,x2-2)}" class="${on?'cp':''}" marker-end="url(#ga${on?'c':''})"/>`})).join('');
  const today=P.diffD(lo,t)*W+W/2;
  return `<div class="gbar-tools"><div class="seg2" role="group" aria-label="Escala"><button class="${W>=30?'on':''}" data-act="zoom" data-z="34">Días</button><button class="${W<30?'on':''}" data-act="zoom" data-z="14">Semanas</button></div>
    <label class="chk2"><input type="checkbox" data-act="crit" ${P.V.crit?'checked':''}> Ruta crítica</label><span class="cap">Arrastra una barra para moverla; tira de su borde derecho para cambiar la fecha límite.</span></div>
  <div class="gantt" style="--W:${W}px;--RH:${RH}px">
    <div class="gleft"><div class="ghd">Tarea</div>${cs.map(c=>`<button class="gname" data-act="open" data-id="${esc(c.id)}">${P.av(c.owner,'sm')}<span>${esc(c.t)}</span></button>`).join('')}</div>
    <div class="gright" id="gright"><div class="gcanvas" style="width:${n*W}px">
      <div class="gmonths">${months.map(mm=>`<span style="width:${mm.n*W}px"><b>${esc(P.pd(mm.k+'-01').toLocaleDateString('es',{month:'long'}))}</b></span>`).join('')}</div>
      <div class="gdays">${days.map(d=>{const w=P.pd(d).getDay();return `<span class="${w===0||w===6?'wk':''}${d===t?' td':''}">${W>=30||P.pd(d).getDay()===1?P.pd(d).getDate():''}</span>`}).join('')}</div>
      <div class="gbody" style="height:${cs.length*RH}px">${days.map((d,i)=>{const w=P.pd(d).getDay();return w===0||w===6?`<i class="gwk" style="left:${i*W}px"></i>`:''}).join('')}
        <i class="gtoday" style="left:${today}px"></i>
        <svg class="garrows" width="${n*W}" height="${cs.length*RH}" aria-hidden="true"><defs><marker id="ga" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#9ea9ae"/></marker><marker id="gac" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#F61919"/></marker></defs>${arrows}</svg>
        ${bars}</div></div></div></div>`};

/* ===================== GRÁFICOS ===================== */
P.views.charts=dept=>{
  const now=Date.now(),cs=P.boardCards(dept),dd=t=>(now-t)/P.D,med=a=>{if(!a.length)return null;const x=[...a].sort((p,q)=>p-q),m=x.length>>1;return x.length%2?x[m]:(x[m-1]+x[m])/2};
  const done=cs.filter(c=>c.scored&&c.okAt&&now-c.okAt<60*P.D),lead=med(done.map(c=>(c.okAt-(c.created||c.okAt))/P.D));
  const act=cs.filter(c=>c.st!=='approved'),waiting=act.filter(c=>c.st==='review'||c.st==='client').length;
  const rr=done.length?done.reduce((s,c)=>s+(+c.rounds||0),0)/done.length:null;
  const d0=new Date();d0.setHours(0,0,0,0);d0.setDate(d0.getDate()-((d0.getDay()+6)%7));
  const wk=[...Array(6)].map((_,i)=>{const s=d0.getTime()-(5-i)*7*P.D;return {s,n:cs.filter(c=>c.okAt>=s&&c.okAt<s+7*P.D).length,l:new Date(s).toLocaleDateString('es',{day:'numeric',month:'short'})}}),mx=Math.max(1,...wk.map(w=>w.n));
  const thr=`<div class="tbars">${wk.map((w,i)=>`<div class="tb${i===5?' now':''}"><b class="mono">${w.n}</b><span style="height:${w.n/mx*100}%"></span><small>${esc(w.l)}</small></div>`).join('')}</div>`;
  const aging=act.map(c=>({c,d:dd(c.created||c.since)})).sort((a,b)=>b.d-a.d).slice(0,8),ma=Math.max(1,...aging.map(x=>x.d));
  const age=aging.map(({c,d})=>`<button class="hb lnk" data-act="open" data-id="${esc(c.id)}"><span class="hl">${esc(c.t)}</span><span class="ht"><i style="width:${d/ma*100}%;background:${P.ST[c.st].c}"></i></span><span class="hv mono ${d>14?'warnc':''}">${Math.floor(d)} d</span></button>`).join('')||'<p class="cap">Sin tareas abiertas.</p>';
  const byCl={};cs.filter(c=>c.rounds&&now-(c.created||now)<90*P.D).forEach(c=>{const k=c.client||'Sin cliente';byCl[k]=(byCl[k]||0)+(+c.rounds||0)});
  const cl=Object.entries(byCl).sort((a,b)=>b[1]-a[1]).slice(0,6),mc=Math.max(1,...cl.map(x=>x[1]));
  const rew=cl.map(([k,n])=>`<div class="hb"><span class="hl">${esc(k)}</span><span class="ht"><i style="width:${n/mc*100}%;background:var(--red)"></i></span><span class="hv mono">${n}</span></div>`).join('')||'<p class="cap">Ninguna tarea volvió a Cambios en los últimos 90 días.</p>';
  const ot=P.onTime(c=>!dept||c.dept===dept);
  const k=(v,u,t)=>`<div class="kpi"><b class="mono">${v}</b><span>${t}</span></div>`;
  return `<div class="charts">
    <section class="chart kpis">${k(lead==null?'—':P.fmtNum(lead)+' d','','días de principio a fin (mediana, últimos 60 días)')}${k(act.length?Math.round(waiting/act.length*100)+'%':'—','','de las tareas abiertas están esperando a alguien')}${k(rr==null?'—':P.fmtNum(rr),'','rondas de cambios por entrega')}${k(ot?Math.round(ot.r*100)+'%':'—','','entregas a tiempo este mes')}</section>
    <section class="chart"><h3>Entregas aprobadas por semana</h3><p class="cap">Si baja varias semanas seguidas, el equipo está trabado o sobrecargado.</p>${thr}</section>
    <section class="chart"><h3>Tareas abiertas más antiguas</h3><p class="cap">Días desde que se crearon. Las de más de 14 días merecen una conversación.</p>${age}</section>
    <section class="chart wide"><h3>Clientes que más retrabajo generan</h3><p class="cap">Rondas de cambios en los últimos 90 días. Sirve para ajustar briefs o negociar alcances.</p>${rew}</section></div>`};

/* ===================== MI DÍA ===================== */
P.views.myday=()=>{const me=P.me,m=P.mem(me);
  if(!m)return `<section class="ov"><div class="ovh"><h1>Mi día</h1></div><p class="okmsg" style="color:var(--soft)">${P.uidMe&&P.live?'Tu cuenta aún no está vinculada a nadie del equipo. Pide al administrador que te vincule en «Equipo».':'Elige tu nombre arriba para ver lo que te toca hoy.'}</p></section>`;
  const t=P.today(),all=P.cards().filter(c=>c.st!=='approved'),mine=all.filter(c=>P.isOf(c,me));
  const row=c=>{const [dt,dc]=dueTxt(c);return `<button class="mrow" data-act="open" data-id="${esc(c.id)}"><span class="cellfill sm" style="--c:${P.ST[c.st].c};--i:${P.ST[c.st].ink}">${P.ST[c.st].n}</span><span class="mt"><b>${esc(P.partes(c).tarea)}</b><small>${esc(P.partes(c).marca||'Sin marca')}${c.req?' · pedido de '+esc(c.req.dept):''}</small></span><span class="mdue ${dc}">${esc(dt||P.fmtDate(c.due))}</span></button>`};
  const sec=(title,list,empty,extra='')=>`<section class="msec"><h2>${title}${list.length?` <span class="cnt3">${list.length}</span>`:''}</h2>${extra}${list.length?`<div class="mlist">${list.map(row).join('')}</div>`:`<p class="cap">${empty}</p>`}</section>`;
  const byDue=(a,b)=>P.byDue(a,b);
  const today=mine.filter(c=>c.st!=='client'&&c.st!=='review'&&c.due&&c.due<=t).sort(byDue);
  const review=all.filter(c=>c.st==='review'&&c.rev===me).sort((a,b)=>a.since-b.since);
  const doing=mine.filter(c=>c.st==='doing'&&c.due>t).sort(byDue),w=P.wipOf(me);
  const asked=mine.filter(c=>c.req&&c.st==='todo').sort(byDue);
  const kamOf=new Set(P.clientList().filter(cl=>cl.kam===me).map(cl=>cl.name.toLowerCase()));
  const wait=all.filter(c=>c.st==='client'&&!P.enPool(c)&&(c.owner===me||kamOf.has((c.client||'').toLowerCase()))).sort((a,b)=>a.since-b.since);
  const next=mine.filter(c=>c.st!=='client'&&c.st!=='review'&&c.st!=='doing'&&c.due>t&&c.due<=P.addD(t,7)&&!c.req).sort(byDue);
  /* En el pool y sin fecha: asignadas, pero nadie les ha puesto día. No son todavía tareas oficiales: van aparte, al final. */
  const nodate=mine.filter(P.enPool).sort((a,b)=>P.posOf(a)-P.posOf(b)),creo={};
  if(nodate.length)Object.values(P.S.acts).forEach(a=>{if(a.txt==='creó la tarea'&&a.who)creo[a.card]=a.who});
  const rowP=c=>{const q=creo[c.id];return `<button class="mrow mrp" data-act="open" data-id="${esc(c.id)}"><span class="mpp">En el pool</span><span class="mt"><b>${esc(P.partes(c).tarea)}</b><small>${esc(P.partes(c).marca||'Sin marca')}${q&&P.mem(q)?(q===me?' · La creaste tú':' · La creó '+esc(P.first(q))):''}${c.st!=='none'&&c.st!=='todo'&&P.ST[c.st]?' · '+esc(P.ST[c.st].n):''}</small></span><span class="mdue">Sin fecha</span></button>`};
  const sPool=nodate.length?`<section class="msec mpool"><h2>En el pool, sin fecha <span class="cnt3">${nodate.length}</span></h2><p class="cap">Te ${nodate.length>1?'las asignaron, pero todavía no tienen':'la asignaron, pero todavía no tiene'} día en el calendario. ${nodate.length>1?'Pasan':'Pasa'} a tus tareas cuando ${nodate.length>1?'les':'le'} pongan fecha.</p><div class="mlist">${nodate.map(rowP).join('')}</div></section>`:'';
  const ci=P.S.checkins[me+'_'+t]||{};
  const fz=P.focusOf(me),fmin=ci.focusMin||0;
  const focusBox=`<div class="cibox fbox"><h2>Enfoque</h2>${fz?`<p class="fnow">En foco hasta las ${esc(P.hm(fz.until))}</p>`:'<p class="cap">Temporizador de foco, Mis 3 de hoy y tu tiempo concentrado tienen su propia pestaña.</p>'}<div class="row"><a class="btn" href="#enfoque">Ir a Enfoque</a><button class="btn" data-act="ezpop">Ventana aparte</button></div><p class="cap fsum">Hoy: ${fmin} min de foco</p></div>`;
  /* Las secciones vacías no ocupan una sección cada una: se resumen en una sola línea al final. «Para hoy» siempre se muestra, y «En curso» también si se pasó del límite. */
  const vac=[],plegar=(title,list,empty,extra,fija)=>list.length||fija?sec(title,list,empty,extra):(vac.push(title),'');
  const sHoy=sec('Para hoy o atrasado',today,'Nada vence hoy. Buen momento para adelantar lo próximo.');
  const resto=[plegar('Me toca revisar',review,'','<p class="cap">Revisa dentro de 24 horas hábiles y suma +1.</p>'),
    doing.length||w>P.WIP?sec('En curso',doing,'Tus tareas en curso están arriba, en «Para hoy o atrasado».',`<p class="cap ${w>P.WIP?'bad':''}">${w} de ${P.WIP} como máximo${w>P.WIP?': termina una antes de empezar otra':''}.</p>`):(w||vac.push('En curso'),''),
    asked.length?sec('Pedidos que te hicieron',asked,''):'',
    plegar('Esperando al cliente',wait,''),plegar('Próximos 7 días',next,'')].join('');
  const q=vac.map(x=>'«'+x+'»'),enCurso=w&&!doing.length&&w<=P.WIP?`En curso: ${w} de ${P.WIP} como máximo.`:'',nada=q.length?`Nada en ${q.length>1?q.slice(0,-1).join(', ')+' ni '+q[q.length-1]:q[0]}.`:'',vacias=nada||enCurso?`<p class="cap mvac">${[enCurso,nada].filter(Boolean).join(' ')}</p>`:'';
  const form=`<form id="fCheck" class="cibox"><h2>Check-in de hoy</h2><p class="cap">Una línea, sin reunión. Tu jefe la ve en el resumen.</p>
      <label>¿Algo te frena?<textarea id="ciBlock" rows="3" maxlength="240" placeholder="Si nada te frena, déjalo vacío">${esc(ci.block||'')}</textarea></label>
      <button class="btn main">${ci.at?'Actualizar check-in':'Guardar check-in'}</button>${ci.at?`<p class="cap okc">Hecho ${esc(P.ago?P.ago(ci.at):'')}${String(ci.block||'').trim()?'':' · Nada te frena hoy'}</p>`:''}</form>`;
  /* Historial: lo que la persona reportó que le frena, un renglón por día, lo más reciente arriba. */
  const fr=Object.values(P.S.checkins).filter(x=>x.who===me&&x.day&&String(x.block||'').trim()).sort((a,b)=>a.day<b.day?1:a.day>b.day?-1:0),frN=7,frV=P.V.frAll?fr:fr.slice(0,frN);
  const frDia=d=>{if(d===t)return 'Hoy';if(d===P.addD(t,-1))return 'Ayer';const s=P.pd(d).toLocaleDateString('es',{weekday:'short',day:'numeric',month:'short'}).replace(/\./g,'');return s.charAt(0).toUpperCase()+s.slice(1)};
  const frenos=`<section class="msec mfr"><h2>Lo que me ha frenado${fr.length?` <span class="cnt3">${fr.length}</span>`:''}</h2>${fr.length?`<ol class="frl">${frV.map(x=>`<li><time datetime="${esc(x.day)}">${esc(frDia(x.day))}</time><p>${P.mn(esc(x.block))}</p></li>`).join('')}</ol>${fr.length>frN?`<button type="button" class="btn frmas" data-act="fr-all" aria-expanded="${P.V.frAll?'true':'false'}">${P.V.frAll?'Ver menos':'Ver los '+fr.length+' días'}</button>`:''}`:'<p class="cap">Aún no has reportado nada. Lo que escribas en el check-in queda aquí, día por día.</p>'}</section>`;
  const cab=`<section class="ov myday"><div class="ovh"><h1>Mi día</h1><p class="cap">${esc(new Date().toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long'}))}</p></div>`;
  /* En una columna (celular) el orden del documento es el que se ve: lo de hoy, el check-in y después lo demás. Hecho el check-in, queda en una línea. */
  if(UNACOL.matches){const hecho=ci.at&&!P.V.ciEd?`<div class="cibox cidone"><p><b>Check-in hecho</b> <span class="cap okc">${esc(P.ago?P.ago(ci.at):'')}</span></p><button type="button" class="btn" data-act="ci-ed">Editar</button></div>`:form;
    return `${cab}<div class="mgrid"><div class="mcol">${sHoy}<div class="msec">${hecho}</div>${resto}${vacias}${sPool}${frenos}<div class="msec mfoco">${focusBox}</div></div></div></section>`}
  return `${cab}<div class="mgrid"><div class="mcol">${sHoy}${resto}${vacias}${sPool}${frenos}</div><aside class="mside">${form}${focusBox}</aside></div></section>`};
const UNACOL=matchMedia('(max-width:1100px)');UNACOL.addEventListener('change',()=>{if(P.V.board==='midia')P.render()});

/* ===================== CARGA DE TRABAJO ===================== */
P.views.workload=dept=>{
  const cap=+P.board(dept).cap||40;const d0=new Date();d0.setDate(d0.getDate()-((d0.getDay()+6)%7));
  const weeks=[...Array(6)].map((_,i)=>{const s=new Date(d0);s.setDate(s.getDate()+i*7);return P.ymd(s)});
  const biz=(a,b)=>{let n=0;for(let d=a;d<=b;d=P.addD(d,1)){const w=P.pd(d).getDay();if(w>0&&w<6)n++}return n};
  const cs=P.boardCards(dept).filter(c=>c.due&&c.st!=='done'&&c.st!=='approved');
  const rows=P.members(dept).map(m=>{const mine=cs.filter(c=>c.owner===m.id);
    const cells=weeks.map(w=>{const we=P.addD(w,6);let h=0;const items=[];
      mine.forEach(c=>{const s=c.start>w?c.start:w,e=c.due<we?c.due:we;if(s>e)return;const tot=Math.max(1,biz(c.start,c.due)),ov=biz(s,e);if(!ov)return;const left=Math.max(0,(+c.est||0)-P.tracked(c)/P.H);const v=left*ov/tot;h+=v;items.push(c.id)});
      const r=h/cap,cl=h===0?'z':r<.7?'lo':r<=1?'mid':'hi',sz=Math.min(46,14+r*32);
      return `<button class="wcell ${cl}" data-act="wl" data-ids="${esc(items.join(','))}" ${items.length?'':'disabled'} aria-label="${esc(m.name)}: ${P.fmtNum(h)} horas">${h?`<i style="width:${sz}px;height:${sz}px"></i><span class="mono">${P.fmtNum(h)} h</span>`:''}</button>`}).join('');
    return `<div class="wrow">${P.av(m.id)}<span class="wname">${esc(m.name)}<small>${m.role==='jefe'?'Jefe':'Equipo'}</small></span>${cells}</div>`}).join('');
  return `<div class="wtools"><span class="cap">Horas pendientes repartidas en los días hábiles de cada tarea. Capacidad semanal:</span><label class="capin"><input type="number" min="5" max="80" step="1" value="${cap}" data-act="cap" aria-label="Capacidad semanal en horas"> h</label><span class="lgd"><i class="lo"></i>holgado <i class="mid"></i>al límite <i class="hi"></i>sobrecargado</span></div>
  <div class="wscroll"><div class="wl"><div class="wrow whead"><span></span><span>Persona</span>${weeks.map(w=>`<span class="mono">${esc(P.fmtDate(w))}</span>`).join('')}</div>${rows||'<p class="cap">Sin personas en este departamento.</p>'}</div></div>`};

/* ---------- arrastre en kanban ---------- */
/* Reordenar clientes: mantener presionado (o tomar el agarre) y arrastrar. */
P.clientDrag=root=>{let d=null,justDragged=false;
  const rows=()=>[...root.querySelectorAll('.crow')].filter(r=>r!==d.el);
  const start=()=>{d.on=true;P.dragging=true;getSelection()?.removeAllRanges();document.activeElement?.blur?.();
    const g=document.createElement('div');g.className='cghost';g.innerHTML=`<span class="gbar" style="background:${d.el.querySelector('.gbar').style.background}"></span><b></b>`;g.querySelector('b').textContent=d.name;
    document.body.appendChild(g);d.g=g;d.el.classList.add('cph');document.body.classList.add('cdragging');
    const ln=document.createElement('div');ln.className='cdrop';document.body.appendChild(ln);d.ln=ln;navigator.vibrate?.(12);place(d.lx,d.ly)};
  const place=(x,y)=>{d.lx=x;d.ly=y;d.g.style.transform=`translate(${x-d.ox}px,${y-22}px) rotate(-1.2deg) scale(1.03)`;
    let best=null;for(const r of rows()){const b=r.getBoundingClientRect();if(y>=b.top-1&&y<=b.bottom+1){best={r,after:y>b.top+b.height/2,b};break}}
    if(!best){const all=rows();if(all.length){const f=all[0].getBoundingClientRect(),l=all[all.length-1].getBoundingClientRect();if(y<f.top)best={r:all[0],after:false,b:f};else if(y>l.bottom)best={r:all[all.length-1],after:true,b:l}}}
    d.t=best;if(best){const tb=root.querySelector('.ctbl')?.getBoundingClientRect()||best.b,vis=root.querySelector('.tscroll')?.getBoundingClientRect()||tb;
      Object.assign(d.ln.style,{display:'block',top:(best.after?best.b.bottom:best.b.top)-1+'px',left:Math.max(tb.left,vis.left)+'px',width:Math.min(tb.right,vis.right)-Math.max(tb.left,vis.left)+'px'})}else d.ln.style.display='none';
    if(y<70)scrollBy(0,-12);else if(y>innerHeight-60)scrollBy(0,12)};
  root.addEventListener('pointerdown',e=>{if(e.button>0)return;const el=e.target.closest('.crow');if(!el)return;
    const onGrip=!!e.target.closest('.grip');if(!onGrip&&e.target.closest('button,a,.notec,.cell:not(.first)'))return;
    const r=el.getBoundingClientRect(),inp=el.querySelector('.cname');
    d={el,id:el.dataset.c,dept:el.dataset.d||'',name:inp?.value||'',sx:e.clientX,sy:e.clientY,lx:e.clientX,ly:e.clientY,ox:Math.min(e.clientX-r.left,120),on:false,touch:e.pointerType!=='mouse'};
    if(onGrip){e.preventDefault();start()}else d.timer=setTimeout(()=>{if(d&&!d.on)start()},d.touch?320:260)});
  addEventListener('pointermove',e=>{if(!d)return;if(!d.on){if(Math.hypot(e.clientX-d.sx,e.clientY-d.sy)>(d.touch?10:5)){clearTimeout(d.timer);d=null}return}e.preventDefault();place(e.clientX,e.clientY)});
  addEventListener('touchmove',e=>{if(d&&d.on)e.preventDefault()},{passive:false});
  addEventListener('selectstart',e=>{if(d&&d.on)e.preventDefault()});
  const end=cancel=>{if(!d)return;clearTimeout(d.timer);if(!d.on){d=null;return}
    const t=d.t,id=d.id,dept=d.dept;d.g.remove();d.ln.remove();d.el.classList.remove('cph');document.body.classList.remove('cdragging');d=null;P.dragging=false;justDragged=true;setTimeout(()=>justDragged=false,80);
    if(!cancel&&t&&t.r.dataset.c!==id){P.moveClient(dept,id,t.r.dataset.c,t.after)}P.onChange()};
  addEventListener('pointerup',()=>end(false));addEventListener('pointercancel',()=>end(true));
  addEventListener('keydown',e=>{if(e.key==='Escape'&&d&&d.on)end(true)});
  root.addEventListener('click',e=>{if(justDragged&&e.target.closest('.crow')){e.preventDefault();e.stopPropagation()}},true)};
P.kanbanDrag=root=>{let d=null,justDragged=false;
  const start=()=>{d.on=true;P.dragging=true;const g=d.el.cloneNode(true);g.classList.add('ghost');g.style.width=d.w+'px';document.body.appendChild(g);d.g=g;d.el.classList.add('ph');document.body.classList.add('dragging');place(d.sx,d.sy)};
  const place=(x,y)=>{d.vx=d.vx*.7+(x-d.lx)*.3;d.lx=x;const rot=Math.max(-14,Math.min(14,d.vx*1.4));d.g.style.transform=`translate(${x-d.ox}px,${y-d.oy}px) perspective(800px) rotate(${rot}deg) rotateX(8deg) scale(1.07)`;
    const col=document.elementFromPoint(x,y)?.closest('.col');if(d.over!==col){d.over?.classList.remove('over');col?.classList.add('over');d.over=col}
    const bw=$('#bw');if(bw){const br=bw.getBoundingClientRect();if(x<br.left+50)bw.scrollLeft-=14;else if(x>br.right-50)bw.scrollLeft+=14}};
  root.addEventListener('pointerdown',e=>{const el=e.target.closest('.card');if(!el||e.button>0)return;const r=el.getBoundingClientRect();
    d={id:el.dataset.id,el,sx:e.clientX,sy:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,w:r.width,on:false,touch:e.pointerType!=='mouse',lx:e.clientX,vx:0,over:null};
    if(d.touch)d.timer=setTimeout(()=>{if(d&&!d.on){start();navigator.vibrate?.(15)}},280)});
  addEventListener('pointermove',e=>{if(!d)return;const dist=Math.hypot(e.clientX-d.sx,e.clientY-d.sy);
    if(!d.on){if(d.touch){if(dist>10){clearTimeout(d.timer);d=null}return}if(dist>6)start();else return}place(e.clientX,e.clientY)});
  addEventListener('touchmove',e=>{if(d&&d.on)e.preventDefault()},{passive:false});
  const end=(e,cancel)=>{if(!d)return;clearTimeout(d.timer);if(!d.on){d=null;return}
    const k=cancel?null:d.over?.dataset.k,c=P.S.cards[d.id],pt={x:e.clientX,y:e.clientY};
    d.over?.classList.remove('over');d.g.remove();d.el.classList.remove('ph');document.body.classList.remove('dragging');d=null;P.dragging=false;justDragged=true;setTimeout(()=>justDragged=false,60);
    if(k&&c&&k!==c.st){if(!P.me)P.toast('Elige tu nombre arriba para ver tus puntos',null);P.setStatus(c,k,pt)}else P.onChange()};
  addEventListener('pointerup',e=>end(e,false));addEventListener('pointercancel',e=>end(e,true));
  root.addEventListener('click',e=>{const el=e.target.closest('.card');if(el&&!justDragged)P.openPanel(el.dataset.id)},true);
  let tilted=null;const untilt=x=>{if(x)['--rx','--ry','--mx','--my'].forEach(p=>x.style.removeProperty(p))};
  root.addEventListener('pointermove',e=>{if(d||e.pointerType!=='mouse'||P.reduce)return;const el=e.target.closest('.card');if(tilted!==el){untilt(tilted);tilted=el}if(!el)return;const r=el.getBoundingClientRect(),fx=(e.clientX-r.left)/r.width,fy=(e.clientY-r.top)/r.height;el.style.setProperty('--ry',(fx-.5)*8+'deg');el.style.setProperty('--rx',(.5-fy)*6+'deg');el.style.setProperty('--mx',fx*100+'%');el.style.setProperty('--my',fy*100+'%')});
  root.addEventListener('pointerleave',()=>{untilt(tilted);tilted=null})};

/* ---------- arrastre en Gantt ---------- */
P.ganttDrag=root=>{let g=null;
  root.addEventListener('pointerdown',e=>{const b=e.target.closest('.gbar2');if(!b||e.button>0)return;const c=P.S.cards[b.dataset.gid];if(!c)return;
    g={b,c,x0:e.clientX,mode:e.target.classList.contains('gh')?'end':'move',left:parseFloat(b.style.left),w:parseFloat(b.style.width),moved:false};b.setPointerCapture(e.pointerId);P.dragging=true;e.preventDefault()});
  root.addEventListener('pointermove',e=>{if(!g)return;const W=P.V.zoom,dd=Math.round((e.clientX-g.x0)/W);if(Math.abs(e.clientX-g.x0)>3)g.moved=true;g.dd=dd;
    if(g.mode==='move')g.b.style.left=(g.left+dd*W)+'px';else g.b.style.width=Math.max(W,g.w+dd*W)+'px'});
  const up=()=>{if(!g)return;const {c,dd,mode,moved}=g;g=null;P.dragging=false;
    if(!moved){P.openPanel(c.id);return}
    if(!dd){P.onChange();return}
    if(mode==='move')P.edit(c,{start:P.addD(c.start,dd),due:P.addD(c.due,dd)},`movió el cronograma ${dd>0?'+':''}${dd} día(s)`);
    else{const due=P.addD(c.due,dd);P.edit(c,{due:due<c.start?c.start:due},'cambió la fecha límite a '+P.fmtDate(due<c.start?c.start:due))}};
  root.addEventListener('pointerup',up);root.addEventListener('pointercancel',up)};
})();
