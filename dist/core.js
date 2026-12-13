const Lumen=(()=>{
  const clamp=(v,a=-1,b=1)=>Math.max(a,Math.min(b,v))
  function spring(state,target,dt){
    // Semi-implicit Euler. Bound the timestep after background-tab pauses.
    dt=clamp(dt,0,1/30)
    state.v+=(165*(target-state.x)-23*state.v)*dt
    state.x+=state.v*dt
    return state.x
  }
  async function sensor(api){
    try{return !!api && (!api.requestPermission || await api.requestPermission()==='granted')}
    catch{return false}
  }
  function parse(json){
    const p=JSON.parse(json)
    const range=x=>Number.isFinite(x)&&x>=0&&x<=1
    if(!p||p.version!==1||typeof p.source!=='string'||!p.source.length||
      ![p.depth,p.pop,p.edge].every(range)||!Array.isArray(p.pins)||p.pins.length>24||
      !p.pins.every(b=>Array.isArray(b)&&b.length===4&&b.every(range)&&b[2]>0&&b[3]>0&&
      b[0]+b[2]<=1.000001&&b[1]+b[3]<=1.000001))throw Error('Invalid spatial manifest')
    return p
  }
  // Low-resolution contrast, saturation and composition prior, then box smoothing.
  function estimate(rgba,w,h){
    const a=new Float32Array(w*h),out=new Uint8Array(w*h)
    for(let i=0;i<a.length;i++){
      const k=i*4,x=i%w/w,y=Math.floor(i/w)/h
      const [r,g,b]=[rgba[k],rgba[k+1],rgba[k+2]]
      const chroma=(Math.max(r,g,b)-Math.min(r,g,b))/255
      const contrast=i>=w?Math.abs(r-rgba[k-w*4])/255:0
      a[i]=clamp(.36*y+.35*Math.exp(-8*((x-.5)**2+(y-.54)**2))+.29*chroma+.45*contrast,0,1)
    }
    for(let i=0;i<a.length;i++){
      let sum=0
      for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++)
        sum+=a[clamp(Math.floor(i/w)+j,0,h-1)*w+clamp(i%w+k,0,w-1)]
      out[i]=Math.round(sum*255/49)
    }
    return out
  }
  return {clamp,spring,sensor,parse,estimate}
})()
if(typeof module!=='undefined')module.exports=Lumen
