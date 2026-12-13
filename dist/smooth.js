// Low-resolution continuous fields. Keep the high-resolution artwork intact.
function smoothField(w,h,base,vision,edits=[]){
 const field=new Float32Array(w*h)
 const gradient=vision?.background_gradient
 for(let i=0;i<field.length;i++)field[i]=gradient?
  255*(gradient.top_depth+(gradient.bottom_depth-gradient.top_depth)*(i/w|0)/Math.max(1,h-1)):base[i]
 function volume(x,y,r,b,depth,soft){
   const a=Math.max(1,(r-x)*w/2),c=Math.max(1,(b-y)*h/2)
   for(let j=Math.max(0,Math.floor(y*h-c*soft));j<Math.min(h,b*h+c*soft);j++)
    for(let i=Math.max(0,Math.floor(x*w-a*soft));i<Math.min(w,r*w+a*soft);i++){
      const d=Math.pow(Math.pow((i-x*w-a)/a,6)+Math.pow((j-y*h-c)/c,6),1/6)
      const t=Math.min(1,Math.max(0,(1+soft-d)/(2*soft)))
      const k=j*w+i
      field[k]=Math.max(field[k],depth*255*t*t*(3-2*t))
    }
 }
 for(const s of vision?.subjects||[]){
   const [y,x,b,r]=s.box_2d.map(v=>v/1000)
   volume(x,y,r,b,s.depth,s.softness)
 }
 for(const {kind,rect:[x,y,a,b]} of edits)if(kind==='subject')volume(x,y,x+a,y+b,1,.16)
 // Separable box passes approximate Gaussian filtering without color-based cuts.
 const tmp=new Float32Array(w*h),radius=Math.max(1,Math.round(Math.min(w,h)*.017))
 function pass(src,dst,n,m,stride,row){
   for(let j=0;j<m;j++){
     const idx=i=>j*row+Math.min(n-1,Math.max(i,0))*stride
     let sum=0
     for(let i=-radius;i<=radius;i++)sum+=src[idx(i)]
     for(let i=0;i<n;i++){
       dst[idx(i)]=sum/(2*radius+1)
       sum+=src[idx(i+radius+1)]-src[idx(i-radius)]
     }
   }
 }
 for(let i=0;i<3;i++){pass(field,tmp,w,h,1,w);pass(tmp,field,h,w,w,1)}
 return new Uint8ClampedArray(field)
}
if(typeof module!=='undefined')module.exports={smoothField}
function smoothScene(s){
 const {art,w,h,rgb,base,edits,vision}=s
 const speech=new Uint8Array(w*h)
 function mark([x,y,a,b],snap){
   let count=0
   const each=fn=>{
     for(let j=Math.floor(y*h);j<Math.min(h,(y+b)*h);j++)
       for(let i=Math.floor(x*w);i<Math.min(w,(x+a)*w);i++)fn(j*w+i)
   }
   if(snap)each(i=>{if(s.bubbles[i])count++})
   if(count>a*b*w*h*.22){
     // Include the entire detected outline, even if the model box is tight.
     const queue=[]
     each(i=>{if(s.bubbles[i]&&!speech[i]){speech[i]=255;queue.push(i)}})
     while(queue.length){
       const i=queue.pop()
       for(const k of [i-1,i+1,i+w,i-w])if(s.bubbles[k]&&!speech[k]){speech[k]=255;queue.push(k)}
     }
   }else each(i=>speech[i]=255)
 }
 if(s.detect){
   if(vision?.speech_bubbles.length)for(const b of vision.speech_bubbles){
     const [y,x,t,r]=b.box_2d.map(v=>v/1000)
     mark([x,y,r-x,t-y],true)
   }else speech.set(s.bubbles)
 }
 for(const e of edits)if(e.kind==='pin')mark(e.rect,false)
 const field=smoothField(w,h,base,vision,edits)
 s.map=grayscale(field,w,h)
 const mask=grayscale(speech,w,h,true)
 const artwork=surface(art.width,art.height),text=surface(art.width,art.height)
 ctx(artwork).drawImage(art,0,0)
 // Replace only the lettering footprint. No subject or scenery holes.
 if(speech.includes(255)){
   const patch=bitmap(Planes.fill(rgb,speech,w,h).out,w,h)
   ctx(patch).globalCompositeOperation='destination-in';ctx(patch).drawImage(mask,0,0)
   ctx(artwork).drawImage(patch,0,0,art.width,art.height)
   ctx(text).drawImage(art,0,0)
   ctx(text).globalCompositeOperation='destination-in';ctx(text).drawImage(mask,0,0,art.width,art.height)
 }
 s.layers=[artwork,grayscale(field,w,h),text]
 compose(s)
}
