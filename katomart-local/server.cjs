'use strict'
const http = require('node:http')
const crypto = require('node:crypto')
const fs = require('node:fs')
const lab=process.env.KT_LAB==='1'
const publicOrigin = lab?'http://127.0.0.1:16441':'http://127.0.0.1:16440'
const key = crypto.randomBytes(24).toString('hex')
const match = value => typeof value==='string' && /^[a-f0-9]{48}$/.test(value) &&
  crypto.timingSafeEqual(Buffer.from(value),Buffer.from(key))
const noArgs = a => a.length===0
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const exec=require('node:util').promisify(require('node:child_process').execFile)
async function x(...args){return (await exec('xdotool',args,{timeout:6000})).stdout.trim()}
let choosing=false
async function choose(call,path){
 if(choosing)throw Error()
 choosing=true
 let window
 const result=call('selectCourseFolder',[]).catch(()=>null)
 try{
  window=await x('search','--sync','--onlyvisible','--name','^Select the course root folder$')
  if(!/^\d+$/.test(window))throw Error()
  await sleep(600)
  await x('windowfocus',window,'key','ctrl+l')
  await sleep(350)
  await x('key','ctrl+a')
  await x('type','--delay','30',path)
  await sleep(800)
  const geometry=await x('getwindowgeometry','--shell',window)
  const w=Number(geometry.match(/WIDTH=(\d+)/)[1]),h=Number(geometry.match(/HEIGHT=(\d+)/)[1])
  await x('mousemove','--window',window,String(w-50),String(h-22),'click','1')
  if(await Promise.race([result,sleep(6500)])!==path)throw Error()
  return path
 }catch(e){
  if(/^\d+$/.test(window))await x('windowfocus',window,'key','Escape').catch(()=>{})
  throw e
 }finally{choosing=false}
}
const id = x => Number.isSafeInteger(x) && x>=0 || typeof x==='string' && /^[a-z0-9_-]{1,96}$/i.test(x)
const oneId = a => a.length===1 && id(a[0])
const rules = new Map()
const folder = p => typeof p==='string' && /^\/cursos\/[^/.][^/]*$/.test(p) &&
  fs.realpathSync(p)===p && fs.statSync(p).isDirectory()
function safeTree(path){
  for(const d of fs.readdirSync(path,{withFileTypes:true})){
    if(d.isDirectory())safeTree(path+'/'+d.name)
    else if(!d.isFile())throw Error('Pasta contém link ou arquivo especial')
  }
}
for(const n of ['scanCoursePreview','importCourseLocal']) rules.set(n,a=>{
  if(a.length!==2||!folder(a[0])||!a[1]||Object.keys(a[1]).length!==2||
      !id(a[1].structureType)||!id(a[1].enumPattern))return false
  safeTree(a[0])
  return true
})
const mediaPath=p=>typeof p==='string' && p.startsWith('/cursos/') && /\.mp4$/i.test(p) &&
  fs.realpathSync(p)===p && fs.statSync(p).isFile()
rules.set('getMediaUrl',a=>a.length===1&&mediaPath(a[0]))
rules.set('cancelImport',noArgs)
rules.set('courseDiskUsage.list',noArgs)
rules.set('courseDiskUsage.refresh',a=>noArgs(a)||oneId(a))
rules.set('getLessonPrescriptions',oneId)
rules.set('registerLessonCompletion',oneId)
rules.set('invoke',([channel,...a])=>{
 if(['db:getTags','db:getTodayProgress','db:getCategoriesWithSubcategories'].includes(channel))return noArgs(a)
 if(channel==='db:getDailyTrackingHistory')return a.length===1 && Number.isInteger(a[0]) && a[0]>0 && a[0]<=366
 if(channel==='db:addLessonStudyTime')return a.length===1&&Number.isInteger(a[0])&&a[0]>=0&&a[0]<=86400
 return ['db:getLessonGateStatus','db:getAdjacentLessons','db:getLessonTags','db:updateLessonLastAccessed',
   'db:getModuleTags','db:getModuleCategories','db:getModuleSubcategories','lesson:readDescription',
   'db:getCourseExamPlacements','db:getCourseCategories','db:getCourseSubcategories','qb:question:listByLesson'].includes(channel)&&oneId(a)
})
rules.set('updateProgress',a=>{
 const [x]=a,p=x?.progress
 return a.length===1 && id(x?.lessonId) && Object.keys(x).length===2 && p && Object.keys(p).every(k=>
  k==='status'?['in-progress','completed'].includes(p.status):
  k==='source'?p.source==='manual':k==='is_favorite'?typeof p.is_favorite==='boolean':
  k==='playback_position'&&Number.isFinite(p[k])&&p[k]>=0)
})
rules.set('selectCourseFolder',a=>a.length===1&&folder(a[0])&&/^\/cursos\/[a-zA-Z0-9 _.-]{1,100}$/.test(a[0]))
for(const name of ['getAppVersion','checkAuth','loginAnonymous','logout','getSiteFlags','getStorePlans',
  'getCourses','getCoursesFull','getCollections','getDecks','getDataStats','getProgressStats','getAllAnnotations',
  'questionBank.list']) rules.set(name,noArgs)
