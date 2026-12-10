import { formatCents } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Banner, Button, Card, ReasonDialog, Text } from '@/components/ui';
import { Avatar } from '@/features/profile/components/avatar';
import { formatDateTime } from '@/features/rides/format';
import { ChatButton } from '@/features/chat/components/chat-button';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';
import { useAcceptRequest, useRejectRequest, type InboxRequest } from '../api';
import { requestStatusUi } from '../format';

const REJECT_SUGGESTIONS = ['Carro cheio', 'Fora do meu trajeto', 'Horário não bate'];

const rgBadge = {
  aprovado: { label: 'RG verificado', tone: 'success' as const },
  pendente: { label: 'RG em análise', tone: 'warning' as const },
  rejeitado: { label: 'RG pendente', tone: 'danger' as const },
};

/** Lista de solicitações da carona para o condutor, com aceitar/recusar. */
export function DriverInbox({
  requests,
  canManage,
}: {
  requests: InboxRequest[];
  canManage: boolean;
}) {
  const pending = requests.filter((r) => r.status === 'pendente');
  const accepted = requests.filter((r) => r.status === 'aceita' || r.status === 'concluida');
  const others = requests.filter((r) => !pending.includes(r) && !accepted.includes(r));

  if (requests.length === 0) {
    return (
      <Card style={styles.empty}>
        <MaterialCommunityIcons name="account-clock" size={32} color={colors.textMuted} />
        <Text color={colors.textMuted} style={styles.center}>
          Nenhuma solicitação ainda. Elas aparecem aqui na hora.
        </Text>
      </Card>
    );
  }

  return (
    <View style={styles.list}>
      {pending.length > 0 && <Section title={`PENDENTES (${pending.length})`} />}
      {pending.map((r) => (
        <InboxItem key={r.id} request={r} canManage={canManage} />
      ))}
      {accepted.length > 0 && <Section title={`PASSAGEIROS CONFIRMADOS (${accepted.length})`} />}
      {accepted.map((r) => (
        <InboxItem key={r.id} request={r} canManage={canManage} />
      ))}
      {others.length > 0 && <Section title="RECUSADAS E CANCELADAS" />}
      {others.map((r) => (
        <InboxItem key={r.id} request={r} canManage={false} />
      ))}
    </View>
  );
}

function Section({ title }: { title: string }) {
  return (
    <Text variant="overline" color={colors.textMuted} style={styles.section}>
      {title}
    </Text>
  );
}

function InboxItem({ request: r, canManage }: { request: InboxRequest; canManage: boolean }) {
  const accept = useAcceptRequest();
  const reject = useRejectRequest();
  const [rejecting, setRejecting] = useState(false);
  const status = requestStatusUi[r.status];
  const rg = r.passenger_rg_status ? rgBadge[r.passenger_rg_status] : rgBadge.rejeitado;

  return (
    <Card style={styles.item}>
      <View style={styles.header}>
        <Avatar name={r.passenger_name} path={r.passenger_avatar_path} size={44} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">{r.passenger_name}</Text>
          {!!r.passenger_course && (
            <Text variant="caption" color={colors.textMuted}>
              {r.passenger_course}
            </Text>
          )}
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>
      <View style={styles.badges}>
        <Badge label={rg.label} tone={rg.tone} />
        <Badge label={formatCents(r.price_cents)} tone="neutral" />
      </View>
      <View style={styles.pickup}>
        <MaterialCommunityIcons name="map-marker-account" size={18} color={colors.success} />
        <Text style={styles.flex}>{r.pickup_address}</Text>
      </View>
      <Text variant="caption" color={colors.textMuted}>
        Solicitado em {formatDateTime(new Date(r.created_at))}
      </Text>
      {r.status === 'recusada' && !!r.reject_reason && (
        <Text variant="caption" color={colors.textMuted}>
          Motivo da recusa: {r.reject_reason}
        </Text>
      )}
      {r.status === 'cancelada' && !!r.cancel_reason && (
        <Text variant="caption" color={colors.textMuted}>
          Motivo: {r.cancel_reason}
        </Text>
      )}
      {(r.status === 'pendente' || r.status === 'aceita') && (
        <ChatButton requestId={r.id} title={`Conversar com ${r.passenger_name.split(' ')[0]}`} />
      )}
      {accept.isError && <Banner tone="error" message={toUserMessage(accept.error)} />}

      {canManage && r.status === 'pendente' && (
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              variant="danger"
              title="Recusar"
              disabled={accept.isPending}
              onPress={() => setRejecting(true)}
            />
          </View>
          <View style={styles.flex}>
            <Button
              title="Aceitar"
              loading={accept.isPending}
              disabled={reject.isPending}
              onPress={() => accept.mutate(r.id)}
            />
          </View>
        </View>
      )}

      <ReasonDialog
        visible={rejecting}
        title={`Recusar ${r.passenger_name.split(' ')[0]}?`}
        description="O passageiro verá o motivo."
        suggestions={REJECT_SUGGESTIONS}
        confirmLabel="Recusar"
        loading={reject.isPending}
        error={reject.isError ? toUserMessage(reject.error) : null}
        onConfirm={(reason) =>
          reject.mutate({ requestId: r.id, reason }, { onSuccess: () => setRejecting(false) })
        }
        onClose={() => {
          reject.reset();
          setRejecting(false);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  empty: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
  section: { marginTop: spacing.xs },
  item: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pickup: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
