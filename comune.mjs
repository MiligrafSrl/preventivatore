import { setTimeout as attendi } from 'node:timers/promises';
export { attendi };
// Una sola seconda lettura sullo stesso browser se il servizio è momentaneamente
// vuoto. Un blocco del sito, un limite di richieste o una verifica richiedono lo stop.
export function pausaNuovoTentativo(errore, { sospendi, ripetuto, attesaUsata }) {
  if (sospendi || ripetuto) return 0;
  if (errore.temporaneo === true) return attesaUsata ? 0 : 150000;
  if (errore.interrompi) return 0;
  return /timeout|calcolo ancora in corso|net::ERR_(?:CONNECTION_RESET|TIMED_OUT)/i.test(errore.message)
    ? 4500
    : 0;
}
export const pulito = (x) =>
  String(x ?? '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
export const corrisponde = (s, r) => (r instanceof RegExp ? r.test(pulito(s)) : pulito(s) === pulito(r));
export function verifica(ok, descrizione) {
  if (!ok) throw new Error(descrizione);
}
export function numero(t) {
  const s = pulito(t).replace(/\s|€/g, '');
  if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(s)) return NaN;
  return Number(s.replaceAll('.', '').replace(',', '.'));
}
// Una sola cifra per tiratura, al netto dell'IVA. Mai usare un prezzo "a partire da".
export function serie(righe) {
  const dati = new Map();
  for (const [x, ...valori] of righe) {
    const q = typeof x === 'number' ? x : numero(x);
    const prezzi = valori.map((v) => (typeof v === 'number' ? v : numero(v))).filter((z) => z > 0 && z <= 100000);
    if (!Number.isSafeInteger(q) || q <= 0 || !prezzi.length) continue;
    const prezzo = Math.min(...prezzi);
    verifica(!dati.has(q) || dati.get(q) === prezzo, 'Prezzo ambiguo per ' + q + ' copie');
    dati.set(q, prezzo);
  }
  verifica(dati.size, 'Nessuna tiratura disponibile');
  return [...dati].sort((a, b) => a[0] - b[0]);
}
// Gestisce le quantità di confronto come la rilevazione iniziale. Mai estrapolare.
export function standard(punti, richieste) {
  const risultati = [];
  for (const q of richieste) {
    const indice = punti.findIndex(([n]) => n >= q);
    if (indice < 0) continue;
    const [b, pb] = punti[indice];
    if (q === b) risultati.push([q, Math.round(pb * 100), 0]);
    else if (indice > 0) {
      const [a, pa] = punti[indice - 1];
      const p = pa + ((pb - pa) * (q - a)) / (b - a);
      risultati.push([q, Math.round(p * 100 + 1e-8), 1]);
    }
  }
  return risultati;
}
const attivita = new WeakMap();
export async function apri(p, url) {
  if (!attivita.has(p)) {
    const a = { inCorso: new Set(), fine: 0 };
    attivita.set(p, a);
    p.on('request', (r) => {
      if (
        ['xhr', 'fetch', 'document'].includes(r.resourceType()) &&
        !/createimgwebp|\.(?:png|webp|jpg)(?:\?|$)/i.test(r.url()) &&
        new URL(r.url()).hostname === new URL(url).hostname
      )
        a.inCorso.add(r);
    });
    const fine = (r) => {
      if (a.inCorso.delete(r)) a.fine = Date.now();
    };
    p.on('requestfinished', fine);
    p.on('requestfailed', fine);
  }
  const r = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 35000 });
  verifica(
    r?.ok() && new URL(p.url()).origin === new URL(url).origin,
    'Pagina non disponibile (' + r?.status() + ')'
  );
  await stabile(p, 2100);
  // Si accettano solo i cookie necessari quando c'è la relativa scelta.
  const no = p.locator('.iubenda-cs-reject-btn:visible, #onetrust-reject-all-handler:visible').first();
  if (await no.count()) await no.click({ timeout: 1800 }).catch(() => {});
}
export async function stabile(p, ms = 780) {
  await attendi(ms);
  const a = attivita.get(p);
  if (!a) return;
  for (let n = 0; n < 45; n++) {
    if (!a.inCorso.size && Date.now() - a.fine > 380) return;
    await attendi(200);
  }
  throw Error('Calcolo ancora in corso');
}
export async function scrivi(p, selettore, valore) {
  const c = p.locator(selettore);
  const leggi = async () => Number((await c.inputValue()).replace(',', '.'));
  if ((await leggi()) === Number(valore)) return;
  await c.fill(String(valore));
  await c.press('Tab');
  await stabile(p, 1050);
  verifica((await leggi()) === Number(valore), 'Controllare ' + selettore);
}
export function misura(k) {
  const [l, h] = k.split('x').map(Number);
  verifica(l > 0 && h > 0, 'Formato inatteso');
  return [l, h];
}
