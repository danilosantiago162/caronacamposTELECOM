import type { DocStatus, DocType } from '@carona/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUserId } from '@/features/auth/session';
import { UserFacingError } from '@/lib/errors';
import { queryKeys } from '@/lib/query-keys';
import { extensionFor, uploadToStorage, type PickedFile } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

export type DocumentSummary = {
  id: string;
  status: DocStatus;
  rejection_reason: string | null;
  semester_ref: string | null;
  valid_until: string | null;
  created_at: string;
};

export type DriverStatus = {
  can_publish: boolean;
  documents: Partial<Record<DocType, DocumentSummary>>;
};

export function useDriverStatus() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.driverStatus(userId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_driver_status');
      if (error) throw error;
      return data as unknown as DriverStatus;
    },
  });
}

export function useUploadDocument() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ type, file }: { type: DocType; file: PickedFile }) => {
      const path = `${userId}/${type}-${Date.now()}.${extensionFor(file.mimeType)}`;
      await uploadToStorage('documents', path, file);
      const { error } = await supabase.from('documents').insert({ type, storage_path: path });
      if (error?.code === '42501') {
        throw new UserFacingError(
          'Já existe um documento deste tipo em análise. Aguarde a revisão.',
        );
      }
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.driverStatus(userId) }),
  });
}

/** Caminho do arquivo mais recente de um tipo (para o dono visualizar o que enviou). */
export async function latestDocumentPath(documentId: string) {
  const { data, error } = await supabase
    .from('documents')
    .select('storage_path')
    .eq('id', documentId)
    .single();
  if (error) throw error;
  return data.storage_path;
}

/** Regras de quando o usuário pode (re)enviar um documento. O banco bloqueia pendentes em duplicidade. */
export function canUpload(type: DocType, doc: DocumentSummary | undefined, today = new Date()) {
  if (!doc || doc.status === 'rejeitado') return true;
  if (doc.status === 'pendente') return false;
  if (type === 'enrollment' && doc.valid_until) {
    const daysLeft = (new Date(doc.valid_until).getTime() - today.getTime()) / 86_400_000;
    return daysLeft <= 30; // renovação liberada no último mês ou após vencer
  }
  return false;
}
