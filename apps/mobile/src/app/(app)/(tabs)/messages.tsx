import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Banner, Card, Text } from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import { useConversations } from '@/features/chat/api';
import { ConversationItem } from '@/features/chat/components/conversation-item';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function MessagesScreen() {
  const userId = useUserId();
  const conversations = useConversations();

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Mensagens" />
      <FlatList
        data={conversations.data ?? []}
        keyExtractor={(c) => c.request_id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={conversations.isRefetching}
            onRefresh={() => void conversations.refetch()}
          />
        }
        ListHeaderComponent={
          conversations.isError ? (
            <Banner tone="error" message={toUserMessage(conversations.error)} />
          ) : undefined
        }
        renderItem={({ item }) => (
          <ConversationItem
            conversation={item}
            userId={userId}
            onPress={() =>
              router.push({ pathname: '/chat/[requestId]', params: { requestId: item.request_id } })
            }
          />
        )}
        ListEmptyComponent={
          conversations.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : conversations.isSuccess ? (
            <Card style={styles.empty}>
              <MaterialCommunityIcons name="chat-outline" size={36} color={colors.textMuted} />
              <Text variant="heading">Nenhuma conversa</Text>
              <Text color={colors.textMuted} style={styles.center}>
                Ao solicitar uma vaga (ou receber uma solicitação), você pode conversar com a outra
                pessoa por aqui.
              </Text>
            </Card>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
});
