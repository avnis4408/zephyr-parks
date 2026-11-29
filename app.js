(function(){
'use strict';

/* ---------- data ---------- */
var PARKS={
  theme:{name:'Zephyr Land',kind:'Theme park',blurb:'Coasters, a 62 m free-fall tower and a night parade.',adult:1499,child:999,senior:799},
  water:{name:'Lagoon Cove',kind:'Water park',blurb:'Wave pool, tube slides and a 600 m lazy river.',adult:1199,child:799,senior:599},
  combo:{name:'Both parks',kind:'Combo',blurb:'Entry to Zephyr Land and Lagoon Cove on one day.',adult:2299,child:1499,senior:1199}
};
var RIDES=[
  {id:'t1',park:'theme',name:'Vortex 360',type:'Looping coaster',thrill:5,minH:130,kids:false,wait:55,price:299},
  {id:'t2',park:'theme',name:'Dragon Drop',type:'Free-fall tower',thrill:5,minH:120,kids:false,wait:45,price:249},
  {id:'t3',park:'theme',name:'Mine Runaway',type:'Mine-train coaster',thrill:3,minH:100,kids:true,wait:35,price:199},
  {id:'t4',park:'theme',name:'Haunted Hollow',type:'Dark ride',thrill:2,minH:0,kids:true,wait:30,price:149},
  {id:'t5',park:'theme',name:'Sky Wheel',type:'Observation wheel',thrill:1,minH:0,kids:true,wait:20,price:149},
  {id:'w1',park:'water',name:'Cyclone Funnel',type:'Body slide',thrill:5,minH:130,kids:false,wait:40,price:249},
  {id:'w2',park:'water',name:'Kraken Twister',type:'Tube slide',thrill:4,minH:120,kids:false,wait:35,price:219},
  {id:'w3',park:'water',name:'Rapid River Raft',type:'Raft ride',thrill:3,minH:110,kids:true,wait:25,price:179},
  {id:'w4',park:'water',name:'Tidal Wave Pool',type:'Wave pool',thrill:2,minH:0,kids:true,wait:15,price:99},
  {id:'w5',park:'water',name:'Lazy Lagoon',type:'Lazy river',thrill:1,minH:0,kids:true,wait:10,price:99}
];
var ADDONS=[
  {id:'locker',name:'Locker',sub:'Per locker, for the day',price:150},
  {id:'meal',name:'Meal combo',sub:'Per person, veg or non-veg',price:349},
  {id:'photo',name:'Photo pass',sub:'Per booking, digital downloads',price:299}
];
var BANKS=['State Bank of India','HDFC Bank','ICICI Bank','Axis Bank','Punjab National Bank','Kotak Mahindra Bank'];
var SLOTS=['10:30','11:30','12:30','13:30','14:30','15:30','16:30','17:30'];
var CAP=40, GST=0.18, PEAK=1.15, MAXV=10;
var DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var STORE='zephyr-parks-bookings-v1';

/* ---------- helpers ---------- */
function $(s){return document.querySelector(s)}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function inr(n){return '₹'+Number(n).toLocaleString('en-IN')}
function hash(str){var h=2166136261;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function dkey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dobj(k){var p=k.split('-').map(Number);return new Date(p[0],p[1]-1,p[2])}
function mins(t){var p=t.split(':');return +p[0]*60+ +p[1]}
function longDate(k){var d=dobj(k);return DOW[d.getDay()]+' '+d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear()}
function isWeekend(k){var g=dobj(k).getDay();return g===0||g===6}
function isClosed(d,park){return park!=='theme'&&d.getDay()===2}
function crowdPct(k){return hash(k)%60+(isWeekend(k)?30:0)}
function crowd(k){var p=crowdPct(k);return p<40?{label:'Light',cls:'good'}:p<70?{label:'Moderate',cls:'warn'}:{label:'Busy',cls:'crit'}}
function luhn(n){var s=0,alt=false;for(var i=n.length-1;i>=0;i--){var d=+n.charAt(i);if(alt){d*=2;if(d>9)d-=9}s+=d;alt=!alt}return s%10===0}

var now0=new Date();
var START=new Date(now0.getFullYear(),now0.getMonth(),now0.getDate()+(now0.getHours()>=17?1:0));
var DATES=[];for(var i=0;i<30;i++)DATES.push(new Date(START.getFullYear(),START.getMonth(),START.getDate()+i));

/* ---------- state ---------- */
var S={
  view:'book',step:1,park:'theme',date:null,
  q:{adult:2,child:1,senior:0},addons:{locker:1,meal:0,photo:0},
  promo:null,promoDraft:'',promoMsg:'',
  passes:{},waits:{},
  contact:{name:'',email:'',phone:'',pay:'upi'},
  card:{num:'',exp:'',cvv:'',name:''},upi:'',bank:'',terms:false,
  err:'',paying:false,bookings:[],lastId:null,cancelArm:null,notice:''
};
S.date=firstOpen();

function firstOpen(){
  for(var i=0;i<DATES.length;i++){if(!isClosed(DATES[i],S.park))return dkey(DATES[i])}
  return dkey(DATES[0]);
}
function load(){try{var v=JSON.parse(localStorage.getItem(STORE)||'[]');if(Array.isArray(v))S.bookings=v}catch(e){}}
function save(){try{localStorage.setItem(STORE,JSON.stringify(S.bookings))}catch(e){}}
load();

/* ---------- logic ---------- */
function visitors(){return S.q.adult+S.q.child+S.q.senior}
function addonMax(id){return id==='meal'?visitors():id==='photo'?1:5}
function clampAddons(){ADDONS.forEach(function(a){S.addons[a.id]=Math.min(S.addons[a.id],addonMax(a.id))})}
function ridersFor(r){return S.q.adult+S.q.senior+(r.kids?S.q.child:0)}
function isToday(){return S.date===dkey(new Date())}
function isPast(slot){if(!isToday())return false;var n=new Date();return mins(slot)<n.getHours()*60+n.getMinutes()+30}
function remaining(rideId,slot){
  var taken=hash(S.date+rideId+slot)%34+Math.round(crowdPct(S.date)/10);
  S.bookings.forEach(function(b){
    if(b.date!==S.date)return;
    b.fp.forEach(function(f){if(f.rideId===rideId&&f.slot===slot)taken+=f.riders});
  });
  return Math.max(0,CAP-taken);
}
/* Standby estimate: depends on how busy the date is and, for today, on the hour. Other dates show the typical (peak-hour) wait. */
var HOUR_F={10:.6,11:.8,12:1,13:1.15,14:1.15,15:1.05,16:.9,17:.75,18:.6};
function waitTarget(r){
  var dayF=.75+crowdPct(S.date)/150,h=new Date().getHours();
  var hourF=isToday()?(HOUR_F[h]||.5):1;
  return Math.max(5,Math.round(r.wait*dayF*hourF/5)*5);
}
function waitNow(r){
  var t=waitTarget(r);
  if(!isToday())return t;
  var w=S.waits[r.id];
  if(w==null||S.waitsKey!==S.date){S.waits[r.id]=t;w=t}
  return w;
}
function parkStatus(k){
  var n=new Date(),d=n.getDay(),m=n.getHours()*60+n.getMinutes(),close=k==='water'?18*60:19*60,closeTxt=k==='water'?'18:00':'19:00';
  if(k==='water'&&d===2)return {open:false,txt:'Closed today (Tuesday). Opens tomorrow 10:00'};
  if(m<10*60)return {open:false,txt:'Opens today at 10:00'};
  if(m<close)return {open:true,txt:'Open now until '+closeTxt};
  return {open:false,txt:'Closed for today. Opens tomorrow at 10:00'};
}
function ridesForPark(){return RIDES.filter(function(r){return S.park==='combo'||r.park===S.park})}
function prunePasses(){
  var ok={};ridesForPark().forEach(function(r){ok[r.id]=r});
  Object.keys(S.passes).forEach(function(id){
    var r=ok[id],s=S.passes[id];
    if(!r||isPast(s)||remaining(id,s)<ridersFor(r))delete S.passes[id];
  });
}
function calc(){
  var p=PARKS[S.park],m=isWeekend(S.date)?PEAK:1,lines=[],tickets=0,addons=0,fp=0,fpn=0,fpl=[];
  [['adult','Adult'],['child','Child (3–12)'],['senior','Senior (60+)']].forEach(function(x){
    var n=S.q[x[0]];if(n){var u=Math.round(p[x[0]]*m);tickets+=u*n;lines.push({l:n+' × '+x[1],a:u*n})}
  });
  ADDONS.forEach(function(a){var n=S.addons[a.id];if(n){addons+=n*a.price;lines.push({l:n+' × '+a.name,a:n*a.price})}});
  ridesForPark().forEach(function(r){
    var s=S.passes[r.id];
    if(s){var n=ridersFor(r);fp+=n*r.price;fpn++;fpl.push({rideId:r.id,name:r.name,slot:s,riders:n,a:n*r.price})}
  });
  fpl.sort(function(a,b){return mins(a.slot)-mins(b.slot)});
  var fpDisc=fpn>=3?Math.round(fp*0.15):0;
  var promoDisc=S.promo?Math.round(tickets*0.10):0;
  var net=tickets+addons+fp-fpDisc-promoDisc,gst=Math.round(net*GST);
  return {lines:lines,tickets:tickets,addons:addons,fp:fp,fpn:fpn,fpl:fpl,fpDisc:fpDisc,promoDisc:promoDisc,gst:gst,total:net+gst,peak:m>1};
}
function validStep1(){
  if(S.q.adult+S.q.senior<1){S.err='Add at least one adult or senior. Children need an accompanying adult.';return false}
  if(visitors()>MAXV){S.err='A booking can have up to '+MAXV+' visitors.';return false}
  var d=dobj(S.date);if(isClosed(d,S.park)){S.err='Lagoon Cove is closed on Tuesdays. Pick another date.';return false}
  S.err='';return true;
}
function validStep3(){
  var c=S.contact,m=c.pay;
  function bad(msg){S.err=msg;return false}
  if(c.name.trim().length<2)return bad('Enter the name of the lead visitor.');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()))return bad('Enter a valid email address for your booking.');
  if(!/^[6-9]\d{9}$/.test(c.phone.trim()))return bad('Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9.');
  if(m==='upi'&&!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(S.upi.trim()))return bad('Enter a valid UPI ID, for example name@bank.');
  if(m==='card'){
    var n=S.card.num,mm=+S.card.exp.slice(0,2),yy=+S.card.exp.slice(3,5),nd=new Date();
    if(n.length<13||n.length>19||!luhn(n))return bad('Enter a valid card number.');
    if(S.card.exp.length!==5||mm<1||mm>12||(2000+yy)*12+mm<nd.getFullYear()*12+nd.getMonth()+1)return bad('Enter a valid expiry date that has not passed (MM/YY).');
    if(S.card.cvv.length<3)return bad('Enter the 3 or 4 digit CVV.');
    if(S.card.name.trim().length<2)return bad('Enter the name printed on the card.');
  }
  if(m==='net'&&!S.bank)return bad('Choose your bank for net banking.');
  if(!S.terms)return bad('Please accept the terms and cancellation policy to continue.');
  S.err='';return true;
}
function refundInfo(b){
  var open=dobj(b.date);open.setHours(10,0,0,0);
  return (open-new Date())/36e5>=24?{full:true,amt:b.total}:{full:false,amt:0};
}

/* ---------- render pieces ---------- */
function stepperRow(group,key,label,sub,price,val,total){
  var plus=group==='q'?total>=MAXV:val>=addonMax(key);
  return '<div class="row"><div><b>'+label+'</b><span class="s">'+sub+'</span></div>'+
    '<div class="stepper"><span class="mono muted" style="margin-right:6px">'+inr(price)+'</span>'+
    '<button type="button" data-act="dec" data-g="'+group+'" data-k="'+key+'" data-f="dec-'+key+'" aria-label="Fewer '+label+'"'+(val<=0?' disabled':'')+'>−</button>'+
    '<output aria-live="polite">'+val+'</output>'+
    '<button type="button" data-act="inc" data-g="'+group+'" data-k="'+key+'" data-f="inc-'+key+'" aria-label="More '+label+'"'+(plus?' disabled':'')+'>+</button></div></div>';
}
function errBox(){return S.err?'<div class="alert" role="alert">'+esc(S.err)+'</div>':''}

function step1(){
  var p=PARKS[S.park],m=isWeekend(S.date)?PEAK:1;
  var parks=Object.keys(PARKS).map(function(k){
    var q=PARKS[k];
    return '<button type="button" role="radio" aria-checked="'+(S.park===k)+'" class="park park-'+k+'" data-act="park" data-v="'+k+'" data-f="park-'+k+'">'+
      '<span class="tag">'+q.kind+'</span><strong>'+q.name+'</strong><span class="muted">'+q.blurb+'</span>'+
      '<span class="from">Adult '+inr(q.adult)+' · Child '+inr(q.child)+'</span></button>';
  }).join('');
  var dates=DATES.map(function(d){
    var k=dkey(d),closed=isClosed(d,S.park),cr=crowd(k),sel=S.date===k;
    return '<button type="button" class="date" data-act="date" data-v="'+k+'" data-f="d-'+k+'" aria-pressed="'+sel+'"'+(closed?' disabled':'')+'>'+
      '<span class="dow">'+DOW[d.getDay()]+'</span><span class="dn">'+d.getDate()+'</span><span class="mon">'+MON[d.getMonth()]+'</span>'+
      '<span class="crowd '+(closed?'closed':cr.cls)+'">'+(closed?'Closed':cr.label)+'</span></button>';
  }).join('');
  var tot=visitors();
  var who=stepperRow('q','adult','Adult','Age 13 to 59',Math.round(p.adult*m),S.q.adult,tot)+
    stepperRow('q','child','Child','Age 3 to 12, under 3 enter free',Math.round(p.child*m),S.q.child,tot)+
    stepperRow('q','senior','Senior','Age 60 and above, carry an ID',Math.round(p.senior*m),S.q.senior,tot);
  var add=ADDONS.map(function(a){return stepperRow('addons',a.id,a.name,a.sub,a.price,S.addons[a.id],0)}).join('');
  return errBox()+
    '<section class="card"><h2>Choose your park</h2><p class="sub">Combo tickets cover both parks on the same day.</p><div class="parks" role="radiogroup" aria-label="Park">'+parks+'</div></section>'+
    '<section class="card"><h2>Pick a date</h2><p class="sub">Crowd levels are a forecast. Saturdays and Sundays carry a 15% peak surcharge.</p><div class="dates">'+dates+'</div>'+
      '<p class="note">Lagoon Cove is closed on Tuesdays for maintenance, so water park and combo tickets skip those dates.</p></section>'+
    '<section class="card"><h2>Who is coming</h2><p class="sub">Up to '+MAXV+' visitors per booking.'+(m>1?' Peak day prices shown.':'')+'</p><div class="rows">'+who+'</div></section>'+
    '<section class="card"><h2>Add-ons</h2><p class="sub">Pay now and collect at the gate.</p><div class="rows">'+add+'</div>'+
      '<div class="inline" style="margin-top:14px;align-items:flex-end"><div class="field"><label for="promo">Promo code</label><input id="promo" data-field="promo" value="'+esc(S.promoDraft)+'" placeholder="Enter code" autocomplete="off"></div>'+
      '<button type="button" class="btn alt sm" data-act="promo" data-f="promo-btn">Apply</button></div>'+
      (S.promoMsg?'<p class="note" role="status">'+esc(S.promoMsg)+'</p>':'')+'</section>'+
    '<div class="nav"><span></span><button type="button" class="btn" data-act="next" data-f="next">Continue to Fast-Pass</button></div>';
}

function thrill(n){var s='';for(var i=1;i<=5;i++)s+='<i'+(i<=n?' class="on"':'')+'></i>';return '<span class="thrill" aria-label="Thrill '+n+' of 5">'+s+'</span>'}
function slotBtn(r,slot){
  var sel=S.passes[r.id]===slot,rem=remaining(r.id,slot),need=ridersFor(r),past=isPast(slot),full=rem<need;
  var clash=null;Object.keys(S.passes).forEach(function(id){if(id!==r.id&&S.passes[id]===slot)clash=id});
  var dis=!sel&&(past||full||clash);
  var note=past?'Passed':clash?'Clash':rem===0?'Full':rem+' left';
  var clashName='';if(clash){RIDES.forEach(function(x){if(x.id===clash)clashName=x.name})}
  return '<button type="button" class="slot" data-act="slot" data-ride="'+r.id+'" data-slot="'+slot+'" data-f="s-'+r.id+'-'+slot.replace(':','')+'" aria-pressed="'+sel+'"'+(dis?' disabled':'')+
    (clash?' title="Same time as '+esc(clashName)+'"':'')+'><b>'+slot+'</b><span>'+note+'</span></button>';
}
function rideCard(r){
  var n=ridersFor(r),w=waitNow(r);
  var kidNote=(!r.kids&&S.q.child>0)?' · children not eligible':'';
  return '<article class="card ride"><div class="ride-head"><div><h3>'+r.name+'</h3>'+
    '<div class="meta"><span>'+r.type+'</span>'+thrill(r.thrill)+'<span>'+(r.minH?'Min '+r.minH+' cm':'All heights')+'</span></div></div>'+
    '<div class="price">'+inr(r.price)+' per rider<br><span class="muted">'+n+' rider'+(n===1?'':'s')+kidNote+'</span></div></div>'+
    '<div class="times"><span class="w">'+(isToday()?'Standby now':'Typical standby')+' <b data-wait="'+r.id+'">'+w+'</b> min</span><span class="w fp">Fast-Pass <b>~5</b> min</span></div>'+
    '<div class="slots" role="group" aria-label="Time windows for '+r.name+'">'+SLOTS.map(function(s){return slotBtn(r,s)}).join('')+'</div></article>';
}
function step2(){
  prunePasses();
  if(S.waitsKey!==S.date){S.waits={};S.waitsKey=S.date}
  var c=calc(),rides=ridesForPark(),html='';
  var saver=c.fpn>=3?'<div class="saver on">Trio saver applied: 15% off your Fast-Passes ('+inr(c.fpDisc)+' saved).</div>'
    :'<div class="saver">'+(c.fpn===0?'Pick any 3 Fast-Passes to save 15%.':'Add '+(3-c.fpn)+' more Fast-Pass'+(3-c.fpn===1?'':'es')+' to save 15%.')+'</div>';
  function group(pk){
    var list=rides.filter(function(r){return r.park===pk});
    return '<div class="group-h"><span class="dot '+pk+'"></span>'+PARKS[pk].name+'</div><div class="rides">'+list.map(rideCard).join('')+'</div>';
  }
  if(S.park==='combo')html=group('theme')+group('water');else html=group(S.park);
  return errBox()+
    '<section class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h2 style="margin:0">Reserve Fast-Pass windows</h2>'+(isToday()?'<span class="live">Live queue times</span>':'<span class="chip combo">Typical queue times</span>')+'</div>'+
    '<p class="sub" style="margin-top:6px">Choose one window per ride on '+longDate(S.date)+'. Rides can’t share a start time, so you have time to walk between them. Windows hold '+CAP+' riders each. Height limits are checked at the ride entrance.</p>'+saver+'</section>'+
    html+
    '<div class="nav"><button type="button" class="btn alt" data-act="back" data-f="back">Back</button><button type="button" class="btn" data-act="next" data-f="next">'+(c.fpn?'Continue to checkout':'Skip Fast-Pass')+'</button></div>';
}

function payFields(){
  var m=S.contact.pay;
  if(m==='upi')return '<div class="field"><label for="f-upi">UPI ID</label><input id="f-upi" data-field="upi" value="'+esc(S.upi)+'" placeholder="name@bank" autocomplete="off" autocapitalize="none" spellcheck="false"></div>';
  if(m==='card')return '<div class="grid2">'+
    '<div class="field" style="grid-column:1/-1"><label for="f-cnum">Card number</label><input id="f-cnum" data-field="cnum" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" maxlength="23" value="'+esc(S.card.num.replace(/(.{4})/g,'$1 ').trim())+'"></div>'+
    '<div class="field"><label for="f-cexp">Expiry (MM/YY)</label><input id="f-cexp" data-field="cexp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5" value="'+esc(S.card.exp)+'"></div>'+
    '<div class="field"><label for="f-ccvv">CVV</label><input id="f-ccvv" type="password" data-field="ccvv" inputmode="numeric" autocomplete="cc-csc" placeholder="•••" maxlength="4" value="'+esc(S.card.cvv)+'"></div>'+
    '<div class="field" style="grid-column:1/-1"><label for="f-cname">Name on card</label><input id="f-cname" data-field="cname" autocomplete="cc-name" value="'+esc(S.card.name)+'"></div></div>';
  return '<div class="field"><label for="f-bank">Select your bank</label><select id="f-bank" data-field="bank"><option value="">Choose a bank</option>'+
    BANKS.map(function(b){return '<option'+(S.bank===b?' selected':'')+'>'+b+'</option>'}).join('')+'</select></div>';
}
function step3(){
  var c=S.contact;
  var pays=[['upi','UPI'],['card','Card'],['net','Net banking']].map(function(x){
    return '<button type="button" role="radio" aria-checked="'+(c.pay===x[0])+'" class="park park-combo" style="padding:12px" data-act="pay" data-v="'+x[0]+'" data-f="pay-'+x[0]+'"><strong style="font-size:16px">'+x[1]+'</strong></button>';
  }).join('');
  return errBox()+
    '<section class="card"><h2>Lead visitor</h2><p class="sub">Your booking is linked to this name and mobile number.</p>'+
    '<div class="grid2"><div class="field" style="grid-column:1/-1"><label for="f-name">Full name</label><input id="f-name" data-field="name" value="'+esc(c.name)+'" autocomplete="name"></div>'+
    '<div class="field"><label for="f-email">Email</label><input id="f-email" type="email" data-field="email" value="'+esc(c.email)+'" autocomplete="email"></div>'+
    '<div class="field"><label for="f-phone">Mobile (+91)</label><input id="f-phone" type="tel" inputmode="numeric" maxlength="10" data-field="phone" value="'+esc(c.phone)+'" autocomplete="tel-national"></div></div></section>'+
    '<section class="card"><h2>Payment</h2><p class="sub">Choose how you want to pay. Demo checkout: nothing is charged and card details are never stored.</p>'+
    '<div class="parks" role="radiogroup" aria-label="Payment method" style="margin-bottom:14px">'+pays+'</div>'+payFields()+'</section>'+
    '<section class="card"><label class="check"><input type="checkbox" data-field="terms"'+(S.terms?' checked':'')+'><span>I agree to the <a href="#/policies">terms, park policies and cancellation policy</a>. Free cancellation until 24 hours before opening on the visit date.</span></label></section>'+
    '<div class="nav"><button type="button" class="btn alt" data-act="back" data-f="back">Back</button><button type="button" class="btn" data-act="next" data-f="next"'+(S.paying?' disabled':'')+'>'+(S.paying?'Processing…':'Pay '+inr(calc().total))+'</button></div>';
}

function summaryHTML(){
  var c=calc(),p=PARKS[S.park];
  var body='';
  if(!c.lines.length)body='<p class="empty">Add visitors to see your total.</p>';
  else{
    body=c.lines.map(function(x){return '<div class="ln"><span>'+x.l+'</span><span>'+inr(x.a)+'</span></div>'}).join('');
    if(c.peak)body+='<div class="ln muted"><span>Peak day pricing included</span><span>+15%</span></div>';
    if(c.fpl.length){
      body+='<div class="sep"></div>'+c.fpl.map(function(f){return '<div class="ln"><span>Fast-Pass: '+f.name+' at '+f.slot+' × '+f.riders+'</span><span>'+inr(f.a)+'</span></div>'}).join('');
      if(c.fpDisc)body+='<div class="ln disc"><span>Trio saver 15%</span><span>−'+inr(c.fpDisc)+'</span></div>';
    }
    if(c.promoDisc)body+='<div class="ln disc"><span>Promo '+esc(S.promo)+' on tickets</span><span>−'+inr(c.promoDisc)+'</span></div>';
    body+='<div class="sep"></div><div class="ln muted"><span>GST 18%</span><span>'+inr(c.gst)+'</span></div>';
  }
  return '<div class="stub"><div class="stub-in"><span class="chip '+S.park+'">'+p.kind+'</span>'+
    '<h2 style="margin-top:8px">'+p.name+'</h2><p class="muted" style="font-size:14px;margin-bottom:10px">'+longDate(S.date)+' · '+visitors()+' visitor'+(visitors()===1?'':'s')+'</p></div>'+
    '<div class="perf"></div><div class="stub-in">'+body+(c.lines.length?'<div class="ln total"><span>Total</span><span>'+inr(c.total)+'</span></div>':'')+'</div></div>';
}
function dockHTML(){
  var c=calc(),label=S.step===1?'Fast-Pass':S.step===2?(c.fpn?'Checkout':'Skip'):'Pay';
  return '<div class="tot"><small>Total incl. GST</small><b>'+inr(c.total)+'</b></div>'+
    '<button type="button" class="btn" data-act="next" data-f="dock-next"'+(S.paying?' disabled':'')+'>'+(S.step===3?(S.paying?'Processing…':'Pay '+inr(c.total)):'Continue → '+label)+'</button>';
}

function stubHTML(b,withCancel){
  var tix=b.q.adult+b.q.child+b.q.senior;
  var past=b.date<dkey(new Date());
  var itin=b.fp.length?'<div class="itin">'+b.fp.map(function(f){return '<div><span class="t">'+f.slot+'</span><span>'+esc(f.name)+' · '+f.riders+' rider'+(f.riders===1?'':'s')+'</span></div>'}).join('')+'</div>':'<p class="empty" style="margin-top:8px">No Fast-Pass reserved. Standby queues apply.</p>';
  var arm=S.cancelArm===b.id,ri=refundInfo(b);
  var acts='<div class="acts"><button type="button" class="btn alt sm" data-act="ics" data-id="'+b.id+'" data-f="ics-'+b.id+'">Add to calendar</button>'+
    '<button type="button" class="btn alt sm" data-act="print" data-f="pr-'+b.id+'">Print</button>'+
    (withCancel&&!past?'<button type="button" class="btn alt sm" data-act="cancel" data-id="'+b.id+'" data-f="cx-'+b.id+'">'+(arm?'Tap again to cancel':'Cancel booking')+'</button>':'')+'</div>'+
    (arm?'<p class="note" role="status">'+(ri.full?'Full refund of '+inr(ri.amt)+' applies, as this is 24 hours or more before opening.':'This booking is within 24 hours of opening and is non-refundable.')+'</p>':'');
  return '<article class="stub pass"><div class="stub-in"><div class="top2"><div><span class="chip '+b.park+'">'+PARKS[b.park].kind+'</span>'+
    '<div class="date-big">'+longDate(b.date)+'</div><div class="muted" style="margin-top:2px">'+PARKS[b.park].name+' · '+tix+' visitor'+(tix===1?'':'s')+' · '+esc(b.name)+'</div></div>'+
    '<div style="text-align:right"><span class="chip '+(past?'past':'ok')+'">'+(past?'Completed':'Confirmed')+'</span><div class="code" style="margin-top:6px">'+b.id+'</div></div></div></div>'+
    '<div class="perf"></div><div class="stub-in"><b style="font-family:var(--f-display)">Fast-Pass schedule</b>'+itin+
    '<div class="ln total" style="margin-top:6px"><span>Paid</span><span>'+inr(b.total)+'</span></div>'+
    '<div class="plate"><canvas width="176" height="176" data-code="'+qrText(b)+'" role="img" aria-label="Entry QR code for booking '+b.id+'"></canvas><span>'+b.id+'</span><small>Scan at the gate and at each Fast-Pass lane</small></div>'+
    acts+'</div></article>';
}
function confirmView(){
  var b=S.bookings.filter(function(x){return x.id===S.lastId})[0];
  if(!b)return '<p class="empty">Nothing to show.</p>';
  return '<div class="done-h"><span class="chip ok" style="justify-self:start">Booking confirmed</span><h2>You’re booked, '+esc(b.name.trim().split(' ')[0])+'.</h2>'+
    '<p class="muted">Your pass is saved under My passes on this device. Show the QR code at entry'+(b.fp.length?' and at each Fast-Pass lane within 15 minutes of your window':'')+'.</p></div>'+
    stubHTML(b,false)+
    '<div class="nav" style="max-width:560px"><button type="button" class="btn alt" data-act="view" data-v="passes" data-f="to-passes">My passes</button><button type="button" class="btn" data-act="newbook" data-f="newbook">Book another day</button></div>';
}
function passesView(){
  var list=S.bookings.slice().sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0});
  var notice=S.notice?'<div class="saver on" role="status" style="max-width:560px">'+esc(S.notice)+'</div>':'';
  if(!list.length)return notice+'<section class="card" style="max-width:560px"><h2>No passes yet</h2><p class="sub" style="margin:0">Bookings you complete here appear in this list, saved in this browser.</p>'+
    '<div style="margin-top:14px"><button type="button" class="btn" data-act="view" data-v="book" data-f="go-book">Book tickets</button></div></section>';
  return notice+'<div class="passes">'+list.map(function(b){return stubHTML(b,true)}).join('')+'</div>';
}

