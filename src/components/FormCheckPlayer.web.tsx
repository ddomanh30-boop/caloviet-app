import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';
import { COLORS, SHADOW } from '../theme/colors';
import { FormExerciseId, FramePoseSample } from '../types';
import {
  FORM_STATUS_COLORS,
  FORM_STATUS_LABELS,
  POSE_IDX,
  SKELETON_CONNECTIONS,
} from '../utils/formCheckEngine';
import { FormCheckPlayerProps } from './FormCheckPlayer.types';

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

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frame: FramePoseSample | null,
  exerciseId: FormExerciseId,
  isDemo: boolean
) {
  ctx.clearRect(0, 0, w, h);

  if (isDemo) {
    // Dark gym-stage backdrop for demo skeleton replay
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle gym floor line
    const floorY = exerciseId === 'pushup' ? h * 0.745 : h * 0.855;
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w, floorY);
    ctx.stroke();

    // Subtle grid
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }

  if (!frame || frame.landmarks.length < 29) {
    return;
  }

  const lm = frame.landmarks;
  const color = frame.valid ? FORM_STATUS_COLORS[frame.status] : '#94A3B8';
  const useLeft = frame.side === 'left';

  const sh = lm[useLeft ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
  const el = lm[useLeft ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW];
  const hip = lm[useLeft ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP];
  const knee = lm[useLeft ? POSE_IDX.LEFT_KNEE : POSE_IDX.RIGHT_KNEE];
  const ankle = lm[useLeft ? POSE_IDX.LEFT_ANKLE : POSE_IDX.RIGHT_ANKLE];

  // 1. Reference lines (đường tham chiếu)
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  if (exerciseId === 'squat') {
    // Horizontal depth line at knee Y
    ctx.beginPath();
    ctx.moveTo(w * 0.18, knee.y * h);
    ctx.lineTo(w * 0.82, knee.y * h);
    ctx.stroke();
    // Vertical plumb line through ankle X
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(ankle.x * w, h * 0.14);
    ctx.lineTo(ankle.x * w, ankle.y * h);
    ctx.stroke();
  } else if (exerciseId === 'pushup') {
    // Straight body alignment line shoulder -> ankle
    ctx.beginPath();
    ctx.moveTo(sh.x * w, sh.y * h);
    ctx.lineTo(ankle.x * w, ankle.y * h);
    ctx.stroke();
  } else if (exerciseId === 'deadlift') {
    // Vertical bar path plumb line through ankle X
    ctx.beginPath();
    ctx.moveTo(ankle.x * w, h * 0.12);
    ctx.lineTo(ankle.x * w, ankle.y * h);
    ctx.stroke();
  } else if (exerciseId === 'upper_body') {
    // Vertical torso stability reference line shoulder -> hip
    ctx.beginPath();
    ctx.moveTo(sh.x * w, Math.max(8, sh.y * h - h * 0.08));
    ctx.lineTo(sh.x * w, Math.min(h - 8, hip.y * h + h * 0.08));
    ctx.stroke();
  } else {
    // Bicep curl vertical upper arm reference from shoulder
    ctx.beginPath();
    ctx.moveTo(sh.x * w, sh.y * h);
    ctx.lineTo(sh.x * w, sh.y * h + h * 0.28);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Skeleton connections
  ctx.save();
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (const [aIdx, bIdx] of SKELETON_CONNECTIONS) {
    const a = lm[aIdx];
    const b = lm[bIdx];
    if (!a || !b) continue;
    if ((a.visibility ?? 1) < 0.4 || (b.visibility ?? 1) < 0.4) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Joints
  for (let i = 0; i < lm.length; i++) {
    const pt = lm[i];
    if (!pt || (pt.visibility ?? 1) < 0.45) continue;
    if (i > 0 && i < 11) continue; // skip noisy face points
    ctx.beginPath();
    ctx.arc(pt.x * w, pt.y * h, i === 0 ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  // 4. Primary joint angle badge directly on canvas
  const vertex =
    exerciseId === 'squat'
      ? knee
      : exerciseId === 'deadlift'
        ? hip
        : exerciseId === 'upper_body'
          ? sh
          : el;
  if (frame.primaryAngle !== null && vertex) {
    const vx = vertex.x * w;
    const vy = vertex.y * h;
    ctx.save();
    ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, sans-serif';
    const txt = `${frame.primaryAngle}°`;
    const tw = ctx.measureText(txt).width + 12;
    const bx = Math.min(w - tw - 6, Math.max(6, vx + 12));
    const by = Math.max(8, vy - 14);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 24, 8);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(txt, bx + 6, by + 16);
    ctx.restore();
  }

  // 5. Status pill top-left
  ctx.save();
  const statusLabel = frame.valid ? FORM_STATUS_LABELS[frame.status] : 'Chưa rõ khớp';
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
  const pw = ctx.measureText(statusLabel).width + 26;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(10, 10, pw, 26, 13);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(22, 23, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(statusLabel, 32, 27);
  ctx.restore();
}

export function FormCheckPlayer({
  exerciseId,
  report,
  videoUri,
  currentTimeSec,
  onTimeChange,
  analyzing = false,
  analyzeProgress = 0,
}: FormCheckPlayerProps) {
  const { content } = useAppConfig();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);

  const isDemo = Boolean(report?.isDemo && !videoUri);
  const duration = Math.max(0.1, report?.durationSec ?? 0.1);

  const currentFrame = useMemo(
    () => (report ? findNearestFrame(report.frames, currentTimeSec) : null),
    [report, currentTimeSec]
  );

  // Sync canvas drawing whenever frame / mode changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawOverlay(ctx, canvas.width, canvas.height, currentFrame, exerciseId, isDemo);
  }, [currentFrame, exerciseId, isDemo]);

  // Keep HTML video element synced when scrubbing or playing demo vs real video
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !videoUri) return;
    v.playbackRate = slowMo ? 0.5 : 1.0;
    if (!playing && Math.abs(v.currentTime - currentTimeSec) > 0.08) {
      v.currentTime = currentTimeSec;
    }
  }, [currentTimeSec, playing, slowMo, videoUri]);

  // Playback loop
  useEffect(() => {
    if (!playing || !report) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (videoRef.current && videoUri) videoRef.current.pause();
      return;
    }

    if (videoRef.current && videoUri) {
      videoRef.current.playbackRate = slowMo ? 0.5 : 1.0;
      videoRef.current.play().catch(() => {});
    }

    lastTickRef.current = performance.now();
    const tick = (now: number) => {
      if (videoRef.current && videoUri) {
        const vt = videoRef.current.currentTime;
        onTimeChange(vt);
        if (videoRef.current.ended) {
          setPlaying(false);
          return;
        }
      } else {
        const dt = ((now - lastTickRef.current) / 1000) * (slowMo ? 0.5 : 1.0);
        lastTickRef.current = now;
        const next = currentTimeSec + dt;
        if (next >= duration) {
          onTimeChange(0);
          setPlaying(false);
          return;
        }
        onTimeChange(next);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, slowMo, videoUri, duration, currentTimeSec, report, onTimeChange]);

  const togglePlay = () => {
    if (!report) return;
    if (currentTimeSec >= duration - 0.1) {
      onTimeChange(0);
    }
    setPlaying((p) => !p);
  };

  const handleRestart = () => {
    setPlaying(false);
    onTimeChange(0);
  };

  return (
    <View style={[styles.card, SHADOW.card]}>
      <View style={styles.stage}>
        {videoUri ? (
          <video
            ref={videoRef}
            src={videoUri}
            playsInline
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              backgroundColor: '#0F172A',
              display: 'block',
            }}
          />
        ) : null}

        <canvas
          ref={canvasRef}
          width={640}
          height={380}
          style={{
            position: videoUri ? 'absolute' : 'relative',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            pointerEvents: 'none',
            display: 'block',
          }}
        />

        {analyzing && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>
              {content.aiTexts.formScanning} {Math.round(analyzeProgress * 100)}%
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.round(analyzeProgress * 100)}%` },
                ]}
              />
            </View>
          </View>
        )}

        {!report && !videoUri && !analyzing && (
          <View style={styles.placeholder}>
            <Ionicons name="body-outline" size={44} color="#64748B" />
            <Text style={styles.placeholderTitle}>Chưa có video tập luyện</Text>
            <Text style={styles.placeholderSub}>
              Tải video tập luyện lên để hệ thống tự động nhận diện khung xương, đo góc khớp và hướng dẫn sửa lỗi kỹ thuật.
            </Text>
          </View>
        )}
      </View>

      {/* Controls */}
      {report && (
        <View style={styles.controlsWrap}>
          <View style={styles.sliderRow}>
            <Text style={styles.timeText}>{currentTimeSec.toFixed(1)}s</Text>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={Math.min(duration, currentTimeSec)}
              onChange={(e) => {
                setPlaying(false);
                onTimeChange(parseFloat(e.target.value));
              }}
              style={{ flex: 1, accentColor: COLORS.primary, cursor: 'pointer' }}
            />
            <Text style={styles.timeText}>{duration.toFixed(1)}s</Text>
          </View>

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.ctrlBtn} onPress={togglePlay}>
              <Ionicons name={playing ? 'pause' : 'play'} size={18} color="#FFFFFF" />
              <Text style={styles.ctrlBtnText}>{playing ? 'Tạm dừng' : 'Phát'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.ctrlBtnSec} onPress={handleRestart}>
              <Ionicons name="refresh" size={17} color={COLORS.text} />
              <Text style={styles.ctrlBtnSecText}>Xem lại</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.ctrlBtnSec, slowMo && styles.slowMoActive]}
              onPress={() => setSlowMo((s) => !s)}
            >
              <Text
                style={[
                  styles.ctrlBtnSecText,
                  slowMo && { color: COLORS.primaryDark },
                ]}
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
    height: 290,
    backgroundColor: '#0F172A',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(15,23,42,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  placeholder: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  placeholderTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#E2E8F0',
    marginTop: 10,
  },
  placeholderSub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  controlsWrap: {
    padding: 12,
    gap: 8,
    backgroundColor: COLORS.surface,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    minWidth: 34,
    textAlign: 'center',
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
