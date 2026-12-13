// Local development server for the Worker, including the Pro settings check.
import http from 'node:http'
import {readFileSync} from 'node:fs'
import './build.mjs'
const worker=(await import('data:text/javascript;base64,'+readFileSync('dist/server/index.js','base64'))).default
const option=key=>process.argv.includes(key)?process.argv[process.argv.indexOf(key)+1]:null
const port=Number(option('--port')||process.env.PORT)||4173
http.createServer(async(req,res)=>{
 try{
   const init={method:req.method,headers:req.headers}
   if(req.method==='POST'){init.body=req;init.duplex='half'}
   const r=await worker.fetch(new Request('http://'+req.headers.host+req.url,init),process.env)
   res.writeHead(r.status,Object.fromEntries(r.headers))
   res.end(Buffer.from(await r.arrayBuffer()))
 }catch{res.writeHead(500);res.end('Local server error')}
}).listen(port,option('--host')||'127.0.0.1')
