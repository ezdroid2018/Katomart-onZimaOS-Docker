'use strict'
// Compatibility for a standard browser. Never proxy third-party HTML or attach the desktop preload.
module.exports=function navigation(){
 const installed=new WeakSet()
 function setup(view){
  if(installed.has(view))return
  installed.add(view)
  view.style.cssText='display:flex;width:100%;height:100%;flex-direction:column;background:#171721;color:white'
  const box=document.createElement('section')
  box.style.cssText='padding:16px;line-height:1.55;overflow-wrap:anywhere'
  const note=document.createElement('p')
  note.textContent='Navegação web · Sem captura. Digite um endereço HTTPS acima e pressione Enter. Se o site bloquear a prévia, abra em outra aba. O login da aba não conecta o motor no Docker.'
  const link=document.createElement('a')
  link.target='_blank'
  link.rel='noopener noreferrer'
  const preview=document.createElement('button')
  preview.type='button'
  preview.textContent='Ver prévia'
  for(const control of [preview,link])control.style.cssText='display:inline-block;margin:10px 10px 0 0;padding:8px 14px;border-radius:8px;background:#6141b2;color:white'
  box.append(note,preview,link)
  view.append(box)
  let frame,current
  function set(raw,open){
   frame?.remove();frame=null
   let u
   try{u=new URL(raw)}catch{}
   if(!u||u.protocol!=='https:'||u.username||u.password||u.port||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)||/\.(localhost|local|internal)$/i.test(u.hostname)){
    link.removeAttribute('href')
    link.textContent='Use um endereço HTTPS público'
    preview.disabled=true
    current=null
    return
   }
   preview.disabled=false
   current=u.href
   link.href=current
   link.textContent='Abrir '+u.hostname+' em outra aba'
   if(!open)return
   frame=document.createElement('iframe')
   frame.title='Prévia de '+u.hostname
   frame.referrerPolicy='no-referrer'
   frame.setAttribute('sandbox','allow-scripts')
   frame.setAttribute('credentialless','')
   frame.style.cssText='width:100%;flex:1;border:0;background:white'
   frame.src=current
   view.append(frame)
  }
  preview.onclick=()=>set(current,true)
  view.loadURL=url=>set(url,true)
  view.reload=()=>set(current,true)
  view.stop=()=>set(current,false)
  view.canGoBack=view.canGoForward=()=>false
  view.getURL=()=>current||''
  // Hide the desktop-only capture panel, including its misleading "Capturando" indicator.
  const style=document.createElement('style')
  style.textContent='div:has(> webview[partition="extraction"]) ~ div {display:none!important}'
  view.append(style)
  set(view.getAttribute('src'),false)
 }
 const observe=()=>document.querySelectorAll('webview[partition="extraction"]').forEach(setup)
 new MutationObserver(observe).observe(document.documentElement,{childList:true,subtree:true})
 observe()
}