for(const name of ['getCourseDetails','getCourseCollections','getCourseTags','getLesson','getAnnotations',
  'getDeck','getFlashcardsByDeck','getFlashcardsByLesson']) rules.set(name,oneId)
for(const name of ['getWatchHistory','getWatchNext']) rules.set(name,a=>noArgs(a)||oneId(a))
rules.set('login',a=>{
  const x=a[0]
  return a.length===1 && x && Object.keys(x).every(k=>['email','password','mfaCode','rememberMfaDevice'].includes(k)) &&
    typeof x.email==='string' && x.email.length<=320 && typeof x.password==='string' && x.password.length<=4096 &&
    (x.mfaCode===undefined || typeof x.mfaCode==='string' && x.mfaCode.length<=128) &&
    (x.rememberMfaDevice===undefined || x.rememberMfaDevice===false)
})
const preLogin = new Set(['getAppVersion','login','loginAnonymous','logout','checkAuth','getSiteFlags','getStorePlans'])
const pair = `<!doctype html><html lang="pt-BR"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Katomart · Acesso local</title><style>body{background:#101019;color:white;max-width:32rem;margin:10vh auto;padding:24px;font:17px/1.6 system-ui}code{overflow-wrap:anywhere;color:#d4baff}input,button{display:block;width:100%;padding:14px;box-sizing:border-box;font:inherit;border-radius:10px;border:0;margin:12px 0}button{background:#813ce2;color:white;cursor:pointer}small{color:#cecbd9}</style>
<small>DOCKER LOCAL · ADAPTAÇÃO EXPERIMENTAL</small><h1>Conectar ao Katomart</h1>
<p>No PowerShell, execute o comando abaixo. Cole o código gerado para esta execução do contêiner.</p>
<code>docker exec kt-original-local-app-1 cat /tmp/kt-code</code>
<form><label>Código local<input type=password required autocomplete=off></label><button>Conectar</button></form>
<p role=status></p><small>O login do Katomart vem depois. Não digite sua senha aqui. Esta versão oferece acesso parcial ao painel e a cursos MP4 locais. Downloads e integrações de plataformas ainda não estão disponíveis.</small>
<script>
document.querySelector("form").onsubmit=async e=>{
 e.preventDefault()
 const k=document.querySelector("input").value.trim()
 const status=document.querySelector("[role=status]")
 try{
 const r=await fetch("/kt-call",{method:"POST",headers:{"Content-Type":"application/json","X-KT-Key":k},body:JSON.stringify(["getAppVersion",[]])})
 if(!r.ok) throw Error(r.status===403?"Código inválido.":"Electron indisponível.")
 sessionStorage.setItem("kt-code",k)
 location.replace("/")
 }catch(e){status.textContent=e.message}
}
</script></html>`

