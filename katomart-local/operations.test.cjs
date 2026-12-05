const {test}=require('node:test')
const assert=require('node:assert/strict')
const {register,dispatcher}=require('./operations.cjs')
const rules=new Map([['invoke',()=>false]])
test('campos definidos pelo motor, sem devolver segredos',async()=>{
 const authFields=[{name:'token'},{name:'cookie'}]
 const dispatch=dispatcher(async name=>name==='downloader.listSources'?[{slug:'teste',authFields}]:{success:true,id:'1',secret:'fictício'})
 const args=[{platformSlug:'teste',label:'teste',secret:{token:'fictício'}}]
 assert(rules.get('downloader.saveAccount')(args))
 assert.deepEqual(await dispatch('downloader.saveAccount',args),{success:true,id:'1'})
 args[0].secret.outro='fictício'
 assert.equal((await dispatch('downloader.saveAccount',args)).success,false)
})
test('YouTube aceita um único identificador sem parâmetros adicionais',()=>{
 const {publicMedia}=require('./operations.cjs')
 assert(publicMedia('https://www.youtube.com/watch?v=abcdefghijk'))
 assert(publicMedia('https://youtu.be/abcdefghijk'))
 assert(!publicMedia('https://www.youtube.com/watch?v=abcdefghijk&list=123'))
 assert(!publicMedia('https://www.youtube.com.example.org/watch?v=abcdefghijk'))
})
register(rules,v=>typeof v==='string'&&/^[\w-]+$/.test(v))
test('configuração aceita apenas binários fixos e não envia campos vazios não integrados',async()=>{
 const {tools}=require('./operations.cjs')
 const valid=rules.get('downloader.setConfig')
 const patch={...tools,youtube_cookies_path:'',proxy_address:''}
 assert(valid([null,patch]))
 for(const [k,v] of Object.entries({js_runtime_path:'/bin/sh',youtube_cookies_path:'/etc/passwd',ffmpeg_args:'-i teste',download_path:'/tmp'})){
  assert(!valid([null,{[k]:v}]))
 }
 const dispatch=dispatcher(async(_,args)=>args[1])
 assert.deepEqual(await dispatch('downloader.setConfig',[null,patch]),{...tools,youtube_cookies_path:''})
})
test('não há acesso genérico a IPC ou arquivos',()=>{
 assert(!rules.get('invoke')(['fs:readFile','/etc/passwd']))
 assert(!rules.get('invoke')(['db:createNotebook',{path:'/tmp'}]))
 assert(!rules.get('planner.createTask')([JSON.parse('{"__proto__":{}}')]))
 assert(!rules.get('downloader.setConfig')([null,{ffmpeg_path:'/outro'}]))
})
test('mídia direta exige destino fixo e origem permitida',()=>{
 const accept=rules.get('downloader.extraStart')
 const base={origin:'downloaders',destDir:'/home/kato/Downloads',config:{},fields:[],
   urls:['https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4']}
 assert(accept([base]))
 for(const change of [{destDir:'/tmp'},{urls:['file:///tmp/a.mp4']},{fields:[{name:'header'}]},
   {urls:['https://127.0.0.1/a.mp4']},{config:{js_runtime_path:'other'}}])assert(!accept([{...base,...change}]))
})
test('tarefa exige catálogo da mesma conta e usa o registro do Katomart',async()=>{
 const course={id:'c1',name:'Exemplo'}
 const dispatch=dispatcher(async(n,a)=>n==='downloader.listCourses'?{success:true,courses:[course]}:a[2])
 const start=account=>dispatch('downloader.startJob',['abc',account,[{id:'c1',name:'alterado'}],false])
 assert.equal((await start('one')).success,false)
 await dispatch('downloader.listCourses',['abc','one'])
 assert.deepEqual(await start('one'),[course])
 assert.equal((await start('two')).success,false)
 await dispatch('logout',[])
 assert.equal((await start('one')).success,false)
})
