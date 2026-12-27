// Optional integration test; uses an isolated browser and synthetic data only.
// npm install --prefix /tmp/finance-playwright playwright-core
// NODE_PATH=/tmp/finance-playwright/node_modules node tests/browser-restore.cjs
// CHROME_PATH can point to a different local Chrome/Chromium executable.
const { chromium } = require('playwright-core')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')

const root = path.resolve(__dirname, '../dist')
const server = http.createServer((request, response) => {
  let name = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname).replace(/^\/finance\//, '')
  if (!name) name = 'index.html'
  const file = path.join(root, name)
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { response.writeHead(404); response.end(); return }
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', name.endsWith('.js') ? 'application/javascript' : name.endsWith('.css') ? 'text/css' : name.endsWith('.html') ? 'text/html' : name.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream')
  fs.createReadStream(file).pipe(response)
})

async function addExpense(page, amount) {
  await page.getByRole('button', { name: 'Добавить операцию' }).first().click()
  await page.getByLabel('Сумма, сомони').fill(amount)
  await page.getByRole('radio', { name: /Продукты/ }).click()
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
}

;(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  let browser
  try {
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
    const context = await browser.newContext({ acceptDownloads: true })
    const page = await context.newPage()
    page.on('dialog', dialog => dialog.accept())
    page.on('pageerror', error => console.error('PAGE ERROR:', error.message))
    await page.goto(`http://127.0.0.1:${server.address().port}/finance/`)
    await page.getByRole('heading', { name: 'Мои финансы' }).waitFor()
    const reminder = page.getByRole('heading', { name: 'Время сохранить копию' })
    await reminder.waitFor()
    const [reminderDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Сохранить резервную копию' }).click(),
    ])
    // Starting a download must not count as confirmed saving.
    assert.equal(await reminder.isVisible(), true)
    const reminderFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'finance-reminder-')), 'backup.json')
    await reminderDownload.saveAs(reminderFile)
    await page.getByRole('button', { name: 'Я сохранил копию' }).click()
    await reminder.waitFor({ state: 'hidden' })
    await page.reload()
    await page.getByRole('heading', { name: 'Мои финансы' }).waitFor()
    assert.equal(await reminder.count(), 0)
    await addExpense(page, '12,34')
    await page.getByText('12,34', { exact: false }).first().waitFor()
    await page.getByRole('button', { name: 'Настройки' }).click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Создать JSON-копию' }).click()])
    const backup = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'finance-restore-')), 'backup.json')
    await download.saveAs(backup)

    await page.getByRole('button', { name: 'Главная' }).click()
    await addExpense(page, '7,89')
    await page.getByText('20,23', { exact: false }).first().waitFor()
    await page.getByRole('button', { name: 'Настройки' }).click()
    await page.locator('input[type=file]').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{broken') })
    await page.locator('[role=status]').filter({ hasText: 'JSON' }).waitFor()
    await page.getByRole('button', { name: 'Главная' }).click()
    await page.getByText('20,23', { exact: false }).first().waitFor()

    await page.getByRole('button', { name: 'Настройки' }).click()
    await page.locator('input[type=file]').setInputFiles(backup)
    await page.getByText('Найдено операций: 1').waitFor()
    await page.getByRole('button', { name: 'Восстановить', exact: true }).click()
    await page.getByText('Данные восстановлены.').waitFor()
    await page.getByRole('button', { name: 'Главная' }).click()
    await page.getByText('12,34', { exact: false }).first().waitFor()
    await page.reload()
    await page.getByText('12,34', { exact: false }).first().waitFor()
    assert.equal(await page.getByText('20,23', { exact: false }).count(), 0)
    console.log('Browser restore: damaged file rejected; backup restored and preserved after reload')
    await context.close()
  } finally {
    if (browser) await browser.close()
    server.close()
  }
})().catch(error => { console.error(error.message); process.exitCode = 1 })
