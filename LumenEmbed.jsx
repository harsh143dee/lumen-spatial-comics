// Pass trusted HTML from Lumen's Export reader HTML command.
export function LumenEmbed({html,title='Lumen episode',height='85vh'}){
  return <iframe sandbox="allow-scripts" style={{width:'100%',height,border:0}} title={title} srcDoc={html}/>
}
