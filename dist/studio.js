// A compact relief renderer. The green channel stores a feathered protection mask.
const vert=`attribute vec2 p; varying vec2 uv;
void main(){uv=vec2(.5+p.x*.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`
const frag=`precision mediump float;
varying vec2 uv;
uniform sampler2D artwork,field;
uniform vec2 tilt;
uniform float depth,pop,edge,debug;
void main(){
 vec2 m=texture2D(field,uv).rg;
 vec2 delta=tilt*.035;
 float lock=max(m.g,texture2D(field,uv-delta*pop).g);
 vec2 border=min(uv,1.-uv);
 float taper=smoothstep(0.,.001+.1*edge,min(border.x,border.y));
 vec2 displaced=uv-delta*mix((m.r-.35)*depth,pop,lock)*taper;
 vec4 color=texture2D(artwork,clamp(displaced,vec2(.001),vec2(.999)));
 gl_FragColor=mix(color,vec4(m.r,m.r,m.r,1.)+vec4(0.,0.,lock*.6,0.),debug);
}`
let canvas=$('gl')
const frame=$('frame'),pins=$('pins'),statusLine=$('status')
const config={version:1,source:'signal-sample.webp',pins:[],depth:.62,pop:.75,edge:.45}
let renderer,loaded=false,debug=false,drawing=false,start,box,lastFrame='',generation=0
const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
let art=surface(1,1),field=surface(160,160),heights
function webgl(){
 const gl=canvas.getContext('webgl',{alpha:false})
 if(!gl)return null
 const program=gl.createProgram()
 for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,source);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)
 const a=gl.getAttribLocation(program,'p')
 gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a)
 const u=Object.fromEntries(['artwork','field','depth','pop','edge','tilt','debug'].map(k=>[k,gl.getUniformLocation(program,k)]))
 for(const [i,name] of ['artwork','field'].entries()){
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
   for(const t of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,t,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.uniform1i(u[name],i)
 }
 return {
   update(i,c){
     gl.activeTexture(gl.TEXTURE0+i)
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)
   },
   draw(x,y){
     gl.viewport(0,0,canvas.width,canvas.height)
     gl.uniform2f(u.tilt,x,y)
     for(const key of ['depth','pop','edge'])gl.uniform1f(u[key],config[key])
     gl.uniform1f(u.debug,+debug);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
   }
 }
}
function resizeFrame(){
 const ratio=art.width/art.height
 const expanded=viewer.open
 const w=expanded?stage.clientWidth*.94:$('preview').clientWidth-42
 const h=expanded?stage.clientHeight*.94:innerHeight*.72
 frame.style.width=Math.max(1,Math.min(w,h*ratio))+'px'
 frame.style.aspectRatio=ratio
}
addEventListener('resize',resizeFrame)
function rebuild(){
 const ctx=field.getContext('2d'),im=ctx.createImageData(160,160)
 heights.forEach((v,i)=>{
   const x=(i%160+.5)/160,y=(Math.floor(i/160)+.5)/160
   let mask=0
   for(const [l,t,w,h] of config.pins){
     const d=Math.max(l-x,x-l-w,t-y,y-t-h)
     mask=Math.max(mask,Lumen.clamp(1-d*22,0,1))
   }
   im.data.set([v,mask*255,v,255],4*i)
 })
 ctx.putImageData(im,0,0);renderer?.update(1,field);lastFrame=''
 $('undo').disabled=!config.pins.length
 statusLine.textContent=(renderer?'WebGL':'Canvas fallback')+' · '+config.pins.length+' pinned · '+config.source
}
function drawStudio(x,y){
 if(!loaded)return
 if(viewer.open){
   if(flat)return
   if(auto){
     const phase=(performance.now()-began)*.0011
     x=.86*Math.sin(phase);y=.52*Math.sin(phase*.73)
   }else if(!gyro){
     x=Lumen.spring(px,targetX,1/60);y=Lumen.spring(py,targetY,1/60)
   }
   const amount=Math.max(config.depth,config.pins.length?config.pop:0)
   frame.style.transform='perspective(1400px) rotateY('+(x*6*amount)+'deg) rotateX('+(-y*5*amount)+'deg)'
 }
 if(drawing)x=y=0
 const key=[x.toFixed(3),y.toFixed(3),debug].join()
 if(lastFrame===key)return
 lastFrame=key
 if(renderer)return renderer.draw(x,y)
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 if(debug){ctx.drawImage(field,0,0,w,h);return}
 // Software fallback uses a low-resolution mesh of translated tiles.
 ctx.drawImage(art,0,0,w,h)
 const data=field.getContext('2d').getImageData(0,0,160,160).data
 for(let j=0;j<40;j++)for(let i=0;i<40;i++){
   const k=((4*j+2)*160+4*i+2)*4,m=data[k+1]/255
   const d=.035*((data[k]/255-.35)*config.depth*(1-m)+m*config.pop)*Math.min(1,Math.min(i,j,39-i,39-j)/(1+config.edge*4))
   ctx.drawImage(art,w*Lumen.clamp(i/40-x*d,0,.975),h*Lumen.clamp(j/40-y*d,0,.975),w/40,h/40,w*i/40,h*j/40,w/40+.5,h/40+.5)
 }
}
async function openArt(src,name){
 const id=++generation
 $('viewPanel').disabled=true
 try{
   const img=new Image();img.src=src;await img.decode()
   if(id!==generation)return
   const scale=Math.min(1,1800/Math.max(img.width,img.height))
   const temp=surface(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)))
   temp.getContext('2d').drawImage(img,0,0,temp.width,temp.height)
   if(src==='sunset.webp'){
     const character=new Image();character.src='mira.webp';await character.decode()
     if(id!==generation)return
     const brush=temp.getContext('2d')
     brush.drawImage(character,640,104,1040,1040)
     brush.beginPath();brush.ellipse(343,250,218,116,0,0,Math.PI*2)
     brush.fillStyle='#fffefa';brush.fill()
     brush.strokeStyle='#201429';brush.lineWidth=4;brush.stroke()
     brush.fillStyle='#201429';brush.font='italic bold 42px Arial';brush.textAlign='center'
     brush.fillText('Dad… can you',343,242);brush.fillText('hear me?',343,291)
   }
   const ctx=field.getContext('2d',{willReadFrequently:true})
   ctx.clearRect(0,0,160,160);ctx.drawImage(temp,0,0,160,160)
   heights=Lumen.estimate(ctx.getImageData(0,0,160,160).data,160,160)
   art=temp;canvas.width=art.width;canvas.height=art.height
   config.source=name;config.pins=[]
   setDrawing(false);resizeFrame();renderer?.update(0,art);rebuild();loaded=true;$('viewPanel').disabled=false
 }catch{statusLine.textContent='Cannot read this image. Choose a JPEG, PNG or WebP.'}
 finally{if(id===generation)$('viewPanel').disabled=!loaded;if(src.startsWith('blob:'))URL.revokeObjectURL(src)}
}
function startStudio(){
 if(renderer===undefined){
   try{renderer=webgl()}catch{
     const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;renderer=null
   }
 }
 if(!loaded)openArt('sunset.webp','signal-sample.webp')
 else resizeFrame()
}
for(const k of ['depth','pop','edge']){
 const el=$(k)
 el.oninput=()=>{config[k]=+el.value/100;el.previousElementSibling.value=el.value+'%';lastFrame=''}
 el.oninput()
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 if(!['image/png','image/webp','image/jpeg'].includes(f.type)||f.size>20000000){statusLine.textContent='Select a JPEG, PNG or WebP under 20 MB.';return}
 openArt(URL.createObjectURL(f),f.name)
}
$('map').onclick=()=>{
 debug=!debug;$('map').textContent=debug?'Show artwork':'Show depth map'
}
function setDrawing(on){
 drawing=on;start=null;pins.replaceChildren()
 pins.classList.toggle('drawing',on);$('pin').textContent=on?'Cancel':'Pin area'
 if(on)config.pins.forEach(b=>outline(b))
}
function outline([x,y,w,h]){
 const el=document.createElement('div')
 Object.assign(el.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'})
 pins.append(el)
}
$('pin').onclick=()=>{if(loaded)setDrawing(!drawing)}
$('undo').onclick=()=>{setDrawing(false);config.pins.pop();rebuild()}
function point(e){
 const r=pins.getBoundingClientRect()
 return [Lumen.clamp((e.clientX-r.left)/r.width,0,1),Lumen.clamp((e.clientY-r.top)/r.height,0,1)]
}
pins.onpointerdown=e=>{if(!drawing)return;pins.setPointerCapture(e.pointerId);start=point(e);box=null}
pins.onpointermove=e=>{
 if(!start)return
 const [x,y]=point(e),[a,b]=start
 if(box)pins.lastChild.remove()
 box=[Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)]
 outline(box)
}
pins.onpointercancel=()=>setDrawing(false)
pins.onpointerup=e=>{
 if(!start)return
 pins.onpointermove(e)
 if(box[2]>.01&&box[3]>.01&&config.pins.length<24)config.pins.push(box)
 setDrawing(false);rebuild()
}
$('save').onclick=()=>{
 if(!loaded)return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)],{type:'application/json'}))
 a.download='lumen.spatial.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('load').onclick=()=>$('json').click()
