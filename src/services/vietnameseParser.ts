import { VIETNAMESE_FOODS } from '../data/vietnameseFoods';
import { AnalyzedDishItem, MealAnalysisResult, OilLevel, VietnameseFoodItem } from '../types';
import { createId } from '../utils/nutrition';
import { normalizeVietnamese } from '../utils/textSearch';

function stripQtyAndUnitWords(norm: string): string {
  return norm
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:g|gr|gram|ml)\b/g, ' ')
    .replace(/^\s*\d+(?:[.,]\d+)?\s*(?:to|bat|chen|dia|o|ly|coc|qua|trai|cu|hop|muong|phan|suat|cuon|bich|cai|mieng|phi le|goi|con|lat)?\b/g, ' ')
    .replace(/\b(?:it dau|khong dau|nhieu dau|it duong|khong duong|\d+%\s*duong|nua|1\/2)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreFoodMatch(segmentNorm: string, food: VietnameseFoodItem): number {
  const segCore = stripQtyAndUnitWords(segmentNorm) || segmentNorm;
  const segTokens = segCore.split(' ').filter((t) => t.length >= 2);
  const candidates = [food.name, ...food.aliases].map((c) => normalizeVietnamese(c));
  let bestScore = 0;

  for (const cand of candidates) {
    if (!cand) continue;
    if (segCore === cand || segmentNorm === cand) return 100 + cand.length;
    const candTokens = cand.split(' ').filter((t) => t.length >= 2);
    if (segCore.includes(cand)) {
      const coverage = segTokens.length > 0 ? candTokens.length / segTokens.length : 1;
      // Tránh alias ngắn (VD "tom hum", "pho", "bo") nuốt trọn món dài khác hẳn
      if (coverage >= 0.55 || candTokens.length >= 3) {
        bestScore = Math.max(bestScore, Math.round(68 + coverage * 20) + cand.length);
      }
    } else if (candTokens.length > 0) {
      const matched = candTokens.filter((t) => segCore.includes(t)).length;
      const ratio = matched / candTokens.length;
      const coverage = segTokens.length > 0 ? matched / segTokens.length : 0;
      if (ratio >= 0.75 && coverage >= 0.55) {
        bestScore = Math.max(bestScore, Math.round(ratio * 55 + coverage * 20) + matched);
      }
    }
  }
  return bestScore;
}

function parseExplicitGrams(segmentNorm: string): number | null {
  const gramMatch = segmentNorm.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gram|ml)\b/);
  if (!gramMatch) return null;
  const val = parseFloat(gramMatch[1].replace(',', '.'));
  return Number.isFinite(val) && val >= 5 && val <= 3000 ? val : null;
}

function parseQuantity(segmentNorm: string, food: VietnameseFoodItem): number {
  const grams = parseExplicitGrams(segmentNorm);
  if (grams !== null && food.defaultGrams > 0) {
    return Math.min(4, Math.max(0.2, Math.round((grams / food.defaultGrams) * 20) / 20));
  }

  if (/\bnua\b/.test(segmentNorm) || /\b1\/2\b/.test(segmentNorm)) {
    return 0.5;
  }

  const qtyMatch = segmentNorm.match(
    /(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:to|bat|chen|dia|o|ly|coc|qua|trai|cu|hop|muong|phan|suat|cuon|bich|cai|mieng|phi le|goi|con|lat)?\b/
  );
  if (qtyMatch) {
    const rawNum = parseFloat(qtyMatch[1].replace(',', '.'));
    const afterIndex = (qtyMatch.index ?? 0) + qtyMatch[0].length;
    const isPercent = segmentNorm.slice(afterIndex, afterIndex + 2).includes('%');
    if (!isPercent && rawNum >= 0.25 && rawNum <= 10) {
      return rawNum;
    }
  }

  return 1;
}

function parseOilLevel(segmentNorm: string): OilLevel {
  if (/it dau|khong dau|luoc|hap|it mo|khong mo/.test(segmentNorm)) return 'low';
  if (/nhieu dau|chien gion|ngap dau|nhieu mo|mo hanh nhieu/.test(segmentNorm)) return 'high';
  return 'normal';
}

