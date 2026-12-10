import { vehicleSchema, type VehicleInput } from '@carona/shared';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { Banner, Button, Card, Text, TextField } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { useZodForm } from '@/lib/use-zod-form';
import { colors, spacing } from '@/theme/tokens';

export type VehicleFormValues = {
  plate: string;
  brand: string;
  model: string;
  color: string;
  kmPerLiter: string;
};

export function VehicleForm({
  initial,
  plateLocked = false,
  submitLabel,
  submitting,
  error,
  onSubmit,
  footer,
}: {
  initial: VehicleFormValues;
  plateLocked?: boolean;
  submitLabel: string;
  submitting: boolean;
  error: unknown;
  onSubmit: (input: VehicleInput) => void;
  footer?: React.ReactNode;
}) {
  const form = useZodForm(vehicleSchema, initial);

  const submit = () => {
    const data = form.validate();
    if (data) onSubmit(data);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.card}>
          <TextField
            label="Placa"
            placeholder="ABC1D23"
            autoCapitalize="characters"
            maxLength={8}
            editable={!plateLocked}
            value={String(form.values.plate ?? '')}
            onChangeText={form.set('plate')}
            error={form.errors.plate}
          />
          {plateLocked && (
            <Text variant="caption" color={colors.textMuted}>
              A placa não pode ser alterada. Para trocar, remova o veículo e cadastre outro.
            </Text>
          )}
          <TextField
            label="Marca"
            placeholder="Ex.: Fiat"
            autoCapitalize="words"
            value={String(form.values.brand ?? '')}
            onChangeText={form.set('brand')}
            error={form.errors.brand}
          />
          <TextField
            label="Modelo"
            placeholder="Ex.: Argo"
            autoCapitalize="words"
            value={String(form.values.model ?? '')}
            onChangeText={form.set('model')}
            error={form.errors.model}
          />
          <TextField
            label="Cor"
            placeholder="Ex.: Prata"
            autoCapitalize="words"
            value={String(form.values.color ?? '')}
            onChangeText={form.set('color')}
            error={form.errors.color}
          />
          <TextField
            label="Consumo médio (km/L)"
            placeholder="10"
            keyboardType="decimal-pad"
            value={String(form.values.kmPerLiter ?? '')}
            onChangeText={form.set('kmPerLiter')}
            error={form.errors.kmPerLiter}
          />
          <Text variant="caption" color={colors.textMuted}>
            Usado no futuro para estimar o gasto com combustível. Na dúvida, deixe 10.
          </Text>
        </Card>
        {!!error && <Banner tone="error" message={toUserMessage(error)} />}
        <Button title={submitLabel} loading={submitting} onPress={submit} />
        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  card: { gap: spacing.md },
});
