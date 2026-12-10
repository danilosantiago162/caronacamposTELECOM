import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { Banner, Text } from '@/components/ui';
import { useDriverStatus } from '@/features/documents/api';
import { DocumentRow } from '@/features/documents/components/document-row';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

export default function DocumentsScreen() {
  const status = useDriverStatus();
  const docs = status.data?.documents ?? {};

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={status.isRefetching} onRefresh={() => void status.refetch()} />
      }
    >
      <Banner
        tone="info"
        message="Seus documentos ficam guardados de forma privada: só você e a administração têm acesso."
      />
      {status.isPending && <ActivityIndicator color={colors.primary} />}
      {status.isError && <Banner tone="error" message={toUserMessage(status.error)} />}

      {status.data && (
        <>
          <Text variant="overline" color={colors.textMuted}>
            IDENTIFICAÇÃO
          </Text>
          <DocumentRow
            type="rg"
            title="RG"
            description="Foto legível da frente e do verso (ou PDF)."
            doc={docs.rg}
          />

          <Text variant="overline" color={colors.textMuted} style={styles.section}>
            PARA OFERECER CARONAS
          </Text>
          {status.data.can_publish ? (
            <Banner tone="success" message="Tudo aprovado! Você já pode oferecer caronas." />
          ) : (
            <Text variant="caption" color={colors.textMuted}>
              Para publicar caronas, RG, CNH e comprovante de matrícula precisam estar aprovados. A
              matrícula vale por um semestre.
            </Text>
          )}
          <DocumentRow
            type="cnh"
            title="CNH"
            description="Carteira de motorista válida."
            doc={docs.cnh}
          />
          <DocumentRow
            type="enrollment"
            title="Comprovante de matrícula"
            description="Do semestre atual (SIGA/intranet UFRJ)."
            doc={docs.enrollment}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  section: { marginTop: spacing.md },
});
