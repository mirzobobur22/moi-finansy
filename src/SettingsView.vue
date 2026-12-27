<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import ExportView from './ExportView.vue'
import BackupCreator from './BackupCreator.vue'
import { putCategory, putSubcategory, putSettings, replaceFinanceData, reorderRecords, type Category, type Subcategory, type FinanceData, type TransactionType } from './database'
import { backupReminderDue, validateBackup } from './backup'
const props = defineProps<{ db: IDBDatabase; data: FinanceData }>()
const emit = defineEmits<{ refresh: [] }>()
const message = ref('')
// IndexedDB cannot clone Vue's reactive Proxy objects. Keep the validated
// JSON snapshot plain until it has been written in the atomic transaction.
const pending = shallowRef<FinanceData | null>(null)
const busy = ref(false)
async function run(action: () => Promise<void>) { busy.value = true; message.value = ''; try { await action(); emit('refresh') } catch (e) { message.value = e instanceof Error ? e.message : 'Не удалось сохранить изменения.' } finally { busy.value = false } }
const categoryDraft = ref<{ original: Category | null; name: string; icon: string; type: TransactionType } | null>(null)
function editCategory(c?: Category) {
  message.value = ''
  categoryDraft.value = { original: c ?? null, name: c?.name ?? '', icon: c?.icon ?? '📦', type: c?.type ?? 'expense' }
}
async function saveCategory() {
  if (busy.value || !categoryDraft.value) return
  const draft = categoryDraft.value
  const name = draft.name.trim()
  if (!name) { message.value = 'Введите название категории.'; return }
  const original = draft.original
  if (original && draft.type !== original.type && props.data.transactions.some(t => t.categoryId === original.id)) {
    message.value = 'Тип нельзя изменить: в этой категории уже есть операции. Создайте другую категорию.'
    return
  }
  busy.value = true
  message.value = ''
  try {
    const now = new Date().toISOString()
    await putCategory(props.db, { id: original?.id ?? crypto.randomUUID(), name, type: draft.type, icon: draft.icon.trim() || '📦', color: original?.color ?? '#888888', sortOrder: original?.sortOrder ?? props.data.categories.length, archived: original?.archived ?? false, createdAt: original?.createdAt ?? now, updatedAt: now })
    message.value = `Категория «${name}» сохранена: ${draft.type === 'expense' ? 'расход' : 'доход'}.`
    categoryDraft.value = null
    emit('refresh')
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'Не удалось сохранить категорию.'
  } finally { busy.value = false }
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
  <section class="card"><label>Тема<select :value="data.settings?.theme || 'system'" @change="setTheme"><option value="system">Системная</option><option value="light">Светлая</option><option value="dark">Тёмная</option></select></label></section><ExportView :data="data" /><section class="card"><h2>Резервная копия</h2><p>Последнее подтверждённое сохранение: {{ data.settings?.lastBackupAt ? new Date(data.settings.lastBackupAt).toLocaleString('ru-RU') : 'ещё не создавалась' }}</p><p v-if="backupReminderDue(data.settings?.lastBackupAt, Date.now())" class="alert">Создайте резервную копию и сохраните её вне этого устройства.</p><BackupCreator :db="db" :data="data" @refresh="emit('refresh')" /><label>Выбрать копию для восстановления<input type="file" accept="application/json,.json" @change="chooseFile"></label><div v-if="pending"><p>Найдено операций: {{ pending.transactions.length }}. Восстановление заменит все текущие данные.</p><button class="primary" :disabled="busy" @click="restore">Восстановить</button></div></section>
  <p v-if="message" class="alert" role="status">{{ message }}</p>
  <section class="card"><h2>Категории</h2><button class="secondary" @click="editCategory()">Добавить категорию</button><form v-if="categoryDraft" class="category-editor" @submit.prevent="saveCategory"><h3>{{ categoryDraft.original ? 'Изменить категорию' : 'Новая категория' }}</h3><label>Название<input v-model="categoryDraft.name" maxlength="80" required></label><label>Иконка<input v-model="categoryDraft.icon" maxlength="16"></label><label>Тип<select v-model="categoryDraft.type"><option value="expense">Расход</option><option value="income">Доход</option></select></label><p v-if="categoryDraft.original && data.transactions.some(t => t.categoryId === categoryDraft?.original?.id)" class="category-hint">Тип категории с операциями изменить нельзя.</p><p v-if="message" class="alert error" role="alert">{{ message }}</p><button class="primary" :disabled="busy">Сохранить категорию</button><button type="button" class="secondary" @click="categoryDraft = null">Отмена</button></form><div v-for="c in [...data.categories].sort((a,b)=>a.sortOrder-b.sortOrder)" :key="c.id" class="settings-category"><strong><span class="category-icon">{{ c.icon }}</span> {{ c.name }} · {{ c.type === 'expense' ? 'расход' : 'доход' }} {{ c.archived ? '· архив' : '' }}</strong><div class="actions"><button @click="editCategory(c)">Изменить</button><button @click="toggleCategory(c)">{{ c.archived ? 'Вернуть' : 'Архив' }}</button><button aria-label="Выше" @click="move(c,-1)">↑</button><button aria-label="Ниже" @click="move(c,1)">↓</button><button @click="saveSubcategory(c)">+ Подкатегория</button></div><div v-for="s in data.subcategories.filter(x=>x.categoryId===c.id).sort((a,b)=>a.sortOrder-b.sortOrder)" :key="s.id" class="subcat">{{ s.name }} {{ s.archived ? '(архив)' : '' }} <button @click="saveSubcategory(c,s)">Изменить</button> <button @click="toggleSubcategory(s)">{{ s.archived ? 'Вернуть' : 'Архив' }}</button> <button aria-label="Подкатегория выше" @click="moveSubcategory(s,-1)">↑</button> <button aria-label="Подкатегория ниже" @click="moveSubcategory(s,1)">↓</button></div></div></section>
</template>
