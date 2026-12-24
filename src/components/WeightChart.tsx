import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../theme/colors';
import { TrendPoint } from '../utils/progress';

interface WeightChartProps {
  series: TrendPoint[];
  targetWeightKg: number;
}

const CHART_W = 320;
const CHART_H = 185;
const PAD_L = 40;
const PAD_R = 14;
const PAD_T = 16;
const PAD_B = 28;

export function WeightChart({ series, targetWeightKg }: WeightChartProps) {
  const recent = series.slice(-30);

  if (recent.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyEmoji}>⚖️</Text>
        <Text style={styles.emptyTitle}>Chưa có dữ liệu cân nặng</Text>
        <Text style={styles.emptySub}>
          Ghi cân nặng đầu tiên ở trên để bắt đầu vẽ biểu đồ xu hướng 7 ngày.
        </Text>
      </View>
    );
  }

  const allVals = [
    ...recent.map((p) => p.weightKg),
    ...recent.map((p) => p.trendKg),
    targetWeightKg,
  ];
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(1, rawMax - rawMin);
  const minVal = rawMin - span * 0.12;
  const maxVal = rawMax + span * 0.12;

  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;

  const xFor = (idx: number) =>
    recent.length === 1
      ? PAD_L + plotW / 2
      : PAD_L + (idx / (recent.length - 1)) * plotW;

  const yFor = (val: number) =>
    PAD_T + ((maxVal - val) / Math.max(0.01, maxVal - minVal)) * plotH;

  const trendPoints = recent
    .map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.trendKg).toFixed(1)}`)
    .join(' ');
  const targetY = yFor(targetWeightKg);

  const firstLabel = recent[0].dateKey.slice(5).split('-').reverse().join('/');
  const lastLabel = recent[recent.length - 1].dateKey
    .slice(5)
    .split('-')
    .reverse()
    .join('/');

  return (
    <View style={styles.container}>
      <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
        {/* Grid lines */}
        <Line
          x1={PAD_L}
          y1={PAD_T}
          x2={CHART_W - PAD_R}
          y2={PAD_T}
          stroke={COLORS.border}
          strokeWidth={1}
        />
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

        {/* Target weight dashed line */}
        <Line
          x1={PAD_L}
          y1={targetY}
          x2={CHART_W - PAD_R}
          y2={targetY}
          stroke={COLORS.warning}
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <SvgText
          x={CHART_W - PAD_R}
          y={Math.max(12, targetY - 4)}
          fontSize={10}
          fontWeight="600"
          fill={COLORS.warning}
          textAnchor="end"
        >
          Mục tiêu {targetWeightKg}kg
        </SvgText>

        {/* Trend line */}
        {recent.length >= 2 && (
          <Polyline
            points={trendPoints}
            fill="none"
            stroke={COLORS.primary}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Raw weight dots */}
        {recent.map((p, i) => (
          <Circle
            key={p.dateKey}
            cx={xFor(i)}
            cy={yFor(p.weightKg)}
            r={3.8}
            fill="#FFFFFF"
            stroke={COLORS.primaryDark}
            strokeWidth={2}
          />
        ))}

        {/* Y axis min/max labels */}
        <SvgText
          x={PAD_L - 6}
          y={PAD_T + 4}
          fontSize={10}
          fill={COLORS.textMuted}
          textAnchor="end"
        >
          {maxVal.toFixed(1)}
        </SvgText>
        <SvgText
          x={PAD_L - 6}
          y={PAD_T + plotH + 4}
          fontSize={10}
          fill={COLORS.textMuted}
          textAnchor="end"
        >
          {minVal.toFixed(1)}
        </SvgText>

        {/* X axis labels */}
        <SvgText
          x={PAD_L}
          y={CHART_H - 8}
          fontSize={10}
          fill={COLORS.textMuted}
          textAnchor="start"
        >
          {firstLabel}
        </SvgText>
        {recent.length >= 2 && (
          <SvgText
            x={CHART_W - PAD_R}
            y={CHART_H - 8}
            fontSize={10}
            fill={COLORS.textMuted}
            textAnchor="end"
          >
            {lastLabel}
          </SvgText>
        )}
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { borderColor: COLORS.primaryDark }]} />
          <Text style={styles.legendText}>Cân nặng thực tế</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: COLORS.primary }]} />
          <Text style={styles.legendText}>Xu hướng 7 ngày</Text>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.legendLine,
              { backgroundColor: COLORS.warning, opacity: 0.9 },
            ]}
          />
          <Text style={styles.legendText}>Mục tiêu</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 26,
    paddingHorizontal: 14,
  },
  emptyEmoji: {
    fontSize: 30,
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
  },
  legendLine: {
    width: 14,
    height: 3,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
});
