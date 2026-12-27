const assert=require('node:assert/strict')
const {validateBackup}=require('/tmp/finance-backup-test.cjs')
const now='2026-12-16T12:00:00.000Z'
const c={id:'cat',name:'Дом',type:'expense',icon:'x',color:'#abcdef',sortOrder:0,archived:true,createdAt:now,updatedAt:now}
const t={id:'t',type:'expense',amountMinor:1050,currency:'TJS',categoryId:'cat',subcategoryId:null,note:'&',transactionDate:now,createdAt:now,updatedAt:now}
const doc={format:'moi-finansy-backup',databaseVersion:1,data:{transactions:[t],categories:[c],subcategories:[],settings:{id:'settings',currency:'TJS',language:'ru',theme:'system',lastBackupAt:null}}}
assert.equal(validateBackup(doc).transactions[0].amountMinor,1050)
assert.throws(()=>validateBackup({...doc,databaseVersion:2}))
assert.throws(()=>validateBackup({...doc,data:{...doc.data,transactions:[{...t,categoryId:'missing'}]}}))
assert.throws(()=>validateBackup({...doc,data:{...doc.data,transactions:[t,t]}}))
assert.throws(()=>validateBackup({...doc,data:{...doc.data,transactions:[{...t,amountMinor:0.5}]}}))
assert.throws(()=>validateBackup({...doc,data:{...doc.data,transactions:[{...t,amountMinor:Number.MAX_SAFE_INTEGER},{...t,id:'another',amountMinor:1}]}}),/предел точности/)
console.log('Backup validation: archived references and malformed data passed')
