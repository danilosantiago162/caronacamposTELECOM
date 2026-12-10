import type { DocStatus, DocType } from '@carona/shared';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { ActionSheet, Badge, Banner, Button, Card, Text, type BadgeTone } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { pickFrom, type FileSource } from '@/lib/pickers';
import { createSignedUrl } from '@/lib/storage';
import { SIGNED_URL_TTL_SECONDS } from '@carona/shared';
import { colors, spacing } from '@/theme/tokens';
import { canUpload, latestDocumentPath, useUploadDocument, type DocumentSummary } from '../api';

const statusUi: Record<DocStatus, { label: string; tone: BadgeTone }> = {
  pendente: { label: 'Em análise', tone: 'warning' },
  aprovado: { label: 'Aprovado', tone: 'success' },
  rejeitado: { label: 'Rejeitado', tone: 'danger' },
};

const sourceOptions = [
  { value: 'camera', label: 'Tirar foto' },
  { value: 'gallery', label: 'Escolher foto da galeria' },
  { value: 'pdf', label: 'Escolher PDF' },
] as const;

function formatDate(isoDate: string) {
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function DocumentRow({
  type,
  title,
  description,
  doc,
}: {
  type: DocType;
  title: string;
  description: string;
  doc: DocumentSummary | undefined;
}) {
  const upload = useUploadDocument();
  const [sheet, setSheet] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);

  const expired =
    type === 'enrollment' && doc?.status === 'aprovado' && !!doc.valid_until
      ? new Date(doc.valid_until + 'T23:59:59') < new Date()
      : false;
  const status = doc ? statusUi[doc.status] : null;
  const allowed = canUpload(type, doc);

  const choose = async (source: FileSource) => {
    setLocalError(null);
    try {
      const file = await pickFrom(source);
      if (file) upload.mutate({ type, file });
    } catch (err) {
      setLocalError(toUserMessage(err));
    }
  };

  const viewFile = async () => {
    if (!doc) return;
    setLocalError(null);
    setOpening(true);
    try {
      const path = await latestDocumentPath(doc.id);
      await Linking.openURL(await createSignedUrl('documents', path, SIGNED_URL_TTL_SECONDS));
    } catch (err) {
      setLocalError(toUserMessage(err));
    } finally {
      setOpening(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleBox}>
          <Text variant="heading">{title}</Text>
          <Text variant="caption" color={colors.textMuted}>
            {description}
          </Text>
        </View>
        {expired ? (
          <Badge label="Vencido" tone="danger" />
        ) : status ? (
          <Badge label={status.label} tone={status.tone} />
        ) : (
          <Badge label="Não enviado" tone="neutral" />
        )}
      </View>

      {doc?.status === 'rejeitado' && !!doc.rejection_reason && (
        <Banner tone="error" message={`Motivo: ${doc.rejection_reason}`} />
      )}
      {type === 'enrollment' && doc?.status === 'aprovado' && doc.valid_until && (
        <Text variant="caption" color={expired ? colors.danger : colors.textMuted}>
          Semestre {doc.semester_ref} · válido até {formatDate(doc.valid_until)}
        </Text>
      )}
      {doc?.status === 'pendente' && (
        <Text variant="caption" color={colors.textMuted}>
          Enviado em {formatDate(doc.created_at)}. A administração vai analisar em breve.
        </Text>
      )}
      {(localError || upload.isError) && (
        <Banner tone="error" message={localError ?? toUserMessage(upload.error)} />
      )}
      {upload.isSuccess && <Banner tone="success" message="Documento enviado para análise." />}

      <View style={styles.actions}>
        {doc && (
          <View style={styles.action}>
            <Button variant="secondary" title="Ver arquivo" loading={opening} onPress={viewFile} />
          </View>
        )}
        {allowed && (
          <View style={styles.action}>
            <Button
              title={doc ? 'Enviar novo' : 'Enviar'}
              loading={upload.isPending}
              onPress={() => setSheet(true)}
            />
          </View>
        )}
      </View>

      <ActionSheet
        visible={sheet}
        title={`Enviar ${title}`}
        options={sourceOptions}
        onSelect={choose}
        onClose={() => setSheet(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  titleBox: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
