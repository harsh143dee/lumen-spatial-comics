const $=id=>document.getElementById(id)
const icons={
 book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
 sliders:'M3 7H8M12 7H21M3 17H14M18 17H21M8 4V10H12V4ZM14 14V20H18V14Z',
 phone:'M7 2H17Q19 2 19 4V20Q19 22 17 22H7Q5 22 5 20V4Q5 2 7 2M11 18H13',
 expand:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9A3 3 0 1 1 13 12L12 14M12 17V17.1',
 layers:'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
 upload:'M4 15V21H20V15M12 16V3M6 9L12 3L18 9',
 mouse:'M5 9A7 7 0 0 1 19 9V15A7 7 0 0 1 5 15ZM12 6V10',
 down:'M12 4V20M6 14L12 20L18 14'
}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(b=>{
 if(b.title)b.setAttribute('aria-label',b.title)
 b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon))
})
const script=[
 ['sunset','mira','Dad… can you<br>hear me?','Mira looks across a bay at sunset.'],
 ['sunset','radio','Mira? It’s the<br>last train.','An old radio crackles to life.'],
 ['station','voice','But this line<br>closed ten<br>years ago.','Mira clutches the radio at an empty station.'],
 ['station','wave','Look up,<br>little star.','A glowing train crosses the sky. Mira waves.'],
 ['sunset','mira','I see you,<br>Dad.','Mira watches the sun return.']
]
const fence=`<svg width="100%" height="100%" viewBox="0 0 1000 560" preserveAspectRatio="none">
<g fill="none" stroke="#191631"><path d="M0 436L1000 390M0 493L1000 447" stroke-width="9"/>
<path d="M98 432V560M354 420V560M610 408V560M866 396V560" stroke-width="12"/>
<path d="M0 430L1000 384" stroke="#fa9e68" stroke-width="2"/>
<path d="M0 116Q155 191 359 49Q542 21 650 -60M0 93Q155 172 359 49" stroke-width="2"/>
<path d="M370 47l-13 8 14 3m-20-8q-20-22-27-17q14 1 27 17q7-16 25-19q-16 1-25 19" stroke-width="3" fill="#191631"/></g></svg>`
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const touch=matchMedia('(pointer:coarse)').matches
let active=0,motion=!reduce,inspect=false,gyro=false,origin=null,tx=0,ty=0
let panels=script.map(([bg,fg,line,alt],i)=>{
 const parts=[`<img src="${bg}.webp" alt="">`,i===3?'<img src="train.webp" alt="">':fence,
 `<img src="${fg}.webp" alt="${alt}">`,`<div class="balloon">${line}</div>`]
 const p=Spatial.panel(parts,['bg','mid','fg','text'])
 p.classList.add('p'+(i+1))
 $('story').append(p)
 if(!i)p.insertAdjacentHTML('afterend',`<div class="hint">${icon(touch?'phone':'mouse')}${touch?'Swipe sideways':'Move your cursor'} to explore depth <span></span>${icon('down')+'Scroll to read'}</div>`)
 const b=document.createElement('button')
 b.textContent='0'+(i+1); b.title='Panel '+(i+1);b.onclick=()=>jump(i);$('rail').append(b)
 return p
})
function jump(i){panels[i]?.scrollIntoView({block:'center',behavior:reduce?'instant':'smooth'})}
function mode(studio){
 $('reader').hidden=studio;$('studio').hidden=!studio
 $('read').classList.toggle('selected',!studio);$('edit').classList.toggle('selected',studio)
 scrollTo(0,0)
 if(studio){$('focus').ariaPressed="false";document.body.classList.remove('focus');$('unfocus').hidden=true;if(!motion&&!reduce)$('spatial').click();startStudio()}else restoreReader()
}
$('edit').onclick=$('create').onclick=()=>mode(true)
$('read').onclick=()=>mode(false)
$('replay').onclick=()=>{if(inspect)$('inspect').click();scrollTo(0,0)}
$('spatial').onclick=()=>{$('spatial').ariaPressed=String(motion=!motion);if(!motion&&gyro)disableTilt()}
$('spatial').ariaPressed=String(motion)
$('inspect').onclick=()=>{
 inspect=!inspect
 $('inspect').ariaPressed=String(inspect)
 $('inspect').innerHTML=icon('layers')+(inspect?'Close X-Ray':'3D X-Ray')
 panels.forEach(p=>p.classList.toggle('exploded',inspect))
}
const modal=$('helpDialog')
function show(html){$('info').innerHTML=html;modal.showModal()}
$('close').onclick=()=>modal.close()
$('help').onclick=()=>show('<h2>Explore Lumen</h2><p>Move your pointer or drag sideways to shift the scene. Use ↑ and ↓ to jump panels. Press I to separate the layers or M to pause motion.</p><p>In Engine, import separated layers or convert flat panels. Add panels to your episode, then publish to this browser. Use Pop-out box or Pin bubble, then view the strip in Reader or export it as HTML. Reopen the same image before importing.</p><a href="evidence.html">View project evidence ↗</a>')
$('phone').onclick=()=>{show('<h2>Read on mobile</h2><img src="qr.svg" alt="QR code for Lumen"><p>Scan to open the hosted reader. On a phone, hold still while enabling tilt.</p><button id="gyro" class="solid">Toggle device tilt</button>');$('gyro').onclick=()=>{modal.close();toggleTilt()}}
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{show('<p>Full screen is unavailable here. Open the reader in a new browser tab.</p>')}}
function sense(e){
 if(!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return
 if(!origin){origin=[e.gamma,e.beta];$('tiltLabel').textContent='Disable Tilt';$('tilt').ariaPressed='true'}
 tx=Lumen.clamp((e.gamma-origin[0])/20);ty=Lumen.clamp((e.beta-origin[1])/20)
}
function disableTilt(){
 removeEventListener('deviceorientation',sense);gyro=false;tx=ty=0
 clearTimeout(tiltTimer);$('tilt').disabled=false;$('tiltLabel').textContent='Enable Tilt';$('tilt').ariaPressed='false'
}
let tiltTimer
async function toggleTilt(){
 if($('tilt').disabled)return
 if(gyro)return disableTilt()
 const fallback=()=>show('<p>No tilt data available. Drag sideways to explore depth.</p>')
 $('tilt').disabled=true
 $('tiltLabel').textContent='Hold still…'
 if(!await Lumen.sensor(window.DeviceOrientationEvent)){disableTilt();return fallback()}
 $('tilt').disabled=false
 gyro=true;origin=null;addEventListener('deviceorientation',sense)
 if(!motion)$('spatial').click()
 tiltTimer=setTimeout(()=>{if(gyro&&!origin){disableTilt();fallback()}},2300)
}
$('tilt').onclick=toggleTilt
addEventListener('keydown',e=>{
 if(modal.open||$('reader').hidden||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
 if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();jump(Lumen.clamp(active+(e.key==='ArrowUp'?-1:1),0,panels.length-1))}
 if(e.key==='i')$('inspect').click()
 if(e.key==='m')$('spatial').click()
})
addEventListener('pointermove',e=>{
 if(gyro)return
 tx=e.clientX/innerWidth*2-1;ty=e.clientY/innerHeight*2-1
})
document.documentElement.onpointerleave=()=>{if(!gyro)tx=ty=0}
let last=0
const camera=Spatial.camera()
function animate(now){
 const dt=(now-last)/1000;last=now
 const [x,y]=camera(motion?tx:0,motion?ty:0,dt)
 if($('reader').hidden)drawStudio(x,y,now,dt)
 else{
   let best=Infinity
   panels.forEach((p,i)=>{
     const r=p.getBoundingClientRect(),offset=Spatial.offset(r)
     if(Math.abs(offset)<best){active=i;best=Math.abs(offset)}
     if(r.bottom>=0&&r.top<=innerHeight)Spatial.render(p,x,y,offset,motion)
   })
   Array.from($('rail').children).forEach((b,i)=>b.classList.toggle('active',i===active))
   syncReader()
 }
 requestAnimationFrame(animate)
}
