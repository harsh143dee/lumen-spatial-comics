const test=require('node:test'),assert=require('node:assert/strict')
const P=require('./dist/planes')
const w=96,h=64,n=w*h,rgb=new Uint8ClampedArray(n*4)
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const inBubble=x>5&&x<35&&y>5&&y<21
 const ink=x>10&&x<30&&[10,11,15,16].includes(y)
 const subject=x>38&&x<69&&y>18
 rgb.set(inBubble?(ink?[5,5,5,255]:[254,254,254,255]):subject?[21,22,30,255]:[118,150,200,255],4*(y*w+x))
}
const base=P.depth(rgb,w,h),bubble=P.bubbles(rgb,w,h)
test('dark subject is nearer than a bright border',()=>{
 assert.ok(base[35*w+50]>base[0])
 assert.deepEqual(base,P.depth(rgb,w,h,null))
})
test('model estimate keeps a hard depth edge',()=>{
 const map=P.depth(rgb,w,h,Uint8Array.from(base,(_,i)=>i%w>=39?250:0))
 assert.ok(map[33*w+39]-map[33*w+38]>130)
})
test('enclosed white balloon includes the lettering and excludes outside sky',()=>{
 assert.equal(bubble[10*w+13],255);assert.equal(bubble[0],0)
 const white=rgb.map(()=>255)
 assert.ok(!P.bubbles(white,w,h).some(Boolean))
})
test('depth slicing yields four populated layers and an opaque backing',()=>{
 const {layers,bands}=P.slice(rgb,w,h,base,bubble)
 assert.equal(layers.length,4)
 for(const l of layers)assert.ok(l.alpha.some(Boolean))
 assert.ok(layers[0].alpha.every(v=>v===255))
 assert.equal(bands[10*w+13],3)
 assert.equal(layers[3].alpha[0],0)
})
test('directional fill removes a hole without changing visible pixels',()=>{
 const holes=Uint8Array.from({length:n},(_,i)=>i%w>40&&i%w<70?255:0)
 const data=new Uint8ClampedArray(n*4)
 for(let i=0;i<n;i++)if(!holes[i])data.set([31,44,67,255],i*4)
 const {out}=P.fill(data,holes,w,h)
 for(let i=0;i<n;i++){assert.equal(out[4*i],31);assert.equal(out[4*i+3],255)}
})
test('manual pins override subject boxes without altering the input map',()=>{
 const before=base.slice()
 const {bands,map}=P.slice(rgb,w,h,base,bubble,[{kind:'subject',rect:[0,0,.5,.5]},{kind:'pin',rect:[0,0,.04,.04]}])
 assert.equal(bands[0],3);assert.equal(bands[6],2);assert.equal(map[6],255)
 assert.deepEqual(base,before)
})
test('opposed layer displacement at default 0.04 UV',()=>{
 const shifts=P.zDefault.map(z=>P.shift(z,.04,1,0)[0])
 assert.ok(shifts[0]<0&&shifts[2]>0&&shifts[3]>shifts[2])
 assert.ok(Math.abs(shifts[3]-shifts[0]-.08)<1e-6)
})
test('renderer translates separate planes, returns to rest in inspector and never warps dialogue',()=>{
 global.Planes=P;global.Lumen=require('./dist/core')
 const engine=require('./dist/engine')
 const planes=Array.from({length:4},()=>({style:{},dataset:{},firstElementChild:{style:{}}}))
 const panel={planes,classList:{contains:()=>false},style:{setProperty(){},getPropertyValue(){}},scene:{z:P.zDefault,strength:.04}}
 engine.render(panel,1,0,0,true)
 assert.equal(new Set(planes.map(c=>c.style.transform)).size,4)
 assert.match(planes[3].style.transform,/^translate3d/)
 panel.classList.contains=key=>key==='exploded'
 engine.render(panel,1,0,0,true)
 assert.ok(planes.every(c=>c.style.transform==='translate3d(0.000%,0.000%,0)'))
})
