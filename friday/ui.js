/* Interfaz: barra lateral, encabezado, panel de tarea, menús, automatizaciones, columnas, equipo y arranque. */
(()=>{
const P=window.P2,{esc,$,$$}=P;
const VIEWS=[['clients','Clientes'],['kanban','Kanban'],['workload','Carga de trabajo'],['charts','Métricas']];
const MORE=[['table','Tabla'],['calendar','Calendario'],['gantt','Gantt']];
let askedWho=false,shellKey='',pendingView=false,panelId=null,panelTab='upd',lastMine=null;


/* ---------- render principal ---------- */
const isBoard=()=>P.V.board===P.TAB;
/* Los tableros (creativos.html) se muestran en un marco; su lista está en el menú principal */
const isCre=()=>P.V.board===P.TAB;
/* «Todos los clientes» muestra su propio tablero, con el mismo formato que los meses del calendario */
const isFr=()=>isCre()||isCli();
let irA='';/* tablero pendiente de abrir */
const marco=()=>$('#cre iframe'),FT=()=>{try{const f=marco()?.contentWindow.F;return f&&f.listo?f:null}catch(e){return null}};
const ultimoTab=()=>{try{return JSON.parse(localStorage.getItem('fr-last'))||''}catch(e){return ''}};
const rutaTab=h=>{if(!/^b\/./.test(h)&&h!=='tableros'&&h!=='creativos')return false;if(h.split('/')[1]===P.OCULTO){history.replaceState(null,'','#semana');P.V.board='semana';return true}P.V.board=P.TAB;irA=h.startsWith('b/')?h:'';if(irA)P.V.tab=irA.split('/')[1];return true};
/* El tablero avisa dónde está para marcarlo en el menú y dejar su enlace en la barra del navegador */
P.enTablero=(cur,S)=>{P.arbol=S;P.V.tab=cur.b;const h='b/'+cur.b+(cur.v!=='main'||cur.item?'/'+cur.v:'')+(cur.item?'/'+cur.item:'');
  if(isCre()&&cur.b&&decodeURIComponent(location.hash.slice(1))!==h)history.replaceState(null,'','#'+h);if(!P.dragging)renderSide()};
P.menuTableros=()=>{if(P.live)renderSide()};
const irTarea=(id,ms)=>{location.hash=P.TAREAS;setTimeout(()=>P.openPanel(id),ms||60)};
function syncCre(){const m=$('#main');if(!m)return;
  if(isCre()&&irA){const f=marco();if(f){if(FT()){const l=f.contentWindow.location;l.replace(l.href.split('#')[0]+'#'+irA)}else f.src='creativos.html?v=21#'+irA}}
  [['#cre',isCre(),'creativos.html?v=21'+(irA?'#'+irA:''),'Tableros'],['#cli',isCli(),'creativos.html?ws=clientes&v=21','Todos los clientes']].forEach(([s,on,src,tt])=>{const c=$(s);if(!c)return;if(on&&!c.firstChild)c.innerHTML=`<iframe src="${src}" title="${tt}"></iframe>`;if(on)c.style.height=Math.max(320,innerHeight-($('.top')?$('.top').offsetHeight:66))+'px';c.hidden=!on});
  if(isCre())irA='';m.hidden=isFr()}
addEventListener('resize',()=>{if(isFr())syncCre()});
const isCli=()=>P.V.board==='clientes';const isMy=()=>P.V.board==='midia';const isEz=()=>P.V.board==='enfoque';const isSem=()=>P.V.board==='semana';const isDz=()=>P.V.board==='desempeno';const isKz=()=>P.V.board==='kpis';
const editing=()=>{const a=document.activeElement;return a&&$('#view')?.contains(a)&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT')&&a.type!=='checkbox'};
P.onChange=()=>{P.applyLabels();if(window.Fotos)Fotos.css(P.S.team);if(P.dragging){pendingView=true;return}
  if(!['resumen','clientes','midia','enfoque','semana','desempeno','kpis',P.TAB].includes(P.V.board))P.V.board='resumen';
  renderSide();renderTop();
  syncCre();
  if(isFr()){shellKey=isCre()?'cre':'cli'}else{
  const key=P.V.board+'|'+(isBoard()?P.V.view:'');
  if(key!==shellKey){shellKey=key;renderShell()}else renderHead();
  if(editing()){pendingView=true}else renderView();}
  if(panelId)renderPanel();
  renderBulk();  if($('#dAuto').open)renderAutos();if($('#dTeam').open){if($('#teamList').contains(document.activeElement))pendingTeam=true;else renderTeam()}};
addEventListener('focusout',()=>setTimeout(()=>{if(pendingView&&!editing()&&!P.dragging){pendingView=false;renderView()}},0));
function renderSide(){
  const mine=P.me?P.cards().filter(c=>c.st!=='approved'&&((P.isOf(c,P.me)&&c.st!=='client'&&c.st!=='review'&&c.due&&c.due<=P.today())||(c.st==='review'&&c.rev===P.me))).length:0;
  const nav=$('#nav'),h=`<a href="#mi-dia" title="Mi día" class="${isMy()?'on':''}"><svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/></svg>Mi día<span class="riskb">${mine||''}</span></a><a href="#enfoque" title="Enfoque" class="${isEz()?'on':''}"><svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="9" r="5.5"/><path d="M8 6v3l2 1.5M6.5 1.5h3"/></svg>Enfoque${P.me&&P.focusOf(P.me)?'<i class="sd ezdot"></i>':''}</a><p class="navcap">General</p><a href="#semana" title="Semana del equipo" class="${isSem()?'on':''}"><svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="1.6"/><path d="M2 6.5h12M5.2 1.6v2.6M10.8 1.6v2.6M6 6.5V14M10 6.5V14"/></svg>Semana del equipo</a><a href="#resumen" title="Resumen general" class="${P.V.board==='resumen'?'on':''}"><svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1.2"/><rect x="9" y="2" width="5" height="5" rx="1.2"/><rect x="2" y="9" width="5" height="5" rx="1.2"/><rect x="9" y="9" width="5" height="5" rx="1.2"/></svg>Resumen general</a>${P.esAdmin&&P.esAdmin()?`<a href="#desempeno" title="Desempeño" class="${isDz()?'on':''}"><svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 13.5h11M4.5 11V8M8 11V3.5M11.5 11V6"/></svg>Desempeño</a>`:''}${P.kpis&&P.kpis.visible()?`<a href="#kpis" title="KPIs del equipo" class="${isKz()?'on':''}"><svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6"/><circle cx="8" cy="8" r="2.2"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2"/></svg>KPIs del equipo</a>`:''}<a href="#clientes" title="Todos los clientes" class="${isCli()?'on':''}"><svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="5" width="12" height="8.5" rx="1.6"/><path d="M5.8 5V3.6c0-.6.5-1.1 1.1-1.1h2.2c.6 0 1.1.5 1.1 1.1V5M2 8.8h12"/></svg>Todos los clientes</a>${menuTab()}`;
  if(nav.dataset.h===h)return;nav.dataset.h=h;const y=$('.ntree',nav)?.scrollTop||0;nav.innerHTML=h;
  const t=$('.ntree',nav),on=$('.ntree .on',nav);if(t){t.scrollTop=y;if(on&&nav.dataset.tab!==P.V.tab){nav.dataset.tab=P.V.tab;on.scrollIntoView({block:'nearest'})}}}
/* ---------- tableros en el menú principal ---------- */
const TI={b:'<svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2.8" width="12" height="10.4" rx="1.6"/><path d="M6 2.8v10.4"/></svg>',f:'<svg class="nf-c" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6l3.5 4 3.5-4z"/></svg>',d:'<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="3.5" cy="8" r="1.2"/><circle cx="8" cy="8" r="1.2"/><circle cx="12.5" cy="8" r="1.2"/></svg>'};
const pliegues=()=>{try{return JSON.parse(localStorage.getItem('fr-folds'))||{}}catch(e){return {}}};
/* En el menú, los nombres escritos todo en mayúsculas se leen «Planificación General PM»; el tablero conserva el suyo. */
const MINUS=['de','del','la','las','el','los','y','en','a'];
const bonito=n=>n!==n.toUpperCase()||!/[A-ZÁÉÍÓÚÑ]{4}/.test(n)?n:n.split(' ').map((w,i)=>MINUS.includes(w.toLowerCase())&&i?w.toLowerCase():w.length<4?w:w[0]+w.slice(1).toLowerCase()).join(' ');
const esMes=n=>{const d=new Date();return n.trim().toLowerCase()===d.toLocaleDateString('es',{month:'long'})+' '+d.getFullYear()};
/* Una carpeta larga empieza cerrada; cerrada, sigue mostrando el mes en curso y el tablero abierto. */
const cerrada=(n,fo)=>fo[n.id]===undefined?n.kids.length>6:!!fo[n.id];
function menuTab(){const S=P.arbol||P.puente?.S||{mw:{},mb:{}},w=S.mw.creativa,fo=pliegues();if(!w)return '';
  const pts=(k,id,n)=>`<button type="button" class="npt" data-act="tabmenu" data-k="${k}" data-t="${esc(id)}" aria-label="Opciones de ${esc(n)}" title="Opciones">${TI.d}</button>`;
  const tb=id=>{const b=S.mb[id];return b&&!b.z&&id!==P.OCULTO?`<div class="nr"><a href="#b/${esc(id)}" title="${esc(b.name)}" class="${isCre()&&P.V.tab===id?'on':''}">${TI.b}<span>${esc(bonito(b.name))}</span>${esMes(b.name)?'<em>Este mes</em>':''}</a>${pts('b',id,b.name)}</div>`:''};
  return `<div class="ncapr"><p class="navcap">Tableros</p><button type="button" class="npt" data-act="tabmenu" data-k="+" aria-label="Agregar tablero o carpeta" title="Agregar tablero o carpeta"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button></div><a href="#tableros" class="nmini${isCre()?' on':''}" title="Tableros">${TI.b}</a><div class="ntree">${[...(w.tree||[])].sort((a,b)=>(a.f!=null)-(b.f!=null)).map(n=>n.f!=null?`<div class="nr"><button type="button" class="nfo" data-act="tabfold" data-t="${esc(n.id)}" aria-expanded="${!cerrada(n,fo)}" title="${esc(n.f)}">${TI.f}<span>${esc(bonito(n.f))}</span></button>${pts('f',n.id,n.f)}</div>${(x=>x||!cerrada(n,fo)?`<div class="nk">${x||'<small>Carpeta vacía</small>'}</div>`:'')(n.kids.filter(id=>!cerrada(n,fo)||(isCre()&&P.V.tab===id)||esMes(S.mb[id]?.name||'')).map(tb).join(''))}`:tb(n.b)).join('')||'<small>Aún no hay tableros.</small>'}</div>`}
/* El menú de cada tablero lo dibuja el propio tablero, al lado de su nombre */
async function tabMenu(btn){const k=btn.dataset.k,id=btn.dataset.t||'',top=btn.getBoundingClientRect().top;document.body.classList.remove('navopen');
  if(!isCre()){location.hash=k==='b'?'b/'+id:'tableros';await new Promise(ok=>setTimeout(ok,150))}
  for(let i=0;i<150&&!FT();i++)await new Promise(ok=>setTimeout(ok,100));
  const F=FT(),f=marco();if(!F||!isCre())return;f.contentWindow.focus();F.menuLateral(k,id,top-f.getBoundingClientRect().top)}
const cerrarAj=()=>{const m=$('#sfm');if(m&&!m.hidden){m.hidden=true;$('#bAj').setAttribute('aria-expanded',false)}};
document.addEventListener('click',e=>{if(!e.target.closest('#bAj,#bSound,#bSalir'))cerrarAj()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sfm').hidden){cerrarAj();$('#bAj').focus()}});
addEventListener('blur',cerrarAj);
document.addEventListener('pointerdown',()=>{const F=FT();if(F)F.closePop()},true);
document.addEventListener('contextmenu',e=>{const r=e.target.closest?.('#nav .nr'),b=r&&r.querySelector('.npt');if(b){e.preventDefault();tabMenu(b)}});
function renderTop(){
  const sel=$('#who'),linked=P.uidMe&&P.live?P.members().find(m=>m.uid===P.uidMe):null;
  if(linked&&P.me!==linked.id){P.me=linked.id;lastMine=null;try{localStorage.setItem('p2m-me',P.me)}catch(x){}}
  const idMode=!!(P.uidMe&&P.live);document.body.classList.toggle('idmode',idMode);
  if(idMode){const chip=$('#meChip');const h=linked?`${P.av(linked.id,'sm')}<span>${esc(linked.name.split(' ')[0])}</span>`:'<span class="nolink">Cuenta sin vincular</span>';if(chip.dataset.h!==h){chip.innerHTML=h;chip.dataset.h=h}chip.classList.toggle('can',!!linked&&canFoto(linked));chip.dataset.m=linked?linked.id:'';if(linked){chip.tabIndex=0;chip.setAttribute('role','button')}chip.title=linked?`Entraste como ${linked.name} (${P.areaN(linked.area)}). Clic para cambiar tu foto`:'Tu cuenta aún no está en el equipo. Pide al administrador que te vincule en «Equipo».'}
  if(idMode&&!linked&&P.canAdmin&&!askedWho&&!P.members().some(m=>m.uid)&&!document.querySelector('dialog[open]')){askedWho=true;renderTeam();$('#dTeam').showModal()}
  const opts=linked?`<option value="${esc(linked.id)}">${esc(linked.name)}</option>`:'<option value="">Elige tu nombre</option>'+P.members().filter(m=>!(P.uidMe&&P.live)||!m.uid).map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
  if(sel.dataset.o!==opts){sel.innerHTML=opts;sel.dataset.o=opts}sel.disabled=!!linked;sel.title=linked?'Tu cuenta está vinculada a este nombre':'';sel.value=P.mem(P.me)?P.me:'';
  if(P.uidMe&&P.live&&!linked)P.me='';
  const v=P.me?P.score(P.me):0,el=$('#myPts');
  if(lastMine===null||P.reduce||lastMine===v){el.textContent=v}else{const from=lastMine,t0=performance.now();const step=t=>{const k=Math.min(1,(t-t0)/800);el.textContent=Math.round(from+(v-from)*k);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step);const p=$('#purse');p.classList.remove('bump');void p.offsetWidth;p.classList.add('bump')}
  lastMine=v;{const r=P.ranked(),i=r.findIndex(x=>x.m.id===P.me);$('#purse').title=!P.me?'Tus puntos del mes':i===0?`${v} puntos: vas primero en el mes`:i>0?`${v} puntos: te faltan ${r[0].p-v+1} para el primer lugar`:`${v} puntos este mes`}
  const un=Object.values(P.S.notes).filter(n=>n.to===P.me&&!n.read).length;$('#bellN').textContent=un||'';$('#bell').classList.toggle('has',!!un);
  $('#crumb').innerHTML='<span>Pra2media</span><i>/</i>'+esc(isBoard()?((P.arbol||P.puente?.S)?.mb[P.V.tab]?.name||'Tableros'):isCli()?'Todos los clientes':isMy()?'Mi día':isEz()?'Enfoque':isSem()?'Semana del equipo':isDz()?'Desempeño':isKz()?'KPIs del equipo':'Resumen general');
  if($('#notes').classList.contains('on'))renderNotes();avisosNuevos()}
function renderShell(){
  const m=$('#main');
  if(isCli()){m.innerHTML=`<div class="bhead" id="bhead"></div>
  <div class="tools"><span class="split"><button class="btn main" data-act="cnew">Agregar cliente</button><button class="btn main sp" data-act="newmenu" aria-label="Más opciones para agregar"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span>
    <label class="srch tb"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5L14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg><input id="q" type="search" placeholder="Buscar" value="${esc(P.V.q)}" aria-label="Buscar clientes o canales"></label>
    <label class="tb"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 7.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM3 14c.6-2.6 2.6-4 5-4s4.4 1.4 5 4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><select id="fPerson" aria-label="Filtrar por persona"></select></label>
    <label class="tb"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2.5 3h11L9.5 8.5v4l-3 1.5V8.5z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><select id="fCst" aria-label="Filtrar por estado"><option value="all">Filtrar</option>${P.CLI.map(s=>`<option value="${s.k}">${s.n}</option>`).join('')}</select></label></div>
  <div id="view" class="v-clients"></div>`;
    $('#q').addEventListener('input',e=>{P.V.q=e.target.value;renderView()});
    $('#fPerson').addEventListener('change',e=>{P.V.person=e.target.value;renderView()});
    $('#fCst').addEventListener('change',e=>{P.V.cst=e.target.value;renderView()});
    renderHead();return}
  if(!isBoard()){m.innerHTML=`<div id="view" class="${isMy()||isEz()?'vmy':'vres'}"></div>`;return}
  m.innerHTML=`<div class="bhead" id="bhead"></div>
  <nav class="tabs" role="tablist">${[...VIEWS,...MORE.filter(([k])=>k===P.V.view)].map(([k,n])=>`<button role="tab" aria-selected="${P.V.view===k}" class="${P.V.view===k?'on':''}" data-act="view" data-v="${k}">${n}</button>`).join('')}<button class="more" data-act="more" aria-haspopup="menu">Más <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></nav>
  <button class="fab" data-act="new" aria-label="Nueva tarea"><svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button><div class="tools"><span class="split"><button class="btn main" data-act="new">${P.V.view==='clients'?'Agregar cliente':'Nueva tarea'}</button><button class="btn main sp" data-act="newmenu" aria-label="Más opciones para agregar"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span>
    <label class="srch tb"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5L14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg><input id="q" type="search" placeholder="Buscar" value="${esc(P.V.q)}" aria-label="Buscar tareas"></label>
    <label class="tb"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 7.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM3 14c.6-2.6 2.6-4 5-4s4.4 1.4 5 4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><select id="fPerson" aria-label="Filtrar por persona"></select></label>
    ${P.V.view==='clients'?`<label class="tb"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2.5 3h11L9.5 8.5v4l-3 1.5V8.5z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><select id="fCst" aria-label="Filtrar por estado"><option value="all">Filtrar</option>${P.CLI.map(s=>`<option value="${s.k}">${s.n}</option>`).join('')}</select></label>`:''}
    ${P.V.view==='table'?`<label class="tb"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2.5 3h11v4h-11zM2.5 9h11v4h-11z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><select id="fGroup" aria-label="Agrupar por"><option value="client">Agrupar por cliente</option><option value="st">Agrupar por estado</option><option value="owner">Agrupar por responsable</option></select></label>`:''}</div>
  <div id="view" class="v-${P.V.view}"></div>`;
  $('#q').addEventListener('input',e=>{P.V.q=e.target.value;renderView()});
  $('#fPerson').addEventListener('change',e=>{P.V.person=e.target.value;renderView()});
  $('#fGroup')?.addEventListener('change',e=>{P.V.groupBy=e.target.value;P.saveV();renderView()});
  $('#fCst')?.addEventListener('change',e=>{P.V.cst=e.target.value;renderView()});
  renderHead()}
function renderHead(){
  if(isFr())return;
  if(isCli()){const cl=P.clientList(),cnt=k=>cl.filter(c=>c.st===k).length;
    $('#bhead').innerHTML=`<div class="bh-l"><h1>Todos los clientes</h1><p><span class="stat"><b>${cl.length}</b> clientes</span><span class="st bad">${cnt('rojo')} en riesgo</span><span class="st mid">${cnt('amarillo')} en atención</span><span class="st ok">${cnt('verde')} al día</span></p></div>`;
    const fp=$('#fPerson');const po='<option value="">Persona</option>'+P.members().map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');if(fp.dataset.o!==po){fp.innerHTML=po;fp.dataset.o=po}fp.value=P.V.person;$('#fCst').value=P.V.cst||'all';return}
  if(!isBoard())return;const a=P.V.board,b=P.boss(a),team=P.members(a);
  const probs=P.cards().filter(c=>c.dept===a).map(c=>P.issue(c)).filter(Boolean).length,lvl=probs===0?['ok','Al día']:probs<3?['mid','Atención']:['bad','Trabado'];
  const autos=Object.values(P.S.autos).filter(r=>r.on&&(r.dept==='*'||r.dept===a)).length;
  $('#bhead').innerHTML=`<div class="bh-l"><h1>${esc(a)}</h1><span class="st ${lvl[0]}">${lvl[1]}</span><span class="stat lead">${b?'Liderado por '+esc(b.name):'Sin jefe asignado'}</span></div>
    <div class="bh-r"><span class="team" title="${esc(team.map(m=>m.name).join(', '))}">${team.slice(0,6).map(m=>P.av(m.id,'sm2')).join('')}</span><button class="btn auto" data-act="autos"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M9 1.5L3 9h4.5L7 14.5 13 7H8.5z" fill="currentColor"/></svg>Automatizar <b>${autos}</b></button></div>`;
  const fp=$('#fPerson');const po='<option value="">Persona</option>'+P.members(a).map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');if(fp.dataset.o!==po){fp.innerHTML=po;fp.dataset.o=po}fp.value=P.V.person;
  const fg=$('#fGroup');if(fg)fg.value=P.V.groupBy;const fc=$('#fCst');if(fc)fc.value=P.V.cst||'all'}
/* Desplazamiento horizontal: todos los grupos se mueven juntos, como un solo tablero, y no vuelve al inicio al editar. */
const hx=()=>{const t=document.querySelector('#view .tscroll');return t?t.scrollLeft:0};
let hsync=false;const hset=x=>{hsync=true;document.querySelectorAll('#view .tscroll').forEach(t=>{t.scrollLeft=x});requestAnimationFrame(()=>{hsync=false})};
document.addEventListener('scroll',e=>{const t=e.target;if(hsync||!t.classList?.contains('tscroll'))return;hsync=true;const x=t.scrollLeft;document.querySelectorAll('#view .tscroll').forEach(o=>{if(o!==t&&o.scrollLeft!==x)o.scrollLeft=x});requestAnimationFrame(()=>{hsync=false})},true);
/* Ajustar el ancho de columnas arrastrando el borde del encabezado. Solo cambia esa columna; lo demás se queda en su sitio. */
document.addEventListener('pointerdown',e=>{const h=e.target.closest?.('.colrs');if(!h)return;e.preventDefault();e.stopPropagation();
  const key=h.dataset.ck,cell=h.parentElement,sub=key.startsWith('s|');const row=cell.parentElement,idx=[...row.children].indexOf(cell);
  const grids=sub?[...document.querySelectorAll('#view .cs-in')]:[...document.querySelectorAll(`#view .tgrid[data-tk="${CSS.escape(cell.closest('.tgrid').dataset.tk)}"]`)];
  const prop=sub?'--stpl':'--tpl',x0=e.clientX,w0=cell.getBoundingClientRect().width,min=/first|\|2$/.test(key)?140:56;
  document.body.classList.add('colresizing');h.classList.add('on');let w=w0;
  const mv=ev=>{w=Math.round(Math.max(min,Math.min(900,w0+ev.clientX-x0)));grids.forEach(g=>{const parts=getComputedStyle(g).getPropertyValue(prop).trim().split(/\s+/);if(parts[idx]!=null){parts[idx]=w+'px';g.style.setProperty(prop,parts.join(' '))}})};
  const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);document.body.classList.remove('colresizing');h.classList.remove('on');if(Math.abs(w-w0)>1){P.colw[key]=w;P.saveColw()}};
  addEventListener('pointermove',mv);addEventListener('pointerup',up)},true);
document.addEventListener('dblclick',e=>{const h=e.target.closest?.('.colrs');if(!h)return;delete P.colw[h.dataset.ck];P.saveColw();pendingView=false;renderView()});
function renderView(){const v=$('#view');if(!v||isFr())return;
  if(isCli()){const tl=hx();v.innerHTML=P.views.clients();hset(tl);return}
  if(!isBoard()){if(isSem()){const c0=$('.sem-cal'),y=$('.sem-list')?.scrollTop||0,x=c0?.scrollLeft||0,g=$('.sem-g')?.scrollLeft||0;v.innerHTML=P.views.semana();const c1=$('.sem-cal'),h1=$('.sem-th.hoy');{const l1=$('.sem-list');if(l1)l1.scrollTop=y}c1.scrollLeft=c0&&c0.firstElementChild.className===c1.firstElementChild.className?x:h1?h1.offsetLeft-c1.offsetLeft-(c1.querySelector('.sem-who')?.offsetWidth||0):0;$('.sem-g').scrollLeft=g;return}
  if(isKz()&&P.kpis){P.kpis.pintar(v);return}
  v.innerHTML=isEz()?P.views.enfoque():isMy()?P.views.myday():isDz()?P.views.desempeno():P.views.resumen();popRender();return}
  const bw=$('#bw'),sl=bw?bw.scrollLeft:0,gr=$('#gright'),gl=gr?gr.scrollLeft:null;
  const tl=hx();
  v.innerHTML=P.V.view==='clients'?P.views.deptClients(P.V.board):P.views[P.V.view](P.V.board);
  if(P.V.view==='clients'||P.V.view==='table')hset(tl);
  if($('#bw'))$('#bw').scrollLeft=sl;
  if($('#gright')){const g=$('#gright');g.scrollLeft=gl!=null?gl:Math.max(0,($('.gtoday')?.offsetLeft||0)-g.clientWidth*.35)}}
P.render=()=>{shellKey='';P.onChange()};

/* ---------- rutas ---------- */
const route=()=>{const h=location.hash.slice(1);if(/^aviso\//.test(h)){const n=P.S.notes[h.slice(6)];if(!(n&&n.to===P.me&&abrirAviso(n))){if(!n||n.to!==P.me)P.toast('Ese aviso ya no está disponible',null);location.hash='mi-dia'}return}if(!h||h==='resumen'){P.V.board='resumen'}else if(h==='mi-dia'){P.V.board='midia'}else if(h==='enfoque'||h==='semana'||h==='desempeno'){P.V.board=h}else if(P.kpis&&(h==='kpis'||h.indexOf('kpis/')===0)){P.V.board='kpis';P.kpis.ruta(h)}else if(h==='clientes'){P.V.board='clientes'}else if(!rutaTab(decodeURIComponent(h))){if(P.depts().length)P.V.board='resumen';else P.V.pendingHash=h}
  P.V.person='';P.saveV();closePanel();P.onChange();scrollTo({top:0})};
addEventListener('hashchange',route);

/* ---------- menú emergente ---------- */
let menuPick=null;
P.menu=(anchor,items,onPick,title)=>{const m=$('#menu');m.classList.remove('lblm','ledit');m.onclick=null;m.oninput=null;menuPick=onPick;
  m.innerHTML=(title?`<p class="mt">${esc(title)}</p>`:'')+items.map((it,i)=>it.sep?'<hr class="msep">':`<button data-i="${i}" class="${it.on?'on':''}${it.danger?' danger':''}" ${it.c?`style="--c:${it.c};--i:${it.ink||'#fff'}"`:''}>${it.c?`<span class="sw">${esc(it.label)}</span>`:it.html||esc(it.label)}</button>`).join('');
  m.hidden=false;const r=anchor.getBoundingClientRect(),mw=m.offsetWidth,mh=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(innerWidth-mw-8,r.left))+'px';m.style.top=(r.bottom+mh+8>innerHeight?Math.max(8,r.top-mh-6):r.bottom+6)+'px';
  m._items=items;m.querySelector('button')?.focus()};
let closeMenu=()=>{$('#menu').hidden=true;menuPick=null};
/* Menús con teclado: flechas, Enter, números 1-9 y escribir para saltar a la opción. */
$('#menu').addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'){if(e.key==='Enter'){e.preventDefault();$('#menu [data-le=save]')?.click()}return}const bs=[...$('#menu').querySelectorAll('button[data-i]')];if(!bs.length)return;const i=bs.indexOf(document.activeElement);
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();return}
  if(e.key==='Home'||e.key==='End'){e.preventDefault();bs[e.key==='Home'?0:bs.length-1].focus();return}
  if(e.key==='Tab'){closeMenu();return}
  if(/^[1-9]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey){const b=bs[+e.key-1];if(b){e.preventDefault();b.click()}return}
  if(e.key.length===1&&/\S/.test(e.key)){const k=e.key.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const txt=b=>b.textContent.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const order=[...bs.slice(i+1),...bs.slice(0,i+1)];const hit=order.find(b=>txt(b).startsWith(k))||order.find(b=>txt(b).split(/\s+/).some(w=>w.startsWith(k)));if(hit){e.preventDefault();hit.focus()}}});
$('#menu').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;const it=$('#menu')._items[+b.dataset.i];const f=menuPick;closeMenu();f&&f(it.v,b)});
addEventListener('pointerdown',e=>{if(!$('#menu').hidden&&!e.target.closest('#menu'))closeMenu();if($('#notes').classList.contains('on')&&!e.target.closest('#notes,#bell'))$('#notes').classList.remove('on')},true);
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#menu').hidden)closeMenu();else if(panelId&&!document.querySelector('dialog[open]'))closePanel()}});
const people=(a,cur,blank)=>[...(blank?[{v:'',label:blank,html:`<span class="av empty sm"></span> ${esc(blank)}`}]:[]),...P.members().map(m=>({v:m.id,on:m.id===cur,html:`${P.av(m.id,'sm')} ${esc(m.name)} <small>${esc(P.areaN(m.area))}</small>`}))];
const ptOf=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}};

