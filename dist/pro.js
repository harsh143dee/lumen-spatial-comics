// Only confidently flat, monochrome borders are removed. Do not crop a night scene.
function barBounds(data,w,h){
 function line(horizontal,j){
   const length=horizontal?w:h
   let dark=0,white=0
   for(let t=0;t<length;t++){
     const i=4*(horizontal?j*w+t:t*w+j)
     if(data[i+3]>248&&Math.max(data[i],data[i+1],data[i+2])<=14)dark++
     else if(data[i+3]>248&&Math.min(data[i],data[i+1],data[i+2])>=241)white++
   }
   return Math.max(dark,white)/length
 }
 function edge(horizontal,end){
   const n=horizontal?h:w
   let i=0
   const ink=k=>line(horizontal,end?n-1-k:k)
   while(i<n*.32&&ink(i)>.987)i++
   return i>=Math.max(2,n*.008)&&i<n*.32&&ink(i)<.92?i:0
 }
 const l=edge(false,false),r=edge(false,true),t=edge(true,false),b=edge(true,true)
 return [l,t,w-l-r,h-t-b]
}
if(typeof module!=='undefined')module.exports={barBounds}
function cropBars(img){
 const {width:w,height:h}=img
 const [x,y,width,height]=barBounds(ctx(img).getImageData(0,0,w,h).data,w,h)
 if(width===w&&height===h)return img
 const c=surface(width,height)
 ctx(c).drawImage(img,x,y,width,height,0,0,width,height)
 return c
}
if(typeof document!=='undefined'){
 const modal=$('proDialog'),sessionKey='lumen.fal',run=$('runPro'),note=$('proNote')
 let selected,sponsored=false,pending=false,ready=false
 function notice(text,step=0){
   note.textContent=text
   $('proProgress').hidden=!step;$('proProgress').value=step
 }
 function stored(){
   try{return sessionStorage.getItem(sessionKey)||''}catch{return ''}
 }
 function remember(value){
   try{if(value)sessionStorage.setItem(sessionKey,value);else sessionStorage.removeItem(sessionKey)}catch{}
 }
 $('trySample').onclick=async()=>{
   if(loading)return
   if(!proMode){busy(true);try{const s=await sample(stack===3?3:stack?1:0);banks[stack]=[s];indices[stack]=0;select(0);if(!stack)improve([s])}finally{busy(false)}return}
   busy(true)
   try{
     if(!banks[3].length){
       const s=await sample(3);s.engine='Local showcase · Pre-layered';banks[3]=[s]
     }
     busy(false);await choose(3)
     if(proMode&&!pending)notice('Local four-layer sample. No cloud request or charge.')
   }catch{statusLine.textContent='The sample could not be loaded.'}
   finally{busy(false)}
 }
 $('proMode').onclick=async()=>{
   proMode=true
   if(!pending)notice('Choose a panel or try the sample. Only a confirmed generation sends an image to fal.ai.')
   await choose(stack===1?0:stack)
 }
 $('showPro').onclick=()=>choose(2)
 $('cancelPro').onclick=()=>modal.close()
 $('forgetKey').onclick=()=>{remember('');$('falKey').value='';$('billing').textContent='Key removed from this tab.'}
 modal.onclose=()=>{$('falKey').value='';ready=false}
 run.onclick=async()=>{
   if(!current()||pending||loading)return
   selected=current()
   $('chosen').textContent=selected.name
   $('billing').textContent='Checking server availability…'
   $('confirmPro').disabled=true;$('ownKey').hidden=true
   modal.showModal()
   try{
     const r=await fetch('/api/decompose',{cache:'no-store',signal:AbortSignal.timeout(9000)})
     if(!r.ok)throw Error()
     const info=await r.json()
     if(typeof info.sponsored!=='boolean'||!modal.open)throw Error()
     sponsored=info.sponsored
     $('ownKey').hidden=sponsored
     if(!sponsored)$('falKey').value=stored()
     $('billing').textContent=sponsored?'Billed to the project. Daily limits apply.':'Billed to your fal account. Cost varies by image and token usage.'
     ready=true;$('confirmPro').disabled=false
   }catch{
     $('billing').textContent='Pro server unavailable. Use Instant Local or Try Sample Panel.'
   }
 }
 async function layer(url,signal){
   const parsed=new URL(url)
   if(parsed.protocol!=='https:'||!/(^|\.)fal\.media$/.test(parsed.hostname))throw Error()
   const r=await fetch(parsed,{credentials:'omit',referrerPolicy:'no-referrer',signal})
   if(!r.ok)throw Error()
   const blob=await r.blob()
   if(blob.size>16000000||blob.type!=='image/png')throw Error()
   const local=URL.createObjectURL(blob)
   try{return await imageCanvas(local,1600)}finally{URL.revokeObjectURL(local)}
 }
 $('confirmPro').onclick=async()=>{
   if(!ready||pending)return
   const key=sponsored?'':$('falKey').value.trim()
   if(!sponsored&&!/^[!-~]{8,256}$/.test(key)){$('billing').textContent='Enter a valid fal.ai key or cancel to stay local.';return}
   if(key)remember(key)
   const source=selected
   modal.close();pending=true;run.disabled=true
   const signal=AbortSignal.timeout(230000)
   try{
     notice('1 / 3 · Preparing cropped panel…',1)
     await waitPaint()
     const image_url=source.art.toDataURL('image/jpeg',.94)
     const headers={'Content-Type':'application/json'}
     if(key)headers.Authorization='Bearer '+key
     notice('2 / 3 · AI separating layers and inpainting the background…',2)
     const r=await fetch('/api/decompose',{method:'POST',headers,signal,redirect:'error',body:JSON.stringify({image_url})})
     const data=await r.json()
     if(!r.ok){
       if(r.status===401)remember('')
       notice(data.error||'Pro unavailable. Instant Local remains ready.')
       return
     }
     if(data.layers?.length!==4)throw Error()
     notice('3 / 3 · Aligning the four PNG layers…',3)
     const parts=await Promise.all(data.layers.map(url=>layer(url,signal)))
     if(parts.some(c=>c.width!==parts[0].width||c.height!==parts[0].height))throw Error()
     const result=stackScene(parts,Spatial.names,[0,1,2,3])
     result.name=source.name+' · Pro';result.engine='Nano Banana 3';result.art=source.art
     banks[2]=[result];$('showPro').hidden=false
     notice('Four layers ready. Inspect the result or export the reader to keep it.')
     if(proMode&&current()===source&&!loading&&!viewer.open&&$('reader').hidden)await choose(2)
   }catch{
     notice('Could not load the complete result. Check fal history before retrying. Your local panel is still here.')
   }finally{pending=false;run.disabled=false}
 }
}
