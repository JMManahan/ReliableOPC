/* Admin "Events" tab: add / edit / delete events, upload photos, choose highlights. Uses AUTH.events (js/auth.js). */
(()=>{const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=(m,e)=>window.RBtoast&&RBtoast(m,e),CATS=['Conventions','Workshops','Trainings','Meetings','Community'];
const rnd=()=>Math.random().toString(36).slice(2,6),slug=t=>(t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'event')+'-'+rnd();
const shrink=(file,max,q)=>new Promise((res,rej)=>{const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',q))};im.onerror=()=>rej(new Error('bad'));im.src=u});
const FIELDS=['title','category','date','dateLabel','location','summary','body','highlights','cover','hasGallery','link','linkLabel'];
window.initEventsAdmin=root=>{let L=[],F='all';
root.innerHTML=`<div class="et"><div class="chips" id="ef"></div><div class="eta"><button class="btn sm" id="en">+ New event</button><button class="btn sm dk" id="eset">Highlight settings</button></div></div>
<div class="es" id="esp" hidden><h3>Highlight banner settings</h3><p class="mut">Controls the “Event highlight” banner on the Events page. Mark events as highlights with “Make highlight” below.</p>
<div class="form" style="box-shadow:none;padding:22px"><div class="fl"><select id="s-max"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select><label for="s-max" style="top:6px;font-size:11.5px;color:var(--teal-d);font-weight:600">Max highlights shown</label></div>
<div class="fl"><input type="number" id="s-sec" min="3" max="30" placeholder=" "><label for="s-sec">Seconds per highlight</label></div>
<label class="tg f"><input type="checkbox" id="s-auto"> Rotate automatically when there is more than one</label><button class="btn sm" id="s-save" type="button">Save settings</button></div></div>
<div class="lst" id="elist"><p class="mut">Loading…</p></div>`;
const list=$('#elist'),pick=e=>Object.fromEntries(FIELDS.map(k=>[k,e[k]==null?'':e[k]]));
/* settings */
AUTH.events.settings().then(S=>{$('#s-max').value=S.maxHighlights||3;$('#s-sec').value=S.rotateSec||7;$('#s-auto').checked=S.autoplay!==false});
$('#eset').onclick=()=>{const p=$('#esp');p.hidden=!p.hidden};
$('#s-save').onclick=async()=>{try{await AUTH.events.saveSettings({maxHighlights:+$('#s-max').value,rotateSec:Math.min(30,Math.max(3,+$('#s-sec').value||7)),autoplay:$('#s-auto').checked});toast('Settings saved.')}catch(e){toast('Couldn’t save settings.',1)}};
/* list */
const draw=()=>{const n=f=>L.filter(f).length;$('#ef').innerHTML=[['all','All',L.length],['pub','Published',n(e=>e.published)],['draft','Drafts',n(e=>!e.published)],['feat','Highlights',n(e=>e.featured)]].map(([k,l,c])=>`<button class="chip ${k==F?'on':''}" data-f="${k}">${l} <em style="font-style:normal;opacity:.6">${c}</em></button>`).join('');
const R=L.filter(e=>F=='all'||(F=='pub'&&e.published)||(F=='draft'&&!e.published)||(F=='feat'&&e.featured)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
const imp=!L.length&&window.EVENTS?EVENTS.filter(e=>!e.sample):[];
list.innerHTML=R.length?R.map(e=>`<article class="er" data-id="${e.id}"><div class="eim"><img src="${esc(e.cover)}" alt=""></div><div class="eb"><b>${esc(e.title)}</b><small>${esc(e.category)} · ${esc(e.dateLabel||e.date)}${e.location?' · '+esc(e.location):''}</small><div class="ebd">${e.featured?'<span class="st st-approved">★ Highlight</span>':''}${e.published?'':'<span class="st st-pending">Draft</span>'}</div></div>
<div class="ea"><button class="cpy" data-x="edit">Edit</button><button class="cpy" data-x="feat">${e.featured?'Remove highlight':'Make highlight'}</button><button class="cpy" data-x="pub">${e.published?'Unpublish':'Publish'}</button><button class="cpy" data-x="dup">Duplicate</button>${e.published?`<a class="cpy" href="event.html?id=${encodeURIComponent(e.id)}" target="_blank" rel="noopener">View</a>`:''}<button class="cpy dl" data-x="del">Delete</button></div></article>`).join('')
:`<p class="mut">${L.length?'No events here.':'No events yet.'}</p>${imp.length?`<button class="btn sm" id="eimp" style="margin-top:12px">Import the ${imp.length} existing event${imp.length==1?'':'s'} from js/events-data.js</button>`:''}`};
AUTH.events.list(a=>{L=a;draw()},()=>{list.innerHTML='<p class="mut">Couldn’t load events. Republish the security rules (see SETUP-LEAVE.md, part 3).</p>'});
/* editor */
const open=async e=>{let cover=e?e.cover:'',gal=e&&e.hasGallery?await AUTH.events.media(e.id).catch(()=>[]):[];
const cats=[...new Set(CATS.concat(L.map(x=>x.category)))],o=document.createElement('div');o.className='edo';
o.innerHTML=`<div class="edp"><button class="x" type="button" id="edx" aria-label="Close">×</button><h3 style="margin-bottom:18px">${e?'Edit event':'New event'}</h3><form class="form" id="ef2">
<div class="fl f"><input id="f-t" required maxlength="120" placeholder=" "><label for="f-t">Event title</label></div>
<div class="fl"><input id="f-c" list="f-cl" required maxlength="40" placeholder=" "><label for="f-c">Category (pick or type a new one)</label><datalist id="f-cl">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist></div>
<div class="fl"><input type="date" id="f-d" required><label for="f-d">Event date</label></div>
<div class="fl"><input id="f-dl" maxlength="40" placeholder=" "><label for="f-dl">Date text (optional, e.g. March 2024)</label></div>
<div class="fl"><input id="f-l" maxlength="100" placeholder=" "><label for="f-l">Location (optional)</label></div>
<div class="fl f"><textarea id="f-s" rows="2" maxlength="400" required placeholder=" "></textarea><label for="f-s">Short summary (shown on cards and the highlight banner)</label></div>
<div class="fl f"><textarea id="f-b" rows="6" maxlength="6000" placeholder=" "></textarea><label for="f-b">Full description (leave a blank line between paragraphs)</label></div>
<div class="fl f"><textarea id="f-h" rows="4" maxlength="1500" placeholder=" "></textarea><label for="f-h">Key highlights (one per line, optional)</label></div>
<div class="ph2b f"><b>Cover photo</b><small class="mut"> required · shown on cards, banner and event page</small><input type="file" accept="image/*" id="f-cv"><div id="f-cvp" class="gp"></div></div>
<div class="ph2b f"><b>Gallery photos</b><small class="mut"> optional · up to 5, added to the event page</small><input type="file" accept="image/*" multiple id="f-g"><div id="f-gp" class="gp"></div></div>
<div class="fl"><input type="url" id="f-u" placeholder=" "><label for="f-u">Button link (optional, https://…)</label></div><div class="fl"><input id="f-ul" maxlength="30" placeholder=" "><label for="f-ul">Button text (e.g. Register)</label></div>
<label class="tg f"><input type="checkbox" id="f-f"> ★ Show in the “Event highlight” banner</label>
<label class="tg f"><input type="checkbox" id="f-p"> Published (visible on the website). Untick to keep it as a draft.</label>
<button class="btn" type="submit">Save event</button></form></div>`;
document.body.append(o);document.body.style.overflow='hidden';const q=s=>$(s,o),close=()=>{o.remove();document.body.style.overflow=''};
q('#f-t').value=e?e.title:'';q('#f-c').value=e?e.category:'';q('#f-d').value=e?e.date:'';q('#f-dl').value=e?e.dateLabel||'':'';q('#f-l').value=e?e.location||'':'';q('#f-s').value=e?e.summary||'':'';
q('#f-b').value=e&&e.body?e.body.join('\n\n'):'';q('#f-h').value=e&&e.highlights?e.highlights.join('\n'):'';q('#f-u').value=e?e.link||'':'';q('#f-ul').value=e?e.linkLabel||'':'';q('#f-f').checked=e?!!e.featured:false;q('#f-p').checked=e?!!e.published:true;
const sz=()=>gal.reduce((n,x)=>n+x.length,0);
const paint=()=>{q('#f-cvp').innerHTML=cover?`<div class="gt"><img src="${esc(cover)}" alt=""><button type="button" data-rc>×</button></div>`:'';q('#f-gp').innerHTML=gal.map((u,i)=>`<div class="gt"><img src="${esc(u)}" alt=""><button type="button" data-rg="${i}">×</button></div>`).join('')};paint();
q('#f-cv').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;try{cover=await shrink(f,800,.72);paint()}catch(x){toast('That file isn’t a usable image.',1)}ev.target.value=''};
q('#f-g').onchange=async ev=>{const fs=[...ev.target.files];ev.target.value='';for(const f of fs){if(gal.length>=5){toast('Maximum 5 gallery photos.',1);break}try{gal.push(await shrink(f,1000,.72))}catch(x){toast('Skipped a file that isn’t an image.',1)}}paint()};
o.onclick=ev=>{const t=ev.target;if(t.id=='edx'||t===o)return close();if(t.dataset.rc!==undefined){cover='';paint()}if(t.dataset.rg!==undefined){gal.splice(+t.dataset.rg,1);paint()}};
q('#ef2').onsubmit=async ev=>{ev.preventDefault();const b=q('button[type=submit]'),u=q('#f-u').value.trim();
if(!cover)return toast('Please add a cover photo.',1);if(u&&!/^https?:\/\//i.test(u))return toast('The button link must start with https://',1);if(sz()>880000)return toast('The gallery is too large. Remove a photo or two.',1);
const d={title:q('#f-t').value.trim(),category:q('#f-c').value.trim(),date:q('#f-d').value,dateLabel:q('#f-dl').value.trim(),location:q('#f-l').value.trim(),summary:q('#f-s').value.trim(),
body:q('#f-b').value.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean),highlights:q('#f-h').value.split('\n').map(x=>x.trim()).filter(Boolean),cover,hasGallery:gal.length>0,link:u,linkLabel:q('#f-ul').value.trim(),featured:q('#f-f').checked,published:q('#f-p').checked};
if(!e)d.createdAt='NEW';b.disabled=true;b.textContent='Saving…';
try{await AUTH.events.save(e?e.id:slug(d.title),d,gal);toast(d.published?'Event saved and published.':'Event saved as a draft.');close()}
catch(x){toast(x.code=='permission-denied'?'Couldn’t save. Republish the security rules (SETUP-LEAVE.md, part 3).':'Couldn’t save. The photos may be too large; try fewer or smaller ones.',1);b.disabled=false;b.textContent='Save event'}}};
/* actions */
$('#en').onclick=()=>open(null);
$('#ef').onclick=ev=>{const b=ev.target.closest('[data-f]');if(b){F=b.dataset.f;draw()}};
root.onclick=async ev=>{const t=ev.target;
if(t.id=='eimp'){t.disabled=true;try{for(const e of EVENTS.filter(x=>!x.sample))await AUTH.events.save(e.id,{title:e.t,category:e.c,date:e.d,dateLabel:e.dp||'',location:e.loc||'',summary:e.desc,body:e.body||[],highlights:e.hl||[],cover:e.img,hasGallery:(e.gal||[]).length>1,link:'',linkLabel:'',featured:!!e.feat,published:true,createdAt:'NEW'},(e.gal||[]).length>1?e.gal:[]);toast('Events imported.')}catch(x){toast('Import failed.',1);t.disabled=false}return}
const c=t.closest('.er'),a=t.dataset.x;if(!c||!a)return;const e=L.find(x=>x.id==c.dataset.id);if(!e)return;
try{if(a=='edit')open(e);
else if(a=='feat'){await AUTH.events.patch(e.id,{featured:!e.featured});toast(e.featured?'Removed from highlights.':'Now a highlight.')}
else if(a=='pub'){await AUTH.events.patch(e.id,{published:!e.published});toast(e.published?'Event unpublished.':'Event published.')}
else if(a=='dup'){const m=e.hasGallery?await AUTH.events.media(e.id):[];await AUTH.events.save(slug(e.title),{...pick(e),title:e.title+' (copy)',featured:false,published:false,createdAt:'NEW'},m);toast('Duplicated as a draft.')}
else if(a=='del'&&confirm('Delete “'+e.title+'”? This can’t be undone.')){await AUTH.events.remove(e.id);toast('Event deleted.')}}
catch(x){toast('That didn’t work. Please try again.',1)}};
};})();
