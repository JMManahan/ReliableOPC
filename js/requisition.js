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
/* ---------- printable slips ---------- */
const hdr=(title,noLbl,no,r,date)=>`<div class="pf-h"><img src="img/seal.png" alt=""><div class="pf-co">RELIABLE BRAND MEDICAL BUSINESS<br>(RBMB) OPC</div></div><div class="pf-t">${title}</div>
<div class="pf-r"><span>${noLbl}</span><i>${esc(no||'')}</i></div><div class="pf-m"><div><div><span>REQUESTED BY:</span> <b>${esc(r.name||'').toUpperCase()}</b></div><div><span>DEPARTMENT:</span> <b>${esc(r.dept||'').toUpperCase()}</b></div></div><div class="pf-d"><span>DATE:</span> <b>${LD(date)}</b></div></div>`;
const fill=(rows,n,cols)=>rows+Array.from({length:Math.max(0,n)},()=>`<tr class="bl">${'<td></td>'.repeat(cols)}</tr>`).join('');
const dline=l=>`<span class="dt">${SD(l.d)}</span> ${esc(l.t)}`;
const rqForm=r=>`<section class="pf">${hdr('REQUISITION SLIP','RQST NO.:',r.no,r,r.date)}<table><thead><tr><th>PARTICULARS</th><th class="w">AMOUNT REQUESTED</th></tr></thead><tbody>
${fill(`<tr><td class="ty">${esc(typeName(r)).toUpperCase()}</td><td></td></tr>`+r.lines.map(l=>`<tr><td>${dline(l)}</td><td class="am">${money(l.a)}</td></tr>`).join(''),10-r.lines.length,2)}
<tr><td class="lb">PAYEE: <b>${esc(r.payee||r.name)}</b></td><td></td></tr><tr><td class="lb">BANK/ACCOUNT NO.: <b>${esc(r.account||'')}</b></td><td></td></tr>
<tr class="tt"><td class="lb">TOTAL AMOUNT:</td><td class="am"><span>PHP</span> ${money(r.total)}</td></tr><tr><td class="lb">AMOUNT RECEIVED:</td><td class="am"><span>PHP</span></td></tr></tbody></table>
<div class="pf-s"><div><span>APPROVED BY:</span><i>${r.status=='approved'?esc(r.decidedName||''):''}</i></div><div><span>RECEIVED BY:</span><i></i></div></div></section>`;
const lqForm=r=>{const q=r.liq,L=q?q.lines:r.lines.map(l=>({...l,x:null})),b=q?q.balance:null;
return `<section class="pf">${hdr('LIQUIDATION REPORT','LQN NO.:',q&&q.no,r,tdate(q&&q.submittedAt))}<table><thead><tr><th>PARTICULARS</th><th class="w">ACTUAL AMOUNT INCURRED</th><th class="w">AMOUNT REQUESTED</th></tr></thead><tbody>
${fill(`<tr><td class="ty">${esc(typeName(r)).toUpperCase()}</td><td></td><td></td></tr>`+L.map(l=>`<tr><td>${dline(l)}</td><td class="am">${l.x==null?'':money(l.x)}</td><td class="am">${l.a?money(l.a):''}</td></tr>`).join(''),10-L.length,3)}
<tr class="tt"><td class="lb">TOTAL AMOUNT:</td><td class="am">${q?money(q.actual):''}</td><td class="am"><span>PHP</span> ${money(r.total)}</td></tr>
<tr><td class="lb">LESS: TOTAL EXPENSES</td><td></td><td class="am"><span>PHP</span> ${q?money(q.actual):''}</td></tr>
<tr><td class="lb">${b==null?'FOR RETURN / FOR REFUND':b<0?'FOR REFUND (company owes employee)':'FOR RETURN'}</td><td></td><td class="am">${b==null?'':money(Math.abs(b))}</td></tr></tbody></table>
<div class="pf-s"><div><span>LIQUIDATED BY:</span><i>${esc(r.name||'')}</i></div><div><span>APPROVED BY:</span><i>${r.status=='approved'?esc(r.decidedName||''):''}</i></div></div></section>`};
const printHTML=h=>{let a=$('#printarea');if(!a){a=document.createElement('div');a.id='printarea';document.body.append(a)}a.innerHTML=h;
const im=$('img',a),go=()=>{const done=()=>{a.innerHTML='';removeEventListener('afterprint',done)};addEventListener('afterprint',done);print()};
if(im&&!im.complete){let f=0;const once=()=>{if(!f){f=1;go()}};im.onload=im.onerror=once;setTimeout(once,1200)}else setTimeout(go,50)};
const doPrint=(r,w)=>printHTML(w=='rq'?rqForm(r):w=='lq'?lqForm(r):rqForm(r)+lqForm(r));
/* ---------- portal tabs ---------- */
addEventListener('rb-portal',async ev=>{const admin=ev.detail.admin,tabs=$('#ltabs'),root=$('#lv');if(!tabs||!root||$('#pn-rq'))return;const u=AUTH.user,map={};
tabs.insertAdjacentHTML('beforeend','<button class="chip" data-t="rq">Requisitions</button>'+(admin?'<button class="chip" data-t="rqa">Review requisitions <em id="rqc" style="font-style:normal;opacity:.7"></em></button>':''));
const LN=(d,t,a)=>`<div class="ln"><input type="date" class="d1" value="${d||today()}" required aria-label="Date"><input class="t1" placeholder="Description (e.g. Dinner meeting with doctors)" maxlength="120" value="${esc(t||'')}" required aria-label="Description"><input class="a1" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="0.00" value="${a||''}" required aria-label="Amount"><button type="button" class="rm" aria-label="Remove line">×</button></div>`;
root.insertAdjacentHTML('beforeend',`<div class="pn" id="pn-rq" hidden><div class="lvg"><form class="form lvform" id="rqf"><h3 style="grid-column:1/-1">New requisition</h3>
<div class="fl f"><input id="q-name" placeholder=" " required maxlength="80" value="${esc(u.displayName||'')}"><label for="q-name">Requested by (full name)</label></div>
<div class="fl"><input id="q-dept" placeholder=" " required maxlength="60" value="${esc(localStorage.getItem('rb_dept')||'')}"><label for="q-dept">Department</label></div>
<div class="fl"><input type="date" id="q-date" required value="${today()}"><label for="q-date">Date</label></div>
<div class="fl f"><select id="q-type" required><option value="" hidden></option><option>Reimbursement</option><option>Cash advance</option><option>Other</option></select><label for="q-type">Type of request</label></div>
<div class="fl f" id="q-oth" hidden><input id="q-other" placeholder=" " maxlength="60"><label for="q-other">Please specify</label></div>
<div class="f" style="grid-column:1/-1"><b style="display:block;margin-bottom:8px">Particulars</b><div id="rql">${LN()}</div><button type="button" class="cpy" id="rqadd">+ Add line</button><div class="rtot"><span>Total</span><span id="rqt">₱0.00</span></div></div>
<div class="fl f"><input id="q-payee" placeholder=" " maxlength="80"><label for="q-payee">Payee (leave blank if same as you)</label></div>
<div class="fl f"><input id="q-acct" placeholder=" " maxlength="60" autocomplete="off"><label for="q-acct">Bank / account no. (optional)</label></div>
<button class="btn" type="submit">Submit requisition</button></form>
<div><h3 style="margin-bottom:16px">My requisitions</h3><div class="lst" id="rqmine"><p class="mut">Loading…</p></div></div></div></div>
${admin?`<div class="pn" id="pn-rqa" hidden><div class="chips" id="rqfil" style="margin-bottom:22px"></div><div class="lst" id="rqall"><p class="mut">Loading…</p></div></div>`:''}`);
/* form */
const lines=()=>$$('#rql .ln').map(n=>({d:$('.d1',n).value,t:$('.t1',n).value.trim(),a:r2($('.a1',n).value)})),tot=()=>r2(lines().reduce((s,l)=>s+l.a,0));
const upd=()=>$('#rqt').textContent=money(tot());
$('#rqadd').onclick=()=>{$('#rql').insertAdjacentHTML('beforeend',LN());$('#rql .ln:last-child .t1').focus()};
$('#rql').oninput=upd;$('#rql').onclick=e=>{if(e.target.classList.contains('rm')&&$$('#rql .ln').length>1){e.target.closest('.ln').remove();upd()}};
$('#q-type').onchange=e=>{$('#q-oth').hidden=e.target.value!='Other';$('#q-other').required=e.target.value=='Other'};
$('#rqf').onsubmit=async e=>{e.preventDefault();const b=$('button[type=submit]',e.target),L=lines();if(!L.every(l=>l.d&&l.t&&l.a>0))return toast('Each line needs a date, description and an amount above zero.',1);
const name=$('#q-name').value.trim(),d={name,dept:$('#q-dept').value.trim(),date:$('#q-date').value,type:$('#q-type').value,typeOther:$('#q-other').value.trim(),lines:L,total:tot(),payee:$('#q-payee').value.trim()||name,account:$('#q-acct').value.trim()};
b.disabled=true;b.textContent='Submitting…';
try{await AUTH.rq.create(d);localStorage.setItem('rb_dept',d.dept);e.target.reset();$('#q-name').value=AUTH.user.displayName||'';$('#q-dept').value=d.dept;$('#q-date').value=today();$('#q-oth').hidden=true;$('#rql').innerHTML=LN();upd();$('#who').textContent='Welcome, '+AUTH.user.displayName;toast('Requisition submitted.')}
catch(err){toast(err.code=='permission-denied'?'Couldn’t submit. The database rules may need updating. Please contact the administrator.':'Couldn’t submit. Please try again.',1)}
b.disabled=false;b.textContent='Submit requisition'};
/* cards */
const liqLine=r=>{const q=r.liq;return q?`<p class="dec">Liquidation ${q.status=='liquidated'?'confirmed ✓':'submitted, waiting for confirmation'} · spent ${money(q.actual)} · ${q.balance>0?'return '+money(q.balance):q.balance<0?'refund due to employee '+money(-q.balance):'nothing to return'}</p>`:(r.status=='approved'?'<p class="dec">Liquidation: not yet submitted</p>':'')};
const card=(r,adm)=>{const q=r.liq;return `<article class="rc" data-id="${r.id}"><div class="lt"><div><b>${esc(r.no||'…')} · ${esc(typeName(r))}</b><small>${adm?esc(r.name)+' · '+esc(r.dept)+' · ':''}${LD(r.date)}</small></div><span class="st st-${r.status}">${LBL[r.status]}</span></div>
<p class="ld">${money(r.total)} · ${r.lines.length} item${pl(r.lines.length)}</p><details><summary>View items</summary><div class="ri">${r.lines.map(l=>`<div><span>${SD(l.d)} · ${esc(l.t)}</span><b>${money(l.a)}</b></div>`).join('')}${r.account&&adm?`<div><span>Payee / account</span><b>${esc(r.payee)} · ${esc(r.account)}</b></div>`:''}</div></details>
${liqLine(r)}${r.status!='pending'?`<p class="dec">${LBL[r.status]} by ${esc(r.decidedName||r.decidedBy||'admin')}${r.adminNote?' · “'+esc(r.adminNote)+'”':''}</p>`:''}
${adm&&r.status=='pending'?'<div class="ac"><input class="an" placeholder="Note (optional)" maxlength="300"><button class="btn sm ok" data-act="approved">Approve</button><button class="btn sm no" data-act="rejected">Reject</button></div>':''}
${adm&&q&&q.status=='submitted'?'<button class="btn sm ok" data-act="confirm" style="margin-top:12px">Confirm liquidation</button>':''}
<div class="ra"><button class="cpy" data-act="p-rq">Print requisition</button>${r.status=='approved'?'<button class="cpy" data-act="p-lq">Print liquidation form</button><button class="cpy" data-act="p-both">Print both</button>':''}${!adm&&r.status=='approved'&&!q?'<button class="cpy hi" data-act="liq">Liquidate</button>':''}${!adm&&r.status=='pending'?'<button class="cpy" data-act="cancel">Cancel</button>':''}</div></article>`};
const fail=el=>()=>{el.innerHTML='<p class="mut">Couldn’t load. The database rules may need updating. Please contact the administrator.</p>'};
AUTH.rq.mine(L=>{L.forEach(r=>map[r.id]=r);$('#rqmine').innerHTML=L.length?L.slice().sort((a,b)=>((b.createdAt&&b.createdAt.seconds)||9e12)-((a.createdAt&&a.createdAt.seconds)||9e12)).map(r=>card(r,0)).join(''):'<p class="mut">You haven’t filed any requisitions yet.</p>'},fail($('#rqmine')));
if(admin){let A=[],F='pending';const draw=()=>{const n=f=>A.filter(f).length,np=n(r=>r.status=='pending'),nl=n(r=>r.liq&&r.liq.status=='submitted');$('#rqc').textContent=np+nl?'('+(np+nl)+')':'';
$('#rqfil').innerHTML=[['pending','Pending',np],['liq','Liquidation to confirm',nl],['approved','Approved',n(r=>r.status=='approved')],['rejected','Rejected',n(r=>r.status=='rejected')],['all','All',A.length]].map(([k,l,c])=>`<button class="chip ${k==F?'on':''}" data-f="${k}">${l} <em style="font-style:normal;opacity:.6">${c}</em></button>`).join('');
const L=A.filter(r=>F=='all'||(F=='liq'?r.liq&&r.liq.status=='submitted':r.status==F));$('#rqall').innerHTML=L.length?L.map(r=>card(r,1)).join(''):'<p class="mut">Nothing here.</p>'};
AUTH.rq.all(L=>{A=L;L.forEach(r=>map[r.id]=r);draw()},fail($('#rqall')));$('#rqfil').onclick=e=>{const b=e.target.closest('[data-f]');if(b){F=b.dataset.f;draw()}}}
/* liquidation dialog */
const openLiq=r=>{const m=document.createElement('div');m.className='mo open';const n0=r.lines.length;
m.innerHTML=`<div class="md" style="grid-template-columns:1fr"><button class="x" type="button" aria-label="Close">×</button><div class="tx"><h3>Liquidation · ${esc(r.no)}</h3><p class="mut">Enter the actual amount spent for each item. Add any extra expenses at the bottom.</p><div id="lqr">${r.lines.map(l=>`<div class="lq"><span>${dline(l)}</span><em>${money(l.a)}</em><input class="lx" type="number" min="0" step="0.01" inputmode="decimal" value="${l.a}" aria-label="Actual amount"></div>`).join('')}</div>
<button type="button" class="cpy" id="lqa">+ Add expense</button><div class="lqs" id="lqs"></div><button class="btn" id="lqgo" type="button">Submit liquidation</button></div></div>`;document.body.append(m);
const rd=()=>$$('.lq',m).map((n,i)=>i<n0?{d:r.lines[i].d,t:r.lines[i].t,a:r.lines[i].a,x:r2($('.lx',n).value)}:{d:today(),t:$('.t1',n).value.trim(),a:0,x:r2($('.lx',n).value)});
const calc=()=>{const L=rd(),act=r2(L.reduce((s,l)=>s+l.x,0)),bal=r2(r.total-act);$('#lqs',m).innerHTML=`<div><span>Total requested</span><b>${money(r.total)}</b></div><div><span>Total expenses</span><b>${money(act)}</b></div><div class="${bal<0?'neg':'pos'}"><span>${bal>0?'For return to company':bal<0?'For refund to you':'Balanced'}</span><b>${bal?money(Math.abs(bal)):'₱0.00'}</b></div>`;return{L,act,bal}};
m.oninput=calc;calc();const close=()=>m.remove();m.onclick=e=>{if(e.target===m||e.target.classList.contains('x'))close()};
$('#lqa',m).onclick=()=>{$('#lqr',m).insertAdjacentHTML('beforeend','<div class="lq"><input class="t1" placeholder="Extra expense description" maxlength="120" aria-label="Description"><em>extra</em><input class="lx" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" aria-label="Actual amount"></div>')};
$('#lqgo',m).onclick=async e=>{const {L,act,bal}=calc();if(L.some(l=>l.x>0&&!l.t))return toast('Add a description for each extra expense.',1);const b=e.target;b.disabled=true;b.textContent='Submitting…';
try{await AUTH.rq.liquidate(r.id,{lines:L.filter(l=>l.a>0||l.x>0),total:r.total,actual:act,balance:bal});toast('Liquidation submitted.');close()}
catch(err){toast('Couldn’t submit the liquidation. Please try again.',1);b.disabled=false;b.textContent='Submit liquidation'}}};
/* card actions */
const act=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const c=b.closest('.rc'),r=map[c.dataset.id],a=b.dataset.act;if(!r)return;
if(a.startsWith('p-'))return doPrint(r,a.slice(2));if(a=='liq')return openLiq(r);
try{if(a=='approved'||a=='rejected'){b.disabled=true;await AUTH.rq.decide(r.id,a,$('.an',c).value.trim());toast('Requisition '+a+'.')}
else if(a=='confirm'){b.disabled=true;await AUTH.rq.confirm(r.id);toast('Liquidation confirmed.')}
else if(a=='cancel'&&confirm('Cancel this requisition?')){await AUTH.rq.cancel(r.id);toast('Requisition cancelled.')}}
catch(err){toast('That didn’t work. Please try again.',1)}};
$('#pn-rq').onclick=act;const pa=$('#pn-rqa');if(pa)pa.onclick=act});

})();
