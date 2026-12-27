<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FinanceData, Transaction, TransactionType } from './database'
import { totalMinor, previousMonthRange, trendByPeriod, filterPeriod } from './calculations'
const shades = ['var(--chart-blue)','var(--chart-red)','var(--chart-green)']
const shade = (index: number) => shades[index % shades.length]
const props = defineProps<{ data: FinanceData }>()
const period = ref('month')
const start = ref('')
const end = ref('')
const selected = ref('')
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const range = computed(() => {
  const today = new Date(); today.setHours(0,0,0,0)
  const a = new Date(today), b = new Date(today)
  if (period.value === 'week') a.setDate(a.getDate() - ((a.getDay()+6)%7))
  if (period.value === 'month') a.setDate(1)
  if (period.value === 'year') { a.setMonth(0,1) }
  return period.value === 'custom' ? [start.value, end.value] : [localDay(a), localDay(b)]
})
const day = (t: Transaction) => localDay(new Date(t.transactionDate))
const items = computed(() => props.data.transactions.filter(t => (!range.value[0] || day(t)>=range.value[0]) && (!range.value[1] || day(t)<=range.value[1])))
const total = (type: TransactionType, list=items.value) => totalMinor(list, type)
const income = computed(()=>total('income'))
const expense = computed(()=>total('expense'))
const money = (n:number) => (n/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})
const byCategory = computed(()=>props.data.categories.map(c=>({...c,total:items.value.filter(t=>t.type==='expense'&&t.categoryId===c.id).reduce((a,t)=>a+t.amountMinor,0)})).filter(c=>c.total>0).sort((a,b)=>b.total-a.total))
const bySubcategory = computed(()=>props.data.subcategories.filter(s=>s.categoryId===selected.value).map(s=>({...s,total:items.value.filter(t=>t.type==='expense'&&t.subcategoryId===s.id).reduce((a,t)=>a+t.amountMinor,0)})).filter(s=>s.total>0))
const withoutSubcategory = computed(()=>totalMinor(items.value.filter(t=>t.categoryId===selected.value && t.subcategoryId===null),'expense'))
const days = computed(()=>{ if (!range.value[0] || !range.value[1]) return 0; const [y,m,d]=range.value[0].split('-').map(Number); const [ey,em,ed]=range.value[1].split('-').map(Number); return Math.max(0,Math.round((Date.UTC(ey,em-1,ed)-Date.UTC(y,m-1,d))/86400000)+1) })
const biggest = computed(()=>items.value.filter(t=>t.type==='expense').sort((a,b)=>b.amountMinor-a.amountMinor)[0])
const trend = computed(()=>trendByPeriod(items.value, days.value>62))
const trendMax = computed(() => Math.max(1, ...trend.value.flatMap(([, v]) => [v.income, v.expense])))
const comparison = computed(()=>{const now=new Date(), [start,end]=previousMonthRange(now); const comparableDays=Number(end.slice(-2)); const currentEnd=localDay(new Date(now.getFullYear(),now.getMonth(),comparableDays)); const current=filterPeriod(props.data.transactions,localDay(new Date(now.getFullYear(),now.getMonth(),1)),currentEnd); const previous=filterPeriod(props.data.transactions,start,end); return { currentIncome:total('income',current), currentExpense:total('expense',current), previousIncome:total('income',previous), previousExpense:total('expense',previous), end, currentEnd }})
</script>
<template>
  <section class="card filters"><label>Период<select v-model="period"><option value="today">Сегодня</option><option value="week">Неделя</option><option value="month">Месяц</option><option value="year">Год</option><option value="custom">Произвольный период</option></select></label><div v-if="period==='custom'" class="two date-range"><label>С<input v-model="start" type="date"></label><label>По<input v-model="end" type="date"></label></div><p v-if="range[0] && range[1] && range[0]>range[1]" class="alert">Начало периода позже конца.</p></section>
  <section class="card"><h2>Итоги</h2><p>Доходы: <strong class="income">+{{ money(income) }} сомони</strong></p><p>Расходы: <strong class="expense">−{{ money(expense) }} сомони</strong></p><p>Разница: <strong :class="income-expense < 0 ? 'expense' : 'income'">{{ income-expense > 0 ? '+' : '' }}{{ money(income-expense) }} сомони</strong></p><p>Средние расходы в день: <strong class="expense">−{{ money(days ? expense/days : 0) }} сомони</strong></p><p>Операций: {{ items.length }}</p><p>Самая затратная категория: {{ byCategory[0]?.name ?? '—' }}</p><p>Самый крупный расход: <strong v-if="biggest" class="expense">−{{ money(biggest.amountMinor) }} сомони</strong><span v-else>—</span></p></section>
  <section class="card"><h2>Расходы по категориям</h2><p v-if="!byCategory.length">Нет расходов за период.</p><div v-if="byCategory.length" class="pie" :style="{background: `conic-gradient(${byCategory.map((c,i)=>`${shade(i)} ${byCategory.slice(0,i).reduce((n,x)=>n+x.total,0)/expense*100}% ${byCategory.slice(0,i+1).reduce((n,x)=>n+x.total,0)/expense*100}%`).join(',')})`}" aria-label="Диаграмма расходов по категориям"></div><button v-for="(c,i) in byCategory" :key="c.id" class="category-row" @click="selected = selected === c.id ? '' : c.id"><span><i class="category-swatch" :style="{background: shade(i)}" /><span class="category-icon">{{ c.icon }}</span> {{ c.name }}</span><span class="grow"></span><b><span class="expense">−{{ money(c.total) }}</span> · {{ (c.total/expense*100).toFixed(1) }}%</b></button><div v-if="selected"><p>Подкатегории:</p><p v-for="s in bySubcategory" :key="s.id">{{ s.name }}: <strong class="expense">−{{ money(s.total) }}</strong></p><p v-if="withoutSubcategory">Без подкатегории: <strong class="expense">−{{ money(withoutSubcategory) }}</strong></p><p v-if="!bySubcategory.length && !withoutSubcategory">Нет расходов за период.</p></div></section>
  <section class="card"><h2>Динамика по {{ days>62 ? 'месяцам' : 'дням' }}</h2><p v-if="!trend.length">Нет операций за период.</p><div v-for="[label,values] in trend" :key="label" class="trend"><b>{{ label }}</b><span class="bar"><i :style="{width: `${values.expense/trendMax*100}%`, background: 'var(--chart-red)'}" /></span><span class="bar"><i :style="{width: `${values.income/trendMax*100}%`, background: 'var(--chart-green)'}" /></span><span>Доход <strong class="income">+{{ money(values.income) }}</strong></span><span>Расход <strong class="expense">−{{ money(values.expense) }}</strong></span></div></section>
  <section class="card"><h2>Сравнение месяцев</h2><p>Текущий месяц по {{ comparison.currentEnd }}: доход <strong class="income">+{{ money(comparison.currentIncome) }}</strong>, расход <strong class="expense">−{{ money(comparison.currentExpense) }}</strong></p><p>Предыдущий месяц по {{ comparison.end }}: доход <strong class="income">+{{ money(comparison.previousIncome) }}</strong>, расход <strong class="expense">−{{ money(comparison.previousExpense) }}</strong></p></section>
</template>
