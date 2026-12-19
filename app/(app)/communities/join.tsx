import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { AuthField } from '@/features/auth/components/AuthField';
import { useActiveCommunity } from '@/features/communities/ActiveCommunityProvider';
import { QrScannerModal } from '@/features/communities/components/QrScannerModal';
import {
  useJoinByCode,
  useRequestToJoin,
  useSearchCommunities,
} from '@/features/communities/hooks';
import { joinByCodeSchema, normalizeInviteCode } from '@/features/communities/schemas';
import { AppError } from '@/lib/errors';
import { colors, radii, spacing, typography } from '@/theme';

export default function JoinCommunityScreen() {
  const router = useRouter();
  const { communities, setActiveCommunityId } = useActiveCommunity();
  const joinByCode = useJoinByCode();
  const requestToJoin = useRequestToJoin();

  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>(undefined);
  const [codeSuccessId, setCodeSuccessId] = useState<string | null>(null);
  const [codeBannerError, setCodeBannerError] = useState<string | null>(null);
  const [scannerVisible, setScannerVisible] = useState(false);
  const joiningRef = useRef(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [requestError, setRequestError] = useState<string | null>(null);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [requestedIds, setRequestedIds] = useState<Set<string>>(() => new Set());

  const searchResult = useSearchCommunities(searchQuery);

  const myCommunityIds = useMemo(
    () => new Set(communities.map((community) => community.id)),
    [communities],
  );

  const visibleResults = useMemo(() => {
    const items = searchResult.data ?? [];
    return items.filter((item) => !myCommunityIds.has(item.id) || requestedIds.has(item.id));
  }, [myCommunityIds, requestedIds, searchResult.data]);

  const handleCodeChange = (text: string) => {
    setCodeInput(text.toUpperCase());
    setCodeError(undefined);
    setCodeBannerError(null);
    setCodeSuccessId(null);
  };

  const submitNormalizedCode = async (normalizedCode: string) => {
    if (joiningRef.current || joinByCode.isPending) return;
    joiningRef.current = true;
    setCodeBannerError(null);
    setCodeSuccessId(null);
    setCodeError(undefined);
    setCodeInput(normalizedCode);

    try {
      const communityId = await joinByCode.mutateAsync({ code: normalizedCode });
      setActiveCommunityId(communityId);
      setCodeSuccessId(communityId);
    } catch (err) {
      setCodeBannerError(
        err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
      );
    } finally {
      joiningRef.current = false;
    }
  };

  const handleJoinByCode = async () => {
    setCodeBannerError(null);
    setCodeSuccessId(null);

    const parsed = joinByCodeSchema.safeParse({ code: codeInput });
    if (!parsed.success) {
      setCodeError(parsed.error.issues[0]?.message);
      return;
    }

    await submitNormalizedCode(parsed.data.code);
  };

  const handleQrScanned = (code: string) => {
    if (joinByCode.isPending) return;
    setScannerVisible(false);
    void submitNormalizedCode(code);
  };

  const handleRequestToJoin = async (communityId: string) => {
    setRequestError(null);
    setPendingRequestId(communityId);

    try {
      await requestToJoin.mutateAsync({ communityId });
      setRequestedIds((prev) => new Set(prev).add(communityId));
    } catch (err) {
      setRequestError(
        err instanceof AppError ? err.userMessage : 'Something went wrong. Please try again.',
      );
    } finally {
      setPendingRequestId(null);
    }
  };

  const trimmedQuery = searchQuery.trim();
  const normalizedPreview = normalizeInviteCode(codeInput);

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topRow}>
            <Text style={styles.pageTitle}>Join a community</Text>
            <Button title="Back" variant="ghost" onPress={() => router.back()} />
          </View>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Join with invite code</Text>
            <Text style={styles.helperText}>
              Enter the 4-character code (for example, ABCD) or full COMM-XXXX code.
            </Text>

            {codeBannerError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text style={styles.errorBannerText}>{codeBannerError}</Text>
              </View>
            ) : null}

            {codeSuccessId ? (
              <View style={styles.successBanner} accessibilityRole="alert">
                <Text style={styles.successBannerText}>Joined! This community is now active.</Text>
              </View>
            ) : null}

            <AuthField
              label="Invite code"
              value={codeInput}
              onChangeText={handleCodeChange}
              placeholder="COMM-ABCD"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={9}
              editable={!joinByCode.isPending}
              error={codeError}
            />

            {normalizedPreview && normalizedPreview !== codeInput.trim() ? (
              <Text style={styles.helperText}>Formatted code: {normalizedPreview}</Text>
            ) : null}

            <Button
              title="Join with code"
              onPress={() => void handleJoinByCode()}
              loading={joinByCode.isPending}
              disabled={joinByCode.isPending}
            />

            <Button
              title="Scan QR"
              variant="secondary"
              disabled={joinByCode.isPending}
              onPress={() => setScannerVisible(true)}
            />

            {codeSuccessId ? (
              <Button
                title="Go to community"
                variant="secondary"
                onPress={() => router.replace('/(app)/(tabs)/feed')}
              />
            ) : null}
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Find in directory</Text>
            <AuthField
              label="Search communities"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Type at least 2 characters..."
              autoCorrect={false}
            />

            {requestError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text style={styles.errorBannerText}>{requestError}</Text>
              </View>
            ) : null}

            {trimmedQuery.length < 2 ? (
              <Text style={styles.helperText}>
                Enter at least 2 characters to search public community names.
              </Text>
            ) : searchResult.isLoading ? (
              <View style={styles.loadingList}>
                <Skeleton width="60%" height={18} />
                <Skeleton width="90%" height={14} />
              </View>
            ) : searchResult.isError ? (
              <Text style={styles.errorBannerText}>{searchResult.error.userMessage}</Text>
            ) : visibleResults.length === 0 ? (
              <EmptyState
                icon="search-outline"
                title="No new communities found"
                message="Try another search term or ask your admin for an invite code."
              />
            ) : (
              <View style={styles.resultsList}>
                {visibleResults.map((item) => {
                  const isRequested = requestedIds.has(item.id);
                  const isRequesting = pendingRequestId === item.id;

                  return (
                    <View key={item.id} style={styles.resultRow}>
                      <View style={styles.resultText}>
                        <Text style={styles.resultName}>{item.name}</Text>
                        {item.description ? (
                          <Text style={styles.resultDescription}>{item.description}</Text>
                        ) : null}
                        {isRequested ? (
                          <Text style={styles.pendingNote}>
                            Request sent. Waiting for admin approval.
                          </Text>
                        ) : null}
                      </View>
                      <Button
                        title={isRequested ? 'Requested' : 'Request to join'}
                        variant={isRequested ? 'secondary' : 'primary'}
                        loading={isRequesting}
                        disabled={isRequested || isRequesting}
                        onPress={() => void handleRequestToJoin(item.id)}
                      />
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <QrScannerModal
        visible={scannerVisible}
        isJoining={joinByCode.isPending}
        onClose={() => setScannerVisible(false)}
        onCodeScanned={handleQrScanned}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: spacing.base,
    gap: spacing.base,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  pageTitle: {
    ...typography.variants.title,
    color: colors.textPrimary,
  },
  sectionCard: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  helperText: {
    ...typography.variants.caption,
    color: colors.textSecondary,
  },
  loadingList: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  resultsList: {
    gap: spacing.md,
  },
  resultRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  resultText: {
    gap: spacing.xs,
  },
  resultName: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  resultDescription: {
    ...typography.variants.body,
    color: colors.textSecondary,
  },
  pendingNote: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.status.pending.solid,
  },
  errorBanner: {
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  errorBannerText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.danger,
  },
  successBanner: {
    backgroundColor: colors.status.resolved.tint,
    borderWidth: 1,
    borderColor: colors.status.resolved.solid,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  successBannerText: {
    ...typography.variants.caption,
    fontWeight: typography.weights.semibold,
    color: colors.status.resolved.solid,
  },
});
