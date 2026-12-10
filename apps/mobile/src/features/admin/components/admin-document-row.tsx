import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Text } from '@/components/ui';
import { formatDateTime } from '@/features/rides/format';
import { colors, radius, spacing } from '@/theme/tokens';
import { docStatusUi, docTypeLabel, waitingTime, type AdminDocument } from '../api';

/** Linha da fila de documentos (e da ficha do usuário). */
export function AdminDocumentRow({
  doc,
  showUser = true,
  onPress,
}: {
  doc: AdminDocument;
  showUser?: boolean;
  onPress: () => void;
}) {
  const status = docStatusUi[doc.status];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.primarySoft }]}
    >
      <View style={styles.icon}>
        <MaterialCommunityIcons
          name={doc.type === 'enrollment' ? 'school' : 'card-account-details'}
          size={22}
          color={colors.primary}
        />
      </View>
      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {showUser ? doc.user_name : docTypeLabel[doc.type]}
        </Text>
        <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
          {showUser
            ? `${docTypeLabel[doc.type]} · ${doc.user_email}`
            : doc.storage_path.split('/').pop()}
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          {doc.status === 'pendente'
            ? `Enviado ${waitingTime(doc.created_at)}`
            : `Revisado em ${formatDateTime(new Date(doc.reviewed_at ?? doc.created_at))}`}
        </Text>
      </View>
      <Badge label={status.label} tone={status.tone} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
});
