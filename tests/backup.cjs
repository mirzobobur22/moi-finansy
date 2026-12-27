const assert=require('node:assert/strict')
const {validateBackup, backupReminderDue, backupFilename}=require('/tmp/finance-backup-test.cjs')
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
const nowMs = Date.parse('2026-12-31T00:00:00Z')
assert.equal(backupReminderDue(null,nowMs),true)
assert.equal(backupReminderDue('invalid',nowMs),true)
assert.equal(backupReminderDue('2026-12-31T00:00:01Z',nowMs),true)
assert.equal(backupReminderDue('2026-12-02T00:00:00Z',nowMs),false)
assert.equal(backupReminderDue('2026-12-01T00:00:00Z',nowMs),true)
assert.equal(backupFilename(new Date('2026-12-31T12:34:56.789Z')),'Finance_backup_2026-12-31T12-34-56-789Z.json')
console.log('Backup validation: archived references and malformed data passed')
