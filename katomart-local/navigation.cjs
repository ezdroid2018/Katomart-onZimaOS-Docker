'use strict'
// Compatibility for a standard browser. Never proxy third-party HTML or attach the desktop preload.
module.exports=function navigation(){
 const installed=new WeakSet()
 const entries=new Map()
 let notify,active=false,id=0
 const unsupported=async()=>{
  alert('Esse comando exige a sessão da janela Electron. A prévia e o arquivo importado não compartilham essa sessão.')
  return {success:false,deepCapture:false}
 }
 async function save(kind,{gzip,dropSegments}={}){
  try{
   const rows=Array.from(entries.values()).filter(e=>!dropSegments||!/[.](ts|m4s|cmfv|cmfa)$/i.test(new URL(e.request.url).pathname))
   if(!rows.length)return {success:false,error:'Nenhuma requisição para exportar'}
   const log={version:'1.2',creator:{name:'KT Rede',version:'1'},entries:rows}
   let blob=new Blob([JSON.stringify(kind==='har'?{log}:rows)],{type:'application/json'})
   if(gzip)blob=await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob()
   const a=document.createElement('a')
   a.download='requisicoes.'+kind+(gzip?'.gz':'')
   a.href=URL.createObjectURL(blob)
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),60000)
   return {success:true,count:rows.length}
  }catch{return {success:false,error:'Falha ao preparar arquivo'}}
 }
 Object.assign(window.electron.extraction,{
  start:async()=>({capturing:active=true}),stop:async()=>({capturing:active=false}),
  status:async()=>({capturing:active,deepCapture:false}),setDeepCapture:unsupported,
  clear:async()=>entries.clear(),getEntry:async key=>entries.get(key),
  onRequest(fn){notify=fn;return ()=>{notify=null;entries.clear()}},
  exportHar:o=>save('har',o),exportJson:o=>save('json',o),
  cookies:new Proxy({list:async()=>[]},{get:(t,k)=>t[k]||unsupported})
 })
 function setup(view){
  if(installed.has(view))return
  installed.add(view)
  view.style.cssText='display:flex;width:100%;height:100%;flex-direction:column;background:#171721;color:white'
  const box=document.createElement('section')
  box.style.cssText='padding:16px;line-height:1.55;overflow-wrap:anywhere'
  const note=document.createElement('p')
  note.textContent='Para exportar HAR ou JSON, abra o site em outra aba e use F12 → KT Rede (extensão local do projeto). A prévia não captura tráfego. O login da aba não conecta o motor no Docker.'
  const link=document.createElement('a')
  link.target='_blank'
  link.rel='noopener noreferrer'
  const preview=document.createElement('button')
  preview.type='button'
  preview.textContent='Ver prévia'
  for(const control of [preview,link])control.style.cssText='display:inline-block;margin:10px 10px 0 0;padding:8px 14px;border-radius:8px;background:#6141b2;color:white'
  const label=document.createElement('label'),file=document.createElement('input'),result=document.createElement('p')
  label.textContent='Carregar HAR ou JSON do KT Rede no painel '
  file.type='file'
  file.accept='.har,.json'
  label.append(file)
  result.setAttribute('role','status')
  result.textContent='Capturando indica que o painel aceita arquivos. Use apenas capturas próprias sem dados privados.'
  file.onchange=async()=>{
   const f=file.files[0]
   if(!f)return
   file.value=''
   try{
    if(f.size>16*1024*1024)throw Error()
    const data=JSON.parse(await f.text()),rows=data?.log?.entries??data
    if(!Array.isArray(rows)||entries.size+rows.length>5000)throw Error()
    const clean=rows.map(e=>{
     const q=e.request,r=e.response,u=new URL(q.url)
     if(!/^https?:$/.test(u.protocol)||typeof q.method!=='string'||!Number.isInteger(r.status))throw Error()
     const base={headers:[],cookies:[],headersSize:-1,bodySize:-1,httpVersion:''}
     const time=Number.isFinite(e.time)?Math.max(0,e.time):0
     const timings=Object.fromEntries(['blocked','dns','connect','send','wait','receive','ssl'].map(k=>[k,Number.isFinite(e.timings?.[k])?e.timings[k]:-1]))
     return {startedDateTime:new Date(e.startedDateTime).toISOString(),time,cache:{},timings,
      request:{...base,url:u.origin+u.pathname,method:q.method,queryString:[]},
      response:{...base,status:r.status,statusText:'',redirectURL:'',content:{
       mimeType:typeof r.content?.mimeType==='string'?r.content.mimeType:'',size:Number.isFinite(r.content?.size)?r.content.size:0}}}
    })
    if(!view.isConnected||!active||!notify){result.textContent='Ative a captura no painel antes de importar.';return}
    for(const e of clean){
     entries.set(++id,e)
     notify({id,url:e.request.url,method:e.request.method,status:e.response.status,mimeType:e.response.content.mimeType,resourceType:'other',time:e.time})
    }
    result.textContent=clean.length+' requisições importadas sem parâmetros, cabeçalhos, cookies ou corpos.'
   }catch{result.textContent='Arquivo inválido ou limite excedido (16 MiB, 5000 requisições).'}
  }
  box.append(note,label,result,preview,link)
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
  set(view.getAttribute('src'),false)
 }
 const observe=()=>document.querySelectorAll('webview[partition="extraction"]').forEach(setup)
 new MutationObserver(observe).observe(document.documentElement,{childList:true,subtree:true})
 observe()
}
