// The visitor's own bills: reads the form, finds the circles, and when there is
// none, says which bill would close one. No page and no network in here.
// Amounts are whole cents.
const OWN={people:10,bills:8,sum:99999999}
const OWN_CURRENCY=/[$€£₽₴₸¥]|(?:usd|eur|gbp|rub|uah|chf|pln|zł|руб|грн)\.?/gi
/** An amount as people write it: 1200, 1,200, 1.200, 1 200.50, 12,50 €. NaN for everything else. */
function ownSum(text){
  const s=String(text??'').replace(OWN_CURRENCY,'').replace(/[\s'’]+/g,' ').trim()
  const m=/^(\d+|[1-9]\d{0,2}(?: \d{3})+|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d{0,2}(?:\.\d{3})+)(?:([.,])(\d{1,2}))?$/.exec(s)
  if(!m||(m[2]&&m[1].includes(m[2])))return NaN
  const cents=Number(m[1].replace(/\D/g,''))*100+Number((m[3]??'').padEnd(2,'0'))
  return cents>0&&cents<=OWN.sum?cents:NaN
}
const ownClean=s=>String(s??'').trim().replace(/\s+/g,' ')
const ownEmpty=r=>!ownClean(r.from)&&!ownClean(r.to)&&!ownClean(r.sum)
/** `rows`: [{from,to,sum}] as typed. The same name in other letters is the same person. */
function ownPlan(rows){
  const names=[],bills=[],bad={}
  const person=name=>{
    const i=names.findIndex(n=>n.toLowerCase()===name.toLowerCase())
    return i<0?names.push(name)-1:i
  }
  rows.forEach((row,i)=>{
    if(ownEmpty(row))return
    const from=ownClean(row.from),to=ownClean(row.to),amount=ownSum(row.sum)
    if(!from||!to||!ownClean(row.sum))bad[i]='empty'
    else if(from.toLowerCase()===to.toLowerCase())bad[i]='self'
    else if(!amount)bad[i]='sum'
    else bills.push({row:i,debtor:person(from),creditor:person(to),amount})
  })
  const total=bills.reduce((s,b)=>s+b.amount,0)
  const plan={names,bills,bad,loops:[],cuts:[],after:bills.map(b=>b.amount),total,left:total,most:0,cash:names.map(()=>0),payments:[],outside:[],tooMany:names.length>OWN.people}
  if(!bills.length)return plan
  const solved=solveNetwork(bills.map((b,i)=>({id:'B'+i,debtor:'P'+b.debtor,creditor:'P'+b.creditor,asset:'USD',eligible:true,remaining:String(b.amount)})))
  plan.loops=solved.loops.map(loop=>loop.map(id=>Number(id.slice(1))))
  plan.cuts=solved.cuts.map(Number)
  plan.after=solved.after.map(b=>Number(b.remaining))
  plan.left=Number(solved.left)
  plan.most=Number(solved.upper) // nobody could clear more, the solver checks the proof
  Object.assign(plan,ownRest(plan))
  if(!plan.loops.length)plan.missing=ownMissing(bills)
  plan.outside=bills.flatMap((b,i)=>ownReaches(bills,b.creditor,b.debtor)?[]:[i])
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
/**
 * Rows copied from a spreadsheet, put in at line `at`: who owes, to whom, how
 * much. A heading is left out. Returns null when the text is one plain value,
 * otherwise the new rows, how many lines did not fit, and `unread` when there
 * were no three columns. An amount that cannot be read stays as it is, so that
 * the form marks it.
 */
function ownPaste(rows,at,text){
  const lines=String(text).split(/\r?\n/).filter(line=>line.trim()),cells=lines.map(line=>line.split(/\t|;/).map(ownClean))
  if(lines.length<2&&cells[0]?.length<2)return null
  if(!cells.every(c=>c.length===3))return {unread:true}
  if(!/\d/.test(cells[0][2]))cells.shift()
  if(!cells.length)return {unread:true}
  const fresh=cells.map(([from,to,sum])=>({from,to,sum}))
  const all=[...rows.slice(0,at),...fresh,...rows.slice(at)].filter(r=>!ownEmpty(r))
  return {rows:all.slice(0,OWN.bills),more:Math.max(0,all.length-OWN.bills)}
}
/** Does the chain of debts lead from one person to another? If not back to who owes, the bill is in no circle at all. */
function ownReaches(bills,from,to){
  const seen=new Set([from])
  for(const person of seen)for(const b of bills)if(b.debtor===person)seen.add(b.creditor)
  return seen.has(to)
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
