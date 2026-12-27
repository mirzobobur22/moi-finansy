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
const deletedCaches = []
const caches = {
  async open() { return { async addAll(files) { for (const file of files) { const url = new URL(file, origin).href; const local = file === './' ? 'index.html' : file.slice(2); assert.ok(fs.existsSync(path.join(root, local)), `Missing asset: ${file}`); entries.set(url, {url, text: fs.readFileSync(path.join(root, local), 'utf8')}) } }, async match(request) { return entries.get(typeof request === 'string' ? new URL(request, origin).href : request.url) } } },
  async keys() { return ['finance-previous'] }, async delete(name) { deletedCaches.push(name) },
  async match() { return {url: 'wrong-version'} },
}
const self = { addEventListener(name, callback) { handlers[name] = callback }, clients: { async claim() {} }, skipWaiting() {} }
vm.runInNewContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), {self, caches, URL, location: new URL(origin), fetch: async () => { if (!online) throw Error('offline'); return {url: 'network'} }, Promise})
;(async () => {
  let pending
  handlers.install({waitUntil(p) { pending = p }})
  await pending
  handlers.activate({waitUntil(p) { pending = p }})
  await pending
  assert.deepEqual(deletedCaches, [])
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
  let recovery
  const recoveryRequest = {method: 'GET', mode: 'navigate', url: `${origin}?recover=1`}
  handlers.fetch({request: recoveryRequest, respondWith(p) { recovery = p }})
  assert.equal((await recovery).url, origin)
  online = true
  handlers.fetch({request: recoveryRequest, respondWith(p) { recovery = p }})
  assert.equal((await recovery).url, 'network')
  console.log('Service worker simulation: nested Pages path and precached assets served offline')
})().catch(error => { console.error(error); process.exitCode = 1 })
