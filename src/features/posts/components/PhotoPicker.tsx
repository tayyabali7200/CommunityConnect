import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { pickFromCamera, pickFromGallery } from '@/features/posts/photo';
import { AppError } from '@/lib/errors';
import { colors, radii, spacing, typography } from '@/theme';

export interface PhotoPickerProps {
  uri: string | null;
  disabled?: boolean;
  onChange: (uri: string | null) => void;
}

export function PhotoPicker({ uri, disabled = false, onChange }: PhotoPickerProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePick = async (source: 'camera' | 'gallery') => {
    setError(null);
    setBusy(true);
    try {
      const selectedUri = source === 'camera' ? await pickFromCamera() : await pickFromGallery();
      if (selectedUri) {
        onChange(selectedUri);
      }
    } catch (err) {
      setError(
        err instanceof AppError ? err.userMessage : 'Could not access photos. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const isLocked = disabled || busy;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Photo (optional)</Text>

      {uri ? (
        <View style={styles.previewWrapper}>
          <Image
            source={{ uri }}
            style={styles.preview}
            resizeMode="cover"
            accessibilityLabel="Selected issue photo preview"
          />
          <Button
            title="Remove photo"
            variant="secondary"
            disabled={isLocked}
            onPress={() => {
              setError(null);
              onChange(null);
            }}
          />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button
            title="Take photo"
            variant="secondary"
            disabled={isLocked}
            loading={busy}
            onPress={() => void handlePick('camera')}
            style={styles.actionButton}
          />
          <Button
            title="Choose from gallery"
            variant="secondary"
            disabled={isLocked}
            onPress={() => void handlePick('gallery')}
            style={styles.actionButton}
          />
        </View>
      )}

      {error ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  label: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actionButton: {
    flexGrow: 1,
  },
  previewWrapper: {
    gap: spacing.sm,
  },
  preview: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  errorText: {
    ...typography.variants.caption,
    color: colors.danger,
  },
});
