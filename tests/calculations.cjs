const assert=require('node:assert/strict');const c=require('/tmp/finance-calculations-test.cjs')
const data=[{type:'expense',amountMinor:10,transactionDate:'2026-12-01T12:00:00Z'},{type:'expense',amountMinor:20,transactionDate:'2026-12-02T12:00:00Z'},{type:'income',amountMinor:100,transactionDate:'2026-12-03T12:00:00Z'}]
assert.equal(c.totalMinor(data,'expense'),30);assert.equal(c.totalMinor(data,'income'),100)
assert.equal(c.filterPeriod(data,'2026-12-02','2026-12-03').length,2)
assert.deepEqual(c.previousMonthRange(new Date(2024,2,31)),['2024-02-01','2024-02-29'])
assert.throws(()=>c.totalMinor([{type:'expense',amountMinor:Number.MAX_SAFE_INTEGER},{type:'expense',amountMinor:1}],'expense'))
assert.deepEqual(c.trendByPeriod(data,false).map(([day,v])=>[day,v.income,v.expense]),[['2026-12-01',0,10],['2026-12-02',0,20],['2026-12-03',100,0]])
assert.deepEqual(c.trendByPeriod(data,true),[['2026-12',{income:100,expense:30}]])
assert.deepEqual(c.previousMonthRange(new Date(2025,0,31)),['2024-12-01','2024-12-31'])
assert.equal(c.filterPeriod(data,'2026-12-04','2026-12-05').length,0)
const cats=[{id:'a',type:'expense',name:'Дом',archived:true},{id:'b',type:'expense',name:'Авто'},{id:'i',type:'income',name:'Доход'}]
const subs=[{id:'s',categoryId:'a',name:'Интернет',archived:true},{id:'r',categoryId:'a',name:'Ремонт'}]
const expenses=[{type:'expense',categoryId:'a',subcategoryId:'s',amountMinor:150},{type:'expense',categoryId:'a',subcategoryId:null,amountMinor:650},{type:'expense',categoryId:'a',subcategoryId:'r',amountMinor:800},{type:'expense',categoryId:'b',subcategoryId:null,amountMinor:500},{type:'income',categoryId:'i',amountMinor:99999}]
const breakdown=c.expenseBreakdown(expenses,cats,subs)
assert.deepEqual(breakdown.map(x=>[x.id,x.total]),[['a',1600],['b',500]])
assert.deepEqual(breakdown[0].children.map(x=>[x.id,x.total]),[['r',800],[null,650],['s',150]])
assert.equal(breakdown[0].children[1].name,'Без подкатегории')
assert.deepEqual(c.expenseBreakdown([],cats,subs),[])
console.log('Finance calculations: integer totals, dates, leap-year comparison and overflow passed')
