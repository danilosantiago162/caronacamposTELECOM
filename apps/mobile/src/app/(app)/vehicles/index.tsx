import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Banner, Button, Card, Text } from '@/components/ui';
import { useMyVehicles } from '@/features/vehicles/api';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function VehiclesScreen() {
  const vehicles = useMyVehicles();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      {vehicles.isPending && <ActivityIndicator color={colors.primary} />}
      {vehicles.isError && <Banner tone="error" message={toUserMessage(vehicles.error)} />}
      {vehicles.data?.length === 0 && (
        <Card style={styles.empty}>
          <MaterialCommunityIcons name="car-off" size={36} color={colors.textMuted} />
          <Text variant="heading">Nenhum veículo</Text>
          <Text color={colors.textMuted} style={styles.center}>
            Cadastre o carro que você usa para oferecer caronas.
          </Text>
        </Card>
      )}
      {vehicles.data?.map((v) => (
        <Pressable
          key={v.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/vehicles/[id]', params: { id: v.id } })}
        >
          {({ pressed }) => (
            <Card style={[styles.row, pressed && { borderColor: colors.primary }]}>
              <View style={styles.icon}>
                <MaterialCommunityIcons name="car-side" size={26} color={colors.primary} />
              </View>
              <View style={styles.texts}>
                <Text variant="heading">
                  {v.brand} {v.model}
                </Text>
                <Text color={colors.textMuted}>
                  {v.color} · {v.plate}
                </Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textMuted} />
            </Card>
          )}
        </Pressable>
      ))}
      <Button title="Adicionar veículo" onPress={() => router.push('/vehicles/new')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  empty: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
});
