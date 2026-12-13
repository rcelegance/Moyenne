/* KOASKOL – Facteur : départ des envois en attente quand l'application est fermée
   (Background Sync : Chrome Android, application installée).
   À AJOUTER dans sw.js, sur une ligne en haut :   importScripts("sw-facteur.js");
   Ce fichier ne lit, n'efface ni ne remplace aucune donnée du CEG :
   il prend les envois déjà chiffrés rangés par KOASKOL, les dépose, puis les marque « partis ». */
(function(){
  const NOM="koaskol-facteur", ATT=3*3600*1000;
  function base(){ return new Promise((ok,ko)=>{ const r=indexedDB.open(NOM,1);
    r.onupgradeneeded=()=>{ const d=r.result; if(!d.objectStoreNames.contains("q")) d.createObjectStore("q",{keyPath:"id"}); if(!d.objectStoreNames.contains("cfg")) d.createObjectStore("cfg"); };
    r.onsuccess=()=>ok(r.result); r.onerror=()=>ko(r.error); }); }
  function lire(db,st,cle){ return new Promise((ok,ko)=>{ const s=db.transaction(st,"readonly").objectStore(st); const r=cle===undefined?s.getAll():s.get(cle); r.onsuccess=()=>ok(r.result); r.onerror=()=>ko(r.error); }); }
  function marquer(db,id,via){ return new Promise(ok=>{ const tx=db.transaction("q","readwrite"), st=tx.objectStore("q"), g=st.get(id);
    g.onsuccess=()=>{ const x=g.result; if(x&&x.etat==="att"){ x.etat="dep"; x.dep=Date.now(); x.via=via; delete x.err; st.put(x); } }; tx.oncomplete=()=>ok(); tx.onabort=()=>ok(); tx.onerror=()=>ok(); }); }
  function noter(db,id,err){ return new Promise(ok=>{ const tx=db.transaction("q","readwrite"), st=tx.objectStore("q"), g=st.get(id);
    g.onsuccess=()=>{ const x=g.result; if(x){ x.err=String(err).slice(0,90); x.ess=(x.ess||0)+1; x.essT=Date.now(); st.put(x); } }; tx.oncomplete=()=>ok(); tx.onabort=()=>ok(); tx.onerror=()=>ok(); }); }
  async function jeton(c){ const r=await fetch("https://securetoken.googleapis.com/v1/token?key="+c.key,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=refresh_token&refresh_token="+encodeURIComponent(c.rt)});
    const j=await r.json().catch(()=>({})); if(!r.ok||!j.id_token) throw new Error("jeton refusé"); return j.id_token; }
  function uid(){ return Math.random().toString(36).slice(2)+Date.now().toString(36); }
  async function deposer(c,it,r){ const name="projects/"+c.proj+"/databases/(default)/documents/boites/"+r.u+"/msgs/"+uid()+uid();
    const x=await fetch("https://firestore.googleapis.com/v1/projects/"+c.proj+"/databases/(default)/documents:commit",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+it},
      body:JSON.stringify({writes:[{update:{name,fields:{c:{stringValue:r.env.c},iv:{stringValue:r.env.iv},k:{stringValue:r.env.k}}},updateTransforms:[{fieldPath:"t",setToServerValue:"REQUEST_TIME"}],currentDocument:{exists:false}}]})});
    if(!x.ok) throw new Error("HTTP "+x.status); }
  async function partir(){ const db=await base(); const c=await lire(db,"cfg","cfg"); if(!c||!c.key||!c.proj||!c.rt) return;
    const t0=Date.now(); const L=((await lire(db,"q"))||[]).filter(r=>r&&r.etat==="att"&&r.u&&r.env&&!(r.src==="moi"&&r.donne&&t0-r.donne<ATT)); if(!L.length) return;
    const it=await jeton(c); let rate=0;
    for(const r of L){ try{ await deposer(c,it,r); await marquer(db,r.id,"fb"); }catch(e){ rate++; await noter(db,r.id,e&&e.message||e); } }
    if(rate) throw new Error(rate+" envoi(s) à réessayer"); }   /* le navigateur réessaiera plus tard */
  self.addEventListener("sync",e=>{ if(e.tag==="koaskol-facteur") e.waitUntil(partir()); });
  self.__kfPartir=partir;   /* pour les tests */
})();
