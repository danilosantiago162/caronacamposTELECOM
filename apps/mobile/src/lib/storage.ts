import { useQuery } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { UserFacingError } from './errors';
import { supabase } from './supabase';

export type Bucket = 'documents' | 'avatars';
export type PickedFile = { uri: string; mimeType: string; name: string; size?: number };

const limits: Record<Bucket, { maxBytes: number; mimeTypes: string[] }> = {
  documents: {
    maxBytes: 10 * 1024 * 1024,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  },
  avatars: { maxBytes: 5 * 1024 * 1024, mimeTypes: ['image/jpeg', 'image/png', 'image/webp'] },
};

const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

export function extensionFor(mimeType: string) {
  return extensions[mimeType] ?? 'bin';
}

/** Envia um arquivo local (uri do picker) para o Storage. Valida tipo e tamanho antes. */
export async function uploadToStorage(bucket: Bucket, path: string, file: PickedFile) {
  const rule = limits[bucket];
  if (!rule.mimeTypes.includes(file.mimeType)) {
    throw new UserFacingError('Formato não suportado. Use JPG, PNG, WEBP ou PDF.');
  }
  const body = await new File(file.uri).arrayBuffer();
  if (body.byteLength > rule.maxBytes) {
    throw new UserFacingError(
      `Arquivo muito grande (máximo ${Math.round(rule.maxBytes / 1024 / 1024)} MB).`,
    );
  }
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, body, { contentType: file.mimeType, upsert: false });
  if (error) throw error;
}

/**
 * URL assinada de curta duração (buckets são privados — LGPD).
 * O cache expira antes da URL para nunca entregar link vencido.
 */
export function useSignedUrl(bucket: Bucket, path: string | null | undefined, ttlSeconds: number) {
  return useQuery({
    queryKey: ['signed-url', bucket, path, ttlSeconds],
    enabled: !!path,
    staleTime: Math.max(ttlSeconds - 15, 5) * 1000,
    gcTime: Math.max(ttlSeconds - 15, 5) * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path as string, ttlSeconds);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

export async function createSignedUrl(bucket: Bucket, path: string, ttlSeconds: number) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, ttlSeconds);
  if (error) throw error;
  return data.signedUrl;
}
