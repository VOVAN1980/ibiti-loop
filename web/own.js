// The visitor's own bills: reads the form, finds the circles, and when there is
// none, says which bill would close one. No page and no network in here.
const OWN={people:6,bills:8,sum:999999}
/** `rows`: [{from,to,sum}] as typed. The same name in other letters is the same person. */
function ownPlan(rows){
  const names=[],bills=[],bad={}
  const clean=s=>String(s??'').trim().replace(/\s+/g,' ')
  const person=name=>{
    const i=names.findIndex(n=>n.toLowerCase()===name.toLowerCase())
    return i<0?names.push(name)-1:i
  }
  rows.forEach((row,i)=>{
    const from=clean(row.from),to=clean(row.to),sum=clean(row.sum).replace(/[$\s,]/g,'')
    if(!from&&!to&&!sum)return
    if(!from||!to||!sum)bad[i]='empty'
    else if(from.toLowerCase()===to.toLowerCase())bad[i]='self'
    else if(!/^[0-9]{1,6}$/.test(sum)||!Number(sum))bad[i]='sum'
    else bills.push({row:i,debtor:person(from),creditor:person(to),amount:Number(sum)})
  })
  const plan={names,bills,bad,loops:[],cuts:[],after:bills.map(b=>b.amount),total:bills.reduce((s,b)=>s+b.amount,0)}
  plan.left=plan.total
  if(!bills.length||names.length>OWN.people)return {...plan,tooMany:names.length>OWN.people}
  const solved=solveNetwork(bills.map((b,i)=>({id:'B'+i,debtor:'P'+b.debtor,creditor:'P'+b.creditor,asset:'USD',eligible:true,remaining:String(b.amount)})))
  plan.loops=solved.loops.map(loop=>loop.map(id=>Number(id.slice(1))))
  plan.cuts=solved.cuts.map(Number)
  plan.after=solved.after.map(b=>Number(b.remaining))
  plan.left=Number(solved.left)
  plan.most=Number(solved.upper) // nobody could clear more, the solver checks the proof
  Object.assign(plan,ownRest(plan))
  if(!plan.loops.length)plan.missing=ownMissing(bills)
  return plan
}
/**
 * How cash closes what the circles leave. Nobody pays before everybody who owes
 * them has paid, so the same dollar works several times, and each person needs
 * only what they owe on balance: `cash`.
 */
function ownRest({names,bills,after}){
  const cash=names.map((_,p)=>Math.max(0,bills.reduce((s,b,i)=>s+(b.debtor===p?after[i]:0)-(b.creditor===p?after[i]:0),0)))
  const payments=[],waiting=new Set(bills.keys())
  for(const i of waiting)if(!after[i])waiting.delete(i)
  while(waiting.size){
    const next=[...waiting].find(i=>![...waiting].some(j=>bills[j].creditor===bills[i].debtor))
    if(next===undefined)throw Error('a circle is left')
    payments.push({bill:next,amount:after[next]})
    waiting.delete(next)
  }
  return {cash,payments}
}
/** Rows copied from a spreadsheet: who owes, to whom, how much. Lines without an amount, such as a heading, are left out. */
function ownPaste(text){
  const lines=String(text).split(/\r?\n/).map(line=>line.split(/\t|;/).map(cell=>cell.trim())).filter(cells=>cells.length>2)
  const rows=lines.map(([from,to,sum])=>({from:from.slice(0,16),to:to.slice(0,16),sum:sum.replace(/^[^0-9]+/,'').replace(/[.,]00\D*$/,'').replace(/[^0-9]+$/,'')})).filter(r=>r.sum)
  return {rows:rows.slice(0,OWN.bills),more:Math.max(0,rows.length-OWN.bills)}
}
/** The one bill that turns the longest chain of debts into a circle. */
function ownMissing(bills){
  let best=[]
  const walk=(path,seen)=>{
    if(path.length>best.length)best=path
    for(const b of bills)if(b.debtor===path.at(-1).creditor&&!seen.includes(b.creditor))walk([...path,b],[...seen,b.creditor])
  }
  for(const b of bills)walk([b],[b.debtor,b.creditor])
  return {debtor:best.at(-1).creditor,creditor:best[0].debtor,amount:Math.min(...best.map(b=>b.amount))}
}
