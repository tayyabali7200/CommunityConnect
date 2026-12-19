import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, EmptyState } from '@/components/ui';
import { parseScannedInviteCode } from '@/features/communities/inviteScan';
import { colors, radii, spacing, typography } from '@/theme';

export interface QrScannerModalProps {
  visible: boolean;
  isJoining?: boolean;
  onClose: () => void;
  onCodeScanned: (code: string) => void;
}

export function QrScannerModal({
  visible,
  isJoining = false,
  onClose,
  onCodeScanned,
}: QrScannerModalProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanLocked, setScanLocked] = useState(false);
  const handlingRef = useRef(false);

  const resetAndClose = () => {
    handlingRef.current = false;
    setScanLocked(false);
    setScanError(null);
    onClose();
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (isJoining || handlingRef.current || scanLocked) {
      return;
    }

    handlingRef.current = true;
    const parsed = parseScannedInviteCode(result.data ?? '');
    if (!parsed.valid) {
      setScanError(parsed.error);
      setScanLocked(true);
      return;
    }

    setScanError(null);
    setScanLocked(true);
    onCodeScanned(parsed.code);
  };

  const handleScanAgain = () => {
    handlingRef.current = false;
    setScanLocked(false);
    setScanError(null);
  };

  const renderBody = () => {
    if (!permission) {
      return (
        <View style={styles.fallbackWrap}>
          <Card>
            <EmptyState
              icon="camera-outline"
              title="Checking camera access"
              message="Please wait a moment while we check camera permissions."
            />
          </Card>
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View style={styles.fallbackWrap}>
          <Card style={styles.fallbackCard}>
            <EmptyState
              icon="camera-outline"
              title="Camera access needed"
              message="Enable camera permission to scan invite QR codes, or go back and type the COMM-XXXX code manually."
            />
            {permission.canAskAgain ? (
              <Button title="Allow camera" onPress={() => void requestPermission()} />
            ) : null}
            <Button title="Type code instead" variant="secondary" onPress={resetAndClose} />
          </Card>
        </View>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={isJoining || scanLocked ? undefined : handleBarcodeScanned}
        />

        <View style={styles.footerCardWrap}>
          <Card style={styles.footerCard}>
            {scanError ? (
              <>
                <Text style={styles.errorText} accessibilityRole="alert">
                  {scanError}
                </Text>
                <View style={styles.footerButtons}>
                  <Button
                    title="Scan again"
                    onPress={handleScanAgain}
                    style={styles.footerButton}
                  />
                  <Button
                    title="Type code"
                    variant="secondary"
                    onPress={resetAndClose}
                    style={styles.footerButton}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={styles.helperText}>
                  {isJoining
                    ? 'Joining community...'
                    : 'Point your camera at a CommunityConnect invite QR code.'}
                </Text>
                <Button title="Cancel" variant="secondary" onPress={resetAndClose} />
              </>
            )}
          </Card>
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={resetAndClose}
      presentationStyle="fullScreen"
    >
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Scan invite QR</Text>
          <Button title="Close" variant="ghost" onPress={resetAndClose} />
        </View>
        {renderBody()}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerTitle: {
    ...typography.variants.heading,
    color: colors.textPrimary,
  },
  fallbackWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.base,
  },
  fallbackCard: {
    gap: spacing.sm,
  },
  cameraContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  camera: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  footerCardWrap: {
    padding: spacing.base,
  },
  footerCard: {
    gap: spacing.sm,
    borderRadius: radii.lg,
  },
  helperText: {
    ...typography.variants.body,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorText: {
    ...typography.variants.body,
    fontWeight: typography.weights.semibold,
    color: colors.danger,
    textAlign: 'center',
  },
  footerButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  footerButton: {
    flex: 1,
  },
});
