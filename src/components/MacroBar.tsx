import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

interface MacroBarProps {
  label: string;
  current: number;
  target: number;
  color: string;
  bgColor: string;
  highlightWhenHigh?: boolean;
}

export function MacroBar({
  label,
  current,
  target,
  color,
  bgColor,
  highlightWhenHigh = false,
}: MacroBarProps) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((current / safeTarget) * 100));
  const achieved = highlightWhenHigh && pct >= 85;

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <View style={styles.labelRow}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={styles.label}>{label}</Text>
          {achieved && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Đạt tốt</Text>
            </View>
          )}
        </View>
        <Text style={styles.numbers}>
          <Text style={styles.current}>{Math.round(current)}</Text>
          <Text style={styles.target}> / {Math.round(target)}g</Text>
        </Text>
      </View>

      <View style={[styles.track, { backgroundColor: bgColor }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${pct}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  badge: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  numbers: {
    fontSize: 12,
  },
  current: {
    fontWeight: '700',
    color: COLORS.text,
  },
  target: {
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