/* ---------- render ---------- */
function qrText(b){return 'ZEPHYRPARKS|'+b.id+'|'+b.date+'|'+b.park+'|'+(b.q.adult+b.q.child+b.q.senior)}
function drawCodes(){
  document.querySelectorAll('canvas[data-code]').forEach(function(cv){
    var ctx=cv.getContext('2d');if(!ctx||!window.QRCodeLib)return;
    var q=new window.QRCodeLib.QRCode(-1,window.QRCodeLib.QRErrorCorrectLevel.M);
    q.addData(cv.dataset.code);q.make();
    var n=q.getModuleCount(),quiet=2,px=Math.floor(cv.width/(n+quiet*2)),off=Math.floor((cv.width-px*n)/2);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#0E2533';
    for(var r=0;r<n;r++)for(var c=0;c<n;c++)if(q.isDark(r,c))ctx.fillRect(off+c*px,off+r*px,px,px);
  });
}
function updateBadge(){var bd=$('#badge');if(bd){bd.textContent=S.bookings.length;bd.hidden=!S.bookings.length}}
function render(opts){
  opts=opts||{};
  var book=S.view==='book';
  updateBadge();var tp=$('#tab-passes');if(tp){if(S.view==='passes')tp.setAttribute('aria-current','page');else tp.removeAttribute('aria-current')}
  var st=$('#stepper');
  if(book){
    var names=['Tickets','Fast-Pass','Checkout'];
    st.hidden=false;
    st.innerHTML=names.map(function(n,i){
      var k=i+1,cur=S.step===k,done=S.step>k;
      return '<button type="button" data-act="goto" data-v="'+k+'" data-f="st-'+k+'" class="'+(done?'done':'')+'"'+(cur?' aria-current="step"':'')+'><span class="n">'+(done?'✓':k)+'</span>'+n+'</button>';
    }).join('');
  }else st.hidden=true;
  $('#shell').className='shell'+(book?'':' single');
  var ds=document.querySelector('.dates'),dsLeft=ds?ds.scrollLeft:0;
  $('#panel').innerHTML=book?(S.step===1?step1():S.step===2?step2():step3()):S.view==='confirm'?confirmView():passesView();
  $('#summary').innerHTML=book?summaryHTML():'';
  var dock=$('#dock');
  dock.innerHTML=book?dockHTML():'';
  dock.classList.toggle('show',book);
  drawCodes();
  var ds2=document.querySelector('.dates');
  if(ds2){if(dsLeft)ds2.scrollLeft=dsLeft;else{var sel=ds2.querySelector('[aria-pressed="true"]');if(sel&&!opts.keepDates)ds2.scrollLeft=Math.max(0,sel.offsetLeft-ds2.offsetLeft-8)}}
  if(opts.top){var bk=$('#book');if(bk)bk.scrollIntoView()}
  if(opts.focus){var el=document.querySelector('[data-f="'+opts.focus+'"]');if(el&&!el.disabled)el.focus({preventScroll:true})}
}

