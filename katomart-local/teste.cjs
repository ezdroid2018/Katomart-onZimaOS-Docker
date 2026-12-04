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
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),new URL(r.url()).pathname)})
 const post=(name,token,site=origin)=>p.request.post(origin+'/kt-call',{data:[name,[]],headers:{Origin:site,'X-KT-Key':token}})
 assert.equal((await post('getAppVersion','-')).status(),403)
 assert.equal((await post('getAppVersion',key,'http://example.org')).status(),403)
 assert.equal((await post('invoke',key)).status(),400)
 assert.equal((await (await post('checkAuth',key)).json()).authenticated,false,'Precisa de perfil vazio')
 await p.goto(origin+'/kt-pair')
 await p.locator('input').fill(key)
 await p.getByRole('button',{name:'Conectar'}).click()
 await p.waitForURL('**/login*')
 console.log('version',await p.evaluate(()=>window.electron.getAppVersion()))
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
  const click=text=>p.getByText(text,{exact:true}).first().click()
  await click('Downloaders')
  await p.getByText(/Nenhuma tarefa recente/).waitFor()
  await click('Atualizar resumo')
  await p.getByText(/Nenhuma tarefa ativa/).waitFor()
  console.log('download summary OK')
  await click('← Voltar ao painel')
  await click('Navegação de Extração')
  await p.getByText(/janela nativa/).waitFor()
  console.log('extraction notice OK')
  await click('← Voltar ao painel')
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
 }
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