function parseSugarMultiplier(segmentNorm: string, food: VietnameseFoodItem): number {
  if (food.category !== 'drink') return 1;
  if (food.id === 'tra-sua-30' || food.id === 'tra-sua-50' || food.id === 'ca-phe-den-da') {
    return 1;
  }
  if (/khong duong|0%\s*duong/.test(segmentNorm)) return 0.6;
  if (/30%\s*duong|it duong|it ngot/.test(segmentNorm)) return 0.75;
  if (/50%\s*duong/.test(segmentNorm)) return 0.85;
  return 1;
}

function pickBestDrinkVariant(
  segmentNorm: string,
  food: VietnameseFoodItem,
  catalog: VietnameseFoodItem[]
): VietnameseFoodItem {
  if (food.id.startsWith('tra-sua-')) {
    if (/30%|it duong|it ngot/.test(segmentNorm)) {
      return catalog.find((f) => f.id === 'tra-sua-30') ?? food;
    }
    if (/50%/.test(segmentNorm)) {
      return catalog.find((f) => f.id === 'tra-sua-50') ?? food;
    }
  }
  return food;
}

function cleanDisplayName(segment: string): string {
  return segment
    .replace(/^\s*\d+(?:[.,]\d+)?\s*(?:tô|bát|chén|đĩa|dĩa|ổ|ly|cốc|quả|trái|củ|hộp|muỗng|phần|suất|cuốn|bịch|cái|miếng|gói|con|lát)?\s+/i, '')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:g|gr|gram|ml)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Ước lượng thông minh cho món ăn ngoài danh sách dựa trên nguyên liệu & cách chế biến.
 */
