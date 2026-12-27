/** Local financial records. Amounts are stored as integer dirams. */
export type TransactionType = 'income' | 'expense'
export interface Transaction {
  id: string
  type: TransactionType
  amountMinor: number
  currency: 'TJS'
  categoryId: string
  subcategoryId: string | null
  note: string
  transactionDate: string
  createdAt: string
  updatedAt: string
}
export interface Category {
  id: string
  name: string
  type: TransactionType
  icon: string
  color: string
  sortOrder: number
  archived: boolean
  createdAt: string
  updatedAt: string
}
export interface Subcategory {
  id: string
  categoryId: string
  name: string
  sortOrder: number
  archived: boolean
  createdAt: string
  updatedAt: string
}
export interface Settings {
  id: 'settings'
  currency: 'TJS'
  language: 'ru'
  theme: 'system' | 'light' | 'dark'
  lastBackupAt: string | null
}

export const DATABASE_NAME = 'moi-finansy'
export const DATABASE_VERSION = 1

/** Never delete the existing database during upgrades; add migrations here. */
export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('transactions')) {
        const store = db.createObjectStore('transactions', { keyPath: 'id' })
        store.createIndex('transactionDate', 'transactionDate')
        store.createIndex('categoryId', 'categoryId')
      }
      if (!db.objectStoreNames.contains('categories')) db.createObjectStore('categories', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('subcategories')) db.createObjectStore('subcategories', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Закройте другие вкладки приложения и повторите попытку.'))
  })
}

export function parseAmountMinor(input: string): number | null {
  const normalized = input.trim().replace(',', '.')
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null
  const [whole, fraction = ''] = normalized.split('.')
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(result) && result > 0 ? result : null
}

export interface FinanceData {
  transactions: Transaction[]
  categories: Category[]
  subcategories: Subcategory[]
  settings: Settings | undefined
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Операция с базой отменена'))
    transaction.onerror = () => reject(transaction.error ?? new Error('Ошибка базы данных'))
  })
}

export async function readFinanceData(db: IDBDatabase): Promise<FinanceData> {
  const tx = db.transaction(['transactions', 'categories', 'subcategories', 'settings'], 'readonly')
  const done = transactionDone(tx)
  const [transactions, categories, subcategories, settings] = await Promise.all([
    requestResult<Transaction[]>(tx.objectStore('transactions').getAll()),
    requestResult<Category[]>(tx.objectStore('categories').getAll()),
    requestResult<Subcategory[]>(tx.objectStore('subcategories').getAll()),
    requestResult<Settings | undefined>(tx.objectStore('settings').get('settings')),
  ])
  await done
  return { transactions, categories, subcategories, settings }
}

export async function putTransaction(db: IDBDatabase, value: Transaction): Promise<void> {
  if (!Number.isSafeInteger(value.amountMinor) || value.amountMinor <= 0)
    throw new Error('Сумма должна быть положительным целым числом дирамов')
  const tx = db.transaction(['transactions', 'categories'], 'readwrite')
  const done = transactionDone(tx)
  const store = tx.objectStore('transactions')
  const categoryRequest = tx.objectStore('categories').get(value.categoryId)
  let invalidCategory = false
  categoryRequest.onsuccess = () => {
    const category = categoryRequest.result as Category | undefined
    if (!category || category.type !== value.type) { invalidCategory = true; tx.abort() }
  }
  const request = store.getAll()
  let overflow = false
  request.onsuccess = () => {
    let sum = value.amountMinor
    for (const existing of request.result as Transaction[]) {
      if (existing.id !== value.id && existing.type === value.type) {
        sum += existing.amountMinor
        if (!Number.isSafeInteger(sum)) { overflow = true; tx.abort(); return }
      }
    }
    store.put(value)
  }
  try { await done } catch (error) {
    if (invalidCategory) throw new Error('Категория недоступна для выбранного типа операции.')
    if (overflow) throw new Error('Общая сумма операций превышает допустимый предел точности.')
    throw error
  }
}

export async function deleteTransaction(db: IDBDatabase, id: string): Promise<void> {
  const tx = db.transaction('transactions', 'readwrite')
  const done = transactionDone(tx)
  tx.objectStore('transactions').delete(id)
  await done
}

