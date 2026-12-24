import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useAppConfig } from '../context/AppConfigContext';

interface CalorieRingProps {
  consumed: number;
  target: number;
  size?: number;
  strokeWidth?: number;
}

export function CalorieRing({
  consumed,
  target,
  size = 148,
  strokeWidth = 14,
}: CalorieRingProps) {
  const { theme } = useAppConfig();
  const safeTarget = Math.max(1, target);
  const progress = Math.min(consumed / safeTarget, 1);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const remaining = Math.round(target - consumed);
  const isOver = remaining < 0;
  const arcColor = isOver
    ? Math.abs(remaining) > 250
      ? theme.danger
      : theme.warning
    : theme.primary;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.surfaceAlt}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={arcColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>

      <View style={styles.centerContent}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>
          {isOver ? 'Vượt nhẹ' : 'Còn lại'}
        </Text>
        <Text style={[styles.value, { color: isOver ? arcColor : theme.text }]}>
          {Math.abs(remaining).toLocaleString('vi-VN')}
        </Text>
        <Text style={[styles.subText, { color: theme.textMuted }]}>
          / {target.toLocaleString('vi-VN')} kcal
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  value: {
    fontSize: 30,
    fontWeight: '800',
    marginVertical: 1,
    letterSpacing: -0.5,
  },
  subText: {
    fontSize: 11,
    fontWeight: '500',
  },
});
