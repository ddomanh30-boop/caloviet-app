import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { BarcodePanel } from '../components/BarcodePanel';
import { CustomBlocksRenderer } from '../components/CustomBlocksRenderer';
import { useAppConfig } from '../context/AppConfigContext';
import { DEMO_SCAN_PRESETS } from '../data/demoScans';
import {
  analyzeMealAudioAuto,
  analyzeMealPhotoAuto,
  analyzeMealTextAuto,
} from '../services/aiClient';
import { COLORS, SHADOW } from '../theme/colors';
import { AppSettings, MealAnalysisResult, ScanMode, VietnameseFoodItem } from '../types';
import { notify } from '../utils/dialog';

interface ScanScreenProps {
  initialMode: ScanMode;
  settings: AppSettings;
  extraFoods?: VietnameseFoodItem[];
  onAnalysisReady: (result: MealAnalysisResult) => void;
  onOpenProfile: () => void;
  onOpenLibrary: () => void;
}

const TEXT_SUGGESTIONS = [
  '1 tô phở bò tái + 1 ly trà sữa 30% đường',
  '150g cơm trắng, 120g ức gà áp chảo, bông cải luộc',
  '1 ổ bánh mì ốp la 2 trứng + 1 ly cà phê sữa đá',
  '1 đĩa cơm tấm sườn nướng ít dầu + 1 trái ổi',
];

