// gen types usa a Management API (--project-id): não precisa de Docker.
// Wrapper do Supabase CLI que injeta a URL do banco (com senha codificada) do .env da raiz.
//   node scripts/supabase.mjs db push --yes
//   node scripts/supabase.mjs gen types   -> packages/shared/src/database.types.ts
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbUrl } from './db-url.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dbUrl = getDbUrl();

function run(cliArgs, opts = {}) {
  const res = spawnSync('supabase', cliArgs, {
    cwd: root,
    shell: process.platform === 'win32',
    encoding: 'utf8',
    ...opts,
  });
  if (res.status !== 0) {
    process.stderr.write(res.stderr ?? '');
    process.exit(res.status ?? 1);
  }
  return res;
}

if (args[0] === 'gen' && args[1] === 'types') {
  const res = run(
    [
      'gen',
      'types',
      'typescript',
      '--project-id',
      process.env.SUPABASE_PROJECT_REF,
      '--schema',
      'public',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const out = path.join(root, 'packages', 'shared', 'src', 'database.types.ts');
  writeFileSync(out, res.stdout.replace(/\r\n/g, '\n'));
  console.log(`Tipos gerados em ${path.relative(root, out)}`);
} else {
  run([...args, '--db-url', `"${dbUrl}"`], { stdio: 'inherit' });
}