function client(names){
 const k=sessionStorage.getItem('kt-code')
 if(!k){location.replace('/kt-pair');return}
 const api={}
 for(const name of names){
  const parts=name.split('.')
  const owner=parts.length===1?api:(api[parts[0]]??={})
  owner[parts.at(-1)]=async(...args)=>{
   const response=await fetch('/kt-call',{method:'POST',headers:{'Content-Type':'application/json','X-KT-Key':k},
     body:JSON.stringify([name,args])})
   if(response.status===403){sessionStorage.removeItem('kt-code');location.replace('/kt-pair')}
   if(!response.ok)throw Error('Integração local indisponível para '+name+' ('+response.status+').')
   return response.json()
  }
 }
 const pick=api.selectCourseFolder
 // UI preferences are separate from the desktop settings store.
 const prefs=new Map()
 api.getSetting=async name=>prefs.get(name)??null
 api.saveSetting=async(name,value)=>{
  if(!/player|volume|speed|subtitle|playback/i.test(name))return {success:false}
  prefs.set(name,value)
  return {success:true}
 }
 api.selectCourseFolder=async()=>{
  const folders=await api.localFolders()
  const path=await new Promise(resolve=>{
   const dialog=document.createElement('dialog')
   dialog.setAttribute('aria-label','Pastas do Docker')
   dialog.style.cssText='margin:auto;padding:24px;border-radius:16px;background:#19191e;color:#fafafa;border:1px solid #696976;width:min(90vw,460px);max-height:80vh;overflow:auto;pointer-events:auto'
   const heading=document.createElement('h2')
   heading.textContent='Pastas do Docker'
   heading.style.cssText='font-size:22px;font-weight:700'
   const help=document.createElement('p')
   help.textContent=(folders.length?'Escolha um curso. ':'Nenhuma pasta compatível. ')+'A lista mostra as subpastas de katomart-local/cursos montadas em /cursos. Use nomes sem acentos.'
   help.style.cssText='margin:12px 0;color:#d5d5df'
   dialog.append(heading,help)
   for(const f of [...folders,null]){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=f?f.slice(8):'Voltar sem escolher'
    b.style.cssText='display:block;width:100%;padding:12px;margin-top:8px;border:1px solid #777785;border-radius:9px;overflow-wrap:anywhere;cursor:pointer'
    b.onclick=()=>dialog.close(f||'')
    dialog.append(b)
   }
   dialog.addEventListener('keydown',e=>e.stopPropagation())
   dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue)}
   document.body.append(dialog)
   dialog.showModal()
  })
  return path?pick(path):null
 }
 // Import returns its result via the original promise. Live progress events are unavailable.
 api.onImportProgress=()=>()=>{}
 api.customMaterial={onLinkProgress:()=>()=>{}}
 api.onReencodeProgress=()=>()=>{}
 api.onTelegramEvent=()=>()=>{}
 api.courseDiskUsage.onUpdate=fn=>{
  const timer=setInterval(()=>api.courseDiskUsage.list().then(v=>v?.usage?.forEach(fn)).catch(()=>{}),15000)
  return ()=>clearInterval(timer)
 }
 window.electron=Object.freeze(api)
 // These two routes require native desktop components. Keep the rest of Next.js intact.
 const limited=p=>['/dashboard/downloaders','/dashboard/extraction'].includes(p)
 if(!limited(location.pathname)){
  document.addEventListener('click',e=>{
   const a=e.target.closest?.('a')
   if(!a||a.origin!==location.origin||!limited(a.pathname)||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
   e.preventDefault();e.stopPropagation();location.assign(a.pathname)
  },true)
  window.navigation?.addEventListener('currententrychange',()=>{
   if(limited(location.pathname))location.reload()
  })
 }else{
  document.addEventListener('DOMContentLoaded',async()=>{
   const status=document.querySelector('#status')
   try{
    if(!(await api.checkAuth()).authenticated){location.replace('/login');return}
    if(location.pathname.endsWith('/extraction')){
     status.textContent='Esta função precisa da janela nativa do Electron. Use o Katomart instalado no computador. A página local não captura dados de navegação.'
     return
    }
    const button=document.querySelector('#refresh')
    button.hidden=false
    const refresh=async()=>{
     button.disabled=true
     try{
      const data=await api.localDownloadSummary()
      status.textContent=(data.count?'Tarefas recentes (até 50) · '+data.count:'Nenhuma tarefa recente.')+' '+(data.active?'Tarefa ativa'+(data.total?' · '+data.processed+' de '+data.total:''):'Nenhuma tarefa ativa.')
     }catch{status.textContent='O Katomart não retornou o resumo. Verifique o acesso e tente novamente.'}
     finally{button.disabled=false}
    }
    button.onclick=refresh
    await refresh()
   }catch{status.textContent='Não foi possível confirmar o acesso ao Katomart.'}
  })
 }
}

