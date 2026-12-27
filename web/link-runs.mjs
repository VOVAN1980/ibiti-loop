import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
const project=resolve(process.argv[2]||fileURLToPath(new URL('../',import.meta.url)))
const sdk=createRequire(join(project,'scripts','package.json'))('@stellar/stellar-sdk')
const load=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const report=name=>load(join(project,'deployments',name+'.json'))
const {network,contract,wasmHash}=report('testnet')
assert.equal(network,'testnet')
const results=load(process.argv[3])
const runs={}
function confirm(name,field,link,method){
 const r=results.find(t=>t.name===name&&t.field===field)
 assert(r)
 assert.equal(r.status,field.startsWith('settled')?'SUCCESS':'FAILED')
 assert.equal(link,'https://stellar.expert/explorer/testnet/tx/'+r.tx)
 const tx=sdk.TransactionBuilder.fromXDR(r.envelopeXdr,sdk.Networks.TESTNET)
 assert.equal(Buffer.from(tx.hash()).toString('hex'),r.tx)
 assert.equal(tx.operations.length,1)
 const op=tx.operations[0].func.invokeContract
 assert.equal(sdk.Address.fromScAddress(op.contractAddress).toString(),contract)
 assert.equal(Buffer.from(op.functionName.bytes).toString(),method)
 console.log(name,field,method,r.status,r.ledger)
 return r.ledger
}
for(const name of ['cafe','ring30','batch30']){
 const r=report('runs/'+name)
 assert.equal(r.contract,contract)
 const block=confirm(name,'settled',r.settled.tx,name==='batch30'?'settle_batch':'settle')
 const snapshot=load(join(project,'target','testnet',name+'.json'))
 const {loops,...fixture}=load(new URL(name+'.json',import.meta.url))
 assert.deepEqual(snapshot,fixture)
 runs[name]={...r.settled,ledger:block,ids:r.invoices,asset:r.asset,after:snapshot.after.map(row=>row.remaining)}
 if(name==='cafe'){
  const a=r.refusedAlteredAmount,b=r.refusedSecondNetting
  assert.equal(a.contractError,4);assert.equal(b.contractError,5)
  confirm(name,'refusedAlteredAmount',a.tx,'accept')
  confirm(name,'refusedSecondNetting',b.tx,'settle')
  runs.cafe.altered=a.tx
  runs.cafe.repeat=b.tx
  runs.cafe.payments=r.remainderPaidInCash
 }
}

{
 const r=report('runs/network30')
 assert.equal(r.contract,contract)
 const source=load(new URL('network30.json',import.meta.url))
 const snapshot=load(join(project,'deployments/state/network30.json'))
 for(const k of ['before','after','plan','principalTransfers']){
   const recorded=snapshot[k].map(row=>row.due?{...row,due:String(Number(row.due)-r.dueDatesMovedBackDays*86400)}:row)
   assert.deepEqual(recorded,source[k])
 }
 let start=0,fee=0
 const batches=r.settled.map((b,i)=>{
   const field='settled'+i
   const ledger=confirm('network30',field,b.tx,'settle_batch')
   const record=results.find(t=>t.name==='network30'&&t.field===field)
   const op=sdk.TransactionBuilder.fromXDR(record.envelopeXdr,sdk.Networks.TESTNET).operations[0].func.invokeContract
   const ids=sdk.scValToNative(op.args[0]).map(group=>group.map(id=>Buffer.from(id).toString('hex')))
   assert.deepEqual(ids,source.loops.slice(start,start+b.loops).map(l=>l.map(k=>r.invoices[k])))
   const cost=Number(sdk.xdr.TransactionResult.fromXDR(record.resultXdr,'base64').feeCharged.toString())
   assert.equal(cost,Math.round(b.feeXlm*1e7))
   fee+=cost
   start+=b.loops
   return {ledger,tx:b.tx,loops:b.loops,feeXlm:b.feeXlm,end:start}
 })
 assert.equal(start,source.loops.length)
 runs.network30={batches,ids:r.invoices,asset:r.asset,feeXlm:fee/1e7,after:source.after.map(row=>row.remaining)}
}
writeFileSync(new URL('ledger.json',import.meta.url),JSON.stringify({network,contract,wasmHash,runs},null,2)+'\n')

