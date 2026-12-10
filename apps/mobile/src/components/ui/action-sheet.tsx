import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/theme/tokens';
import { Text } from './text';

export type ActionSheetOption<T extends string> = { value: T; label: string };

/** Folha de opções simples na base da tela (Alert do Android limita a 3 botões). */
export function ActionSheet<T extends string>({
  visible,
  title,
  options,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title?: string;
  options: readonly ActionSheetOption<T>[];
  onSelect: (value: T) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar">
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          {!!title && (
            <Text variant="heading" style={styles.title}>
              {title}
            </Text>
          )}
          <ScrollView style={styles.options} bounces={false}>
            {options.map((o) => (
              <Pressable
                key={o.value}
                accessibilityRole="button"
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                onPress={() => {
                  onClose();
                  onSelect(o.value);
                }}
              >
                <Text variant="bodyStrong" color={colors.primary}>
                  {o.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.divider} />
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            onPress={onClose}
          >
            <Text variant="bodyStrong" color={colors.textMuted}>
              Cancelar
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(19,32,64,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  title: { marginBottom: spacing.sm },
  option: { paddingVertical: spacing.md, borderRadius: radius.sm },
  pressed: { backgroundColor: colors.primarySoft },
  options: { maxHeight: 360 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
});