/* ---------- actions ---------- */
function go(step){
  if(step>1&&!validStep1()){S.step=1;render({top:true});return}
  S.step=step;S.err='';render({top:true});
}
function changePark(k){
  S.park=k;S.passes={};
  if(isClosed(dobj(S.date),k))S.date=firstOpen();
  S.err='';
}
function applyPromo(){
  var code=S.promoDraft.trim().toUpperCase();
  if(!code){S.promo=null;S.promoMsg='';return}
  if(code==='ZEPHYR10'){S.promo=code;S.promoMsg='ZEPHYR10 applied: 10% off tickets.'}
  else{S.promo=null;S.promoMsg='That code isn’t valid. Check the spelling and try again.'}
}
function pay(){
  if(!validStep3())return render({top:true});
  S.paying=true;S.err='';render({focus:'next'});
  setTimeout(function(){
    if(S.contact.pay==='card'&&S.card.num==='4000000000000002'){S.paying=false;S.err='Your bank declined this card. Please try another card or payment method.';render({top:true});return}
    var c=calc(),id='ZP-'+(Date.now().toString(36)+Math.random().toString(36).slice(2,6)).toUpperCase().slice(-6);
    S.bookings.push({id:id,park:S.park,date:S.date,q:{adult:S.q.adult,child:S.q.child,senior:S.q.senior},
      fp:c.fpl.map(function(f){return {rideId:f.rideId,name:f.name,slot:f.slot,riders:f.riders}}),
      total:c.total,name:S.contact.name.trim(),email:S.contact.email.trim()});
    save();S.lastId=id;S.paying=false;S.view='confirm';
    S.passes={};S.promo=null;S.promoDraft='';S.promoMsg='';
    S.card={num:'',exp:'',cvv:'',name:''};S.upi='';S.bank='';S.terms=false;
    render({top:true});
  },900);
}
function downloadIcs(b){
  var d=b.date.replace(/-/g,''),end=b.park==='water'?'180000':'190000';
  var stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  var desc='Booking '+b.id+(b.fp.length?'\\n'+b.fp.map(function(f){return f.slot+' '+f.name+' x'+f.riders}).join('\\n'):'');
  var ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Zephyr Parks//Booking//EN','BEGIN:VEVENT',
    'UID:'+b.id+'@zephyrparks','DTSTAMP:'+stamp,'DTSTART:'+d+'T100000','DTEND:'+d+'T'+end,
    'SUMMARY:Zephyr Parks - '+PARKS[b.park].name,'DESCRIPTION:'+desc,'END:VEVENT','END:VCALENDAR'].join('\r\n');
  var url=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));
  var a=document.createElement('a');a.href=url;a.download='zephyr-parks-'+b.id+'.ics';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(url)},1000);
}
function findBooking(id){return S.bookings.filter(function(b){return b.id===id})[0]}

