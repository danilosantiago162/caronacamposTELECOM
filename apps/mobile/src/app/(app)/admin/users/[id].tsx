import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Badge, Banner, Button, Card, ReasonDialog, Text } from '@/components/ui';
import { roleUi, useAdminUser, useAdminUserDocuments, useSetSuspended } from '@/features/admin/api';
import { AdminDocumentRow } from '@/features/admin/components/admin-document-row';
import { useUserId } from '@/features/auth/session';
import { Avatar } from '@/features/profile/components/avatar';
import { formatDateTime } from '@/features/rides/format';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

const SUSPEND_SUGGESTIONS = [
  'Comportamento inadequado',
  'Documentos falsos',
  'Faltas recorrentes sem aviso',
];

export default function AdminUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useUserId();
  const user = useAdminUser(id);
  const docs = useAdminUserDocuments(id);
  const setSuspended = useSetSuspended();
  const [suspending, setSuspending] = useState(false);

  if (user.isPending) return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  if (user.isError || !user.data) {
    return (
      <View style={styles.content}>
        <Banner
          tone="error"
          message={user.isError ? toUserMessage(user.error) : 'Usuário não encontrado.'}
        />
      </View>
    );
  }

  const u = user.data;
  const suspended = !!u.suspended_at;

  const reactivate = () =>
    Alert.alert('Reativar conta?', `${u.full_name} voltará a poder usar o app normalmente.`, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Reativar',
        onPress: () => setSuspended.mutate({ userId: u.id, suspended: false }),
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.profile}>
        <Avatar name={u.full_name} path={u.avatar_path} size={72} />
        <Text variant="title" style={styles.center}>
          {u.full_name}
        </Text>
        <Text color={colors.textMuted}>{u.email}</Text>
        {!!u.course && <Text>{u.course}</Text>}
        {!!u.phone && <Text color={colors.textMuted}>Tel.: {u.phone}</Text>}
        <View style={styles.badges}>
          {u.roles.map((r) => (
            <Badge key={r} label={roleUi[r]} tone={r === 'admin' ? 'neutral' : 'info'} />
          ))}
          {u.can_publish && <Badge label="Apto a oferecer" tone="success" />}
        </View>
        <Text variant="caption" color={colors.textMuted}>
          Cadastro em {formatDateTime(new Date(u.created_at))} · {u.rides_offered} carona
          {u.rides_offered === 1 ? '' : 's'} oferecida{u.rides_offered === 1 ? '' : 's'} ·{' '}
          {u.requests_made} solicitaç{u.requests_made === 1 ? 'ão' : 'ões'}
        </Text>
      </Card>

      {suspended && (
        <Banner
          tone="error"
          message={`Suspenso em ${formatDateTime(new Date(u.suspended_at as string))}: ${u.suspended_reason ?? 'sem motivo'}`}
        />
      )}

      <Text variant="overline" color={colors.textMuted}>
        DOCUMENTOS
      </Text>
      {docs.isPending && <ActivityIndicator color={colors.primary} />}
      {docs.isError && <Banner tone="error" message={toUserMessage(docs.error)} />}
      {docs.data?.length === 0 && (
        <Card>
          <Text color={colors.textMuted}>Nenhum documento enviado.</Text>
        </Card>
      )}
      {docs.data?.map((d) => (
        <AdminDocumentRow
          key={d.id}
          doc={d}
          showUser={false}
          onPress={() => router.push({ pathname: '/admin/documents/[id]', params: { id: d.id } })}
        />
      ))}

      {setSuspended.isError && !suspending && (
        <Banner tone="error" message={toUserMessage(setSuspended.error)} />
      )}
      {u.id !== me &&
        (suspended ? (
          <Button
            variant="secondary"
            title="Reativar conta"
            loading={setSuspended.isPending}
            onPress={reactivate}
          />
        ) : (
          <Button variant="danger" title="Suspender conta" onPress={() => setSuspending(true)} />
        ))}

      <ReasonDialog
        visible={suspending}
        title={`Suspender ${u.full_name.split(' ')[0]}?`}
        description="As caronas e solicitações futuras serão canceladas e os envolvidos verão o aviso. A pessoa não poderá publicar, solicitar nem conversar até ser reativada."
        suggestions={SUSPEND_SUGGESTIONS}
        confirmLabel="Suspender"
        loading={setSuspended.isPending}
        error={setSuspended.isError ? toUserMessage(setSuspended.error) : null}
        onConfirm={(reason) =>
          setSuspended.mutate(
            { userId: u.id, suspended: true, reason },
            { onSuccess: () => setSuspending(false) },
          )
        }
        onClose={() => {
          setSuspended.reset();
          setSuspending(false);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xl },
  content: { padding: spacing.lg, gap: spacing.md },
  profile: { alignItems: 'center', gap: spacing.xs },
  center: { textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginVertical: spacing.xs },
});
