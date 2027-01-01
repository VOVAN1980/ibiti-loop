// Saves what Stellar's own server says about every transaction linked in README.md and on
// the pages (web/ledger.json, deployments/runs/live.json): why
// it was refused, or how much came off the bills. That server forgets after seven days,
// Horizon keeps only "failed". Sends nothing. Run it within a week of a new recording.
import {readFileSync,writeFileSync} from 'node:fs'
import {answerOf} from './answer.mjs'
const text=name=>readFileSync(new URL(name,import.meta.url),'utf8'),file=new URL('../deployments/runs/answers.json',import.meta.url)
const {contract,finish,rpc}=JSON.parse(readFileSync(new URL('../deployments/testnet.json',import.meta.url),'utf8'))
let old={}
try{old=JSON.parse(readFileSync(file,'utf8')).answers}catch{}
const answers={}
const linked=[...text('../README.md').matchAll(/receipt\.html#en\/([a-f0-9]{64})/g),...(text('ledger.json')+text('../deployments/runs/live.json')).matchAll(/\/tx\/([a-f0-9]{64})/g)]
for(const tx of new Set(linked.map(m=>m[1]))){
  const reply=await fetch(rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getTransaction',params:{hash:tx,xdrFormat:'json'}})})
  const {result}=await reply.json()
  const answer=answerOf(result,{contract,finish})
  if(answer)answers[tx]={ledger:result.ledger,at:new Date(result.createdAt*1000).toISOString(),...answer,...(result.status==='FAILED'&&{said:(result.diagnosticEventsJson??[]).map(e=>e.event).filter(e=>e.body?.v0?.topics?.[0]?.symbol==='error')})}
  else if(old[tx])answers[tx]=old[tx]
  else console.log('no answer for',tx,result?.status)
}
writeFileSync(file,JSON.stringify({note:'Answers of '+rpc+' (getTransaction, xdrFormat json), saved '+new Date().toISOString().slice(0,10),answers},null,1)+'\n')
console.log(Object.keys(answers).length,'answers saved')
for(const [tx,a] of Object.entries(answers))console.log(tx.slice(0,8),a.refused??'',JSON.stringify(a.off??''))