/* ---------- acciones (delegadas) ---------- */
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t)return;const act=t.dataset.act,id=t.dataset.id,c=id?P.S.cards[id]:null;
  if(t.tagName==='INPUT'&&t.type!=='checkbox'&&t.type!=='button')return;
  switch(act){
  case 'open':e.preventDefault();P.openPanel(id,t.dataset.tab);break;
  case 'ci-ed':P.V.ciEd=true;P.render();document.querySelector('#ciBlock')?.focus();break;
  case 'fr-all':P.V.frAll=!P.V.frAll;P.render();document.querySelector('.frmas')?.focus({preventScroll:true});break;
  case 'viejas':P.V.viejas=!P.V.viejas;P.render();document.querySelector('[data-act=viejas]')?.focus({preventScroll:true});break;
  case 'go':location.hash=P.TAREAS;break;
  case 'view':P.V.view=t.dataset.v;P.saveV();P.onChange();break;
  case 'more':P.menu(t,MORE.map(([k,n])=>({v:k,label:n,on:P.V.view===k})),v=>{P.V.view=v;P.saveV();P.onChange()},'Otras vistas');break;
  case 'copyrem':{const c2=P.S.cards[t.dataset.id];const txt=P.reminder(c2);(navigator.clipboard?.writeText(txt)||Promise.reject()).then(()=>{P.toast('Recordatorio copiado. Pégalo en el chat o correo del cliente.',null);P.log(c2,'copió un recordatorio para el cliente')}).catch(()=>{const ta=$('#remTxt');if(ta){ta.select();P.toast('Selecciónalo y cópialo con Ctrl+C',null)}});break}
  case 'new':newItem();break;
  case 'pick-st':P.labelPick(t,'st',c.st,v=>P.setStatus(P.S.cards[id],v,ptOf(t)));break;
  case 'pick-prio':P.labelPick(t,'prio',c.prio,v=>P.edit(P.S.cards[id],{prio:v},v?'cambió la prioridad a '+P.prioN(v):'quitó la prioridad'));break;
  case 'pick-tipo':P.labelPick(t,'tipo',c.tipo,v=>P.edit(P.S.cards[id],{tipo:v},v?'cambió el tipo a '+P.tipoN(v):'quitó el tipo'));break;
  case 'sel':{(P.V.selC||new Set()).clear();const s=P.V.sel||(P.V.sel=new Set());t.checked?s.add(id):s.delete(id);renderView();renderBulk();break}
  case 'selcl':{const s=P.V.selC||(P.V.selC=new Set());(P.V.sel||new Set()).clear();t.checked?s.add(t.dataset.c):s.delete(t.dataset.c);P.V.selG=t.dataset.g;renderView();renderBulk();break}
  case 'selsall':{(P.V.selC||new Set()).clear();const s=P.V.sel||(P.V.sel=new Set());(t.dataset.ids||'').split(',').filter(Boolean).forEach(x=>t.checked?s.add(x):s.delete(x));renderView();renderBulk();break}
  case 'selcall':{const s=P.V.selC||(P.V.selC=new Set());(P.V.sel||new Set()).clear();(t.dataset.ids||'').split(',').filter(Boolean).forEach(x=>t.checked?s.add(x):s.delete(x));P.V.selG=t.dataset.g;renderView();renderBulk();break}
  case 'showarch':P.V.showArch=!P.V.showArch;(P.V.selC||new Set()).clear();renderView();renderBulk();break;
  case 'selc':{const s=P.V.sel||(P.V.sel=new Set());const ids=(t.dataset.ids||'').split(',').filter(Boolean);ids.forEach(x=>t.checked?s.add(x):s.delete(x));renderView();renderBulk();break}
  case 'newmenu':P.menu(t,[{v:'c',html:'Agregar cliente'},{v:'t',html:'Nueva tarea'},{v:'f',html:'Nueva tarea con detalles…'}],v=>{if(v==='t')newItem();else if(v==='c')newClientRow();else if(v==='f')P.newTask()},'Agregar');break;
  case 'tabmenu':tabMenu(t);break;
  case 'tabfold':{const f=pliegues(),k=t.dataset.t;f[k]=t.getAttribute('aria-expanded')==='true';try{localStorage.setItem('fr-folds',JSON.stringify(f))}catch(x){}renderSide();break}
  case 'navmini':{const on=!document.body.classList.contains('navmini');document.body.classList.toggle('navmini',on);try{localStorage.setItem('p2m-navmini',on?'1':'')}catch(x){}break}
  case 'gmenu':groupMenu(t,t.dataset.g);break;
  case 'gcolor':{const g=P.weekGroups().find(x=>x.k===t.dataset.g);if(g)colorMenu(t,g);break}
  case 'gfold':{const f=P.V.gFold||(P.V.gFold=new Set()),k=t.dataset.g,folded=t.getAttribute('aria-expanded')==='false';f.delete(k);f.delete('!'+k);f.add(folded?'!'+k:k);renderView();break}
  case 'pick-size':P.menu(t,['S','M','L'].map(s=>({v:s,label:`${s} · ${P.EST[s]} h`,on:s===c.size})),v=>P.edit(P.S.cards[id],{size:v},'cambió el tamaño a '+v),'Tamaño');break;
  case 'pick-owner':{const items=()=>{const x=P.S.cards[id];return people(x.dept,'').map(it=>({...it,on:P.isOf(x,it.v),html:`<span class="ck">${P.isOf(x,it.v)?'✓':''}</span>${it.html}`}))};
    const pick=v=>{const x=P.S.cards[id],l=P.people(x),had=l.includes(v),n=had?l.filter(y=>y!==v):[...l,v];P.edit(x,{owner:n[0]||'',co:n.slice(1)},(had?'quitó a ':'asignó a ')+P.nm(v));
      if(!l.length)return;setTimeout(()=>{const a=t.isConnected?t:document.querySelector(`[data-act="pick-owner"][data-id="${CSS.escape(id)}"]`);if(a)P.menu(a,items(),pick,'Personas (una o varias)')},0)};
    P.menu(t,items(),pick,'Personas (una o varias)');break}
  case 'pick-rev':P.menu(t,people(c.dept,c.rev,'Sin aprobador'),v=>P.edit(P.S.cards[id],{rev:v},v?'puso como aprobador a '+P.nm(v):'quitó el aprobador'),'Aprobador');break;
  case 'timer':toggleTimer(c);break;
  case 'kcol':P.V.kcol=t.dataset.k;renderView();t.scrollIntoView?.({inline:'center',block:'nearest'});$(`.ktabs [data-k="${t.dataset.k}"]`)?.scrollIntoView({inline:'center',block:'nearest'});break;
  case 'pnext':P.setStatus(c,t.dataset.to,ptOf(t));break;
  case 'focus':P.startFocus(id,+t.dataset.m||25);break;
  case 'ezgo':{const sel=(t.ownerDocument||document).getElementById('ezTask');if(sel){P.V.ezCard=sel.value;P.startFocus(sel.value,+t.dataset.m||25,true)}break}
  case 'fplus':focusPlus();break;
  case 'fstop':focusStop();break;
  case 'ezpop':openPop();break;
  case 'focus-open':openFocus();break;
  case 'top3-add':{const ci=myCi(),l=(ci.top3||[]).filter(x=>P.S.cards[x]);if(l.length>=3){P.toast('Ya tienes 3. Quita una para cambiarla.',null);break}P.ciUpdate({top3:[...l,id]});break}
  case 'top3-rm':P.ciUpdate({top3:(myCi().top3||[]).filter(x=>x!==id)});break;
  case 'gfold':{const f=P.V.folded||(P.V.folded=new Set());const k=t.dataset.g;f.has(k)?f.delete(k):f.add(k);renderView();break}
  case 'cal':{const d=+t.dataset.d;if(!d)P.V.cal='';else{const [y,m]=(P.V.cal||P.today().slice(0,7)).split('-').map(Number);const n=new Date(y,m-1+d,1);P.V.cal=P.ymd(n).slice(0,7)}renderView();break}
  case 'zoom':P.V.zoom=+t.dataset.z;P.saveV();renderView();break;
  case 'crit':P.V.crit=t.checked;P.saveV();renderView();break;
  case 'wl':{const ids=t.dataset.ids.split(',').filter(Boolean);P.menu(t,ids.map(i=>({v:i,html:`<span class="dotc" style="--c:${P.ST[P.S.cards[i].st].c}"></span> ${esc(P.S.cards[i].t)}`})),v=>P.openPanel(v),'Tareas de la semana');break}
  case 'autos':openAutos();break;
  case 'columns':openCols();break;
  case 'team':renderTeam();wipeCerrar();$('#dTeam').showModal();break;
  case 'rules':$('#dRules').showModal();break;
  case 'welcome':openWelcome(false);break;
  case 'cmd':openCmd();break;
  case 'keys':$('#dKeys').showModal();break;
  case 'sound':P.sound=!P.sound;try{localStorage.setItem('p2m-snd',P.sound?'1':'0')}catch(x){}t.textContent='Sonido: '+(P.sound?'sí':'no');if(P.sound)P.ding();break;
  case 'close':t.closest('dialog')?.close();break;
  case 'ajustes':{const m=$('#sfm'),on=m.hidden;m.hidden=!on;t.setAttribute('aria-expanded',on);break}
  case 'side':document.body.classList.toggle('navopen');break;
  case 'cnew':newClientRow();break;
  case 'cexp':{const o=P.V.cOpen||(P.V.cOpen=new Set());const k=t.dataset.k;o.has(k)?o.delete(k):o.add(k);renderView();break}
  case 'cpick-dst':{const cl=P.clientById(t.dataset.c),d=t.dataset.d;const cur=(cl.dst||{})[d]||'';P.menu(t,P.CLI.map(s=>({v:s.k,on:s.k===cur,html:`<i class="light" style="--c:${s.c}"></i> ${s.n}`})),v=>P.saveClient(cl,{dst:{...(cl.dst||{}),[d]:v}}),'Estado en '+d);break}
  case 'ctask':{const cl=P.clientById(t.dataset.c);if(!cl)break;const a=P.TAB;if(!a){P.toast('Primero agrega a tu equipo en «Equipo»',null);break}
    P.newTask({dept:a,client:cl.name,open:t.dataset.k||((t.dataset.d||'*')+'|'+cl.id)});break}
  case 'cpick-st':{const cl=P.clientById(t.dataset.c);P.menu(t,P.CLI.map(s=>({v:s.k,on:s.k===cl.st,html:`<i class="light" style="--c:${s.c}"></i> ${s.n}`})),v=>{P.saveClient(cl,{st:v})},'Estado del cliente');break}
  case 'cpick-p':{const cl=P.clientById(t.dataset.c),f=t.dataset.f;const nm=t.dataset.n||f;const dp=isBoard()?P.V.board:'';P.menu(t,[{v:'',html:'<span class="av empty sm"></span> Sin asignar'},...[...P.members(dp),...P.members().filter(m=>dp&&m.area!==dp)].map(m=>({v:m.id,on:m.id===cl[f],html:`${P.av(m.id,'sm')} ${esc(m.name)} <small>${esc(P.areaN(m.area))}</small>`}))],v=>P.saveClient(cl,{[f]:v}),nm);break}
  case 'cpick-lead':{let id=t.dataset.c;const items=()=>{const cl=P.clientById(id);return P.members().map(m=>({v:m.id,on:cl.lead.includes(m.id),html:`<span class="ck">${cl.lead.includes(m.id)?'✓':''}</span>${P.av(m.id,'sm')} ${esc(m.name)} <small>${esc(P.areaN(m.area))}</small>`}))};
    const pick=v=>{const cl=P.clientById(id);const lead=cl.lead.includes(v)?cl.lead.filter(x=>x!==v):[...cl.lead,v];const n=P.saveClient(cl,{lead});id=n.id;P.menu(t.isConnected?t:document.querySelector(`[data-act="cpick-lead"][data-c="${CSS.escape(id)}"]`)||t,items(),pick,'Lead digital (varios)')};
    P.menu(t,items(),pick,'Lead digital (varios)');break}
  case 'cpick-ch':{let id=t.dataset.c;const all=()=>[...new Set([...P.CHANNELS,...P.clientList().flatMap(c=>c.ch)])];
    const items=()=>{const cl=P.clientById(id);return [...all().map(x=>({v:x,on:cl.ch.includes(x),html:`<span class="ck">${cl.ch.includes(x)?'✓':''}</span>${esc(x)}`})),{v:'__new',html:'+ Otro canal o servicio…'}]};
    const pick=v=>{if(v==='__new'){openTag(id);return}const cl=P.clientById(id);const ch=cl.ch.includes(v)?cl.ch.filter(x=>x!==v):[...cl.ch,v];const n=P.saveClient(cl,{ch});id=n.id;P.menu(document.querySelector(`[data-act="cpick-ch"][data-c="${CSS.escape(id)}"]`)||t,items(),pick,'Canales y servicios')};
    P.menu(t,items(),pick,'Canales y servicios');break}
  case 'clink':openLink(t.dataset.c,t.dataset.f);break
  }});
