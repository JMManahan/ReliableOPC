/* Public pages: loads events that admins manage in the portal (Firestore) using the plain REST API, no SDK needed.
   If Firebase isn't configured, is unreachable, or no events have been managed yet, pages fall back to js/events-data.js. */
(()=>{const val=v=>{const k=Object.keys(v)[0],x=v[k];return k=='stringValue'||k=='booleanValue'||k=='timestampValue'?x:k=='integerValue'||k=='doubleValue'?+x:k=='arrayValue'?(x.values||[]).map(val):k=='mapValue'?dec(x.fields||{}):null};
const dec=f=>Object.fromEntries(Object.entries(f||{}).map(([a,b])=>[a,val(b)]));
const C=window.FIREBASE_CONFIG||{},ok=!!C.apiKey&&!/YOUR_/.test(C.apiKey),base=ok?`https://firestore.googleapis.com/v1/projects/${C.projectId}/databases/(default)/documents`:'',key='?key='+C.apiKey;
const toEv=doc=>{const d=dec(doc.fields);return{id:doc.name.split('/').pop(),t:d.title||'',c:d.category||'Other',d:d.date||'1970-01-01',dp:d.dateLabel||'',loc:d.location||'',desc:d.summary||'',body:d.body&&d.body.length?d.body:null,hl:d.highlights&&d.highlights.length?d.highlights:null,img:d.cover||'',gal:[],feat:!!d.featured,link:d.link||'',linkLabel:d.linkLabel||'',hg:!!d.hasGallery,fs:1}};
let P;window.loadEvents=()=>P||(P=ok?Promise.race([(async()=>{try{
  const [q,s]=await Promise.all([
    fetch(base+':runQuery'+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:'events'}],where:{fieldFilter:{field:{fieldPath:'published'},op:'EQUAL',value:{booleanValue:true}}}}})}).then(r=>r.ok?r.json():Promise.reject()),
    fetch(base+'/siteSettings/events'+key).then(r=>r.ok?r.json():null).catch(()=>null)]);
  const st=s&&s.fields?dec(s.fields):{};return{managed:!!st.managed,settings:st,list:q.filter(x=>x.document).map(x=>toEv(x.document))}}catch(e){return null}})(),new Promise(r=>setTimeout(()=>r(null),6000))]):Promise.resolve(null));
window.loadMedia=async id=>{try{const r=await fetch(base+'/eventMedia/'+encodeURIComponent(id)+key);if(!r.ok)return[];const d=dec((await r.json()).fields);return Array.isArray(d.images)?d.images:[]}catch(e){return[]}};
})();
