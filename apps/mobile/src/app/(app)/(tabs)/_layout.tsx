import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useConversationsRealtime, useUnreadTotal } from '@/features/chat/api';
import { colors } from '@/theme/tokens';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const icon =
  (name: IconName) =>
  ({ color, size }: { color: ColorValue; size: number }) => (
    <MaterialCommunityIcons
      name={name}
      color={typeof color === 'number' ? undefined : (color ?? undefined)}
      size={size}
    />
  );

export default function TabsLayout() {
  // Mantém o contador de não lidas atualizado em qualquer aba.
  useConversationsRealtime();
  const unread = useUnreadTotal();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Caronas', tabBarIcon: icon('car-multiple') }} />
      <Tabs.Screen
        name="trips"
        options={{ title: 'Viagens', tabBarIcon: icon('seat-passenger') }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Mensagens',
          tabBarIcon: icon('chat'),
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
        }}
      />
      <Tabs.Screen name="offer" options={{ title: 'Oferecer', tabBarIcon: icon('steering') }} />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Perfil', tabBarIcon: icon('account-circle') }}
      />
    </Tabs>
  );
}
