// This demo accepts a single simple directed cycle. All amounts use the same integer unit.
function calculate(before, plan) {
  function must(ok,reason) { if (!ok) throw Error(reason) }
  const parse = n => {
    must(typeof n==='string' && /^[1-9][0-9]*$/.test(n),'amount')
    return BigInt(n)
  }
  must(before.length>1 && before.length<=32 && plan.length===before.length,'length')
  const ids=new Map(), outgoing=new Map(), participants=new Set()
  let least=null, total=0n
  for (const [i,r] of before.entries()) {
    must(r.creditor===before[(i+1)%before.length].debtor,'order')
    must(r.id && !ids.has(r.id) && r.debtor && r.creditor && r.creditor!==r.debtor,'identity')
    must(r.asset && r.asset===before[0].asset && r.eligible===true,'eligibility')
    must(!outgoing.has(r.debtor),'branch')
    const face=parse(r.remaining)
    total+=face
    if(least===null || face<least) least=face
    outgoing.set(r.debtor,r.creditor)
    ids.set(r.id,r)
  }
  let at=before[0].debtor
  while(outgoing.has(at) && !participants.has(at)) {
    participants.add(at)
    at=outgoing.get(at)
  }
  must(at===before[0].debtor && participants.size===before.length,'cycle')
  for (const p of plan) {
    must(ids.delete(p.id) && parse(p.reduceBy)===least,'plan')
  }
  const after=before.map(r=>({...r,remaining:String(BigInt(r.remaining)-least)}))
  const positions=rows=>{
    const result=new Map([...participants].map(id=>[id,0n]))
    for(const r of rows){
      const amt=BigInt(r.remaining)
      result.set(r.debtor,result.get(r.debtor)-amt)
      result.set(r.creditor,result.get(r.creditor)+amt)
    }
    return result
  }
  const initial=positions(before),final=positions(after)
  for(const [id,value] of initial) must(value===final.get(id),'position')
  const netted=least*BigInt(before.length)
  return {before,after,plan,least,total,netted,left:total-netted,initial,final}
}
function verifyInput(expected,candidate) {
  const index=new Map(expected.map(r=>[r.id,r]))
  const bad=candidate.filter(row=>{
    const agreed=index.get(row.id)
    index.delete(row.id)
    return !agreed || Object.keys(agreed).length!==Object.keys(row).length ||
      Object.keys(agreed).some(k=>row[k]!==agreed[k])
  })
  return bad.length===0 && index.size===0
}
function simulate(source,candidate) {
  if(!verifyInput(source.before,candidate)) throw Error('mismatch')
  const rows=new Map(candidate.map(r=>[r.id,r]))
  const batch=source.loops || [source.before.map(r=>r.id)]
  const ids=batch.flat()
  if(new Set(ids).size!==ids.length || ids.length!==rows.size || !ids.every(id=>rows.has(id)) ||
     source.plan.length!==ids.length || candidate.some(r=>r.asset!==candidate[0].asset)) throw Error('batch')
  const parts=batch.map(loop=>calculate(loop.map(id=>rows.get(id)),source.plan.filter(p=>loop.includes(p.id))))
  const joined=key=>parts.flatMap(p=>p[key])
  const sum=key=>parts.reduce((s,p)=>s+p[key],0n)
  const merge=key=>{
    const m=new Map()
    for(const p of parts) for(const [id,n] of p[key]) m.set(id,(m.get(id)||0n)+n)
    return m
  }
  return {parts,before:joined('before'),after:joined('after'),plan:joined('plan'),
    total:sum('total'),netted:sum('netted'),left:sum('left'),initial:merge('initial'),final:merge('final')}
}
function snapshot(result){
  return {before:result.before,plan:result.plan,after:result.after,principalTransfers:[]}
}