export async function initializeDefaults(db: IDBDatabase): Promise<void> {
  const tx = db.transaction(['categories', 'subcategories', 'settings'], 'readwrite')
  const done = transactionDone(tx)
  const categories = tx.objectStore('categories')
  const settings = tx.objectStore('settings')
  const check = settings.get('settings')
  check.onsuccess = () => {
    if (check.result) return
    const now = new Date().toISOString()
    const defaults: Array<[string, TransactionType, string, string, string[]]> = [
      ['Продукты', 'expense', '🛒', '#888888', ['Супермаркет', 'Рынок', 'Напитки']],
      ['Автомобиль', 'expense', '🚘', '#888888', ['Топливо', 'Зарядка', 'Ремонт', 'Обслуживание']],
      ['Дом', 'expense', '🏠', '#888888', ['Электричество', 'Интернет', 'Коммунальные услуги', 'Ремонт']],
      ['Личные расходы', 'expense', '✨', '#888888', ['Одежда', 'Кафе и рестораны', 'Развлечения', 'Здоровье']],
      ['Прочее', 'expense', '📦', '#888888', []],
      ['Зарплата', 'income', '💼', '#888888', []],
      ['Бизнес', 'income', '📈', '#888888', []],
      ['Дополнительный доход', 'income', '💰', '#888888', []],
      ['Подарки', 'income', '🎁', '#888888', []],
      ['Прочее', 'income', '📦', '#888888', []],
    ]
    defaults.forEach(([name, type, icon, color, children], sortOrder) => {
      const id = crypto.randomUUID()
      categories.add({ id, name, type, icon, color, sortOrder, archived: false, createdAt: now, updatedAt: now } satisfies Category)
      children.forEach((child, index) => tx.objectStore('subcategories').add({ id: crypto.randomUUID(), categoryId: id, name: child, sortOrder: index, archived: false, createdAt: now, updatedAt: now } satisfies Subcategory))
    })
    settings.add({ id: 'settings', currency: 'TJS', language: 'ru', theme: 'system', lastBackupAt: null } satisfies Settings)
  }
  await done
}

export async function putCategory(db: IDBDatabase, value: Category): Promise<void> {
  // Type changes must not make existing operations refer to the wrong type.
  // Check and write in one transaction so another tab cannot insert an
  // operation between the check and the category update.
  const tx = db.transaction(['categories', 'transactions'], 'readwrite')
  const done = transactionDone(tx)
  const categories = tx.objectStore('categories')
  const lookup = categories.get(value.id)
  let hasOperations = false
  lookup.onsuccess = () => {
    const previous = lookup.result as Category | undefined
    if (!previous || previous.type === value.type) { categories.put(value); return }
    const count = tx.objectStore('transactions').index('categoryId').count(value.id)
    count.onsuccess = () => {
      if (count.result > 0) { hasOperations = true; tx.abort(); return }
      categories.put(value)
    }
  }
  try { await done } catch (error) {
    if (hasOperations) throw new Error('Тип нельзя изменить: в категории уже есть операции.')
    throw error
  }
}

export async function putSubcategory(db: IDBDatabase, value: Subcategory): Promise<void> {
  const tx = db.transaction('subcategories', 'readwrite')
  const done = transactionDone(tx)
  tx.objectStore('subcategories').put(value)
  await done
}

export async function putSettings(db: IDBDatabase, value: Settings): Promise<void> {
  const tx = db.transaction('settings', 'readwrite')
  const done = transactionDone(tx)
  tx.objectStore('settings').put(value)
  await done
}

/** All stores are replaced in one transaction; any failure aborts every change. */
export async function replaceFinanceData(db: IDBDatabase, data: FinanceData): Promise<void> {
  const tx = db.transaction(['transactions', 'categories', 'subcategories', 'settings'], 'readwrite')
  const done = transactionDone(tx)
  try {
    for (const name of ['transactions', 'categories', 'subcategories', 'settings']) tx.objectStore(name).clear()
    for (const value of data.transactions) tx.objectStore('transactions').add(value)
    for (const value of data.categories) tx.objectStore('categories').add(value)
    for (const value of data.subcategories) tx.objectStore('subcategories').add(value)
    if (data.settings) tx.objectStore('settings').add(data.settings)
  } catch (error) {
    tx.abort()
    await done.catch(() => undefined)
    throw error
  }
  await done
}

export async function reorderRecords(db: IDBDatabase, storeName: 'categories' | 'subcategories', records: (Category | Subcategory)[]): Promise<void> {
  const tx = db.transaction(storeName, 'readwrite')
  const done = transactionDone(tx)
  for (const record of records) tx.objectStore(storeName).put(record)
  await done
}
