// Diagnostic only. Mount in place of adapter.cjs in an offline disposable container.
const {app}=require('electron')
app.whenReady().then(()=>{
 for(const n of ['dio','netacad']){
  try{
   const exports=require(app.getAppPath()+'/dist-electron/services/downloaders/sources/'+n+'.js')
   console.log('PROBE',n,'exported parser',typeof exports.codeFromRedirect)
   if(typeof exports.codeFromRedirect==='function'){
    const marker='synthetic-test-only'
    console.log('PROBE synthetic',exports.codeFromRedirect('https://example.invalid/?code='+marker)===marker)
   }
   for(const [key,v] of Object.entries(exports)){
    const names=Object.getOwnPropertyNames(v?.prototype||v||{}).filter(k=>/auth|login|redirect|pkce|callback/i.test(k))
    if(names.length)console.log('PROBE',key,names.join(','))
   }
  }catch(e){console.log('PROBE failed',n,e.name)}
 }
 app.exit(0)
})
