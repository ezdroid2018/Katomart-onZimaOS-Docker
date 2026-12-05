'use strict'
// Run in the original local renderer. Only copy progress fields, never Electron event objects or raw logs.
function collect(cursor,reset){
 const root=window.electron
 let q=window.__ktProgress
 if(!q){
  q=window.__ktProgress={last:0,items:[]}
  for(const name of ['downloader.onJobProgress','downloader.onExtraProgress','onImportProgress']){
   const path=name.split('.'),owner=path.length===1?root:root[path[0]]
   owner[path.at(-1)]?.((...args)=>{
    const value=args.at(-1)
    if(!value||value.kind==='log')return
    const record={}
    for(const key of ['id','jobId','kind','phase','status','processed','total','percent','current','successCount',
     'errorCount','partialCount','skippedCount','done','success','cancelled','paused','completed','failed']){
     const v=value[key]
     if(typeof v==='boolean'||Number.isFinite(v)||typeof v==='string'&&/^[a-z0-9_.:-]{1,100}$/i.test(v))record[key]=v
    }
    if(name==='onImportProgress')record.message='Importando curso'
    if(value.kind==='done')record.message=({
     completed:'Download concluído pelo Katomart.',
     partial:'Download parcial. Um ou mais arquivos não foram concluídos.',
     failed:'O motor do Katomart informou falha no download.',
     cancelled:'Download cancelado.'
    })[value.status]||'Tarefa encerrada. Confira os arquivos no destino.'
    q.items.push([++q.last,name,record])
    if(q.items.length>300)q.items.shift()
   })
  }
 }
 if(reset)q.items=[]
 return {last:q.last,items:cursor===null?[]:q.items.filter(([n])=>n>cursor)}
}
function listen(api){
 let cursor=null,timer,pending
 const handlers=new Map()
 function poll(){
  if(pending)return pending
  clearTimeout(timer)
  pending=api.localProgress(cursor).then(result=>{
   cursor=result.last
   for(const [,name,data] of result.items){
    for(const fn of handlers.get(name)||[]) {
     fn(null,data)
    }
   }
  }).finally(()=>{
   pending=null
   if(handlers.size)timer=setTimeout(()=>poll().catch(()=>{}),1200)
  })
  return pending
 }
 function subscribe(name,fn){
  if(!handlers.has(name))handlers.set(name,new Set())
  handlers.get(name).add(fn)
  poll().catch(()=>{})
  return ()=>{
   handlers.get(name)?.delete(fn)
   if(!handlers.get(name)?.size)handlers.delete(name)
   if(!handlers.size){clearTimeout(timer);cursor=null}
  }
 }
 api.onImportProgress=fn=>subscribe('onImportProgress',fn)
 const d=api.downloader
 for(const name of ['onJobProgress','onExtraProgress'])d[name]=fn=>subscribe('downloader.'+name,fn)
 for(const name of ['startJob','extraStart','runScheduleNow','retryFailed']){
  const start=d[name]
  if(start)d[name]=async(...args)=>{await poll();return start(...args)}
 }
 // The native UI subscribes on mount. No sensitive log content crosses the adapter.
 for(const name of ['onLog','onLogCleared'])d[name]=()=>()=>{}
 d.listLogs=async()=>[]
 d.resolveDownloadPath=async()=>({success:true,resolved:'/home/kato/Downloads'})
 d.selectFolder=async()=>'/home/kato/Downloads'
}
module.exports={collect,listen}
