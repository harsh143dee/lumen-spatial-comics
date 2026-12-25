// PDF.js 5.4.624, loaded on demand from the same origin. No document upload.
const PdfPanels=(()=>{
 const batch=10
 const isPDF=file=>file.type==='application/pdf'||/\.pdf$/i.test(file.name)
 function range(first,last,total){
   if(![first,last,total].every(Number.isSafeInteger)||first<1||last<first||last>total||last-first>=batch)return []
   return Array.from({length:last-first+1},(_,i)=>first+i)
 }
 function scale(w,h,count){
   if(!Number.isFinite(w+h)||Math.min(w,h)<=0)throw Error('Invalid page dimensions')
   return (count>4?900:1400)/Math.max(w,h)
 }
 return {batch,isPDF,range,scale}
})()
if(typeof module!=='undefined')module.exports=PdfPanels

let pdfSession
function stopPDF(){
 const session=pdfSession
 pdfSession=null
 session?.render?.cancel()
 session?.task?.destroy().catch(()=>{})
 $('pdfDialog').close()
}
function checkPDF(){
 const s=pdfSession
 if(!s?.doc||s.running)return []
 const pages=PdfPanels.range($('pdfFirst').valueAsNumber,$('pdfLast').valueAsNumber,s.doc.numPages)
 $('pdfImport').disabled=!pages.length
 $('pdfStatus').textContent=pages.length?s.doc.numPages+' pages in file · '+pages.length+' selected':'Choose 1–10 consecutive pages within pages 1–'+s.doc.numPages+'.'
 $('pdfImport').textContent=s.reader?'Open in Reader':'Import into Engine'
 return pages
}
async function openPDF(file,reader){
 if(!file||loading||pdfSession)return
 const s=pdfSession={file,reader}
 $('pdfName').textContent=file.name
 $('pdfRange').hidden=true;$('pdfImport').disabled=true
 $('pdfProgress').hidden=false;$('pdfProgress').removeAttribute('value')
 $('pdfStatus').textContent='Opening PDF…'
 $('pdfDialog').showModal()
 try{
   if(file.size>150*1024*1024)throw Error('size')
   const pdf=await import('./pdf.min.mjs')
   pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',document.baseURI).href
   const data=new Uint8Array(await file.arrayBuffer())
   if(pdfSession!==s)return
   s.task=pdf.getDocument({data,isEvalSupported:false,useWasm:false,useSystemFonts:true,enableXfa:false})
   s.doc=await s.task.promise
   if(pdfSession!==s)return
   const n=s.doc.numPages
   $('pdfFirst').max=$('pdfLast').max=n
   $('pdfFirst').value=1;$('pdfLast').value=Math.min(n,PdfPanels.batch)
   $('pdfRange').hidden=false
   $('pdfProgress').hidden=true
   checkPDF()
 }catch(e){
   if(pdfSession!==s)return
   $('pdfProgress').hidden=true
   $('pdfStatus').textContent=e.name==='PasswordException'?'This PDF is password protected. Choose an unlocked copy.':
    e.message==='size'?'Choose a PDF under 150 MB or split it into smaller chapters.':
    e.name==='TypeError'?'PDF reader could not load. Refresh and try again.':'Cannot open this PDF. Choose a valid, unlocked PDF.'
 }
}
async function importPages(){
 const s=pdfSession,pages=checkPDF()
 if(!pages.length)return
 s.running=true
 $('pdfImport').disabled=true;$('pdfRange').hidden=true
 const bar=$('pdfProgress')
 bar.hidden=false;bar.max=pages.length;bar.value=0
 const list=[]
 try{
   for(const n of pages){
     if(pdfSession!==s)return
     $('pdfStatus').textContent='Rendering page '+n+' · '+(list.length+1)+' of '+pages.length
     const page=await s.doc.getPage(n)
     if(pdfSession!==s)return
     const {width,height}=page.getViewport({scale:1})
     const viewport=page.getViewport({scale:PdfPanels.scale(width,height,pages.length)})
     const img=surface(Math.ceil(viewport.width),Math.ceil(viewport.height))
     s.render=page.render({canvasContext:ctx(img),viewport,background:'#ffffff'})
     await s.render.promise
     s.render=null;page.cleanup()
     if(pdfSession!==s)return
     const panel=makeScene(cropBars(img),s.file.name+' · Page '+n,list.length)
     panel.cropped=panel.art!==img;panel.page=n
     analyze(panel);list.push(panel);bar.value=list.length
     await waitPaint()
   }
   if(pdfSession!==s)return
   stopPDF()
   proMode=false;banks[0]=list;indices[0]=0
   const title=s.file.name.replace(/\.pdf$/i,'').slice(0,90)
   if(!draft.length)$('episodeName').value=title
   await choose(0)
   if(s.reader){opening++;displayEpisode('',title,list)}
   else $('pages').scrollIntoView({block:'center'})
   improve(list)
 }catch{
   if(pdfSession!==s)return
   s.running=false;bar.hidden=true;$('pdfRange').hidden=false
   checkPDF()
   $('pdfStatus').textContent='Page could not be rendered. Try a smaller range. Your previous panels are unchanged.'
 }
}
if(typeof document!=='undefined'){
 const input=$('pdfFile')
 let reader=false
 for(const id of ['enginePdf','readerPdf'])$(id).onclick=()=>{
   reader=id==='readerPdf';input.value='';input.click()
 }
 input.onchange=()=>openPDF(input.files[0],reader)
 $('pdfFirst').oninput=$('pdfLast').oninput=checkPDF
 $('pdfImport').onclick=importPages
 $('pdfCancel').onclick=stopPDF
 $('pdfDialog').oncancel=e=>{e.preventDefault();stopPDF()}
}
