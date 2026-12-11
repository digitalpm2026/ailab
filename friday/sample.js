/* Datos de ejemplo de Pra2media: se usan solo en modo de prueba (sin base compartida). */
window.p2mSample=function(now){
  const D=864e5,H=36e5;
  const day=o=>{const d=new Date(now+o*D);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const team=[
    {id:'m1',name:'Valentina Ríos',area:'Creativos',role:'jefe'},
    {id:'m2',name:'Mateo Andrade',area:'Creativos',role:'equipo'},
    {id:'m3',name:'Emilia Cárdenas',area:'Creativos',role:'equipo'},
    {id:'m4',name:'Camila Vera',area:'Digital',role:'jefe'},
    {id:'m5',name:'Diego Salazar',area:'Digital',role:'equipo'},
    {id:'m6',name:'Sofía Paredes',area:'Comercial',role:'jefe'},
    {id:'m7',name:'Andrés Molina',area:'Creativos',role:'equipo'},
    {id:'m8',name:'Lucía Torres',area:'Digital',role:'equipo'},
    {id:'m9',name:'Joaquín Ruiz',area:'Digital',role:'equipo'},
    {id:'m10',name:'Martín Ochoa',area:'Comercial',role:'equipo'}];
  const dep={m1:'Creativos',m2:'Creativos',m3:'Creativos',m7:'Creativos',m4:'Digital',m5:'Digital',m8:'Digital',m9:'Digital',m6:'Comercial',m10:'Comercial'};
  /* id, título, cliente, responsable, aprobador, tamaño, vence (días desde hoy), estado, horas en el estado, extras */
  const c=(id,t,client,owner,rev,size,due,st,hAgo,x)=>{const len={S:1,M:3,L:6}[size];
    return Object.assign({id,t,client,owner,rev,size,due:day(due),start:day(due-len),st,since:now-hAgo*H,created:now-(hAgo+30)*H,chg:false,warn:false,blk:false,blkBy:'',scored:false,dept:dep[owner],prio:'Media',est:{S:3,M:8,L:20}[size],time:{ms:0},deps:[],ms:false},x||{})};
  const h=n=>({ms:n*H});
  const cards=[
    c('c1','Calendario de contenidos de enero','Café Montaña','m5','m4','M',6,'todo',5,{deps:['c8']}),
    c('c2','Storyboard del spot de 20 s','Clínica Sol','m7','m6','L',9,'todo',26,{prio:'Alta'}),
    c('c3','Carrusel de Navidad','Moda Kira','m2','m1','M',1,'doing',20,{prio:'Alta',time:h(5.5)}),
    c('c4','Guiones de reels','Café Montaña','m5','m4','S',0,'doing',3,{time:h(1.2)}),
    c('c5','Campaña Meta de diciembre','Ferretería Andes','m9','m8','M',2,'doing',130,{prio:'Alta',time:h(9)}),
    c('c6','Edición del video testimonial','Clínica Sol','m7','m6','L',3,'doing',30,{blk:true,blkBy:'Faltan las tomas aprobadas por Comercial',time:h(7)}),
    c('c7','Banner web de promociones','Ferretería Andes','m3','m1','S',1,'review',30,{time:h(3.5)}),
    c('c8','Copy del newsletter','Moda Kira','m5','m4','S',2,'review',4,{time:h(2)}),
    c('c9','Logo de aniversario','Café Montaña','m2','m1','M',2,'changes',10,{chg:true,rounds:2,time:h(6)}),
    c('c10','Propuesta de pauta Q1','Clínica Sol','m9','m8','L',4,'client',50,{ms:true,deps:['c5'],time:h(14)}),
    c('c11','Piezas para la feria navideña','Moda Kira','m3','m1','M',1,'client',80,{deps:['c9'],time:h(8)}),
    c('c12','Post de Black Friday','Ferretería Andes','m2','m1','S',-1,'approved',24,{scored:true,ok:true,okAt:now-24*H,time:h(2.5)}),
    c('c13','Video corporativo','Clínica Sol','m7','m6','L',-3,'done',72,{scored:true,ok:true,okAt:now-90*H,time:h(22)}),
    c('c14','Informe de resultados de noviembre','Ferretería Andes','m9','m8','M',-5,'done',100,{scored:true,ok:false,okAt:now-110*H,time:h(10)}),
    c('c15','Artículo de blog de temporada','Café Montaña','m5','m4','S',-2,'done',60,{scored:true,ok:true,okAt:now-70*H,time:h(3)}),
    c('c16','Reels de lanzamiento','Moda Kira','m7','m6','M',-1,'done',30,{scored:true,ok:true,okAt:now-40*H,time:h(7.5)}),
    c('c17','Propuesta comercial anual','Hotel Brisa','m10','m6','L',3,'review',50,{ms:true,prio:'Alta',time:h(12)}),
    c('c18','Cotización de campaña de verano','Ferretería Andes','m10','m6','M',5,'doing',6,{deps:['c17'],time:h(2)}),
    c('c19','Renovación de contrato','Clínica Sol','m10','m6','S',-1,'todo',40,{prio:'Alta'}),
    c('c20','Tomas aprobadas del testimonial','Clínica Sol','m10','m6','S',1,'doing',8,{req:{from:'c6',by:'m7',dept:'Creativos',at:now-8*H},brief:{obj:'Lo necesita Creativos para «Edición del video testimonial»',ent:'Selección de tomas aprobadas por el cliente'}})];
  cards.forEach(x=>{if(!x.brief&&x.st!=='todo')x.brief={obj:'Objetivo acordado con el cliente',ent:x.t}});cards.find(x=>x.id==='c6').deps=['c20'];cards.find(x=>x.id==='c1').brief={obj:'Ordenar la publicación de enero',ent:'Calendario con 20 publicaciones y sus copies'};
  const _t=day(0);const checkins=[{id:'m5_'+_t,who:'m5',day:_t,did:'Copy del newsletter',will:'Guiones de reels',block:'',at:now-2*H},{id:'m7_'+_t,who:'m7',day:_t,did:'Storyboard en borrador',will:'Edición del testimonial',block:'Faltan las tomas aprobadas por Comercial',at:now-H},{id:'m2_'+_t,who:'m2',day:_t,did:'Carrusel, versión 2',will:'Cerrar el logo de aniversario',block:'',at:now-3*H}];
  const e=(id,hAgo,who,pts,why,card)=>({id,at:now-hAgo*H,who,pts,why,card});
  const events=[
    e('e1',150,'m8',5,'Mejora adoptada por el equipo','Plantilla de brief'),
    e('e2',112,'m8',1,'Revisó a tiempo','Informe de resultados de noviembre'),
    e('e3',110,'m9',-3,'Vencida sin aviso','Informe de resultados de noviembre'),
    e('e4',92,'m6',1,'Revisó a tiempo','Video corporativo'),
    e('e5',90,'m7',5,'Entrega a tiempo','Video corporativo'),
    e('e6',90,'m7',2,'Aprobada a la primera','Video corporativo'),
    e('e7',72,'m4',-1,'Le robaron puntos: revisión tarde','Artículo de blog de temporada'),
    e('e8',72,'m5',1,'Robó puntos: revisión tarde','Artículo de blog de temporada'),
    e('e9',70,'m5',1,'Entrega a tiempo','Artículo de blog de temporada'),
    e('e10',70,'m5',2,'Aprobada a la primera','Artículo de blog de temporada'),
    e('e11',60,'m3',2,'Desbloqueó a otro departamento','Carrusel de Navidad'),
    e('e12',50,'m6',2,'Tablero al día toda la semana','Comercial'),
    e('e13',48,'m8',1,'Revisó a tiempo','Propuesta de pauta Q1'),
    e('e14',42,'m6',1,'Revisó a tiempo','Reels de lanzamiento'),
    e('e15',40,'m7',3,'Entrega a tiempo','Reels de lanzamiento'),
    e('e16',26,'m1',1,'Revisó a tiempo','Post de Black Friday'),
    e('e17',24,'m2',1,'Entrega a tiempo','Post de Black Friday'),
    e('e18',24,'m2',2,'Aprobada a la primera','Post de Black Friday'),
    e('e19',20,'m1',1,'Revisó a tiempo','Piezas para la feria navideña'),
    e('e20',10,'m1',1,'Revisó a tiempo','Logo de aniversario'),
    e('e21',6,'m3',2,'Desbloqueó a otro departamento','Edición del video testimonial'),
    e('e22',3,'m5',2,'Tablero al día toda la semana','Digital')];
  const u=(id,card,who,hAgo,text)=>({id,card,who,at:now-hAgo*H,text});
  const updates=[
    u('u1','c6','m7',28,'Tengo el corte armado, me faltan las tomas de la segunda locación.'),
    u('u2','c6','m6',20,'Le escribí al cliente, prometen enviarlas mañana temprano.'),
    u('u3','c17','m10',48,'Subí la propuesta con tres escenarios de inversión.'),
    u('u4','c9','m1',9,'Probemos la versión con el isotipo más grande y menos sombra.'),
    u('u5','c5','m9',30,'Los anuncios de remarketing ya están aprobados por Meta.')];
  const a=(id,card,who,hAgo,txt)=>({id,card,who,at:now-hAgo*H,txt});
  const acts=[
    a('a1','c17','m10',50,'cambió el estado a En revisión'),
    a('a2','c9','m1',10,'cambió el estado a Cambios'),
    a('a3','c3','m2',20,'cambió el estado a En curso'),
    a('a4','c6','m7',30,'marcó la tarea como bloqueada')];
  const autos=[
    {id:'r1',dept:'*',on:true,runs:14,trig:{t:'status',to:'review'},act:{t:'notify',who:'@rev'}},
    {id:'r2',dept:'*',on:true,runs:6,trig:{t:'status',to:'client'},act:{t:'notify',who:'@comercial'}},
    {id:'r3',dept:'*',on:true,runs:3,trig:{t:'overdue'},act:{t:'prio',v:'Alta'}},
    {id:'r4',dept:'*',on:true,runs:2,trig:{t:'depdone'},act:{t:'notify',who:'@owner'}}];
  const boards=['Comercial','Creativos','Digital'].map(n=>({id:n,formulas:[{id:'f1',name:'Horas restantes',expr:'{Estimado} - {Tiempo}'},{id:'f2',name:'Avance %',expr:'{Tiempo} / {Estimado} * 100'}],cap:40}));
  const k=(id,name,st,ch,looker)=>({id,name,st,lead:[],kam:'',lc:'',cm:'',ficha:id==='k1'?null:{label:'Ficha de cliente (PDF 24/11/2026)',url:''},looker:looker?{label:looker,url:''}:null,ch});
  const clients=[
    k('k1','BROOM ECUADOR','rojo',[],''),k('k2','COSTA SOL','rojo',['Meta','TikTok'],'CostaSol | Performance de pauta digital'),k('k3','HUMIPRO','rojo',['Meta','TikTok','Google Ads'],'Humipro | Performance digital'),
    k('k4','CLUB EQUINOCCIAL','rojo',[],''),k('k5','BOSQUIRA','rojo',[],''),k('k6','DR CÉSAR LARA','rojo',[],''),
    k('k7','IPBF','amarillo',['Meta','LinkedIn'],'IPBF | Performance digital'),k('k8','ACOSAUSTRO','amarillo',[],''),k('k9','LANFOR','amarillo',['Meta','LinkedIn','Google Ads'],'Lanfor | Performance digital'),
    k('k10','DOCTORA DANIELA ROMERO','verde',['Meta','TikTok'],'Dra. Daniela Romero | Performance digital'),k('k11','INCABLE','verde',['Meta','Google Ads'],'Incable | Performance digital'),k('k12','HOLIDAY INN','verde',[],''),
    k('k13','HELADOS LOS COQUEIROS','verde',['Meta','TikTok','Google Ads'],'Helados Los Coqueiros | Performance digital'),k('k14','XENTURION IT','verde',['Meta'],'Xenturion IT | Performance digital'),k('k15','LOGIKARD','verde',['Meta'],''),k('k16','CUSTO','',[],'')];
  return {team,cards,events,updates,acts,autos,boards,clients,notes:[],checkins};
};
