import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CalorieRing } from '../components/CalorieRing';
import { MacroBar } from '../components/MacroBar';
import { WaterCard } from '../components/WaterCard';
import { useAppConfig } from '../context/AppConfigContext';
import { SHADOW } from '../theme/colors';
import {
  ExerciseEntry,
  HomeSectionId,
  MealEntry,
  MealSlot,
  ScanMode,
  UserProfile,
  WeightEntry,
} from '../types';
import { confirmAction } from '../utils/dialog';
import {
  EXERCISE_EAT_BACK_RATIO,
  MEAL_SLOT_LABELS,
  addDaysToKey,
  getDefaultMealSlotByHour,
  getPast7DateKeys,
  getTodayDateKey,
  waterTargetMl,
} from '../utils/nutrition';
import { MealSuggestion, suggestNextMeals } from '../utils/suggestions';

interface HomeScreenProps {
  profile: UserProfile;
  meals: MealEntry[];
  weights: WeightEntry[];
  waterMl: number;
  exercises: ExerciseEntry[];
  streak: number;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onOpenScan: (mode: ScanMode) => void;
  onOpenProgress: () => void;
  onOpenExerciseModal: () => void;
  onOpenFormCheck: () => void;
  onAddWater: (deltaMl: number) => void;
  onDeleteExercise: (id: string) => void;
  onEditMeal: (entry: MealEntry) => void;
  onDeleteMeal: (id: string) => void;
  onToggleFavoriteMeal: (id: string) => void;
  onQuickRelogFavorite: (entry: MealEntry) => void;
  onCopyYesterdaySlot: (slot: MealSlot) => void;
  onSelectSuggestion: (suggestion: MealSuggestion) => void;
}

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function HomeScreen({
  profile,
  meals,
  weights,
  waterMl,
  exercises,
  streak,
  selectedDateKey,
  onSelectDate,
  onOpenScan,
  onOpenProgress,
  onOpenExerciseModal,
  onOpenFormCheck,
  onAddWater,
  onDeleteExercise,
  onEditMeal,
  onDeleteMeal,
  onToggleFavoriteMeal,
  onQuickRelogFavorite,
  onCopyYesterdaySlot,
  onSelectSuggestion,
}: HomeScreenProps) {
  const { theme, content, ux } = useAppConfig();
  const todayKey = getTodayDateKey();
  const isViewingToday = selectedDateKey === todayKey;
  const yesterdayKey = useMemo(() => addDaysToKey(selectedDateKey, -1), [selectedDateKey]);
  const days = useMemo(() => getPast7DateKeys(), []);

  const dayMeals = useMemo(
    () => meals.filter((m) => m.dateKey === selectedDateKey),
    [meals, selectedDateKey]
  );

  const dayExercises = useMemo(
    () => exercises.filter((e) => e.dateKey === selectedDateKey),
    [exercises, selectedDateKey]
  );

  const burnedToday = useMemo(
    () => dayExercises.reduce((s, e) => s + e.caloriesBurned, 0),
    [dayExercises]
  );
  const exerciseBonus = Math.round(burnedToday * EXERCISE_EAT_BACK_RATIO);
  const effectiveTarget = profile.dailyCalorieTarget + exerciseBonus;

  const favoriteMeals = useMemo(() => {
    const seen = new Set<string>();
    return meals
      .filter((m) => {
        if (!m.isFavorite) return false;
        const key = m.dishTitle.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);
  }, [meals]);

  const totals = useMemo(() => {
    return dayMeals.reduce(
      (acc, m) => {
        acc.calories += m.totalCalories;
        acc.protein += m.totalProtein;
        acc.carbs += m.totalCarbs;
        acc.fat += m.totalFat;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [dayMeals]);

  const remaining = Math.round(effectiveTarget - totals.calories);
  const remainingProtein = Math.max(0, profile.proteinTargetG - totals.protein);

  const needsWeighInNudge = useMemo(() => {
    if (!isViewingToday) return false;
    const sevenDaysAgo = addDaysToKey(todayKey, -6);
    return !weights.some((w) => w.dateKey >= sevenDaysAgo && w.dateKey <= todayKey);
  }, [isViewingToday, weights, todayKey]);

  const suggestions = useMemo(() => {
    if (!isViewingToday || remaining <= 100) return [];
    return suggestNextMeals(remaining, remainingProtein, getDefaultMealSlotByHour());
  }, [isViewingToday, remaining, remainingProtein]);

  const encouragement =
    dayMeals.length === 0
      ? 'Bắt đầu ngày mới nhẹ nhàng — chụp ảnh, quét mã vạch hoặc nói nhanh nhé!'
      : remaining > 350
        ? `Còn khoảng ${remaining} kcal. Ưu tiên thêm đạm nạc & rau xanh để no lâu!`
        : remaining >= -100
          ? 'Rất tốt! Bạn đang đi đúng sát ngân sách giảm cân hôm nay.'
          : 'Hôm nay hơi vượt nhẹ — không sao cả, mai ăn cân bằng lại là ổn!';

  const confirmDelete = (entry: MealEntry) => {
    confirmAction({
      title: 'Xóa bữa ăn?',
      message: `Bạn muốn xóa "${entry.dishTitle}" (${entry.totalCalories} kcal)?`,
      confirmText: 'Xóa',
      destructive: true,
      onConfirm: () => onDeleteMeal(entry.id),
    });
  };

  const pad =
    theme.density === 'compact' ? 12 : theme.density === 'airy' ? 20 : 16;

  const renderSection = (id: HomeSectionId) => {
    switch (id) {
      case 'nudge':
        if (!needsWeighInNudge) return null;
        return (
          <TouchableOpacity
            key={id}
            style={[
              styles.nudgeBanner,
              {
                backgroundColor: theme.primarySoft,
                borderColor: theme.primaryBorder,
                borderRadius: theme.buttonRadius,
              },
            ]}
            onPress={onOpenProgress}
          >
            <Ionicons name="scale-outline" size={18} color={theme.primaryDark} />
            <Text style={[styles.nudgeText, { color: theme.primaryDark }]}>
              Chưa thấy cân nặng tuần này — chạm để cập nhật cho Adaptive TDEE!
            </Text>
            <Ionicons name="chevron-forward" size={16} color={theme.primaryDark} />
          </TouchableOpacity>
        );

      case 'dateStrip':
        return (
          <View key={id} style={styles.dateStrip}>
            {days.map((day) => {
              const active = day.dateKey === selectedDateKey;
              const hasLogs = meals.some((m) => m.dateKey === day.dateKey);
              return (
                <TouchableOpacity
                  key={day.dateKey}
                  style={[
                    styles.dayChip,
                    {
                      backgroundColor: active ? theme.primary : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                      borderRadius: theme.buttonRadius,
                    },
                  ]}
                  onPress={() => onSelectDate(day.dateKey)}
                >
                  <Text
                    style={[
                      styles.dayWeekday,
                      { color: active ? '#FFFFFF' : theme.textMuted },
                    ]}
                  >
                    {day.weekdayShort}
                  </Text>
                  <Text
                    style={[
                      styles.dayNumber,
                      { color: active ? '#FFFFFF' : theme.text },
                    ]}
                  >
                    {day.dayNumber}
                  </Text>
                  <View
                    style={[
                      styles.dayDot,
                      hasLogs && { backgroundColor: active ? '#FFFFFF' : theme.primary },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 'dashboard':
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
                padding: pad,
              },
            ]}
          >
            <Text style={[styles.tagline, { color: theme.textMuted }]}>
              {content.heroTagline}
            </Text>
            <View style={styles.dashboardTop}>
              <CalorieRing consumed={totals.calories} target={effectiveTarget} />

              <View style={styles.macrosCol}>
                <MacroBar
                  label="Đạm"
                  current={totals.protein}
                  target={profile.proteinTargetG}
                  color={theme.protein}
                  bgColor={theme.proteinSoft}
                  highlightWhenHigh
                />
                <MacroBar
                  label="Tinh bột"
                  current={totals.carbs}
                  target={profile.carbTargetG}
                  color={theme.carb}
                  bgColor={theme.carbSoft}
                />
                <MacroBar
                  label="Chất béo"
                  current={totals.fat}
                  target={profile.fatTargetG}
                  color={theme.fat}
                  bgColor={theme.fatSoft}
                />
              </View>
            </View>

            {exerciseBonus > 0 && (
              <Text style={[styles.budgetCaption, { color: theme.textSecondary }]}>
                Mục tiêu {profile.dailyCalorieTarget.toLocaleString('vi-VN')} + vận động +
                {exerciseBonus.toLocaleString('vi-VN')} ={' '}
                {effectiveTarget.toLocaleString('vi-VN')} kcal
              </Text>
            )}

            <View
              style={[
                styles.encourageBox,
                { backgroundColor: theme.primarySoft, borderRadius: theme.buttonRadius },
              ]}
            >
              <Ionicons name="sparkles-outline" size={16} color={theme.primaryDark} />
              <Text style={[styles.encourageText, { color: theme.primaryDark }]}>
                {encouragement}
              </Text>
            </View>
          </View>
        );

      case 'quickActions':
        return (
          <View key={id} style={styles.quickRow}>
            <TouchableOpacity
              style={[
                styles.quickCard,
                SHADOW.card,
                {
                  backgroundColor: theme.primary,
                  borderRadius: theme.cardRadius - 2,
                },
              ]}
              onPress={() => onOpenScan('photo')}
              activeOpacity={0.85}
            >
              <View style={styles.quickIconCircleWhite}>
                <Ionicons name="camera" size={19} color={theme.primaryDark} />
              </View>
              <Text style={styles.quickTitleWhite}>{content.buttons.quickPhotoTitle}</Text>
              <Text style={styles.quickSubWhite}>{content.buttons.quickPhotoSub}</Text>
            </TouchableOpacity>

            {ux.showBarcodeTab && (
              <TouchableOpacity
                style={[
                  styles.quickCard,
                  SHADOW.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderWidth: 1,
                    borderRadius: theme.cardRadius - 2,
                  },
                ]}
                onPress={() => onOpenScan('barcode')}
                activeOpacity={0.85}
              >
                <View
                  style={[styles.quickIconCircleTint, { backgroundColor: theme.primarySoft }]}
                >
                  <Ionicons name="barcode-outline" size={19} color={theme.primaryDark} />
                </View>
                <Text style={[styles.quickTitleDark, { color: theme.text }]}>
                  {content.buttons.quickBarcodeTitle}
                </Text>
                <Text style={[styles.quickSubDark, { color: theme.textMuted }]}>
                  {content.buttons.quickBarcodeSub}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.quickCard,
                SHADOW.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderWidth: 1,
                  borderRadius: theme.cardRadius - 2,
                },
              ]}
              onPress={() => onOpenScan('text')}
              activeOpacity={0.85}
            >
              <View
                style={[styles.quickIconCircleTint, { backgroundColor: theme.primarySoft }]}
              >
                <Ionicons name="mic" size={19} color={theme.primaryDark} />
              </View>
              <Text style={[styles.quickTitleDark, { color: theme.text }]}>
                {content.buttons.quickVoiceTitle}
              </Text>
              <Text style={[styles.quickSubDark, { color: theme.textMuted }]}>
                {content.buttons.quickVoiceSub}
              </Text>
            </TouchableOpacity>
          </View>
        );

      case 'suggestions':
        if (suggestions.length === 0) return null;
        return (
          <View key={id} style={styles.blockWrap}>
            <Text style={[styles.sectionKicker, { color: theme.text }]}>
              GỢI Ý BỮA TIẾP THEO (~{remaining} KCAL CÒN LẠI)
            </Text>
            {suggestions.map((sug) => (
              <TouchableOpacity
                key={sug.id}
                style={[
                  styles.suggestCard,
                  SHADOW.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: theme.cardRadius - 4,
                  },
                ]}
                onPress={() => onSelectSuggestion(sug)}
                activeOpacity={0.8}
              >
                <View style={styles.suggestInfo}>
                  <Text style={[styles.suggestTitle, { color: theme.text }]} numberOfLines={2}>
                    {sug.title}
                  </Text>
                  <Text style={[styles.suggestMeta, { color: theme.primaryDark }]}>
                    {sug.calories} kcal · {Math.round(sug.protein)}g đạm
                  </Text>
                </View>
                <View
                  style={[styles.suggestAddPill, { backgroundColor: theme.primarySoft }]}
                >
                  <Text style={[styles.suggestAddText, { color: theme.primaryDark }]}>
                    {content.buttons.suggestSelect}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        );

      case 'water':
        return (
          <WaterCard
            key={id}
            currentMl={waterMl}
            targetMl={waterTargetMl(profile.currentWeightKg)}
            onAdd={onAddWater}
          />
        );

      case 'exercise':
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
                padding: pad,
              },
            ]}
          >
            <View style={styles.exerciseHeader}>
              <View style={styles.slotTitleRow}>
                <Ionicons name="fitness-outline" size={18} color={theme.primaryDark} />
                <Text style={[styles.slotName, { color: theme.text }]}>Vận động hôm nay</Text>
              </View>
              <TouchableOpacity
                style={[styles.addExBtn, { backgroundColor: theme.primarySoft }]}
                onPress={onOpenExerciseModal}
              >
                <Ionicons name="add" size={15} color={theme.primaryDark} />
                <Text style={[styles.addExText, { color: theme.primaryDark }]}>
                  {content.buttons.addExercise}
                </Text>
              </TouchableOpacity>
            </View>

            {dayExercises.length === 0 ? (
              <Text style={[styles.emptyExText, { color: theme.textSecondary }]}>
                Chưa ghi hoạt động nào. Ghi bài tập để cộng 50% calo tiêu hao vào ngân sách.
              </Text>
            ) : (
              dayExercises.map((ex) => (
                <View
                  key={ex.id}
                  style={[styles.exRow, { borderTopColor: theme.divider }]}
                >
                  <View
                    style={[styles.checkCircle, { backgroundColor: theme.primary }]}
                  >
                    <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.exName, { color: theme.text }]}>{ex.name}</Text>
                    <Text style={[styles.exMeta, { color: theme.textSecondary }]}>
                      {ex.minutes} phút · đốt ~{ex.caloriesBurned} kcal (+
                      {Math.round(ex.caloriesBurned * EXERCISE_EAT_BACK_RATIO)} ngân sách)
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => onDeleteExercise(ex.id)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={17} color={theme.textMuted} />
                  </TouchableOpacity>
                </View>
              ))
            )}

            <TouchableOpacity
              style={[
                styles.formCheckBanner,
                {
                  backgroundColor: theme.heroBg,
                  borderColor: theme.border,
                  borderRadius: theme.buttonRadius,
                },
              ]}
              onPress={onOpenFormCheck}
            >
              <View style={[styles.formCheckIconBox, { backgroundColor: theme.primary }]}>
                <Ionicons name="body-outline" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.formCheckTitle, { color: theme.text }]}>
                  {content.formCheckTitle}
                </Text>
                <Text style={[styles.formCheckSub, { color: theme.textSecondary }]}>
                  {content.formCheckSubtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={theme.primaryDark} />
            </TouchableOpacity>
          </View>
        );

      case 'favorites':
        if (favoriteMeals.length === 0) return null;
        return (
          <View key={id} style={styles.blockWrap}>
            <Text style={[styles.sectionKicker, { color: theme.text }]}>
              BỮA ĂN QUEN THUỘC
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {favoriteMeals.map((fav) => (
                <TouchableOpacity
                  key={fav.id}
                  style={[
                    styles.favCard,
                    SHADOW.card,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderRadius: theme.cardRadius - 4,
                    },
                  ]}
                  onPress={() => onQuickRelogFavorite(fav)}
                >
                  <View style={styles.favHeader}>
                    <Ionicons name="star" size={14} color={theme.warning} />
                    <Text style={[styles.favKcal, { color: theme.textSecondary }]}>
                      {fav.totalCalories} kcal
                    </Text>
                  </View>
                  <Text style={[styles.favTitle, { color: theme.text }]} numberOfLines={2}>
                    {fav.dishTitle}
                  </Text>
                  <Text style={[styles.favAdd, { color: theme.primaryDark }]}>
                    + Thêm ngay
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        );

      case 'journal':
        return (
          <View key={id} style={styles.blockWrap}>
            <Text style={[styles.sectionKicker, { color: theme.text }]}>
              NHẬT KÝ ĂN UỐNG
            </Text>

            {SLOTS.map((slot) => {
              const slotMeals = dayMeals.filter((m) => m.slot === slot);
              const slotKcal = slotMeals.reduce((sum, m) => sum + m.totalCalories, 0);
              const yMeals = meals.filter(
                (m) => m.dateKey === yesterdayKey && m.slot === slot
              );
              const yKcal = yMeals.reduce((sum, m) => sum + m.totalCalories, 0);

              return (
                <View
                  key={slot}
                  style={[
                    styles.slotCard,
                    SHADOW.card,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderRadius: theme.cardRadius - 2,
                    },
                  ]}
                >
                  <View style={styles.slotHeader}>
                    <View style={styles.slotTitleRow}>
                      <Text style={styles.slotEmoji}>{MEAL_SLOT_LABELS[slot].emoji}</Text>
                      <Text style={[styles.slotName, { color: theme.text }]}>
                        {MEAL_SLOT_LABELS[slot].label}
                      </Text>
                    </View>
                    <Text style={[styles.slotKcal, { color: theme.primaryDark }]}>
                      {slotKcal > 0 ? `${Math.round(slotKcal)} kcal` : 'Chưa ghi'}
                    </Text>
                  </View>

                  {slotMeals.length === 0 ? (
                    <View style={styles.emptySlotActions}>
                      <TouchableOpacity
                        style={styles.emptySlotBtn}
                        onPress={() => onOpenScan('photo')}
                      >
                        <Ionicons name="add-circle-outline" size={16} color={theme.primary} />
                        <Text style={[styles.emptySlotText, { color: theme.textSecondary }]}>
                          Thêm {MEAL_SLOT_LABELS[slot].label.toLowerCase()}
                        </Text>
                      </TouchableOpacity>

                      {yMeals.length > 0 && (
                        <TouchableOpacity
                          style={[
                            styles.copyYesterdayBtn,
                            { backgroundColor: theme.primarySoft },
                          ]}
                          onPress={() => onCopyYesterdaySlot(slot)}
                        >
                          <Ionicons name="copy-outline" size={14} color={theme.primaryDark} />
                          <Text
                            style={[styles.copyYesterdayText, { color: theme.primaryDark }]}
                          >
                            Ăn giống hôm qua ({Math.round(yKcal)} kcal)
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : (
                    slotMeals.map((entry) => (
                      <TouchableOpacity
                        key={entry.id}
                        style={[styles.mealRow, { borderTopColor: theme.divider }]}
                        onPress={() => onEditMeal(entry)}
                        activeOpacity={0.75}
                      >
                        <View style={styles.mealInfo}>
                          <Text style={[styles.mealTitle, { color: theme.text }]} numberOfLines={1}>
                            {entry.dishTitle}
                          </Text>
                          <Text
                            style={[styles.mealMeta, { color: theme.textSecondary }]}
                            numberOfLines={1}
                          >
                            {entry.items.length} món · P {Math.round(entry.totalProtein)}g · C{' '}
                            {Math.round(entry.totalCarbs)}g · F {Math.round(entry.totalFat)}g
                          </Text>
                        </View>
                        <View style={styles.mealActions}>
                          <Text style={[styles.mealKcal, { color: theme.text }]}>
                            {entry.totalCalories} kcal
                          </Text>
                          <View style={styles.iconActions}>
                            <TouchableOpacity
                              onPress={() => onToggleFavoriteMeal(entry.id)}
                              hitSlop={8}
                            >
                              <Ionicons
                                name={entry.isFavorite ? 'star' : 'star-outline'}
                                size={18}
                                color={entry.isFavorite ? theme.warning : theme.textMuted}
                              />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => confirmDelete(entry)}
                              hitSlop={8}
                            >
                              <Ionicons name="trash-outline" size={17} color={theme.textMuted} />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              );
            })}
          </View>
        );

      case 'quote':
        if (!content.dailyQuote) return null;
        return (
          <View
            key={id}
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
        );

      default:
        return null;
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Warm minimalist Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text
            style={[
              styles.greeting,
              { color: theme.text, fontSize: Math.round(22 * theme.fontScale) },
            ]}
            numberOfLines={1}
          >
            {content.greetingPrefix}
            {profile.name ? `, ${profile.name}` : ' bạn'} 👋
          </Text>
          <Text style={[styles.subGreeting, { color: theme.textSecondary }]}>
            {profile.currentWeightKg} kg → {profile.targetWeightKg} kg · {content.appName}
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.streakBadge,
            { backgroundColor: theme.primarySoft, borderColor: theme.primaryBorder },
          ]}
          onPress={onOpenProgress}
        >
          <Text style={[styles.streakText, { color: theme.primaryDark }]}>
            🔥 {streak} ngày
          </Text>
        </TouchableOpacity>
      </View>

      {ux.homeSections.filter((s) => s.enabled).map((s) => renderSection(s.id))}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subGreeting: {
    fontSize: 12.5,
    marginTop: 2,
    fontWeight: '500',
  },
  streakBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '800',
  },
  nudgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  nudgeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  dateStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 14,
  },
  dayChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderWidth: 1,
  },
  dayWeekday: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  dayNumber: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 4,
    backgroundColor: 'transparent',
  },
  card: {
    borderWidth: 1,
    marginBottom: 12,
  },
  tagline: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  dashboardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  macrosCol: {
    flex: 1,
  },
  budgetCaption: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 10,
  },
  encourageBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 12,
  },
  encourageText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  quickCard: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  quickIconCircleWhite: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickIconCircleTint: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickTitleWhite: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  quickSubWhite: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 1,
  },
  quickTitleDark: {
    fontSize: 13,
    fontWeight: '800',
  },
  quickSubDark: {
    fontSize: 10,
    marginTop: 1,
  },
  blockWrap: {
    marginBottom: 12,
  },
  sectionKicker: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 9,
  },
  suggestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  suggestInfo: {
    flex: 1,
  },
  suggestTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  suggestMeta: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  suggestAddPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  suggestAddText: {
    fontSize: 12,
    fontWeight: '700',
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  addExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  addExText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyExText: {
    fontSize: 12,
    lineHeight: 17,
  },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: 1,
    gap: 10,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exName: {
    fontSize: 14,
    fontWeight: '700',
  },
  exMeta: {
    fontSize: 11.5,
    marginTop: 1,
  },
  formCheckBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    padding: 11,
    borderWidth: 1,
  },
  formCheckIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCheckTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  formCheckSub: {
    fontSize: 11,
    marginTop: 1,
    lineHeight: 15,
  },
  favCard: {
    width: 145,
    borderWidth: 1,
    padding: 12,
    marginRight: 10,
  },
  favHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  favKcal: {
    fontSize: 11,
    fontWeight: '700',
  },
  favTitle: {
    fontSize: 13,
    fontWeight: '700',
    minHeight: 36,
  },
  favAdd: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  slotCard: {
    borderWidth: 1,
    padding: 14,
    marginBottom: 9,
  },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  slotTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slotEmoji: {
    fontSize: 17,
  },
  slotName: {
    fontSize: 15,
    fontWeight: '700',
  },
  slotKcal: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptySlotActions: {
    gap: 6,
  },
  emptySlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
  },
  emptySlotText: {
    fontSize: 13,
    fontWeight: '500',
  },
  copyYesterdayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  copyYesterdayText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 10,
  },
  mealInfo: {
    flex: 1,
  },
  mealTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  mealMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  mealActions: {
    alignItems: 'flex-end',
    gap: 4,
  },
  mealKcal: {
    fontSize: 13,
    fontWeight: '800',
  },
  iconActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  quoteCard: {
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginTop: 2,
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
  },
  quoteAuthor: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 5,
  },
});
