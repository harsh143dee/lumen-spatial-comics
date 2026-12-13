{
 const dialog=$('groqDialog'),key=$('groqKey'),info=$('groqInfo'),note=$('visionNote')
 const send=$('analyzeGroq'),open=$('vision')
 let sponsored=false,selected=null,nonce=0
 const remember=value=>{
   try{if(value)sessionStorage.setItem('lumen.groq',value);else sessionStorage.removeItem('lumen.groq')}catch{}
 }
 $('clearGroq').onclick=()=>{remember('');key.value='';info.textContent='Key removed from this tab.'}
 dialog.onclose=()=>{key.value='';nonce++}
 $('localOnly').onclick=()=>dialog.close()
 $('resetVision').onclick=()=>{
   const s=current()
   delete s.vision;s.engine='Local Smooth Depth'
   reslice(s);mount();refreshStatus();note.textContent='Local depth restored.'
 }
 open.onclick=async()=>{
   if(stack||loading||!current())return
   selected=current()
   const id=++nonce
   $('visionName').textContent=selected.name
   send.disabled=true;$('groqOwn').hidden=true
   info.textContent='Checking availability…'
   dialog.showModal()
   try{
     const response=await fetch('/api/analyze-panel',{cache:'no-store',signal:AbortSignal.timeout(7000)})
     const status=await response.json()
     if(!response.ok||typeof status.sponsored!=='boolean')throw Error()
     if(id!==nonce)return
     sponsored=status.sponsored
     $('groqOwn').hidden=sponsored
     if(!sponsored)try{key.value=sessionStorage.getItem('lumen.groq')||''}catch{}
     info.textContent=sponsored?'Project key · Daily limits apply.':'Uses your Groq account. Leave blank to stay local.'
     send.disabled=false
   }catch{if(id===nonce)info.textContent='Groq server unavailable. Your local preview is ready.'}
 }
 send.onclick=async()=>{
   const secret=sponsored?'':key.value.trim()
   if(!sponsored&&!secret){dialog.close();return}
   if(secret&&!/^[!-~]{8,256}$/.test(secret)){info.textContent='Check your key.';return}
   const s=selected
   if(secret)remember(secret)
   dialog.close();open.disabled=true
   note.textContent='Mapping subjects and dialogue…'
   try{
     const factor=Math.min(1,1024/Math.max(s.art.width,s.art.height))
     const c=surface(Math.max(1,Math.round(s.art.width*factor)),Math.max(1,Math.round(s.art.height*factor)))
     ctx(c).drawImage(s.art,0,0,c.width,c.height)
     const headers={'Content-Type':'application/json'}
     if(secret)headers.Authorization='Bearer '+secret
     const response=await fetch('/api/analyze-panel',{method:'POST',headers,redirect:'error',
       body:JSON.stringify({image_url:c.toDataURL('image/jpeg',.88)}),signal:AbortSignal.timeout(36000)})
     if(response.status===401)remember('')
     if(!response.ok)throw Error()
     const v=await response.json()
     if(!v.background_gradient||!Array.isArray(v.subjects)||!Array.isArray(v.speech_bubbles))throw Error()
     if(!banks[0].includes(s)){note.textContent='Source was replaced.';return}
     s.vision=v;s.engine='Groq Vision Semantic 3D'
     reslice(s)
     if(s===current()){mount();refreshStatus()}
     note.textContent=s.name+' · '+v.subjects.length+' subjects · '+v.speech_bubbles.length+' speech bubbles'
   }catch{
     note.textContent='Groq unavailable. Check your key or quota. Previous preview kept.'
   }finally{open.disabled=false}
 }
}
