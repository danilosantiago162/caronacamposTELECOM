import { profileFormSchema } from '@carona/shared';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Banner, Button, Card, Text, TextField } from '@/components/ui';
import { useMyPrivateProfile, useMyProfile, useUpdateProfile } from '@/features/profile/api';
import { toUserMessage } from '@/lib/errors';
import { useZodForm } from '@/lib/use-zod-form';
import { colors, spacing } from '@/theme/tokens';

type FormValues = {
  fullName: string;
  course: string;
  pixKey: string;
  address: string;
  phone: string;
};

export default function MyDataScreen() {
  const profile = useMyProfile();
  const privateProfile = useMyPrivateProfile();

  if (profile.isError || privateProfile.isError) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Banner tone="error" message={toUserMessage(profile.error ?? privateProfile.error)} />
      </ScrollView>
    );
  }
  if (!profile.data || !privateProfile.data) {
    return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  }
  return (
    <MyDataForm
      initial={{
        fullName: profile.data.full_name,
        course: profile.data.course ?? '',
        pixKey: profile.data.pix_key ?? '',
        address: privateProfile.data.address ?? '',
        phone: privateProfile.data.phone ?? '',
      }}
    />
  );
}

function MyDataForm({ initial }: { initial: FormValues }) {
  const form = useZodForm(profileFormSchema, initial);
  const update = useUpdateProfile();

  const submit = () => {
    const data = form.validate();
    if (data) update.mutate(data, { onSuccess: () => router.back() });
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.card}>
          <Text variant="heading">Visível para outros alunos</Text>
          <TextField
            label="Nome completo"
            autoCapitalize="words"
            value={form.values.fullName}
            onChangeText={form.set('fullName')}
            error={form.errors.fullName}
          />
          <TextField
            label="Curso (opcional)"
            placeholder="Ex.: Engenharia Civil"
            value={form.values.course}
            onChangeText={form.set('course')}
            error={form.errors.course}
          />
          <TextField
            label="Chave Pix (opcional)"
            placeholder="Para receber dos passageiros"
            autoCapitalize="none"
            value={form.values.pixKey}
            onChangeText={form.set('pixKey')}
            error={form.errors.pixKey}
          />
          <Text variant="caption" color={colors.textMuted}>
            O valor da carona é combinado e pago por fora do app (ex.: Pix).
          </Text>
        </Card>

        <Card style={styles.card}>
          <Text variant="heading">Privado</Text>
          <Text variant="caption" color={colors.textMuted}>
            Só você e a administração veem estes dados.
          </Text>
          <TextField
            label="Endereço"
            placeholder="Rua, número, bairro"
            value={form.values.address}
            onChangeText={form.set('address')}
            error={form.errors.address}
          />
          <TextField
            label="Telefone (opcional)"
            placeholder="(21) 99999-0000"
            keyboardType="phone-pad"
            value={form.values.phone}
            onChangeText={form.set('phone')}
            error={form.errors.phone}
          />
        </Card>

        {update.isError && <Banner tone="error" message={toUserMessage(update.error)} />}
        <Button title="Salvar" loading={update.isPending} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: spacing.xxl },
  content: { padding: spacing.lg, gap: spacing.lg },
  card: { gap: spacing.md },
});
