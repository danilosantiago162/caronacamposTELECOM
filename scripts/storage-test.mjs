// Testa as policies do Storage pela API real, com os usuários do seed (rode após pnpm db:seed).
// Uso: pnpm db:test:storage  (lê apps/mobile/.env). Apaga o que cria.
import { createClient } from '@supabase/supabase-js';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const login = async (email) => {
  const c = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password: 'Carona123' });
  if (error) throw error;
  return { c, id: data.user.id };
};
const julia = await login('dev.julia@ufrj.br');
const joao = await login('dev.joao@poli.ufrj.br');
const admin = await login('dev.admin@ufrj.br');
const lucas = await login('dev.lucas@poli.ufrj.br');
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer;
const r = [];
const check = (name, cond) => r.push(`${cond ? 'ok' : 'FALHOU'} - ${name}`);

// documents: não envia na pasta de outro
let res = await julia.c.storage
  .from('documents')
  .upload(`${joao.id}/forjado.png`, png, { contentType: 'image/png' });
check('não envia documento na pasta de outro usuário', !!res.error);
// Arquivo real de outro usuário (fixture fixa do Lucas; documentos não podem ser apagados pelo dono).
const fixture = `${lucas.id}/storage-test-fixture.png`;
res = await lucas.c.storage.from('documents').upload(fixture, png, { contentType: 'image/png' });
if (res.error && !/exists|duplicate/i.test(res.error.message)) throw res.error;
res = await julia.c.storage.from('documents').createSignedUrl(fixture, 60);
check('não gera link para documento (existente) de outro usuário', !!res.error);
res = await lucas.c.storage.from('documents').createSignedUrl(fixture, 60);
check('dono gera link do próprio documento', !res.error);
res = await admin.c.storage.from('documents').createSignedUrl(fixture, 60);
check('admin gera link de documento de qualquer usuário', !res.error);
res = await julia.c.storage
  .from('documents')
  .upload(`${julia.id}/teste.exe`, png, { contentType: 'application/x-msdownload' });
check('bucket recusa tipo de arquivo não permitido', !!res.error);
// avatars: envia na própria pasta, outro lê, ninguém apaga o alheio
const avatarPath = `${julia.id}/avatar-teste-${Date.now()}.png`;
res = await julia.c.storage.from('avatars').upload(avatarPath, png, { contentType: 'image/png' });
check('envia avatar na própria pasta', !res.error);
res = await joao.c.storage.from('avatars').createSignedUrl(avatarPath, 60);
check('outro aluno vê o avatar (via URL assinada)', !res.error && !!res.data?.signedUrl);
res = await joao.c.storage.from('avatars').remove([avatarPath]);
check('outro aluno não apaga o avatar alheio', (res.data?.length ?? 0) === 0);
res = await joao.c.storage
  .from('avatars')
  .upload(`${julia.id}/invasor.png`, png, { contentType: 'image/png' });
check('não envia avatar na pasta de outro', !!res.error);
// limpeza
res = await julia.c.storage.from('avatars').remove([avatarPath]);
check('dono apaga o próprio avatar (limpeza)', (res.data?.length ?? 0) === 1);
console.log(r.join('\n'));
process.exit(r.some((l) => l.startsWith('FALHOU')) ? 1 : 0);