document.addEventListener('change',e=>{const t=e.target,act=t.dataset.act,c=P.S.cards[t.dataset.id];
  if(act==='sset-name'&&c){const v=t.value.trim();if(v&&v!==c.t)P.edit(c,{t:v},'renombró la tarea a «'+v+'»');else t.value=c.t;return}
  if(act==='cnote'){const cl=P.clientById(t.dataset.c),d=t.dataset.d;if(!cl)return;P.saveClient(cl,{dnote:{...(cl.dnote||{}),[d]:t.value.trim()}});return}
  if(act==='cset-name'){const cl=P.clientById(t.dataset.c),v=t.value.trim();if(!cl||!v||v===cl.name){if(cl)t.value=cl.name;return}
    if(P.clientList().some(x=>x.id!==cl.id&&x.name.toLowerCase()===v.toLowerCase())){P.toast('Ya hay un cliente con ese nombre',null);t.value=cl.name;return}
    const ts=P.clientTasks(cl.name);P.saveClient(cl,{name:v});ts.forEach(x=>P.edit(x,{client:v}));return}
  if(act==='set-due'&&c&&t.value){const len=P.diffD(c.start,c.due);P.edit(c,{due:t.value,start:P.addD(t.value,-Math.max(0,len))},'cambió la fecha límite a '+P.fmtDate(t.value))}
  if(act==='set-est'&&c){P.edit(c,{est:Math.max(0,+t.value||0)},'cambió el estimado a '+(+t.value||0)+' h')}
  if(act==='cap'){const b=P.board(P.V.board);P.put('boards',{...b,id:P.V.board,cap:Math.max(5,+t.value||40)})}});
document.addEventListener('keydown',e=>{const t=e.target;if(t.dataset?.act==='caddrow'&&e.key==='Enter'&&t.value.trim()){const name=t.value.trim();if(P.clientList().some(c=>c.name.toLowerCase()===name.toLowerCase())){P.toast('Ese cliente ya existe',null);return}const n=P.saveClient({id:'',derived:true,name,st:'',lead:[],kam:'',lc:'',cm:'',ficha:null,looker:null,ch:[]},{});t.value='';pendingView=false;P.toast('Cliente agregado',()=>P.del('clients',n.id));return}
  if(t.classList?.contains('cname')&&e.key==='Enter'){t.blur();return}
  if(t.classList?.contains('cs-nin')){if(e.key==='Enter'){e.preventDefault();t.blur()}else if(e.key==='Escape'){const c0=P.S.cards[t.dataset.id];if(c0)t.value=c0.t;t.blur()}return}
  if((t.dataset?.act==='csubadd'||t.dataset?.act==='addrow')&&e.key==='Enter'){e.preventDefault();quickCommit(t,t.value,true);return}
  if((t.dataset?.act==='csubadd'||t.dataset?.act==='addrow')&&e.key==='Escape'){t.value='';t.blur()}});
/* «Nuevo elemento» de monday: crea la fila arriba del primer grupo con el nombre listo para escribir. */
function newClientRow(){if(isCre())return;const onCli=isBoard()&&P.V.view==='clients';if(!onCli){const d=isBoard()?P.V.board:'';if(!d){location.hash='clientes';return}P.V.view='clients';P.saveV();if(P.V.board!==d)location.hash=P.slug(d);else P.onChange();setTimeout(newClientRow,160);return}
  const dept=isCli()?'':P.V.board,ok=dept||'*',list=P.clientsSorted(dept);let name='Nuevo cliente',i=2;while(P.clientList().some(x=>x.name.toLowerCase()===name.toLowerCase()))name='Nuevo cliente '+(i++);
  const min=list.reduce((m,c)=>{const v=(c.ord||{})[ok];return typeof v==='number'?Math.min(m,v):m},0);
  const n=P.saveClient({id:'',derived:true,name,st:'',lead:[],kam:'',lc:'',cm:'',ficha:null,looker:null,ch:[],ord:{[ok]:min-10}},{});
  P.V.showArch=false;(P.V.gFold||(P.V.gFold=new Set())).delete('cur');pendingView=false;renderView();
  const inp=document.querySelector(`.crow[data-c="${CSS.escape(n.id)}"] .cname`);if(inp){inp.scrollIntoView({block:'center'});inp.focus();inp.select()}}
function newItem(){if(isFr())return;if(isBoard()&&P.V.view==='clients'){newClientRow();return}
  const dept=P.TAB;if(!dept){P.toast('Primero agrega a tu equipo en «Equipo»',null);return}
  if(isBoard()&&P.V.view==='table'){const first=document.querySelector('[data-act=addrow]');const ctx=first?quickCtx(first):{dept,g:'cur'};const cs=P.boardCards(dept);
    ctx.pos=Math.min(0,...cs.map(P.posOf))-1;const [c]=P.quickAdd('Nueva tarea',ctx);pendingView=false;renderView();const inp=document.querySelector(`.tnin[data-id="${CSS.escape(c.id)}"]`);if(inp){inp.scrollIntoView({block:'center'});inp.focus();inp.select()}return}
  const [c]=P.quickAdd('Nueva tarea',{dept,g:'cur'});P.openPanel(c.id,'det');setTimeout(()=>{const t=$('#pTitle');if(t){t.focus();t.select()}},120)}
/* ---------- agregar como en monday: escribes, Enter (o haces clic fuera) y se crea ---------- */
const quickCtx=t=>{if(t.dataset.act==='csubadd'){const cl=P.clientById(t.dataset.c);return {dept:P.TAB,client:cl?cl.name:'',g:t.dataset.g,open:t.dataset.k}}
  const g=t.dataset.g,o={dept:P.V.board,g:'cur'};if(P.V.groupBy==='client')o.client=g==='Sin cliente'?'':g;else if(P.V.groupBy==='owner')o.owner=g;else if(P.V.groupBy==='st')o.st=g;else if(P.V.groupBy==='prio')o.prio=g;return o};
const quickSel=t=>t.dataset.act==='csubadd'?`[data-act=csubadd][data-k="${CSS.escape(t.dataset.k)}"]`:`[data-act=addrow][data-g="${CSS.escape(t.dataset.g)}"]`;
function quickCommit(t,text,keep){if(!String(text||'').trim())return;const ctx=quickCtx(t);if(!ctx.dept){P.toast('Primero agrega a tu equipo en «Equipo»',null);return}
  const sel=quickSel(t);t.value='';const made=P.quickAdd(text,ctx);if(!made.length)return;if(ctx.open)(P.V.cOpen||(P.V.cOpen=new Set())).add(ctx.open);
  if(keep){pendingView=false;renderView();document.querySelector(sel)?.focus()}else P.onChange();
  if(made.length>1)P.toast(made.length+' elementos creados',()=>made.forEach(c=>P.del('cards',c.id)))}
document.addEventListener('paste',e=>{const t=e.target;if(t.dataset?.act!=='csubadd'&&t.dataset?.act!=='addrow')return;const txt=e.clipboardData?.getData('text')||'';
  if(!/\n/.test(txt.trim()))return;e.preventDefault();quickCommit(t,(t.value?t.value+'\n':'')+txt,true)});
document.addEventListener('focusout',e=>{const t=e.target;if((t.dataset?.act==='csubadd'||t.dataset?.act==='addrow')&&t.value.trim()&&t.isConnected)quickCommit(t,t.value,false)});
const toggleTimer=c=>{if(!c)return;if(c.time?.run){const ms=P.tracked(c);P.edit(c,{time:{ms}},'detuvo el tiempo ('+P.fmtDur(ms)+')')}else P.edit(c,{time:{ms:c.time?.ms||0,run:{at:Date.now(),by:P.me||''}}},'inició el registro de tiempo')};
setInterval(()=>$$('[data-live]').forEach(el=>{const c=P.S.cards[el.dataset.live];if(c&&el.dataset.live)el.textContent=P.fmtDur(P.tracked(c))}),1000);

/* calendario: arrastrar a otro día */
document.addEventListener('dragstart',e=>{const b=e.target.closest?.('.cchip');if(b){e.dataTransfer.setData('text/plain',b.dataset.id);e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>{const d=e.target.closest?.('.cday');if(d){e.preventDefault();$$('.cday.over').forEach(x=>x!==d&&x.classList.remove('over'));d.classList.add('over')}});
document.addEventListener('drop',e=>{const d=e.target.closest?.('.cday');if(!d)return;e.preventDefault();d.classList.remove('over');const c=P.S.cards[e.dataTransfer.getData('text/plain')];if(!c||c.due===d.dataset.day)return;const len=P.diffD(c.start,c.due);P.edit(c,{due:d.dataset.day,start:P.addD(d.dataset.day,-Math.max(0,len))},'cambió la fecha límite a '+P.fmtDate(d.dataset.day))});

/* ---------- panel de tarea ---------- */
/* Nueva tarea: nace con su brief para evitar rondas de cambios por pedidos mal explicados. */
P.newTask=(pre={})=>{const a=P.TAB;if(!a){P.toast('Primero agrega a tu equipo en «Equipo»',null);return}
  const d=$('#dNew');d.dataset.dept=a;d.dataset.open=pre.open||'';$('#nDeptL').textContent=P.puente?.board?.name||'Tareas';$('#nT').value='';$('#nObj').value='';$('#nFcli').value='';$('#nErr').textContent='';
  $('#nCli').value=pre.client||'';if(pre.t)setTimeout(()=>{$('#nT').value=pre.t;$('#nObj').focus()},40);$('#nCliL').innerHTML=P.clientList().map(x=>`<option value="${esc(x.name)}">`).join('');
  $('#nOwn').innerHTML='<option value="">Sin responsable</option>'+P.members().map(m=>`<option value="${esc(m.id)}">${esc(m.name)} · ${esc(P.areaN(m.area))}</option>`).join('');
  $('#nOwn').value=pre.owner||(P.mem(P.me)?P.me:'');$('#nDue').value=pre.due||P.addD(P.today(),3);d.querySelector('input[name=nsz][value=M]').checked=true;
  d.showModal();P.dateFx(d);setTimeout(()=>{if(!pre.t)$('#nT').focus()},30)};
$('#fNew').addEventListener('submit',e=>{e.preventDefault();const d=$('#dNew'),t=$('#nT').value.trim(),obj=$('#nObj').value.trim();
  if(!t){$('#nErr').textContent='Falta el nombre.';$('#nT').focus();return}
  const n=P.create({t,dept:d.dataset.dept,client:$('#nCli').value.trim(),owner:$('#nOwn').value,due:$('#nDue').value||P.addD(P.today(),3),size:d.querySelector('input[name=nsz]:checked').value,brief:{obj,fcli:$('#nFcli').value}});
  if(d.dataset.open)(P.V.cOpen||(P.V.cOpen=new Set())).add(d.dataset.open);d.close();P.toast('Tarea creada',()=>P.del('cards',n.id))});
P.openPanel=(id,tab)=>{if(!P.S.cards[id])return;if(panelId!==id)panelMore=false;panelId=id;panelTab=tab||'det';$('#panel').hidden=false;document.body.classList.add('pan');renderPanel();requestAnimationFrame(()=>$('#panel').classList.add('on'))};
const closePanel=()=>{if(!panelId)return;panelId=null;$('#panel').classList.remove('on');document.body.classList.remove('pan');setTimeout(()=>{if(!panelId)$('#panel').hidden=true},250)};
$('#pClose').addEventListener('click',closePanel);
addEventListener('pointerdown',e=>{if(panelId&&!e.target.closest('#panel,#menu,dialog,.toast,.notes,#bell'))closePanel()});
/* ---------- etiquetas como en monday: bloques de color, vacío y «Editar etiquetas» ---------- */
const LKIND={st:{t:'Estado',blank:false,fixed:true},prio:{t:'Prioridad',blank:true},tipo:{t:'Tipo',blank:true}};
const labelsOf=kind=>kind==='st'?P.PICK.map(k=>P.ST[k]).map(s=>({k:s.k,n:s.n,c:s.c,ink:s.ink})):kind==='prio'?P.PRIOS:P.TIPOS;
P.labelPick=(anchor,kind,cur,onPick)=>{const K=LKIND[kind],ls=labelsOf(kind);
  const items=[...ls.map(l=>({v:l.k,label:l.n,c:l.c,ink:l.ink,on:l.k===cur})),...(K.blank?[{v:'',label:' ',c:'#7c808c',ink:'#fff',on:!cur}]:[]),{sep:true},{v:'__edit',html:'<span class="lp-ed"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M10.5 2.5l3 3L6 13H3v-3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>Editar etiquetas</span>'}];
  P.menu(anchor,items,v=>{if(v==='__edit'){P.labelEdit(anchor,kind,onPick);return}onPick(v)});const m=$('#menu');m.classList.add('lblm');const r=anchor.getBoundingClientRect(),mw=m.offsetWidth,mh=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-mw-8,r.left))+'px';m.style.top=(r.bottom+mh+8>innerHeight?Math.max(8,r.top-mh-6):r.bottom+6)+'px'};