export function ScanScreen({
  initialMode,
  settings,
  extraFoods = [],
  onAnalysisReady,
  onOpenLibrary,
}: ScanScreenProps) {
  const { config, theme, content, ux, backendUrl } = useAppConfig();
  const [mode, setMode] = useState<ScanMode>(initialMode);
  const [mealText, setMealText] = useState('');
  const [loadingText, setLoadingText] = useState<string | null>(null);
  const [loadingSubIdx, setLoadingSubIdx] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingActiveRef = useRef(false);

  const hasCloudKey = Boolean(settings.geminiApiKey.trim() || config.ai?.hasServerKey);
  const aiTexts = content.aiTexts;
  const motivationalLoadingLines = [
    aiTexts.scanLoadingSub,
    'Chờ chút nữa thôi, đang tính toán chi tiết từng thành phần...',
    'Kiên trì từng bữa nhỏ, kết quả lớn đang tới rất gần!',
  ];

  useEffect(() => {
    if (!loadingText) {
      setLoadingSubIdx(0);
      return;
    }
    const id = setInterval(() => {
      setLoadingSubIdx((prev) => (prev + 1) % motivationalLoadingLines.length);
    }, 2400);
    return () => clearInterval(id);
  }, [loadingText, motivationalLoadingLines.length]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recordingActiveRef.current) {
        recordingActiveRef.current = false;
        audioRecorder.stop().catch(() => {});
      }
    };
  }, [audioRecorder]);

  const processSelectedImage = async (asset: ImagePicker.ImagePickerAsset) => {
    setLoadingText(aiTexts.scanLoadingPhoto);
    try {
      let base64Image = asset.base64 ?? null;
      let mimeType = asset.mimeType ?? 'image/jpeg';

      // Downscale large camera photos to max 960px JPEG (~80-120KB) for 3-5x faster AI upload & inference
      try {
        const shouldResize = !asset.width || asset.width > 960;
        const resized = await manipulateAsync(
          asset.uri,
          shouldResize ? [{ resize: { width: 960 } }] : [],
          { compress: 0.62, format: SaveFormat.JPEG, base64: true }
        );
        if (resized.base64) {
          base64Image = resized.base64;
          mimeType = 'image/jpeg';
        }
      } catch {
        // Fallback to original base64 if manipulation fails on any device
      }

      const result = await analyzeMealPhotoAuto({
        backendUrl,
        settings,
        base64Image,
        mimeType,
        imageUri: asset.uri,
        extraFoods,
      });
      onAnalysisReady(result);
    } catch (error) {
      notify(
        'Chưa phân tích được ảnh',
        error instanceof Error ? error.message : 'Vui lòng thử lại hoặc dùng tab Nói / Gõ.'
      );
    } finally {
      setLoadingText(null);
    }
  };

  const handleCapturePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      notify('Cần quyền Camera', 'Vui lòng cấp quyền Camera trong Cài đặt để chụp ảnh bữa ăn.');
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.55,
      base64: true,
    });

    if (!res.canceled && res.assets[0]) {
      await processSelectedImage(res.assets[0]);
    }
  };

  const handlePickLibrary = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      notify('Cần quyền thư viện', 'Vui lòng cấp quyền thư viện ảnh để chọn ảnh bữa ăn.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.55,
      base64: true,
    });

    if (!res.canceled && res.assets[0]) {
      await processSelectedImage(res.assets[0]);
    }
  };

  const handleAnalyzeText = async (overrideText?: string) => {
    const text = (overrideText ?? mealText).trim();
    if (!text) {
      notify('Chưa nhập món ăn', 'Hãy gõ mô tả bữa ăn hoặc chọn 1 gợi ý nhanh bên dưới.');
      return;
    }

    setLoadingText(aiTexts.scanLoadingText);
    try {
      const result = await analyzeMealTextAuto({
        backendUrl,
        settings,
        text,
        extraFoods,
      });
      onAnalysisReady(result);
    } catch (error) {
      notify(
        'Không thể phân tích',
        error instanceof Error ? error.message : 'Vui lòng thử lại.'
      );
    } finally {
      setLoadingText(null);
    }
  };

  const stopRecordingAndAnalyze = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);

    if (!recordingActiveRef.current) return;
    recordingActiveRef.current = false;

    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (!uri) return;

      setLoadingText(aiTexts.scanLoadingAudio);
      const base64Audio = await new File(uri).base64();

      const result = await analyzeMealAudioAuto({
        backendUrl,
        settings,
        base64Audio,
        mimeType: 'audio/mp4',
      });
      onAnalysisReady(result);
    } catch (error) {
      notify(
        'Không thể phân tích giọng nói',
        error instanceof Error ? error.message : 'Đã có lỗi xảy ra khi xử lý đoạn ghi âm.'
      );
    } finally {
      setLoadingText(null);
      setRecordSeconds(0);
    }
  };

  const handleToggleVoice = async () => {
    if (!hasCloudKey && Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.lang = 'vi-VN';
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          setIsRecording(true);
          rec.onresult = (event: any) => {
            const transcript = event?.results?.[0]?.[0]?.transcript || '';
            setIsRecording(false);
            if (transcript) {
              setMealText(transcript);
              handleAnalyzeText(transcript);
            }
          };
          rec.onerror = () => {
            setIsRecording(false);
            notify(
              'Không nghe rõ giọng nói',
              'Vui lòng thử nói lại hoặc gõ trực tiếp mô tả món ăn ở ô bên dưới.'
            );
          };
          rec.onend = () => setIsRecording(false);
          rec.start();
          return;
        } catch {
          setIsRecording(false);
        }
      }
    }

    if (!hasCloudKey) {
      const sample = '1 phần steak bò nướng + 1 tô salad rau xanh';
      setMealText(sample);
      handleAnalyzeText(sample);
      return;
    }

    if (isRecording) {
      await stopRecordingAndAnalyze();
      return;
    }

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        notify('Cần quyền Micro', 'Vui lòng cấp quyền Micro để nhập bữa ăn bằng giọng nói.');
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      recordingActiveRef.current = true;
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (error) {
      notify(
        'Không bật được micro',
        error instanceof Error ? error.message : 'Vui lòng thử lại.'
      );
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Header (top-right Gemini AI badge removed per user request) */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.text }]}>
          {content.sectionTexts.scanHeaderTitle}
        </Text>
      </View>

      {/* Quick shortcut to Food Library (moved from bottom bar) */}
      <CustomBlocksRenderer screen="scan" position="top" />
      <TouchableOpacity
        style={[
          styles.libraryShortcut,
          SHADOW.card,
          {
            backgroundColor: theme.heroBg,
            borderColor: theme.border,
            borderRadius: theme.cardRadius - 4,
          },
        ]}
        onPress={onOpenLibrary}
        activeOpacity={0.8}
      >
        <Text style={styles.libraryShortcutEmoji}>🍜</Text>
        <View style={{ flex: 1 }}>
          <Text style={[styles.libraryShortcutTitle, { color: theme.text }]}>
            {content.buttons.scanLibraryTitle}
          </Text>
          <Text style={[styles.libraryShortcutSub, { color: theme.textSecondary }]}>
            {content.buttons.scanLibrarySub}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.primaryDark} />
      </TouchableOpacity>

      {/* 3-way Segmented switcher */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          style={[styles.segmentBtn, mode === 'photo' && styles.segmentBtnActive]}
          onPress={() => setMode('photo')}
        >
          <Ionicons
            name="camera-outline"
            size={16}
            color={mode === 'photo' ? theme.primaryDark : theme.textSecondary}
          />
          <Text
            style={[
              styles.segmentText,
              { color: mode === 'photo' ? theme.primaryDark : theme.textSecondary },
              mode === 'photo' && styles.segmentTextActive,
            ]}
          >
            {content.buttons.quickPhotoTitle}
          </Text>
        </TouchableOpacity>

        {ux.showBarcodeTab && (
          <TouchableOpacity
            style={[styles.segmentBtn, mode === 'barcode' && styles.segmentBtnActive]}
            onPress={() => setMode('barcode')}
          >
            <Ionicons
              name="barcode-outline"
              size={16}
              color={mode === 'barcode' ? theme.primaryDark : theme.textSecondary}
            />
            <Text
              style={[
                styles.segmentText,
                mode === 'barcode' && [styles.segmentTextActive, { color: theme.primaryDark }],
              ]}
            >
              {content.buttons.quickBarcodeTitle}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.segmentBtn, mode === 'text' && styles.segmentBtnActive]}
          onPress={() => setMode('text')}
        >
          <Ionicons
            name="mic-outline"
            size={16}
            color={mode === 'text' ? theme.primaryDark : theme.textSecondary}
          />
          <Text
            style={[
              styles.segmentText,
              { color: mode === 'text' ? theme.primaryDark : theme.textSecondary },
              mode === 'text' && styles.segmentTextActive,
            ]}
          >
            {content.buttons.quickVoiceTitle}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Loading overlay card */}
      {loadingText && (
        <View style={[styles.loadingCard, SHADOW.card]}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={styles.loadingText}>{loadingText}</Text>
          <Text style={styles.loadingSub}>
            {motivationalLoadingLines[loadingSubIdx] || aiTexts.scanLoadingSub}
          </Text>
        </View>
      )}

      {mode === 'photo' && (
        <View>
          <View style={[styles.heroCard, SHADOW.card]}>
            <View style={[styles.heroIconWrap, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="scan-outline" size={38} color={theme.primaryDark} />
            </View>
            <Text style={styles.heroTitle}>{aiTexts.scanHeroTitle}</Text>
            <Text style={styles.heroDesc}>{aiTexts.scanHeroDesc}</Text>

            <View style={styles.photoBtnRow}>
              <TouchableOpacity
                style={[
                  styles.cameraBtn,
                  { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
                ]}
                onPress={handleCapturePhoto}
                disabled={Boolean(loadingText)}
              >
                <Ionicons name="camera" size={20} color="#FFFFFF" />
                <Text style={styles.cameraBtnText}>{content.buttons.scanCapturePhoto}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.libraryBtn,
                  {
                    backgroundColor: theme.primarySoft,
                    borderColor: theme.primaryBorder,
                    borderRadius: theme.buttonRadius,
                  },
                ]}
                onPress={handlePickLibrary}
                disabled={Boolean(loadingText)}
              >
                <Ionicons name="images-outline" size={20} color={theme.primaryDark} />
                <Text style={[styles.libraryBtnText, { color: theme.primaryDark }]}>
                  {content.buttons.scanPickLibrary}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.tipRow}>
            <Ionicons name="bulb-outline" size={16} color={COLORS.warning} />
            <Text style={styles.tipText}>
              Chụp góc trên 45° đủ sáng để ước lượng tốt hơn. Có thể chụp bảng thành phần dinh dưỡng trên bao bì.
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Thử ngay 4 mẫu Demo món Việt</Text>
          {DEMO_SCAN_PRESETS.map((preset) => (
            <TouchableOpacity
              key={preset.id}
              style={[styles.demoCard, SHADOW.card]}
              onPress={() => onAnalysisReady(preset.buildResult())}
              activeOpacity={0.8}
            >
              <Text style={styles.demoEmoji}>{preset.emoji}</Text>
              <View style={styles.demoInfo}>
                <View style={styles.demoTitleRow}>
                  <Text style={styles.demoTitle} numberOfLines={1}>
                    {preset.title}
                  </Text>
                </View>
                <Text style={styles.demoSub}>{preset.subtitle}</Text>
                <View style={styles.demoBadgeRow}>
                  <View style={[styles.demoBadge, { backgroundColor: theme.primarySoft }]}>
                    <Text style={[styles.demoBadgeText, { color: theme.primaryDark }]}>
                      {preset.badge}
                    </Text>
                  </View>
                  <Text style={styles.demoKcal}>~{preset.approxCalories} kcal</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {mode === 'barcode' && (
        <BarcodePanel
          onResult={onAnalysisReady}
          onFallbackToPhoto={() => setMode('photo')}
          onFallbackToLibrary={onOpenLibrary}
        />
      )}

      {mode === 'text' && (
        <View>
          <View style={[styles.voiceCard, SHADOW.card]}>
            <TouchableOpacity
              style={[
                styles.micCircle,
                { backgroundColor: isRecording ? theme.danger : theme.primary },
              ]}
              onPress={handleToggleVoice}
              disabled={Boolean(loadingText)}
              activeOpacity={0.85}
            >
              <Ionicons
                name={isRecording ? 'stop' : 'mic'}
                size={34}
                color="#FFFFFF"
              />
            </TouchableOpacity>
            <Text style={styles.voiceTitle}>
              {isRecording
                ? `Đang ghi âm... (${recordSeconds}s) — chạm để dừng`
                : 'Nhấn để nói bữa ăn bằng tiếng Việt'}
            </Text>
            <Text style={styles.voiceSub}>
              {hasCloudKey
                ? 'Ví dụ: “1 tô phở bò tái, 1 ly trà sữa 30% đường”'
                : 'Nói trực tiếp tiếng Việt miễn phí (VD: “1 phần steak bò nướng, 1 salad Caesar”)'}
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Hoặc gõ tự nhiên bằng tiếng Việt</Text>
          <View style={[styles.inputCard, SHADOW.card]}>
            <TextInput
              style={styles.textArea}
              value={mealText}
              onChangeText={setMealText}
              placeholder="VD: 150g cơm trắng, 120g ức gà áp chảo, bông cải luộc, 1 ly trà đào..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              textAlignVertical="top"
            />
            <TouchableOpacity
              style={[
                styles.analyzeBtn,
                { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
              ]}
              onPress={() => handleAnalyzeText()}
              disabled={Boolean(loadingText)}
            >
              <Ionicons name="sparkles" size={18} color="#FFFFFF" />
              <Text style={styles.analyzeBtnText}>{aiTexts.scanAnalyzeBtn}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Gợi ý nhanh (chạm để thử ngay)</Text>
          <View style={styles.chipsWrap}>
            {TEXT_SUGGESTIONS.map((s) => (
              <TouchableOpacity
                key={s}
                style={styles.suggestionChip}
                onPress={() => {
                  setMealText(s);
                  handleAnalyzeText(s);
                }}
              >
                <Text style={styles.suggestionText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
      <CustomBlocksRenderer screen="scan" position="bottom" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 30,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.text,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusLive: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  statusDemo: {
    backgroundColor: COLORS.warningSoft,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surface,
    ...SHADOW.card,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  loadingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 10,
    textAlign: 'center',
  },
  loadingSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 3,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  heroDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  cameraBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 13,
  },
  cameraBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  libraryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 13,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  libraryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    marginBottom: 18,
  },
  tipText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 10,
    marginTop: 4,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 13,
    marginBottom: 10,
    gap: 12,
  },
  demoEmoji: {
    fontSize: 32,
  },
  demoInfo: {
    flex: 1,
  },
  demoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  demoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  demoSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  demoBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  demoBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  demoBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  demoKcal: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  voiceCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    marginBottom: 18,
  },
  micCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    ...SHADOW.floating,
  },
  micCircleRecording: {
    backgroundColor: COLORS.danger,
  },
  voiceTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  voiceSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 5,
  },
  inputCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
  },
  textArea: {
    minHeight: 92,
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 22,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 12,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
  },
  analyzeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  chipsWrap: {
    gap: 8,
  },
  suggestionChip: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  suggestionText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  libraryShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    marginBottom: 14,
  },
  libraryShortcutEmoji: {
    fontSize: 24,
  },
  libraryShortcutTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  libraryShortcutSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
});
