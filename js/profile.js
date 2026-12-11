/* MY PROFILE (every signed-in person): header button next to Chat. Name, avatar colour, status, chat sound, password link, sign out.
   The designation is shown but can only be changed by a super admin (Settings > Accounts). */
(()=>{const $=(s,c=document)=>c.querySelector(s),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=(m,e)=>window.RBtoast&&RBtoast(m,e);
const COLORS=['#0e8794','#2563eb','#7c3aed','#c2386b','#c2610c','#1f8b3a','#b83280','#475569'],DEF={superadmin:'#7c3aed',admin:'#2563eb',employee:'#0e8794'};
const ini=n=>{const w=String(n||'?').trim().split(/\s+/);return ((w[0]||'?')[0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase()};
addEventListener('rb-portal',()=>{if($('#hprof'))return;const bar=$('header.hd .wrap');if(!bar)return;
const btn=document.createElement('button');btn.className='hprof';btn.id='hprof';btn.type='button';btn.setAttribute('aria-label','My profile');btn.innerHTML='👤 <span>Profile</span>';
const chat=$('#hchat');chat?chat.before(btn):bar.append(btn);
btn.onclick=()=>{const P=AUTH.profile||{},role=AUTH.isSuper?'superadmin':AUTH.isAdmin?'admin':'employee',roleLbl={superadmin:'Super Admin',admin:'Admin',employee:'Employee'}[role],desig=(P.designation||'').trim()||(role=='employee'?'':roleLbl);
let color=P.color||'';const m=document.createElement('div');m.className='mo open';
m.innerHTML=`<div class="md dlg" style="grid-template-columns:1fr"><button class="x" type="button" aria-label="Close">×</button><div class="tx"><h3>My profile</h3>
<div class="pfh"><span class="av lg" id="pf-av" style="background:${esc(color||DEF[role])}">${esc(ini(AUTH.fullName()||AUTH.user.email))}</span><div><b>${esc(AUTH.fullName()||'(no name yet)')}</b><small>${esc(desig||roleLbl)}${desig&&desig!=roleLbl?' · '+roleLbl:''}</small><small>${esc(AUTH.user.email)}</small></div></div>
<label for="pf-n">Display name</label><input id="pf-n" maxlength="60" value="${esc(AUTH.fullName())}"><small class="mut">Shown in chat and in your welcome message. Your designation can only be changed by a super admin.</small>
<label>Avatar colour</label><div class="sw" id="pf-c">${COLORS.map(c=>`<button type="button" data-c="${c}" style="background:${c}" class="${c==color?'on':''}" aria-label="Colour ${c}"></button>`).join('')}</div>
<label for="pf-s">Status message (optional)</label><input id="pf-s" maxlength="80" placeholder="e.g. On field visit until Friday" value="${esc(P.status||'')}">
<label class="ck2" style="margin-top:12px"><input type="checkbox" id="pf-snd" ${localStorage.getItem('rb_chat_sound')==='0'?'':'checked'}> Play a sound for new chat messages (this device)</label>
<div style="text-align:right;margin:6px 0 14px"><button class="btn" id="pf-save" type="button">Save profile</button></div>
<div class="pfx"><button type="button" class="cpy" id="pf-pw">Email me a password reset link</button><button type="button" class="cpy" id="pf-out">Sign out</button></div></div></div>`;
document.body.append(m);const done=()=>{m.remove()};
m.onclick=async e=>{const t=e.target;if(t===m||t.classList.contains('x'))return done();
const c=t.closest('[data-c]');if(c){color=c.dataset.c;m.querySelectorAll('#pf-c button').forEach(b=>b.classList.toggle('on',b==c));$('#pf-av',m).style.background=color;return}
if(t.id=='pf-save'){const name=$('#pf-n',m).value.trim();if(name.length<2)return toast('Please enter your name (at least 2 letters).',1);t.disabled=true;
try{localStorage.setItem('rb_chat_sound',$('#pf-snd',m).checked?'1':'0');await AUTH.me.save({name,color,status:$('#pf-s',m).value});const w=$('#who');if(w)w.textContent='Welcome, '+AUTH.fullName();toast('Profile saved.');done()}
catch(err){toast('Couldn’t save your profile. Please try again.',1);t.disabled=false}return}
if(t.id=='pf-pw'){t.disabled=true;try{await AUTH.me.resetPassword();toast('A password reset link was sent to '+AUTH.user.email+'.')}catch(err){toast('Couldn’t send the email. Please try again later.',1)}t.disabled=false;return}
if(t.id=='pf-out'){await AUTH.signOut();location.href='login.html'}}}});
})();
