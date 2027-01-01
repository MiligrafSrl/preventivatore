// Il token temporaneo è disponibile solo in questo passaggio, senza browser né dipendenze npm.
import fs from 'node:fs';
import { unisci, seleziona } from './unisci.mjs';
import path from 'node:path';
const repo = process.env.GITHUB_REPOSITORY;
if (!repo || !process.env.GH_TOKEN || process.env.GITHUB_REF !== 'refs/heads/main')
  throw Error('Pubblicare da main con il flusso di raccolta');
const link = 'https://api.github.com/repos/' + repo + '/contents/prezzi.json';
async function github(metodo, query, corpo) {
  const r = await fetch(link + query, {
    method: metodo,
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + process.env.GH_TOKEN,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error('GitHub · risposta ' + r.status);
  return r.json();
}
const { sha, content } = await github('GET', '?ref=prezzi');
const precedente = JSON.parse(Buffer.from(content, 'base64'));
const scelta = process.env.FONTE_RICHIESTA || 'tutte';
const letture = {};
for (const id of seleziona(scelta)) {
  const f = path.join(process.argv[2], id + '.json');
  try {
    const s = fs.lstatSync(f);
    if (s.isFile() && s.size < 240000) letture[id] = JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    console.warn('Lettura non disponibile per ' + id);
  }
}
const { nuovo, riepilogo } = unisci(precedente, letture, Math.floor(Date.now() / 1000), scelta);
const righe = [
  '## Controllo dei prezzi online',
  '',
  'Tipografia | Aggiornati | Previsti | Trattenuti per verifica',
  '--- | ---: | ---: | ---:',
  ...riepilogo.map((x) => [x.id, x.rilevati, x.attesi, x.trattenuti].join(' | ')),
];
console.log(righe.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, righe.join('\n') + '\n');
if (!riepilogo.some((x) => x.rilevati > 0))
  throw Error('Nessuna fonte consultabile. Conservato il listino precedente.');
await github('PUT', '', {
  message:
    'Rilevazione dei prezzi online del ' +
    new Date().toISOString().slice(0, 10) +
    (scelta === 'tutte' ? '' : ' · ' + scelta),
  branch: 'prezzi',
  sha,
  content: Buffer.from(JSON.stringify(nuovo) + '\n').toString('base64'),
});
for (const { id, rilevati, attesi } of riepilogo)
  if (rilevati !== attesi) console.log('::warning::' + id + ' · ' + rilevati + ' prezzi aggiornati su ' + attesi);