function estimateUnknownFoodItem(segment: string, segNorm: string): AnalyzedDishItem {
  const explicitGrams = parseExplicitGrams(segNorm);
  const grams = explicitGrams ?? 250;

  // Mật độ dinh dưỡng mặc định trên 100g
  let kcalPer100 = 155;
  let pPer100 = 8;
  let cPer100 = 16;
  let fPer100 = 6.5;
  let oilSensitive = true;
  let cookingMethod = explicitGrams ? `${Math.round(explicitGrams)}g` : '1 phần';

  if (/salad|rau |bong cai|sup lo|dua leo|ca chua/.test(segNorm)) {
    kcalPer100 = 55; pPer100 = 2.5; cPer100 = 7; fPer100 = 2; oilSensitive = false;
  } else if (/canh |sup |soup|chao /.test(segNorm)) {
    kcalPer100 = 72; pPer100 = 4.5; cPer100 = 8; fPer100 = 2.5; oilSensitive = false;
  } else if (/tra sua|milk tea|frappuccino|milkshake/.test(segNorm)) {
    kcalPer100 = 85; pPer100 = 1.5; cPer100 = 13; fPer100 = 3;
  } else if (/ca phe|coffee|latte|matcha/.test(segNorm)) {
    kcalPer100 = 45; pPer100 = 1.2; cPer100 = 6; fPer100 = 1.8; oilSensitive = false;
  } else if (/tra |nuoc ep|sinh to|juice|smoothie/.test(segNorm)) {
    kcalPer100 = 48; pPer100 = 0.8; cPer100 = 11; fPer100 = 0.3; oilSensitive = false;
  } else if (/tom hum|tom |cua |ghe |muc |bach tuoc|hai san|seafood|lobster|shrimp/.test(segNorm)) {
    kcalPer100 = 128; pPer100 = 19; cPer100 = 2.5; fPer100 = 4.5;
  } else if (/bo |steak|ribeye|sirloin|beef|cuu |lamb/.test(segNorm)) {
    kcalPer100 = 215; pPer100 = 21; cPer100 = 1.5; fPer100 = 14;
  } else if (/ca hoi|salmon/.test(segNorm)) {
    kcalPer100 = 205; pPer100 = 21; cPer100 = 0.5; fPer100 = 13;
  } else if (/ga |chicken|vit |duck|turkey/.test(segNorm)) {
    kcalPer100 = 172; pPer100 = 22; cPer100 = 2; fPer100 = 8.5;
  } else if (/pasta|spaghetti|mi y|lasagna|risotto/.test(segNorm)) {
    kcalPer100 = 178; pPer100 = 7.5; cPer100 = 21; fPer100 = 7.2;
  } else if (/pizza|burger|cheeseburger|sandwich/.test(segNorm)) {
    kcalPer100 = 255; pPer100 = 11; cPer100 = 25; fPer100 = 12.5;
  } else if (/banh |cake|tiramisu|brownie|cookie|kem |gelato|muffin|donut|croissant/.test(segNorm)) {
    kcalPer100 = 310; pPer100 = 5.5; cPer100 = 38; fPer100 = 15;
  } else if (/com |xoi |bun |pho |hu tieu|mien |mi /.test(segNorm)) {
    kcalPer100 = 155; pPer100 = 6.5; cPer100 = 24; fPer100 = 3.8;
  }

  // Điều chỉnh theo cách chế biến / sốt béo
  if (/chien|ran|gion|ngap dau|fried|crispy/.test(segNorm)) {
    kcalPer100 += 55; fPer100 += 6.2; cPer100 += 3; oilSensitive = true;
    cookingMethod = 'Chiên';
  }
  if (/sot bo|bo toi|pho mai|cheese|sot kem|kem tuoi|cream|carbonara|alfredo|mayo|cot dua/.test(segNorm)) {
    kcalPer100 += 62; fPer100 += 6.5; cPer100 += 1.5; oilSensitive = true;
    cookingMethod = 'Sốt béo / phô mai';
  }
  if (/nuong|ap chao|grilled|baked|roasted/.test(segNorm)) {
    kcalPer100 += 18; fPer100 += 2;
    cookingMethod = cookingMethod === '1 phần' ? 'Nướng' : cookingMethod;
  }
  if (/luoc|hap|steamed|boiled|khong dau/.test(segNorm)) {
    kcalPer100 = Math.max(25, kcalPer100 - 25);
    fPer100 = Math.max(0.3, fPer100 - 3);
    oilSensitive = false;
    cookingMethod = 'Luộc / Hấp';
  }
  if (/xao/.test(segNorm)) {
    kcalPer100 += 28; fPer100 += 3.2; oilSensitive = true;
    cookingMethod = 'Xào';
  }

  const ratio = grams / 100;
  const cleanedName = cleanDisplayName(segment);
  const displayName = cleanedName
    ? cleanedName.charAt(0).toUpperCase() + cleanedName.slice(1)
    : segment.slice(0, 48);

  return {
    id: createId('est'),
    name: displayName,
    baseGrams: Math.round(grams),
    baseCalories: Math.max(10, Math.round(kcalPer100 * ratio)),
    baseProtein: Math.max(0, Math.round(pPer100 * ratio * 10) / 10),
    baseCarbs: Math.max(0, Math.round(cPer100 * ratio * 10) / 10),
    baseFat: Math.max(0, Math.round(fPer100 * ratio * 10) / 10),
    portionMultiplier: 1,
    oilLevel: parseOilLevel(segNorm),
    oilSensitive,
    cookingMethod,
    source: 'demo',
  };
}

