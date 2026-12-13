// The portable schema contains pixels and bounded numeric settings only.
const Episodes=(()=>{
 const limit=180*1024*1024
 const check=ok=>{if(!ok)throw Error('Invalid or oversized Lumen episode')}
 function snapshot(s){
   return {name:s.name.slice(0,240),z:[...s.z],strength:s.strength,edge:s.edge,
     visible:s.visible?.slice()||s.z.map(()=>true),layers:s.layers.map(c=>c.toDataURL('image/png')),
     map:s.map?.toDataURL('image/png')||null}
 }
 function create(title,panels){
   const e={format:'lumen',version:1,title:title.trim()||'Untitled episode',panels:panels.slice()}
   return validate(e)
 }
 function validate(e){
   check(e?.format==='lumen'&&e.version===1&&typeof e.title==='string'&&e.title.trim()&&e.title.length<=90)
   check(Array.isArray(e.panels)&&e.panels.length&&e.panels.length<=50)
   const num=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h
   let size=0,pixels=0
   function png(url){
     check(typeof url==='string'&&(size+=url.length)<limit&&url.startsWith('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg')&&!/[^a-zA-Z0-9+/=]/.test(url.slice(22)))
     const bytes=atob(url.slice(22,54))
     const dim=i=>[0,1,2,3].reduce((n,k)=>256*n+bytes.charCodeAt(i+k),0)
     const w=dim(16),h=dim(20)
     check(num(w,1,1600)&&num(h,1,1600)&&(pixels+=w*h)<=96000000)
     return w+'x'+h
   }
   for(const p of e.panels){
     check(typeof p.name==='string'&&p.name.length<=240&&num(p.strength,0,.08)&&num(p.edge,0,1))
     check(Array.isArray(p.layers)&&[3,4,5].includes(p.layers.length))
     const n=Math.max(4,p.layers.length)
     check(Array.isArray(p.z)&&p.z.length===n&&p.z.every(x=>num(x,-40,70)))
     check(Array.isArray(p.visible)&&p.visible.length===n&&p.visible.every(x=>typeof x==='boolean'))
     const dims=p.layers.map(png)
     if(p.layers.length===3)check(png(p.map)===dims[1]&&dims[0]===dims[2])
     else check(p.map===null&&dims.every(x=>x===dims[0]))
   }
   return e
 }
 function move(items,i,delta){
   const j=i+delta
   if(i>=0&&i<items.length&&j>=0&&j<items.length)items.splice(j,0,items.splice(i,1)[0])
 }
 function storage(){
   const db=new Promise((resolve,reject)=>{
     const req=indexedDB.open('lumen-episodes',1)
     req.onupgradeneeded=()=>{for(const k of ['catalog','episodes'])req.result.createObjectStore(k)}
     req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result)
   })
   async function transaction(write,op){
     const connection=await db
     return new Promise((resolve,reject)=>{
       const tx=connection.transaction(['catalog','episodes'],write?'readwrite':'readonly')
       tx.onabort=()=>reject(tx.error)
       const request=op(tx.objectStore('catalog'),tx.objectStore('episodes'))
       tx.oncomplete=()=>resolve(request.result)
     })
   }
   return {
     list:()=>transaction(false,c=>c.getAll()),
     get:id=>transaction(false,(_,e)=>e.get(id)),
     save:episode=>{
       validate(episode)
       const id=crypto.randomUUID()
       return transaction(true,(c,e)=>{c.put({id,title:episode.title,time:Date.now()},id);return e.put(episode,id)})
     },
     remove:id=>transaction(true,(c,e)=>{c.delete(id);return e.delete(id)})
   }
 }
 return {limit,create,validate,snapshot,move,storage}
})()
if(typeof module!=='undefined')module.exports=Episodes
