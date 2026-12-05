const {app}=require('electron')
console.log('KT bootstrap', app.getVersion())
let started=false
app.on('browser-window-created',(_,win)=>{
 win.webContents.on('did-finish-load',async()=>{
  try{
  const u=new URL(win.webContents.getURL())
  if(started || !['http://localhost:3100','http://127.0.0.1:3100'].includes(u.origin))return
  const v=await win.webContents.executeJavaScript('window.electron?.getAppVersion?.()')
  console.log('KT version',typeof v==='string'?v:typeof v)
  if(!v||started)return
  started=true
  const {safeStorage:s}=require('electron')
  const fs=require('node:fs')
  const check=process.env.HOME+'/.kt-check'
  if(!s.isEncryptionAvailable()||s.getSelectedStorageBackend()!=='gnome_libsecret')throw Error()
  if(!fs.existsSync(check))fs.writeFileSync(check,s.encryptString('kt-check'),{mode:0o600,flag:'wx'})
  if(s.decryptString(fs.readFileSync(check))!=='kt-check')throw Error()
  console.log('KT keyring OK gnome_libsecret')
  await require('/opt/server.cjs')(win.webContents,u.origin)
  }catch{console.error('KT adapter unavailable')}
 })
})
