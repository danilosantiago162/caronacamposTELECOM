import { router } from 'expo-router';
import { Button } from '@/components/ui';
import { useUnreadFor } from '../api';

/** Atalho para a conversa de uma solicitação, com o nº de não lidas. */
export function ChatButton({ requestId, title }: { requestId: string; title: string }) {
  const unread = useUnreadFor(requestId);
  return (
    <Button
      variant="secondary"
      title={unread > 0 ? `${title} (${unread} nova${unread > 1 ? 's' : ''})` : title}
      onPress={() => router.push({ pathname: '/chat/[requestId]', params: { requestId } })}
    />
  );
}
