import fs from 'node:fs'
import {createHash} from 'node:crypto'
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
const live=JSON.parse(read('../deployments/runs/live.json')),early=JSON.parse(read('../deployments/runs/early.json')),forgive=JSON.parse(read('../deployments/runs/forgive.json')),auto=JSON.parse(read('../deployments/runs/auto.json'))
if([live,early,forgive,auto].some(run=>run.contract!==ledger.contract))throw Error('Runs of another contract')
if(native.wasmHash&&ledger.wasmHash!==native.wasmHash)throw Error('Different WASM builds. Refresh the local probe.')
const data=values=>'const {'+Object.keys(values)+'}='+JSON.stringify(values).replaceAll('<','\\u003c')+';'
const page=(out,template,style,...logic)=>fs.writeFileSync(out,read(template).replace('<!--style-->',()=>read(style)).replace('/*logic*/',()=>logic.join('\n')))

// index.html: Anna's story. The portraits are the people of the film.
const portrait=name=>'data:image/webp;base64,'+fs.readFileSync('art/'+name+'.webp').toString('base64')
const faces=Object.fromEntries(['anna','jessica','john'].flatMap(who=>['worry','happy'].map(mood=>[who+'-'+mood,portrait(who+'-'+mood)])))
const {altered,repeat}=ledger.runs.cafe
page('index.html','story.html','story.css',
  data({liveVersion:createHash('sha256').update(read('live.js')).digest('hex').slice(0,8),faces,recorded:live.steps,proof:{contract:ledger.contract,altered,repeat,early:early.refusedEarlyNetting.tx,forgive:forgive.refusedForgiving.tx,auto:auto.dayCame.cleared.tx,autoPaid:auto.dayCame.paid[0].tx,autoEarly:auto.beforeTheDay.tx}}),read('solver.js'),read('own.js'),read('story.js'),read('phone.js'),read('what.js'),read('group.js'),read('month.js'),read('play.js'))
fs.writeFileSync('index.html',read('index.html').replace('art:film',()=>portrait('film')))

// receipt.html: one transaction in plain words, read from Stellar by the visitor's browser.
const deployment=JSON.parse(read('../deployments/testnet.json'))
page('receipt.html','receipt.template.html','story.css',
  data({contracts:{'IBITI Loop':deployment.contract,'IBITI Round':deployment.round,'IBITI Finish':deployment.finish},rpc:deployment.rpc,
    saved:Object.fromEntries(Object.entries(JSON.parse(read('../deployments/runs/answers.json')).answers).map(([tx,{refused,off}])=>[tx,{refused,off}]))}),
  read('answer.mjs').replace('export function','function'),read('receipt.js'))

// network.html: thirty companies, for those who want the numbers.
page('network.html','template.html','style.css',read('engine.js'),read('solver.js'),
  data({examples,networkData:{before,seed,now},native,ledger}),read('network-ui.js'),read('ui.js'))
