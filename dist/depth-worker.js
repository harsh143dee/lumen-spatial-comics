// No panel bytes are sent to a server. Only model and runtime assets are fetched.
let estimator
self.onmessage=async({data:{pixels,w,h,id}})=>{
 try{
   const {env,pipeline,RawImage}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.min.js')
   env.allowLocalModels=false
   env.backends.onnx.wasm.numThreads=1
   estimator??=await pipeline('depth-estimation','onnx-community/depth-anything-v2-small',{
     dtype:'q8',device:'wasm',
     progress_callback:e=>{if(e.status==='progress')postMessage({percent:Math.round(e.progress*.85)})}
   })
   postMessage({percent:90})
   const {depth}=await estimator(new RawImage(pixels,w,h,4).rgb())
   const map=new Uint8Array(w*h)
   for(let i=0;i<map.length;i++){
     const x=Math.floor(i%w*depth.width/w),y=Math.floor(Math.floor(i/w)*depth.height/h)
     map[i]=depth.data[(y*depth.width+x)*depth.channels]
   }
   if(map.every(v=>v===map[0]))throw Error('No depth contrast')
   postMessage({id,map},[map.buffer])
 }catch{postMessage({id,failed:true})}
}
