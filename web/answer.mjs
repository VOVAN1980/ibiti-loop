// Reads one answer of Stellar's RPC server (getTransaction with xdrFormat json).
// Returns { refused: 'funds' } or { refused: 'limit' } when the token said no, { refused: 18 } or { refused: 'plan' } or { refused: 'signature' }, or
// { off: [{ amount, bills }] } for circles that were cleared, or null.
export function answerOf(result,{contract,finish}){
  if(result?.status==='SUCCESS'){
    const off=(result.events?.contractEventsJson??[]).flat().filter(e=>e.contract_id===contract&&e.body?.v0?.topics?.[0]?.symbol==='netted').map(e=>{
      const data=Object.fromEntries(e.body.v0.data.map.map(({key,val})=>[key.symbol,val]))
      return {amount:Number(BigInt(data.amount.i128)/100000n)/100,bills:data.ids.vec.length}
    })
    return {off}
  }
  if(result?.status!=='FAILED')return null
  for(const {event} of result.diagnosticEventsJson??[]){
    const [kind,detail]=event.body?.v0?.topics??[]
    if(kind?.symbol!=='error')continue
    if(detail.error?.auth)return {refused:'signature'}
    // An automatic payment: the token itself says that the money or the allowance is not enough.
    const token={9:'limit',10:'funds'}[detail.error?.contract]
    if(token&&event.contract_id&&![contract,finish].includes(event.contract_id))return {refused:token}
    // The first of our contracts that said no. Number 1 of the helper means: a bill has changed.
    if(detail.error?.contract!==undefined&&[contract,finish].includes(event.contract_id))return {refused:event.contract_id===finish&&detail.error.contract===1?'plan':detail.error.contract}
  }
  return {refused:null}
}
