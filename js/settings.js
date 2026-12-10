/* SETTINGS (super admin only): accounts & roles, who is online, audit trail, system settings.
   Data goes through AUTH.admin / AUTH.leave (js/auth.js); security is enforced by firestore.rules. */
(()=>{const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=(m,e)=>window.RBtoast&&RBtoast(m,e),secs=t=>t&&t.seconds?t.seconds:0;
const ago=s=>{if(!s)return 'never';const d=Math.max(0,Math.floor(Date.now()/1000-s));return d<60?'just now':d<3600?Math.floor(d/60)+' min ago':d<86400?Math.floor(d/3600)+' h ago':Math.floor(d/86400)+' d ago'};
const fdt=t=>t&&t.toDate?t.toDate().toLocaleString('en-PH',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'just now';
const TYPES=['Vacation Leave','Sick Leave','Emergency Leave','Maternity / Paternity Leave','Bereavement Leave','Unpaid Leave','Other'];
const RL={employee:'Employee',admin:'Admin',superadmin:'Super admin'};
const LABEL={login:'Signed in',logout:'Signed out','leave.submit':'Submitted a leave request','leave.sign':'Signed a leave request','leave.approved':'Approved a leave request','leave.rejected':'Rejected a leave request','leave.cancel':'Cancelled a leave request','balance.adjust':'Adjusted a leave balance','balance.reset':'Reset all leave balances','requisition.submit':'Submitted a requisition','requisition.edit':'Edited a requisition','requisition.approved':'Approved a requisition','requisition.rejected':'Rejected a requisition','requisition.receive':'Confirmed receipt of a requisition','requisition.cancel':'Cancelled a requisition','liquidation.submit':'Submitted a liquidation','liquidation.edit':'Edited a liquidation','liquidation.confirm':'Confirmed a liquidation','account.disable':'Disabled an account','account.enable':'Enabled an account','role.change':'Changed a role','chat.channel.create':'Created a chat channel','chat.channel.edit':'Edited a chat channel','chat.channel.delete':'Deleted a chat channel','settings.announcement':'Updated the announcement banner','settings.leave':'Updated leave settings','settings.security':'Updated auto sign-out'};
const cat=a=>/^(login|logout)$/.test(a)?'sign':/^(leave|balance)/.test(a)?'leave':/^(requisition|liquidation)/.test(a)?'rq':'acct';
const csvCell=v=>{let t=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(t))t="'"+t;return /[",\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
addEventListener('rb-portal',()=>{if(!AUTH.isSuper)return;const tabs=$('#ltabs'),root=$('#lv');if(!tabs||!root||$('#pn-settings'))return;
tabs.insertAdjacentHTML('beforeend','<button class="chip" data-t="settings">Settings</button>');
root.insertAdjacentHTML('beforeend',`<div class="pn" id="pn-settings" hidden><div class="chips" id="stabs" style="margin-bottom:16px"><button class="chip on" data-s="acc">Accounts</button><button class="chip" data-s="act">Who’s online</button><button class="chip" data-s="aud">Audit trail</button><button class="chip" data-s="sys">System</button></div>
<div class="sp" id="sp-acc"><div class="rbar"><input id="aq" class="aq" type="search" placeholder="Search name or email…"></div><p class="mut" id="acn" style="margin-bottom:12px"></p><div class="lst" id="acl"><p class="mut">Loading…</p></div></div>
<div class="sp" id="sp-act" hidden></div>
<div class="sp" id="sp-aud" hidden><div class="rbar"><div class="chips" id="aff"></div></div><div class="rbar"><input id="aqs" class="aq" type="search" placeholder="Search the log…"><button class="cpy" id="aur">Refresh</button><button class="cpy hi" id="aud">Download CSV</button></div><p class="mut" id="auc" style="margin-bottom:6px"></p><div id="aul"></div></div>
<div class="sp" id="sp-sys" hidden></div></div>`);
let USERS=[],ROLES={},STAT={},q='',last='';
const role=uid=>ROLES[uid]?(String(ROLES[uid].role||'').toLowerCase().replace(/[\s_-]/g,'')=='superadmin'?'superadmin':'admin'):'employee',nameOf=u=>u.name||String(u.email||'').split('@')[0]||'Employee';
/* ---- accounts ---- */
const drawAcc=force=>{const ae=document.activeElement;if(!force&&ae&&ae.tagName=='SELECT'&&ae.closest('#acl'))return;
const L=USERS.slice().sort((a,b)=>nameOf(a).localeCompare(nameOf(b))).filter(u=>(nameOf(u)+' '+u.email).toLowerCase().includes(q));
const sig=JSON.stringify([q,L.map(u=>[u.uid,u.name,u.email,role(u.uid),!!STAT[u.uid],ago(secs(u.lastSeen)),ago(secs(u.lastLogin))])]);if(!force&&sig==last)return;last=sig;
$('#acn').textContent=USERS.length+' people have signed in. Disabling an account blocks all portal access immediately. Roles decide which tabs a person sees.';
$('#acl').innerHTML=L.map(u=>{const off=!!STAT[u.uid],me=u.uid==AUTH.user.uid,r=role(u.uid),s=STAT[u.uid]||{};return `<article class="rc" data-uid="${u.uid}"><div class="lt"><div><b>${esc(nameOf(u))}${me?' (you)':''}</b><small>${esc(u.email)}</small></div><span class="st ${off?'st-rejected':'st-approved'}">${off?'Disabled':'Active'}</span></div>
<p class="ld">Last seen ${ago(secs(u.lastSeen))}${u.lastLogin?' · last sign-in '+ago(secs(u.lastLogin)):''}</p>${off&&s.note?`<p class="dec">Disabled by ${esc(s.byName||s.by||'')}: “${esc(s.note)}”</p>`:''}
<div class="ra"><label class="rl">Role <select data-role ${me?'disabled':''}>${Object.entries(RL).map(([k,v])=>`<option value="${k}" ${k==r?'selected':''}>${v}</option>`).join('')}</select></label>${me?'':`<button class="cpy ${off?'hi':''}" data-tog>${off?'Enable account':'Disable account'}</button>`}</div></article>`}).join('')||'<p class="mut">No one found.</p>'};
$('#aq').oninput=e=>{q=e.target.value.trim().toLowerCase();drawAcc(true)};
$('#acl').onchange=async e=>{const s=e.target.closest('[data-role]');if(!s)return;const u=USERS.find(x=>x.uid==s.closest('.rc').dataset.uid);if(!u)return;const nr=s.value;
if(!confirm('Change '+nameOf(u)+' to '+RL[nr]+'?'))return drawAcc(true);try{await AUTH.admin.setRole(u,nr);toast('Role updated.')}catch(err){toast('Couldn’t change the role. Please try again.',1);drawAcc(true)}};
$('#acl').onclick=async e=>{const b=e.target.closest('[data-tog]');if(!b)return;const u=USERS.find(x=>x.uid==b.closest('.rc').dataset.uid);if(!u)return;
if(STAT[u.uid]){if(!confirm('Enable '+nameOf(u)+'? They will be able to use the portal again.'))return;try{await AUTH.admin.setStatus(u,false);toast('Account enabled.')}catch(err){toast('Couldn’t enable the account.',1)}}
else{const note=prompt('Disable '+nameOf(u)+'?\n\nThey lose access to portal data immediately. Optional note (only super admins can see it):');if(note===null)return;try{await AUTH.admin.setStatus(u,true,note.trim());toast('Account disabled.')}catch(err){toast('Couldn’t disable the account.',1)}}};
/* ---- who is online ---- */
const drawAct=()=>{const el=$('#sp-act');if(!el)return;const now=Date.now()/1000,L=USERS.filter(u=>!STAT[u.uid]).sort((a,b)=>secs(b.lastSeen)-secs(a.lastSeen)),on=L.filter(u=>now-secs(u.lastSeen)<300),d1=L.filter(u=>now-secs(u.lastSeen)<86400),card=(t,v)=>`<div class="bc sm"><small>${t}</small><b>${v}</b></div>`;
el.innerHTML=`<div class="bal">${card('Online now',on.length)}${card('Active in 24 h',d1.length)}${card('People',USERS.length)}${card('Disabled',USERS.filter(u=>STAT[u.uid]).length)}</div><p class="mut" style="margin-bottom:8px">“Online now” = the portal was open and visible in the last 5 minutes (it checks in every 2 minutes).</p>
${L.map(u=>{const s=secs(u.lastSeen),isOn=now-s<300;return `<div class="pr2"><span><span class="dot ${isOn?'on':''}"></span><b>${esc(nameOf(u))}</b> <small class="mut">${RL[role(u.uid)]} · ${esc(u.email)}</small></span><small class="${isOn?'':'mut'}">${isOn?'Online now':'seen '+ago(s)}</small></div>`}).join('')||'<p class="mut">No one yet.</p>'}`};
setInterval(()=>{if(!$('#sp-act').hidden)drawAct()},30000);
/* ---- audit trail ---- */
let AUD=[],AF='all',AQ='',AN=200;
const filt=()=>AUD.filter(r=>(AF=='all'||cat(r.action)==AF)&&(((r.name||'')+' '+r.email+' '+(LABEL[r.action]||r.action)+' '+r.detail).toLowerCase().includes(AQ)));
const drawAud=()=>{const L=filt();$('#aff').innerHTML=[['all','All'],['sign','Sign-ins'],['leave','Leave'],['rq','Requisitions'],['acct','Accounts & settings']].map(([k,l])=>`<button class="chip ${k==AF?'on':''}" data-f="${k}">${l}</button>`).join('');
$('#auc').textContent=L.length+' of '+AUD.length+' loaded entries (newest first)';
$('#aul').innerHTML=(L.map(r=>`<div class="au"><span class="at">${fdt(r.at)}</span><div><b>${esc(r.name||r.email)}</b> · ${esc(LABEL[r.action]||r.action)}${r.detail?`<br><small>${esc(r.detail)}</small>`:''}<br><small class="mut">${esc(r.email)}</small></div></div>`).join('')||'<p class="mut">No matching entries.</p>')+(AUD.length>=AN?'<p style="text-align:center;margin-top:14px"><button class="cpy" id="aum">Show 200 more</button></p>':'')};
const loadAudit=async()=>{$('#aul').innerHTML='<p class="mut">Loading…</p>';try{AUD=await AUTH.admin.auditLog(AN);drawAud()}catch(e){$('#aul').innerHTML='<p class="mut">Couldn’t load the audit trail. The database rules may need updating.</p>'}};
$('#aff').onclick=e=>{const b=e.target.closest('[data-f]');if(b){AF=b.dataset.f;drawAud()}};$('#aqs').oninput=e=>{AQ=e.target.value.trim().toLowerCase();drawAud()};$('#aur').onclick=loadAudit;
$('#aul').onclick=e=>{if(e.target.id=='aum'){AN+=200;loadAudit()}};
$('#aud').onclick=()=>{const L=filt();if(!L.length)return toast('Nothing to export.',1);const rows=[['Time','Name','Email','Action','Target','Detail']].concat(L.map(r=>[r.at&&r.at.toDate?r.at.toDate().toISOString():'',r.name||'',r.email,LABEL[r.action]||r.action,r.target||'',r.detail||'']));
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='RBMB-audit-trail.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
/* ---- system settings ---- */
const arow=(k,v)=>`<div class="ar"><select class="atp">${(TYPES.includes(k)?TYPES:TYPES.concat(k)).map(t=>`<option ${t==k?'selected':''}>${esc(t)}</option>`).join('')}</select><input class="av" type="number" min="0" step="0.5" value="${v}" aria-label="Days per year"><button type="button" class="rm" aria-label="Remove">×</button></div>`;
const loadSys=async()=>{const el=$('#sp-sys');el.innerHTML='<p class="mut">Loading…</p>';let c={base:{},adminEmails:[]},st={ann:{},sec:{}};try{c=await AUTH.leave.config();st=await AUTH.admin.getSettings()}catch(e){}
el.innerHTML=`<div class="setc"><h3>Announcement banner</h3><p class="mut">Shown at the top of everyone’s portal (for example a holiday or maintenance notice).</p><textarea id="an-t" rows="2" maxlength="300" placeholder="Type the announcement…">${esc(st.ann.text||'')}</textarea><label class="ck2"><input type="checkbox" id="an-on" ${st.ann.on?'checked':''}> Show the banner</label><button class="btn sm" id="an-s">Save announcement</button></div>
<div class="setc"><h3>Auto sign-out</h3><p class="mut">Sign people out after this many minutes without activity (protects shared or unattended computers). 0 = off.</p><input type="number" id="id-m" min="0" max="480" step="1" value="${+st.sec.idleMin||0}"><button class="btn sm" id="id-s">Save</button></div>
<div class="setc"><h3>Leave settings</h3><p class="mut">Yearly allowance in days per leave type (leave types not listed are unlimited). Applies to everyone, from now on.</p><div id="alr">${Object.entries(c.base).filter(([k,v])=>typeof v=='number').map(([k,v])=>arow(k,v)).join('')}</div><button type="button" class="cpy" id="al-add">+ Add leave type</button>
<h3 style="margin-top:16px">Email notifications</h3><p class="mut">Admins who get an email when a leave request is submitted (one address per line).</p><textarea id="al-e" rows="3" placeholder="name@example.com">${esc((c.adminEmails||[]).join('\n'))}</textarea><button class="btn sm" id="al-s">Save leave settings</button></div>`};
$('#sp-sys').onclick=async e=>{const t=e.target,id=t.id,b=t.closest('button');
if(t.classList.contains('rm')){t.closest('.ar').remove();return}if(id=='al-add'){$('#alr').insertAdjacentHTML('beforeend',arow('Vacation Leave',0));return}
try{if(id=='an-s'){const tx=$('#an-t').value.trim(),on=$('#an-on').checked;if(on&&!tx)return toast('Type the announcement first.',1);b.disabled=true;await AUTH.admin.saveAnnouncement(tx,on);toast('Announcement saved.')}
else if(id=='id-s'){const m=Math.round(+$('#id-m').value);if(!(m>=0&&m<=480))return toast('Enter 0 to 480 minutes.',1);b.disabled=true;await AUTH.admin.saveSecurity(m);toast('Auto sign-out saved.')}
else if(id=='al-s'){const al={};let dup=false;$$('#alr .ar').forEach(r=>{const k=$('.atp',r).value,v=+$('.av',r).value;if(k in al)dup=true;al[k]=Math.max(0,v||0)});if(dup)return toast('Each leave type can only be listed once.',1);
const em=$('#al-e').value.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean);if(em.length>20||em.some(x=>!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)))return toast('Check the email addresses (max 20).',1);b.disabled=true;await AUTH.admin.saveLeave(al,em);toast('Leave settings saved. People see them next time they open the portal.')}}
catch(err){toast('Couldn’t save. Please try again.',1)}if(b)b.disabled=false};
/* ---- sub-tabs + live data ---- */
$('#stabs').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;$$('#stabs .chip').forEach(x=>x.classList.toggle('on',x==b));$$('.sp').forEach(p=>p.hidden=p.id!='sp-'+b.dataset.s);
if(b.dataset.s=='act')drawAct();if(b.dataset.s=='aud')loadAudit();if(b.dataset.s=='sys')loadSys()};
const bad=()=>{$('#acl').innerHTML='<p class="mut">Couldn’t load. The database rules may need updating (see SETUP-LEAVE.md, Part 10).</p>'};
AUTH.leave.users(u=>{USERS=u;drawAcc();drawAct()},bad);AUTH.admin.roles(m=>{ROLES=m;drawAcc()},()=>{});AUTH.admin.status(m=>{STAT=m;drawAcc();drawAct()},()=>{})});
})();
