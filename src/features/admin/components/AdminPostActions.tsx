import { useRef, useState } from 'react';
import { Alert, Image, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Chip } from '@/components/ui';
import { ADMIN_NOTE_MAX, adminUpdateSchema, type AdminQueueItem } from '@/features/admin/schemas';
import { allowedNextStatuses, isFinal, URGENCY_OPTIONS } from '@/features/admin/statusRules';
import { pickFromCamera, pickFromGallery } from '@/features/posts/photo';
import { type UrgencyLevel } from '@/features/posts/schemas';
import { AppError } from '@/lib/errors';
import { colors, radii, spacing, STATUS_META, typography, type PostStatus } from '@/theme';

export interface AdminPostActionsProps {
  post: AdminQueueItem;
  isSubmitting: boolean;
  onSubmit: (payload: {
    newStatus: PostStatus;
    note: string;
    urgency: UrgencyLevel | null;
    clearUrgency: boolean;
    resolutionPhotoUri: string | null;
  }) => Promise<void>;
}

export function AdminPostActions({ post, isSubmitting, onSubmit }: AdminPostActionsProps) {
  const submittingRef = useRef(false);
  const [selectedStatus, setSelectedStatus] = useState<PostStatus>(post.status);
  const [note, setNote] = useState('');
  const [urgency, setUrgency] = useState<UrgencyLevel | null>(post.urgency);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (isFinal(post.status)) {
    return (
      <Card style={styles.closedCard}>
        <Text style={styles.closedTitle}>This issue is closed</Text>
        <Text style={styles.closedMessage}>
          This report is marked as {STATUS_META[post.status].label.toLowerCase()} and cannot receive
          further updates.
        </Text>
      </Card>
    );
  }

  const statusOptions: PostStatus[] = [post.status, ...allowedNextStatuses(post.status)];
  const trimmedNote = note.trim();
  const statusChanged = selectedStatus !== post.status;
  const urgencyChanged = urgency !== post.urgency;
  const hasChange = statusChanged || urgencyChanged || trimmedNote.length > 0;

  const parsed = adminUpdateSchema.safeParse({
    status: selectedStatus,
    note,
    urgency,
  });

  const noteError = !parsed.success
    ? parsed.error.issues.find((issue) => issue.path[0] === 'note')?.message
    : undefined;

  const canSubmit = parsed.success && hasChange && !isSubmitting && !photoBusy;

  const handlePickPhoto = async (source: 'camera' | 'gallery') => {
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const uri = source === 'camera' ? await pickFromCamera() : await pickFromGallery();
      if (uri) setPhotoUri(uri);
    } catch (error) {
      setPhotoError(
        error instanceof AppError
          ? error.userMessage
          : 'Could not access photos. Please try again.',
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const executeSubmit = async () => {
    if (submittingRef.current || isSubmitting) return;
    submittingRef.current = true;
    setFormError(null);
    setSuccessMessage(null);

    try {
      const clearUrgency = post.urgency !== null && urgency === null;
      await onSubmit({
        newStatus: selectedStatus,
        note: trimmedNote,
        urgency: clearUrgency ? null : urgency,
        clearUrgency,
        resolutionPhotoUri: selectedStatus === 'resolved' ? photoUri : null,
      });
      setNote('');
      setPhotoUri(null);
      setSuccessMessage('Update saved.');
    } catch (error) {
      setFormError(
        error instanceof AppError ? error.userMessage : 'Something went wrong. Please try again.',
      );
    } finally {
      submittingRef.current = false;
    }
  };

  const handleSubmitPress = () => {
    if (!canSubmit) return;

    if (selectedStatus === 'resolved' || selectedStatus === 'rejected') {
      const actionLabel = selectedStatus === 'resolved' ? 'Mark as Resolved' : 'Mark as Rejected';
      Alert.alert(actionLabel, "This can't be undone.", [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: selectedStatus === 'rejected' ? 'destructive' : 'default',
          onPress: () => void executeSubmit(),
        },
      ]);
      return;
    }

    void executeSubmit();
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.sectionTitle}>Admin controls</Text>

      {successMessage ? (
        <View style={styles.successBanner} accessibilityRole="text">
          <Text style={styles.successText}>{successMessage}</Text>
        </View>
      ) : null}

      {formError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{formError}</Text>
        </View>
      ) : null}

      <View style={styles.field}>
        <Text style={styles.label}>Status</Text>
        <View style={styles.chipWrap}>
          {statusOptions.map((status) => (
            <Chip
              key={status}
              label={
                status === post.status
                  ? `${STATUS_META[status].label} (current)`
                  : STATUS_META[status].label
              }
              selected={selectedStatus === status}
              onPress={
                isSubmitting
                  ? undefined
                  : () => {
                      setSelectedStatus(status);
                      setFormError(null);
                      setSuccessMessage(null);
                      if (status !== 'resolved') {
                        setPhotoUri(null);
                      }
                    }
              }
            />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Urgency</Text>
        <View style={styles.chipWrap}>
          <Chip
            label="None"
            selected={urgency === null}
            onPress={isSubmitting ? undefined : () => setUrgency(null)}
          />
          {URGENCY_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={urgency === option.value}
              onPress={isSubmitting ? undefined : () => setUrgency(option.value)}
            />
          ))}
        </View>
      </View>

      <View style={styles.field}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>
            {selectedStatus === 'rejected' ? 'Note (required for rejection)' : 'Official note'}
          </Text>
          <Text style={styles.counter}>
            {trimmedNote.length}/{ADMIN_NOTE_MAX}
          </Text>
        </View>
        <TextInput
          value={note}
          onChangeText={(text) => {
            setNote(text);
            if (formError) setFormError(null);
            if (successMessage) setSuccessMessage(null);
          }}
          placeholder="Explain the status update or next steps..."
          placeholderTextColor={colors.textSecondary}
          multiline
          maxLength={ADMIN_NOTE_MAX}
          editable={!isSubmitting}
          textAlignVertical="top"
          accessibilityLabel="Official admin note"
          style={[styles.textarea, noteError ? styles.textareaError : undefined]}
        />
        {noteError ? (
          <Text style={styles.fieldError} accessibilityRole="alert">
            {noteError}
          </Text>
        ) : null}
      </View>

      {selectedStatus === 'resolved' ? (
        <View style={styles.field}>
          <Text style={styles.label}>Add After photo (optional)</Text>
          {photoUri ? (
            <View style={styles.photoPreviewWrap}>
              <Image
                source={{ uri: photoUri }}
                style={styles.photoPreview}
                resizeMode="cover"
                accessibilityLabel="Selected After photo preview"
              />
              <Button
                title="Remove After photo"
                variant="secondary"
                disabled={isSubmitting || photoBusy}
                onPress={() => setPhotoUri(null)}
              />
            </View>
          ) : (
            <View style={styles.photoButtons}>
              <Button
                title="Take photo"
                variant="secondary"
                loading={photoBusy}
                disabled={isSubmitting || photoBusy}
                onPress={() => void handlePickPhoto('camera')}
                style={styles.photoButton}
              />
              <Button
                title="Choose from gallery"
                variant="secondary"
                disabled={isSubmitting || photoBusy}
                onPress={() => void handlePickPhoto('gallery')}
                style={styles.photoButton}
              />
            </View>
          )}
          {photoError ? (
            <Text style={styles.fieldError} accessibilityRole="alert">
              {photoError}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Button
        title="Save update"
        onPress={handleSubmitPress}
        loading={isSubmitting}
        disabled={!canSubmit}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.base,
  },
  sectionTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  closedCard: {
    gap: spacing.xs,
    backgroundColor: colors.surfaceMuted,
  },
  closedTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  closedMessage: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  field: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  label: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  counter: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  textarea: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...typography.variants.body,
    color: colors.textPrimary,
  },
  textareaError: {
    borderColor: colors.danger,
  },
  fieldError: {
    ...typography.variants.caption,
    color: colors.danger,
  },
  photoButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photoButton: {
    flexGrow: 1,
  },
  photoPreviewWrap: {
    gap: spacing.sm,
  },
  photoPreview: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  errorBanner: {
    backgroundColor: colors.dangerTint,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  errorText: {
    ...typography.variants.caption,
    color: colors.danger,
  },
  successBanner: {
    backgroundColor: colors.status.resolved.tint,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  successText: {
    ...typography.variants.caption,
    color: colors.status.resolved.solid,
  },
});
