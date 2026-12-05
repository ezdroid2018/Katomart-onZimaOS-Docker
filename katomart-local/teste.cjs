// Executar somente no perfil novo, sem conta, com Node, Playwright e Chrome.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const origin='http://127.0.0.1:16441'
async function run(){
 const key=execFileSync('docker',['exec','kt-lab','cat','/tmp/kt-code'],{encoding:'utf8'}).trim()
 const b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage({locale:'pt-BR'})
 let guest=false
 try{
 p.on('pageerror',e=>console.log('page error',e.message.slice(0,100)))
 p.on('response',r=>{
  if(r.status()<400)return
  const path=new URL(r.url()).pathname
  const [name,args]=path==='/kt-call'?r.request().postDataJSON():[]
  console.log(r.status(),path,name,name==='invoke'?[args[0],...args.slice(1).map(v=>v===null?'null':typeof v)]:'')
 })
 const post=(name,token,site=origin)=>p.request.post(origin+'/kt-call',{data:[name,[]],headers:{Origin:site,'X-KT-Key':token}})
 assert.equal((await post('getAppVersion','-')).status(),403)
 assert.equal((await post('getAppVersion',key,'http://example.org')).status(),403)
 assert.equal((await post('invoke',key)).status(),400)
 assert.equal((await (await post('checkAuth',key)).json()).authenticated,false,'Precisa de perfil vazio')
 await p.goto(origin+'/kt-pair')
 await p.locator('input').fill(key)
 await p.getByRole('button',{name:'Conectar'}).click()
 await p.waitForURL('**/login*')
 const version=await p.evaluate(()=>window.electron.getAppVersion())
 console.log('version',version)
 assert.equal(version,process.env.KT_EXPECT_VERSION||'16.10.0')
 const button=p.getByText(/usar sem conta|use without|continue without/i).first()
 await button.waitFor({timeout:12000})
 const result=p.waitForResponse(r=>r.url().endsWith('/kt-call')&&r.request().postDataJSON()?.[0]==='loginAnonymous')
 await button.click()
 const value=await (await result).json()
 guest=value.success
 console.log('guest',guest,value.error?.code)
 assert(guest)
 await p.waitForURL('**/dashboard**')
 await p.waitForTimeout(2500)
 await p.getByText('Meus Cursos',{exact:true}).first().waitFor()
 assert.equal(await p.evaluate(async()=> (await window.electron.checkAuth()).authenticated),true)
 assert(await p.evaluate(async()=>Array.isArray(await window.electron.getCourses())))
 console.log('courses OK')
 {
  const click=async text=>{
   console.log('tela',text)
   const skip=p.getByText('Pular',{exact:true}).first()
   if(await skip.isVisible())await skip.click()
   await p.getByText(text,{exact:true}).first().click()
  }
  await click('Downloaders')
  await p.getByText('Mídia extra',{exact:true}).first().waitFor()
  const tour=p.getByText('Pular',{exact:true}).first()
  await tour.waitFor({timeout:12000}).catch(()=>{})
  if(await tour.isVisible())await tour.click()
  const count=await p.evaluate(async()=> (await window.electron.downloader.listSources()).length)
  assert(count>0)
  console.log('catalog',count)
  const fields=await p.evaluate(async()=>(await window.electron.downloader.listSources()).find(s=>s.slug==='kiwify').authFields.map(f=>f.name))
  assert(fields.some(k=>/token/i.test(k))&&fields.some(k=>/refresh/i.test(k)))
  console.log('Kiwify fields',fields)
  const missing=await p.evaluate(()=>['listSources','getConfig','setConfig','listAccounts','saveAccount',
    'listCourses','fetchTree','startJob','pauseJob','resumeJob','cancelJob','saveSchedule','extraStart']
    .filter(n=>typeof window.electron.downloader[n]!=='function'))
  assert.deepEqual(missing,[])
  await click('Config')
  await p.waitForFunction(()=>['/opt/kato/deps/ffmpeg','/opt/kato/deps/yt-dlp','/opt/kato/deps/rclone','/usr/local/bin/deno']
   .every(path=>Array.from(document.querySelectorAll('input')).some(el=>el.value===path)))
  const save=p.waitForResponse(r=>r.url().endsWith('/kt-call')&&r.request().postDataJSON()[0]==='downloader.setConfig')
  await click('Salvar padrão global')
  assert.equal((await (await save).json()).success,true)
  console.log('Config OK')
  await click('Mídia extra')
  await p.waitForFunction(()=>[...document.querySelectorAll('input')].some(x=>x.value==='/home/kato/Downloads'))
  await p.locator('textarea').first().fill(['https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
   'https://www.w3schools.com/html/mov_bbb.mp4',
   'https://mdn.github.io/learning-area/html/multimedia-and-embedding/video-and-audio-content/rabbit320.mp4'].join('\n'))
  await p.evaluate(()=>{window.electron.downloader.onExtraProgress((_,e)=>{if(e.kind==='done')window.ktDone=e.status})})
  await click('Baixar mídia')
  await p.waitForFunction(()=>window.ktDone,null,{timeout:90000})
  assert.equal(await p.evaluate(()=>window.ktDone),'completed')
  const hash=execFileSync('docker',['exec','kt-lab','sha256sum','/home/kato/Downloads/flower.mp4'],{encoding:'utf8'}).split(' ')[0]
  assert.equal(hash,'0cd83d944a6ca7822b4a8306cecc60a36e859b041f6702c6a1ad9ead78924451')
  for(const [file,expected] of [
    ['mov_bbb.mp4','3bb938fb70049e3e45f533b37ccae995ae96516e04c2f35b0c1142e47b2a39c1'],
    ['rabbit320.mp4','d0502ba7824940e90424847cd6094c858bab778703e382a0fbb71db533e4ad30']
  ]){
   const actual=execFileSync('docker',['exec','kt-lab','sha256sum','/home/kato/Downloads/'+file],{encoding:'utf8'}).split(' ')[0]
   assert.equal(actual,expected)
  }
  console.log('native download and hash OK')
  await click('Navegação de Extração')
  await p.locator('webview').waitFor({state:'attached'})
  await p.context().route('https://example.org/**',r=>r.fulfill({contentType:'text/html',body:'<h1>Destino de teste</h1>'}))
  const address=p.locator('input:visible').first()
  await address.fill('https://example.org/')
  await address.press('Enter')
  await p.frameLocator('webview iframe').getByText('Destino de teste').waitFor()
  const popup=p.waitForEvent('popup')
  await click('Abrir example.org em outra aba')
  const other=await popup
  await other.getByText('Destino de teste').waitFor()
  assert.equal(await other.evaluate(()=>window.opener),null)
  await other.close()
  const fixture={startedDateTime:new Date().toISOString(),request:{method:'GET',url:'https://example.org/kt-fixture?private=omit'},response:{status:200}}
  await p.locator('webview input[type=file]').setInputFiles({name:'sample.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({log:{entries:[fixture]}}))})
  await p.getByText(/kt-fixture/).first().waitFor()
  for(const kind of ['HAR','JSON']){
   const [d]=await Promise.all([p.waitForEvent('download'),p.getByText(kind,{exact:true}).first().click()])
   let bytes=require('node:fs').readFileSync(await d.path())
   if(d.suggestedFilename().endsWith('.gz'))bytes=require('node:zlib').gunzipSync(bytes)
   const data=JSON.parse(bytes)
   assert.equal((data.log?.entries??data)[0].request.url,'https://example.org/kt-fixture')
  }
  console.log('Original request panel and HAR/JSON downloads OK')
  console.log('web preview and isolated tab OK')
  await click('Meus Cursos')
  await click('Importar meu primeiro curso')
  await click('Escolher Pasta')
  await click('Voltar sem escolher')
  await click('Escolher Pasta')
  await p.getByRole('dialog',{name:'Pastas do Docker'}).getByRole('button',{name:'Estudo de luz'}).click()
  await click('Importar')
  await click('Estudo de luz')
  await click('Amanhecer')
  const v=p.locator('video').first()
  await v.evaluate(v=>{v.muted=true;return v.play()})
  await p.waitForFunction(()=>document.querySelector('video')?.currentTime>0.5)
  await v.evaluate(v=>v.currentTime=20)
  await p.waitForFunction(()=>document.querySelector('video')?.currentTime>21)
  await v.evaluate(v=>v.pause())
  await p.waitForTimeout(1200)
  const pos=await p.evaluate(async()=>{
   const e=window.electron
   const course=await e.getCourseDetails((await e.getCourses())[0].id)
   return (await e.getLesson(course.modules[0].lessons[0].id)).progress.playback_position
  })
  assert(pos>=20)
  console.log('MP4 OK',pos)
  const checks=await p.evaluate(async()=>{
   const e=window.electron,id=()=>crypto.randomUUID(),deck=id(),title='Exemplo'
   const d=await e.createDeck({id:deck,title,course_id:null})
   const card=await e.addFlashcard({id:id(),deck_id:deck,front:'A',back:'B'})
   const bank=await e.questionBank.create({title})
   const task=await e.planner.createTask({title,date:new Date().toISOString().slice(0,10),type:'manual'})
   const map=await e.invoke('db:createMindMap',{id:id(),title,nodes:[],connections:[],frames:[],texts:[],strokes:[],
    created_at:new Date().toISOString(),updated_at:new Date().toISOString()})
   const book=await e.invoke('db:createNotebook',{id:id(),title})
   return [d.success,card.success,(await e.getFlashcardsByDeck(deck))[0].front==='A',!!bank.id,task.success,map.success,book.success]
  })
  assert(checks.every(Boolean),JSON.stringify(checks))
  console.log('study commands OK')
  const builder=await p.evaluate(async()=>{
   const e=window.electron.customMaterial
   const course=await e.createCourse({title:'Curso de teste'})
   if(!course.success)return {blocked:course.error}
   const module=await e.addModule({courseId:course.courseId,title:'Introdução'})
   const lesson=await e.addLesson({moduleId:module.moduleId,title:'Primeira aula'})
   const edit=await e.renameLesson({lessonId:lesson.lessonId,title:'Revisão'})
   return {ok:!!(module.success&&lesson.success&&edit.success)}
  })
  console.log('builder',builder)
  assert(builder.ok||/LIMIT_REACHED|FEATURE_LOCKED/.test(builder.blocked))
 }
 }catch(error){
  if(guest)console.error('estado',new URL(p.url()).pathname,(await p.locator('nav a').allTextContents()).slice(0,6))
  throw error
 }finally{
 if(guest){
   const headers={Origin:origin,'X-KT-Key':key}
   await p.request.post(origin+'/kt-call',{data:['logout',[]],headers})
   const state=await p.request.post(origin+'/kt-call',{data:['checkAuth',[]],headers})
   assert.equal((await state.json()).authenticated,false)
   console.log('logout OK')
 }
 await b.close()
 }
}
run().catch(e=>{console.error(e.message.split('Call log:')[0]);process.exitCode=1})
