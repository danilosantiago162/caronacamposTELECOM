import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { RideDirection } from '@carona/shared';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Text } from '@/components/ui';
import { colors, spacing } from '@/theme/tokens';

/** Caixa "● Tijuca · Bairro / ● Fundão · Campus" do mockup (ordem segue Ida/Volta). */
export function RouteFilterCard({
  direction,
  neighborhood,
  campusName,
  onPressNeighborhood,
  onPressCampus,
}: {
  direction: RideDirection;
  neighborhood: string | null;
  campusName: string;
  onPressNeighborhood: () => void;
  onPressCampus: () => void;
}) {
  const neighborhoodRow = (
    <Row
      key="n"
      dot="hollow"
      title={neighborhood ?? 'Todos os bairros'}
      kind="Bairro"
      onPress={onPressNeighborhood}
    />
  );
  const campusRow = (
    <Row key="c" dot="solid" title={campusName} kind="Campus" onPress={onPressCampus} />
  );
  const rows = direction === 'ida' ? [neighborhoodRow, campusRow] : [campusRow, neighborhoodRow];
  return (
    <Card style={styles.card}>
      {rows[0]}
      <View style={styles.connector} />
      <View style={styles.divider} />
      {rows[1]}
    </Card>
  );
}

function Row({
  dot,
  title,
  kind,
  onPress,
}: {
  dot: 'hollow' | 'solid';
  title: string;
  kind: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${kind}: ${title}. Toque para alterar`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.dot, dot === 'solid' ? styles.dotSolid : styles.dotHollow]} />
      <Text variant="heading" style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text variant="caption" color={colors.textMuted}>
        {kind}
      </Text>
      <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  title: { flex: 1 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotHollow: { borderWidth: 2, borderColor: colors.navy, backgroundColor: colors.surface },
  dotSolid: { backgroundColor: colors.primary },
  connector: {
    position: 'absolute',
    left: spacing.lg + 5,
    top: spacing.sm + 28,
    width: 2,
    height: 22,
    backgroundColor: colors.border,
  },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 24 },
});
