const library=Episodes.storage(),draft=[]
let readerTitle='',savedId='',opening=0
const feedback=msg=>$('feedback').textContent=msg
function refreshDraft(){
 $('sequence').textContent='Episode builder · '+draft.length
 $('emptyQueue').hidden=!!draft.length
 for(const id of ['publish','exportEpisode','embed'])$(id).disabled=!draft.length
 $('queue').replaceChildren()
 draft.forEach((p,i)=>{
   const row=document.createElement('li'),img=new Image(),name=document.createElement('span')
   img.src=p.layers[0];img.alt=''
   name.textContent=(i+1)+'. '+p.name
   row.append(img,name)
   for(const [label,action,delta] of [['↑','Move up',-1],['↓','Move down',1],['×','Remove',0]]){
     const b=document.createElement('button');b.textContent=label;b.title=action
     b.setAttribute('aria-label',action+' panel '+(i+1))
     b.disabled=delta<0&&!i||delta>0&&i===draft.length-1
     b.onclick=()=>{if(delta)Episodes.move(draft,i,delta);else draft.splice(i,1);refreshDraft()}
     row.append(b)
   }
   $('queue').append(row)
 })
}
function addPanels(list){
 if(loading||!list.length)return
 try{
   const next=list.map(Episodes.snapshot)
   Episodes.create('',draft.concat(next))
   draft.push(...next);refreshDraft()
   feedback('Draft ready. Publish to keep this episode in this browser.')
   statusLine.textContent='Added '+next.length+' · '+draft.length+' in this episode'
 }catch{statusLine.textContent='Episode too large. Publish a shorter chapter.'}
}
$('add').onclick=()=>addPanels([current()])
$('batch').onclick=()=>addPanels(banks[0])
$('sequence').onclick=()=>$('builder').scrollIntoView({block:'center'})
$('preset').onchange=e=>{
 const s=current();s.strength=Number(e.target.value)/1000
 controls(s,$('controls'));guideMargin()
}
function guideMargin(){
 const s=current()
 if(s)$('frame').style.setProperty('--margin',Math.max(4,s.strength*Math.abs(s.z.at(-1))/55*100+1)+'%')
}
$('controls').addEventListener('input',guideMargin)
$('safe').onclick=()=>{
 guideMargin();$('safe').ariaPressed=String($('frame').classList.toggle('guides'))
}
$('preview').ondragover=e=>{e.preventDefault();$('preview').classList.add('dragging')}
$('preview').ondragleave=()=>$('preview').classList.remove('dragging')
$('preview').ondrop=e=>{
 e.preventDefault();$('preview').classList.remove('dragging')
 if(!loading)$('file').onchange({target:{files:e.dataTransfer.files}})
}
const packageDraft=()=>Episodes.create($('episodeName').value,draft)
$('exportEpisode').onclick=()=>{
 try{download('episode.lumen.json',JSON.stringify(packageDraft()),'application/json');feedback('Episode file includes artwork, depth and visibility.')}
 catch{feedback('Could not package the episode. Try a shorter chapter.')}
}
$('embed').onclick=async()=>{
 try{
   const data=packageDraft().panels.map(({visible,layers,z,map,strength,edge})=>({visible,layers,z,map,strength,edge}))
   const html=await exportHTML(data,true)
   const snippet='<iframe title="Lumen episode" sandbox="allow-scripts" style="width:100%;height:85vh;border:0" srcdoc="'+html.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')+'"></iframe>'
   try{await navigator.clipboard.writeText(snippet);feedback('Copied a self-contained iframe with all episode artwork.');$('snippet').hidden=true}
   catch{$('snippet').value=snippet;$('snippet').hidden=false;$('snippet').select();feedback('Clipboard unavailable. Copy the selected embed code.')}
 }catch{feedback('Unable to build the embed. Export .lumen.json instead.')}
}
async function updateList(){
 const entries=await library.list()
 $('published').replaceChildren(...entries.sort((a,b)=>b.time-a.time).map(e=>new Option(e.title,e.id)))
 $('switcher').value=savedId
}
async function hydrate(e){
 Episodes.validate(e)
 const list=[]
 for(const [index,p] of e.panels.entries()){
   const layers=await Promise.all(p.layers.map(url=>imageCanvas(url,1600)))
   const s={name:p.name,index,art:layers[0],layers,map:p.map?layers[1]:null,z:[...p.z],visible:[...p.visible],strength:p.strength,edge:p.edge}
   compose(s);list.push(s)
 }
 return list
}
function displayEpisode(id,title,scenes){
 reading=scenes;readerTitle=title;savedId=id
 $('switcher').value=id;$('deleteEpisode').hidden=!id
 $('readerNotice').textContent=scenes&&!id?'Unsaved preview · Publish from Engine to keep it.':''
 if(scenes&&!id)$('switcher').selectedIndex=-1
 mode(false)
}
async function openEpisode(id){
 const ticket=++opening
 if(!id)return displayEpisode('','',null)
 try{
   const episode=await library.get(id),list=await hydrate(episode)
   if(ticket===opening)displayEpisode(id,episode.title,list)
 }catch{$('readerNotice').textContent='Could not read this episode. Try importing the original file.';$('switcher').value=savedId}
}
async function saveAndRead(e){
 const list=await hydrate(e)
 const id=await library.save(e)
 await updateList();opening++;displayEpisode(id,e.title,list)
}
$('publish').onclick=async()=>{
 $('publish').disabled=true;feedback('Saving episode to this browser…')
 try{await saveAndRead(packageDraft());feedback('Published in this browser. Publishing again creates a new edition.')}
 catch{feedback('Could not save. Check browser storage or export the episode file.')}
 finally{$('publish').disabled=!draft.length}
}
function previewDraft(){setTool('');opening++;displayEpisode('','Panel preview',banks[stack])}
$('switcher').onchange=e=>openEpisode(e.target.value)
$('importEpisode').onclick=()=>$('episodeFile').click()
$('episodeFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
   if(file.size>Episodes.limit)throw Error()
   $('readerNotice').textContent='Importing episode…'
   await saveAndRead(JSON.parse(await file.text()))
 }catch{$('readerNotice').textContent='Import failed. Check the .lumen.json file and available browser storage.'}
}
$('deleteEpisode').onclick=async()=>{
 if(!savedId||!confirm('Delete “'+readerTitle+'” from this browser?'))return
 try{await library.remove(savedId);await openEpisode('');await updateList()}
 catch{$('readerNotice').textContent='Storage unavailable.'}
}
function focusRead(value){
 document.body.classList.toggle('focus',value);$('unfocus').hidden=!value;$('focus').ariaPressed=String(value)
}
$('focus').onclick=()=>focusRead(true)
$('unfocus').onclick=()=>focusRead(false)
addEventListener('keydown',e=>{if(e.key==='Escape')focusRead(false)})
refreshDraft()
updateList().catch(()=>feedback('Browser storage unavailable. Use Export to keep your work.'))
mode(true)