const LCOLS=['#3f9b6b','#00c875','#9cd326','#cab641','#fdab3d','#ff6b00','#e2445c','#F61919','#bb3354','#ff158a','#9d50dd','#784bd1','#5559df','#2f6fdb','#579bfc','#66ccff','#6b6f73','#7c808c','#3b3536','#b9a594','#ffead6','#c4c4c4'];
P.labelEdit=(anchor,kind,onPick)=>{const K=LKIND[kind];let rows=labelsOf(kind).map(l=>({k:l.k,n:l.n,c:l.c}));const m=$('#menu');menuPick=null;
  const used=k=>P.cards().filter(c=>(kind==='st'?c.st:kind==='prio'?c.prio:c.tipo)===k).length;
  const draw=(open)=>{m.innerHTML=`<p class="mt">Editar etiquetas · ${K.t}</p><div class="le-list">${rows.map((r,i)=>`<div class="le-row"><button type="button" class="le-sw" data-le="col" data-x="${i}" style="--c:${r.c}" aria-label="Cambiar color de ${esc(r.n)}"></button><input class="le-in" data-x="${i}" value="${esc(r.n)}" maxlength="24" aria-label="Nombre de la etiqueta">${K.fixed?'':`<button type="button" class="le-x" data-le="del" data-x="${i}" ${used(r.k)?`disabled title="En uso en ${used(r.k)} tareas"`:'title="Eliminar etiqueta"'} aria-label="Eliminar ${esc(r.n)}">×</button>`}</div>${open===i?`<div class="le-pal">${LCOLS.map(c=>`<button type="button" data-le="pick" data-x="${i}" data-c="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('')}</div>`:''}`).join('')}</div>
    ${K.fixed?'<p class="le-note">Los estados son fijos: puedes cambiar nombres y colores. Si dejas un nombre vacío, vuelve el original.</p>':'<button type="button" class="le-add" data-le="add">+ Nueva etiqueta</button>'}
    <div class="le-f"><button type="button" class="btn" data-le="cancel">Cancelar</button><button type="button" class="btn main" data-le="save">Aplicar</button></div>`;m.classList.add('lblm','ledit')};
  draw(-1);m.hidden=false;{const r=anchor.isConnected?anchor.getBoundingClientRect():{left:innerWidth/2-150,bottom:120,top:120},mw=m.offsetWidth,mh=m.offsetHeight;m.style.left=Math.max(8,Math.min(innerWidth-mw-8,r.left))+'px';m.style.top=(r.bottom+mh+8>innerHeight?Math.max(8,r.top-mh-6):r.bottom+6)+'px'}m.querySelector('.le-in')?.focus();
  m.oninput=e=>{const i=e.target.closest('.le-in');if(i)rows[+i.dataset.x].n=i.value};
  m.onclick=e=>{const b=e.target.closest('[data-le]');if(!b)return;e.stopPropagation();const i=+b.dataset.x,a=b.dataset.le;
    if(a==='col'){draw(m.querySelector(`.le-pal`)&&m.querySelector(`[data-le=pick][data-x="${i}"]`)?-1:i);return}
    if(a==='pick'){rows[i].c=b.dataset.c;draw(-1);return}
    if(a==='del'){rows.splice(i,1);draw(-1);return}
    if(a==='add'){rows.push({k:'l'+Date.now().toString(36),n:'Nueva etiqueta',c:LCOLS[rows.length%LCOLS.length]});draw(-1);const ins=m.querySelectorAll('.le-in');ins[ins.length-1]?.select();ins[ins.length-1]?.focus();return}
    if(a==='cancel'){closeMenu();return}
    if(a==='save'){rows=rows.map(r=>({...r,n:r.n.trim()||(kind==='st'?'':'Sin nombre')}));const cfg=P.S.boards.config||{id:'config'},L={...(cfg.labels||{})};
      if(kind==='st')L.st={...(L.st||{}),...Object.fromEntries(rows.map(r=>[r.k,{n:r.n,c:r.c}]))};else L[kind]=rows;
      P.put('boards',{...cfg,id:'config',labels:L});closeMenu();P.toast('Etiquetas actualizadas para todo el equipo',null);P.onChange()}}};
{const _close=closeMenu;closeMenu=()=>{const m=$('#menu');m.classList.remove('lblm','ledit');m.onclick=null;m.oninput=null;_close()}}
/* ---------- calendario propio (el selector nativo no abre dentro del tablero publicado) ---------- */
const DP=document.createElement('div');DP.id='dpick';DP.hidden=true;DP.setAttribute('role','dialog');DP.setAttribute('aria-label','Elegir fecha');document.body.appendChild(DP);
let dpInput=null,dpMonth=null,dpAnchor=null;
const dpClose=()=>{DP.hidden=true;const i=dpInput;dpInput=null;dpAnchor=null;return i};
const dpSet=v=>{const i=dpInput;if(!i)return;dpClose();if(i.value===v)return;i.value=v;i.dispatchEvent(new Event('change',{bubbles:true}))};
function dpRender(focusDay){const i=dpInput;if(!i)return;const t=P.today(),cur=i.value||'',m=P.pd(dpMonth),y=m.getFullYear(),mo=m.getMonth();
  const first=new Date(y,mo,1),off=(first.getDay()+6)%7,start=P.addD(P.ymd(first),-off);const canClear=!(i.dataset.act==='set-due'||i.dataset.f==='due'||i.id==='nDue'||i.dataset.f==='start');
  const wd=P.pd(t).getDay(),fri=P.addD(t,(5-wd+7)%7||7),mon=P.addD(t,(1-wd+7)%7||7);
  let days='';for(let k=0;k<42;k++){const d=P.addD(start,k),dd=P.pd(d),out=dd.getMonth()!==mo,we=dd.getDay()===0||dd.getDay()===6;
    days+=`<button type="button" data-d="${d}" class="${out?'out ':''}${we?'we ':''}${d===t?'tod ':''}${d===cur?'on':''}" tabindex="${d===(focusDay||cur||t)?0:-1}" aria-label="${dd.toLocaleDateString('es-EC',{weekday:'long',day:'numeric',month:'long'})}">${dd.getDate()}</button>`}
  DP.innerHTML=`<div class="dp-q"><button type="button" data-d="${t}">Hoy</button><button type="button" data-d="${P.addD(t,1)}">Mañana</button><button type="button" data-d="${fri}">Viernes</button><button type="button" data-d="${mon}">Próx. lunes</button></div>
    <div class="dp-h"><button type="button" class="dp-n" data-m="-1" aria-label="Mes anterior">‹</button><b>${(m=>m.charAt(0).toUpperCase()+m.slice(1))(first.toLocaleDateString('es-EC',{month:'long'}))} ${y}</b><button type="button" class="dp-n" data-m="1" aria-label="Mes siguiente">›</button></div>
    <div class="dp-w"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div><div class="dp-g">${days}</div>
    ${canClear&&cur?'<div class="dp-f"><button type="button" class="dp-x" data-d="">Quitar fecha</button></div>':''}`;
  const f=DP.querySelector('.dp-g [tabindex="0"]');if(focusDay&&f)f.focus()}
function dpOpen(i){const host=i.closest('dialog[open]')||document.body;if(DP.parentNode!==host)host.appendChild(DP);dpInput=i;dpAnchor=i.closest('.cs-dl,.cell,.dwrap')||i;const v=i.value||P.today();dpMonth=v.slice(0,8)+'01';dpRender();DP.hidden=false;
  dpPlace();
  (DP.querySelector('.dp-g .on')||DP.querySelector('.dp-g .tod')||DP.querySelector('.dp-g button'))?.focus({preventScroll:true})}
const isDateIn=el=>el&&el.tagName==='INPUT'&&el.type==='date'&&!el.disabled&&!el.readOnly;
document.addEventListener('pointerdown',e=>{if(isDateIn(e.target)){e.preventDefault()}else if(!DP.hidden&&!e.target.closest('#dpick'))dpClose()},true);
document.addEventListener('click',e=>{const i=e.target;if(!isDateIn(i))return;e.preventDefault();e.stopPropagation();if(dpInput===i&&!DP.hidden){dpClose();return}dpOpen(i)},true);
document.addEventListener('keydown',e=>{if(isDateIn(e.target)&&(e.key==='Enter'||e.key===' ')){e.preventDefault();dpOpen(e.target)}},true);
DP.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.m){const m=P.pd(dpMonth);m.setMonth(m.getMonth()+ +b.dataset.m);dpMonth=P.ymd(m).slice(0,8)+'01';dpRender();DP.querySelector(`.dp-n[data-m="${b.dataset.m}"]`)?.focus();return}if(b.dataset.d!=null)dpSet(b.dataset.d)});
DP.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const i=dpClose();i?.focus();return}
  const b=e.target.closest('.dp-g button');if(!b)return;const mv={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,PageUp:-30,PageDown:30}[e.key];
  if(mv){e.preventDefault();const d=P.addD(b.dataset.d,mv);dpMonth=d.slice(0,8)+'01';dpRender(d)}});
const dpPlace=()=>{if(!dpAnchor||!dpAnchor.isConnected){dpClose();return}const r=dpAnchor.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight){dpClose();return}const w=DP.offsetWidth,h=DP.offsetHeight;DP.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';DP.style.top=(r.bottom+h+8>innerHeight?Math.max(8,r.top-h-6):r.bottom+6)+'px'};
addEventListener('scroll',e=>{if(!DP.hidden&&!DP.contains(e.target))dpPlace()},true);
addEventListener('resize',()=>{if(!DP.hidden)dpClose()});
{let wasMob=innerWidth<700;addEventListener('resize',()=>{const m=innerWidth<700;if(m!==wasMob){wasMob=m;pendingView=false;renderView()}})}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!DP.hidden){e.preventDefault();e.stopImmediatePropagation();const i=dpClose();i?.focus()}},true);
const NEXT={none:[['doing','Empezar']],hold:[['doing','Retomar']],todo:[['doing','Empezar']],doing:[['review','Enviar a revisión']],review:[['client','Enviar al cliente'],['approved','Aprobar'],['changes','Pedir cambios']],changes:[['review','Enviar a revisión']],client:[['approved','El cliente aprobó'],['changes','Pidió cambios']]};
let panelMore=false,savedT=null;
const flashSaved=()=>{const el=$('#pSaved');if(!el)return;el.classList.add('on');clearTimeout(savedT);savedT=setTimeout(()=>el.classList.remove('on'),1600)};
{const _edit=P.edit;P.edit=(c,p,w)=>{const r=_edit(c,p,w);if(panelId&&c&&c.id===panelId)flashSaved();return r}}
function renderPanel(){const c=P.S.cards[panelId];if(!c){closePanel();return}
  const ti=$('#pTitle');if(document.activeElement!==ti){ti.value=c.t;requestAnimationFrame(()=>{ti.style.height='auto';ti.style.height=ti.scrollHeight+'px'})}
  const nx=NEXT[c.st]||[];
  $('#pMeta').innerHTML=`<div class="pstat"><button class="pchip" data-act="pick-st" data-id="${esc(c.id)}" style="--c:${P.ST[c.st].c};--i:${P.ST[c.st].ink}" aria-label="Estado: ${P.ST[c.st].n}. Cambiar">${P.ST[c.st].n}<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span class="pdep">${esc(c.dept)}${c.client?' · '+esc(c.client):''}</span></div>
    ${nx.length?`<div class="pnext">${nx.map(([to,l],i)=>`<button class="btn${i===0?' main':''}" data-act="pnext" data-id="${esc(c.id)}" data-to="${to}">${l}</button>`).join('')}<button class="btn fbtn" data-act="focus" data-id="${esc(c.id)}" title="Bloque de 25 minutos sin interrupciones en esta tarea">${P.ICON.play} Foco</button></div>`:c.st==='approved'?`<p class="pdone">${c.scored?(c.ok?'Entregada a tiempo.':'Entregada después de la fecha.'):'Aprobada.'}</p>`:''}`;
  $$('#ptabs button').forEach(b=>{b.classList.toggle('on',b.dataset.t===panelTab);b.setAttribute('aria-selected',b.dataset.t===panelTab)});
  const ups=Object.values(P.S.updates).filter(u=>u.card===c.id).sort((a,b)=>b.at-a.at);$('#ptabs [data-t=upd] b').textContent=ups.length||'';
  const body=$('#pBody');
  if(panelTab==='upd'){const box=$('#pUpd');const keep=box?box.value:'';
    body.innerHTML=`<form id="fUpd" class="upform"><textarea id="pUpd" rows="3" placeholder="Escribe una actualización para el equipo… Usa @ para mencionar a alguien" aria-label="Nueva actualización"></textarea><div class="acts"><span class="sp"></span><button class="btn main">Publicar</button></div></form>
      <ol class="ups">${ups.map(u=>`<li>${u.who?P.av(u.who,'sm'):'<span class="av sm bot" title="Automatización">A</span>'}<div><p class="uh"><b>${esc(u.who?P.nm(u.who):'Automatización')}</b><small>${P.ago?P.ago(u.at):''}</small></p><p>${P.mn(esc(u.text)).replace(/\n/g,'<br>')}</p></div></li>`).join('')||'<li class="none">Todavía no hay actualizaciones. Escribe la primera para que todos sepan cómo va.</li>'}</ol>`;
    $('#pUpd').value=keep;
    $('#fUpd').addEventListener('submit',e=>{e.preventDefault();const v=$('#pUpd').value.trim();if(!v)return;$('#pUpd').value='';P.comment(c,v)})}
  else if(panelTab==='act'){const acts=Object.values(P.S.acts).filter(a=>a.card===c.id).sort((a,b)=>b.at-a.at);
    body.innerHTML=`<ol class="log">${acts.map(a=>`<li><small>${P.ago?P.ago(a.at):''}</small><span><b>${esc(a.who?P.nm(a.who):'Alguien')}</b> ${esc(a.txt)}</span></li>`).join('')||'<li class="none">Sin actividad registrada.</li>'}</ol>`}
  else{if(body.contains(document.activeElement)&&body.dataset.id===c.id)return;body.dataset.id=c.id;
    const others=P.cards().filter(x=>x.id!==c.id&&(x.dept===c.dept||c.deps.includes(x.id))).sort((a,b)=>a.t.localeCompare(b.t));
    const ds=c.deps.map(d=>P.S.cards[d]).filter(Boolean);
    const br=c.brief||{},req=c.req,fromC=req&&P.S.cards[req.from],wh=P.waitH(c),[dt,dc]=P.dueTxt(c);
    const row=(label,val,cls='')=>`<div class="prow ${cls}"><dt>${label}</dt><dd>${val}</dd></div>`;
    const of=c.owner&&c.owner!==P.me?P.focusOf(c.owner):null;
    body.innerHTML=`<div class="pread">
      ${of?`<div class="fnote">${esc(P.first(c.owner))} está en foco hasta las ${esc(P.hm(of.until))}. Si no es urgente, déjale una actualización y te responde al salir.</div>`:''}
      ${req?`<div class="reqban"><b>Pedido de ${esc(req.dept)}</b>${fromC?` para «<button type="button" class="lnk" data-act="open" data-id="${esc(fromC.id)}" data-tab="det">${esc(fromC.t)}</button>»`:''}${req.by?' · lo pidió '+esc(P.nm(req.by)):''}</div>`:''}
      ${c.st==='client'?`<div class="cwait${wh>P.CWAIT?' late':''}"><p><b>Esperando al cliente ${Math.floor(wh/24)<1?'desde hoy':'hace '+Math.floor(wh/24)+(Math.floor(wh/24)===1?' día hábil':' días hábiles')}.</b> ${wh>P.CWAIT?'Ya pasó el límite de 3 días: envía este recordatorio.':'A los 3 días hábiles se avisa al KAM.'}</p><textarea id="remTxt" rows="4" readonly>${esc(P.reminder(c))}</textarea><div class="row"><button type="button" class="btn" data-act="copyrem" data-id="${esc(c.id)}">Copiar recordatorio</button></div></div>`:''}
      ${c.blk?`<div class="blkban"><b>Bloqueada.</b> <input class="ie" id="dBlk" data-f="blkBy" maxlength="60" value="${esc(c.blkBy)}" placeholder="¿Quién o qué la frena?" aria-label="Qué la frena"></div>`:''}
      <section class="pbrief">
        <div class="bq"><label for="bObj">Descripción</label><textarea id="bObj" class="ie grow" rows="1" data-b="obj" maxlength="400" placeholder="Agregar detalles (opcional)">${esc(br.obj||'')}</textarea></div>
      </section>
      <dl class="props">
        ${row('Responsable',`<button type="button" class="ib" data-act="pick-owner" data-id="${esc(c.id)}">${P.avs(c,'sm')} ${esc(P.names(c)||'Sin responsable')}</button>`)}
        ${row('Aprobador',`<button type="button" class="ib" data-act="pick-rev" data-id="${esc(c.id)}">${c.rev?P.av(c.rev,'sm')+' '+esc(P.nm(c.rev)):'<span class="ph">Sin aprobador</span>'}</button>`)}
        ${row('Tipo',`<button type="button" class="ib" data-act="pick-tipo" data-id="${esc(c.id)}">${P.TP[c.tipo]?`<span class="tchip" style="--c:${P.tipoCol(c.tipo)};color:${P.TP[c.tipo]?.ink||'#fff'}">${esc(P.tipoN(c.tipo))}</span>`:'<span class="ph">Sin tipo</span>'}</button>`)}
        ${row('Prioridad',`<button type="button" class="ib" data-act="pick-prio" data-id="${esc(c.id)}">${c.prio&&P.PR[c.prio]?`<span class="tchip" style="--c:${P.PR[c.prio].c};color:${P.PR[c.prio].ink}">${esc(P.prioN(c.prio))}</span>`:'<span class="ph">Sin prioridad</span>'}</button>`)}
        ${row('Fecha límite',`<input id="dDue" class="ie dt" type="date" data-f="due" value="${esc(c.due)}" aria-label="Fecha límite"><span class="dhint ${dc}">${esc(dt)}</span>`)}
        ${row('Inicio',`<input id="dStart" class="ie dt" type="date" data-f="start" value="${esc(c.start)}" aria-label="Inicio">`)}
        ${row('Cliente',`<input id="dCli" class="ie" data-f="client" maxlength="50" list="cliList" value="${esc(c.client)}" placeholder="Sin cliente" aria-label="Cliente"><datalist id="cliList">${P.clientList().map(x=>`<option value="${esc(x.name)}">`).join('')}</datalist>`)}
        ${row('El cliente lo espera',`<input id="bFcli" class="ie dt" type="date" data-b="fcli" value="${esc(br.fcli||'')}" aria-label="Fecha que espera el cliente">`)}
        ${row('Tamaño',`<div class="seg mini">${['S','M','L'].map(s=>`<label><input type="radio" name="dsz" data-f="size" value="${s}" ${c.size===s?'checked':''}><span>${s} <small>${P.EST[s]} h</small></span></label>`).join('')}</div>`)}
        ${row('Departamento',`<span class="ie">${esc(c.owner?P.areaN(P.areaOf(c)):'—')}</span>`)}
        ${row('Rondas de cambios',`<span class="mono${(c.rounds||0)>=2?' warnc':''}">${c.rounds||0}</span>`)}
        ${row('Depende de',`<div class="deplist">${ds.map(d=>`<span class="dchip" style="--c:${P.ST[d.st].c}"><i></i><button type="button" class="lnk" data-act="open" data-id="${esc(d.id)}" data-tab="det">${esc(d.t)}</button>${d.req?` <small>${esc(d.dept)}</small>`:''}<button type="button" data-rmdep="${esc(d.id)}" aria-label="Quitar dependencia">×</button></span>`).join('')}<select id="dAddDep" class="ie add" aria-label="Agregar dependencia"><option value="">+ Agregar</option>${others.filter(x=>!c.deps.includes(x.id)).map(x=>`<option value="${esc(x.id)}">${esc(x.t)}</option>`).join('')}</select></div>`)}
      </dl>
      <details class="pmore"${panelMore?' open':''}${P.depts().some(a=>a!==P.areaOf(c))?'':' hidden'}><summary>Pedir a otro departamento</summary>
        <p class="cap">Se crea la tarea, le llega al jefe de ese departamento y queda como dependencia de esta.</p>
        <div class="row3"><select id="rqDept" aria-label="Departamento">${P.depts().filter(a=>a!==P.areaOf(c)).map(a=>`<option>${esc(a)}</option>`).join('')}</select><input id="rqWhat" maxlength="80" placeholder="¿Qué necesitas?" aria-label="Qué necesitas"><input id="rqDue" type="date" value="${esc(P.addD(P.today(),2))}" aria-label="Para cuándo"><button type="button" class="btn" id="bReq">Pedir</button></div></details>
      <details class="pmore"><summary>Más opciones</summary>
        <label class="chk"><input type="checkbox" data-f="blk" ${c.blk?'checked':''}> Está bloqueada</label>
        <label class="chk"><input type="checkbox" data-f="ms" ${c.ms?'checked':''}> Es un hito (rombo en el Gantt)</label>
        ${P.canHelp(c)?`<div class="row" style="margin-top:6px"><select id="dHelp" aria-label="Quién te ayudó con esta tarea"><option value="">¿Quién te ayudó con esta tarea?</option>${P.members().filter(m=>m.id!==P.me).map(m=>`<option value="${esc(m.id)}"${P.helped(c,m.id)?' disabled':''}>${esc(m.name)} · ${esc(P.areaN(m.area))}${P.helped(c,m.id)?' · ya recibió':''}</option>`).join('')}</select><button type="button" class="btn" id="bHelp">Dar +${P.PTS.ayuda}</button></div><p class="cap" style="margin:6px 0 0;font-size:12.5px">Una vez por persona en cada tarea. La cantidad la pone Friday.</p>`:''}
        <div class="acts"><button type="button" class="btn warn" id="bDel">Eliminar tarea</button></div></details></div>`;
    const grow=el=>{el.style.height='auto';el.style.height=el.scrollHeight+'px'};body.querySelectorAll('textarea.grow').forEach(el=>{grow(el);el.addEventListener('input',()=>grow(el))});
    body.querySelectorAll('details.pmore')[0].addEventListener('toggle',e=>panelMore=e.target.open);
    P.dateFx(body);
    body.querySelectorAll('[data-b]').forEach(inp=>inp.addEventListener('change',()=>{const cur=P.S.cards[c.id];const k=inp.dataset.b;const v=inp.value.trim();if((cur.brief||{})[k]===v)return;body.dataset.id='';P.edit(cur,{brief:{...(cur.brief||{}),[k]:v}},{obj:'actualizó la descripción',ent:'actualizó el entregable',ref:'actualizó las referencias',fcli:'cambió la fecha que espera el cliente'}[k])}));
    $('#bReq').addEventListener('click',()=>{const dept=$('#rqDept').value,what=$('#rqWhat').value.trim(),due=$('#rqDue').value||P.addD(P.today(),2);if(!dept)return;if(!what){$('#rqWhat').focus();return}body.dataset.id='';const n=P.request(P.S.cards[c.id],{dept,what,due});P.toast(`Pedido enviado a ${dept}`,()=>{P.del('cards',n.id);const cur=P.S.cards[c.id];P.put('cards',{...cur,deps:cur.deps.filter(d=>d!==n.id)})})});
    body.querySelectorAll('[data-f]').forEach(inp=>inp.addEventListener('change',()=>{const cur=P.S.cards[c.id];const f=inp.dataset.f;let v=inp.type==='checkbox'?inp.checked:inp.value;
      if((f==='start'||f==='due')&&!v)return;
      const patch={[f]:v};if(f==='size')patch.est=P.EST[v];if(f==='due'&&(!cur.start||v<cur.start))patch.start=v;if(f==='start'&&(!cur.due||v>cur.due))patch.due=v;
      const lbl={client:'cambió el cliente',dept:'movió la tarea a '+v,start:'cambió el inicio a '+P.fmtDate(v),due:'cambió la fecha límite a '+P.fmtDate(v),size:'cambió el tamaño a '+v,est:'cambió el estimado a '+v+' h',ms:v?'la marcó como hito':'quitó el hito',warn:v?'avisó del retraso':'',blk:v?'marcó la tarea como bloqueada':'desbloqueó la tarea',blkBy:''}[f];
      body.dataset.id='';P.edit(cur,patch,lbl)}));
    $('#dAddDep').addEventListener('change',e=>{if(!e.target.value)return;const cur=P.S.cards[c.id];body.dataset.id='';P.edit(cur,{deps:[...cur.deps,e.target.value]},'agregó la dependencia «'+P.S.cards[e.target.value].t+'»')});
    body.querySelectorAll('[data-rmdep]').forEach(b=>b.addEventListener('click',()=>{const cur=P.S.cards[c.id];body.dataset.id='';P.edit(cur,{deps:cur.deps.filter(d=>d!==b.dataset.rmdep)},'quitó una dependencia')}));
    $('#bHelp')?.addEventListener('click',()=>{const h=$('#dHelp').value;if(!h)return;const e=P.giveHelp(c,h);if(!e){P.toast(P.first(h)+' ya recibió puntos por ayudar en esta tarea',null);return}P.fx([e],ptOf($('#bHelp')));P.ding();const o=$('#dHelp').selectedOptions[0];if(o){o.disabled=true;o.textContent+=' · ya recibió'}$('#dHelp').value='';P.toast(`+${e.pts} ${P.first(h)} por ayudar`,()=>{P.del('events',e.id);if(o&&o.isConnected){o.disabled=false;o.textContent=o.textContent.replace(' · ya recibió','')}})});
    $('#bDel').addEventListener('click',e=>{const b=e.currentTarget;if(b.textContent!=='¿Seguro? Eliminar'){b.textContent='¿Seguro? Eliminar';return}const cur=P.S.cards[c.id];closePanel();P.del('cards',cur.id);P.toast('Tarea eliminada',()=>P.put('cards',cur))})}}
$('#ptabs').addEventListener('click',e=>{const b=e.target.closest('button[data-t]');if(!b)return;panelTab=b.dataset.t;$('#pBody').dataset.id='';renderPanel()});
$('#pTitle').addEventListener('change',e=>{const c=P.S.cards[panelId];const v=e.target.value.trim();if(c&&v&&v!==c.t)P.edit(c,{t:v},'cambió el nombre')});
$('#pTitle').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}});
$('#pTitle').addEventListener('input',e=>{const t=e.target;t.value=t.value.replace(/\n/g,' ');t.style.height='auto';t.style.height=t.scrollHeight+'px'});

/* ---------- notificaciones ---------- */
function renderNotes(){const ns=Object.values(P.S.notes).filter(n=>n.to===P.me).sort((a,b)=>b.at-a.at).slice(0,25);
  $('#notesL').innerHTML=!P.me?'<li class="none">Elige tu nombre arriba para ver tus notificaciones.</li>':ns.map(n=>`<li class="${n.read?'':'new'}"><button data-note="${esc(n.id)}"><span>${esc(n.txt)}</span><small>${P.ago?P.ago(n.at):''}</small></button></li>`).join('')||'<li class="none">No tienes notificaciones.</li>';prefsAvisos()}
$('#bell').addEventListener('click',()=>{const n=$('#notes');n.classList.toggle('on');if(n.classList.contains('on'))renderNotes()});
$('#notesL').addEventListener('click',e=>{const b=e.target.closest('[data-note]');if(b)abrirAviso(P.S.notes[b.dataset.note])});
/* ---------- avisos: abrirlos, preferencias y aviso del navegador ---------- */
/* Abre aquello de lo que habla el aviso: la tarea, o el elemento del tablero donde se comentó. Devuelve si fue a algún lado. */
function irCli(sub){location.hash='clientes';if(!sub)return;setTimeout(()=>{const f=$('#cli iframe');if(!f)return;try{const w=f.contentWindow;if(w.F&&w.F.listo)w.location.hash=sub;else f.src=f.src.split('#')[0]+'#'+sub}catch(e){}},80)}
function abrirAviso(n){if(!n)return false;if(!n.read)P.put('notes',{...n,read:true});$('#notes').classList.remove('on');
  const r=String(n.ref||'');
  if(r.startsWith('clientes')){irCli(r.split('>')[1]||'');return true}
  if(/^b\/[\w-]+(\/[\w-]+){0,2}$/.test(r)){location.hash=r;return true}
  const c=P.S.cards[n.card];if(n.card&&!c)P.toast('Esa tarea ya no está visible en Friday',null);if(c){irTarea(c.id);return true}return false}
function pushOn(){try{return localStorage.getItem('fr-push')==='1'&&'Notification'in window&&Notification.permission==='granted'}catch(e){return false}}
const fp=()=>(P.live&&window.FridayPush)||null,esTel=()=>{try{return matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<700}catch(e){return false}};
function prefsAvisos(){const m=$('#nMail'),p=$('#nPush');if(!m||!p)return;const yo=P.mem(P.me),on=!!yo&&yo.mail!==false;
  m.disabled=!yo||!P.live;m.checked=on;$('#nMailT').textContent=!yo?'Disponible cuando tengas tu ficha en el equipo':on?'Cada aviso llega también a tu correo de acceso':'Apagado: los avisos solo aparecen aquí';
  const F=fp(),s=F?F.soporte():'no',g=$('#nGuia'),pr=$('#nProbar'),T=$('#nPushT');
  $('#nPushB').textContent=esTel()?'Avisar en este teléfono':'Avisar en este navegador';if(s!=='instalar')g.hidden=true;pr.hidden=true;
  if(s==='si'){const perm=Notification.permission,enc=F.encendido();p.disabled=perm==='denied'||!F.listo();p.checked=enc;pr.hidden=!enc;
    T.textContent=perm==='denied'?(F.ios?'Bloqueado: permítelo en Ajustes, Notificaciones, Friday':'Bloqueado: permítelo en los ajustes del sitio, en tu navegador'):enc?'Encendido: te avisa aunque Friday esté cerrado':'Te avisa aunque Friday esté cerrado';return}
  if(s==='instalar'){p.disabled=false;p.checked=false;T.textContent='En iPhone, primero agrega Friday a tu pantalla de inicio';return}
  if(s==='viejo'){p.disabled=true;p.checked=false;T.textContent='Tu iPhone necesita iOS 16.4 o posterior para recibir avisos';return}
  const hay='Notification'in window,perm=hay?Notification.permission:'denied';p.disabled=!hay||perm==='denied';p.checked=pushOn();
  T.textContent=!hay?'Este navegador no permite avisos':perm==='denied'?'Bloqueado: permítelo en los ajustes del sitio, en tu navegador':p.checked?'Encendido mientras Friday esté abierto en una pestaña':'Te avisa aunque estés en otra pestaña, con Friday abierto'}
$('#nMail').addEventListener('change',e=>{const yo=P.mem(P.me);if(!yo){e.target.checked=false;return}const {mail,...resto}=yo;P.put('team',e.target.checked?resto:{...resto,mail:false});P.toast(e.target.checked?'Avisos por correo encendidos':'Avisos por correo apagados',null)});
$('#nPush').addEventListener('change',async e=>{const t=e.target,F=fp(),s=F?F.soporte():'no';
  if(s==='instalar'){t.checked=false;const g=$('#nGuia');g.hidden=!g.hidden;if(!g.hidden)g.scrollIntoView({block:'nearest'});return}
  if(s==='si'){
    if(t.checked){const va=F.encender();t.disabled=true;const r=await va;t.disabled=false;prefsAvisos();
      if(r==='ok'){P.toast(esTel()?'Avisos encendidos en este teléfono':'Avisos encendidos en este navegador',null);F.probar()}
      else P.toast(r==='bloqueado'?'Los avisos quedaron bloqueados: permítelos en los ajustes':'No se pudo encender. Inténtalo de nuevo en un momento',null)}
    else{t.disabled=true;await F.apagar();t.disabled=false;prefsAvisos();P.toast('Avisos apagados en este dispositivo',null)}
    return}
  if(!('Notification'in window)){t.checked=false;return}
  if(t.checked){let p=Notification.permission;if(p==='default'){try{p=await Notification.requestPermission()}catch(_){p='denied'}}
    if(p==='granted'){try{localStorage.setItem('fr-push','1');new Notification('Pra2media Friday',{body:'Listo: aquí verás tus avisos mientras Friday esté abierto.',tag:'fr-prueba'})}catch(_){}}}
  else{try{localStorage.removeItem('fr-push')}catch(_){}}
  prefsAvisos()});
$('#nProbar').addEventListener('click',async e=>{const F=fp(),b=e.currentTarget;if(!F)return;b.disabled=true;const n=await F.probar();b.disabled=false;
  P.toast(n>0?'Enviado: aparecerá en unos segundos':n===0?'Este dispositivo ya no está registrado: apaga y enciende el interruptor':'No se pudo enviar el aviso de prueba',null)});
/* Al tocar un aviso del teléfono con Friday ya abierto, se abre aquí en cuanto llegan sus datos */
function avisoAlLlegar(id){let k=0;const F=fp();if(F)F.traer();(function paso(){const n=P.S.notes[id];if(n&&n.to===P.me){abrirAviso(n);return}if(++k<40)setTimeout(paso,300)})()}
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',e=>{const d=e.data;if(!d||d.friday!=='aviso')return;const m=/#aviso\/([\w-]{1,64})$/.exec(String(d.u||''));if(m)avisoAlLlegar(m[1])});
(async()=>{try{if(!window.FridayPush||!window.claude||!window.claude.use)return;await window.claude.use('user');await window.FridayPush.revisar();prefsAvisos()}catch(e){}})();
/* Avisos que llegan mientras Friday está abierto: la campana se mueve; si Friday no está a la vista, aviso del navegador. */
var AV;
function avisosNuevos(){if(!P.live||!P.me)return;AV=AV||{v:null,de:''};const mios=Object.values(P.S.notes).filter(n=>n.to===P.me);
  if(!AV.v||AV.de!==P.me){AV.v=new Set(mios.map(n=>n.id));AV.de=P.me;
    if(P.avisoPend){const n=P.S.notes[P.avisoPend];P.avisoPend='';setTimeout(()=>{if(!(n&&n.to===P.me)){P.toast('Ese aviso ya no está disponible',null);return}if(!abrirAviso(n))location.hash='mi-dia'},0)}
    return}
  mios.forEach(n=>{if(AV.v.has(n.id))return;AV.v.add(n.id);if(n.read||(n.by&&n.by===P.me))return;
    const b=$('#bell');b.classList.remove('ring');void b.offsetWidth;b.classList.add('ring');
    if((document.hidden||!document.hasFocus())&&pushOn()&&!(fp()&&fp().encendido())){try{const x=new Notification('Pra2media Friday',{body:n.txt,tag:'fr-'+n.id});x.onclick=()=>{window.focus();abrirAviso(P.S.notes[n.id]||n);x.close()}}catch(e){}}
    else if(!$('#toast').classList.contains('on'))P.toast(n.txt,null)})}
$('#notesAll').addEventListener('click',()=>Object.values(P.S.notes).filter(n=>n.to===P.me&&!n.read).forEach(n=>P.put('notes',{...n,read:true})));

/* ---------- automatizaciones ---------- */
const RECIPES=[
  {trig:{t:'status',to:'review'},act:{t:'notify',who:'@rev'}},
  {trig:{t:'status',to:'client'},act:{t:'notify',who:'@comercial'}},
  {trig:{t:'overdue'},act:{t:'prio',v:'Alta'}},
  {trig:{t:'depdone'},act:{t:'notify',who:'@owner'}},
  {trig:{t:'duetoday'},act:{t:'notify',who:'@owner'}},
  {trig:{t:'status',to:'changes'},act:{t:'notify',who:'@owner'}},
  {trig:{t:'created'},act:{t:'notify',who:'@boss'}},
  {trig:{t:'status',to:'approved'},act:{t:'notify',who:'@boss'}}];
function openAutos(){renderAutos();$('#dAuto').showModal()}
function renderAutos(){const a=isBoard()?P.V.board:'*';$('#autoScope').textContent=a==='*'?'todos los tableros':a;
  const rs=Object.values(P.S.autos).filter(r=>r.dept==='*'||r.dept===a).sort((x,y)=>(y.on-x.on)||(y.runs||0)-(x.runs||0));
  $('#autoList').innerHTML=rs.map(r=>{const [t,ac]=P.autoText(r);return `<li class="${r.on?'':'off'}"><p><span>${esc(t)}</span>, <b>${esc(ac)}</b>.<small>${r.dept==='*'?'Todos los tableros':esc(r.dept)} · se ejecutó ${r.runs||0} ${r.runs===1?'vez':'veces'}</small></p><label class="sw2"><input type="checkbox" data-autoon="${esc(r.id)}" ${r.on?'checked':''} aria-label="Activar automatización"><i></i></label><button class="x" data-autodel="${esc(r.id)}" aria-label="Eliminar automatización">×</button></li>`}).join('')||'<li class="none">Todavía no hay automatizaciones en este tablero.</li>';
  const have=new Set(rs.map(r=>JSON.stringify([r.trig,r.act])));
  $('#recipes').innerHTML=RECIPES.filter(r=>!have.has(JSON.stringify([r.trig,r.act]))).map((r,i)=>{const [t,ac]=P.autoText(r);return `<button data-recipe="${RECIPES.indexOf(r)}"><span>${esc(t)}</span>, <b>${esc(ac)}</b></button>`}).join('')||'<p class="cap">Ya usas todas las recetas.</p>';
  buildForm()}
function buildForm(){const tt=$('#aTrig').value,at=$('#aAct').value,a=isBoard()?P.V.board:'';
  $('#aTo').hidden=tt!=='status';$('#aTo').innerHTML=P.STATES.map(s=>`<option value="${s.k}">${s.n}</option>`).join('');
  const who=[...Object.entries(P.WHO).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`),...P.members().map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`)].join('');
  const tgt=$('#aTgt');const cur=tgt.dataset.k;const k=at+(at==='status'?'':'');
  if(cur!==k){tgt.dataset.k=k;
    tgt.innerHTML=at==='prio'?`<select id="aV" aria-label="Prioridad">${P.PRIOS.map(p=>`<option value="${esc(p.k)}">${esc(p.n)}</option>`).join('')}</select>`:at==='status'?`<select id="aV" aria-label="Estado">${P.PICK.map(k=>P.ST[k]).map(s=>`<option value="${s.k}">${s.n}</option>`).join('')}</select>`:at==='update'?`<input id="aV" maxlength="120" placeholder="Texto del comentario" aria-label="Texto del comentario">`:`<select id="aV" aria-label="Persona">${who}</select>`}
  $('#aScope').innerHTML=(a?`<option value="${esc(a)}">Solo en ${esc(a)}</option>`:'')+'<option value="*">En todos los tableros</option>'}
$('#aTrig').addEventListener('change',buildForm);$('#aAct').addEventListener('change',buildForm);
$('#fAuto').addEventListener('submit',e=>{e.preventDefault();const tt=$('#aTrig').value,at=$('#aAct').value,v=$('#aV').value;
  if(at==='update'&&!v.trim())return;
  const trig={t:tt};if(tt==='status')trig.to=$('#aTo').value;const act={t:at};if(at==='prio')act.v=v;else if(at==='status')act.to=v;else if(at==='update')act.text=v.trim();else act.who=v;
  P.put('autos',{id:P.uid(),dept:$('#aScope').value,on:true,runs:0,trig,act});P.toast('Automatización creada',null)});
$('#dAuto').addEventListener('click',e=>{const r=e.target.closest('[data-recipe]');if(r){const x=RECIPES[+r.dataset.recipe];P.put('autos',{id:P.uid(),dept:isBoard()?P.V.board:'*',on:true,runs:0,trig:x.trig,act:x.act});return}
  const d=e.target.closest('[data-autodel]');if(d){if(d.textContent!=='¿?'){d.textContent='¿?';d.title='Toca otra vez para eliminar';return}P.del('autos',d.dataset.autodel)}});
$('#dAuto').addEventListener('change',e=>{const id=e.target.dataset.autoon;if(id){const r=P.S.autos[id];P.put('autos',{...r,on:e.target.checked})}});

/* ---------- columnas y fórmulas ---------- */
function openCols(){renderCols();$('#dCols').showModal()}
function renderCols(){const b=P.board(P.V.board);
  $('#colVis').innerHTML=P.COLS().map(x=>`<label class="chk"><input type="checkbox" data-col="${esc(x.k)}" ${P.V.hidden.includes(x.k)?'':'checked'}> ${esc(x.n)}</label>`).join('');
  $('#fList').innerHTML=(b.formulas||[]).map(f=>`<li><div><b>${esc(f.name)}</b><code>${esc(f.expr)}</code></div><button class="x" data-fdel="${esc(f.id)}" aria-label="Eliminar fórmula">×</button></li>`).join('')||'<li class="none">Sin fórmulas en este tablero.</li>';
  $('#tokens').innerHTML=Object.keys(P.FIELDS).map(k=>`<button type="button" data-tok="${esc(k)}">${esc(k)}</button>`).join('');prev()}
const prev=()=>{const c=P.boardCards(P.V.board)[0];const ex=$('#fExpr').value;if(!ex.trim()){$('#fPrev').textContent='Escribe una fórmula; los campos van entre llaves.';$('#fPrev').className='cap';return}
  try{const v=c?P.formula(ex,c):P.formula(ex,P.norm({est:0,size:'M',due:P.today(),deps:[]}));$('#fPrev').textContent=c?`Con «${c.t}»: ${P.fmtNum(v)}`:'Fórmula válida';$('#fPrev').className='cap ok'}catch(err){$('#fPrev').textContent=err.message;$('#fPrev').className='cap bad'}};
$('#fExpr').addEventListener('input',prev);
$('#tokens').addEventListener('click',e=>{const b=e.target.closest('[data-tok]');if(!b)return;const i=$('#fExpr');const s=i.selectionStart??i.value.length;i.value=i.value.slice(0,s)+'{'+b.dataset.tok+'}'+i.value.slice(i.selectionEnd??s);i.focus();prev()});
$('#colVis').addEventListener('change',e=>{const k=e.target.dataset.col;if(!k)return;P.V.hidden=e.target.checked?P.V.hidden.filter(x=>x!==k):[...P.V.hidden,k];P.saveV();renderView()});
$('#fForm').addEventListener('submit',e=>{e.preventDefault();const name=$('#fName').value.trim(),expr=$('#fExpr').value.trim();if(!name||!expr)return;
  try{P.formula(expr,P.norm({est:1,size:'M',due:P.today(),start:P.today(),deps:[]}))}catch(err){$('#fPrev').textContent=err.message;$('#fPrev').className='cap bad';return}
  const b=P.board(P.V.board);P.put('boards',{...b,id:P.V.board,formulas:[...(b.formulas||[]),{id:P.uid(),name,expr}]});$('#fName').value='';$('#fExpr').value='';setTimeout(renderCols,30)});
$('#fList').addEventListener('click',e=>{const d=e.target.closest('[data-fdel]');if(!d)return;const b=P.board(P.V.board);P.put('boards',{...b,id:P.V.board,formulas:(b.formulas||[]).filter(f=>f.id!==d.dataset.fdel)});setTimeout(renderCols,30)});

/* ---------- enlaces y canales de clientes ---------- */
let linkCtx=null,tagCtx=null;
function openLink(id,f){const cl=P.clientById(id);if(!cl)return;linkCtx={id,f};const v=cl[f]||{};
  $('#lnkT').textContent=f==='ficha'?'Ficha del cliente':'Reporte Looker';$('#lnkLabel').value=v.label||(f==='ficha'?'Ficha de cliente':cl.name+' | Performance digital');$('#lnkUrl').value=v.url||'';$('#lnkErr').textContent='';$('#bLnkDel').hidden=!cl[f];$('#dLink').showModal();setTimeout(()=>$('#lnkUrl').focus(),30)}
$('#fLink').addEventListener('submit',e=>{e.preventDefault();const cl=P.clientById(linkCtx.id);const label=$('#lnkLabel').value.trim(),url=$('#lnkUrl').value.trim();
  if(url&&!/^https?:\/\//i.test(url)){$('#lnkErr').textContent='El enlace debe empezar con https://';return}
  if(!label&&!url){$('#lnkErr').textContent='Escribe al menos el texto o el enlace';return}
  P.saveClient(cl,{[linkCtx.f]:{label:label||url,url}});$('#dLink').close()});
$('#bLnkDel').addEventListener('click',()=>{const cl=P.clientById(linkCtx.id);P.saveClient(cl,{[linkCtx.f]:null});$('#dLink').close()});
function openTag(id){tagCtx=id;$('#tagIn').value='';$('#dTag').showModal();setTimeout(()=>$('#tagIn').focus(),30)}
$('#fTag').addEventListener('submit',e=>{e.preventDefault();const v=$('#tagIn').value.trim();if(!v)return;const cl=P.clientById(tagCtx);if(!cl.ch.includes(v))P.saveClient(cl,{ch:[...cl.ch,v]});$('#dTag').close()});

/* ---------- puntos, equipo ---------- */
/* Equipo: cada persona se vincula con su cuenta de la organización (búsqueda por nombre o correo). Solo el administrador lo edita. */
const isAdmin=()=>!(P.live&&P.uidMe)||!!P.canAdmin;
const acctCell=m=>{const ad=isAdmin();
  if(m.uid)return `<div class="acct"><span class="acn" data-acct="${esc(m.uid)}">Cuenta vinculada</span><small class="ace" data-acmail="${esc(m.uid)}"></small></div>${ad?`<button type="button" data-unlink="${esc(m.id)}">Desvincular</button>`:''}`;
  if(!P.user)return '<div class="acct"><small>Se vincula cuando el tablero está en vivo</small></div>';
  return ad?`<div class="acpick"><input data-acin="${esc(m.id)}" placeholder="Buscar su cuenta por nombre o correo" aria-label="Cuenta de ${esc(m.name)}" autocomplete="off"><ul class="acres" data-acres="${esc(m.id)}" hidden></ul></div>`:'<div class="acct"><small class="warnc">Sin cuenta vinculada</small></div>'};
/* ---------- color de cada persona: cada quien el suyo; quien administra, el de cualquiera ---------- */
const PCOLORS=[['#ffcb00','Amarillo'],['#fdab3d','Ámbar'],['#ff6d3b','Naranja'],['#ff5ac4','Rosa'],['#d98a9e','Rosa viejo'],['#bb3354','Vino'],['#b884f5','Lila'],['#784bd1','Violeta'],['#5559df','Índigo'],['#579bfc','Azul'],['#7bc8ff','Celeste'],['#007eb5','Azul petróleo'],['#2fc6a4','Turquesa'],['#175a63','Verde azulado'],['#9cd326','Lima'],['#c4a484','Arena'],['#7f5347','Café'],['#8a8f93','Gris']];
const canColor=m=>!!m&&(isAdmin()||(P.live&&P.uidMe?m.uid===P.uidMe:m.id===P.me));
const colorDe=id=>((P.colorDe&&P.colorDe(id))||'').toLowerCase();
const usoColor=id=>{const u={};P.members().forEach(x=>{if(x.id===id)return;const c=colorDe(x.id);if(c)(u[c]=u[c]||[]).push(x.name.split(' ')[0])});return u};
let colorAbierto='';
const setColor=(id,hex)=>{const m=P.mem(id);if(!m||!canColor(m)||!/^#[0-9a-f]{6}$/i.test(hex||''))return;hex=hex.toLowerCase();if(colorDe(id)===hex)return;
  const antes=m.color,et=P.puente&&P.puente.colorPersona?P.puente.colorPersona(id,hex):null;P.put('team',{...m,color:hex});
  P.toast('Color de '+m.name.split(' ')[0]+' actualizado',()=>{const y={...P.mem(id)};if(antes)y.color=antes;else delete y.color;P.put('team',y);if(et)P.puente.colorPersona(id,et);if($('#dTeam').open)renderTeam()})};
const paleta=m=>{const cur=colorDe(m.id),uso=usoColor(m.id);return `<div class="tmpal" role="group" aria-label="Color de ${esc(m.name)}">${PCOLORS.map(([c,n])=>`<button type="button" class="psw${cur===c?' on':''}" data-pcolor="${c}" data-pm="${esc(m.id)}" style="--c:${c}" aria-pressed="${cur===c}" aria-label="${n}${uso[c]?' (lo usa '+esc(uso[c].join(', '))+')':''}" title="${n}${uso[c]?' · lo usa '+esc(uso[c].join(', ')):''}">${uso[c]?'<i></i>':''}</button>`).join('')}<input type="color" class="psw otro" data-colorin="${esc(m.id)}" value="${/^#[0-9a-f]{6}$/.test(cur)?cur:'#579bfc'}" aria-label="Elegir otro color para ${esc(m.name)}" title="Elegir otro color"></div>`};
/* ---------- foto de perfil: cada quien la suya; quien administra, la de cualquiera ---------- */
const canFoto=m=>!!m&&!!window.Fotos&&(isAdmin()||(P.live&&P.uidMe?m.uid===P.uidMe:m.id===P.me));
const avFoto=m=>canFoto(m)?P.av(m.id).replace('<span class="av ',`<span role="button" tabindex="0" data-foto="${esc(m.id)}" aria-label="Cambiar la foto de ${esc(m.name)}" class="av canfoto `):P.av(m.id);
let fotoFor='';const fotoIn=document.createElement('input');fotoIn.type='file';fotoIn.accept='image/*';fotoIn.hidden=true;fotoIn.setAttribute('aria-label','Foto de perfil');document.body.append(fotoIn);
const setFoto=(id,url)=>{const m=P.mem(id);if(!m||!canFoto(m))return;const prev=m.photo,x={...m};if(url)x.photo=url;else delete x.photo;P.put('team',x);
  P.toast(url?'Foto de '+m.name.split(' ')[0]+' actualizada':'Foto de '+m.name.split(' ')[0]+' quitada',()=>{const y={...P.mem(id)};if(prev)y.photo=prev;else delete y.photo;P.put('team',y)})};
fotoIn.addEventListener('change',async()=>{const f=fotoIn.files[0],id=fotoFor;fotoIn.value='';if(!f||!canFoto(P.mem(id)))return;
  try{setFoto(id,await Fotos.leer(f))}catch(e){P.toast(e.message==='grande'?'Esa imagen pesa demasiado. Usa una de menos de 25 MB':'No pude leer esa imagen. Prueba con un JPG o PNG',null)}});
const subirFoto=id=>{if(!canFoto(P.mem(id)))return;fotoFor=id;fotoIn.click()};
function renderTeam(){const list=$('#teamList');if(list.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
  const ad=isAdmin(),ms=P.members().sort((a,b)=>(a.area||'~').localeCompare(b.area||'~')||a.name.localeCompare(b.name)),linked=ms.filter(m=>m.uid).length;
  $('#teamIntro').innerHTML=P.user&&P.live?`<p class="cap" style="margin:0 0 6px">${linked} de ${ms.length} personas tienen su cuenta vinculada. Cada una entra con su propia cuenta y el tablero sabe quién es: nadie puede actuar ni sumar puntos en nombre de otro.${ad?'':' Solo el administrador puede editar el equipo.'}</p>`:'<p class="cap" style="margin:0 0 6px">Cuando el tablero esté en vivo, aquí vinculas a cada persona con su cuenta.</p>';
  list.innerHTML=ms.map(m=>`<div class="tm">${avFoto(m)}<div class="tmn"><b><i class="pdot" style="background:${colorDe(m.id)||'transparent'}" aria-hidden="true"></i>${esc(m.name)}</b>${ad?`<span class="tmsel"><select data-tarea="${esc(m.id)}" aria-label="Departamento de ${esc(m.name)}">${[...new Set([...P.DEPTS0,...P.depts()]),''].map(a=>`<option value="${esc(a)}" ${a===(m.area||'')?'selected':''}>${esc(P.areaN(a))}</option>`).join('')}</select><select data-trole="${esc(m.id)}" aria-label="Rol de ${esc(m.name)}"><option value="equipo">Equipo</option><option value="jefe" ${m.role==='jefe'?'selected':''}>Jefe de área</option></select></span>`:`<small>${esc(P.areaN(m.area))} · ${m.role==='jefe'?'Jefe de área':'Equipo'}</small>`}${canFoto(m)||canColor(m)?`<span class="tmf">${canFoto(m)?`<button type="button" class="lnk" data-foto="${esc(m.id)}">${Fotos.ok(m)?'Cambiar foto':'Subir foto'}</button>${Fotos.ok(m)?`<button type="button" class="lnk" data-fotoq="${esc(m.id)}">Quitar foto</button>`:''}`:''}${canColor(m)?`<button type="button" class="lnk" data-colorb="${esc(m.id)}" aria-expanded="${colorAbierto===m.id}">Cambiar color</button>`:''}</span>`:''}${canColor(m)&&colorAbierto===m.id?paleta(m):''}</div>${acctCell(m)}${ad?`<button type="button" class="tmx" data-rm="${esc(m.id)}" aria-label="Quitar a ${esc(m.name)}">Quitar</button>`:''}</div>`).join('')||'<p class="cap">Aún no hay nadie. Agrega a la primera persona abajo.</p>';
  $('#fTeam').hidden=!ad;$('#bWipe').hidden=!ad||!$('#wipeBox').hidden;if(!ad)$('#wipeBox').hidden=true;$('#welModeBox').hidden=!ad;$('#welMode').value=P.welcomeMode();$('#tAcctF').hidden=!(P.user&&P.live);
  $('#areas').innerHTML=[...new Set([...P.DEPTS0,...P.depts()])].map(a=>`<option value="${esc(a)}">`).join('');
  const ids=ms.filter(m=>m.uid).map(m=>m.uid);
  if(P.user&&ids.length)P.user.profiles(ids).then(ps=>{ids.forEach(id=>{const p=ps[id];if(!p)return;list.querySelectorAll(`[data-acct="${CSS.escape(id)}"]`).forEach(el=>el.textContent=p.name||'Cuenta vinculada');list.querySelectorAll(`[data-acmail="${CSS.escape(id)}"]`).forEach(el=>el.textContent=p.email||'')})})}
const showHits=(ul,hits,taken)=>{ul.innerHTML='';if(!hits.length){const li=document.createElement('li');li.className='none';li.textContent='Sin resultados. Prueba con el correo.';ul.append(li)}
  hits.forEach(h=>{const li=document.createElement('li'),bt=document.createElement('button');bt.type='button';bt.dataset.pick=h.id;const im=document.createElement('img');im.src=h.avatarUrl;im.alt='';const sp=document.createElement('span'),b=document.createElement('b'),sm=document.createElement('small');b.textContent=h.name;sm.textContent=(h.email||'')+(taken(h.id)?' · ya vinculada a '+taken(h.id):'')+(h.guest?' · invitado':'');sp.append(b,sm);bt.append(im,sp);li.append(bt);ul.append(li)});ul.hidden=false};
const takenBy=uid=>{const m=P.members().find(x=>x.uid===uid);return m?m.name:''};
const runSearch=async(inp,ul,q)=>{if(!P.user)return;const hits=await P.user.search(q);if(document.activeElement!==inp&&!ul.matches(':hover'))return;showHits(ul,hits,takenBy)};
const assign=(mid,uid)=>{const prev=P.members().find(x=>x.uid===uid&&x.id!==mid);if(prev){const {uid:_,...r}=prev;P.put('team',r)}const m=P.mem(mid);if(m)P.put('team',{...m,uid});document.activeElement?.blur();P.toast(`Cuenta vinculada a ${m?m.name:''}`,null);setTimeout(renderTeam,30)};
$('#teamList').addEventListener('focusin',e=>{const i=e.target.closest('[data-acin]');if(!i)return;const m=P.mem(i.dataset.acin);runSearch(i,i.nextElementSibling,i.value.trim()||m?.name||'')});
$('#teamList').addEventListener('input',e=>{const i=e.target.closest('[data-acin]');if(i)runSearch(i,i.nextElementSibling,i.value.trim())});
$('#teamList').addEventListener('focusout',e=>{const i=e.target.closest('[data-acin]');if(i)setTimeout(()=>{if(!$('#teamList').contains(document.activeElement)||!document.activeElement.closest('.acpick')){i.nextElementSibling.hidden=true;if(pendingTeam){pendingTeam=false;renderTeam()}}},150)});
$('#teamList').addEventListener('change',e=>{const i=e.target.closest('[data-colorin]');if(!i)return;const id=i.dataset.colorin,v=i.value;i.blur();setColor(id,v);renderTeam()});
let pendingTeam=false;
/* Cambiar de departamento o de rol sin perder las tareas de la persona */
$('#teamList').addEventListener('change',e=>{const s=e.target,id=s.dataset.tarea||s.dataset.trole,m=id&&P.mem(id);if(!m||!isAdmin())return;const p=s.dataset.tarea?{area:s.value}:{role:s.value};s.blur();P.put('team',{...m,...p});P.toast(m.name+': '+(s.dataset.tarea?P.areaN(s.value):s.value==='jefe'?'jefe de área':'equipo'),()=>P.put('team',m))});
$('#teamList').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('span[data-foto]')){e.preventDefault();subirFoto(e.target.dataset.foto)}});
$('#teamList').addEventListener('click',e=>{const cb=e.target.closest('[data-colorb]');if(cb){const id=cb.dataset.colorb;colorAbierto=colorAbierto===id?'':id;renderTeam();$('#teamList').querySelector(`[data-colorb="${CSS.escape(id)}"]`)?.focus();return}
  const pc=e.target.closest('[data-pcolor]');if(pc){const id=pc.dataset.pm;setColor(id,pc.dataset.pcolor);renderTeam();$('#teamList').querySelector(`[data-pm="${CSS.escape(id)}"][aria-pressed="true"]`)?.focus();return}
  const fq=e.target.closest('[data-fotoq]');if(fq){setFoto(fq.dataset.fotoq,'');return}const ft=e.target.closest('[data-foto]');if(ft){subirFoto(ft.dataset.foto);return}
  const pk=e.target.closest('[data-pick]');if(pk){assign(pk.closest('.acres').dataset.acres,pk.dataset.pick);return}
  const ul=e.target.dataset?.unlink;if(ul){const m=P.mem(ul);if(m){const {uid,...rest}=m;P.put('team',rest);P.toast(m.name+' quedó sin cuenta vinculada',null)}return}
  const id=e.target.dataset?.rm;if(!id)return;if(e.target.textContent!=='¿Seguro?'){e.target.textContent='¿Seguro?';return}P.del('team',id)});
