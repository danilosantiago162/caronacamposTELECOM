import { ALLOWED_EMAIL_DOMAINS, signUpSchema } from '@carona/shared';
import { useMutation } from '@tanstack/react-query';
// CONFIRMAÇÃO DE EMAIL DESATIVADA: ao reativar, volte a importar `router` daqui.
import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Banner, Button, Card, Text, TextField } from '@/components/ui';
import { signUp } from '@/features/auth/api';
import { AuthScreen } from '@/features/auth/components/auth-screen';
import { useZodForm } from '@/lib/use-zod-form';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

const domains = ALLOWED_EMAIL_DOMAINS.map((d) => '@' + d).join(' ou ');

export default function SignUpScreen() {
  const form = useZodForm(signUpSchema, {
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  // Sem confirmação de email, o signUp já devolve a sessão e o guard do _layout raiz
  // leva o usuário direto para o app.
  const mutation = useMutation({
    mutationFn: signUp,
    // CONFIRMAÇÃO DE EMAIL DESATIVADA: ao reativar, descomente para mandar à tela de confirmação.
    // onSuccess: (_data, input) =>
    //   router.replace({ pathname: '/check-email', params: { email: input.email } }),
  });

  const submit = () => {
    const data = form.validate();
    if (data) mutation.mutate(data);
  };

  return (
    <AuthScreen subtitle="Crie sua conta com o email da UFRJ.">
      <Card style={styles.card}>
        <Text variant="title">Criar conta</Text>
        <TextField
          label="Nome completo"
          autoComplete="name"
          autoCapitalize="words"
          value={form.values.fullName}
          onChangeText={form.set('fullName')}
          error={form.errors.fullName}
        />
        <TextField
          label="Email institucional"
          placeholder={`voce${ALLOWED_EMAIL_DOMAINS[0] ? '@' + ALLOWED_EMAIL_DOMAINS[0] : ''}`}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={form.values.email}
          onChangeText={form.set('email')}
          error={form.errors.email}
        />
        <Text variant="caption" color={colors.textMuted}>
          Aceitamos apenas {domains}.
          {/* CONFIRMAÇÃO DE EMAIL DESATIVADA: " Você vai receber um link de confirmação." */}
        </Text>
        <TextField
          label="Senha"
          secure
          autoComplete="new-password"
          value={form.values.password}
          onChangeText={form.set('password')}
          error={form.errors.password}
        />
        <TextField
          label="Confirmar senha"
          secure
          autoComplete="new-password"
          value={form.values.confirmPassword}
          onChangeText={form.set('confirmPassword')}
          error={form.errors.confirmPassword}
          onSubmitEditing={submit}
        />
        <Text variant="caption" color={colors.textMuted}>
          Mínimo de 8 caracteres, com letras e números.
        </Text>
        {mutation.isError && <Banner tone="error" message={toUserMessage(mutation.error)} />}
        <Button title="Criar conta" loading={mutation.isPending} onPress={submit} />
      </Card>
      <View style={styles.footer}>
        <Text color={colors.textMuted}>Já tem conta?</Text>
        <Link href="/sign-in" replace>
          <Text variant="bodyStrong" color={colors.primary}>
            Entrar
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
