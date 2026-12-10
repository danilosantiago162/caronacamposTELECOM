import type { RideStatus, Tables } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Banner, Button, Card, ReasonDialog, Text } from '@/components/ui';
import { ChatButton } from '@/features/chat/components/chat-button';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';
import { useCancelRequest } from '../api';
import { requestStatusUi } from '../format';

/** Situação da solicitação do passageiro na tela da carona. */
export function MyRequestCard({
  request,
  rideStatus,
}: {
  request: Tables<'ride_requests'>;
  rideStatus: RideStatus;
}) {
  const rideStarted = rideStatus !== 'aberta' && rideStatus !== 'lotada';
  const cancel = useCancelRequest();
  const [cancelling, setCancelling] = useState(false);
  const status = requestStatusUi[request.status];
  const active = request.status === 'pendente' || request.status === 'aceita';

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text variant="heading" style={styles.flex}>
          Sua solicitação
        </Text>
        <Badge label={status.label} tone={status.tone} />
      </View>
      <View style={styles.pickup}>
        <MaterialCommunityIcons name="map-marker-account" size={18} color={colors.success} />
        <Text style={styles.flex}>Embarque: {request.pickup_address}</Text>
      </View>
      {request.status === 'pendente' && (
        <Text variant="caption" color={colors.textMuted}>
          O condutor ainda não respondeu. Você será atualizado aqui assim que ele aceitar ou
          recusar.
        </Text>
      )}
      {request.status === 'aceita' && rideStatus === 'em_andamento' && (
        <Banner tone="success" message="Carona em andamento. Boa viagem!" />
      )}
      {request.status === 'aceita' && !rideStarted && (
        <Banner tone="success" message="Vaga confirmada! Esteja no ponto de embarque no horário." />
      )}
      {request.status === 'concluida' && (
        <Banner tone="info" message="Viagem concluída. Obrigado por compartilhar a carona!" />
      )}
      {request.status === 'recusada' && (
        <Banner tone="error" message={`Recusada: ${request.reject_reason ?? 'sem motivo'}`} />
      )}
      {request.status === 'cancelada' && !!request.cancel_reason && (
        <Text variant="caption" color={colors.textMuted}>
          {request.cancel_reason}
        </Text>
      )}
      {cancel.isError && !cancelling && (
        <Banner tone="error" message={toUserMessage(cancel.error)} />
      )}
      {active && <ChatButton requestId={request.id} title="Conversar com o condutor" />}
      {active && !rideStarted && (
        <Button variant="danger" title="Cancelar solicitação" onPress={() => setCancelling(true)} />
      )}
      <ReasonDialog
        visible={cancelling}
        title="Cancelar solicitação?"
        description={
          request.status === 'aceita'
            ? 'Sua vaga será liberada para outra pessoa.'
            : 'O condutor deixará de ver seu pedido.'
        }
        required={false}
        suggestions={['Mudei de planos', 'Consegui outra carona']}
        confirmLabel="Cancelar solicitação"
        loading={cancel.isPending}
        error={cancel.isError ? toUserMessage(cancel.error) : null}
        onConfirm={(reason) =>
          cancel.mutate(
            { requestId: request.id, reason },
            { onSuccess: () => setCancelling(false) },
          )
        }
        onClose={() => {
          cancel.reset();
          setCancelling(false);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  pickup: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
});
