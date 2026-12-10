import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme/tokens';
import { Banner } from './banner';
import { Button } from './button';
import { Text } from './text';
import { TextField } from './text-field';

/** Pede um motivo (recusa, cancelamento). Sugestões rápidas preenchem o campo. */
export function ReasonDialog({
  visible,
  title,
  description,
  suggestions = [],
  required = true,
  confirmLabel,
  confirmVariant = 'danger',
  loading = false,
  error,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  title: string;
  description?: string;
  suggestions?: string[];
  required?: boolean;
  confirmLabel: string;
  confirmVariant?: 'danger' | 'primary';
  loading?: boolean;
  error?: string | null;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const invalid = required && reason.trim().length < 3;

  const close = () => {
    setReason('');
    setTouched(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.dialog}>
          <Text variant="title">{title}</Text>
          {!!description && <Text color={colors.textMuted}>{description}</Text>}
          {suggestions.length > 0 && (
            <View style={styles.chips}>
              {suggestions.map((s) => (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  onPress={() => setReason(s)}
                  style={[styles.chip, reason === s && styles.chipSelected]}
                >
                  <Text variant="caption" color={reason === s ? '#fff' : colors.text}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <TextField
            label={required ? 'Motivo' : 'Motivo (opcional)'}
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={500}
            error={touched && invalid ? 'Informe o motivo (mínimo 3 letras)' : undefined}
          />
          {!!error && <Banner tone="error" message={error} />}
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button variant="secondary" title="Voltar" onPress={close} disabled={loading} />
            </View>
            <View style={styles.flex}>
              <Button
                variant={confirmVariant}
                title={confirmLabel}
                loading={loading}
                onPress={() => {
                  setTouched(true);
                  if (!invalid) onConfirm(reason.trim());
                }}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(19,32,64,0.45)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  actions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
