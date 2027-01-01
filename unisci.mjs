// I risultati dei siti sono input non fidato. Si ricostruisce il file partendo
// soltanto da fonti, prodotti e quantità autorizzati. Non si copiano campi liberi.
import fs from 'node:fs';
const paniere = JSON.parse(fs.readFileSync(new URL('./paniere.json', import.meta.url)));
export const fonti = Object.keys(paniere);
const epoca = Date.parse('2026-12-28T00:00:00Z') / 1000;
const valido = (x, max) => Number.isSafeInteger(x) && x >= epoca && x <= max;
export function seleziona(fonte = 'tutte') {
  if (fonte === 'tutte') return fonti;
  if (!fonti.includes(fonte)) throw Error('Fonte non prevista nel paniere');
  return [fonte];
}
export function unisci(precedente, letture, adesso = Math.floor(Date.now() / 1000), scelta = 'tutte') {
  const richieste = seleziona(scelta);
  if (!precedente && scelta !== 'tutte') throw Error('Una lettura singola richiede lo storico');
  if (precedente && (precedente.schema !== 1 || !valido(precedente.aggiornato, adesso) || !precedente.fonti))
    throw new Error('Rilevazione precedente non verificabile');
  const nuovo = { schema: 1, aggiornato: adesso, fonti: {} },
    riepilogo = [];
  for (const id of fonti) {
    const prima = precedente?.fonti[id];
    if (precedente && (!prima || !valido(prima.controllo, precedente.aggiornato) || !prima.serie))
      throw new Error('Storico incompleto per ' + id);
    // Una lettura mirata non cambia l'esito né la data di controllo delle altre fonti.
    const richiesta = richieste.includes(id);
    const lettura = richiesta ? letture[id] : undefined,
      ora = Math.floor(Date.parse(lettura?.ora) / 1000);
    const accetta =
      lettura?.fonte === id && valido(ora, adesso) && ora >= Math.max(adesso - 7200, prima?.controllo || 0);
    const fonte = {
      controllo: !richiesta ? prima.controllo : accetta ? ora : adesso,
      serie: {},
      verifiche: {},
      confermate: {},
    };
    let rilevati = 0,
      trattenuti = 0,
      attesi = 0;
    for (const { id: p, gruppi } of paniere[id])
      for (const [k, q] of gruppi) {
        const chiave = p + '/' + k;
        const righe = new Map(),
          nuove = new Map(),
          ripetute = new Set();
        const corretta = (a, n) =>
          Array.isArray(a) &&
          a.length === n &&
          q.includes(a[0]) &&
          Number.isSafeInteger(a[1]) &&
          a[1] > 0 &&
          a[1] <= 10000000 &&
          (a[2] === 0 || a[2] === 1);
        attesi += q.length;
        for (const a of prima?.serie[chiave] || []) {
          if (!corretta(a, 4) || !valido(a[3], prima.controllo) || righe.has(a[0]))
            throw Error('Serie storica non valida');
          righe.set(a[0], a);
        }
        const righeLette = accetta && lettura.righe?.[chiave];
        if (Array.isArray(righeLette) && righeLette.length <= q.length)
          for (const a of righeLette) {
            if (!corretta(a, 3)) continue;
            if (nuove.has(a[0])) ripetute.add(a[0]);
            nuove.set(a[0], a);
          }
        // Una forte variazione può dipendere dalla fine di una promozione.
        // Servono due letture distinte dello stesso importo, al massimo a tre giorni di distanza.
        const sospesi = new Map();
        for (const a of prima?.verifiche?.[chiave] || []) {
          if (corretta(a, 4) && valido(a[3], prima.controllo) && (!richiesta || adesso - a[3] <= 3 * 86400))
            sospesi.set(a[0], a);
        }
        const confermate = new Set((prima?.confermate?.[chiave] || []).filter((n) => righe.has(n)));
        for (const [tiratura, [, centesimi, stimato]] of nuove) {
          const base = righe.get(tiratura)?.[1];
          if (ripetute.has(tiratura)) {
            trattenuti++;
            continue;
          }
          if (base && Math.abs(centesimi - base) > base * 0.5) {
            const prova = sospesi.get(tiratura);
            if (!prova || prova[1] !== centesimi || prova[2] !== stimato || ora - prova[3] < 120) {
              if (!prova || prova[1] !== centesimi || prova[2] !== stimato)
                sospesi.set(tiratura, [tiratura, centesimi, stimato, ora]);
              trattenuti++;
              continue;
            }
            confermate.add(tiratura);
          }
          sospesi.delete(tiratura);
          righe.set(tiratura, [tiratura, centesimi, stimato, ora]);
          rilevati++;
        }
        if (sospesi.size) fonte.verifiche[chiave] = [...sospesi.values()];
        if (confermate.size) fonte.confermate[chiave] = [...confermate];
        if (righe.size) fonte.serie[chiave] = [...righe.values()].sort((a, b) => a[0] - b[0]);
      }
    nuovo.fonti[id] = fonte;
    if (richiesta) riepilogo.push({ id, rilevati, attesi, trattenuti });
  }
  return { nuovo, riepilogo };
}
