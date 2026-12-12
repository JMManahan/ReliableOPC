/* CHAT (portal tab): company chat, channels and direct messages, real time.
   Data goes through AUTH.chat (js/auth.js); who can see what is enforced by firestore.rules. Text only. */
(()=>{const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=(m,e)=>window.RBtoast&&RBtoast(m,e),secs=t=>t&&t.seconds?t.seconds:0;
const dt=t=>t&&t.toDate?t.toDate():new Date();
const tm=t=>dt(t).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'});
const dayLbl=t=>{const d=dt(t),n=new Date(),y=new Date(Date.now()-864e5);return d.toDateString()==n.toDateString()?'Today':d.toDateString()==y.toDateString()?'Yesterday':d.toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric',year:'numeric'})};
const link=s=>esc(s).replace(/(https?:\/\/[^\s<]+)/g,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const pname=p=>p.name||String(p.email||'').split('@')[0]||'Employee';
addEventListener('rb-portal',async()=>{if($('#chatdock'))return;const me=AUTH.user.uid;
/* the chat lives in a panel docked on the right (about 1/3 of the screen). It stays open while you switch tabs until you close it. */
const dock=document.createElement('aside');dock.className='chatdock';dock.id='chatdock';dock.hidden=true;dock.setAttribute('aria-label','Chat');
dock.innerHTML=`<div class="dkh"><b>💬 Chat</b><button class="dkx" id="dkx" type="button" aria-label="Close chat">×</button></div><div class="chat" id="chat"><div class="cl" id="cl"></div><div class="cm" id="cm"><div class="cempty" id="cempty"></div>
<div class="croom" id="croom" hidden><div class="chh" id="chh"></div><div class="cms" id="cmsgs"></div><form class="cmp" id="cmp"><textarea id="cin" rows="1" maxlength="2000" placeholder="Write a message…" aria-label="Message"></textarea><button class="btn sm" type="submit">Send</button></form></div></div></div>`;document.body.append(dock);
const btn=document.createElement('button');btn.className='hchat';btn.id='hchat';btn.type='button';btn.setAttribute('aria-label','Open chat');btn.setAttribute('aria-expanded','false');btn.innerHTML='💬 <span>Chat</span><em class="hbd" id="hbd"></em>';($('header.hd .wrap')||document.body).append(btn);
let ROOMS=[],DIR=[],ROLES={},READ={},cur=null,msgs=[],N=50,unsub=null,editId=null,editText='';
const room=()=>ROOMS.find(r=>r.id==cur)||{id:cur,type:String(cur).startsWith('dm_')?'dm':'channel',members:String(cur).startsWith('dm_')?String(cur).split('_').slice(1):[],name:''};
const other=r=>(r.members||[]).find(x=>x!=me),pdir=uid=>DIR.find(p=>p.uid==uid);
const rname=r=>r.type=='dm'?(pdir(other(r))?pname(pdir(other(r))):'Direct message'):r.name;
const unread=r=>!!r.lastAt&&r.lastUid!=me&&secs(r.lastAt)>(secs(READ[r.id])||0);
const sub=r=>r.type=='dm'?((pdir(other(r))||{}).status||(pdir(other(r))||{}).email||''):r.type=='group'?'Everyone who is signed in':r.access=='admins'?'Admins only':r.access=='members'?(r.members||[]).length+' members':'Everyone'+(r.desc?' · '+r.desc:'');
const badge=()=>{const n=ROOMS.filter(unread).length;$('#hbd').textContent=n?n:'';btn.classList.toggle('hot',n>0)};
/* roles, designations, colours, avatars */
const rol=uid=>ROLES[uid]||'employee',DEF={superadmin:'#7c3aed',admin:'#2563eb',employee:'#0e8794'};
const desig=uid=>{const d=((pdir(uid)||{}).designation||'').trim();return d||(rol(uid)=='superadmin'?'Super Admin':rol(uid)=='admin'?'Admin':'')};
const nameHtml=(uid,fb)=>{const p=pdir(uid),d=desig(uid);return `<span class="nm r-${rol(uid)}">${esc(p?pname(p):(fb||'Someone'))}</span>${d?` <span class="dg r-${rol(uid)}">- ${esc(d)}</span>`:''}`};
const ini=n=>{const w=String(n||'?').trim().split(/\s+/);return ((w[0]||'?')[0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase()};
const av=(uid,fb)=>{const p=pdir(uid)||{};return `<span class="av" style="background:${esc(p.color||DEF[rol(uid)])}">${esc(ini(p.name||fb))}</span>`};
/* sound for new messages (can be switched off in Profile) */
let prevAt=null;const beep=()=>{if(localStorage.getItem('rb_chat_sound')==='0')return;try{const x=new(window.AudioContext||window.webkitAudioContext)(),o=x.createOscillator(),g=x.createGain();o.frequency.value=880;g.gain.value=.05;o.connect(g);g.connect(x.destination);o.start();o.stop(x.currentTime+.12);setTimeout(()=>x.close(),400)}catch(e){}};
const ping=L=>{if(prevAt){let b=false;L.forEach(r=>{if(r.lastUid&&r.lastUid!=me&&secs(r.lastAt)>(prevAt[r.id]||0)&&!(r.id==cur&&visible()))b=true});if(b)beep()}prevAt={};L.forEach(r=>prevAt[r.id]=secs(r.lastAt))};
/* room list */
const paintList=()=>{const by=(a,b)=>secs(b.lastAt)-secs(a.lastAt),grp=ROOMS.filter(r=>r.type=='group'),ch=ROOMS.filter(r=>r.type=='channel').sort(by),dm=ROOMS.filter(r=>r.type=='dm').sort(by);
const row=r=>`<button class="cr ${r.id==cur?'on':''} ${unread(r)&&r.id!=cur?'un':''}" data-room="${r.id}"><span class="rn">${r.type=='dm'?'':r.type=='channel'?'# ':'💬 '}${r.type=='dm'&&other(r)?nameHtml(other(r),rname(r)):esc(rname(r))}${r.type=='channel'&&r.access!='all'?' 🔒':''}</span>${unread(r)&&r.id!=cur?'<span class="ud"></span>':''}</button>`;
$('#cl').innerHTML=`${grp.map(row).join('')}<h4>Channels${AUTH.isSuper?' <button class="mini" data-newch>+ New</button>':''}</h4>${ch.map(row).join('')||'<p class="mut sm">No channels yet.</p>'}<h4>Direct messages <button class="mini" data-newdm>+ New</button></h4>${dm.map(row).join('')||'<p class="mut sm">No conversations yet.</p>'}`};
/* conversation */
const paintHead=()=>{const r=room();$('#chh').innerHTML=`<button class="cpy back" data-back aria-label="Back to conversations">←</button><div class="cht"><b>${r.type=='dm'?'':r.type=='channel'?'# ':'💬 '}${r.type=='dm'&&other(r)?nameHtml(other(r),rname(r)):esc(rname(r))}</b><small>${esc(sub(r))}</small></div>${AUTH.isSuper&&r.type=='channel'?'<button class="cpy" data-edch>Edit</button>':''}`};
const paintMsgs=()=>{const el=$('#cmsgs'),near=el.scrollHeight-el.scrollTop-el.clientHeight<90,first=!el.dataset.k,r=room();let h='',lastDay='',lastUid='',lastT=0;
if(msgs.length>=N)h+='<button class="cpy" data-more style="align-self:center;margin-bottom:6px">Load earlier messages</button>';
msgs.forEach(m=>{const dk=dt(m.at).toDateString();if(dk!=lastDay){h+=`<div class="cdt">${dayLbl(m.at)}</div>`;lastDay=dk;lastUid=''}
const mine=m.uid==me,t=secs(m.at),cont=m.uid==lastUid&&t-lastT<300;
h+=`${!mine&&!cont?`<div class="bn">${av(m.uid,m.name)}${nameHtml(m.uid,m.name)}</div>`:''}${m.id==editId?`<div class="bub me editing" data-mid="${m.id}"><textarea class="ein" rows="2" maxlength="2000">${esc(editText)}</textarea><div class="eb2"><button type="button" class="cpy" data-ecancel>Cancel</button><button type="button" class="btn sm" data-esave>Save</button></div></div>`:`<div class="bub ${mine?'me':'r-'+rol(m.uid)}" data-mid="${m.id}">${link(m.text)}<span class="bt2">${m.editedAt?'edited · ':''}${tm(m.at)}</span>${mine?'<button class="bed" data-edit title="Edit message" aria-label="Edit message">✎</button>':''}</div>`}`;lastUid=m.uid;lastT=t});
el.innerHTML=h||'<p class="mut" style="margin:auto">No messages yet. Say hello 👋</p>';el.dataset.k=1;if(near||first)el.scrollTop=el.scrollHeight;if(editId){const ei=$('.ein',el);if(ei){ei.focus();ei.setSelectionRange(ei.value.length,ei.value.length)}}};
const visible=()=>!dock.hidden&&document.visibilityState=='visible';
const openRoom=id=>{cur=id;N=50;editId=null;if(unsub)unsub();msgs=[];const el=$('#cmsgs');el.dataset.k='';el.innerHTML='<p class="mut" style="margin:auto">Loading…</p>';
$('#cempty').hidden=true;$('#croom').hidden=false;$('#chat').classList.add('in');paintHead();paintList();
unsub=AUTH.chat.messages(id,N,m=>{msgs=m;paintMsgs();if(visible())AUTH.chat.markRead(id)},()=>{el.innerHTML='<p class="mut" style="margin:auto">Couldn’t load this conversation.</p>'})};
const closeRoom=()=>{if(unsub)unsub();unsub=null;cur=null;$('#croom').hidden=true;$('#cempty').hidden=false;$('#chat').classList.remove('in');paintList()};
/* dialogs */
const dlg=h=>{const m=document.createElement('div');m.className='mo open';m.innerHTML=`<div class="md dlg" style="grid-template-columns:1fr"><button class="x" type="button" aria-label="Close">×</button><div class="tx">${h}</div></div>`;document.body.append(m);return m};
const dmDlg=()=>{const m=dlg('<h3>New message</h3><input id="dq" class="aq" type="search" placeholder="Search people…" style="width:100%;margin:10px 0"><div id="dl" class="dl"></div>');
const draw=()=>{const q=$('#dq',m).value.trim().toLowerCase();$('#dl',m).innerHTML=DIR.filter(p=>p.uid!=me&&(pname(p)+' '+(p.email||'')).toLowerCase().includes(q)).sort((a,b)=>pname(a).localeCompare(pname(b))).map(p=>`<button class="cr" data-p="${p.uid}"><span class="rn">${av(p.uid,pname(p))} ${nameHtml(p.uid,pname(p))} <small class="mut">${esc(p.email||'')}</small></span></button>`).join('')||'<p class="mut" style="padding:10px">No one found. People appear here after they have signed in once.</p>'};
m.oninput=draw;m.onclick=async e=>{if(e.target===m||e.target.classList.contains('x'))return m.remove();const b=e.target.closest('[data-p]');if(!b)return;const p=pdir(b.dataset.p);
try{const id=await AUTH.chat.openDm(p);m.remove();openRoom(id)}catch(err){toast('Couldn’t start the conversation.',1)}};draw()};
const chDlg=r=>{const ed=!!r,sel=new Set((r&&r.members)||[]);
const m=dlg(`<h3>${ed?'Edit channel':'New channel'}</h3><label for="cn">Name</label><input id="cn" maxlength="40" value="${esc(r?r.name:'')}" placeholder="e.g. Sales"><label for="cd">Description (optional)</label><input id="cd" maxlength="120" value="${esc((r&&r.desc)||'')}">
<label for="ca">Who can see it</label><select id="ca"><option value="all">Everyone</option><option value="admins">Admins only</option><option value="members">Selected people</option></select>
<div id="cmb" hidden><label>Members</label><input id="cmq" class="aq" type="search" placeholder="Search people…" style="width:100%;margin-bottom:8px"><div id="cml" class="dl"></div></div>
<div style="display:flex;gap:10px;justify-content:space-between;align-items:center;margin-top:16px;flex-wrap:wrap">${ed?'<button type="button" class="cpy" id="cdel" style="color:#c0392b">Delete channel</button>':'<span></span>'}<button class="btn" id="csv" type="button">${ed?'Save':'Create channel'}</button></div>`);
$('#ca',m).value=(r&&r.access)||'all';
const drawM=()=>{$('#cmb',m).hidden=$('#ca',m).value!='members';const q=$('#cmq',m).value.trim().toLowerCase();$('#cml',m).innerHTML=DIR.filter(p=>(pname(p)+' '+(p.email||'')).toLowerCase().includes(q)).sort((a,b)=>pname(a).localeCompare(pname(b))).map(p=>`<label class="mr"><input type="checkbox" data-u="${p.uid}" ${sel.has(p.uid)?'checked':''}> <span>${av(p.uid,pname(p))} ${nameHtml(p.uid,pname(p))} <small class="mut">${esc(p.email||'')}</small></span></label>`).join('')};
m.oninput=m.onchange=e=>{const u=e.target.dataset&&e.target.dataset.u;if(u){e.target.checked?sel.add(u):sel.delete(u);return}drawM()};drawM();
m.onclick=async e=>{const t=e.target;if(t===m||t.classList.contains('x'))return m.remove();
if(t.id=='cdel'){if(!confirm('Delete #'+r.name+'? Its messages will no longer be accessible. This cannot be undone.'))return;t.disabled=true;try{await AUTH.chat.deleteChannel(r.id,r.name);m.remove();if(cur==r.id)closeRoom();toast('Channel deleted.')}catch(err){toast('Couldn’t delete the channel.',1);t.disabled=false}return}
if(t.id=='csv'){const d={name:$('#cn',m).value.trim(),desc:$('#cd',m).value.trim(),access:$('#ca',m).value,members:[...sel]};if(!d.name)return toast('Give the channel a name.',1);if(d.access=='members'&&!d.members.length)return toast('Select at least one member.',1);
t.disabled=true;try{if(ed){await AUTH.chat.updateChannel(r.id,d);toast('Channel updated.')}else{const id=await AUTH.chat.createChannel(d);toast('Channel created.');openRoom(id)}m.remove()}catch(err){toast('Couldn’t save the channel.',1);t.disabled=false}}}};
/* clicks */
$('#cl').onclick=e=>{const b=e.target.closest('[data-room]');if(b)return openRoom(b.dataset.room);if(e.target.closest('[data-newdm]'))return dmDlg();if(e.target.closest('[data-newch]'))chDlg()};
$('#chh').onclick=e=>{if(e.target.closest('[data-back]'))closeRoom();else if(e.target.closest('[data-edch]'))chDlg(room())};
$('#cmsgs').onclick=async e=>{if(e.target.closest('[data-more]')){N+=50;if(unsub)unsub();unsub=AUTH.chat.messages(cur,N,m=>{msgs=m;const el=$('#cmsgs'),h=el.scrollHeight;paintMsgs();el.scrollTop=el.scrollHeight-h},()=>{});return}
const ed=e.target.closest('[data-edit]');if(ed){const x=msgs.find(y=>y.id==ed.closest('.bub').dataset.mid);if(x){editId=x.id;editText=x.text;paintMsgs()}return}
if(e.target.closest('[data-ecancel]')){editId=null;paintMsgs();return}
const sv=e.target.closest('[data-esave]');if(sv){const t=editText.trim(),x=msgs.find(y=>y.id==editId);if(!t)return toast('A message can’t be empty.',1);if(x&&t==x.text){editId=null;paintMsgs();return}
sv.disabled=true;try{await AUTH.chat.editMessage(cur,editId,t);editId=null;paintMsgs()}catch(err){toast('Couldn’t save the edit. Please try again.',1);sv.disabled=false}}};
$('#cmsgs').oninput=e=>{if(e.target.classList.contains('ein'))editText=e.target.value};
const send=async()=>{const t=$('#cin'),text=t.value.trim();if(!text||!cur)return;const btn=$('#cmp button');btn.disabled=true;try{await AUTH.chat.send(cur,text);t.value='';t.style.height=''}catch(err){toast('Couldn’t send. Please try again.',1)}btn.disabled=false;t.focus()};
$('#cmp').onsubmit=e=>{e.preventDefault();send()};
$('#cin').onkeydown=e=>{if(e.key=='Enter'&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){e.preventDefault();send()}};
$('#cin').oninput=e=>{const t=e.target;t.style.height='auto';t.style.height=Math.min(120,t.scrollHeight)+'px'};
const setOpen=o=>{dock.hidden=!o;document.body.classList.toggle('chat-open',o);btn.setAttribute('aria-expanded',String(o));try{localStorage.setItem('rb_chat_open',o?'1':'0')}catch(e){}
if(o){if(cur)AUTH.chat.markRead(cur);setTimeout(()=>{const el=$('#cmsgs');el.scrollTop=el.scrollHeight},60)}};
btn.onclick=()=>setOpen(dock.hidden);$('#dkx').onclick=()=>setOpen(false);
addEventListener('keydown',e=>{if(e.key=='Escape'&&!dock.hidden&&!document.querySelector('.mo.open'))setOpen(false)});
document.addEventListener('visibilitychange',()=>{if(cur&&visible())AUTH.chat.markRead(cur)});
/* live data */
await AUTH.chat.ensureGeneral();
AUTH.chat.readState(r=>{READ=r;paintList();badge()});
AUTH.chat.directory(d=>{DIR=d;paintList();if(cur){paintHead();paintMsgs()}},()=>{});
AUTH.chat.roles(m=>{ROLES=m;paintList();if(cur){paintHead();paintMsgs()}},()=>{});
AUTH.chat.rooms(r=>{ping(r);ROOMS=r;paintList();badge();if(cur){paintHead();if(!ROOMS.find(x=>x.id==cur)&&!cur.startsWith('dm_'))closeRoom()}},()=>{$('#cl').innerHTML='<p class="mut sm" style="padding:12px">Couldn’t load the chat. The database rules may need updating (see SETUP-LEAVE.md, Part 11).</p>'});
paintList();try{if(innerWidth>=1000&&localStorage.getItem('rb_chat_open')==='1')setOpen(true)}catch(e){}});
})();
