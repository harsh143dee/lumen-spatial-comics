// The episode, Studio, full-screen view, and portable reader use this renderer.
const Spatial=(()=>{
 const names=['Background','Midground','Subject','Dialogue']
 function panel(parts,classes=['','','',''],labels=names){
   const p=document.createElement('article')
   p.className='panel'
   parts.forEach((part,j)=>{
     const layer=document.createElement('div'),content=document.createElement('div')
     layer.className='layer '+classes[j];content.className='content'
     layer.style.setProperty('--shift',(j-1.5)*20+'%')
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
     const cover=1+Math.max(...z.map(Math.abs))*strength/55*2.05
     if(cover!==scene.cover||!p.style.getPropertyValue('--cover')){
       scene.cover=cover;p.style.setProperty('--cover',cover)
     }
   }
   p.planes.forEach((c,j)=>{
     let [dx,dy]=Planes.shift(z[j],strength,u,v)
     if(scene?.shader&&j===0)dx=dy=0
     if(scene&&j===3&&scene.textBounds&&!still){
       const [l,t,r,b]=scene.textBounds
       const pad=(1-1/scene.cover)/2
       dx=Lumen.clamp(dx,Math.min(0,pad-l),Math.max(0,1-pad-r))
       dy=Lumen.clamp(dy,Math.min(0,pad-t),Math.max(0,1-pad-b))
     }
     const value=`translate3d(${(dx*100).toFixed(3)}%,${(dy*100).toFixed(3)}%,0)`
     if(c.dataset.at!==value){
       c.style.transform=value;c.dataset.at=value
       if(j===3)c.firstElementChild.style.filter=`drop-shadow(${(-u*4).toFixed(1)}px ${(5-v*3).toFixed(1)}px 5px #21142a55)`
     }
   })
   scene?.shader?.draw(u,v,strength,scene.edge,z)
 }
 function camera(){
   const x={x:0,v:0},y={x:0,v:0}
   return (tx,ty,dt)=>[Lumen.spring(x,tx,dt),Lumen.spring(y,ty,dt)]
 }
 function offset(rect){return (rect.top+rect.height/2-innerHeight/2)/innerHeight}
 return {panel,render,camera,names,offset}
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
 for(int i=0;i<=20;i++){
   float z=1.-float(i)*.05;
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
 const g=c.getContext('2d');g.drawImage(s.layers[3],0,0,100,100)
 const pixels=g.getImageData(0,0,100,100).data
 let l=100,t=100,r=0,b=0
 for(let i=0;i<10000;i++)if(pixels[i*4+3]>40){
   const x=i%100,y=i/100|0
   l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1)
 }
 s.textBounds=[l/100,t/100,r/100,b/100]
}
function refreshShader(s,renderer){
 const c=document.createElement('canvas');c.width=s.layers[0].width;c.height=s.layers[0].height
 const g=c.getContext('2d')
 // Recombine the three art planes only. Lettering always stays separate.
 for(const plate of s.layers.slice(0,3))g.drawImage(plate,0,0)
 renderer.update(0,c);renderer.update(1,s.map);renderer.last=''
 renderer.draw(0,0,s.strength,s.edge,s.z)
 s.panel.classList.add('relief')
}
function attachShader(s){
 dialogueBounds(s)
 if(!s.map||s.shader||s.skipGL)return
 const gpu=document.createElement('canvas'),base=s.layers[0]
 gpu.width=base.width;gpu.height=base.height
 try{
   const renderer=webgl(gpu)
   if(!renderer){s.skipGL=true;return}
   refreshShader(s,renderer)
   const restore=()=>{gpu.remove();s.panel.classList.remove('relief');s.shader=null;s.skipGL=true}
   gpu.addEventListener('webglcontextlost',restore)
   base.parentElement.append(gpu)
   s.shader=renderer
 }catch{s.skipGL=true}
}
