import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const file=name=>fileURLToPath(new URL(name,import.meta.url))
const bin=resolve(process.argv[2]||file('../target/debug/examples/loop_web_probe'+(process.platform==='win32'?'.exe':'')))
const run=input=>JSON.parse(execFileSync(bin,[],{input,encoding:'utf8',timeout:30000}))
const refusal=()=>{
 const r=run('refusal')
 assert.equal(r.code,5)
 assert.equal(r.error,'WrongStatus')
 assert.equal(r.thirdStatus,'Proposed')
 assert.deepEqual(r.before,[1000,980,970])
 assert.deepEqual(r.before,r.after)
 return r
}
if(process.argv.includes('--serve')){
 const server=createServer((req,res)=>{
   res.setHeader('Cache-Control','no-store')
   try{
    if(req.url==='/live.js'&&req.method==='GET'){res.setHeader('Content-Type','text/javascript');return res.end(readFileSync(file('live.js')))}
    if(req.url==='/'&&req.method==='GET'){
      res.setHeader('Content-Type','text/html; charset=utf-8')
      return res.end(readFileSync(file('index.html'),'utf8').replace('<body>','<body data-native="live">'))
    }
    if(req.url==='/refusal'&&req.method==='GET'){
      res.setHeader('Content-Type','application/json')
      return res.end(JSON.stringify(refusal()))
    }
    res.writeHead(404).end()
   }catch{res.writeHead(500).end()}
 })
 server.listen(4187,'127.0.0.1',()=>console.log('Native Soroban demo http://127.0.0.1:4187/'))
}else{
 const r=JSON.parse(readFileSync(file('network30.json'),'utf8'))
 const num=s=>Number(s.slice(1))
 const lines=r.before.map(e=>['i',num(e.debtor),num(e.creditor),e.remaining,e.due].join(' '))
 const ids=new Map(r.before.map((e,i)=>[e.id,i]))
 for(const l of r.loops)lines.push('l '+l.map(id=>ids.get(id)).join(' '))
 const failure=refusal()
 const result=run(lines.join('\n'))
 assert.deepEqual(result.before.map(String),r.before.map(e=>e.remaining))
 assert.deepEqual(result.cuts.map(String),r.cuts)
 assert.deepEqual(result.after.map(String),r.after.map(e=>e.remaining))
 const hashes={}
 for(const f of ['lib.rs','types.rs','events.rs']){
   hashes[f]=createHash('sha256').update(readFileSync(file('../contracts/loop/src/'+f))).digest('hex')
 }
 const wasmHash=process.env.LOOP_WASM?createHash('sha256').update(readFileSync(process.env.LOOP_WASM)).digest('hex'):null
 writeFileSync(file('native-result.json'),JSON.stringify({hashes,wasmHash,refusal:failure,synthetic:true,network30:result},null,2)+'\n')
 console.log(failure,'Synthetic network, contract calls:',r.loops.length,'all balances match')
}
