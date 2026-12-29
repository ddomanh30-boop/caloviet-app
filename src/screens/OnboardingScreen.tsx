import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CustomBlocksRenderer } from '../components/CustomBlocksRenderer';
import { useAppConfig } from '../context/AppConfigContext';
import { COLORS, SHADOW } from '../theme/colors';
import { ActivityLevel, Gender, UserProfile, WeightLossPace } from '../types';
import {
  ACTIVITY_LABELS,
  PACE_LABELS,
  calculateUserPlan,
} from '../utils/nutrition';

interface OnboardingScreenProps {
  initialProfile?: UserProfile | null;
  onComplete: (profile: UserProfile) => void;
  onCancel?: () => void;
  onOpenAuth?: () => void;
}

const TOTAL_STEPS = 4;

export function OnboardingScreen({
  initialProfile,
  onComplete,
  onCancel,
  onOpenAuth,
}: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();
  const { theme, content } = useAppConfig();
  const [step, setStep] = useState(1);

  const [name, setName] = useState(initialProfile?.name ?? '');
  const [gender, setGender] = useState<Gender>(initialProfile?.gender ?? 'female');
  const [ageText, setAgeText] = useState(String(initialProfile?.age ?? 26));
  const [heightText, setHeightText] = useState(
    String(initialProfile?.heightCm ?? 162)
  );
  const [weightText, setWeightText] = useState(
    String(initialProfile?.currentWeightKg ?? 65)
  );
  const [targetWeightText, setTargetWeightText] = useState(
    String(initialProfile?.targetWeightKg ?? 56)
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    initialProfile?.activityLevel ?? 'sedentary'
  );
  const [pace, setPace] = useState<WeightLossPace>(
    initialProfile?.pace ?? 'standard'
  );

  const parseNum = (val: string, fallback: number) => {
    const num = parseFloat(val.replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? num : fallback;
  };

  const plan = useMemo(
    () =>
      calculateUserPlan({
        name,
        gender,
        age: parseNum(ageText, 26),
        heightCm: parseNum(heightText, 162),
        currentWeightKg: parseNum(weightText, 65),
        targetWeightKg: parseNum(targetWeightText, 56),
        activityLevel,
        pace,
      }),
    [name, gender, ageText, heightText, weightText, targetWeightText, activityLevel, pace]
  );

  const progressPct = (step / TOTAL_STEPS) * 100;

  const handleNext = () => {
    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
    } else {
      onComplete(plan);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((s) => s - 1);
    } else if (onCancel) {
      onCancel();
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top, backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        {step > 1 || onCancel ? (
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={10}>
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backBtn} />
        )}

        <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPct}%`, backgroundColor: theme.primary },
            ]}
          />
        </View>

        <Text style={[styles.stepIndicator, { color: theme.textSecondary }]}>
          {step}/{TOTAL_STEPS}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <CustomBlocksRenderer screen="onboarding" position="top" />
        {step === 1 && (
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <View style={[styles.brandBadge, { backgroundColor: theme.primarySoft, marginBottom: 0 }]}>
                <Text style={[styles.brandBadgeText, { color: theme.primaryDark }]}>
                  🌿 {content.appName}
                </Text>
              </View>
              {onOpenAuth && (
                <TouchableOpacity
                  onPress={onOpenAuth}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: theme.surface,
                    borderWidth: 1,
                    borderColor: theme.border,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.primaryDark }}>
                    Đăng nhập
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{content.onboardingTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {content.onboardingSubtitle}
            </Text>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Tên gọi của bạn (tùy chọn)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
              ]}
              value={name}
              onChangeText={setName}
              placeholder="VD: Minh, Lan, An..."
              placeholderTextColor={theme.textMuted}
            />

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Giới tính sinh học</Text>
            <View style={styles.genderRow}>
              <TouchableOpacity
                style={[
                  styles.genderCard,
                  {
                    backgroundColor: gender === 'female' ? theme.primarySoft : theme.surface,
                    borderColor: gender === 'female' ? theme.primary : theme.border,
                  },
                ]}
                onPress={() => setGender('female')}
              >
                <Text style={styles.genderEmoji}>👩</Text>
                <Text
                  style={[
                    styles.genderText,
                    { color: gender === 'female' ? theme.primaryDark : theme.textSecondary },
                  ]}
                >
                  Nữ
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.genderCard,
                  {
                    backgroundColor: gender === 'male' ? theme.primarySoft : theme.surface,
                    borderColor: gender === 'male' ? theme.primary : theme.border,
                  },
                ]}
                onPress={() => setGender('male')}
              >
                <Text style={styles.genderEmoji}>👨</Text>
                <Text
                  style={[
                    styles.genderText,
                    { color: gender === 'male' ? theme.primaryDark : theme.textSecondary },
                  ]}
                >
                  Nam
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Tuổi của bạn</Text>
            <View style={styles.inputUnitRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.inputFlex,
                  { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                ]}
                value={ageText}
                onChangeText={setAgeText}
                keyboardType="numeric"
                placeholder="26"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={[styles.unitTag, { color: theme.textSecondary }]}>tuổi</Text>
            </View>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Chỉ số cơ thể &amp; mục tiêu</Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Thông tin này chỉ lưu ngay trên điện thoại của bạn để tính BMR/TDEE.
            </Text>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Chiều cao</Text>
            <View style={styles.inputUnitRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.inputFlex,
                  { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                ]}
                value={heightText}
                onChangeText={setHeightText}
                keyboardType="numeric"
                placeholder="165"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={[styles.unitTag, { color: theme.textSecondary }]}>cm</Text>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Cân nặng hiện tại</Text>
            <View style={styles.inputUnitRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.inputFlex,
                  { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                ]}
                value={weightText}
                onChangeText={setWeightText}
                keyboardType="decimal-pad"
                placeholder="65"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={[styles.unitTag, { color: theme.textSecondary }]}>kg</Text>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Cân nặng mục tiêu</Text>
            <View style={styles.inputUnitRow}>
              <TextInput
                style={[
                  styles.input,
                  styles.inputFlex,
                  { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                ]}
                value={targetWeightText}
                onChangeText={setTargetWeightText}
                keyboardType="decimal-pad"
                placeholder="56"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={[styles.unitTag, { color: theme.textSecondary }]}>kg</Text>
            </View>

            {plan.currentWeightKg > plan.targetWeightKg ? (
              <View style={[styles.infoNote, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name="trending-down" size={18} color={theme.primaryDark} />
                <Text style={[styles.infoNoteText, { color: theme.text }]}>
                  Mục tiêu giảm{' '}
                  <Text style={styles.boldText}>
                    {(plan.currentWeightKg - plan.targetWeightKg).toFixed(1)} kg
                  </Text>{' '}
                  — hoàn toàn khả thi nếu duy trì thâm hụt đều đặn.
                </Text>
              </View>
            ) : (
              <View style={[styles.infoNote, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name="checkmark-circle" size={18} color={theme.primaryDark} />
                <Text style={[styles.infoNoteText, { color: theme.text }]}>
                  Kế hoạch sẽ đặt ở mức <Text style={styles.boldText}>duy trì cân nặng</Text>.
                </Text>
              </View>
            )}
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Nhịp sinh hoạt &amp; tốc độ</Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Đừng chọn quá khắc nghiệt — kế hoạch dễ theo mới là kế hoạch giúp giảm cân thật.
            </Text>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Mức độ vận động hàng tuần</Text>
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => {
              const active = activityLevel === level;
              return (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.optionCard,
                    {
                      backgroundColor: active ? theme.primarySoft : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                    },
                  ]}
                  onPress={() => setActivityLevel(level)}
                >
                  <View style={styles.optionTextWrap}>
                    <Text
                      style={[
                        styles.optionTitle,
                        { color: active ? theme.primaryDark : theme.text },
                      ]}
                    >
                      {ACTIVITY_LABELS[level].title}
                    </Text>
                    <Text style={[styles.optionSubtitle, { color: theme.textSecondary }]}>
                      {ACTIVITY_LABELS[level].subtitle}
                    </Text>
                  </View>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={active ? theme.primary : theme.textMuted}
                  />
                </TouchableOpacity>
              );
            })}

            <Text style={[styles.fieldLabel, { marginTop: 18, color: theme.text }]}>
              Tốc độ giảm cân mong muốn
            </Text>
            {(Object.keys(PACE_LABELS) as WeightLossPace[]).map((p) => {
              const active = pace === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.optionCard,
                    {
                      backgroundColor: active ? theme.primarySoft : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                    },
                  ]}
                  onPress={() => setPace(p)}
                >
                  <View style={styles.optionTextWrap}>
                    <Text
                      style={[
                        styles.optionTitle,
                        { color: active ? theme.primaryDark : theme.text },
                      ]}
                    >
                      {PACE_LABELS[p].title}{' '}
                      <Text style={styles.rateTag}>({PACE_LABELS[p].rateText})</Text>
                    </Text>
                    <Text style={[styles.optionSubtitle, { color: theme.textSecondary }]}>
                      {PACE_LABELS[p].subtitle}
                    </Text>
                  </View>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={active ? theme.primary : theme.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === 4 && (
          <View>
            <Text style={[styles.title, { color: theme.text }]}>
              {plan.name ? `Kế hoạch của ${plan.name}` : 'Kế hoạch của bạn đã sẵn sàng!'}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Áp dụng công thức Mifflin-St Jeor và ưu tiên đủ Đạm để giữ cơ, hạn chế đói.
            </Text>

            <View
              style={[
                styles.resultHeroCard,
                SHADOW.floating,
                { backgroundColor: theme.primary, borderRadius: theme.cardRadius },
              ]}
            >
              <Text style={styles.resultHeroLabel}>Mục tiêu mỗi ngày</Text>
              <Text style={styles.resultHeroValue}>
                {plan.dailyCalorieTarget.toLocaleString('vi-VN')}
                <Text style={styles.resultHeroUnit}> kcal</Text>
              </Text>
              {plan.estimatedWeeks > 0 ? (
                <View style={styles.etaPill}>
                  <Ionicons name="calendar-outline" size={14} color="#FFFFFF" />
                  <Text style={styles.etaPillText}>
                    Dự kiến đạt {plan.targetWeightKg} kg sau ~{plan.estimatedWeeks} tuần
                  </Text>
                </View>
              ) : (
                <View style={styles.etaPill}>
                  <Text style={styles.etaPillText}>Chế độ giữ cân khỏe mạnh</Text>
                </View>
              )}
            </View>

            <View
              style={[
                styles.statsCard,
                SHADOW.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View style={styles.statRow}>
                <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                  BMR (trao đổi chất cơ bản)
                </Text>
                <Text style={[styles.statValue, { color: theme.text }]}>
                  {plan.bmr.toLocaleString('vi-VN')} kcal
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.divider }]} />
              <View style={styles.statRow}>
                <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                  TDEE (tiêu hao mỗi ngày)
                </Text>
                <Text style={[styles.statValue, { color: theme.text }]}>
                  {plan.tdee.toLocaleString('vi-VN')} kcal
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.divider }]} />
              <View style={styles.statRow}>
                <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
                  Mức thâm hụt thực tế
                </Text>
                <Text style={[styles.statValue, { color: theme.primaryDark }]}>
                  -{Math.max(0, plan.tdee - plan.dailyCalorieTarget)} kcal/ngày
                </Text>
              </View>
            </View>

            <Text style={[styles.fieldLabel, { marginTop: 14, color: theme.text }]}>
              Phân bổ Macro gợi ý
            </Text>
            <View style={styles.macroGrid}>
              <View style={[styles.macroBox, { backgroundColor: theme.proteinSoft }]}>
                <Text style={[styles.macroBoxVal, { color: theme.protein }]}>
                  {plan.proteinTargetG}g
                </Text>
                <Text style={[styles.macroBoxLabel, { color: theme.textSecondary }]}>
                  Đạm (Protein)
                </Text>
              </View>
              <View style={[styles.macroBox, { backgroundColor: theme.carbSoft }]}>
                <Text style={[styles.macroBoxVal, { color: theme.carb }]}>
                  {plan.carbTargetG}g
                </Text>
                <Text style={[styles.macroBoxLabel, { color: theme.textSecondary }]}>
                  Tinh bột
                </Text>
              </View>
              <View style={[styles.macroBox, { backgroundColor: theme.fatSoft }]}>
                <Text style={[styles.macroBoxVal, { color: theme.fat }]}>
                  {plan.fatTargetG}g
                </Text>
                <Text style={[styles.macroBoxLabel, { color: theme.textSecondary }]}>
                  Chất béo
                </Text>
              </View>
            </View>

            <View style={[styles.mindsetCard, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="heart-outline" size={18} color={theme.primaryDark} />
              <Text style={[styles.mindsetText, { color: theme.text }]}>
                Mẹo thành công: Không cần chính xác tuyệt đối 100% từng bữa. Chỉ cần ghi chép đều để giữ xu hướng trung bình tuần!
              </Text>
            </View>
          </View>
        )}
        <CustomBlocksRenderer screen="onboarding" position="bottom" />
      </ScrollView>

      {/* Bottom CTA */}
      <View
        style={[
          styles.footer,
          {
            paddingBottom: Math.max(16, insets.bottom + 8),
            backgroundColor: theme.background,
            borderTopColor: theme.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.primaryBtn,
            { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
          ]}
          onPress={handleNext}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryBtnText}>
            {step === TOTAL_STEPS
              ? content.buttons.onboardingStart
              : content.buttons.onboardingNext}
          </Text>
          <Ionicons
            name={step === TOTAL_STEPS ? 'checkmark' : 'arrow-forward'}
            size={20}
            color="#FFFFFF"
          />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  stepIndicator: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    minWidth: 30,
    textAlign: 'right',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  brandBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
  },
  brandBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.text,
    lineHeight: 32,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginBottom: 22,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  inputUnitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inputFlex: {
    flex: 1,
  },
  unitTag: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
    minWidth: 38,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 12,
  },
  genderCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 6,
  },
  genderCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  genderEmoji: {
    fontSize: 28,
  },
  genderText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  genderTextActive: {
    color: COLORS.primaryDark,
  },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
  },
  infoNoteText: {
    flex: 1,
    fontSize: 13,
    color: '#065F46',
    lineHeight: 19,
  },
  boldText: {
    fontWeight: '800',
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 9,
    gap: 12,
  },
  optionCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  optionTitleActive: {
    color: COLORS.primaryDark,
  },
  rateTag: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  optionSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  resultHeroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    marginBottom: 16,
  },
  resultHeroLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D1FAE5',
  },
  resultHeroValue: {
    fontSize: 42,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  resultHeroUnit: {
    fontSize: 18,
    fontWeight: '700',
  },
  etaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 4,
  },
  etaPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  statLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '800',
  },
  statDivider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 4,
  },
  macroGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  macroBox: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  macroBoxVal: {
    fontSize: 20,
    fontWeight: '800',
  },
  macroBoxLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  mindsetCard: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mindsetText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
