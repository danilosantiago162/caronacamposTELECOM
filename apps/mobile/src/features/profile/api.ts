import type { ProfileFormInput } from '@carona/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession, useUserId } from '@/features/auth/session';
import { queryKeys } from '@/lib/query-keys';
import { extensionFor, uploadToStorage, type PickedFile } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

export const AVATAR_URL_TTL_SECONDS = 60 * 60;

export function useMyProfile() {
  const userId = useUserId();
  const { session } = useSession();
  return useQuery({
    queryKey: queryKeys.profile(userId),
    queryFn: async () => {
      const [profile, roles] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).single(),
        supabase.from('user_roles').select('role').eq('user_id', userId),
      ]);
      if (profile.error) throw profile.error;
      if (roles.error) throw roles.error;
      return {
        ...profile.data,
        email: session?.user.email ?? '',
        roles: roles.data.map((r) => r.role),
      };
    },
  });
}

export function useMyPrivateProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.privateProfile(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profile_private')
        .select('address, phone')
        .eq('user_id', userId)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateProfile() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ProfileFormInput) => {
      const [pub, priv] = await Promise.all([
        supabase
          .from('profiles')
          .update({
            full_name: input.fullName,
            course: input.course || null,
            pix_key: input.pixKey || null,
          })
          .eq('id', userId),
        supabase
          .from('profile_private')
          .update({ address: input.address, phone: input.phone || null })
          .eq('user_id', userId),
      ]);
      if (pub.error) throw pub.error;
      if (priv.error) throw priv.error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.profile(userId) });
      qc.invalidateQueries({ queryKey: queryKeys.privateProfile(userId) });
    },
  });
}

export function useUploadAvatar() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      file,
      previousPath,
    }: {
      file: PickedFile;
      previousPath: string | null;
    }) => {
      // Caminho novo a cada troca: evita cache de imagem antiga.
      const path = `${userId}/avatar-${Date.now()}.${extensionFor(file.mimeType)}`;
      await uploadToStorage('avatars', path, file);
      const { error } = await supabase
        .from('profiles')
        .update({ avatar_path: path })
        .eq('id', userId);
      if (error) throw error;
      if (previousPath) await supabase.storage.from('avatars').remove([previousPath]); // melhor esforço
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.profile(userId) }),
  });
}
