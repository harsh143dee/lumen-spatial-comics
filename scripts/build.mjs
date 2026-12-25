import {existsSync,readFileSync,readdirSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
const mime={mjs:'application/javascript; charset=utf-8',html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css',webp:'image/webp',svg:'image/svg+xml',txt:'text/plain; charset=utf-8',json:'application/json'}
const assets={}
for(const entry of readdirSync('dist',{withFileTypes:true})){
 const name=entry.name,type=mime[name.split('.').pop()]
 if(entry.isFile()&&type)assets[name]=[type,readFileSync('dist/'+name,'base64')]
}
const code=['proxy','worker'].map(name=>readFileSync('server/'+name+'.mjs','utf8')).join('\n')
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
if(existsSync(".openai/hosting.json"))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
writeFileSync('dist/server/index.js',code+'\nconst assets='+JSON.stringify(assets)+';\n')
