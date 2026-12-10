import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme/tokens';
import {
  mapsApi,
  newSessionToken,
  type LatLng,
  type PlaceSuggestion,
  type ResolvedPlace,
} from './api';

/**
 * Campo com autocomplete do Google Places (via Edge Function).
 * Debounce de 350 ms e mínimo de 3 letras para economizar cota.
 */
export function PlaceSearchField({
  label,
  placeholder,
  value,
  onSelect,
  near,
  error,
}: {
  label: string;
  placeholder?: string;
  value: ResolvedPlace | null;
  onSelect: (place: ResolvedPlace | null) => void;
  near?: LatLng;
  error?: string;
}) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(!value);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const session = useRef(newSessionToken());
  const requestId = useRef(0);

  const searching = editing && text.trim().length >= 3;
  // Sugestões só aparecem enquanto há busca ativa (derivado, sem setState no efeito).
  const visibleSuggestions = searching ? suggestions : [];

  useEffect(() => {
    if (!searching) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setFetchError(null);
      try {
        const res = await mapsApi.autocomplete(text, session.current, near);
        if (id === requestId.current) setSuggestions(res.suggestions);
      } catch (err) {
        if (id === requestId.current) setFetchError(toUserMessage(err));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [text, searching, near]);

  const choose = async (s: PlaceSuggestion) => {
    setLoading(true);
    setFetchError(null);
    try {
      const place = await mapsApi.placeDetails(s.placeId, session.current);
      session.current = newSessionToken(); // sessão encerra na escolha
      onSelect({ ...place, name: place.name ?? s.mainText });
      setEditing(false);
      setSuggestions([]);
      setText('');
    } catch (err) {
      setFetchError(toUserMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <Text variant="caption" color={colors.textMuted} style={styles.label}>
        {label}
      </Text>

      {!editing && value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value.address}. Toque para alterar`}
          style={[styles.box, styles.selected]}
          onPress={() => setEditing(true)}
        >
          <MaterialCommunityIcons name="map-marker" size={20} color={colors.primary} />
          <View style={styles.flex}>
            {!!value.name && <Text variant="bodyStrong">{value.name}</Text>}
            <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
              {value.address}
            </Text>
          </View>
          <Text variant="caption" color={colors.primary}>
            Alterar
          </Text>
        </Pressable>
      ) : (
        <View style={[styles.box, !!error && { borderColor: colors.danger }]}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.textMuted} />
          <TextInput
            style={styles.input}
            placeholder={placeholder ?? 'Buscar endereço ou local'}
            placeholderTextColor={colors.textMuted}
            value={text}
            onChangeText={setText}
            autoCorrect={false}
            accessibilityLabel={label}
          />
          {loading && <ActivityIndicator size="small" color={colors.primary} />}
          {!!value && !loading && (
            <Pressable onPress={() => setEditing(false)} hitSlop={8}>
              <Text variant="caption" color={colors.textMuted}>
                Cancelar
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {visibleSuggestions.length > 0 && (
        <View style={styles.list}>
          {visibleSuggestions.map((s) => (
            <Pressable
              key={s.placeId}
              accessibilityRole="button"
              onPress={() => choose(s)}
              style={({ pressed }) => [
                styles.item,
                pressed && { backgroundColor: colors.primarySoft },
              ]}
            >
              <Text variant="bodyStrong">{s.mainText}</Text>
              {!!s.secondaryText && (
                <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                  {s.secondaryText}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      )}
      {!!(fetchError || error) && (
        <Text variant="caption" color={colors.danger}>
          {fetchError ?? error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { fontWeight: '600' },
  flex: { flex: 1, gap: 2 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
  selected: { paddingVertical: spacing.sm },
  input: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: spacing.sm },
  list: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  item: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 2,
  },
});
