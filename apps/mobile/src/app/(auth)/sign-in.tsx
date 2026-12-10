import { signInSchema } from '@carona/shared';
import { useMutation } from '@tanstack/react-query';
// CONFIRMAÇÃO DE EMAIL DESATIVADA: ao reativar, volte a importar `router` daqui.
import { Link, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Banner, Button, Card, Text, TextField } from '@/components/ui';
import { signIn } from '@/features/auth/api';
import { AuthScreen } from '@/features/auth/components/auth-screen';
import { useZodForm } from '@/lib/use-zod-form';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function SignInScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const form = useZodForm(signInSchema, { email: params.email ?? '', password: '' });
  const mutation = useMutation({ mutationFn: signIn });

  // CONFIRMAÇÃO DE EMAIL DESATIVADA (supabase/config.toml: enable_confirmations = false).
  // const notConfirmed = /email not confirmed/i.test(String(mutation.error?.message ?? ''));

  const submit = () => {
    const data = form.validate();
    if (data) mutation.mutate(data);
  };

  return (
    <AuthScreen>
      <Card style={styles.card}>
        <Text variant="title">Entrar</Text>
        <TextField
          label="Email institucional"
          placeholder="voce@ufrj.br"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={form.values.email}
          onChangeText={form.set('email')}
          error={form.errors.email}
        />
        <TextField
          label="Senha"
          secure
          autoComplete="current-password"
          value={form.values.password}
          onChangeText={form.set('password')}
          error={form.errors.password}
          onSubmitEditing={submit}
        />
        {mutation.isError && <Banner tone="error" message={toUserMessage(mutation.error)} />}
        {/* CONFIRMAÇÃO DE EMAIL DESATIVADA
        {notConfirmed && (
          <Button
            variant="secondary"
            title="Reenviar link de confirmação"
            onPress={() =>
              router.push({ pathname: '/check-email', params: { email: form.values.email } })
            }
          />
        )}
        */}
        <Button title="Entrar" loading={mutation.isPending} onPress={submit} />
      </Card>
      <View style={styles.footer}>
        <Text color={colors.textMuted}>Ainda não tem conta?</Text>
        <Link href="/sign-up" replace>
          <Text variant="bodyStrong" color={colors.primary}>
            Criar conta
          </Text>
        </Link>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
});
