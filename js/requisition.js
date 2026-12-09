/* REQUISITION & LIQUIDATION (portal tabs). Employees file requisition slips (reimbursement, cash advance, other),
   admins approve, employees liquidate (report actual spending, return excess / claim refund), admins confirm.
   Printable slips follow the company's paper forms. Data: Firestore "requisitions" via AUTH.rq (js/auth.js). */
(()=>{const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const money=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2}),r2=n=>Math.round((+n||0)*100)/100,pl=n=>n==1?'':'s';
const LD=d=>new Date(d+'T00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),SD=d=>new Date(d+'T00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const iso=n=>n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0'),today=()=>iso(new Date());
const tdate=t=>t&&t.toDate?iso(t.toDate()):today();
const toast=(m,e)=>window.RBtoast&&RBtoast(m,e),LBL={pending:'Pending',approved:'Approved',rejected:'Rejected'};
const typeName=r=>r.type=='Other'?(r.typeOther||'Other'):r.type;
const SIG_OK=/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/,sg=p=>SIG_OK.test(p||'')?`<img class="sg" src="${p}" alt="Signature">`:'';
/* ---------- printable slips ---------- */
const hdr=(title,noLbl,no,r,date)=>`<div class="pf-h"><img src="img/seal.png" alt=""><div class="pf-co">RELIABLE BRAND MEDICAL BUSINESS<br>(RBMB) OPC</div></div><div class="pf-t">${title}</div>
<div class="pf-r"><span>${noLbl}</span><i>${esc(no||'')}</i></div><div class="pf-m"><div><div><span>REQUESTED BY:</span> <b>${esc(r.name||'').toUpperCase()}</b></div><div><span>DEPARTMENT:</span> <b>${esc(r.dept||'').toUpperCase()}</b></div></div><div class="pf-d"><span>DATE:</span> <b>${LD(date)}</b></div></div>`;
const fill=(rows,n,cols)=>rows+Array.from({length:Math.max(0,n)},()=>`<tr class="bl">${'<td></td>'.repeat(cols)}</tr>`).join('');
const dline=l=>`<span class="dt">${SD(l.d)}</span> ${esc(l.t)}`;
const rqForm=r=>`<section class="pf">${hdr('REQUISITION SLIP','RQST NO.:',r.no,r,r.date)}<table><thead><tr><th>PARTICULARS</th><th class="w">AMOUNT REQUESTED</th></tr></thead><tbody>
${fill(`<tr><td class="ty">${esc(typeName(r)).toUpperCase()}</td><td></td></tr>`+r.lines.map(l=>`<tr><td>${dline(l)}</td><td class="am">${money(l.a)}</td></tr>`).join(''),5-r.lines.length,2)}
<tr><td class="kl">PAYEE: <b>${esc(r.payee||r.name)}</b></td><td></td></tr><tr><td class="kl">BANK/ACCOUNT NO.: <b>${esc(r.account||'')}</b></td><td></td></tr>
<tr class="tt"><td class="kl">TOTAL AMOUNT:</td><td class="am"><span>PHP</span> ${money(r.total)}</td></tr><tr><td class="kl">AMOUNT RECEIVED:</td><td class="am"><span>PHP</span>${r.receivedName?' '+money(r.total):''}</td></tr></tbody></table>
<div class="pf-s"><div><span>APPROVED BY:</span><div class="sgw">${r.status=='approved'?sg(r.decidedSig):''}</div><i>${r.status=='approved'?esc(r.decidedName||''):''}</i></div><div><span>RECEIVED BY:</span><div class="sgw">${r.receivedName?sg(r.receivedSig):''}</div><i>${esc(r.receivedName||'')}</i></div></div></section>`;
const lqForm=r=>{const q=r.liq,L=q?q.lines:r.lines.map(l=>({...l,x:null})),b=q?q.balance:null;
return `<section class="pf">${hdr('LIQUIDATION REPORT','LQN NO.:',q&&q.no,r,tdate(q&&q.submittedAt))}<table><thead><tr><th>PARTICULARS</th><th class="w">ACTUAL AMOUNT INCURRED</th><th class="w">AMOUNT REQUESTED</th></tr></thead><tbody>
${fill(`<tr><td class="ty">${esc(typeName(r)).toUpperCase()}</td><td></td><td></td></tr>`+L.map(l=>`<tr><td>${dline(l)}</td><td class="am">${l.x==null?'':money(l.x)}</td><td class="am">${l.a?money(l.a):''}</td></tr>`).join(''),5-L.length,3)}
<tr class="tt"><td class="kl">TOTAL AMOUNT:</td><td class="am">${q?money(q.actual):''}</td><td class="am"><span>PHP</span> ${money(r.total)}</td></tr>
<tr><td class="kl">LESS: TOTAL EXPENSES</td><td></td><td class="am"><span>PHP</span> ${q?money(q.actual):''}</td></tr>
<tr><td class="kl">${b==null?'FOR RETURN / FOR REFUND':b<0?'FOR REFUND (company owes employee)':'FOR RETURN'}</td><td></td><td class="am">${b==null?'':money(Math.abs(b))}</td></tr></tbody></table>
<div class="pf-s"><div><span>LIQUIDATED BY:</span><div class="sgw">${q?sg(q.sig):''}</div><i>${esc(r.name||'')}</i></div><div><span>APPROVED BY:</span><div class="sgw">${q&&q.status=='liquidated'?sg(q.doneSig):''}</div><i>${q&&q.status=='liquidated'?esc(q.doneName||''):''}</i></div></div></section>`};
const printHTML=h=>{let a=$('#printarea');if(!a){a=document.createElement('div');a.id='printarea';document.body.append(a)}a.innerHTML=h;
const im=$('img',a),go=()=>{const done=()=>{a.innerHTML='';removeEventListener('afterprint',done)};addEventListener('afterprint',done);print()};
if(im&&!im.complete){let f=0;const once=()=>{if(!f){f=1;go()}};im.onload=im.onerror=once;setTimeout(once,1200)}else setTimeout(go,50)};
const doPrint=(r,w)=>printHTML(w=='rq'?rqForm(r):w=='lq'?lqForm(r):rqForm(r)+lqForm(r));
/* "view in form mode": the slip (and liquidation report, once approved) shown as the paper form, in a pop-up */
/* confirming a liquidation: the admin signs first (name printed under the signature) */
const confirmLiq=(r,after)=>RBsign({title:'Sign to confirm this liquidation',name:AUTH.user.displayName||'',askName:true,later:'Cancel',onSave:async(png,name)=>{await AUTH.setName(name);await AUTH.rq.confirm(r.id,{name,sig:png});toast('Liquidation confirmed.');if(after)after(name,png)}});
/* receiving: the employee signs to confirm they received the approved amount (name printed = the employee's name) */
const receive=r=>RBsign({title:'Sign to confirm you received this requisition',name:r.name||'',later:'Cancel',onSave:async png=>{await AUTH.rq.receive(r.id,{name:r.name,sig:png});toast('Marked as received.')}});
const viewForm=r=>{let w='rq';const ap=r.status=='approved',m=document.createElement('div');m.className='mo open';
m.innerHTML=`<div class="md fv"><button class="x" type="button" aria-label="Close">×</button>${ap?'<div class="fvt chips"><button class="chip on" data-w="rq">Requisition slip</button><button class="chip" data-w="lq">Liquidation report</button></div>':''}<div class="fvb" id="fvb"></div><div class="acts"><button class="btn dk" data-p="one">Print this form</button>${ap?'<button class="btn" data-p="both">Print both</button>':''}${AUTH.isAdmin&&r.liq&&r.liq.status=='submitted'?'<button class="btn ok" data-cf>Confirm liquidation</button>':''}</div></div>`;document.body.append(m);
const paint=()=>{$('#fvb',m).innerHTML=w=='rq'?rqForm(r):lqForm(r);window.RBfit&&RBfit($('#fvb',m));$$('.fvt .chip',m).forEach(c=>c.classList.toggle('on',c.dataset.w==w))};paint();
m.onclick=e=>{const t=e.target;if(t===m||t.classList.contains('x'))return m.remove();if(t.closest('[data-cf]')){confirmLiq(r,(name,png)=>{r.liq={...r.liq,status:'liquidated',doneName:name,doneSig:png};const cf=$('[data-cf]',m);if(cf)cf.remove();w='lq';paint()});return}const c=t.closest('[data-w]');if(c){w=c.dataset.w;paint()}const p=t.closest('[data-p]');if(p)doPrint(r,p.dataset.p=='both'?'both':w)};
const onKey=e=>{if(e.key=='Escape'){m.remove();removeEventListener('keydown',onKey)}};addEventListener('keydown',onKey)};
/* ---------- portal tabs ---------- */
addEventListener('rb-portal',async ev=>{const admin=ev.detail.admin,tabs=$('#ltabs'),root=$('#lv');if(!tabs||!root||$('#pn-rq'))return;const u=AUTH.user,map={};let MINE=[],ALLR=[],editing=null;
tabs.insertAdjacentHTML('beforeend','<button class="chip" data-t="rq">Requisitions</button>'+(admin?'<button class="chip" data-t="rqa">Review requisitions <em id="rqc" style="font-style:normal;opacity:.7"></em></button><button class="chip" data-t="rqr">Reports</button>':''));
/* tab order: leave requests, team calendar, balances, requisitions, review requests, review requisitions, reports, events */
['mine','cal','bal','rq','admin','rqa','rqr','events'].forEach(k=>{const b=$('#ltabs [data-t='+k+']');if(b)tabs.append(b)});
const LN=(d,t,a)=>`<div class="ln"><input type="date" class="d1" value="${d||today()}" required aria-label="Date"><input class="t1" placeholder="Description (e.g. Dinner meeting with doctors)" maxlength="120" value="${esc(t||'')}" required aria-label="Description"><input class="a1" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="0.00" value="${a||''}" required aria-label="Amount"><button type="button" class="rm" aria-label="Remove line">×</button></div>`;
root.insertAdjacentHTML('beforeend',`<div class="pn" id="pn-rq" hidden><div class="lvg"><form class="form lvform" id="rqf"><h3 style="grid-column:1/-1" id="rqh">New requisition</h3><div class="eb" id="rqeb" hidden><span id="rqet"></span><button type="button" class="cpy" id="rqec">Cancel edit</button></div>
<div class="fl f"><input id="q-name" placeholder=" " required maxlength="80" value="${esc(u.displayName||'')}"><label for="q-name">Requested by (full name)</label></div>
<div class="fl"><input id="q-dept" placeholder=" " required maxlength="60" value="${esc(localStorage.getItem('rb_dept')||'')}"><label for="q-dept">Department</label></div>
<div class="fl"><input type="date" id="q-date" required value="${today()}"><label for="q-date">Date</label></div>
<div class="fl f"><select id="q-type" required><option value="" hidden></option><option>Reimbursement</option><option>Cash advance</option><option>Other</option></select><label for="q-type">Type of request</label></div>
<div class="fl f" id="q-oth" hidden><input id="q-other" placeholder=" " maxlength="60"><label for="q-other">Please specify</label></div>
<div class="f" style="grid-column:1/-1"><b style="display:block;margin-bottom:8px">Particulars</b><div id="rql">${LN()}</div><button type="button" class="cpy" id="rqadd">+ Add line</button><div class="rtot"><span>Total</span><span id="rqt">₱0.00</span></div></div>
<div class="fl f"><input id="q-payee" placeholder=" " maxlength="80"><label for="q-payee">Payee (leave blank if same as you)</label></div>
<div class="fl f"><input id="q-acct" placeholder=" " maxlength="60" autocomplete="off"><label for="q-acct">Bank / account no. (optional)</label></div>
<button class="btn" type="submit">Submit requisition</button></form>
<div><h3 style="margin-bottom:16px">My requisitions</h3><div class="rxb" id="rqx"></div><div class="lst" id="rqmine"><p class="mut">Loading…</p></div></div></div></div>
${admin?`<div class="pn" id="pn-rqa" hidden><div class="chips" id="rqfil" style="margin-bottom:22px"></div><div class="lst" id="rqall"><p class="mut">Loading…</p></div></div><div class="pn" id="pn-rqr" hidden><div id="rqrep"></div></div>`:''}`);
/* form */
const lines=()=>$$('#rql .ln').map(n=>({d:$('.d1',n).value,t:$('.t1',n).value.trim(),a:r2($('.a1',n).value)})),tot=()=>r2(lines().reduce((s,l)=>s+l.a,0));
const upd=()=>$('#rqt').textContent=money(tot());
$('#rqadd').onclick=()=>{$('#rql').insertAdjacentHTML('beforeend',LN());$('#rql .ln:last-child .t1').focus()};
$('#rql').oninput=upd;$('#rql').onclick=e=>{if(e.target.classList.contains('rm')&&$$('#rql .ln').length>1){e.target.closest('.ln').remove();upd()}};
$('#q-type').onchange=e=>{$('#q-oth').hidden=e.target.value!='Other';$('#q-other').required=e.target.value=='Other'};
const resetForm=()=>{editing=null;$('#rqf').reset();$('#q-name').value=AUTH.user.displayName||'';$('#q-dept').value=localStorage.getItem('rb_dept')||'';$('#q-date').value=today();$('#q-oth').hidden=true;$('#rql').innerHTML=LN();upd();$('#rqh').textContent='New requisition';$('#rqeb').hidden=true;$('#rqf button[type=submit]').textContent='Submit requisition'};
const startEdit=r=>{editing=r.id;$('#q-name').value=r.name||'';$('#q-dept').value=r.dept||'';$('#q-date').value=r.date;$('#q-type').value=r.type;$('#q-oth').hidden=r.type!='Other';$('#q-other').value=r.typeOther||'';$('#q-other').required=r.type=='Other';
$('#rql').innerHTML=r.lines.map(l=>LN(l.d,l.t,l.a)).join('');upd();$('#q-payee').value=r.payee&&r.payee!=r.name?r.payee:'';$('#q-acct').value=r.account||'';
$('#rqh').textContent='Edit requisition';$('#rqet').textContent='Editing '+r.no+'. Your changes replace this slip while it is still pending.';$('#rqeb').hidden=false;$('#rqf button[type=submit]').textContent='Save changes';
$('#ltabs [data-t=rq]').click();$('#rqf').scrollIntoView({behavior:'smooth',block:'start'})};
$('#rqec').onclick=resetForm;
$('#rqf').onsubmit=async e=>{e.preventDefault();const b=$('button[type=submit]',e.target),L=lines(),ed=editing;if(!L.every(l=>l.d&&l.t&&l.a>0))return toast('Each line needs a date, description and an amount above zero.',1);
const name=$('#q-name').value.trim(),d={name,dept:$('#q-dept').value.trim(),date:$('#q-date').value,type:$('#q-type').value,typeOther:$('#q-other').value.trim(),lines:L,total:tot(),payee:$('#q-payee').value.trim()||name,account:$('#q-acct').value.trim()};
b.disabled=true;b.textContent=ed?'Saving…':'Submitting…';
try{if(ed)await AUTH.rq.edit(ed,d);else await AUTH.rq.create(d);localStorage.setItem('rb_dept',d.dept);resetForm();if(AUTH.user.displayName)$('#who').textContent='Welcome, '+AUTH.user.displayName;toast(ed?'Changes saved.':'Requisition submitted.')}
catch(err){toast(err.code=='permission-denied'?(ed?'This requisition was already reviewed, so it can no longer be edited.':'Couldn’t submit. The database rules may need updating. Please contact the administrator.'):'Couldn’t save. Please try again.',1)}
b.disabled=false;b.textContent=editing?'Save changes':'Submit requisition'};
/* cards */
const liqLine=r=>{const q=r.liq;return q?`<p class="dec">Liquidation ${q.status=='liquidated'?'confirmed ✓':'submitted, waiting for confirmation'}${q.editedAt?' (edited)':''} · spent ${money(q.actual)} · ${q.balance>0?'return '+money(q.balance):q.balance<0?'refund due to employee '+money(-q.balance):'nothing to return'}</p>`:(r.status=='approved'?'<p class="dec">Liquidation: not yet submitted</p>':'')};
const card=(r,adm)=>{const q=r.liq;return `<article class="rc" data-id="${r.id}"><div class="lt"><div><b>${esc(r.no||'…')} · ${esc(typeName(r))}</b><small>${adm?esc(r.name)+' · '+esc(r.dept)+' · ':''}${LD(r.date)}</small></div><span class="st st-${r.status}">${LBL[r.status]}</span></div>
<p class="ld">${money(r.total)} · ${r.lines.length} item${pl(r.lines.length)}${r.editedAt?' · <em class="ed">edited</em>':''}</p><details><summary>View items</summary><div class="ri">${r.lines.map(l=>`<div><span>${SD(l.d)} · ${esc(l.t)}</span><b>${money(l.a)}</b></div>`).join('')}${r.account&&adm?`<div><span>Payee / account</span><b>${esc(r.payee)} · ${esc(r.account)}</b></div>`:''}</div></details>
${liqLine(r)}${r.status!='pending'?`<p class="dec">${LBL[r.status]} by ${esc(r.decidedName||r.decidedBy||'admin')}${r.adminNote?' · “'+esc(r.adminNote)+'”':''}</p>`:''}
${adm&&r.status=='pending'?'<div class="ac"><input class="an" placeholder="Note (optional)" maxlength="300"><button class="btn sm ok" data-act="approved">Approve</button><button class="btn sm no" data-act="rejected">Reject</button></div>':''}
${adm&&q&&q.status=='submitted'?'<button class="btn sm ok" data-act="confirm" style="margin-top:12px">Confirm liquidation</button>':''}
${r.receivedName?'<p class="dec">Received by '+esc(r.receivedName)+' ✓</p>':''}<div class="ra"><button class="cpy" data-act="view">View as form</button><button class="cpy" data-act="p-rq">Print requisition</button>${r.status=='approved'?'<button class="cpy" data-act="p-lq">Print liquidation form</button><button class="cpy" data-act="p-both">Print both</button>':''}${!adm&&r.status=='approved'&&!r.receivedName?'<button class="cpy hi" data-act="receive">Receive</button>':''}${!adm&&r.status=='approved'&&!q?'<button class="cpy hi" data-act="liq">Liquidate</button>':''}${!adm&&q&&q.status=='submitted'?'<button class="cpy" data-act="editliq">Edit liquidation</button>':''}${!adm&&r.status=='pending'?'<button class="cpy" data-act="edit">Edit</button><button class="cpy" data-act="cancel">Cancel</button>':''}</div></article>`};
const fail=el=>()=>{el.innerHTML='<p class="mut">Couldn’t load. The database rules may need updating. Please contact the administrator.</p>'};
AUTH.rq.mine(L=>{MINE=L;L.forEach(r=>map[r.id]=r);$('#rqmine').innerHTML=L.length?L.slice().sort((a,b)=>((b.createdAt&&b.createdAt.seconds)||9e12)-((a.createdAt&&a.createdAt.seconds)||9e12)).map(r=>card(r,0)).join(''):'<p class="mut">You haven’t filed any requisitions yet.</p>'},fail($('#rqmine')));
/* ---------- monthly report (on-screen summary, CSV export, print) ---------- */
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const stats=L=>{const s={n:L.length,req:0,appr:0,pend:0,rej:0,exp:0,ret:0,ref:0,nl:0,al:0};L.forEach(r=>{s.req+=r.total;if(r.status=='approved'){s.appr+=r.total;if(!r.liq){s.nl++;s.al+=r.total}}else if(r.status=='pending')s.pend+=r.total;else s.rej+=r.total;if(r.liq){s.exp+=r.liq.actual;if(r.liq.balance>0)s.ret+=r.liq.balance;else s.ref-=r.liq.balance}});return s};
const csvCell=v=>{if(typeof v=='number')return v.toFixed(2);let t=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(t))t="'"+t;return /[",\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
const dl=(name,rows)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
const sumRows=L=>{const s=stats(L);return [['Requisition No.','Date','Requested by','Email','Department','Type','Payee','Particulars','Total requested (PHP)','Status','Decided by','Liquidation No.','Liquidation status','Actual expenses (PHP)','For return (PHP)','For refund (PHP)']].concat(L.map(r=>{const q=r.liq;return [r.no,r.date,r.name,r.email,r.dept,typeName(r),r.payee,r.lines.map(l=>SD(l.d)+': '+l.t+' ('+l.a.toFixed(2)+')').join('; '),r.total,LBL[r.status],r.decidedName||'',q?q.no:'',q?(q.status=='liquidated'?'Confirmed':'Submitted'):(r.status=='approved'?'Not yet liquidated':''),q?q.actual:'',q&&q.balance>0?q.balance:'',q&&q.balance<0?-q.balance:'']}),[['TOTAL','','','','','','','',s.req,'','','','',s.exp,s.ret,s.ref]])};
const itemRows=L=>{const o=[['Requisition No.','Slip date','Line date','Requested by','Department','Type','Description','Amount requested (PHP)','Actual spent (PHP)','Status']];L.forEach(r=>{const q=r.liq;r.lines.forEach((l,i)=>o.push([r.no,r.date,l.d,r.name,r.dept,typeName(r),l.t,l.a,q&&q.lines[i]?q.lines[i].x:'',LBL[r.status]]));if(q)q.lines.slice(r.lines.length).forEach(l=>o.push([r.no,r.date,l.d,r.name,r.dept,typeName(r),l.t+' (extra expense)',0,l.x,LBL[r.status]]))});return o};
const repForm=(L,label)=>{const s=stats(L);return `<section class="pf pr"><div class="pf-h"><img src="img/seal.png" alt=""><div class="pf-co">RELIABLE BRAND MEDICAL BUSINESS<br>(RBMB) OPC</div></div><div class="pf-t">MONTHLY REQUISITION &amp; LIQUIDATION REPORT</div><p class="pr-p">${label} · generated ${LD(today())}</p>
<table><thead><tr><th>RQ No.</th><th>Date</th><th>Requested by</th><th>Type</th><th>Requested</th><th>Status</th><th>Expenses</th><th>Return / (Refund)</th></tr></thead><tbody>${L.map(r=>`<tr><td>${esc(r.no)}</td><td>${SD(r.date)}</td><td>${esc(r.name)}</td><td>${esc(typeName(r))}</td><td class="am">${money(r.total)}</td><td>${LBL[r.status]}${r.liq?' / '+(r.liq.status=='liquidated'?'Liquidated':'Liq. submitted'):''}</td><td class="am">${r.liq?money(r.liq.actual):''}</td><td class="am">${r.liq?(r.liq.balance<0?'('+money(-r.liq.balance)+')':money(r.liq.balance)):''}</td></tr>`).join('')}
<tr class="tt"><td colspan="4">TOTAL (${s.n})</td><td class="am">${money(s.req)}</td><td></td><td class="am">${money(s.exp)}</td><td class="am">${money(s.ret-s.ref)}</td></tr></tbody></table>
<p class="pr-p">Approved ${money(s.appr)} · Pending ${money(s.pend)} · Rejected ${money(s.rej)} · Awaiting liquidation ${s.nl} (${money(s.al)}) · For return ${money(s.ret)} · For refund ${money(s.ref)}</p></section>`};
const summary=(L,s)=>{const by={};L.forEach(r=>{const x=by[r.uid]=by[r.uid]||{name:r.name,n:0,req:0,appr:0,exp:0,ret:0,ref:0};x.n++;x.req+=r.total;if(r.status=='approved')x.appr+=r.total;if(r.liq){x.exp+=r.liq.actual;if(r.liq.balance>0)x.ret+=r.liq.balance;else x.ref-=r.liq.balance}});
const c=(t,v,sub)=>`<div class="bc sm"><small>${t}</small><b>${v}</b><span>${sub||'&nbsp;'}</span></div>`,rows=Object.values(by).sort((a,b)=>b.req-a.req).map(x=>`<tr><td><b>${esc(x.name)}</b></td><td data-l="Filed">${x.n}</td><td data-l="Requested">${money(x.req)}</td><td data-l="Approved">${money(x.appr)}</td><td data-l="Expenses">${money(x.exp)}</td><td data-l="For return">${money(x.ret)}</td><td data-l="For refund">${money(x.ref)}</td></tr>`).join('');
return `<div class="bal">${c('Requisitions filed',s.n,money(s.req)+' requested')}${c('Approved',money(s.appr))}${c('Pending',money(s.pend))}${c('Rejected',money(s.rej))}${c('Awaiting liquidation',s.nl,money(s.al))}${c('Total expenses',money(s.exp),'from liquidations')}${c('For return',money(s.ret),'excess to give back')}${c('For refund',money(s.ref),'company owes employees')}</div>
${rows?`<h3 style="margin:8px 0 12px">By employee</h3><div class="tw"><table class="tb"><thead><tr><th>Employee</th><th>Filed</th><th>Requested</th><th>Approved</th><th>Expenses</th><th>For return</th><th>For refund</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="mut">No requisitions in this month.</p>'}`};
const mountReport=(el,getL,full)=>{const now=new Date();let M=now.getMonth(),Y=now.getFullYear();const cur=()=>getL().filter(r=>String(r.date).slice(0,7)==Y+'-'+String(M+1).padStart(2,'0')).sort((a,b)=>a.date<b.date?-1:1);
const draw=()=>{const L=cur(),ys=[...new Set(getL().map(r=>+String(r.date).slice(0,4)).concat(now.getFullYear(),Y))].sort((a,b)=>b-a);
el.innerHTML=`<div class="rbar"><select class="rsm" aria-label="Month">${MON.map((n,i)=>`<option value="${i}" ${i==M?'selected':''}>${n}</option>`).join('')}</select><select class="rsy" aria-label="Year">${ys.map(y=>`<option ${y==Y?'selected':''}>${y}</option>`).join('')}</select><button class="cpy hi" data-x="sum">${full?'Download CSV':'Export month (CSV)'}</button>${full?'<button class="cpy" data-x="item">Itemized CSV</button><button class="cpy" data-x="print">Print report</button>':''}</div>${full?summary(L,stats(L)):''}`};
el.onchange=e=>{if(e.target.classList.contains('rsm'))M=+e.target.value;if(e.target.classList.contains('rsy'))Y=+e.target.value;draw()};
el.onclick=e=>{const b=e.target.closest('[data-x]');if(!b)return;const L=cur(),label=MON[M]+' '+Y,tag=Y+'-'+String(M+1).padStart(2,'0');if(!L.length)return toast('No requisitions in '+label+'.',1);
if(b.dataset.x=='sum')dl('RBMB-requisitions-'+tag+'.csv',sumRows(L));else if(b.dataset.x=='item')dl('RBMB-requisitions-itemized-'+tag+'.csv',itemRows(L));else printHTML(repForm(L,label))};
draw();return{refresh:draw}};
mountReport($('#rqx'),()=>MINE,false);
if(admin){let F='pending';const rep=mountReport($('#rqrep'),()=>ALLR,true);const draw=()=>{const n=f=>ALLR.filter(f).length,np=n(r=>r.status=='pending'),nl=n(r=>r.liq&&r.liq.status=='submitted');$('#rqc').textContent=np+nl?'('+(np+nl)+')':'';$('#ltabs [data-t=rqa]').classList.toggle('hot',np+nl>0);
$('#rqfil').innerHTML=[['pending','Pending',np],['liq','Liquidation to confirm',nl],['approved','Approved',n(r=>r.status=='approved')],['rejected','Rejected',n(r=>r.status=='rejected')],['all','All',ALLR.length]].map(([k,l,c])=>`<button class="chip ${k==F?'on':''}" data-f="${k}">${l} <em style="font-style:normal;opacity:.6">${c}</em></button>`).join('');
const L=ALLR.filter(r=>F=='all'||(F=='liq'?r.liq&&r.liq.status=='submitted':r.status==F));$('#rqall').innerHTML=L.length?L.map(r=>card(r,1)).join(''):'<p class="mut">Nothing here.</p>'};
AUTH.rq.all(L=>{ALLR=L;L.forEach(r=>map[r.id]=r);draw();rep.refresh()},fail($('#rqall')));$('#rqfil').onclick=e=>{const b=e.target.closest('[data-f]');if(b){F=b.dataset.f;draw()}}}
/* liquidation dialog (new, or edit until an admin confirms) */
const openLiq=(r,ed)=>{const m=document.createElement('div');m.className='mo open';const q=ed?r.liq:null,n0=r.lines.length,X=i=>q&&q.lines[i]?q.lines[i].x:r.lines[i].a,ex=q?q.lines.slice(n0):[];
const xr=l=>`<div class="lq"><input class="t1" placeholder="Extra expense description" maxlength="120" value="${esc(l.t||'')}" aria-label="Description"><em>extra</em><input class="lx" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="${l.x==null?'':l.x}" aria-label="Actual amount"></div>`;
m.innerHTML=`<div class="md" style="grid-template-columns:1fr"><button class="x" type="button" aria-label="Close">×</button><div class="tx"><h3>${ed?'Edit liquidation':'Liquidation'} · ${esc(ed?q.no:r.no)}</h3><p class="mut">Enter the actual amount spent for each item. Add any extra expenses at the bottom.</p><div id="lqr">${r.lines.map((l,i)=>`<div class="lq"><span>${dline(l)}</span><em>${money(l.a)}</em><input class="lx" type="number" min="0" step="0.01" inputmode="decimal" value="${X(i)}" aria-label="Actual amount"></div>`).join('')}${ex.map(xr).join('')}</div>
<button type="button" class="cpy" id="lqa">+ Add expense</button><div class="lqs" id="lqs"></div><button class="btn" id="lqgo" type="button">${ed?'Save changes':'Submit liquidation'}</button></div></div>`;document.body.append(m);
const rd=()=>$$('.lq',m).map((n,i)=>i<n0?{d:r.lines[i].d,t:r.lines[i].t,a:r.lines[i].a,x:r2($('.lx',n).value)}:{d:today(),t:$('.t1',n).value.trim(),a:0,x:r2($('.lx',n).value)});
const calc=()=>{const L=rd(),act=r2(L.reduce((s,l)=>s+l.x,0)),bal=r2(r.total-act);$('#lqs',m).innerHTML=`<div><span>Total requested</span><b>${money(r.total)}</b></div><div><span>Total expenses</span><b>${money(act)}</b></div><div class="${bal<0?'neg':'pos'}"><span>${bal>0?'For return to company':bal<0?'For refund to you':'Balanced'}</span><b>${bal?money(Math.abs(bal)):'₱0.00'}</b></div>`;return{L,act,bal}};
m.oninput=calc;calc();const close=()=>m.remove();m.onclick=e=>{if(e.target===m||e.target.classList.contains('x'))close()};
$('#lqa',m).onclick=()=>{$('#lqr',m).insertAdjacentHTML('beforeend',xr({}))};
$('#lqgo',m).onclick=e=>{const {L,act,bal}=calc();if(L.some(l=>l.x>0&&!l.t))return toast('Add a description for each extra expense.',1);
const body={lines:L.filter(l=>l.a>0||l.x>0),total:r.total,actual:act,balance:bal};
/* the employee signs to submit (or update) the liquidation; the printed "liquidated by" name is the employee's name */
RBsign({title:ed?'Sign to update your liquidation':'Sign to submit your liquidation',name:r.name||'',later:'Back',onSave:async png=>{body.sig=png;
try{if(ed)await AUTH.rq.editLiquidation(r.id,body);else await AUTH.rq.liquidate(r.id,body)}
catch(err){toast(err.code=='permission-denied'&&ed?'This liquidation was already confirmed, so it can no longer be edited.':'Couldn’t save the liquidation. Please try again.',1);return}
toast(ed?'Liquidation updated.':'Liquidation submitted.');close()}})}};
/* card actions */
const act=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const c=b.closest('.rc'),r=map[c.dataset.id],a=b.dataset.act;if(!r)return;
if(a=='receive')return receive(r);if(a=='view')return viewForm(r);if(a.startsWith('p-'))return doPrint(r,a.slice(2));if(a=='liq')return openLiq(r);if(a=='editliq')return openLiq(r,1);if(a=='edit')return startEdit(r);
try{if(a=='approved'){const note=$('.an',c).value.trim();return RBsign({title:'Sign to approve this requisition',name:AUTH.user.displayName||'',askName:true,later:'Cancel',onSave:async(png,name)=>{await AUTH.setName(name);await AUTH.rq.decide(r.id,'approved',note,{name,sig:png});toast('Requisition approved.')}})}
if(a=='rejected'){b.disabled=true;await AUTH.rq.decide(r.id,'rejected',$('.an',c).value.trim(),{name:AUTH.name,sig:''});toast('Requisition rejected.')}
else if(a=='confirm')return confirmLiq(r);
else if(a=='cancel'&&confirm('Cancel this requisition?')){await AUTH.rq.cancel(r.id);if(editing==r.id)resetForm();toast('Requisition cancelled.')}}
catch(err){toast('That didn’t work. Please try again.',1)}};
$('#pn-rq').onclick=act;const pa=$('#pn-rqa');if(pa)pa.onclick=act});

})();
