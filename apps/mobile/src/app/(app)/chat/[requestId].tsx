import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight, useIsFocused } from 'expo-router/react-navigation';
import { useEffect } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Banner, Text } from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import {
  useConversation,
  useMarkRead,
  useMessages,
  useMessagesRealtime,
  useSendMessage,
} from '@/features/chat/api';
import { Composer } from '@/features/chat/components/composer';
import { MessageBubble } from '@/features/chat/components/message-bubble';
import { formatChatDay, isSameChatDay } from '@/features/chat/format';
import { requestStatusUi } from '@/features/requests/format';
import { formatDateTime, shortPlace } from '@/features/rides/format';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function ChatScreen() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  const userId = useUserId();
  const headerHeight = useHeaderHeight();
  const focused = useIsFocused();
  const conversation = useConversation(requestId);
  const messages = useMessages(requestId);
  const send = useSendMessage(requestId);
  const { mutate: markRead } = useMarkRead(requestId);
  useMessagesRealtime(requestId);

  // Marca como lidas ao abrir e a cada mensagem nova recebida com a tela visível.
  const newestUnreadId = messages.data?.find((m) => m.sender_id !== userId && !m.read_at)?.id;
  useEffect(() => {
    if (focused && newestUnreadId) markRead();
  }, [focused, newestUnreadId, markRead]);

  const c = conversation.data;
  const list = messages.data ?? [];

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <Stack.Screen options={{ title: c?.other_name ?? 'Conversa' }} />

      {c && (
        <Pressable
          onPress={() => router.push({ pathname: '/rides/[id]', params: { id: c.ride_id } })}
          accessibilityRole="button"
          accessibilityHint="Abre os detalhes da carona"
          style={({ pressed }) => [styles.ride, pressed && { backgroundColor: colors.primarySoft }]}
        >
          <MaterialCommunityIcons name="car" size={18} color={colors.primary} />
          <View style={styles.flex}>
            <Text variant="caption" color={colors.textMuted}>
              {c.i_am_driver ? 'Passageiro da sua carona' : 'Condutor'} ·{' '}
              {requestStatusUi[c.request_status].label}
            </Text>
            <Text variant="caption" numberOfLines={1}>
              {formatDateTime(new Date(c.departure_at))} · {shortPlace(c.origin_address)} →{' '}
              {shortPlace(c.destination_address)}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
        </Pressable>
      )}

      {(conversation.isError || messages.isError) && (
        <View style={styles.banner}>
          <Banner tone="error" message={toUserMessage(conversation.error ?? messages.error)} />
        </View>
      )}
      {conversation.isSuccess && !c && (
        <View style={styles.banner}>
          <Banner tone="error" message="Conversa não encontrada." />
        </View>
      )}

      <FlatList
        style={styles.flex}
        contentContainerStyle={styles.messages}
        data={list}
        inverted
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => {
          // Lista invertida: o item seguinte é a mensagem anterior no tempo.
          const older = list[index + 1];
          const newDay = !older || !isSameChatDay(older.created_at, item.created_at);
          return (
            <MessageBubble
              message={item}
              mine={item.sender_id === userId}
              dayLabel={newDay ? formatChatDay(item.created_at) : null}
            />
          );
        }}
        ListEmptyComponent={
          messages.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.empty}>
              <MaterialCommunityIcons name="chat-outline" size={32} color={colors.textMuted} />
              <Text color={colors.textMuted} style={styles.center}>
                Combine detalhes do embarque por aqui. {'\n'}A conversa fica ligada a esta
                solicitação.
              </Text>
            </View>
          )
        }
      />

      {c && !c.can_send && (
        <View style={styles.closed}>
          <Text variant="caption" color={colors.textMuted} style={styles.center}>
            Conversa encerrada ({requestStatusUi[c.request_status].label.toLowerCase()}). Você ainda
            pode ler o histórico.
          </Text>
        </View>
      )}
      {send.isError && c?.can_send && (
        <View style={styles.banner}>
          <Banner tone="error" message={toUserMessage(send.error)} />
        </View>
      )}
      {c?.can_send && (
        <Composer
          sending={send.isPending}
          onSend={(body, clear) => send.mutate(body, { onSuccess: clear })}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  ride: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  banner: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  messages: { padding: spacing.md, flexGrow: 1 },
  // Lista invertida: o "vazio" aparece de cabeça para baixo sem este ajuste.
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    transform: [{ scaleY: -1 }],
  },
  closed: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
