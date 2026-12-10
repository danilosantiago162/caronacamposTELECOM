import type { AppRole, DocStatus } from '@carona/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMyProfile } from '@/features/profile/api';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';

/** O app só mostra as telas de admin; quem garante o acesso é o banco (_require_admin). */
export function useIsAdmin() {
  const profile = useMyProfile();
  return profile.data?.roles.includes('admin') ?? false;
}

export function useAdminDocuments(status: DocStatus) {
  return useQuery({
    queryKey: queryKeys.adminDocuments(status),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_documents', { _status: status });
      if (error) throw error;
      return data;
    },
  });
}
export type AdminDocument = NonNullable<ReturnType<typeof useAdminDocuments>['data']>[number];

export function useAdminDocument(documentId: string) {
  return useQuery({
    queryKey: queryKeys.adminDocument(documentId),
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc('admin_documents', { _document_id: documentId })
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useAdminUserDocuments(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.adminUserDocuments(userId ?? ''),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_documents', { _user_id: userId as string });
      if (error) throw error;
      return data;
    },
  });
}

export function useAdminUsers(search: string) {
  return useQuery({
    queryKey: queryKeys.adminUsers(search),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_list_users', {
        _search: search.trim() || undefined,
      });
      if (error) throw error;
      return data;
    },
  });
}
export type AdminUserRow = NonNullable<ReturnType<typeof useAdminUsers>['data']>[number];

export function useAdminUser(userId: string) {
  return useQuery({
    queryKey: queryKeys.adminUser(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc('admin_get_user', { _user_id: userId })
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

function useInvalidateAdmin() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: queryKeys.admin });
    // Suspensão cancela caronas/solicitações: atualiza as listas do app também.
    qc.invalidateQueries({ queryKey: queryKeys.rides });
    qc.invalidateQueries({ queryKey: queryKeys.requests });
  };
}

export type ReviewInput =
  | { documentId: string; approve: true; semesterRef?: string; validUntil?: string }
  | { documentId: string; approve: false; reason: string };

export function useReviewDocument() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: ReviewInput) => {
      const { error } = await supabase.rpc(
        'admin_review_document',
        input.approve
          ? {
              _document_id: input.documentId,
              _approve: true,
              _semester_ref: input.semesterRef,
              _valid_until: input.validUntil,
            }
          : { _document_id: input.documentId, _approve: false, _reason: input.reason },
      );
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useSetSuspended() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: { userId: string; suspended: boolean; reason?: string }) => {
      const { error } = await supabase.rpc('admin_set_suspended', {
        _user_id: input.userId,
        _suspended: input.suspended,
        _reason: input.reason,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

/** Sugestão de semestre/validade para a matrícula (o admin pode ajustar). */
export function suggestEnrollmentValidity(today = new Date()) {
  const year = today.getFullYear();
  const firstHalf = today.getMonth() < 6;
  return firstHalf
    ? { semesterRef: `${year}.1`, validUntil: new Date(year, 7, 31) } // 31/08
    : { semesterRef: `${year}.2`, validUntil: new Date(year + 1, 2, 31) }; // 31/03 do ano seguinte
}

export const roleUi: Record<AppRole, string> = {
  passenger: 'Passageiro',
  driver: 'Condutor',
  admin: 'Admin',
};

export const docTypeLabel = {
  rg: 'RG',
  cnh: 'CNH',
  enrollment: 'Comprovante de matrícula',
} as const;

export const docStatusUi = {
  pendente: { label: 'Em análise', tone: 'warning' },
  aprovado: { label: 'Aprovado', tone: 'success' },
  rejeitado: { label: 'Rejeitado', tone: 'danger' },
} as const;

/** "há 3 h", "há 2 dias" — tempo de espera na fila. */
export function waitingTime(iso: string, now = new Date()) {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  return `há ${days} dia${days > 1 ? 's' : ''}`;
}

export function isPdf(path: string) {
  return path.toLowerCase().endsWith('.pdf');
}
