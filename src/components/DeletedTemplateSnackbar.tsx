import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, typography } from '../constants/theme';
import { DEFAULT_TEMPLATE } from '../constants/templates';
import { useAuth } from '../context/AuthContext';
import { restoreCustomTemplate } from '../services/customTemplateService';
import { DeletedTemplateNotice, onTemplateDeleted } from '../state/templateTrash';

/**
 * App-wide "Template deleted · Undo" bar. Mounted in the root layout because the
 * template editor closes the moment you delete.
 */
export default function DeletedTemplateSnackbar() {
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const [notice, setNotice] = useState<DeletedTemplateNotice | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(
    () =>
      onTemplateDeleted((n) => {
        setMessage(null);
        setNotice(n);
      }),
    []
  );

  const undo = useCallback(async () => {
    if (!notice || !user?.uid) return;
    const current = notice;
    setNotice(null);
    try {
      await restoreCustomTemplate(user.uid, profileRef.current, current);
      setMessage(`Restored "${current.template.name}".`);
    } catch {
      setMessage("Couldn't restore the template. Check your connection and try again.");
    }
  }, [notice, user?.uid]);

  const deletedText = notice
    ? `Deleted "${notice.template.name}".` +
      (notice.wasDefault ? ` New notes now start with ${DEFAULT_TEMPLATE.name}.` : '')
    : '';

  return (
    <>
      <Snackbar
        visible={!!notice}
        onDismiss={() => setNotice(null)}
        duration={7000}
        style={[styles.snackbar, { marginBottom: insets.bottom + 56 }]}
        action={{ label: 'Undo', textColor: colors.accent.keyIdea, onPress: undo }}
      >
        <Text style={styles.text}>{deletedText}</Text>
      </Snackbar>
      <Snackbar
        visible={!!message}
        onDismiss={() => setMessage(null)}
        duration={4000}
        style={[styles.snackbar, { marginBottom: insets.bottom + 56 }]}
      >
        <Text style={styles.text}>{message}</Text>
      </Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  snackbar: {
    backgroundColor: colors.bg.surfaceRaised,
  },
  text: {
    ...typography.label,
    color: colors.text.primary,
  },
});
