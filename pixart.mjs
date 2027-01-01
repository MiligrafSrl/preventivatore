// Legge la griglia del configuratore pubblico. Un preventivo vuoto o senza
// conferma dell'imponibile non è un prezzo pari a zero.
import { apri, stabile, verifica, scrivi, misura, serie, pulito, numero } from './comune.mjs';
const a4 = 'Format-A4 (210 x 297 mm)',
  a3 = 'Format-A3 (297 x 420 mm)';
const formati = {
  a6: 'Format-A6 (105 x 148 mm)',
  a5: 'Format-A5 (148 x 210 mm)',
  a4,
  a3,
  70100: 'Format-B1 (700 x 1000 mm)',
};
const carta = 'Paper Type-Classic Demimatt',
  fronte = 'Printing Layout-Front side only printing',
  retro = 'Printing Layout-Front and back side different printing',
  nessuna = 'Lamination-None';
function scelte(id, k) {
  const [f, g] = k.split('|'),
    chiuso = 'Closed Format-' + f.toUpperCase();
  switch (id) {
    case 'biglietti':
      return [
        'Format Type-55 x 85 mm',
        carta,
        'Grammage-350 gsm',
        retro,
        ...(k === 'opaca' ? ['Lamination-Matt double sided'] : []),
      ];
    case 'volantini':
      return [formati[f], retro, carta, 'Grammage-' + g + ' gsm', nessuna];
    case 'pieghevoli':
      return [
        k === 'dl' ? 'Fold-Tri-fold' : 'Fold-Half fold',
        k === 'a4' ? a3 : a4,
        'Printing Orientation-Landscape',
        retro,
        carta,
        'Grammage-170 gsm',
      ];
    case 'locandine':
      return [formati[f], fronte, 'Paper Type-Classic Gloss', 'Grammage-170 gsm', nessuna];
    case 'intestata':
      return ['Format-A4 portrait', 'Paper Type-Classic usomano - Brilliant White uncoated', 'Grammage-90 gsm'];
    case 'buste':
      return [
        k === 'si' ? 'Format-GO280LFSC - 11x23 f' : 'Format-GO270FSC - 11x23',
        'Grammage-90 gsm',
        fronte,
        'Printing Color-CMYK',
      ];
    case 'blocchi':
      return [chiuso, 'Number of sides (cover included)-50', 'Paper Type-Classic usomano', 'Grammage-90 gsm'];
    case 'cartelline':
      return ['Format-FIA001', fronte, 'Substrate-Technodesign 380gsm', 'Lamination-Matt outer only'];
    case 'cataloghi':
      return [
        chiuso,
        'Printing Orientation-Portrait',
        carta,
        'Grammage-170 gsm',
        'Cover Paper Type-Self Cover',
        'Binding Options-Saddle Stitch',
        nessuna,
      ];
    case 'brossura':
      return [
        chiuso,
        'Printing Orientation-Portrait',
        'Cover-Paperback',
        'Paper Type-Classic demimatt',
        'Grammage-130 gsm',
        'Cover Paper Type-Classic Demimatt',
        'Cover Grammage-300 gsm',
        'Lamination-Matt',
      ];
    case 'rollup':
      return ['Model-Roll-Up 85', 'Substrate-Extreme Classic PVC 500 gsm', 'Structure-Roll-Up Cube'];
    case 'forex':
      return ['Substrate-Foamex 5mm', 'Format-Custom', fronte, 'Cut Shape-Rectangular', 'Accessories-None'];
    case 'striscioni':
      return [
        'Substrate_Merch-Extreme Classic PVC 500gsm',
        'Format Type-Custom',
        'Cut Shape-Rectangular',
        'Fastener-Metal Grommets',
        'Fastener Disposition-Left - Top - Right - Bottom',
        'Reinforced edges-Yes',
        'Pole Pocket-None',
      ];
    case 'adesivi':
      return [
        'Paper Type-Monomeric Matt Adhesive Vinyl',
        'Printing White-None',
        'Cut Shape-Square cut edges',
        nessuna,
      ];
    default:
      throw Error('Prodotto fuori paniere');
  }
}
const opzione = (p, v) => p.locator('[data-test="select-' + v + '"]');
const attiva = (p, v) =>
  opzione(p, v).evaluateAll((a) =>
    a.some((e) => e.checked || e.closest('.gallery-item.active') || e.getAttribute('aria-checked') === 'true')
  );
