import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../theme/colors';

interface WeeklyCaloriesChartProps {
  data: Array<{ dateKey: string; label: string; calories: number }>;
  targetCalories: number;
}

const CHART_W = 320;
const CHART_H = 165;
const PAD_L = 10;
const PAD_R = 10;
const PAD_T = 22;
const PAD_B = 26;

export function WeeklyCaloriesChart({
  data,
  targetCalories,
}: WeeklyCaloriesChartProps) {
  const maxKcal = Math.max(
    targetCalories * 1.18,
    ...data.map((d) => d.calories),
    100
  );
  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;
  const barSlot = plotW / Math.max(1, data.length);
  const barW = Math.min(28, barSlot * 0.58);

  const yFor = (val: number) => PAD_T + ((maxKcal - val) / maxKcal) * plotH;
  const targetY = yFor(targetCalories);

  return (
    <View style={styles.container}>
      <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
        {/* Baseline */}
        <Line
          x1={PAD_L}
          y1={PAD_T + plotH}
          x2={CHART_W - PAD_R}
          y2={PAD_T + plotH}
          stroke={COLORS.border}
          strokeWidth={1}
        />

        {/* Target dashed line */}
        <Line
          x1={PAD_L}
          y1={targetY}
          x2={CHART_W - PAD_R}
          y2={targetY}
          stroke={COLORS.primaryDark}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
        <SvgText
          x={CHART_W - PAD_R}
          y={Math.max(12, targetY - 4)}
          fontSize={9.5}
          fontWeight="600"
          fill={COLORS.primaryDark}
          textAnchor="end"
        >
          Mục tiêu {targetCalories.toLocaleString('vi-VN')}
        </SvgText>

        {/* Bars */}
        {data.map((d, i) => {
          const cx = PAD_L + barSlot * i + barSlot / 2;
          const h = d.calories > 0 ? Math.max(4, (d.calories / maxKcal) * plotH) : 2;
          const y = PAD_T + plotH - h;
          const isOver = d.calories > targetCalories;
          const fill =
            d.calories === 0
              ? COLORS.surfaceAlt
              : isOver
                ? COLORS.warning
                : COLORS.primary;

          return (
            <React.Fragment key={d.dateKey}>
              <Rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={h}
                rx={5}
                fill={fill}
              />
              {d.calories > 0 && (
                <SvgText
                  x={cx}
                  y={Math.max(10, y - 4)}
                  fontSize={8.5}
                  fontWeight="600"
                  fill={COLORS.textSecondary}
                  textAnchor="middle"
                >
                  {d.calories}
                </SvgText>
              )}
              <SvgText
                x={cx}
                y={CHART_H - 8}
                fontSize={10}
                fontWeight="600"
                fill={COLORS.textMuted}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: COLORS.primary }]} />
          <Text style={styles.legendText}>Trong mục tiêu</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: COLORS.warning }]} />
          <Text style={styles.legendText}>Vượt mục tiêu</Text>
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
    justifyContent: 'center',
    gap: 16,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
});
