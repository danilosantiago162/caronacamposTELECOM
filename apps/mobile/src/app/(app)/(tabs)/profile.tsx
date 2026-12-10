import type { AppRole } from '@carona/shared';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ActionSheet, Badge, Banner, Button, Card, ListItem, Text } from '@/components/ui';
import { useAdminDocuments, useIsAdmin } from '@/features/admin/api';
import { signOut } from '@/features/auth/api';
import { useDriverStatus } from '@/features/documents/api';
import { useMyPrivateProfile, useMyProfile, useUploadAvatar } from '@/features/profile/api';
import { Avatar } from '@/features/profile/components/avatar';
import { useMyVehicles } from '@/features/vehicles/api';
import { toUserMessage } from '@/lib/errors';
import { pickImage } from '@/lib/pickers';
import { colors, radius, spacing } from '@/theme/tokens';

const roleLabels: Record<AppRole, string> = {
  passenger: 'Passageiro',
  driver: 'Condutor',
  admin: 'Administrador',
};

const photoOptions = [
  { value: 'camera', label: 'Tirar foto' },
  { value: 'gallery', label: 'Escolher da galeria' },
] as const;

export default function ProfileScreen() {
  const profile = useMyProfile();
  const privateProfile = useMyPrivateProfile();
  const driver = useDriverStatus();
  const vehicles = useMyVehicles();
  const uploadAvatar = useUploadAvatar();
  const logout = useMutation({ mutationFn: signOut });
  const isAdmin = useIsAdmin();
  const [photoSheet, setPhotoSheet] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  const changePhoto = async (source: 'camera' | 'gallery') => {
    setPickError(null);
    try {
      const file = await pickImage(source, { square: true });
      if (file) uploadAvatar.mutate({ file, previousPath: profile.data?.avatar_path ?? null });
    } catch (err) {
      setPickError(toUserMessage(err));
    }
  };

  const docs = driver.data?.documents ?? {};
  const checklist = [
    { label: 'Foto de perfil', done: !!profile.data?.avatar_path },
    { label: 'Endereço', done: !!privateProfile.data?.address },
    { label: 'RG enviado', done: !!docs.rg && docs.rg.status !== 'rejeitado' },
  ];
  const pending = checklist.filter((c) => !c.done);

  const driverSubtitle = driver.data?.can_publish
    ? 'Apto a oferecer caronas'
    : docs.cnh || docs.enrollment
      ? 'Documentos de condutor em andamento'
      : 'Envie CNH e matrícula para oferecer caronas';

  return (
    <>
      <ScreenHeader title="Perfil" />
      <ScrollView contentContainerStyle={styles.content}>
        {profile.isPending && <ActivityIndicator color={colors.primary} />}
        {profile.isError && <Banner tone="error" message={toUserMessage(profile.error)} />}
        {profile.data && (
          <Card style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Trocar foto de perfil"
              onPress={() => setPhotoSheet(true)}
              disabled={uploadAvatar.isPending}
            >
              <Avatar name={profile.data.full_name} path={profile.data.avatar_path} />
              <View style={styles.cameraBadge}>
                {uploadAvatar.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <MaterialCommunityIcons name="camera" size={16} color="#fff" />
                )}
              </View>
            </Pressable>
            <Text variant="title" style={styles.center}>
              {profile.data.full_name}
            </Text>
            <Text color={colors.textMuted}>{profile.data.email}</Text>
            {!!profile.data.course && <Text>{profile.data.course}</Text>}
            <View style={styles.chips}>
              {profile.data.roles.map((role) => (
                <Badge key={role} label={roleLabels[role]} />
              ))}
            </View>
            {!!profile.data.suspended_at && (
              <Banner tone="error" message="Sua conta está suspensa. Fale com a administração." />
            )}
          </Card>
        )}

        {(pickError || uploadAvatar.isError) && (
          <Banner tone="error" message={pickError ?? toUserMessage(uploadAvatar.error)} />
        )}

        {profile.data && pending.length > 0 && (
          <Card style={styles.checklist}>
            <Text variant="heading">Complete seu cadastro</Text>
            {checklist.map((item) => (
              <View key={item.label} style={styles.checkRow}>
                <MaterialCommunityIcons
                  name={item.done ? 'check-circle' : 'checkbox-blank-circle-outline'}
                  size={20}
                  color={item.done ? colors.success : colors.textMuted}
                />
                <Text color={item.done ? colors.textMuted : colors.text}>{item.label}</Text>
              </View>
            ))}
          </Card>
        )}

        <Card style={styles.menu}>
          <ListItem
            icon="account-edit"
            title="Meus dados"
            subtitle="Nome, curso, endereço, telefone e Pix"
            onPress={() => router.push('/my-data')}
          />
          <View style={styles.separator} />
          <ListItem
            icon="card-account-details"
            title="Documentos"
            subtitle={driverSubtitle}
            onPress={() => router.push('/documents')}
          />
          <View style={styles.separator} />
          <ListItem
            icon="car"
            title="Meus veículos"
            subtitle={
              vehicles.data?.length
                ? `${vehicles.data.length} cadastrado${vehicles.data.length > 1 ? 's' : ''}`
                : 'Nenhum veículo cadastrado'
            }
            onPress={() => router.push('/vehicles')}
          />
        </Card>

        {isAdmin && <AdminMenu />}

        {logout.isError && <Banner tone="error" message={toUserMessage(logout.error)} />}
        <Button
          variant="danger"
          title="Sair"
          loading={logout.isPending}
          onPress={() => logout.mutate()}
        />
      </ScrollView>

      <ActionSheet
        visible={photoSheet}
        title="Foto de perfil"
        options={photoOptions}
        onSelect={changePhoto}
        onClose={() => setPhotoSheet(false)}
      />
    </>
  );
}

/** Atalhos de moderação (só para admins). */
function AdminMenu() {
  const pending = useAdminDocuments('pendente');
  const count = pending.data?.length ?? 0;
  return (
    <>
      <Text variant="overline" color={colors.textMuted}>
        ADMINISTRAÇÃO
      </Text>
      <Card style={styles.menu}>
        <ListItem
          icon="file-document-check"
          title="Validar documentos"
          subtitle={
            pending.isPending
              ? 'Carregando…'
              : count > 0
                ? `${count} aguardando análise`
                : 'Nenhum pendente'
          }
          right={count > 0 ? <Badge label={String(count)} tone="warning" /> : undefined}
          onPress={() => router.push('/admin/documents')}
        />
        <View style={styles.separator} />
        <ListItem
          icon="account-group"
          title="Usuários"
          subtitle="Buscar, ver documentos e suspender"
          onPress={() => router.push('/admin/users')}
        />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  card: { alignItems: 'center', gap: spacing.sm },
  center: { textAlign: 'center' },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  checklist: { gap: spacing.sm },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  menu: { padding: 0, overflow: 'hidden', borderRadius: radius.lg },
  separator: { height: 1, backgroundColor: colors.border, marginLeft: 52 },
});
