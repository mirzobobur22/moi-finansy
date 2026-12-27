import type { Category, Subcategory, Transaction, TransactionType } from './database'

export function expenseBreakdown(items: Transaction[], categories: Category[], subcategories: Subcategory[]) {
  return categories.filter(c => c.type === 'expense').map(category => {
    const categoryItems = items.filter(t => t.type === 'expense' && t.categoryId === category.id)
    const groups = new Map<string | null, number>()
    for (const item of categoryItems) groups.set(item.subcategoryId, (groups.get(item.subcategoryId) ?? 0) + item.amountMinor)
    const children = [...groups].map(([id, total]) => ({ id, total, name: id === null ? 'Без подкатегории' : (subcategories.find(s => s.id === id)?.name ?? 'Подкатегория') }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ru'))
    return { ...category, total: totalMinor(categoryItems, 'expense'), children }
  }).filter(c => c.total > 0).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ru'))
}
export function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
}
export function filterPeriod(items: Transaction[], from: string, to: string): Transaction[] {
  return items.filter(t => { const day=localDay(new Date(t.transactionDate)); return (!from || day>=from) && (!to || day<=to) })
}
export function totalMinor(items: Transaction[], type: TransactionType): number {
  let sum=0
  for (const t of items) if (t.type===type) { sum += t.amountMinor; if (!Number.isSafeInteger(sum)) throw new Error('Сумма операций превышает допустимый предел точности.') }
  return sum
}
export function previousMonthRange(now: Date): [string,string] {
  const start=new Date(now.getFullYear(),now.getMonth()-1,1)
  const end=new Date(now.getFullYear(),now.getMonth()-1,Math.min(now.getDate(),new Date(now.getFullYear(),now.getMonth(),0).getDate()))
  return [localDay(start),localDay(end)]
}

export function trendByPeriod(items: Transaction[], monthly: boolean): Array<[string, {income: number; expense: number}]> {
  const values = new Map<string, {income: number; expense: number}>()
  for (const item of items) {
    const date = localDay(new Date(item.transactionDate))
    const key = monthly ? date.slice(0, 7) : date
    const bucket = values.get(key) ?? {income: 0, expense: 0}
    bucket[item.type] += item.amountMinor
    if (!Number.isSafeInteger(bucket[item.type])) throw new Error('Сумма операций превышает допустимый предел точности.')
    values.set(key, bucket)
  }
  return [...values.entries()].sort((a, b) => a[0].localeCompare(b[0]))
}
