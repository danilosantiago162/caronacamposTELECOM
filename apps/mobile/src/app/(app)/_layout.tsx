import { Stack } from 'expo-router';
import { colors } from '@/theme/tokens';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.navy },
        headerTintColor: colors.textOnDark,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="my-data" options={{ title: 'Meus dados' }} />
      <Stack.Screen name="documents" options={{ title: 'Documentos' }} />
      <Stack.Screen name="vehicles/index" options={{ title: 'Meus veículos' }} />
      <Stack.Screen name="vehicles/new" options={{ title: 'Novo veículo' }} />
      <Stack.Screen name="vehicles/[id]" options={{ title: 'Editar veículo' }} />
      <Stack.Screen name="rides/new" options={{ title: 'Publicar carona' }} />
      <Stack.Screen name="rides/[id]" options={{ title: 'Detalhes da carona' }} />
    </Stack>
  );
}
