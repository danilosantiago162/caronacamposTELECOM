import { Stack } from 'expo-router';
import { colors } from '@/theme/tokens';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      {/* CONFIRMAÇÃO DE EMAIL DESATIVADA: ao reativar, mova
          src/features/auth/email-confirmation/check-email-screen.tsx de volta para
          src/app/(auth)/check-email.tsx e descomente a linha abaixo. */}
      {/* <Stack.Screen name="check-email" /> */}
    </Stack>
  );
}
