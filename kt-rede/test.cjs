const vm=require('node:vm'),assert=require('node:assert/strict')
const fields={},blobs=[],files=[]
const q={url:'https://example.org/test?private=hidden',method:'GET',headers:[{value:'hidden'}],cookies:[{value:'hidden'}]}
const entries=[{request:q,response:{status:200,content:{text:'hidden'}},timings:{send:1,wait:2,receive:3},time:6,startedDateTime:new Date().toISOString()}]
const listener={addListener(){}}
vm.runInNewContext(require('node:fs').readFileSync(__dirname+'/panel.js','utf8'),{
 chrome:{devtools:{network:{getHAR:fn=>fn({entries}),onRequestFinished:listener,onNavigated:listener}}},
 document:{querySelector:s=>fields[s]??={value:''},createElement:()=>({click(){files.push(this.download)}})},
 URL:class extends URL{static createObjectURL(blob){blobs.push(blob);return 'blob:test'}},Blob,setTimeout(){}
})
fields['#har'].onclick();fields['#json'].onclick()
assert.deepEqual(files,['requisicoes.har','requisicoes.json'])
Promise.all(blobs.map(b=>b.text())).then(([har,json])=>{
 assert(!har.includes('hidden'))
 assert.equal(JSON.parse(har).log.entries.length,1)
 assert.deepEqual(JSON.parse(har).log.entries,JSON.parse(json))
})
