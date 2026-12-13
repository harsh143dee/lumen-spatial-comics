import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {handle,normalize,reserve} from './server/proxy.mjs'
import crop from './dist/pro.js'
const image_url='data:image/jpeg;base64,/9j/'+ 'A'.repeat(140)
const origin='https://lumen.example'
const request=(key='',data={image_url},from=origin)=>new Request(origin+'/api/decompose',{
 method:'POST',body:JSON.stringify(data),headers:{origin:from,'content-type':'application/json',authorization:key?'Bearer '+key:''}})
const result={layers:[0,1,2,3].map(i=>({url:'https://v3.fal.media/'+i+'.png',content_type:'image/png'}))}
function database(){
 const db=new DatabaseSync(':memory:')
 return {prepare(sql){
   const stmt=db.prepare(sql)
   return {run:()=>stmt.run(),bind:(...args)=>()=>({meta:stmt.run(...args)})}
 },batch:ops=>ops.map(op=>op())}
}
test('no credential does not contact the paid endpoint',async()=>{
 let called=false
 const r=await handle(request(),{},'user',()=>{called=true})
 assert.equal(r.status,401);assert.equal(called,false)
})
test('client key is transient, four ordered URLs are returned',async()=>{
 const r=await handle(request('test-session-only'),{},'test',async(key,input)=>{
   assert.equal(key,'test-session-only');assert.equal(input.num_layers,4)
   assert.equal(input.image_url,image_url);assert.equal(input.resolution,'1K');return result
 })
 assert.deepEqual((await r.json()).layers,result.layers.map(x=>x.url))
})
test('sponsored quota fails closed without durable storage',async()=>{
 assert.equal((await handle(request(),{FAL_KEY:'test'},'ip',async()=>result)).status,503)
})
test('daily quota allows three attempts per address and fifteen total across instances',async()=>{
 const env={DB:database()}
 for(let i=0;i<5;i++){
   for(let n=0;n<3;n++)assert.equal(await reserve(env,'ip'+i,0),true)
   assert.equal(await reserve(env,'ip'+i,0),false)
 }
 assert.equal(await reserve(env,'fresh',0),false)
 assert.equal(await reserve(env,'ip1',86400000),true)
})
test('sponsored route limits before inference and redacts provider exceptions',async()=>{
 let called=0
 const env={DB:database(),FAL_KEY:'test-server-only'}
 for(let i=0;i<4;i++){
   const r=await handle(request(),env,'same',async key=>{called++;throw Error(key)})
   assert.equal(r.status,i===3?429:502)
   assert.ok(!(await r.text()).includes(env.FAL_KEY))
 }
 assert.equal(called,3)
})
test('reject remote inputs, foreign origins and malformed layer lists',async()=>{
 assert.equal((await handle(request('test-only',{image_url:'https://example.com'}),{},'x')).status,400)
 assert.equal((await handle(request('test-only',{},'https://elsewhere.example'),{},'x')).status,403)
 assert.throws(()=>normalize({layers:[]}))
 assert.throws(()=>normalize({layers:[...result.layers.slice(1),{url:'https://example.com/4.png'}]}))
})
test('trim flat black bars but preserve dark scenes',()=>{
 const pixels=new Uint8Array(100*100*4)
 for(let i=0;i<10000;i++)pixels[i*4+3]=255
 assert.deepEqual(crop.barBounds(pixels,100,100),[0,0,100,100])
 for(let i=1000;i<9000;i++)pixels[i*4]=100
 assert.deepEqual(crop.barBounds(pixels,100,100),[0,10,100,80])
})
import {parseVision} from './server/proxy.mjs'
import smooth from './dist/smooth.js'
const mapping={subjects:[{label:'courier with case',box_2d:[-1,150,900,1001],depth:1.4,softness:.01}],speech_bubbles:[{box_2d:[10,10,70,80],text:'Still'}],background_gradient:{top_depth:-1,bottom_depth:.8}}
test('validate semantic coordinates, gradient and invalid JSON',()=>{
 const v=parseVision(JSON.stringify(mapping))
 assert.deepEqual(v.subjects[0].box_2d,[0,150,900,1000])
 assert.equal(v.subjects[0].depth,1);assert.equal(v.subjects[0].softness,.1)
 assert.equal(v.background_gradient.bottom_depth,.6);assert.equal(v.speech_bubbles[0].depth,.95)
 assert.throws(()=>parseVision('x'))
 assert.throws(()=>parseVision(JSON.stringify({...mapping,subjects:[{box_2d:[20,5,0,10]}]})))
})
test('semantic field ignores dark or bright clothing pixels',()=>{
 const f=smooth.smoothField(100,100,new Uint8Array(10000),parseVision(JSON.stringify(mapping)))
 assert.equal(f[5050],255);assert.equal(f[5070],255);assert.ok(f[5000]<100)
})
test('white horizontal and vertical bars',()=>{
 const p=new Uint8Array(40000).fill(255)
 for(let y=8;y<94;y++)for(let x=6;x<90;x++)p[4*(y*100+x)]=80
 assert.deepEqual(crop.barBounds(p,100,100),[6,8,84,86])
})
test('Groq absent, unavailable or returning malformed JSON keeps fallback eligible',async()=>{
 assert.equal((await handle(request(),{},'x',null,true)).status,401)
 for(const run of [async()=>{throw Error('offline')},async()=>'{}']){
  const r=await handle(request('test-only'),{},'x',run,true)
  assert.equal(r.status,502)
  assert.match((await r.json()).error,/Local depth/)
 }
})
test('Groq proxy returns only normalized properties',async()=>{
 const r=await handle(request('test-only'),{},'x',async()=>JSON.stringify({...mapping,extra:'ignore'}),true)
 assert.equal(r.status,200);assert.deepEqual(await r.json(),parseVision(JSON.stringify(mapping)))
})
