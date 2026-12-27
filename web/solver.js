// One unit of flow cancels one unit of invoice principal.
// This model is for a single asset, already due, with eligibility pre-checked.
// `longest`: the contract nets at most so many bills in one circle.
function solveNetwork(before,longest=32){
  const vertices=[...new Set(before.flatMap(e=>[e.debtor,e.creditor]))]
  const n=vertices.length
  if(!n||new Set(before.map(e=>e.id)).size!==before.length)throw Error('network size or duplicate id')
  const edges=before.map((e,i)=>{
    if(!e.id||!e.asset||!e.debtor||!e.creditor||e.debtor===e.creditor||e.asset!==before[0].asset||
      typeof e.remaining!=='string'||!/^([1-9][0-9]*|0)$/.test(e.remaining)) throw Error('invoice')
    return {i,u:vertices.indexOf(e.debtor),v:vertices.indexOf(e.creditor),cap:e.eligible===true?BigInt(e.remaining):0n}
  })
  const min=values=>values.reduce((a,b)=>a<b?a:b)
  // Exact maximum circulation. Augment positive-gain residual cycles.
  // On termination the vertex labels certify the dual upper bound.
  const flow=edges.map(()=>0n)
  let price,upper=0n
  while(true){
    const arcs=[]
    for(const {i,u,v,cap} of edges){
      if(flow[i]<cap)arcs.push({i,u,v,g:1,c:cap-flow[i]})
      if(flow[i]>0n)arcs.push({i,u:v,v:u,g:-1,c:flow[i]})
    }
    const pred=Array(n)
    price=Array(n).fill(0)
    let x=-1
    for(let k=0;k<n;k++){
      x=-1
      for(const a of arcs)if(price[a.v]<price[a.u]+a.g){
        price[a.v]=price[a.u]+a.g;pred[a.v]=a;x=a.v
      }
      if(x===-1)break
    }
    if(x===-1)break
    for(let k=0;k<n;k++)x=pred[x].u
    const cycle=[],start=x
    do{cycle.push(pred[x]);x=pred[x].u}while(x!==start)
    const delta=min(cycle.map(a=>a.c))
    if(cycle.reduce((s,a)=>s+a.g,0)<=0)throw Error('nonpositive gain')
    for(const a of cycle)flow[a.i]+=BigInt(a.g)*delta
  }
  for(const {u,v,cap} of edges)upper+=cap*BigInt(Math.max(0,1+price[u]-price[v]))
  const net=values=>{
    const a=Array(n).fill(0n)
    for(const {i,u,v} of edges){a[u]-=values[i];a[v]+=values[i]}
    return new Map(vertices.map((name,i)=>[name,a[i]]))
  }
  const sum=a=>a.reduce((s,x)=>s+x,0n)
  if(upper!==sum(flow)||[...net(flow).values()].some(x=>x!==0n))throw Error('certificate failed')
  // An executable step must take the whole smallest open balance.
  // Prefer paths that realize the optimum without exceeding its remaining
  // flow on any edge. If no such step exists, use a greedy path instead.
  const open=edges.map(e=>e.cap),adj=vertices.map((_,u)=>edges.filter(e=>e.u===u))
  const loops=[],cuts=[],parts=[]
  while(true){
    let best=null,score=0n
    for(const guided of [true,false]){
    for(const e of edges){
      if(!open[e.i])continue
      const need=open[e.i]
      const room=a=>flow[a.i]+open[a.i]-a.cap
      if(guided&&room(e)<need)continue
      const parent=Array(n),q=[e.v],length=Array(n)
      length[e.v]=1
      parent[e.v]=e
      for(let j=0;j<q.length&&!parent[e.u]&&length[q[j]]<longest;j++){
        for(const a of adj[q[j]])if(open[a.i]&&!parent[a.v]&&(!guided||room(a)>=need)){
          q.push(a.v);parent[a.v]=a;length[a.v]=length[q[j]]+1
        }
      }
      if(!parent[e.u])continue
      let v=e.u
      const ids=[]
      do{ids.push(parent[v].i);v=parent[v].u}while(v!==e.u)
      ids.reverse()
      const cut=min(ids.map(i=>open[i])),gain=cut*BigInt(ids.length)
      if(gain>score){best={ids,cut};score=gain}
    }
    if(best)break
    }
    if(!best)break
    const {ids,cut}=best
    const rows=()=>ids.map(i=>({...before[i],remaining:String(open[i])}))
    const previous=rows()
    loops.push(ids.map(i=>before[i].id))
    cuts.push(String(cut))
    for(const i of ids)open[i]-=cut
    parts.push({least:cut,before:previous,after:rows()})
  }
  const initialAmounts=before.map(e=>BigInt(e.remaining))
  const reductions=edges.map(e=>e.cap-open[e.i])
  const plan=before.flatMap((e,i)=>reductions[i]?[{id:e.id,reduceBy:String(reductions[i])}]:[])
  const balances=initialAmounts.map((x,i)=>x-reductions[i])
  const after=before.map((e,i)=>({...e,remaining:String(balances[i])}))
  const initial=net(initialAmounts),final=net(balances)
  if([...initial].some(([id,x])=>x!==final.get(id))||sum(reductions)>upper)throw Error('position')
  return {before,after,loops,cuts,parts,plan,initial,final,netted:sum(reductions),total:sum(initialAmounts),left:sum(balances),upper,
    certificate:{potentials:Object.fromEntries(vertices.map((name,i)=>[name,price[i]])),flow:flow.map(String)}}
}
