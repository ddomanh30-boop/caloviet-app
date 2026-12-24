import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';
import { SHADOW } from '../theme/colors';

interface WaterCardProps {
  currentMl: number;
  targetMl: number;
  onAdd: (deltaMl: number) => void;
}

export function WaterCard({ currentMl, targetMl, onAdd }: WaterCardProps) {
  const { theme, content } = useAppConfig();
  const safeTarget = Math.max(250, targetMl);
  const totalGlasses = Math.min(12, Math.round(safeTarget / 250));
  const filledGlasses = Math.floor(currentMl / 250);
  const pct = Math.min(100, Math.round((currentMl / safeTarget) * 100));

  return (
    <View
      style={[
        styles.card,
        SHADOW.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: theme.cardRadius,
          borderWidth: 1,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="water" size={18} color={theme.info} />
          <Text style={[styles.title, { color: theme.text }]}>
            {content.sectionTexts.waterTitle}
          </Text>
        </View>
        <Text style={styles.amount}>
          <Text style={[styles.current, { color: theme.info }]}>
            {currentMl.toLocaleString('vi-VN')}
          </Text>
          <Text style={[styles.target, { color: theme.textSecondary }]}>
            {' '}
            / {safeTarget.toLocaleString('vi-VN')} ml ({pct}%)
          </Text>
        </Text>
      </View>

      <View style={styles.glassRow}>
        {Array.from({ length: totalGlasses }).map((_, idx) => {
          const filled = idx < filledGlasses;
          return (
            <Ionicons
              key={idx}
              name={filled ? 'water' : 'water-outline'}
              size={18}
              color={filled ? theme.info : theme.border}
            />
          );
        })}
      </View>

      <View style={styles.btnRow}>
        <TouchableOpacity
          style={[
            styles.minusBtn,
            { backgroundColor: theme.surfaceAlt, borderRadius: theme.buttonRadius },
          ]}
          onPress={() => onAdd(-250)}
          disabled={currentMl <= 0}
        >
          <Ionicons
            name="remove"
            size={16}
            color={currentMl <= 0 ? theme.textMuted : theme.textSecondary}
          />
          <Text
            style={[
              styles.minusText,
              { color: currentMl <= 0 ? theme.textMuted : theme.textSecondary },
            ]}
          >
            {content.buttons.waterMinus}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.plusBtn,
            { backgroundColor: theme.info, borderRadius: theme.buttonRadius },
          ]}
          onPress={() => onAdd(250)}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.plusText}>{content.buttons.waterPlus}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 15,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  amount: {
    fontSize: 12,
  },
  current: {
    fontWeight: '800',
  },
  target: {
    fontWeight: '500',
  },
  glassRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  minusBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
  },
  minusText: {
    fontSize: 13,
    fontWeight: '700',
  },
  plusBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
  },
  plusText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
