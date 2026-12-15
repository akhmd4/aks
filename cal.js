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

/* ---------- قمری: از تقویم خود گوشی (ام‌القری)، با امکان جابه‌جایی یک‌روزه ---------- */
let HF=null,HA=null;
for(const c of['islamic-umalqura','islamic-civil','islamic']){
 try{const f=new Intl.DateTimeFormat('en-u-ca-'+c+'-nu-latn',{day:'numeric',month:'numeric',year:'numeric'});
  if(f.resolvedOptions().calendar.startsWith('islamic')){HF=f;try{HA=new Intl.DateTimeFormat('ar-u-ca-'+c+'-nu-arab',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}catch(e){}break}}catch(e){}
}
let hoff=0;try{hoff=+localStorage.getItem('hoff')||0}catch(e){}
const hcache=new Map();
function hij(jdn){
 const k=jdn+hoff;if(hcache.has(k))return hcache.get(k);
 let r=null;
 if(HF){try{const p={};HF.formatToParts(toDate(k)).forEach(x=>p[x.type]=x.value);r={hy:+p.year||+p.relatedYear,hm:+p.month,hd:+p.day}}catch(e){}}
 hcache.set(k,r);return r;
}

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
const CATS=[['ir','ایران'],['off','تعطیلی رسمی ایران'],['isl','اسلامی (شیعه)'],['zor','زرتشتی'],['ch','سوئیس'],['de','آلمان'],['wo','جهانی']];
const DEF={ir:1,off:1,isl:1,zor:1,ch:TZ==='Europe/Zurich'?1:0,de:TZ==='Europe/Berlin'?1:0,wo:1};
let on=Object.assign({},DEF);try{Object.assign(on,JSON.parse(localStorage.getItem('calc')||'{}'))}catch(e){}
const P=s=>Object.fromEntries(s.split(';').map(x=>{const i=x.indexOf('|');return[x.slice(0,i),x.slice(i+1)]}));
const IR=P('1-1|نوروز، آغاز سال نو;1-13|سیزده‌بدر;2-1|روز سعدی;2-25|روز فردوسی و پاسداشت زبان فارسی;2-28|روز خیام;4-13|جشن تیرگان;7-8|روز مولوی;7-16|جشن مهرگان;7-20|روز حافظ;8-7|روز کوروش بزرگ (غیررسمی);9-30|شب یلدا;11-10|جشن سده;11-29|سپندارمذگان، روز عشق ایرانی');
const OFF=P('1-1|;1-2|تعطیلات نوروز;1-3|تعطیلات نوروز;1-4|تعطیلات نوروز;1-12|روز جمهوری اسلامی;1-13|;3-14|رحلت آیت‌الله خمینی;3-15|قیام ۱۵ خرداد;11-22|سالروز انقلاب ۱۳۵۷;12-29|ملی شدن صنعت نفت');
const ISL=P('1-1|آغاز سال قمری;1-9|تاسوعای حسینی*;1-10|عاشورای حسینی*;2-20|اربعین حسینی*;2-28|رحلت پیامبر و شهادت امام حسن*;3-8|شهادت امام حسن عسکری*;3-12|میلاد پیامبر به روایت اهل سنت;3-17|میلاد پیامبر و امام صادق*;6-3|شهادت حضرت فاطمه*;6-20|ولادت حضرت فاطمه؛ روز زن و مادر در ایران;7-13|ولادت امام علی؛ روز پدر در ایران*;7-27|مبعث پیامبر*;8-3|ولادت امام حسین;8-15|نیمهٔ شعبان، ولادت امام مهدی*;9-1|آغاز ماه رمضان;9-19|ضربت خوردن امام علی؛ شب قدر;9-21|شهادت امام علی*;9-23|شب قدر;10-1|عید فطر*;10-2|تعطیل عید فطر*;10-25|شهادت امام صادق*;11-11|ولادت امام رضا;12-9|روز عرفه;12-10|عید قربان*;12-18|عید غدیر خم*');
const WO=P('2-13|روز جهانی رادیو;2-21|روز جهانی زبان مادری;3-8|روز جهانی زن;3-21|روز جهانی نوروز;4-7|روز جهانی بهداشت;4-22|روز زمین;5-3|روز جهانی آزادی مطبوعات;6-21|روز جهانی موسیقی;9-21|روز جهانی صلح;9-29|روز جهانی قلب;12-10|روز جهانی حقوق بشر');
const CH=P('1-1|سال نو میلادی (تعطیل);1-2|روز برشتولد (تعطیل در برن);8-1|روز ملی سوئیس (تعطیل);12-24|شب کریسمس;12-25|کریسمس (تعطیل);12-26|روز سنت استفان (تعطیل);12-31|شب سال نو');
const DE=P('1-1|سال نو میلادی (تعطیل);5-1|روز کارگر (تعطیل);10-3|روز وحدت آلمان (تعطیل);11-9|سالروز فروریختن دیوار برلین;12-24|شب کریسمس;12-25|کریسمس (تعطیل);12-26|روز دوم کریسمس (تعطیل);12-31|شب سال نو');
function easter(y){const a=y%19,b=div(y,100),c=y%100,d=div(b,4),e=b%4,f=div(b+8,25),g=div(b-f+1,3),h=(19*a+b-d-g+15)%30,i=div(c,4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=div(a+11*h+22*l,451),mo=div(h+l-7*m+114,31),da=(h+l-7*m+114)%31+1;return g2d(y,mo,da)}
const nthDow=(y,m,dow,n)=>{const f=g2d(y,m,1),w=toDate(f).getDay();return f+mod(dow-w,7)+(n-1)*7};
const ezC=new Map();
function christ(y){
 if(ezC.has(y))return ezC.get(y);
 const e=easter(y),r={};
 const add=(d,t,k)=>{(r[d]=r[d]||[]).push([t,k])};
 add(e-2,'جمعهٔ نیک (تعطیل)','chde');add(e,'عید پاک','chde');add(e+1,'دوشنبهٔ عید پاک (تعطیل)','chde');
 add(e+39,'عروج مسیح (تعطیل)','chde');add(e+50,'دوشنبهٔ پنطیکاست (تعطیل)','chde');
 add(nthDow(y,9,0,3),'روز شکرگزاری فدرال سوئیس','ch');add(nthDow(y,11,1,4),'بازار پیاز برن (Zibelemärit)','ch');
 ezC.set(y,r);return r;
}
function lastWedEve(jy){let d=j2d(jy,12,jLen(jy,12));while(toDate(d).getDay()!==3)d--;return d-1}

function events(jdn){
 const j=d2j(jdn),g=d2g(jdn),out=[],k=j.jm+'-'+j.jd,gk=g.gm+'-'+g.gd;let hol=false;
 const add=(c,t)=>{if(on[c]&&t&&!out.some(x=>x.t===t))out.push({c,t})};
 if(IR[k])add('ir',IR[k]);
 if(jdn===lastWedEve(j.jy))add('ir','شب چهارشنبه‌سوری');
 if(k in OFF){if(on.off)hol=true;add('off',OFF[k])}
 const h=hij(jdn);
 if(h){
  let t=ISL[h.hm+'-'+h.hd];
  if(!t&&h.hm===2&&(h.hd===30||(h.hd===29&&(hij(jdn+1)||{}).hm===3)))t='شهادت امام رضا*';
  if(t){const star=t.endsWith('*');t=t.replace('*','');if(star&&on.off)hol=true;add('isl',t)}
 }
 const z=zor(j);
 if(z.m){
  if(ZJ[z.m]===z.d)add('zor','جشن '+ZJN[z.m]);
  if(z.m===10&&[1,8,15,23].includes(z.d))add('zor',z.d===1?'جشن خرم‌روز (دیگان)':'جشن دیگان');
  const gb=[[2,11,'میدیوزرم'],[4,11,'میدیوشهم'],[6,26,'پتیه‌شهیم'],[7,26,'ایاثریم'],[10,16,'میدیاریم']].find(x=>x[0]===z.m&&z.d>=x[1]&&z.d<x[1]+5);
  if(gb)add('zor','گاهنبار '+gb[2]);
  if(z.m===1&&z.d===6)add('zor','زادروز اشو زرتشت');
  if(z.m===10&&z.d===11)add('zor','یادروز درگذشت اشو زرتشت');
  if(z.m===11&&z.d===10)add('zor','جشن سده به روایت یزد');
 }else add('zor','گاهنبار همسپتمدم (پنجه)');
 const cx=christ(g.gy)[jdn]||[];
 for(const [t,w] of cx){if(w.includes('ch'))add('ch',t);else if(w.includes('de'))add('de',t);if(w==='chde'&&!on.ch)add('de',t)}
 if(CH[gk])add('ch',CH[gk]);
 if(DE[gk])add('de',DE[gk]);
 if(WO[gk])add('wo',WO[gk]);
 const dow=toDate(jdn).getDay();
 return{list:out,hol:hol||dow===5};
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
 let arb='';if(HA)try{arb=HA.format(toDate(jdn+hoff))}catch(e){}
 if(!arb&&h)arb=fa(h.hd)+' '+HM[h.hm-1]+' '+fa(h.hy);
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
const COL={ir:'#1f8a5b',off:'#cf2030',isl:'#1d6fa3',zor:'#c8922a',ch:'#d52b1e',de:'#3a3a3a',wo:'#7b6fb0'};
const CN=Object.fromEntries(CATS);
function render(){
 const D=dates(sel),E=events(sel);
 $('kd').textContent=fa(D.j.jd);
 $('km').textContent=JMF[D.j.jm-1]+' '+fa(D.j.jy);
 $('kw').textContent=WD[toDate(sel).getDay()];
 $('ken').textContent=D.en;$('kar').textContent=D.arb||'—';$('kzo').textContent=D.zs;
 $('kd').className=E.hol?'hol':'';
 const ul=$('kev');ul.textContent='';
 for(const e of E.list){const li=document.createElement('li'),i=document.createElement('i'),s=document.createElement('span'),t=document.createElement('small');
  i.style.background=COL[e.c];s.textContent=e.t;t.textContent=CN[e.c];li.append(i,s,t);ul.append(li)}
 if(!E.list.length){const li=document.createElement('li');li.className='none';li.textContent='رویداد ثبت‌شده‌ای در دسته‌های روشن نیست.';ul.append(li)}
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
  [...new Set(E.list.map(x=>x.c))].slice(0,3).forEach(c=>{const i=document.createElement('i');i.style.background=COL[c];dots.append(i)});
  b.append(n,gs,dots);g.append(b);
 }
}
function chips(){
 const box=$('kcat');box.textContent='';
 for(const [k,n] of CATS){const b=document.createElement('button');b.type='button';b.dataset.k=k;b.setAttribute('aria-pressed',!!on[k]);
  const i=document.createElement('i');i.style.background=COL[k];b.append(i,document.createTextNode(n));box.append(b)}
 for(const b of $('khoff').querySelectorAll('button'))b.setAttribute('aria-pressed',+b.dataset.o===hoff);
}
function open(){
 sel=todayJ();const j=d2j(sel);vy=j.jy;vm=j.jm;
 $('cal').hidden=false;document.body.classList.add('modal');render();chips();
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
$('kcat').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;on[b.dataset.k]=on[b.dataset.k]?0:1;try{localStorage.setItem('calc',JSON.stringify(on))}catch(x){}chips();render()});
$('khoff').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;hoff=+b.dataset.o;hcache.clear();try{localStorage.setItem('hoff',hoff)}catch(x){}chips();render()});
let sx=0;$('kg').addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true});
$('kg').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>50)move(dx>0?1:-1)},{passive:true});
chip();setInterval(chip,60e3);
window.__cal={d2j,j2d,d2g,g2d,events,hij,zor,dates};   // برای آزمون
})();
