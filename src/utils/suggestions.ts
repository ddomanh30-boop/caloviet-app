import { VIETNAMESE_FOODS } from '../data/vietnameseFoods';
import { MealSlot, VietnameseFoodItem } from '../types';

export interface MealSuggestion {
  id: string;
  title: string;
  items: VietnameseFoodItem[];
  calories: number;
  protein: number;
}

export function suggestNextMeals(
  remainingKcal: number,
  remainingProteinG: number,
  _slot: MealSlot
): MealSuggestion[] {
  if (remainingKcal <= 80) return [];

  const minKcal = Math.max(80, Math.round(remainingKcal * 0.45));
  const maxKcal = Math.round(remainingKcal);
  const idealKcal = remainingKcal * 0.7;

  const isSmallBudget = remainingKcal < 200;

  const candidates: VietnameseFoodItem[][] = [];

  if (isSmallBudget) {
    for (const food of VIETNAMESE_FOODS) {
      if (
        food.category === 'snack_fruit' ||
        food.category === 'side_veg' ||
        food.category === 'diet_protein' ||
        (food.category === 'drink' && food.calories <= 120)
      ) {
        candidates.push([food]);
      }
    }
  } else {
    const allMains = VIETNAMESE_FOODS.filter(
      (f) =>
        (f.category === 'rice_noodle' ||
          f.category === 'diet_protein' ||
          f.category === 'western') &&
        f.calories <= maxKcal
    ).sort((a, b) => {
      const da = (a.protein * 4) / Math.max(1, a.calories);
      const db = (b.protein * 4) / Math.max(1, b.calories);
      const ca = 1 - Math.abs(a.calories - idealKcal) / Math.max(100, remainingKcal);
      const cb = 1 - Math.abs(b.calories - idealKcal) / Math.max(100, remainingKcal);
      return db * 1.4 + cb - (da * 1.4 + ca);
    });
    const mains = allMains.slice(0, 45);
    const sides = VIETNAMESE_FOODS.filter(
      (f) =>
        (f.category === 'side_veg' || f.category === 'diet_protein') &&
        f.calories <= Math.max(260, Math.round(maxKcal * 0.45))
    )
      .sort((a, b) => b.protein / Math.max(1, b.calories) - a.protein / Math.max(1, a.calories))
      .slice(0, 25);

    for (const m of mains) {
      candidates.push([m]);
    }
    for (const m of mains) {
      for (const s of sides) {
        if (m.id === s.id) continue;
        // Ưu tiên ghép 1 món chính + 1 rau/đạm khác loại
        if (m.calories + s.calories <= maxKcal) {
          candidates.push([m, s]);
        }
      }
    }
  }

  const scored: Array<MealSuggestion & { score: number; key: string }> = [];
  const seenKeys = new Set<string>();

  for (const combo of candidates) {
    const calories = Math.round(combo.reduce((s, f) => s + f.calories, 0));
    if (calories < minKcal || calories > maxKcal || calories <= 0) continue;

    const protein = Math.round(combo.reduce((s, f) => s + f.protein, 0) * 10) / 10;
    const key = combo
      .map((f) => f.id)
      .sort()
      .join('+');
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const proteinDensity = (protein * 4) / calories; // 0..1
    const closeness = 1 - Math.abs(calories - idealKcal) / Math.max(100, remainingKcal);
    const needProteinBoost = remainingProteinG > 20 ? 1.5 : 1.0;
    const score = proteinDensity * needProteinBoost * 2.0 + closeness;

    scored.push({
      id: key,
      key,
      title: combo.map((f) => f.name).join(' + '),
      items: combo,
      calories,
      protein,
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score);

  const picked: MealSuggestion[] = [];
  const usedPrimary = new Set<string>();
  for (const cand of scored) {
    const primaryId = cand.items[0].id;
    if (usedPrimary.has(primaryId) && picked.length < 3 && scored.length > 6) {
      continue;
    }
    usedPrimary.add(primaryId);
    picked.push({
      id: cand.id,
      title: cand.title,
      items: cand.items,
      calories: cand.calories,
      protein: cand.protein,
    });
    if (picked.length === 3) break;
  }

  return picked;
}
