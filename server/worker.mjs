// Generated asset map is appended at build time. Only explicitly packed files are served.
async function runFal(key,input){
 const result=await fetch('https://fal.run/'+model,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(210000),
   headers:{Authorization:'Key '+key,'Content-Type':'application/json','X-Fal-No-Retry':'1','X-Fal-Store-IO':'0'},
   body:JSON.stringify(input)
 })
 if(!result.ok)throw {status:result.status}
 return result.json()
}
export default {
 async fetch(request,env){
   const path=new URL(request.url).pathname
   if(path==='/api/analyze-panel')return handle(request,env,request.headers.get('cf-connecting-ip'),groq,true)
   if(path==='/api/decompose')return handle(request,env,request.headers.get('cf-connecting-ip'),runFal)
   const name=path==='/'?'index.html':path==='/evidence'?'evidence.html':path.slice(1)
   if(!Object.hasOwn(assets,name))return new Response('Missing file',{status:404})
   const [type,data]=assets[name]
   const raw=atob(data),bytes=new Uint8Array(raw.length)
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
   return new Response(request.method==='HEAD'?null:bytes,{headers:{
     'Content-Type':type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
     'Cache-Control':type.startsWith('image/')?'public, max-age=3600':'no-cache'
   }})
 }
}
