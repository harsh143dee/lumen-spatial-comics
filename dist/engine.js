// The episode, Studio, full-screen view, and portable reader use this renderer.
const Spatial=(()=>{
 const roles=['Background','Midground','Character','FX','Speech bubbles']
 const names=['Background','Midground','Subject','Dialogue']
 function panel(parts,classes=['','','',''],labels=names){
   const p=document.createElement('article')
   p.className='panel'
   if(parts.length===5){p.classList.add('five');labels=roles}
   if(parts.length===3){p.classList.add('smooth');labels=['Original artwork','Depth map','Speech bubbles']}
   parts.forEach((part,j)=>{
     const layer=document.createElement('div'),content=document.createElement('div')
     layer.className='layer '+(classes[j]||'');content.className='content'
     layer.style.setProperty('--shift',(j-(parts.length-1)/2)*(parts.length===3?28:parts.length===5?16:20)+'%')
     if(typeof part==='string')content.innerHTML=part
     else content.append(part)
     layer.append(content);p.append(layer)
   })
   const tags=document.createElement('div');tags.className='tags'
   labels.forEach((n,i)=>{const s=document.createElement('span');s.textContent='0'+(i+1)+' '+n;tags.append(s)})
   p.append(tags)
   p.planes=Array.from(p.querySelectorAll('.content'))
   return p
 }
 function render(p,x,y,scroll,enabled){
   const scene=p.scene,still=p.classList.contains('exploded')||p.classList.contains('locked')||!enabled
   const u=still?0:Lumen.clamp(x),v=still?0:Lumen.clamp(y+scroll*.85)
   const z=scene?.z||[-30,-12,35,59],strength=scene?.strength??.03
   if(scene){
     const cover=scene.map?1.08:1+Math.max(...z.map(Math.abs))*strength/55*2.05
     if(cover!==scene.cover||!p.style.getPropertyValue('--cover')){
       scene.cover=cover;p.style.setProperty('--cover',cover)
     }
   }
   p.planes.forEach((c,index)=>{
     const j=scene?.map&&index===2?3:index
     if(scene?.visible)c.parentElement.hidden=scene.visible[j]===false
     let [dx,dy]=Planes.shift(z[j],strength,u,v)
     if(scene?.shader&&j===0)dx=dy=0
     if(scene&&j===3&&scene.map){
       drawBubbles(scene,dx,dy);dx=dy=0
     }else if(scene&&j===z.length-1&&scene.textBounds&&!still){
       const [l,t,r,b]=scene.textBounds
       const pad=0
       dx=Lumen.clamp(dx,Math.min(0,pad-l),Math.max(0,1-pad-r))
       dy=Lumen.clamp(dy,Math.min(0,pad-t),Math.max(0,1-pad-b))
     }
     const value=`translate3d(${(dx*100).toFixed(3)}%,${(dy*100).toFixed(3)}%,0)`
     if(c.dataset.at!==value){
       c.style.transform=value;c.dataset.at=value
       if(j===z.length-1)(scene?.map?c:c.firstElementChild).style.filter=`drop-shadow(${(-u*4).toFixed(1)}px ${(5-v*3).toFixed(1)}px 5px #21142a55)`
     }
   })
   scene?.shader?.draw(u,v,strength,scene.edge,z)
 }
 function camera(){
   const x={x:0,v:0},y={x:0,v:0}
   return (tx,ty,dt)=>[Lumen.spring(x,tx,dt),Lumen.spring(y,ty,dt)]
 }
 function offset(rect){return (rect.top+rect.height/2-innerHeight/2)/innerHeight}
 return {panel,render,camera,names,roles,offset}
})()
if(typeof module!=='undefined')module.exports=Spatial

