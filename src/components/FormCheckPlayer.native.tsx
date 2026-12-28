import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { WebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}
const SafeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;
import { useAppConfig } from '../context/AppConfigContext';
import { COLORS, SHADOW } from '../theme/colors';
import { FramePoseSample } from '../types';
import {
  FORM_STATUS_COLORS,
  FORM_STATUS_LABELS,
  POSE_IDX,
  SKELETON_CONNECTIONS,
} from '../utils/formCheckEngine';
import { FormCheckPlayerProps } from './FormCheckPlayer.types';

const SVG_W = 320;
const SVG_H = 240;

function findNearestFrame(
  frames: FramePoseSample[],
  timeSec: number
): FramePoseSample | null {
  if (frames.length === 0) return null;
  let best = frames[0];
  let bestDiff = Math.abs(best.timeSec - timeSec);
  for (let i = 1; i < frames.length; i++) {
    const diff = Math.abs(frames[i].timeSec - timeSec);
    if (diff < bestDiff) {
      best = frames[i];
      bestDiff = diff;
    }
  }
  return best;
}

function NativeVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return (
    <VideoView
      player={player}
      style={styles.video}
      nativeControls
      contentFit="contain"
    />
  );
}

export function FormCheckPlayer({
  exerciseId,
  report,
  videoUri,
  currentTimeSec,
  onTimeChange,
  analyzing = false,
  analyzeProgress = 0,
  nativeRemoteVideoUrl,
  backendUrl,
  onNativePoseProgress,
  onNativePoseDone,
  onNativePoseError,
}: FormCheckPlayerProps) {
  const { theme, content } = useAppConfig();
  const webViewRef = useRef<WebViewHandle | null>(null);
  const lastWebViewTimeRef = useRef<number>(-1);
  const [playing, setPlaying] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const duration = Math.max(0.1, report?.durationSec ?? 0.1);
  const currentFrame = useMemo(
    () => (report ? findNearestFrame(report.frames, currentTimeSec) : null),
    [report, currentTimeSec]
  );

  const useWebViewPose = Boolean(nativeRemoteVideoUrl && backendUrl);
  const poseAnalyzerUri = useMemo(() => {
    if (!nativeRemoteVideoUrl || !backendUrl) return null;
    const base = backendUrl.replace(/\/+$/, '');
    const q = [
      `video=${encodeURIComponent(nativeRemoteVideoUrl)}`,
      `theme=${encodeURIComponent(theme.primary)}`,
      `tModel=${encodeURIComponent(content.aiTexts.formLoadingModel)}`,
      `tScan=${encodeURIComponent(content.aiTexts.formScanning)}`,
    ].join('&');
    return `${base}/pose-analyzer?${q}`;
  }, [
    nativeRemoteVideoUrl,
    backendUrl,
    theme.primary,
    content.aiTexts.formLoadingModel,
    content.aiTexts.formScanning,
  ]);

  // Send analyzed report back into WebView so it draws colored skeleton & angle badges
  useEffect(() => {
    if (!useWebViewPose || !report || !webViewRef.current) return;
    const compactFrames = report.frames.map((f) => ({
      timeSec: f.timeSec,
      status: f.status,
      primaryAngle: f.primaryAngle,
      side: f.side,
      valid: f.valid,
      landmarks: f.landmarks,
    }));
    const payload = JSON.stringify({
      exerciseId: report.exerciseId,
      frames: compactFrames,
    });
    const js = `if (window.__CALOVIET_SET_REPORT__) { window.__CALOVIET_SET_REPORT__(${payload}); } true;`;
    webViewRef.current.injectJavaScript(js);
  }, [useWebViewPose, report]);

  // Sync external seeks (e.g. tapping a Rep card) into WebView player
  useEffect(() => {
    if (!useWebViewPose || !webViewRef.current) return;
    if (Math.abs(currentTimeSec - lastWebViewTimeRef.current) < 0.25) return;
    lastWebViewTimeRef.current = currentTimeSec;
    const js = `if (window.__CALOVIET_SEEK__) { window.__CALOVIET_SEEK__(${Number(
      currentTimeSec
    ).toFixed(2)}); } true;`;
    webViewRef.current.injectJavaScript(js);
  }, [useWebViewPose, currentTimeSec]);

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'POSE_PROGRESS' && typeof msg.pct === 'number') {
        onNativePoseProgress?.(msg.pct);
      } else if (msg.type === 'POSE_DONE' && Array.isArray(msg.frames)) {
        onNativePoseDone?.({
          frames: msg.frames,
          durationSec: Number(msg.durationSec) || 0,
        });
      } else if (msg.type === 'POSE_ERROR') {
        onNativePoseError?.(
          typeof msg.message === 'string'
            ? msg.message
            : 'Chưa thể phân tích kỹ thuật trên video này. Hãy thử quay rõ người hơn.'
        );
      } else if (msg.type === 'POSE_TIME' && typeof msg.timeSec === 'number') {
        lastWebViewTimeRef.current = msg.timeSec;
        onTimeChange(msg.timeSec);
      }
    } catch {
      // ignore malformed messages
    }
  };

  useEffect(() => {
    if (!playing || !report || videoUri) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      const next = currentTimeSec + (slowMo ? 0.05 : 0.1);
      if (next >= duration) {
        onTimeChange(0);
        setPlaying(false);
      } else {
        onTimeChange(next);
      }
    }, 100);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, slowMo, duration, currentTimeSec, report, videoUri, onTimeChange]);

  const color = currentFrame?.valid
    ? FORM_STATUS_COLORS[currentFrame.status]
    : '#94A3B8';
  const useLeft = currentFrame?.side !== 'right';
  const lm = currentFrame?.landmarks ?? [];
  const sh = lm[useLeft ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
  const knee = lm[useLeft ? POSE_IDX.LEFT_KNEE : POSE_IDX.RIGHT_KNEE];
  const ankle = lm[useLeft ? POSE_IDX.LEFT_ANKLE : POSE_IDX.RIGHT_ANKLE];

  return (
    <View style={[styles.card, SHADOW.card]}>
      <View style={styles.stage}>
        {poseAnalyzerUri ? (
          <View style={styles.webviewWrap}>
            <SafeWebView
              ref={webViewRef}
              source={{ uri: poseAnalyzerUri }}
              style={styles.webview}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              mixedContentMode="compatibility"
              originWhitelist={['*']}
              onMessage={handleWebViewMessage}
              onError={() => {
                onNativePoseError?.(
                  'Không thể tải trình phân tích video. Vui lòng kiểm tra kết nối mạng.'
                );
              }}
            />
          </View>
        ) : videoUri ? (
          <View style={styles.videoWrap}>
            <NativeVideoPreview uri={videoUri} />
            {analyzing ? (
              <View style={styles.uploadingOverlay}>
                <ActivityIndicator size="large" color={theme.primary} />
                <Text style={styles.uploadingTitle}>
                  {content.aiTexts.formUploading}{' '}
                  {Math.round(analyzeProgress * 100)}%
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.max(8, Math.round(analyzeProgress * 100))}%`,
                        backgroundColor: theme.primary,
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
          </View>
        ) : currentFrame ? (
          <Svg width="100%" height={SVG_H} viewBox={`0 0 ${SVG_W} ${SVG_H}`}>
            <Line
              x1={0}
              y1={exerciseId === 'pushup' ? SVG_H * 0.745 : SVG_H * 0.855}
              x2={SVG_W}
              y2={exerciseId === 'pushup' ? SVG_H * 0.745 : SVG_H * 0.855}
              stroke="rgba(148,163,184,0.35)"
              strokeWidth={2}
            />

            {exerciseId === 'squat' && knee && ankle && (
              <>
                <Line
                  x1={SVG_W * 0.16}
                  y1={knee.y * SVG_H}
                  x2={SVG_W * 0.84}
                  y2={knee.y * SVG_H}
                  stroke="#38BDF8"
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                />
                <Line
                  x1={ankle.x * SVG_W}
                  y1={SVG_H * 0.12}
                  x2={ankle.x * SVG_W}
                  y2={ankle.y * SVG_H}
                  stroke="rgba(255,255,255,0.5)"
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />
              </>
            )}
            {exerciseId === 'pushup' && sh && ankle && (
              <Line
                x1={sh.x * SVG_W}
                y1={sh.y * SVG_H}
                x2={ankle.x * SVG_W}
                y2={ankle.y * SVG_H}
                stroke="#38BDF8"
                strokeWidth={1.8}
                strokeDasharray="5 4"
              />
            )}

            {SKELETON_CONNECTIONS.map(([aIdx, bIdx], idx) => {
              const a = lm[aIdx];
              const b = lm[bIdx];
              if (!a || !b || (a.visibility ?? 1) < 0.4 || (b.visibility ?? 1) < 0.4) {
                return null;
              }
              return (
                <Line
                  key={idx}
                  x1={a.x * SVG_W}
                  y1={a.y * SVG_H}
                  x2={b.x * SVG_W}
                  y2={b.y * SVG_H}
                  stroke={color}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
              );
            })}

            {lm.map((pt, idx) => {
              if ((pt.visibility ?? 1) < 0.45 || (idx > 0 && idx < 11)) return null;
              return (
                <Circle
                  key={idx}
                  cx={pt.x * SVG_W}
                  cy={pt.y * SVG_H}
                  r={idx === 0 ? 5.5 : 4.2}
                  fill="#FFFFFF"
                  stroke={color}
                  strokeWidth={2}
                />
              );
            })}

            <SvgText x={12} y={22} fontSize={12} fontWeight="bold" fill={color}>
              ● {FORM_STATUS_LABELS[currentFrame.status]}
              {currentFrame.primaryAngle !== null ? ` · ${currentFrame.primaryAngle}°` : ''}
            </SvgText>
          </Svg>
        ) : (
          <View style={styles.placeholder}>
            <Ionicons name="body-outline" size={40} color="#64748B" />
            <Text style={styles.placeholderTitle}>Chưa có video tập luyện</Text>
            <Text style={styles.placeholderSub}>
              Tải video tập luyện lên để hệ thống tự động nhận diện khung xương, đo góc khớp và hướng dẫn sửa lỗi kỹ thuật.
            </Text>
          </View>
        )}
      </View>

      {report && !videoUri && (
        <View style={styles.controlsWrap}>
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={() => {
                if (currentTimeSec >= duration - 0.1) onTimeChange(0);
                setPlaying((p) => !p);
              }}
            >
              <Ionicons name={playing ? 'pause' : 'play'} size={18} color="#FFFFFF" />
              <Text style={styles.ctrlBtnText}>{playing ? 'Tạm dừng' : 'Phát'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ctrlBtnSec}
              onPress={() => {
                setPlaying(false);
                onTimeChange(0);
              }}
            >
              <Ionicons name="refresh" size={17} color={COLORS.text} />
              <Text style={styles.ctrlBtnSecText}>Xem lại</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.ctrlBtnSec, slowMo && styles.slowMoActive]}
              onPress={() => setSlowMo((s) => !s)}
            >
              <Text
                style={[styles.ctrlBtnSecText, slowMo && { color: COLORS.primaryDark }]}
              >
                {slowMo ? '0.5x ✓' : '0.5x'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 14,
  },
  stage: {
    width: '100%',
    minHeight: SVG_H,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
  },
  webviewWrap: {
    width: '100%',
    height: 360,
    backgroundColor: '#0F172A',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  videoWrap: {
    width: '100%',
    position: 'relative',
  },
  video: {
    width: '100%',
    height: 260,
  },
  uploadingOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  uploadingTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  progressTrack: {
    width: '100%',
    maxWidth: 240,
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  placeholderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E2E8F0',
    marginTop: 8,
  },
  placeholderSub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 4,
  },
  controlsWrap: {
    padding: 12,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ctrlBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 9,
    borderRadius: 10,
  },
  ctrlBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  ctrlBtnSec: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: COLORS.surfaceAlt,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  slowMoActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  ctrlBtnSecText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
});
