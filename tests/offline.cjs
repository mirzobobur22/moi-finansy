// Service worker simulation: install all actual build assets, then serve them offline.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const root = path.resolve(__dirname, '../dist')
const origin = 'https://example.test/finance/'
const handlers = {}
const entries = new Map()
let online = true
const caches = {
  async open() { return { async addAll(files) { for (const file of files) { const url = new URL(file, origin).href; const local = file === './' ? 'index.html' : file.slice(2); assert.ok(fs.existsSync(path.join(root, local)), `Missing asset: ${file}`); entries.set(url, {url, text: fs.readFileSync(path.join(root, local), 'utf8')}) } } } },
  async keys() { return [] }, async delete() {},
  async match(request) { return entries.get(typeof request === 'string' ? new URL(request, origin).href : request.url) },
}
const self = { addEventListener(name, callback) { handlers[name] = callback }, clients: { async claim() {} }, skipWaiting() {} }
vm.runInNewContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), {self, caches, URL, location: new URL(origin), fetch: async () => { if (!online) throw Error('offline'); return {} }, Promise})
;(async () => {
  let pending
  handlers.install({waitUntil(p) { pending = p }})
  await pending
  assert.ok(entries.has(origin))
  assert.ok([...entries.keys()].some(x => /assets\/index-.*\.js$/.test(x)))
  assert.ok([...entries.keys()].some(x => /assets\/index-.*\.css$/.test(x)))
  assert.ok([...entries.keys()].some(x => /assets\/Caveat-.*\.ttf$/.test(x)))
  assert.ok(entries.has(new URL('manifest.webmanifest', origin).href))
  assert.ok(entries.has(new URL('icon-mono.png', origin).href))
  online = false
  for (const [url] of entries) {
    let response
    handlers.fetch({request: {method: 'GET', url}, respondWith(p) { response = p }})
    assert.equal((await response).url, url)
  }
  console.log('Service worker simulation: nested Pages path and precached assets served offline')
})().catch(error => { console.error(error); process.exitCode = 1 })
