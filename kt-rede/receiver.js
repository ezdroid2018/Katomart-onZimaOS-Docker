'use strict'
if(location.origin==='http://127.0.0.1:16440'){
 let current,disconnect
 function attach(){
  const file=document.querySelector('webview[partition="extraction"] input[type=file]')
  if(current===file)return
  disconnect?.()
  current=file
  if(!file)return
  const input=document.createElement('input'),button=document.createElement('button')
  input.placeholder='Código do KT Rede'
  input.setAttribute('aria-label',input.placeholder)
  button.type='button'
  file.parentElement.after(input,button)
  let port,timer,rows=[]
  const reset=disconnect=()=>{
   clearTimeout(timer)
   timer=null
   rows=[]
   const old=port
   port=null
   old?.disconnect()
   button.textContent='Conectar KT Rede'
  }
  reset()
  button.onclick=event=>{
   if(!event.isTrusted)return
   if(port)return reset()
   const name=input.value.trim()
   if(!name)return
   input.value=''
   const p=port=chrome.runtime.connect({name})
   button.textContent='Conectando…'
   timer=setTimeout(()=>{reset();input.placeholder='Confira o código'},15000)
   p.onDisconnect.addListener(()=>{void chrome.runtime.lastError;if(port===p)reset()})
   p.onMessage.addListener(msg=>{
    if(port!==p)return
    if(msg.ready){
     clearTimeout(timer)
     timer=null
     button.textContent='Desconectar KT Rede'
    }else if(msg.row){
     rows.push(msg.row)
     if(!timer)timer=setTimeout(()=>{
      timer=null
      const transfer=new DataTransfer()
      transfer.items.add(new File([JSON.stringify(rows)],'kt.json',{type:'application/json'}))
      rows=[]
      file.files=transfer.files
      file.dispatchEvent(new Event('change'))
     },300)
    }
   })
  }
 }
 new MutationObserver(attach).observe(document.documentElement,{subtree:true,childList:true})
 attach()
}
