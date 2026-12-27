<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import ExportView from './ExportView.vue'
import { putCategory, putSubcategory, putSettings, replaceFinanceData, reorderRecords, type Category, type Subcategory, type FinanceData, type TransactionType } from './database'
import { backupFile, download, validateBackup } from './backup'
const props = defineProps<{ db: IDBDatabase; data: FinanceData }>()
const emit = defineEmits<{ refresh: [] }>()
const message = ref('')
// IndexedDB cannot clone Vue's reactive Proxy objects. Keep the validated
// JSON snapshot plain until it has been written in the atomic transaction.
const pending = shallowRef<FinanceData | null>(null)
const busy = ref(false)
async function run(action: () => Promise<void>) { busy.value = true; message.value = ''; try { await action(); emit('refresh') } catch (e) { message.value = e instanceof Error ? e.message : 'Не удалось сохранить изменения.' } finally { busy.value = false } }
async function saveCategory(c?: Category) {
  const name = prompt('Название категории', c?.name ?? '')?.trim(); if (!name) return
  const icon = prompt('Иконка (например, 🛒)', c?.icon ?? '📦')?.trim() || '📦'
  // Keep old values for backup compatibility; the interface uses a neutral palette.
  const color = c?.color ?? '#888888'
  let type: TransactionType = c?.type ?? 'expense'
  if (!c) type = confirm('Это категория дохода? Нажмите «Отмена» для расхода.') ? 'income' : 'expense'
  const now = new Date().toISOString()
  await run(() => putCategory(props.db, { id: c?.id ?? crypto.randomUUID(), name, type, icon, color, sortOrder: c?.sortOrder ?? props.data.categories.length, archived: c?.archived ?? false, createdAt: c?.createdAt ?? now, updatedAt: now }))
}
async function saveSubcategory(parent: Category, s?: Subcategory) {
  const name = prompt('Название подкатегории', s?.name ?? '')?.trim(); if (!name) return
  const now = new Date().toISOString()
  await run(() => putSubcategory(props.db, { id: s?.id ?? crypto.randomUUID(), categoryId: parent.id, name, sortOrder: s?.sortOrder ?? props.data.subcategories.filter(x => x.categoryId === parent.id).length, archived: s?.archived ?? false, createdAt: s?.createdAt ?? now, updatedAt: now }))
}
async function toggleCategory(c: Category) { await run(() => putCategory(props.db, { ...c, archived: !c.archived, updatedAt: new Date().toISOString() })) }
async function toggleSubcategory(s: Subcategory) { await run(() => putSubcategory(props.db, { ...s, archived: !s.archived, updatedAt: new Date().toISOString() })) }
async function move(c: Category, direction: number) {
  const siblings = props.data.categories.filter(x => x.type === c.type).sort((a,b) => a.sortOrder-b.sortOrder)
  const index = siblings.findIndex(x => x.id === c.id); const other = siblings[index+direction]; if (!other) return
  const now = new Date().toISOString()
  await run(() => reorderRecords(props.db, 'categories', [{ ...c, sortOrder: other.sortOrder, updatedAt: now }, { ...other, sortOrder: c.sortOrder, updatedAt: now }]))
}
async function moveSubcategory(s: Subcategory, direction: number) {
  const siblings = props.data.subcategories.filter(x => x.categoryId === s.categoryId).sort((a,b) => a.sortOrder-b.sortOrder)
  const index = siblings.findIndex(x => x.id === s.id); const other = siblings[index+direction]; if (!other) return
  const now = new Date().toISOString()
  await run(() => reorderRecords(props.db, 'subcategories', [{ ...s, sortOrder: other.sortOrder, updatedAt: now }, { ...other, sortOrder: s.sortOrder, updatedAt: now }]))
}
async function setTheme(event: Event) {
  const theme = (event.target as HTMLSelectElement).value as 'system' | 'light' | 'dark'
  if (props.data.settings) await run(() => putSettings(props.db, { ...props.data.settings!, theme }))
}
async function backup() {
  if (!props.data.settings) return
  await run(async () => {
    const settings = { ...props.data.settings!, lastBackupAt: new Date().toISOString() }
    const blob = backupFile({ ...props.data, settings })
    download(blob, `Finance_backup_${settings.lastBackupAt.slice(0,10)}.json`)
    await putSettings(props.db, settings)
    message.value = 'Файл резервной копии сформирован. Сохраните его в надёжном месте.'
  })
}
async function chooseFile(event: Event) {
  pending.value = null
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]; if (!file) return
  try { if (file.size > 20 * 1024 * 1024) throw new Error('Файл слишком большой (максимум 20 МБ).'); pending.value = validateBackup(JSON.parse(await file.text())); message.value = '' } catch (e) { message.value = e instanceof Error ? e.message : 'Не удалось прочитать файл.' }
  input.value = ''
}
async function restore() {
  if (!pending.value || !confirm(`Заменить все текущие данные? В копии ${pending.value.transactions.length} операций. Сначала рекомендуется создать резервную копию текущей базы.`)) return
  const value = pending.value
  await run(async () => { await replaceFinanceData(props.db, value); pending.value = null; message.value = 'Данные восстановлены.' })
}
</script>
<template>
  <section class="card"><label>Тема<select :value="data.settings?.theme || 'system'" @change="setTheme"><option value="system">Системная</option><option value="light">Светлая</option><option value="dark">Тёмная</option></select></label></section><ExportView :data="data" /><section class="card"><h2>Резервная копия</h2><p>Последняя копия: {{ data.settings?.lastBackupAt ? new Date(data.settings.lastBackupAt).toLocaleString('ru-RU') : 'ещё не создавалась' }}</p><p v-if="!data.settings?.lastBackupAt || Date.now()-Date.parse(data.settings.lastBackupAt)>7*86400000" class="alert">Создайте резервную копию и сохраните её вне этого устройства.</p><button class="secondary" :disabled="busy" @click="backup">Создать JSON-копию</button><label>Выбрать копию для восстановления<input type="file" accept="application/json,.json" @change="chooseFile"></label><div v-if="pending"><p>Найдено операций: {{ pending.transactions.length }}. Восстановление заменит все текущие данные.</p><button class="primary" :disabled="busy" @click="restore">Восстановить</button></div></section>
  <p v-if="message" class="alert" role="status">{{ message }}</p>
  <section class="card"><h2>Категории</h2><button class="secondary" @click="saveCategory()">Добавить категорию</button><div v-for="c in [...data.categories].sort((a,b)=>a.sortOrder-b.sortOrder)" :key="c.id" class="settings-category"><strong><span class="category-icon">{{ c.icon }}</span> {{ c.name }} · {{ c.type === 'expense' ? 'расход' : 'доход' }} {{ c.archived ? '· архив' : '' }}</strong><div class="actions"><button @click="saveCategory(c)">Изменить</button><button @click="toggleCategory(c)">{{ c.archived ? 'Вернуть' : 'Архив' }}</button><button aria-label="Выше" @click="move(c,-1)">↑</button><button aria-label="Ниже" @click="move(c,1)">↓</button><button @click="saveSubcategory(c)">+ Подкатегория</button></div><div v-for="s in data.subcategories.filter(x=>x.categoryId===c.id).sort((a,b)=>a.sortOrder-b.sortOrder)" :key="s.id" class="subcat">{{ s.name }} {{ s.archived ? '(архив)' : '' }} <button @click="saveSubcategory(c,s)">Изменить</button> <button @click="toggleSubcategory(s)">{{ s.archived ? 'Вернуть' : 'Архив' }}</button> <button aria-label="Подкатегория выше" @click="moveSubcategory(s,-1)">↑</button> <button aria-label="Подкатегория ниже" @click="moveSubcategory(s,1)">↓</button></div></div></section>
</template>
