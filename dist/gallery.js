// Each atlas is a 2 × 2 grid of original artwork. Only build full-size planes on demand.
const Gallery=(()=>{
 const worlds=[
  ['Neon Run','Sci-fi','One last','delivery.','#63f6ff'],
  ['The Last Grove','Fantasy','You found','your way back.','#ffe794'],
  ['Cloud Post','Adventure','Next stop,','the moon!','#fff3d3'],
  ['Hour Thirteen','Mystery','It rang','thirteen times.','#dac1ff']
 ]
 const cache=new Map(),buttons=[]
 let assets,uploaded
 function tile(g,img,i,x,y,width,height){
   const a=img.width/2,b=img.height/2
   g.drawImage(img,(i%2)*a+5,Math.floor(i/2)*b+6,a-10,b-12,x,y,width,height)
 }
 function paint(bg,hero,i,w,h){
   const [land,cast]=assets
   tile(bg,land,i,0,0,w,h)
   // Extend cropped portrait edges beyond the right and bottom of the viewport.
   const size=h*(i===2?1.15:1.07)
   tile(hero,cast,i,w-size+h*.055,i===2?0:-h*.025,size,size)
 }
 function build(i){
   const [title,genre,a,b,color]=worlds[i]
   const w=1080,h=720,parts=Array.from({length:5},()=>surface(w,h))
   const [bg,mid,hero,fx,g]=parts.map(ctx)
   paint(bg,hero,i,w,h)
   mid.strokeStyle=color;mid.fillStyle=color
   for(let k=0;k<52;k++){
     const x=(k*673)%w,y=(k*193)%h
     mid.globalAlpha=.15+.1*(k%5);mid.lineWidth=1+k%3;mid.beginPath()
     if(i===0||i===3){mid.moveTo(x,y);mid.lineTo(x-10,y+32+k%20);mid.stroke()}
     else{mid.arc(x,y,2+k%6,0,2*Math.PI);mid.fill()}
   }
   fx.fillStyle=color;fx.shadowColor=color;fx.shadowBlur=10
   for(let k=1;k<=21;k++){
     const x=(k*211)%w,y=(k*157)%h
     if(x>470&&y<480)continue
     fx.globalAlpha=.42+(k%5)*.1;fx.beginPath()
     fx.ellipse(x,y,2+k%3,4+k%8,i===0?1.25:.5,0,Math.PI*2);fx.fill()
   }
   const y=[186,183,366,400][i]
   g.translate(228,y);g.fillStyle='#fffef8';g.strokeStyle='#201923';g.lineWidth=4
   g.beginPath();g.ellipse(0,0,168,89,0,.51,Math.PI*2+.27);g.lineTo(194,68);g.closePath();g.fill();g.stroke()
   g.textAlign='center';g.fillStyle='#201923';g.font='italic bold 32px Arial'
   g.fillText(a,0,-7,274);g.fillText(b,0,31,260)
   const scene=stackScene(parts,[title,genre+' atmosphere','Character','Light','Dialogue'],[0,1,2,3,4])
   scene.name=title;scene.example=i+1
   return scene
 }
 function update(){
   if(stack===1&&current()){
     const s=current()
     if(s.example===undefined)uploaded=s
     else cache.set(s.example,s)
   }
   $('myLayers').hidden=!uploaded
   $('myLayers').ariaPressed=String(stack===1&&!!uploaded&&current()===uploaded)
   buttons.forEach((b,i)=>b.ariaPressed=String(stack===1&&current()?.example===i))
 }
 async function open(index){
   if(loading)return
   busy(true)
   try{
     let scene=index===-1?uploaded:cache.get(index)
     if(!scene)scene=index===0?await sample(1):build(index-1)
     if(!scene)return
     banks[1]=[scene];indices[1]=0;proMode=false
     busy(false);await choose(1)
   }catch{statusLine.textContent='Could not load the panel. Try another example.'}
   finally{busy(false)}
 }
 async function init(){
   for(const [i,[title,genre]] of [['The Last Signal','Drama'],...worlds].entries()){
     const b=document.createElement('button'),thumb=surface(360,200),caption=document.createElement('span')
     b.disabled=true;b.title=genre+' · '+title;caption.textContent=title
     b.append(thumb,caption);buttons.push(b);$('examples').append(b)
     b.onclick=()=>open(i)
   }
   $('myLayers').onclick=()=>open(-1)
   try{
     assets=await Promise.all(['worlds.webp','cast.webp'].map(path=>imageCanvas(path,1600)))
     buttons.slice(1).forEach((b,i)=>{
       const g=ctx(b.firstChild);paint(g,g,i,360,240);b.disabled=false
     })
   }catch{$('galleryHint').textContent='Some example images could not load.'}
   update()
 }
 function original(scene){
   const b=buttons[0]
   if(!b)return
   const g=ctx(b.firstChild)
   for(const c of scene.layers.slice(0,-1))g.drawImage(c,0,0,360,240)
   b.disabled=false
 }
 return {init,original,update,open}
})()
Gallery.init()
