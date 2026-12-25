const test=require('node:test')
const assert=require('node:assert/strict')
const pdf=require('./dist/pdf-import.js')
test('PDF detection includes file name and Android MIME types',()=>{
 assert.ok(pdf.isPDF({name:'read.PDF',type:''}))
 assert.ok(pdf.isPDF({name:'read',type:'application/pdf'}))
 assert.ok(!pdf.isPDF({name:'read.pdf.png',type:'image/png'}))
})
test('PDF pages stay in source order and ranges stay bounded',()=>{
 assert.deepEqual(pdf.range(11,13,30),[11,12,13])
 assert.deepEqual(pdf.range(1,1,1),[1])
 for(const args of [[0,1,10],[2,1,2],[1,11,50],[2,5,4],[1.1,3,4]])assert.deepEqual(pdf.range(...args),[])
})
test('portrait and landscape page render sizes are bounded',()=>{
 assert.equal(pdf.scale(500,700,2),2)
 assert.equal(pdf.scale(1800,900,10),.5)
 assert.throws(()=>pdf.scale(1,0,2))
})
