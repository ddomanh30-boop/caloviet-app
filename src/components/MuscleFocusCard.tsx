import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useAppConfig } from '../context/AppConfigContext';
import { SHADOW } from '../theme/colors';
import { ExerciseEntry } from '../types';

interface MuscleFocusCardProps {
  exercises: ExerciseEntry[];
}

export function MuscleFocusCard({ exercises }: MuscleFocusCardProps) {
  const { theme } = useAppConfig();

  const stats = useMemo(() => {
    const scores = { chest: 0, shoulders: 0, arms: 0, back: 0, legs: 0 };
    for (const ex of exercises) {
      const m = ex.minutes || 20;
      const id = ex.activityId;
      const name = ex.name.toLowerCase();
      if (name.includes('squat') || id === 'running' || id === 'cycling' || id === 'brisk-walk' || id === 'football' || id === 'jump-rope') {
        scores.legs += m * 1.3;
        scores.back += m * 0.25;
      } else if (name.includes('chống đẩy') || name.includes('push')) {
        scores.chest += m * 1.4;
        scores.shoulders += m * 0.7;
        scores.arms += m * 0.6;
      } else if (name.includes('deadlift')) {
        scores.back += m * 1.3;
        scores.legs += m * 0.9;
      } else if (name.includes('cuốn tạ') || id === 'badminton' || id === 'pickleball') {
        scores.arms += m * 1.2;
        scores.shoulders += m * 0.8;
      } else if (id === 'swimming') {
        scores.back += m * 0.9;
        scores.shoulders += m * 0.9;
        scores.chest += m * 0.5;
        scores.legs += m * 0.5;
      } else {
        // gym / hiit / yoga / aerobic
        scores.chest += m * 0.6;
        scores.shoulders += m * 0.55;
        scores.arms += m * 0.5;
        scores.back += m * 0.6;
        scores.legs += m * 0.65;
      }
    }

    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    const hasReal = total > 0;
    if (!hasReal) {
      return {
        hasReal: false,
        items: [
          { key: 'chest', label: 'Ngực', pct: 80 },
          { key: 'shoulders', label: 'Vai', pct: 75 },
          { key: 'arms', label: 'Tay', pct: 70 },
          { key: 'back', label: 'Lưng', pct: 60 },
          { key: 'legs', label: 'Chân', pct: 65 },
        ],
      };
    }

    const peak = Math.max(1, ...Object.values(scores));
    const norm = (v: number) => Math.round(Math.min(100, Math.max(12, (v / peak) * 90)));
    return {
      hasReal: true,
      items: [
        { key: 'chest', label: 'Ngực', pct: norm(scores.chest) },
        { key: 'shoulders', label: 'Vai', pct: norm(scores.shoulders) },
        { key: 'arms', label: 'Tay', pct: norm(scores.arms) },
        { key: 'back', label: 'Lưng', pct: norm(scores.back) },
        { key: 'legs', label: 'Chân', pct: norm(scores.legs) },
      ],
    };
  }, [exercises]);

  const opacityFor = (key: string) => {
    const found = stats.items.find((i) => i.key === key);
    return found ? Math.max(0.2, found.pct / 100) : 0.25;
  };

  const bodyFill = '#D7D8D0';

  return (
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
        <Text style={[styles.kicker, { color: theme.text }]}>NHÓM CƠ &amp; VẬN ĐỘNG</Text>
        <Text style={[styles.note, { color: theme.textMuted }]}>
          {stats.hasReal ? 'Theo lịch sử tập' : 'Cân bằng gợi ý'}
        </Text>
      </View>

      <View style={styles.bodyRow}>
        {/* Minimalist front + back body SVG silhouettes */}
        <Svg width={150} height={124} viewBox="0 0 150 124">
          {/* FRONT FIGURE (cx = 36) */}
          <Circle cx={36} cy={14} r={9} fill={bodyFill} />
          <Rect x={24} y={26} width={24} height={36} rx={8} fill={bodyFill} />
          {/* Arms */}
          <Rect x={14} y={28} width={8} height={34} rx={4} fill={bodyFill} />
          <Rect x={50} y={28} width={8} height={34} rx={4} fill={bodyFill} />
          {/* Legs */}
          <Rect x={25} y={64} width={9} height={48} rx={4.5} fill={bodyFill} />
          <Rect x={38} y={64} width={9} height={48} rx={4.5} fill={bodyFill} />
          {/* Highlighted Front Muscles */}
          <Ellipse cx={36} cy={35} rx={10} ry={6} fill={theme.primary} fillOpacity={opacityFor('chest')} />
          <Circle cx={22} cy={30} r={4.5} fill={theme.primary} fillOpacity={opacityFor('shoulders')} />
          <Circle cx={50} cy={30} r={4.5} fill={theme.primary} fillOpacity={opacityFor('shoulders')} />
          <Rect x={14.5} y={34} width={7} height={16} rx={3.5} fill={theme.primary} fillOpacity={opacityFor('arms')} />
          <Rect x={50.5} y={34} width={7} height={16} rx={3.5} fill={theme.primary} fillOpacity={opacityFor('arms')} />
          <Rect x={25.5} y={68} width={8} height={24} rx={4} fill={theme.primary} fillOpacity={opacityFor('legs')} />
          <Rect x={38.5} y={68} width={8} height={24} rx={4} fill={theme.primary} fillOpacity={opacityFor('legs')} />

          {/* BACK FIGURE (cx = 108) */}
          <Circle cx={108} cy={14} r={9} fill={bodyFill} />
          <Rect x={96} y={26} width={24} height={36} rx={8} fill={bodyFill} />
          <Rect x={86} y={28} width={8} height={34} rx={4} fill={bodyFill} />
          <Rect x={122} y={28} width={8} height={34} rx={4} fill={bodyFill} />
          <Rect x={97} y={64} width={9} height={48} rx={4.5} fill={bodyFill} />
          <Rect x={110} y={64} width={9} height={48} rx={4.5} fill={bodyFill} />
          {/* Highlighted Back Muscles */}
          <Path
            d="M97,29 L119,29 L115,50 L101,50 Z"
            fill={theme.primary}
            fillOpacity={opacityFor('back')}
          />
          <Rect x={97.5} y={68} width={8} height={24} rx={4} fill={theme.primary} fillOpacity={opacityFor('legs')} />
          <Rect x={110.5} y={68} width={8} height={24} rx={4} fill={theme.primary} fillOpacity={opacityFor('legs')} />
        </Svg>

        {/* Right percentage breakdown */}
        <View style={styles.listCol}>
          {stats.items.map((item) => (
            <View key={item.key} style={styles.listRow}>
              <View style={styles.labelWrap}>
                <View style={[styles.dot, { backgroundColor: theme.primary }]} />
                <Text style={[styles.label, { color: theme.textSecondary }]}>
                  {item.label}
                </Text>
              </View>
              <Text style={[styles.pct, { color: theme.text }]}>{item.pct}%</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  note: {
    fontSize: 11,
    fontWeight: '500',
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  listCol: {
    flex: 1,
    gap: 7,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  labelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  pct: {
    fontSize: 13,
    fontWeight: '800',
  },
});
