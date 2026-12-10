// CONFIRMAÇÃO DE EMAIL DESATIVADA — tela guardada para reativação futura (não é rota).
// Para reativar:
//   1. supabase/config.toml: enable_confirmations = true  ->  supabase config push
//   2. mova este arquivo para src/app/(auth)/check-email.tsx
//   3. descomente os trechos marcados "CONFIRMAÇÃO DE EMAIL DESATIVADA" em
//      src/app/(auth)/_layout.tsx, sign-in.tsx e sign-up.tsx

import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Banner, Button, Card, Text } from '@/components/ui';
import { resendConfirmation } from '@/features/auth/api';
import { AuthScreen } from '@/features/auth/components/auth-screen';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

const COOLDOWN_SECONDS = 60;

export default function CheckEmailScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const resend = useMutation({
    mutationFn: () => resendConfirmation(email),
    onSuccess: () => setCooldown(COOLDOWN_SECONDS),
  });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  return (
    <AuthScreen subtitle="Falta pouco!">
      <Card style={styles.card}>
        <Text variant="title">Confirme seu email</Text>
        <Text color={colors.textMuted}>
          Enviamos um link de confirmação para{' '}
          <Text variant="bodyStrong">{email || 'seu email institucional'}</Text>. Abra o email,
          toque no link e depois volte aqui para entrar.
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          Não achou? Confira a caixa de spam. A página que abre depois do link pode mostrar erro;
          tudo bem, sua conta já estará confirmada.
        </Text>
        {resend.isSuccess && <Banner tone="success" message="Link reenviado." />}
        {resend.isError && <Banner tone="error" message={toUserMessage(resend.error)} />}
        <Button
          title="Já confirmei, entrar"
          onPress={() => router.replace({ pathname: '/sign-in', params: { email } })}
        />
        <Button
          variant="secondary"
          title={cooldown > 0 ? `Reenviar link (${cooldown}s)` : 'Reenviar link'}
          disabled={!email || cooldown > 0}
          loading={resend.isPending}
          onPress={() => resend.mutate()}
        />
      </Card>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.lg } });
