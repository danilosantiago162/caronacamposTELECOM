/** Erro cuja mensagem já é própria para o usuário (em português). */
export class UserFacingError extends Error {
  override name = 'UserFacingError';
}

const knownMessages: [RegExp, string][] = [
  [/invalid login credentials/i, 'Email ou senha incorretos.'],
  [
    /email not confirmed/i,
    'Confirme seu email antes de entrar. Procure o link na sua caixa de entrada.',
  ],
  [/user already registered/i, 'Este email já está cadastrado. Tente entrar.'],
  [
    /rate limit|too many requests|security purposes/i,
    'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
  ],
  [
    /password should be|weak password|password.*(characters|contain)/i,
    'Senha fraca: use ao menos 8 caracteres, com letras e números.',
  ],
  [/institucional/i, 'Use seu email institucional da UFRJ (@ufrj.br ou @poli.ufrj.br).'],
  [
    /network request failed|fetch failed|failed to fetch/i,
    'Sem conexão com o servidor. Verifique sua internet.',
  ],
  [/jwt expired/i, 'Sua sessão expirou. Entre novamente.'],
  [/vehicles_active_plate_uidx/i, 'Esta placa já está cadastrada.'],
  [/row-level security|permission denied/i, 'Você não tem permissão para fazer isso.'],
];

/** Converte erros do Supabase (Auth/PostgREST/RPC) em mensagens em português. */
export function toUserMessage(error: unknown): string {
  if (error instanceof UserFacingError) return error.message;
  const e = (error ?? {}) as { message?: unknown; code?: unknown };
  const message = typeof e.message === 'string' ? e.message : '';
  for (const [pattern, text] of knownMessages) {
    if (pattern.test(message)) return text;
  }
  // `raise exception` das nossas RPCs (P0001) e bloqueios explícitos (42501) já vêm em português.
  if ((e.code === 'P0001' || e.code === '42501') && message) return message;
  return 'Algo deu errado. Tente novamente.';
}