document.addEventListener('click',function(e){
  var t=e.target.closest('[data-act]');if(!t)return;
  var a=t.dataset.act,f=(t.closest('[data-f]')||{dataset:{}}).dataset.f;
  if(a==='view'){e.preventDefault();S.view=t.dataset.v;S.cancelArm=null;S.notice='';if(S.view==='book')S.step=1;render({top:true});return}
  if(a==='print'){window.print();return}
  if(a==='pickpark'){changePark(t.dataset.v);S.view='book';S.step=1;render({top:true});return}
  if(a==='ics'){var bk=findBooking(t.dataset.id);if(bk)downloadIcs(bk);return}
  if(a==='park'){changePark(t.dataset.v)}
  else if(a==='date'){S.date=t.dataset.v;S.passes={};S.err=''}
  else if(a==='inc'||a==='dec'){
    var g=S[t.dataset.g],k=t.dataset.k,d=a==='inc'?1:-1;
    if(t.dataset.g==='q'&&d>0&&visitors()>=MAXV)return;
    g[k]=Math.max(0,Math.min(t.dataset.g==='q'?MAXV:addonMax(k),g[k]+d));clampAddons();S.err='';
  }
  else if(a==='promo'){applyPromo()}
  else if(a==='slot'){
    var id=t.dataset.ride,sl=t.dataset.slot;
    if(S.passes[id]===sl)delete S.passes[id];else S.passes[id]=sl;
  }
  else if(a==='pay'){S.contact.pay=t.dataset.v;S.err=''}
  else if(a==='goto'){var n=+t.dataset.v;if(n<=S.step||validStep1())return go(n);return render({top:true})}
  else if(a==='back'){return go(Math.max(1,S.step-1))}
  else if(a==='next'){
    if(S.step===1){if(!validStep1())return render({top:true});return go(2)}
    if(S.step===2)return go(3);
    return pay();
  }
  else if(a==='cancel'){
    var cid=t.dataset.id;
    if(S.cancelArm===cid){
      var cb=findBooking(cid),ri=cb?refundInfo(cb):{full:false,amt:0};
      S.bookings=S.bookings.filter(function(b){return b.id!==cid});save();S.cancelArm=null;f=null;
      S.notice=ri.full?'Booking '+cid+' cancelled. A full refund of '+inr(ri.amt)+' applies under the cancellation policy.'
        :'Booking '+cid+' cancelled. It was within 24 hours of opening, so it is non-refundable.';
    }else S.cancelArm=cid;
  }
  else if(a==='newbook'){S.view='book';S.step=1;return render({top:true})}
  render({focus:f});
});

