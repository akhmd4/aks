/* تقویم جمع‌وجور: خورشیدی، میلادی، قمری، زرتشتی — بی هیچ درخواست بیرونی */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const fa=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const ar=s=>String(s).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const div=(a,b)=>~~(a/b),mod=(a,b)=>a-~~(a/b)*b;

/* ---------- خورشیدی (الگوریتم jalaali-js، دقیق برای سال‌های امروز) ---------- */
const BR=[-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
function jalCal(jy){
 let gy=jy+621,leapJ=-14,jp=BR[0],jm,jump=0,n,i;
 for(i=1;i<BR.length;i++){jm=BR[i];jump=jm-jp;if(jy<jm)break;leapJ+=div(jump,33)*8+div(mod(jump,33),4);jp=jm}
 n=jy-jp;leapJ+=div(n,33)*8+div(mod(n,33)+3,4);
 if(mod(jump,33)===4&&jump-n===4)leapJ++;
 const leapG=div(gy,4)-div((div(gy,100)+1)*3,4)-150,march=20+leapJ-leapG;
 if(jump-n<6)n=n-jump+div(jump+4,33)*33;
 let leap=mod(mod(n+1,33)-1,4);if(leap===-1)leap=4;
 return{leap,gy,march};
}
function g2d(gy,gm,gd){let d=div((gy+div(gm-8,6)+100100)*1461,4)+div(153*mod(gm+9,12)+2,5)+gd-34840408;return d-div(div(gy+100100+div(gm-8,6),100)*3,4)+752}
function d2g(jdn){let j=4*jdn+139361631;j+=div(div(4*jdn+183187720,146097)*3,4)*4-3908;const i=div(mod(j,1461),4)*5+308,gd=div(mod(i,153),5)+1,gm=mod(div(i,153),12)+1;return{gy:div(j,1461)-100100+div(8-gm,6),gm,gd}}
function j2d(jy,jm,jd){const r=jalCal(jy);return g2d(r.gy,3,r.march)+(jm-1)*31-div(jm,7)*(jm-7)+jd-1}
function d2j(jdn){
 const gy=d2g(jdn).gy;let jy=gy-621;const r=jalCal(jy),f=g2d(gy,3,r.march);let k=jdn-f;
 if(k>=0){if(k<=185)return{jy,jm:1+div(k,31),jd:mod(k,31)+1};k-=186}else{jy--;k+=179;if(r.leap===1)k++}
 return{jy,jm:7+div(k,30),jd:mod(k,30)+1};
}
const jLeap=jy=>jalCal(jy).leap===0;
const jLen=(jy,jm)=>jm<=6?31:jm<12?30:(jLeap(jy)?30:29);
const toJdn=dt=>g2d(dt.getFullYear(),dt.getMonth()+1,dt.getDate());
const toDate=jdn=>{const g=d2g(jdn);return new Date(g.gy,g.gm-1,g.gd,12)};

const JM=['فروردین','اردیبهشت','خرداد','تیر','امرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const JMF=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const WD=['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'];
const HM=['محرم','صفر','ربیع‌الاول','ربیع‌الثانی','جمادی‌الاول','جمادی‌الثانی','رجب','شعبان','رمضان','شوال','ذی‌القعده','ذی‌الحجه'];

/* ---------- قمری: جدول رسمی ایران (طول ماه‌ها از تقویم رسمی)، بیرون از آن تقویم خود گوشی ---------- */
let LT=null;   // {y0,j0,b:[...]} از ev.json
let UQ=null;
for(const c of['islamic-umalqura','islamic-civil','islamic']){
 try{const f=new Intl.DateTimeFormat('en-u-ca-'+c+'-nu-latn',{day:'numeric',month:'numeric',year:'numeric'});if(f.resolvedOptions().calendar.startsWith('islamic')){UQ=f;break}}catch(e){}
}
const hcache=new Map();
function hmLen(hy,hm){if(LT){const i=hy-LT.y0;if(i>=0&&i<LT.b.length)return LT.b[i][hm-1]==='1'?30:29}return 0}
function hij(jdn){
 if(hcache.has(jdn))return hcache.get(jdn);
 let r=null;
 if(LT){let d=jdn-LT.j0;if(d>=0)for(let i=0;i<LT.b.length&&!r;i++)for(let m=0;m<12;m++){const n=LT.b[i][m]==='1'?30:29;if(d<n){r={hy:LT.y0+i,hm:m+1,hd:d+1,len:n,off:1};break}d-=n}}
 if(!r&&UQ){try{const p={};UQ.formatToParts(toDate(jdn)).forEach(x=>p[x.type]=x.value);r={hy:+p.year||+p.relatedYear,hm:+p.month,hd:+p.day,len:0}}catch(e){}}
 hcache.set(jdn,r);return r;
}
const HMA=['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة'];
let AWD=null;try{AWD=new Intl.DateTimeFormat('ar',{weekday:'long'})}catch(e){}

/* ---------- زرتشتی (گاهشمار فصلی ایران: ماه‌های ۳۰ روزه و پنج روز گاه) ---------- */
const ZD=['اورمزد','بهمن','اردیبهشت','شهریور','سپندارمذ','خرداد','امرداد','دی‌به‌آذر','آذر','آبان','خور','ماه','تیر','گوش','دی‌به‌مهر','مهر','سروش','رشن','فروردین','ورهرام','رام','باد','دی‌به‌دین','دین','ارد','اشتاد','آسمان','زامیاد','مانتره‌سپند','انارام'];
const ZG=['اهنود','اشتود','سپنتمد','وهوخشتر','وهیشتوایشت','اورداد'];
const ZJ={1:19,2:3,3:6,4:13,5:7,6:4,7:16,8:10,9:9,11:2,12:5};
const ZJN={1:'فروردینگان',2:'اردیبهشتگان',3:'خردادگان',4:'تیرگان',5:'امردادگان',6:'شهریورگان',7:'مهرگان',8:'آبانگان',9:'آذرگان',11:'بهمنگان',12:'سپندارمذگان'};
function zor(j){
 const doy=j.jm<=6?(j.jm-1)*31+j.jd:186+(j.jm-7)*30+j.jd;
 if(doy>360)return{g:doy-361,doy};
 return{m:div(doy-1,30)+1,d:mod(doy-1,30)+1,doy};
}

/* ---------- گاه‌های پنج‌گانه از طلوع و غروب ---------- */
const TZ=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){return''}})();
const PLACE={'Asia/Tehran':[35.69,51.39],'Europe/Zurich':[46.95,7.45],'Europe/Berlin':[52.52,13.4],'Europe/Vienna':[48.21,16.37]};
function sun(dt){
 const [lat,lng]=PLACE[TZ]||[35.7,-dt.getTimezoneOffset()/4],R=Math.PI/180;
 const n=Math.floor((dt-new Date(dt.getFullYear(),0,0))/864e5),g=2*Math.PI/365*(n-1);
 const eq=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
 const de=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g)-0.002697*Math.cos(3*g)+0.00148*Math.sin(3*g);
 const x=Math.cos(90.833*R)/(Math.cos(lat*R)*Math.cos(de))-Math.tan(lat*R)*Math.tan(de);
 const ha=Math.acos(Math.max(-1,Math.min(1,x)))/R,off=-dt.getTimezoneOffset(),noon=720-4*lng-eq+off;
 return{rise:noon-4*ha,set:noon+4*ha,noon};
}
function gah(dt,z){
 const s=sun(dt),m=dt.getHours()*60+dt.getMinutes(),summer=z&&z.m&&z.m<=7;
 if(m<s.rise)return m<s.noon+720-1440?'اویسروتریم':'اشهین';   // پیش از نیمه‌شب خورشیدی هنوز اویسروتریم است
 if(m<s.noon)return'هاون';
 if(m<s.noon+180)return summer?'ریپتوین':'هاون';
 if(m<s.set)return'ازیرین';
 return'اویسروتریم';
}