export function parseVietnameseMealTextLocal(
  rawText: string,
  extraFoods: VietnameseFoodItem[] = []
): MealAnalysisResult {
  const catalog = [...extraFoods, ...VIETNAMESE_FOODS];
  const cleaned = rawText.trim();
  const segments = cleaned
    .split(/\+|,|;|\n|\s+va\s+|\s+và\s+|\s+voi\s+|\s+với\s+|\s+kem\s+|\s+kèm\s+|\s+cung\s+|\s+cùng\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const items: AnalyzedDishItem[] = [];
  const estimatedNewNames: string[] = [];

  for (const segment of segments) {
    const segNorm = normalizeVietnamese(segment);

    if (/khong\s+quay|bo\s+quay|khong\s+an\s+quay/.test(segNorm)) {
      continue;
    }

    let bestFood: VietnameseFoodItem | null = null;
    let bestScore = 0;

    for (const food of catalog) {
      const score = scoreFoodMatch(segNorm, food);
      if (score > bestScore) {
        bestScore = score;
        bestFood = food;
      }
    }

    if (bestFood && bestScore >= 68) {
      const chosen = pickBestDrinkVariant(segNorm, bestFood, catalog);
      const quantity = parseQuantity(segNorm, chosen);
      const oilLevel = parseOilLevel(segNorm);
      const sugarMult = parseSugarMultiplier(segNorm, chosen);

      const sugarLabel =
        sugarMult === 0.6
          ? ' (0% đường)'
          : sugarMult === 0.75
            ? ' (ít đường)'
            : sugarMult === 0.85
              ? ' (50% đường)'
              : '';

      const baseCalories = Math.round(chosen.calories * sugarMult);
      const baseCarbs = Math.round(chosen.carbs * (sugarMult < 1 ? sugarMult * 0.85 : 1) * 10) / 10;

      items.push({
        id: createId('local'),
        name: `${chosen.name}${sugarLabel}`,
        baseGrams: chosen.defaultGrams,
        baseCalories,
        baseProtein: chosen.protein,
        baseCarbs,
        baseFat: chosen.fat,
        portionMultiplier: quantity,
        oilLevel,
        oilSensitive: chosen.oilSensitive,
        cookingMethod: chosen.unitLabel,
        source: bestFood.category === 'custom' ? 'database' : 'demo',
      });
    } else if (segNorm.length >= 3) {
      const est = estimateUnknownFoodItem(segment, segNorm);
      items.push(est);
      estimatedNewNames.push(est.name);
    }
  }

  if (items.length === 0) {
    items.push({
      id: createId('local'),
      name: cleaned.slice(0, 48) || 'Bữa ăn tự nhập',
      baseGrams: 250,
      baseCalories: 380,
      baseProtein: 18,
      baseCarbs: 44,
      baseFat: 14,
      portionMultiplier: 1,
      oilLevel: 'normal',
      oilSensitive: true,
      cookingMethod: 'Ước lượng tạm',
      source: 'demo',
    });
  }

  const totalKcal = items.reduce((sum, item) => sum + item.baseCalories * item.portionMultiplier, 0);
  const totalProtein = items.reduce((sum, item) => sum + item.baseProtein * item.portionMultiplier, 0);

  let mealTip =
    'Bạn có thể chỉnh nhanh khẩu phần (Ít / Vừa / Nhiều) và mức dầu mỡ ở dưới để kết quả sát bữa ăn thực tế hơn.';
  if (totalProtein >= 30) {
    mealTip = 'Lượng đạm của bữa này rất tốt cho mục tiêu giữ cơ và no lâu!';
  } else if (totalKcal >= 650) {
    mealTip =
      'Bữa ăn khá đậm năng lượng. Nếu bạn đang giảm cân, có thể bù thêm rau xanh và giảm nhẹ dầu mỡ/đường ở bữa sau nhé.';
  }
  if (estimatedNewNames.length > 0) {
    mealTip = `Hệ thống đã tự ước lượng dinh dưỡng cho "${estimatedNewNames.join(', ')}" theo nguyên liệu & cách chế biến — bạn có thể chỉnh lại số gram trước khi lưu.`;
  }

  return {
    dishTitle:
      items.length === 1
        ? items[0].name
        : `${items[0].name} + ${items.length - 1} món`,
    items,
    mealTip,
    confidenceNote:
      estimatedNewNames.length > 0
        ? 'Ước lượng theo nguyên liệu & dữ liệu 580+ món Việt/Âu.'
        : 'Đối chiếu trực tiếp với kho 580+ món Việt & Âu.',
    transcript: cleaned,
    isDemoMode: false,
  };
}

/**
 * Fast-path (<10ms) cho tab Nói / Gõ: nếu mọi món trong câu đều khớp chắc chắn
 * trong kho 580+ món Việt & Âu, trả kết quả ngay lập tức mà không cần chờ mạng.
 */
export function tryParseVietnameseMealInstant(
  rawText: string,
  extraFoods: VietnameseFoodItem[] = []
): MealAnalysisResult | null {
  const cleaned = rawText.trim();
  if (!cleaned || cleaned.length > 160) return null;

  const result = parseVietnameseMealTextLocal(cleaned, extraFoods);
  if (result.items.length === 0) return null;

  const hasEstimated = result.items.some(
    (item) => item.id.startsWith('est_') || item.cookingMethod === 'Ước lượng tạm'
  );
  if (hasEstimated) return null;

  return result;
}