function setField(t){
  var fld=t.dataset.field,v=t.type==='checkbox'?t.checked:t.value,out;
  if(fld==='promo')S.promoDraft=v;
  else if(fld==='cnum'){S.card.num=v.replace(/\D/g,'').slice(0,19);out=S.card.num.replace(/(.{4})/g,'$1 ').trim();if(t.value!==out)t.value=out}
  else if(fld==='cexp'){var e=v.replace(/\D/g,'').slice(0,4);if(e.length>2)e=e.slice(0,2)+'/'+e.slice(2);S.card.exp=e;if(t.value!==e)t.value=e}
  else if(fld==='ccvv'){S.card.cvv=v.replace(/\D/g,'').slice(0,4);if(t.value!==S.card.cvv)t.value=S.card.cvv}
  else if(fld==='cname')S.card.name=v;
  else if(fld==='upi')S.upi=v;
  else if(fld==='bank')S.bank=v;
  else if(fld==='terms')S.terms=v;
  else if(fld==='phone'){S.contact.phone=v.replace(/\D/g,'').slice(0,10);if(t.value!==S.contact.phone)t.value=S.contact.phone}
  else S.contact[fld]=v;
}
document.addEventListener('keydown',function(e){
  if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.field==='promo'){e.preventDefault();applyPromo();render({focus:'promo-btn'})}
});
document.addEventListener('input',function(e){var t=e.target;if(t.dataset&&t.dataset.field)setField(t)});
document.addEventListener('change',function(e){var t=e.target;if(t.dataset&&t.dataset.field)setField(t)});

