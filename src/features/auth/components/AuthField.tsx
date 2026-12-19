import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radii, spacing, TOUCH_TARGET_MIN, typography } from '@/theme';

export interface AuthFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  isPassword?: boolean;
}

export function AuthField({
  label,
  error,
  isPassword = false,
  editable = true,
  ...inputProps
}: AuthFieldProps) {
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrapper, Boolean(error) && styles.inputWrapperError]}>
        <TextInput
          {...inputProps}
          editable={editable}
          secureTextEntry={isPassword && hidden}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, !editable && styles.inputDisabled]}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? `Show ${label}` : `Hide ${label}`}
            style={styles.eyeButton}
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH_TARGET_MIN,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
  },
  inputWrapperError: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    ...typography.variants.body,
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
  },
  inputDisabled: {
    opacity: 0.6,
  },
  eyeButton: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.sm,
  },
  errorText: {
    ...typography.variants.caption,
    color: colors.danger,
  },
});