/* ---------- رویدادها ---------- */
const CATS=[['ir','تقویم رسمی ایران','#1f8a5b'],['an','زرتشتی و ایران باستان','#c8922a'],['pa','تقویم دوران پهلوی','#1d4f91'],['mi','میلادی و جهانی','#7b6fb0']];
const COL=Object.fromEntries(CATS.map(c=>[c[0],c[2]])),CN=Object.fromEntries(CATS.map(c=>[c[0],c[1]]));
let EV=null,IDX=null,evP=null;
function index(){
 IDX={P:new Map(),H:new Map(),G:new Map(),R:[]};
 for(const e of EV){const [c,m,d,h,k,t,r]=e;if(r)IDX.R.push(e);else{const key=m+'-'+d,M=IDX[c];if(!M.has(key))M.set(key,[]);M.get(key).push(e)}}
}
function loadEV(){
 if(evP)return evP;
 const take=d=>{if(d&&d.e){EV=d.e;LT=d.l||null;hcache.clear();index()}};
 if(window.__EV){take(window.__EV);return evP=Promise.resolve()}
 return evP=fetch('ev.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(take).catch(()=>{evP=null});
}
function easter(y){const a=y%19,b=div(y,100),c=y%100,d=div(b,4),e=b%4,f=div(b+8,25),g=div(b-f+1,3),h=(19*a+b-d-g+15)%30,i=div(c,4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=div(a+11*h+22*l,451),mo=div(h+l-7*m+114,31),da=(h+l-7*m+114)%31+1;return g2d(y,mo,da)}
const dow=jdn=>toDate(jdn).getDay();
const nthDow=(first,len,wd,n)=>{let d=first+mod(wd-dow(first),7)+(n-1)*7;return d<first+len?d:-1};
const lastDow=(first,len,wd)=>{let d=first+len-1;while(dow(d)!==wd)d--;return d};
const xm=new Map();
function christ(y){
 if(xm.has(y))return xm.get(y);
 const e=easter(y),r=new Map(),add=(d,t)=>{if(!r.has(d))r.set(d,[]);r.get(d).push(t)};
 add(e-2,'جمعهٔ نیک (تعطیل در سوئیس و آلمان)');add(e,'عید پاک');add(e+1,'دوشنبهٔ عید پاک (تعطیل در سوئیس و آلمان)');
 add(e+39,'عروج مسیح (تعطیل در سوئیس و آلمان)');add(e+50,'دوشنبهٔ پنطیکاست (تعطیل در سوئیس و آلمان)');
 add(nthDow(g2d(y,9,1),30,0,3),'روز شکرگزاری فدرال سوئیس');add(nthDow(g2d(y,11,1),30,1,4),'بازار پیاز برن (Zibelemärit)');
 const F={'1-1':'سال نو میلادی (تعطیل)','1-2':'روز برشتولد (تعطیل در برن)','5-1':'روز کارگر (تعطیل در آلمان)','8-1':'روز ملی سوئیس (تعطیل)','10-3':'روز وحدت آلمان (تعطیل)','12-24':'شب کریسمس','12-25':'کریسمس (تعطیل)','12-26':'روز دوم کریسمس (تعطیل)','12-31':'شب سال نو میلادی'};
 for(const k in F){const[m,d]=k.split('-').map(Number);add(g2d(y,m,d),F[k])}
 xm.set(y,r);return r;
}
function ruleHit(e,jdn,j,g,h){
 const [c,m,,, ,,r]=e,wd=x=>x-1;   // روزهای هفتهٔ داده: ۱=یکشنبه … ۷=شنبه
 if(c==='P'){
  if(j.jm!==m)return false;
  const first=j2d(j.jy,m,1),len=jLen(j.jy,m);
  if(r[0]==='n')return jdn===nthDow(first,len,wd(r[2]),r[1]);
  if(r[0]==='l')return jdn===lastDow(first,len,wd(r[1]))+(r[2]||0);
  if(r[0]==='y')return j.jy===r[1]&&j.jd===e[2];
 }else if(c==='G'){
  if(r[0]==='d')return jdn===g2d(g.gy,1,1)+r[1]-1;
  if(g.gm!==m)return false;
  const first=g2d(g.gy,m,1),len=new Date(g.gy,m,0).getDate();
  if(r[0]==='n')return jdn===nthDow(first,len,wd(r[2]),r[1]);
  if(r[0]==='l')return jdn===lastDow(first,len,wd(r[1]))+(r[2]||0);
 }else if(c==='H'&&h){
  if(h.hm!==m)return false;
  if(r[0]==='e'){const L=h.len||((hij(jdn+1)||{}).hm!==h.hm?h.hd:0);return h.hd===L}
  if(r[0]==='l'){const L=h.len||30,first=jdn-h.hd+1;return jdn===lastDow(first,L,wd(r[1]))+(r[2]||0)}
 }
 return false;
}
function events(jdn){
 const j=d2j(jdn),g=d2g(jdn),h=hij(jdn),out=[];let hol=dow(jdn)===5;
 const add=(k,t,ho)=>{if(t&&!out.some(x=>x.t===t)){out.push({c:k,t,h:!!ho});if(ho&&k==='ir')hol=true}};
 if(IDX){
  const take=(M,key)=>{for(const e of M.get(key)||[])add(e[4]==='wo'?'mi':e[4],e[5],e[3])};
  take(IDX.P,j.jm+'-'+j.jd);take(IDX.G,g.gm+'-'+g.gd);if(h)take(IDX.H,h.hm+'-'+h.hd);
  for(const e of IDX.R)if(ruleHit(e,jdn,j,g,h))add(e[4]==='wo'?'mi':e[4],e[5],e[3]);
 }
 const z=zor(j);   // آنچه داده ندارد و از گاهشمار زرتشتی حساب می‌شود
 if(z.m){
  const gb=[[7,26,'ایاثریم'],[10,16,'میدیاریم']].find(x=>x[0]===z.m&&z.d>=x[1]&&z.d<x[1]+5);
  if(gb)add('an','گاهنبار '+gb[2]+(z.d===gb[1]?' (آغاز)':''));
  if(z.m===10&&z.d===11)add('an','یادروز درگذشت اشو زرتشت (خورروز دی‌ماه)');
  if(z.m===11&&z.d===10)add('an','سدهٔ یزدی (آبان‌روز بهمن‌ماه)');
 }else add('an','گاهنبار همسپتمدم، پنجهٔ پایان سال');
 for(const t of christ(g.gy).get(jdn)||[])add('mi',t);
 const order={ir:0,an:1,pa:2,mi:3};out.sort((a,b)=>order[a.c]-order[b.c]||(b.h-a.h));
 return{list:out,hol};
}

/* ---------- نما ---------- */
const GF=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const GM=new Intl.DateTimeFormat('en-GB',{month:'short'});
const todayJ=()=>toJdn(new Date());
let sel=todayJ(),vy=0,vm=0;
function dates(jdn){
 const j=d2j(jdn),dt=toDate(jdn),h=hij(jdn),z=zor(j);
 const fa1=WD[dt.getDay()]+' '+fa(j.jd)+' '+JMF[j.jm-1]+' '+fa(j.jy);
 const en=GF.format(dt);
 const arb=h?(AWD?AWD.format(toDate(jdn))+'، ':'')+ar(h.hd)+' '+HMA[h.hm-1]+' '+ar(h.hy)+' هـ':'';
 let zs=z.m?('روز '+ZD[z.d-1]+'، '+JM[z.m-1]+'‌ماه '+fa(j.jy+2359)+' زرتشتی'):('روز '+ZG[z.g]+'، پنجهٔ پایان سال '+fa(j.jy+2359)+' زرتشتی');
 if(jdn===todayJ())zs+=' · گاه '+gah(new Date(),z);
 const hs=h?fa(h.hd)+' '+HM[h.hm-1]+' '+fa(h.hy):'';
 return{j,fa1,en,arb,zs,hs};
}
function chip(){
 const j=d2j(todayJ());
 $('cday').textContent=fa(j.jd)+' '+JMF[j.jm-1];
 $('cwd').textContent=WD[new Date().getDay()];
}
function render(){
 const D=dates(sel),E=events(sel);
 $('kd').textContent=fa(D.j.jd);
 $('km').textContent=JMF[D.j.jm-1]+' '+fa(D.j.jy);
 $('kw').textContent=WD[toDate(sel).getDay()];
 $('ken').textContent=D.en;$('kar').textContent=D.arb||'—';$('kzo').textContent=D.zs;
 $('kd').className=E.hol?'hol':'';
 const box=$('kev');box.textContent='';
 for(const [k,n,c] of CATS){
  const L=E.list.filter(x=>x.c===k);if(!L.length)continue;
  const sec=document.createElement('section'),h=document.createElement('h4'),i=document.createElement('i'),ul=document.createElement('ul');
  i.style.background=c;h.append(i,document.createTextNode(n));
  for(const e of L){const li=document.createElement('li');li.textContent=e.t;if(e.h){const b=document.createElement('b');b.textContent='تعطیل';li.append(b)}ul.append(li)}
  sec.append(h,ul);box.append(sec);
 }
 if(!EV&&!E.list.length){const p=document.createElement('p');p.className='none';p.textContent='…';box.append(p)}
 $('ktoday').hidden=sel===todayJ();
 grid();
}
function grid(){
 const len=jLen(vy,vm),f=j2d(vy,vm,1),lead=(toDate(f).getDay()+1)%7,g=$('kg');g.textContent='';
 const g1=d2g(f),g2=d2g(f+len-1),h1=hij(f),h2=hij(f+len-1);
 $('kmt').textContent=JMF[vm-1]+' '+fa(vy);
 $('kms').textContent=GM.format(toDate(f))+(g1.gm!==g2.gm?'–'+GM.format(toDate(f+len-1)):'')+' '+g2.gy+(h1?' · '+HM[h1.hm-1]+(h2&&h2.hm!==h1.hm?'–'+HM[h2.hm-1]:''):'');
 for(const w of['ش','ی','د','س','چ','پ','ج']){const s=document.createElement('b');s.textContent=w;g.append(s)}
 for(let i=0;i<lead;i++)g.append(document.createElement('span'));
 const t=todayJ();
 for(let d=1;d<=len;d++){
  const jdn=f+d-1,E=events(jdn),b=document.createElement('button');
  b.type='button';b.dataset.j=jdn;b.setAttribute('aria-label',fa(d)+' '+JMF[vm-1]+(E.list.length?'، '+E.list.map(x=>x.t).join('، '):''));
  if(jdn===t)b.classList.add('t');if(jdn===sel)b.classList.add('s');if(E.hol)b.classList.add('h');
  const n=document.createElement('em');n.textContent=fa(d);
  const gs=document.createElement('small');gs.textContent=d2g(jdn).gd;
  const dots=document.createElement('u');
  [...new Set(E.list.map(x=>x.c))].slice(0,4).forEach(c=>{const i=document.createElement('i');i.style.background=COL[c];dots.append(i)});
  b.append(n,gs,dots);g.append(b);
 }
}
function open(){
 sel=todayJ();const j=d2j(sel);vy=j.jy;vm=j.jm;
 $('cal').hidden=false;document.body.classList.add('modal');render();
 if(!EV)loadEV().then(()=>{if(!$('cal').hidden)render()});
 $('kclose').focus({preventScroll:true});
}
function close(){$('cal').hidden=true;document.body.classList.remove('modal');$('calchip').focus({preventScroll:true})}
function move(n){vm+=n;if(vm>12){vm=1;vy++}if(vm<1){vm=12;vy--}grid()}
$('calchip').addEventListener('click',open);
$('kclose').addEventListener('click',close);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('cal').hidden)close()});   // دکمهٔ برگشت صفحه‌کلید
$('kprev').addEventListener('click',()=>move(-1));
$('knext').addEventListener('click',()=>move(1));
$('ktoday').addEventListener('click',()=>{sel=todayJ();const j=d2j(sel);vy=j.jy;vm=j.jm;render()});
$('kg').addEventListener('click',e=>{const b=e.target.closest('button');if(b){sel=+b.dataset.j;render()}});
let sx=0;$('kg').addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true});
$('kg').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>50)move(dx>0?1:-1)},{passive:true});
chip();setInterval(chip,60e3);
if('requestIdleCallback' in window)requestIdleCallback(()=>loadEV());else setTimeout(loadEV,3000);   // آماده باشد پیش از باز شدن تقویم
window.__cal={d2j,j2d,d2g,g2d,events,hij,zor,dates,loadEV};   // برای آزمون
})();
