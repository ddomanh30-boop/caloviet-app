import { MealEntry, UserProfile, WeightEntry } from '../types';
import { PACE_DEFICITS, addDaysToKey, getSafetyFloor } from './nutrition';

function parseDateKeyMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map((v) => parseInt(v, 10));
  return new Date(y, (m || 1) - 1, d || 1).getTime();
}

function diffDays(fromKey: string, toKey: string): number {
  return Math.round((parseDateKeyMs(toKey) - parseDateKeyMs(fromKey)) / 86400000);
}

/**
 * Số ngày liên tiếp có >= 1 bữa ăn, kết thúc ở hôm nay (hoặc hôm qua nếu hôm nay chưa ghi).
 */
export function computeStreak(meals: MealEntry[], todayKey: string): number {
  const loggedDates = new Set(meals.map((m) => m.dateKey));
  if (loggedDates.size === 0) return 0;

  let cursor = loggedDates.has(todayKey) ? todayKey : addDaysToKey(todayKey, -1);
  if (!loggedDates.has(cursor)) return 0;

  let streak = 0;
  while (loggedDates.has(cursor)) {
    streak += 1;
    cursor = addDaysToKey(cursor, -1);
  }
  return streak;
}

export function getDailyCalories(
  meals: MealEntry[],
  dateKeys: string[]
): Array<{ dateKey: string; calories: number; protein: number }> {
  const map = new Map<string, { calories: number; protein: number }>();
  for (const m of meals) {
    const prev = map.get(m.dateKey) ?? { calories: 0, protein: 0 };
    prev.calories += m.totalCalories;
    prev.protein += m.totalProtein;
    map.set(m.dateKey, prev);
  }

  return dateKeys.map((dateKey) => {
    const found = map.get(dateKey) ?? { calories: 0, protein: 0 };
    return {
      dateKey,
      calories: Math.round(found.calories),
      protein: Math.round(found.protein),
    };
  });
}

export interface TrendPoint {
  dateKey: string;
  weightKg: number;
  trendKg: number;
}

/**
 * Đường xu hướng cân nặng = trung bình các lần cân trong 7 ngày gần nhất (tính cả ngày đó).
 */
export function computeTrendSeries(weights: WeightEntry[]): TrendPoint[] {
  const sorted = [...weights].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return sorted.map((entry, idx) => {
    const startKey = addDaysToKey(entry.dateKey, -6);
    let sum = 0;
    let count = 0;
    for (let j = idx; j >= 0; j--) {
      if (sorted[j].dateKey < startKey) break;
      sum += sorted[j].weightKg;
      count += 1;
    }
    return {
      dateKey: entry.dateKey,
      weightKg: entry.weightKg,
      trendKg: Math.round((sum / Math.max(1, count)) * 100) / 100,
    };
  });
}

export interface AdaptiveTdeeResult {
  ready: boolean;
  loggedDays: number;
  weightCount: number;
  spanDays: number;
  estimatedTdee?: number;
  suggestedTarget?: number;
  shouldSuggest?: boolean;
  avgIntake?: number;
  weeklyRateKg?: number;
  message: string;
}

export function computeAdaptiveTdee(
  meals: MealEntry[],
  weights: WeightEntry[],
  profile: UserProfile,
  todayKey: string
): AdaptiveTdeeResult {
  const startKey = addDaysToKey(todayKey, -20); // 21 ngày gần nhất

  const intakeByDay = new Map<string, number>();
  for (const m of meals) {
    if (m.dateKey >= startKey && m.dateKey <= todayKey) {
      intakeByDay.set(m.dateKey, (intakeByDay.get(m.dateKey) ?? 0) + m.totalCalories);
    }
  }
  const loggedDays = intakeByDay.size;

  const recentWeights = weights
    .filter((w) => w.dateKey >= startKey && w.dateKey <= todayKey)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const weightCount = recentWeights.length;
  const spanDays =
    weightCount >= 2
      ? diffDays(recentWeights[0].dateKey, recentWeights[weightCount - 1].dateKey)
      : 0;

  if (loggedDays < 7 || weightCount < 2 || spanDays < 10) {
    return {
      ready: false,
      loggedDays,
      weightCount,
      spanDays,
      message: `Cần tối thiểu 7 ngày ghi ăn và 2 lần cân cách nhau ≥ 10 ngày (hiện có ${loggedDays}/7 ngày ghi ăn · ${weightCount} lần cân, cách nhau ${spanDays} ngày).`,
    };
  }

  let totalIntake = 0;
  intakeByDay.forEach((kcal) => {
    totalIntake += kcal;
  });
  const avgIntake = totalIntake / loggedDays;

  // Hồi quy tuyến tính cân nặng theo ngày để giảm nhiễu tích nước
  const originKey = recentWeights[0].dateKey;
  const xs = recentWeights.map((w) => diffDays(originKey, w.dateKey));
  const ys = recentWeights.map((w) => w.weightKg);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;

  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) * (xs[i] - meanX);
  }
  const slopeKgPerDay = den > 0 ? num / den : 0;

  const rawTdee = avgIntake - slopeKgPerDay * 7700;
  const minTdee = profile.bmr * 1.1;
  const maxTdee = profile.bmr * 2.0;
  const estimatedTdee = Math.round(Math.min(maxTdee, Math.max(minTdee, rawTdee)));

  const isLosing = profile.targetWeightKg < profile.currentWeightKg;
  const floor = getSafetyFloor(profile.gender);
  const rawSuggested = isLosing
    ? Math.max(floor, estimatedTdee - PACE_DEFICITS[profile.pace])
    : estimatedTdee;
  const suggestedTarget = Math.round(rawSuggested / 10) * 10;
  const shouldSuggest = Math.abs(suggestedTarget - profile.dailyCalorieTarget) >= 50;
  const weeklyRateKg = Math.round(slopeKgPerDay * 7 * 100) / 100;

  const message = shouldSuggest
    ? `Dựa trên ${loggedDays} ngày ăn uống và xu hướng cân nặng, TDEE thực tế ước tính là ${estimatedTdee.toLocaleString('vi-VN')} kcal/ngày. Bạn có thể điều chỉnh mục tiêu sang ${suggestedTarget.toLocaleString('vi-VN')} kcal/ngày.`
    : `Mục tiêu hiện tại (${profile.dailyCalorieTarget.toLocaleString('vi-VN')} kcal/ngày) đang khớp tốt với TDEE thực tế (~${estimatedTdee.toLocaleString('vi-VN')} kcal/ngày). Cứ giữ vững nhịp này nhé!`;

  return {
    ready: true,
    loggedDays,
    weightCount,
    spanDays,
    estimatedTdee,
    suggestedTarget,
    shouldSuggest,
    avgIntake: Math.round(avgIntake),
    weeklyRateKg,
    message,
  };
}

