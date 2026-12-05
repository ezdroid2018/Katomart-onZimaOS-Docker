'use strict'
const fs=require('node:fs')
const words=s=>s.trim().split(/\s+/)
function data(x,depth=0){
 if(depth>16)return false
 if(x===null||typeof x==='boolean'||Number.isFinite(x))return true
 if(typeof x==='string')return !x.includes('\0')
 return typeof x==='object'&&Object.entries(x).every(([k,v])=>
  !/^(?:__proto__|constructor|prototype|.*(?:path|secret|password|cookie|token))$/i.test(k)&&data(v,depth+1))
}
const study={
 '': 'addAnnotation updateAnnotation deleteAnnotation createDeck updateDeck deleteDeck mergeDecks addFlashcard listDeckFlashcards getDeckFlashcardFacets setFlashcardsLesson moveFlashcards updateFlashcard deleteFlashcard createCollection updateCollection deleteCollection reorderCollections setCourseCollections setCourseTags',
 planner:'createTask updateTask deleteTask getTasks getTasksByDateRange reorderTasks getGlobalWorkloadForecast getGlobalRetentionCurve getDayActivity getTopicForgettingCurves getReviewMilestones getWeakTopics getReviewOverview getAutoReviewTasks setAutoReviewTasks clearAutoReviewTasks simuladoOptions generateSimuladoFromAnalytics createSimuladoFromBlueprint startSimulado planList planCreate planUpdate planDelete planAssign getReminderTime',
 srs:'answerCard previewIntervals optimizeFsrs',
 questionBank:'create list get update delete merge getStats',
 question:'create list get update delete move bulkDelete duplicate search getVersions restoreVersion addTag removeTag byTaxonomy listOrigins listByLesson setLesson',
 exam:'generate createManual reorderQuestions replaceQuestion addQuestion removeQuestion get list delete createFromQuestions',
 attempt:'start saveResponse flagQuestion revealQuestion submit abandon get list recordViolation getResult delete errorBook questionTimeline',
 blueprint:'create list get update delete validate preview countQuestionsForRule',
 qbAnalytics:'questionStats bankStats attemptHistory performanceByCategory progressOverTime',
 qbTaxonomy:'getCategoryTree createCategory updateCategory deleteCategory searchTags createTag updateTag deleteTag',
 qbAttempt:'start get saveResponse submit abandon getResult list delete flagQuestion revealQuestion recordViolation validateTime pause resume',
 qbExam:'generate getSnapshot listSnapshots deleteSnapshot createManual reorderQuestions replaceQuestion addQuestion removeQuestion'
}
study.qbBank=study.questionBank
study.qbQuestion=study.question
study.qbBlueprint=study.blueprint
const channels=new Set(words('getDailyGoals updateDailyGoals getDeckCategories getDeckSubcategories getDecks getFlashcardTags getRandomFlashcardsByTags getMindMaps createMindMap updateMindMap updateMindMapTitle deleteMindMap createCategory updateCategory deleteCategory createSubcategory updateSubcategory deleteSubcategory createTag updateTag deleteTag setCourseCategories setCourseSubcategories setDeckCategories setDeckSubcategories setFlashcardTags setLessonTags setModuleCategories setModuleSubcategories setModuleTags addFlashcard createDeck getNotebooks getNotebook createNotebook updateNotebook deleteNotebook getCourses').map(k=>'db:'+k))
for(const k of words('buryCard deleteDeckSettings getCardReviewHistory getDeckDailyStatsHistory getDeckSettings getDeckStatistics getDueCardCounts getDueCards unburyDeckCards upsertDeckSettings'))channels.add('srs:'+k)
const target='/home/kato/Downloads'
for(const k of words('createNotebookPage deleteNotebookPage getNotebookPages reorderNotebookPages updateNotebookPage'))channels.add('db:'+k)
for(const k of words('getCardDistribution getGlobalWorkloadForecast getHourlyBreakdown getLeechList getRetentionTrend getStudySpeed getStudyStreak getTrueRetention getWorkloadForecast'))channels.add('analytics:'+k)
channels.add('stream:cache-stats')
channels.add('stream:ram-info')
const accountFields=new Set(['username','email','password'])
const hosts=new Set((process.env.KT_MEDIA_HOSTS||'interactive-examples.mdn.mozilla.net,mdn.github.io,www.w3schools.com,www.youtube.com,youtube.com,youtu.be').split(',').map(h=>h.trim().toLowerCase()))
const tools=Object.freeze({ffmpeg_path:'/opt/kato/deps/ffmpeg',ytdlp_path:'/opt/kato/deps/yt-dlp',
 rclone_path:'/opt/kato/deps/rclone',js_runtime_path:'/usr/local/bin/deno',download_path:target})
