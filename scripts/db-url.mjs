// Lê SUPABASE_DB_URL do .env da raiz e devolve a URL com usuário/senha percent-encoded
// (senhas com #, @, / etc. quebram o parser de URL se não forem codificadas).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadRootEnv() {
  try {
    const text = readFileSync(path.join(root, '.env'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]] !== undefined) continue;
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch {
    // sem .env: depende das variáveis já exportadas
  }
}

export function getDbUrl() {
  loadRootEnv();
  const raw = process.env.SUPABASE_DB_URL;
  if (!raw) throw new Error('SUPABASE_DB_URL não definido (veja .env.example)');
  const m = raw.match(/^(postgres(?:ql)?:\/\/)([^:/]+):(.*)@([^@]+)$/);
  if (!m) return raw;
  const [, scheme, user, pass, rest] = m;
  const enc = (s) => encodeURIComponent(safeDecode(s));
  return `${scheme}${enc(user)}:${enc(pass)}@${rest}`;
}

function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  process.stdout.write(getDbUrl());
}
