import type { Tables } from '@carona/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useUserId } from '@/features/auth/session';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';

export type Message = Tables<'messages'>;

/** Últimas mensagens carregadas por conversa (o MVP não pagina). */
const MESSAGES_LIMIT = 200;

/** Conversas do usuário (uma por solicitação), com última mensagem e não lidas. */
export function useConversations() {
  return useQuery({
    queryKey: queryKeys.conversations,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_conversations', {});
      if (error) throw error;
      return data;
    },
  });
}
export type Conversation = NonNullable<ReturnType<typeof useConversations>['data']>[number];

export function useUnreadTotal() {
  const conversations = useConversations();
  return conversations.data?.reduce((sum, c) => sum + c.unread_count, 0) ?? 0;
}

/** Cabeçalho de uma conversa (também funciona para conversas já encerradas). */
export function useConversation(requestId: string) {
  return useQuery({
    queryKey: queryKeys.conversation(requestId),
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc('my_conversations', { _request_id: requestId })
        .eq('request_id', requestId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Mensagens da conversa, da mais nova para a mais antiga (para FlatList invertida). */
export function useMessages(requestId: string) {
  return useQuery({
    queryKey: queryKeys.messages(requestId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('request_id', requestId)
        .order('created_at', { ascending: false })
        .limit(MESSAGES_LIMIT);
      if (error) throw error;
      return data;
    },
  });
}

/** Insere/atualiza uma mensagem no cache (sem duplicar quando o Realtime repete o envio). */
function upsertMessage(list: Message[] | undefined, message: Message): Message[] {
  if (!list) return [message];
  const index = list.findIndex((m) => m.id === message.id);
  if (index >= 0) return list.map((m, i) => (i === index ? message : m));
  return [message, ...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function useSendMessage(requestId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      const { data, error } = await supabase
        .from('messages')
        .insert({ request_id: requestId, body })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (message) => {
      qc.setQueryData<Message[]>(queryKeys.messages(requestId), (list) =>
        upsertMessage(list, message),
      );
      qc.invalidateQueries({ queryKey: queryKeys.conversations });
    },
    // Ex.: a solicitação foi cancelada enquanto a conversa estava aberta.
    onError: () => qc.invalidateQueries({ queryKey: queryKeys.conversation(requestId) }),
  });
}

export function useMarkRead(requestId: string) {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('mark_messages_read', { _request_id: requestId });
      if (error) throw error;
    },
    onSuccess: () => {
      // Atualiza já o cache local (o Realtime também confirma via UPDATE).
      const now = new Date().toISOString();
      qc.setQueryData<Message[]>(queryKeys.messages(requestId), (list) =>
        list?.map((m) => (m.sender_id !== userId && !m.read_at ? { ...m, read_at: now } : m)),
      );
      qc.invalidateQueries({ queryKey: queryKeys.conversations });
    },
  });
}

/**
 * Realtime de uma conversa aberta: novas mensagens e confirmações de leitura (read_at).
 * O RLS de messages vale no Realtime, então só chegam eventos de conversas do usuário.
 */
export function useMessagesRealtime(requestId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const onChange = (payload: { new: Message | Record<string, never> }) => {
      if (!('id' in payload.new)) return;
      qc.setQueryData<Message[]>(queryKeys.messages(requestId), (list) =>
        upsertMessage(list, payload.new as Message),
      );
    };
    const channel = supabase
      .channel(`chat-${requestId}-${Math.random().toString(36).slice(2)}`)
      .on<Message>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `request_id=eq.${requestId}`,
        },
        onChange,
      )
      .on<Message>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `request_id=eq.${requestId}`,
        },
        onChange,
      )
      // A solicitação pode ser cancelada/recusada durante a conversa: atualiza "pode responder".
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'ride_requests', filter: `id=eq.${requestId}` },
        () => qc.invalidateQueries({ queryKey: queryKeys.conversation(requestId) }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc, requestId]);
}

/** Realtime global (montado nas abas): mantém a lista de conversas e o contador de não lidas. */
export function useConversationsRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => qc.invalidateQueries({ queryKey: queryKeys.conversations });
    const channel = supabase
      .channel(`conversations-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ride_requests' }, refresh)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);
}

/** Não lidas de uma solicitação (lê do cache da lista de conversas, sem nova consulta). */
export function useUnreadFor(requestId: string) {
  const conversations = useConversations();
  return conversations.data?.find((c) => c.request_id === requestId)?.unread_count ?? 0;
}
