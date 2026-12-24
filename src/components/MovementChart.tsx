import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../theme/colors';
import { FormCheckReport } from '../types';
import { FORM_STATUS_COLORS } from '../utils/formCheckEngine';

interface MovementChartProps {
  report: FormCheckReport;
  currentTimeSec: number;
}

const CHART_W = 330;
const CHART_H = 190;
const PAD_L = 36;
const PAD_R = 12;
const PAD_T = 16;
const PAD_B = 26;

export function MovementChart({ report, currentTimeSec }: MovementChartProps) {
  const validFrames = report.frames.filter((f) => f.valid && f.primaryAngle !== null);
  if (validFrames.length < 2) {
    return null;
  }

  const maxTime = Math.max(1, report.durationSec, validFrames[validFrames.length - 1].timeSec);
  const [targetLow, targetHigh] = report.targetAngleRange;

  const allPrimary = validFrames.map((f) => f.primaryAngle as number);
  const minVal = Math.max(0, Math.min(...allPrimary, targetLow) - 12);
  const maxVal = Math.min(190, Math.max(...allPrimary, targetHigh) + 12);

  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;

  const xFor = (t: number) => PAD_L + (Math.min(maxTime, Math.max(0, t)) / maxTime) * plotW;
  const yFor = (deg: number) =>
    PAD_T + ((maxVal - deg) / Math.max(1, maxVal - minVal)) * plotH;

  const primaryPoints = validFrames
    .map((f) => `${xFor(f.timeSec).toFixed(1)},${yFor(f.primaryAngle as number).toFixed(1)}`)
    .join(' ');

  const secFrames = validFrames.filter((f) => f.secondaryAngle !== null);
  const clampY = (y: number) => Math.max(PAD_T, Math.min(PAD_T + plotH, y));
  const secondaryPoints = secFrames
    .map((f) => `${xFor(f.timeSec).toFixed(1)},${clampY(yFor(f.secondaryAngle as number)).toFixed(1)}`)
    .join(' ');

  const bandTopY = yFor(targetHigh);
  const bandBottomY = yFor(targetLow);
  const playheadX = xFor(currentTimeSec);

  return (
    <View style={styles.container}>
      <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
        {/* Target range green band */}
        <Rect
          x={PAD_L}
          y={Math.min(bandTopY, bandBottomY)}
          width={plotW}
          height={Math.max(4, Math.abs(bandBottomY - bandTopY))}
          fill="#10B981"
          fillOpacity={0.14}
        />

        {/* Grid lines */}
        <Line x1={PAD_L} y1={PAD_T} x2={CHART_W - PAD_R} y2={PAD_T} stroke={COLORS.border} strokeWidth={1} />
        <Line
          x1={PAD_L}
          y1={PAD_T + plotH / 2}
          x2={CHART_W - PAD_R}
          y2={PAD_T + plotH / 2}
          stroke={COLORS.divider}
          strokeWidth={1}
        />
        <Line
          x1={PAD_L}
          y1={PAD_T + plotH}
          x2={CHART_W - PAD_R}
          y2={PAD_T + plotH}
          stroke={COLORS.border}
          strokeWidth={1}
        />

        {/* Secondary angle curve (torso lean / hip deviation / arm swing) */}
        {secFrames.length >= 2 && (
          <Polyline
            points={secondaryPoints}
            fill="none"
            stroke="#6366F1"
            strokeWidth={1.6}
            strokeDasharray="4 3"
            opacity={0.75}
          />
        )}

        {/* Primary joint angle curve */}
        <Polyline
          points={primaryPoints}
          fill="none"
          stroke="#0F172A"
          strokeWidth={2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Rep bottom dots color-coded xanh / cam / đỏ */}
        {report.reps.map((rep) => (
          <Circle
            key={rep.repNumber}
            cx={xFor(rep.bottomSec)}
            cy={yFor(rep.bottomAngle)}
            r={5}
            fill={FORM_STATUS_COLORS[rep.status]}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        ))}

        {/* Playhead cursor */}
        <Line
          x1={playheadX}
          y1={PAD_T}
          x2={playheadX}
          y2={PAD_T + plotH}
          stroke={COLORS.primaryDark}
          strokeWidth={1.5}
          strokeDasharray="3 2"
        />

        {/* Axis labels */}
        <SvgText x={PAD_L - 5} y={PAD_T + 4} fontSize={9.5} fill={COLORS.textMuted} textAnchor="end">
          {Math.round(maxVal)}°
        </SvgText>
        <SvgText
          x={PAD_L - 5}
          y={PAD_T + plotH + 4}
          fontSize={9.5}
          fill={COLORS.textMuted}
          textAnchor="end"
        >
          {Math.round(minVal)}°
        </SvgText>
        <SvgText x={PAD_L} y={CHART_H - 7} fontSize={9.5} fill={COLORS.textMuted} textAnchor="start">
          0s
        </SvgText>
        <SvgText
          x={CHART_W - PAD_R}
          y={CHART_H - 7}
          fontSize={9.5}
          fill={COLORS.textMuted}
          textAnchor="end"
        >
          {maxTime.toFixed(1)}s
        </SvgText>
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.swatchLine, { backgroundColor: '#0F172A' }]} />
          <Text style={styles.legendText}>{report.primaryAngleLabel}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatchLine, { backgroundColor: '#6366F1' }]} />
          <Text style={styles.legendText}>{report.secondaryAngleLabel}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatchBox, { backgroundColor: 'rgba(16,185,129,0.28)' }]} />
          <Text style={styles.legendText}>
            Vùng chuẩn ({targetLow}°–{targetHigh}°)
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  swatchLine: {
    width: 14,
    height: 3,
    borderRadius: 2,
  },
  swatchBox: {
    width: 12,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  legendText: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
});