/* live queue times (only for today): update numbers in place, no re-render */
setInterval(function(){
  if(!isToday())return;
  RIDES.forEach(function(r){
    var t=waitTarget(r),v=(S.waits[r.id]==null?t:S.waits[r.id])+Math.round((Math.random()-0.5)*2)*5;
    S.waits[r.id]=Math.max(5,Math.min(Math.round(t*1.3),Math.max(Math.round(t*.7),v)));
  });
  document.querySelectorAll('[data-wait]').forEach(function(el){el.textContent=S.waits[el.dataset.wait]});
},8000);

/* park status chips + park/ride guide */
function renderStatus(){
  var el=$('#status');if(!el)return;
  el.innerHTML=['theme','water'].map(function(k){var st=parkStatus(k);
    return '<span class="pill '+(st.open?'open':'closed')+'"><i></i><b>'+PARKS[k].name+'</b> '+esc(st.txt)+'</span>'}).join('');
}
function renderParkCards(){
  var el=$('#park-cards');if(!el)return;
  el.innerHTML=['theme','water'].map(function(k){
    var p=PARKS[k],rows=RIDES.filter(function(r){return r.park===k}).map(function(r){
      return '<tr><td><b>'+r.name+'</b><br><span class="muted">'+r.type+'</span></td><td>'+thrill(r.thrill)+'</td><td>'+(r.minH?r.minH+' cm':'All')+'</td></tr>'}).join('');
    return '<article class="card pc pc-'+k+'"><span class="chip '+k+'" style="justify-self:start">'+p.kind+'</span><h3>'+p.name+'</h3><p>'+p.blurb+'</p>'+
      '<p class="hrs">'+(k==='water'?'10:00 – 18:00, closed Tuesdays':'10:00 – 19:00, every day')+' · Adult from '+inr(p.adult)+'</p>'+
      '<table><thead><tr><th>Ride</th><th>Thrill</th><th>Min height</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      '<a class="btn" href="#/book?park='+k+'">Book '+p.name+'</a></article>';
  }).join('');
}
renderStatus();renderParkCards();setInterval(renderStatus,60000);

