const test=require('node:test')
const assert=require('node:assert/strict')
const Episodes=require('./dist/episodes.js')
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+n1L0AAAAASUVORK5CYII='
const canvas={toDataURL:()=>png}
function panel(n){
 return Episodes.snapshot({name:'Panel '+n,z:n===5?[-40,-12,35,52,70]:[-40,-12,42,70],strength:.04,edge:.45,layers:Array(n).fill(canvas),map:n===3?canvas:null})
}
test('snapshot a mixed episode and preserve the publication order',()=>{
 const list=[panel(5),panel(3)]
 const draft=Episodes.create(' Test ',list)
 Episodes.move(list,0,1)
 assert.equal(list[0].name,'Panel 3')
 assert.equal(draft.panels[0].name,'Panel 5')
 assert.equal(draft.title,'Test')
})
test('round trip .lumen.json including visibility, field and FX',()=>{
 const e=Episodes.create('Clouds',[panel(5),panel(3),panel(4)])
 e.panels[0].visible[3]=false
 assert.deepEqual(Episodes.validate(JSON.parse(JSON.stringify(e))),e)
})
test('reject remote sources, missing depth, invalid motion and empty episodes',()=>{
 assert.throws(()=>Episodes.create('Empty',[]))
 for(const change of [p=>p.layers[0]='https://example.org',p=>p.map=null,p=>p.strength=42,p=>p.z[1]=Infinity,p=>p.visible=[]]){
  const p=panel(3);change(p)
  assert.throws(()=>Episodes.create('Invalid',[p]))
 }
})
test('reject unknown file versions and oversized dimensions',()=>{
 const e=Episodes.create('Chapter',[panel(5)])
 assert.throws(()=>Episodes.validate({...e,version:2}))
 const bytes=Buffer.from(png.slice(22),'base64')
 bytes.writeUInt32BE(5000,16)
 e.panels[0].layers.fill('data:image/png;base64,'+bytes.toString('base64'))
 assert.throws(()=>Episodes.validate(e))
})
test('five-plane renderer honors FX visibility and clamps edge dialogue',()=>{
 global.Planes=require('./dist/planes');global.Lumen=require('./dist/core')
 const renderer=require('./dist/engine')
 const planes=Array.from({length:5},()=>({parentElement:{},style:{},dataset:{},firstElementChild:{style:{}}}))
 const scene=panel(5)
 scene.visible[3]=false;scene.textBounds=[0,0,1,1]
 renderer.render({planes,scene,classList:{contains:()=>false},style:{setProperty(){},getPropertyValue(){}}},1,1,0,true)
 assert.equal(planes[3].parentElement.hidden,true)
 assert.equal(planes[4].parentElement.hidden,false)
 assert.equal(planes[4].style.transform,'translate3d(0.000%,0.000%,0)')
})