const youtubeFile='/run/secrets/kt_youtube'
function cookieFileAvailable(){
 try{
  fs.accessSync(youtubeFile,fs.constants.R_OK)
  return fs.realpathSync(youtubeFile)===youtubeFile&&fs.statSync(youtubeFile).isFile()
 }catch{return false}
}
const configKeys=new Set(words('video_quality keep_audio_only write_thumbnail download_subtitles download_all_subtitles subtitle_language hardcode_subtitles skip_existing_files max_parallel_downloads timeout_seconds download_retry_attempts download_retry_delay_seconds'))
const config=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.entries(x).every(([k,v])=>configKeys.has(k)&&
 (typeof v==='boolean'||Number.isFinite(v)&&v>=0&&v<=5000||typeof v==='string'&&/^[\w .,-]{0,64}$/.test(v)))
// The desktop form includes blank fields for hidden settings. Do not erase those settings.
function configPatch(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null
 const out={}
 for(const [k,v] of Object.entries(input)){
  if(Object.hasOwn(tools,k)){
   if(v!==null&&v!==''&&v!==tools[k])return null
   out[k]=v
  }else if(k==='youtube_cookies_path'){
   if(v!==null&&v!==''&&!(v===youtubeFile&&cookieFileAvailable()))return null
   out[k]=v
  }else if(configKeys.has(k)){
   if(v!==null&&!config({[k]:v}))return null
   out[k]=v
  }else if(v!==''&&v!==null)return null
 }
 return out
}
function publicMedia(value){
 try{
  const u=new URL(value)
  if(typeof value!=='string'||u.protocol!=='https:'||u.port||u.username||u.password||u.hash||
     !hosts.has(u.hostname)||!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname))return false
  if(['youtube.com','www.youtube.com'].includes(u.hostname))
   return u.pathname==='/watch'&&/^\?v=[a-zA-Z0-9_-]{11}$/.test(u.search)
  if(u.hostname==='youtu.be')return !u.search&&/^\/[a-zA-Z0-9_-]{11}$/.test(u.pathname)
  return !u.search&&/\.(mp4|webm|mp3|m4a|ogg)$/i.test(u.pathname)
 }catch{return false}
}
function register(rules,id){
 const args=a=>a.length<=8&&data(a)
 const original=rules.get('invoke')
 for(const n of ['getSystemLocale','getDistribution','getUpdateStatus','migrationGetState','refreshEntitlements'])rules.set(n,a=>!a.length)
 rules.set('updateCourse',a=>a.length===2&&id(a[0])&&a[1]&&Object.entries(a[1]).every(([k,v])=>
   ['title','description'].includes(k)&&typeof v==='string'&&v.length<32000))
 rules.set('deleteCourse',a=>a.length===1&&id(a[0]))
 const builder={
  createCourse:'title description?',addModule:'courseId title',addLesson:'moduleId title',
  renameLesson:'lessonId title',renameModule:'moduleId title',deleteLesson:'lessonId',deleteModule:'moduleId',
  setLessonDescription:'lessonId markdown',reorderModules:'courseId orderedIds',
  reorderLessons:'moduleId orderedIds',listLinks:'courseId'
 }
 for(const [method,shape] of Object.entries(builder)){
  const fields=words(shape)
  rules.set('customMaterial.'+method,([v,...rest])=>{
   if(rest.length||!v||!data(v)||!Object.keys(v).every(k=>fields.includes(k)||fields.includes(k+'?')))return false
   return fields.every(k=>{
    const x=v[k.replace('?','')]
    if(k.endsWith('?')&&x===undefined)return true
    if(k.endsWith('Id'))return id(x)
    if(k==='orderedIds')return Array.isArray(x)&&x.every(id)
    if(k==='title')return typeof x==='string'&&x.trim().length>0&&x.length<=250&&!/[\\/]/.test(x)&&!x.startsWith('.')
    return typeof x==='string'
   })
  })
 }
 for(const n of ['mediaCache.getStats','mediaCache.getSettings','qbMedia.getCacheStats','courseMaterial.summaries',
   'contentPackage.getTree','contentPackage.getBankQuestions','contentPackage.getCourseLessons',
   'contentPackage.getDeckCards','contentPackage.getNotebookPages'])rules.set(n,args)
 rules.set('invoke',a=>original(a)||channels.has(a[0])&&args(a))
 for(const [ns,list] of Object.entries(study))for(const method of words(list))rules.set(ns?ns+'.'+method:method,args)
 const bind=(names,fn)=>words(names).forEach(k=>rules.set('downloader.'+k,fn))
 bind('listSources listSchedules getActiveJob extraState getExtraConfig getLastResult dismissLastResult ffmpegHwaccelStatus',a=>!a.length)
 bind('listAccounts getConfig getPlatformOrganizers getCoursePathOverrides',a=>a.length<=1&&(a[0]==null||id(a[0])))
 bind('contentTree lessonHistory historyCourses assetEvents',a=>a.length<=1&&data(a))
 bind('deleteAccount',a=>a.length===1&&id(a[0]))
 bind('saveAccount',a=>{
  const v=a[0]
  return a.length===1&&v&&Object.keys(v).every(k=>['id','label','platformSlug','username','secret'].includes(k))&&
    (v.id==null||id(v.id))&&id(v.platformSlug)&&typeof v.label==='string'&&v.label.length<=160&&
    (v.username==null||typeof v.username==='string'&&v.username.length<=320)&&v.secret&&
    Object.entries(v.secret).every(([k,s])=>accountFields.has(k)&&typeof s==='string'&&s.length<=4096)&&
    !!v.secret.password&&!!(v.secret.username||v.secret.email)
 })
 bind('listJobs',a=>a.length<=1&&(a[0]==null||Number.isInteger(a[0])&&a[0]>0&&a[0]<=100))
 bind('pauseJob resumeJob cancelJob retryFailed extraCancel runScheduleNow deleteSchedule',a=>a.length===1&&id(a[0]))
 bind('skipLesson',a=>a.length===2&&a.every(id))
 bind('setScheduleEnabled',a=>a.length===2&&id(a[0])&&typeof a[1]==='boolean')
 bind('setExtraConfig',a=>a.length===1&&config(a[0]))
 bind('setConfig',a=>a.length===2&&(a[0]==null||id(a[0]))&&configPatch(a[1])!==null)
 bind('extraStart',a=>{
  const x=a[0]
  return a.length===1&&x&&Object.keys(x).every(k=>['origin','destDir','fields','urls','config'].includes(k))&&
   x.origin==='downloaders'&&x.destDir===target&&Array.isArray(x.fields)&&!x.fields.length&&
   Array.isArray(x.urls)&&x.urls.length>0&&x.urls.length<=25&&x.urls.every(publicMedia)&&config(x.config)
 })
 const platform=a=>id(a[0])&&(a[1]==null||a[1]===''||id(a[1]))&&typeof a[3]==='boolean'&&
  (a[4]==null||['reuse','fresh','auto'].includes(a[4]))
 bind('listCourses',a=>a.length<=5&&platform(a)&&(a[2]==null||typeof a[2]==='string'&&a[2].length<=300&&!/[:/\\]/.test(a[2])))
 bind('fetchTree startJob',a=>a.length<=6&&platform(a)&&Array.isArray(a[2])&&a[2].length>0&&a[2].length<=500&&
  (a[5]==null||Object.entries(a[5]).every(([k,v])=>id(k)&&Array.isArray(v)&&v.every(id))))
 bind('saveSchedule',a=>a.length===1&&id(a[0]?.platformSlug)&&(a[0].accountId==null||id(a[0].accountId))&&
  Number.isInteger(a[0].intervalHours)&&a[0].intervalHours>=1&&Array.isArray(a[0].courses)&&a[0].courses.length>0&&
  Object.keys(a[0]).every(k=>['platformSlug','accountId','courses','intervalHours'].includes(k)))
 rules.set('platformRegistry.getStatuses',a=>a.length<=1&&(a[0]==null||typeof a[0]==='boolean'))
}
// Never accept browser-supplied course objects as engine inputs. Reuse the catalog returned by Katomart.
function dispatcher(call){
 const cache=new Map()
 const scope=(platform,account)=>JSON.stringify([platform,account||null])
 const courseId=c=>String(c.id??c.courseId??'')
 return async(name,a)=>{
  if(['login','loginAnonymous','logout'].includes(name))cache.clear()
  const m=name.replace(/^downloader\./,'')
  if(m==='setConfig'){
   const patch=configPatch(a[1])
   if(!patch)throw Error('Configuração não permitida')
   a[1]=patch
  }
  if(['listCourses','fetchTree','startJob'].includes(m)&&a[3])
   return {success:false,error:'O login em janela externa requer o desktop. Desative a opção de emular navegador para conectar pelo motor nativo.'}
  if(m==='saveAccount'){
   const source=(await call('downloader.listSources',[])).find(s=>s.slug===a[0].platformSlug)
   if(!Object.keys(a[0].secret).every(k=>source?.authFields?.some(f=>f.name===k)))
    return {success:false,error:'Este método de login não está disponível para esta plataforma.'}
   cache.clear()
  }
  if(m==='deleteAccount')cache.clear()
  if(['fetchTree','startJob','saveSchedule'].includes(m)){
   const scheduled=m==='saveSchedule'
   const catalog=cache.get(scheduled?scope(a[0].platformSlug,a[0].accountId):scope(...a))
   const selected=(scheduled?a[0].courses:a[2]).map(c=>catalog?.get(courseId(c)))
   if(selected.some(c=>!c))return {success:false,error:'Atualize o catálogo e selecione os cursos novamente.'}
   if(scheduled)a[0].courses=selected
   else a[2]=selected
  }
  if(m==='extraStart'){
   fs.mkdirSync(target,{recursive:true})
   if(fs.realpathSync(target)!==target)throw Error()
  }
  const r=await call(name,a)
  if(m==='listCourses'&&r?.success)cache.set(scope(...a),new Map((r.courses||[]).filter(c=>courseId(c)).map(c=>[courseId(c),c])))
  if(m==='fetchTree'&&r?.success)for(const {course} of Object.values(r.tree||{})){
   if(course&&courseId(course))cache.get(scope(...a))?.set(courseId(course),course)
  }
  if(m==='listAccounts'&&Array.isArray(r))return r.map(({id,label,platformSlug,platform_slug,username})=>({id,label,platformSlug,platform_slug,username}))
  if(m==='listSources'&&Array.isArray(r))return r.map(s=>({...s,authFields:(s.authFields||[]).filter(f=>accountFields.has(f.name)),
    authInstructions:'O Docker aceita login direto pelo motor quando a plataforma o permite. A autenticação por janela externa não está integrada.'}))
  if(m==='getConfig'||m==='getExtraConfig'){
   for(const k of ['effective','global','overrides'])if(r?.[k]){
    const native=r[k]
    r[k]=Object.fromEntries(Object.entries(native).filter(([key])=>configKeys.has(key)))
    for(const [field,path] of Object.entries(tools)){
     if(k!=='overrides'||native[field]===path)r[k][field]=path
    }
    if(native.youtube_cookies_path===youtubeFile&&cookieFileAvailable())r[k].youtube_cookies_path=youtubeFile
   }
  }
  return r
 }
}
module.exports={register,dispatcher,publicMedia,tools}
