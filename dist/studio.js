const viewer=$('viewer'),stage=$('stage'),frame=$('frame'),pins=$('pins')
const statusLine=$('status'),progress=$('progress')
let proMode=false
const banks=[[],[],[],[]],indices=[0,0,0,0],episodeNodes=Array.from($('story').childNodes)
const episodePanels=panels,originalRail=Array.from($('rail').children)
let stack=1,tool='',debug=false,flat=false,exploded=false,auto=false,began=0,reading=null,readerIndex=-1
let worker=null,modelBlocked=false,job=0,loading=false
const current=()=>banks[stack][indices[stack]]
const surface=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const ctx=c=>c.getContext('2d')
const waitPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
function bitmap(data,w,h){
 const c=surface(w,h)
 ctx(c).putImageData(new ImageData(data,w,h),0,0)
 return c
}
function grayscale(values,w,h,alpha=false){
 const data=new Uint8ClampedArray(w*h*4)
 for(let i=0;i<w*h;i++){
   data[4*i]=data[4*i+1]=data[4*i+2]=values[i]
   data[4*i+3]=alpha?values[i]:255
 }
 return bitmap(data,w,h)
}
function analyze(s){
 const ratio=Math.min(1,352/Math.max(s.art.width,s.art.height))
 const w=s.w=Math.max(1,Math.round(s.art.width*ratio)),h=s.h=Math.max(1,Math.round(s.art.height*ratio))
 const c=surface(w,h)
 ctx(c).drawImage(s.art,0,0,w,h)
 s.rgb=ctx(c).getImageData(0,0,w,h).data
 s.bubbles=Planes.bubbles(s.rgb,w,h)
 s.base=Planes.depth(s.rgb,w,h)
 s.engine='Local Smooth Depth'
 reslice(s)
}
function reslice(s){smoothScene(s)}
function compose(s){
 const gpu=s.panel?.querySelector('.layer canvas+canvas')
 const previous=s.panel
 s.panel=Spatial.panel(s.layers);s.panel.classList.add('created')
 s.panel.scene=s;s.panel.style.aspectRatio=s.art.width+'/'+s.art.height
 if(s.shader&&gpu){
   dialogueBounds(s);refreshShader(s,s.shader)
   s.panel.planes[0].append(gpu)
 }else if(s.map)attachShader(s)
 else dialogueBounds(s)
 if(reading?.includes(s)&&!$('reader').hidden){
   const index=reading.indexOf(s);panels[index]=s.panel
   s.panel.classList.toggle('exploded',inspect);previous.replaceWith(s.panel)
 }
}
function makeScene(art,name,index=0){
 return {name,art,index,z:[...Planes.zDefault],strength:.04,edge:.45,detect:true,edits:[]}
}
async function imageCanvas(src,limit=1400){
 const img=new Image()
 img.src=src;await img.decode()
 const scale=Math.min(1,limit/Math.max(img.width,img.height))
 const c=surface(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)))
 ctx(c).drawImage(img,0,0,c.width,c.height)
 return c
}
function stackScene(parts,names,order){
 const {width:w,height:h}=parts[order[0]]
 const art=surface(w,h),s=makeScene(art,names.join(' + '))
 if(order.length===5)s.z=[-40,-12,35,52,70]
 s.visible=order.map(()=>true);s.parts=parts;s.names=names;s.order=order;s.engine='Pro Layer Import'
 s.layers=order.map((i,z)=>{
   const c=surface(w,h),g=ctx(c)
   if(!z){g.fillStyle='#141322';g.fillRect(0,0,w,h)}
   if(i>=0)g.drawImage(parts[i],0,0,w,h)
   ctx(art).drawImage(c,0,0)
   return c
 })
 compose(s);return s
}
async function sample(kind){
 const bg=await imageCanvas('sunset.webp'),hero=await imageCanvas('mira.webp')
 const w=bg.width,h=bg.height,parts=[bg,...Array.from({length:3},()=>surface(w,h))]
 const rail=ctx(parts[1]);rail.fillStyle='#1b1930';rail.fillRect(0,h*.78,w,12)
 for(let i=0;i<5;i++)rail.fillRect((i+.5)*w/5,h*.78,12,h*.22)
 ctx(parts[2]).drawImage(hero,w*.41,h*.1,h,h)
 const g=ctx(parts[3])
 g.beginPath();g.ellipse(w*.225,h*.25,w*.142,h*.113,0,0,Math.PI*2)
 g.fillStyle='#fffefa';g.fill();g.strokeStyle='#201429';g.lineWidth=4;g.stroke()
 g.fillStyle='#201429';g.font='italic bold '+Math.round(w*.027)+'px Arial';g.textAlign='center'
 g.fillText('Dad… can you',w*.225,h*.24);g.fillText('hear me?',w*.225,h*.29)
 const scene=stackScene(parts,['Sunset','Railing','Mira','Dialogue'],[0,1,2,3])
 if(kind===1){
   const fx=surface(w,h),g=ctx(fx)
   for(let i=1;i<27;i++){
     g.fillStyle='#ffdf97bb';g.beginPath();g.arc(w*((i*37)%101)/101,h*(.46+.51*((i*19)%43)/43),i%4+1,0,7);g.fill()
   }
   const original=stackScene([...parts,fx],['Sunset','Railing','Mira','Dialogue','Sparks'],[0,1,2,4,3])
   original.example=0;original.name='The Last Signal';Gallery.original(original);return original
 }
 if(kind)return scene
 const s=makeScene(scene.art,'signal-sample.webp');analyze(s);return s
}
function modelDepth(s){
 if(modelBlocked||typeof Worker==='undefined')return Promise.resolve(null)
 return new Promise(resolve=>{
   const id=++job
   const finish=map=>{
     clearTimeout(timer)
     if(!map){worker?.terminate();worker=null;modelBlocked=true}
     resolve(map)
   }
   const timer=setTimeout(()=>finish(null),22000)
   try{
     worker??=new Worker('depth-worker.js',{type:'module'})
     worker.onerror=e=>{e.preventDefault();finish(null)}
     worker.onmessage=({data})=>{
       if(data.percent!==undefined){progress.value=data.percent;return}
       if(data.id===id)finish(data.map)
     }
     worker.postMessage({id,pixels:s.rgb,w:s.w,h:s.h})
   }catch{finish(null)}
 })
}
let queue=Promise.resolve()
function improve(list){
 queue=queue.then(async()=>{
   for(const s of list){
     if(!banks[0].includes(s))continue
     s.pending=true
     if(s===current())refreshStatus()
     const map=await modelDepth(s)
     s.pending=false
     if(!banks[0].includes(s))continue
     if(!s.vision&&map){
       s.base=Planes.depth(s.rgb,s.w,s.h,map);s.engine='Local Smooth Depth · Depth Anything V2';reslice(s)
     }else if(!s.vision)s.engine='Local Smooth Depth · AI unavailable'
     if(s===current()){mount();refreshStatus()}
   }
 })
}
function refreshStatus(){
 const s=current()
 progress.hidden=!s?.pending||!!s?.vision
 if(!s)return
 $('semantic').hidden=!!stack||proMode
 $('badge').hidden=!!stack
 $('resetVision').hidden=!s.vision
 $('badge').textContent=s.vision?'Groq Vision Semantic 3D':'Local Smooth Depth'
 if(s.pending&&!s.vision){progress.removeAttribute('value');statusLine.textContent='Estimating 3D depth… Local preview ready · '+s.name;return}
 const count=s.edits.filter(e=>e.kind==='pin').length
 statusLine.textContent=s.engine+(s.cropped?' · Bars removed':'')+(s.map?(s.shader&&!s.shader.cpu?' · WebGL':' · Canvas'):'')+' · '+s.name+(count?' · '+count+' pinned':'')
}
async function choose(kind){
 if(loading)return
 stack=kind;debug=flat=exploded=false;setTool('')
 $('autoMode').ariaPressed=String(kind!==1&&kind!==3);$('stackMode').ariaPressed=String(kind===1||kind===3)
 $('proMode').ariaPressed=String(proMode);$('proTools').hidden=!proMode
 $('guide').textContent=kind===3?'Built-in four-layer demo · Original artwork · No fal.ai call':kind===2?'Four PNG layers from fal.ai · Adjust depth or open the inspector.':kind===1?'Drop 2–5 aligned images here, back to front. Use transparent layers above the background.':'Choose one or more flat comics. Each image becomes a separate spatial panel.'
 $('upload').lastChild.textContent=kind===1?'Upload layers':'Upload images'
 $('refine').hidden=$('map').hidden=!!kind
 if(!current()){
   busy(true)
   try{banks[kind]=[await sample(kind)];if(!kind)improve(banks[0])}
   catch{statusLine.textContent='Sample unavailable. Upload a panel to begin.';return}
   finally{busy(false)}
 }
 select(indices[kind])
}
function busy(value){
 loading=value
 for(const id of ['autoMode','stackMode','trySample','proMode','enginePdf','readerPdf','upload','viewPanel','send','portable','save','load','subject','pin','detect','map','explode'])$(id).disabled=value
 $('undo').disabled=value||!current()?.edits.length
}
function startStudio(){choose(stack)}
$('autoMode').onclick=()=>{proMode=false;choose(0)}
$('stackMode').onclick=()=>{proMode=false;choose(1)}
$('upload').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value=''
 if(!files.length)return
 if(files.some(PdfPanels.isPDF)){
   if(files.length===1)openPDF(files[0],false)
   else statusLine.textContent='Select one PDF at a time, separately from image files.'
   return
 }
 if((stack===1||stack===3)&&(files.length<2||files.length>5)){statusLine.textContent='Select 2 to 5 layers together.';return}
 if(files.length>10||files.some(f=>!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20000000)){
   statusLine.textContent='Choose up to 10 JPEG, PNG or WebP images, 20 MB each.';return
 }
 busy(true)
 try{
   const images=[],names=files.map(f=>f.name)
   for(const f of files){
     statusLine.textContent='Preparing '+f.name+'…'
     const url=URL.createObjectURL(f)
     try{images.push(await imageCanvas(url,files.length>4?900:1400))}finally{URL.revokeObjectURL(url)}
   }
   const next=[]
   if(stack===1||stack===3){stack=1;proMode=false;
     const order=files.length===2?[0,-1,1,-1,-1]:files.length===3?[0,1,2,-1,-1]:files.length===4?[0,1,2,-1,3]:[0,1,2,3,4]
     next.push(stackScene(images,names,order))
   }else for(const [i,img] of images.entries()){
     const g=ctx(img);g.globalCompositeOperation='destination-over';g.fillStyle='#fff';g.fillRect(0,0,img.width,img.height)
     const s=makeScene(cropBars(img),names[i],i);s.cropped=s.art!==img;analyze(s);next.push(s)
     await waitPaint()
   }
   if(stack>1)stack=0
   banks[stack]=next;indices[stack]=0;busy(false);await choose(stack)
   if(!stack)improve(next)
 }catch{statusLine.textContent='Unable to decode these images. Try a smaller JPEG, PNG or WebP.'}
 finally{busy(false)}
}
function select(i){
 $('batch').hidden=stack!==0||banks[0].length<2
 indices[stack]=i;Gallery.update();guideMargin();setTool('')
 $('pages').replaceChildren()
 if(banks[stack].length>1)banks[stack].forEach((s,k)=>{
   const b=document.createElement('button')
   b.textContent=s.page?'Page '+s.page:'Panel '+(k+1);b.ariaPressed=String(i===k);b.title=s.name;b.onclick=()=>select(k);$('pages').append(b)
 })
 controls(current(),$('controls'));orderControls();mount();refreshStatus()
}
function controls(s,root){
 root.replaceChildren()
 function slider(title,min,max,value,fn,suffix=''){
   const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output')
   input.type='range';input.min=min;input.max=max;input.value=value;input.setAttribute('aria-label',title)
   const format=()=>suffix==='UV'?(+input.value/1000).toFixed(3)+' UV':input.value+suffix
   input.oninput=()=>{fn(+input.value);out.value=format()}
   out.value=format();label.append(title,out,input);root.append(label)
 }
 slider('Parallax strength',0,80,Math.round(s.strength*1000),v=>{s.strength=v/1000;if(root===$('controls'))$('preset').value=String(v)},'UV')
 ;(s.z.length===5?Spatial.roles:Spatial.names).forEach((n,i)=>{
   slider(n,-40,70,s.z[i],v=>s.z[i]=v,' px')
   if(!s.map){
     const check=document.createElement('input');check.type='checkbox';check.checked=s.visible[i]
     check.setAttribute('aria-label','Show '+n);check.onchange=()=>s.visible[i]=check.checked
     root.lastChild.prepend(check)
   }
 })
 if(root===$('controls'))$('preset').value=String(Math.round(s.strength*1000))
 if(s.shader)slider('Edge clamp',0,100,Math.round(s.edge*100),v=>s.edge=v/100,'%')
}
function orderControls(){
 const root=$('order'),s=current();root.replaceChildren()
 if(!stack)return
 root.innerHTML='<hr><h3>Layer order</h3>'
 s.order.forEach((index,i)=>{
   const select=document.createElement('select'),label=document.createElement('label')
   select.setAttribute('aria-label',(s.z.length===5?Spatial.roles:Spatial.names)[i]+' image')
   if(index===-1)select.add(new Option("Empty","-1"))
   s.names.forEach((name,k)=>select.add(new Option(name,String(k))))
   select.value=index
   select.onchange=()=>{
     const next=+select.value,order=s.order.slice(),from=order.indexOf(next)
     if(next===-1||from===0&&index===-1){select.value=index;return}
     order[from]=index;order[i]=next
     const swapped=stackScene(s.parts,s.names,order)
     Object.assign(swapped,{strength:s.strength,z:s.z,visible:s.visible})
     swapped.example=s.example;swapped.engine=s.engine;swapped.name=s.name;banks[stack][0]=swapped;refreshOrder()
   }
   label.append((s.z.length===5?Spatial.roles:Spatial.names)[i],select);root.append(label)
 })
 function refreshOrder(){select(0)}
}
function resizeFrame(){
 const s=current();if(!s)return
 const ratio=exploded?1.55:s.art.width/s.art.height
 const w=viewer.open?stage.clientWidth*.96:$('preview').clientWidth-34
 const h=viewer.open?stage.clientHeight*.94:innerHeight*.69
 frame.style.width=Math.max(1,Math.min(w,h*ratio))+'px'
 frame.style.aspectRatio=ratio
}
addEventListener('resize',resizeFrame)
new ResizeObserver(resizeFrame).observe(stage)
function mount(){
 const s=current();if(!s||!$('reader').hidden)return
 const showFlat=viewer.open&&flat,showMap=!viewer.open&&debug
 s.panel.classList.toggle('exploded',exploded)
 s.panel.classList.toggle('locked',!!tool)
 $('mount').replaceChildren(showFlat?s.art:showMap?s.map:s.panel)
 $('explode').ariaPressed=$('viewInspect').ariaPressed=String(exploded)
 $('map').ariaPressed=String(debug);$('detect').ariaPressed=String(s.detect)
 $('undo').disabled=!s.edits.length
 $('original').ariaPressed=String(showFlat);$('relief').ariaPressed=String(!showFlat&&!exploded)
 $('orbit').disabled=showFlat||exploded
 $('orbit').ariaPressed=String(auto&&!showFlat&&!exploded)
 $('orbit').textContent=auto&&!showFlat&&!exploded?'Pause motion':'Auto motion'
 $('viewerHint').textContent=showFlat?'Original · No depth effects':exploded?(s.map?'Artwork · Depth map · Dialogue':s.z.length+' independent planes'):auto?'Drag to take control.':'Move your pointer or drag to explore depth.'
 resizeFrame()
}
const viewerCamera=Spatial.camera()
function drawStudio(x,y,now,dt){
 const s=current()
 if(!s||!s.panel.isConnected)return
 if(viewer.open&&auto){
   const t=(now-began)*.0012
   ;[x,y]=viewerCamera(Math.sin(t),Math.sin(.73*t)*.65,dt)
 }
 Spatial.render(s.panel,x,y,Spatial.offset(s.panel.getBoundingClientRect()),motion||viewer.open&&auto)
}
$('map').onclick=()=>{debug=!debug;exploded=false;setTool('');mount()}
$('explode').onclick=$('viewInspect').onclick=()=>{
 exploded=!exploded;flat=debug=false;setTool('');mount()
}
$('viewPanel').onclick=()=>{
 setTool('');flat=exploded=false;auto=motion&&!gyro;began=performance.now()
 $('panelName').textContent=current().name;stage.append(frame)
 viewer.showModal();document.body.classList.add('viewing');mount()
}
$('leaveViewer').onclick=()=>viewer.close()
viewer.onclose=()=>{
 $('preview').append(frame);document.body.classList.remove('viewing')
 flat=auto=exploded=false;mount()
}
$('original').onclick=()=>{flat=true;exploded=false;mount()}
$('relief').onclick=()=>{flat=exploded=false;mount()}
$('orbit').onclick=()=>{auto=!auto;began=performance.now();mount()}
stage.onpointerdown=e=>{auto=false;stage.setPointerCapture(e.pointerId);mount()}
let start=null
function setTool(value){
 tool=value;start=null;pins.replaceChildren()
 pins.classList.toggle('drawing',!!tool)
 for(const id of ['pin','subject'])$(id).ariaPressed=String(id===tool)
 $('tip').textContent=tool?'Drag a box over the '+(tool==='pin'?'dialogue.':'character.'):'Choose a tool, then drag over the subject or dialogue.'
}
for(const id of ['pin','subject'])$(id).onclick=()=>{
 exploded=false;setTool(tool===id?'':id);mount()
}
function point(e){
 const r=pins.getBoundingClientRect()
 return [Lumen.clamp((e.clientX-r.left)/r.width,0,1),Lumen.clamp((e.clientY-r.top)/r.height,0,1)]
}
pins.onpointerdown=e=>{
 if(!tool)return
 pins.setPointerCapture(e.pointerId);start=point(e);pins.replaceChildren(document.createElement('div'))
}
function rectangle(e){
 const [x,y]=point(e),[a,b]=start
 return [Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)]
}
pins.onpointermove=e=>{
 if(!start)return
 const [x,y,w,h]=rectangle(e)
 Object.assign(pins.firstChild.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'})
}
pins.onpointercancel=()=>{setTool('');mount()}
function refine(){
 const s=current(),t=performance.now()
 setTool('');reslice(s);mount();refreshStatus()
 $('tip').textContent='Layers updated in '+Math.round(performance.now()-t)+' ms · '+s.edits.length+' manual edits'
}
pins.onpointerup=e=>{
 if(!start)return
 const rect=rectangle(e)
 if(rect[2]>.005&&rect[3]>.005&&current().edits.length<48)current().edits.push({kind:tool,rect})
 refine()
}
$('undo').onclick=()=>{current().edits.pop();refine()}
$('detect').onclick=()=>{current().detect=!current().detect;refine()}

// The Reader mounts the actual same DOM planes. Returning to Studio moves
// the active scene back to its editing surface, preserving pins and settings.
function restoreReader(){
 if(inspect)$('inspect').click()
 $('readerTools').hidden=!reading
 $('reader').classList.toggle('custom',!!reading)
 document.querySelector('#reader .toolbar small').textContent=reading?'SPATIAL EPISODE':'EPISODE 01'
 document.querySelector('#reader h1').textContent=reading?readerTitle:'The Last Signal'
 document.querySelector('.end small').textContent=reading?'END OF STRIP':'END OF EPISODE 01'
 document.querySelector('.end h1').textContent=reading?readerTitle:'The Last Signal'
 if(!reading){
   panels=episodePanels;$('story').replaceChildren(...episodeNodes);$('rail').replaceChildren(...originalRail)
   return
 }
 panels=reading.map(s=>{
   s.panel.classList.remove('exploded','locked')
   return s.panel
 })
 $('story').replaceChildren(...panels)
 $('rail').replaceChildren(...panels.map((_,i)=>{
   const b=document.createElement('button');b.textContent=String(i+1).padStart(2,'0');b.onclick=()=>jump(i);return b
 }))
 active=0;readerIndex=-1;syncReader()
}
function syncReader(){
 if(reading&&readerIndex!==active){readerIndex=active;controls(reading[active],$('readerDepth'))}
}
$('send').onclick=()=>previewDraft()
$('episode').onclick=()=>openEpisode('')
function download(name,data,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('save').onclick=()=>{
 const {name,z,strength,edge,edits,detect,order}=current()
 download('lumen.spatial.json',JSON.stringify({version:2,name,z,strength,edge,edits,detect,order},null,2),'application/json')
}
$('load').onclick=()=>$('json').click()
$('json').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 try{
   if(f.size>64000)throw Error()
   const text=await f.text(),s=current()
   let p=JSON.parse(text)
   if(p.version===1){
     const old=Lumen.parse(text)
     p={version:2,name:old.source,strength:old.depth*.065,edge:old.edge,z:[-40,-12,42,old.pop*70],detect:true,edits:old.pins.map(rect=>({kind:'pin',rect}))}
   }
   if(p.name!==s.name){statusLine.textContent='Reopen the same source images in the same order first.';return}
   const valid=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
   if(p.version!==2||!Array.isArray(p.z)||p.z.length!==s.z.length||!p.z.every(v=>valid(v,-40,70))||
     !valid(p.strength,0,.08)||!valid(p.edge,0,1)||typeof p.detect!=='boolean'||!Array.isArray(p.edits)||p.edits.length>48)throw Error()
   p.edits.forEach(({kind,rect})=>{
     if(!['pin','subject'].includes(kind))throw Error()
     Lumen.parse(JSON.stringify({version:1,source:s.name,depth:0,edge:0,pop:0,pins:[rect]}))
   })
   if(stack){
     if(!Array.isArray(p.order)||p.order[0]<0||p.order.some(x=>!Number.isInteger(x))||p.order.slice().sort().join()!==s.order.slice().sort().join())throw Error()
     banks[stack][0]=stackScene(s.parts,s.names,p.order);current().name=s.name;current().engine=s.engine;current().example=s.example
   }
   Object.assign(current(),{z:p.z,strength:p.strength,edge:p.edge,detect:p.detect,edits:p.edits})
   if(!stack)reslice(s)
   select(indices[stack])
 }catch{statusLine.textContent='Invalid settings. Choose a Lumen .spatial.json file.'}
}

// Portable export serializes only raster planes, numeric settings and the same
// camera/renderer used above. No model downloads are needed to replay a strip.
async function playStrip(data){
 const story=document.getElementById('strip'),inspect=document.getElementById('inspect')
 let tx=0,ty=0,last=0,enabled=!matchMedia('(prefers-reduced-motion: reduce)').matches,gyro=false,origin
 const camera=Spatial.camera()
 function read(url){
   const img=new Image();img.src=url
   return img.decode().then(()=>{
     const c=document.createElement('canvas');c.width=img.width;c.height=img.height
     c.getContext('2d').drawImage(img,0,0);return c
   })
 }
 for(const [index,s] of data.entries()){
   s.layers=await Promise.all(s.layers.map(read));if(s.map)s.map=await read(s.map)
   const p=s.panel=Spatial.panel(s.layers);p.scene=s;p.classList.add('created')
   p.style.aspectRatio=s.layers[0].width+'/'+s.layers[0].height
   story.append(p);s.index=index;attachShader(s)
 }
 inspect.onclick=()=>{inspect.ariaPressed=String(inspect.ariaPressed!=='true');for(const s of data)s.panel.classList.toggle('exploded',inspect.ariaPressed==='true')}
 const move=document.getElementById('move')
 move.ariaPressed=String(enabled);move.onclick=()=>{move.ariaPressed=String(enabled=!enabled)}
 onpointermove=e=>{if(!gyro){tx=e.clientX/innerWidth*2-1;ty=e.clientY/innerHeight*2-1}}
 const tilt=document.getElementById('tilt')
 tilt.onclick=async()=>{
   if(gyro){gyro=false;tilt.textContent='Tilt';return}
   if(!(await Lumen.sensor(window.DeviceOrientationEvent))){tilt.textContent='Drag instead';return}
   origin=null;gyro=true;tilt.textContent='Tilt on';enabled=true;move.ariaPressed='true'
   setTimeout(()=>{if(gyro&&!origin){gyro=false;tilt.textContent='Drag instead'}},2400)
 }
 addEventListener('deviceorientation',e=>{
   if(!gyro||!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return
   origin??=[e.gamma,e.beta];tx=Lumen.clamp((e.gamma-origin[0])/20);ty=Lumen.clamp((e.beta-origin[1])/20)
 })
 function tick(now){
   const [x,y]=camera(tx,ty,(now-last)/1000);last=now
   for(const {panel} of data){
     const rect=panel.getBoundingClientRect()
     if(rect.bottom>=0&&rect.top<innerHeight)Spatial.render(panel,x,y,Spatial.offset(rect),enabled)
   }
   requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
async function exportHTML(list,packed=false){
 const resources=await Promise.all(['style.css','core.js','planes.js','engine.js'].map(async path=>{
   const response=await fetch(path)
   if(!response.ok)throw Error('Reader assets unavailable')
   return response.text()
 }))
 const css=resources.shift()
 const data=packed?list:list.map(({z,strength,edge,layers,map,visible})=>({z,strength,edge,visible,layers:layers.map(c=>c.toDataURL()),map:map?.toDataURL()}))
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lumen · Spatial strip</title><style>'+css+' header button{font-size:12px;padding:8px}main{padding:20px 0}button[aria-pressed=true]{background:#453b66}</style><header><b>Lumen</b><button id="move">Motion</button><button id="tilt">Tilt</button><button id="inspect">Inspect layers</button></header><main id="strip"></main><script>'+resources.join('\n;\n')+'\n;('+playStrip.toString()+')('+JSON.stringify(data)+')</script></html>'
}
$('portable').onclick=async()=>{
 $('portable').disabled=true
 try{download('Lumen-reader.html',await exportHTML(banks[stack]),'text/html')}
 catch{statusLine.textContent='Export failed. Try a shorter strip from the hosted Engine.'}
 finally{$('portable').disabled=false}
}
requestAnimationFrame(animate)
