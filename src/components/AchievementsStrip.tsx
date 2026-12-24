import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppConfig } from '../context/AppConfigContext';
import { SHADOW } from '../theme/colors';
import { AchievementItem } from '../types';

interface AchievementsStripProps {
  achievements: AchievementItem[];
  streak: number;
  weeklyBurned: number;
  weeklyWorkouts: number;
  proteinHitDays: number;
  showQuote?: boolean;
}

export function AchievementsStrip({
  achievements,
  streak,
  weeklyBurned,
  weeklyWorkouts,
  proteinHitDays,
  showQuote = true,
}: AchievementsStripProps) {
  const { theme, content } = useAppConfig();

  const progressFor = (item: AchievementItem) => {
    const val =
      item.metric === 'streak'
        ? streak
        : item.metric === 'calories_burned'
          ? weeklyBurned
          : item.metric === 'workouts'
            ? weeklyWorkouts
            : proteinHitDays;
    const pct = Math.min(100, Math.round((val / Math.max(1, item.target)) * 100));
    return { val, pct, unlocked: val >= item.target };
  };

  return (
    <View style={styles.wrap}>
      <Text style={[styles.kicker, { color: theme.text }]}>THÀNH TÍCH</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollRow}
      >
        {achievements.map((ach) => {
          const { val, pct, unlocked } = progressFor(ach);
          return (
            <View
              key={ach.id}
              style={[
                styles.medalCard,
                SHADOW.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: unlocked ? theme.primaryBorder : theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View
                style={[
                  styles.medalRing,
                  {
                    backgroundColor: unlocked ? theme.primarySoft : theme.surfaceAlt,
                    borderColor: unlocked ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={styles.medalIcon}>{ach.icon}</Text>
              </View>
              <View style={styles.medalInfo}>
                <Text style={[styles.medalTitle, { color: theme.text }]} numberOfLines={1}>
                  {ach.title}
                </Text>
                <Text
                  style={[styles.medalSub, { color: theme.textSecondary }]}
                  numberOfLines={2}
                >
                  {ach.subtitle}
                </Text>
                <View style={[styles.barTrack, { backgroundColor: theme.surfaceAlt }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${pct}%`, backgroundColor: theme.primary },
                    ]}
                  />
                </View>
                <Text style={[styles.barMeta, { color: theme.textMuted }]}>
                  {unlocked
                    ? '✓ Đã mở khóa'
                    : `${Math.round(val).toLocaleString('vi-VN')} / ${ach.target.toLocaleString('vi-VN')}`}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {showQuote && content.dailyQuote ? (
        <View
          style={[
            styles.quoteCard,
            SHADOW.card,
            {
              backgroundColor: theme.heroBg,
              borderColor: theme.border,
              borderRadius: theme.cardRadius,
            },
          ]}
        >
          <Text style={[styles.quoteMark, { color: theme.primaryDark }]}>“</Text>
          <Text style={[styles.quoteText, { color: theme.text }]}>
            {content.dailyQuote}
          </Text>
          <Text style={[styles.quoteAuthor, { color: theme.textSecondary }]}>
            — {content.dailyQuoteAuthor}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 12,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  scrollRow: {
    gap: 10,
    paddingRight: 16,
    marginBottom: 12,
  },
  medalCard: {
    width: 224,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  medalRing: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalIcon: {
    fontSize: 23,
  },
  medalInfo: {
    flex: 1,
  },
  medalTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  medalSub: {
    fontSize: 11,
    marginTop: 1,
    lineHeight: 15,
  },
  barTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 7,
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  barMeta: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
  },
  quoteCard: {
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  quoteMark: {
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 24,
  },
  quoteText: {
    fontSize: 13.5,
    fontWeight: '700',
    fontStyle: 'italic',
    lineHeight: 20,
    marginTop: 2,
  },
  quoteAuthor: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 6,
  },
});
