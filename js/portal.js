/* Employee portal: leave requests + balances + team calendar + email notifications.
   Data lives in Firestore via AUTH.leave (js/auth.js); settings are in js/leave-config.js. */
(()=>{const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LC=window.LEAVE_CONFIG||{},YR=new Date().getFullYear();
const TYPES=['Vacation Leave','Sick Leave','Emergency Leave','Maternity / Paternity Leave','Bereavement Leave','Unpaid Leave','Other'];
const LBL={pending:'Pending',approved:'Approved',rejected:'Rejected'},MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const days=(s,e)=>Math.round((new Date(e)-new Date(s))/864e5)+1,pl=n=>n==1?'':'s';
const fd=d=>new Date(d+'T00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
const ft=t=>t&&t.toDate?t.toDate().toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}):'just now';
const iso=(y,m,d)=>y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
const toast=(m,e)=>window.RBtoast&&RBtoast(m,e),range=r=>r.start==r.end?fd(r.start):fd(r.start)+' – '+fd(r.end);
const link=location.origin+location.pathname.replace(/[^/]*$/,'')+'portal.html';
const mail=async(tpl,p)=>{if(!window.emailjs||!LC.emailService||!tpl)return;try{emailjs.init({publicKey:LC.emailKey});await emailjs.send(LC.emailService,tpl,{...p,portal_link:link})}catch(e){console.warn('Email not sent',e)}};
/* ---- printable leave form (approved or rejected requests) ---- */
const printHTML=h=>{let a=$('#printarea');if(!a){a=document.createElement('div');a.id='printarea';document.body.append(a)}a.innerHTML=h;
const im=$('img',a),run=()=>{const done=()=>{a.innerHTML='';removeEventListener('afterprint',done)};addEventListener('afterprint',done);print()};
if(im&&!im.complete){let f=0;const once=()=>{if(!f){f=1;run()}};im.onload=im.onerror=once;setTimeout(once,1200)}else setTimeout(run,50)};
/* ---- digital signature pad (also used by requisition.js) ---- */
const TKL={field:'On field',wfh:'WFH',office:'Office',sick:'Sick leave',vacation:'Vacation leave',absent:'Absent',nwnp:'No work no pay',weekend:'No work (weekend)'},TKA={field:'Field',wfh:'WFH',office:'Office',sick:'Sick',vacation:'Vac',absent:'Abs',nwnp:'NWNP',weekend:'Off'};   const TKC={field:'#2563eb',wfh:'#7c3aed',office:'#1f8b3a',sick:'#c2610c',vacation:'#0e8794',absent:'#c0392b',nwnp:'#6b7280',weekend:'#64748b'};   /* daily tracker statuses shown in the team calendar */
/* shrinks printed-form previews so the whole form fits a narrow screen */
window.RBfit=box=>{if(!box)return;$$('.pf',box).forEach(f=>{f.style.zoom='';const w=box.clientWidth;if(w&&w<560)f.style.zoom=(w/560).toFixed(3)})};
const SIG_OK=/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/;
window.RBsign=o=>{const m=document.createElement('div');m.className='mo open';
m.innerHTML=`<div class="md dlg sigd" style="grid-template-columns:1fr"><button class="x" type="button" aria-label="Close">×</button><div class="tx"><h3>${esc(o.title)}</h3><p class="mut">Draw your signature in the white box using your finger, stylus or mouse.</p><div class="sgbox" id="sgb"><canvas id="sgc"></canvas><span class="sgh">Sign here</span></div>${o.askName?'<label for="sgname" style="margin-top:12px">Your full name (printed under your signature)</label><input id="sgname" maxlength="80" placeholder="Full name" value="'+esc(o.name||'')+'">':''}<p class="sgn" id="sgn">${esc(o.name||'')}</p><div class="acts"><button type="button" class="cpy" id="sgx">Clear</button><button type="button" class="cpy" id="sgl">${esc(o.later||'Sign later')}</button><button type="button" class="btn" id="sgs">Save signature</button></div></div></div>`;
document.body.append(m);const cv=$('#sgc',m),box=$('#sgb',m),dpr=Math.max(1,window.devicePixelRatio||1),W=box.clientWidth||400,H=200;
cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+'px';const c=cv.getContext('2d');c.scale(dpr,dpr);c.lineWidth=2.6;c.lineCap=c.lineJoin='round';c.strokeStyle='#111';
let draw=false,last=null,bb=null;
const mark=p=>{bb=bb?{x0:Math.min(bb.x0,p.x),y0:Math.min(bb.y0,p.y),x1:Math.max(bb.x1,p.x),y1:Math.max(bb.y1,p.y)}:{x0:p.x,y0:p.y,x1:p.x,y1:p.y}};
const pos=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);draw=true;last=pos(e);c.beginPath();c.moveTo(last.x,last.y);c.lineTo(last.x+.1,last.y+.1);c.stroke();mark(last);box.classList.add('on')};
cv.onpointermove=e=>{if(!draw)return;const p=pos(e),mid={x:(last.x+p.x)/2,y:(last.y+p.y)/2};c.quadraticCurveTo(last.x,last.y,mid.x,mid.y);c.stroke();c.beginPath();c.moveTo(mid.x,mid.y);last=p;mark(p)};
cv.onpointerup=cv.onpointercancel=()=>{draw=false};
const onKey=e=>{if(e.key=='Escape')close()},close=()=>{m.remove();removeEventListener('keydown',onKey)};addEventListener('keydown',onKey);
m.onclick=e=>{if(e.target===m||e.target.classList.contains('x'))close()};$('#sgl',m).onclick=close;if(o.askName)$('#sgname',m).oninput=e=>{$('#sgn',m).textContent=e.target.value};
$('#sgx',m).onclick=()=>{c.clearRect(0,0,W,H);bb=null;box.classList.remove('on')};
$('#sgs',m).onclick=async e=>{if(!bb||(bb.x1-bb.x0<4&&bb.y1-bb.y0<4))return toast('Please draw your signature in the box first.',1);const nm=o.askName?$('#sgname',m).value.trim():o.name;if(o.askName&&!nm)return toast('Please enter your full name.',1);
const p8=8,x0=Math.max(0,bb.x0-p8),y0=Math.max(0,bb.y0-p8),x1=Math.min(W,bb.x1+p8),y1=Math.min(H,bb.y1+p8),sc=Math.min(1,480/(x1-x0)),o2=document.createElement('canvas');
o2.width=Math.max(1,Math.round((x1-x0)*sc));o2.height=Math.max(1,Math.round((y1-y0)*sc));o2.getContext('2d').drawImage(cv,x0*dpr,y0*dpr,(x1-x0)*dpr,(y1-y0)*dpr,0,0,o2.width,o2.height);
const png=o2.toDataURL('image/png'),b=e.target;b.disabled=true;b.textContent='Saving…';
try{await o.onSave(png,nm);close()}catch(err){toast('Couldn’t save the signature. Please try again.',1);b.disabled=false;b.textContent='Save signature'}}};
const askSign=(id,name)=>RBsign({title:'Sign your leave request',name,onSave:async png=>{await AUTH.leave.sign(id,png);toast('Signature added to your request.')}});
const leaveForm=r=>{const sg=SIG_OK.test(r.sig||'')?`<img class="sg" src="${r.sig}" alt="Signature">`:'',ds=SIG_OK.test(r.decidedSig||'')&&r.status!='pending'?`<img class="sg" src="${r.decidedSig}" alt="Signature">`:'',pe=r.status=='pending',ok=r.status=='approved',stamp=pe?'PENDING':ok?'APPROVED':'REJECTED',row=(l,v,t)=>`<tr><td class="kl">${l}</td><td${t?' class="tall"':''}>${v}</td></tr>`;
return `<section class="pf"><div class="pf-h"><img src="img/seal.png" alt=""><div class="pf-co">RELIABLE BRAND MEDICAL BUSINESS<br>(RBMB) OPC</div></div><div class="pf-t">LEAVE REQUEST FORM</div>
<div class="pf-r"><span>DATE FILED:</span><i>${ft(r.createdAt)}</i></div>
<table class="pf-k"><tbody>${row('EMPLOYEE',esc(r.name||''))}${row('EMAIL',esc(r.email||''))}${row('TYPE OF LEAVE',esc(r.type))}${row('PERIOD',esc(range(r)))}${row('NUMBER OF DAYS',r.days+' calendar day'+pl(r.days))}${row('REASON',esc(r.reason),1)}
${row('DECISION','<span class="pf-stamp'+(r.status=='rejected'?' no':pe?' pe':'')+'">'+stamp+'</span>')}${row('DECIDED BY',pe?'':esc(r.decidedName||r.decidedBy||''))}${row('DATE OF DECISION',pe?'':ft(r.decidedAt))}${row('REMARKS',pe?'':esc(r.adminNote||'—'),1)}</tbody></table>
<div class="pf-s"><div><span>EMPLOYEE’S SIGNATURE:</span><div class="sgw">${sg}</div><i>${esc(r.name||'')}</i></div><div><span>${pe?'APPROVED / REJECTED BY:':stamp+' BY:'}</span><div class="sgw">${ds}</div><i>${pe?'':esc(r.decidedName||r.decidedBy||'')}</i></div></div></section>`};
const printLeave=r=>printHTML(leaveForm(r));
/* "view in form mode": the request shown as the paper form, in a pop-up */
const viewForm=r=>{const m=document.createElement('div');m.className='mo open';
m.innerHTML=`<div class="md fv"><button class="x" type="button" aria-label="Close">×</button><div class="fvb">${leaveForm(r)}</div>${r.status!='pending'?'<div class="acts"><button class="btn dk" data-p>Print form</button></div>':''}</div>`;document.body.append(m);
RBfit($('.fvb',m));
m.onclick=e=>{if(e.target===m||e.target.classList.contains('x'))m.remove();else if(e.target.closest('[data-p]'))printLeave(r)};
const onKey=e=>{if(e.key=='Escape'){m.remove();removeEventListener('keydown',onKey)}};addEventListener('keydown',onKey)};
const go=async()=>{const root=$('#lv');if(!root)return;await AUTH.ready;if(!AUTH.user||!AUTH.configured)return;
const admin=AUTH.isAdmin,u=AUTH.user;if(admin)$('.ph2 .eyebrow').textContent+=AUTH.isSuper?' · Super admin':' · Admin';
const cfg=await AUTH.leave.config();let mineL=[],allL=[],ov={},USERS=[],CAL=[],TRK=[],sel='',cm=new Date(YR,new Date().getMonth(),1);const reqs={};
const allow=k=>cfg.own[k]!==undefined?cfg.own[k]:cfg.base[k],tracked=()=>Object.keys(cfg.base).filter(k=>typeof cfg.base[k]=='number');
const sum=(L,k,s)=>L.filter(r=>r.type==k&&r.status==s&&String(r.start)>=cfg.lo&&String(r.start)<cfg.hi).reduce((n,r)=>n+r.days,0);
root.innerHTML=`<div class="chips" id="ltabs" style="margin-bottom:28px"><button class="chip on" data-t="mine">Leave requests</button><button class="chip" data-t="cal">Team calendar</button>${admin?'<button class="chip" data-t="admin">Review requests <em id="pc" style="font-style:normal;opacity:.7"></em></button><button class="chip" data-t="bal">Balances</button>':''}${AUTH.isSuper?'<button class="chip" data-t="events">Events</button>':''}</div>
<div class="pn" id="pn-mine"><div class="bal" id="bal"></div><div class="lvg"><form class="form lvform" id="lf"><h3 style="grid-column:1/-1">Request leave</h3>
<div class="fl f"><input id="l-name" placeholder=" " required maxlength="80" value="${esc(AUTH.fullName())}"><label for="l-name">Full name</label></div>
<div class="fl f"><select id="l-type" required><option value="" hidden></option>${TYPES.map(t=>`<option>${t}</option>`).join('')}</select><label for="l-type">Type of leave</label></div>
<div class="fl"><input type="date" id="l-start" required><label for="l-start">From</label></div><div class="fl"><input type="date" id="l-end" required><label for="l-end">To</label></div>
<div class="dn f" id="l-days"></div>
<div class="fl f"><textarea id="l-reason" rows="3" placeholder=" " required minlength="5" maxlength="500"></textarea><label for="l-reason">Reason</label></div>
<button class="btn" type="submit">Submit request</button></form>
<div><h3 style="margin-bottom:16px">My requests</h3><div class="lst" id="mine"><p class="mut">Loading…</p></div></div></div></div>
<div class="pn" id="pn-cal" hidden><div class="cal" id="cal"></div></div>
${admin?`<div class="pn" id="pn-admin" hidden><div class="chips" id="afil" style="margin-bottom:22px"></div><div class="lst" id="alist"><p class="mut">Loading…</p></div></div>
<div class="pn" id="pn-bal" hidden><div id="abal"></div></div>`:''}${AUTH.isSuper?'<div class="pn" id="pn-events" hidden></div>':''}`;
$('#ltabs').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;$$('#ltabs .chip').forEach(x=>x.classList.toggle('on',x==b));$$('.pn').forEach(p=>p.hidden=p.id!='pn-'+b.dataset.t)};
if(AUTH.isSuper&&window.initEventsAdmin)initEventsAdmin($('#pn-events'));
if(cfg.ann)root.insertAdjacentHTML('afterbegin','<div class="ann">📢 '+esc(cfg.ann)+'</div>');
if(cfg.idleMin>0){let t;const out=async()=>{sessionStorage.setItem('rb_msg','You were signed out after '+cfg.idleMin+' minutes of inactivity.');await AUTH.signOut();location.replace('login.html')},rs=()=>{clearTimeout(t);t=setTimeout(out,cfg.idleMin*60000)};['mousemove','keydown','touchstart','click','scroll'].forEach(ev=>addEventListener(ev,rs,{passive:true}));rs()}
dispatchEvent(new CustomEvent('rb-portal',{detail:{admin}}));
/* ---- my balances ---- */
const drawBal=()=>{$('#bal').innerHTML=tracked().map(k=>{const a=allow(k),used=sum(mineL,k,'approved'),pen=sum(mineL,k,'pending'),rem=a-used;
return `<div class="bc ${rem<0?'neg':''}"><small>${esc(k)}</small><b>${rem}</b><span>of ${a} day${pl(a)} left this leave year</span><i><u style="width:${a?Math.min(100,used/a*100):100}%"></u></i>${pen?`<em>${pen} day${pl(pen)} pending</em>`:''}</div>`}).join('')};
/* ---- form ---- */
const st=$('#l-start'),en=$('#l-end'),dn=$('#l-days'),ty=$('#l-type');
const avail=t=>typeof allow(t)=='number'?allow(t)-sum(mineL,t,'approved')-sum(mineL,t,'pending'):null;
const upd=()=>{if(st.value)en.min=st.value;const ok=st.value&&en.value&&en.value>=st.value,d=ok?days(st.value,en.value):0,a=ty.value?avail(ty.value):null;
let m=ok?d+' calendar day'+pl(d):'';if(a!==null)m+=(m?' · ':'')+a+' day'+pl(Math.abs(a))+' available'+(ok&&d>a?' (this request is more than your balance)':'');dn.textContent=m;dn.classList.toggle('warn',ok&&a!==null&&d>a)};
st.onchange=en.onchange=ty.onchange=upd;
$('#lf').onsubmit=async ev=>{ev.preventDefault();const b=$('button',ev.target);if(en.value<st.value)return toast('The end date can’t be before the start date.',1);
const d=days(st.value,en.value),t=ty.value,a=avail(t);if(a!==null&&d>a&&!confirm('This is more than your remaining '+t+' balance ('+a+' day'+pl(Math.abs(a))+'). Submit anyway?'))return;
const rec={name:$('#l-name').value.trim(),type:t,start:st.value,end:en.value,days:d,reason:$('#l-reason').value.trim()};b.disabled=true;b.textContent='Submitting…';
try{const nid=await AUTH.leave.submit(rec);ev.target.reset();$('#l-name').value=AUTH.fullName();dn.textContent='';toast('Leave request submitted.');setTimeout(()=>askSign(nid,rec.name),300);$('#who').textContent='Welcome, '+AUTH.fullName();
cfg.adminEmails.forEach(to=>mail(LC.tplNew,{to_email:to,employee_name:rec.name,employee_email:u.email,leave_type:rec.type,start_date:fd(rec.start),end_date:fd(rec.end),days:rec.days,reason:rec.reason}))}
catch(err){toast(err.code=='permission-denied'?'Couldn’t submit. The database may not be set up yet. Please contact the administrator.':'Couldn’t submit. Please try again.',1)}
b.disabled=false;b.textContent='Submit request'};
/* ---- request cards ---- */
const fail=el=>()=>{el.innerHTML='<p class="mut">Couldn’t load requests. The database may not be set up yet. Please contact the administrator.</p>'};
const by=(a,b)=>((b.createdAt&&b.createdAt.seconds)||9e12)-((a.createdAt&&a.createdAt.seconds)||9e12);
const row=(r,adm)=>`<article class="lr" data-id="${r.id}"><div class="lt"><div><b>${adm?esc(r.name||r.email):esc(r.type)}</b><small>${adm?esc(r.email)+' · '+esc(r.type):'Submitted '+ft(r.createdAt)}</small></div><span class="st st-${r.status}">${LBL[r.status]||r.status}</span></div>
<p class="ld">${range(r)} · ${r.days} day${pl(r.days)}${r.sig?' · <em class="ed">signed</em>':''}</p><p class="lrs">${esc(r.reason)}</p>${adm?`<small class="mut">Submitted ${ft(r.createdAt)}</small>`:''}
${r.status!='pending'?`<p class="dec">${LBL[r.status]} by ${esc(r.decidedBy||'admin')} on ${ft(r.decidedAt)}${r.adminNote?' · “'+esc(r.adminNote)+'”':''}</p>`:''}
${adm?`<div class="ac" ${r.status!='pending'?'hidden':''}><input class="an" placeholder="Note to employee (optional)" maxlength="300"><button class="btn sm ok" data-a="approved">Approve</button><button class="btn sm no" data-a="rejected">Reject</button></div>${r.status!='pending'?'<button class="cpy" data-chg>Change decision</button>':''}`:(r.status=='pending'?(r.sig?'':'<button class="cpy hi" data-sign>Sign</button>')+'<button class="cpy" data-cancel>Cancel request</button>':'')}<button class="cpy" data-view>View as form</button>${r.status!='pending'?'<button class="cpy" data-print>Print form</button>':''}</article>`;
AUTH.leave.mine(L=>{mineL=L;L.forEach(r=>reqs[r.id]=r);$('#mine').innerHTML=L.length?L.slice().sort(by).map(r=>row(r,0)).join(''):'<p class="mut">You haven’t submitted any leave requests yet.</p>';drawBal();upd()},fail($('#mine')));
/* ---- team calendar (approved leave of everyone; admins also see pending as dashed) ---- */
const drawCal=()=>{const y=cm.getFullYear(),m=cm.getMonth(),first=new Date(y,m,1).getDay(),dim=new Date(y,m+1,0).getDate(),n=new Date(),today=iso(n.getFullYear(),n.getMonth(),n.getDate());
const evs=CAL.concat(TRK.filter(t=>t.status!='weekend').map(t=>({uid:t.uid,name:t.name,start:t.date,end:t.date,s:t.status})),admin?allL.filter(r=>r.status=='pending').map(r=>({uid:r.uid,name:r.name||r.email,start:r.start,end:r.end,p:1})):[]),on=d=>evs.filter(e=>e.start<=d&&d<=e.end);
let cells='';for(let i=0;i<first;i++)cells+='<div class="cd x"></div>';
for(let d=1;d<=dim;d++){const k=iso(y,m,d),L=on(k),w=new Date(y,m,d).getDay();cells+=`<div class="cd${k==today?' td':''}${w%6==0?' we':''}${sel==k?' sl':''}" data-d="${k}"><span class="dnum">${d}</span>${L.slice(0,3).map(e=>`<span class="ev${e.p?' pd':''}${e.s?' tk s-'+e.s:''}" title="${esc(e.name)}${e.s?' — '+esc(TKL[e.s]||''):''}">${esc(String(e.name).split(' ')[0])}${e.s?' · '+esc(TKA[e.s]||''):''}</span>`).join('')}${L.length>3?`<span class="mr">+${L.length-3} more</span>`:''}${L.length?`<span class="cnt">${L.length}</span>`:''}</div>`}
const names=L=>L.map(e=>esc(e.name)+(e.p?' (pending)':'')+(e.s?' — '+esc(TKL[e.s]||''):'')).join(', '),t0=on(today).filter(e=>!e.s),sl=sel?on(sel):[],tk0=Object.entries(TKL).map(([k,v])=>{const n=TRK.filter(t=>t.date==today&&t.status==k).length;return n?v+' '+n:''}).filter(Boolean).join(' · ');
$('#cal').innerHTML=`<div class="ch"><h3>${MON[m]} ${y}</h3><div class="chips"><button class="chip" data-nav="-1">← Prev</button><button class="chip" data-nav="0">Today</button><button class="chip" data-nav="1">Next →</button></div></div>
<p class="who"><b>Out today:</b> ${t0.length?names(t0):'<span class="mut">nobody</span>'}</p><p class="who"><b>Daily tracker today:</b> ${tk0||'<span class="mut">no entries yet</span>'}</p>
<div class="cg7">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>`<div class="wd">${x}</div>`).join('')}${cells}</div>
${sel?`<p class="who sd"><b>${fd(sel)}:</b> ${sl.length?names(sl):'<span class="mut">no entries</span>'} <button class="cpy" data-open style="margin-left:8px">Open details</button></p>`:''}
<p class="mut" style="font-size:13px;margin-top:12px">Shows approved leave${admin?' (dashed = pending)':''}. Only names and dates are shown, never the reason. Coloured tags are each person’s daily tracker status. Double-click a day (or tap it, then “Open details”) for the full table.</p>`};
$('#cal').onclick=e=>{if(e.target.closest('[data-open]')){openDay(sel);return}const nv=e.target.closest('[data-nav]'),dc=e.target.closest('.cd[data-d]');
if(nv){const v=+nv.dataset.nav;cm=v?new Date(cm.getFullYear(),cm.getMonth()+v,1):new Date(YR,new Date().getMonth(),1);subTrk();drawCal()}else if(dc){sel=sel==dc.dataset.d?'':dc.dataset.d;drawCal();const sd=$('.sd');if(sd&&innerWidth<700)sd.scrollIntoView({block:'nearest',behavior:'smooth'})}};
let DIRP={};AUTH.chat.directory(d=>{DIRP={};d.forEach(x=>DIRP[x.uid]=x)},()=>{});
/* double-click (or "Open details") on a day: a table of everyone's status, particular and remarks for that day */
const openDay=d=>{const rows={},put=(uid,name)=>rows[uid]=rows[uid]||{uid,name,leave:'',t:null};
CAL.filter(e=>e.start<=d&&d<=e.end).forEach(e=>{put(e.uid||e.name,e.name).leave='Approved leave'});
if(admin)allL.filter(r=>r.status=='pending'&&r.start<=d&&d<=r.end).forEach(r=>{const x=put(r.uid,r.name||r.email);if(!x.leave)x.leave='Leave request (pending)'});
TRK.filter(t=>t.date==d).forEach(t=>{put(t.uid,t.name).t=t});
const L=Object.values(rows).map(x=>{const q=DIRP[x.uid]||{};return{...x,name:q.name||x.name,dg:(x.t&&x.t.designation)||q.designation||''}}).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
const cnt={};L.forEach(x=>{if(x.t)cnt[x.t.status]=(cnt[x.t.status]||0)+1});const lv=L.filter(x=>x.leave).length,tm2=s=>{try{return new Date(s).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'})}catch(e){return ''}};
const bdg=(s,n)=>`<span class="tkb" style="--c:${TKC[s]||'#6b7280'}">${esc(TKL[s]||s)}${n?' · '+n:''}</span>`;
const m=document.createElement('div');m.className='mo open';
m.innerHTML=`<div class="md wide"><button class="x" type="button" aria-label="Close">×</button><h3>${esc(new Date(d+'T00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}))}</h3><p class="mut">${L.length} ${L.length==1?'person':'people'} with an entry${lv?' · '+lv+' on leave':''}</p><div class="dsum">${Object.entries(cnt).map(([k,n])=>bdg(k,n)).join('')}</div>
${L.length?`<div class="tw"><table class="tb"><thead><tr><th>Employee</th><th>Designation</th><th>Status</th><th>Particular</th><th>Remarks</th></tr></thead><tbody>${L.map(x=>`<tr><td data-l="Employee"><b>${esc(x.name)}</b></td><td data-l="Designation">${esc(x.dg||'—')}</td><td data-l="Status">${x.t?bdg(x.t.status):'<span class="mut">No tracker</span>'}${x.leave?` <span class="lvb">${esc(x.leave)}</span>`:''}</td><td data-l="Particular">${x.t?esc(x.t.particular):'<span class="mut">—</span>'}</td><td data-l="Remarks">${x.t&&(x.t.remarks||[]).length?`<ul class="tkm">${x.t.remarks.map(r=>`<li>${esc(r.t)} <small class="mut">${tm2(r.at)}</small></li>`).join('')}</ul>`:'<span class="mut">—</span>'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">No entries for this day.</p>'}</div>`;
document.body.append(m);const onKey=e=>{if(e.key=='Escape'){m.remove();removeEventListener('keydown',onKey)}};addEventListener('keydown',onKey);m.onclick=e=>{if(e.target===m||e.target.classList.contains('x'))m.remove()}};
$('#cal').ondblclick=e=>{const dc=e.target.closest('.cd[data-d]');if(dc){openDay(dc.dataset.d);sel=dc.dataset.d;drawCal()}};
let trkUn=null;const subTrk=()=>{if(trkUn)trkUn();const y=cm.getFullYear(),m=cm.getMonth();trkUn=AUTH.tracker.range(iso(y,m,1),iso(y,m,31),L=>{TRK=L;drawCal()},()=>{})};
AUTH.leave.calendar(L=>{CAL=L;drawCal()},()=>{$('#cal').innerHTML='<p class="mut">Couldn’t load the calendar. The database may not be set up yet.</p>'});subTrk();drawCal();
/* ---- admin: review + balances ---- */
if(admin){let F='pending';
const drawAdmin=()=>{const n=s=>allL.filter(r=>r.status==s).length;$('#pc').textContent=n('pending')?'('+n('pending')+')':'';$('#ltabs [data-t=admin]').classList.toggle('hot',n('pending')>0);
$('#afil').innerHTML=[['pending','Pending'],['approved','Approved'],['rejected','Rejected'],['all','All']].map(([k,l])=>`<button class="chip ${k==F?'on':''}" data-f="${k}">${l} <em style="font-style:normal;opacity:.6">${k=='all'?allL.length:n(k)}</em></button>`).join('');
const L=allL.filter(r=>F=='all'||r.status==F);$('#alist').innerHTML=L.length?L.map(r=>row(r,1)).join(''):'<p class="mut">No requests here.</p>'};
let PE={};const r2=n=>Math.round(n*100)/100,allowOf=(uid,k)=>ov[uid]&&ov[uid][k]!==undefined?ov[uid][k]:cfg.base[k];
const drawAbal=()=>{const T=tracked(),E={};USERS.forEach(u=>{E[u.uid]={uid:u.uid,name:u.name||'',email:u.email||''}});
allL.forEach(r=>{const x=E[r.uid]=E[r.uid]||{uid:r.uid,name:'',email:r.email};if(!x.seen){x.seen=1;x.name=r.name||x.name;x.email=r.email||x.email}});
const list=Object.values(E).map(x=>({...x,name:x.name||String(x.email||'').split('@')[0]||'Employee'})).sort((a,b)=>a.name.localeCompare(b.name));PE={};list.forEach(p=>PE[p.uid]=p);
const rows=list.map(p=>`<tr><td><b>${esc(p.name)}</b><br><small class="mut">${esc(p.email)}</small></td>${T.map(k=>{const a=allowOf(p.uid,k),mine=allL.filter(r=>r.uid==p.uid),used=sum(mine,k,'approved'),pen=sum(mine,k,'pending');return `<td data-l="${esc(k)}" class="${a-used<0?'neg':''}"><b>${r2(a-used)}</b> left<br><small class="mut">${used} of ${a} used${pen?' · '+pen+' pending':''}</small></td>`}).join('')}${AUTH.isSuper?`<td class="ta"><button class="cpy" data-adj="${p.uid}">Adjust</button><button class="cpy" data-hist="${p.uid}">History</button></td>`:''}</tr>`).join('');
const lyl='Mar '+cfg.LY+' – Feb '+(cfg.LY+1),rs=cfg.lo>cfg.LY+'-03-01'?' · manually reset on '+fd(cfg.lo):'';
$('#abal').innerHTML=`<div class="bhd"><div><h3 style="margin-bottom:4px">Leave balances</h3><p class="mut">Leave year ${lyl}${rs}. Balances reset automatically every March 1.</p></div>${AUTH.isSuper?'<button class="btn sm dg" data-reset>Reset all balances now</button>':''}</div><p class="mut" style="margin:6px 0 16px">Approved days used this leave year against each allowance. Everyone who has signed in is listed, even without requests.</p>${rows?`<div class="tw"><table class="tb"><thead><tr><th>Employee</th>${T.map(k=>`<th>${esc(k)}</th>`).join('')}${AUTH.isSuper?'<th></th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="mut">No employees yet. They appear here after their first sign-in.</p>'}`};
const dlgBase=h=>{const m=document.createElement('div');m.className='mo open';m.innerHTML=`<div class="md dlg" style="grid-template-columns:1fr"><button class="x" type="button" aria-label="Close">×</button><div class="tx">${h}</div></div>`;document.body.append(m);return m};
const adjDlg=p=>{const T=tracked();let mode='add';
const m=dlgBase(`<h3>Adjust leave balance</h3><p class="mut">${esc(p.name)} · ${esc(p.email)}</p><label for="aj-t">Leave type</label><select id="aj-t">${T.map(k=>`<option>${esc(k)}</option>`).join('')}</select>
<div class="chips" id="aj-m" style="margin:14px 0 4px"><button type="button" class="chip on" data-m="add">Add days</button><button type="button" class="chip" data-m="remove">Remove days</button></div>
<label for="aj-d">Number of days</label><input id="aj-d" type="number" min="0.5" step="0.5" inputmode="decimal" value="1"><label for="aj-n">Reason / note (optional)</label><input id="aj-n" maxlength="120" placeholder="e.g. carry-over, correction">
<div class="lqs" id="aj-p"></div><button class="btn" id="aj-s" type="button">Save adjustment</button>`);
const calc=()=>{const k=$('#aj-t',m).value,d=Math.abs(+$('#aj-d',m).value||0),a=allowOf(p.uid,k),used=sum(allL.filter(r=>r.uid==p.uid),k,'approved'),na=Math.max(0,r2(a+(mode=='add'?d:-d)));
$('#aj-p',m).innerHTML=`<div><span>Now</span><b>${r2(a-used)} left (${a} allowed, ${used} used)</b></div><div><span>After</span><b>${r2(na-used)} left (${na} allowed)</b></div>`;return{k,d,a,na}};
m.oninput=m.onchange=calc;m.onclick=e=>{const t=e.target;if(t===m||t.classList.contains('x'))return m.remove();const c=t.closest('[data-m]');if(c){mode=c.dataset.m;$$('#aj-m .chip',m).forEach(x=>x.classList.toggle('on',x==c));calc()}};
$('#aj-s',m).onclick=async e=>{const {k,d,a,na}=calc();if(!d)return toast('Enter the number of days.',1);const b=e.target;b.disabled=true;b.textContent='Saving…';
try{await AUTH.leave.adjust(p.uid,k,na,r2(na-a),$('#aj-n',m).value.trim(),p.name);toast('Balance updated.');m.remove()}catch(err){toast('Couldn’t save. Please try again.',1);b.disabled=false;b.textContent='Save adjustment'}};calc()};
const histDlg=async p=>{const m=dlgBase(`<h3>Balance history</h3><p class="mut">${esc(p.name)}</p><div id="hl"><p class="mut">Loading…</p></div>`);let L=[];
try{L=await AUTH.leave.log(p.uid);$('#hl',m).innerHTML=L.length?L.map(x=>`<div class="hr"><b>${x.delta>0?'+':''}${x.delta} day${Math.abs(x.delta)==1?'':'s'} · ${esc(x.type)}</b><span>${ft(x.at)} · now ${x.allowance} allowed · by ${esc(x.byName||x.by)}${x.note?' · “'+esc(x.note)+'”':''}</span></div>`).join(''):'<p class="mut">No adjustments yet.</p>'}catch(e){$('#hl',m).innerHTML='<p class="mut">Couldn’t load the history.</p>'}
m.onclick=e=>{if(e.target===m||e.target.classList.contains('x'))m.remove()}};
$('#abal').onclick=async e=>{const t=e.target.closest('[data-adj],[data-hist],[data-reset]');if(!t)return;if(t.dataset.adj)return adjDlg(PE[t.dataset.adj]);if(t.dataset.hist)return histDlg(PE[t.dataset.hist]);
if(confirm('Reset ALL employees’ leave balances now?\n\nUsed days restart from today and any added or removed days are cleared. Leave request history is kept.')){t.disabled=true;
try{await AUTH.leave.resetAll();const n=new Date();cfg.lo=iso(n.getFullYear(),n.getMonth(),n.getDate());ov={};drawAbal();drawBal();toast('All leave balances were reset.')}catch(err){toast('Couldn’t reset. Please try again.',1);t.disabled=false}}};
AUTH.leave.all(L=>{allL=L;L.forEach(r=>reqs[r.id]=r);drawAdmin();drawAbal();drawCal()},fail($('#alist')));
AUTH.leave.overrides(m=>{ov={};Object.entries(m).forEach(([k,d])=>{if(d.ly==cfg.LY)ov[k]=d});drawAbal()},()=>{});AUTH.leave.users(u=>{USERS=u;drawAbal()},()=>{});
$('#afil').onclick=e=>{const b=e.target.closest('[data-f]');if(b){F=b.dataset.f;drawAdmin()}}}
/* ---- card actions ---- */
root.onclick=async e=>{const t=e.target,c=t.closest('.lr');if(!c)return;const id=c.dataset.id,r=reqs[id];
try{if(t.dataset.a){const st=t.dataset.a,note=$('.an',c).value.trim();
const done=async who=>{await AUTH.leave.decide(r,st,note,who);toast('Request '+st+'.');mail(LC.tplDecision,{to_email:r.email,employee_name:r.name||'',status:st,leave_type:r.type,start_date:fd(r.start),end_date:fd(r.end),days:r.days,admin_note:note||'—',decided_by:who.name})};
if(st=='approved')RBsign({title:'Sign to approve this leave request',name:AUTH.fullName(),askName:true,later:'Cancel',onSave:async(png,name)=>{await AUTH.setName(name);await done({name,sig:png})}});
else{t.disabled=true;await done({name:AUTH.name,sig:''})}}
else if(t.dataset.sign!==undefined){askSign(id,r.name)}
else if(t.dataset.view!==undefined){viewForm(r)}
else if(t.dataset.print!==undefined){printLeave(r)}
else if(t.dataset.chg!==undefined){$('.ac',c).hidden=false;t.remove()}
else if(t.dataset.cancel!==undefined&&confirm('Cancel this leave request?')){await AUTH.leave.cancel(id);toast('Request cancelled.')}}
catch(err){toast('That didn’t work. Please try again.',1)}};
};
/* time and date beside the Sign out button */
{const out=document.getElementById('out');if(out){const w=document.createElement('div');w.className='ph2r';const k=document.createElement('div');k.className='clk';k.innerHTML='<span class="ct"></span><span class="cdv"></span><span class="cdw"></span>';out.before(w);w.append(k,out);
const tick=()=>{const n=new Date();k.querySelector('.ct').innerHTML=n.toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'}).replace(/\s?([ap]m)/i,(x,a)=>'<small>'+a.toUpperCase()+'</small>')+'<i class="cs">'+String(n.getSeconds()).padStart(2,'0')+'</i>';
k.querySelector('.cdw').innerHTML='<b>'+n.toLocaleDateString('en-PH',{weekday:'long'})+'</b><span>'+n.toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'})+'</span>'};tick();setInterval(tick,1000)}}
window.AUTH?go():addEventListener('rb-auth',go);
})();
