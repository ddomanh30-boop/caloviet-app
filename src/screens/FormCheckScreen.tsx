import React, { useMemo, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { File as ExpoFile } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CustomBlocksRenderer } from '../components/CustomBlocksRenderer';
import { FormCheckPlayer } from '../components/FormCheckPlayer';
import { NativePoseDonePayload } from '../components/FormCheckPlayer.types';
import { MovementChart } from '../components/MovementChart';
import { useAppConfig } from '../context/AppConfigContext';
import { analyzeVideoWithMediaPipeWeb } from '../services/mediaPipeWeb';
import { COLORS, SHADOW } from '../theme/colors';
import { FormCheckReport, FormExerciseId } from '../types';
import { notify } from '../utils/dialog';
import {
  FORM_EXERCISES,
  FORM_STATUS_COLORS,
  FORM_STATUS_LABELS,
  analyzePoseSequence,
  detectExerciseFromPose,
} from '../utils/formCheckEngine';

interface FormCheckScreenProps {
  onClose?: () => void;
  onLogWorkout: (exerciseName: string, minutes: number) => void;
}

export function FormCheckScreen({ onClose, onLogWorkout }: FormCheckScreenProps) {
  const insets = useSafeAreaInsets();
  const { theme, content, backendUrl } = useAppConfig();
  const isWeb = Platform.OS === 'web';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [exerciseId, setExerciseId] = useState<FormExerciseId>('squat');
  const [report, setReport] = useState<FormCheckReport | null>(null);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [nativeRemoteVideoUrl, setNativeRemoteVideoUrl] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState(0);

  const meta = useMemo(() => FORM_EXERCISES[exerciseId], [exerciseId]);

  const runWebFileAnalysis = async (file: File) => {
    if (videoUri && videoUri.startsWith('blob:')) {
      URL.revokeObjectURL(videoUri);
    }
    const blobUrl = URL.createObjectURL(file);
    setVideoUri(blobUrl);
    setReport(null);
    setCurrentTimeSec(0);
    setAnalyzing(true);
    setAnalyzeProgress(0);

    try {
      const { frames, durationSec } = await analyzeVideoWithMediaPipeWeb(
        blobUrl,
        (pct) => setAnalyzeProgress(pct)
      );
      const detectedId = detectExerciseFromPose(frames);
      setExerciseId(detectedId);
      const analyzed = analyzePoseSequence(detectedId, frames, durationSec, false);
      setReport(analyzed);
    } catch (err) {
      notify(
        'Không thể phân tích video',
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi khi chạy MediaPipe Pose. Hãy kiểm tra kết nối mạng và định dạng video (MP4/WebM).'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const uploadAndAnalyzeNativeVideo = async (asset: ImagePicker.ImagePickerAsset) => {
    const base = backendUrl.replace(/\/+$/, '');
    if (!base) {
      notify('Chưa có máy chủ', 'Không tìm thấy địa chỉ máy chủ AI Form Check.');
      return;
    }

    setVideoUri(asset.uri);
    setNativeRemoteVideoUrl(null);
    setReport(null);
    setCurrentTimeSec(0);
    setAnalyzing(true);
    setAnalyzeProgress(0.05);

    try {
      const mimeType = asset.mimeType || 'video/mp4';
      let bodyPayload: ArrayBuffer | Blob;
      try {
        const fileObj = new ExpoFile(asset.uri);
        bodyPayload = await fileObj.arrayBuffer();
      } catch {
        const localResp = await fetch(asset.uri);
        bodyPayload = await localResp.blob();
      }
      setAnalyzeProgress(0.12);

      const retryStatuses = new Set([502, 503, 504, 530]);
      let uploadRes: Response | null = null;
      let lastUploadErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const res = await fetch(`${base}/api/temp-video`, {
            method: 'POST',
            headers: { 'Content-Type': mimeType },
            body: bodyPayload,
          });
          if (!res.ok && attempt === 0 && retryStatuses.has(res.status)) {
            await new Promise((r) => setTimeout(r, 2000));
            continue;
          }
          uploadRes = res;
          break;
        } catch (err) {
          lastUploadErr = err;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 2000));
            continue;
          }
        }
      }

      if (!uploadRes) {
        throw lastUploadErr instanceof Error
          ? lastUploadErr
          : new Error('Không thể kết nối máy chủ để tải video lên.');
      }

      if (!uploadRes.ok) {
        const errData = await uploadRes.json().catch(() => ({}));
        throw new Error(errData?.error || `Tải video lên thất bại (HTTP ${uploadRes.status}).`);
      }

      const json = await uploadRes.json();
      if (!json?.ok || !json?.url) {
        throw new Error(json?.error || 'Máy chủ không trả về đường dẫn video tạm.');
      }

      setNativeRemoteVideoUrl(`${base}${json.url}`);
      setAnalyzeProgress(0.15);
    } catch (err) {
      setAnalyzing(false);
      setAnalyzeProgress(0);
      notify(
        'Không thể tải video lên AI',
        err instanceof Error
          ? err.message
          : 'Vui lòng kiểm tra kết nối mạng và chọn video MP4 ngắn hơn (5–25 giây).'
      );
    }
  };

  const handleNativePoseDone = (payload: NativePoseDonePayload) => {
    try {
      const detectedId = detectExerciseFromPose(payload.frames);
      setExerciseId(detectedId);
      const analyzed = analyzePoseSequence(
        detectedId,
        payload.frames,
        payload.durationSec,
        false
      );
      setReport(analyzed);
    } catch (err) {
      notify(
        'Không thể chấm điểm video',
        err instanceof Error ? err.message : 'Đã xảy ra lỗi khi phân tích khung xương.'
      );
    } finally {
      setAnalyzing(false);
      setAnalyzeProgress(1);
    }
  };

  const handleNativePoseError = (message: string) => {
    setAnalyzing(false);
    setAnalyzeProgress(0);
    notify('Chưa phân tích được video', message);
  };

  const handleUploadVideo = async () => {
    if (isWeb) {
      fileInputRef.current?.click();
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify('Cần quyền thư viện', 'Vui lòng cấp quyền để chọn video tập luyện.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.35,
      videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
    });
    if (!res.canceled && res.assets[0]) {
      await uploadAndAnalyzeNativeVideo(res.assets[0]);
    }
  };

  const handleSaveWorkout = () => {
    const minutes = Math.max(10, Math.round(((report?.durationSec ?? 0) * 6) / 60) || 20);
    onLogWorkout(`Tập ${meta.shortLabel} (AI Form Check)`, minutes);
    notify(
      'Đã ghi nhận buổi tập',
      `Đã thêm "Tập ${meta.shortLabel}" (${minutes} phút) vào mục Vận động hôm nay!`
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: onClose ? insets.top : 0,
          backgroundColor: theme.background,
        },
      ]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: theme.surface, borderBottomColor: theme.border },
        ]}
      >
        {onClose ? (
          <TouchableOpacity onPress={onClose} style={styles.backBtn} hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backBtn} />
        )}
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            {content.formCheckTitle}
          </Text>
          <Text style={[styles.headerSub, { color: theme.textSecondary }]}>
            {content.formCheckSubtitle}
          </Text>
        </View>
        <View style={styles.backBtn} />
      </View>

      {/* Hidden HTML file input on Web */}
      {isWeb ? (
        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              runWebFileAnalysis(file);
            }
            e.target.value = '';
          }}
        />
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(28, insets.bottom + 16) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Camera angle & reference guide */}
        <CustomBlocksRenderer screen="formCheck" position="top" />
        <View
          style={[
            styles.guideBanner,
            {
              backgroundColor: theme.primarySoft,
              borderColor: theme.primaryBorder,
              borderRadius: theme.buttonRadius,
            },
          ]}
        >
          <Ionicons name="videocam-outline" size={17} color={theme.primaryDark} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.guideText, { color: theme.text }]}>
              {content.sectionTexts.formCheckAdvice || meta.cameraAngleTip}
            </Text>
            <Text style={[styles.guideSub, { color: theme.textSecondary }]}>
              Đường tham chiếu: {content.sectionTexts.formCheckRefLine || meta.referenceLineDesc}
            </Text>
          </View>
        </View>

        {/* Upload action */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.uploadBtn,
              { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
            ]}
            onPress={handleUploadVideo}
            disabled={analyzing}
          >
            <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />
            <Text style={styles.uploadBtnText}>{content.buttons.formCheckUpload}</Text>
          </TouchableOpacity>
        </View>

        {/* Player + Skeleton Overlay */}
        <FormCheckPlayer
          exerciseId={exerciseId}
          report={report}
          videoUri={videoUri}
          currentTimeSec={currentTimeSec}
          onTimeChange={setCurrentTimeSec}
          analyzing={analyzing}
          analyzeProgress={analyzeProgress}
          nativeRemoteVideoUrl={nativeRemoteVideoUrl}
          backendUrl={backendUrl}
          onNativePoseProgress={setAnalyzeProgress}
          onNativePoseDone={handleNativePoseDone}
          onNativePoseError={handleNativePoseError}
        />

        {/* Legend pill bar */}
        <View style={styles.colorLegendBar}>
          <View style={styles.legendChip}>
            <View style={[styles.dot, { backgroundColor: FORM_STATUS_COLORS.good }]} />
            <Text style={styles.legendChipText}>Xanh: Thực hiện tốt</Text>
          </View>
          <View style={styles.legendChip}>
            <View style={[styles.dot, { backgroundColor: FORM_STATUS_COLORS.warn }]} />
            <Text style={styles.legendChipText}>Cam: Cần chú ý</Text>
          </View>
          <View style={styles.legendChip}>
            <View style={[styles.dot, { backgroundColor: FORM_STATUS_COLORS.bad }]} />
            <Text style={styles.legendChipText}>Đỏ: Cần điều chỉnh</Text>
          </View>
        </View>

        {/* Report Section */}
        {report && !report.sufficientData && (
          <View style={[styles.insufficientCard, SHADOW.card]}>
            <View style={styles.insuffHeader}>
              <Ionicons name="alert-circle" size={22} color={COLORS.warning} />
              <Text style={styles.insuffTitle}>Chưa đủ dữ liệu để đánh giá</Text>
            </View>
            <Text style={styles.insuffIntro}>
              CaloViệt chỉ chấm điểm kỹ thuật khi nhận diện rõ khung xương và đủ ít nhất 1 rep hoàn chỉnh để tránh nhận xét sai lệch.
            </Text>

            <View style={styles.qualityBarWrap}>
              <View style={styles.qualityLabelRow}>
                <Text style={styles.qualityLabel}>Chất lượng nhận diện khớp</Text>
                <Text style={styles.qualityVal}>
                  {report.validFrames}/{report.totalFrames} khung ({Math.round(report.validRatio * 100)}%)
                </Text>
              </View>
              <View style={styles.qualityTrack}>
                <View
                  style={[
                    styles.qualityFill,
                    {
                      width: `${Math.min(100, Math.round(report.validRatio * 100))}%`,
                      backgroundColor: report.validRatio >= 0.5 ? COLORS.primary : COLORS.warning,
                    },
                  ]}
                />
              </View>
            </View>

            <Text style={styles.subHeading}>Lý do chưa thể đánh giá:</Text>
            {report.insufficientReasons.map((r, i) => (
              <Text key={i} style={styles.bulletText}>
                • {r}
              </Text>
            ))}

            <Text style={[styles.subHeading, { marginTop: 10 }]}>Gợi ý quay lại video:</Text>
            {report.filmingTips.map((t, i) => (
              <Text key={i} style={styles.bulletText}>
                • {t}
              </Text>
            ))}
          </View>
        )}

        {report && report.sufficientData && (
          <View>
            {/* Summary KPI Card */}
            <View style={[styles.summaryCard, SHADOW.card]}>
              <View style={styles.summaryHeader}>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: FORM_STATUS_COLORS[report.overallStatus] + '22' },
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: FORM_STATUS_COLORS[report.overallStatus] },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: FORM_STATUS_COLORS[report.overallStatus] },
                    ]}
                  >
                    {FORM_STATUS_LABELS[report.overallStatus]}
                  </Text>
                </View>
                <Text style={styles.coverageText}>
                  Dữ liệu rõ: {Math.round(report.validRatio * 100)}%
                </Text>
              </View>

              <View style={styles.kpiRow}>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiVal}>{report.repCount}</Text>
                  <Text style={styles.kpiLbl}>Số rep</Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text
                    style={[
                      styles.kpiVal,
                      { color: FORM_STATUS_COLORS[report.overallStatus] },
                    ]}
                  >
                    {report.overallScore}/100
                  </Text>
                  <Text style={styles.kpiLbl}>Điểm kỹ thuật</Text>
                </View>
                <View style={styles.kpiCell}>
                  <Text style={styles.kpiVal}>
                    {report.minPrimaryAngle}°–{report.maxPrimaryAngle}°
                  </Text>
                  <Text style={styles.kpiLbl}>Biên độ góc</Text>
                </View>
              </View>
            </View>

            {/* Movement chart */}
            <View style={[styles.card, SHADOW.card]}>
              <Text style={styles.cardTitle}>Biểu đồ chuyển động & góc khớp</Text>
              <Text style={styles.cardSub}>
                Đường xanh lá thể hiện vùng góc mục tiêu ({report.targetAngleRange[0]}°–{report.targetAngleRange[1]}°). Chấm màu đánh dấu đáy từng rep.
              </Text>
              <MovementChart report={report} currentTimeSec={currentTimeSec} />
            </View>

            {/* Per-rep breakdown */}
            <View style={[styles.card, SHADOW.card]}>
              <Text style={styles.cardTitle}>Chi tiết từng Rep (chạm để tua)</Text>
              <View style={styles.repsList}>
                {report.reps.map((rep) => {
                  const col = FORM_STATUS_COLORS[rep.status];
                  return (
                    <TouchableOpacity
                      key={rep.repNumber}
                      style={[styles.repCard, { borderLeftColor: col }]}
                      onPress={() => setCurrentTimeSec(rep.bottomSec)}
                    >
                      <View style={styles.repTopRow}>
                        <Text style={styles.repTitle}>Rep {rep.repNumber}</Text>
                        <Text style={[styles.repStatusText, { color: col }]}>
                          {FORM_STATUS_LABELS[rep.status]}
                        </Text>
                      </View>
                      <Text style={styles.repMeta}>
                        Đáy {rep.bottomAngle}° tại {rep.bottomSec}s · Thời lượng{' '}
                        {(rep.endSec - rep.startSec).toFixed(1)}s
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Vietnamese Fix Guides */}
            <Text style={styles.sectionHeading}>Hướng dẫn sửa lỗi kỹ thuật</Text>
            {report.guides.map((g) => {
              const col = FORM_STATUS_COLORS[g.severity];
              return (
                <View
                  key={g.id}
                  style={[styles.guideCard, SHADOW.card, { borderLeftColor: col }]}
                >
                  <View style={styles.guideHeader}>
                    <Text style={[styles.guideTitle, { color: col }]}>
                      {g.title}
                    </Text>
                    <View style={[styles.countPill, { backgroundColor: col + '1F' }]}>
                      <Text style={[styles.countPillText, { color: col }]}>
                        {g.count}/{report.repCount} rep
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.guideDetail}>{g.detail}</Text>
                  {g.fixSteps.map((step, i) => (
                    <Text key={i} style={styles.fixStep}>
                      ✓ {step}
                    </Text>
                  ))}
                </View>
              );
            })}

            {/* Log workout to Home */}
            <TouchableOpacity style={styles.logWorkoutBtn} onPress={handleSaveWorkout}>
              <Ionicons name="flame" size={18} color="#FFFFFF" />
              <Text style={styles.logWorkoutText}>
                Lưu buổi tập {meta.shortLabel} vào mục Vận động
              </Text>
            </TouchableOpacity>
          </View>
        )}
        <CustomBlocksRenderer screen="formCheck" position="bottom" />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  headerSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  guideBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
  },
  guideText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: '#065F46',
  },
  guideSub: {
    fontSize: 11,
    color: '#047857',
    marginTop: 2,
  },
  actionRow: {
    marginBottom: 12,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    paddingVertical: 13,
  },
  uploadBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  colorLegendBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 14,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  insufficientCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
  },
  insuffHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  insuffTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  insuffIntro: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  qualityBarWrap: {
    marginBottom: 12,
  },
  qualityLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  qualityLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  qualityVal: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  qualityTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceAlt,
    overflow: 'hidden',
  },
  qualityFill: {
    height: '100%',
    borderRadius: 999,
  },
  subHeading: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  bulletText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
    marginBottom: 3,
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  coverageText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  kpiRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 13,
    paddingVertical: 12,
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
  },
  kpiVal: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.text,
  },
  kpiLbl: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 3,
  },
  cardSub: {
    fontSize: 11.5,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  repsList: {
    gap: 8,
    marginTop: 6,
  },
  repCard: {
    backgroundColor: COLORS.background,
    borderRadius: 11,
    padding: 11,
    borderLeftWidth: 4,
  },
  repTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  repTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  repStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  repMeta: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 8,
    marginTop: 2,
  },
  guideCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 5,
  },
  guideTitle: {
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  guideDetail: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  fixStep: {
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.text,
    marginBottom: 3,
    fontWeight: '500',
  },
  logWorkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.text,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 6,
  },
  logWorkoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
