import { useRef } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text } from 'react-native';

import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export interface DeletePostButtonProps {
  isDeleting?: boolean;
  onConfirmDelete: () => Promise<void>;
}

export function DeletePostButton({ isDeleting = false, onConfirmDelete }: DeletePostButtonProps) {
  const deletingRef = useRef(false);

  const handlePress = () => {
    if (isDeleting || deletingRef.current) return;

    Alert.alert('Delete post', 'Delete this post permanently? This removes its photos and votes.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (deletingRef.current) return;
          deletingRef.current = true;
          void onConfirmDelete().finally(() => {
            deletingRef.current = false;
          });
        },
      },
    ]);
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDeleting}
      accessibilityRole="button"
      accessibilityLabel="Delete post"
      accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
      style={({ pressed }) => [
        styles.button,
        pressed && !isDeleting && styles.pressed,
        isDeleting && styles.disabled,
      ]}
    >
      {isDeleting ? (
        <ActivityIndicator color={colors.danger} />
      ) : (
        <Text style={styles.text}>Delete post</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.base,
  },
  text: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.danger,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.6,
  },
});
