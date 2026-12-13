// Image-space operations run at a bounded analysis resolution. Original pixels
// supply the visible cutouts so the dialogue is never resampled by a shader.
const Planes=(()=>{
 const byte=x=>Math.max(0,Math.min(255,Math.round(x)))
 function depth(rgb,w,h,model){
   const n=w*h, hist=new Uint32Array(4096),a=new Float32Array(n),out=new Uint8Array(n)
   const bin=k=>(rgb[k]>>4)*256+(rgb[k+1]>>4)*16+(rgb[k+2]>>4)
   for(let i=0;i<n;i++){
     const x=i%w,y=i/w|0
     if(x<w*.075||x>=w*.925||y<h*.07)hist[bin(i*4)]++
   }
   for(let i=0;i<n;i++){
     const x=i%w/w,y=(i/w|0)/h
     const center=Math.exp(-6*(x-.5)**2-3*(y-.56)**2)
     const rare=1/(1+hist[bin(4*i)]*1600/n)
     const local=.4*center+.32*y+.28*rare
     a[i]=model?.length===n ? .93*model[i]+.07*255*local:255*local
   }
   // Joint bilateral filter retains large RGB edges.
   for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
     let sum=0,weight=0
     for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
       if(x+dx<0||y+dy<0||x+dx>=w||y+dy>=h)continue
       const j=i+dy*w+dx,k=i*4,t=j*4
       const d=Math.abs(rgb[k]-rgb[t])+Math.abs(rgb[k+1]-rgb[t+1])+Math.abs(rgb[k+2]-rgb[t+2])
       const wt=1/((1+dx*dx+dy*dy)*(1+d*d/1600))
       sum+=a[j]*wt;weight+=wt
     }
     out[i]=byte(sum/weight)
   }
   return out
 }
 function bubbles(rgb,w,h){
   const n=w*h,seen=new Uint8Array(n),mask=new Uint8Array(n),queue=new Int32Array(n)
   const white=i=>Math.min(rgb[i*4],rgb[i*4+1],rgb[i*4+2])>211
   for(let i=0;i<n;i++){
     if(seen[i]||!white(i))continue
     let l=w,r=0,t=h,b=0,end=1
     queue[0]=i;seen[i]=1
     function add(j){if(!seen[j]&&white(j)){seen[j]=1;queue[end++]=j}}
     for(let q=0;q<end;q++){
       const j=queue[q],x=j%w,y=j/w|0
       l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
       if(x)add(j-1)
       if(x<w-1)add(j+1)
       if(y)add(j-w)
       if(y<h-1)add(j+w)
     }
     const area=(r-l+1)*(b-t+1)
     if(!l||!t||r===w-1||b===h-1||end<Math.max(28,n*.001)||area>n*.35||end<.44*area||r-l<6||b-t<5)continue
     // Fill across each contour span, including the dark lettering inside it.
     const lo=new Int32Array(h).fill(w),hi=new Int32Array(h)
     for(let q=0;q<end;q++){
       const j=queue[q],x=j%w,y=j/w|0
       lo[y]=Math.min(lo[y],x);hi[y]=Math.max(hi[y],x)
     }
     let ink=0,rows=0
     for(let y=t+1;y<b;y++){
       let count=0
       for(let x=lo[y]+1;x<hi[y];x++)if(rgb[(y*w+x)*4]<133)count++
       if(count)rows++
       ink+=count
     }
     if(ink<area*.008||rows<2||ink>area*.33)continue
     const pad=Math.max(1,Math.round(Math.min(w,h)*.009))
     for(let y=t;y<=b;y++)for(let j=Math.max(0,y-pad);j<=Math.min(h-1,y+pad);j++)
       mask.fill(255,j*w+Math.max(0,lo[y]-pad),j*w+Math.min(w,hi[y]+pad+1))
   }
   return mask
 }
 function box(mask,w,h,[x,y,b,c],value){
   for(let j=Math.floor(y*h);j<Math.min(h,Math.ceil((y+c)*h));j++)
     mask.fill(value,j*w+Math.floor(x*w),j*w+Math.min(w,Math.ceil((x+b)*w)))
 }
 // Propagate visible pixels from four directions. The donor index also
 // extends transparency consistently under the next nearer plane.
 function fill(rgb,holes,w,h){
   const n=w*h,src=new Int32Array(n),dist=new Int32Array(n),out=new Uint8ClampedArray(rgb)
   let visible=0
   for(let i=0;i<n;i++){src[i]=i;if(holes[i])dist[i]=w+h;else visible++}
   if(!visible)return {out,src}
   function relax(i,j){if(dist[j]+1<dist[i]){src[i]=src[j];dist[i]=dist[j]+1}}
   for(let i=0;i<n;i++)if(holes[i]){if(i%w)relax(i,i-1);if(i>=w)relax(i,i-w)}
   for(let i=n-1;i>=0;i--)if(holes[i]){
     if(i%w!==w-1)relax(i,i+1)
     if(i<n-w)relax(i,i+w)
     for(let c=0;c<4;c++)out[4*i+c]=rgb[4*src[i]+c]
   }
   // Continue horizontal scenery through wide occlusions. A short
   // blending zone at the cut preserves nearby texture.
   for(let y=0;y<h;y++){
     let left=-1
     for(let x=0;x<=w;x++){
       const i=y*w+x
       if(x<w&&holes[i])continue
       if(x-left>1&&(left>=0||x<w)){
         const l=y*w+(left<0?x:left),r=y*w+(x===w?left:x)
         for(let j=left+1;j<x;j++){
           const k=y*w+j,t=left<0?1:x===w?0:(j-left)/(x-left)
           const mix=Math.min(1,dist[k]/3)
           for(let c=0;c<3;c++)out[k*4+c]=out[k*4+c]*(1-mix)+mix*(rgb[l*4+c]*(1-t)+rgb[r*4+c]*t)
         }
       }
       left=x
     }
   }
   for(let pass=0;pass<3;pass++)for(let i=w+1;i<n-w-1;i++){
     if(!holes[i]||i%w===0||i%w===w-1)continue
     for(let k=i*4;k<i*4+3;k++)out[k]=(out[k-4]+out[k+4]+out[k-w*4]+out[k+w*4])*.25
   }
   return {out,src}
 }
 function slice(rgb,w,h,base,automatic,edits=[]){
   const map=base.slice(),speech=automatic.slice(),n=w*h,hist=new Uint32Array(256)
   let count=0
   for(let i=0;i<n;i++)if(!speech[i]){hist[base[i]]++;count++}
   function quantile(f){
     let c=0
     for(let i=0;i<256;i++){c+=hist[i];if(c>=count*f)return i}
   }
   // Snap percentile cuts to nearby low-density valleys so one solid
   // color or depth cluster isn't split down the middle.
   function valley(f,min,max){
     const target=quantile(f)
     let best=target,cost=Infinity
     const a=quantile(min),b=quantile(max)
     for(let i=a+1;i<=b;i++){
       const density=(hist[i-1]+hist[i])/(count||1)
       const score=density+Math.abs(i-target)*.00018
       if(score<cost){best=i;cost=score}
     }
     return best
   }
   // If the histogram has a large gap between scenery and the character,
   // keep the entire near cluster together, even for a close-up portrait.
   let hi=valley(.70,.54,.84),best=0
   const a=quantile(.32),b=quantile(.86)
   let prev=a
   for(let i=a+1;i<=b;i++)if(hist[i]>count*.0018){
     if(i-prev>best&&i-prev>15){best=i-prev;hi=Math.round((prev+i)/2)}
     prev=i
   }
   const lo=Math.max(0,Math.min(hi-1,valley(.35,.22,.45)))
   hi=Math.max(lo+1,hi)
   for(let i=0;i<n;i++)map[i]=byte(90+(base[i]-lo)*89/(hi-lo))
   for(const e of edits)box(e.kind==='pin'?speech:map,w,h,e.rect,255)
   const bands=new Uint8Array(n)
   for(let i=0;i<n;i++){
     if(speech[i])map[i]=255
     bands[i]=speech[i]?3:map[i]>=179?2:map[i]>=90?1:0
   }
   const layers=[]
   for(let z=0;z<4;z++){
     const alpha=new Uint8Array(n),holes=new Uint8Array(n)
     let any=false
     for(let i=0;i<n;i++)if(bands[i]>z){holes[i]=255;any=true}
     // Ignore a one-pixel rim when choosing donors for large holes.
     // This avoids pulling bright outline colors into a dark background.
     let donors=holes
     if(any&&n>16000){
       donors=holes.slice()
       for(let i=w;i<n-w;i++)if(holes[i]){
         donors[i-w]=donors[i+w]=255
         if(i%w)donors[i-1]=255
         if((i+1)%w)donors[i+1]=255
       }
     }
     if(any&&n>40000){
       const rim=donors.slice()
       for(let i=w;i<n-w;i++)if(rim[i]){
         donors[i-w]=donors[i+w]=255
         if(i%w)donors[i-1]=255
         if((i+1)%w)donors[i+1]=255
       }
     }
     const patch=any?fill(rgb,donors,w,h):null
     for(let i=0;i<n;i++)alpha[i]=!z||bands[holes[i]?patch.src[i]:i]===z?255:0
     layers.push({alpha,holes,patch:patch?.out})
   }
   return {layers,map,bands}
 }
 const zDefault=[-40,-12,42,70]
 function shift(z,strength,x,y){
   const amount=strength*z/55
   return [amount*x,amount*.72*y]
 }
 return {depth,bubbles,slice,fill,shift,zDefault}
})()
if(typeof module!=='undefined')module.exports=Planes
