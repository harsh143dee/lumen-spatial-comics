import {handle,model} from '../server/proxy.mjs'
export default async function decompose(req,res){
 const headers=new Headers(req.headers)
 const body=req.method==='POST'?JSON.stringify(req.body):undefined
 const request=new Request('https://'+req.headers.host+'/api/decompose',{method:req.method,headers,body})
 const response=await handle(request,process.env,req.headers['x-real-ip'],async(key,input)=>{
   const {createFalClient}=await import('@fal-ai/client')
   const fal=createFalClient({credentials:key})
   const result=await fal.subscribe(model,{input,logs:false,headers:{'X-Fal-No-Retry':'1','X-Fal-Store-IO':'0'}})
   return result.data
 })
 response.headers.forEach((value,key)=>res.setHeader(key,value))
 res.status(response.status).end(await response.text())
}
