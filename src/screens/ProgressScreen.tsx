import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AchievementsStrip } from '../components/AchievementsStrip';
import { CustomBlocksRenderer } from '../components/CustomBlocksRenderer';
import { MuscleFocusCard } from '../components/MuscleFocusCard';
import { OverallProgressChart } from '../components/OverallProgressChart';
import { WeightChart } from '../components/WeightChart';
import { WeeklyCaloriesChart } from '../components/WeeklyCaloriesChart';
import { useAppConfig } from '../context/AppConfigContext';
import { askWeeklyCoachAuto } from '../services/aiClient';
import { SHADOW } from '../theme/colors';
import {
  AppSettings,
  ExerciseEntry,
  MealEntry,
  ProgressSectionId,
  UserProfile,
  WeightEntry,
} from '../types';
import { confirmAction, notify } from '../utils/dialog';
import { addDaysToKey, getPast7DateKeys, getTodayDateKey } from '../utils/nutrition';
import {
  buildWeeklyInsights,
  computeAdaptiveTdee,
  computeStreak,
  computeTrendSeries,
  getDailyCalories,
} from '../utils/progress';

interface ProgressScreenProps {
  profile: UserProfile;
  settings: AppSettings;
  meals: MealEntry[];
  weights: WeightEntry[];
  exercises: ExerciseEntry[];
  onLogWeight: (dateKey: string, weightKg: number) => void;
  onDeleteWeight: (dateKey: string) => void;
  onApplyAdaptiveTarget: (newTarget: number) => void;
  onOpenProfile: () => void;
  onOpenFormCheck: () => void;
}

