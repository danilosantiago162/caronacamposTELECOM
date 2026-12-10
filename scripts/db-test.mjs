// Roda os testes SQL (pgTAP) contra o banco do SUPABASE_DB_URL, sem Docker.
// Cada arquivo roda numa transação própria: BEGIN; _helpers.sql; <arquivo>; ROLLBACK.
// Nada persiste no banco. Arquivos *.concurrency.mjs rodam como módulos Node (precisam de 2 conexões).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import { getDbUrl } from './db-url.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testsDir = path.join(root, 'supabase', 'tests');
const filter = process.argv[2];
const helpers = readFileSync(path.join(testsDir, '_helpers.sql'), 'utf8');
const files = readdirSync(testsDir)
  .filter((f) => !f.startsWith('_') && (f.endsWith('.test.sql') || f.endsWith('.concurrency.mjs')))
  .filter((f) => !filter || f.includes(filter))
  .sort();

const connectionString = getDbUrl();
let failures = 0;

for (const file of files) {
  console.log(`\n# ${file}`);
  if (file.endsWith('.mjs')) {
    const mod = await import(pathToFileURL(path.join(testsDir, file)).href);
    try {
      await mod.default({ connectionString, helpers, pg });
      console.log('ok - concorrência');
    } catch (err) {
      failures++;
      console.log(`not ok - ${err.message}`);
    }
    continue;
  }
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query('begin');
    await client.query('create extension if not exists pgtap with schema extensions');
    await client.query(helpers);
    const results = await client.query(readFileSync(path.join(testsDir, file), 'utf8'));
    const lines = (Array.isArray(results) ? results : [results])
      .flatMap((r) => r.rows ?? [])
      .map((row) => String(Object.values(row)[0] ?? ''))
      .filter((l) => l !== '');
    for (const line of lines) {
      console.log(line);
      if (/^\s*not ok/.test(line) || /^# Looks like you planned/.test(line)) failures++;
    }
  } catch (err) {
    failures++;
    console.log(`not ok - erro SQL: ${err.message}${err.where ? `\n#   ${err.where}` : ''}`);
  } finally {
    await client.query('rollback').catch(() => {});
    await client.end();
  }
}

console.log(failures ? `\nFALHOU: ${failures} problema(s)` : '\nTodos os testes passaram.');
process.exit(failures ? 1 : 0);
