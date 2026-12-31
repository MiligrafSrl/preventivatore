import { apri, stabile, corrisponde, pulito, verifica, serie } from './comune.mjs';
const a4 = /^din a4 \(/,
  a5 = /^din a5 \(/,
  a6 = /^din a6 \(/;
const formati = { a4, a5, a6 },
  retro = /^4\/4 colori/,
  fronte = /^4\/0 colori/,
  nessuna = /^nessuna rifinitura/;
function passi(id, k) {
  const [f, g] = k.split('|');
  switch (id) {
    case 'biglietti':
      return [
        /^formato orizzontale 8,5 x 5,5 cm$/,
        'carta patinata',
        '350 g carta patinata opaca',
        k === 'no' ? nessuna : 'plastificazione opaca su fronte/retro',
        retro,
        '1 motivo',
      ];
    case 'volantini':
      return ['formato DIN', formati[f], g + ' g carta patinata opaca', nessuna, retro];
    case 'pieghevoli':
      return k === 'dl'
        ? ['formato verticale', /^din lungo \(/, '6', 'opaco', /^170 g carta patinata opaca/, nessuna, retro]
        : ['formato verticale', formati[k], 'lato lungo', 'opaca', /^170 g carta patinata opaca/, nessuna, retro];
    case 'intestata':
      return [a4, '90 g carta offset bianca', nessuna, fronte, 'senza angoli arrotondati', '1 motivo'];
    case 'buste':
      return ['DIN lungo (22 x 11 cm)', '90 g carta offset bianca', nessuna, fronte];
    case 'blocchi':
      return [
        'formato verticale, legatura in alto',
        formati[k],
        '50 fogli',
        '80 g carta offset bianca',
        fronte,
        'senza angoli arrotondati',
      ];
    case 'cartelline':
      return [/^adatte per din a4/, '300 g carta patinata opaca', 'plastificazione opaca sul fronte', fronte];
    case 'rollup':
      return ['85 x 200 cm', '195 µm pellicola in pp', 'struttura color argento'];
    case 'striscioni':
      return [
        k.replace('x', ' x ') + ' cm',
        /^orlatura e occhielli lungo tutto il perimetro/,
        '500 g telo in pvc',
        fronte,
      ];
    case 'forex':
      return [k.replace('x', ' x ') + ' cm', '5 mm', fronte, 'nessuna finitura'];
    default:
      throw Error('Prodotto fuori paniere');
  }
}
async function guidato(p, id, k) {
  const op = p.locator('.configurator__value:visible');
  const scelte = [];
  for (const test of passi(id, k)) {
    await p.locator('.configurator__value:visible, .price-table__row:visible').first().waitFor();
    if (await p.locator('.price-table__row:visible').count()) break;
    const alternative = (await op.allInnerTexts()).map(pulito);
    const x = alternative.findIndex((s) => corrisponde(s, test));
    verifica(x >= 0, 'Passaggio ' + (scelte.length + 1) + ' · opzione assente ' + test);
    scelte.push(alternative[x]);
    await op.nth(x).locator('p').first().click();
    await stabile(p, 1250);
  }
  const tabella = p.locator('.price-table__row:visible');
  await tabella.first().waitFor();
  const t = pulito(await p.locator('body').innerText());
  verifica(
    t.includes('iva escl.') && t.includes('standard') && t.indexOf('iva escl.') < t.indexOf('iva incl.'),
    'Verificare imponibile'
  );
  const corpo = await p.locator('body').innerText();
  const riepilogo = pulito(corpo.split(/\nIl tuo prodotto\s*\n/i)[1]?.split('Non hai trovato')[0]);
  verifica(
    scelte.every((x) => riepilogo.includes(x)),
    'Configurazione da confermare'
  );
  return serie(
    await tabella.evaluateAll((rr) =>
      rr.flatMap((r) => {
        const celle = r.querySelectorAll('[data-delivery-type=standard][data-quantity]');
        if (celle.length !== 2) return [];
        return [[celle[0].dataset.quantity, celle[0].querySelector('.sales-price')?.textContent]];
      })
    )
  );
}
async function menu(p, n, i, valore) {
  const campo = p.locator('.fake-dropdown-trigger.show-for-medium[data-toggle^="' + n + '-"]:visible').nth(i);
  const ok = async () => corrisponde(await campo.innerText(), valore);
  if (await ok()) return;
  const rif = await campo.getAttribute('data-toggle');
  await campo.click();
  const voci = p.locator('[id="' + rif + '"]:visible [id^="' + rif + '__"]:visible');
  await voci.first().waitFor();
  const ix = (await voci.allInnerTexts()).findIndex((s) => corrisponde(s, valore));
  verifica(ix >= 0, 'Opzione assente ' + n + ' ' + valore);
  await voci.nth(ix).locator('a').first().click();
  await stabile(p, 1200);
  verifica(await ok(), n + ' da confermare');
}
async function completo(p, id, k) {
  const [f, g] = k.split('|'),
    rivista = id === 'cataloghi';
  const formato =
    f === '70100'
      ? /^70 x 100 cm verticale/
      : f === '5070'
        ? /^50 x 70 cm verticale/
        : new RegExp('^din ' + f + ' verticale');
  const carta = /^170 g\/m² carta patinata opaca/;
  await menu(p, 'format', 0, formato);
  if (rivista) {
    await menu(p, 'folding', 0, '4 facciate');
    const pagine = Number(g) - 4;
    await menu(p, 'pageCount', 0, new RegExp('^' + pagine + '(?: |$)'));
  }
  for (let i = 0; i < (rivista ? 2 : 1); i++) {
    await menu(p, 'material', i, carta);
    await menu(p, 'finishing', i, nessuna);
    await menu(p, 'chromaticity', i, rivista ? retro : fronte);
  }
  const t = pulito(await p.locator('body').innerText());
  verifica(t.includes('iva escl.') && t.indexOf('iva escl.') < t.indexOf('iva incl.'), 'Verificare imponibile');
  if (rivista) verifica(t.includes('(' + g + ' facciate in totale)'), 'Controllare numero di facciate');
  const rr = p.locator('[data-testid="quantity-selection__option"]:visible');
  await rr.first().waitFor();
  return serie(
    await rr.evaluateAll((a) =>
      a.map((e) => [e.id.split('__')[1], e.querySelector('.text-right span')?.innerText])
    )
  );
}
export async function leggi(p, prodotto, k) {
  const { id, url } = prodotto;
  if (id === 'locandine' || id === 'cataloghi') {
    if (p.url().split(/[?#]/)[0] !== url) await apri(p, url);
    return completo(p, id, k);
  }
  const pagina =
    id === 'pieghevoli' && k !== 'dl' ? 'https://www.flyeralarm.com/it/p/pieghevoli-1-piega-4311399.html' : url;
  if (p.url() !== 'about:blank') await p.goto('about:blank');
  await apri(p, pagina);
  return guidato(p, id, k);
}
