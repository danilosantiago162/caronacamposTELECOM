// Aplica supabase/seed.sql no banco do SUPABASE_DB_URL (dev!) numa única transação e,
// em seguida, envia ao Storage as imagens de exemplo dos documentos do seed.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { getDbUrl } from './db-url.mjs';
import { documentPng } from './placeholder-png.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sql = readFileSync(path.join(root, 'supabase', 'seed.sql'), 'utf8');
const client = new pg.Client({ connectionString: getDbUrl() });
await client.connect();
let seedDocs = [];
try {
  await client.query('begin');
  await client.query(sql);
  await client.query('commit');
  const { rows } = await client.query(
    `select d.storage_path, d.type::text, u.email
       from public.documents d join auth.users u on u.id = d.user_id
      where d.storage_path like '%/seed-%.png'`,
  );
  seedDocs = rows;
  console.log('Seed aplicado. Usuários dev.*@ufrj.br / dev.*@poli.ufrj.br — senha: Carona123');
} catch (err) {
  await client.query('rollback');
  console.error(`Falha no seed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}

// Arquivos dos documentos: cada usuário envia na própria pasta (mesmas policies do app).
const envFile = path.join(root, 'apps', 'mobile', '.env');
if (seedDocs.length && existsSync(envFile)) {
  process.loadEnvFile(envFile);
  const { createClient } = await import('@supabase/supabase-js');
  const accent = { rg: '#1F9D61', cnh: '#2563EB', enrollment: '#1B2A4E' };
  const byUser = Map.groupBy(seedDocs, (d) => d.email);
  let uploaded = 0;
  for (const [email, docs] of byUser) {
    const c = createClient(
      process.env.EXPO_PUBLIC_SUPABASE_URL,
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false } },
    );
    const { error: loginError } = await c.auth.signInWithPassword({ email, password: 'Carona123' });
    if (loginError) {
      console.warn(`Arquivos de ${email} não enviados: ${loginError.message}`);
      continue;
    }
    for (const d of docs) {
      const { error } = await c.storage
        .from('documents')
        .upload(d.storage_path, documentPng({ accent: accent[d.type] }), {
          contentType: 'image/png',
        });
      if (!error) uploaded++;
      else if (!/exists|duplicate/i.test(error.message))
        console.warn(`Falha ao enviar ${d.storage_path}: ${error.message}`);
    }
  }
  console.log(
    `Arquivos de exemplo dos documentos: ${uploaded} enviado(s), ${seedDocs.length - uploaded} já existia(m).`,
  );
}
