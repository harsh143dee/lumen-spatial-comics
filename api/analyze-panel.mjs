import {handle,groq} from '../server/proxy.mjs'
export default async function analyzePanel(req,res){
 const headers=new Headers(req.headers)
 const body=req.method==='POST'?JSON.stringify(req.body):undefined
 const request=new Request('https://'+req.headers.host+'/api/analyze-panel',{method:req.method,headers,body})
 const response=await handle(request,process.env,req.headers['x-real-ip'],groq,true)
 response.headers.forEach((value,key)=>res.setHeader(key,value))
 res.status(response.status).end(await response.text())
}
