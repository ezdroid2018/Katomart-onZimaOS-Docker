const {chromium}=require('playwright'),path=__dirname;
(async()=>{
 const c=await chromium.launchPersistentContext('',{executablePath:process.env.KT_CHROMIUM||chromium.executablePath(),args:['--disable-extensions-except='+path,'--load-extension='+path]})
 try{
 const p=await c.newPage()
 await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<webview partition="extraction"><label><input type=file></label></webview>'}))
 await p.goto('http://127.0.0.1:16440/')
 await p.locator('button').waitFor({timeout:5000})
 const e=await c.newPage()
 await e.goto('chrome://extensions')
 const id=await e.locator('extensions-item').filter({hasText:'KT Rede'}).getAttribute('id')
 await e.addInitScript(()=>{chrome.devtools={network:{getHAR:f=>f({entries:[]}),onNavigated:{addListener(){}},onRequestFinished:{addListener:f=>window.emit=f}}}})
 await e.goto('chrome-extension://'+id+'/panel.html')
 await e.click('#live')
 await p.locator('input:not([type])').fill((await e.innerText('#connection')).split(' ').pop())
 await p.click('button')
 await p.getByText('Desconectar KT Rede').waitFor({timeout:5000})
 await e.evaluate(()=>emit({request:{method:'GET',url:'https://example.org/?secret'},response:{status:200},timings:{}}))
 await p.waitForFunction(()=>document.querySelector('input').files.length)
 const data=await p.locator('[type=file]').evaluate(i=>i.files[0].text())
 require('assert').equal(JSON.parse(data)[0].request.url,'https://example.org/')
 console.log('Chrome extension transport OK')
 }finally{await c.close()}
})()