module.exports=async function start(contents,origin){
 const available=await contents.executeJavaScript(`${JSON.stringify([...rules.keys()])}.filter(n=>typeof n.split('.').reduce((v,k)=>v?.[k],window.electron)==='function')`)
 if(!available.includes('login')||!available.includes('getAppVersion'))throw Error('Preload ausente')
 available.push('localFolders')
 rules.set('localFolders',noArgs)
 available.push('localDownloadSummary')
 rules.set('localDownloadSummary',noArgs)
 const clips=new Map()
 const lessons=new Map()
 async function unlocked(id){
  return id && (await call('invoke',['db:getLessonGateStatus',id]))?.locked===false
 }
 const script='<script>('+client.toString()+')('+JSON.stringify(available)+')</script>'
 // Execute only named operations in the original, local renderer. Never accept scripts or IPC channels.
 async function call(name,args){
  const frame=contents.mainFrame
  if(new URL(frame.url).origin!==origin) throw Error('Origem inválida')
  const code=`(async()=>{
    if(location.origin!==${JSON.stringify(origin)})throw Error()
    if(${!preLogin.has(name)} && !(await window.electron.checkAuth()).authenticated)throw Error()
    return await window.electron.${name}(...JSON.parse(${JSON.stringify(JSON.stringify(args))}))
  })()`
  return frame.executeJavaScript(code)
 }
 const server=http.createServer(async(req,res)=>{
  const reply=(status,body='',type='text/plain')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});res.end(body)
  }
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"script-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'")
  try{
   if(req.headers.host!==new URL(publicOrigin).host || req.headers.origin && req.headers.origin!==publicOrigin)return reply(403)
   if(req.method==='POST' && req.url==='/kt-call'){
    if(req.headers.origin!==publicOrigin || !match(req.headers['x-kt-key']))return reply(403)
    let chunks=[],size=0
    for await (const part of req){size+=part.length;if(size>32768)return reply(413);chunks.push(part)}
    let payload
    try{payload=JSON.parse(Buffer.concat(chunks))}catch{return reply(400)}
    if(!Array.isArray(payload)||payload.length!==2)return reply(400)
    const [name,args]=payload
    if(!available.includes(name)||!Array.isArray(args)||!rules.get(name)(args))return reply(400)
    let value
    if(name==='getLesson' && !await unlocked(args[0]))return reply(409)
    if(name==='getMediaUrl' && !await unlocked(lessons.get(args[0])))return reply(409)
    if(name==='localDownloadSummary'){
     const jobs=await call('downloader.listJobs',[50])
     const active=await call('downloader.getActiveJob',[])
     if(!Array.isArray(jobs)||active?.success===false)throw Error()
     const count=n=>Number.isSafeInteger(n)&&n>=0?n:0
     value={count:jobs.length,active:!!active?.jobId,processed:count(active?.snapshot?.processed),total:count(active?.snapshot?.total)}
    }else if(name==='localFolders'){
     if(!(await call('checkAuth',[])).authenticated)return reply(401)
     value=fs.readdirSync('/cursos',{withFileTypes:true}).filter(d=>d.isDirectory())
       .map(d=>'/cursos/'+d.name).filter(p=>rules.get('selectCourseFolder')([p]))
    }else if(name==='selectCourseFolder')value=await choose(call,args[0])
    else value=await call(name,args)
    if(['login','loginAnonymous','logout'].includes(name)){clips.clear();lessons.clear()}
    if(name==='getLesson' && value?.content_type==='video' && typeof value.content_data==='string')
      lessons.set(value.content_data,args[0])
    if(name==='getMediaUrl'){
      const u=new URL(value)
      if(u.origin!=='http://127.0.0.1:47100')return reply(502)
      const route='/kt-video/'+crypto.randomBytes(24).toString('hex')+'.mp4'
      if(clips.size>=128)clips.delete(clips.keys().next().value)
      clips.set(route,{url:u,path:args[0]})
      value=publicOrigin+route
    }
    return reply(200,JSON.stringify(value??null,(field,v)=>/password|token|secret|cookie|api.?key|authorization|sessionId/i.test(field)?undefined:v),'application/json')
   }
   if(['GET','HEAD'].includes(req.method)&&clips.has(req.url)){
    const clip=clips.get(req.url)
    if(req.headers['sec-fetch-site']!=='same-origin'||!mediaPath(clip.path)||
       !await unlocked(lessons.get(clip.path)))return reply(403)
    const headers=req.headers.range?{range:req.headers.range}:{}
    const stream=http.request(clip.url,{method:req.method,headers},r=>{
     if(![200,206,416].includes(r.statusCode)){r.resume();reply(502);return}
     for(const h of ['content-length','content-range','accept-ranges'])if(r.headers[h])res.setHeader(h,r.headers[h])
     res.writeHead(r.statusCode,{'Content-Type':'video/mp4'})
     require('node:stream').pipeline(r,res,()=>{})
    })
    stream.on('error',()=>res.destroy())
    res.on('close',()=>stream.destroy())
    stream.end()
    return
   }
   if(req.method!=='GET')return reply(405)
   if(req.url==='/kt-pair')return reply(200,lab?pair.replace('kt-original-local-app-1','kt-lab'):pair,'text/html')
   const url=new URL(req.url,origin)
   if(url.origin===origin&&!req.headers.rsc&&['/dashboard/downloaders','/dashboard/extraction'].includes(url.pathname)){
    const downloads=url.pathname.endsWith('/downloaders')
    const title=downloads?'Downloaders':'Navegação de Extração'
    return reply(200,`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Katomart local</title>${script}
     <style>body{background:#111116;color:#eeeef4;font:17px/1.6 system-ui;max-width:38rem;margin:8vh auto;padding:24px}a{color:#ceb3ff}button{padding:12px 18px;font:inherit;background:#6930b5;color:white;border:0;border-radius:10px;cursor:pointer}small{color:#c5b9da}</style></head>
     <body><a href="/dashboard">← Voltar ao painel</a><h1>${title}</h1><small>ADAPTADOR LOCAL · ${downloads?'SOMENTE CONSULTA':'RECURSO DO DESKTOP'}</small>
     <p id="status" role="status">Consultando o Katomart…</p><button id="refresh" hidden>Atualizar resumo</button>
     ${downloads?'<p>Para iniciar, agendar ou gerenciar downloads, use o aplicativo desktop. Este resumo é exclusivo do perfil do Docker.</p>':''}</body></html>`,'text/html')
   }
   if(url.origin!==origin||!/^\/(?:login|dashboard(?:\/[\w-]+)*|_next\/static\/[\w./%-]+|[\w./-]+\.(?:ico|png|jpg|webp|svg|woff2))?$/.test(url.pathname))return reply(404)
   const headers={}
   for(const h of ['rsc','next-router-state-tree','next-router-prefetch','next-router-segment-prefetch','next-url'])
    if(req.headers[h])headers[h]=req.headers[h]
   const upstream=await fetch(url,{headers,redirect:'manual',signal:AbortSignal.timeout(30000)})
   const type=upstream.headers.get('content-type')||'application/octet-stream'
   if(upstream.status>=300 && upstream.status<400)return reply(502)
   res.statusCode=upstream.status
   res.setHeader('Content-Type',type)
   if(type.includes('text/html')){
    const html=await upstream.text()
    res.end(html.replace(/<head[^>]*>/i,h=>h+script))
   }else res.end(Buffer.from(await upstream.arrayBuffer()))
  }catch{if(!res.headersSent)reply(502,'Katomart indisponível.');else res.destroy()}
 })
 fs.writeFileSync('/tmp/kt-code',key+'\n',{mode:0o600})
 server.listen(8080,'0.0.0.0',()=>console.log('KT local ready',available.length))
 contents.once('destroyed',()=>server.close())
}
