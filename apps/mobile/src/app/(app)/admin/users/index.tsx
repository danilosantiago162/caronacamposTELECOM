import { router } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Badge, Banner, Card, Text, TextField } from '@/components/ui';
import { roleUi, useAdminUsers, type AdminUserRow } from '@/features/admin/api';
import { toUserMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme/tokens';

export default function AdminUsersScreen() {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const users = useAdminUsers(deferredSearch);

  return (
    <FlatList
      data={users.data ?? []}
      keyExtractor={(u) => u.id}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={styles.header}>
          <TextField
            label="Buscar por nome ou email"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="ex.: marina ou @poli.ufrj.br"
          />
          {users.isError && <Banner tone="error" message={toUserMessage(users.error)} />}
        </View>
      }
      renderItem={({ item }) => <UserRow user={item} />}
      ListEmptyComponent={
        users.isPending ? (
          <ActivityIndicator color={colors.primary} />
        ) : users.isSuccess ? (
          <Card>
            <Text color={colors.textMuted}>Nenhum usuário encontrado.</Text>
          </Card>
        ) : undefined
      }
    />
  );
}

function UserRow({ user: u }: { user: AdminUserRow }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/admin/users/[id]', params: { id: u.id } })}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.primarySoft }]}
    >
      <Text variant="bodyStrong">{u.full_name}</Text>
      <Text variant="caption" color={colors.textMuted}>
        {u.email}
        {u.course ? ` · ${u.course}` : ''}
      </Text>
      <View style={styles.badges}>
        {u.suspended_at && <Badge label="Suspenso" tone="danger" />}
        {u.roles
          .filter((r) => r !== 'passenger')
          .map((r) => (
            <Badge key={r} label={roleUi[r]} tone={r === 'admin' ? 'neutral' : 'info'} />
          ))}
        {u.pending_documents > 0 && (
          <Badge
            label={`${u.pending_documents} doc${u.pending_documents > 1 ? 's' : ''} em análise`}
            tone="warning"
          />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  row: { padding: spacing.md, backgroundColor: colors.surface, borderRadius: radius.md, gap: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
});
