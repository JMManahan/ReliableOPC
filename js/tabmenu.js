/* PORTAL TABS AS A DROP-DOWN (phones). The chip row stays on larger screens; on phones a single button shows the
   current tab and opens a list of all tabs. It mirrors the chips (including the amber "pending" highlight and counts). */
addEventListener('rb-portal',()=>{const tabs=document.getElementById('ltabs');if(!tabs||document.getElementById('tabdd'))return;
const dd=document.createElement('div');dd.id='tabdd';dd.className='tabdd';
dd.innerHTML='<button type="button" class="tdb" aria-haspopup="listbox" aria-expanded="false"><span class="tdl"></span><i class="tdc"></i></button><div class="tdm" role="listbox" hidden></div>';
tabs.parentNode.insertBefore(dd,tabs);
const btn=dd.querySelector('.tdb'),menu=dd.querySelector('.tdm'),lab=dd.querySelector('.tdl'),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const txt=c=>c.textContent.replace(/\s+/g,' ').trim();
const sync=()=>{const chips=[...tabs.querySelectorAll('.chip')],on=chips.find(c=>c.classList.contains('on'))||chips[0];
lab.textContent=on?txt(on):'';btn.classList.toggle('hot',chips.some(c=>c!==on&&c.classList.contains('hot')));
menu.innerHTML=chips.map(c=>`<button type="button" class="tdi${c.classList.contains('on')?' on':''}${c.classList.contains('hot')?' hot':''}" data-t="${esc(c.dataset.t)}" role="option"><span>${esc(txt(c))}</span></button>`).join('')};
const shut=()=>{menu.hidden=true;btn.setAttribute('aria-expanded','false')};
btn.onclick=()=>{const open=menu.hidden;menu.hidden=!open;btn.setAttribute('aria-expanded',String(open))};
menu.onclick=e=>{const i=e.target.closest('.tdi');if(!i)return;const c=tabs.querySelector('.chip[data-t="'+i.dataset.t+'"]');if(c)c.click();shut()};
document.addEventListener('click',e=>{if(!dd.contains(e.target))shut()});addEventListener('keydown',e=>{if(e.key=='Escape')shut()});
new MutationObserver(sync).observe(tabs,{subtree:true,childList:true,attributes:true,attributeFilter:['class'],characterData:true});sync()});
