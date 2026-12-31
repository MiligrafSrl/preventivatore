import { apri, stabile, corrisponde, verifica, scrivi, misura, serie } from './comune.mjs';
const formato = { a6: '10,5x14,8 cm', a5: '14,8x21 cm', a4: '21x29,7 cm', a3: '29,7x42 cm', 70100: '70x100 cm' };
const fronte = '4 colori solo fronte',
  retro = '4 colori fronte/retro';
const base = { carta: 'Patinata lucida', grammature: '170 gr.' };
function scelte(id, k) {
  const [f, g] = k.split('|');
  switch (id) {
    case 'biglietti':
      return {
        formatinonfoliati: '8,5x5,5 cm',
        carta: 'Patinata opaca',
        grammature: '350 gr.',
        coloristampa: retro,
        plastificazione: k === 'no' ? 'Nessuna' : 'Opaca fronte/retro',
        verniciatura: 'Nessuna',
        stampaacaldo: 'Nessuna',
      };
    case 'volantini':
      return {
        formatinonfoliati: formato[f],
        ...base,
        grammature: g + ' gr.',
        coloristampa: retro,
        plastificazione: 'Nessuna',
      };
    case 'pieghevoli':
      return {
        piega: k === 'dl' ? /^2 pieghe portafoglio/ : /^1 piega libro/,
        formatinonfoliati: k === 'a4' ? /^29,7x42 cm/ : /^21x29,7 cm/,
        ...base,
        coloristampa: retro,
        allestimento: 'Piegato e fornito chiuso',
      };
    case 'locandine':
      return { formatinonfoliati: formato[k], ...base, coloristampa: fronte };
    case 'intestata':
      return {
        formatinonfoliati: formato.a4,
        carta: 'Usomano bianca',
        grammature: '90 gr.',
        coloristampa: fronte,
      };
    case 'buste':
      return {
        formatinonfoliati: '11x23 cm',
        coloristampa: fronte,
        allestimentobuste: (k === 'si' ? 'con' : 'senza') + ' finestra con strip',
      };
    case 'blocchi':
      return {
        formatifoliati: formato[k],
        numerofogli: '50',
        carta: 'Usomano bianca',
        grammature: '90 gr.',
        coloristampa: fronte,
        allestimento: 'Incollato su lato corto',
      };
    case 'cartelline':
      return {
        formatinonfoliati: '22x31 cm',
        carta: 'Patinata opaca',
        grammature: '350 gr.',
        coloristampa: fronte,
        plastificazione: 'Opaca solo fronte',
      };
    case 'cataloghi':
      return {
        formatifoliati: formato[f],
        allestimento: 'Punto metallico',
        tipocopertina: 'Autocopertinato',
        ...base,
        coloristampa: retro,
      };
    case 'brossura':
    case 'libri':
      return {
        formatifoliati: formato[f],
        allestimento: 'Brossura fresata',
        carta: id === 'libri' ? 'Usomano bianca' : 'Patinata lucida',
        grammature: id === 'libri' ? '90 gr.' : '135 gr.',
        coloristampa: id === 'libri' ? /^1 colore fronte\/retro/ : retro,
        tipocopertina: 'Con copertina',
        grammaturecopertina: '300 gr.',
        coloristampacopertina: retro,
        plastificazionecopertina: 'Opaca solo fronte',
      };
    case 'rollup':
      return { modello: 'Monofacciale', formati_esterni: '85x200 cm' };
    case 'striscioni':
      return {
        formati_esterni: k + ' cm',
        carta: 'PVC da 510 gr.',
        finitura: 'Orlatura e occhielli su tutti i lati',
      };
    case 'adesivi':
      return { modalitataglio: 'Squadrato', carta: 'PVC adesivo monomerico lucido', laminazione: 'Nessuna' };
    default:
      throw Error('Prodotto fuori paniere');
  }
}
const selezioni = (p) =>
  p.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('input[type=radio]:checked:not([name=price])')].map((e) => [
        e.name,
        e.labels[0]?.textContent.trim().split('\n')[0],
      ])
    )
  );
async function seleziona(p, n, t) {
  const input = p.locator('input[name="' + n + '"]');
  const opzioni = await input.evaluateAll((els) =>
    els.map((e) => ({
      x: e.labels[0]?.textContent.trim().split('\n')[0],
      scelta: e.checked,
      attiva: !!e.labels[0]?.getClientRects().length,
    }))
  );
  const i = opzioni.findIndex((a) => corrisponde(a.x, t) && a.attiva);
  verifica(i !== -1, n + ' · valore non offerto ' + t);
  if (opzioni[i].scelta) return;
  const etichetta = await input.nth(i).getAttribute('id');
  await p.locator('label[for="' + etichetta + '"]').dispatchEvent('click');
  await stabile(p);
}
export async function leggi(p, prodotto, k) {
  const { id } = prodotto;
  let url = prodotto.url;
  if (id === 'pieghevoli' && k !== 'dl')
    url = 'https://www.4graph.it/depliant-pieghevoli/depliant-pieghevoli-2-ante-4-facciate';
  if (id === 'locandine' && k === '70100') url = 'https://www.4graph.it/manifesti-e-locandine/poster';
  if (p.url().split(/[?#]/)[0] !== url) await apri(p, url);
  await p.locator('.configurator-table__form-control-label').first().waitFor({ state: 'attached' });
  const campi = scelte(id, k);
  for (const [n, t] of Object.entries(campi)) await seleziona(p, n, t);
  if (['libri', 'cataloghi', 'brossura'].includes(id))
    await scrivi(p, 'input[name=numeropagine]', k.split('|')[1]);
  if (id === 'adesivi') {
    const [l, h] = misura(k);
    await scrivi(p, 'input[name=formatinonfoliati_custom_width]', l);
    await scrivi(p, 'input[name=formatinonfoliati_custom_height]', h);
  }
  await stabile(p, 1000);
  const scelti = await selezioni(p);
  for (const [n, t] of Object.entries(campi)) verifica(corrisponde(scelti[n], t), n + ' da confermare');
  const dati = await p.evaluate(() => {
    const t = document.querySelector('.configurator-table');
    return [...t.querySelectorAll('.configurator-table__colfix [data-quantity-id]')].map((c) => {
      const celle = t.querySelectorAll(
        '.configurator-table__content [data-quantity-id="' +
          c.dataset.quantityId +
          '"] .configurator-table__form-control-label'
      );
      return [
        c.textContent.trim(),
        ...[...celle].map((l) => {
          const x = l.cloneNode(true);
          x.querySelectorAll('s,del').forEach((e) => e.remove());
          return x.textContent.trim();
        }),
      ];
    });
  });
  return serie(dati);
}
