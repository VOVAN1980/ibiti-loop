import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=name=>fs.readFileSync(name,'utf8')
const cafe=JSON.parse(read('cafe.json'))
const batch={before:[],plan:[],after:[],loops:[],principalTransfers:[]}
for(let i=0;i<10;i++){
  const loop=[]
  for(let j=0;j<3;j++){
    const id='B'+(3*i+j), rest=(2-j)*(100+10*i)
    const r={id,debtor:'F'+(3*i+j),creditor:'F'+(3*i+(j+1)%3),asset:'DEMO_USD',eligible:true,remaining:String(1000+rest)}
    batch.before.push(r)
    batch.plan.push({id,reduceBy:'1000'})
    batch.after.push({...r,remaining:String(rest)})
    loop.push(id)
  }
  batch.loops.push(loop)
}
fs.writeFileSync('batch30.json',JSON.stringify(batch,null,2))
const examples=[cafe,batch,JSON.parse(read('ring30.json'))].map(({before,plan,loops})=>({before,plan,loops}))
const {before,seed,now}=JSON.parse(read('network30.json'))
const native=JSON.parse(read('native-result.json'))
const ledger=JSON.parse(read('ledger.json'))
if(native.wasmHash&&ledger.wasmHash!==native.wasmHash)throw Error('Different WASM builds. Refresh the local probe.')
const html=read('template.html').replace('<!--style-->',()=>read('style.css')).replace('<!--art-->',()=>read('art.svg'))
 .replace('/*logic*/',()=>[read('engine.js'),read('solver.js'),'const {examples,networkData,native,ledger}='+JSON.stringify({examples,networkData:{before,seed,now},native,ledger}).replaceAll('<','\\u003c')+';',read('network-ui.js'),read('ui.js'),read('live-ui.js')].join('\n'))
fs.writeFileSync('index.html',html)