export async function configura(p, id, k) {
  const valori = scelte(id, k);
  for (const v of valori) {
    if (await attiva(p, v)) continue;
    const elenco = opzione(p, v);
    verifica(await elenco.count(), 'Opzione non disponibile ' + v);
    await elenco.first().evaluate((e) => e.click());
    await stabile(p, 1200);
  }
  const n = k.split('|')[1];
  if (id === 'cataloghi') {
    const campo = p.locator('#Number_of_sides_cover_included___LOV');
    if ((await campo.inputValue()) !== n) {
      await campo.selectOption(n);
      await stabile(p, 1200);
    }
    verifica((await campo.inputValue()) === n, 'Numero pagine non confermato');
  }
  if (id === 'brossura') await scrivi(p, '#Number_of_sides_cover_included___LOR', n);
  const prefisso = { forex: 'Trim', striscioni: 'Finished', adesivi: 'Finished_Sheet' }[id];
  if (prefisso) {
    const [l, h] = misura(k);
    await scrivi(p, '#' + prefisso + '_Width___LOR', l);
    await scrivi(p, '#' + prefisso + '_Height___LOR', h);
    verifica(
      Number((await p.locator('#' + prefisso + '_Width___LOR').inputValue()).replace(',', '.')) === l,
      'Base da confermare'
    );
  }
  for (const v of valori) verifica(await attiva(p, v), 'Scelta da confermare ' + v);
}
export function interpreta(righe, riepilogo) {
  const t = pulito(riepilogo);
  verifica(
    /(?:netto lavorazione|iva esclusa|prezz[io] al netto)/.test(t) && !t.includes('iva inclusa'),
    'Verificare imponibile'
  );
  const punti = serie(righe);
  // Confronta la quantità selezionata e il netto del riepilogo, se visibile.
  const q = t.match(/quantità\s+([\d.]+)\b/)?.[1],
    v = t.match(/netto lavorazione\s*€?\s*([\d.]+,\d{2})/)?.[1];
  if (q && v) {
    const r = righe.find((a) => numero(a[0]) === numero(q));
    verifica(r && r.slice(1).some((x) => numero(x) === numero(v)), 'Imponibile non confermato');
  } else verifica(t.includes('iva esclusa') || t.includes('prezzi al netto'), 'Imponibile da confermare');
  return punti;
}
export async function leggi(p, prodotto, k) {
  const { id, url } = prodotto;
  const pagina =
    id === 'biglietti' && k === 'opaca' ? 'https://www.pixartprinting.it/biglietti-da-visita/plastificati/' : url;
  if (p.url().split(/[?#]/)[0] !== pagina) await apri(p, pagina);
  await configura(p, id, k);
  await stabile(p, 1350);
  const griglia = p.locator('.price-grid:visible').first();
  await griglia.waitFor();
  if (await griglia.evaluate((e) => e.matches('.alert-danger') || !!e.querySelector('.alert-danger'))) {
    const avviso = pulito(await griglia.innerText());
    throw Object.assign(Error('Listino temporaneamente non disponibile'), {
      temporaneo:
        avviso.includes('non è possibile caricare i prezzi') && avviso.includes('riprovare tra qualche minuto'),
      interrompi: true,
      soloProdotto: true,
    });
  }
  const righe = await griglia.evaluate((g) => {
    const rr = g.querySelectorAll(
      'tr,[role="row"],.price-row,.price-grid-row,.quantity-row,.grid-row,.row,[data-quantity]'
    );
    return [...rr]
      .filter((e) => e.getClientRects().length)
      .map((e) => {
        const testo = e.innerText.replaceAll('\u00a0', ' ').trim();
        const q = e.dataset.quantity || testo.match(/^(\d+(?:\.\d{3})*)(?:\s|$)/)?.[1];
        const prezzi = [...testo.matchAll(/(?:€\s*[\d.]+,\d{2}|[\d.]+,\d{2}\s*€)/g)].map((m) => m[0]);
        return [q, ...prezzi];
      });
  });
  const t = await p.locator('body').innerText();
  return interpreta(righe, t.split('Seleziona il prezzo').pop().split('Aggiungi al carrello')[0]);
}