$('json').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f||!loaded)return
 try{
   if(f.size>64000)throw Error()
   const p=Lumen.parse(await f.text())
   if(p.source!==config.source){statusLine.textContent='Open the original image first. The filename must match.';return}
   for(const k of ['depth','pop','edge']){$(k).value=p[k]*100;$(k).oninput()}
   config.pins=p.pins;setDrawing(false);rebuild()
 }catch{statusLine.textContent='Invalid spatial settings. Choose a Lumen .spatial.json file.'}
}

// Move the live renderer to the viewer so edits and pins remain in sync.
const viewer=$('viewer'),stage=$('stage'),px={x:0,v:0},py={x:0,v:0}
let flat=false,auto=false,began=0,priorDebug=false,targetX=0,targetY=0
function updateView(){
 $('original').ariaPressed=String(flat)
 $('relief').ariaPressed=String(!flat)
 $('orbit').disabled=flat
 $('orbit').ariaPressed=String(auto&&!flat)
 $('orbit').textContent=auto&&!flat?'Pause motion':'Auto motion'
 $('viewerHint').textContent=flat?'Original image · No depth effects':auto?'Drag on the panel to take control.':gyro?'Tilt your device to explore depth.':'Move your pointer or drag to explore depth.'
 canvas.style.display=flat?'none':'block'
 art.style.display=flat?'block':'none'
 if(flat)frame.style.transform='none'
 lastFrame=''
}
$('viewPanel').onclick=()=>{
 if(!loaded)return
 priorDebug=debug;debug=false;setDrawing(false)
 $('panelName').textContent=config.source
 stage.append(frame);frame.append(art)
 art.setAttribute('aria-label','Original panel')
 canvas.setAttribute('aria-label','Spatial panel')
 flat=false;auto=!reduce&&!gyro;began=performance.now()
 px.x=py.x=px.v=py.v=targetX=targetY=0
 viewer.showModal();document.body.classList.add('viewing')
 updateView();resizeFrame();drawStudio(0,0)
}
$('leaveViewer').onclick=()=>viewer.close()
viewer.onclose=()=>{
 art.remove();canvas.style.display='block';frame.style.transform=''
 $('preview').append(frame);document.body.classList.remove('viewing')
 debug=priorDebug;lastFrame='';resizeFrame()
}
$('original').onclick=()=>{flat=true;updateView()}
$('relief').onclick=()=>{flat=false;updateView()}
$('orbit').onclick=()=>{
 auto=!auto;began=performance.now()
 targetX=targetY=px.x=py.x=px.v=py.v=0;updateView()
}
function followPanel(e){
 if(flat||gyro||auto)return
 const r=stage.getBoundingClientRect()
 targetX=Lumen.clamp(2*(e.clientX-r.left)/r.width-1)
 targetY=Lumen.clamp(2*(e.clientY-r.top)/r.height-1)
}
stage.onpointerdown=e=>{
 if(flat)return
 stage.setPointerCapture(e.pointerId)
 if(auto){auto=false;updateView()}
 followPanel(e)
}
stage.onpointermove=followPanel
stage.onpointerleave=()=>{targetX=targetY=0}
new ResizeObserver(()=>{if(viewer.open)resizeFrame()}).observe(stage)