export interface WeeklyInsights {
  loggedDays: number;
  avgCalories: number;
  proteinHitDays: number;
  weightChange7d: number | null;
  bullets: string[];
}

export function buildWeeklyInsights(
  meals: MealEntry[],
  weights: WeightEntry[],
  profile: UserProfile,
  todayKey: string
): WeeklyInsights {
  const weekKeys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    weekKeys.push(addDaysToKey(todayKey, -i));
  }

  const daily = getDailyCalories(meals, weekKeys);
  const activeDays = daily.filter((d) => d.calories > 0);
  const loggedDays = activeDays.length;
  const avgCalories =
    loggedDays > 0
      ? Math.round(activeDays.reduce((s, d) => s + d.calories, 0) / loggedDays)
      : 0;
  const proteinHitDays = activeDays.filter(
    (d) => d.protein >= profile.proteinTargetG * 0.85
  ).length;

  const sortedWeights = [...weights].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  let weightChange7d: number | null = null;
  if (sortedWeights.length >= 2) {
    const startKey = addDaysToKey(todayKey, -10);
    const recent = sortedWeights.filter((w) => w.dateKey >= startKey && w.dateKey <= todayKey);
    if (recent.length >= 2) {
      weightChange7d =
        Math.round((recent[recent.length - 1].weightKg - recent[0].weightKg) * 100) / 100;
    }
  }

  const bullets: string[] = [];
  if (loggedDays === 0) {
    bullets.push('Chưa có bữa ăn nào trong 7 ngày qua. Hãy bắt đầu ghi từ bữa tiếp theo nhé!');
    return { loggedDays, avgCalories, proteinHitDays, weightChange7d, bullets };
  }

  bullets.push(
    `Bạn đã ghi chép ${loggedDays}/7 ngày tuần qua với trung bình ${avgCalories.toLocaleString('vi-VN')} kcal/ngày.`
  );

  const delta = avgCalories - profile.dailyCalorieTarget;
  if (delta <= 80 && delta >= -250) {
    bullets.push('Nhịp calo trung bình đang rất sát mục tiêu — tuyệt vời cho việc giảm mỡ bền vững.');
  } else if (delta > 80) {
    bullets.push(
      `Trung bình cao hơn mục tiêu khoảng ${Math.round(delta)} kcal/ngày. Thử giảm nhẹ đồ uống có đường hoặc dầu xào là cân lại ngay.`
    );
  } else {
    bullets.push(
      `Trung bình thấp hơn mục tiêu khoảng ${Math.abs(Math.round(delta))} kcal/ngày — nhớ ăn đủ để tránh mệt và mất cơ nhé.`
    );
  }

  if (proteinHitDays >= Math.ceil(loggedDays * 0.6)) {
    bullets.push(
      `Rất tốt! Bạn đạt ≥85% mục tiêu đạm trong ${proteinHitDays}/${loggedDays} ngày đã ghi.`
    );
  } else {
    bullets.push(
      `Đạm đạt mục tiêu ${proteinHitDays}/${loggedDays} ngày. Gợi ý thêm ức gà, trứng luộc, đậu hũ hoặc sữa chua không đường.`
    );
  }

  if (weightChange7d !== null) {
    if (weightChange7d < -0.05) {
      bullets.push(`Cân nặng gần đây giảm ${Math.abs(weightChange7d).toFixed(2)} kg. Tiếp tục giữ nhịp ổn định!`);
    } else if (weightChange7d > 0.2) {
      bullets.push(
        `Cân nặng nhích nhẹ +${weightChange7d.toFixed(2)} kg — hoàn toàn có thể do tích nước hoặc muối, đừng vội lo lắng.`
      );
    } else {
      bullets.push('Cân nặng đang khá ổn định — tiếp tục theo dõi thêm 1–2 tuần để Adaptive TDEE chuẩn hơn.');
    }
  }

  return { loggedDays, avgCalories, proteinHitDays, weightChange7d, bullets };
}
