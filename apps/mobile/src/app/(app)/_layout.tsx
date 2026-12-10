import { Stack } from 'expo-router';
import { useIsAdmin } from '@/features/admin/api';
import { colors } from '@/theme/tokens';

export default function AppLayout() {
  // Só esconde as rotas; o acesso de fato é barrado no banco (_require_admin).
  const isAdmin = useIsAdmin();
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
      <Stack.Screen name="rides/[id]/request" options={{ title: 'Solicitar vaga' }} />
      <Stack.Screen name="chat/[requestId]" options={{ title: 'Conversa' }} />
      <Stack.Protected guard={isAdmin}>
        <Stack.Screen name="admin/documents/index" options={{ title: 'Validar documentos' }} />
        <Stack.Screen name="admin/documents/[id]" options={{ title: 'Revisar documento' }} />
        <Stack.Screen name="admin/users/index" options={{ title: 'Usuários' }} />
        <Stack.Screen name="admin/users/[id]" options={{ title: 'Usuário' }} />
      </Stack.Protected>
    </Stack>
  );
}
