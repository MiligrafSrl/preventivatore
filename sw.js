// Memorizza solo l'ingresso cifrato e le risorse statiche del sito.
// Un errore di rete o di scrittura non deve impedire l'apertura della copia disponibile.
const NOME = 'preventivatore';
const ATTESA = 4000;
const FILE = ['./', 'manifest.webmanifest', 'icona-180.png', 'icona-192.png', 'icona-512.png'];
const risorse = new Map(FILE.map((f) => [new URL(f, self.registration.scope).href, f]));
risorse.set(new URL('index.html', self.registration.scope).href, './');

self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(NOME);
      await cache.addAll(FILE.map((f) => new Request(f, { cache: 'reload' })));
      await self.skipWaiting();
    })()
  )
);

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  const chiave = risorse.get(url.origin + url.pathname);
  if (!chiave) return;
  const salvata = async () => {
    try {
      return await (await caches.open(NOME)).match(chiave);
    } catch {
      return undefined;
    }
  };
  // Il file versione.json deve sempre arrivare dalla rete.
  const rete = fetch(r, { cache: 'no-cache' }).then((risposta) => {
    if (!risposta.ok || risposta.redirected) throw new Error('Risposta non disponibile');
    return risposta;
  });
  e.waitUntil(
    rete
      .then((risposta) => {
        const copia = risposta.clone();
        return caches.open(NOME).then((cache) => cache.put(chiave, copia));
      })
      .catch(() => {})
  );

  e.respondWith(
    (async () => {
      let timer;
      try {
        const lento = new Promise((ok) => {
          timer = setTimeout(ok, ATTESA);
        });
        return (await Promise.race([rete, lento])) || (await salvata()) || (await rete);
      } catch {
        return (await salvata()) || Response.error();
      } finally {
        clearTimeout(timer);
      }
    })()
  );
});