/* ---------- router: one index.html, several "pages" shown one at a time ---------- */
var TITLES={home:'Tickets and Fast-Pass',parks:'Parks and rides',plan:'Plan your visit',faq:'FAQ and policies',book:'Book tickets'};
function route(){
  var raw=location.hash.replace(/^#\/?/,''),i=raw.indexOf('?'),name=i<0?raw:raw.slice(0,i),qs=new URLSearchParams(i<0?'':raw.slice(i+1)),anchor=null;
  if(name==='policies'){name='faq';anchor='policies'}
  if(name==='passes'){name='book';S.view='passes';S.cancelArm=null;S.notice=''}
  else if(name==='book'){
    if(PARKS[qs.get('park')]){changePark(qs.get('park'));S.view='book';S.step=1}
    else if(S.view==='passes'||S.view==='confirm'){S.view='book';S.step=1}
  }
  if(!TITLES[name])name='home';
  document.querySelectorAll('.page').forEach(function(p){p.hidden=p.dataset.page!==name});
  document.querySelectorAll('.mainnav a[data-page]').forEach(function(a){
    if(a.dataset.page===name&&!(name==='book'&&S.view==='passes')&&!a.classList.contains('btn'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title=TITLES[name]+' | Zephyr Parks';
  var dock=$('#dock');dock.hidden=name!=='book';
  if(name==='book')render();
  var tp=$('#tab-passes');if(tp){if(name==='book'&&S.view==='passes')tp.setAttribute('aria-current','page');else tp.removeAttribute('aria-current')}
  var el=anchor&&document.getElementById(anchor);
  if(el)el.scrollIntoView();else window.scrollTo({top:0,behavior:'instant'});
}
document.addEventListener('click',function(e){
  var a=e.target.closest('a[href^="#/"]');
  if(a&&a.getAttribute('href')===location.hash){e.preventDefault();route()}
});
window.addEventListener('hashchange',route);
updateBadge();render();route();
})();
