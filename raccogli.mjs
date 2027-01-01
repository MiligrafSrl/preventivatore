import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { attendi, verifica, standard, pausaNuovoTentativo } from './comune.mjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const moduli = {
  pixart: 'pixart',
  flyeralarm: 'flyeralarm',
  pressup: 'pressup',
  '4graph': 'quattro',
  stampaprint: 'stampaprint',
};
export const paniere = JSON.parse(fs.readFileSync(new URL('./paniere.json', import.meta.url)));
export async function visita(fonte, prodotti = [], salva = () => {}) {
  verifica(Object.hasOwn(moduli, fonte), 'Fonte sconosciuta');
  const { leggi } = await import('./' + moduli[fonte] + '.mjs');
  const b = await chromium.launch({
    headless: true,
    args: ['--lang=it-IT'],
    ...(process.env.BROWSER_LISTINI ? { executablePath: process.env.BROWSER_LISTINI } : {}),
  });
  const risultato = { fonte, ora: new Date().toISOString(), righe: {} };
  const host = new URL(paniere[fonte][0].url).hostname;
  let sospendi = false,
    attesaUsata = false;
  let mancanoPrezzi = 0;
  try {
    const c = await b.newContext({
      locale: 'it-IT',
      timezoneId: 'Europe/Rome',
      viewport: { width: 1540, height: 1000 },
      acceptDownloads: false,
      serviceWorkers: 'block',
    });
    await c.route('**/*', (r) =>
      ['media', 'font', 'image'].includes(r.request().resourceType()) ||
      /google-analytics|doubleclick|facebook\.net|googletagmanager|facebook\.com|hotjar|bing\.com|fullstory\.com/.test(
        r.request().url()
      )
        ? r.abort()
        : r.continue()
    );
    for (const prodotto of paniere[fonte]) {
      if (sospendi) break;
      if (prodotti.length && !prodotti.some((s) => s.split('/')[0] === prodotto.id)) continue;
      const p = await c.newPage();
      p.setDefaultTimeout(7500);
      p.on('response', (r) => {
        if (
          new URL(r.url()).hostname === host &&
          [401, 403, 429].includes(r.status()) &&
          ['document', 'fetch', 'xhr'].includes(r.request().resourceType())
        )
          sospendi = true;
      });
      try {
        let ripetuto = false;
        for (const [k, q] of prodotto.gruppi) {
          if (sospendi) break;
          const chiave = prodotto.id + '/' + k;
          if (prodotti.length && !prodotti.includes(prodotto.id) && !prodotti.includes(chiave)) continue;
          try {
            let punti;
            try {
              punti = await leggi(p, prodotto, k, q);
            } catch (e) {
              const pausa = pausaNuovoTentativo(e, { sospendi, ripetuto, attesaUsata });
              if (!pausa) throw e;
              ripetuto = true;
              if (e.temporaneo) {
                attesaUsata = true;
                console.log(
                  fonte,
                  chiave,
                  '· risposta temporaneamente assente, secondo tentativo fra',
                  pausa / 1000,
                  'secondi'
                );
              }
              await attendi(pausa);
              if (sospendi) throw e;
              await p.goto('about:blank');
              punti = await leggi(p, prodotto, k, q);
            }
            const prezzi = standard(punti, q);
            verifica(!sospendi && prezzi.length, 'Nessuna quantità confrontabile');
            mancanoPrezzi = 0;
            risultato.righe[chiave] = prezzi;
            salva(risultato);
            console.log(fonte, chiave, prezzi.length, 'di', q.length);
          } catch (e) {
            const messaggio = e.message.split('\n')[0];
            console.warn(
              fonte,
              chiave,
              '·',
              messaggio.includes('http')
                ? 'Pagina non disponibile'
                : messaggio.replace(/[^\p{L}\p{N} ()/.,-]/gu, ' ').slice(0, 125)
            );
            if (e.interrompi) {
              // Un singolo prodotto senza listino non implica un fermo di tutti i prodotti.
              if (e.soloProdotto && ++mancanoPrezzi < 2) break;
              sospendi = true;
            }
          }
          await attendi(1400);
        }
      } finally {
        await p.close();
      }
    }
  } finally {
    await b.close();
  }
  risultato.ora = new Date().toISOString();
  salva(risultato);
  if (sospendi) console.warn(fonte, '· consultazione sospesa, si riproverà nella prossima raccolta');
  console.log(fonte, '· prezzi letti', Object.values(risultato.righe).flat().length);
  return risultato;
}
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [fonte, file, ...prodotti] = process.argv.slice(2);
  verifica(file && file.endsWith('.json'), 'Uso: node raccogli.mjs fonte file.json [prodotti]');
  await visita(fonte, prodotti, (r) => fs.writeFileSync(file, JSON.stringify(r) + '\n'));
}
