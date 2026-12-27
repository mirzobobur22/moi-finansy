import { DATABASE_VERSION, type Category, type FinanceData, type Settings, type Subcategory, type Transaction } from './database'
import { totalMinor } from './calculations'

type RecordValue = Record<string, unknown>
const object = (v: unknown): v is RecordValue => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const time = (v: unknown) => text(v) && !Number.isNaN(Date.parse(v))
const order = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0
const kind = (v: unknown) => v === 'income' || v === 'expense'
const stamped = (v: RecordValue) => text(v.id) && time(v.createdAt) && time(v.updatedAt)

export function validateBackup(value: unknown): FinanceData {
  if (!object(value) || value.format !== 'moi-finansy-backup' || value.databaseVersion !== DATABASE_VERSION || !object(value.data)) throw new Error('Неподдерживаемый формат или версия резервной копии.')
  const d = value.data
  if (!Array.isArray(d.transactions) || !Array.isArray(d.categories) || !Array.isArray(d.subcategories) || !object(d.settings)) throw new Error('В файле отсутствуют необходимые данные.')
  const categories = d.categories as unknown[]
  const subcategories = d.subcategories as unknown[]
  const ids = (items: unknown[]) => new Set(items.map(i => object(i) ? i.id : null)).size === items.length
  if (!ids(d.transactions) || !ids(d.categories) || !ids(d.subcategories)) throw new Error('В файле повторяются идентификаторы.')
  if (!d.categories.every((v: unknown) => object(v) && stamped(v) && text(v.name) && kind(v.type) && text(v.icon) && text(v.color) && order(v.sortOrder) && typeof v.archived === 'boolean')) throw new Error('Некорректные категории.')
  if (!d.subcategories.every((v: unknown) => object(v) && stamped(v) && text(v.categoryId) && text(v.name) && order(v.sortOrder) && typeof v.archived === 'boolean' && categories.some((c: unknown) => object(c) && c.id === v.categoryId))) throw new Error('Некорректные подкатегории.')
  if (!d.transactions.every((v: unknown) => object(v) && stamped(v) && kind(v.type) && Number.isSafeInteger(v.amountMinor) && (v.amountMinor as number) > 0 && v.currency === 'TJS' && typeof v.note === 'string' && time(v.transactionDate) && categories.some((c: unknown) => object(c) && c.id === v.categoryId && c.type === v.type) && (v.subcategoryId === null || subcategories.some((s: unknown) => object(s) && s.id === v.subcategoryId && s.categoryId === v.categoryId)))) throw new Error('Некорректные операции или ссылки на категории.')
  totalMinor(d.transactions as Transaction[], 'income')
  totalMinor(d.transactions as Transaction[], 'expense')
  const s = d.settings
  if (s.id !== 'settings' || s.currency !== 'TJS' || s.language !== 'ru' || !['system', 'light', 'dark'].includes(String(s.theme)) || !(s.lastBackupAt === null || time(s.lastBackupAt))) throw new Error('Некорректные настройки.')
  return { transactions: d.transactions as Transaction[], categories: d.categories as Category[], subcategories: d.subcategories as Subcategory[], settings: s as unknown as Settings }
}

export function backupFile(data: FinanceData): Blob {
  return new Blob([JSON.stringify({ format: 'moi-finansy-backup', databaseVersion: DATABASE_VERSION, exportedAt: new Date().toISOString(), data }, null, 2)], { type: 'application/json' })
}

export function backupReminderDue(lastBackupAt: string | null | undefined, now: number): boolean {
  if (!lastBackupAt) return true
  const last = Date.parse(lastBackupAt)
  return !Number.isFinite(last) || last > now || now - last >= 30 * 24 * 60 * 60 * 1000
}

export function backupFilename(date: Date): string {
  return `Finance_backup_${date.toISOString().replace(/[:.]/g, '-')}.json`
}
export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a'); link.href = url; link.download = name; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
