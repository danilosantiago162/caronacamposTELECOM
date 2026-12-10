import type { DocStatus } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Banner, Card, SegmentedControl, Text } from '@/components/ui';
import { useAdminDocuments } from '@/features/admin/api';
import { AdminDocumentRow } from '@/features/admin/components/admin-document-row';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

const tabs = [
  { value: 'pendente', label: 'Pendentes' },
  { value: 'aprovado', label: 'Aprovados' },
  { value: 'rejeitado', label: 'Rejeitados' },
] as const;

const emptyText: Record<DocStatus, string> = {
  pendente: 'Nenhum documento aguardando análise. 🎉',
  aprovado: 'Nenhum documento aprovado ainda.',
  rejeitado: 'Nenhum documento rejeitado.',
};

export default function AdminDocumentsScreen() {
  const [status, setStatus] = useState<DocStatus>('pendente');
  const docs = useAdminDocuments(status);

  return (
    <FlatList
      data={docs.data ?? []}
      keyExtractor={(d) => d.id}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={docs.isRefetching} onRefresh={() => void docs.refetch()} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <SegmentedControl options={tabs} value={status} onChange={setStatus} />
          {status === 'pendente' && !!docs.data?.length && (
            <Text variant="caption" color={colors.textMuted}>
              {docs.data.length} na fila · mais antigos primeiro
            </Text>
          )}
          {docs.isError && <Banner tone="error" message={toUserMessage(docs.error)} />}
        </View>
      }
      renderItem={({ item }) => (
        <AdminDocumentRow
          doc={item}
          onPress={() =>
            router.push({ pathname: '/admin/documents/[id]', params: { id: item.id } })
          }
        />
      )}
      ListEmptyComponent={
        docs.isPending ? (
          <ActivityIndicator color={colors.primary} />
        ) : docs.isSuccess ? (
          <Card style={styles.empty}>
            <MaterialCommunityIcons name="file-check-outline" size={36} color={colors.textMuted} />
            <Text color={colors.textMuted} style={styles.center}>
              {emptyText[status]}
            </Text>
          </Card>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
});
