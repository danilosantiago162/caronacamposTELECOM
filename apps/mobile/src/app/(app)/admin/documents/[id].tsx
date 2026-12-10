import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Badge,
  Banner,
  Button,
  Card,
  DateTimeField,
  ReasonDialog,
  Text,
  TextField,
} from '@/components/ui';
import {
  docStatusUi,
  docTypeLabel,
  suggestEnrollmentValidity,
  useAdminDocument,
  useAdminUserDocuments,
  useReviewDocument,
  waitingTime,
} from '@/features/admin/api';
import { DocumentPreview } from '@/features/admin/components/document-preview';
import { useUserId } from '@/features/auth/session';
import { Avatar } from '@/features/profile/components/avatar';
import { formatDateTime, formatFullDate, toIsoDate } from '@/features/rides/format';
import { toUserMessage } from '@/lib/errors';
import { colors, spacing } from '@/theme/tokens';

const REJECT_SUGGESTIONS = [
  'Imagem ilegível',
  'Documento não corresponde ao tipo',
  'Dados não conferem com o cadastro',
  'Documento vencido',
];
const SEMESTER_RE = /^\d{4}\.[12]$/;

export default function AdminDocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const doc = useAdminDocument(id);
  const userDocs = useAdminUserDocuments(doc.data?.user_id);
  const review = useReviewDocument();
  const suggestion = suggestEnrollmentValidity();
  const [semester, setSemester] = useState(suggestion.semesterRef);
  const [validUntil, setValidUntil] = useState<Date | null>(suggestion.validUntil);
  const [touched, setTouched] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  if (doc.isPending) return <ActivityIndicator style={styles.loading} color={colors.primary} />;
  if (doc.isError || !doc.data) {
    return (
      <View style={styles.content}>
        <Banner
          tone="error"
          message={doc.isError ? toUserMessage(doc.error) : 'Documento não encontrado.'}
        />
      </View>
    );
  }

  const d = doc.data;
  const status = docStatusUi[d.status];
  const isEnrollment = d.type === 'enrollment';
  const own = d.user_id === userId;
  const canReview = d.status === 'pendente' && !own;
  const semesterError =
    touched && isEnrollment && !SEMESTER_RE.test(semester.trim())
      ? 'Use o formato 2026.1 ou 2026.2'
      : undefined;
  const validError = touched && isEnrollment && !validUntil ? 'Informe a validade' : undefined;
  // Outros documentos do aluno: o mais recente de cada tipo (a lista vem ordenada).
  const others = (userDocs.data ?? []).filter(
    (o, i, all) => o.id !== d.id && all.findIndex((x) => x.type === o.type) === i,
  );

  const approve = () => {
    setTouched(true);
    if (isEnrollment && (!SEMESTER_RE.test(semester.trim()) || !validUntil)) return;
    review.mutate(
      isEnrollment && validUntil
        ? {
            documentId: d.id,
            approve: true,
            semesterRef: semester.trim(),
            validUntil: toIsoDate(validUntil),
          }
        : { documentId: d.id, approve: true },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable
        onPress={() => router.push({ pathname: '/admin/users/[id]', params: { id: d.user_id } })}
        accessibilityRole="button"
        accessibilityHint="Abre a ficha do usuário"
      >
        <Card style={styles.user}>
          <Avatar name={d.user_name} path={d.user_avatar_path} size={52} />
          <View style={styles.flex}>
            <Text variant="heading">{d.user_name}</Text>
            <Text variant="caption" color={colors.textMuted}>
              {d.user_email}
            </Text>
            {!!d.user_course && <Text variant="caption">{d.user_course}</Text>}
          </View>
          {d.user_suspended && <Badge label="Suspenso" tone="danger" />}
        </Card>
      </Pressable>

      <Card style={styles.card}>
        <View style={styles.row}>
          <Text variant="heading" style={styles.flex}>
            {docTypeLabel[d.type]}
          </Text>
          <Badge label={status.label} tone={status.tone} />
        </View>
        <Text variant="caption" color={colors.textMuted}>
          Enviado em {formatDateTime(new Date(d.created_at))} ({waitingTime(d.created_at)})
        </Text>
        <DocumentPreview path={d.storage_path} />
      </Card>

      {others.length > 0 && (
        <Card style={styles.card}>
          <Text variant="overline" color={colors.textMuted}>
            OUTROS DOCUMENTOS DO ALUNO
          </Text>
          {others.map((o) => (
            <View key={o.id} style={styles.row}>
              <Text style={styles.flex}>{docTypeLabel[o.type]}</Text>
              <Badge label={docStatusUi[o.status].label} tone={docStatusUi[o.status].tone} />
            </View>
          ))}
        </Card>
      )}

      {d.status !== 'pendente' && (
        <Card style={styles.card}>
          <Text variant="overline" color={colors.textMuted}>
            REVISÃO
          </Text>
          <Text>
            {d.status === 'aprovado' ? 'Aprovado' : 'Rejeitado'} por {d.reviewer_name ?? '—'} em{' '}
            {formatDateTime(new Date(d.reviewed_at ?? d.created_at))}
          </Text>
          {!!d.rejection_reason && <Text>Motivo: {d.rejection_reason}</Text>}
          {!!d.semester_ref && (
            <Text>
              Semestre {d.semester_ref}
              {d.valid_until
                ? ` · válido até ${formatFullDate(new Date(`${d.valid_until}T12:00:00`))}`
                : ''}
            </Text>
          )}
        </Card>
      )}

      {own && d.status === 'pendente' && (
        <Banner
          tone="info"
          message="Este documento é seu: outro administrador precisa revisá-lo."
        />
      )}

      {canReview && isEnrollment && (
        <Card style={styles.card}>
          <Text variant="heading">Validade da matrícula</Text>
          <Text variant="caption" color={colors.textMuted}>
            Confira o período no comprovante. A sugestão abaixo é só um ponto de partida.
          </Text>
          <TextField
            label="Semestre"
            value={semester}
            onChangeText={setSemester}
            placeholder="2026.2"
            keyboardType="numbers-and-punctuation"
            maxLength={6}
            error={semesterError}
          />
          <DateTimeField
            mode="date"
            label="Válido até"
            value={validUntil}
            onChange={setValidUntil}
            minimumDate={new Date()}
            error={validError}
          />
        </Card>
      )}

      {review.isError && !rejecting && (
        <Banner tone="error" message={toUserMessage(review.error)} />
      )}

      {canReview && (
        <View style={styles.actions}>
          <View style={styles.flex}>
            <Button
              variant="danger"
              title="Rejeitar"
              disabled={review.isPending}
              onPress={() => setRejecting(true)}
            />
          </View>
          <View style={styles.flex}>
            <Button title="Aprovar" loading={review.isPending && !rejecting} onPress={approve} />
          </View>
        </View>
      )}

      <ReasonDialog
        visible={rejecting}
        title={`Rejeitar ${docTypeLabel[d.type]}?`}
        description={`${d.user_name.split(' ')[0]} verá o motivo e poderá enviar de novo.`}
        suggestions={REJECT_SUGGESTIONS}
        confirmLabel="Rejeitar"
        loading={review.isPending}
        error={review.isError ? toUserMessage(review.error) : null}
        onConfirm={(reason) =>
          review.mutate(
            { documentId: d.id, approve: false, reason },
            { onSuccess: () => router.back() },
          )
        }
        onClose={() => {
          review.reset();
          setRejecting(false);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: spacing.xl },
  content: { padding: spacing.lg, gap: spacing.md },
  flex: { flex: 1 },
  user: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