/* cuenta al agregar una persona nueva */
$('#tAcct').addEventListener('focus',e=>runSearch(e.target,$('#tAcctR'),e.target.value.trim()||$('#tN').value.trim()));
$('#tAcct').addEventListener('input',e=>{$('#tAcct').dataset.uid='';runSearch(e.target,$('#tAcctR'),e.target.value.trim())});
$('#tAcct').addEventListener('blur',()=>setTimeout(()=>{$('#tAcctR').hidden=true},150));
$('#tAcctR').addEventListener('click',e=>{const pk=e.target.closest('[data-pick]');if(!pk)return;const nm=pk.querySelector('b').textContent;$('#tAcct').dataset.uid=pk.dataset.pick;$('#tAcct').value=nm;if(!$('#tN').value.trim())$('#tN').value=nm;$('#tAcctR').hidden=true});
$('#fTeam').addEventListener('submit',e=>{e.preventDefault();if(!isAdmin())return;const m={id:P.uid(),name:$('#tN').value.trim(),area:$('#tA').value.trim(),role:$('#tR').value};if(!m.name||!m.area)return;const u=$('#tAcct').dataset.uid;if(u){const prev=P.members().find(x=>x.uid===u);if(prev){const {uid:_,...r}=prev;P.put('team',r)}m.uid=u}P.put('team',m);$('#tN').value='';$('#tAcct').value='';$('#tAcct').dataset.uid='';P.toast(m.name+' agregado al equipo',null)});
/* «Borrar todo» no se ejecuta con dos clics: hay que escribir BORRAR, tal cual, para que el botón se active. */
const wipeCerrar=()=>{$('#wipeBox').hidden=true;$('#wipeTxt').value='';$('#wipeOk').disabled=true;$('#bWipe').hidden=!isAdmin();$('#bWipe').setAttribute('aria-expanded','false')};
const wipeVale=()=>$('#wipeTxt').value.trim()==='BORRAR';
$('#bWipe').addEventListener('click',e=>{e.currentTarget.hidden=true;e.currentTarget.setAttribute('aria-expanded','true');$('#wipeBox').hidden=false;$('#wipeTxt').focus()});
$('#wipeTxt').addEventListener('input',()=>{$('#wipeOk').disabled=!wipeVale()});
$('#wipeNo').addEventListener('click',()=>{wipeCerrar();$('#bWipe').focus()});
$('#wipeBox').addEventListener('submit',e=>{e.preventDefault();if(!wipeVale()||!isAdmin())return;P.wiping=true;for(const col of ['cards','events','team','updates','acts','notes'])for(const id of Object.keys(P.S[col]))P.del(col,id);P.wiping=false;P.me='';try{localStorage.removeItem('p2m-me')}catch(x){}wipeCerrar();P.toast('Tablero vacío: agrega a tu equipo',null)});
{const chipColor=m=>{const ch=$('#meChip'),cur=colorDe(m.id),uso=usoColor(m.id);P.menu(ch,PCOLORS.map(([c,n])=>({v:c,on:cur===c,html:`<i class="gsw pswm" style="--c:${c}"></i>${n}${uso[c]?`<small class="puso">${esc(uso[c].join(', '))}</small>`:''}`})),c=>setColor(m.id,c),'Mi color')};
  const chipFoto=()=>{const ch=$('#meChip'),m=P.mem(ch.dataset.m);if(!m||!(canFoto(m)||canColor(m)))return;
  P.menu(ch,[...(canFoto(m)?[{v:'c',html:Fotos.ok(m)?'Cambiar mi foto':'Subir mi foto'},...(Fotos.ok(m)?[{v:'q',html:'Quitar mi foto'}]:[])]:[]),...(canColor(m)?[{v:'k',html:`<i class="gsw pswm" style="--c:${colorDe(m.id)||'#8a8f93'}"></i>Cambiar mi color`}]:[])],v=>{if(v==='c')subirFoto(m.id);else if(v==='q')setFoto(m.id,'');else if(v==='k')setTimeout(()=>chipColor(m),0)})};
  $('#meChip').addEventListener('click',chipFoto);$('#meChip').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chipFoto()}})}
