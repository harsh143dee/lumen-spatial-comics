const test=require('node:test'),assert=require('node:assert/strict')
const {clamp,spring,sensor,parse,estimate}=require('./dist/core')
const manifest={source:'demo.jpg',version:1,depth:.6,pop:.8,edge:.1,pins:[[.1,.1,.4,.4]]}
test('round trip',()=>assert.deepEqual(parse(JSON.stringify(manifest)),manifest))
test('reject invalid pins and settings',()=>{
 for(const change of [{version:2},{pins:[[1,1,.4,.4]]},{pins:[[0,0,0,0]]},{pop:'1'},{depth:-1},{edge:2},{source:null}])
 assert.throws(()=>parse(JSON.stringify({...manifest,...change})))
})
test('pointer stays bounded',()=>assert.deepEqual([-3,0,2].map(x=>clamp(x)),[-1,0,1]))
test('settles after suspended tab',()=>{
 let s={x:0,v:0};spring(s,1,200);assert.ok(s.x<1)
 for(let i=0;i<120;i++) spring(s,-1,1/60)
 assert.ok(Math.abs(s.x+1)<1e-5)
})
test('unavailable, denied and throwing sensors',async()=>{
 for(const api of [undefined,{requestPermission:async()=>'denied'},{requestPermission(){throw Error()}}])assert.equal(await sensor(api),false)
 assert.equal(await sensor({requestPermission:async()=>'granted'}),true)
})
test('depth grows toward center of uniform field',()=>{
 let d=estimate(new Uint8Array(32*32*4),32,32);assert.ok(d[528]>d[0])
})
