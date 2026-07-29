import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Camera,
  type CameraRef,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
} from 'react-native-vision-camera';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import {
  getLiveScoreRowsFromRecognition,
  getScanWarning,
  summarizePlayerRows,
} from './src/scorecardParser';

type ScanStatus = 'idle' | 'capturing' | 'ready' | 'warning' | 'error';

type EditablePlayerRow = {
  id: string;
  name: string;
  needsReview: boolean;
  scores: string[];
};

type ScanState = {
  ocrHint: string;
  rows: EditablePlayerRow[];
  status: ScanStatus;
  warning: string | null;
};

const DISPLAY_HOLE_COUNT = 9;
const CAPTURE_ERROR_COPY = 'Could not read that capture. Try again.';

const INITIAL_SCAN_STATE: ScanState = {
  ocrHint: '',
  rows: [],
  status: 'idle',
  warning: null,
};

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const device = useCameraDevice('back');
  const photoOutput = usePhotoOutput();
  const cameraRef = useRef<CameraRef>(null);
  const scanBusyRef = useRef(false);
  const isMountedRef = useRef(true);
  const { canRequestPermission, hasPermission, requestPermission } =
    useCameraPermission();
  const [scanState, setScanState] = useState<ScanState>(INITIAL_SCAN_STATE);
  const [isForeground, setIsForeground] = useState(isForegroundAppState);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Keep the camera off while the app is backgrounded so it does not hold the
  // capture session (and the privacy indicator) when it is not on screen.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', () => {
      setIsForeground(isForegroundAppState());
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!hasPermission && canRequestPermission) {
      requestPermission().catch(() => {
        // The permission screen stays visible and offers a retry.
      });
    }
  }, [canRequestPermission, hasPermission, requestPermission]);

  const openPermissionSettings = useCallback(() => {
    if (canRequestPermission) {
      requestPermission().catch(() => {
        Linking.openSettings().catch(() => {});
      });
      return;
    }
    Linking.openSettings().catch(() => {});
  }, [canRequestPermission, requestPermission]);

  const captureScorecard = useCallback(async () => {
    if (scanBusyRef.current || !cameraRef.current || !hasPermission || !device) {
      return;
    }

    Keyboard.dismiss();
    scanBusyRef.current = true;
    setScanState(prev => ({
      ...prev,
      status: 'capturing',
      warning: null,
    }));

    try {
      const uri = await captureFrameUri(cameraRef.current, photoOutput);
      const result = await TextRecognition.recognize(uri);
      if (!isMountedRef.current) {
        return;
      }

      const parsedRowsFull = getLiveScoreRowsFromRecognition(result);
      const parsedRows = parsedRowsFull.map(row => ({
        id: row.id,
        name: row.name,
        needsReview: row.confidence === 'review',
        scores: toEditableScores(row.scores),
      }));
      const warning = getScanWarning(parsedRowsFull);

      setScanState({
        ocrHint: summarizePlayerRows(parsedRowsFull).slice(0, 160),
        rows: parsedRows,
        status: warning ? 'warning' : 'ready',
        warning,
      });
    } catch (error) {
      if (__DEV__) {
        console.warn('Scorecard capture failed', error);
      }
      if (!isMountedRef.current) {
        return;
      }
      setScanState(prev => ({
        ...prev,
        status: 'error',
        warning: CAPTURE_ERROR_COPY,
      }));
    } finally {
      scanBusyRef.current = false;
    }
  }, [device, hasPermission, photoOutput]);

  const resetScore = useCallback(() => {
    Keyboard.dismiss();
    setScanState(INITIAL_SCAN_STATE);
  }, []);

  const updateHoleScore = useCallback(
    (rowId: string, holeIndex: number, value: string) => {
      const normalized = value.replace(/[^\d]/g, '').slice(0, 2);
      setScanState(prev => ({
        ...prev,
        rows: prev.rows.map(row =>
          row.id === rowId
            ? {
                ...row,
                scores: row.scores.map((score, index) =>
                  index === holeIndex ? normalized : score,
                ),
              }
            : row,
        ),
      }));
    },
    [],
  );

  const cameraStatusCopy =
    scanState.status === 'error'
      ? 'OCR error'
      : scanState.status === 'warning'
      ? 'Needs review'
      : scanState.status === 'capturing'
      ? 'Capturing...'
      : scanState.rows.length > 0
      ? 'Score captured'
      : 'Point camera at scorecard';

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        hidden
      />
      {hasPermission && device ? (
        <>
          <Camera
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={isForeground}
            orientationSource="device"
            outputs={[photoOutput]}
            resizeMode="cover"
          />

          <SafeAreaView style={styles.content}>
            <View
              accessibilityLiveRegion="polite"
              accessibilityRole="header"
              style={styles.headerBadge}>
              <Text style={styles.headerText}>{cameraStatusCopy}</Text>
            </View>

            {scanState.warning ? (
              <View
                accessibilityLiveRegion="polite"
                accessibilityRole="alert"
                style={styles.warningBanner}>
                <Text style={styles.warningText}>{scanState.warning}</Text>
              </View>
            ) : null}

            <View style={styles.mainScorePanel}>
              <Text style={styles.mainScoreLabel}>Score</Text>

              <View style={styles.scoreHeaderRow}>
                <Text style={styles.nameHeader}>Name</Text>
                <View style={styles.holeHeaderRow}>
                  {Array.from({ length: DISPLAY_HOLE_COUNT }, (_, index) => (
                    <Text key={`hole-${index}`} style={styles.holeHeaderCell}>
                      {index + 1}
                    </Text>
                  ))}
                  <Text style={styles.totalHeaderCell}>T</Text>
                </View>
              </View>

              {scanState.rows.length === 0 ? (
                <Text style={styles.mainScorePlaceholder}>
                  Capture to scan the scorecard.
                </Text>
              ) : (
                <ScrollView
                  contentContainerStyle={styles.rowsScrollContent}
                  keyboardShouldPersistTaps="handled"
                  style={styles.rowsScrollView}>
                  {scanState.rows.map(row => (
                    <View
                      key={row.id}
                      style={[
                        styles.scoreRow,
                        row.needsReview && styles.scoreRowNeedsReview,
                      ]}>
                      <Text
                        accessibilityLabel={
                          row.needsReview
                            ? `${row.name}, needs review`
                            : row.name
                        }
                        numberOfLines={1}
                        style={styles.scoreName}>
                        {row.name}
                      </Text>
                      <View style={styles.holeInputsRow}>
                        {row.scores.map((score, holeIndex) => (
                          <TextInput
                            accessibilityLabel={`Hole ${holeIndex + 1} score for ${
                              row.name
                            }`}
                            key={`${row.id}-${holeIndex}`}
                            keyboardType="number-pad"
                            maxLength={2}
                            onChangeText={nextValue =>
                              updateHoleScore(row.id, holeIndex, nextValue)
                            }
                            style={[
                              styles.scoreInput,
                              !score && styles.scoreInputEmpty,
                            ]}
                            value={score}
                          />
                        ))}
                        <Text
                          accessibilityLabel={`Total for ${row.name}`}
                          style={styles.scoreTotal}>
                          {getEditableScoreTotal(row.scores)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>

            {scanState.ocrHint ? (
              <Text numberOfLines={1} style={styles.sawText}>
                Saw: {scanState.ocrHint}
              </Text>
            ) : null}

            <View style={styles.bottomControls}>
              <Pressable
                accessibilityHint="Takes a photo and reads the scorecard"
                accessibilityLabel="Capture scorecard"
                accessibilityRole="button"
                accessibilityState={{
                  busy: scanState.status === 'capturing',
                  disabled: scanState.status === 'capturing',
                }}
                disabled={scanState.status === 'capturing'}
                onPress={captureScorecard}
                style={({ pressed }) => [
                  styles.captureButton,
                  pressed && styles.captureButtonPressed,
                  scanState.status === 'capturing' &&
                    styles.captureButtonDisabled,
                ]}>
                {scanState.status === 'capturing' ? (
                  <ActivityIndicator color="#0f172a" />
                ) : (
                  <Text style={styles.captureButtonText}>Capture</Text>
                )}
              </Pressable>

              <Pressable
                accessibilityHint="Clears the scanned rows"
                accessibilityLabel="Reset scorecard"
                accessibilityRole="button"
                onPress={resetScore}
                style={({ pressed }) => [
                  styles.resetButton,
                  pressed && styles.resetButtonPressed,
                ]}>
                <Text style={styles.resetButtonText}>Reset</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </>
      ) : (
        <View style={styles.permissionContainer}>
          <Text style={styles.permissionTitle}>
            {hasPermission
              ? 'No camera found'
              : 'Camera permission is required'}
          </Text>
          <Text style={styles.permissionText}>
            {hasPermission
              ? 'Connect a camera-capable device to scan a scorecard.'
              : 'Golf Lens reads scorecards through the camera. Nothing is uploaded or saved off your device.'}
          </Text>
          {hasPermission ? null : (
            <Pressable
              accessibilityLabel="Allow camera access"
              accessibilityRole="button"
              onPress={openPermissionSettings}
              style={({ pressed }) => [
                styles.captureButton,
                styles.permissionButton,
                pressed && styles.captureButtonPressed,
              ]}>
              <Text style={styles.captureButtonText}>
                {canRequestPermission ? 'Allow camera access' : 'Open Settings'}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

type PhotoOutput = ReturnType<typeof usePhotoOutput>;

function isForegroundAppState() {
  const state = AppState.currentState;
  return state !== 'background' && state !== 'inactive';
}

async function captureFrameUri(camera: CameraRef, photoOutput: PhotoOutput) {
  if (Platform.OS === 'ios') {
    const photo = await photoOutput.capturePhoto(
      {
        enableShutterSound: false,
        flashMode: 'off',
      },
      {},
    );

    try {
      return toFileUri(await photo.saveToTemporaryFileAsync());
    } finally {
      photo.dispose();
    }
  }

  const snapshot = await camera.takeSnapshot();
  return toFileUri(await snapshot.saveToTemporaryFileAsync('jpg', 85));
}

function toEditableScores(scores: number[]) {
  return Array.from({ length: DISPLAY_HOLE_COUNT }, (_, index) => {
    const score = scores[index];
    return Number.isInteger(score) ? String(score) : '';
  });
}

function getEditableScoreTotal(scores: string[]) {
  return scores.reduce((sum, scoreText) => {
    const value = Number(scoreText);
    if (Number.isFinite(value) && value > 0) {
      return sum + value;
    }
    return sum;
  }, 0);
}

function toFileUri(pathOrUri: string) {
  if (/^(file|content|https?):\/\//.test(pathOrUri)) {
    return pathOrUri;
  }
  return `file://${pathOrUri}`;
}

const styles = StyleSheet.create({
  bottomControls: {
    bottom: 16,
    flexDirection: 'row',
    gap: 8,
    left: 14,
    position: 'absolute',
    right: 14,
  },
  captureButton: {
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    flex: 1,
    justifyContent: 'center',
    minHeight: 46,
  },
  captureButtonDisabled: {
    opacity: 0.65,
  },
  captureButtonPressed: {
    opacity: 0.8,
  },
  captureButtonText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '800',
  },
  container: {
    backgroundColor: '#000000',
    flex: 1,
  },
  content: {
    flex: 1,
  },
  headerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(2, 6, 23, 0.7)',
    borderColor: 'rgba(148, 163, 184, 0.5)',
    borderRadius: 8,
    borderWidth: 1,
    marginLeft: 14,
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  headerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  holeHeaderCell: {
    color: '#93c5fd',
    fontSize: 11,
    textAlign: 'center',
    width: 28,
  },
  holeHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  holeInputsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  mainScoreLabel: {
    color: '#bae6fd',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  mainScorePanel: {
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.66)',
    borderColor: 'rgba(148, 163, 184, 0.55)',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 16,
    maxWidth: 420,
    minHeight: 110,
    paddingHorizontal: 10,
    paddingVertical: 10,
    width: '96%',
  },
  mainScorePlaceholder: {
    color: '#e2e8f0',
    fontSize: 13,
    marginTop: 6,
  },
  nameHeader: {
    color: '#93c5fd',
    flexShrink: 0,
    fontSize: 10,
    fontWeight: '700',
    width: 66,
  },
  permissionButton: {
    flex: 0,
    maxWidth: 320,
    paddingHorizontal: 24,
    width: '100%',
  },
  permissionContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  permissionText: {
    color: '#cbd5e1',
    fontSize: 16,
    lineHeight: 23,
    marginBottom: 22,
    textAlign: 'center',
  },
  permissionTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  resetButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    borderColor: 'rgba(148, 163, 184, 0.6)',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 46,
  },
  resetButtonPressed: {
    opacity: 0.78,
  },
  resetButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  rowsScrollContent: {
    gap: 5,
    paddingBottom: 4,
  },
  rowsScrollView: {
    marginTop: 6,
    maxHeight: 240,
  },
  sawText: {
    bottom: 72,
    color: '#bae6fd',
    fontSize: 11,
    left: 14,
    position: 'absolute',
    right: 14,
  },
  scoreHeaderRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scoreInput: {
    backgroundColor: 'rgba(2, 6, 23, 0.68)',
    borderColor: 'rgba(148, 163, 184, 0.44)',
    borderRadius: 4,
    borderWidth: 1,
    color: '#ffffff',
    fontSize: 15,
    height: 36,
    paddingVertical: 0,
    textAlign: 'center',
    width: 28,
  },
  scoreInputEmpty: {
    backgroundColor: 'rgba(127, 29, 29, 0.55)',
    borderColor: '#fca5a5',
  },
  scoreName: {
    color: '#ffffff',
    flexShrink: 0,
    fontSize: 13,
    fontWeight: '600',
    width: 66,
  },
  scoreRow: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderRadius: 6,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  scoreRowNeedsReview: {
    backgroundColor: 'rgba(127, 29, 29, 0.28)',
    borderColor: 'rgba(252, 165, 165, 0.75)',
  },
  scoreTotal: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'right',
    width: 34,
  },
  totalHeaderCell: {
    color: '#93c5fd',
    fontSize: 11,
    textAlign: 'right',
    width: 34,
  },
  warningBanner: {
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    borderColor: 'rgba(148, 163, 184, 0.65)',
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 10,
    maxWidth: '92%',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  warningText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
});

export default App;