export function ProgressScreen({
  profile,
  settings,
  meals,
  weights,
  exercises,
  onLogWeight,
  onDeleteWeight,
  onApplyAdaptiveTarget,
  onOpenProfile,
  onOpenFormCheck,
}: ProgressScreenProps) {
  const { config, theme, content, ux, backendUrl } = useAppConfig();
  const todayKey = getTodayDateKey();
  const [weightInput, setWeightInput] = useState(String(profile.currentWeightKg));
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachAdvice, setCoachAdvice] = useState<string | null>(null);

  const streak = useMemo(() => computeStreak(meals, todayKey), [meals, todayKey]);
  const trendSeries = useMemo(() => computeTrendSeries(weights), [weights]);
  const past7 = useMemo(() => getPast7DateKeys(), []);

  const calorieBars = useMemo(() => {
    const daily = getDailyCalories(
      meals,
      past7.map((d) => d.dateKey)
    );
    return daily.map((d, i) => ({
      dateKey: d.dateKey,
      label: past7[i].weekdayShort,
      calories: d.calories,
    }));
  }, [meals, past7]);

  const weeklyStats = useMemo(() => {
    const startKey = addDaysToKey(todayKey, -6);
    const weekEx = exercises.filter((e) => e.dateKey >= startKey && e.dateKey <= todayKey);
    const burned = weekEx.reduce((s, e) => s + e.caloriesBurned, 0);
    const minutes = weekEx.reduce((s, e) => s + e.minutes, 0);
    return { count: weekEx.length, burned, minutes };
  }, [exercises, todayKey]);

  const adaptive = useMemo(
    () => computeAdaptiveTdee(meals, weights, profile, todayKey),
    [meals, weights, profile, todayKey]
  );

  const insights = useMemo(
    () => buildWeeklyInsights(meals, weights, profile, todayKey),
    [meals, weights, profile, todayKey]
  );

  const recentWeights = useMemo(
    () => [...weights].sort((a, b) => b.dateKey.localeCompare(a.dateKey)).slice(0, 6),
    [weights]
  );

  const durationText =
    weeklyStats.minutes >= 60
      ? `${Math.floor(weeklyStats.minutes / 60)}g ${weeklyStats.minutes % 60}p`
      : `${weeklyStats.minutes}p`;

  const handleSaveWeight = () => {
    const val = parseFloat(weightInput.replace(',', '.'));
    if (!Number.isFinite(val) || val < 35 || val > 200) {
      notify('Cân nặng chưa hợp lệ', 'Vui lòng nhập cân nặng từ 35 đến 200 kg.');
      return;
    }
    const rounded = Math.round(val * 10) / 10;
    onLogWeight(todayKey, rounded);
    notify('Đã lưu cân nặng', `Đã ghi nhận ${rounded} kg cho hôm nay.`);
  };

  const handleAskCoach = async () => {
    setCoachLoading(true);
    try {
      const start21 = addDaysToKey(todayKey, -20);
      const summary = [
        `Hồ sơ: ${profile.gender === 'male' ? 'Nam' : 'Nữ'}, ${profile.age} tuổi, cao ${profile.heightCm}cm, hiện tại ${profile.currentWeightKg}kg, mục tiêu ${profile.targetWeightKg}kg.`,
        `Mục tiêu hiện tại: ${profile.dailyCalorieTarget} kcal/ngày, ${profile.proteinTargetG}g đạm/ngày.`,
        `Chuỗi ghi chép liên tiếp: ${streak} ngày.`,
        `7 ngày gần nhất: ghi ${insights.loggedDays}/7 ngày, trung bình ${insights.avgCalories} kcal/ngày, đạt ≥85% đạm ${insights.proteinHitDays} ngày.`,
        `Tập luyện 7 ngày: ${weeklyStats.count} buổi, ${weeklyStats.minutes} phút, đốt ${weeklyStats.burned} kcal.`,
        insights.weightChange7d !== null
          ? `Thay đổi cân nặng gần đây: ${insights.weightChange7d} kg.`
          : 'Chưa đủ dữ liệu cân nặng để tính thay đổi 7 ngày.',
        adaptive.ready
          ? `Adaptive TDEE ước tính (từ ${start21} đến ${todayKey}): ${adaptive.estimatedTdee} kcal/ngày.`
          : `Adaptive TDEE chưa đủ dữ liệu (${adaptive.loggedDays} ngày ăn, ${adaptive.weightCount} lần cân).`,
      ].join('\n');

      const { advice } = await askWeeklyCoachAuto({
        backendUrl,
        settings,
        summary,
      });
      setCoachAdvice(advice);
    } catch (err) {
      notify(
        'Không gọi được AI Coach',
        err instanceof Error ? err.message : 'Vui lòng thử lại sau.'
      );
    } finally {
      setCoachLoading(false);
    }
  };

  const renderSection = (id: ProgressSectionId) => {
    switch (id) {
      case 'overallChart':
        return (
          <OverallProgressChart
            key={id}
            meals={meals}
            exercises={exercises}
            profile={profile}
          />
        );

      case 'kpiGrid':
        return (
          <View key={id} style={styles.kpiGrid}>
            <View
              style={[
                styles.kpiCard,
                SHADOW.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View style={styles.kpiTop}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>BUỔI TẬP</Text>
                <View style={[styles.kpiIcon, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name="barbell-outline" size={16} color={theme.primaryDark} />
                </View>
              </View>
              <Text style={[styles.kpiValue, { color: theme.text }]}>
                {weeklyStats.count}
              </Text>
              <Text style={[styles.kpiSub, { color: theme.textSecondary }]}>
                Hoàn thành tuần
              </Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                SHADOW.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View style={styles.kpiTop}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>CALO ĐỐT</Text>
                <View style={[styles.kpiIcon, { backgroundColor: theme.carbSoft }]}>
                  <Ionicons name="flame-outline" size={16} color={theme.carb} />
                </View>
              </View>
              <Text style={[styles.kpiValue, { color: theme.text }]}>
                {weeklyStats.burned.toLocaleString('vi-VN')}
              </Text>
              <Text style={[styles.kpiSub, { color: theme.textSecondary }]}>kcal tuần</Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                SHADOW.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View style={styles.kpiTop}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>THỜI LƯỢNG</Text>
                <View style={[styles.kpiIcon, { backgroundColor: theme.infoSoft }]}>
                  <Ionicons name="time-outline" size={16} color={theme.info} />
                </View>
              </View>
              <Text style={[styles.kpiValue, { color: theme.text }]}>{durationText}</Text>
              <Text style={[styles.kpiSub, { color: theme.textSecondary }]}>
                Tổng thời gian
              </Text>
            </View>

            <View
              style={[
                styles.kpiCard,
                SHADOW.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View style={styles.kpiTop}>
                <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>ĐẠT ĐẠM</Text>
                <View style={[styles.kpiIcon, { backgroundColor: theme.fatSoft }]}>
                  <Ionicons name="heart-outline" size={16} color={theme.fat} />
                </View>
              </View>
              <Text style={[styles.kpiValue, { color: theme.text }]}>
                {insights.proteinHitDays}/{Math.max(1, insights.loggedDays)}
              </Text>
              <Text style={[styles.kpiSub, { color: theme.textSecondary }]}>
                Ngày ≥85% đạm
              </Text>
            </View>
          </View>
        );

      case 'muscleFocus':
        return <MuscleFocusCard key={id} exercises={exercises} />;

      case 'achievements':
        return (
          <AchievementsStrip
            key={id}
            achievements={config.achievements}
            streak={streak}
            weeklyBurned={weeklyStats.burned}
            weeklyWorkouts={weeklyStats.count}
            proteinHitDays={insights.proteinHitDays}
          />
        );

      case 'formCheckBanner':
        return (
          <TouchableOpacity
            key={id}
            style={[
              styles.formCheckCard,
              SHADOW.card,
              {
                backgroundColor: theme.heroBg,
                borderColor: theme.border,
                borderRadius: theme.cardRadius,
              },
            ]}
            onPress={onOpenFormCheck}
          >
            <View style={[styles.formCheckIcon, { backgroundColor: theme.primary }]}>
              <Ionicons name="body" size={20} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.formCheckCardTitle, { color: theme.text }]}>
                {content.formCheckTitle}
              </Text>
              <Text style={[styles.formCheckCardSub, { color: theme.textSecondary }]}>
                {content.formCheckSubtitle}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.primaryDark} />
          </TouchableOpacity>
        );

      case 'weightLogger':
        return (
          <View
            key={id}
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
            <Text style={[styles.kicker, { color: theme.text }]}>
              CÂN NẶNG &amp; CALO 7 NGÀY
            </Text>
            <Text style={[styles.cardSub, { color: theme.textSecondary }]}>
              Cân buổi sáng trước khi ăn để theo dõi xu hướng 7 ngày ổn định nhất.
            </Text>
            <View style={styles.inputRow}>
              <TextInput
                style={[
                  styles.weightInput,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.text,
                    borderRadius: theme.buttonRadius,
                  },
                ]}
                value={weightInput}
                onChangeText={setWeightInput}
                keyboardType="decimal-pad"
                placeholder="64.5"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={[styles.kgUnit, { color: theme.textSecondary }]}>kg</Text>
              <TouchableOpacity
                style={[
                  styles.saveWeightBtn,
                  { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
                ]}
                onPress={handleSaveWeight}
              >
                <Text style={styles.saveWeightText}>Lưu cân nặng</Text>
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: 10 }}>
              <WeightChart series={trendSeries} targetWeightKg={profile.targetWeightKg} />
            </View>

            {recentWeights.length > 0 && (
              <View style={[styles.historyBox, { borderTopColor: theme.divider }]}>
                <Text style={[styles.historyTitle, { color: theme.textSecondary }]}>
                  Lần cân gần đây
                </Text>
                {recentWeights.map((w) => (
                  <View key={w.dateKey} style={styles.historyRow}>
                    <Text style={[styles.historyDate, { color: theme.textSecondary }]}>
                      {w.dateKey.split('-').reverse().join('/')}
                    </Text>
                    <Text style={[styles.historyWeight, { color: theme.text }]}>
                      {w.weightKg.toFixed(1)} kg
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        confirmAction({
                          title: 'Xóa lần cân?',
                          message: `Xóa bản ghi ${w.weightKg} kg ngày ${w.dateKey}?`,
                          confirmText: 'Xóa',
                          destructive: true,
                          onConfirm: () => onDeleteWeight(w.dateKey),
                        })
                      }
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={16} color={theme.textMuted} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <View style={[styles.historyBox, { borderTopColor: theme.divider }]}>
              <Text style={[styles.historyTitle, { color: theme.textSecondary }]}>
                Calo 7 ngày (TB: {insights.avgCalories.toLocaleString('vi-VN')} kcal)
              </Text>
              <WeeklyCaloriesChart
                data={calorieBars}
                targetCalories={profile.dailyCalorieTarget}
              />
            </View>
          </View>
        );

      case 'adaptiveTdee':
        return (
          <View
            key={id}
            style={[
              styles.card,
              SHADOW.card,
              {
                backgroundColor: theme.primarySoft,
                borderColor: theme.primaryBorder,
                borderRadius: theme.cardRadius,
              },
            ]}
          >
            <View style={styles.adaptiveHeader}>
              <Ionicons name="analytics" size={18} color={theme.primaryDark} />
              <Text style={[styles.kicker, { color: theme.primaryDark }]}>
                ADAPTIVE TDEE
              </Text>
            </View>
            <Text style={[styles.adaptiveText, { color: theme.text }]}>
              {adaptive.message}
            </Text>

            {adaptive.ready && adaptive.estimatedTdee !== undefined && (
              <View style={[styles.adaptiveGrid, { backgroundColor: theme.surface }]}>
                <View style={styles.adaptiveCell}>
                  <Text style={[styles.adaptiveVal, { color: theme.text }]}>
                    {adaptive.estimatedTdee.toLocaleString('vi-VN')}
                  </Text>
                  <Text style={[styles.adaptiveLbl, { color: theme.textSecondary }]}>
                    TDEE thực tế
                  </Text>
                </View>
                <View style={styles.adaptiveCell}>
                  <Text style={[styles.adaptiveVal, { color: theme.primaryDark }]}>
                    {adaptive.suggestedTarget?.toLocaleString('vi-VN')}
                  </Text>
                  <Text style={[styles.adaptiveLbl, { color: theme.textSecondary }]}>
                    Mục tiêu gợi ý
                  </Text>
                </View>
                <View style={styles.adaptiveCell}>
                  <Text style={[styles.adaptiveVal, { color: theme.text }]}>
                    {adaptive.weeklyRateKg !== undefined
                      ? `${adaptive.weeklyRateKg > 0 ? '+' : ''}${adaptive.weeklyRateKg}`
                      : '—'}
                  </Text>
                  <Text style={[styles.adaptiveLbl, { color: theme.textSecondary }]}>
                    kg / tuần
                  </Text>
                </View>
              </View>
            )}

            {adaptive.ready &&
              adaptive.shouldSuggest &&
              adaptive.suggestedTarget !== undefined && (
                <TouchableOpacity
                  style={[
                    styles.applyBtn,
                    { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
                  ]}
                  onPress={() =>
                    confirmAction({
                      title: 'Áp dụng mục tiêu mới?',
                      message: `Điều chỉnh ngân sách từ ${profile.dailyCalorieTarget.toLocaleString(
                        'vi-VN'
                      )} sang ${adaptive.suggestedTarget?.toLocaleString('vi-VN')} kcal/ngày?`,
                      confirmText: 'Áp dụng ngay',
                      onConfirm: () =>
                        onApplyAdaptiveTarget(adaptive.suggestedTarget as number),
                    })
                  }
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.applyBtnText}>
                    Áp dụng mục tiêu mới ({adaptive.suggestedTarget.toLocaleString('vi-VN')} kcal)
                  </Text>
                </TouchableOpacity>
              )}
          </View>
        );

      case 'weeklyInsights':
        return (
          <View
            key={id}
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
            <Text style={[styles.kicker, { color: theme.text }]}>
              NHẬN XÉT TUẦN QUA
            </Text>
            <View style={styles.bulletsWrap}>
              {insights.bullets.map((b, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <View style={[styles.bulletDot, { backgroundColor: theme.primary }]} />
                  <Text style={[styles.bulletText, { color: theme.textSecondary }]}>{b}</Text>
                </View>
              ))}
            </View>

            {ux.showAiCoach && (
              <TouchableOpacity
                style={[
                  styles.coachBtn,
                  {
                    backgroundColor: theme.primarySoft,
                    borderColor: theme.primaryBorder,
                    borderRadius: theme.buttonRadius,
                  },
                ]}
                onPress={handleAskCoach}
                disabled={coachLoading}
              >
                {coachLoading ? (
                  <ActivityIndicator size="small" color={theme.primaryDark} />
                ) : (
                  <Ionicons name="sparkles" size={17} color={theme.primaryDark} />
                )}
                <Text style={[styles.coachBtnText, { color: theme.primaryDark }]}>
                  {coachLoading
                    ? 'AI Coach đang phân tích...'
                    : 'Hỏi AI Coach lời khuyên tuần tới'}
                </Text>
              </TouchableOpacity>
            )}

            {coachAdvice ? (
              <View
                style={[
                  styles.coachBox,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.coachLabel, { color: theme.primaryDark }]}>
                  Lời khuyên từ Gemini AI Coach:
                </Text>
                <Text style={[styles.coachText, { color: theme.text }]}>
                  {coachAdvice}
                </Text>
              </View>
            ) : null}
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Editorial minimalist header matching mockup */}
      <View style={styles.topHeader}>
        <View style={[styles.avatarCircle, { backgroundColor: theme.heroBg, borderColor: theme.border }]}>
          <Text style={styles.avatarText}>
            {profile.name ? profile.name.slice(0, 1).toUpperCase() : 'C'}
          </Text>
        </View>
        <Text style={[styles.pageTitle, { color: theme.text }]}>
          {content.tabLabels.progress.toUpperCase()}
        </Text>
        <View style={[styles.streakPill, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.streakPillText, { color: theme.primaryDark }]}>
            🔥 {streak}
          </Text>
        </View>
      </View>

      <CustomBlocksRenderer screen="progress" position="top" />

      {ux.progressSections.filter((s) => s.enabled).map((s) => renderSection(s.id))}

      <CustomBlocksRenderer screen="progress" position="bottom" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 30,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
  },
  pageTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  streakPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  streakPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  kpiCard: {
    width: '48.4%',
    borderWidth: 1,
    padding: 14,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  kpiIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  kpiSub: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '500',
  },
  card: {
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  cardSub: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  formCheckCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    padding: 13,
    marginBottom: 12,
  },
  formCheckIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCheckCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  formCheckCardSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weightInput: {
    width: 84,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  kgUnit: {
    fontSize: 14,
    fontWeight: '700',
  },
  saveWeightBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
  },
  saveWeightText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  historyBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  historyTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  historyDate: {
    fontSize: 13,
    flex: 1,
  },
  historyWeight: {
    fontSize: 13,
    fontWeight: '800',
    marginRight: 14,
  },
  adaptiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 4,
  },
  adaptiveText: {
    fontSize: 13,
    lineHeight: 19,
  },
  adaptiveGrid: {
    flexDirection: 'row',
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 10,
  },
  adaptiveCell: {
    flex: 1,
    alignItems: 'center',
  },
  adaptiveVal: {
    fontSize: 17,
    fontWeight: '800',
  },
  adaptiveLbl: {
    fontSize: 10.5,
    marginTop: 2,
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    marginTop: 12,
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bulletsWrap: {
    marginTop: 4,
    gap: 7,
    marginBottom: 12,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  coachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    paddingVertical: 11,
  },
  coachBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  coachBox: {
    marginTop: 12,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  coachLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  coachText: {
    fontSize: 13,
    lineHeight: 20,
  },
});
