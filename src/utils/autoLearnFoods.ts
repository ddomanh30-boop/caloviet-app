import { MealAnalysisResult, VietnameseFoodItem } from '../types';
import { createId } from './nutrition';
import { normalizeVietnamese } from './textSearch';

const IGNORED_NAMES = new Set([
  'bua an tu nhap',
  'mon an',
  'mon an uoc luong',
  'food',
  'meal',
  'dish',
]);

function cleanFoodKey(name: string): string {
  // Bỏ ghi chú khẩu phần / mức đường trong ngoặc đơn để tránh lưu trùng
  return normalizeVietnamese(name.replace(/\([^)]*\)/g, ' '));
}

function inferFoodEmoji(nameNorm: string): string {
  if (/pho|bun|mien|hu tieu|mi |ramen|udon/.test(nameNorm)) return '🍜';
  if (/com|rice|xoi|risotto|paella/.test(nameNorm)) return '🍚';
  if (/steak|bo |beef|ribeye|sirloin|wagyu|lamb|cuu/.test(nameNorm)) return '🥩';
  if (/ga |chicken|vit |duck|turkey/.test(nameNorm)) return '🍗';
  if (/ca |salmon|tuna|cod|sushi|sashimi/.test(nameNorm)) return '🐟';
  if (/tom |lobster|shrimp|cua |ghe |hai san|muc |seafood/.test(nameNorm)) return '🦞';
  if (/pasta|spaghetti|penne|lasagna|nui/.test(nameNorm)) return '🍝';
  if (/pizza/.test(nameNorm)) return '🍕';
  if (/burger/.test(nameNorm)) return '🍔';
  if (/salad|rau |bong cai|sup lo/.test(nameNorm)) return '🥗';
  if (/sup |soup|canh |chao |lau /.test(nameNorm)) return '🍲';
  if (/banh mi|sandwich|toast|bagel|croissant|panini/.test(nameNorm)) return '🥖';
  if (/banh |cake|tiramisu|brownie|cookie|muffin|donut/.test(nameNorm)) return '🍰';
  if (/kem |ice cream|gelato/.test(nameNorm)) return '🍨';
  if (/tra sua|tra |matcha|tea/.test(nameNorm)) return '🧋';
  if (/ca phe|coffee|latte|espresso|americano/.test(nameNorm)) return '☕';
  if (/sinh to|nuoc |juice|smoothie|milkshake/.test(nameNorm)) return '🥤';
  if (/trung|egg|omelette/.test(nameNorm)) return '🥚';
  if (/pho mai|cheese/.test(nameNorm)) return '🧀';
  return '🍽️';
}

/**
 * Tìm các thành phần trong kết quả Scan chưa có trong kho món hiện tại
 * để tự động thêm vào danh sách món ăn cho các lần scan sau.
 */
export function findNewFoodsFromScan(
  result: MealAnalysisResult,
  existingFoods: VietnameseFoodItem[]
): VietnameseFoodItem[] {
  const knownKeys = new Set<string>();
  for (const food of existingFoods) {
    const k = cleanFoodKey(food.name);
    if (k) knownKeys.add(k);
    for (const a of food.aliases) {
      const ak = cleanFoodKey(a);
      if (ak) knownKeys.add(ak);
    }
  }

  const created: VietnameseFoodItem[] = [];
  for (const item of result.items) {
    const rawName = (item.name || '').trim();
    const key = cleanFoodKey(rawName);
    if (key.length < 2 || IGNORED_NAMES.has(key)) continue;
    if (item.baseCalories <= 0) continue;
    if (knownKeys.has(key)) continue;

    knownKeys.add(key);
    created.push({
      id: createId('scan'),
      name: rawName,
      aliases: [key],
      category: 'custom',
      unitLabel: (item.cookingMethod || '').trim() || '1 phần',
      defaultGrams: Math.max(10, Math.round(item.baseGrams || 150)),
      calories: Math.max(1, Math.round(item.baseCalories)),
      protein: Math.max(0, Math.round(item.baseProtein * 10) / 10),
      carbs: Math.max(0, Math.round(item.baseCarbs * 10) / 10),
      fat: Math.max(0, Math.round(item.baseFat * 10) / 10),
      oilSensitive: Boolean(item.oilSensitive),
      emoji: inferFoodEmoji(key),
      description:
        item.source === 'barcode'
          ? 'Tự động thêm từ Quét mã vạch.'
          : 'Tự động lưu từ nhật ký bữa ăn.',
    });
  }

  return created;
}
