/* DAILY TRACKER (all employees). A required form each day (date, name, designation, status, particular), remarks added later,
   a team board, history, calendar tags and an automatic status message. Data: AUTH.tracker (js/auth.js), rules in firestore.rules. */
(()=>{const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=(m,e)=>window.RBtoast&&RBtoast(m,e),secs=t=>t&&t.seconds?t.seconds:0;
const ST={field:['On field','#2563eb'],wfh:['WFH','#7c3aed'],office:['Office','#1f8b3a'],sick:['Sick leave','#c2610c'],vacation:['Vacation leave','#0e8794'],absent:['Absent','#c0392b'],nwnp:['No work no pay','#6b7280']};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=()=>iso(new Date());
const LD=d=>new Date(d+'T00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}),SD=d=>new Date(d+'T00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}),MD=d=>new Date(d+'T00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
const tm=s=>{try{return new Date(s).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'})}catch(e){return ''}};
const badge=s=>`<span class="tkb" style="--c:${ST[s]?ST[s][1]:'#6b7280'}">${esc(ST[s]?ST[s][0]:s)}</span>`;
const roleLbl=()=>AUTH.isSuper?'Super Admin':AUTH.isAdmin?'Admin':'';
const myDesig=()=>((AUTH.profile||{}).designation||'').trim()||roleLbl();
const csvCell=v=>{let t=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(t))t="'"+t;return /[",\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t};
const remarks=e=>(e.remarks||[]).length?`<ul class="tkm">${e.remarks.map(r=>`<li>${esc(r.t)} <small class="mut">${tm(r.at)}</small></li>`).join('')}</ul>`:'';
const editable=e=>e.date==today()||Date.now()/1000<secs(e.createdAt)+172800;   /* matches the 2-day edit window in firestore.rules */
addEventListener('rb-portal',async()=>{const tabs=$('#ltabs'),root=$('#lv');if(!tabs||!root||$('#pn-tracker'))return;const admin=AUTH.isAdmin;
const chip=document.createElement('button');chip.className='chip';chip.dataset.t='tracker';chip.textContent='Daily Tracker';const cal=tabs.querySelector('[data-t=cal]');cal?cal.after(chip):tabs.append(chip);
root.insertAdjacentHTML('beforeend','<div class="pn" id="pn-tracker" hidden><div id="tk-today"></div><div class="lvg tkg"><div><h3 style="margin-bottom:10px">Team board</h3><div id="tk-bar"></div><div class="lst" id="tk-board"></div></div><div><h3 style="margin-bottom:10px">My history</h3><div class="lst" id="tk-hist"></div></div></div></div>');
let MINE=[],DAY=[],DIR=[],bd=today(),unDay=null,checked=today(),forcing=false;
/* ---- the form (forced once per day, or opened to edit) ---- */
const fillDlg=(forced,ex)=>{const date=ex?ex.date:today(),nm=AUTH.fullName(),ds=ex?ex.designation:myDesig(),m=document.createElement('div');m.className='mo open'+(forced?' force':'');
m.innerHTML=`<div class="md dlg" style="grid-template-columns:1fr"><div class="tx">${forced?'':'<button class="x" type="button" aria-label="Close" style="position:absolute;top:12px;right:12px">×</button>'}<h3>${forced?'Good day! Fill in today’s tracker':ex?'Edit tracker':'Daily tracker'}</h3><p class="mut">${forced?'Please complete this before you continue.':'You can edit status and particular within 2 days.'}</p>
<label>Date</label><input value="${esc(LD(date))}" readonly><label for="tk-n">Name</label><input id="tk-n" maxlength="80" value="${esc(ex?ex.name:nm)}" ${(ex||nm)?'readonly':''} placeholder="Your full name">
<label>Designation</label><input value="${esc(ds||'—')}" readonly><label for="tk-s">Status</label><select id="tk-s"><option value="" hidden>Select status…</option>${Object.entries(ST).map(([k,v])=>`<option value="${k}" ${ex&&ex.status==k?'selected':''}>${v[0]}</option>`).join('')}</select>
<label for="tk-p">Particular</label><textarea id="tk-p" rows="3" maxlength="500" placeholder="What are you working on today? (place, client, tasks…)">${esc(ex?ex.particular:'')}</textarea>
<div style="display:flex;gap:10px;justify-content:space-between;align-items:center;margin-top:16px">${forced?'<button type="button" class="cpy" id="tk-out">Sign out</button>':'<span></span>'}<button class="btn" id="tk-save" type="button">${ex?'Save changes':'Submit'}</button></div></div></div>`;document.body.append(m);
m.onclick=async e=>{const t=e.target;if(!forced&&(t===m||t.classList.contains('x')))return m.remove();
if(t.id=='tk-out'){await AUTH.signOut();location.href='login.html';return}
if(t.id!='tk-save')return;const name=$('#tk-n',m).value.trim(),status=$('#tk-s',m).value,particular=$('#tk-p',m).value.trim();
if(name.length<2)return toast('Please enter your name.',1);if(!status)return toast('Please choose your status.',1);if(!particular)return toast('Please fill in the particular.',1);
t.disabled=true;try{if(!nm&&!ex)await AUTH.setName(name);if(ex)await AUTH.tracker.update(date,{status,particular});else await AUTH.tracker.create({date,name,designation:ds,status,particular});
if(date==today()){try{await AUTH.me.setStatus(ST[status][0]+' · '+MD(date))}catch(err){}}
toast(ex?'Tracker updated.':'Thank you! Your tracker was saved.');m.remove();if(forced){forcing=false}}
catch(err){toast(err.code=='permission-denied'?'Couldn’t save. The database rules may need updating, or the 2-day edit window has passed.':'Couldn’t save. Please try again.',1);t.disabled=false}}};
const ensureToday=async()=>{if(forcing)return;const d=today();checked=d;let e=null;try{e=await AUTH.tracker.get(d)}catch(err){return}if(e)return;forcing=true;fillDlg(true,null)};
/* ---- rendering ---- */
const entry=(e,ed,hdr)=>`<article class="rc" data-d="${e.date}"><div class="lt"><div><b>${hdr||esc(SD(e.date))}</b><small>${esc(e.name)}${e.designation?' · '+esc(e.designation):''}</small></div>${badge(e.status)}</div><p class="ld">${esc(e.particular)}</p>${remarks(e)}
${ed?`<form class="tkf" data-rf><input maxlength="300" placeholder="Add a remark (e.g. what was done)…" required><button class="btn sm" type="submit">Add</button></form><div class="ra"><button class="cpy" data-edit>Edit status / particular</button></div>`:''}</article>`;
const drawToday=()=>{const e=MINE.find(x=>x.date==today());$('#tk-today').innerHTML=e?`<div class="tkt"><small class="mut">Today · ${esc(LD(today()))}</small></div>${entry(e,true,'My tracker for today')}`:`<div class="rc" style="margin-bottom:14px"><div class="lt"><div><b>You haven’t filled in today’s tracker yet</b><small>${esc(LD(today()))}</small></div></div><div class="ra"><button class="btn sm" id="tk-fill">Fill in now</button></div></div>`};
const drawHist=()=>{const L=MINE.filter(x=>x.date!=today()).sort((a,b)=>a.date<b.date?1:-1).slice(0,31);$('#tk-hist').innerHTML=L.map(e=>entry(e,editable(e))).join('')||'<p class="mut">No earlier entries yet.</p>'};
const drawBoard=()=>{const L=DAY.slice().sort((a,b)=>String(a.name).localeCompare(b.name));let h=L.map(e=>`<div class="tkrow"><div><b>${esc(e.name)}</b>${e.designation?` <small class="mut">${esc(e.designation)}</small>`:''}<br><small>${esc(e.particular)}</small>${remarks(e)}</div>${badge(e.status)}</div>`).join('')||'<p class="mut">No one has filled in a tracker for this day yet.</p>';
if(admin){const done=new Set(DAY.map(x=>x.uid)),miss=DIR.filter(p=>!done.has(p.uid)).map(p=>p.name||String(p.email||'').split('@')[0]).sort();if(miss.length)h+=`<p class="mut" style="margin-top:10px"><b>Not filled in yet (${miss.length}):</b> ${esc(miss.join(', '))}</p>`}
$('#tk-board').innerHTML=h};
$('#tk-bar').innerHTML=`<div class="rbar"><button class="cpy" data-dd="-1" aria-label="Previous day">‹</button><input type="date" id="tk-d" class="aq" value="${bd}" style="min-width:0"><button class="cpy" data-dd="1" aria-label="Next day">›</button><button class="cpy" data-dd="0">Today</button>${admin?'<button class="cpy hi" id="tk-csv">Export month (CSV)</button>':''}</div>`;
const subDay=()=>{if(unDay)unDay();unDay=AUTH.tracker.day(bd,L=>{DAY=L;drawBoard()},()=>{$('#tk-board').innerHTML='<p class="mut">Couldn’t load the team board. The database rules may need updating (see SETUP-LEAVE.md, Part 13).</p>'})};
const setDay=d=>{bd=d;$('#tk-d').value=d;subDay()};
$('#tk-bar').onclick=async e=>{const b=e.target.closest('[data-dd]');if(b){const v=+b.dataset.dd,d=new Date(bd+'T00:00');setDay(v?iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()+v)):today());return}
if(e.target.id=='tk-csv'){const d=new Date(bd+'T00:00'),from=iso(new Date(d.getFullYear(),d.getMonth(),1)),to=iso(new Date(d.getFullYear(),d.getMonth()+1,0));
try{const L=(await AUTH.tracker.month(from,to)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:String(a.name).localeCompare(b.name));if(!L.length)return toast('No entries in that month.',1);
const rows=[['Date','Name','Designation','Status','Particular','Remarks']].concat(L.map(r=>[r.date,r.name,r.designation||'',ST[r.status]?ST[r.status][0]:r.status,r.particular,(r.remarks||[]).map(x=>tm(x.at)+' '+x.t).join(' | ')]));
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='RBMB-daily-tracker-'+from.slice(0,7)+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}catch(err){toast('Couldn’t export. Please try again.',1)}}};
$('#tk-d').onchange=e=>{if(e.target.value)setDay(e.target.value)};
/* ---- actions inside the tab ---- */
const act=async e=>{if(e.target.id=='tk-fill')return fillDlg(false,null);const ed=e.target.closest('[data-edit]');if(ed){const x=MINE.find(y=>y.date==ed.closest('.rc').dataset.d);if(x)fillDlg(false,x)}};
const rf=async e=>{const f=e.target.closest('[data-rf]');if(!f)return;e.preventDefault();const inp=f.querySelector('input'),t=inp.value.trim();if(!t)return;const d=f.closest('.rc').dataset.d;
try{await AUTH.tracker.addRemark(d,t);inp.value='';toast('Remark added.')}catch(err){toast('Couldn’t add the remark. It may be older than 2 days.',1)}};
$('#tk-today').onclick=act;$('#tk-hist').onclick=act;$('#tk-today').onsubmit=rf;$('#tk-hist').onsubmit=rf;
/* ---- live data + the daily check ---- */
AUTH.tracker.mine(L=>{MINE=L;drawToday();drawHist()},()=>{$('#tk-today').innerHTML='<p class="mut">Couldn’t load your tracker. The database rules may need updating (see SETUP-LEAVE.md, Part 13).</p>'});
AUTH.chat.directory(d=>{DIR=d;drawBoard()},()=>{});subDay();drawToday();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible'&&today()!=checked)ensureToday()});
ensureToday()});
})();
