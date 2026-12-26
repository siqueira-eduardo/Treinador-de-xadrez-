// Service worker: deixa o treinador abrir e funcionar sem internet.
// - Página (HTML): busca na rede primeiro (para receber atualizações) e usa a cópia salva se estiver offline.
// - Arquivos com hash em /assets/ e áudios da narração: nunca mudam, então vêm da cópia salva.
// - Motor, puzzles e ícones: usa a cópia salva e atualiza em segundo plano.
const CACHE = 'treinador-v1'
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './favicon.svg']

// Na instalação salva a página e também o JS/CSS principal que ela usa
// (na primeira visita eles já foram baixados antes de o service worker existir).
async function install() {
  const cache = await caches.open(CACHE)
  await cache.addAll(CORE)
  const html = await (await cache.match('./index.html')).text()
  const assets = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((m) => './' + m[1])
  await cache.addAll(assets)
  // fonte do app (só os alfabetos latinos), para o visual ficar igual sem internet
  for (const css of assets.filter((a) => a.endsWith('.css'))) {
    const text = await (await cache.match(css)).text()
    const fonts = [...text.matchAll(/url\(\.\/([^)]*latin[^)]*\.woff2)\)/g)].map((m) => './assets/' + m[1])
    await cache.addAll(fonts)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(install().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// Depois de uma atualização do site, apaga os arquivos /assets/ antigos que a página nova não usa
// (os de telas internas voltam a ser baixados quando preciso), para o cache não crescer a cada versão.
async function pruneAssets(cache, html) {
  const keys = await cache.keys()
  await Promise.all(
    keys
      .filter((k) => {
        const path = new URL(k.url).pathname
        if (!path.includes('/assets/') || !/\.(js|css)$/.test(path)) return false // fontes ficam
        return !html.includes(path.slice(path.lastIndexOf('/assets/') + 1))
      })
      .map((k) => cache.delete(k)),
  )
}

async function networkFirst(req, event) {
  const cache = await caches.open(CACHE)
  try {
    const res = await fetch(req)
    if (res.ok) {
      const old = await cache.match('./index.html')
      const oldHtml = old ? await old.text() : null
      const html = await res.clone().text()
      await cache.put('./index.html', res.clone())
      if (oldHtml !== null && oldHtml !== html) event.waitUntil(pruneAssets(cache, html))
    }
    return res
  } catch {
    return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error()
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

async function staleWhileRevalidate(req, event) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(req)
  const update = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone())
      return res
    })
    .catch(() => hit)
  if (hit) {
    event.waitUntil(update)
    return hit
  }
  return update
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // Supabase, Chess.com, Lichess: sempre pela rede
  if (req.mode === 'navigate') return event.respondWith(networkFirst(req, event))
  if (url.pathname.includes('/assets/') || url.pathname.endsWith('.mp3')) return event.respondWith(cacheFirst(req))
  event.respondWith(staleWhileRevalidate(req, event))
})
