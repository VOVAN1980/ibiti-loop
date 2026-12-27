// Read-only transaction lookup. No wallet access or transaction submission.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const project=resolve(process.argv[2]||fileURLToPath(new URL('../',import.meta.url)))
const out=[]
for(const name of ['cafe','ring30','batch30','network30']){
 const report=JSON.parse(readFileSync(join(project,'deployments','runs',name+'.json'),'utf8'))
 const fields=name==='network30'?report.settled.map((item,i)=>['settled'+i,item]):['settled','refusedAlteredAmount','refusedSecondNetting'].map(k=>[k,report[k]])
 for(const [field,item] of fields){
   if(!item)continue
   const tx=item.tx.split('/').pop()
   if(!/^[a-f0-9]{64}$/.test(tx))throw Error('Invalid transaction hash')
   const response=await fetch('https://soroban-testnet.stellar.org',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getTransaction',params:{hash:tx}}),signal:AbortSignal.timeout(15000)})
   if(!response.ok)throw Error('RPC HTTP '+response.status)
   const {result}=await response.json()
   if(!result?.envelopeXdr)throw Error('Transaction unavailable in this RPC history: '+tx)
   const {status,ledger,envelopeXdr,resultXdr}=result
   out.push({name,field,tx,status,ledger,envelopeXdr,resultXdr})
 }
}
writeFileSync(new URL('tx-proof.json',import.meta.url),JSON.stringify(out,null,2)+'\n')
