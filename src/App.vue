<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import SettingsView from './SettingsView.vue'
import AnalyticsView from './AnalyticsView.vue'
import BackupCreator from './BackupCreator.vue'
import { backupReminderDue } from './backup'
import { totalMinor, expenseBreakdown } from './calculations'
import { nextQuoteIndex, quoteForDate, quotes, QUOTE_INTERVAL_MS } from './quotes'
import { openDatabase, initializeDefaults, readFinanceData, putTransaction, deleteTransaction, parseAmountMinor, type FinanceData, type Transaction, type TransactionType } from './database'

const data = ref<FinanceData>({ transactions: [], categories: [], subcategories: [], settings: undefined })
const db = ref<IDBDatabase>()
watch(() => data.value.settings?.theme, theme => { document.documentElement.dataset.theme = theme || 'system' }, { immediate: true })
const screen = ref<'home' | 'history' | 'add' | 'analytics' | 'settings'>('home')
const month = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
const type = ref<TransactionType>('expense')
const amount = ref('')
const categoryId = ref('')
const subcategoryId = ref('')
const note = ref('')
const date = ref(localDateTime())
const editing = ref<Transaction | null>(null)
const busy = ref(false)
const updateReady = ref(false)
window.addEventListener('finance-update-ready', () => { updateReady.value = true })
async function applyUpdate() {
  if (screen.value === 'add' || busy.value) return
  try {
    const registration = await navigator.serviceWorker.getRegistration()
    if (!registration?.waiting) { updateReady.value = false; return }
    // Register before activating: a fast controllerchange must not be missed.
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    registration.waiting.postMessage('SKIP_WAITING')
  } catch {
    error.value = 'Не удалось запустить обновление. Подключитесь к интернету и попробуйте ещё раз.'
  }
}
const error = ref('')
const notice = ref('')
const query = ref('')
const filterType = ref('all')
const filterCategory = ref('')
const filterSubcategory = ref('')
watch(filterCategory, () => { filterSubcategory.value = '' }, { flush: 'sync' })
const from = ref('')
const to = ref('')
function localDateTime(value = new Date()) { const d = new Date(value.getTime() - value.getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16) }
const availableCategories = computed(() => data.value.categories.filter(c => (!c.archived || c.id === editing.value?.categoryId) && c.type === type.value).sort((a,b) => a.sortOrder-b.sortOrder))
const availableSubcategories = computed(() => data.value.subcategories.filter(s => s.categoryId === categoryId.value && (!s.archived || s.id === editing.value?.subcategoryId)).sort((a,b) => a.sortOrder-b.sortOrder))
watch(type, () => { categoryId.value = ''; subcategoryId.value = '' })
watch(categoryId, () => { subcategoryId.value = '' })
const sorted = computed(() => [...data.value.transactions].sort((a,b) => b.transactionDate.localeCompare(a.transactionDate)))
const monthly = computed(() => sorted.value.filter(t => { const d = new Date(t.transactionDate); return d.getFullYear() === month.value.getFullYear() && d.getMonth() === month.value.getMonth() }))
const sum = (items: Transaction[], kind: TransactionType) => totalMinor(items, kind)
const expense = computed(() => sum(monthly.value, 'expense'))
const monthLabel = computed(() => new Intl.DateTimeFormat('ru-RU', { month:'long', year:'numeric' }).format(month.value))
const money = (n: number) => (n / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const category = (id: string) => data.value.categories.find(c => c.id === id)
const subcategory = (id: string | null) => data.value.subcategories.find(s => s.id === id)
const filtered = computed(() => sorted.value.filter(t => {
  const text = `${category(t.categoryId)?.name ?? ''} ${subcategory(t.subcategoryId)?.name ?? ''} ${t.note}`.toLocaleLowerCase('ru')
  return text.includes(query.value.toLocaleLowerCase('ru')) && (filterType.value === 'all' || t.type === filterType.value) && (!filterCategory.value || t.categoryId === filterCategory.value) && (!filterSubcategory.value || (filterSubcategory.value === '__none__' ? t.subcategoryId === null : t.subcategoryId === filterSubcategory.value)) && (!from.value || localDateTime(new Date(t.transactionDate)).slice(0,10) >= from.value) && (!to.value || localDateTime(new Date(t.transactionDate)).slice(0,10) <= to.value)
}))
const expenseCategories = computed(() => expenseBreakdown(monthly.value, data.value.categories, data.value.subcategories))
const collapsed = ref<string[]>([])
function toggleCategory(id: string) { collapsed.value = collapsed.value.includes(id) ? collapsed.value.filter(x => x !== id) : [...collapsed.value, id] }
const quoteIndex = ref(quotes.indexOf(quoteForDate(new Date())))
const dailyQuote = computed(() => quotes[quoteIndex.value])
const reminderNow = ref(Date.now())
const backupDue = computed(() => backupReminderDue(data.value.settings?.lastBackupAt, reminderNow.value))
const quoteClock = setInterval(() => { quoteIndex.value = nextQuoteIndex(quoteIndex.value); reminderNow.value = Date.now() }, QUOTE_INTERVAL_MS)
onUnmounted(() => clearInterval(quoteClock))

async function refresh() { if (db.value) data.value = await readFinanceData(db.value) }
function resetForm() { editing.value = null; type.value = 'expense'; amount.value = ''; categoryId.value = ''; subcategoryId.value = ''; note.value = ''; date.value = localDateTime(); error.value = '' }
function newOperation() { resetForm(); screen.value = 'add' }
async function editOperation(t: Transaction) { resetForm(); type.value = t.type; await Promise.resolve(); categoryId.value = t.categoryId; await Promise.resolve(); subcategoryId.value = t.subcategoryId ?? ''; amount.value = (t.amountMinor / 100).toFixed(2); note.value = t.note; date.value = localDateTime(new Date(t.transactionDate)); editing.value = t; screen.value = 'add' }
async function save() {
  if (busy.value || !db.value) return
  const minor = parseAmountMinor(amount.value)
  if (!minor || !categoryId.value || !date.value || Number.isNaN(new Date(date.value).getTime())) { error.value = 'Укажите корректную сумму, категорию и дату.'; return }
  busy.value = true; error.value = ''
  try {
    const now = new Date().toISOString()
    await putTransaction(db.value, { id: editing.value?.id ?? crypto.randomUUID(), type: type.value, amountMinor: minor, currency: 'TJS', categoryId: categoryId.value, subcategoryId: subcategoryId.value || null, note: note.value.trim(), transactionDate: new Date(date.value).toISOString(), createdAt: editing.value?.createdAt ?? now, updatedAt: now })
    await refresh(); resetForm(); screen.value = 'home'; notice.value = 'Операция сохранена'; setTimeout(() => notice.value = '', 3000)
  } catch (e) { error.value = e instanceof Error ? e.message : 'Не удалось сохранить операцию. Проверьте доступность хранилища.' } finally { busy.value = false }
}
async function remove(t: Transaction) { if (!db.value || !confirm('Удалить операцию? Это действие нельзя отменить.')) return; try { await deleteTransaction(db.value, t.id); await refresh() } catch { error.value = 'Не удалось удалить операцию.' } }
function shiftMonth(n: number) { month.value = new Date(month.value.getFullYear(), month.value.getMonth()+n, 1) }
function showCategory(id: string, subId?: string | null) { query.value = ''; filterType.value = 'expense'; filterCategory.value = id; filterSubcategory.value = subId === undefined ? '' : (subId ?? '__none__'); from.value = localDateTime(month.value).slice(0,10); to.value = localDateTime(new Date(month.value.getFullYear(), month.value.getMonth()+1, 0)).slice(0,10); screen.value = 'history' }
onMounted(async () => { try { db.value = await openDatabase(); await initializeDefaults(db.value); await refresh(); if (navigator.storage?.persist) void navigator.storage.persist() } catch { error.value = 'Не удалось открыть локальную базу. Проверьте настройки браузера.' } })
</script>
<template>
  <main class="app">
    <header><div><span class="eyebrow">ЛИЧНЫЙ УЧЁТ</span><h1>{{ screen === 'home' ? 'Мои финансы' : screen === 'history' ? 'История' : screen === 'add' ? (editing ? 'Изменить операцию' : 'Новая операция') : screen === 'analytics' ? 'Аналитика' : 'Настройки' }}</h1></div></header>
    <p v-if="updateReady" class="alert">Доступна новая версия. <button :disabled="screen === 'add' || busy" @click="applyUpdate">Обновить</button></p><p v-if="error && screen !== 'add'" class="alert error">{{ error }}</p><p v-if="notice" class="toast" role="status">{{ notice }}</p>
    <template v-if="screen === 'home'">
      <section v-if="db && data.settings && backupDue" class="card backup-reminder"><h2>Время сохранить копию</h2><p>Сохраняйте копию примерно раз в месяц в «Файлы» или в облако.</p><BackupCreator :db="db" :data="data" label="Сохранить резервную копию" @refresh="refresh" /></section>
      <div class="month"><button aria-label="Предыдущий месяц" @click="shiftMonth(-1)">‹</button><strong>{{ monthLabel }}</strong><button aria-label="Следующий месяц" @click="shiftMonth(1)">›</button></div>
      <section class="month-total"><span>Расходы за месяц</span><strong>{{ money(expense) }} <small>сомони</small></strong></section>
      <div class="section-title"><h2>Структура расходов</h2></div>
      <section class="card breakdown"><p v-if="!expenseCategories.length" class="empty">Пока нет расходов за этот месяц</p>
        <div v-for="c in expenseCategories" :key="c.id" class="breakdown-category">
          <div class="breakdown-head"><button class="breakdown-main" @click="showCategory(c.id)"><span class="icon">{{ c.icon }}</span><span class="grow"><b>{{ c.name }}</b><small>{{ (c.total / expense * 100).toFixed(1) }}% расходов</small></span><strong class="expense">−{{ money(c.total) }}</strong></button><button class="collapse" :aria-label="collapsed.includes(c.id) ? 'Развернуть ' + c.name : 'Свернуть ' + c.name" :aria-expanded="!collapsed.includes(c.id)" @click="toggleCategory(c.id)">{{ collapsed.includes(c.id) ? '⌄' : '⌃' }}</button></div>
          <div v-if="!collapsed.includes(c.id)" class="breakdown-children"><button v-for="child in c.children" :key="child.id ?? '__none__'" class="breakdown-child" @click="showCategory(c.id, child.id)"><span>{{ child.name }}</span><strong class="expense">−{{ money(child.total) }}</strong></button></div>
        </div>
      </section>
      <button class="primary" @click="newOperation">＋ Добавить операцию</button>
      <aside class="daily-quote"><p>{{ dailyQuote.text }}</p><small>{{ dailyQuote.author }} · пересказ</small></aside>
    </template>
    <template v-else-if="screen === 'add'"><form class="form card" @submit.prevent="save"><div class="toggle"><button type="button" :class="{active:type==='expense'}" @click="type='expense'">Расход</button><button type="button" :class="{active:type==='income'}" @click="type='income'">Доход</button></div><label>Сумма, сомони<input v-model="amount" inputmode="decimal" placeholder="0,00" required></label><fieldset class="category-picker"><legend>Категория</legend><div class="category-list" role="radiogroup" aria-label="Категория"><button v-for="c in availableCategories" :key="c.id" type="button" role="radio" :aria-checked="categoryId === c.id" :class="{selected: categoryId === c.id}" @click="categoryId = c.id"><span class="category-choice-icon">{{ c.icon }}</span><span>{{ c.name }}</span></button><p v-if="!availableCategories.length" class="empty">Нет доступных категорий. Добавьте их в настройках.</p></div></fieldset><label v-if="availableSubcategories.length">Подкатегория <small>необязательно</small><select v-model="subcategoryId"><option value="">Без подкатегории</option><option v-for="s in availableSubcategories" :key="s.id" :value="s.id">{{ s.name }}</option></select></label><label>Дата и время<input v-model="date" type="datetime-local" required></label><label>Комментарий <small>необязательно</small><input v-model="note" maxlength="500" placeholder="Добавить заметку"></label><p v-if="error" class="alert error">{{ error }}</p><button class="primary" :disabled="busy">{{ busy ? 'Сохранение…' : 'Сохранить' }}</button><button type="button" class="secondary" @click="screen='home'">Отмена</button></form></template>
    <template v-else-if="screen === 'history'"><section class="card filters"><input v-model="query" placeholder="Поиск по операциям"><div class="two"><select v-model="filterType"><option value="all">Все типы</option><option value="expense">Расходы</option><option value="income">Доходы</option></select><select v-model="filterCategory"><option value="">Все категории</option><option v-for="c in data.categories" :key="c.id" :value="c.id">{{ c.name }} ({{ c.type === 'income' ? 'доход' : 'расход' }})</option></select></div><select v-if="filterCategory" v-model="filterSubcategory"><option value="">Все подкатегории</option><option value="__none__">Без подкатегории</option><option v-for="s in data.subcategories.filter(s=>s.categoryId===filterCategory)" :key="s.id" :value="s.id">{{ s.name }}</option></select><div class="two date-range"><label>С<input v-model="from" type="date"></label><label>По<input v-model="to" type="date"></label></div></section><section class="card"><p v-if="!filtered.length" class="empty">Операции не найдены</p><div v-for="(t, index) in filtered" :key="t.id" class="history-item"><h3 v-if="index === 0 || localDateTime(new Date(filtered[index-1].transactionDate)).slice(0,10) !== localDateTime(new Date(t.transactionDate)).slice(0,10)">{{ new Date(t.transactionDate).toLocaleDateString('ru-RU', {day:'numeric',month:'long',year:'numeric'}) }}</h3><div class="operation" @click="editOperation(t)"><span class="icon">{{ category(t.categoryId)?.icon ?? '📦' }}</span><span class="grow"><b>{{ category(t.categoryId)?.name ?? 'Категория' }}</b><small>{{ new Date(t.transactionDate).toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'}) }}<template v-if="subcategory(t.subcategoryId)"> · {{ subcategory(t.subcategoryId)?.name }}</template><template v-if="t.note"> · {{ t.note }}</template></small></span><strong :class="t.type">{{ t.type === 'income' ? '+' : '−' }}{{ money(t.amountMinor) }}</strong></div><button class="delete" @click="remove(t)">Удалить</button></div></section></template>
    <AnalyticsView v-else-if="screen === 'analytics'" :data="data" /><SettingsView v-else-if="screen === 'settings' && db" :db="db" :data="data" @refresh="refresh" /><section v-else class="card empty">Раздел аналитики находится в разработке.</section>
    <nav aria-label="Основная навигация"><button :class="{ active: screen === 'home' }" :aria-current="screen === 'home' ? 'page' : undefined" @click="screen='home'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 4l9 7M5 10v10h14V10M9 20v-6h6v6"/></svg><small>Главная</small></button><button :class="{ active: screen === 'history' }" :aria-current="screen === 'history' ? 'page' : undefined" @click="screen='history'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><small>История</small></button><button class="add" aria-label="Добавить операцию" @click="newOperation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button><button :class="{ active: screen === 'analytics' }" :aria-current="screen === 'analytics' ? 'page' : undefined" @click="screen='analytics'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V12h4v8M10 20V5h4v15M16 20V9h4v11"/></svg><small>Аналитика</small></button><button :class="{ active: screen === 'settings' }" :aria-current="screen === 'settings' ? 'page' : undefined" @click="screen='settings'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16M8 5v4M16 10v4M9 15v4"/></svg><small>Настройки</small></button></nav>
  </main>
</template>