$('#who').addEventListener('change',e=>{if(P.uidMe&&P.live)return;P.me=e.target.value;lastMine=null;try{localStorage.setItem('p2m-me',P.me)}catch(x){}P.onChange()});
$('#toastU').addEventListener('click',P.undo);
document.addEventListener('submit',e=>{if(e.target.id!=='fCheck')return;e.preventDefault();if(!P.me)return;const day=P.today(),id=P.me+'_'+day;
  const o={...(P.S.checkins[id]||{}),id,who:P.me,day,block:$('#ciBlock').value.trim(),at:Date.now()};
  const first=!(P.S.checkins[id]||{}).at;document.activeElement?.blur();P.V.ciEd=false;P.mencionar(o.block,(P.S.checkins[id]||{}).block,'en su check-in');P.put('checkins',o);P.toast(first?(o.block?'Check-in guardado. Tu jefe ya lo ve':'Check-in guardado. ¡Buen día!'):'Check-in actualizado',null);if(first)P.ding()});
const syncMode=()=>{const d=P.isDay();$('#modeB').setAttribute('aria-label',d?'Cambiar a modo noche':'Cambiar a modo día');$('#modeB').title=d?'Modo noche':'Modo día'};syncMode();
$('#modeB').addEventListener('click',()=>{const d=!P.isDay();if(d)document.documentElement.dataset.mode='day';else delete document.documentElement.dataset.mode;try{localStorage.setItem('p2m-mode',d?'day':'night')}catch(x){}P.applyMode();syncMode();P.render()});
$('#bSound').textContent='Sonido: '+(P.sound?'sí':'no');

/* ---------- identidad: cada cuenta queda vinculada a un nombre del equipo ---------- */
(async()=>{try{const u=window.claude?.use?await window.claude.use('user'):null;if(!u)return;P.user=u;const id=await u.id();if(!id){P.onChange();return}P.uidMe=String(id);P.canAdmin=!!(await u.isOwner().catch(()=>false))||!!(await u.canEdit().catch(()=>false));P.onChange()}catch(e){}})();


