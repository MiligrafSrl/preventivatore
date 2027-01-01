import { apri, stabile, corrisponde, pulito, verifica, scrivi, misura, serie } from './comune.mjs';
function indirizzo({ id, url }, k) {
  const pagine = {
    pieghevoli: {
      dl: 'stampa-online-pieghevoli-brochure/5710-depliant-a4-piegato-in-tre.html',
      a5: 'stampa-online-pieghevoli-brochure/5708-depliant-a4-piegato-a-meta.html',
      a4: 'stampa-online-pieghevoli-brochure/5707-depliant-a3-piegato-a-meta.html',
    },
    cataloghi: { a5: '200-riviste-a5-punto-metallico', a4: '74-stampa-riviste-online-formato-a4-115gr' },
    locandine: { a3: '190-formato-a3', 5070: '191-formato-50x70', 70100: '192-formato-100x70' },
  };
  if (pagine[id]) return 'https://www.stampaprint.net/it/' + pagine[id][k.split('|')[0]];
  return url;
}
const scelte = (id, k) => {
  const [f, g] = k.split('|');
  switch (id) {
    case 'biglietti':
      return {
        selgr_pagine: '350 gr',
        selmisc: k === 'no' ? 'no' : 'plastificazione opaca',
        selpiega: /^taglio squadrato/,
        selfascicoli: 'no',
      };
    case 'pieghevoli':
      return {
        selcarta: 'patinata',
        selgr_pagine: /^170( gr)?$/,
        selfinitura: 'opaca',
        selfascicoli: 'no',
        selcolori: 'piegati',
      };
    case 'locandine':
      return { selcarta: 'patinata', selgr_pagine: /^170( gr)?$/, selcolori: /^solo fronte/ };
    case 'intestata':
      return { selcolori: /^solo fronte/ };
    case 'buste':
      return {
        'FIELD-BUSTE_FORMATO': k === 'si' ? /^11x23 cm. con finestra a destra/ : /^11x23 cm. senza finestra/,
        'FIELD-LATISTAMPA': 'solo fronte',
        'FIELD-BUSTE_COLORI': 'quadricromia',
      };
    case 'blocchi':
      return {
        selformato: k,
        selpagine: '50',
        selmisc: 'rilegatura lato corto',
        selfinitura: /^solo fronte/,
        selpiega: 'senza copertina',
      };
    case 'cartelline':
      return {
        selrilegatura: '6,3 mm',
        selcolori: 'solo esterno',
        selcarta: 'patinata',
        selgr_pagine: '350 gr',
        selmisc: 'plast. opaca esterno',
      };
    case 'cataloghi':
      return {
        selgr_copertina: /^patinata 170/,
        selgr_pagine: /^170( gr)?$/,
        selmisc: 'no',
        selpagine: g,
        selfinitura: 'opaca',
      };
    case 'libri':
      return {
        'FIELD-FORMATO': new RegExp('^' + f + ' verticale'),
        'FIELD-CARTA': '80 gr usomano',
        'FIELD-COLORE_PAGINE_INTERNE': 'bianco e nero',
        'FIELD-PLASTIFICA_COPERTINA': 'opaca',
        'FIELD-COPERTINA_ALETTE': 'no',
      };
    case 'rollup':
      return { 'FIELD-TIPO_ROLLUP': /^base 80x200/, 'FIELD-CONFIGURAZIONE_ROLLUP': /^struttura \+ telo pvc 510/ };
    case 'striscioni':
      return {
        'FIELD-MAT_STRISCIONE': /^pvc 510/,
        'FIELD-LATISTAMPA': 'solo fronte',
        'FIELD-RINFORZO': 'rinforzo perimetrale',
        'FIELD-OCCHIELLO': 'occhielli ogni 50 cm',
      };
    case 'forex':
      return {
        'FIELD-MATERIALE_PANNELLO': 'forex pvc 5mm',
        'FIELD-STAMPA_PANNELLO': 'solo fronte',
        'FIELD-TAGLIOSAGOMATO': 'taglio squadrato',
        'FIELD-FORI': 'nessuno',
      };
    case 'adesivi':
      return { 'FIELD-MATERIALE_ADESIVI': 'vinile monomerico' };
    default:
      throw Error('Prodotto fuori paniere');
  }
};
const attuale = (p, n) =>
  p
    .locator('#' + n + ' .valuer')
    .first()
    .textContent();
