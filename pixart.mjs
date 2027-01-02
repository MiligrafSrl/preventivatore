// Legge la griglia pubblica e verifica il prezzo finale della tiratura selezionata.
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
      return [
        formati[f],
        fronte,
        f === '70100' ? carta : 'Paper Type-Classic Gloss',
        'Grammage-170 gsm',
        nessuna,
      ];
    case 'intestata':
      return [
        'Format-A4 portrait',
        'Paper Type-Classic usomano - Brilliant White uncoated',
        'Grammage-90 gsm',
      ];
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
function dimensioni(id, k) {
  const prefisso = { forex: 'Trim', striscioni: 'Finished', adesivi: 'Finished_Sheet' }[id];
  if (!prefisso) return [];
  const [l, h] = misura(k);
  const campi = [
    ['#' + prefisso + '_Width___LOR', l],
    ['#' + prefisso + '_Height___LOR', h],
  ];
  // Il configuratore può mantenere gli occhielli del formato precedente.
  // Usiamo il numero proposto per ciascuna misura partendo da un prodotto nuovo.
  if (id === 'striscioni') {
    const occhielli = { '200x100': 4, '300x100': 6, '250x200': 4 }[k];
    verifica(occhielli, 'Verificare il numero di occhielli');
    campi.push(['#Fastener_Count___LOR', occhielli]);
  }
  return campi;
}
async function controllaMisure(p, id, k) {
  for (const [campo, valore] of dimensioni(id, k)) {
    verifica(
      Number((await p.locator(campo).inputValue()).replace(',', '.')) === valore,
      'Misure o accessori modificati'
    );
  }
}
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
  for (const [campo, valore] of dimensioni(id, k)) await scrivi(p, campo, valore);
  await controllaMisure(p, id, k);
  for (const v of valori) verifica(await attiva(p, v), 'Scelta da confermare ' + v);
}
// Ogni colonna di consegna può mostrare il prezzo barrato e quello scontato.
// L'ultima cifra è l'offerta applicata. Il minimo si calcola solo fra le offerte finali.
const euro = (testo) => pulito(testo).match(/[\d.]+,\d{2}\s*€/g) || [];
export function interpreta(righe, riepilogo, attesa) {
  const t = pulito(riepilogo);
  verifica(!t.includes('iva inclusa'), 'Verificare imponibile');
  const q = numero(t.match(/quantità\s+([\d.]+)\b/)?.[1]);
  verifica(Number.isSafeInteger(q) && q > 0 && (attesa == null || q === attesa), 'Tiratura non confermata');
  const primaIVA = t.split(/\biva\s*\d+\s*%/)[0];
  const [lavoro, trasporto] = primaIVA.split('addebito spese di trasporto');
  verifica(
    trasporto == null || pulito(trasporto) === 'spedizioni gratis',
    'Verificare le spese di trasporto'
  );
  const netto = lavoro.match(/netto lavorazione\s*€?\s*([\d.]+,\d{2})/)?.[1];
  const sconto = lavoro.match(/prezzo\s+sconto\s+(.+)/)?.[1];
  const offerta = euro(sconto);
  verifica(netto != null || offerta.length >= 2, 'Prezzo finale non disponibile');
  const v = numero(netto ?? offerta.at(-1));
  const r = righe.find((a) => numero(a[0]) === q);
  verifica(v > 0 && r?.slice(1).some((x) => numero(x) === v), 'Imponibile non confermato');
  return serie(righe);
}
export function interpretaGriglia({ modo, quantita, celle, riepilogo }, attesa) {
  verifica(pulito(modo) === 'senza iva', 'La tabella non è al netto dell’IVA');
  const q = pulito(quantita).match(/\d+(?:\.\d{3})*/g) || [];
  verifica(
    q.length && q.length === celle.length && new Set(q.map(numero)).size === q.length,
    'Righe non allineate'
  );
  const righe = celle.map((riga, i) => {
    const importi = riga.map((c) => euro(c).at(-1)).filter(Boolean);
    verifica(importi.length, 'Prezzi ancora in caricamento');
    return [q[i], ...importi];
  });
  verifica(/\biva\s*\d+\s*%/.test(pulito(riepilogo)), 'Riepilogo ancora in caricamento');
  return interpreta(righe, riepilogo, attesa);
}
async function tabella(p, griglia, attesa) {
  await stabile(p, 1350);
  await griglia.waitFor();
  if (await griglia.evaluate((e) => e.matches('.alert-danger') || !!e.querySelector('.alert-danger'))) {
    const avviso = pulito(await griglia.innerText());
    throw Object.assign(Error('Listino temporaneamente non disponibile'), {
      temporaneo:
        avviso.includes('non è possibile caricare i prezzi') &&
        avviso.includes('riprovare tra qualche minuto'),
      interrompi: true,
      soloProdotto: true,
    });
  }
  await griglia.locator('.cells-row .cell-price:visible').first().waitFor();
  await p
    .locator('.recap-body-upper:visible')
    .filter({ hasText: /IVA\s*\d+%/i })
    .first()
    .waitFor();
  const dati = await griglia.evaluate((g) => {
    const visibili = (nodo, selettore) =>
      [...nodo.querySelectorAll(selettore)].filter(
        (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'
      );
    return {
      modo: visibili(g, 'button.active')[0]?.innerText,
      quantita: visibili(g, '.quantities-column')[0]?.innerText || '',
      celle: visibili(g, '.cells-row').map((r) => visibili(r, '.cell-price').map((c) => c.innerText)),
      riepilogo: visibili(document, '.recap-body-upper')[0]?.innerText,
    };
  });
  return interpretaGriglia(dati, attesa);
}
export async function leggi(p, prodotto, k, richieste = []) {
  const { id, url } = prodotto;
  const pagina =
    id === 'biglietti' && k === 'opaca'
      ? 'https://www.pixartprinting.it/biglietti-da-visita/plastificati/'
      : url;
  if (p.url().split(/[?#]/)[0] !== pagina) await apri(p, pagina);
  await configura(p, id, k);
  const griglia = p.locator('.price-grid:visible').first();
  let punti = await tabella(p, griglia);
  const altre = griglia.getByRole('button', { name: 'Altre quantità', exact: true });
  const manca = (n) => !punti.some(([q]) => q === n);
  if (richieste.some(manca) && (await altre.isVisible())) {
    await altre.click();
    const estesa = await tabella(p, griglia);
    verifica(estesa.length > punti.length, 'Espansione quantità non confermata');
    punti = serie([...punti, ...estesa]);
  }
  // Il grande formato può esporre una sola tiratura per volta.
  const manuale = 'input[data-test="custom-quantity-item"]:visible';
  if (await p.locator(manuale).isVisible()) {
    for (const n of richieste) {
      if (!manca(n)) continue;
      await scrivi(p, manuale, n);
      punti = serie([...punti, ...(await tabella(p, griglia, n))]);
    }
  }
  for (const v of scelte(id, k)) verifica(await attiva(p, v), 'Opzione modificata durante il calcolo');
  await controllaMisure(p, id, k);
  return punti;
}
