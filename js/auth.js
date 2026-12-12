/* EMPLOYEE SIGN-IN, powered by Firebase Authentication (email + password).
   Employees are created by an administrator in the Firebase console (see SETUP-LOGIN.md); nobody can self-register.
   NOTE: this protects the login and portal pages. Static files stay public, so never put confidential data
   in the HTML/JS files themselves; load it from a protected backend (e.g. Firestore with security rules). */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,setPersistence,browserLocalPersistence,browserSessionPersistence,sendPasswordResetEmail,updateProfile} from 'https://www.gstatic.com/firebasejs/12.5.0/firebase-auth.js';
import {getFirestore,collection,addDoc,query,where,orderBy,limit,onSnapshot,doc,getDoc,getDocs,setDoc,updateDoc,deleteDoc,writeBatch,runTransaction,arrayUnion,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js';
const cfg=window.FIREBASE_CONFIG||{},ok=!!cfg.apiKey&&!/YOUR_/.test(cfg.apiKey);
const MSG={'auth/invalid-credential':'Incorrect email or password.','auth/invalid-login-credentials':'Incorrect email or password.','auth/wrong-password':'Incorrect email or password.','auth/user-not-found':'Incorrect email or password.','auth/invalid-email':'Please enter a valid email address.','auth/user-disabled':'This account has been disabled. Please contact the administrator.','auth/too-many-requests':'Too many attempts. Please wait a few minutes and try again.','auth/network-request-failed':'Network error. Please check your connection.'};
const app=ok?initializeApp(cfg):null,auth=ok?getAuth(app):null,db=ok?getFirestore(app):null;
const leaveYear=()=>{const n=new Date();return n.getMonth()>=2?n.getFullYear():n.getFullYear()-1}; /* leave year runs Mar 1 to end of Feb */
const A=window.AUTH={configured:ok,user:null,profile:{},isAdmin:false,isSuper:false,
  get name(){const u=this.user;if(!u)return '';const n=this.fullName()||(u.email||'').split('@')[0].replace(/[._-]+/g,' ');return n.charAt(0).toUpperCase()+n.slice(1)},
  async signIn(email,pass,remember){
    if(!ok)throw new Error('Employee sign-in isn’t set up yet. Please contact the administrator.');
    try{await setPersistence(auth,remember?browserLocalPersistence:browserSessionPersistence);await signInWithEmailAndPassword(auth,email,pass)}
    catch(e){throw new Error(MSG[e.code]||'Sign-in failed. Please try again.')}
  },
  /* requisition slips + liquidation (Firestore "requisitions"; numbers RQ-YYYY-0001 / LQ-YYYY-0001 come from "counters") */
  rq:{
    async next(tx,kind){const y=new Date().getFullYear(),c=doc(db,'counters',kind+'-'+y),s=await tx.get(c),n=(s.exists()?s.data().n:0)+1;tx.set(c,{n});return (kind=='rq'?'RQ-':'LQ-')+y+'-'+String(n).padStart(4,'0')},
    async create(d){const u=A.user;if(d.name&&d.name!==u.displayName)await updateProfile(u,{displayName:d.name});const ref=doc(collection(db,'requisitions'));
      await runTransaction(db,async tx=>{const no=await A.rq.next(tx,'rq');
        tx.set(ref,{uid:u.uid,email:u.email,name:d.name,dept:d.dept,date:d.date,type:d.type,typeOther:d.typeOther||'',lines:d.lines,total:d.total,payee:d.payee,account:d.account||'',no,status:'pending',createdAt:serverTimestamp()})})},
    mine(cb,er){return onSnapshot(query(collection(db,'requisitions'),where('uid','==',A.user.uid)),s=>cb(s.docs.map(x=>({id:x.id,...x.data()}))),er)},
    all(cb,er){return onSnapshot(query(collection(db,'requisitions'),orderBy('createdAt','desc')),s=>cb(s.docs.map(x=>({id:x.id,...x.data()}))),er)},
    decide(id,status,note,who){return updateDoc(doc(db,'requisitions',id),{status,adminNote:note||'',decidedBy:A.user.email,decidedName:(who&&who.name)||A.name,decidedSig:(who&&who.sig)||'',decidedAt:serverTimestamp()})},
    async liquidate(id,d){const ref=doc(db,'requisitions',id);await runTransaction(db,async tx=>{const no=await A.rq.next(tx,'lq');
      tx.update(ref,{liq:{no,lines:d.lines,total:d.total,actual:d.actual,balance:d.balance,status:'submitted',sig:d.sig||'',submittedAt:serverTimestamp()}})})},
    /* the employee confirms receipt of an approved requisition with their signature (once) */
    receive(id,who){return updateDoc(doc(db,'requisitions',id),{receivedSig:who.sig,receivedName:who.name,receivedAt:serverTimestamp()})},
    confirm(id,who){return updateDoc(doc(db,'requisitions',id),{'liq.status':'liquidated','liq.doneBy':A.user.email,'liq.doneName':(who&&who.name)||A.name,'liq.doneSig':(who&&who.sig)||'','liq.doneAt':serverTimestamp()})},
    /* editing: requisition only while pending; liquidation only until an admin confirms it (enforced by firestore.rules) */
    edit(id,d){return updateDoc(doc(db,'requisitions',id),{name:d.name,dept:d.dept,date:d.date,type:d.type,typeOther:d.typeOther||'',lines:d.lines,total:d.total,payee:d.payee,account:d.account||'',editedAt:serverTimestamp()})},
    editLiquidation(id,d){return updateDoc(doc(db,'requisitions',id),{'liq.lines':d.lines,'liq.actual':d.actual,'liq.balance':d.balance,'liq.sig':d.sig||'','liq.editedAt':serverTimestamp()})},
    cancel(id){return deleteDoc(doc(db,'requisitions',id))}},
  /* saves the person's full name (printed under signatures) */
  async setName(n){const u=A.user;n=(n||'').trim();if(u&&n&&n!==u.displayName){await updateProfile(u,{displayName:n});A.profile=A.profile||{};A.profile.name=n;setDoc(doc(db,'directory',u.uid),{name:n,email:u.email},{merge:true}).catch(()=>{});setDoc(doc(db,'users',u.uid),{email:u.email,name:n,lastSeen:serverTimestamp()},{merge:true}).catch(()=>{})}},
  async reset(email){if(ok)await sendPasswordResetEmail(auth,email)},
  async signOut(){if(ok)await signOut(auth)},
  /* event management (collections "events", "eventMedia", "siteSettings"; admins only, see firestore.rules) */
  events:{
    list(cb,er){return onSnapshot(collection(db,'events'),s=>cb(s.docs.map(x=>({id:x.id,...x.data()}))),er)},
    async media(id){const d=await getDoc(doc(db,'eventMedia',id));return d.exists()?(d.data().images||[]):[]},
    async settings(){try{return (await getDoc(doc(db,'siteSettings','events'))).data()||{}}catch(e){return{}}},
    async saveSettings(s){await setDoc(doc(db,'siteSettings','events'),{...s,managed:true},{merge:true})},
    async save(id,data,images){const b=writeBatch(db),d={...data,updatedAt:serverTimestamp(),updatedBy:A.user.email};if(d.createdAt==='NEW')d.createdAt=serverTimestamp();
      b.set(doc(db,'events',id),d,{merge:true});
      if(images.length)b.set(doc(db,'eventMedia',id),{images});else b.delete(doc(db,'eventMedia',id));
      b.set(doc(db,'siteSettings','events'),{managed:true},{merge:true});await b.commit()},
    async patch(id,f){await updateDoc(doc(db,'events',id),{...f,updatedAt:serverTimestamp(),updatedBy:A.user.email})},
    async remove(id){const b=writeBatch(db);b.delete(doc(db,'events',id));b.delete(doc(db,'eventMedia',id));await b.commit()}},
  /* leave requests (Firestore collection "leaveRequests", protected by firestore.rules) */
  leave:{
    async submit(d){const u=A.user;if(d.name&&d.name!==u.displayName)await updateProfile(u,{displayName:d.name});
      return (await addDoc(collection(db,'leaveRequests'),{uid:u.uid,email:u.email,name:d.name,type:d.type,start:d.start,end:d.end,days:d.days,reason:d.reason,status:'pending',createdAt:serverTimestamp()})).id},
    sign(id,png){return updateDoc(doc(db,'leaveRequests',id),{sig:png})},
    mine(cb,er){return onSnapshot(query(collection(db,'leaveRequests'),where('uid','==',A.user.uid)),s=>cb(s.docs.map(x=>({id:x.id,...x.data()}))),er)},
    all(cb,er){return onSnapshot(query(collection(db,'leaveRequests'),orderBy('createdAt','desc')),s=>cb(s.docs.map(x=>({id:x.id,...x.data()}))),er)},
    /* approving also writes a privacy-safe entry (name + dates only, no reason/type) to the team calendar; rejecting removes it */
    async decide(r,status,note,who){const b=writeBatch(db),c=doc(db,'calendar',r.id);
      b.update(doc(db,'leaveRequests',r.id),{status,adminNote:note||'',decidedBy:A.user.email,decidedName:(who&&who.name)||A.name,decidedSig:(who&&who.sig)||'',decidedAt:serverTimestamp()});
      if(status=='approved')b.set(c,{uid:r.uid,name:r.name||r.email,start:r.start,end:r.end,requestId:r.id});else b.delete(c);
      await b.commit()},
    async config(){let s={},o={},p={};
      try{s=(await getDoc(doc(db,'settings','leave'))).data()||{}}catch(e){}
      try{o=(await getDoc(doc(db,'balances',A.user.uid))).data()||{}}catch(e){}
      try{p=(await getDoc(doc(db,'leavePeriod','current'))).data()||{}}catch(e){}
      let an={},sc={};try{an=(await getDoc(doc(db,'settings','announcement'))).data()||{}}catch(e){}try{sc=(await getDoc(doc(db,'settings','security'))).data()||{}}catch(e){}
      const LY=leaveYear(),start=LY+'-03-01',from=p.ly==LY&&p.from?p.from:'',own=o.ly==LY?{...o}:{};delete own.ly;   /* adjustments expire automatically every March 1 */
      return{ann:(an.on&&an.text)||'',idleMin:+sc.idleMin||0,adminEmails:s.adminEmails||[],base:{...((window.LEAVE_CONFIG||{}).allowance||{}),...(s.allowance||{})},own,LY,lo:from>start?from:start,hi:(LY+1)+'-03-01'}},
    /* balances (super admin): add / remove days, history, reset everyone */
    users(cb,er){return onSnapshot(collection(db,'users'),s=>cb(s.docs.map(x=>({uid:x.id,...x.data()}))),er)},
    async adjust(uid,type,allowance,delta,note,name){const LY=leaveYear(),ref=doc(db,'balances',uid),ex=await getDoc(ref),cur=ex.exists()&&ex.data().ly==LY?ex.data():{},b=writeBatch(db);
      b.set(ref,{...cur,ly:LY,[type]:allowance});
      b.set(doc(collection(db,'balanceLog')),{uid,name:name||'',type,delta,allowance,note:note||'',by:A.user.email,byName:A.user.displayName||A.user.email,at:serverTimestamp(),ly:LY});await b.commit()},
    async log(uid){const s=await getDocs(query(collection(db,'balanceLog'),where('uid','==',uid)));return s.docs.map(x=>x.data()).sort((a,b)=>((b.at&&b.at.seconds)||0)-((a.at&&a.at.seconds)||0))},
    async resetAll(){const LY=leaveYear(),n=new Date(),today=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0'),snap=await getDocs(collection(db,'balances')),b=writeBatch(db);
      snap.docs.forEach(d=>b.delete(d.ref));b.set(doc(db,'leavePeriod','current'),{ly:LY,from:today,by:A.user.email,at:serverTimestamp()});
      b.set(doc(collection(db,'balanceLog')),{uid:'*',name:'All employees',type:'(all)',delta:0,allowance:0,note:'Manual reset of all leave balances',by:A.user.email,byName:A.user.displayName||A.user.email,at:serverTimestamp(),ly:LY});await b.commit()},
    overrides(cb,er){return onSnapshot(collection(db,'balances'),s=>{const m={};s.docs.forEach(x=>m[x.id]=x.data());cb(m)},er)},
    calendar(cb,er){return onSnapshot(collection(db,'calendar'),s=>cb(s.docs.map(x=>({id:x.id,...x.data()}))),er)},
    cancel(id){return deleteDoc(doc(db,'leaveRequests',id))}}};
/* "ready" resolves once Firebase has told us whether someone is signed in */
A.ready=new Promise(res=>{
  if(!ok){localStorage.removeItem('rb_session');return res()}
  onAuthStateChanged(auth,async u=>{A.user=u;A.isAdmin=false;A.isSuper=false;
    if(u){let off=false;try{off=(await getDoc(doc(db,'accountStatus',u.uid))).exists()}catch(e){}   /* disabled by a super admin */
      if(off){sessionStorage.setItem('rb_msg','Your account has been disabled. Please contact the administrator.');localStorage.removeItem('rb_session');A.user=null;await signOut(auth);return res()}}
    if(u){try{A.profile=(await getDoc(doc(db,'directory',u.uid))).data()||{}}catch(e){A.profile={}}   /* name / designation / colour / status */
      const dd={email:u.email};if(!A.profile.name&&u.displayName){dd.name=u.displayName;A.profile.name=u.displayName}
      setDoc(doc(db,'directory',u.uid),dd,{merge:true}).catch(()=>{})}   /* people list for chat */
    if(u)setDoc(doc(db,'users',u.uid),{email:u.email,name:A.fullName(),lastSeen:serverTimestamp()},{merge:true}).catch(()=>{});
    if(u){localStorage.setItem('rb_session',JSON.stringify({email:u.email})); /* only used to label the menu link */
      try{const d=await getDoc(doc(db,'admins',u.uid));if(d.exists()){A.isAdmin=true;A.isSuper=String(d.data().role||'').toLowerCase().replace(/[\s_-]/g,'')=='superadmin'}}catch(e){}}   /* admins = documents in the "admins" collection, see SETUP-LEAVE.md */
    else localStorage.removeItem('rb_session');
    res()});
});
/* ---------- audit trail, super admin controls, presence ---------- */
/* NOTE: audit entries are written by this website after each action succeeds; they cannot be edited or deleted, but a
   determined insider could skip logging by calling the database directly. For tamper-proof logging use server functions. */
A.audit=(action,target,detail)=>{const u=(auth&&auth.currentUser)||A.user;if(!ok||!u)return Promise.resolve();
  return addDoc(collection(db,'audit'),{at:serverTimestamp(),uid:u.uid,email:u.email,name:(A.fullName()||u.displayName||'').slice(0,80),action,target:String(target||'').slice(0,60),detail:String(detail||'').slice(0,200)}).catch(()=>{})};
const wrap=(o,n,fn)=>{const f=o[n].bind(o);o[n]=async(...x)=>{const r=await f(...x);try{Promise.resolve(fn(r,...x)).catch(()=>{})}catch(e){}return r}};
const info=async(col,id,f)=>{try{return f((await getDoc(doc(db,col,id))).data()||{})}catch(e){return ''}};
const rqi=id=>info('requisitions',id,d=>(d.no||'')+' · '+(d.name||'')+' · ₱'+(d.total||0));
wrap(A,'signIn',()=>{const u=auth.currentUser;A.audit('login');if(u)setDoc(doc(db,'users',u.uid),{email:u.email,name:A.fullName(),lastSeen:serverTimestamp(),lastLogin:serverTimestamp()},{merge:true}).catch(()=>{})});
{const so=A.signOut.bind(A);A.signOut=async()=>{await A.audit('logout');await so()}}
wrap(A.leave,'submit',(id,d)=>A.audit('leave.submit',id,d.type+' '+d.start+' to '+d.end));
wrap(A.leave,'sign',(_,id)=>A.audit('leave.sign',id,''));
wrap(A.leave,'decide',(_,r,st,note)=>A.audit('leave.'+st,r.id,(r.name||r.email)+': '+r.type+' '+r.start+' to '+r.end+(note?' · '+note:'')));
wrap(A.leave,'cancel',(_,id)=>A.audit('leave.cancel',id,''));
wrap(A.leave,'adjust',(_,uid,type,al,delta,note,name)=>A.audit('balance.adjust',uid,(name||'')+': '+type+' '+(delta>0?'+':'')+delta+' days'+(note?' · '+note:'')));
wrap(A.leave,'resetAll',()=>A.audit('balance.reset','*','All employees'));
wrap(A.rq,'create',(_,d)=>A.audit('requisition.submit','',d.name+': '+d.type+' ₱'+d.total));
wrap(A.rq,'edit',async(_,id)=>A.audit('requisition.edit',id,await rqi(id)));
wrap(A.rq,'decide',async(_,id,st,note)=>A.audit('requisition.'+st,id,(await rqi(id))+(note?' · '+note:'')));
wrap(A.rq,'receive',async(_,id)=>A.audit('requisition.receive',id,await rqi(id)));
wrap(A.rq,'liquidate',async(_,id,d)=>A.audit('liquidation.submit',id,(await rqi(id))+' · spent ₱'+d.actual));
wrap(A.rq,'editLiquidation',async(_,id,d)=>A.audit('liquidation.edit',id,(await rqi(id))+' · spent ₱'+d.actual));
wrap(A.rq,'confirm',async(_,id)=>A.audit('liquidation.confirm',id,await rqi(id)));
wrap(A.rq,'cancel',(_,id)=>A.audit('requisition.cancel',id,''));
/* the person's own name: profile name first (set by them or by a super admin), then their sign-in name */
A.fullName=()=>(A.profile&&A.profile.name)||(A.user&&A.user.displayName)||'';
A.me={
  async save(p){const u=A.user,name=(p.name||'').trim();if(name&&name!==u.displayName)await updateProfile(u,{displayName:name});
    const d={email:u.email,name,color:p.color||'',status:(p.status||'').trim().slice(0,80)};await setDoc(doc(db,'directory',u.uid),d,{merge:true});A.profile={...A.profile,...d};
    setDoc(doc(db,'users',u.uid),{email:u.email,name,lastSeen:serverTimestamp()},{merge:true}).catch(()=>{});A.audit('profile.edit','',name)},
  resetPassword(){return sendPasswordResetEmail(auth,A.user.email)},
  async setStatus(text){const u=A.user;await setDoc(doc(db,'directory',u.uid),{email:u.email,status:String(text).slice(0,80)},{merge:true});A.profile=A.profile||{};A.profile.status=text}
};
/* ---------- chat: company room, channels, direct messages (Firestore "chats" + "messages"; access enforced by firestore.rules) ---------- */
const est=d=>({id:d.id,...d.data({serverTimestamps:'estimate'})});
A.chat={
  async ensureGeneral(){const r=doc(db,'chats','general');try{if(!(await getDoc(r)).exists())await setDoc(r,{type:'group',name:'Company chat',access:'all',createdAt:serverTimestamp()})}catch(e){}},
  /* every room this person may see: open rooms, rooms they are a member of, admin-only rooms (admins), all channels (super admins) */
  rooms(cb,er){const u=A.user,src={},push=k=>s=>{src[k]=s.docs.map(est);const m={};Object.values(src).flat().forEach(x=>m[x.id]=x);cb(Object.values(m))},C=collection(db,'chats'),un=[
    onSnapshot(query(C,where('access','==','all')),push('a'),er),onSnapshot(query(C,where('members','array-contains',u.uid)),push('m'),er)];
    if(A.isAdmin)un.push(onSnapshot(query(C,where('access','==','admins')),push('d'),er));if(A.isSuper)un.push(onSnapshot(query(C,where('type','==','channel')),push('s'),er));return()=>un.forEach(f=>f())},
  messages(id,n,cb,er){return onSnapshot(query(collection(db,'chats',id,'messages'),orderBy('at','desc'),limit(n)),s=>cb(s.docs.map(est).reverse()),er)},
  async send(id,text){const u=A.user,name=(A.fullName()||(u.email||'').split('@')[0]).slice(0,80),b=writeBatch(db);
    b.set(doc(collection(db,'chats',id,'messages')),{uid:u.uid,name,text,at:serverTimestamp()});b.update(doc(db,'chats',id),{lastAt:serverTimestamp(),lastText:text.slice(0,120),lastBy:name,lastUid:u.uid});await b.commit()},
  editMessage(id,mid,text){return updateDoc(doc(db,'chats',id,'messages',mid),{text,editedAt:serverTimestamp()})},   /* messages can be edited by their sender, never deleted */
  roles(cb,er){return onSnapshot(collection(db,'admins'),s=>{const m={};s.docs.forEach(d=>{m[d.id]=String(d.data().role||'').toLowerCase().replace(/[\s_-]/g,'')=='superadmin'?'superadmin':'admin'});cb(m)},er)},
  directory(cb,er){return onSnapshot(collection(db,'directory'),s=>cb(s.docs.map(d=>({uid:d.id,...d.data()}))),er)},
  async openDm(other){const m=[A.user.uid,other.uid].sort(),id='dm_'+m[0]+'_'+m[1],r=doc(db,'chats',id);if(!(await getDoc(r)).exists())await setDoc(r,{type:'dm',name:'',access:'members',members:m,createdAt:serverTimestamp()});return id},
  async createChannel(d){const r=doc(collection(db,'chats'));await setDoc(r,{type:'channel',name:d.name,desc:d.desc||'',access:d.access,members:d.access=='members'?d.members:[],createdBy:A.user.email,createdAt:serverTimestamp()});A.audit('chat.channel.create',r.id,d.name+' ('+d.access+')');return r.id},
  async updateChannel(id,d){await updateDoc(doc(db,'chats',id),{name:d.name,desc:d.desc||'',access:d.access,members:d.access=='members'?d.members:[]});A.audit('chat.channel.edit',id,d.name+' ('+d.access+')')},
  async deleteChannel(id,name){await deleteDoc(doc(db,'chats',id));A.audit('chat.channel.delete',id,name)},
  readState(cb){return onSnapshot(doc(db,'chatRead',A.user.uid),s=>cb(s.data({serverTimestamps:'estimate'})||{}),()=>{})},
  markRead(id){return setDoc(doc(db,'chatRead',A.user.uid),{[id]:serverTimestamp()},{merge:true}).catch(()=>{})}
};
/* ---------- daily tracker (collection "tracker", one document per person per day: <uid>_<YYYY-MM-DD>) ---------- */
A.tracker={
  async get(date){const s=await getDoc(doc(db,'tracker',A.user.uid+'_'+date));return s.exists()?{id:s.id,...s.data()}:null},
  async create(d){await setDoc(doc(db,'tracker',A.user.uid+'_'+d.date),{uid:A.user.uid,name:d.name,designation:d.designation||'',date:d.date,status:d.status,particular:d.particular,remarks:[],createdAt:serverTimestamp()});A.audit('tracker.submit',d.date,d.status+' · '+d.particular.slice(0,100))},
  update(date,d){return updateDoc(doc(db,'tracker',A.user.uid+'_'+date),{status:d.status,particular:d.particular,editedAt:serverTimestamp()})},
  addRemark(date,t){return updateDoc(doc(db,'tracker',A.user.uid+'_'+date),{remarks:arrayUnion({t:t.slice(0,300),at:new Date().toISOString()}),editedAt:serverTimestamp()})},
  mine(cb,er){return onSnapshot(query(collection(db,'tracker'),where('uid','==',A.user.uid)),s=>cb(s.docs.map(est)),er)},
  day(date,cb,er){return onSnapshot(query(collection(db,'tracker'),where('date','==',date)),s=>cb(s.docs.map(est)),er)},
  range(from,to,cb,er){return onSnapshot(query(collection(db,'tracker'),where('date','>=',from),where('date','<=',to)),s=>cb(s.docs.map(est)),er)},
  async month(from,to){const s=await getDocs(query(collection(db,'tracker'),where('date','>=',from),where('date','<=',to)));return s.docs.map(est)}
};
A.admin={
  /* a super admin sets a person's name (welcome name) and designation (shown next to their name in chat) */
  async setProfile(u,d){await setDoc(doc(db,'directory',u.uid),{name:d.name,designation:d.designation||''},{merge:true});A.audit('profile.admin',u.uid,d.name+(d.designation?' · '+d.designation:''))},
  roles(cb,er){return onSnapshot(collection(db,'admins'),s=>{const m={};s.docs.forEach(d=>m[d.id]=d.data());cb(m)},er)},
  status(cb,er){return onSnapshot(collection(db,'accountStatus'),s=>{const m={};s.docs.forEach(d=>m[d.id]=d.data());cb(m)},er)},
  /* disabling = a record in "accountStatus"; firestore.rules then refuse every read/write for that person */
  async setStatus(u,off,note){const ref=doc(db,'accountStatus',u.uid);
    if(off)await setDoc(ref,{disabled:true,by:A.user.email,byName:A.user.displayName||A.user.email,at:serverTimestamp(),note:(note||'').slice(0,200),email:u.email||'',name:u.name||''});else await deleteDoc(ref);
    A.audit(off?'account.disable':'account.enable',u.uid,(u.name||u.email||'')+(off&&note?' · '+note:''))},
  async setRole(u,role){const ref=doc(db,'admins',u.uid);if(role=='employee')await deleteDoc(ref);else await setDoc(ref,{role});A.audit('role.change',u.uid,(u.name||u.email||'')+' to '+role)},
  async auditLog(n){const s=await getDocs(query(collection(db,'audit'),orderBy('at','desc'),limit(n)));return s.docs.map(x=>({id:x.id,...x.data()}))},
  async getSettings(){let a={},s={};try{a=(await getDoc(doc(db,'settings','announcement'))).data()||{}}catch(e){}try{s=(await getDoc(doc(db,'settings','security'))).data()||{}}catch(e){}return{ann:a,sec:s}},
  async saveAnnouncement(text,on){await setDoc(doc(db,'settings','announcement'),{text,on,by:A.user.email,at:serverTimestamp()});A.audit('settings.announcement','',on?'shown: '+text.slice(0,100):'hidden')},
  async saveSecurity(idleMin){await setDoc(doc(db,'settings','security'),{idleMin});A.audit('settings.security','','auto sign-out '+(idleMin?idleMin+' min':'off'))},
  async saveLeave(allowance,adminEmails){await setDoc(doc(db,'settings','leave'),{allowance,adminEmails},{merge:true});A.audit('settings.leave','',Object.entries(allowance).map(([k,v])=>k+' '+v).join(', ').slice(0,180))}
};
/* presence: while the portal is open and visible, check in every 2 minutes; also notices if the account got disabled */
if(ok){const off=async()=>{try{const u=auth.currentUser;if(u&&(await getDoc(doc(db,'accountStatus',u.uid))).exists()){sessionStorage.setItem('rb_msg','Your account has been disabled. Please contact the administrator.');await signOut(auth);location.replace('login.html')}}catch(e){}};
  const beat=()=>{const u=auth.currentUser;if(!u||document.visibilityState!='visible')return;setDoc(doc(db,'users',u.uid),{email:u.email,name:A.fullName(),lastSeen:serverTimestamp()},{merge:true}).catch(e=>{if(e&&e.code=='permission-denied')off()})};
  setInterval(beat,120000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='visible')beat()})}
dispatchEvent(new Event('rb-auth'));
