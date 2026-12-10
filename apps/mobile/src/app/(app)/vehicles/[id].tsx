import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Alert, ScrollView, StyleSheet } from 'react-native';
import { Banner, Button } from '@/components/ui';
import { useDeactivateVehicle, useUpdateVehicle, useVehicle } from '@/features/vehicles/api';
import { VehicleForm } from '@/features/vehicles/components/vehicle-form';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function EditVehicleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicle = useVehicle(id);
  const update = useUpdateVehicle(id);
  const deactivate = useDeactivateVehicle();

  if (vehicle.isError) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Banner tone="error" message={toUserMessage(vehicle.error)} />
      </ScrollView>
    );
  }
  if (!vehicle.data) return <ActivityIndicator style={styles.loading} color={colors.primary} />;

  const v = vehicle.data;
  const confirmRemove = () =>
    Alert.alert(
      'Remover veículo',
      `Remover ${v.brand} ${v.model} (${v.plate})? Caronas já publicadas não são afetadas.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Remover',
          style: 'destructive',
          onPress: () => deactivate.mutate(v.id, { onSuccess: () => router.back() }),
        },
      ],
    );

  return (
    <VehicleForm
      initial={{
        plate: v.plate,
        brand: v.brand,
        model: v.model,
        color: v.color,
        kmPerLiter: String(v.km_per_liter),
      }}
      plateLocked
      submitLabel="Salvar alterações"
      submitting={update.isPending}
      error={update.error ?? deactivate.error}
      onSubmit={({ plate: _plate, ...rest }) =>
        update.mutate(rest, { onSuccess: () => router.back() })
      }
      footer={
        <Button
          variant="danger"
          title="Remover veículo"
          loading={deactivate.isPending}
          onPress={confirmRemove}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xxl },
  content: { padding: spacing.lg },
});
