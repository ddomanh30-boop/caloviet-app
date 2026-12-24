import {
  ActivityLevel,
  AnalyzedDishItem,
  ComputedMacros,
  Gender,
  MealSlot,
  OilLevel,
  UserProfile,
  VietnameseFoodItem,
  WeightLossPace,
} from '../types';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, { title: string; subtitle: string }> = {
  sedentary: {
    title: 'Ít vận động',
    subtitle: 'Làm văn phòng, ngồi nhiều, ít tập thể dục',
  },
  light: {
    title: 'Vận động nhẹ',
    subtitle: 'Đi bộ / tập nhẹ 1–3 buổi mỗi tuần',
  },
  moderate: {
    title: 'Vận động vừa',
    subtitle: 'Tập gym / chạy bộ 3–5 buổi mỗi tuần',
  },
  active: {
    title: 'Rất năng động',
    subtitle: 'Tập nặng 6–7 buổi/tuần hoặc lao động thể chất',
  },
};

export const PACE_DEFICITS: Record<WeightLossPace, number> = {
  gentle: 300,
  standard: 500,
  fast: 650,
};

export const PACE_LABELS: Record<
  WeightLossPace,
  { title: string; subtitle: string; rateText: string }
> = {
  gentle: {
    title: 'Giảm nhẹ bền vững',
    subtitle: 'Dễ theo, ít đói, giữ cơ tối đa',
    rateText: '~0.25–0.3 kg/tuần',
  },
  standard: {
    title: 'Tiêu chuẩn (khuyên dùng)',
    subtitle: 'Cân bằng giữa tốc độ & thoải mái',
    rateText: '~0.45–0.5 kg/tuần',
  },
  fast: {
    title: 'Giảm nhanh',
    subtitle: 'Thâm hụt sâu hơn, cần kỷ luật đạm & ngủ đủ',
    rateText: '~0.6 kg/tuần',
  },
};

export const MEAL_SLOT_LABELS: Record<MealSlot, { label: string; emoji: string }> = {
  breakfast: { label: 'Bữa sáng', emoji: '🌅' },
  lunch: { label: 'Bữa trưa', emoji: '☀️' },
  dinner: { label: 'Bữa tối', emoji: '🌙' },
  snack: { label: 'Ăn vặt', emoji: '🍎' },
};

export const OIL_LEVEL_LABELS: Record<OilLevel, { label: string; deltaText: string }> = {
  low: { label: 'Ít dầu', deltaText: '-60 kcal' },
  normal: { label: 'Vừa', deltaText: 'Chuẩn' },
  high: { label: 'Nhiều dầu', deltaText: '+120 kcal' },
};

export interface PlanInput {
  name: string;
  gender: Gender;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  pace: WeightLossPace;
}

export const EXERCISE_EAT_BACK_RATIO = 0.5;

export function getSafetyFloor(gender: Gender): number {
  return gender === 'male' ? 1500 : 1200;
}

export function computeMacroTargets(
  dailyCalorieTarget: number,
  currentWeightKg: number,
  targetWeightKg: number
): { proteinTargetG: number; carbTargetG: number; fatTargetG: number } {
  const proteinBaseWeight = Math.max(targetWeightKg, currentWeightKg * 0.85);
  const rawProteinG = Math.round(proteinBaseWeight * 1.7);
  const maxProteinG = Math.round((dailyCalorieTarget * 0.4) / 4);
  const proteinTargetG = Math.min(Math.max(60, rawProteinG), maxProteinG);

  const fatTargetG = Math.round((dailyCalorieTarget * 0.25) / 9);
  const remainingCalories = Math.max(
    0,
    dailyCalorieTarget - proteinTargetG * 4 - fatTargetG * 9
  );
  const carbTargetG = Math.round(remainingCalories / 4);

  return { proteinTargetG, carbTargetG, fatTargetG };
}

export function exerciseCalories(
  met: number,
  weightKg: number,
  minutes: number
): number {
  return Math.max(0, Math.round((met * weightKg * minutes) / 60));
}

export function waterTargetMl(weightKg: number): number {
  const raw = Math.round((weightKg * 35) / 250) * 250;
  return Math.min(3500, Math.max(1500, raw));
}

export function applyCalorieTarget(
  profile: UserProfile,
  newTarget: number
): UserProfile {
  const floor = getSafetyFloor(profile.gender);
  const clamped = Math.round(Math.max(floor, newTarget) / 10) * 10;
  const macros = computeMacroTargets(
    clamped,
    profile.currentWeightKg,
    profile.targetWeightKg
  );
  const isLosing = profile.targetWeightKg < profile.currentWeightKg;
  const actualDeficit = Math.max(0, profile.tdee - clamped);
  let estimatedWeeks = 0;
  if (isLosing && actualDeficit > 0) {
    const kgToLose = profile.currentWeightKg - profile.targetWeightKg;
    estimatedWeeks = Math.max(1, Math.ceil((kgToLose * 7700) / (actualDeficit * 7)));
  }

  return {
    ...profile,
    dailyCalorieTarget: clamped,
    proteinTargetG: macros.proteinTargetG,
    carbTargetG: macros.carbTargetG,
    fatTargetG: macros.fatTargetG,
    estimatedWeeks,
  };
}

