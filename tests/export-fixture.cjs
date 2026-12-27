const fs = require('node:fs')
const { createWorkbook } = require(process.argv[2])
const cat={id:'c',name:'Ғизо & <еда>',type:'expense',icon:'🛒',color:'#123456',sortOrder:0,archived:false,createdAt:'2026-12-01T00:00:00Z',updatedAt:'2026-12-01T00:00:00Z'}
const income={...cat,id:'i',type:'income',name:'Доход'}
const t=(id,type,amount,category,note)=>({id,type,amountMinor:amount,currency:'TJS',categoryId:category,subcategoryId:null,note,transactionDate:'2026-12-16T12:30:00Z',createdAt:'2026-12-16T12:30:00Z',updatedAt:'2026-12-16T12:30:00Z'})
const data={transactions:[t('1','expense',1050,'c','Салом & <мир> "тест"'),t('2','income',20000,'i','')],categories:[cat,income],subcategories:[]}
fs.writeFileSync('/tmp/finance-populated.xlsx',createWorkbook(data,'2026-12-01','2026-12-31'))
fs.writeFileSync('/tmp/finance-empty.xlsx',createWorkbook({...data,transactions:[]},'',''))
fs.writeFileSync('/tmp/finance-large.xlsx',createWorkbook({...data,transactions:Array.from({length:10000},(_,i)=>t(String(i),'expense',1,'c',''))},'',''))
