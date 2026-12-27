import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createHash } from 'node:crypto'
function offline(): Plugin {
  return { name: 'offline-worker', generateBundle(_, bundle) {
    const files = Object.keys(bundle).map(name => `./${name}`)
    files.push('./', './manifest.webmanifest', './icon-mono.png')
    const version = createHash('sha256').update(JSON.stringify(bundle)).digest('hex').slice(0,16)
    // Older caches are intentionally retained: another open tab may still
    // need its own version's hashed assets while a new worker takes over.
    const source = `const CACHE=${JSON.stringify('finance-'+version)};const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;if(e.request.mode==='navigate'&&u.searchParams.has('recover')){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('./'))));return}e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))})`
    this.emitFile({ type:'asset', fileName:'sw.js', source })
  } }
}
export default defineConfig({ plugins: [vue(),offline()], base: './' })