export function calculateUserPlan(input: PlanInput): UserProfile {
  const safeAge = Math.min(90, Math.max(15, Math.round(input.age)));
  const safeHeight = Math.min(220, Math.max(130, Math.round(input.heightCm)));
  const safeWeight = Math.min(200, Math.max(35, Number(input.currentWeightKg.toFixed(1))));
  const safeTarget = Math.min(200, Math.max(35, Number(input.targetWeightKg.toFixed(1))));

  const bmrRaw =
    10 * safeWeight +
    6.25 * safeHeight -
    5 * safeAge +
    (input.gender === 'male' ? 5 : -161);
  const bmr = Math.round(bmrRaw);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[input.activityLevel]);

  const isLosing = safeTarget < safeWeight;
  const desiredDeficit = isLosing ? PACE_DEFICITS[input.pace] : 0;
  const safetyFloor = getSafetyFloor(input.gender);

  let dailyCalorieTarget = tdee - desiredDeficit;
  if (isLosing && dailyCalorieTarget < safetyFloor) {
    dailyCalorieTarget = safetyFloor;
  }
  dailyCalorieTarget = Math.round(dailyCalorieTarget / 10) * 10;

  const actualDeficit = Math.max(0, tdee - dailyCalorieTarget);
  const { proteinTargetG, carbTargetG, fatTargetG } = computeMacroTargets(
    dailyCalorieTarget,
    safeWeight,
    safeTarget
  );

  let estimatedWeeks = 0;
  if (isLosing && actualDeficit > 0) {
    const kgToLose = safeWeight - safeTarget;
    estimatedWeeks = Math.max(1, Math.ceil((kgToLose * 7700) / (actualDeficit * 7)));
  }

  return {
    name: input.name.trim(),
    gender: input.gender,
    age: safeAge,
    heightCm: safeHeight,
    currentWeightKg: safeWeight,
    targetWeightKg: safeTarget,
    activityLevel: input.activityLevel,
    pace: input.pace,
    dailyCalorieTarget,
    proteinTargetG,
    carbTargetG,
    fatTargetG,
    bmr,
    tdee,
    estimatedWeeks,
    onboardingDone: true,
  };
}

export function computeItemMacros(item: AnalyzedDishItem): ComputedMacros {
  const m = Math.max(0.1, item.portionMultiplier);
  let calories = item.baseCalories * m;
  let fat = item.baseFat * m;
  const protein = item.baseProtein * m;
  const carbs = item.baseCarbs * m;
  const grams = item.baseGrams * m;

  if (item.oilSensitive) {
    if (item.oilLevel === 'low') {
      calories = Math.max(0, calories - 60);
      fat = Math.max(0, fat - 6.7);
    } else if (item.oilLevel === 'high') {
      calories += 120;
      fat += 13.3;
    }
  }

  return {
    grams: Math.round(grams),
    calories: Math.round(calories),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
  };
}

export function computeMealTotals(items: AnalyzedDishItem[]): ComputedMacros {
  const totals = items.reduce(
    (acc, item) => {
      const m = computeItemMacros(item);
      acc.grams += m.grams;
      acc.calories += m.calories;
      acc.protein += m.protein;
      acc.carbs += m.carbs;
      acc.fat += m.fat;
      return acc;
    },
    { grams: 0, calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  return {
    grams: Math.round(totals.grams),
    calories: Math.round(totals.calories),
    protein: Math.round(totals.protein * 10) / 10,
    carbs: Math.round(totals.carbs * 10) / 10,
    fat: Math.round(totals.fat * 10) / 10,
  };
}

export function foodToAnalyzedItem(
  food: VietnameseFoodItem,
  portionMultiplier = 1,
  oilLevel: OilLevel = 'normal'
): AnalyzedDishItem {
  return {
    id: `${food.id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: food.name,
    baseGrams: food.defaultGrams,
    baseCalories: food.calories,
    baseProtein: food.protein,
    baseCarbs: food.carbs,
    baseFat: food.fat,
    portionMultiplier,
    oilLevel,
    oilSensitive: food.oilSensitive,
    cookingMethod: food.unitLabel,
    source: 'database',
  };
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateKey(): string {
  return formatDateKey(new Date());
}

export function addDaysToKey(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map((v) => parseInt(v, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

export interface DayChipInfo {
  dateKey: string;
  weekdayShort: string;
  dayNumber: string;
  isToday: boolean;
}

const WEEKDAY_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function getPast7DateKeys(): DayChipInfo[] {
  const today = new Date();
  const list: DayChipInfo[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    list.push({
      dateKey: formatDateKey(d),
      weekdayShort: i === 0 ? 'Nay' : WEEKDAY_VN[d.getDay()],
      dayNumber: String(d.getDate()),
      isToday: i === 0,
    });
  }
  return list;
}

export function getDefaultMealSlotByHour(): MealSlot {
  const h = new Date().getHours();
  if (h >= 5 && h < 10) return 'breakfast';
  if (h >= 10 && h < 14) return 'lunch';
  if (h >= 17 && h < 21) return 'dinner';
  return 'snack';
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}
