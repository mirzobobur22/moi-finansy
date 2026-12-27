// Optional: NODE_PATH=/tmp/finance-playwright/node_modules node tests/browser-recovery.cjs
// Simulates a failed application script, then a successful retry, using test data.
const { chromium } = require('playwright-core')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '../dist')
let failScript = false
const server = http.createServer((request, response) => {
  let name = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname).replace(/^\/finance\//, '')
  if (!name) name = 'index.html'
  const file = path.join(root, name)
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || (failScript && name.endsWith('.js') && name !== 'sw.js')) { response.writeHead(404); response.end(); return }
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', name.endsWith('.js') ? 'application/javascript' : name.endsWith('.css') ? 'text/css' : name.endsWith('.html') ? 'text/html' : 'application/octet-stream')
  fs.createReadStream(file).pipe(response)
})
;(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  let browser
  try {
    browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
    const context = await browser.newContext({serviceWorkers:'block'})
    const page = await context.newPage()
    const url = `http://127.0.0.1:${server.address().port}/finance/`
    await page.goto(url)
    await page.getByRole('button',{name:'Добавить операцию'}).first().click()
    await page.getByLabel('Сумма, сомони').fill('12,34')
    await page.getByRole('radio',{name:/Продукты/}).click()
    await page.getByRole('button',{name:'Сохранить',exact:true}).click()
    await page.getByText('12,34',{exact:false}).first().waitFor()
    failScript = true
    await page.reload()
    await page.getByText('Загрузка приложения…').waitFor()
    failScript = false
    await page.getByRole('button',{name:'Попробовать снова'}).click()
    await page.getByText('12,34',{exact:false}).first().waitFor()
    await page.waitForFunction(() => !location.search)
    assert.equal(await page.getByRole('heading',{name:'Мои финансы'}).count(),1)
    console.log('Recovery: failed script retried without deleting the saved test record')
    await context.close()
  } finally { if (browser) await browser.close(); server.close() }
})().catch(error => { console.error(error.message); process.exitCode=1 })
