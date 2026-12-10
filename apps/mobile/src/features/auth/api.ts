import type { SignInInput, SignUpInput } from '@carona/shared';
import { UserFacingError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export async function signUp(input: SignUpInput) {
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { full_name: input.fullName } },
  });
  if (error) throw error;
  // Com confirmação de email ligada, um email já cadastrado volta como usuário "ofuscado" sem identities.
  if (data.user && data.user.identities?.length === 0) {
    throw new UserFacingError('Este email já está cadastrado. Tente entrar.');
  }
  return data;
}

export async function signIn(input: SignInInput) {
  const { error } = await supabase.auth.signInWithPassword(input);
  if (error) throw error;
}

export async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({ type: 'signup', email });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