const vert=`attribute vec2 p; varying vec2 uv;
void main(){uv=vec2(.5+p.x*.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}`
const frag=`precision highp float;
varying vec2 uv;
uniform sampler2D artwork,field;
uniform vec2 tilt;
uniform float strength,edge;
uniform vec3 planes;
void main(){
 vec2 border=min(uv,1.-uv);
 float taper=smoothstep(0.,.002+.12*edge,min(border.x,border.y));
 // March from the nearest surface to the far plane. Interpolate the
 // first depth crossing to avoid visible bands at oblique angles.
 vec2 ray=tilt*vec2(1.,.72)*strength*taper;
 vec2 previous=uv-ray*planes.z;
 vec2 hit=previous;
 float last=1.;
 for(int i=0;i<=10;i++){
   float z=1.-float(i)*.1;
   float travel=mix(mix(planes.x,planes.y,min(1.,z*2.)),planes.z,max(0.,z*2.-1.));
   vec2 sampleUV=clamp(uv-ray*travel,vec2(.0001),vec2(.9999));
   float delta=z-texture2D(field,sampleUV).r;
   if(delta<=0.){
     hit=i==0?sampleUV:mix(previous,sampleUV,last/max(last-delta,.00001));
     break;
   }
   hit=sampleUV;previous=sampleUV;last=delta;
 }
 gl_FragColor=texture2D(artwork,clamp(hit,vec2(.0001),vec2(.9999)));
}`
function webgl(canvas){
 const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true})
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
 const u=Object.fromEntries(['artwork','field','strength','edge','tilt','planes'].map(k=>[k,gl.getUniformLocation(program,k)]))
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
   draw(x,y,strength,edge,z){
     const key=[x.toFixed(3),y.toFixed(3),strength,edge,...z].join()
     if(this.last===key)return
     this.last=key
     gl.viewport(0,0,canvas.width,canvas.height)
     gl.uniform2f(u.tilt,x,y);gl.uniform3f(u.planes,z[0]/55,z[1]/55,z[2]/55)
     gl.uniform1f(u.strength,strength);gl.uniform1f(u.edge,edge)
     gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
   }
 }
}
function dialogueBounds(s){
 const c=document.createElement('canvas');c.width=c.height=100
 const g=c.getContext('2d');g.drawImage(s.layers.at(-1),0,0,100,100)
 const pixels=g.getImageData(0,0,100,100).data
 let l=100,t=100,r=0,b=0
 for(let i=0;i<10000;i++)if(pixels[i*4+3]>40){
   const x=i%100,y=i/100|0
   l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1)
 }
 s.textBounds=[l/100,t/100,r/100,b/100]
 if(s.map)prepareBubbles(s)
}
function refreshShader(s,renderer){
 const c=document.createElement('canvas');c.width=s.layers[0].width;c.height=s.layers[0].height
 const g=c.getContext('2d')
 // Recombine the three art planes only. Lettering always stays separate.
 g.drawImage(s.layers[0],0,0)
 renderer.update(0,c);renderer.update(1,s.map);renderer.last=''
 renderer.draw(0,0,s.strength,s.edge,s.z)
 s.panel.classList.add('relief')
}
function attachShader(s){
 dialogueBounds(s)
 if(!s.map||s.shader)return
 const gpu=document.createElement('canvas'),base=s.layers[0]
 gpu.width=base.width;gpu.height=base.height
 try{
   const renderer=s.index>=4?null:webgl(gpu)
   if(!renderer){attachCPU(s);return}
   refreshShader(s,renderer)
   const restore=()=>{gpu.remove();s.panel.classList.remove('relief');s.shader=null;attachCPU(s)}
   gpu.addEventListener('webglcontextlost',restore)
   base.parentElement.append(gpu)
   s.shader=renderer
 }catch{attachCPU(s)}
}
// Each dialogue component has its own travel budget, even on opposite edges.
function prepareBubbles(s){
 const c=s.layers[2],w=c.width,h=c.height
 const data=c.getContext('2d').getImageData(0,0,w,h).data
 const queue=new Int32Array(w*h),parts=[]
 for(let start=0;start<w*h;start++){
   if(!data[start*4+3])continue
   let n=1,l=w,r=0,t=h,b=0
   queue[0]=start;data[start*4+3]=0
   for(let j=0;j<n;j++){
     const i=queue[j],x=i%w,y=i/w|0
     l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1)
     for(const k of [i-1,i+1,i-w,i+w])if(data[4*k+3]&&Math.abs(k%w-x)<=1){
       data[k*4+3]=0;queue[n++]=k
     }
   }
   if(n<4)continue
   const piece=document.createElement('canvas')
   piece.width=r-l;piece.height=b-t
   const g=piece.getContext('2d'),im=g.createImageData(r-l,b-t)
   const source=c.getContext('2d').getImageData(l,t,r-l,b-t)
   const from=new Uint32Array(source.data.buffer),to=new Uint32Array(im.data.buffer)
   for(let j=0;j<n;j++){
     const i=queue[j],k=((i/w|0)-t)*(r-l)+i%w-l
     to[k]=from[k]
   }
   g.putImageData(im,0,0)
   piece.className='speechPiece'
   piece.style.cssText='inset:auto;left:'+l/w*100+'%;top:'+t/h*100+'%;width:'+(r-l)/w*100+'%;height:'+(b-t)/h*100+'%'
   c.parentElement.append(piece)
   parts.push({piece,l:l/w,t:t/h,r:r/w,b:b/h})
 }
 s.parts=parts
}
function drawBubbles(s,x,y){
 for(const {piece,l,t,r,b} of s.parts){
   const dx=Lumen.clamp(x+(l+r-1)*.04,-l,1-r)
   const dy=Lumen.clamp(y+(t+b-1)*.04,-t,1-b)
   const value='translate('+dx*100/(r-l)+'%,'+dy*100/(b-t)+'%)'
   if(piece.style.transform!==value)piece.style.transform=value
 }
}
// Software displacement on devices with no available GL context.
function attachCPU(s){
 const gpu=document.createElement('canvas'),src=s.layers[0]
 const ratio=Math.min(1,640/Math.max(src.width,src.height))
 const w=gpu.width=Math.max(1,Math.round(src.width*ratio)),h=gpu.height=Math.max(1,Math.round(src.height*ratio))
 const g=gpu.getContext('2d',{willReadFrequently:true}),im=g.createImageData(w,h)
 const out=new Uint32Array(im.data.buffer),border=new Float32Array(w*h)
 let art,depth
 for(let i=0;i<w*h;i++){const x=i%w,y=i/w|0;border[i]=Math.min(x/w,1-x/w,y/h,1-y/h)}
 const cpu={cpu:true,update(i,c){
   g.drawImage(c,0,0,w,h)
   const data=g.getImageData(0,0,w,h).data
   if(i)depth=data;else art=new Uint32Array(data.buffer)
 },draw(x,y,strength,edge,z){
   const key=[x.toFixed(3),y.toFixed(3),strength,edge,...z].join()
   if(key===this.last)return
   this.last=key
   if(!strength||(!x&&!y)){g.drawImage(s.layers[0],0,0,w,h);return}
   for(let i=0;i<w*h;i++){
     const d=depth[i*4]/127.5,j=d>=1?1:0
     const shift=(z[j]+(z[j+1]-z[j])*(d-j))*strength/55*Math.min(1,border[i]/(.002+.12*edge))
     const u=Math.max(0,Math.min(w-1,Math.round(i%w-x*shift*w)))
     const v=Math.max(0,Math.min(h-1,Math.round((i/w|0)-y*.72*shift*h)))
     out[i]=art[v*w+u]
   }
   g.putImageData(im,0,0)
 }}
 refreshShader(s,cpu);src.parentElement.append(gpu);s.shader=cpu
}