/* ---------- fechas en formato local (día y mes) ---------- */
P.dateFx=root=>root.querySelectorAll('input[type=date]:not([data-fx])').forEach(i=>{if(i.closest('.cell'))return;i.dataset.fx=1;
  const w=document.createElement('span');w.className='dwrap '+(i.className||'');i.parentNode.insertBefore(w,i);w.appendChild(i);
  const s=document.createElement('span');s.className='dtxt';w.prepend(s);
  const up=()=>{s.textContent=i.value?P.pd(i.value).toLocaleDateString('es-EC',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'Elegir fecha';w.classList.toggle('empty',!i.value)};
  up();i.addEventListener('change',up);i.addEventListener('input',up);});

/* ---------- buscador y atajos de teclado ---------- */
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
let cmdItems=[],cmdSel=0;
const cmdAll=()=>{const L=[];
  L.push({k:'Ir a',t:'Mi día',run:()=>location.hash='mi-dia'},{k:'Ir a',t:'Resumen general',run:()=>location.hash='resumen'},{k:'Ir a',t:'Todos los clientes',run:()=>location.hash='clientes'});
  Object.values((P.arbol||P.puente?.S||{mb:{}}).mb).filter(b=>b.ws==='creativa'&&!b.z&&b.id!==P.OCULTO).forEach(b=>L.push({k:'Tablero',t:b.name,run:()=>location.hash='b/'+b.id}));
  L.push({k:'Acción',t:'Nueva tarea',hint:'N',run:()=>P.newTask()},{k:'Acción',t:P.isDay()?'Cambiar a modo noche':'Cambiar a modo día',run:()=>$('#modeB').click()},{k:'Acción',t:'Empezar una sesión de foco',run:()=>{location.hash='enfoque'}},{k:'Ir a',t:'Enfoque',run:()=>location.hash='enfoque'},{k:'Acción',t:'Ver el video de bienvenida',run:()=>openWelcome(false)},{k:'Acción',t:'Reglas del juego',run:()=>$('#dRules').showModal()},{k:'Acción',t:'Atajos de teclado',hint:'?',run:()=>$('#dKeys').showModal()});
  if(P.puedeHist&&P.puedeHist())L.push({k:'Acción',t:'Historial de eliminados',run:()=>P.openHist()});
  P.cards().filter(c=>c.st!=='approved').sort((a,b)=>P.byDue(a,b)).forEach(c=>L.push({k:'Tarea',t:c.t,sub:[P.areaOf(c),c.client,P.ST[c.st].n].filter(Boolean).join(' · '),run:()=>irTarea(c.id)}));
  P.clientList().forEach(cl=>L.push({k:'Cliente',t:cl.name,run:()=>location.hash='clientes'}));
  P.members().forEach(m=>L.push({k:'Persona',t:m.name,sub:P.areaN(m.area),run:()=>{location.hash='resumen';setTimeout(()=>{P.V.person=m.id;P.onChange();renderHead();renderView()},80)}}));
  return L};
const cmdRender=()=>{const q=norm($('#cmdQ').value.trim());const all=cmdAll();
  cmdItems=(q?all.filter(x=>norm(x.t+' '+(x.sub||'')+' '+x.k).includes(q)):all.filter(x=>x.k!=='Tarea'&&x.k!=='Cliente'&&x.k!=='Persona')).slice(0,40);cmdSel=Math.min(cmdSel,Math.max(0,cmdItems.length-1));
  $('#cmdL').innerHTML=cmdItems.map((x,i)=>`<li><button type="button" data-ci="${i}" class="${i===cmdSel?'on':''}"><span class="ck2">${esc(x.k)}</span><span class="ct"><b>${esc(x.t)}</b>${x.sub?`<small>${esc(x.sub)}</small>`:''}</span>${x.hint?`<kbd>${esc(x.hint)}</kbd>`:''}</button></li>`).join('')||'<li class="none">Sin resultados</li>';
  $('#cmdL .on')?.scrollIntoView({block:'nearest'})};
const openCmd=()=>{if($('#dCmd').open)return;closeMenu();$('#cmdQ').value='';cmdSel=0;cmdRender();$('#dCmd').showModal();$('#cmdQ').focus()};
const runCmd=i=>{const x=cmdItems[i];if(!x)return;$('#dCmd').close();x.run()};
$('#cmdQ').addEventListener('input',()=>{cmdSel=0;cmdRender()});
$('#cmdQ').addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();cmdSel=Math.min(cmdItems.length-1,cmdSel+1);cmdRender()}else if(e.key==='ArrowUp'){e.preventDefault();cmdSel=Math.max(0,cmdSel-1);cmdRender()}else if(e.key==='Enter'){e.preventDefault();runCmd(cmdSel)}});
$('#cmdL').addEventListener('click',e=>{const b=e.target.closest('[data-ci]');if(b)runCmd(+b.dataset.ci)});
$('#cmdBtn')?.addEventListener('click',openCmd);
const typing=el=>el&&(el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='SELECT'||el.isContentEditable);
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openCmd();return}
  if(document.querySelector('dialog[open]')||typing(e.target)||e.metaKey||e.ctrlKey||e.altKey)return;
  const card=e.target.closest?.('.card');
  if(card&&isBoard()&&P.V.view==='kanban'){const c=P.S.cards[card.dataset.id];if(!c)return;const idx=P.STATES.findIndex(s=>s.k===c.st);
    if(e.key==='Enter'||e.key==='e'){e.preventDefault();P.openPanel(c.id);return}
    if(/^[1-6]$/.test(e.key)){e.preventDefault();const to=P.STATES[+e.key-1]?.k;if(to){P.setStatus(c,to,ptOf(card));setTimeout(()=>document.querySelector(`.card[data-id="${CSS.escape(c.id)}"]`)?.focus(),60)}return}
    if(e.key===']'||e.key==='['){e.preventDefault();const to=e.key===']'?{todo:'doing',doing:'review',review:'client',changes:'review',client:'approved'}[c.st]:{doing:'todo',review:'doing',changes:'doing',client:'review',approved:'client'}[c.st];if(to){P.setStatus(c,to,ptOf(card));setTimeout(()=>document.querySelector(`.card[data-id="${CSS.escape(c.id)}"]`)?.focus(),60)}return}
    if(e.key.startsWith('Arrow')){e.preventDefault();const col=card.closest('.col'),cards=[...col.querySelectorAll('.card')],i=cards.indexOf(card);
      if(e.key==='ArrowDown')cards[i+1]?.focus();else if(e.key==='ArrowUp')cards[i-1]?.focus();
      else{let s=e.key==='ArrowRight'?col.nextElementSibling:col.previousElementSibling;while(s&&!s.querySelector('.card'))s=e.key==='ArrowRight'?s.nextElementSibling:s.previousElementSibling;s?.querySelector('.card')?.focus()}return}}
  if(e.key==='n'||e.key==='N'){e.preventDefault();P.newTask();return}
  if(e.key==='?'){e.preventDefault();$('#dKeys').showModal();return}
  if(e.key==='/'){e.preventDefault();($('#q')||{}).focus?.();return}});

/* ---------- bienvenida obligatoria ---------- */
P.FILM_URL='https://claude.ai/artifact/Vjkzy3BfwFZqBACb7JU9ja';P.WELCOME_VIDEO=window.P2_WELCOME_VIDEO||'/_blob/c7dd93c701771c1aba571f703480bf2e';P.WELCOME_SECS=45;
const welcomed=()=>{const m=P.mem(P.me);if(P.live&&P.uidMe&&m)return !!m.welcomed;try{return localStorage.getItem('p2m-welcome')==='1'}catch(x){return true}};
const markWelcomed=()=>{try{localStorage.setItem('p2m-welcome','1')}catch(x){}const m=P.mem(P.me);if(m&&!m.welcomed)P.put('team',{...m,welcomed:Date.now()})};
let welT=null,welMust=false;
function openWelcome(must){welMust=must;const d=$('#dWelcome'),go=$('#welGo'),v=$('#welVid');clearInterval(welT);d.classList.toggle('must',must);
  $('#welSkip').hidden=must;go.disabled=must;go.textContent=must?'Mira el video para continuar':'Cerrar';
  if(P.WELCOME_VIDEO){v.hidden=false;$('#welLink').hidden=true;v.src=P.WELCOME_VIDEO;let max=0;v.currentTime=0;
    v.ontimeupdate=()=>{if(must&&v.currentTime>max+1.5){v.currentTime=max}else max=Math.max(max,v.currentTime)};
    v.onended=()=>{go.disabled=false;go.textContent=must?'Empezar a usar Pra2media Friday':'Cerrar'};
    v.onerror=()=>{v.hidden=true;$('#welLink').hidden=false;$('#welLink').href=P.FILM_URL;if(must){go.textContent='Abre el video para continuar';$('#welLink').onclick=()=>{let left=P.WELCOME_SECS;clearInterval(welT);welT=setInterval(()=>{left--;go.textContent=left>0?`Podrás continuar en ${left} s`:'Ya lo vi: empezar';if(left<=0){clearInterval(welT);go.disabled=false}},1000)}}};}
  else{v.hidden=true;$('#welLink').hidden=false;$('#welLink').href=P.FILM_URL;
    $('#welLink').onclick=()=>{if(!must)return;let left=P.WELCOME_SECS;go.textContent=`Podrás continuar en ${left} s`;clearInterval(welT);welT=setInterval(()=>{left--;if(left<=0){clearInterval(welT);go.disabled=false;go.textContent='Ya lo vi: empezar'}else go.textContent=`Podrás continuar en ${left} s`},1000)}}
  if(!d.open)d.showModal()}
$('#dWelcome').addEventListener('cancel',e=>{if(welMust)e.preventDefault()});
/* El video de las reglas se detiene al cerrar la ventana. */
{const d=$('#dRules'),parar=()=>{if(!d.open)$('#rulVid').pause()};d.addEventListener('close',parar);new MutationObserver(parar).observe(d,{attributes:true,attributeFilter:['open']})}
$('#welGo').addEventListener('click',()=>{if($('#welGo').disabled)return;if(welMust)markWelcomed();$('#welVid').pause();$('#dWelcome').close();clearInterval(welT)});
$('#welSkip').addEventListener('click',()=>{$('#welVid').pause();$('#dWelcome').close()});
/* Cuándo sale: 'always' = en cada visita (por ahora), 'new' = solo a quien no lo ha visto. Lo cambia el administrador en «Equipo». */
P.welcomeMode=()=>(P.S.boards.config&&P.S.boards.config.welcome)||'always';
let welShown=false;
function maybeWelcome(){if(window.P2_NO_WELCOME||welShown||$('#dWelcome').open||document.querySelector('dialog[open]'))return;if(P.uidMe&&P.live&&!P.mem(P.me))return;if(!P.depts().length)return;
  if(!welcomed()){welShown=true;openWelcome(true)}else if(P.welcomeMode()==='always'){welShown=true;openWelcome(false)}}
$('#welMode').addEventListener('change',e=>{const c=P.S.boards.config||{id:'config'};P.put('boards',{...c,id:'config',welcome:e.target.value});P.toast(e.target.value==='always'?'La bienvenida saldrá en cada visita':'La bienvenida saldrá solo a quien entra por primera vez',null)});

/* ---------- enfoque: sesión de foco, Mis 3 de hoy, checklist ---------- */
const myCi=()=>P.S.checkins[P.me+'_'+P.today()]||{};
P.ciUpdate=patch=>{if(!P.me){P.toast('Elige tu nombre arriba primero',null);return}const t=P.today(),id=P.me+'_'+t;P.put('checkins',{...(P.S.checkins[id]||{id,who:P.me,day:t}),...patch})};
let fDone=null;
P.startFocus=(cid,mins,quiet)=>{const c=P.S.cards[cid];if(!c)return;if(!P.me||!P.mem(P.me)){P.toast('Elige tu nombre arriba para empezar un bloque de foco',null);return}
  const m=P.mem(P.me),now=Date.now();fDone=null;P.put('team',{...m,focus:{card:cid,start:now,until:now+mins*6e4,mins}});P.log(c,'empezó un bloque de foco de '+mins+' min');closePanel();if(!quiet&&!isEz())openFocus();P.onChange()};
const endFocus=(full)=>{const m=P.mem(P.me);if(!m||!m.focus)return;const f=m.focus,mins=full?f.mins:Math.round((Date.now()-f.start)/6e4);const {focus,...rest}=m;P.put('team',rest);
  const c=P.S.cards[f.card];if(mins>=5){P.ciUpdate({focusMin:(myCi().focusMin||0)+mins});if(c)P.log(c,(full?'completó':'cerró')+' un bloque de foco de '+mins+' min')}
  return {f,mins,c}};
function focusPlus(){const m=P.mem(P.me);if(m&&m.focus){P.put('team',{...m,focus:{...m.focus,until:m.focus.until+5*6e4,mins:m.focus.mins+5}});setTimeout(()=>{tickFocus();P.onChange()},30)}}
function focusStop(overlay){const r=endFocus(false);fDone=overlay?r:null;document.title='Pra2media Friday';if(overlay)renderFocus();if(r&&r.mins<5)P.toast('Bloque cerrado. Menos de 5 minutos no se cuentan.',null);else if(r)P.toast(r.mins+' min de foco sumados a tu día',null);P.onChange()}
/* Ventana aparte: una ventana pequeña que el tablero controla directamente (mismos datos, sin volver a cargar). */
let popW=null;
function popDocs(){return [document,...(popW&&!popW.closed?[popW.document]:[])]}
function popRender(){if(!popW||popW.closed){popW=null;return}const d=popW.document,v=d.getElementById('view');if(!v)return;
  d.documentElement.dataset.mode=document.documentElement.dataset.mode||'';const a=d.activeElement;if(a&&a.id==='ezTask')return;v.innerHTML=P.views.enfoque(true)}
function openPop(){if(popW&&!popW.closed){popW.focus();return}
  let w=null;try{w=window.open('','p2m-enfoque','popup=yes,width=440,height=720')}catch(e){w=null}
  if(!w){P.toast('Tu navegador bloqueó la ventana. Permite ventanas emergentes para este sitio o usa la pestaña Enfoque.',null);location.hash='enfoque';return}
  popW=w;const d=w.document;d.title='Enfoque · Pra2media Friday';d.head.innerHTML='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
  document.querySelectorAll('style,link[rel=stylesheet]').forEach(el=>d.head.appendChild(d.importNode(el,true)));
  d.body.className='popez';d.body.innerHTML='<main id="view" class="vmy"></main>';popRender();
  d.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t)return;const act=t.dataset.act,id=t.dataset.id;
    if(act==='open'){window.focus();P.openPanel(id);return}
    if(act==='top3-add'||act==='top3-rm'||act==='focus'||act==='ezgo'||act==='fplus'||act==='fstop'){e.preventDefault();
      if(act==='top3-add'){const ci=myCi(),l=(ci.top3||[]).filter(x=>P.S.cards[x]);if(l.length>=3){return}P.ciUpdate({top3:[...l,id]})}
      if(act==='top3-rm')P.ciUpdate({top3:(myCi().top3||[]).filter(x=>x!==id)});
      if(act==='focus')P.startFocus(id,+t.dataset.m||25,true);
      if(act==='ezgo'){const sel=d.getElementById('ezTask');if(sel){P.V.ezCard=sel.value;P.startFocus(sel.value,+t.dataset.m||25,true)}}
      if(act==='fplus')focusPlus();if(act==='fstop')focusStop(false);popRender()}});
  d.addEventListener('change',e=>{if(e.target.id==='ezTask')P.V.ezCard=e.target.value});
  w.addEventListener('beforeunload',()=>{popW=null})}
function openFocus(){$('#focus').hidden=false;document.body.classList.add('focusing');renderFocus()}
function closeFocus(){$('#focus').hidden=true;document.body.classList.remove('focusing')}
function renderFocus(){const el=$('#focus');if(el.hidden)return;const f=P.focusOf(P.me);
  if(f){const c=P.S.cards[f.card]||{t:'Tarea',brief:{}},b=c.brief||{};el.classList.remove('end');
    $('#fK').textContent='En foco';$('#fT').textContent=c.t;$('#fSub').textContent=[c.client,c.dept].filter(Boolean).join(' · ');
    $('#fBrief').innerHTML=(b.obj?`<p><span>Descripción</span>${P.mn(esc(b.obj))}</p>`:'')+(b.ent?`<p><span>Entregable</span>${esc(b.ent)}</p>`:'');
    $('#fActs').innerHTML=`<button class="btn" data-fa="plus">+5 min</button><button class="btn" data-fa="stop">Terminar el bloque</button><button class="btn" data-fa="open">Ver la tarea</button>`;tickFocus()}
  else if(fDone){el.classList.add('end');$('#fK').textContent='Bloque terminado';$('#fT').textContent=fDone.mins+' minutos de foco'+(fDone.c?' en «'+fDone.c.t+'»':'');$('#fSub').textContent='Toma 5 minutos lejos de la pantalla: estira, toma agua, mira lejos.';$('#fTime').textContent='';$('#fBar').style.width='100%';$('#fBrief').innerHTML='';
    $('#fActs').innerHTML=(fDone.c&&fDone.c.st!=='approved'?`<button class="btn main" data-fa="again">Otro bloque de 25 min</button>`:'')+`<button class="btn" data-fa="close">Cerrar</button>`}
  else closeFocus()}
function tickFocus(){const f=P.me?P.focusOf(P.me):null,chip=$('#focusChip');if(f){const left=Math.max(0,f.until-Date.now()),txt=Math.floor(left/6e4)+':'+String(Math.floor(left/1e3)%60).padStart(2,'0'),pct=(100*(1-left/(f.until-f.start))).toFixed(1)+'%';popDocs().forEach(d=>{d.querySelectorAll('[data-ftime]').forEach(x=>x.textContent=txt);d.querySelectorAll('[data-fbar]').forEach(x=>x.style.width=pct)});if(popW&&!popW.closed)popW.document.title=txt+' · Enfoque'}
  if(!f){const m=P.mem(P.me);if(m&&m.focus&&m.focus.until<=Date.now()&&!fDone){fDone=endFocus(true);if(P.sound)P.ding();if(isEz()||(popW&&!popW.closed)){P.toast('Bloque terminado: '+fDone.mins+' min de foco. Toma 5 minutos lejos de la pantalla.',null);fDone=null;P.onChange();popRender()}else openFocus()}chip.hidden=true;return}
  const left=Math.max(0,f.until-Date.now()),mm=Math.floor(left/6e4),ss=Math.floor(left/1e3)%60,txt=mm+':'+String(ss).padStart(2,'0');
  chip.hidden=false;chip.innerHTML=`<i></i>En foco · ${txt}`;
  if(!$('#focus').hidden&&!$('#focus').classList.contains('end')){$('#fTime').textContent=txt;$('#fBar').style.width=(100*(1-left/(f.until-f.start))).toFixed(2)+'%';document.title=txt+' · En foco'}else document.title='Pra2media Friday'}
setInterval(tickFocus,1000);
$('#fActs').addEventListener('click',e=>{const a=e.target.closest('[data-fa]')?.dataset.fa;if(!a)return;const m=P.mem(P.me);
  if(a==='plus')focusPlus();
  if(a==='stop')focusStop(true);
  if(a==='open'){const f=P.focusOf(P.me);closeFocus();if(f&&P.S.cards[f.card]){const c=P.S.cards[f.card];irTarea(c.id,80)}}
  if(a==='again'&&fDone&&fDone.c){P.startFocus(fDone.c.id,25)}
  if(a==='close'){fDone=null;closeFocus()}});
$('#fMin').addEventListener('click',closeFocus);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#focus').hidden){closeFocus()}});
/* checklist antes de enviar a revisión */
let chkCard=null,chkPt=null;
const canEditChk=d=>isAdmin()||(P.mem(P.me)?.role==='jefe');
P.openCheck=(c,pt)=>{chkCard=c.id;chkPt=pt;const d=$('#dCheck');$('#chkT').textContent=c.t;$('#chkDept').textContent=c.dept;$('#chkEdit').hidden=true;$('#chkL').hidden=false;$('#chkEditB').hidden=!canEditChk(c.dept);renderChk();if(!d.open)d.showModal()};
function renderChk(){const c=P.S.cards[chkCard];if(!c)return;const items=P.checklist(c.dept);
  $('#chkL').innerHTML=items.map((x,i)=>`<li><label class="chk"><input type="checkbox" data-ci="${i}"> <span>${esc(x)}</span></label></li>`).join('');updChk()}
function updChk(){const all=[...$$('#chkL input')],n=all.filter(x=>x.checked).length;$('#chkGo').disabled=n<all.length;$('#chkGo').textContent=n<all.length?`Marca los ${all.length} puntos (${n}/${all.length})`:'Enviar a revisión'}
$('#chkL').addEventListener('change',updChk);
$('#fChk').addEventListener('submit',e=>{e.preventDefault();if($('#chkGo').disabled)return;const c=P.S.cards[chkCard];$('#dCheck').close();if(c)P.setStatus(c,'review',chkPt,0,{checked:true})});
$('#chkEditB').addEventListener('click',()=>{const c=P.S.cards[chkCard];if(!c)return;$('#chkTxt').value=P.checklist(c.dept).join('\n');$('#chkEdit').hidden=false;$('#chkL').hidden=true;$('#chkTxt').focus()});
$('#chkSave').addEventListener('click',()=>{const c=P.S.cards[chkCard];if(!c)return;const lines=$('#chkTxt').value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,12);const b=P.board(c.dept);P.put('boards',{...b,id:c.dept,checklist:lines});$('#chkEdit').hidden=true;$('#chkL').hidden=false;setTimeout(renderChk,30);P.toast('Checklist de '+c.dept+' actualizada',null);if(!lines.length){$('#dCheck').close();P.setStatus(c,'review',chkPt,0,{checked:true})}});

