import type { RideStatus } from '@carona/shared';
import { Alert, StyleSheet, View } from 'react-native';
import { Banner, Button, Card, Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';
import { useCompleteRide, useStartRide } from '../api';
import { formatDateTime, formatTime } from '../format';

/** Antecedência máxima para iniciar (igual à regra do start_ride no banco). */
const START_WINDOW_MS = 60 * 60 * 1000;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Controles do condutor: iniciar e concluir a carona. */
export function RideLifecycleCard({
  ride,
  acceptedCount,
  pendingCount,
}: {
  ride: {
    id: string;
    status: RideStatus;
    departure_at: string;
    started_at: string | null;
    completed_at: string | null;
  };
  acceptedCount: number;
  pendingCount: number;
}) {
  const start = useStartRide();
  const complete = useCompleteRide();
  const error = start.error ?? complete.error;
  const startsAt = new Date(new Date(ride.departure_at).getTime() - START_WINDOW_MS);

  const confirmStart = () => {
    const lines = [
      acceptedCount === 0
        ? 'Nenhum passageiro confirmado ainda.'
        : `${plural(acceptedCount, 'passageiro confirmado', 'passageiros confirmados')}.`,
      pendingCount > 0
        ? `${plural(pendingCount, 'solicitação pendente será recusada', 'solicitações pendentes serão recusadas')} automaticamente.`
        : null,
      'Depois de iniciada, a carona não aceita novas solicitações.',
    ];
    Alert.alert('Iniciar carona?', lines.filter(Boolean).join('\n'), [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Iniciar', onPress: () => start.mutate(ride.id) },
    ]);
  };

  const confirmComplete = () =>
    Alert.alert(
      'Concluir carona?',
      'Os passageiros confirmados terão a viagem registrada como concluída.',
      [
        { text: 'Voltar', style: 'cancel' },
        { text: 'Concluir', onPress: () => complete.mutate(ride.id) },
      ],
    );

  if (ride.status === 'cancelada') return null;

  return (
    <Card style={styles.card}>
      <Text variant="heading">Viagem</Text>

      {(ride.status === 'aberta' || ride.status === 'lotada') && (
        <>
          <Text color={colors.textMuted}>
            Toque em iniciar quando sair. Liberado a partir de {formatDateTime(startsAt)}.
          </Text>
          <Button title="Iniciar carona" loading={start.isPending} onPress={confirmStart} />
        </>
      )}

      {ride.status === 'em_andamento' && (
        <>
          <Banner
            tone="success"
            message={`Em andamento desde ${formatTime(new Date(ride.started_at ?? ride.departure_at))} · ${plural(acceptedCount, 'passageiro', 'passageiros')}`}
          />
          <Button title="Concluir carona" loading={complete.isPending} onPress={confirmComplete} />
          <Text variant="caption" color={colors.textMuted}>
            Se você esquecer, a carona é concluída automaticamente 6h após o horário de saída.
          </Text>
        </>
      )}

      {ride.status === 'concluida' && (
        <View style={styles.done}>
          <Text>
            Concluída em {formatDateTime(new Date(ride.completed_at ?? ride.departure_at))} ·{' '}
            {plural(acceptedCount, 'passageiro', 'passageiros')}
          </Text>
        </View>
      )}

      {!!error && <Banner tone="error" message={toUserMessage(error)} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  done: { gap: spacing.xs },
});
