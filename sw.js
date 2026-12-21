// Service worker – pokladna funguje i bez internetu (EET se pak dopošle).
const CACHE = 'marcela-masaze-v1.0.0';
const KNIHOVNY = 'marcela-masaze-lib';
// Na adrese github.io běží víc aplikací se společnou mezipamětí – mažeme jen vlastní.
const SOUBORY = [
  "./",
  "index.html",
  "css/kasa.css",
  "manifest-a.webmanifest",
  "manifest-b.webmanifest",
  "manifest-c.webmanifest",
  "icons/a-192.png",
  "icons/a-apple.png",
  "icons/b-192.png",
  "icons/b-apple.png",
  "icons/c-192.png",
  "icons/c-apple.png",
  "logo/logo-a.svg",
  "logo/logo-b.svg",
  "logo/logo-c.svg",
  "logo/tisk-a.png",
  "logo/tisk-b.png",
  "logo/tisk-c.png",
  "fonty/outfit-latin.woff2",
  "fonty/outfit-latin-ext.woff2",
  "fonty/sora-latin.woff2",
  "fonty/sora-latin-ext.woff2",
  "fonty/nunito-latin.woff2",
  "fonty/nunito-latin-ext.woff2",
  "fonty/dancing-latin.woff2",
  "js/kasa.js",
  "js/app.js",
  "js/db.js",
  "js/epson.js",
  "js/cloud.js",
  "js/export.js",
  "js/eet.js",
  "js/printer.js",
  "js/uctenka.js",
  "js/qr.js",
  "vendor/eet/builtin/index.js",
  "vendor/eet/builtin/struct-validator.js",
  "vendor/eet/builtin/validate.js",
  "vendor/eet/client.js",
  "vendor/eet/core/base64.js",
  "vendor/eet/core/brand.js",
  "vendor/eet/core/build-request.js",
  "vendor/eet/core/bytes.js",
  "vendor/eet/core/crypto-adapters.js",
  "vendor/eet/core/generate.js",
  "vendor/eet/core/http.js",
  "vendor/eet/core/namespaces.js",
  "vendor/eet/core/parse-response.js",
  "vendor/eet/core/patterns.js",
  "vendor/eet/core/sign.js",
  "vendor/eet/core/webcrypto.js",
  "vendor/eet/core/xml/c14n.js",
  "vendor/eet/core/xml/index.js",
  "vendor/eet/core/xml/model.js",
  "vendor/eet/core/xml/parse.js",
  "vendor/eet/error.js",
  "vendor/eet/index.js",
  "vendor/eet/pkcs12/der.js",
  "vendor/eet/pkcs12/des.js",
  "vendor/eet/pkcs12/errors.js",
  "vendor/eet/pkcs12/index.js",
  "vendor/eet/pkcs12/kdf.js",
  "vendor/eet/pkcs12/parse.js",
  "vendor/eet/pkcs12/rc2.js",
  "vendor/eet/result.js",
  "vendor/eet/transport/transport.js",
  "vendor/eet/type.js",
  "vendor/eet/types/client.js",
  "vendor/eet/types/errors.js",
  "vendor/eet/types/header.js",
  "vendor/eet/types/receipt.js",
  "vendor/eet/types/result.js",
  "vendor/eet/types/signer.js",
  "vendor/eet/types/verifier.js",
];
self.addEventListener('install', e => {
  // cache: 'reload' = stáhnout ze serveru, ne z mezipaměti prohlížeče (GitHub Pages drží soubory 10 min)
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(SOUBORY.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('marcela-masaze-') && n !== CACHE && n !== KNIHOVNY).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
// Nejdřív síť (vždy aktuální verze), bez internetu nebo při pomalé síti uložená kopie.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Knihovny Firebase: z mezipaměti, na pozadí aktualizovat
  if (e.request.method === 'GET' && url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.open(KNIHOVNY).then(async c => {
      const m = await c.match(e.request);
      const sit = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => m);
      return m || sit;
    }));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // EET, tiskárna atd. jdou přímo
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const zCache = () => cache.match(e.request, { ignoreSearch: true });
    try {
      const sit = fetch(e.request, { cache: 'no-cache' }).then(r => {
        if (r.ok) cache.put(e.request, r.clone());
        return r;
      });
      const limit = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000));
      return await Promise.race([sit, limit]);
    } catch (err) {
      return (await zCache()) || fetch(e.request);
    }
  })());
});