/* ---------- acciones en bloque sobre subelementos seleccionados ---------- */
const BI={dup:'M5 5h8v8H5zM3 11V3h8',exp:'M8 10V2.5M5 5.5L8 2.5l3 3M3 9v4.5h10V9',arc:'M2.5 3.5h11v3h-11zM3.5 6.5v6h9v-6M6.5 9h3',del:'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9',mov:'M2.5 8h11M10 4.5L13.5 8 10 11.5',st:'M3 8a5 5 0 1010 0A5 5 0 003 8zM6 8l1.5 1.5L10.5 6',own:'M8 7.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM3 14c.6-2.6 2.6-4 5-4s4.4 1.4 5 4',prio:'M4 14V2.5M4 3h8l-2 3 2 3H4',unarc:'M2.5 3.5h11v3h-11zM3.5 6.5v6h9v-6M8 12V8.5M6.5 10L8 8.5 9.5 10'};
const bb=(k,ic,l,cls='')=>`<button data-bk="${k}" class="${cls}"><svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path d="${BI[ic]}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${l}</span></button>`;
function renderBulk(){const s=P.V.sel||new Set(),sc=P.V.selC||new Set();[...s].forEach(id=>{if(!P.S.cards[id])s.delete(id)});[...sc].forEach(id=>{if(!P.clientById(id))sc.delete(id)});const b=$('#bulk');
  const where=isCli()||(isBoard()&&P.V.view==='clients');
  if(!where||(!s.size&&!sc.size)){b.hidden=true;document.body.classList.remove('hasbulk');return}
  document.body.classList.add('hasbulk');b.hidden=false;const n=sc.size||s.size,mode=sc.size?'c':'t';
  const html=`<span class="bnum">${n}</span><b>${mode==='c'?(n===1?'Elemento seleccionado':'Elementos seleccionados'):(n===1?'Subelemento seleccionado':'Subelementos seleccionados')}</b><span class="bsep"></span>`+
    (mode==='c'?(P.V.showArch?bb('unarc','unarc','Desarchivar'):bb('cdup','dup','Duplicar')+bb('cexp','exp','Exportar')+bb('carc','arc','Archivar')+bb('cdel','del','Eliminar','bdel')+bb('cmov','mov','Mover'))
      :bb('st','st','Estado')+bb('own','own','Persona')+bb('prio','prio','Prioridad')+bb('wk','mov','Mover')+bb('del','del','Eliminar','bdel'))+
    `<span class="bsep"></span><button data-bk="x" class="bx" aria-label="Quitar selección">×</button>`;
  if(b.dataset.h!==html){b.innerHTML=html;b.dataset.h=html}}
const bulkIds=()=>[...(P.V.sel||[])].filter(id=>P.S.cards[id]);
$('#bulk').addEventListener('click',e=>{const a=e.target.closest('[data-bk]')?.dataset.bk;if(!a)return;const t=e.target.closest('[data-bk]'),ids=bulkIds();if(!ids.length)return;
  if(a==='st')P.menu(t,P.PICK.map(k=>P.ST[k]).map(s=>({v:s.k,label:s.n,c:s.c,ink:s.ink})),v=>{let n=0;ids.forEach(id=>{const c=P.S.cards[id];if(c&&c.st!==v){if(v==='review'&&P.checklist(c.dept).length){return}P.setStatus(c,v,null,1);n++}});P.toast(n+' movidos a '+P.ST[v].n+(v==='review'?'. Los que piden checklist se envían uno a uno.':''),null);P.onChange()},'Estado');
  if(a==='own')P.menu(t,P.members().map(m=>({v:m.id,html:`${P.av(m.id,'sm')} ${esc(m.name)} <small>${esc(P.areaN(m.area))}</small>`})),v=>{ids.forEach(id=>P.edit(P.S.cards[id],{owner:v,co:[]},'asignó a '+P.nm(v)));P.toast(ids.length+' asignados a '+P.first(v),null)},'Persona');
  if(a==='prio')P.menu(t,P.PRIOS.map(p=>({v:p.k,label:p.n,c:p.c,ink:p.ink})),v=>{ids.forEach(id=>P.edit(P.S.cards[id],{prio:v},'cambió la prioridad a '+P.prioN(v)))},'Prioridad');
  if(a==='wk'){ids.forEach(id=>{const c=P.S.cards[id];P.edit(c,c.due?{due:P.addD(c.due,7),start:P.addD(c.start,7),grp:''}:P.nextWk(c),'movió la fecha una semana')});P.toast(ids.length+' pasaron a la semana siguiente',null)}
  if(a==='del'){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.querySelector('span').textContent='¿Seguro?';return}const keep=ids.map(id=>P.S.cards[id]);ids.forEach(id=>P.del('cards',id));P.V.sel.clear();renderBulk();P.toast(keep.length+' eliminados',()=>keep.forEach(c=>P.put('cards',c)))}
  if(a==='x'){P.V.sel.clear();renderView();renderBulk()}});
const selClients=()=>[...(P.V.selC||[])].map(id=>P.clientById(id)).filter(Boolean);
const clearC=()=>{(P.V.selC||new Set()).clear();renderView();renderBulk()};
$('#bulk').addEventListener('click',e=>{const t=e.target.closest('[data-bk]'),a=t?.dataset.bk;if(!a||!a.startsWith('c')&&a!=='unarc'&&a!=='x')return;const cls=selClients();if(a==='x'){clearC();return}if(!cls.length)return;
  if(a==='cdup'){const made=cls.map(cl=>{const {id,derived,ord,...rest}=cl;let name=cl.name+' (copia)',i=2;while(P.clientList().some(x=>x.name.toLowerCase()===name.toLowerCase()))name=cl.name+' (copia '+(i++)+')';return P.saveClient({id:'',derived:true,...rest},{name})});clearC();P.toast(made.length===1?'Cliente duplicado: '+made[0].name:made.length+' clientes duplicados',()=>made.forEach(c=>P.del('clients',c.id)))}
  if(a==='cexp'){const dept=isBoard()?P.V.board:'',fs=dept?P.deptFields(dept):[{k:'kam',n:'KAM',t:'person'},{k:'lc',n:'Lead creativo',t:'person'},{k:'cm',n:'CM',t:'person'},{k:'lead',n:'Lead digital',t:'people'},{k:'ficha',n:'Ficha cliente',t:'link'},{k:'looker',n:'Reporte Looker',t:'link'},{k:'ch',n:'Canales / servicios',t:'tags'}];
    const val=(cl,f)=>f.t==='person'?(cl[f.k]?P.nm(cl[f.k]):''):f.t==='people'?(cl[f.k]||[]).map(P.nm).join(', '):f.t==='link'?((cl[f.k]||{}).url||(cl[f.k]||{}).label||''):f.t==='tags'?(cl.ch||[]).join(', '):(cl[f.k]||'');
    const st=cl=>(P.CLI.find(x=>x.k===(dept?((cl.dst||{})[dept]||''):cl.st))||P.CLI[3]).n;
    const rows=[['Cliente',dept?'Estado en '+dept:'Estado general',...fs.map(f=>f.n),'Tareas abiertas'],...cls.map(cl=>[cl.name,st(cl),...fs.map(f=>val(cl,f)),P.clientTasks(cl.name).filter(c=>(!dept||c.dept===dept)&&c.st!=='approved').length])];
    const csv='﻿'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n'),l=document.createElement('a');l.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));l.download='Pra2media Friday - clientes'+(dept?' de '+dept:'')+'.csv';document.body.appendChild(l);l.click();setTimeout(()=>{URL.revokeObjectURL(l.href);l.remove()},500);P.toast('Exportados '+cls.length+(cls.length===1?' cliente':' clientes'),null)}
  if(a==='carc'||a==='unarc'){const arch=a==='carc',prev=cls.map(c=>({...c}));cls.forEach(cl=>P.saveClient(cl,{archived:arch}));clearC();P.toast((arch?'Archivados: ':'Desarchivados: ')+cls.length+'. '+(arch?'Sus tareas siguen intactas.':''),arch?()=>prev.forEach(c=>c.derived?null:P.put('clients',c)):null)}
  if(a==='cdel'){if(t.dataset.sure!=='1'){t.dataset.sure='1';t.querySelector('span').textContent='¿Seguro?';return}const recs=cls.filter(c=>!c.derived).map(c=>({...c}));recs.forEach(c=>P.del('clients',c.id));const left=cls.filter(c=>P.clientTasks(c.name).length).length;clearC();
    P.toast(`${recs.length} eliminados`+(left?'. Los que tienen tareas siguen apareciendo por sus tareas.':''),()=>recs.forEach(c=>P.put('clients',c)))}
  if(a==='cmov'){const g=P.weekGroups().find(x=>x.k===(P.V.selG||'cur'))||P.weekGroups()[0],dept=isBoard()?P.V.board:'',names=new Set(cls.map(c=>c.name.trim().toLowerCase()));
    const ts=P.cards().filter(c=>(!dept||c.dept===dept)&&names.has((c.client||'').trim().toLowerCase())&&g.has(c)&&c.st!=='approved');if(!ts.length){P.toast('Esos clientes no tienen pendientes en este grupo',null);return}
    const prev=ts.map(c=>({...c}));ts.forEach(c=>P.edit(c,P.nextWk(c),'pasó a la semana siguiente'));clearC();P.toast(`${ts.length} pendientes pasaron a la semana siguiente`,()=>prev.forEach(c=>P.put('cards',c)))}});

/* ---------- menú de tres puntos de cada grupo semanal (como en monday) ---------- */
const I=d=>`<svg class="mi" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const IC={exp:'M8 2v12M5 4.5L8 2l3 2.5M5 11.5L8 14l3-2.5',sel:'M3 3h10v10H3zM5.5 8l2 2 3-3.5',sub:'M3 3h5v3H3zM6 6v5h4M10 9.5h3v3h-3z',subc:'M3 3h5v3H3zM6 6v5h7',eye:'M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8zM8 6.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z',dup:'M5 5h8v8H5zM3 11V3h8',mov:'M2.5 8h11M10 4.5L13.5 8 10 11.5',ren:'M10.5 2.5l3 3L6 13H3v-3z',col:'M3 13l4-9 4 9M5 9h4M12.5 4.5a1.5 1.5 0 01-3 0c0-1 1.5-2.5 1.5-2.5s1.5 1.5 1.5 2.5z',xls:'M3 2.5h7l3 3v8H3zM10 2.5v3h3M5.5 8l3 4M8.5 8l-3 4',del:'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9',arc:'M2.5 3.5h11v3h-11zM3.5 6.5v6h9v-6M6.5 9h3'};
const GCOLORS=[['#F61919','Rojo'],['#ff6b00','Naranja'],['#fdab3d','Ámbar'],['#00c875','Verde'],['#00a3a3','Turquesa'],['#2d8cff','Azul'],['#6c5ce7','Violeta'],['#e84393','Rosa'],['#a0522d','Café'],['#8a8f93','Gris']];
const gTasks=g=>{const dept=isBoard()?P.V.board:'',names=new Set([...P.clientsFiltered(dept).map(c=>c.name.trim().toLowerCase()),'']);return P.cards().filter(c=>(!dept||c.dept===dept)&&names.has((c.client||'').trim().toLowerCase())&&g.has(c))};
const gKey=(g,clId)=>((isBoard()?P.V.board:'')||'*')+'|'+g.k+'|'+clId;
const gCfgPut=(key,patch)=>{const c=P.S.boards.config||{id:'config'},gs={...(c.groups||{})};gs[key]={...(gs[key]||{}),...patch};P.put('boards',{...c,id:'config',groups:gs})};
P.ask=(title,value,cb,label)=>{const d=$('#dAsk');$('#askT').textContent=title;$('#askL').textContent=label||'';$('#askIn').value=value||'';d._cb=cb;d.showModal();setTimeout(()=>{$('#askIn').focus();$('#askIn').select()},30)};
$('#fAsk').addEventListener('submit',e=>{e.preventDefault();const d=$('#dAsk');d.close();d._cb&&d._cb($('#askIn').value.trim())});
const csvCell=v=>{v=String(v??'');return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
function exportGroup(g,title){const rows=[['Cliente','Subelemento','Estado','Tipo','Prioridad','Deadline','Persona','Departamento','Objetivo','Entregable']];
  gTasks(g).sort((a,b)=>(a.client||'').localeCompare(b.client||'')||P.byDue(a,b)).forEach(c=>rows.push([c.client,c.t,P.ST[c.st].n,P.TP[c.tipo]?P.tipoN(c.tipo):'',P.prioN(c.prio),c.due,P.names(c),c.dept,(c.brief||{}).obj||'',(c.brief||{}).ent||'']));
  const csv='﻿'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n'),a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=('Pra2media Friday - '+title).replace(/[^\p{L}\p{N} ._-]/gu,'')+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
  P.toast(`Exportado: ${rows.length-1} subelementos`,null)}
/* Color del grupo: 10 de la paleta, uno propio o volver al original. Se guarda para todo el equipo. */
function colorMenu(anchor,g){const cf=((P.S.boards.config||{}).groups||{})[g.key]||{},cur=cf.color||g.color;
  P.menu(anchor,[...GCOLORS.map(([c,n])=>({v:c,html:`<i class="gsw" style="--c:${c}"></i>${n}`,on:cur.toLowerCase()===c.toLowerCase()})),{sep:true},{v:'__custom',html:`<i class="gsw custom"></i>Elegir otro color…`},...(cf.color?[{v:'__reset',html:`<i class="gsw" style="--c:${g.color}"></i>Volver al color original`}]:[])],
    c=>{if(c==='__custom'){const i=$('#gColorIn');i.value=/^#[0-9a-f]{6}$/i.test(cur)?cur:'#2d8cff';i.oninput=null;i.onchange=()=>{gCfgPut(g.key,{color:i.value});renderView()};try{i.showPicker()}catch(x){i.click()}return}
      gCfgPut(g.key,{color:c==='__reset'?null:c});renderView()},'Color del grupo')}
function groupMenu(anchor,k){const gs=P.weekGroups(),g=gs.find(x=>x.k===k);if(!g)return;const cf=((P.S.boards.config||{}).groups||{})[g.key]||{},title=cf.name||g.title;
  const f=P.V.gFold||(P.V.gFold=new Set()),isOpen=!(f.has(k)||(!f.has('!'+k)&&!g.open)),ts=gTasks(g),dept=isBoard()?P.V.board:'',list=P.clientsFiltered(dept);
  const it=(v,ic,label,extra={})=>({v,html:I(IC[ic])+'<span>'+esc(label)+'</span>',...extra});
  const items=[it('fold','exp',isOpen?'Contraer este grupo':'Expandir este grupo'),it('foldall','exp','Expandir todos los grupos'),it('sel','sel','Seleccionar todos los subelementos del grupo'),it('subopen','sub','Expandir todos los subelementos'),it('subclose','subc','Contraer todos los subelementos'),it('cnt','eye',P.V.hideCnt?'Mostrar el conteo de subelementos':'Ocultar el conteo de subelementos'),{sep:true},
    it('dup','dup','Duplicar tareas a la semana siguiente'),it('mov','mov','Mover pendientes a la semana siguiente'),{sep:true},it('ren','ren','Renombrar grupo'),it('col','col','Cambiar color de grupo'),{sep:true},it('xls','xls','Exportar a Excel'),{sep:true},it('arc','arc',P.V.hideDone?'Mostrar tareas aprobadas':'Ocultar tareas aprobadas'),it('del','del','Eliminar las tareas del grupo',{danger:true})];
  P.menu(anchor,items,v=>{
    if(v==='fold'){f.delete(k);f.delete('!'+k);f.add(isOpen?k:'!'+k)}
    if(v==='foldall'){gs.forEach(x=>{f.delete(x.k);f.add('!'+x.k)})}
    if(v==='sel'){const s=P.V.sel||(P.V.sel=new Set());ts.forEach(c=>s.add(c.id));if(!isOpen){f.delete(k);f.add('!'+k)}}
    if(v==='subopen'||v==='subclose'){const o=P.V.cOpen||(P.V.cOpen=new Set());list.forEach(cl=>{const key=gKey(g,cl.id);v==='subopen'?(ts.some(c=>(c.client||'').trim().toLowerCase()===cl.name.trim().toLowerCase())&&o.add(key)):o.delete(key)});if(v==='subopen'&&!isOpen){f.delete(k);f.add('!'+k)}}
    if(v==='cnt'){P.V.hideCnt=!P.V.hideCnt;try{localStorage.setItem('p2m-hidecnt',P.V.hideCnt?'1':'')}catch(x){}}
    if(v==='dup'){if(!ts.length){P.toast('Este grupo no tiene tareas para duplicar',null);return}const made=ts.map(c=>P.create({t:c.t,client:c.client,dept:c.dept,owner:c.owner,co:[...(c.co||[])],rev:c.rev,size:c.size,tipo:c.tipo||'',prio:c.prio||'',brief:{...(c.brief||{})},...P.nextWk(c)}));
      P.toast(`${made.length} tareas duplicadas en la semana siguiente`,()=>made.forEach(n=>P.del('cards',n.id)))}
    if(v==='mov'){const open=ts.filter(c=>c.st!=='approved');if(!open.length){P.toast('No hay pendientes en este grupo',null);return}const prev=open.map(c=>({...c}));open.forEach(c=>P.edit(c,P.nextWk(c),'pasó a la semana siguiente'));P.toast(`${open.length} pendientes pasaron a la semana siguiente`,()=>prev.forEach(c=>P.put('cards',c)))}
    if(v==='ren')P.ask('Renombrar grupo',cf.name||'',name=>gCfgPut(g.key,{name}),'Déjalo vacío para volver a «'+g.title+'».');
    if(v==='col')setTimeout(()=>colorMenu(anchor,g),0);
    if(v==='xls')exportGroup(g,title);
    if(v==='arc'){const o=P.V.cOpen||(P.V.cOpen=new Set());P.V.hideDone=!P.V.hideDone;P.toast(P.V.hideDone?'Aprobados contraídos: solo ves lo pendiente':'Aprobados visibles otra vez',null)}
    if(v==='del'){if(!ts.length)return;P.ask(`Eliminar ${ts.length} tareas`,'',txt=>{if(txt.toUpperCase()!=='ELIMINAR'){P.toast('No se eliminó nada',null);return}const keep=ts.map(c=>({...c}));ts.forEach(c=>P.del('cards',c.id));P.toast(`${keep.length} tareas eliminadas`,()=>keep.forEach(c=>P.put('cards',c)))},'Escribe ELIMINAR para borrar todas las tareas de «'+title+'».')}
    renderView();renderBulk()},title)}
try{P.V.hideCnt=localStorage.getItem('p2m-hidecnt')==='1'}catch(x){}
/* ---------- arranque ---------- */
P.kanbanDrag($('#main'));P.clientDrag($('#main'));P.ganttDrag($('#main'));
let h0=location.hash.slice(1);/* enlace «Abrir en Friday» de un correo: se abre cuando llegan los datos */if(/^aviso\/[\w-]{1,64}$/.test(h0)){P.avisoPend=h0.slice(6);h0='';history.replaceState(null,'',location.pathname+location.search)}
const firstRoute=()=>{const h=P.V.pendingHash||h0;if(h==='clientes'){P.V.board='clientes';return}if(h==='mi-dia'){P.V.board='midia';return}if(h==='enfoque'||h==='semana'||h==='desempeno'){P.V.board=h;return}if(P.kpis&&(h==='kpis'||h.indexOf('kpis/')===0)){P.V.board='kpis';P.kpis.ruta(h);return}if(h&&rutaTab(decodeURIComponent(h)))P.V.pendingHash=''};
const origOn=P.onChange;let routed=false;P.onChange=()=>{if(!routed&&P.depts().length){routed=true;if(h0&&h0!=='resumen')firstRoute();else P.V.board=!h0&&P.mem(P.me)&&P.mem(P.me).role!=='jefe'?'midia':'resumen'}origOn();maybeWelcome()};
setInterval(()=>{if(!P.dragging&&!document.querySelector('dialog[open]')&&!editing()&&isBoard()&&P.V.view!=='table')renderView()},60000);
P.start();
})();

try{if(localStorage.getItem('p2m-navmini')==='1')document.body.classList.add('navmini')}catch(x){}
