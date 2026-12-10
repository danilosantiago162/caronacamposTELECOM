import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/theme/tokens';

const MAX_LENGTH = 2000; // mesmo limite do banco (check em messages.body)

/** Campo de digitação + botão enviar. Só limpa o texto quando o envio dá certo. */
export function Composer({
  sending,
  onSend,
}: {
  sending: boolean;
  onSend: (body: string, clear: () => void) => void;
}) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const body = text.trim();
  const canSend = body.length > 0 && !sending;

  return (
    <View style={[styles.bar, { paddingBottom: spacing.sm + insets.bottom }]}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Mensagem"
        placeholderTextColor={colors.textMuted}
        multiline
        maxLength={MAX_LENGTH}
        style={styles.input}
        accessibilityLabel="Mensagem"
      />
      <Pressable
        onPress={() => canSend && onSend(body, () => setText(''))}
        disabled={!canSend}
        accessibilityRole="button"
        accessibilityLabel="Enviar"
        style={({ pressed }) => [
          styles.send,
          !canSend && styles.sendDisabled,
          pressed && { backgroundColor: colors.primaryPressed },
        ]}
      >
        {sending ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <MaterialCommunityIcons name="send" size={20} color="#fff" />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 15,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
});
