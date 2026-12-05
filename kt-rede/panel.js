'use strict'
function sanitize(entry){
 const {request:q,response:r}=entry
 const url=new URL(q.url)
 if(!['https:','http:'].includes(url.protocol))return null
 const sizes=x=>({headersSize:x.headersSize??-1,bodySize:x.bodySize??-1,headers:[],cookies:[],httpVersion:x.httpVersion||''})
 return {
  startedDateTime:entry.startedDateTime,time:entry.time,
  request:{...sizes(q),method:q.method,url:url.origin+url.pathname,queryString:[]},
  response:{...sizes(r),status:r.status,statusText:'',redirectURL:'',
    content:{size:r.content?.size??0,mimeType:r.content?.mimeType||''}},
  cache:{},timings:Object.fromEntries(['blocked','dns','connect','send','wait','receive','ssl'].map(k=>[k,entry.timings[k]??-1]))
 }
}
const $=s=>document.querySelector(s)
let entries=[],filtered=[],timer
const row=e=>[e.request.method,e.response.status,e.request.url].join('  ')
function render(){
 filtered=entries.filter(e=>row(e).toLowerCase().includes($('input').value.toLowerCase()))
 $('[role=status]').textContent=filtered.length+' requisições selecionadas'
 $('pre').textContent=filtered.map(row).join('\n')
 $('#har').disabled=$('#json').disabled=!filtered.length
}
function refresh(){
 chrome.devtools.network.getHAR(log=>{
  entries=log.entries.map(e=>{try{return sanitize(e)}catch{return null}}).filter(Boolean)
  render()
 })
}
function save(kind){
 const log={version:'1.2',creator:{name:'KT Rede',version:'1.0.0'},entries:filtered}
 const data=kind==='har'?{log}:filtered
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const a=document.createElement('a')
 a.href=url
 a.download='requisicoes.'+kind
 a.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
$('#refresh').onclick=refresh
$('input').oninput=render
$('#har').onclick=()=>save('har')
$('#json').onclick=()=>save('json')
let code,port
function stop(){
 const old=port
 port=code=null
 old?.disconnect()
 $('#connection').textContent=''
 $('#live').textContent='Conectar ao painel local'
}
$('#live').onclick=()=>{
 if(code||port)return stop()
 code=crypto.randomUUID()
 $('#connection').textContent='Cole na Navegação de Extração do Katomart: '+code
 $('#live').textContent='Desconectar'
}
chrome.runtime?.onConnect.addListener(p=>{
 if(!code||p.name!==code||p.sender?.origin!=='http://127.0.0.1:16440'||p.sender.frameId!==0)return
 code=null
 port=p
 p.onDisconnect.addListener(()=>{if(port===p)stop()})
 p.postMessage({ready:true})
 $('#connection').textContent='Enviando novas requisições ao Katomart local'
})
chrome.devtools.network.onRequestFinished.addListener(entry=>{
 if(port){
  try{const row=sanitize(entry);if(row)port.postMessage({row})}catch{stop()}
 }
 if(!timer)timer=setTimeout(()=>{timer=null;refresh()},800)
})
chrome.devtools.network.onNavigated.addListener(refresh)
render()
refresh()
