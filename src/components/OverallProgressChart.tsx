import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useAppConfig } from '../context/AppConfigContext';
import { SHADOW } from '../theme/colors';
import { ExerciseEntry, MealEntry, UserProfile } from '../types';
import { addDaysToKey, getTodayDateKey } from '../utils/nutrition';

interface OverallProgressChartProps {
  meals: MealEntry[];
  exercises: ExerciseEntry[];
  profile: UserProfile;
}

type RangeKey = 'week' | 'month' | 'year';

const CHART_W = 320;
const CHART_H = 152;
const PAD_L = 12;
const PAD_R = 12;
const PAD_T = 18;
const PAD_B = 26;
const WEEKDAY_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C${cx.toFixed(1)},${p0.y.toFixed(1)} ${cx.toFixed(1)},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

export function OverallProgressChart({
  meals,
  exercises,
  profile,
}: OverallProgressChartProps) {
  const { theme } = useAppConfig();
  const [range, setRange] = useState<RangeKey>('week');
  const todayKey = getTodayDateKey();

  const { points, deltaPct, subtitle, hasData } = useMemo(() => {
    const mealMap = new Map<string, { kcal: number; protein: number }>();
    for (const m of meals) {
      const prev = mealMap.get(m.dateKey) ?? { kcal: 0, protein: 0 };
      prev.kcal += m.totalCalories;
      prev.protein += m.totalProtein;
      mealMap.set(m.dateKey, prev);
    }
    const exMap = new Map<string, number>();
    for (const e of exercises) {
      exMap.set(e.dateKey, (exMap.get(e.dateKey) ?? 0) + e.caloriesBurned);
    }

    const scoreForDay = (dk: string): number => {
      const meal = mealMap.get(dk);
      const ex = exMap.get(dk) ?? 0;
      if (!meal && ex === 0) return 0;
      let s = 30;
      if (meal) {
        const ratio = meal.kcal / Math.max(1, profile.dailyCalorieTarget);
        if (ratio >= 0.7 && ratio <= 1.1) s += 35;
        else if (ratio >= 0.45 && ratio <= 1.3) s += 20;
        else s += 10;
        if (meal.protein >= profile.proteinTargetG * 0.75) s += 20;
        else s += Math.round((meal.protein / Math.max(1, profile.proteinTargetG)) * 18);
      }
      if (ex > 0) s += Math.min(15, Math.round(ex / 20));
      return Math.min(100, s);
    };

    const labels: Array<{ label: string; value: number; isToday?: boolean }> = [];
    let anyLogged = false;

    if (range === 'week') {
      for (let i = 6; i >= 0; i--) {
        const dk = addDaysToKey(todayKey, -i);
        const val = scoreForDay(dk);
        if (val > 0) anyLogged = true;
        const [y, m, d] = dk.split('-').map((n) => parseInt(n, 10));
        const wd = new Date(y, m - 1, d).getDay();
        labels.push({ label: WEEKDAY_VN[wd], value: val, isToday: i === 0 });
      }
      const prevVals = [7, 8, 9, 10, 11, 12, 13].map((i) => scoreForDay(addDaysToKey(todayKey, -i)));
      const curAvg = labels.reduce((s, x) => s + x.value, 0) / 7;
      const prevAvg = prevVals.reduce((s, x) => s + x, 0) / 7;
      const delta = prevAvg > 0 ? Math.round(((curAvg - prevAvg) / prevAvg) * 100) : Math.round(curAvg * 0.18);
      return {
        points: anyLogged
          ? labels
          : labels.map((l, idx) => ({ ...l, value: [38, 46, 52, 49, 64, 62, 74][idx] })),
        deltaPct: anyLogged ? delta : 12,
        subtitle: anyLogged ? 'Tuần này' : 'Mẫu minh họa · Hãy ghi bữa ăn để cập nhật thật',
        hasData: anyLogged,
      };
    }

    if (range === 'month') {
      for (let w = 3; w >= 0; w--) {
        let sum = 0;
        for (let d = 0; d < 7; d++) {
          const val = scoreForDay(addDaysToKey(todayKey, -(w * 7 + d)));
          if (val > 0) anyLogged = true;
          sum += val;
        }
        labels.push({ label: `Tuần ${4 - w}`, value: Math.round(sum / 7), isToday: w === 0 });
      }
      return {
        points: anyLogged
          ? labels
          : labels.map((l, idx) => ({ ...l, value: [44, 58, 63, 76][idx] })),
        deltaPct: anyLogged ? Math.max(-20, Math.min(40, labels[3].value - labels[0].value)) : 18,
        subtitle: anyLogged ? '30 ngày gần nhất' : 'Mẫu minh họa 30 ngày',
        hasData: anyLogged,
      };
    }

    // year (6 bi-monthly buckets)
    for (let m = 5; m >= 0; m--) {
      const dt = new Date();
      dt.setMonth(dt.getMonth() - m);
      const prefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      let sum = 0;
      let cnt = 0;
      mealMap.forEach((_v, k) => {
        if (k.startsWith(prefix)) {
          anyLogged = true;
          sum += scoreForDay(k);
          cnt += 1;
        }
      });
      labels.push({
        label: `T${dt.getMonth() + 1}`,
        value: cnt > 0 ? Math.round(sum / cnt) : 0,
        isToday: m === 0,
      });
    }
    return {
      points: anyLogged
        ? labels
        : labels.map((l, idx) => ({ ...l, value: [32, 45, 50, 62, 68, 79][idx] })),
      deltaPct: anyLogged ? Math.max(0, labels[5].value - labels[0].value) : 24,
      subtitle: anyLogged ? '6 tháng gần nhất' : 'Mẫu minh họa theo tháng',
      hasData: anyLogged,
    };
  }, [meals, exercises, profile, range, todayKey]);

  const plotW = CHART_W - PAD_L - PAD_R;
  const plotH = CHART_H - PAD_T - PAD_B;
  const maxVal = Math.max(100, ...points.map((p) => p.value));

  const coords = points.map((p, i) => ({
    x: points.length <= 1 ? PAD_L + plotW / 2 : PAD_L + (i / (points.length - 1)) * plotW,
    y: PAD_T + ((maxVal - p.value) / maxVal) * plotH,
    ...p,
  }));

  const linePath = buildSmoothPath(coords);
  const lastCoord = coords[coords.length - 1];
  const areaPath =
    coords.length > 0
      ? `${linePath} L${lastCoord.x.toFixed(1)},${(PAD_T + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(PAD_T + plotH).toFixed(1)} Z`
      : '';

  const focusIdx = Math.max(
    0,
    coords.findIndex((c) => c.value === Math.max(...coords.map((x) => x.value)))
  );
  const focus = coords[focusIdx];

  return (
    <View>
      {/* Segmented pill switcher: TUẦN / THÁNG / NĂM */}
      <View style={[styles.rangeWrap, { backgroundColor: theme.surfaceAlt }]}>
        {(
          [
            ['week', 'TUẦN'],
            ['month', 'THÁNG'],
            ['year', 'NĂM'],
          ] as Array<[RangeKey, string]>
        ).map(([k, lbl]) => {
          const active = range === k;
          return (
            <TouchableOpacity
              key={k}
              style={[
                styles.rangePill,
                active && { backgroundColor: theme.primary, ...SHADOW.card },
              ]}
              onPress={() => setRange(k)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.rangeText,
                  { color: active ? '#FFFFFF' : theme.textSecondary },
                ]}
              >
                {lbl}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Main area chart card */}
      <View
        style={[
          styles.card,
          SHADOW.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.kicker, { color: theme.text }]}>TIẾN ĐỘ TỔNG QUAN</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>{subtitle}</Text>
          </View>
          <View
            style={[
              styles.deltaBadge,
              {
                backgroundColor: deltaPct >= 0 ? theme.primarySoft : theme.warningSoft,
              },
            ]}
          >
            <Text
              style={[
                styles.deltaText,
                { color: deltaPct >= 0 ? theme.primaryDark : theme.warning },
              ]}
            >
              {deltaPct >= 0 ? '▲' : '▼'} {Math.abs(deltaPct)}%
            </Text>
            <Text style={[styles.deltaSub, { color: theme.textSecondary }]}>
              {hasData ? 'kỳ trước' : 'dự kiến'}
            </Text>
          </View>
        </View>

        <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
          <Defs>
            <LinearGradient id="oliveAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.34} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>

          {/* Subtle baseline */}
          <Line
            x1={PAD_L}
            y1={PAD_T + plotH}
            x2={CHART_W - PAD_R}
            y2={PAD_T + plotH}
            stroke={theme.divider}
            strokeWidth={1}
          />

          {/* Vertical dashed guide at peak */}
          {focus && (
            <Line
              x1={focus.x}
              y1={PAD_T}
              x2={focus.x}
              y2={PAD_T + plotH}
              stroke={theme.primary}
              strokeWidth={1.2}
              strokeDasharray="3 3"
              opacity={0.55}
            />
          )}

          {/* Area fill */}
          {areaPath ? <Path d={areaPath} fill="url(#oliveAreaGrad)" /> : null}

          {/* Smooth line */}
          {linePath ? (
            <Path
              d={linePath}
              fill="none"
              stroke={theme.primary}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
          ) : null}

          {/* Highlighted peak point */}
          {focus && (
            <>
              <Circle
                cx={focus.x}
                cy={focus.y}
                r={7}
                fill={theme.primary}
                fillOpacity={0.22}
              />
              <Circle
                cx={focus.x}
                cy={focus.y}
                r={4.2}
                fill={theme.surface}
                stroke={theme.primaryDark}
                strokeWidth={2.4}
              />
            </>
          )}

          {/* X-axis labels */}
          {coords.map((c, idx) => (
            <SvgText
              key={`${c.label}-${idx}`}
              x={c.x}
              y={CHART_H - 7}
              fontSize={10}
              fontWeight={idx === focusIdx ? '700' : '600'}
              fill={idx === focusIdx ? theme.primaryDark : theme.textMuted}
              textAnchor="middle"
            >
              {c.label}
            </SvgText>
          ))}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rangeWrap: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    marginBottom: 12,
  },
  rangePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
  },
  rangeText: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  card: {
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 2,
    fontWeight: '500',
  },
  deltaBadge: {
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignItems: 'flex-end',
  },
  deltaText: {
    fontSize: 12,
    fontWeight: '800',
  },
  deltaSub: {
    fontSize: 9.5,
    fontWeight: '600',
  },
});
