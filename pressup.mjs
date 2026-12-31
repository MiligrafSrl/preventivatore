import { apri, stabile, corrisponde, pulito, verifica, scrivi, misura, serie, numero } from './comune.mjs';
const a4 = /^21 x 29[.,]7 cm \(a4\)$/,
  a5 = /^14[.,]8 x 21 cm \(a5\)$/,
  a3 = /^29[.,]7 x 42 cm \(a3\)$/;
const formato = { a6: /^10[.,]5 x 14[.,]8 cm \(a6\)$/, a5, a4, a3, 5070: /^50 x 70 cm/, 70100: /^70 x 100 cm/ };
const colori = '4 Colori (quadricromia)',
  nero = '1 Colore (Nero)',
  fronte = 'Solo Fronte',
  retro = 'Fronte e retro differenti';
const base = { CartaInterno: 'Patinata Opaca', Stampa: retro, Plastificazione: 'Nessuna Plastificazione' };
const usomano = { CartaInterno: 'Usomano - Bianca', GrammaturaInterno: '90 gr', Stampa: fronte };
const offerte = (id, k) => {
  const [f, g] = k.split('|');
  switch (id) {
    case 'biglietti':
      return {
        FormatoStampa: '8.5 x 5.5 cm',
        ...base,
        GrammaturaInterno: '350 gr',
        Plastificazione: k === 'no' ? base.Plastificazione : 'Opaca Fronte e Retro',
      };
    case 'volantini':
      return { FormatoStampa: formato[f], ...base, GrammaturaInterno: g + ' gr' };
    case 'locandine':
      return { FormatoStampa: formato[k], ...base, GrammaturaInterno: '170 gr', Stampa: fronte };
    case 'intestata':
      return { FormatoStampa: a4, ...usomano };
    case 'buste':
      return {
        FormatoStampa: '11 x 23 cm',
        CartaInterno: 'Busta bianca ' + (k === 'si' ? 'con' : 'senza') + ' finestra con strip adesivo',
        ColoreFronte: colori,
      };
    case 'blocchi':
      return { FormatoStampa: formato[k], NumeroFacciate: '50', ...usomano, Rilegatura: 'Incollaggio in testa' };
    case 'pieghevoli':
      return {
        FormatoStampa: k === 'a4' ? a3 : a4,
        Piegatura: k === 'dl' ? '2 Pieghe (3 ante)' : '1 Piega (2 ante)',
        ...base,
        GrammaturaInterno: '170 gr',
      };
    case 'cataloghi':
      return {
        FormatoStampa: formato[f],
        NumeroFacciate: g,
        CartaInterno: 'Patinata Opaca',
        GrammaturaInterno: '170 gr',
        Stampa: retro,
        Rilegatura: 'Punto Metallico',
      };
  }
};
const personalizzati = (id, k) => {
  const [f] = k.split('|');
  switch (id) {
    case 'cartelline':
      return {
        FormatoStampa1: 'Contiene formato A4',
        ColoreFronte: colori,
        ColoreRetro: 'Nessun Colore',
        Carta1: 'Patinata Opaca',
        Grammatura1: '350',
        Plastificazione1: 'Opaca solo Fronte',
      };
    case 'brossura':
    case 'libri':
      return {
        FormatoStampa1: formato[f],
        Rilegatura1: 'Brossura Fresata (Colla PUR)',
        TipoCopertina1: 'Carta Copertina diversa da interno',
        ColoreFronteC: colori,
        ColoreRetroC: colori,
        Carta2: 'Patinata Opaca',
        Grammatura2: '300',
        Plastificazione2: /^solo copertina .*opaca$/,
        ColoreFronte: id === 'libri' ? nero : colori,
        ColoreRetro: id === 'libri' ? nero : colori,
        Carta1: id === 'libri' ? 'Usomano - Bianca' : 'Patinata Opaca',
        Grammatura1: id === 'libri' ? '80' : '130',
      };
    case 'rollup':
      return { Materiale1: 'Eco Flat' };
    case 'adesivi':
      return { Materiale1: 'Monomerico lucido', Taglio1: 'Squadrato', Accessorio1: 'Nessuno' };
    case 'striscioni':
      return {
        Materiale1: 'Banner 510 gr/mq',
        Taglio1: 'Squadrato con rinforzo perimetrale',
        Accessorio1: 'Occhielli in policarbonato su tutto il perimetro',
      };
    case 'forex':
      return {
        Materiale1: 'Forex 5 mm',
        ColoreRetro: 'Nessun Colore',
        Taglio1: 'Squadrato',
        Accessorio1: 'Nessuno',
      };
    default:
      throw Error('Prodotto fuori paniere');
  }
};
const scelto = (c) => c.evaluate((e) => e.options[e.selectedIndex]?.textContent);
async function seleziona(p, id, t) {
  const c = p.locator('#' + id);
  if (corrisponde(await scelto(c), t)) return;
  const ix = (await c.locator('option').allTextContents()).findIndex((x) => corrisponde(x, t));
  verifica(ix >= 0, id + ' non disponibile');
  await c.selectOption({ index: ix }, { force: true });
  await stabile(p, 930);
  verifica(corrisponde(await scelto(c), t), id + ' non confermato');
}
async function tabella(p) {
  const righe = p.locator('#SecondaryContent_gvOfferte tr');
  await righe.first().waitFor();
  const prezzi = await righe.evaluateAll((rr) =>
    rr
      .filter((r) => r.cells.length > 1)
      .map((r) => [r.cells[0].textContent, ...[...r.cells].slice(1).map((c) => c.querySelector('a')?.innerText)])
  );
  return serie(prezzi);
}
async function imponibile(p) {
  const t = await p.locator('body').innerText();
  verifica(/spedizione gratuita/i.test(t), 'Spedizione da controllare');
  const prezzo = t.match(
    /Totale\s*\(iva esclusa\)\s*([\d.,]+)\s*€(?:\s*PROMO\s*-\s*\d+(?:,\d+)?%\s*([\d.,]+)\s*€)?/i
  );
  verifica(
    prezzo && (!/PROMO\s*-\d+%/i.test(t.slice(t.indexOf(prezzo[0]), t.indexOf(prezzo[0]) + 120)) || prezzo[2]),
    'Riepilogo IVA non disponibile'
  );
  verifica(await p.locator('#Tre').isChecked(), 'Verificare consegna economica');
  return numero(prezzo[2] || prezzo[1]);
}
export async function leggi(p, prodotto, k, q) {
  const { id, url } = prodotto;
  if (p.url() !== url) await apri(p, url);
  const rapido = offerte(id, k);
  const campi = Object.entries(rapido || personalizzati(id, k)).map(([n, t]) => [
    rapido ? 'ddl' + n : 'SecondaryContent_UC' + n + '_ddl',
    t,
  ]);
  for (const [n, t] of campi) await seleziona(p, n, t);
  if (['brossura', 'libri'].includes(id))
    await scrivi(p, '#SecondaryContent_txtNumFacciate', Number(k.split('|')[1]));
  if (['forex', 'striscioni', 'adesivi'].includes(id)) {
    const [l, h] = misura(k);
    await scrivi(p, '#SecondaryContent_txtFormatoOriz', l);
    await scrivi(p, '#SecondaryContent_txtFormatoVert', h);
  }
  if (id === 'rollup') {
    verifica(await p.locator('#SecondaryContent_rbSi').isChecked(), 'Verificare struttura');
    verifica(
      /85x200/.test(pulito(await scelto(p.locator('#SecondaryContent_ddltipoespositore')))),
      'Verificare espositore'
    );
  }
  for (const [n, t] of campi) verifica(corrisponde(await scelto(p.locator('#' + n)), t), n + ' da confermare');
  if (rapido) return tabella(p);
  const prezzi = [];
  for (const numeroCopie of q) {
    if (id === 'cartelline') await seleziona(p, 'SecondaryContent_ddlCopie', String(numeroCopie));
    else await scrivi(p, '#SecondaryContent_txtNumCopie', numeroCopie);
    await stabile(p, 520);
    const v = await imponibile(p);
    verifica(
      v > 0 &&
        (!prezzi.length ||
          prezzi.at(-1)[1] !== v ||
          (['forex', 'adesivi'].includes(id) && k === '50x70' && numeroCopie === 2)),
      'Riepilogo non aggiornato'
    );
    prezzi.push([numeroCopie, v]);
  }
  verifica(
    prezzi.length === 1 || new Set(prezzi.map((x) => x[1])).size > 1,
    'Prezzo invariato per tutte le tirature'
  );
  return serie(prezzi);
}
