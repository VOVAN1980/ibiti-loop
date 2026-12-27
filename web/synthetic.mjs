/** 30 invented firms with 96 invoices. The same seed always gives the same network. */
export function synthetic(seed){
  let state=seed
  const pick=n=>Math.floor((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296*n)
  const before=[],seen=new Set()
  function add(u,v){
    if(u===v||seen.has(u*30+v))return
    seen.add(u*30+v)
    const amount=60+pick(1800)+pick(600)+(pick(7)===0?pick(4500):0)
    before.push({id:'N'+before.length,debtor:'F'+u,creditor:'F'+v,remaining:String(amount),
      due:String(1798272000-pick(45)*86400),asset:'DEMO_USD',eligible:true})
  }
  // Sparse overlapping trade groups. F26, F27 only pay. F28, F29 only receive.
  for(let i=0;i<26;i++){
    add(i,(i+1+pick(4))%26)
    add((i+1+pick(6))%26,i)
  }
  for(const i of [26,27,28,29])for(let j=0;j<3;j++){
    const peer=(i*3+j*5)%26
    if(i<28)add(i,peer);else add(peer,i)
  }
  while(before.length<96)add(pick(26),pick(26))
  return before
}