async function imposta(p, n, t) {
  if (corrisponde(await attuale(p, n), t)) return;
  const gruppo = p.locator('#' + n),
    opzioni = gruppo.locator('..').locator('input.opzione:not(:disabled)');
  const etichette = await opzioni.evaluateAll((a) =>
    a.map((e) => e.dataset.label || e.closest('label')?.innerText)
  );
  const ix = etichette.findIndex((x) => corrisponde(x, t));
  verifica(ix >= 0, n + ' · valore non offerto ' + t);
  await opzioni.nth(ix).evaluate((e) => e.click());
  await stabile(p, 930);
  verifica(corrisponde(await attuale(p, n), t), n + ' da confermare');
}
async function volantini(p, k) {
  const [f, g] = k.split('|');
  const formato = p.locator('[data-sp-field=formato] .sp-swatch[title="' + f.toUpperCase() + '"]');
  const ok = () => formato.evaluate((e) => e.classList.contains('is-selected'));
  if (!(await ok())) {
    await formato.click();
    await stabile(p);
  }
  const carta = p.locator('[data-sp-field=carta]');
  const etichetta = () => carta.locator('[data-sp-dropdown-value]').first().innerText();
  const cercata = 'patinata - ' + g + ' gr - opaca';
  if (pulito(await etichetta()) !== cercata) {
    await carta.locator('[data-sp-dropdown-toggle]').click();
    const op = p.locator('[data-sp-paper-family="Carte Patinate"].is-selected').first();
    for (const [selettore, label] of [
      ['[data-sp-paper-weight]', g + ' gr'],
      ['[data-sp-paper-finish]', 'Opaca'],
    ]) {
      if (!(await op.isVisible())) await carta.locator('[data-sp-dropdown-toggle]').click();
      const s = op.locator(selettore);
      if ((await s.evaluate((e) => e.options[e.selectedIndex].textContent)) !== label) {
        await s.selectOption({ label });
        await stabile(p, 1500);
      }
    }
    if (await op.isVisible())
      await op
        .locator('.sp-paper__name')
        .first()
        .click({ timeout: 1000 })
        .catch(() => op.click());
    await stabile(p, 1700);
  }
  verifica((await ok()) && pulito(await etichetta()) === cercata, 'Controllare carta e formato del volantino');
  const scelta = (n) =>
    p
      .locator('[data-sp-field=' + n + '] [data-sp-dropdown-value]')
      .first()
      .textContent();
  verifica(
    pulito(await scelta('colori')) === 'fronte e retro a colori' && pulito(await scelta('misc')) === 'no',
    'Verificare colori e plastificazione'
  );
  await p.locator('.sp-price-matrix__cell .sp-price__value').first().waitFor();
  return serie(
    await p
      .locator('.sp-price-matrix__quantity')
      .evaluateAll((celle) =>
        celle.map((x) => [
          x.textContent,
          ...[...x.parentNode.querySelectorAll('.sp-price__value')].map((e) => e.textContent),
        ])
      )
  );
}
async function tabella(p) {
  const righe = p.locator('tr.prezzo:visible');
  await righe.first().waitFor();
  return serie(
    await righe.evaluateAll((rr) =>
      rr.map((r) => [
        r.querySelector('.copie')?.textContent,
        ...[...r.querySelectorAll('td.bl')]
          .filter((c) => c.getClientRects().length)
          .map((e) => e.querySelector('span[id^="p"]')?.textContent),
      ])
    )
  );
}
export async function leggi(p, prodotto, k, q) {
  const { id } = prodotto,
    url = indirizzo(prodotto, k);
  if (p.url() !== url) await apri(p, url);
  const configuratore = p
    .locator(id === 'volantini' ? '[data-sp-field=formato]' : 'input.opzione, .valuer')
    .first();
  if (!(await configuratore.count())) {
    await configuratore.waitFor({ state: 'attached', timeout: 4500 }).catch(() => {});
    if (!(await configuratore.count())) {
      const testo = pulito(await p.locator('body').innerText());
      const messaggio =
        /captcha|verify you are human|richiesta bloccata|access denied|robot|are you human|verifica di sicurezza|just a moment/.test(
          testo
        )
          ? 'Richiesta interattiva del sito'
          : /manutenzione|maintenance|servizio temporaneamente/.test(testo)
            ? 'Sito in manutenzione'
            : !new URL(p.url()).pathname.startsWith('/it/')
              ? 'Pagina italiana non disponibile'
              : new URL(p.url()).pathname !== new URL(url).pathname
                ? 'Prodotto reindirizzato'
                : testo.length < 100
                  ? 'Pagina senza contenuto'
                  : 'Configuratore non presente nella pagina';
      throw Object.assign(Error(messaggio), {
        interrompi: true,
        temporaneo: messaggio === 'Pagina senza contenuto' && !testo,
      });
    }
  }
  if (id === 'volantini') return volantini(p, k);
  const campi = Object.entries(scelte(id, k));
  for (const [n, t] of campi) await imposta(p, n, t);
  if (['forex', 'striscioni', 'adesivi'].includes(id)) {
    const [l, h] = misura(k);
    await scrivi(p, '#WIDTH', l);
    await scrivi(p, '#HEIGHT', h);
  }
  if (id === 'libri') await scrivi(p, '#PAGINE', Number(k.split('|')[1]));
  for (const [n, t] of campi) verifica(corrisponde(await attuale(p, n), t), n + ' da confermare');
  if (!['libri', 'rollup', 'striscioni', 'forex', 'adesivi'].includes(id)) return tabella(p);
  const prezzi = [];
  for (const n of q) {
    await scrivi(p, '#COPY', n);
    await stabile(p, 460);
    const x = await tabella(p);
    verifica(x.length === 1 && (!prezzi.length || prezzi.at(-1)[1] !== x[0][1]), 'Prezzo non aggiornato per ' + n);
    prezzi.push([n, x[0][1]]);
  }
  return serie(prezzi);
}
