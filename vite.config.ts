import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createHash } from 'node:crypto'
function offline(): Plugin {
  return { name: 'offline-worker', generateBundle(_, bundle) {
    const files = Object.keys(bundle).map(name => `./${name}`)
    files.push('./', './manifest.webmanifest', './icon-mono.png')
    const version = createHash('sha256').update(JSON.stringify(bundle)).digest('hex').slice(0,16)
    const source = `const CACHE=${JSON.stringify('finance-'+version)};const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('finance-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))})`
    this.emitFile({ type:'asset', fileName:'sw.js', source })
  } }
}
export default defineConfig({ plugins: [vue(),offline()], base: './' })
