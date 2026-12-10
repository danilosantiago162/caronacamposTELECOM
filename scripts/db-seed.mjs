// Aplica supabase/seed.sql no banco do SUPABASE_DB_URL (dev!) numa única transação.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { getDbUrl } from './db-url.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sql = readFileSync(path.join(root, 'supabase', 'seed.sql'), 'utf8');
const client = new pg.Client({ connectionString: getDbUrl() });
await client.connect();
try {
  await client.query('begin');
  await client.query(sql);
  await client.query('commit');
  console.log('Seed aplicado. Usuários dev.*@ufrj.br / dev.*@poli.ufrj.br — senha: Carona123');
} catch (err) {
  await client.query('rollback');
  console.error(`Falha no seed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
